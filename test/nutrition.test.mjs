import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { createLocalFoods } from '../localfoods.js';
import { createFoodProfiles } from '../foodprofiles.js';
import { MACROS, calorieBalance, carbsForEnergy, energyCheck, nutritionCoverage, portionNutrition, roundNutrition, sumNutrition, supplementNutrition, usesSeparateActivity } from '../public/nutrition.js';
import { intakeReferences, intakeUpperLimits } from '../public/nutrition-reference.js';
import { mapUsdaNutrients } from '../refdb.js';

const root = new URL('../', import.meta.url);
const lookup = createLocalFoods({file:new URL('../localdata/foods.json', import.meta.url).pathname});
const names = ['çiğ basmati pirinç', 'pişmiş az yağlı kıyma'];
const macros = values => MACROS.map(k => values[k]);

test('aktivite payı kalan kaloriye ve harcamaya bir kez katılır',()=>{
  const goals={kcal:2300,tdee:2750,bmr:1774};
  assert.equal(usesSeparateActivity(goals),false);
  assert.deepEqual(calorieBalance(1900,400,goals),{compared:1500,net:1500,left:800,expenditure:2750,deficit:850});
  const sedentary={...goals,tdee:2129};
  assert.equal(usesSeparateActivity(sedentary),true);
  assert.deepEqual(calorieBalance(1900,400,sedentary),{compared:1500,net:1500,left:800,expenditure:2529,deficit:629});
  assert.equal(usesSeparateActivity({...sedentary,burnBase:false}),false);
  assert.equal(usesSeparateActivity({...goals,burnBase:true}),true);
  assert.equal(calorieBalance(1900,0,goals).left,400);
  assert.equal(calorieBalance(1900,400,{kcal:2300}).left,800);
  assert.equal(goals.kcal,2300);
  const carbs=carbsForEnergy(2029,146,56);
  assert.equal(4*146+9*56+4*carbs,2029);
});

test('günlük toplamda doz ve ondalık hassasiyeti korunur',()=>{
  const extra=supplementNutrition({a:{c:'1,5',n:{kcal:80,protein:12,carbs:8,fat:0}}, b:{c:-1,n:{kcal:500}}, c:null});
  assert.deepEqual(extra,[{kcal:120,protein:18,carbs:12,fat:0}]);
  assert.deepEqual(sumNutrition([{kcal:'100,25',protein:'5,125'},null,{kcal:'200 kcal',protein:-8},...extra],MACROS),
    {kcal:220.25,protein:23.125,carbs:12,fat:0});
});

test('gramaj, hazırlama şekli, yağ oranı, marka ve enerji doğrulaması', () => {
  const read = text => lookup.estimate(text, {strict:true});
  const records = read('100 g çiğ basmati pirinç, 200 g pişmiş az yağlı kıyma').items;
  assert.deepEqual(records.map(r=>macros(portionNutrition(r.per100,r.g))), [[356,8.89,75.56,1.11],[460,56.9,0,24.08]]);
  for (const record of records) {
    for (const grams of [100,200,400]) {
      const result=read(grams+' g '+record.name).items[0];
      assert.equal(result.profile.id, record.profile.id);
      assert.equal(result.g, grams);
      assert.deepEqual(macros(portionNutrition(result.per100,grams)), macros(record.per100).map(value=>value*(grams/100)));
    }
  }
  const variants = ['çiğ %10 yağlı kıyma', 'pişmiş %5 yağlı kıyma', 'pişmiş %10 yağlı kıyma', 'pişmiş orta yağlı kıyma', 'pişmiş yağlı kıyma',
    'çiğ basmati pirinç', 'pişmiş basmati pirinç', 'çiğ esmer basmati pirinç'];
  assert.equal(new Set(variants.map(name=>lookup.resolveName(name).id)).size, variants.length);
  assert.equal(lookup.resolveName('çiğ Tilda basmati pirinç').id,records[0].profile.id);
  assert.deepEqual(variants.slice(0,5).map(name=>lookup.resolveName(name).per100.fat), [10,7.58,12.04,15.3,17.36]);
  assert.deepEqual(read('100,25 g çiğ basmati pirinç; 400g pişmiş %10 yağlı dana kıyma').items.map(x=>x.g),[100.25,400]);
  assert.equal(read('100 g Marka A çiğ basmati pirinç, 100 g basmati pirinç, 200 g pişmiş %12 yağlı kıyma').items.length,0);
  const milk = read('200 ml süt ve 1 bardak süt').items;
  assert.equal(milk[0].g, milk[1].g);
  assert.equal(read('100 ml zeytinyağı').items[0].g,100*216/236.6);
  assert.equal(read('100 ml çiğ basmati pirinç').items.length,0);
  assert.equal(energyCheck(records[0].per100).flagged,false);
  assert.equal(energyCheck({kcal:100,protein:0,carbs:30,fat:0,fiber:10}).flagged,false);
  assert.equal(energyCheck({kcal:420,protein:2,carbs:10,fat:2}).flagged,true);
  assert.equal(energyCheck({kcal:5,protein:0,fat:0}),null);
  assert.equal(portionNutrition({iron:.00123},17.5).iron,.00123*.175);
});

test('USDA aynı kimliği kullanır ve eski kaynak kayıtları okunabilir', () => {
  const db=new DatabaseSync(':memory:');
  try {
    const profiles=createFoodProfiles(db,lookup);
    const product={id:'123456',source:'usda',name:'Aynı ad',per100:{kcal:120,protein:4,carbs:17,fat:4}};
    const first=profiles.reference(product);
    assert.equal(first.id,profiles.reference({...product,per100:{...product.per100,kcal:125}}).id);
    assert.equal(profiles.get(first.id).per100.kcal,120);
    assert.notEqual(profiles.reference({...product,id:'123457'}).id,first.id);
    assert.equal(profiles.reference({...product,source:'off'}),null);
    assert.equal(profiles.reference({...product,id:'123458',per100:{kcal:500,protein:1,carbs:75,fat:40}}),null);
    const historical=profiles.remember({id:'off:00036000291452',source:'Open Food Facts',name:'Eski ürün',per100:product.per100});
    assert.deepEqual(profiles.get(historical.id),historical);
  } finally {db.close()}
});

test('yumurtada kolesterol porsiyona ve yumurta türüne göre hesaplanır', () => {
  const {items, unmatched} = lookup.estimate('1 yumurta, 2 haşlanmış yumurta, 3 yumurta, 100 g çiğ yumurta, 1 yumurta akı, 100 g yumurta beyazı, 1 yumurta sarısı', {strict:true});
  assert.deepEqual(unmatched, []);
  assert.deepEqual(items.map(({profile, g, per100}) => [profile.id, g, portionNutrition(per100, g).chol]), [
    ['usda:173424:sr2018-v2', 50, 186.5],
    ['usda:173424:sr2018-v2', 100, 373],
    ['usda:173424:sr2018-v2', 150, 559.5],
    ['usda:171287:sr2018-v2', 100, 372],
    ['usda:172183:sr2018-v2', 33, 0],
    ['usda:172183:sr2018-v2', 100, 0],
    ['usda:172184:sr2018-v2', 17, 1085 * (17 / 100)],
  ]);
  for (const strict of [true, false]) {
    assert.equal(lookup.estimate('100 g pişmiş yumurta akı', {strict}).items.length, 0);
  }
});

const foodRows = items => items.map(({per100,g,profile})=>({...portionNutrition(per100,g),nutritionTrace:profile.trace,nutritionPartial:profile.partial}));
const read = input => lookup.estimate(input,{strict:true});
const compared = [...MACROS,'chol','iron','vitD','choline'];

test('300 g tavukta tartım hali, tavuk parçası ve pişirme yöntemi ayrılır',()=>{
  const cases=[
    ['300 g çiğ tavuk göğsü',360],
    ['300 g tavuk göğsü (pişmiş)',495],
    ['300 g ızgara tavuk göğsü',453],
    ['300 g tavuk göğsü (kızartılmış)',561],
    ['300 g pişmiş tavuk',570],
  ];
  for(const [input,kcal] of cases){
    const {items,remaining,issues}=read(input);
    assert.deepEqual([...remaining,...issues],[],input);
    assert.equal(items[0].inputGrams,300,input);
    assert.equal(portionNutrition(items[0].per100,300).kcal,kcal,input);
  }
  const generic=read('300 g tavuk').items[0];
  assert.equal(generic.conf,'orta');
  assert.match(generic.note,/Gramaj çiğ tartıldıysa/);
  assert.match(read('300 g pişmiş tavuk').items[0].note,/Tavuk parçası belirtilmediği için/);
  assert.equal(read('300 g ızgara tavuk').items[0].conf,'orta');
  assert.equal(read('300 g ızgara tavuk göğsü').items[0].conf,'yüksek');
});

test('öğündeki çiğ basmati, pişmiş tavuk ve tuz kayıtları kaynakla hesaplanır',()=>{
  const input='15 g zeytin yağı, 200 g basmati pirinci (çiğ), 600 g tavuk göğsü (pişmiş), 90 g yumurta beyazı, 2 g tuz';
  const {items,remaining,issues}=read(input);
  assert.deepEqual([...remaining,...issues],[]);
  const [oil,rice,chicken,white,salt]=foodRows(items);
  assert.deepEqual([oil,rice,chicken,white,salt].map(row=>roundNutrition(row.kcal,2)),[132.6,712,990,46.8,0]);
  assert.equal(roundNutrition(salt.sodium,2),775.16);
  const inline=read(input.replaceAll(',',''));
  assert.deepEqual([...inline.remaining,...inline.issues],[]);
  assert.deepEqual(inline.items.map(item=>[item.g,item.profile.id]),items.map(item=>[item.g,item.profile.id]));
  const withParts=read('100 g çiğ yumurta (40 g sarı + 60 g beyaz) 200 g çiğ basmati pirinç');
  assert.deepEqual([...withParts.remaining,...withParts.issues],[]);
  assert.deepEqual(withParts.items.map(item=>item.g),[40,60,200]);
  assert.equal(read('200 g beyaz basmati pirinci, çiğ').items[0].profile.id,items[1].profile.id);
  for(const [text,id,kcal] of [
    ['200 g çiğ basmati','usda:450905:fdc-v2',712],
    ['200 g basmati (çiğ)','usda:450905:fdc-v2',712],
    ['200 g pişmiş basmati','usda:586595:fdc-v2',296],
    ['200 g esmer basmati (çiğ)','usda:407158:fdc-v2',720],
    ['200 g çiğ pirinç','usda:168877:sr2018-v2',730],
  ]){
    const item=read(text).items[0];
    assert.equal(item.profile.id,id,text);
    assert.equal(portionNutrition(item.per100,item.g).kcal,kcal,text);
  }
  assert.notEqual(read('600 g tavuk göğsü (çiğ)').items[0].profile.id,items[2].profile.id);
  assert.match(items[2].note,/derisiz fırın tavuk göğsü referansı/);
  assert.match(read('tuz').issues[0],/gramajı veya ölçüyü/);
  for(const name of ['200 g basmati pirinci','11 g tandır lavaş','100 g lor peyniri'])assert.equal(read(name).items.length,0,name);
});

test('USDA basmati hesapları markasız çiğ, pişmiş ve esmer çeşitleri ayırır',()=>{
  const current = text => lookup.estimate(text,{strict:true});
  for(const [input,id,kcal] of [
    ['Basmati pirinç (çiğ) 200 gram','usda:450905:fdc-v2',712],
    ['200 g kuru basmati pirinç','usda:450905:fdc-v2',712],
    ['200 g pişmiş basmati pirinç','usda:586595:fdc-v2',296],
    ['200 g çiğ esmer basmati pirinç','usda:407158:fdc-v2',720],
  ]){
    const {items:[item],remaining,issues}=current(input);
    assert.deepEqual([...remaining,...issues],[]);
    assert.equal(item.profile.id,id,input);
    assert.equal(item.g,200);
    assert.equal(item.conf,'yüksek');
    assert.equal(roundNutrition(portionNutrition(item.per100,item.g).kcal,2),kcal,input);
    assert.equal(energyCheck(item.per100).flagged,false);
  }
  for(const g of [100,200,400]){
    const {items:[item]}=current(`${g} g beyaz basmati pirinci (çiğ)`);
    assert.deepEqual(macros(portionNutrition(item.per100,g)),[356,8.89,75.56,1.11].map(value=>value*(g/100)));
    assert.match(item.note,/Tilda.*Marka ve ürün/);
  }
  const uncertain=current('200 g basmati pirinci, 200 g Marka A çiğ basmati pirinç, 200 g pişmiş esmer basmati');
  assert.equal(uncertain.items.length,0);
  assert.equal(uncertain.remaining.length,3);
});

test('kaymaksız yoğurt referansı otomatik bulunur ve yağ oranı belirtilen çeşitler ayrılır',()=>{
  const variants=[
    ['kaymaksız yoğurt','usda:170886:sr2018-v2',100.8,'orta'],
    ['az yağlı yoğurt','usda:170886:sr2018-v2',100.8,'yüksek'],
    ['tam yağlı kaymaksız yoğurt','usda:171284:sr2018-v2',97.6,'yüksek'],
    ['yağsız kaymaksız yoğurt','usda:170887:sr2018-v2',89.6,'yüksek'],
  ];
  for(const [name,id,kcal,confidence] of variants){
    const {items,remaining}=read(`160 gram ${name}`);
    assert.deepEqual(remaining,[]);
    assert.equal(items[0].profile.id,id);
    assert.equal(items[0].inputGrams,160);
    assert.equal(roundNutrition(portionNutrition(items[0].per100,160).kcal,2),kcal);
    assert.equal(items[0].conf,confidence);
  }
  assert.match(read('160 g kaymaksız yoğurt').items[0].note,/yağ oranı ürüne göre değişebilir/i);
  assert.equal(read('160 g Marka A kaymaksız yoğurt').items.length,0);
});

test('500 g çiğ az yağlı kıyma farklı yazımlarda aynı USDA profiline çözülür',()=>{
  for(const text of ['500 gr az yağlı çiğ kıyma','500gr. dana kıyması, az yağlı, çiğ',
    '500 gr. kıyma az yağlı çiğ yedim','500 g kıyma çiğ %10 yağlı','500 g çiğ yüzde 10 yağlı dana kıymayı tükettim']){
    const result=read(text);
    assert.deepEqual([...result.issues,...result.remaining],[],text);
    const [item]=result.items;
    assert.equal(item.profile.id,'usda:174030:sr2018-v2');
    assert.equal(item.inputGrams,500);
    assert.deepEqual(macros(portionNutrition(item.per100,item.g)),[880,100,0,50]);
  }
  assert.equal(read('500 gr az yağlı pişmiş kıyma').items[0].profile.id,'usda:171794:sr2018-v2');
  assert.equal(read('500 gr çiğ orta yağlı kıyma').items[0].profile.id,'usda:171796:sr2018-v2');
  for(const input of ['500 g az yağlı çiğ kuzu kıyma','500 g çiğ %12 yağlı kıyma','500 g çiğ az yağlı kıyma köftesi']){
    assert.equal(read(input).items.length,0,input);
  }
});

test('adetli ve gramajlı besinler ayırıcı olmadan tek öğünde hesaplanır',()=>{
  const texts = [
    '3 yumurta beyazı 100 gram çiğ pirinç 500 gram çiğ tavuk',
    '3 yumurta beyazı 100 gram çiğ pirinç\n500 gram çiğ tavuk',
    '3 yumurta beyazı, 100 gram çiğ pirinç, 500 gram çiğ tavuk',
  ];
  for(const text of texts){
    const {items,issues,remaining}=read(text);
    assert.deepEqual([...issues,...remaining],[],text);
    assert.deepEqual(items.map(item=>[item.g,item.profile.id]),[
      [99,'usda:172183:sr2018-v2'],[100,'usda:168877:sr2018-v2'],[500,'usda:171052:sr2018-v2'],
    ]);
    assert.equal(roundNutrition(sumNutrition(foodRows(items)).kcal,2),1011.48);
  }
  for(const text of ['500 g çiğ az yağlı kıyma 200 g çiğ patates','çiğ az yağlı kıyma 500 g çiğ patates 200 g','500 g çiğ az yağlı kıyma / 200 g çiğ patates']){
    const {items,issues}=read(text);
    assert.deepEqual(issues,[]);
    assert.deepEqual(items.map(item=>item.g),[500,200]);
  }
  assert.equal(read('3 yumurta beyazı 100 gram').items[0].g,100);
  assert.deepEqual(read('100g patates 1/2g zeytinyağı').items.map(item=>item.g),[100,0.5]);
  const partial=read('180–200 g yumurta, 100 g çiğ patates');
  assert.equal(partial.items[0].g,100);
  assert.match(partial.issues[0],/180–200 g yumurta/);
});

test('USDA porsiyonları, birleşik öğünler ve ölçüler', () => {
  const cases = [
    ['3 yumurta beyazı',[99],[51.48,10.791,.7227,.1683,0,.0792,0,1.089]],
    ['3 yumurta sarısı',[51],[164.22,8.0886,1.8309,13.5354,553.35,1.3923,2.754,418.302]],
    ['3 sarı + 2 beyaz',[51,66],[198.54,15.2826,2.3127,13.6476,553.35,1.4451,2.754,419.028]],
    ['3 tam çiğ yumurta + 2 beyaz',[150,66],[248.82,26.034,1.5618,14.3772,558,2.6778,3,441.426]],
    ['180 g tam haşlanmış yumurta',[180],[279,22.644,2.016,19.098,671.4,2.142,3.96,528.84]],
    ['90 g yumurta akı',[90],[46.8,9.81,.657,.153,0,.072,0,.99]],
    ['535 g çiğ tavuk göğsü',[535],[642,120.375,0,14.017,390.55,1.9795,0,439.235]],
    ['570 g çiğ tavuk göğsü',[570],[684,128.25,0,14.934,416.1,2.109,0,467.97]],
    ['1000 g çiğ patates',[1000],[770,20.5,174.9,.9,0,8.1,0,121]],
    ['30 g zeytinyağı',[30],[265.2,0,0,30,0,.168,0,.09]],
  ];
  for (const [input,grams,expected] of cases) {
    const {items,remaining,issues}=read(input);
    assert.deepEqual([...remaining,...issues],[],input);
    assert.deepEqual(items.map(item=>item.g),grams,input);
    const totals=nutritionCoverage(foodRows(items),compared);
    assert.deepEqual(compared.map(key=>totals[key].amount===null?null:roundNutrition(totals[key].amount,5)),expected,input);
  }
  assert.deepEqual(read('3 tam yumurta + 2 beyaz').remaining.map(item=>item.name),['Haşlanmış yumurta akı']);
  const combined=read('Haşlanmış yumurta (3 sarı + 2 beyaz), 535 g çiğ tavuk göğsü ve 30 g zeytinyağı');
  assert.equal(combined.items.length,2);
  assert.deepEqual(combined.remaining.map(item=>item.name),['Haşlanmış yumurta sarısı','Haşlanmış yumurta akı']);
  const totals=nutritionCoverage(foodRows(combined.items));
  assert.equal(roundNutrition(totals.kcal.amount,2),907.2);
  assert.equal(roundNutrition(totals.chol.amount,2),390.55);
  assert.deepEqual(totals.chromium,{amount:null,partial:false,trace:false});
  assert.deepEqual(totals.molybdenum,{amount:null,partial:false,trace:false});
  const item=read('3 yumurta (180 g)').items[0];
  assert.equal(item.g,180);
  assert.match(item.note,/3 adet yerine.*180 g/);
  assert.equal(read('180 g 3 yumurta').items[0].g,180);
  assert.ok(read('180–200 g yumurta').issues.length);
  assert.ok(read('180 g yumurta 200 g').issues.length);
  assert.ok(read('Haşlanmış yumurta (3 sarı + 2 beyaz) 180 g').issues.length);
  assert.deepEqual(read('100 g haşlanmış yumurta (40 g sarı + 60 g beyaz)').remaining.map(x=>x.g),[40,60]);
  assert.equal(read('Haşlanmış yumurta (3 yumurta sarısı + 2 yumurta beyazı)').remaining.length,2);
  assert.equal(read('1 dilim ekmek, 1 yemek kaşığı zeytinyağı, 1 porsiyon ızgara tavuk').items.map(item=>item.g).join(','),'28,13.5,150');
  assert.equal(read('1 paket çiğ patates').items.length,0);
  assert.ok(read('200 g pişmiş orta yağlı kıyma').items.length);
  assert.notEqual(read('100 g çiğ patates').items[0].profile.id,read('100 g haşlanmış patates').items[0].profile.id);
});

test('ürünü belirsiz peynirlerde gramaj korunur ve etiket istenir',()=>{
  for (const [input,grams] of [['40 g yarım yağlı kaşar',40],['90 g köy peyniri',90]]) {
    for (const strict of [true,false]) {
      const result=lookup.estimate(input,{strict});
      assert.equal(result.items.length,0);
      assert.equal(result.remaining[0].needsLabel,true);
      assert.equal(result.remaining[0].g,grams);
    }
  }
});

test('g, mg ve µg birimlerini normalleştirir ve bildirilmeyen değeri korur',()=>{
  const nutrient=(nutrientName,unitName,value)=>({nutrientName,unitName,value});
  const m=mapUsdaNutrients([
    nutrient('Cholesterol','G',.373),nutrient('Selenium, Se','MG',.0308),nutrient('Vitamin D (D2 + D3)','µg',2.2),
    nutrient('Fluoride, F','UG',90),nutrient('Chromium, Cr','UG',''),nutrient('Molybdenum, Mo','UG',null),
    nutrient('PUFA 18:3 n-3 c,c,c (ALA)','G',.17),nutrient('PUFA 20:5 n-3 (EPA)','MG',30),nutrient('Fatty acids, total n-3','G',.25),
    nutrient('PUFA 18:2 n-6 c,c','G',3.7),nutrient('PUFA 20:4 n-6','G',.2),nutrient('Sugar, added','G',2),nutrient('Niacin, added','MG',0),
  ]);
  assert.deepEqual(Object.fromEntries(Object.entries(m.per100).map(([key,value])=>[key,roundNutrition(value,8)])),
    {chol:373,selenium:30.8,vitD:2.2,fluoride:.09,omega3:.25,omega6:3.9,ala:.17,la:3.7,addedNiacin:0});
  assert.deepEqual(m.partial,['omega6']);
  assert.deepEqual(portionNutrition({chol:0,iron:null,chromium:'',selenium:.125},40),{chol:0,selenium:.05});
});

test('yaş, cinsiyet ve alım kaynağı için RDA, AI, CDRR ve UL ayrı uygulanır',()=>{
  const refs=intakeReferences({age:34,sex:'f'});
  assert.deepEqual(refs.iron,{RDA:18,UL:45});
  assert.deepEqual(refs.magnesium,{RDA:320,UL:350});
  assert.deepEqual(refs.sodium,{AI:1500,CDRR:2300});
  assert.equal(refs.chol,undefined);
  assert.equal(refs.sugar,undefined);
  assert.equal(refs.omega3,undefined);
  assert.deepEqual(refs.ala,{AI:1.1});
  assert.deepEqual(intakeReferences({age:75,sex:'m'}).calcium,{RDA:1200,UL:2000});
  assert.deepEqual(intakeReferences({age:15,sex:'m'}).iron,{RDA:11,UL:45});
  assert.deepEqual(intakeReferences({age:'',sex:'f'}),{});
  const meals=[{magnesium:600,vitA:4500,retinol:50,vitC:91,folate:2500,folicAcid:100,addedNiacin:5}];
  const supplements=[{magnesium:351,folicAcid:901,addedNiacin:31,vitD:105,vitE:1500,syntheticVitE:5}];
  const limits=intakeUpperLimits(refs,meals,supplements);
  assert.equal(limits.magnesium.exceeded,true);
  assert.equal(limits.magnesium.amount,351);
  assert.equal(intakeUpperLimits(refs,meals,[]).magnesium.exceeded,false);
  assert.equal(limits.vitA.exceeded,false);
  assert.equal(limits.vitE.exceeded,false);
  assert.equal(limits.vitC.exceeded,false);
  assert.equal(limits.vitD.exceeded,true);
  assert.equal(limits.folate.exceeded,true);
  assert.equal(limits.niacinEquivalent.exceeded,true);
  assert.equal(limits.molybdenum.amount,null);
  assert.equal(limits.molybdenum.exceeded,false);
});

test('API, yedekli şema yükseltmesi, eski öğünler ve yeniden giriş', async () => {
  const dir=await mkdtemp(join(tmpdir(),'spor-nutrition-'));
  const port=18327,base='http://127.0.0.1:'+port;
  const username='nutrition-test',password='Zx9!kLmQ2pRtV7',invite='nutrition-test';
  const headers={'X-Requested-With':'spor-hocam'};
  let srv,cookie='',log='';
  async function start(){
    srv=spawn(process.execPath,['--disable-warning=ExperimentalWarning','server.js'],{
      cwd:root, env:{...process.env,PORT:String(port),DATA_DIR:dir,INVITE_CODE:invite,ALLOW_EPHEMERAL_DATA:'true'},
      stdio:['ignore','pipe','pipe'],
    });
    srv.stdout.on('data',d=>log+=d);srv.stderr.on('data',d=>log+=d);
    for(let i=0;i<100;i++){
      if(await fetch(base+'/api/health').then(r=>r.ok,()=>false))return;
      await new Promise(r=>{setTimeout(r,50)});
    }
    assert.fail('Sunucu başlamadı: '+log);
  }
  async function stop(){
    if(!srv||srv.exitCode!==null)return;
    const ended=once(srv,'exit');srv.kill();await ended;
  }
  async function call(method,url,body,status=200){
    const r=await fetch(base+url,{method,headers:{...headers,Cookie:cookie,'Content-Type':'application/json'},
      body:body===undefined?undefined:JSON.stringify(body)});
    const sc=r.headers.get('set-cookie');if(sc)cookie=sc.split(';')[0];
    const json=await r.json();assert.equal(r.status,status,JSON.stringify(json));return json;
  }
  const legacy={days:{'2026-12-08':{meals:[
    {v:2,name:names[0],g:100,type:'Öğle',kcal:358,protein:6.5,carbs:79.2,fat:.52},
    {v:2,name:names[0],g:100,type:'Akşam',kcal:359,protein:7.04,carbs:80.3,fat:1.03},
    {v:2,name:names[1],g:200,type:'Öğle',kcal:434,protein:52.2,fat:23.6},
    {v:2,name:names[1],g:200,type:'Akşam',kcal:428,protein:53.2,fat:22.2},
  ],water:[200],weight:75}}};
  const core={goals:{kcal:2524,protein:180},profile:{weight:75},programs:[{name:'Özel plan'}],lib:[{name:'Eski ürün',g:55,n:{kcal:77.3}}]};
  const plan={days:{'1':{name:'Kişisel plan',ex:[{n:'Squat'}]}}};
  const docs=async()=>Object.fromEntries((await call('GET','/api/docs')).docs.map(d=>[d.id,d.data]));
  try {
    await start();
    await call('POST','/api/register',{username,password,invite});
    await call('PUT','/api/docs/m-2026-12',{data:legacy});
    await call('PUT','/api/docs/core',{data:core});
    await call('PUT','/api/docs/plan',{data:plan});
    await stop();
    const old=new DatabaseSync(join(dir,'spor.db'));
    try {old.exec('DROP TABLE food_profiles')} finally {old.close()}

    await start();
    const backup=(await readdir(join(dir,'backups'))).find(name=>name.startsWith('start-'));
    assert.ok(backup);
    const before=new DatabaseSync(join(dir,'backups',backup),{readOnly:true});
    try{
      assert.equal(before.prepare("SELECT name FROM sqlite_master WHERE name='food_profiles'").get(),undefined);
      assert.deepEqual(JSON.parse(before.prepare("SELECT data FROM docs WHERE id='m-2026-12'").get().data),legacy);
    }finally{before.close()}
    assert.deepEqual(await docs(),{core,'m-2026-12':legacy,plan});

    const resolve=()=>call('POST','/api/offline-estimate',{text:'100 g '+names[0]+' ve 200 g '+names[1],strict:true});
    const lunch=await resolve(),dinner=await resolve();
    assert.deepEqual(lunch.items.map(x=>x.nutrition),dinner.items.map(x=>x.nutrition));
    for(const {profile} of lunch.items){
      for(const g of [100,200,400]){
        const response=await call('GET','/api/foods/profile?id='+encodeURIComponent(profile.id)+'&g='+g);
        assert.deepEqual(response.nutrition,portionNutrition(profile.per100,g));
      }
      await call('GET','/api/foods/profile?id='+encodeURIComponent(profile.id)+'&g=-100',undefined,400);
    }
    const products=(await call('GET','/api/foods/search?q=basmati')).items;
    assert.equal(products.length,3);
    assert.ok(products.every(item=>item.profile.source==='USDA'));
    const plainRice=(await call('GET','/api/foods/search?q='+encodeURIComponent('çiğ pirinç'))).items;
    assert.equal(plainRice[0].profile.id,'usda:168877:sr2018-v2');

    const eggs=await call('POST','/api/offline-estimate',{text:'2 haşlanmış yumurta ve 1 yumurta akı',strict:true});
    assert.deepEqual(eggs.unmatched,[]);
    assert.deepEqual(eggs.items.map(x=>x.nutrition.chol),[373,0]);
    const cooked=await call('POST','/api/offline-estimate',{text:'Haşlanmış yumurta (3 sarı + 2 beyaz)',strict:true});
    assert.deepEqual(cooked.issues,[]);
    assert.deepEqual(cooked.items,[]);
    assert.equal(cooked.remaining.length,2);
    const current=await call('POST','/api/offline-estimate',{text:'200 g çiğ basmati pirinç, Haşlanmış yumurta (3 sarı + 2 beyaz), 90 g çiğ yumurta beyazı',strict:true,usdaOnly:true});
    assert.deepEqual(current.issues,[]);
    assert.deepEqual(current.items.map(x=>x.profile.source),['USDA','USDA']);
    assert.deepEqual(macros(current.items[0].nutrition),[712,17.78,151.12,2.22]);
    assert.deepEqual(current.remaining.map(x=>x.text.replace(/\s+/g,' ')),['3 haşlanmış yumurta sarısı','2 haşlanmış yumurta akı']);
    const newClient=await call('POST','/api/offline-estimate',{text:'Basmati pirinç (çiğ) 200 gram',strict:true,currentReferences:true});
    assert.deepEqual(newClient.items[0].nutrition,current.items[0].nutrition);
    const legacyRice=await call('GET','/api/foods/profile?id=cofid:11-857:2021&g=200');
    assert.equal(legacyRice.nutrition.kcal,702);
    const standardRice=await call('GET','/api/foods/profile?id='+newClient.items[0].profile.id+'&g=200');
    assert.deepEqual(standardRice.nutrition,newClient.items[0].nutrition);
    const previous=await call('GET','/api/foods/profile?id=usda:173424:sr2018&g=100');
    assert.equal(previous.nutrition.omega3,undefined);
    assert.equal(eggs.items[0].nutrition.omega3,.043);

    const data=structuredClone(legacy), date='2026-12-09';
    const entries=[...lunch.items.map(x=>({...x,type:'Öğle'})),...dinner.items.map(x=>({...x,type:'Akşam'}))];
    data.days[date]={meals:entries.map(x=>({v:3,foodId:x.profile.id,g:x.g,name:x.name,type:x.type,kcal:999,protein:999,per100:{kcal:999}}))};
    await call('PUT','/api/docs/m-2026-12',{data});
    let saved=(await docs())['m-2026-12'];
    const meals=saved.days[date].meals;
    assert.deepEqual(meals.map(macros),entries.map(x=>macros(x.nutrition)));
    assert.deepEqual(macros(sumNutrition(meals.filter(m=>m.type==='Öğle'))).map(v=>roundNutrition(v,2)),[816,65.79,75.56,25.19]);
    assert.deepEqual(macros(sumNutrition(meals)).map(v=>roundNutrition(v,2)),[1632,131.58,151.12,50.38]);
    assert.deepEqual(saved.days['2026-12-08'],legacy.days['2026-12-08']);

    meals[0].g=400;meals.splice(3,1);
    await call('PUT','/api/docs/m-2026-12',{data:saved});
    await call('POST','/api/logout',{});
    await stop();
    await start();
    await call('POST','/api/login',{username,password});
    const persisted=await docs();
    assert.equal(persisted['m-2026-12'].days[date].meals.length,3);
    assert.deepEqual(macros(persisted['m-2026-12'].days[date].meals[0]),[1424,35.56,302.24,4.44]);
    assert.deepEqual(persisted.core,core);
    assert.deepEqual(persisted.plan,plan);
    assert.deepEqual(persisted['m-2026-12'].days['2026-12-08'],legacy.days['2026-12-08']);
  } finally {
    await stop();
    await rm(dir,{recursive:true,force:true});
  }
});
