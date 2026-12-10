export const MACROS = ['kcal', 'protein', 'carbs', 'fat'];
export const NUTRIENTS = [...MACROS, 'sat', 'mono', 'poly', 'omega3', 'sugar', 'fiber', 'chol', 'sodium', 'potassium', 'calcium', 'phosphorus', 'iron', 'magnesium', 'zinc', 'copper', 'manganese', 'selenium', 'iodine', 'chromium', 'molybdenum', 'vitA', 'vitC', 'vitD', 'vitE', 'vitK', 'b1', 'b2', 'b3', 'b5', 'b6', 'b7', 'b12', 'folate', 'choline', 'alcohol'];

export function quantity(value) {
  if (typeof value === 'number') return value > 0 && value <= 5000 ? value : null;
  const text = String(value ?? '').trim().replace(',', '.');
  if (!/^(?:\d+(?:\.\d*)?|\.\d+)$/.test(text)) return null;
  const n = Number(text);
  return n > 0 && n <= 5000 ? n : null;
}

export function nutrientValues(values) {
  return Object.fromEntries(NUTRIENTS.flatMap(key => {
    const value = values?.[key];
    if ((typeof value !== 'number' && typeof value !== 'string') || String(value).trim() === '') return [];
    const n = Number(String(value).replace(',', '.'));
    return Number.isFinite(n) && n >= 0 ? [[key, n]] : [];
  }));
}

export function scaleNutrition(values, factor) {
  return Object.fromEntries(Object.entries(values).map(([key, value]) => [key, value * factor]));
}

export const portionNutrition = (per100, grams) => scaleNutrition(per100, grams / 100);

export function sumNutrition(rows, keys = NUTRIENTS) {
  const total = Object.fromEntries(keys.map(key => [key, 0]));
  for (const row of rows) {
    for (const key of keys) {
      const value = typeof row[key] === 'number' ? row[key] : parseFloat(String(row[key] ?? '').replace(',', '.'));
      if (Number.isFinite(value)) total[key] += value;
    }
  }
  return total;
}

export function plausibleProfile(per100) {
  return MACROS.every(key => Number.isFinite(per100[key]) && per100[key] >= 0)
    && per100.kcal <= 905 && per100.protein + per100.carbs + per100.fat <= 105;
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
