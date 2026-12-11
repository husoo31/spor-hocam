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
  await page.route('https://fonts.googleapis.com/**',route=>route.abort());
  await page.route('**/api/status',route=>route.fulfill({json:{summary:'ok',items:[],chain:[],at:Date.now()}}));
  const headers={'X-Requested-With':'spor-hocam'};
  const username='diet-browser',password='Zx9!kLmQ2pRtV7';
  assert.ok((await page.request.post(base+'/api/register',{headers,data:{username,password,invite:'diet-browser'}})).ok());
  const rpc=async()=> (await (await page.request.get(base+'/api/diet')).json());
  const {today}=await rpc();
  const profile={age:34,height:178,weight:82,tw:75,td:dayAfter(today,120),sex:'m',act:'1.375'};
  assert.ok((await page.request.put(base+'/api/docs/core',{headers,data:{data:{profile,goals:{kcal:2400,protein:160}}}})).ok());
  assert.ok((await page.request.post(base+'/api/burn',{headers,data:{date:today,kcal:250}})).ok());

  await page.goto(base);
  const nav=name=>page.locator('.tabs').getByRole('button',{name,exact:true});
  await nav('Diyet').click();
  await page.getByRole('button',{name:'Sihirbazı başlat'}).click();
  const wizard=page.locator('form[data-f=dietwizard]');
  assert.equal(await wizard.locator('details[open]').count(),0);
  assert.equal(await wizard.locator('[name=weight]').inputValue(),'82');
  assert.equal(await wizard.locator('[name=date]').inputValue(),profile.td);
  await wizard.getByRole('button',{name:'Devam et'}).click();
  await wizard.locator('[name=steps]').fill('8000');
  await wizard.locator('[name=training]').fill('3');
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
  await page.getByRole('button',{name:'Pzt',exact:true}).click();
  await page.getByRole('button',{name:'Gramaj ve alternatifleri düzenle'}).click();
  const menu=page.locator('form[data-f=dietmenu]');
  const gram=menu.locator('input[name=grams]').first(), initial=Number(await gram.inputValue());
  const grams=initial===Number(await gram.getAttribute('max'))?initial-1:initial+1;
  await gram.fill(String(grams));
  await menu.getByRole('button',{name:'Menüyü kaydet'}).click();
  await menu.waitFor({state:'hidden'});
  assert.equal((await rpc()).plan.menu[0].meals[0].items[0].grams,grams);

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
  await page.getByRole('heading',{name:'Haftalık menü'}).waitFor();
  assert.equal((await rpc()).plan.id,first.id);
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
  await checkin.getByLabel('Kayıt tarihi').fill(day);
  await dayLoaded;
  await checkin.getByLabel('Tartı (kg)').and(page.locator('input[value="82"]')).waitFor();
  await checkin.getByLabel('Kayıt tarihi').fill(today);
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
  await page.getByRole('heading',{name:'Önceki hedefler ve menüler'}).waitFor();
  assert.equal((await rpc()).plan.calculation.targets.average.kcal,suggestion.kcal);
  await page.locator('[data-a=diethistory]').first().click();
  const archive=page.getByRole('heading',{name:'Geçmiş haftalık menü'});
  await archive.waitFor();
  await page.locator('[aria-label="Geçmiş menü günü"]').getByRole('button',{name:'Sal',exact:true}).click();
  assert.match(await archive.locator('..').textContent(),/Sal ·/);
  await page.getByRole('button',{name:'Stratejiyi veya planı değiştir'}).click();
  await wizard.getByText('Mevcut bilgileri gör ve düzenle').click();
  const deadline=dayAfter(today,7);
  await wizard.locator('[name=date]').fill(deadline);
  await wizard.getByRole('button',{name:'Devam et'}).click();
  await wizard.getByRole('button',{name:'Devam et'}).click();
  await wizard.locator('[name=strategy][value=deadline]').check();
  await wizard.locator('[name=screen][value=clear]').check();
  await wizard.getByRole('button',{name:'Planı önizle'}).click();
  await page.getByText('Gereken kilo kaybı hızı',{exact:true}).waitFor();
  const infeasible=page.getByText(/Seçilen tarihe hesaplanan güvenli sınırlar içinde ulaşılamıyor/);
  await infeasible.waitFor();
  await page.getByRole('button',{name:'Planı başlat',exact:true}).click();
  await page.getByRole('heading',{name:'Haftalık ilerleme'}).waitFor();
  const deadlinePlan=(await rpc()).plan;
  assert.equal(deadlinePlan.inputs.date,deadline);
  assert.equal(deadlinePlan.inputs.target,profile.tw);
  await page.getByText('Kalori hesabını gör',{exact:true}).click();
  assert.equal(await infeasible.count(),1);
  assert.deepEqual(issues,[]);
  console.log('PASS mobile wizard, safety, tracking, menu edit, check-in, pause/resume, reload, weekly approval and archive');
}finally{
  await browser?.close();
  if(server.exitCode===null){const ended=once(server,'exit');server.kill();await ended}
  await rm(dir,{recursive:true,force:true});
}
