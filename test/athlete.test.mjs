// Sporcu takibi mantığı testleri (hazır oluş, deload, kilo hedefi, protein dağılımı, kardiyo, CSV). Çalıştır: node test/athlete.test.mjs
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const root = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');
let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? '✓ ' : '✗ ') + m); };
const m = { exports: {} };
new Function('module', fs.readFileSync(path.join(root, 'public/athlete-util.js'), 'utf8'))(m);
const A = m.exports;
const weeklyInput={currentWeights:[79,79.2,79.1],previousWeights:[80,80.2,80.1],currentFoodDays:6,previousFoodDays:5,target:75,currentKcal:2200,tdee:2600,bmr:1700};
const weekly=A.weeklyCalorieReview(weeklyInput);
ok(weekly && Math.abs(weekly.current-79.1)<0.001 && Math.abs(weekly.change+1)<0.001, 'haftalık tartı ortalamaları ve değişim');
ok(Math.abs(weekly.proposed-2056)<=2 && !weekly.adjust.limited, 'haftalık öneri formülden doğrudan gelir (tarihsiz: orta hız, ≈2056 kcal)');
ok(A.weeklyCalorieReview({...weeklyInput,currentKcal:3000}).proposed===weekly.proposed, 'tek değerlendirmede büyük sıçrama sınırlanmaz: mevcut hedeften bağımsız aynı sonuç (3000 → ' + weekly.proposed + ')');
{
  const dated=A.weeklyCalorieReview({...weeklyInput,targetDate:'2026-11-11',today:'2026-10-14'}); // 4 hafta: (79,1-75)/4 ≈ 1,03 kg/hafta
  ok(Math.abs(dated.proposed-1473)<=3 && dated.adjust.aggressive, 'hedef tarih verilince haftalık öneri o tarihe göre doğrudan ayarlanır (≈1473 kcal) ve agresif diye uyarılır');
  const behind=A.weeklyCalorieReview({...weeklyInput,currentWeights:[80,80.2,80.1],targetDate:'2026-11-11',today:'2026-10-14'});
  ok(behind.proposed<dated.proposed, 'geride kalınca (kalan kilo arttı) açık büyür, kalori düşer');
}
ok(A.weeklyCalorieReview({...weeklyInput,currentWeights:[79,79.2]})===null && A.weeklyCalorieReview({...weeklyInput,previousFoodDays:4})===null, 'eksik tartı veya yemek kaydıyla öneri yok');
ok(A.weeklyCalorieReview({...weeklyInput,target:79.1}).reached, 'haftalık ortalamada hedefe ulaşma tespit edilir');
{
  const r=A.weeklyCalorieReview({...weeklyInput,currentWeights:[78,78,78],currentKcal:2400});
  ok(r.rapidLoss && r.proposed===r.calculated && r.proposed<2400, 'hızlı kayıpta hesap sınırlanmaz (yalnızca rapidLoss uyarısı işaretlenir)');
}
ok(A.weeklyCalorieReview({...weeklyInput,currentKcal:500})!==null && A.weeklyCalorieReview({...weeklyInput,currentKcal:499})===null, 'mevcut hedef 500 kcal olsa da haftalık değerlendirme çalışır (alt teknik sınır 500)');
ok(A.weeklyCalorieReview({...weeklyInput,tdee:1100,bmr:900,targetDate:'2026-10-20',today:'2026-10-14'}).proposed===500, 'imkânsız tarihte öneri teknik alt sınıra (500) çekilir');
ok(Math.abs(A.bodyFatBmr(80, 20) - 1752.4) < 0.01, 'yağ oranından yağsız kütleye göre bazal harcama');
ok(A.bodyFatBmr(80, 30) < A.bodyFatBmr(80, 20), 'yağ oranı artınca yağsız kütle tahmini azalır');
ok(A.bodyFatBmr(80, 0) === null && A.bodyFatBmr(80, 71) === null && A.bodyFatBmr(0, 20) === null, 'geçersiz yağ oranı ve kilo reddedilir');

// hazır oluş
const best = A.readiness({ en: 5, sleepq: 5, mot: 5, sore: 1, stress: 1 });
const worst = A.readiness({ en: 1, sleepq: 1, mot: 1, sore: 5, stress: 5 });
ok(best.score === 100 && best.level === 'iyi', 'her şey iyi → 100, "Hazırsın"');
ok(worst.score === 0 && worst.level === 'cok-dusuk', 'her şey kötü → 0, dinlen');
ok(A.readiness({ en: 3, sleepq: 3 }) === null, '3\'ten az cevapla skor üretilmez');
ok(A.readiness({ en: 3, sleepq: 3, mot: 3, sore: 3, stress: 3 }).score === 50, 'hepsi orta (3) → 50');
const withSleep = A.readiness({ en: 3, sleepq: 3, mot: 3, sore: 3, stress: 3 }, 8 * 60), shortSleep = A.readiness({ en: 3, sleepq: 3, mot: 3, sore: 3, stress: 3 }, 4 * 60);
ok(withSleep.score > 50 && shortSleep.score < 50, 'ölçülen uyku skoru etkiler (8 sa ↑, 4 sa ↓)');
ok(A.readiness({ en: 9, sleepq: 'x', mot: 3, sore: 3, stress: 3 }).answered === 3, 'geçersiz değerler yok sayılır');

// deload
ok(!A.deload({ consecutiveWeeks: 3, rirAvg: 2, readinessAvg: 70, strengthChange: 1, sessions14: 6 }).need, 'sağlıklı durumda deload önerilmez');
const d2 = A.deload({ consecutiveWeeks: 7, rirAvg: 0.4, readinessAvg: 70, strengthChange: 1, sessions14: 6 });
ok(d2.need && d2.reasons.length === 2, 'uzun süre + tükeniş RIR → deload önerilir (2 neden)');
ok(A.deload({ consecutiveWeeks: 2, rirAvg: null, readinessAvg: 40, strengthChange: null, sessions14: 0 }).info, 'tek neden → yalnızca bilgi');
ok(A.deload({ consecutiveWeeks: 2, rirAvg: 0.2, readinessAvg: 90, strengthChange: null, sessions14: 1 }).reasons.length === 0, 'az antrenmanla RIR nedeni sayılmaz');

// kilo hedefi
let g = A.weightGoal({ cur: 90, target: 80, perWeek: -0.5, today: '2026-10-13' });
ok(g.onTrack && Math.round(g.weeks) === 20 && g.eta === '2027-03-02', '90→80 kg, -0,5 kg/hafta ≈ 20 hafta (ETA 2027-03-02): ' + g.eta);
ok(g.recLow === 0.45 && g.recHigh === 0.68, 'güvenli aralık %0,5–0,75 vücut ağırlığı/hafta (0,45–0,68 kg)');
g = A.weightGoal({ cur: 90, target: 80, perWeek: 0.2, today: '2026-10-13' });
ok(!g.onTrack && g.eta === undefined, 'ters yönde trend: hedefe doğru gitmiyor');
g = A.weightGoal({ cur: 90, target: 80, perWeek: null, targetDate: '2026-12-01', today: '2026-10-13' });
ok(g.aggressive && g.neededRate > 1.4, 'tarih çok yakınsa gereken hız agresif işaretlenir');
ok(g.dailyKcalDelta < 0 && g.dailyKcalDelta > -1200, 'günlük kalori açığı güvenli sınırla kısıtlı: ' + g.dailyKcalDelta);
g = A.weightGoal({ cur: 70, target: 75, perWeek: 0.25, today: '2026-10-13' });
ok(g.dir === 'gain' && g.onTrack && g.dailyKcalDelta > 0, 'kilo almada fazlalık yönü pozitif');
ok(A.weightGoal({ cur: 80, target: 80.1, today: '2026-10-13' }).reached, 'hedefe ulaşıldı (±0,2 kg)');
ok(A.weightGoal({ cur: 0, target: 80 }) === null, 'kilo yoksa hesap yok');

// hedef kiloya göre günlük kalori
const T = { today: '2026-10-14', tdee: 3000, bmr: 1900 };
let c = A.calorieAdjust({ ...T, weight: 90, target: 96, targetDate: '2026-10-31', goal: 'bulk' });
ok(c.dir === 'bulk' && c.aggressive && c.needed > 2.4, 'ekran görüntüsü: 90→96 kg, 17 günde = 2,5 kg/hafta isteniyor → agresif diye işaretlenir');
ok(c.delta === 2717 && c.kcal === 5717 && !c.limited, 'tarih için gereken fazla sınırlanmadan yazılır: +' + c.delta + ' kcal (TDEE\'nin %20\'siyle kısılmaz)');
ok(Math.abs(c.rate - c.needed) < 0.01 && c.weeks < 2.6 && /^2026-10-3|^2026-11-0/.test(c.eta), 'hız = tarihin gerektirdiği hız, ETA tarihe oturur: ' + c.eta);
ok(A.calorieWarnings(c).length === 1 && /haftada 2,47 kg/.test(A.calorieWarnings(c)[0]), 'yalnızca uyarı üretilir: ' + A.calorieWarnings(c)[0]);
c = A.calorieAdjust({ ...T, weight: 90, target: 80, targetDate: '2027-03-01', goal: 'keep' });
ok(c.dir === 'cut' && !c.aggressive && A.calorieWarnings(c).length === 0 && c.delta < 0 && c.delta > -700, '90→80 kg, 20 haftada: makul açık ' + c.delta + ' kcal (yön hedeften gelir, seçili hedef "koru" olsa bile)');
c = A.calorieAdjust({ ...T, weight: 90, target: 80, targetDate: '2026-11-14', goal: 'cut' });
ok(c.aggressive && c.delta === -2483 && c.kcal === 517 && c.belowBmr && c.veryLow && !c.limited, 'çok kısa tarihte açık kısılmaz: 517 kcal yazılır, yalnızca uyarılır (bazal altı, çok düşük, agresif): ' + c.delta);
ok(A.calorieWarnings(c).length === 2 && /çok düşük/.test(A.calorieWarnings(c)[0]) && /haftada/.test(A.calorieWarnings(c)[1]), 'çok düşük + agresif hız uyarıları (bazal-altı uyarısı çok düşükle birleşir)');
c = A.calorieAdjust({ ...T, tdee: 2000, bmr: 1900, weight: 90, target: 80, targetDate: '2026-12-05' });
ok(c.kcal === 520 && c.belowBmr && !c.limited, '"500 kaloriyse 500 yazsın": bazalın (1900) çok altında olsa da 520 kcal yazılır, bazale yükseltilmez');
c = A.calorieAdjust({ ...T, tdee: 2000, bmr: 1900, weight: 90, target: 80, targetDate: '2026-11-03' });
ok(c.kcal === 500 && c.limited && c.rawKcal === -1850 && /500 kcal yazıldı/.test(A.calorieWarnings(c)[0]), 'imkânsız tarihte yalnızca teknik alt sınır (500 kcal) uygulanır ve bu da uyarılır');
c = A.calorieAdjust({ ...T, tdee: 5500, weight: 70, target: 100, targetDate: '2026-10-21', goal: 'bulk' });
ok(c.kcal === 6000 && c.limited && /6000 kcal yazıldı/.test(A.calorieWarnings(c)[0]), 'çok yüksek hesapta teknik üst sınır (6000 kcal) uygulanır ve uyarılır');
ok(A.calorieWarnings(null).length === 0 && A.calorieWarnings({ target: false }).length === 0, 'hedef yoksa uyarı yok');
c = A.calorieAdjust({ ...T, tdee: 2500, weight: 90, target: 89, targetDate: '2027-10-14' });
ok(c.delta === -21 && c.needed === 7/365, 'uzak hedef tarihi gereksiz büyük kalori açığı üretmez');
c = A.calorieAdjust({ ...T, weight: 90, target: 89, targetDate: '2027-02-30' });
ok(Number.isFinite(c.kcal) && c.needed === undefined, 'geçersiz tarih kalori sonucunu bozmaz');
c = A.calorieAdjust({ ...T, weight: 90, target: 80, goal: 'cut' });
ok(Math.abs(c.rate - 0.5625) < 0.01 && c.eta, 'tarih yoksa önerilen orta hız (%0,625/hafta ≈ 0,56 kg)');
c = A.calorieAdjust({ ...T, weight: 80, target: 80.1, goal: 'cut' });
ok(!c.target && c.delta === -500, 'hedef kiloya zaten ulaşıldıysa (±0,2 kg) eski hedef seçimine döner');
c = A.calorieAdjust({ ...T, weight: 80, target: 0, goal: 'bulk' });
ok(!c.target && c.delta === 300 && c.kcal === 3300, 'hedef kilo yoksa eski davranış (kas +300)');
c = A.calorieAdjust({ ...T, weight: 70, target: 75, targetDate: '2026-10-10', goal: 'bulk' });
ok(c.pastDue && c.target, 'geçmiş tarih işaretlenir');

// kendi dinlenme süren
const pr = A.parseRest;
ok(pr('75') === 75 && pr('75 sn') === 75 && pr('75sn') === 75 && pr('75 saniye') === 75 && pr('75s') === 75, 'parseRest: 75 / 75 sn / 75sn / 75 saniye / 75s → 75 saniye');
ok(pr('1:30') === 90 && pr('0:45') === 45 && pr('2:00') === 120 && pr('1:5') === 65, 'parseRest: dakika:saniye (1:30 = 90, 0:45 = 45, 1:5 = 65)');
ok(pr('2 dk') === 120 && pr('2dk') === 120 && pr('1,5 dk') === 90 && pr('1.5 dakika') === 90 && pr('2 min') === 120, 'parseRest: dakika (2 dk, 1,5 dk, 2 min)');
ok(pr('1 dk 30 sn') === 90 && pr('2 dk 15') === 135, 'parseRest: "1 dk 30 sn" = 90, "2 dk 15" = 135');
ok(pr('3') === 180 && pr('2') === 120 && pr('9') === 540 && pr('10') === 10 && pr('90') === 90, 'parseRest: yalın sayı 10\'un altı dakika (3 = 3 dk), 10 ve üstü saniye (90 = 90 sn)');
ok(pr('') === null && pr('abc') === null && pr('1:75') === null && pr('-5') === null && pr(null) === null && pr('1 saat') === null, 'parseRest: geçersiz girdiler null');
ok(pr('9 sn') === null && pr('5 sn') === null && pr('16 dk') === null && pr('2000') === null && pr('0') === null, 'parseRest: 10 sn altı ve 15 dk üstü reddedilir');
ok(pr('  75  SN ') === 75 && pr('1:30 ') === 90, 'parseRest: boşluk ve büyük harf toleransı');

// protein
let p = A.proteinPlan({ weightKg: 80, goal: 'cut', meals: [{ type: 'Kahvaltı', protein: 30 }, { type: 'Öğle', protein: 45 }, { type: 'Akşam', protein: 50 }, { type: 'Atıştırmalık', protein: 20 }], trained: false });
ok(Math.abs(p.gkg - 145 / 80) < 1e-9 && p.status === 'ok' && p.spread === 'iyi' && p.strong === 4, 'iyi dağılmış 145 g / 80 kg = 1,81 g/kg → ok');
ok(p.perMeal === 30, '80 kg için öğün başı hedef 30 g');
p = A.proteinPlan({ weightKg: 80, goal: 'cut', meals: [{ type: 'Akşam', protein: 120 }], trained: true });
ok(p.spread === 'zayif' && p.timing === 'eksik', 'tek öğünde yığılma = zayıf dağılım; antrenman sonrası protein yok = eksik');
p = A.proteinPlan({ weightKg: 80, goal: 'bulk', meals: [{ type: 'Antrenman sonrası', protein: 35 }, { type: 'Akşam', protein: 40 }], trained: true });
ok(p.timing === 'iyi' && p.post === 35, 'antrenman sonrası ≥20 g protein = iyi');
ok(A.proteinPlan({ weightKg: 80, goal: 'cut', meals: [], trained: false }).spread === null, 'öğün yoksa dağılım değerlendirilmez');
ok(A.proteinPlan({ weightKg: 80, goal: 'cut', meals: [{ type: 'Öğle', protein: 40 }] }).status === 'low', 'günlük protein çok düşükse "low"');

// kardiyo
ok(A.cardioStat('Koşu', 30, 5) === '30 dk · 5 km · 6:00 /km', 'koşu temposu 6:00 /km: ' + A.cardioStat('Koşu', 30, 5));
ok(A.cardioStat('Bisiklet', 60, 24) === '60 dk · 24 km · 24 km/sa', 'bisiklet hızı km/sa');
ok(A.cardioStat('Yüzme', 30, 1.5) === '30 dk · 1,5 km · 2:00 /100 m', 'yüzme 100 m temposu');
ok(A.cardioStat('Koşu', 20, 0) === '20 dk' && A.cardioStat('Koşu', 0, 5) === '', 'mesafe/süre yoksa yalnızca süre ya da boş');
ok(A.cardioStat('Koşu', 30, 5, { speed: 9, incline: 6, hr: 150 }) === '30 dk · 5 km · 6:00 /km · 9 km/sa · eğim %6 · nabız 150', 'eğim/hız/nabız ayrıntıları gösteriliyor');
ok(A.cardioStat('Bisiklet', 60, 24, { speed: 28, hr: 130 }) === '60 dk · 24 km · 28 km/sa · nabız 130', 'girilen hız, mesafeden hesaplananın yerine geçiyor');
ok(A.cardioStat('Yürüyüş', 40, 0, { incline: 12 }) === '40 dk · eğim %12', 'mesafe olmadan eğim gösterilebiliyor');
ok(A.cardioFields('Yürüyüş').map(f => f.k).join(',') === 'speed,incline', 'yürüyüşte hız ve eğim sorulur');
ok(A.cardioFields('Bisiklet').map(f => f.k).join(',') === 'speed,incline' && A.cardioFields('Yüzme').map(f => f.k).join(',') === 'speed,incline', 'tüm kardiyo türlerinde hız ve eğim sorulur');
ok(A.cardioFields('Koşu').every(f => f.k !== 'hr') && A.CARDIO_DETAIL.hr === undefined, 'nabız alanı istenmiyor');
ok(A.cardioFields('Yüzme')[0].label === 'Hız' && A.cardioFields('Yüzme')[0].unit === 'km/sa', 'alan etiketi ve birimi tanımlı');

// mesafe ve kalori otomatik hesap (kullanıcı km yazmaz)
ok(A.cardioDistance({ t: 'Koşu', min: 30, speed: 10 }) === 5, 'hız × süre → mesafe: 10 km/sa 30 dk = 5 km');
ok(A.cardioDistance({ t: 'Yürüyüş', min: 30 }) === 2.5, 'hız boşsa türün varsayılan hızı kullanılıyor: yürüyüş 5 km/sa 30 dk = 2,5 km');
ok(A.cardioDistance({ t: 'Bisiklet', min: 0, speed: 20 }) === 0 && A.cardioDistance({}) === 0, 'süre ya da hız yoksa mesafe 0');
ok(A.cardioBurn({ t: 'Koşu', min: 30, speed: 10, weight: 75 }) === 414, 'koşu MET/ACSM kalorisi: 10 km/sa 30 dk 75 kg ≈ 414 kcal');
ok(A.cardioBurn({ t: 'Yürüyüş', min: 30, speed: 5, weight: 75 }) === 133, 'yürüyüş MET/ACSM kalorisi: 5 km/sa 30 dk 75 kg ≈ 133 kcal');
ok(A.cardioBurn({ t: 'Bisiklet', min: 60, speed: 20, weight: 75 }) === 630, 'bisiklet MET kalorisi: 20 km/sa 60 dk 75 kg ≈ 630 kcal');
ok(A.cardioBurn({ t: 'Koşu', min: 0, speed: 10 }) === 0 && A.cardioBurn({}) === 0, 'süre yoksa kalori 0');
ok(A.cardioBurn({ t: 'Koşu', min: 30, speed: 10, incline: 10, weight: 75 }) > A.cardioBurn({ t: 'Koşu', min: 30, speed: 10, weight: 75 }), 'eğim arttıkça yakılan kalori artıyor');
const est = A.cardioEstimate({ t: 'Koşu', min: 30, speed: 10, weight: 75 });
ok(est.km === 5 && est.kcal === 414 && est.speed === 10 && est.t === 'Koşu', 'cardioEstimate mesafe, kalori ve hızı birlikte döndürüyor');
ok(A.cardioEstimate({ t: 'Yürüyüş', min: 30 }).speed === 5, 'cardioEstimate boş hızda varsayılan hızı döndürüyor');
ok(A.cardioStat('Koşu', 30, 5, { speed: 10, hr: 150, kcal: 414 }) === '30 dk · 5 km · 6:00 /km · 10 km/sa · nabız 150 · ≈ 414 kcal', 'kardiyo kalorisi yalnızca kardiyo özetinde gösteriliyor');
ok(!A.cardioStat('Koşu', 30, 5).includes('kcal'), 'kcal yoksa özette kalori yazılmıyor');

// CSV
const csv = A.toCsv(['Tarih', 'Not', 'Kilo'], [['2026-10-13', 'a;b "c"', 80.5], ['2026-10-14', '=1+1', null]]);
ok(csv === 'Tarih;Not;Kilo\r\n2026-10-13;"a;b ""c""";80,5\r\n2026-10-14;\'=1+1;\r\n', 'CSV: ayraç, tırnak kaçışı, ondalık virgül, formül enjeksiyonu engeli');

console.log(`\n${pass} geçti, ${fail} başarısız`);
process.exit(fail ? 1 : 0);
