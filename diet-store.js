import { randomUUID } from 'node:crypto';
import { calculateDiet, dayAfter, dateMs, dietDeadline, dietInputs, DietError, reviewDiet, weekday } from './diet-engine.js';
import { MACROS, nutrientValues, nutritionCoverage, nutritionEvidence, portionNutrition, quantity, sumNutrition, supplementNutrition } from './public/nutrition.js';

const DIET_NUTRIENTS = [...MACROS, 'fiber'];

const checkRevision = (plan, body) => {
  if ((plan?.id ?? null) !== (body.id ?? null) || (plan?.revision ?? null) !== (body.revision ?? null)) {
    throw new DietError('Plan başka bir ekranda güncellendi. Yenileyip tekrar dene.', 'diet_conflict', 409);
  }
};
const value = (input, low, high) => {
  if (input == null || input === '') return null;
  const n = Number(String(input).replace(',', '.'));
  return Number.isFinite(n) && n >= low && n <= high ? n : null;
};
const decode = row => row && {
  ...JSON.parse(String(row.data)), id: row.id, status: row.status, revision: row.revision, created: row.created,
};
function planForDisplay(plan) {
  if (!plan) return null;
  const { menu, foods, ...rest } = plan;
  return rest;
}
const checkinValues = (row) => ({
  weight: row.weight ?? null, kcal: row.kcal ?? null, steps: row.steps ?? null,
  trained: row.trained ?? Boolean(row.lift?.ex.some(e=>Array.isArray(e.s)&&e.s.some(s=>Number(s?.r)>0))),
  lift: row.lift ?? null, performance: row.performance ?? null,
  foods: row.foods ?? [], trackedNutrition: row.trackedNutrition ?? null,
});
const foodNutrition = food => portionNutrition(food.per100, food.g);

function dietTotals(rows) {
  if (!rows.length) return null;
  return Object.fromEntries(Object.entries(nutritionCoverage(rows, DIET_NUTRIENTS)).map(([key, row])=>
    [key, row.partial ? null : row.amount]));
}

function checkinNumber(input, low, high, name, integer = false) {
  if (input == null || input === '') return null;
  const result = typeof input === 'string' || typeof input === 'number' ? value(input, low, high) : null;
  if (result === null || (integer && !Number.isInteger(result))) throw new DietError(name + ' için geçerli bir değer gir.');
  return result;
}

export function createDietStore(db, profiles, readHealth, today) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS diet_programs (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      status TEXT NOT NULL CHECK (status IN ('active','paused','archived')),
      revision INTEGER NOT NULL, created INTEGER NOT NULL, data TEXT NOT NULL
    );
    CREATE UNIQUE INDEX IF NOT EXISTS diet_programs_current ON diet_programs(user_id) WHERE status IN ('active','paused');
    CREATE INDEX IF NOT EXISTS diet_programs_history ON diet_programs(user_id, created DESC, id DESC);
  `);
  const active = db.prepare("SELECT * FROM diet_programs WHERE user_id=? AND status IN ('active','paused')");
  const get = db.prepare('SELECT * FROM diet_programs WHERE user_id=? AND id=?');
  const history = db.prepare("SELECT * FROM diet_programs WHERE user_id=? AND status='archived' ORDER BY created DESC,id DESC LIMIT 21 OFFSET ?");
  const archive = db.prepare("UPDATE diet_programs SET status='archived', revision=revision+1 WHERE user_id=? AND status IN ('active','paused')");
  const insert = db.prepare("INSERT INTO diet_programs(id,user_id,status,revision,created,data) VALUES(?,?,'active',1,?,?)");
  const update = db.prepare('UPDATE diet_programs SET status=?,revision=revision+1,data=? WHERE user_id=? AND id=? AND revision=?');
  const erase = db.prepare('DELETE FROM diet_programs WHERE user_id=?');
  const months = db.prepare("SELECT data FROM docs WHERE user_id=? AND id GLOB 'm-????-??*' AND substr(id,3,7) BETWEEN ? AND ? ORDER BY id");
  const core = db.prepare("SELECT data FROM docs WHERE user_id=? AND id='core'");
  const workoutPlan = db.prepare("SELECT data FROM docs WHERE user_id=? AND id='plan'");
  const upsert = 'INSERT INTO diet_checkins(user_id,date,data) VALUES(?,?,?) ON CONFLICT(user_id,date) DO UPDATE SET data=excluded.data';
  transaction(() => {
    if (db.prepare("SELECT 1 FROM sqlite_master WHERE type='table' AND name='diet_checkins'").get()) return;
    db.exec(`CREATE TABLE diet_checkins (
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      date TEXT NOT NULL, data TEXT NOT NULL, PRIMARY KEY(user_id,date)
    )`);
    const save = db.prepare(upsert), now = today();
    const legacy = db.prepare("SELECT user_id, min(json_extract(data,'$.began')) AS began FROM diet_programs GROUP BY user_id");
    for (const row of legacy.all()) {
      if (!Number.isFinite(dateMs(row.began)) || row.began > now) continue;
      for (const [date, day] of Object.entries(trackerData(row.user_id, row.began, now))) {
        const record = checkinValues(day);
        if (record.weight !== null || record.kcal !== null || record.steps !== null || record.trained) {
          save.run(row.user_id, date, JSON.stringify(record));
        }
      }
    }
  });
  const saveCheckin = db.prepare(upsert);
  const getCheckin = db.prepare('SELECT data FROM diet_checkins WHERE user_id=? AND date=?');
  const listCheckins = db.prepare('SELECT date,data FROM diet_checkins WHERE user_id=? AND date BETWEEN ? AND ? ORDER BY date');
  const eraseCheckin = db.prepare('DELETE FROM diet_checkins WHERE user_id=? AND date=?');
  const eraseCheckins = db.prepare('DELETE FROM diet_checkins WHERE user_id=?');

  function transaction(fn) {
    db.exec('BEGIN IMMEDIATE');
    try {
      const result = fn();
      db.exec('COMMIT');
      return result;
    } catch (error) {
      db.exec('ROLLBACK');
      throw error;
    }
  }

  function trackerData(user, from, to) {
    const result = Object.create(null);
    const health = readHealth(user).days;
    for (const row of months.all(user, from.slice(0, 7), to.slice(0, 7))) {
      for (const [date, day] of Object.entries(JSON.parse(String(row.data)).days || {})) {
        if (!Number.isFinite(dateMs(date)) || date < from || date > to || !day || typeof day !== 'object') continue;
        const meals = Array.isArray(day.meals) ? day.meals.filter(m => m && typeof m === 'object').map(nutrientValues) : [];
        const supps = supplementNutrition(day.sup).filter(s=>DIET_NUTRIENTS.some(key=>s[key]>0));
        const trackedNutrition = dietTotals([...meals,...supps]);
        result[date] = {
          weight: value(day.weight, 25, 300),
          kcal: trackedNutrition?.kcal ?? null,
          trackedNutrition,
          steps: value(day.dietSteps, 0, 100000) ?? value(health[date]?.steps, 0, 100000),
          bodyFat: value(day.meas?.yag, 3, 65),
          lift: day.lift && Array.isArray(day.lift.ex) ? {...day.lift, ex:day.lift.ex.filter(e=>e && typeof e === 'object')} : null,
        };
      }
    }
    for (const [date, day] of Object.entries(health)) {
      if (date >= from && date <= to && !result[date] && value(day?.steps, 0, 100000) !== null) {
        result[date] = { steps: Number(day.steps) };
      }
    }
    return result;
  }

  function dailyData(user, from, to, plan) {
    return Object.fromEntries(listCheckins.all(user, from, to).map(row => {
      const record = checkinValues(JSON.parse(String(row.data)));
      const kcal = record.foods.length ? sumNutrition(record.foods.map(foodNutrition), ['kcal']).kcal : record.kcal;
      return [row.date,{...record,kcal,treatment:plan.inputs.trainingDays.includes(weekday(row.date)) ? 'training' : 'rest'}];
    }));
  }

  function readCheckin(user, date) {
    return checkinValues(JSON.parse(String(getCheckin.get(user, date)?.data || '{}')));
  }

  function defaults(user, now) {
    const profile = JSON.parse(String(core.get(user)?.data || '{}')).profile || {};
    const days = trackerData(user, dayAfter(now, -89), now);
    const records = Object.keys(days).sort().reverse();
    const recent = records.filter(date => date >= dayAfter(now, -7) && date < now);
    const steps = recent.map(date => days[date].steps).filter(Number.isFinite);
    const scheduled = JSON.parse(String(workoutPlan.get(user)?.data || '{}'))?.days;
    const scheduledDays = [1,2,3,4,5,6,0].flatMap((day,index) => {
      const entry = scheduled?.[day];
      return entry?.t === 'train' && Array.isArray(entry.ex) && entry.ex.length ? [index] : [];
    });
    const loggedDays = recent.filter(date => days[date].lift?.ex.some(e=>Array.isArray(e.s)&&e.s.some(s=>Number(s?.r)>0))).map(weekday).sort();
    const trainingDays = scheduledDays.length ? scheduledDays : loggedDays;
    const weight = records.find(date => date >= dayAfter(now, -30) && Number.isFinite(days[date].weight));
    const fat = records.find(date => Number.isFinite(days[date].bodyFat));
    return {
      weight: weight ? days[weight].weight : profile.weight, target: profile.tw, date: profile.td,
      height: profile.height, age: profile.age, sex: profile.sex,
      activity: ({'1.2':'low','1.375':'light','1.55':'moderate','1.725':'high'})[profile.act],
      steps: steps.length >= 3 ? Math.round(steps.reduce((sum,n)=>sum+n,0)/steps.length) : '',
      training: trainingDays.length || '', trainingDays,
      bodyFat: fat ? days[fat].bodyFat : '',
    };
  }

  function snapshot(user, options = {}) {
    const now = today();
    const plan = decode(active.get(user)) || null;
    const offset = Math.max(0, Math.min(100000, Math.trunc(Number(options.offset) || 0)));
    const rows = history.all(user, offset);
    const selected = options.historyId ? decode(get.get(user, options.historyId)) : null;
    if (options.historyId && selected?.status !== 'archived') throw new DietError('Geçmiş plan bulunamadı.', 'not_found', 404);
    const firstDay = dayAfter(now, -179);
    const checkDate = Number.isFinite(dateMs(options.checkDate)) && options.checkDate >= firstDay && options.checkDate <= now
      ? options.checkDate : now;
    const {weight, steps, kcal, trained, performance, lift, foods, trackedNutrition} = readCheckin(user, checkDate);
    const entries = foods.map(food => ({...food, nutrition:foodNutrition(food)}));
    const entryRows = entries.map(entry => ({...entry.nutrition,nutritionTrace:entry.nutritionTrace,nutritionPartial:entry.nutritionPartial}));
    const intake = entries.length ? dietTotals(entryRows) : (kcal == null ? null : {...trackedNutrition,kcal});
    const intakeDetails = entries.length ? nutritionCoverage(entryRows) : null;
    const currentDay = {weight,steps,kcal,trained,performance,hasSets:Boolean(lift),entries,intake,intakeDetails};
    if (!plan) return {today:now,plan:null,defaults:defaults(user,now),firstDay,checkDate,currentDay,history:[],selected:null,more:false};
    const daily = dailyData(user, firstDay, now, plan);
    const weights = Object.keys(daily).sort().flatMap(date => daily[date].weight ? [{date,weight:daily[date].weight}] : []);
    const report = reviewDiet(plan, now, daily);
    const recentWeights = weights.filter(point => point.date >= plan.effective && point.date >= dayAfter(now, -7));
    const completedWeights = recentWeights.filter(point => point.date < now);
    const currentWeight = completedWeights.length >= 3
      ? completedWeights.reduce((sum, point) => sum + point.weight, 0) / completedWeights.length
      : recentWeights.at(-1)?.weight ?? plan.calculation.weight;
    const deadline = dietDeadline(plan.inputs, now, currentWeight);
    let projection = null, projectionError = '';
    try {
      if (plan.calculation.direction && (plan.inputs.target - currentWeight) * plan.calculation.direction <= .2) {
        projection = {eta:now,earliest:now,points:[{date:now,weight:currentWeight}],feasible:true,reached:true};
      } else {
        const savedIntake = plan.calculation.targets.average.kcal;
        const {eta, earliest, points, feasible, bmr, tdee, targets} = calculateDiet(plan.inputs, now, {
          weight:currentWeight, anchor:plan.startWeight, kcal:savedIntake,
        });
        const sameIntake = targets.average.kcal === savedIntake;
        projection = {eta:sameIntake?eta:null,earliest,points:sameIntake?points:[],feasible,bmr,tdee};
      }
    } catch (error) {
      if (!(error instanceof DietError)) throw error;
      projectionError = error.message;
      report.suggestion = null;
    }
    return {
      today:now, plan:planForDisplay(plan), report, projection, projectionError, currentWeight, deadline, firstDay, checkDate,
      currentDay, weights, selected:planForDisplay(selected),
      history:rows.slice(0, 20).map(row => {
        const p = decode(row);
        return {id:p.id, created:p.created, target:p.inputs.target, strategy:p.inputs.strategy, kcal:p.calculation.targets.average.kcal, effective:p.effective};
      }),
      more:rows.length > 20,
    };
  }

  function changeCheckin(user, body, change) {
    const now = today(), date = body.date;
    if (!Number.isFinite(dateMs(date)) || date < dayAfter(now, -179) || date > now) throw new DietError('Geçerli bir diyet kayıt tarihi seç.');
    transaction(() => {
      checkRevision(decode(active.get(user)), body);
      const record = change(readCheckin(user,date),date);
      if (record.weight === null && record.kcal === null && record.steps === null && !record.trained && !record.foods.length) eraseCheckin.run(user, date);
      else saveCheckin.run(user, date, JSON.stringify(record));
    });
    return snapshot(user, {checkDate:date});
  }

  function checkin(user, body) {
    return changeCheckin(user, body, (previous,date) => {
      if (body.source === 'tracker') {
        const source = checkinValues(trackerData(user,date,date)[date] || {});
        return {
          ...previous,
          weight:previous.weight ?? source.weight, kcal:previous.kcal ?? source.kcal, steps:previous.steps ?? source.steps,
          trained:previous.trained || source.trained, lift:previous.lift ?? source.lift,
          trackedNutrition:previous.kcal == null ? source.trackedNutrition : previous.trackedNutrition,
        };
      }
      const performance = checkinNumber(body.performance, 1, 10, 'Performans puanı', true);
      const trained = body.trained === true || performance !== null;
      const kcal = checkinNumber(body.kcal, 0, 20000, 'Alınan kalori');
      return {
        ...previous, weight:checkinNumber(body.weight, 25, 300, 'Tartı'), kcal,
        steps:checkinNumber(body.steps, 0, 100000, 'Adım', true), trained, performance, lift:trained ? previous.lift : null,
        trackedNutrition:kcal===previous.kcal ? previous.trackedNutrition : null,
      };
    });
  }

  function food(user, body) {
    return changeCheckin(user, body, record => {
      const index = record.foods.findIndex(entry => entry.id === body.entryId);
      if (body.action === 'remove' || body.action === 'edit') {
        if (index < 0) throw new DietError('Besin kaydı bulunamadı.', 'not_found', 404);
      } else if (body.action !== 'add') throw new DietError('Geçersiz besin işlemi.');
      if (body.action === 'remove') {
        record.foods.splice(index,1);
        return record;
      }
      const g = quantity(body.grams);
      if (!g) throw new DietError('0 ile 5.000 g arasında bir gramaj gir.');
      const meal = typeof body.meal === 'string' ? body.meal.trim().slice(0,60) : '';
      if (body.action === 'edit') {
        Object.assign(record.foods[index], {g,meal});
        return record;
      }
      if (record.foods.length >= 80) throw new DietError('Bir güne en fazla 80 besin kaydedilebilir.');
      const profile = typeof body.foodId === 'string' && body.foodId.length <= 160 && profiles.get(body.foodId);
      if (!profile) throw new DietError('Aramadan bir besin seç.');
      const {id:foodId, name, source, per100, trace, partial} = profile;
      record.foods.push({id:randomUUID(),foodId,name,source,per100,g,meal,nutritionTrace:trace,nutritionPartial:partial,nutritionEvidence:nutritionEvidence(source,foodId)});
      return record;
    });
  }

  function build(inputs, now, previous = null, options = {}) {
    const startWeight = previous?.startWeight ?? inputs.weight;
    const calculation = calculateDiet(inputs, now, {...options,anchor:startWeight});
    return {inputs, calculation, startWeight, began:previous?.began ?? now, effective:now};
  }

  function prepare(raw) {
    const now = today();
    return build(dietInputs(raw, now), now);
  }
  function start(user, body) {
    transaction(() => {
      const current = decode(active.get(user));
      checkRevision(current, body);
      const now = today(), inputs = dietInputs(body.inputs || {}, now);
      const prior = current && current.inputs.target === inputs.target ? current : null;
      const plan = build(inputs, now, prior);
      archive.run(user);
      insert.run(randomUUID(), user, Date.now(), JSON.stringify(plan));
    });
    return snapshot(user);
  }

  function change(user, body) {
    transaction(() => {
      const plan = decode(active.get(user));
      checkRevision(plan, body);
      if (!plan) throw new DietError('Önce bir plan oluştur.');
      const now = today();
      let status = plan.status;
      const {id, revision, created, status:oldStatus, ...data} = plan;
      if (body.action === 'pause' && status === 'active') status = 'paused';
      else if (body.action === 'resume' && status === 'paused') {
        if (body.screen !== 'clear') throw new DietError('Planı sürdürmeden önce sağlık koşullarını yeniden onayla.');
        const daily = dailyData(user, dayAfter(now, -30), now, plan);
        const latest = Object.keys(daily).sort().reverse().find(d => daily[d].weight);
        const weight = latest ? daily[latest].weight : data.calculation.weight;
        const safe = calculateDiet(plan.inputs, now, { weight, anchor:plan.startWeight, kcal:plan.calculation.targets.average.kcal });
        if (safe.targets.average.kcal !== plan.calculation.targets.average.kcal) {
          throw new DietError('Mevcut kilona uygun güncel bir plan oluştur.', 'diet_review_required', 422);
        }
        status = 'active';
        data.effective = now;
      } else if (body.action === 'adjust' && status === 'active') {
        const daily = dailyData(user, dayAfter(now, -14), now, plan);
        const report = reviewDiet(plan, now, daily);
        if (!report.suggestion || report.suggestion.kcal !== body.kcal) {
          throw new DietError('Öneri güncellendi. Haftalık değerlendirmeyi yeniden aç.', 'diet_conflict', 409);
        }
        const next = build(plan.inputs, now, plan, { weight:report.suggestion.currentWeight, kcal:report.suggestion.kcal });
        archive.run(user);
        insert.run(randomUUID(),user,Date.now(),JSON.stringify(next));
        return;
      } else throw new DietError('Bu işlem mevcut plan durumunda kullanılamıyor.');
      update.run(status, JSON.stringify(data), user, id, revision);
    });
    return snapshot(user);
  }

  return { snapshot, prepare, start, change, checkin, food, erase(user) { erase.run(user); eraseCheckins.run(user); } };
}
