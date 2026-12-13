export const MACROS = ['kcal', 'protein', 'carbs', 'fat'];
export const NUTRIENTS = [...MACROS, 'sat', 'mono', 'poly', 'omega3', 'omega6', 'ala', 'la', 'sugar', 'fiber', 'chol', 'sodium', 'potassium', 'calcium', 'phosphorus', 'iron', 'magnesium', 'zinc', 'copper', 'manganese', 'selenium', 'iodine', 'chromium', 'molybdenum', 'chloride', 'fluoride', 'vitA', 'retinol', 'vitC', 'vitD', 'vitE', 'syntheticVitE', 'vitK', 'b1', 'b2', 'b3', 'niacinEquivalent', 'addedNiacin', 'b5', 'b6', 'b7', 'b12', 'folate', 'folicAcid', 'choline', 'alcohol'];

export function quantity(value) {
  if (typeof value === 'number') return value > 0 && value <= 5000 ? value : null;
  const text = String(value ?? '').trim().replace(',', '.');
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null;
  const n = Number(text);
  return n > 0 && n <= 5000 ? n : null;
}

export function nutrientAmount(value) {
  const n = typeof value === 'number' ? value :
    typeof value === 'string' && /^\+?(?:\d+(?:[.,]\d*)?|[.,]\d+)(?:e[+-]?\d+)?$/i.test(value.trim())
      ? Number(value.trim().replace(',', '.')) : NaN;
  return Number.isFinite(n) && n >= 0 ? n : undefined;
}

export function nutrientValues(values) {
  return Object.fromEntries(NUTRIENTS.flatMap(key => {
    const n = nutrientAmount(values?.[key]);
    return n === undefined ? [] : [[key, n]];
  }));
}

export function scaleNutrition(values, factor) {
  return Object.fromEntries(Object.entries(nutrientValues(values)).map(([key, value]) => [key, value * factor]));
}

export const portionNutrition = (per100, grams) => scaleNutrition(per100, grams / 100);

export function sumNutrition(rows, keys = NUTRIENTS) {
  const total = Object.fromEntries(keys.map(key => [key, 0]));
  for (const row of Array.isArray(rows) ? rows : []) {
    for (const key of keys) {
      total[key] += nutrientAmount(row?.[key]) ?? 0;
    }
  }
  return total;
}

export function nutritionCoverage(rows, keys = NUTRIENTS) {
  return Object.fromEntries(keys.map(key => {
    const values = rows.map(row => nutrientAmount(row?.[key])).filter(value => value !== undefined);
    return [key, {amount: values.length ? values.reduce((sum, value) => sum + value, 0) : null,
      partial: values.length > 0 && (values.length < rows.length || rows.some(row => row?.nutritionPartial?.includes(key))),
      trace: rows.some(row => row?.nutritionTrace?.includes(key))}];
  }));
}

export function nutritionEvidence(basis, foodId) {
  if (foodId) return /^(off|menu|manufacturer):/.test(foodId) ? 'label' : 'reference';
  if (basis === 'etiket' || basis === 'etiket okuma') return 'label';
  if (['manuel', 'kullanıcı', 'kullanıcı girdisi', 'elle'].includes(basis)) return 'manual';
  return ['fotoğraf', 'tahmin', 'veri tabanı'].includes(basis) ? 'estimate' : 'unknown';
}

export function supplementNutrition(supplements) {
  return Object.values(supplements || {}).flatMap(entry => {
    const doses = nutrientAmount(entry?.c);
    return doses ? [scaleNutrition(entry.n, doses)] : [];
  });
}

export const carbsForEnergy = (kcal, protein, fat) => (kcal - protein * 4 - fat * 9) / 4;

export function usesSeparateActivity(goals, preference = false) {
  if (typeof goals.burnBase === 'boolean') return goals.burnBase;
  const bmr = nutrientAmount(goals.bmr), tdee = nutrientAmount(goals.tdee);
  return bmr && tdee ? Math.abs(tdee - bmr * 1.2) <= 2 : preference;
}

export function calorieBalance(intake, burn, goals, separate) {
  const activity = separate ? burn : 0;
  const compared = intake - activity;
  const tdee = nutrientAmount(goals.tdee);
  return {
    compared, net:intake - burn, left:(nutrientAmount(goals.kcal) ?? 0) - compared,
    expenditure:tdee ? tdee + activity : null, deficit:tdee ? tdee - compared : null,
  };
}

export function plausibleProfile(per100, trace = []) {
  return MACROS.every(key => (Number.isFinite(per100[key]) && per100[key] >= 0) || (key !== 'kcal' && trace.includes(key)))
    && per100.kcal <= 905 && (per100.protein ?? 0) + (per100.carbs ?? 0) + (per100.fat ?? 0) <= 105;
}

export function energyCheck(per100) {
  if (!MACROS.every(key => Number.isFinite(per100[key]))) return null;
  const fiber = per100.fiber || 0;
  const computed = 4 * (per100.protein + per100.carbs) + 9 * per100.fat + 7 * (per100.alcohol || 0);
  const low = computed - 4 * Math.min(fiber, per100.carbs);
  const high = computed + 2 * fiber;
  const difference = Math.max(0, low - per100.kcal, per100.kcal - high);
  return { computed, difference, flagged: difference > Math.max(15, computed * .15) };
}

export function roundNutrition(value, digits = 0) {
  const factor = 10 ** digits;
  return Math.round(value * factor) / factor;
}

export function applyMealNutrition(meal, grams, per100) {
  for (const key of NUTRIENTS) delete meal[key];
  Object.assign(meal, portionNutrition(per100, grams), {g: grams, per100});
  return meal;
}
