// USDA FoodData Central besin araması ve birim dönüşümleri.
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

export function plausibleMacros(p) {
  const m = ['protein', 'carbs', 'fat'];
  if (m.some(k => p[k] !== undefined && p[k] > 100)) return false;
  if ((p.protein || 0) + (p.carbs || 0) + (p.fat || 0) > 105) return false;
  if (p.kcal !== undefined && p.kcal > 905) return false;
  return true;
}
const hasCore = p => ['kcal', 'protein', 'carbs', 'fat'].filter(k => p[k] !== undefined).length;

/* ------------------------------------------------------------------ istemciler */
export function createRefDb({ env, cache }) {
  const USDA_BASE = (env.USDA_BASE || 'https://api.nal.usda.gov/fdc/v1').replace(/\/$/, '');
  const usdaKey = () => env.USDA_API_KEY || '';
  async function getJson(url) {
    const response = await fetch(url, {headers:{Accept:'application/json'}, signal:AbortSignal.timeout(8000)});
    if (!response.ok) throw new Error(`USDA HTTP ${response.status}`);
    return response.json();
  }
  const cached = async (key, ttl, fn) => {
    const hit = cache.get(key, ttl);
    if (hit !== undefined) return hit;
    const v = await fn();
    cache.put(key, v);
    return v;
  };

  async function usdaCandidates(query, {branded = false} = {}) {
    if (!usdaKey()) return [];
    const q = String(query).trim().toLowerCase().slice(0, 120);
    if (!q) return [];
    const dataType = branded ? 'Branded' : 'Foundation,SR Legacy';
    return cached(`usda:v3:${dataType}:${q}`, MONTH, async () => {
      const run = async strict => {
        const params = new URLSearchParams({api_key:usdaKey(),query:q,dataType,pageSize:'20'});
        if (strict) params.set('requireAllWords','true');
        const j = await getJson(`${USDA_BASE}/foods/search?${params}`);
        return (j.foods || []).map(food => {
          const {per100,kcalDerived,partial} = mapUsdaNutrients(food.foodNutrients);
          const servingG = /^g$/i.test(food.servingSizeUnit) ? Number(food.servingSize) : null;
          return {source:'usda',id:String(food.fdcId),name:String(food.description || ''),type:food.dataType,
            brand:food.brandName || food.brandOwner || '',barcode:String(food.gtinUpc || ''),servingG,
            published:food.publishedDate || '',per100,kcalDerived,partial};
        }).filter(candidate => candidate.name && hasCore(candidate.per100) >= 3 && plausibleMacros(candidate.per100));
      };
      const matches = await run(true);
      return matches.length || branded ? matches : run(false);
    });
  }

  async function usdaBarcode(code) {
    if (!/^\d{8,14}$/.test(code)) return null;
    const normalize = value => value.padStart(14,'0');
    const matches = candidates => candidates.filter(food => /^\d{8,14}$/.test(food.barcode) &&
      normalize(food.barcode) === normalize(code) && hasCore(food.per100) === 4);
    let found = matches(await usdaCandidates(code,{branded:true}));
    const alternate = code.length === 12 ? '0'+code : /^0\d{12}$/.test(code) ? code.slice(1) : null;
    if (!found.length && alternate) found = matches(await usdaCandidates(alternate,{branded:true}));
    return found.sort((a,b)=>b.published.localeCompare(a.published) || +b.id - +a.id)[0] || null;
  }
  return {usdaCandidates,usdaBarcode,usdaEnabled:() => !!usdaKey()};
}
