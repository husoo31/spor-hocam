export const KCAL_PER_KG = 7700;
const DAY = 86400000;
const clamp = (n, low, high) => Math.max(low, Math.min(high, n));
const mean = a => a.length ? a.reduce((sum, v) => sum + v, 0) / a.length : null;

export const STRATEGIES = {
  preserve: { lossRate: .004, share: .15, deficit: 350, typical: 300 },
  balanced: { lossRate: .006, share: .20, deficit: 500, typical: 425 },
  deadline: { lossRate: .008, share: .22, deficit: 650 },
};
const ACTIVITY = { low: 1.20, light: 1.30, moderate: 1.40, high: 1.50 };
export const ALLERGENS = ['dairy', 'egg', 'gluten', 'fish', 'nuts', 'soy', 'legumes', 'seeds'];
export const WEEKDAYS = ['Pazartesi', 'Salı', 'Çarşamba', 'Perşembe', 'Cuma', 'Cumartesi', 'Pazar'];

export class DietError extends Error {
  constructor(message, code = 'bad_diet', status = 400) {
    super(message);
    this.code = code;
    this.status = status;
  }
}
export function dateMs(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return NaN;
  const time = Date.parse(value + 'T00:00:00Z');
  return Number.isFinite(time) && new Date(time).toISOString().slice(0, 10) === value ? time : NaN;
}
export const dayAfter = (day, n) => new Date(dateMs(day) + n * DAY).toISOString().slice(0, 10);
export const daysBetween = (from, to) => (dateMs(to) - dateMs(from)) / DAY;
export const weekday = day => (new Date(dateMs(day)).getUTCDay() + 6) % 7;

function number(value, low, high, name, integer = false) {
  const n = typeof value === 'number' || (typeof value === 'string' && /^\d+(?:[.,]\d+)?$/.test(value.trim()))
    ? Number(String(value).replace(',', '.')) : NaN;
  if (!Number.isFinite(n) || n < low || n > high || (integer && !Number.isInteger(n))) {
    throw new DietError(name + ' için geçerli bir değer gir.');
  }
  return n;
}
function choice(value, allowed, name) {
  if (!allowed.includes(value)) throw new DietError(name + ' seç.');
  return value;
}
function expert(reason) {
  throw new DietError(reason + ' Kişisel bir plan için doktor veya diyetisyen değerlendirmesi al.', 'diet_review_required', 422);
}

export function dietInputs(raw, today) {
  const age = number(raw.age, 1, 120, 'Yaş', true);
  if (age < 18 || age >= 80) expert('Otomatik plan 18–79 yaş aralığındaki yetişkinler için kullanılabilir.');
  if (raw.screen !== 'clear') expert('Gebelik, emzirme, yeme bozukluğu, özel tedavi gerektiren durumlar ve belirsiz sağlık durumları otomatik plan kapsamı dışındadır.');
  const training = number(raw.training, 0, 7, 'Haftalık antrenman sayısı', true);
  const inputs = {
    age, weight: number(raw.weight, 25, 300, 'Mevcut kilo'),
    target: number(raw.target, 25, 300, 'Hedef kilo'), height: number(raw.height, 120, 230, 'Boy'),
    sex: choice(raw.sex, ['m', 'f'], 'Formülde kullanılacak cinsiyeti'),
    date: String(raw.date || ''), steps: number(raw.steps, 0, 35000, 'Ortalama adım', true),
    training,
    activity: choice(raw.activity, Object.keys(ACTIVITY), 'Günlük aktivite seviyesini'),
    bodyFat: raw.bodyFat === '' || raw.bodyFat == null ? null : number(raw.bodyFat, 3, 65, 'Yağ oranı'),
    meals: number(raw.meals, 2, 6, 'Günlük öğün sayısı', true),
    preference: choice(raw.preference, ['mixed', 'vegetarian', 'vegan', 'pescatarian'], 'Beslenme tercihini'),
    budget: choice(raw.budget, ['economy', 'standard', 'flexible'], 'Bütçe seviyesini'),
    strategy: choice(raw.strategy, Object.keys(STRATEGIES), 'Diyet stratejisini'),
    cycle: training > 0 && raw.cycle === true,
    allergies: [],
    trainingDays: [],
  };
  if (!Number.isFinite(dateMs(inputs.date)) || Math.abs(daysBetween(today, inputs.date)) > 1096) {
    throw new DietError('En fazla üç yıl aralıkta geçerli bir hedef tarihi seç.');
  }
  if (Array.isArray(raw.allergies)) {
    if (raw.allergies.includes('other')) expert('Katalogda tanımlı olmayan alerji için otomatik menü oluşturulamıyor.');
    inputs.allergies = [...new Set(raw.allergies.map(v => choice(v, ALLERGENS, 'Alerji grubunu')))].sort();
  }
  if (Array.isArray(raw.trainingDays) && raw.trainingDays.length) {
    inputs.trainingDays = [...new Set(raw.trainingDays.map(v => number(v, 0, 6, 'Antrenman günü', true)))].sort();
    if (inputs.trainingDays.length !== inputs.training) throw new DietError('Seçili antrenman günleri haftalık sayıyla aynı olmalı.');
  } else {
    inputs.trainingDays = Array.from({length: inputs.training}, (_, i) => Math.floor(i * 7 / inputs.training));
  }
  checkWeight(inputs, inputs.weight);
  return inputs;
}

export function checkWeight(inputs, weight) {
  const kg = number(weight, 25, 300, 'Mevcut kilo');
  const height2 = (inputs.height / 100) ** 2;
  const bmi = kg / height2, targetBmi = inputs.target / height2;
  if (bmi < 18.5 || bmi >= 40 || targetBmi < 18.5 || targetBmi >= 40) {
    expert('Mevcut ya da hedef kilo otomatik plan için kullanılan BKİ aralığının dışında.');
  }
  if (inputs.target < kg - .2 && (targetBmi < 19 ||
    (inputs.bodyFat !== null && inputs.bodyFat < (inputs.sex === 'm' ? 10 : 18)))) {
    expert('Düşük hedef kilo veya düşük yağ oranıyla otomatik kalori açığı oluşturulamıyor.');
  }
}

export const mifflin = (weight, height, age, sex) => 10 * weight + 6.25 * height - 5 * age + (sex === 'm' ? 5 : -161);

export function dietDeadline(inputs, today, weight = inputs.weight) {
  const difference = inputs.target - weight;
  const days = daysBetween(today, inputs.date);
  return {
    difference, days,
    theoretical: days > 0 ? difference * KCAL_PER_KG / days : null,
    neededWeek: days > 0 ? difference * 7 / days : null,
  };
}

function expenditure(inputs, weight, anchor) {
  const bmr = mifflin(weight, inputs.height, inputs.age, inputs.sex);
  const walking = clamp(inputs.steps - 3000, 0, 14000) * weight * .00035;
  const exercise = inputs.training * weight * 2.5 / 7;
  const adaptation = clamp((anchor - weight) / anchor * .45, 0, .08);
  const tdee = (bmr * ACTIVITY[inputs.activity] + walking + exercise) * (1 - adaptation);
  return { bmr, tdee, adaptation };
}

function macroBase(inputs, weight) {
  const basis = Math.min(weight, 27 * (inputs.height / 100) ** 2);
  const rate = inputs.training ? (inputs.strategy === 'preserve' ? 2 : 1.8) : (inputs.strategy === 'preserve' ? 1.6 : 1.4);
  return { protein: Math.round(basis * rate), fatFloor: Math.ceil(basis * .65) };
}
function bounds(inputs, weight, anchor, direction) {
  const energy = expenditure(inputs, weight, anchor);
  const base = macroBase(inputs, weight);
  const floor = Math.ceil(Math.max(energy.bmr, inputs.sex === 'm' ? 1500 : 1400,
    4 * base.protein + 9 * base.fatFloor + 4 * 130, (4 * base.protein + 4 * 130) / .78));
  const strategy = STRATEGIES[inputs.strategy], tdee = energy.tdee;
  const loss = Math.min(strategy.deficit, tdee * strategy.share, weight * strategy.lossRate * KCAL_PER_KG / 7);
  const gain = Math.min(350, tdee * .12, weight * .00375 * KCAL_PER_KG / 7);
  const min = Math.max(floor, Math.ceil(tdee - loss));
  const max = Math.min(4500, Math.max(floor, Math.floor(tdee + gain)));
  if (min > max || (direction < 0 && min >= tdee)) {
    return { ...energy, min, max, blocked: true, ...base };
  }
  return { ...energy, min, max, blocked: false, ...base };
}

function macros(kcal, base) {
  const protein = base.protein;
  const fat = Math.min(Math.max(base.fatFloor, Math.round(kcal * .25 / 9)), Math.floor((kcal - protein * 4 - 520) / 9));
  const carbs = (kcal - protein * 4 - fat * 9) / 4;
  return { kcal, protein, carbs, fat, fiber: Math.round(kcal * .014) };
}

function targets(inputs, rules, kcal, direction) {
  const n = inputs.trainingDays.length;
  const canCycle = inputs.cycle && n > 0 && n < 7;
  const min = Math.max(rules.min, direction > 0 ? Math.ceil(rules.tdee) : 0);
  const max = Math.min(rules.max, direction < 0 ? Math.floor(rules.tdee) : 4500);
  const split = canCycle ? Math.max(0, Math.min(28, Math.floor((max - kcal) / (7 - n)), Math.floor((kcal - min) / n))) : 0;
  return {
    average: macros(kcal, rules),
    training: macros(kcal + split * (7 - n), rules),
    rest: macros(kcal - split * n, rules),
    cycled: split > 0,
  };
}

// The projection keeps the chosen pace within the limits recalculated for the projected weight.
function forecast(inputs, startDay, weight, anchor, dailyBalance, direction) {
  const points = [{ date: startDay, weight }];
  if (!direction) return { date: startDay, points };
  for (let day = 1; day <= 1095; day++) {
    const rules = bounds(inputs, weight, anchor, direction);
    const available = direction < 0 ? rules.tdee - rules.min : rules.max - rules.tdee;
    const balance = Math.min(available, dailyBalance);
    if (balance < 15) break;
    weight += direction * balance / KCAL_PER_KG;
    if ((inputs.target - weight) * direction <= .05) {
      const date = dayAfter(startDay, day);
      points.push({ date, weight: inputs.target });
      return { date, points };
    }
    if (day % 7 === 0) points.push({ date: dayAfter(startDay, day), weight });
  }
  return { date: null, points };
}

function intakeForDeadline(date, maintenance, limit, direction, project) {
  let low = 0, high = Math.abs(limit - maintenance);
  while (low < high) {
    const change = Math.floor((low + high) / 2);
    const { date: eta } = project(maintenance + change * direction);
    if (eta && eta <= date) high = change;
    else low = change + 1;
  }
  return maintenance + low * direction;
}

export function calculateDiet(inputs, today, options = {}) {
  const weight = options.weight ?? inputs.weight;
  const anchor = options.anchor ?? weight;
  const deadline = dietDeadline(inputs, today, weight);
  const { difference, days, theoretical } = deadline;
  const direction = Math.abs(difference) < .2 ? 0 : Math.sign(difference);
  checkWeight(inputs, weight);
  const rules = bounds(inputs, weight, anchor, direction);
  if (rules.blocked) expert('Hesaplanan asgari alımın üzerinde uygulanabilir bir kalori açığı bulunamadı.');
  const project = intake => forecast(inputs, today, weight, anchor, (intake - rules.tdee) * direction, direction);
  const limit = direction < 0 ? rules.min : rules.max;
  const maintenance = clamp(Math.round(rules.tdee), rules.min, rules.max);
  const fastest = project(limit);
  const feasible = direction === 0 || (days > 0 && fastest.date !== null && fastest.date <= inputs.date);
  const strategy = STRATEGIES[inputs.strategy];
  let kcal = maintenance;
  if (options.kcal != null) kcal = clamp(options.kcal, rules.min, rules.max);
  else if (direction && inputs.strategy === 'deadline') {
    kcal = feasible ? intakeForDeadline(inputs.date, maintenance, limit, direction, project) : limit;
  } else if (direction) {
    const typical = direction < 0 ? strategy.typical : 275;
    const requested = theoretical === null ? typical : Math.min(typical, Math.abs(theoretical));
    kcal = clamp(Math.round(rules.tdee + direction * requested), rules.min, rules.max);
  }
  const balance = kcal - rules.tdee;
  const projection = project(kcal);
  return {
    ...deadline, weight, direction, bmr: rules.bmr, tdee: rules.tdee, floor: rules.min, ceiling: rules.max,
    theoreticalKcal: theoretical === null ? null : rules.tdee + theoretical,
    expectedWeek: balance * 7 / KCAL_PER_KG,
    earliest: fastest.date, eta: projection.date, points: projection.points,
    feasible,
    targetAdjusted: direction !== 0 && (!projection.date || projection.date > inputs.date),
    targets: targets(inputs, rules, kcal, direction),
  };
}

export function strengthSummary(older, newer) {
  const scores = days => {
    const map = new Map();
    for (const day of days) {
      for (const move of day.lift?.ex || []) {
        if (typeof move?.n !== 'string' || !Array.isArray(move.s)) continue;
        const name = move.n.trim().toLocaleLowerCase('tr');
        for (const set of move.s) {
          const reps = Number(set?.r), weight = Number(set?.w);
          if (!name || !Number.isFinite(reps) || reps <= 0 || !Number.isFinite(weight) || weight < 0) continue;
          const key = name + (weight ? ':kg' : ':bw');
          const score = weight ? weight * (1 + Math.min(reps, 12) / 30) : reps;
          map.set(key, Math.max(map.get(key) || 0, score));
        }
      }
    }
    return map;
  };
  const a = scores(older), b = scores(newer);
  const matched = [...b].filter(([key]) => a.has(key)).map(([key, score]) => (score / a.get(key) - 1) * 100);
  return { matched: matched.length, change: mean(matched) };
}

export function reviewDiet(plan, today, daily) {
  const collect = offset => Array.from({length: 7}, (_, i) => daily[dayAfter(today, offset + i)] || {});
  const prev = collect(-14), next = collect(-7);
  const weights = days => days.map(x => x.weight).filter(x => Number.isFinite(x) && x >= 25 && x <= 300);
  const steps = days => days.map(x => x.steps).filter(x => Number.isFinite(x) && x >= 0 && x <= 100000);
  const oldWeights = weights(prev), newWeights = weights(next), oldSteps = steps(prev), newSteps = steps(next);
  const logged = next.filter(x => Number.isFinite(x.kcal) && x.kcal > 0);
  const goal = row => plan.calculation.targets[row.treatment] || plan.calculation.targets.average;
  const adherence = logged.length ? logged.filter(row => Math.abs(row.kcal - goal(row).kcal) <= goal(row).kcal * .10).length / logged.length : null;
  const current = mean(newWeights), previous = mean(oldWeights);
  const change = current === null || previous === null ? null : current - previous;
  const strength = strengthSummary(prev, next);
  const performance = days => mean(days.map(x=>x.performance).filter(Number.isFinite));
  const pastPerformance = performance(prev), recentPerformance = performance(next);
  const performanceChange = pastPerformance === null || recentPerformance === null ? null : recentPerformance - pastPerformance;
  const stepChange = oldSteps.length >= 4 && newSteps.length >= 4 && mean(oldSteps) > 0 ? mean(newSteps) / mean(oldSteps) - 1 : null;
  const enough = newWeights.length >= 3 && oldWeights.length >= 3 && logged.length >= 5
    && prev.filter(row => row.kcal > 0).length >= 5 && daysBetween(plan.began, today) >= 14;
  const report = { current, previous, change, weightDays: newWeights.length, previousWeightDays: oldWeights.length,
    foodDays: logged.length, previousFoodDays: prev.filter(row => row.kcal > 0).length, adherence,
    trainingDays: next.filter(row => row.trained || row.lift?.ex?.some(e => Array.isArray(e?.s) && e.s.some(s => Number(s?.r) > 0))).length,
    strength, recentPerformance, performanceChange, steps: mean(newSteps), stepDays: newSteps.length, stepChange, days: daysBetween(today, plan.inputs.date),
    enough, suggestion: null, reason: '' };
  if (plan.status !== 'active') report.reason = 'Kalori önerisi için planı sürdür.';
  else if (!enough) report.reason = 'Öneri için son iki tamamlanmış 7 günlük dönemin her birinde en az 3 tartı ve 5 yemek kaydı gerekir.';
  else if (daysBetween(plan.effective, today) < 7) report.reason = 'Yeni hedefi en az 7 tamamlanmış gün izle.';
  else if (adherence < .8) report.reason = 'Kayıtlı günlerde hedefe uyum düşük. Kalori değişikliği önermiyoruz.';
  else if ((plan.inputs.target - current) * plan.calculation.direction <= .2) report.reason = 'Hedefe yakınsın. Yeni bir koruma planı oluşturabilirsin.';
  else {
    const desired = plan.calculation.expectedWeek, actual = change;
    let adjustment = Math.abs(actual - desired) >= .25 ? (actual > desired ? -100 : 100) : 0;
    if (adjustment < 0 && (strength.change < -5 || performanceChange <= -1 || stepChange < -.15 || actual < -current * .008)) {
      adjustment = 0;
      report.reason = 'Hızlı kayıp, güç düşüşü veya adım azalması varken daha düşük kalori önermiyoruz.';
    }
    const oldKcal = plan.calculation.targets.average.kcal;
    if (adjustment) {
      try {
        const nextPlan = calculateDiet(plan.inputs, today, { weight: current, anchor: plan.startWeight, kcal: oldKcal + adjustment });
        const kcal = nextPlan.targets.average.kcal;
        if (Math.abs(kcal - oldKcal) <= 100 && Math.sign(kcal - oldKcal) === Math.sign(adjustment)) {
          report.suggestion = { kcal, currentWeight: current };
        }
      } catch (error) {
        if (!(error instanceof DietError)) throw error;
        report.reason = error.message;
      }
    }
    if (!report.reason) report.reason = report.suggestion
      ? 'İki haftalık ortalama ile planlanan hız ayrıştı. Günlük hedef için en fazla 100 kcal değişiklik öneriyoruz.'
      : 'Bu hafta için güvenli bir kalori değişikliği önerilmiyor.';
  }
  return report;
}
