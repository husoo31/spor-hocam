// İstemci kodu için statik kontroller: aynı adlı eylem/form/üst düzey tanım çakışmaları ve tanımsız eylemler.
// Çakışma sessizce sonradan tanımlananı seçtirir (örn. iki ayrı `padd` eylemi: yemek ekleme bozuldu). Çalıştır: node test/client.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
const src = fs.readFileSync(path.join(root, 'public', 'app.js'), 'utf8');
const lines = src.split('\n');
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? '✓ ' : '✗ ') + m); };
const dupes = m => Object.entries(m).filter(([, v]) => v.length > 1).map(([k, v]) => `${k} (satır ${v.join(', ')})`);

// 1) A (tıklama eylemleri): Object.assign(A, {...}) blokları dahil, aynı ad iki kez tanımlanmamalı
const actions = {}; let inA = false;
lines.forEach((ln, i) => {
  if (/^const A=\{/.test(ln) || /^Object\.assign\(A,\{/.test(ln)) { inA = true; return; }
  if (inA && /^\}\);?\s*$|^\};?\s*$/.test(ln)) { inA = false; return; }
  if (inA) { const m = ln.match(/^  (?:async\s+)?([A-Za-z_]\w*)\s*(?:\(|:)/); if (m) (actions[m[1]] = actions[m[1]] || []).push(i + 1); }
});
ok(Object.keys(actions).length > 50, `eylemler okundu (${Object.keys(actions).length} adet)`);
ok(!dupes(actions).length, 'aynı adlı iki eylem yok' + (dupes(actions).length ? ': ' + dupes(actions).join('; ') : ''));

// 2) HTML'de kullanılan her data-a bir eyleme bağlı olmalı
const used = new Set([...src.matchAll(/data-a="([A-Za-z_]\w*)"/g)].map(m => m[1]));
const missing = [...used].filter(k => !actions[k]);
ok(!missing.length, 'her data-a bir eyleme bağlı' + (missing.length ? ': ' + missing.join(', ') : ''));

// 3) FORMS: aynı ad iki kez olmamalı ve kullanılan her data-f tanımlı olmalı
const forms = {}; let inF = false;
lines.forEach((ln, i) => {
  if (/^const FORMS=\{/.test(ln)) { inF = true; return; }
  if (inF && /^\};?\s*$/.test(ln)) { inF = false; return; }
  if (inF) { const m = ln.match(/^  (?:async\s+)?([A-Za-z_]\w*)\s*\(/); if (m) (forms[m[1]] = forms[m[1]] || []).push(i + 1); }
});
ok(!dupes(forms).length, 'aynı adlı iki form yok' + (dupes(forms).length ? ': ' + dupes(forms).join('; ') : ''));
const usedForms = new Set([...src.matchAll(/<form[^>]*\sdata-f="([A-Za-z_]\w*)"/g)].map(m => m[1])); // data-f başka yerlerde alan adı olarak da geçer; yalnızca <form> etiketleri
const missingForms = [...usedForms].filter(k => !forms[k]);
ok(!missingForms.length, 'her data-f bir forma bağlı' + (missingForms.length ? ': ' + missingForms.join(', ') : ''));

// 4) Üst düzey function/const/let tanımları tekrar etmemeli (sonradan tanımlanan öncekini sessizce ezer)
const top = {};
lines.forEach((ln, i) => {
  const m = ln.match(/^(?:async\s+)?function\s+([A-Za-z_]\w*)|^(?:const|let|var)\s+([A-Za-z_]\w*)\s*=/);
  if (m) { const k = m[1] || m[2]; (top[k] = top[k] || []).push(i + 1); }
});
ok(!dupes(top).length, 'üst düzey tanımlar tekrar etmiyor' + (dupes(top).length ? ': ' + dupes(top).join('; ') : ''));

// 5) HTML'deki her data-i giriş türü bir dinleyicide işleniyor mu
const usedI = new Set([...src.matchAll(/data-i="([A-Za-z_]\w*)"/g)].map(m => m[1]));
const handled = new Set([...src.matchAll(/(?:k|dataset\.i)==='([A-Za-z_]\w*)'/g)].map(m => m[1])); // dinleyiciler k==='x' ya da klavye için dataset.i==='x' ile işler
const unhandled = [...usedI].filter(k => !handled.has(k));
ok(!unhandled.length, 'her data-i bir dinleyicide işleniyor' + (unhandled.length ? ': ' + unhandled.join(', ') : ''));

// 6) Yemek ekleme eylemleri (önizlemeden ekle / çıkar) yalnızca bir kez ve önizleme verisini kullanıyor
const padd = src.match(/\n {2}padd\(\)\{[\s\S]*?\n {2}\},/);
ok(!!padd && /V\.preview\.forEach/.test(padd[0]), 'yemek önizleme "ekle" eylemi (padd) yerinde ve V.preview kullanıyor');
ok(/\n {2}pdel\(ds\)\{V\.preview\.splice/.test(src), 'yemek önizleme "çıkar" eylemi (pdel) yerinde');

// 7) Kardiyo ayrıntıları: türe göre hız/eğim alanları sorulur, kaydedilir ve listede gösterilir
ok(/data-i="cdt"/.test(src) && /ATH\.cardioFields\(t\)/.test(src) && /data-cdf=/.test(src), 'kardiyo türüne göre hız/eğim alanları soruluyor');
ok(!/id="cdh"/.test(src) && !/data-cdf="hr"/.test(src) && !/rawH/.test(src), 'kardiyo formunda nabız alanı yok');
ok(/ATH\.cardioStat\(x\.t,x\.min,x\.km,x\)/.test(src), 'kardiyo ayrıntıları listede gösteriliyor');
ok(/e\.speed=r1\(sp\)/.test(src) && /e\.incline=r1\(inc\)/.test(src), 'kardiyo ayrıntıları kayda yazılıyor');
ok(!/id="cdk"/.test(src) && !/placeholder="km"/.test(src), 'kardiyo formunda km/mesafe girişi yok');
ok(/ATH\.cardioEstimate\(/.test(src) && /id="cdpv"/.test(src) && /kcal/.test(src), 'mesafe ve kalori hız+süreden otomatik hesaplanıp önizleniyor');
ok(/cardioEstimate\(\{t,min,speed:rawS!==''\?sp:0,incline:rawI!==''\?inc:0,weight:cardioWeight\(\)\}\)/.test(src), 'kayıt sırasında mesafe ve kalori sunucudan bağımsız hesaplanıyor');
ok(/e\.kcal=est\.kcal/.test(src) && /cKcal/.test(src), 'kardiyo kalorisi kayda ve haftalık özete ekleniyor');
ok(!/data-a="cardiocoach"/.test(src) && !/Kardiyoyu yorumla/.test(src), 'kardiyo kartında ayrı yapay zekâ düğmesi yok (yorum Antrenmanımı yorumla ile birlikte)');
ok(/kardiyo:cardioObj\(\)/.test(src) && /function cardioObj\(\)/.test(src), 'Antrenmanımı yorumla kardiyo verisini de gönderiyor');
ok(/KARDİYO \(yalnızca kardiyo verisi varsa/.test(src) && /DAHİL DEĞİLDİR/.test(src), 'yorum isteminde kardiyo başlığı ve kalori ayrımı var');
ok(/const foodErr=e=>/.test(src) && /const message=foodErr\(e\)/.test(src) && /data-f="manualfood"/.test(src), 'yiyeceği elle girme ipucu ve formu yemek akışında');
ok(!/V\.coach=.*Yiyeceği elle/.test(src) && !/V\.liftCoach=.*Yiyeceği elle/.test(src), 'koç ve antrenman yorumunda yiyecek ipucu yok');

// 8) Sohbet sekmesi yönetici kapattığında arayüzden tamamen kalkmalı
ok(/const chatOn=!\(AUTH\.config&&AUTH\.config\.chat===false\)/.test(src) && /chatOn\?\[\['chat'/.test(src), 'sohbet sekmesi yönetici kapattığında arayüzden kalkıyor');
ok(/AUTH\.config&&AUTH\.config\.chat===false\)return/.test(src), 'sohbet kapalıyken sunucudan sohbet verisi istenmiyor');
ok(/name="chatEnabled"/.test(src) && /chatEnabled:fd\.get\('chatEnabled'\)==='on'/.test(src), 'yönetim panelinde sohbet aç/kapa düğmesi var ve kaydediliyor');
ok(/if\(me&&me\.config\)AUTH\.config=me\.config/.test(src), 'ayar kaydedilince sohbet durumu hemen yenileniyor');

// 9) Yemek güveni: model kendi güvenini ve nedenini bildirir; referanssız tahmin sabit "düşük" olmaz
ok(/function foodPrompt[\s\S]*?confReason[\s\S]*?function auditPrompt/.test(src), 'yemek isteminde model güven (conf) ve gerekçe (confReason) bildirmeye zorlanıyor');
ok(/function auditPrompt[\s\S]*?confReason[\s\S]*?const MICRO_KEYS/.test(src), 'denetim isteminde de güven gerekçesi gözden geçiriliyor');
ok(/FOOD_DRAFT_FIELDS=new Set\([^)]*'confReason'/.test(src), "confReason alanı model cevabından süzülürken atılmıyor");
ok(!/conf:readable&&item\.conf!=='düşük'\?'orta':'düşük',/.test(src), 'referanssız kalemde güven artık sabit "düşük" değil');
{
  const fn = name => { const m = new RegExp('function ' + name + '\\([^)]*\\)\\{[\\s\\S]*?\\n\\}').exec(src); return m && m[0]; };
  const est = fn('estimateConf'), rsn = fn('aiReasonText');
  ok(!!est && !!rsn, 'güven yardımcıları bulundu');
  if (est && rsn) {
    const levels = /const CONF_LEVELS=[^;]+;/.exec(src)[0];
    const run = new Function(levels + est + rsn + 'return {estimateConf,aiReasonText}')(), E = run.estimateConf, R = run.aiReasonText;
    ok(E('düşük') === 'düşük' && E('orta') === 'orta', 'modelin düşük/orta güveni aynen korunuyor');
    ok(E('yüksek') === 'orta', 'kaynaksız tahmin "yüksek" olamaz, en çok "orta"');
    ok(E(undefined) === 'düşük' && E('bilmiyorum') === 'düşük' && E('') === 'düşük' && E(null) === 'düşük', 'geçersiz ya da eksik güven değeri dürüstçe "düşük"');
    ok(R('  Yağ   miktarı \n değişir ') === 'Yağ miktarı değişir' && R('  ') === '' && R('a') === '' && R(null) === '', 'gerekçe metni temizleniyor, boş ya da çok kısa olan atılıyor');
    const long = R('kelime '.repeat(60));
    ok(long.length <= 171 && long.endsWith('…') && !/\s…$/.test(long), 'çok uzun gerekçe kelime sınırında kısaltılıyor');
  }
}

console.log(`\n${pass} geçti, ${fail} başarısız`);
process.exit(fail ? 1 : 0);
