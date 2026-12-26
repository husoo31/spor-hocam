// Yapay zekâsız yedek hesaplayıcı: Türkçe yiyecek metnini ayrıştırır, yerel USDA SR Legacy tablosuyla (localdata/foods.json)
// eşleştirir. Hiçbir ağ çağrısı yapmaz; yapay zekâ ve USDA/OFF çökse bile "yaklaşık" bir sonuç verir.
// Eşleşmeyen yiyecek (menemen, lahmacun, mantı…) için değer UYDURULMAZ; "bulunamadı" olarak döner.
import fs from 'node:fs';
import path from 'node:path';
import { plausibleProfile, quantity } from './public/nutrition.js';

/* ------------------------------------------------------------------ yazı düzeltme */
export const norm = s => String(s == null ? '' : s).toLocaleLowerCase('tr').replace(/ı/g, 'i').normalize('NFD').replace(/[̀-ͯ]/g, '')
  .replace(/[^a-z0-9.,/\s%-]/g, ' ').replace(/\s+/g, ' ').trim();


const NUMW = { bir: 1, iki: 2, uc: 3, dort: 4, bes: 5, alti: 6, yedi: 7, sekiz: 8, dokuz: 9, on: 10, yarim: 0.5, ceyrek: 0.25 };
// birim anahtarı -> { k: tür, f: çarpan }  (k: 'g' gram, 'ml' ≈ gram, 'adet', 'dilim', 'bardak', 'ykasik', 'tkasik', 'ckasik', 'kase', 'tabak', 'porsiyon', 'avuc', 'paket', 'kutu', 'sise')
/** @type {[string[], {k: string, f?: number}][]} */
const UNITS = [
  [['g', 'gr', 'gram'], { k: 'g', f: 1 }], [['kg', 'kilo', 'kilogram'], { k: 'g', f: 1000 }],
  [['ml', 'mililitre'], { k: 'g', f: 1 }], [['l', 'lt', 'litre'], { k: 'g', f: 1000 }],
  [['adet', 'tane', 'parca'], { k: 'adet' }], [['dilim'], { k: 'dilim' }],
  [['su bardagi', 'bardak', 'bardagi', 'cay bardagi', 'fincan', 'kupa'], { k: 'bardak' }],
  [['yemek kasigi', 'kasik', 'kasigi', 'y kasigi', 'ykasik'], { k: 'ykasik' }], [['tatli kasigi'], { k: 'tkasik' }], [['cay kasigi'], { k: 'ckasik' }],
  [['kase'], { k: 'kase' }], [['tabak'], { k: 'tabak' }], [['porsiyon'], { k: 'porsiyon' }], [['avuc'], { k: 'avuc' }],
  [['paket'], { k: 'paket' }], [['kutu'], { k: 'kutu' }], [['sise'], { k: 'sise' }],
];
const UNIT_MAP = new Map(); for (const [keys, v] of UNITS) for (const k of keys) UNIT_MAP.set(k, v);
// bardak ölçüleri (ml): su bardağı 200, çay bardağı 100, fincan 100, kupa 250
const CUP_ML = { 'su bardagi': 200, bardak: 200, bardagi: 200, 'cay bardagi': 100, fincan: 100, kupa: 250 };
const VOLUME_UNITS = new Set(['ml', 'mililitre', 'l', 'lt', 'litre']);
const USDA_CUP_ML = 236.6;
const SIZE = { kucuk: 0.75, orta: 1, buyuk: 1.3 };

/* ------------------------------------------------------------------ Türkçe yiyecek → USDA eşleme tablosu
   k: Türkçe anahtarlar (en az bir kelime başı eşleşmesi); q: USDA açıklamasında geçmesi gereken İngilizce kelimeler
   ('=' ile başlıyorsa tam açıklama). u: bu yiyeceğe özel birim gramları (adet, dilim, bardak, ykasik, tkasik, ckasik, kase, tabak, porsiyon, avuc, paket, kutu, sise)
   p: ölçü belirtilmediğinde tipik porsiyon (g). Rakamlar tipik Türk porsiyonlarıdır; hepsi "varsayım" olarak notla bildirilir. */
export const ALIASES = [
  // --- yumurta ve süt ürünleri
  { k: ['haslanmis yumurta', 'yumurta haslanmis', 'kati haslanmis yumurta'], q: '=Egg, whole, cooked, hard-boiled', u: { adet: 50 }, p: 50 },
  { k: ['cig yumurta'], q: '=Egg, whole, raw, fresh', u: { adet: 50 }, p: 50 },
  { k: ['cig yumurta aki', 'cig yumurta beyazi'], q: '=Egg, white, raw, fresh', u: { adet: 33 }, p: 33 },
  { k: ['yumurta aki', 'yumurta beyazi', 'yumurtanin aki', 'yumurtanin beyazi', 'yumurta beyazlari'], q: '=Egg, white, raw, fresh', u: { adet: 33 }, p: 33, note: 'Hazırlama şekli belirtilmediği için USDA çiğ yumurta akı kaydı kullanıldı' },
  { k: ['cig yumurta sarisi'], q: '=Egg, yolk, raw, fresh', u: { adet: 17 }, p: 17 },
  { k: ['yumurta sarisi', 'yumurtanin sarisi', 'yumurta sarilari'], q: '=Egg, yolk, raw, fresh', u: { adet: 17 }, p: 17, note: 'Hazırlama şekli belirtilmediği için USDA çiğ yumurta sarısı kaydı kullanıldı' },
  { k: ['sahanda yumurta', 'kizarmis yumurta'], q: '=Egg, whole, cooked, fried', u: { adet: 46 }, p: 46 },
  { k: ['omlet'], q: '=Egg, whole, cooked, omelet', u: { adet: 61 }, p: 120 },
  { k: ['cirpilmis yumurta'], q: '=Egg, whole, cooked, scrambled', u: { adet: 61 }, p: 120 },
  { k: ['yumurta'], q: '=Egg, whole, cooked, hard-boiled', u: { adet: 50 }, p: 50, note: 'yumurtanın pişirilme şekli belirtilmedi, haşlanmış varsayıldı' },
  { k: ['yagsiz sut'], q: '=Milk, nonfat, fluid, with added vitamin A and vitamin D (fat free or skim)', u: { bardak: 245 }, p: 200 },
  { k: ['sut'], q: '=Milk, whole, 3.25% milkfat, with added vitamin D', u: { bardak: 244 }, p: 200 },
  { k: ['suzme yogurt', 'sade yogurt', 'yogurt', 'tam yagli yogurt', 'tam yagli kaymaksiz yogurt', 'kaymaksiz tam yagli yogurt'], q: '=Yogurt, plain, whole milk', u: { bardak: 245, kase: 200, ykasik: 15 }, p: 170 },
  { k: ['az yagli yogurt', 'az yagli kaymaksiz yogurt', 'kaymaksiz az yagli yogurt'], q: '=Yogurt, plain, low fat', u: { bardak: 245, kase: 200, ykasik: 15 }, p: 170 },
  { k: ['kaymaksiz yogurt', 'sade kaymaksiz yogurt', 'kaymaksiz sade yogurt'], q: '=Yogurt, plain, low fat', u: { bardak: 245, kase: 200, ykasik: 15 }, p: 170, note: 'Yağ oranı belirtilmediği için USDA sade az yağlı yoğurt ortalaması kullanıldı. Kaymaksız yoğurdun yağ oranı ürüne göre değişebilir' },
  { k: ['yagsiz yogurt', 'yagsiz kaymaksiz yogurt', 'kaymaksiz yagsiz yogurt'], q: '=Yogurt, plain, skim milk', u: { bardak: 245, kase: 200 }, p: 170 },
  { k: ['beyaz peynir'], q: '=Cheese, feta', u: { dilim: 30, adet: 30 }, p: 40 },
  { k: ['kasar', 'kashar'], q: '=Cheese, provolone', u: { dilim: 20, adet: 20 }, p: 30 },
  { k: ['cheddar', 'cedar peyniri'], q: '=Cheese, cheddar, sharp, sliced', u: { dilim: 20 }, p: 30 },
  { k: ['mozzarella'], q: '=Cheese, mozzarella, whole milk', u: { dilim: 20 }, p: 30 },
  { k: ['lor'], q: '=Cheese, cottage, lowfat, 2% milkfat', u: { kase: 113 }, p: 100 },
  { k: ['krem peynir'], q: '=Cheese, cream', u: { ykasik: 15 }, p: 30 },
  { k: ['tereyagi'], q: '=Butter, salted', u: { ykasik: 14, ckasik: 5, tkasik: 9 }, p: 10 },
  // --- et, tavuk, balık
  { k: ['firinda tavuk gogsu'], q: '=Chicken, broilers or fryers, breast, meat only, cooked, roasted', u: { porsiyon: 150 }, p: 150 },
  { k: ['tavuk gogsu', 'pismis tavuk gogsu'], q: '=Chicken, broilers or fryers, breast, meat only, cooked, roasted', u: { porsiyon: 150 }, p: 150, note: 'Pişirme yöntemi belirtilmediği için derisiz fırın tavuk göğsü referansı kullanıldı. Gramaj çiğ tartıldıysa besini çiğ olarak belirt' },
  { k: ['tavuk'], q: '=Chicken, broilers or fryers, breast, meat only, cooked, roasted', u: { porsiyon: 150 }, p: 150, note: 'Tavuk parçası ve hazırlama şekli belirtilmediği için derisiz fırın tavuk göğsü referansı kullanıldı. Gramaj çiğ tartıldıysa besini çiğ olarak belirt' },
  { k: ['pismis tavuk', 'pismis tavuk eti'], q: '=Chicken, broilers or fryers, meat only, cooked, roasted', u: { porsiyon: 150 }, p: 150, note: 'Tavuk parçası belirtilmediği için derisiz tavuk eti ortalaması kullanıldı. Pişirme yöntemi fırın olarak varsayıldı' },
  { k: ['firinda tavuk'], q: '=Chicken, broilers or fryers, meat only, cooked, roasted', u: { porsiyon: 150 }, p: 150, note: 'Tavuk parçası belirtilmediği için derisiz fırında pişmiş tavuk eti ortalaması kullanıldı' },
  { k: ['izgara tavuk gogsu'], q: '=Chicken, broiler or fryers, breast, skinless, boneless, meat only, cooked, grilled', u: { porsiyon: 150 }, p: 150 },
  { k: ['izgara tavuk'], q: '=Chicken, broiler or fryers, breast, skinless, boneless, meat only, cooked, grilled', u: { porsiyon: 150 }, p: 150, note: 'Tavuk parçası belirtilmediği için derisiz ızgara tavuk göğsü referansı kullanıldı' },
  { k: ['kizarmis tavuk gogsu', 'kizartilmis tavuk gogsu'], q: '=Chicken, broilers or fryers, breast, meat only, cooked, fried', p: 150 },
  { k: ['cig tavuk', 'cig tavuk eti'], q: '=Chicken, broilers or fryers, meat only, raw', p: 150, note: 'Parça belirtilmediği için USDA’nın çiğ, derisiz tavuk eti ortalaması kullanıldı' },
  { k: ['cig tavuk gogsu'], q: '=Chicken, broiler or fryers, breast, skinless, boneless, meat only, raw', p: 150 },
  { k: ['tavuk but', 'tavuk baget'], q: '=Chicken, broilers or fryers, thigh, meat only, cooked, roasted', u: { adet: 116 }, p: 116 },
  { k: ['dana kiyma', 'kiyma'], q: '=Beef, ground, unspecified fat content, cooked', p: 100 },
  { k: ['kofte'], q: '=Beef, ground, patties, frozen, cooked, broiled', u: { adet: 40 }, p: 120, note: 'ızgara köfte için ince kıyma tahmini; baharat/ekmek içeriği dahil değil' },
  { k: ['kuzu', 'kuzu eti'], q: '=Lamb, ground, cooked, broiled', p: 100 },
  { k: ['hindi'], q: '=Turkey, whole, breast, meat only, cooked, roasted', p: 100 },
  { k: ['hindi fume', 'hindi jambon'], q: '=Turkey breast, sliced, prepackaged', u: { dilim: 16 }, p: 48 },
  { k: ['jambon'], q: '=Ham, sliced, regular (approximately 11% fat)', u: { dilim: 28 }, p: 56 },
  { k: ['ton baligi', 'ton'], q: '=Fish, tuna, light, canned in water, drained solids (Includes foods for USDA\'s Food Distribution Program)', u: { kutu: 140 }, p: 100 },
  { k: ['somon'], q: '=Fish, salmon, Atlantic, farmed, cooked, dry heat', p: 150 },
  { k: ['karides'], q: '=Crustaceans, shrimp, cooked', p: 100 },
  // --- tahıl ve bakliyat
  { k: ['pilav', 'pirinc pilavi', 'pisirilmis pirinc'], q: '=Rice, white, long-grain, regular, enriched, cooked', u: { tabak: 200, bardak: 158, kase: 160 }, p: 200, note: 'sade haşlanmış pirinç değeri; pilava eklenen tereyağı/yağ dahil değil' },
  { k: ['cig pirinc', 'pirinc'], q: '=Rice, white, long-grain, regular, raw, enriched', u: { bardak: 185 }, p: 100 },
  { k: ['makarna', 'spagetti'], q: '=Pasta, cooked, enriched, without added salt', u: { tabak: 200, bardak: 140 }, p: 200 },
  { k: ['cig makarna'], q: '=Pasta, dry, enriched', p: 80 },
  { k: ['bulgur pilavi', 'bulgur'], q: '=Bulgur, cooked', u: { tabak: 200, bardak: 182 }, p: 200, note: 'sade pişmiş bulgur değeri; eklenen yağ dahil değil' },
  { k: ['yulaf ezmesi', 'yulaf'], q: '=Cereals, oats, regular and quick, not fortified, dry', u: { bardak: 81, ykasik: 6 }, p: 40 },
  { k: ['misir gevregi'], q: 'cereals ready-to-eat corn flakes', u: { bardak: 28, kase: 40 }, p: 30 },
  { k: ['tam bugday ekmegi', 'tam bugday ekmek', 'kepek ekmegi'], q: '=Bread, whole-wheat, commercially prepared', u: { dilim: 28 }, p: 56 },
  { k: ['cavdar ekmegi'], q: '=Bread, rye', u: { dilim: 32 }, p: 64 },
  { k: ['pide', 'lavas'], q: '=Bread, pita, white, enriched', u: { adet: 60 }, p: 60 },
  { k: ['ekmek', 'beyaz ekmek', 'tost ekmegi'], q: '=Bread, white wheat', u: { dilim: 28 }, p: 56 },
  { k: ['nohut'], q: '=Chickpeas (garbanzo beans, bengal gram), mature seeds, cooked, boiled, without salt', u: { bardak: 164, kase: 164 }, p: 150, note: 'sade haşlanmış nohut değeri' },
  { k: ['kirmizi mercimek', 'mercimek'], q: '=Lentils, mature seeds, cooked, boiled, without salt', u: { bardak: 198, kase: 198 }, p: 150 },
  { k: ['kuru fasulye', 'fasulye'], q: '=Beans, white, mature seeds, cooked, boiled, without salt', u: { bardak: 179, tabak: 200 }, p: 200, note: 'sade haşlanmış fasulye değeri; yemeğe eklenen yağ, et ve salça dahil değil' },
  { k: ['barbunya'], q: '=Beans, pinto, mature seeds, cooked, boiled, without salt', u: { bardak: 171 }, p: 150 },
  { k: ['kinoa'], q: '=Quinoa, cooked', u: { bardak: 185 }, p: 150 },
  // --- sebze
  { k: ['patates kizartmasi', 'kizartilmis patates', 'cips patates'], q: '=Fast foods, potato, french fried in vegetable oil', u: { porsiyon: 117 }, p: 117 },
  { k: ['haslanmis patates', 'patates'], q: '=Potatoes, boiled, cooked in skin, flesh, without salt', u: { adet: 170 }, p: 170 },
  { k: ['cig patates', 'cig kabuklu patates'], q: '=Potatoes, flesh and skin, raw', p: 170, note: 'USDA çiğ, etli kısmı ve kabuğu birlikte ölçülen patates kaydı kullanıldı' },
  { k: ['domates'], q: '=Tomatoes, red, ripe, raw, year round average', u: { adet: 123 }, p: 123 },
  { k: ['salatalik'], q: 'cucumber with peel raw', u: { adet: 100 }, p: 100 },
  { k: ['havuc'], q: '=Carrots, raw', u: { adet: 61 }, p: 61 },
  { k: ['sogan'], q: '=Onions, raw', u: { adet: 110 }, p: 110 },
  { k: ['biber', 'yesil biber'], q: '=Peppers, sweet, green, raw', u: { adet: 119 }, p: 100 },
  { k: ['patlican'], q: '=Eggplant, cooked, boiled, drained, without salt', p: 150 },
  { k: ['kabak'], q: '=Squash, summer, zucchini, includes skin, cooked, boiled, drained, without salt', p: 150 },
  { k: ['ispanak'], q: '=Spinach, cooked, boiled, drained, without salt', u: { bardak: 180 }, p: 150 },
  { k: ['brokoli'], q: '=Broccoli, cooked, boiled, drained, without salt', u: { bardak: 156 }, p: 150 },
  { k: ['karnabahar'], q: '=Cauliflower, cooked, boiled, drained, without salt', p: 150 },
  { k: ['marul'], q: '=Lettuce, cos or romaine, raw', u: { avuc: 30 }, p: 50 },
  { k: ['misir'], q: '=Corn, sweet, yellow, cooked, boiled, drained, without salt', u: { adet: 90 }, p: 100 },
  { k: ['mantar'], q: '=Mushrooms, white, raw', p: 70 },
  { k: ['zeytin'], q: 'olives ripe canned', u: { adet: 4 }, p: 30 },
  // --- meyve
  { k: ['elma'], q: '=Apples, raw, with skin (Includes foods for USDA\'s Food Distribution Program)', u: { adet: 182 }, p: 182 },
  { k: ['muz'], q: '=Bananas, raw', u: { adet: 118 }, p: 118 },
  { k: ['portakal'], q: '=Oranges, raw, all commercial varieties', u: { adet: 131 }, p: 131 },
  { k: ['mandalina'], q: '=Tangerines, (mandarin oranges), raw', u: { adet: 88 }, p: 88 },
  { k: ['uzum'], q: '=Grapes, red or green (European type, such as Thompson seedless), raw', u: { avuc: 80 }, p: 100 },
  { k: ['cilek'], q: '=Strawberries, raw', u: { avuc: 80, bardak: 152 }, p: 100 },
  { k: ['karpuz'], q: '=Watermelon, raw', u: { dilim: 286 }, p: 200 },
  { k: ['kavun'], q: '=Melons, cantaloupe, raw', u: { dilim: 200 }, p: 200 },
  { k: ['seftali'], q: '=Peaches, yellow, raw', u: { adet: 150 }, p: 150 },
  { k: ['armut'], q: '=Pears, raw', u: { adet: 178 }, p: 178 },
  { k: ['kiraz'], q: '=Cherries, sweet, raw', u: { avuc: 60 }, p: 100 },
  { k: ['kayisi'], q: '=Apricots, raw', u: { adet: 35 }, p: 105 },
  { k: ['kuru kayisi'], q: '=Apricots, dried, sulfured, uncooked', u: { adet: 8 }, p: 40 },
  { k: ['incir'], q: '=Figs, raw', u: { adet: 50 }, p: 100 },
  { k: ['kuru uzum'], q: '=Raisins, golden, seedless', u: { avuc: 30 }, p: 30 },
  { k: ['hurma'], q: '=Dates, medjool', u: { adet: 24 }, p: 48 },
  { k: ['avokado'], q: '=Avocados, raw, all commercial varieties', u: { adet: 201 }, p: 100 },
  { k: ['nar'], q: '=Pomegranates, raw', u: { adet: 282 }, p: 100 },
  { k: ['kivi'], q: 'kiwifruit green raw', u: { adet: 69 }, p: 69 },
  { k: ['ananas'], q: '=Pineapple, raw, all varieties', u: { dilim: 84 }, p: 100 },
  { k: ['limon'], q: '=Lemons, raw, without peel', u: { adet: 58 }, p: 58 },
  // --- kuruyemiş ve yağlar
  { k: ['badem'], q: '=Nuts, almonds', u: { avuc: 28, adet: 1.2 }, p: 30 },
  { k: ['ceviz'], q: '=Nuts, walnuts, english', u: { avuc: 28, adet: 5 }, p: 30 },
  { k: ['findik'], q: '=Nuts, hazelnuts or filberts', u: { avuc: 28, adet: 1.4 }, p: 30 },
  { k: ['antep fistigi', 'fistik'], q: '=Nuts, pistachio nuts, raw', u: { avuc: 28 }, p: 30 },
  { k: ['yer fistigi'], q: '=Peanuts, all types, raw', u: { avuc: 28 }, p: 30 },
  { k: ['kaju'], q: '=Nuts, cashew nuts, raw', u: { avuc: 28 }, p: 30 },
  { k: ['ay cekirdegi'], q: '=Seeds, sunflower seed kernels, dried', u: { avuc: 30 }, p: 30 },
  { k: ['fistik ezmesi'], q: '=Peanut butter, smooth style, with salt (Includes foods for USDA\'s Food Distribution Program)', u: { ykasik: 16, ckasik: 5, tkasik: 10 }, p: 32 },
  { k: ['tahin'], q: '=Seeds, sesame butter, tahini, from roasted and toasted kernels (most common type)', u: { ykasik: 15 }, p: 15 },
  { k: ['zeytinyagi', 'zeytin yagi'], q: '=Oil, olive, salad or cooking', u: { ykasik: 13.5, tkasik: 9, ckasik: 4.5 }, p: 14 },
  { k: ['tuz', 'sofra tuzu'], q: '=Salt, table', p: null },
  { k: ['aycicek yagi', 'sivi yag'], q: '=Oil, sunflower, linoleic, (approx. 65%)', u: { ykasik: 13.6, tkasik: 9, ckasik: 4.5 }, p: 14 },
  // --- tatlılar ve şekerler
  { k: ['bal', 'cicek bali', 'petek bali', 'ballar'], q: '=Honey', u: { ykasik: 21, tkasik: 14, ckasik: 7 }, p: 21 },
  { k: ['seker'], q: '=Sugars, granulated', u: { ykasik: 12.5, tkasik: 8, ckasik: 4 }, p: 4 },
  { k: ['sutlu cikolata', 'cikolata'], q: '=Candies, milk chocolate', u: { adet: 5, dilim: 5 }, p: 30 },
  { k: ['bitter cikolata'], q: '=Chocolate, dark, 70-85% cacao solids', u: { dilim: 5 }, p: 30 },
  { k: ['recel'], q: '=Jams and preserves', u: { ykasik: 20, ckasik: 7 }, p: 20 },
  { k: ['dondurma'], q: '=Ice creams, vanilla', u: { kase: 66 }, p: 100 },
  // --- içecekler
  { k: ['kola', 'cola'], q: '=Beverages, carbonated, cola, regular', u: { bardak: 200, kutu: 330, sise: 330 }, p: 200 },
  { k: ['gazoz'], q: '=Beverages, carbonated, lemon-lime soda, no caffeine', u: { bardak: 200, kutu: 330, sise: 330 }, p: 200 },
  { k: ['portakal suyu'], q: '=Orange juice, raw (Includes foods for USDA\'s Food Distribution Program)', u: { bardak: 200 }, p: 200 },
  { k: ['elma suyu'], q: 'apple juice canned or bottled unsweetened without added ascorbic acid', u: { bardak: 200 }, p: 200 },
  { k: ['cay', 'sekersiz cay'], q: '=Beverages, tea, black, brewed, prepared with tap water', u: { bardak: 100 }, p: 100 },
  { k: ['kahve', 'turk kahvesi', 'filtre kahve'], q: '=Beverages, coffee, brewed, prepared with tap water', u: { bardak: 100, fincan: 60 }, p: 100 },
  { k: ['bira'], q: '=Alcoholic beverage, beer, regular, all', u: { bardak: 250, kutu: 330, sise: 330 }, p: 330 },
  { k: ['sarap'], q: '=Alcoholic beverage, wine, table, red', u: { bardak: 150 }, p: 150 },
  { k: ['su'], q: '=Beverages, water, tap, drinking', u: { bardak: 200 }, p: 200 },
  // --- hazır yiyecek
  { k: ['pizza'], q: '=Pizza, meat and vegetable topping, regular crust, frozen, cooked', u: { dilim: 100 }, p: 200, note: 'dilim gramajı pizza boyuna göre çok değişir' },
  { k: ['hamburger'], q: 'fast foods hamburger large single patty with condiments', u: { adet: 226 }, p: 226 },
  { k: ['humus'], q: '=Hummus, commercial', u: { ykasik: 15 }, p: 60 },
  /* --- Türk mutfağında sık geçen, USDA SR Legacy'de karşılığı olan besinler. Yalnızca gerçekten aynı ürün olanlar notsuz kalır (güven yüksek);
     yaklaşık karşılıklara açık not yazılır (güven orta). USDA'da karşılığı olmayanlar (ayran, simit, menemen, çorba…) ELLE EKLENMEZ: değer uydurulmaz. */
  // süt ürünleri ve bitkisel sütler
  { k: ['yarim yagli sut', 'yari yagli sut'], q: '=Milk, reduced fat, fluid, 2% milkfat, with added vitamin A and vitamin D', u: { bardak: 244 }, p: 200 },
  { k: ['badem sutu'], q: '=Beverages, almond milk, unsweetened, shelf stable', u: { bardak: 262 }, p: 200, note: 'şekersiz badem sütü kaydı kullanıldı; şekerli veya aromalı ürünlerde değerler daha yüksektir' },
  { k: ['soya sutu'], q: '=Soymilk, original and vanilla, unfortified', u: { bardak: 243 }, p: 200, note: 'soya sütünün değerleri ürüne göre değişir (şeker, vitamin eklenmesi)' },
  { k: ['parmesan', 'parmesan peyniri'], q: '=Cheese, parmesan, grated', u: { ykasik: 5 }, p: 10, note: 'rendelenmiş parmesan kaydı kullanıldı' },
  { k: ['tofu'], q: '=Tofu, raw, firm, prepared with calcium sulfate', p: 100 },
  // balık ve deniz ürünleri
  { k: ['levrek', 'izgara levrek', 'pismis levrek'], q: '=Fish, sea bass, mixed species, cooked, dry heat', u: { porsiyon: 150, adet: 150 }, p: 150 },
  { k: ['cig levrek'], q: '=Fish, sea bass, mixed species, raw', p: 150 },
  { k: ['alabalik', 'izgara alabalik'], q: '=Fish, trout, rainbow, farmed, cooked, dry heat', u: { porsiyon: 150, adet: 150 }, p: 150 },
  { k: ['uskumru', 'izgara uskumru'], q: '=Fish, mackerel, Atlantic, cooked, dry heat', u: { porsiyon: 150, adet: 150 }, p: 150 },
  { k: ['morina'], q: '=Fish, cod, Atlantic, cooked, dry heat', p: 150 },
  { k: ['mezgit'], q: '=Fish, whiting, mixed species, cooked, dry heat', p: 150 },
  { k: ['hamsi'], q: '=Fish, anchovy, european, raw', p: 150, note: 'çiğ hamsi kaydı kullanıldı; tavada kızartıldıysa yağ nedeniyle kalori daha yüksektir' },
  { k: ['sardalya konservesi', 'konserve sardalya'], q: '=Fish, sardine, Atlantic, canned in oil, drained solids with bone', u: { kutu: 90 }, p: 90 },
  { k: ['ahtapot'], q: '=Mollusks, octopus, common, cooked, moist heat', p: 100 },
  { k: ['kalamar tava', 'kizarmis kalamar', 'kalamar kizartmasi'], q: '=Mollusks, squid, mixed species, cooked, fried', p: 150, note: 'USDA’nın kaplamalı kızartılmış kalamar kaydı kullanıldı' },
  { k: ['midye'], q: '=Mollusks, mussel, blue, cooked, moist heat', p: 100, note: 'buharda pişmiş midye kaydı kullanıldı; dolma veya tava değildir' },
  // et
  { k: ['tavuk kanat', 'tavuk kanadi'], q: '=Chicken, broilers or fryers, wing, meat and skin, cooked, roasted', u: { adet: 85 }, p: 170 },
  // tahıl, bakliyat, hamur
  { k: ['kuskus', 'kuskus pilavi', 'pismis kuskus'], q: '=Couscous, cooked', u: { tabak: 200, bardak: 157, kase: 160 }, p: 150 },
  { k: ['cig kuskus'], q: '=Couscous, dry', u: { bardak: 173 }, p: 60 },
  { k: ['irmik'], q: '=Semolina, enriched', u: { ykasik: 10 }, p: 40 },
  { k: ['un', 'bugday unu', 'beyaz un'], q: '=Wheat flour, white, all-purpose, enriched, bleached', u: { ykasik: 8, bardak: 125 }, p: 30 },
  { k: ['esmer pirinc pilavi', 'pismis esmer pirinc'], q: '=Rice, brown, long-grain, cooked (Includes foods for USDA\'s Food Distribution Program)', u: { tabak: 200, bardak: 202, kase: 160 }, p: 200 },
  { k: ['borulce'], q: '=Cowpeas, common (blackeyes, crowder, southern), mature seeds, cooked, boiled, without salt', u: { bardak: 171, tabak: 200 }, p: 150, note: 'sade haşlanmış börülce değeri; eklenen yağ dahil değil' },
  { k: ['yesil mercimek'], q: '=Lentils, mature seeds, cooked, boiled, without salt', u: { bardak: 198, kase: 198 }, p: 150 },
  { k: ['tortilla', 'tortilla ekmegi'], q: '=Tortillas, ready-to-bake or -fry, flour, shelf stable', u: { adet: 49 }, p: 49 },
  { k: ['kruvasan', 'croissant'], q: '=Croissants, butter', u: { adet: 57 }, p: 57 },
  // atıştırmalık ve tatlı
  { k: ['patates cipsi', 'cipsi'], q: '=Snacks, potato chips, plain, salted', u: { paket: 50, avuc: 25 }, p: 30, note: 'sade tuzlu patates cipsi kaydı kullanıldı; aromalı ürünlerde değerler değişir' },
  { k: ['misir patlagi', 'patlamis misir', 'patlak misir'], q: '=Snacks, popcorn, air-popped', u: { avuc: 8 }, p: 30, note: 'yağsız, havada patlatılmış mısır kaydı kullanıldı; tereyağlı veya karamelli ürünlerde kalori çok daha yüksektir' },
  { k: ['tahin helvasi', 'helva'], q: '=Candies, halavah, plain', u: { dilim: 30 }, p: 30, note: 'USDA sade helva kaydı kullanıldı; Türk tahin helvasının değerleri markaya göre değişir' },
  { k: ['pekmez', 'uzum pekmezi'], q: '=Molasses', u: { ykasik: 20 }, p: 20, note: 'USDA’da pekmez kaydı yok; en yakın "molasses" kaydı kullanıldı' },
  { k: ['akcaagac surubu'], q: '=Syrups, maple', u: { ykasik: 20 }, p: 20 },
  { k: ['esmer seker'], q: '=Sugars, brown', u: { ykasik: 13.8, ckasik: 4.6 }, p: 4 },
  // sos, salça, turşu
  { k: ['ketcap'], q: '=Catsup', u: { ykasik: 17, ckasik: 6 }, p: 17 },
  { k: ['mayonez'], q: '=Salad dressing, mayonnaise, regular', u: { ykasik: 13.8, ckasik: 4.6 }, p: 14 },
  { k: ['hardal'], q: '=Mustard, prepared, yellow', u: { ykasik: 15, ckasik: 5 }, p: 5 },
  { k: ['domates salcasi'], q: '=Tomato products, canned, paste, without salt added (Includes foods for USDA\'s Food Distribution Program)', u: { ykasik: 16, ckasik: 5 }, p: 16 },
  { k: ['salatalik tursusu', 'hiyar tursusu'], q: '=Pickles, cucumber, sour', u: { adet: 65 }, p: 65 },
  // sebze
  { k: ['tatli patates'], q: '=Sweet potato, cooked, baked in skin, flesh, without salt', u: { adet: 130 }, p: 130 },
  { k: ['balkabagi'], q: '=Pumpkin, cooked, boiled, drained, without salt', u: { bardak: 245 }, p: 150 },
  { k: ['pirasa'], q: '=Leeks, (bulb and lower leaf-portion), cooked, boiled, drained, without salt', u: { adet: 124 }, p: 100 },
  { k: ['enginar'], q: '=Artichokes, (globe or french), cooked, boiled, drained, without salt', u: { adet: 120 }, p: 120 },
  { k: ['bamya'], q: '=Okra, cooked, boiled, drained, without salt', p: 150 },
  { k: ['taze fasulye'], q: '=Beans, snap, green, cooked, boiled, drained, without salt', u: { bardak: 125 }, p: 150 },
  { k: ['bezelye'], q: '=Peas, green, cooked, boiled, drained, without salt', u: { bardak: 160 }, p: 100 },
  { k: ['lahana', 'beyaz lahana'], q: '=Cabbage, cooked, boiled, drained, without salt', p: 100 },
  { k: ['pancar'], q: '=Beets, cooked, boiled, drained', u: { adet: 50 }, p: 100 },
  { k: ['turp'], q: '=Radishes, raw', u: { adet: 4.5 }, p: 50 },
  { k: ['roka'], q: '=Arugula, raw', u: { avuc: 20 }, p: 30 },
  { k: ['maydanoz'], q: '=Parsley, fresh', u: { ykasik: 3.8 }, p: 10 },
  // meyve ve meyve suyu
  { k: ['greyfurt'], q: '=Grapefruit, raw, pink and red and white, all areas', u: { adet: 256 }, p: 256 },
  { k: ['erik'], q: '=Plums, raw', u: { adet: 66 }, p: 100 },
  { k: ['dut'], q: '=Mulberries, raw', u: { avuc: 35 }, p: 100 },
  { k: ['bogurtlen'], q: '=Blackberries, raw', u: { avuc: 40 }, p: 100 },
  { k: ['ahududu'], q: '=Raspberries, raw', u: { avuc: 40 }, p: 100 },
  { k: ['yaban mersini'], q: '=Blueberries, raw', u: { avuc: 50 }, p: 100 },
  { k: ['visne'], q: '=Cherries, sour, red, raw', u: { avuc: 60 }, p: 100 },
  { k: ['mango'], q: '=Mangos, raw', u: { adet: 336 }, p: 165 },
  { k: ['kuru incir'], q: '=Figs, dried, uncooked', u: { adet: 20 }, p: 40 },
  { k: ['kuru erik'], q: '=Plums, dried (prunes), uncooked', u: { adet: 9.5 }, p: 40 },
  { k: ['limon suyu'], q: '=Lemon juice, raw', u: { ykasik: 15, ckasik: 5, bardak: 244 }, p: 15 },
  { k: ['domates suyu'], q: '=Tomato juice, canned, without salt added', u: { bardak: 243 }, p: 200 },
  { k: ['uzum suyu'], q: '=Grape juice, canned or bottled, unsweetened, without added ascorbic acid', u: { bardak: 253 }, p: 200, note: 'şeker eklenmemiş üzüm suyu kaydı kullanıldı; şekerli ürünlerde değerler farklıdır' },
  // kuruyemiş, tohum, yağ
  { k: ['kabak cekirdegi'], q: '=Seeds, pumpkin and squash seed kernels, dried', u: { avuc: 30 }, p: 30 },
  { k: ['susam'], q: '=Seeds, sesame seeds, whole, dried', u: { ykasik: 9, ckasik: 3 }, p: 9 },
  { k: ['chia', 'chia tohumu'], q: '=Seeds, chia seeds, dried', u: { ykasik: 12, ckasik: 4 }, p: 12 },
  { k: ['keten tohumu'], q: '=Seeds, flaxseed', u: { ykasik: 10.3, ckasik: 3.4 }, p: 10 },
  { k: ['cam fistigi'], q: '=Nuts, pine nuts, dried', u: { avuc: 28 }, p: 30 },
  { k: ['kestane'], q: '=Nuts, chestnuts, european, roasted', u: { adet: 8.4 }, p: 80 },
  { k: ['badem ezmesi'], q: '=Nuts, almond butter, plain, without salt added', u: { ykasik: 16, ckasik: 5, tkasik: 10 }, p: 32 },
  { k: ['margarin'], q: '=Margarine, regular, 80% fat, composite, stick, with salt', u: { ykasik: 14, ckasik: 4.7, tkasik: 9 }, p: 10 },
  { k: ['kanola yagi'], q: '=Oil, canola', u: { ykasik: 14, tkasik: 9, ckasik: 4.5 }, p: 14 },
];

/* ------------------------------------------------------------------ ayrıştırma
   Her sözcük {n: düzeltilmiş, o: kullanıcının yazdığı} çifti olarak taşınır; böylece ekranda Türkçe karakterli özgün ad görünür. */
function parseNumber(tok) {
  if (NUMW[tok] !== undefined) return NUMW[tok];
  let m = tok.match(/^(\d+)\/(\d+)$/); if (m) return Number(m[1]) / Number(m[2]);
  m = tok.match(/^(\d+(?:[.,]\d+)?)(?:-\d+(?:[.,]\d+)?)?$/); if (m) return Number(m[1].replace(',', '.'));
  return null;
}
// "2 yumurta, 1 dilim ekmek ve süt" -> ["2 yumurta", "1 dilim ekmek", "süt"] (özgün yazımla)
export function parseSegments(text) {
  const input = String(text || ''), parts = [];
  let depth = 0, start = 0;
  for (const match of input.matchAll(/\(|\)|\s+(?:ve|ile)\s+|[+;&\n]|(?<!\d),|,(?!\d)/giu)) {
    if (match[0] === '(') depth++;
    else if (match[0] === ')') depth = Math.max(0, depth - 1);
    else if (!depth) {
      parts.push(input.slice(start, match.index));
      start = match.index + match[0].length;
    }
  }
  return [...parts, input.slice(start)].map(s => s.trim()).filter(Boolean);
}
// "2 su bardağı süt", "150 g tavuk göğsü", "yumurta 2 adet", "yarım muz", "iki buçuk dilim ekmek"
export function parseItem(seg) {
  let tk = seg.split(/\s+/).filter(Boolean).map(o => {
    const n = norm(o);
    const bare = n.replace(/\.$/, '');
    return {o, n:UNIT_MAP.has(bare) ? bare : n};
  }).filter(t => t.n);
  let qty = null, unit = null, size = 1, count = null;
  // "150g", "250ml" gibi yapışık yazım
  tk = tk.flatMap(t => { const m = t.n.match(/^(\d+(?:[.,/]\d+)?)(g|gr|gram|kg|kilo|kilogram|ml|l|lt)\.?$/); return m ? [{ o: m[1], n: m[1] }, { o: m[2], n: m[2] }] : [t]; });
  const weights = tk.flatMap((t,i) => parseNumber(t.n) !== null && UNIT_MAP.get(tk[i + 1]?.n)?.k === 'g' && !VOLUME_UNITS.has(tk[i + 1].n) ? [i] : []);
  const mass = weights[0] ?? -1;
  if (mass >= 0) {
    qty = parseNumber(tk[mass].n);
    const key = tk[mass + 1].n;
    unit = {key, ...UNIT_MAP.get(key)};
    tk.splice(mass, 2);
  }
  const ni = tk.findIndex((t, i) => parseNumber(t.n) !== null && tk[i - 1]?.n !== 'yuzde' && tk[i + 1]?.n !== 'yagli' &&
    (!unit || i < mass || UNIT_MAP.get(tk[i + 1]?.n)?.k === 'adet' || (i===0 && /^\d/.test(t.n))));
  if (ni >= 0) {
    let value = parseNumber(tk[ni].n); tk.splice(ni, 1);
    if (tk[ni]?.n === 'bucuk') { value += 0.5; tk.splice(ni, 1); }
    if (unit) count = value;
    else qty = value;
  }
  for (let i = 0; i < tk.length; i++) { // iki kelimeli birimler önce
    const two = tk[i].n + ' ' + (tk[i + 1] ? tk[i + 1].n : ''), one = tk[i].n;
    const key = UNIT_MAP.has(two) ? two : one;
    const matched = UNIT_MAP.get(key);
    if (matched && (!unit || (count !== null && matched.k === 'adet'))) {
      unit ||= {key, ...matched};
      tk.splice(i, key === two ? 2 : 1);
      break;
    }
  }
  tk = tk.filter((t,i) => { if (SIZE[t.n] !== undefined && tk[i + 1]?.n !== 'yagli') { size = SIZE[t.n]; return false; } return !['boy', 'kadar', 'yaklasik', 'civari'].includes(t.n); });
  const ambiguous = weights.length > 1 || /^\s*\d+(?:[.,]\d+)?\s*[-–—]\s*\d/.test(seg) ||
    /\d\s*[-–—]\s*\d+(?:[.,]\d+)?\s*(?:g|gr|gram|kg|adet|tane)\b/iu.test(seg);
  return { qty, unit, size, count, ambiguous, name: tk.map(t => t.n).join(' '), shown: tk.map(t => t.o).join(' ').replace(/[()]/g, '').trim() };
}

const bareEggPart = /^(?:sari(?:si)?|beyaz(?:i)?|ak(?:i)?)$/;
const wholeEgg = /^(?:(?:tam|butun|cig|haslanmis|pismis|kizarmis|sahanda) )*yumurta$/;
const eggPartName = /\byumurta(?:nin)? (?:aki|beyazi|sarisi|beyazlari|sarilari)/;
const eggComponentName = /^(?:(?:cig|haslanmis|pismis|kizarmis|sahanda) )?(?:yumurta(?:nin)? )?(sari(?:si|lari)?|beyaz(?:i|lari)?|ak(?:i)?)$/;
const variableCheese = /\b(?:yarim yagli (?:taze )?kasar|koy peyniri)\b/;
const groundMeat = /\bkiyma(?:si|yi)?\b/;
const beefQualifier = /^(?:cig|pismis|(?:az |orta |%\d+ |\d+% |yuzde \d+ )?yagli)$/;
const preparation = /^(?:cig|pismis|haslanmis|izgara|firinda|kizarmis|kizartilmis)$/;
const hasWeight = item => item.unit?.k === 'g' && !VOLUME_UNITS.has(item.unit.key);
const explicitGrams = item => hasWeight(item) ? quantity(item.qty * item.unit.f) : null;
const eggCookingNames = {cig:'çiğ', haslanmis:'haşlanmış', pismis:'pişmiş', kizarmis:'kızarmış', sahanda:'sahanda'};
const eggCooking = text => eggCookingNames[/\b(?:cig|haslanmis|pismis|kizarmis|sahanda)\b/.exec(norm(text))?.[0]];

function eggPartItem(item, cooking) {
  const part = eggComponentName.exec(item.name)[1].startsWith('sari') ? 'sarısı' : 'akı';
  const preparation = eggCooking(item.shown) || cooking;
  const name = `${preparation ? `${preparation} ` : ''}yumurta ${part}`;
  const text = `${item.qty ?? ''} ${item.unit?.key || ''} ${name}`.trim();
  return {...item, text, name:norm(name), shown:name};
}

function splitWeightedFoods(phrase) {
  const weights = [];
  let depth = 0;
  for (const match of phrase.matchAll(/\(|\)|(?<![\p{L}\d.,%/–—−-])\d+(?:(?:[.,/]\d+)|(?:\s*[-–—]\s*\d+(?:[.,]\d+)?))?\s*(?:kilogram|gram|kilo|kg|gr|g)(?![\p{L}\d])\.?/giu)) {
    if (match[0] === '(') depth++;
    else if (match[0] === ')') depth = Math.max(0, depth - 1);
    else if (!depth) weights.push(match);
  }
  if (!weights.length) return [phrase];
  const last = weights.at(-1), end = last.index + last[0].length;
  const lead = phrase.slice(0, weights[0].index).trim();
  const leadingItem = parseItem(lead);
  const countedLead = leadingItem.qty !== null && leadingItem.name && end < phrase.length;
  let boundaries;
  if (countedLead || !lead || norm(lead) === 'yaklasik') {
    boundaries = weights.slice(countedLead ? 0 : 1).map(weight => weight.index);
  } else if (end === phrase.length) {
    boundaries = weights.slice(0, -1).map(weight => weight.index + weight[0].length);
  } else return [phrase];
  if (!boundaries.length) return [phrase];
  const edges = [0, ...boundaries, phrase.length];
  const pieces = edges.slice(0, -1).map((from, i) => phrase.slice(from, edges[i+1]).trim()
    .replace(/^[\/–—-]\s+|\s+[\/–—-]$/g, '').trim());
  const valid = pieces.every((piece, index) => {
    const item = parseItem(piece.replace(/\([^()]*\)/g, ' '));
    return (hasWeight(item) || (index === 0 && countedLead)) && !item.ambiguous &&
      /[a-z]/.test(item.name) && !beefQualifier.test(item.name);
  });
  return valid ? pieces : [phrase];
}

function estimateSegments(text) {
  const phrases = [];
  for (const phrase of parseSegments(text).flatMap(splitWeightedFoods)) {
    const previous = phrases.at(-1);
    const key = norm(phrase).replace(/\.$/, '');
    if (previous && (preparation.test(key) || (groundMeat.test(norm(previous)) && beefQualifier.test(key)))) {
      phrases[phrases.length - 1] = `${previous.replace(/\.$/, '')} ${phrase.replace(/\.$/, '')}`;
    } else phrases.push(phrase);
  }
  const segments = phrases.map(text => ({text, item:parseItem(text)}));
  const egg = segments.find(({item}) => wholeEgg.test(item.name) || eggPartName.test(item.name));
  const bareCount = segments.filter(({item}) => bareEggPart.test(item.name)).length;
  return segments.flatMap(segment => {
    const {text, item} = segment;
    const mixed = /^([^()]+)\(([^()]+)\)([^()]*)$/u.exec(text);
    if (mixed) {
      const outer = parseItem(`${mixed[1]} ${mixed[3]}`.trim());
      const parts = parseSegments(mixed[2]).map(parseItem);
      if (wholeEgg.test(outer.name) && parts.some(part => eggComponentName.test(part.name))) {
        const grams = explicitGrams(outer);
        const cooking = eggCooking(mixed[1]) || '';
        if(cooking&&parts.some(part=>eggCooking(part.shown)&&eggCooking(part.shown)!==cooking)){
          return [{text,issue:'Yumurtanın hazırlama şekli bileşenlerin hazırlama şekliyle çelişiyor. Her bileşeni kendi hazırlama şekliyle ayrı yaz.'}];
        }
        if (outer.ambiguous || !parts.every(part => eggComponentName.test(part.name) && part.qty !== null && !part.ambiguous) ||
            (outer.qty !== null && (!grams || parts.some(part => !explicitGrams(part)) ||
              Math.abs(parts.reduce((sum, part) => sum + explicitGrams(part), 0) - grams) > .001))) {
          return [{text, issue:'Yumurta akı ve sarısının miktarlarını ayrı yaz. Toplam gramaj verildiyse bileşenlerin gramajı bu toplamla eşleşmeli.'}];
        }
        return parts.map(part => {
          const item=eggPartItem(part,cooking);
          return {text:item.text,item,component:true};
        });
      }
    }
    if (bareEggPart.test(item.name) && (egg || bareCount >= 2)) {
      const specified = egg && eggCooking(egg.text);
      const cooking = specified || (egg && wholeEgg.test(egg.item.name) ? 'haşlanmış' : '');
      const expanded=eggPartItem(item,cooking);
      return [{text:expanded.text,item:expanded,component:true}];
    }
    if (wholeEgg.test(item.name)) {
      const name = item.name.replace(/\b(?:tam|butun) /g, '');
      return [{text, item:{...item, name}}];
    }
    return [segment];
  });
}

/* ------------------------------------------------------------------ eşleme */
// Bunlardan biri geçiyorsa yemek bir "hazır/karışık yemek"tir; tek bir hammaddeyle eşleştirmek yanıltıcı olur
const DISH_WORDS = ['corba', 'yemegi', 'salata', 'tatlisi', 'borek', 'dolma', 'sarma', 'kavurma', 'musakka', 'kebap', 'kebabi', 'graten', 'sos', 'soslu', 'ezme', 'haslama', 'tava', 'guvec', 'turlu', 'cacik', 'mucver', 'pilaki', 'kizartma', 'kizartmasi', 'kremali', 'firinda', 'sandvic', 'tost', 'durum', 'doner', 'lahmacun', 'manti', 'menemen', 'pide', 'sote', 'kavrulmus', 'yahni', 'tencere', 'izgarasi', 'sarmasi'];
const tokOf = s => norm(s).split(' ').filter(Boolean);
// Dönüş: { alias } | { composite: true } | null
function aliasMatch(name) {
  const nt = tokOf(name), matches = [];
  for (const a of ALIASES) for (const key of a.k) {
    const kt = tokOf(key);
    for (let i = 0; i + kt.length <= nt.length; i++) {
      // kısa (<4) anahtarlar tam eşleşmeli; uzunlar kelime başı (ek almış hâllerle) eşleşir
      if (kt.every((k, j) => nt[i + j] === k || (k.length >= 4 && nt[i + j].startsWith(k))))
        matches.push({ a, start: i, end: i + kt.length, score: kt.length * 100 + key.length, short: key.length < 4 });
    }
  }
  if (!matches.length) return null;
  matches.sort((x, y) => y.score - x.score);
  const best = matches[0];
  // çok kısa anahtarlar (su, bal, ton, lor) yalnızca ifadenin TAMAMI o kelimeyse geçerli: "şu bilinmeyen ürün" ≠ su
  if (best.short && nt.length > best.end - best.start) return null;
  // aynı kelimelere oturmayan başka bir besin de varsa: karışık yemek ("domatesli makarna")
  if (matches.some(m => m.a !== best.a && (m.end <= best.start || m.start >= best.end))) return { composite: true };
  // yemek sözcüğü varsa (ve anahtarın kendisi o sözcüğü içermiyorsa) hazır yemektir
  const keyToks = new Set(best.a.k.flatMap(tokOf));
  if (nt.some(t => DISH_WORDS.some(w => (t === w || t.startsWith(w)) && !keyToks.has(t)))) return { composite: true };
  return { alias: best.a };
}

const BEEF_VARIANTS = [
  [3, 173111, 174756],
  [5, 171790, 174028],
  [7, 173110, 174755],
  [10, 174030, 171794, 'az yağlı'],
  [15, 171796, 174034, 'orta yağlı'],
  [20, 174036, 171799, 'yağlı'],
  [25, 174037, 174040],
  [30, 168652, 169473],
];
const beefKey = text => text.replace(/\s+(?:yedim|tukettim)$/, '')
  .replace(/\bkiyma(?:si|yi)\b/g, 'kiyma')
  .replace(/\byuzde\s+(\d+)\b|\b(\d+)%/g, (_, before, after) => `%${before || after}`)
  .split(' ').sort().join(' ');
const USDA_URL = 'https://fdc.nal.usda.gov/food-details/';
const exactAliases = new Map(ALIASES.flatMap(a => a.k.map(key => [norm(key), a])));
const approximateNames = new Set(['suzme yogurt', 'kasar', 'kashar', 'lor', 'kofte', 'pide', 'lavas', 'kuru fasulye']);

export function createLocalFoods({ file, verifiedFile = path.join(path.dirname(file), 'verified-foods.json'), updatesFile = path.join(path.dirname(file), 'usda-nutrient-updates.json') }) {
  let db = null, byDesc, byId, profiles, byProfileId, exactProfiles, beefProfiles, updates;
  function load() {
    if (db) return db;
    const j = JSON.parse(fs.readFileSync(file, 'utf8'));
    db = j; byDesc = new Map(j.foods.map(f => [f.d, f])); byId = new Map(j.foods.map(f => [String(f.id), f]));
    updates = JSON.parse(fs.readFileSync(updatesFile, 'utf8'));
    for (const f of j.foods) f.lc = f.d.toLowerCase();
    profiles = JSON.parse(fs.readFileSync(verifiedFile, 'utf8'));
    beefProfiles = new Map();
    for (const [percent, raw, cooked, category] of BEEF_VARIANTS) {
      for (const [state, fdcId] of [['çiğ', raw], ['pişmiş', cooked]]) {
        const aliases = [];
        const descriptors = [`%${percent} yağlı`, `${percent}% yağlı`, `yüzde ${percent} yağlı`, ...(category ? [category] : [])];
        for (const desc of descriptors) {
          for (const meat of ['kıyma', 'dana kıyma']) {
            aliases.push(`${state} ${desc} ${meat}`, `${desc} ${state} ${meat}`, `${desc} ${meat} ${state}`, `${meat} ${state} ${desc}`);
          }
        }
        const prep = state === 'çiğ' ? state : 'tavada kavrulmuş';
        const profile = {...usdaProfile(byId.get(String(fdcId))), name: `Dana kıyma, %${percent} yağlı çiğ üründen, ${prep}`, aliases};
        profiles.push(profile);
        for (const alias of aliases) beefProfiles.set(beefKey(norm(alias)), profile);
      }
    }
    byProfileId = new Map(profiles.map(p => [p.id, p]));
    exactProfiles = new Map(profiles.filter(p => p.source === 'USDA').flatMap(p => p.aliases.map(name => [norm(name), p])));
    return db;
  }
  function usdaProfile(food, historic = false) {
    const update = !historic && updates[food.id];
    const per100 = update ? {...food.p, ...update.values} : food.p;
    for (const key of update?.omit || []) delete per100[key];
    return { id: `usda:${food.id}:sr2018${update ? '-v2' : ''}`, source: 'USDA', name: food.d, per100,
      ...(update?.partial?.length && {partial:update.partial}), url: `${USDA_URL}${food.id}/nutrients` };
  }
  function findFood(q) {
    load();
    if (q.startsWith('=')) return byDesc.get(q.slice(1)) || null;
    const toks = q.toLowerCase().split(/\s+/);
    let best = null;
    for (const f of db.foods) {
      if (!toks.every(t => f.lc.includes(t))) continue;
      if (!best || f.d.length < best.d.length) best = f;
    }
    return best;
  }
  function portionGrams(food, alias, unit, qty, size, strict) {
    const per = (alias.u && unit && alias.u[unit.k]);
    const measuredVolume = unit && VOLUME_UNITS.has(unit.key);
    if (measuredVolume || unit?.k === 'bardak') {
      const ml = measuredVolume ? qty * unit.f : qty * (CUP_ML[unit.key] || 200) * size;
      const cup = food.m.find(m => /^1 cup\b/.test(m[0]))?.[1];
      if (cup) {
        const g = ml * cup / USDA_CUP_ML;
        return {g, how:`${ml} ml ≈ ${Math.round(g)} g (USDA hacim ölçüsünden)`};
      }
      if (strict) return null;
      return {g: ml, how:`${ml} ml için yaklaşık ${ml} g varsayıldı`};
    }
    if (unit && unit.k === 'g') return { g: qty * unit.f, how: '' };
    if (per) return { g: qty * per * size, how: `1 ${unitLabel(unit)} ≈ ${Math.round(per * size * 100) / 100} g varsayıldı` };
    const ytbl = { ykasik: 15, tkasik: 10, ckasik: 5, avuc: 30 };
    if (!strict && unit && ytbl[unit.k]) return { g: qty * ytbl[unit.k], how: `1 ${unitLabel(unit)} ≈ ${ytbl[unit.k]} g varsayıldı` };
    if (unit && ['kase', 'tabak', 'porsiyon'].includes(unit.k) && alias.p) return { g: qty * alias.p, how: `1 ${unitLabel(unit)} ≈ ${alias.p} g varsayıldı` };
    // USDA porsiyon tablosundan "1 large/medium/slice/each…" ara
    const want = {dilim:/^1 (?:\S+ )?slice\b/, adet:/^1 (?:large|medium|small|each|whole|fruit|unit|piece|item|fillet|breast|stalk|clove|leaf|egg)\b/,
      ykasik:/^1 tbsp\b/, tkasik:/^1 tsp\b/}[unit?.k];
    const hit = want && (food.m || []).find(m => want.test(m[0]));
    if (hit && unit) return { g: qty * hit[1] * size, how: `1 ${unitLabel(unit)} ≈ ${hit[1]} g (USDA "${hit[0]}")` };
    return null;
  }
  const unitLabel = u => VOLUME_UNITS.has(u.key) ? u.key : ({ adet: 'adet', dilim: 'dilim', bardak: 'bardak', ykasik: 'yemek kaşığı', tkasik: 'tatlı kaşığı', ckasik: 'çay kaşığı', kase: 'kase', tabak: 'tabak', porsiyon: 'porsiyon', avuc: 'avuç', paket: 'paket', kutu: 'kutu', sise: 'şişe', g: 'g' }[u.k] || u.key);

  function match(name, strict) {
    const key = norm(name).replace(/[,]+/g, ' ').replace(/^[.\s]+|[.\s]+$/g, '').replace(/\s+/g, ' ');
    const lastSpace = key.lastIndexOf(' ');
    const suffix = key.slice(lastSpace + 1);
    const reordered = lastSpace !== -1 && preparation.test(suffix) ? `${suffix} ${key.slice(0, lastSpace)}` : key;
    const isGroundMeat = groundMeat.test(key);
    const profile = exactProfiles.get(key) || exactProfiles.get(reordered) || exactProfiles.get(reordered.replace(/\bpirinci\b/g, 'pirinc')) ||
      (isGroundMeat && beefProfiles.get(beefKey(key)));
    if (profile) return {profile, alias: {p:profile.pieceGrams || 100,
      ...(profile.pieceGrams && {u:{adet:profile.pieceGrams}})}};
    if (variableCheese.test(key) || /\bbasmati\b/.test(key) || (isGroundMeat && /\b(cig|pismis|yagli|yagsiz|kavrulmus)\b|%/.test(key))) return {};
    const exactOnly = strict || /\b(?:yumurta(?:nin)?|cig|pismis|haslanmis|kizarmis|kizartilmis)\b/.test(key);
    const alias = exactAliases.get(key) || exactAliases.get(reordered) || (!exactOnly && aliasMatch(key)?.alias);
    if (!alias || (strict && approximateNames.has(key))) return {};
    const food = findFood(alias.q);
    return food ? {alias, food, profile: usdaProfile(food)} : {};
  }
  function resolveName(name) {
    load();
    const {profile,alias} = match(name, true);
    if (!profile) return null;
    const sourceId = /^usda:(\d+):/.exec(profile.id)?.[1];
    return {...profile,note:alias.note || profile.note,referenceName:byId.get(sourceId)?.d || profile.referenceName || profile.name};
  }
  function profileById(id) {
    load();
    const curated = byProfileId.get(id);
    if (curated) return curated;
    const match = /^usda:(\d+):sr2018(-v2)?$/.exec(id);
    const food = match && byId.get(match[1]);
    return food && (!match[2] || updates[food.id]) ? usdaProfile(food, !match[2]) : null;
  }
  function searchProfiles(query) {
    load();
    const tokens = norm(query).split(' ').filter(Boolean);
    if (!tokens.length) return [];
    const matches = names => names.some(n => tokens.every(t => norm(n).split(' ').some(w => w.startsWith(t))));
    const curated = profiles.filter(p => p.source === 'USDA' && matches([p.name, ...p.aliases]));
    const foods = ALIASES.flatMap(alias => {
      if (!alias.q.startsWith('=') || !matches(alias.k.filter(key => !approximateNames.has(key)))) return [];
      const food = byDesc.get(alias.q.slice(1));
      return food ? [{...usdaProfile(food), displayName:alias.k[0]}] : [];
    });
    const exactId = match(query, true).profile?.id;
    return [...new Map([...curated, ...foods].map(profile => [profile.id, profile])).values()]
      .sort((a, b) => Number(b.id === exactId) - Number(a.id === exactId));
  }
  function estimate(text, {strict = false} = {}) {
    load();
    const items = [], unmatched = [], remaining = [], issues = [];
    const segments = estimateSegments(text);
    for (const {text:seg, item:it, issue} of segments) {
      if (issue) { issues.push(issue); continue; }
      if (it.ambiguous) {
        issues.push(`“${seg}” içinde birden fazla miktar veya aralık var. Tek besinse kesin miktarı yaz. Birden fazla besinse virgülle ayır.`);
        continue;
      }
      if (hasWeight(it) && it.qty !== null && !explicitGrams(it)) {
        issues.push(`“${seg}” için gramaj 0'dan büyük ve en fazla 5.000 g olmalı.`);
        continue;
      }
      if (!it.name) continue;
      const {alias, food, profile} = match(it.name, strict);
      const shown = it.shown.charAt(0).toLocaleUpperCase('tr') + it.shown.slice(1);
      const rest = {text:seg, name:shown, hasQuantity:it.qty !== null, g:explicitGrams(it),
        ...(variableCheese.test(it.name) && {needsLabel:true})};
      if (!profile || (strict && !plausibleProfile(profile.per100, profile.trace))) {
        unmatched.push(shown); remaining.push(rest);
        continue;
      }
      let g = null, how = '';
      if (it.qty === null) {
        if (!alias.p) { issues.push(`${shown} için gramajı veya ölçüyü yaz.`); continue; }
        g = alias.p; how = `Miktar yazılmadığı için ilk hesapta tipik porsiyon ${alias.p} g varsayıldı`;
      }
      else {
        const unit = it.unit || (it.qty !== null ? { k: 'adet', key: 'adet' } : null);
        const r = portionGrams(food || {m: []}, alias, unit, it.qty, it.size, strict);
        if (r) { g = r.g; how = r.how; }
        else if (strict) { unmatched.push(shown); remaining.push(rest); continue; }
        else { g = (alias.p || 100) * it.qty; how = `birim bilinmiyor, ${it.qty} × ${alias.p || 100} g varsayıldı`; }
      }
      g = quantity(g);
      if (!g) { unmatched.push(shown); remaining.push(rest); continue; }
      const notes = [];
      if (strict && beefProfiles.get(beefKey(norm(it.name)))?.id === profile.id) notes.push('Yüzde, çiğ ürünün yağ oranıdır. Pişmiş kayıtta USDA’nın tavada kavrulmuş kıyma örneği kullanılır.');
      if (it.count !== null) notes.push(`${it.count} adet yerine yazdığın ${g} g esas alındı.`);
      if (how) notes.push(how + '.');
      if (alias.note || profile.note) notes.push((alias.note || profile.note) + '.');
      items.push({ name: shown, qty: [it.qty === null ? '' : String(it.qty), it.unit ? unitLabel(it.unit) : (it.qty === null ? '' : 'adet')].filter(Boolean).join(' '),
        inputGrams: explicitGrams(it),
        g, conf: strict ? (how || alias.note ? 'orta' : 'yüksek') : 'düşük', basis: 'veri tabanı', note: notes.join(' '), search: null, brand: null, barcode: null,
        per100: {...profile.per100}, src: {id: food?.id || profile.id, name: profile.name},
        profile: strict || match(it.name, true).profile?.id === profile.id ? profile : null });
    }
    return { items, unmatched, remaining, issues, components:segments.some(segment => segment.component), source: db.source };
  }
  return { estimate, findFood, resolveName, profileById, searchProfiles, stats: () => { load(); return { foods: db.foods.length, aliases: ALIASES.length, source: db.source, built: db.built }; } };
}
