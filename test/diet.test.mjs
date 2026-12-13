import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, readdir, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';
import { calculateDiet, dayAfter, dietInputs, mifflin, reviewDiet, weekday } from '../diet-engine.js';

const now='2026-12-10';
const adult={age:34,weight:82,target:75,height:178,date:'2027-04-20',sex:'m',steps:8000,training:3,activity:'light',
  strategy:'balanced',screen:'clear',cycle:true};
const calc = props => calculateDiet(dietInputs({...adult,...props},now),now);

test('Mifflin, teorik tarih, uygulanabilir sınırlar, adaptasyon ve makro enerjisi',()=>{
  const b=calc({}),urgent=calc({date:'2026-12-17',strategy:'deadline'});
  assert.equal(mifflin(82,178,34,'m'),1767.5);
  assert.equal(mifflin(60,165,35,'f'),1295.25);
  assert.equal(b.bmr,1767.5);
  assert.ok(b.tdee>b.bmr&&b.eta>=now);
  assert.equal(urgent.theoretical,-7700);
  assert.equal(urgent.neededWeek,-7);
  assert.equal(urgent.feasible,false);
  assert.ok(urgent.earliest>'2026-12-17'&&urgent.targets.average.kcal>=urgent.bmr);
  assert.ok(calc({strategy:'preserve',date:'2026-12-25'}).targets.average.kcal>urgent.targets.average.kcal);
  const nearer=calc({strategy:'deadline',date:dayAfter(now,120)}), farther=calc({strategy:'deadline',date:dayAfter(now,220)});
  assert.ok(nearer.feasible&&farther.feasible);
  assert.ok(nearer.eta<=dayAfter(now,120)&&farther.eta<=dayAfter(now,220));
  assert.ok(nearer.neededWeek<farther.neededWeek&&nearer.targets.average.kcal<farther.targets.average.kcal);
  assert.ok(calc({strategy:'preserve',date:dayAfter(now,120)}).targets.average.kcal>nearer.targets.average.kcal);
  assert.ok(b.targets.training.kcal>b.targets.rest.kcal);
  assert.equal((3*b.targets.training.kcal+4*b.targets.rest.kcal)/7,b.targets.average.kcal);
  for (const m of [b.targets.average,b.targets.training,b.targets.rest]) {
    assert.equal(m.protein*4+m.fat*9+m.carbs*4,m.kcal);
    assert.ok(m.fiber>0&&m.carbs>=130);
  }
  const gain=calc({target:86,cycle:false});
  assert.ok(gain.expectedWeek>0&&gain.theoretical>0);
  const input=dietInputs(adult,now);
  assert.ok(calculateDiet(input,now,{weight:75.5,anchor:82}).tdee < calculateDiet(input,now,{weight:75.5,anchor:75.5}).tdee);
  const surplusOnLossPlan=calculateDiet(input,now,{kcal:b.ceiling});
  assert.ok(surplusOnLossPlan.expectedWeek>0);
  assert.equal(surplusOnLossPlan.eta,null);
  const nearMaintenance=calculateDiet(input,now,{kcal:Math.floor(b.tdee)-40});
  assert.ok(nearMaintenance.expectedWeek<0);
  assert.equal(nearMaintenance.eta,null);
  assert.ok(nearMaintenance.points.at(-1).weight>input.target);
  assert.equal(calc({target:82}).eta,now);
});

test('risk taraması ve hızlı tarih sınırları atlanamaz',()=>{
  for(const change of [{age:17},{target:48},{screen:'review'},{screen:undefined},{bodyFat:7},{weight:135}]){
    assert.throws(()=>calc({...change,acceptPerformanceLoss:true}),{code:'diet_review_required'});
  }
  assert.throws(()=>calc({date:'2027-02-30'}),{code:'bad_diet'});
  assert.throws(()=>calc({trainingDays:[0,1]}),{code:'bad_diet'});
  assert.throws(()=>calc({steps:null}),{code:'bad_diet'});
});

function reviewData(plan, date, overload=false) {
  const daily={};
  for(let day=-14;day<0;day++){
    const d=dayAfter(date,day),treatment=plan.inputs.trainingDays.includes(weekday(d))?'training':'rest';
    daily[d]={weight:82,steps:overload&&day>=-7?4000:8000,kcal:plan.calculation.targets[treatment].kcal,treatment,
      lift:{ex:[{n:'Squat',s:[{r:5,w:overload&&day>=-7?85:100}]}]}};
  }
  return daily;
}

test('haftalık rapor yeterli veri, uyum ve performansa göre öneriyi sınırlar',()=>{
  const inputs=dietInputs(adult,now);
  const plan={inputs,calculation:calculateDiet(inputs,now),status:'active',began:dayAfter(now,-21),effective:dayAfter(now,-8),startWeight:82};
  const daily=reviewData(plan,now);
  const report=reviewDiet(plan,now,daily);
  assert.equal(report.current,82);
  assert.equal(report.change,0);
  assert.equal(report.steps,8000);
  assert.ok(report.suggestion&&report.suggestion.kcal>=plan.calculation.targets.average.kcal-100);
  assert.equal(reviewDiet(plan,now,reviewData(plan,now,true)).suggestion,null);
  assert.equal(reviewDiet(plan,now,{[dayAfter(now,-1)]:{weight:71,kcal:1600}}).suggestion,null);
  assert.equal(reviewDiet({...plan,status:'paused'},now,daily).suggestion,null);
  assert.equal(reviewDiet({...plan,effective:dayAfter(now,-2)},now,daily).suggestion,null);
  Object.entries(daily).forEach(([date,row])=>{row.performance=date<dayAfter(now,-7)?8:6});
  assert.equal(reviewDiet(plan,now,daily).suggestion,null);
  assert.equal(reviewDiet(plan,now,daily).performanceChange,-2);
  for(const v of Object.values(daily))v.kcal=1000;
  assert.equal(reviewDiet(plan,now,daily).suggestion,null);
});

test('spor yapmayan kullanıcı için tek günlük hedef oluşturulur',()=>{
  const input=dietInputs({...adult,training:0,cycle:true},now);
  assert.deepEqual(input.trainingDays,[]);
  assert.equal(input.cycle,false);
  const calc=calculateDiet(input,now);
  assert.ok(calculateDiet({...input,steps:0},now).tdee<calc.tdee);
  assert.equal(calc.targets.cycled,false);
  assert.deepEqual(calc.targets.training,calc.targets.rest);

});

test('HTTP: hesap yalıtımı, besin kaydı, yedekli geçiş, arşiv ve haftalık onay',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'sh-diet-')),port=18361,base='http://127.0.0.1:'+port;
  let srv,log='';
  const cookie=['',''];
  const password='Zx9!kLmQ2pRtV7';
  async function launch(){
    srv=spawn(process.execPath,['--disable-warning=ExperimentalWarning','server.js'],{
      cwd:new URL('../',import.meta.url),env:{...process.env,PORT:String(port),DATA_DIR:dir,INVITE_CODE:'diet-test',ALLOW_EPHEMERAL_DATA:'true'},
      stdio:['ignore','pipe','pipe'],
    });
    srv.stdout.on('data',d=>log+=d);srv.stderr.on('data',d=>log+=d);
    for(let i=0;i<80;i++){
      if(await fetch(base+'/api/health').then(r=>r.ok,()=>false))return;
      await new Promise(r=>{setTimeout(r,50)});
    }
    assert.fail(log);
  }
  async function stop(){if(srv&&srv.exitCode===null){const ended=once(srv,'exit');srv.kill();await ended}}
  async function req(method,path,body,status=200,account=0){
    const r=await fetch(base+'/api'+path,{method,headers:{'X-Requested-With':'spor-hocam','Content-Type':'application/json',Cookie:cookie[account]},
      body:body===undefined?undefined:JSON.stringify(body)});
    const header=r.headers.get('set-cookie');if(header)cookie[account]=header.split(';')[0];
    const json=await r.json();assert.equal(r.status,status,JSON.stringify(json));return json;
  }
  const core={profile:{weight:82,tw:75,height:178,sex:'m',age:34,act:'1.375'},goals:{kcal:2410},programs:[{name:'Kişisel plan'}]};
  const workout={days:{0:{t:'train',ex:[{n:'Squat'}]},2:{t:'train',ex:[{n:'Bench press'}]}}};
  try{
    await launch();
    await req('GET','/diet',undefined,401);
    await req('POST','/register',{username:'diet-test-a',password,invite:'diet-test'});
    await req('POST','/register',{username:'diet-test-b',password,invite:'diet-test'},200,1);
    await req('PUT','/docs/core',{data:core});
    await req('PUT','/docs/plan',{data:workout});
    await stop();
    const dbFile=join(dir,'spor.db'),before=new DatabaseSync(dbFile);
    try{before.exec('DROP TABLE diet_checkins; DROP TABLE diet_programs')}finally{before.close()}
    await launch();
    const backup=(await readdir(join(dir,'backups'))).find(name=>name.startsWith('start-'));
    const old=new DatabaseSync(join(dir,'backups',backup),{readOnly:true});
    try{
      assert.equal(old.prepare("SELECT 1 FROM sqlite_master WHERE name='diet_programs'").get(),undefined);
      assert.equal(old.prepare("SELECT 1 FROM sqlite_master WHERE name='diet_checkins'").get(),undefined);
      assert.deepEqual(JSON.parse(String(old.prepare("SELECT data FROM docs WHERE id='core'").get().data)),core);
    }finally{old.close()}
    let state=await req('GET','/diet');
    const date=state.today, inputs={...adult,date:dayAfter(date,120)};
    const {items}=await req('GET','/foods/search?q=basmati');
    const profile=items.find(item=>item.profile?.id==='usda:173904:sr2018')?.profile || items[0].profile;
    const prePlanDate=dayAfter(date,-1);
    const beforePlan=await req('POST','/diet/food',{date:prePlanDate,action:'add',foodId:profile.id,grams:100});
    assert.equal(beforePlan.plan,null);
    assert.equal(beforePlan.currentDay.intake.kcal,profile.per100.kcal);
    assert.equal(state.defaults.weight,82);
    assert.equal(state.defaults.target,75);
    assert.equal(state.defaults.training,2);
    assert.deepEqual(state.defaults.trainingDays,[1,6]);
    await req('POST','/diet/preview',{...inputs,screen:'review'},422);
    const deadline={...inputs,date:dayAfter(date,7),strategy:'deadline',syncTracker:true};
    const urgent=(await req('POST','/diet/preview',deadline)).preview;
    assert.equal(urgent.inputs.date,deadline.date);
    assert.equal(urgent.calculation.neededWeek,-7);
    assert.equal(urgent.calculation.feasible,false);
    assert.ok(urgent.calculation.earliest>deadline.date&&urgent.calculation.targets.average.kcal>=urgent.calculation.floor);
    const preview=(await req('POST','/diet/preview',inputs)).preview;
    assert.equal((await req('GET','/diet')).plan,null);

    state=await req('POST','/diet/start',{inputs});
    assert.deepEqual(state.plan.calculation,preview.calculation);
    assert.equal((await req('GET','/diet?day='+prePlanDate)).currentDay.entries[0].id,beforePlan.currentDay.entries[0].id);
    assert.equal(preview.menu,undefined);
    assert.equal(state.plan.menu,undefined);
    const change=(action,extra={},status=200)=>req('POST','/diet/change',{action,id:state.plan.id,revision:state.plan.revision,...extra},status);
    const checkin=(data,day=date,status=200,account=0)=>req('POST','/diet/checkin',{id:state.plan.id,revision:state.plan.revision,date:day,...data},status,account);
    const food=(data,status=200,account=0)=>req('POST','/diet/food',{id:state.plan.id,revision:state.plan.revision,date,...data},status,account);
    const stale=state.plan.revision;
    await req('POST','/diet/change',{action:'pause',id:state.plan.id,revision:stale},409,1);
    state=await change('pause');
    assert.equal(state.plan.status,'paused');
    await change('resume',{},400);
    state=await change('resume',{screen:'clear'});
    await change('pause',{revision:stale},409);
    await change('adjust',{kcal:1700},409);
    const historical=dayAfter(date,-17);
    const suppOnly=dayAfter(date,-15),supp={x:{c:2,n:{kcal:90,protein:15,carbs:3,fat:2,fiber:0}}};
    const tracker={days:{[historical]:{weight:83,dietSteps:8500,meals:[{kcal:300,protein:10,carbs:38,fat:12,fiber:5}],sup:supp},
      [suppOnly]:{sup:supp},[date]:{weight:84,meals:[{v:2,kcal:1920}],lift:{ex:[{n:'Squat',s:[{w:85,r:6}]}]}}}};
    const legacyMonth='m-'+historical.slice(0,7), todayMonth='m-'+date.slice(0,7);
    const healthDay=dayAfter(date,-16);
    await req('PUT','/docs/health',{data:{days:{[healthDay]:{steps:7600,kcal:200}}}});
    for(const id of new Set([legacyMonth,todayMonth,'m-'+suppOnly.slice(0,7)])){
      const days=Object.fromEntries(Object.entries(tracker.days).filter(([d])=>'m-'+d.slice(0,7)===id));
      await req('PUT','/docs/'+id,{data:{days}});
    }
    assert.equal((await req('GET','/diet')).currentDay.weight,null);
    await stop();
    const fixture=new DatabaseSync(dbFile);
    try {
      const raw=fixture.prepare('SELECT data FROM diet_programs WHERE id=?').get(state.plan.id);
      const plan=JSON.parse(String(raw.data));
      plan.began=dayAfter(date,-20);plan.effective=dayAfter(date,-8);
      plan.menu=[{legacy:true}];plan.foods=[{id:'legacy'}];
      fixture.prepare('UPDATE diet_programs SET data=? WHERE id=?').run(JSON.stringify(plan),state.plan.id);
      fixture.exec('DROP TABLE diet_checkins');
    }finally{fixture.close()}
    await launch();
    state=await req('GET','/diet');
    assert.equal(state.plan.menu,undefined);
    assert.equal(state.plan.foods,undefined);
    assert.equal(state.currentDay.weight,84);
    assert.equal((await req('GET','/diet?day='+historical)).currentDay.steps,8500);
    assert.deepEqual((await req('GET','/diet?day='+historical)).currentDay.intake,{kcal:480,protein:40,carbs:44,fat:16,fiber:5});
    assert.deepEqual((await req('GET','/diet?day='+suppOnly)).currentDay.intake,{kcal:180,protein:30,carbs:6,fat:4,fiber:0});
    assert.equal((await req('GET','/diet?day='+healthDay)).currentDay.steps,7600);
    const updatedTracker={...tracker.days[date],weight:91,kcal:2600};
    const todayDoc=(await req('GET','/docs')).docs.find(x=>x.id===todayMonth).data;
    todayDoc.days[date]=updatedTracker;
    await req('PUT','/docs/'+todayMonth,{data:todayDoc});
    assert.equal((await req('GET','/diet')).currentDay.weight,84);
    await checkin({kcal:2250,weight:81.7,performance:8,trained:true},date);
    assert.equal((await req('GET','/diet')).currentDay.performance,8);
    await checkin({weight:82},date,409,1);
    await checkin({steps:-3},date,400);
    await checkin({weight:82},dayAfter(date,1),400);
    const copied=await checkin({source:'tracker'});
    assert.equal(copied.currentDay.weight,81.7);
    assert.equal(copied.currentDay.kcal,2250);
    assert.equal(copied.currentDay.hasSets,true);
    await food({action:'add',foodId:'invalid',grams:100},400);
    await food({action:'add',foodId:profile.id,grams:5001},400);
    await food({action:'add',foodId:profile.id,grams:100},409,1);
    let logged=await food({action:'add',foodId:profile.id,grams:100,meal:'Öğle',kcal:1});
    const entry=logged.currentDay.entries[0];
    assert.equal(entry.nutrition.kcal,profile.per100.kcal);
    assert.equal(logged.currentDay.intake.kcal,profile.per100.kcal);
    logged=await food({action:'edit',entryId:entry.id,grams:200,meal:'Öğle'});
    assert.equal(logged.currentDay.intake.protein,profile.per100.protein*2);
    logged=await food({action:'add',foodId:profile.id,grams:100,meal:'Öğle'});
    assert.equal(logged.currentDay.intake.kcal,profile.per100.kcal*3);
    logged=await food({action:'remove',entryId:logged.currentDay.entries[1].id});
    assert.equal(logged.currentDay.intake.kcal,profile.per100.kcal*2);
    await food({action:'remove',entryId:'invalid'},404);
    for(const [d,row] of Object.entries(reviewData(state.plan,date))){
      await checkin({weight:row.weight,kcal:row.kcal,steps:row.steps,trained:true,performance:8},d);
    }
    state=await req('GET','/diet');
    assert.ok(state.report.suggestion);
    const prior=state.plan.id, proposed=state.report.suggestion.kcal;
    state=await change('adjust',{kcal:proposed});
    assert.equal(state.plan.calculation.targets.average.kcal,proposed);
    assert.equal(state.plan.inputs.date,inputs.date);
    assert.equal(state.history[0].id,prior);
    const archive=(await req('GET','/diet?history='+prior)).selected;
    assert.equal(archive.id,prior);
    assert.equal(archive.menu,undefined);
    const archivedDb=new DatabaseSync(dbFile,{readOnly:true});
    try {
      const stored=JSON.parse(String(archivedDb.prepare('SELECT data FROM diet_programs WHERE id=?').get(prior).data));
      assert.deepEqual(stored.menu,[{legacy:true}]);
    } finally { archivedDb.close(); }
    await req('GET','/diet?history='+prior,undefined,404,1);
    const trackers=(await req('GET','/docs')).docs;
    assert.deepEqual(trackers.find(x=>x.id==='core').data,core);
    assert.deepEqual(trackers.find(x=>x.id==='plan').data,workout);
    assert.deepEqual(trackers.find(x=>x.id===todayMonth).data,todayDoc);

    const changed=await req('POST','/diet/start',{id:state.plan.id,revision:state.plan.revision,inputs:deadline});
    assert.equal(changed.plan.inputs.date,deadline.date);
    assert.equal(changed.plan.inputs.target,deadline.target);
    assert.ok(Math.abs(changed.deadline.neededWeek+6.7)<1e-10);
    assert.ok(changed.projection.earliest>changed.plan.inputs.date);
    const live=changed.plan.id;
    assert.equal((await req('GET','/me')).config.diet,true);
    assert.equal((await req('GET','/admin/overview')).settings.dietEnabled,true);
    await req('POST','/admin/settings',{dietEnabled:false},403,1);
    await req('POST','/admin/settings',{dietEnabled:'false'},400);
    await req('POST','/admin/settings',{dietEnabled:false});
    assert.equal((await req('GET','/me',undefined,200,1)).config.diet,false);
    assert.equal((await req('GET','/admin/overview')).settings.dietEnabled,false);
    assert.equal((await req('GET','/diet',undefined,503)).code,'diet_disabled');
    assert.equal((await req('GET','/diet?history='+prior,undefined,503,1)).code,'diet_disabled');
    for(const route of ['preview','start','change','checkin','food']){
      assert.equal((await req('POST','/diet/'+route,{},503,1)).code,'diet_disabled');
    }
    assert.deepEqual((await req('GET','/docs')).docs.find(x=>x.id==='core').data,core);
    await stop();await launch();
    assert.equal((await req('GET','/me')).config.diet,false);
    await req('POST','/admin/settings',{dietEnabled:true});
    const resumed=await req('GET','/diet');
    assert.equal(resumed.plan.id,live);
    assert.equal(resumed.plan.inputs.date,deadline.date);
    assert.equal(resumed.plan.inputs.target,deadline.target);
    assert.equal(resumed.currentDay.weight,81.7);
    assert.equal(resumed.currentDay.entries[0].id,entry.id);
    assert.equal(resumed.currentDay.intake.kcal,profile.per100.kcal*2);
    assert.equal((await req('GET','/diet?history='+prior)).selected.id,prior);
    await req('DELETE','/docs');
    assert.equal((await req('GET','/diet')).plan,null);
    await req('GET','/diet?history='+prior,undefined,404);
  }finally{
    await stop();
    await rm(dir,{recursive:true,force:true});
  }
});
