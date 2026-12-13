import { readFileSync } from 'node:fs';
import { DatabaseSync } from 'node:sqlite';
import { MACROS, NUTRIENTS, energyCheck, nutrientAmount, nutrientValues, plausibleProfile, quantity, scaleNutrition } from '../public/nutrition.js';

const readJson = name => JSON.parse(readFileSync(new URL('../localdata/' + name, import.meta.url), 'utf8'));
const seen = new Set(), descriptions = new Map();
const updates = readJson('usda-nutrient-updates.json');
const bundled = {rows:0, duplicateIds:0, repeatedDescriptions:0, invalidMacros:0, energyFlags:0, sourceUpdates:Object.keys(updates).length};
const coverage = Object.fromEntries(NUTRIENTS.map(key=>[key,{reported:0,zero:0,trace:0}]));
for (const food of [...readJson('foods.json').foods, ...readJson('verified-foods.json')]) {
  const update = updates[food.id];
  const label = food.d || food.name, values = {...(food.p || food.per100), ...update?.values};
  for (const key of update?.omit || []) delete values[key];
  bundled.rows++;
  if (seen.has(food.id)) bundled.duplicateIds++;
  seen.add(food.id);
  descriptions.set(label, (descriptions.get(label) || 0) + 1);
  if (!plausibleProfile(values,food.trace)) bundled.invalidMacros++;
  if (energyCheck(values)?.flagged) bundled.energyFlags++;
  for (const [key,count] of Object.entries(coverage)) {
    const value=nutrientAmount(values[key]);
    if(value!==undefined)count.reported++;
    if(value===0)count.zero++;
    if(food.trace?.includes(key))count.trace++;
  }
}
bundled.repeatedDescriptions = [...descriptions.values()].filter(n => n > 1).length;
const report = {bundled,coverage};

if (process.argv[2]) {
  const db = new DatabaseSync(process.argv[2], {readOnly:true});
  try {
    const profiles = {rows:0, invalidMacros:0, energyFlags:0};
    if (db.prepare("SELECT 1 FROM sqlite_master WHERE name='food_profiles' AND type='table'").get()) {
      for (const row of db.prepare('SELECT data FROM food_profiles').iterate()) {
        const food = JSON.parse(String(row.data));
        profiles.rows++;
        if (!plausibleProfile(food.per100,food.trace)) profiles.invalidMacros++;
        if (energyCheck(food.per100)?.flagged) profiles.energyFlags++;
      }
    }
    const meals = {legacy:0, referenceBased:0, sameDayConflicts:0, energyFlags:0}, groups = new Map();
    for (const row of db.prepare("SELECT user_id, data FROM docs WHERE id LIKE 'm-%'").iterate()) {
      for (const [date, day] of Object.entries(JSON.parse(String(row.data)).days || {})) {
        for (const meal of Array.isArray(day?.meals) ? day.meals : []) {
          if (meal.foodId) meals.referenceBased++;
          if (meal.v !== 3) meals.legacy++;
          const grams = quantity(meal.g);
          if (!grams || typeof meal.name !== 'string') continue;
          const norm = meal.name.trim().toLocaleLowerCase('tr').replace(/\s+/g, ' ');
          const key = JSON.stringify([row.user_id, date, meal.foodId || norm, grams]);
          const values = nutrientValues(meal);
          if (!groups.has(key)) groups.set(key, new Set());
          groups.get(key).add(JSON.stringify(MACROS.map(k => values[k])));
          const per100 = meal.per100 || scaleNutrition(values, 100 / grams);
          if (energyCheck(per100)?.flagged) meals.energyFlags++;
        }
      }
    }
    meals.sameDayConflicts = [...groups.values()].filter(values => values.size > 1).length;
    Object.assign(report, {profiles, meals});
  } finally { db.close(); }
}

if (process.argv[3]) {
  const db = new DatabaseSync(process.argv[3], {readOnly:true});
  try {
    const catalog = {rows:0, partialMacros:0, invalidMacros:0, energyFlags:0, duplicateGtins:0}, codes = new Set();
    for (const row of db.prepare('SELECT code, kcal, protein, carbs, fat, fiber FROM foods').iterate()) {
      catalog.rows++;
      if (MACROS.some(k => row[k] === null)) catalog.partialMacros++;
      else if (!plausibleProfile(row)) catalog.invalidMacros++;
      if (energyCheck(row)?.flagged) catalog.energyFlags++;
      if (!row.code) continue;
      const code = String(row.code).padStart(14, '0');
      if (codes.has(code)) catalog.duplicateGtins++;
      codes.add(code);
    }
    report.catalog = catalog;
  } finally { db.close(); }
}

console.log(JSON.stringify(report, null, 2));
