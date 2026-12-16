import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { dayAfter, weekday } from '../../diet-engine.js';

const { chromium } = await import(process.env.PLAYWRIGHT_MODULE || 'playwright');
const dir = await mkdtemp(join(tmpdir(),'sh-diet-browser-'));
const port = 18362, base = 'http://127.0.0.1:'+port;
const server = spawn(process.execPath,['--disable-warning=ExperimentalWarning','server.js'],{
  cwd:new URL('../../',import.meta.url),env:{...process.env,PORT:String(port),INVITE_CODE:'diet-browser',DATA_DIR:dir,ALLOW_EPHEMERAL_DATA:'true'},stdio:'ignore',
});
let browser;
try {
  let ready=false;
  for(let i=0;i<100&&!ready;i++){
    ready=await fetch(base+'/api/health').then(r=>r.ok,()=>false);
    if(!ready)await new Promise(r=>{setTimeout(r,50)});
  }
  assert.ok(ready);
  browser=await chromium.launch({executablePath:process.env.CHROMIUM_BIN||undefined,args:['--no-sandbox']});
  const page=await browser.newPage({viewport:{width:390,height:844},reducedMotion:'reduce',serviceWorkers:'block',timezoneId:'Europe/Istanbul'});
  const issues=[];
  page.on('pageerror',e=>issues.push(e.message));
  page.setDefaultTimeout(10000);
  await page.addInitScript(()=>Object.defineProperty(navigator,'mediaDevices',{value:undefined}));
  await page.route('https://fonts.googleapis.com/**',route=>route.abort());
  await page.route('**/api/status',route=>route.fulfill({json:{summary:'ok',items:[],chain:[],at:Date.now()}}));
  const headers={'X-Requested-With':'spor-hocam'};
  const username='diet-browser',password='Zx9!kLmQ2pRtV7';
  assert.ok((await page.request.post(base+'/api/register',{headers,data:{username,password,invite:'diet-browser'}})).ok());
  const rpc=async()=> (await (await page.request.get(base+'/api/diet')).json());
  const {today}=await rpc();
  const profile={age:34,height:178,weight:82,tw:75,td:dayAfter(today,120),sex:'m',act:'1.375'};
  const core={profile,goals:{kcal:2400,protein:160,bmr:1768,tdee:2430,burnBase:false},prefs:{precise:false}};
  assert.ok((await page.request.put(base+'/api/docs/core',{headers,data:{data:core}})).ok());
  assert.ok((await page.request.post(base+'/api/burn',{headers,data:{date:today,kcal:250}})).ok());

  await page.goto(base);
  const nav=name=>page.locator('.tabs').getByRole('button',{name,exact:true});
  const remaining=page.locator('.hero .big');
  assert.equal(await remaining.textContent(),'2.400kcal');
  const mealText=page.locator('[data-i=food]');
  const analyze=page.getByRole('button',{name:'Kaloriyi hesapla'});
  const estimate=page.locator('.pv');
  for(const [input,badge,reason] of [
    ['100 g çiğ basmati pirinç','güven: yüksek · CoFID'],
    ['çiğ basmati pirinç','güven: orta · CoFID',/tipik porsiyon 100 g varsayıldı/],
  ]){
    await mealText.fill(input);
    await analyze.click();
    await estimate.getByText(badge,{exact:true}).waitFor();
    if(reason)await estimate.getByText(reason).waitFor();
    await page.locator('[data-a=pcancel]').click();
  }
  await page.route('**/api/lookup',route=>route.fulfill({json:{results:[]}}));
  let labelCalories=100;
  await page.route('**/api/ai',route=>{
    const label=route.request().postDataJSON().images?.length;
    return route.fulfill({json:{json:{items:[{
      name:label?'Etiketteki besin':'Menemen',g:100,conf:'yüksek',basis:label?'etiket':'tahmin',
      per100:{kcal:label?labelCalories:100,protein:5,carbs:20,fat:0},
    }]}}});
  });
  await mealText.fill('menemen');
  await analyze.click();
  await estimate.getByText('güven: düşük · tahmin',{exact:true}).waitFor();
  await estimate.getByText('Bu besine uyan doğrulanmış bir kaynak bulunamadı.',{exact:true}).waitFor();
  await page.locator('[data-a=pcancel]').click();
  await mealText.fill('');
  await page.locator('[data-i=fimg][data-kind=label]').setInputFiles(new URL('../../public/icon-192.png',import.meta.url).pathname);
  await page.locator('[data-a=imgdel][data-k=fimgs]').waitFor();
  await analyze.click();
  await estimate.getByText('güven: orta · etiket okuma',{exact:true}).waitFor();
  await estimate.getByText(/Değerler etiket fotoğrafından okundu/).waitFor();
  await page.locator('[data-a=pcancel]').click();
  labelCalories=500;
  await analyze.click();
  await estimate.getByText('güven: düşük · etiket okuma',{exact:true}).waitFor();
  await estimate.getByText(/Etiketten okunan kalori ile makrolar arasında belirgin fark var/).waitFor();
  await page.locator('[data-a=pcancel]').click();
  await page.locator('[data-a=imgdel][data-k=fimgs]').click();

  await nav('Diyet').click();
  const foods=page.getByRole('heading',{name:'Yediklerim'}).locator('..');
  await foods.getByLabel('Yediğin besini ara').waitFor();
  await page.getByRole('button',{name:'Sihirbazı başlat'}).click();
  const wizard=page.locator('form[data-f=dietwizard]');
  assert.equal(await wizard.locator('details[open]').count(),0);
  assert.equal(await wizard.locator('[name=weight]').inputValue(),'82');
  assert.equal(await wizard.locator('[name=date]').inputValue(),profile.td);
  await wizard.getByRole('button',{name:'Devam et'}).click();
  await wizard.locator('[name=steps]').fill('8000');
  await wizard.locator('[name=training]').selectOption({label:'Spor yapmıyorum'});
  await wizard.locator('[data-diet-training]').waitFor({state:'hidden'});
  await wizard.locator('[name=training]').selectOption('3');
  for(const d of [0,2,4])await wizard.locator('[name=trainingDays][value="'+d+'"]').check();
  await wizard.getByRole('button',{name:'Devam et'}).click();
  await wizard.locator('[name=screen][value=review]').check();
  await wizard.getByRole('button',{name:'Planı önizle'}).click();
  await page.getByRole('alert').filter({hasText:'diyetisyen'}).waitFor();
  await wizard.locator('[name=screen][value=clear]').check();
  await wizard.getByRole('button',{name:'Planı önizle'}).click();
  await page.getByRole('heading',{name:'Kalori ve hedef tarihi'}).waitFor();
  await page.getByRole('heading',{name:'Girdiğin tarih için teorik hesap'}).waitFor();
  await page.getByRole('heading',{name:'Uygulanabilir plan',exact:true}).waitFor();
  await page.getByRole('button',{name:'Planı başlat',exact:true}).click();
  await page.getByRole('heading',{name:'Haftalık ilerleme'}).waitFor();
  assert.ok(await page.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));
  const first=(await rpc()).plan;

  await nav('Bugün').click();
  const banner=page.locator('.hero');
  assert.match(await banner.textContent(),/Hedef 2400/);
  assert.match(await banner.textContent(),/Yakılan.*250/);
  await nav('Analiz').click();
  assert.equal(await page.getByText('Akıllı Diyet raporunu aç').count(),0);

  await nav('Diyet').click();
  assert.equal(await page.getByRole('heading',{name:'Haftalık menü'}).count(),0);
  await foods.getByLabel('Yediğin besini ara').fill('basmati');
  await foods.getByRole('button',{name:'Ara',exact:true}).click();
  await foods.getByRole('button',{name:'Seç',exact:true}).first().click();
  const foodForm=foods.locator('form[data-f=dietfood]');
  await foodForm.getByLabel('Gramaj (g)').fill('100');
  await foodForm.getByLabel('Öğün adı (isteğe bağlı)').fill('Öğle');
  assert.match(await foodForm.getByRole('status').textContent(),/kcal/);
  await foodForm.getByRole('button',{name:'Besini kaydet'}).click();
  await foodForm.waitFor({state:'hidden'});
  const entry=(await rpc()).currentDay.entries[0];
  assert.equal(entry.g,100);
  await foods.getByRole('button',{name:'Düzenle'}).click();
  await foodForm.getByLabel('Gramaj (g)').fill('175');
  await foodForm.getByRole('button',{name:'Değişikliği kaydet'}).click();
  await foodForm.waitFor({state:'hidden'});
  const updated=(await rpc()).currentDay;
  assert.equal(updated.entries[0].g,175);
  assert.equal(updated.intake.kcal,entry.per100.kcal*1.75);

  const checkin=page.locator('form[data-f=dietcheck]');
  await checkin.locator('[name=weight]').fill('81.7');
  await checkin.locator('[name=steps]').fill('9100');
  await checkin.locator('[name=kcal]').fill('2180');
  await checkin.locator('[name=performance]').fill('8');
  const written=page.waitForResponse(r=>r.url().endsWith('/api/diet/checkin') && r.request().method()==='POST');
  await checkin.getByRole('button',{name:'Kaydı güncelle'}).click();
  assert.ok((await written).ok());
  await page.getByText('81,7',{exact:false}).first().waitFor();
  assert.equal((await rpc()).currentDay.steps,9100);
  assert.equal((await rpc()).currentDay.performance,8);
  assert.equal((await (await page.request.get(base+'/api/docs')).json()).docs.some(doc=>doc.id.startsWith('m-')),false);

  await page.getByRole('button',{name:'Diyeti duraklat'}).click();
  const resume=page.getByRole('button',{name:'Diyeti sürdür'});
  await resume.waitFor();
  assert.equal((await rpc()).plan.status,'paused');
  await nav('Bugün').click();
  assert.match(await banner.textContent(),/Hedef 2400/);
  await nav('Diyet').click();
  const confirm=page.waitForEvent('dialog');
  const click=resume.click({noWaitAfter:true});
  await (await confirm).accept();
  await click;
  await page.getByRole('button',{name:'Diyeti duraklat'}).waitFor();
  await page.reload();
  await nav('Diyet').click();
  await page.getByRole('heading',{name:'Yediklerim'}).waitFor();
  assert.equal((await rpc()).plan.id,first.id);
  assert.equal((await rpc()).currentDay.entries[0].g,175);
  const db=new DatabaseSync(join(dir,'spor.db'));
  try {
    const p=JSON.parse(String(db.prepare('SELECT data FROM diet_programs WHERE id=?').get(first.id).data));
    p.began=dayAfter(today,-21);p.effective=dayAfter(today,-7);
    db.prepare('UPDATE diet_programs SET data=? WHERE id=?').run(JSON.stringify(p),first.id);
  }finally{db.close()}
  for(let i=-14;i<0;i++){
    const d=dayAfter(today,i);
    const goal=first.calculation.targets[first.inputs.trainingDays.includes(weekday(d))?'training':'rest'];
    const response=await page.request.post(base+'/api/diet/checkin',{headers,data:{id:first.id,revision:(await rpc()).plan.revision,date:d,weight:82,steps:8000,kcal:goal.kcal}});
    assert.ok(response.ok(),await response.text());
  }
  const suggestion=(await rpc()).report.suggestion;
  assert.ok(suggestion);
  await page.reload();
  await nav('Diyet').click();
  const apply=page.getByRole('button',{name:/kcal hedefini uygula/});
  await apply.waitFor();
  const day=dayAfter(today,-2);
  const dayLoaded=page.waitForResponse(r=>r.url().includes('day='+day));
  await foods.getByLabel('Kayıt tarihi').fill(day);
  await dayLoaded;
  await checkin.getByLabel('Tartı (kg)').and(page.locator('input[value="82"]')).waitFor();
  await foods.getByLabel('Kayıt tarihi').fill(today);
  await checkin.getByLabel('Tartı (kg)').and(page.locator('input[value="81.7"]')).waitFor();
  let releaseRefresh;
  const pendingRefresh=new Promise(resolve=>{releaseRefresh=resolve});
  await page.route('**/api/diet?offset=0',async route=>{
    await pendingRefresh;
    await route.continue();
  },{times:1});
  await nav('Diyet').click();
  await apply.waitFor();
  assert.equal((await rpc()).plan.id,first.id);
  const approval=page.waitForEvent('dialog');
  const applied=page.waitForResponse(r=>r.url().endsWith('/api/diet/change')&&r.request().method()==='POST');
  const approvalClick=apply.click({noWaitAfter:true});
  await (await approval).accept();
  await approvalClick;
  const adjustment=await applied;
  assert.ok(adjustment.ok(),await adjustment.text());
  releaseRefresh();
  await page.getByRole('heading',{name:'Önceki hedefler'}).waitFor();
  assert.equal((await rpc()).plan.calculation.targets.average.kcal,suggestion.kcal);
  await page.locator('[data-a=diethistory]').first().click();
  const archive=page.getByRole('heading',{name:/^Geçmiş plan/});
  await archive.waitFor();
  await page.getByRole('button',{name:'Stratejiyi veya planı değiştir'}).click();
  await wizard.getByText('Mevcut bilgileri gör ve düzenle').click();
  const deadline=dayAfter(today,7);
  await wizard.locator('[name=date]').fill(deadline);
  await wizard.getByRole('button',{name:'Devam et'}).click();
  await wizard.locator('[name=training]').selectOption({label:'Spor yapmıyorum'});
  await wizard.locator('[data-diet-training]').waitFor({state:'hidden'});
  await wizard.getByRole('button',{name:'Devam et'}).click();
  await wizard.locator('[name=strategy][value=deadline]').check();
  await wizard.locator('[name=screen][value=clear]').check();
  await wizard.getByRole('button',{name:'Planı önizle'}).click();
  await page.getByText('Gereken kilo kaybı hızı',{exact:true}).waitFor();
  const dateWarning=page.getByText(/güvenli sınırlar içinde ulaşılamıyor/i);
  await page.getByText('Tahmini varış',{exact:true}).waitFor();
  assert.equal(await dateWarning.count(),0);
  await page.getByRole('button',{name:'Planı başlat',exact:true}).click();
  await page.getByRole('heading',{name:'Haftalık ilerleme'}).waitFor();
  const deadlinePlan=(await rpc()).plan;
  assert.equal(deadlinePlan.inputs.date,deadline);
  assert.equal(deadlinePlan.inputs.target,profile.tw);
  assert.equal(deadlinePlan.inputs.training,0);
  assert.deepEqual(deadlinePlan.inputs.trainingDays,[]);
  assert.equal(deadlinePlan.menu,undefined);
  await page.getByText('Kalori hesabını gör',{exact:true}).click();
  assert.equal(await dateWarning.count(),0);
  await nav('Ayarlar').click();
  await page.locator('[data-a=sub][data-s=admin]').click();
  await page.locator('[data-a=admsub][data-s=system]').click();
  const settings=page.locator('[data-f=adm_settings]');
  const dietSetting=settings.getByRole('checkbox',{name:/Diyet sekmesi açık/});
  await dietSetting.uncheck();
  await settings.getByRole('button',{name:'Kaydet',exact:true}).click();
  await nav('Diyet').waitFor({state:'hidden'});
  await page.reload();
  await nav('Ayarlar').click();
  assert.equal(await nav('Diyet').count(),0);
  await page.locator('[data-a=sub][data-s=admin]').click();
  await page.locator('[data-a=admsub][data-s=system]').click();
  await dietSetting.check();
  await settings.getByRole('button',{name:'Kaydet',exact:true}).click();
  await nav('Diyet').click();
  await page.getByRole('heading',{name:'Yediklerim'}).waitFor();
  assert.equal((await rpc()).plan.id,deadlinePlan.id);
  const month='m-'+today.slice(0,7);
  const normalDay={weight:90,meals:[{type:'Öğle',kcal:500,protein:20,carbs:60,fat:20}],sup:{x:{c:2,n:{kcal:60,protein:12,carbs:3,fat:0}}}};
  assert.ok((await page.request.put(base+'/api/docs/'+month,{headers,data:{data:{days:{[today]:normalDay}}}})).ok());
  await page.reload();
  assert.equal(await remaining.textContent(),'1.780kcal');
  assert.match(await page.locator('.hero').textContent(),/harcama ~2430/);
  const needsBase={...core,prefs:{...core.prefs,burnBase:true}};
  assert.ok((await page.request.put(base+'/api/docs/core',{headers,data:{data:needsBase}})).ok());
  await page.reload();
  assert.equal(await remaining.textContent(),'1.780kcal');
  await nav('Ayarlar').click();
  const goalSave=page.waitForResponse(r=>r.url().endsWith('/api/docs/core')&&r.request().method()==='PUT');
  await page.getByRole('button',{name:'Hedeflerimi hesapla',exact:true}).click();
  assert.ok((await goalSave).ok());
  const saved=await (await page.request.get(base+'/api/docs')).json();
  const goal=saved.docs.find(doc=>doc.id==='core').data.goals;
  assert.equal(goal.bmr,1848);
  assert.equal(goal.tdee,2217);
  assert.equal(goal.burnBase,true);
  assert.equal(goal.protein*4+goal.carbs*4+goal.fat*9,goal.kcal);
  await nav('Bugün').click();
  assert.equal(await remaining.textContent(),(goal.kcal-620+250).toLocaleString('tr-TR')+'kcal');
  assert.match(await page.locator('.hero').textContent(),/harcama ~2467/);
  assert.equal((await rpc()).plan.id,deadlinePlan.id);
  assert.deepEqual(issues,[]);
  console.log('PASS mobile wizard, food search, portion tracking, check-in, pause/resume, weekly approval and admin toggle');
}finally{
  await browser?.close();
  if(server.exitCode===null){const ended=once(server,'exit');server.kill();await ended}
  await rm(dir,{recursive:true,force:true});
}
