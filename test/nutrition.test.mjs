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
import { MACROS, calorieBalance, carbsForEnergy, energyCheck, portionNutrition, sumNutrition, supplementNutrition, usesSeparateActivity } from '../public/nutrition.js';

const root = new URL('../', import.meta.url);
const lookup = createLocalFoods({file:new URL('../localdata/foods.json', import.meta.url).pathname});
const names = ['çiğ basmati pirinç', 'pişmiş az yağlı kıyma'];
const macros = values => MACROS.map(k => values[k]);

test('aktivite payı kalan kaloriye ve harcamaya bir kez katılır',()=>{
  const goals={kcal:2300,tdee:2750,bmr:1774};
  assert.equal(usesSeparateActivity(goals,true),false);
  assert.deepEqual(calorieBalance(1900,400,goals,false),{compared:1900,net:1500,left:400,expenditure:2750,deficit:850});
  const sedentary={...goals,tdee:2129};
  assert.equal(usesSeparateActivity(sedentary,false),true);
  assert.deepEqual(calorieBalance(1900,400,sedentary,true),{compared:1500,net:1500,left:800,expenditure:2529,deficit:629});
  assert.equal(usesSeparateActivity({...sedentary,burnBase:false},true),false);
  assert.equal(usesSeparateActivity({...goals,burnBase:true}),true);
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
  assert.deepEqual(records.map(r=>macros(portionNutrition(r.per100,r.g))), [[351,8.1,83.7,.5],[460,56.9,0,24.08]]);
  for (const record of records) {
    for (const grams of [100,200,400]) {
      const result=read(grams+' g '+record.name).items[0];
      assert.equal(result.profile.id, record.profile.id);
      assert.equal(result.g, grams);
      assert.deepEqual(macros(portionNutrition(result.per100,grams)), macros(record.per100).map(value=>value*(grams/100)));
    }
  }
  const variants = ['çiğ %10 yağlı kıyma', 'pişmiş %5 yağlı kıyma', 'pişmiş %10 yağlı kıyma', 'pişmiş orta yağlı kıyma', 'pişmiş yağlı kıyma',
    'çiğ basmati pirinç', 'pişmiş basmati pirinç', 'çiğ esmer basmati pirinç', 'çiğ Tilda basmati pirinç'];
  assert.equal(new Set(variants.map(name=>lookup.resolveName(name).id)).size, variants.length);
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

test('barkod aynı kimliği kullanır, farklı ürün karışmaz ve kaynağın yeni verisi eski kimliği değiştirmez', () => {
  const db=new DatabaseSync(':memory:');
  try {
    const profiles=createFoodProfiles(db,lookup);
    const product={id:'036000291452',brand:'Marka A',name:'Aynı ad',per100:{kcal:120,protein:4,carbs:17,fat:4}};
    const first=profiles.barcodeProfile(product);
    assert.equal(first.id,profiles.barcodeProfile({...product,id:'0036000291452',per100:{...product.per100,kcal:125}}).id);
    assert.equal(profiles.get(first.id).per100.kcal,120);
    const other=profiles.barcodeProfile({...product,id:'036000291453',brand:'Marka B'});
    assert.notEqual(other.id,first.id);
    assert.equal(profiles.barcodeProfile({...product,id:'036000291454',per100:{kcal:500,protein:1,carbs:1,fat:1}}),null);
    assert.equal(profiles.barcodeProfile({...product,id:'036000291455',per100:{kcal:120,protein:4,fat:4}}),null);
    assert.equal(db.prepare('SELECT COUNT(*) AS n FROM food_profiles').get().n,2);
  } finally {db.close()}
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
    assert.equal(products.length,5);
    assert.ok(products.some(x=>x.profile.id===lunch.items[0].profile.id));

    const data=structuredClone(legacy), date='2026-12-09';
    const entries=[...lunch.items.map(x=>({...x,type:'Öğle'})),...dinner.items.map(x=>({...x,type:'Akşam'}))];
    data.days[date]={meals:entries.map(x=>({v:3,foodId:x.profile.id,g:x.g,name:x.name,type:x.type,kcal:999,protein:999,per100:{kcal:999}}))};
    await call('PUT','/api/docs/m-2026-12',{data});
    let saved=(await docs())['m-2026-12'];
    const meals=saved.days[date].meals;
    assert.deepEqual(meals.map(macros),entries.map(x=>macros(x.nutrition)));
    assert.deepEqual(macros(sumNutrition(meals.filter(m=>m.type==='Öğle'))),[811,65,83.7,24.58]);
    assert.deepEqual(macros(sumNutrition(meals)),[1622,130,167.4,49.16]);
    assert.deepEqual(saved.days['2026-12-08'],legacy.days['2026-12-08']);

    meals[0].g=400;meals.splice(3,1);
    await call('PUT','/api/docs/m-2026-12',{data:saved});
    await call('POST','/api/logout',{});
    await stop();
    await start();
    await call('POST','/api/login',{username,password});
    const persisted=await docs();
    assert.equal(persisted['m-2026-12'].days[date].meals.length,3);
    assert.deepEqual(macros(persisted['m-2026-12'].days[date].meals[0]),[1404,32.4,334.8,2]);
    assert.deepEqual(persisted.core,core);
    assert.deepEqual(persisted.plan,plan);
    assert.deepEqual(persisted['m-2026-12'].days['2026-12-08'],legacy.days['2026-12-08']);
  } finally {
    await stop();
    await rm(dir,{recursive:true,force:true});
  }
});
