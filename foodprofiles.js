import { createHash } from 'node:crypto';
import { applyMealNutrition, energyCheck, nutrientValues, nutritionEvidence, plausibleProfile, portionNutrition, quantity } from './public/nutrition.js';

export function createFoodProfiles(db, localFoods) {
  db.exec('CREATE TABLE IF NOT EXISTS food_profiles (id TEXT PRIMARY KEY, data TEXT NOT NULL)');
  const getProfile = db.prepare('SELECT data FROM food_profiles WHERE id = ?');
  const insert = db.prepare('INSERT OR IGNORE INTO food_profiles (id, data) VALUES (?, ?)');

  function read(id) {
    const row = getProfile.get(id);
    return row ? JSON.parse(row.data) : null;
  }

  function remember(profile) {
    if (!profile) return null;
    const {id, source, name, url, kcalDerived, trace, partial} = profile;
    const existing = read(id);
    if (existing) return existing;
    const per100 = nutrientValues(profile.per100);
    if (!plausibleProfile(per100, trace) || (source === 'Open Food Facts' && energyCheck(per100)?.flagged)) return null;
    insert.run(id, JSON.stringify({id, source, name, url, kcalDerived, trace, partial, per100}));
    return read(id);
  }

  function get(id) {
    return read(id) || remember(localFoods.profileById(id));
  }

  function barcodeId(code) {
    return /^\d{8,14}$/.test(code) ? 'off:' + code.padStart(14, '0') : null;
  }

  function barcodeProfile(product) {
    const id = barcodeId(product.id);
    return id ? remember({id, source:'Open Food Facts', name:[product.brand, product.name].filter(Boolean).join(' '),
      url:'https://world.openfoodfacts.org/product/' + product.id, per100:product.per100}) : null;
  }

  function reference(candidate) {
    if (candidate.source === 'off') return barcodeProfile(candidate);
    const id = String(candidate.id);
    const bundled = get(`usda:${id}:sr2018-v2`) || get(`usda:${id}:sr2018`);
    return bundled || remember({id:`usda:${id}:fdc-v2`, source:'USDA', name:candidate.name, per100:candidate.per100, kcalDerived:candidate.kcalDerived, partial:candidate.partial,
      url:`https://fdc.nal.usda.gov/food-details/${id}/nutrients`});
  }

  function catalog(item) {
    if (item.src === 'off') return barcodeProfile({...item, id:item.code});
    const variant = [item.restaurant, item.name, item.servingG, item.servingTxt, item.per100];
    const id = 'menu:' + createHash('sha256').update(JSON.stringify(variant)).digest('hex');
    return remember({id, source:'Restoran menüsü', name:`${item.restaurant} · ${item.name}`, per100:item.per100});
  }

  function normalizeDocument(id, data) {
    const normalize = (record, inLibrary) => {
      if (!record || record.v !== 3) return;
      const grams = quantity(record.g);
      if (!grams) throw new RangeError('Besin gramajı 0 ile 5000 arasında olmalı.');
      const profile = typeof record.foodId === 'string' && get(record.foodId);
      const per100 = profile?.per100 || nutrientValues(record.per100);
      if (profile) {
        record.basis = profile.source;
        if (profile.partial?.length) record.nutritionPartial = profile.partial;
        else delete record.nutritionPartial;
        if (profile.trace?.length) record.nutritionTrace = profile.trace;
        else delete record.nutritionTrace;
      }
      else if (record.foodId) {
        if (!plausibleProfile(per100)) throw new RangeError('Besin referansı veya yedekteki 100 g değerleri bulunamadı.');
        delete record.foodId;
        record.basis = 'yedekten aktarılan değerler';
      }
      record.nutritionEvidence = nutritionEvidence(record.basis, record.foodId);
      if (inLibrary) {
        record.g = grams;
        record.per100 = per100;
        record.n = portionNutrition(per100, grams);
      } else applyMealNutrition(record, grams, per100);
    };
    if (id === 'core' && Array.isArray(data.lib)) data.lib.forEach(record => normalize(record, true));
    if (id.startsWith('m-')) {
      for (const day of Object.values(data.days || {})) {
        if (Array.isArray(day?.meals)) day.meals.forEach(record => normalize(record, false));
      }
    }
    return data;
  }

  return { get, remember, reference, barcodeProfile, catalog, normalizeDocument };
}
