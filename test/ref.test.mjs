// Referans veritabanı testleri (sahte USDA sunucusuyla). Çalıştır: node test/ref.test.mjs
import http from 'node:http';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { mapUsdaNutrients } from '../refdb.js';


async function waitReady(port, ms = 10000) {
  const t = Date.now();
  while (Date.now() - t < ms) {
    try { const r = await fetch(`http://127.0.0.1:${port}/api/health`); if (r.ok) return; } catch (e) { /* henüz açılmadı */ }
    await new Promise(r => setTimeout(r, 100));
  }
  throw new Error('sunucu başlamadı');
}

let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? '✓ ' : '✗ ') + m); };
const near = (a, b, t = 0.02) => Math.abs(a - b) <= t;

/* ---- USDA'nın gerçek yanıt biçiminde örnek (SR Legacy: kızarmış/fırınlanmış tavuk göğsü, 100 g) ---- */
const N = (id, name, unit, value) => ({ nutrientId: id, nutrientName: name, nutrientNumber: String(id), unitName: unit, value });
const chickenCooked = [
  N(1003, 'Protein', 'G', 31.02), N(1004, 'Total lipid (fat)', 'G', 3.57), N(1005, 'Carbohydrate, by difference', 'G', 0),
  N(1008, 'Energy', 'KCAL', 165), N(1062, 'Energy', 'kJ', 690), N(2047, 'Energy (Atwater General Factors)', 'KCAL', 164),
  N(1079, 'Fiber, total dietary', 'G', 0), N(2000, 'Sugars, total including NLEA', 'G', 0),
  N(1087, 'Calcium, Ca', 'MG', 15), N(1089, 'Iron, Fe', 'MG', 1.04), N(1090, 'Magnesium, Mg', 'MG', 29), N(1091, 'Phosphorus, P', 'MG', 228),
  N(1092, 'Potassium, K', 'MG', 256), N(1093, 'Sodium, Na', 'MG', 74), N(1095, 'Zinc, Zn', 'MG', 1), N(1103, 'Selenium, Se', 'UG', 27.6),
  N(1162, 'Vitamin C, total ascorbic acid', 'MG', 0), N(1165, 'Thiamin', 'MG', 0.07), N(1166, 'Riboflavin', 'MG', 0.114), N(1167, 'Niacin', 'MG', 13.712),
  N(1175, 'Vitamin B-6', 'MG', 0.6), N(1190, 'Folate, DFE', 'UG', 4), N(1178, 'Vitamin B-12', 'UG', 0.34), N(1106, 'Vitamin A, RAE', 'UG', 6),
  N(1109, 'Vitamin E (alpha-tocopherol)', 'MG', 0.27), N(1114, 'Vitamin D (D2 + D3)', 'UG', 0.1), N(1185, 'Vitamin K (phylloquinone)', 'UG', 0.3),
  N(1253, 'Cholesterol', 'MG', 85), N(1258, 'Fatty acids, total saturated', 'G', 1.01), N(1292, 'Fatty acids, total monounsaturated', 'G', 1.24),
  N(1293, 'Fatty acids, total polyunsaturated', 'G', 0.77), N(1404, '18:3 n-3 c,c,c (ALA)', 'G', 0.03), N(1272, '22:6 n-3 (DHA)', 'G', 0.01),
  N(1176, 'Vitamin B-12, added', 'UG', 0), N(1180, 'Choline, total', 'MG', 85),
];
const m = mapUsdaNutrients(chickenCooked).per100;
ok(m.kcal === 165 && m.protein === 31.02 && m.fat === 3.57 && m.carbs === 0, 'USDA: kcal (1008 öncelikli, kJ yok sayıldı) ve makrolar');
ok(m.sodium === 74 && m.potassium === 256 && m.calcium === 15 && m.iron === 1.04, 'USDA: mineraller mg olarak');
ok(near(m.selenium, 27.6) && near(m.folate, 4) && near(m.b12, 0.34) && near(m.vitD, 0.1) && near(m.vitK, 0.3) && near(m.vitA, 6), 'USDA: µg değerleri mcg olarak (selenyum, folat, B12, D, K, A)');
ok(m.b6 === 0.6 && m.b3 === 13.712 && m.vitE === 0.27 && m.choline === 85 && m.chol === 85, 'USDA: B vitaminleri, E, kolin, kolesterol');
ok(near(m.sat, 1.01) && near(m.mono, 1.24) && near(m.poly, 0.77), 'USDA: yağ türleri');
ok(near(m.omega3, 0.04, 0.001), 'USDA: omega-3 = ALA + DHA toplamı');
ok(m.b12 === 0.34, 'USDA: "Vitamin B-12, added" gerçek B12\'yi ezmedi');
const fnd = mapUsdaNutrients([N(1003, 'Protein', 'G', 20), N(1004, 'Total lipid (fat)', 'G', 5), N(1005, 'Carbohydrate, by difference', 'G', 10)]);
ok(fnd.kcalDerived && fnd.per100.kcal === Math.round(80 + 40 + 45), 'USDA: enerji yoksa makrolardan türetildi ve işaretlendi');
const usdaKj = mapUsdaNutrients([N(1062, 'Energy', 'kJ', 418.4), N(1003, 'Protein', 'G', 10)]);
ok(near(usdaKj.per100.kcal,100,1e-9) && !usdaKj.kcalDerived, 'USDA: kaynak kJ bildiriyorsa gerçek enerji kcal değerine çevrilir');

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'shr-'));
const hits = {usda:0, retired:0};
const wafer = {fdcId:400,description:'Çikolatalı Gofret',brandOwner:'Ülker',dataType:'Branded',gtinUpc:'8690000000017',
  servingSize:36,servingSizeUnit:'g',foodNutrients:[N(1008,'Energy','KCAL',520),N(1003,'Protein','G',6),
    N(1004,'Total lipid (fat)','G',28),N(1005,'Carbohydrate, by difference','G',60),N(1093,'Sodium, Na','MG',100),
    N(1087,'Calcium, Ca','MG',120),N(1114,'Vitamin D (D2 + D3)','UG',5)]};
const mock = http.createServer((req, res) => {
  const u = new URL(req.url, 'http://x');
  res.setHeader('Content-Type', 'application/json');
  if (u.pathname.endsWith('/foods/search')) {
    hits.usda++;
    if (u.searchParams.get('api_key') !== 'usda-key') { res.writeHead(403); return res.end('{}'); }
    const q = u.searchParams.get('query');
    if (q.includes('kesinti')) { res.writeHead(503); return res.end('{}'); }
    if (u.searchParams.get('dataType') === 'Branded') {
      const alternate = {...wafer,fdcId:401,description:'Test UPC',gtinUpc:'0036000291452'};
      const foods = q === '0036000291452' ? [wafer,alternate] :
        q === '8690000000017' || q.includes('gofret') ? [wafer] : [];
      return res.end(JSON.stringify({foods}));
    }
    if (u.searchParams.get('dataType') !== 'Foundation,SR Legacy') { res.writeHead(400); return res.end('{}'); }
    let foods = [];
    if (q.includes('chicken')) foods = [
      { fdcId: 100, description: 'Chicken, broilers or fryers, breast, meat only, raw', dataType: 'SR Legacy', foodNutrients: [N(1003, 'Protein', 'G', 22.5), N(1004, 'Total lipid (fat)', 'G', 2.62), N(1005, 'Carbohydrate, by difference', 'G', 0), N(1008, 'Energy', 'KCAL', 120)] },
      { fdcId: 101, description: 'Chicken, broilers or fryers, breast, meat only, cooked, roasted', dataType: 'SR Legacy', foodNutrients: chickenCooked },
    ];
    if (q.includes('cake')) foods = [{ fdcId: 200, description: 'Cake, white, prepared', dataType: 'SR Legacy', foodNutrients: [N(1003, 'Protein', 'G', 5), N(1004, 'Total lipid (fat)', 'G', 8), N(1005, 'Carbohydrate, by difference', 'G', 54), N(1008, 'Energy', 'KCAL', 307)] }];
    if (q.includes('mozzarella')) foods = [{ fdcId: 300, description: 'Cheese, mozzarella, part skim milk', dataType:'SR Legacy',
      foodNutrients:[N(1003,'Protein','G',24),N(1004,'Total lipid (fat)','G',16),N(1005,'Carbohydrate, by difference','G',3),N(1008,'Energy','KCAL',252)] }];
    res.writeHead(200); return res.end(JSON.stringify({ foods }));
  }
  hits.retired++;
  res.writeHead(404); res.end('{}');
});
await new Promise(r => mock.listen(18071, r));
const srv = spawn('node', ['--disable-warning=ExperimentalWarning', 'server.js'], { cwd: root, stdio: ['ignore', 'pipe', 'pipe'],
  env: { ...process.env, PORT: '18070', DATA_DIR: dir, INVITE_CODE: 'k', USDA_API_KEY: 'usda-key', USDA_BASE: 'http://127.0.0.1:18071', OFF_BASE: 'http://127.0.0.1:18071', OFF_SEARCH_BASE:'http://127.0.0.1:18071',
    ALLOW_EPHEMERAL_DATA:'true' } });
let log = ''; srv.stdout.on('data', d => log += d); srv.stderr.on('data', d => log += d);
await waitReady(18070);
const base = 'http://127.0.0.1:18070'; let cookie = '';
const call = async (method, p, body) => {
  const r = await fetch(base + p, { method, headers: { 'Content-Type': 'application/json', 'X-Requested-With': 'spor-hocam', Cookie: cookie }, body: body === undefined ? undefined : JSON.stringify(body) });
  const sc = r.headers.get('set-cookie'); if (sc) cookie = sc.split(';')[0];
  let j = null; try { j = await r.json(); } catch (e) { /* boş */ }
  return { s: r.status, j };
};
try {
  ok((await call('GET', '/api/me')).j.config.ref.usda === true, '/me: USDA etkin');
  ok((await call('POST', '/api/lookup', { items: [] })).s === 401, 'oturumsuz arama reddedildi');
  await call('POST', '/api/register', { username: 'Ali', password: 'sifre12345', invite: 'k', consent: true });
  let r = await call('POST', '/api/lookup', { items: [
    { ix: 0, name: 'Fırın tavuk göğsü, derili', search: 'chicken breast cooked roasted', ai: { kcal: 160, protein: 30, carbs: 0, fat: 4 } },
    { ix: 1, name: 'Baklava', search: 'cake', ai: { kcal: 90, protein: 5, carbs: 15, fat: 1 } },
    { ix: 2, name: 'Menemen', search: null, ai: { kcal: 110, protein: 6, carbs: 5, fat: 8 } },
    { ix: 3, name: 'Çikolatalı Gofret', brand: 'Ülker', inputName:'Ülker Çikolatalı Gofret', search:'çikolatalı gofret', inferred: true, ai: { kcal: 500, protein: 6, carbs: 60, fat: 27 } },
    { ix: 4, name: 'X', barcode: '8690000000017' },
    { ix: 5, name: 'Yarım yağlı kaşar peyniri', inputName: 'Yarım yağlı kaşar peyniri', search: 'mozzarella part skim', inferred:true },
    { ix: 6, name: 'Chicken, broilers or fryers, breast, meat only, cooked, roasted', search: 'chicken breast cooked roasted' },
  ] });
  const R = r.j.results;
  ok(r.s === 200 && R[0].ref === null, 'lookup: derisiz tavuk referansı derili tavuk girdisine sunulmaz');
  ok(R[6].ref?.accepted && R[6].ref.profile.id==='usda:101:fdc-v2' && R[6].ref.per100.sodium===74 &&
    R[6].ref.per100.vitD===0.1 && R[6].ref.per100.b12===0.34, 'lookup: tam eşleşen USDA profili mikro besinleriyle doğrudan uygulanır');
  ok(R[1].ref === null, 'lookup: uyuşmayan USDA adayı öneri olarak sunulmaz');
  ok(R[2].ref === null, 'lookup: aramasız (Türk yemeği) kalem atlandı');
  ok(R[3].ref?.profile.source === 'USDA' && R[3].ref.accepted, 'lookup: tam adı ve markası eşleşen ürün otomatik uygulanır');
  ok(R[4].ref.accepted && R[4].ref.per100.sodium === 100 && R[4].ref.per100.calcium === 120 && near(R[4].ref.per100.vitD, 5, 1e-10), 'lookup: barkod doğrudan kabul, gram → mg/mcg doğru');
  ok(R[5].ref === null && R[5].why === 'no_match', 'lookup: yarım yağlı kaşara mozzarella profili sunulmaz');
  const before = { ...hits };
  r = await call('POST', '/api/lookup', { items: [{ ix: 0, name: 'tavuk', search: 'chicken breast cooked roasted', ai: { kcal: 165, protein: 31, carbs: 0, fat: 3.6 } }] });
  ok(r.j.results[0].ref.accepted && /^usda:/.test(r.j.results[0].ref.id) && hits.usda === before.usda, 'bilinen yerel kayıt USDA sorgusuna ihtiyaç duymadı');
  r = await call('POST', '/api/lookup', { items: [{ ix: 0, name: 'tavuk', search: 'chicken breast cooked roasted', ai: { kcal: 120, protein: 22, carbs: 0, fat: 2.6 } }] });
  ok(r.j.results[0].ref.id === 'usda:171477:sr2018-v2' && r.j.results[0].ref.accepted && hits.usda === before.usda, 'bilinen yerel kayıt değişken tahmine göre değiştirilmedi');
  r = await call('POST', '/api/lookup', {items:[
    {ix:0,name:'Kaymaksız yoğurt',search:'yogurt plain low fat',inferred:true},
    {ix:1,name:'Tavuk',search:'chicken breast raw',inferred:true},
    {ix:2,name:'Chicken, broilers or fryers, breast, meat only, raw',search:'chicken breast raw',inferred:true},
    {ix:3,name:'Baklava',search:'cake white prepared',inferred:true},
    {ix:4,name:'Basmati pirinci (çiğ)',search:'rice white basmati raw',inferred:true},
    {ix:5,name:'Basmati pirinci (çiğ)',search:'rice basmati cooked',inferred:true},
    {ix:6,name:'Çiğ pirinç',inputName:'Çiğ basmati pirinç',search:'rice white raw',inferred:true},
  ]});
  const automatic=r.j.results.map(item=>item.ref);
  ok(automatic[0].id==='usda:170886:sr2018-v2' && automatic[0].accepted && /yağ oranı/i.test(automatic[0].note), 'kaymaksız yoğurdun yerel referansı otomatik kullanılır ve varsayım açıklanır');
  ok(automatic[1]===null, 'pişmiş ve çiğ arasındaki çelişkide referans sunulmaz');
  ok(automatic[2].profile.id==='usda:100:fdc-v2' && automatic[2].accepted, 'USDA aramasında benzersiz tam ad eşleşmesi otomatik kullanılır');
  ok(automatic[3]===null, 'modelin arama terimi tek başına ürünün kimliğini doğrulamaz');
  ok(automatic[4]?.accepted && automatic[4].profile.id==='usda:450905:fdc-v2', 'çiğ basmati USDA paket verisiyle doğrudan eşleşir');
  ok(!automatic[5]?.accepted, 'pişmiş olarak yorumlanan çiğ basmatiye yanlış referans uygulanmaz');
  ok(!automatic[6]?.accepted, 'model basmati çeşidini atladığında genel pirinç kaydı otomatik kullanılmaz');

  r = await call('POST', '/api/lookup', {direct:true,items:[
    {ix:0,name:'Chicken, broilers or fryers, breast, meat only, raw'},
    {ix:1,name:'Ülker Çikolatalı Gofret'},
    {ix:2,name:'Ülker Fındıklı Gofret',brand:'Ülker'},
  ]});
  const direct = r.j.results.map(item => item.ref);
  ok(direct[0]?.accepted && direct[0].profile.id==='usda:100:fdc-v2', 'yapay zekâ öncesinde tam USDA kimliği otomatik kullanılır');
  ok(direct[1]?.accepted && direct[1].profile.id==='usda:400:fdc-v2', 'tam marka ve ürün adı USDA profilini otomatik seçer');
  ok(direct[2]===null, 'benzer marka farklı ürün çeşidiyle eşleştirilmez');
  r = await call('POST','/api/lookup',{direct:true,items:[{ix:0,name:'Kesinti örneği'},{ix:1,name:'Yarım yağlı kaşar'}]});
  ok(r.j.results[0].why==='unavailable' && r.j.results[1].why==='no_match', 'USDA kesintisi ve kaynakta olmayan besin farklı sonuçlanır');
  r = await call('GET','/api/foods/search?q='+encodeURIComponent('çikolatalı gofret')+'&online=1');
  ok(r.s===200 && r.j.items.length===1 && r.j.items[0].profile.source==='USDA', 'ürün araması USDA Branded sonucunu gösterir');
  r = await call('GET', '/api/foods/profile?id=cofid:11-857:2021');
  ok(r.s === 200 && r.j.profile.source === 'CoFID' && r.j.nutrition.kcal === 351, 'geçmiş CoFID profili kendi kimliğiyle korunur');

  r = await call('GET', '/api/barcode/8690000000017');
  ok(r.s === 200 && r.j.product.name === 'Çikolatalı Gofret' && r.j.product.brand === 'Ülker' && r.j.product.servingG === 36 && r.j.product.per100.kcal === 520, 'barkod: ürün adı, marka, porsiyon (36 g) ve değerler');
  r = await call('GET', '/api/barcode/036000291452');
  ok(r.s === 200 && r.j.product.barcode === '0036000291452', 'barkod: 12 haneli UPC-A başına 0 eklenmiş EAN-13 olarak bulundu');
  r = await call('GET', '/api/barcode/1234567890123');
  ok(r.s === 404 && /bulunamadı/.test(r.j.error), 'barkod: bulunamayan ürün → Türkçe 404 mesajı');
  const c1 = hits.usda; await call('GET', '/api/barcode/1234567890123');
  ok(hits.usda === c1, 'barkod: bulunamayan sonuç da önbelleğe alındı');
  ok((await call('GET', '/api/barcode/abc')).s === 404, 'barkod: geçersiz biçim reddedildi');
  ok(hits.retired===0, 'devreden çıkan kaynaklara dış ağ çağrısı yapılmadı');
  ok(!/usda-key/.test(log), 'günlükte USDA anahtarı yok');
} catch (e) { fail++; console.log('TEST HATASI', e); }
srv.kill(); mock.close();
console.log(`\n${pass} geçti, ${fail} başarısız`);
if (fail) console.log('--- sunucu günlüğü ---\n' + log);
process.exit(fail ? 1 : 0);
