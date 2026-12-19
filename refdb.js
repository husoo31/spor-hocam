// Referans besin veritabanları: USDA FoodData Central (genel besinler) ve Open Food Facts (paketli ürünler).
// Bu modül veri çeker, birimleri dönüştürür ve metne göre referans adayı sıralar.

import { nutrientAmount } from './public/nutrition.js';

const MONTH = 30 * 864e5;

/* ------------------------------------------------------------------ birimler */
const TO_G = { G: 1, MG: 1e-3, UG: 1e-6, MCG: 1e-6, 'µG': 1e-6 };
const KEY_UNIT = {
  kcal: 'kcal', protein: 'g', carbs: 'g', fat: 'g', sat: 'g', mono: 'g', poly: 'g', omega3: 'g', omega6: 'g', ala: 'g', la: 'g', sugar: 'g', fiber: 'g', alcohol: 'g',
  chol: 'mg', sodium: 'mg', potassium: 'mg', calcium: 'mg', phosphorus: 'mg', iron: 'mg', magnesium: 'mg', zinc: 'mg', copper: 'mg',
  manganese: 'mg', selenium: 'mcg', iodine: 'mcg', chromium: 'mcg', molybdenum: 'mcg', chloride: 'mg', fluoride: 'mg',
  vitA: 'mcg', retinol: 'mcg', vitC: 'mg', vitD: 'mcg', vitE: 'mg', vitK: 'mcg', b1: 'mg', b2: 'mg', b3: 'mg', niacinEquivalent: 'mg', addedNiacin: 'mg', b5: 'mg', b6: 'mg', b7: 'mcg', b12: 'mcg', folate: 'mcg', folicAcid: 'mcg', choline: 'mg',
};
const GRAMS_PER = { g: 1, mg: 1e-3, mcg: 1e-6 };
function convert(value, fromUnit, key) {
  const to = KEY_UNIT[key];
  if (to === 'kcal') return /^kcal$/i.test(fromUnit) ? value : null;
  const f = TO_G[String(fromUnit || '').trim().toUpperCase().replace(/Μ/g, 'U')];
  if (f === undefined) return null;
  return value * f / GRAMS_PER[to];
}

/* ------------------------------------------------------------------ USDA eşleme */
// Besin adı kalıbı (USDA'nın standart adları) → bizim anahtarımız. Kimliklere değil adlara güveniriz;
// kimlik yalnızca enerjide (1008 > 2047 > 2048) öncelik için kullanılır.
/** @type {[string, RegExp][]} */
const USDA_NAMES = [
  ['protein', /^protein$/i], ['fat', /^total lipid \(fat\)/i], ['carbs', /^carbohydrate, by difference/i],
  ['alcohol', /^alcohol, ethyl/i],
  ['fiber', /^fiber, total dietary/i], ['sugar', /^(sugars, total|total sugars)/i],
  ['sat', /^fatty acids, total saturated/i], ['mono', /^fatty acids, total monounsaturated/i], ['poly', /^fatty acids, total polyunsaturated/i],
  ['chol', /^cholesterol/i],
  ['sodium', /^sodium/i], ['potassium', /^potassium/i], ['calcium', /^calcium/i], ['phosphorus', /^phosphorus/i], ['iron', /^iron/i],
  ['magnesium', /^magnesium/i], ['zinc', /^zinc/i], ['copper', /^copper/i], ['manganese', /^manganese/i], ['selenium', /^selenium/i],
  ['iodine', /^iodine/i], ['chromium', /^chromium/i], ['molybdenum', /^molybdenum/i], ['chloride', /^chloride\b/i], ['fluoride', /^fluoride(?:, f)?$/i],
  ['vitC', /^vitamin c/i], ['vitA', /^vitamin a, rae/i], ['retinol', /^retinol$/i], ['vitD', /^vitamin d \(d2 \+ d3\)$/i], ['vitE', /^vitamin e \(alpha-tocopherol\)/i],
  ['vitK', /^vitamin k \(phylloquinone\)/i], ['b1', /^thiamin/i], ['b2', /^riboflavin/i], ['b3', /^niacin$/i], ['niacinEquivalent', /^niacin equivalent\b/i], ['addedNiacin', /^niacin, added$/i], ['b5', /^pantothenic acid/i],
  ['b6', /^vitamin b-6/i], ['b7', /^biotin/i], ['b12', /^vitamin b-12$/i], ['folate', /^folate, dfe/i], ['folicAcid', /^folic acid$/i], ['choline', /^choline, total/i],
];

export function mapUsdaNutrients(list) {
  const per100 = {}, fattyAcids = {3: new Map(), 6: new Map()};
  let kcalRank = 99, energyKj, tryptophan;
  for (const n of list || []) {
    const name = String(n.nutrientName || (n.nutrient && n.nutrient.name) || '');
    const unit = n.unitName || (n.nutrient && n.nutrient.unitName) || '';
    const id = n.nutrientId || (n.nutrient && n.nutrient.id);
    const val = nutrientAmount(n.value ?? n.amount);
    if (val === undefined) continue;
    if (/^energy/i.test(name)) {
      if (/^kcal$/i.test(unit)) {
        const rank = +id === 1008 ? 0 : +id === 2047 ? 1 : +id === 2048 ? 2 : 3;
        if (rank < kcalRank) { kcalRank = rank; per100.kcal = val; }
      } else if (/^kj$/i.test(unit) && (+id === 1062 || energyKj === undefined)) energyKj = val;
      continue;
    }
    if (/^tryptophan$/i.test(name)) tryptophan = convert(val, unit, 'protein');
    const totalFamily = /^fatty acids, total n-([36])/i.exec(name);
    const acid = /^(?:PUFA )?(\d+:\d+) n-([36])\b/i.exec(name);
    if (totalFamily || acid) {
      const family = totalFamily?.[1] || acid[2];
      const key = `omega${family}`;
      const grams = convert(val, unit, key);
      if (grams !== null) {
        if (totalFamily) per100[key] = grams;
        else fattyAcids[family].set(acid[1], grams);
      }
      continue;
    }
    for (const [key, re] of USDA_NAMES) {
      if (re.test(name)) {
        if (per100[key] !== undefined && key !== 'carbs') break;
        const v = convert(val, unit, key);
        if (v !== null) per100[key] = v;
        break;
      }
    }
  }
  const partial = [];
  for (const [family, acids] of Object.entries(fattyAcids)) {
    const key = `omega${family}`;
    if (per100[key] === undefined && acids.size) {
      const known = [...acids.values()].reduce((sum, grams) => sum + grams, 0);
      if (known > 0 || per100.poly === 0) {
        per100[key] = known;
        if (per100.poly !== 0) partial.push(key);
      }
    }
  }
  if (fattyAcids[3].has('18:3')) per100.ala = fattyAcids[3].get('18:3');
  if (fattyAcids[6].has('18:2')) per100.la = fattyAcids[6].get('18:2');
  if (per100.niacinEquivalent === undefined && per100.b3 !== undefined && typeof tryptophan === 'number') per100.niacinEquivalent = per100.b3 + tryptophan * 1000 / 60;
  if (per100.kcal === undefined && energyKj !== undefined) per100.kcal = energyKj / 4.184;
  // Enerji yoksa makrolardan Atwater ile türet (işaretlenir)
  let kcalDerived = false;
  if (per100.kcal === undefined && per100.protein !== undefined && per100.fat !== undefined && per100.carbs !== undefined) {
    per100.kcal = 4 * per100.protein + 4 * per100.carbs + 9 * per100.fat + 7 * (per100.alcohol || 0); kcalDerived = true;
  }
  return { per100, kcalDerived, partial };
}

/* ------------------------------------------------------------------ Open Food Facts eşleme */
const OFF_FIELDS = {
  protein: 'proteins', carbs: 'carbohydrates', fat: 'fat', sat: 'saturated-fat', mono: 'monounsaturated-fat', poly: 'polyunsaturated-fat',
  omega3: 'omega-3-fat', omega6: 'omega-6-fat', sugar: 'sugars', fiber: 'fiber', chol: 'cholesterol', sodium: 'sodium', potassium: 'potassium', calcium: 'calcium',
  phosphorus: 'phosphorus', iron: 'iron', magnesium: 'magnesium', zinc: 'zinc', copper: 'copper', manganese: 'manganese', selenium: 'selenium',
  iodine: 'iodine', chloride: 'chloride', fluoride: 'fluoride', chromium: 'chromium', molybdenum: 'molybdenum', vitC: 'vitamin-c', vitD: 'vitamin-d', vitE: 'vitamin-e', vitK: 'vitamin-k',
  b1: 'vitamin-b1', b2: 'vitamin-b2', b3: 'vitamin-pp', b5: 'pantothenic-acid', b6: 'vitamin-b6', b7: 'biotin', b12: 'vitamin-b12', choline: 'choline',
}; // vitamin A bilinçli olarak yok: Open Food Facts'te birimi (IU/RAE) karışık
export function mapOffNutriments(nu) {
  const per100 = {};
  const num = k => nutrientAmount(nu?.[k]) ?? null;
  let kcal = num('energy-kcal_100g');
  if (kcal === null) { const kj = num('energy-kj_100g') ?? num('energy_100g'); if (kj !== null) kcal = kj / 4.184; }
  if (kcal !== null) per100.kcal = kcal;
  for (const [key, f] of Object.entries(OFF_FIELDS)) {
    const g = num(f + '_100g');
    if (g === null) continue;
    per100[key] = convert(g, 'G', key);   // Open Food Facts bütün *_100g değerlerini gram olarak verir
  }
  if (per100.sodium === undefined) { const salt = num('salt_100g'); if (salt !== null) per100.sodium = convert(salt / 2.5, 'G', 'sodium'); }
  return per100;
}
export function plausibleMacros(p) {
  const m = ['protein', 'carbs', 'fat'];
  if (m.some(k => p[k] !== undefined && p[k] > 100)) return false;
  if ((p.protein || 0) + (p.carbs || 0) + (p.fat || 0) > 105) return false;
  if (p.kcal !== undefined && p.kcal > 905) return false;
  return true;
}
const hasCore = p => ['kcal', 'protein', 'carbs', 'fat'].filter(k => p[k] !== undefined).length;

export function pickBest(candidates, terms = []) {
  const scores = candidates.map(candidate => {
    const words = new Set(candidate.name.toLowerCase().split(/[^\p{L}\d]+/u));
    const hits = terms.filter(term => words.has(term)).length;
    return {candidate, hits};
  });
  scores.sort((a, b) => b.hits - a.hits || a.candidate.id.localeCompare(b.candidate.id, 'en', {numeric:true}));
  return scores[0]?.candidate || null;
}

/* ------------------------------------------------------------------ istemciler */
export function createRefDb({ env, cache }) {
  const USDA_BASE = (env.USDA_BASE || 'https://api.nal.usda.gov/fdc/v1').replace(/\/$/, '');
  const OFF_BASE = (env.OFF_BASE || 'https://world.openfoodfacts.org').replace(/\/$/, '');
  const OFF_SEARCH_BASE = (env.OFF_SEARCH_BASE || 'https://search.openfoodfacts.org').replace(/\/$/, '');
  const UA = `SporHocam/1.0 (${env.OFF_CONTACT || 'kisisel-kullanim'})`;
  const usdaKey = () => env.USDA_API_KEY || '';

  // Open Food Facts nezaket sınırı: arama dakikada ≤10, barkod okuma dakikada ≤100
  const gates = { search: { next: 0, gap: Number(env.OFF_SEARCH_GAP_MS) || 6500 }, product: { next: 0, gap: Number(env.OFF_PRODUCT_GAP_MS) || 700 } };
  async function gate(kind) {
    const g = gates[kind], now = Date.now(), at = Math.max(now, g.next);
    g.next = at + g.gap;
    if (at > now) await new Promise(r => setTimeout(r, at - now));
  }
  async function getJson(url, headers, timeout = 8000) {
    const r = await fetch(url, { headers, signal: AbortSignal.timeout(timeout) });
    if (!r.ok) throw Object.assign(new Error('HTTP ' + r.status), {status:r.status});
    return r.json();
  }
  const cached = async (key, ttl, fn) => {
    const hit = cache.get(key, ttl);
    if (hit !== undefined) return hit;
    const v = await fn();
    cache.put(key, v);
    return v;
  };

  async function usdaCandidates(query) {
    if (!usdaKey()) return [];
    const q = String(query).trim().toLowerCase().slice(0, 120);
    if (!q) return [];
    return cached('usda:v2:' + q, MONTH, async () => {
      const run = async strict => {
        const url = `${USDA_BASE}/foods/search?api_key=${encodeURIComponent(usdaKey())}&query=${encodeURIComponent(q)}&dataType=Foundation,SR%20Legacy&pageSize=12${strict ? '&requireAllWords=true' : ''}`;
        const j = await getJson(url, { Accept: 'application/json' });
        return (j.foods || []).map(f => {
          const { per100, kcalDerived, partial } = mapUsdaNutrients(f.foodNutrients);
          return { source: 'usda', id: String(f.fdcId), name: String(f.description || ''), type: f.dataType, per100, kcalDerived, partial };
        }).filter(c => hasCore(c.per100) >= 3 && plausibleMacros(c.per100));
      };
      let out = await run(true);
      if (!out.length) out = await run(false);
      return out;
    });
  }

  function offProduct(p) {
    const per100 = mapOffNutriments(p.nutriments || {});
    let servingG = Number(p.serving_quantity);
    if (!(servingG > 0)) { const m = String(p.serving_size || '').match(/([\d.,]+)\s*(g|ml)\b/i); servingG = m ? parseFloat(m[1].replace(',', '.')) : 0; }
    const names = [...new Set([p.product_name_tr, p.product_name, p.product_name_en, p.generic_name]
      .flatMap(name => typeof name === 'string' && name.trim() ? [name.trim()] : []))];
    const brand = (Array.isArray(p.brands) ? p.brands[0]?.replace(/^[a-z]{2}:/i, '') : String(p.brands || '').split(',')[0]) || '';
    return {
      source: 'off', id: String(p.code || ''), name: names[0] || '', names,
      brand: brand.trim(), quantity: String(p.quantity || ''), servingG: servingG > 0 ? servingG : null, per100,
    };
  }
  const OFF_FIELDLIST = 'code,product_name,product_name_tr,generic_name,brands,quantity,serving_size,serving_quantity,nutriments';
  async function offBarcode(code) {
    const c = String(code).replace(/\D/g, '');
    if (c.length < 8 || c.length > 14) return null;
    let prod = await offBarcodeExact(c);
    // UPC-A (12 hane) Open Food Facts'te çoğunlukla başına 0 eklenmiş EAN-13 olarak durur ve tersi
    if (!prod && c.length === 12) prod = await offBarcodeExact('0' + c);
    if (!prod && c.length === 13 && c[0] === '0') prod = await offBarcodeExact(c.slice(1));
    return prod;
  }
  async function offBarcodeExact(c) {
    const hit = cache.get('off:v2:bc:' + c, 30 * MONTH);
    if (hit !== undefined) return hit;
    await gate('product');
    let j;
    try { j = await getJson(`${OFF_BASE}/api/v2/product/${c}.json?fields=${OFF_FIELDLIST}`, { 'User-Agent': UA, Accept: 'application/json' }); }
    catch (e) {
      if (e.status === 404) { cache.put('off:v2:bc:' + c, null); return null; }
      throw e;
    }
    if (!j || j.status === 0 || !j.product) { cache.put('off:v2:bc:' + c, null); return null; }
    const prod = offProduct({ ...j.product, code: j.product.code || c });
    cache.put('off:v2:bc:' + c, prod);
    return prod;
  }
  async function offCandidates(query) {
    const q = String(query).trim().toLocaleLowerCase('tr').slice(0, 100);
    if (!q) return [];
    return cached('off:search:v1:' + q, MONTH, async () => {
      await gate('search');
      const params = new URLSearchParams({q, page_size:'12'});
      const result = await getJson(`${OFF_SEARCH_BASE}/search?${params}`, { 'User-Agent': UA, Accept: 'application/json' }, 12000);
      if (!Array.isArray(result.hits) || result.timed_out) throw new Error('Open Food Facts ürün araması tamamlanamadı.');
      return result.hits.filter(p => !p.obsolete).map(offProduct)
        .filter(c => c.name && hasCore(c.per100) >= 3 && plausibleMacros(c.per100));
    });
  }
  return { usdaCandidates, offBarcode, offCandidates, usdaEnabled: () => !!usdaKey() };
}
