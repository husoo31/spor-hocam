import { DietError } from './diet-engine.js';
import { portionNutrition, sumNutrition } from './public/nutrition.js';

const NUTRIENTS = ['kcal', 'protein', 'carbs', 'fat', 'fiber'];
// Names describe the weighing state of the USDA record. Prices are relative within this list.
const PANTRY = [
  [173424, 'Haşlanmış yumurta', 'protein', 'vegetarian', 'egg', 1, 50, 200],
  [170894, 'Sade süzme yoğurt, yağsız', 'protein', 'vegetarian', 'dairy', 1, 70, 350],
  [172182, 'Az yağlı cottage peyniri', 'protein', 'vegetarian', 'dairy', 2, 60, 300],
  [171477, 'Fırında pişmiş tavuk göğsü', 'protein', 'mixed', '', 1, 60, 250],
  [171794, 'Tavada kavrulmuş dana kıyma (%10 yağlı çiğ üründen)', 'protein', 'mixed', '', 2, 60, 240],
  [175168, 'Pişmiş somon', 'protein', 'pescatarian', 'fish', 3, 60, 240],
  [173709, 'Suda ton balığı, süzülmüş', 'protein', 'pescatarian', 'fish', 2, 50, 180],
  [172475, 'Sert tofu, pişirmeden önce tart', 'protein', 'vegan', 'soy', 2, 70, 340],
  [174271, 'Haşlanmış soya fasulyesi, sade', 'protein', 'vegan', 'soy', 1, 60, 320],
  [172421, 'Haşlanmış mercimek, sade', 'protein', 'vegan', 'legumes', 1, 70, 300],
  [173757, 'Haşlanmış nohut, sade', 'protein', 'vegan', 'legumes', 1, 70, 280],
  [173735, 'Haşlanmış siyah fasulye, sade', 'protein', 'vegan', 'legumes', 1, 70, 280],
  [168878, 'Pişmiş beyaz pirinç, sade', 'starch', 'vegan', '', 1, 35, 350],
  [170287, 'Pişmiş bulgur, sade', 'starch', 'vegan', 'gluten', 1, 40, 350],
  [168917, 'Pişmiş kinoa, sade', 'starch', 'vegan', '', 2, 40, 320],
  [173904, 'Yulaf ezmesi, kuru tart', 'starch', 'vegan', 'gluten', 1, 20, 125],
  [170438, 'Haşlanmış patates', 'starch', 'vegan', '', 1, 60, 420],
  [169967, 'Haşlanmış brokoli, sade', 'vegetable', 'vegan', '', 1, 60, 240],
  [170393, 'Çiğ havuç', 'vegetable', 'vegan', '', 1, 50, 230],
  [170457, 'Çiğ domates', 'vegetable', 'vegan', '', 1, 65, 250],
  [173944, 'Muz, kabuksuz', 'fruit', 'vegan', '', 1, 60, 200],
  [171688, 'Elma, kabuklu', 'fruit', 'vegan', '', 1, 65, 220],
  [169097, 'Portakal, yenebilir kısım', 'fruit', 'vegan', '', 1, 65, 230],
  [171413, 'Zeytinyağı', 'fat', 'vegan', '', 1, 3, 24],
  [171705, 'Çiğ avokado, yenebilir kısım', 'fat', 'vegan', '', 3, 30, 165],
  [170567, 'Çiğ badem', 'fat', 'vegan', 'nuts', 2, 10, 50],
  [170556, 'Kuru kabak çekirdeği içi', 'fat', 'vegan', 'seeds', 1, 10, 50],
];
const LEVEL = { vegan: 0, vegetarian: 1, pescatarian: 2, mixed: 3 };
const BUDGET = { economy: 1, standard: 2, flexible: 3 };
const TYPES = {
  breakfast: ['Kahvaltı', ['protein', 'starch', 'fruit', 'fat']],
  lunch: ['Öğle', ['protein', 'starch', 'vegetable', 'fat']],
  dinner: ['Akşam', ['protein', 'starch', 'vegetable', 'fat']],
  snack: ['Ara öğün', ['protein', 'fruit', 'fat']],
  presport: ['Antrenman öncesi', ['starch', 'fruit']],
  postsport: ['Antrenman sonrası', ['protein', 'starch']],
};
const BASE = ['lunch', 'dinner'];
const OPTIONAL = ['breakfast', 'snack', 'snack', 'snack'];
const TRAINING = ['breakfast', 'postsport', 'presport', 'snack'];

function mealTypes(count, training) {
  const types = BASE.concat((training ? TRAINING : OPTIONAL).slice(0, count - 2));
  return ['breakfast', 'lunch', 'presport', 'postsport', 'snack', 'dinner'].flatMap(t => types.filter(x => x === t));
}

export function menuFoods(inputs, profiles) {
  return PANTRY.flatMap(([fdcId, name, group, preference, allergen, budget, min, max]) => {
    if (LEVEL[preference] > LEVEL[inputs.preference] || budget > BUDGET[inputs.budget] || (allergen && inputs.allergies.includes(allergen))
      || (allergen === 'soy' && inputs.allergies.includes('legumes'))) return [];
    const id = 'usda:' + fdcId + ':sr2018';
    const profile = profiles.get(id);
    if (!profile || !NUTRIENTS.every(k => Number.isFinite(profile.per100[k]))) return [];
    return [{ id, name, group, min, max, per100: profile.per100, source: profile.source }];
  });
}

const lookup = foods => new Map(foods.map(food => [food.id, food]));

export function menuTotals(meals, foodById) {
  return sumNutrition(meals.flatMap(meal => meal.items.map(item => {
    const food = foodById.get(item.foodId);
    if (!food) throw new DietError('Menüdeki besin seçilen tercihlerle uyumlu değil.');
    return portionNutrition(food.per100, item.grams);
  })), NUTRIENTS);
}

function menuScore(total, target, limits) {
  const miss = (k, weight, fraction = 1) => weight * ((total[k] - target[k] * fraction) / Math.max(target[k], 1)) ** 2;
  const outside = Math.max(0, limits.floor - total.kcal, total.kcal - limits.ceiling) / target.kcal;
  const lowFiber = Math.max(0, target.fiber - total.fiber) / target.fiber;
  return miss('kcal', 24) + miss('protein', 6) + miss('carbs', 2) + miss('fat', 2) + lowFiber ** 2 + 4000 * outside ** 2;
}

function portions(meals, foodById, target, calculation) {
  const items = meals.flatMap(m => m.items);
  let total = menuTotals(meals, foodById);
  let score = menuScore(total, target, calculation);
  for (const stride of [40, 15, 5, 1]) {
    for (let pass = 0; pass < 12; pass++) {
      let changed = false;
      for (const item of items) {
        const food = foodById.get(item.foodId);
        for (const direction of [1, -1]) {
          const grams = Math.max(food.min, Math.min(food.max, item.grams + direction * stride));
          if (grams === item.grams) continue;
          const next = Object.fromEntries(NUTRIENTS.map(k => [k, total[k] + food.per100[k] * (grams - item.grams) / 100]));
          const nextScore = menuScore(next, target, calculation);
          if (nextScore < score - 1e-8) {
            item.grams = grams;
            total = next;
            score = nextScore;
            changed = true;
          }
        }
      }
      if (!changed) break;
    }
  }
  return menuTotals(meals, foodById);
}

export function weeklyMenu(inputs, calculation, foods) {
  const groups = new Map();
  for (const food of foods) {
    if (!groups.has(food.group)) groups.set(food.group, []);
    groups.get(food.group).push(food);
  }
  const foodById = lookup(foods);
  return Array.from({length: 7}, (_, day) => {
    const training = inputs.trainingDays.includes(day);
    const target = calculation.targets[training ? 'training' : 'rest'];
    for (let offset = 0; offset < 12; offset++) {
      const meals = mealTypes(inputs.meals, training).map((type, mealIndex) => {
        const [label, base] = TYPES[type];
        const roles = inputs.meals === 2 ? [...base, 'protein', 'fruit'] :
          inputs.meals === 3 && type !== 'breakfast' ? [...base, 'protein'] : base;
        const items = roles.map((role, i) => {
          const choices = groups.get(role);
          if (!choices?.length) throw new DietError('Bütçe, beslenme tercihi ve alerjilerinle uyumlu tam menü oluşturulamadı.', 'diet_menu_limits', 422);
          const food = choices[(day + mealIndex * 2 + i + offset) % choices.length];
          return {foodId: food.id, grams: Math.round((food.min + food.max) / 2)};
        });
        return {type, label, items};
      });
      const totals = portions(meals, foodById, target, calculation);
      if (totals.kcal >= calculation.floor && totals.kcal <= calculation.ceiling && Math.abs(totals.kcal - target.kcal) <= target.kcal * .10
        && totals.protein >= target.protein * .80) {
        return { day, training, target, totals, meals };
      }
    }
    throw new DietError('Seçilen öğün sayısı ve tercihlerle kalori ve protein sınırlarını karşılayan menü bulunamadı. Uygun seçenekler için diyetisyenle görüşebilirsin.', 'diet_menu_limits', 422);
  });
}

export function editMenuDay(day, items, calculation, foods) {
  if (!Array.isArray(items) || items.length !== day.meals.flatMap(m => m.items).length) throw new DietError('Öğün kalemleri eksik.');
  const byId = lookup(foods);
  let index = 0;
  const meals = day.meals.map(meal => ({
    ...meal,
    items: meal.items.map(previous => {
      const input = items[index++];
      const candidate = byId.get(input?.foodId);
      const grams = Number(input?.grams);
      if (!candidate || candidate.group !== byId.get(previous.foodId)?.group || !Number.isFinite(grams)
        || grams < candidate.min || grams > candidate.max) {
        throw new DietError('Uygun bir alternatif ve besin için belirtilen aralıkta gramaj seç.');
      }
      return {foodId: candidate.id, grams};
    }),
  }));
  const totals = menuTotals(meals, byId);
  if (totals.kcal < calculation.floor || totals.kcal > calculation.ceiling) {
    throw new DietError('Günlük menü için ' + calculation.floor + '–' + calculation.ceiling + ' kcal aralığını koru.', 'diet_menu_limits', 422);
  }
  return {...day, meals, totals};
}
