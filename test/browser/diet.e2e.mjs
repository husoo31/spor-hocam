import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';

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
  const today=new Date().toLocaleDateString('sv-SE',{timeZone:'Europe/Istanbul'});
  const profile={age:34,height:178,weight:82,tw:75,sex:'m',act:'1.375'};
  const core={profile,goals:{kcal:2400,protein:160,bmr:1768,tdee:2430,burnBase:false},prefs:{precise:false}};
  assert.ok((await page.request.put(base+'/api/docs/core',{headers,data:{data:core}})).ok());
  assert.ok((await page.request.post(base+'/api/burn',{headers,data:{date:today,kcal:250}})).ok());

  await page.goto(base);
  const nav=name=>page.locator('.tabs').getByRole('button',{name,exact:true});
  const remaining=page.locator('.hero .big');
  assert.equal(await remaining.textContent(),'2.650kcal');
  const mealText=page.locator('[data-i=food]');
  const analyze=page.getByRole('button',{name:'Kaloriyi hesapla'});
  const estimate=page.locator('.pv');
  for(const [input,badge,reason] of [
    ['100 g çiğ pirinç','güven: yüksek · USDA'],
    ['çiğ pirinç','güven: orta · USDA',/tipik porsiyon 100 g varsayıldı/],
  ]){
    await mealText.fill(input);
    await analyze.click();
    await estimate.getByText(badge,{exact:true}).waitFor();
    if(reason)await estimate.getByText(reason).waitFor();
    await page.locator('[data-a=pcancel]').click();
  }
  const packaged={id:'usda:400:fdc-v2',source:'USDA',name:'Ülker Çikolatalı Gofret',
    per100:{kcal:520,protein:6,carbs:60,fat:28}};
  const mozzarella={id:'usda:300:fdc-v2',source:'USDA',name:'Cheese, mozzarella, part skim milk',
    per100:{kcal:252,protein:24,carbs:3,fat:16}};
  await page.route('**/api/lookup',route=>{
    const request=route.request().postDataJSON();
    const name=request.items[0]?.name;
    let ref=null;
    if(request.direct&&name===packaged.name)ref={accepted:true,profile:packaged,servingG:36};
    if(!request.direct&&name==='Yarım yağlı kaşar peyniri')ref={accepted:false,profile:mozzarella};
    return route.fulfill({json:{results:ref?[{ix:0,ref}]:[]}});
  });
  let aiCalls=0;
  let labelCalories=100;
  await page.route('**/api/ai',route=>{
    aiCalls++;
    const {images,prompt}=route.request().postDataJSON();
    if(prompt.includes('60 g yarım yağlı kaşar peyniri')){
      return route.fulfill({json:{json:{items:[{name:'Yarım yağlı kaşar peyniri',g:85,basis:'tahmin',
        per100:{kcal:285,protein:28,carbs:2,fat:18},profile:mozzarella,useRef:true}]}}});
    }
    if(prompt.includes('yarım yağlı kaşar'))return route.fulfill({status:503,json:{code:'ai_disabled',error:'Yapay zekâ kullanılamıyor.'}});
    const label=images?.length;
    return route.fulfill({json:{json:{items:[{
      name:label?'Etiketteki besin':'Menemen',g:100,conf:label?'yüksek':'düşük',confReason:label?undefined:'Menemende yağ ve yumurta miktarı tarife göre çok değişir',basis:label?'etiket':'tahmin',
      per100:{kcal:label?labelCalories:100,protein:5,carbs:20,fat:0},
    }]}}});
  });
  await mealText.fill('50 g Ülker Çikolatalı Gofret');
  await analyze.click();
  await estimate.getByText('güven: yüksek · USDA',{exact:true}).waitFor();
  assert.match(await estimate.locator('#pvs-0').innerText(),/^260 kcal/);
  assert.equal(aiCalls,0);
  await page.locator('[data-a=pcancel]').click();
  await mealText.fill('2 dilim Ülker Çikolatalı Gofret');
  await analyze.click();
  await estimate.getByText(/Bu ölçünün gramajı kaynakta bulunamadı/).waitFor();
  assert.equal(await estimate.locator('#pg0').getAttribute('aria-invalid'),'true');
  assert.equal(aiCalls,0);
  await page.locator('[data-a=pcancel]').click();
  for(const [input,kcal] of [['200 g basmati pirinç (çiğ)',712],['200 g pişmiş basmati',296]]){
    await mealText.fill(input);
    await analyze.click();
    await estimate.getByText('güven: yüksek · USDA',{exact:true}).waitFor();
    assert.match(await estimate.locator('#pvs-0').innerText(),new RegExp(`^${kcal} kcal`));
    assert.equal(aiCalls,0);
    await page.locator('[data-a=pcancel]').click();
  }
  await mealText.fill('60 g yarım yağlı kaşar peyniri');
  await analyze.click();
  await estimate.getByText('güven: düşük · tahmin',{exact:true}).waitFor();
  assert.match(await estimate.locator('#pvs-0').innerText(),/^171 kcal/);
  assert.doesNotMatch(await estimate.innerText(),/mozzarella|Referans değerini kullan/i);
  assert.equal(aiCalls,1);
  await page.locator('[data-a=pcancel]').click();
  await mealText.fill('menemen');
  await analyze.click();
  await estimate.getByText('güven: düşük · tahmin',{exact:true}).waitFor();
  await estimate.getByText('Neden düşük?',{exact:true}).waitFor();
  await estimate.getByText('Menemende yağ ve yumurta miktarı tarife göre çok değişir. USDA’da eşleşen kayıt bulunamadı. Değerler yapay zekâ tahmini.',{exact:true}).waitFor();
  assert.equal(aiCalls,2);
  await page.locator('[data-a=pcancel]').click();
  await mealText.fill('40 g yarım yağlı kaşar');
  await analyze.click();
  const manual=page.locator('[data-f=manualfood]');
  await manual.waitFor();
  assert.equal(await manual.locator('[name=g]').inputValue(),'40');
  assert.match(await manual.locator('[name=name]').inputValue(),/yarım yağlı kaşar/i);
  assert.equal(aiCalls,3);
  await manual.getByRole('button',{name:'İptal'}).click();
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

  assert.equal(await nav('Diyet').count(),0);
  await nav('Ayarlar').click();
  await page.locator('[data-a=sub][data-s=admin]').click();
  await page.locator('[data-a=admsub][data-s=system]').click();
  assert.equal(await page.locator('[name=dietEnabled]').count(),0);
  await nav('Bugün').click();
  const banner=page.locator('.hero');
  const month='m-'+today.slice(0,7);
  const normalDay={weight:90,meals:[{type:'Öğle',kcal:500,protein:20,carbs:60,fat:20}],sup:{x:{c:2,n:{kcal:60,protein:12,carbs:3,fat:0}}}};
  assert.ok((await page.request.put(base+'/api/docs/'+month,{headers,data:{data:{days:{[today]:normalDay}}}})).ok());
  await page.reload();
  assert.equal(await remaining.textContent(),'2.030kcal');
  assert.match(await page.locator('.hero').textContent(),/harcama ~2430/);
  await nav('Ayarlar').click();
  await page.locator('[data-a=sub][data-s=health]').click();
  await page.getByText(/o günün kalan kalorisine otomatik eklenir/).waitFor();
  assert.equal(await page.locator('[data-a=burnbase], [data-a=applyburnbase]').count(),0);
  const saved=await (await page.request.get(base+'/api/docs')).json();
  const savedGoals=saved.docs.find(doc=>doc.id==='core').data.goals;
  assert.equal(savedGoals.kcal,2400);
  assert.equal(savedGoals.burnBase,false);
  await nav('Bugün').click();
  assert.equal(await remaining.textContent(),'2.030kcal');

  const keyResponse=await page.request.post(base+'/api/sync-key',{headers,data:{}});
  assert.ok(keyResponse.ok());
  const {key}=await keyResponse.json();
  const {user}=await (await page.request.get(base+'/api/me')).json();
  const pullKey='spor-hocam:'+user.id+':health-pull';
  const beginPull=async()=>{
    const {sync}=await (await page.request.get(base+'/api/burn')).json();
    await page.evaluate(({key,sync})=>{
      localStorage.setItem(key,JSON.stringify({started:Date.now(),last:sync.last,receipt:sync.receipt?.at}));
    },{key:pullKey,sync});
  };
  const sendActive=async kcal=>{
    const result=await page.request.post(base+'/api/health-sync',{headers:{Authorization:'Bearer '+key},data:{date:today,kcal}});
    assert.ok(result.ok(),await result.text());
  };
  await beginPull();
  await page.goto(base+'/?health-return=success');
  await banner.getByText('Sağlık’tan aktif enerji bekleniyor…',{exact:true}).waitFor();
  let polls=0;
  await page.waitForResponse(r=>r.url().endsWith('/api/burn')&&++polls===4,{timeout:15000});
  await sendActive(400);
  await banner.getByText('Bugün için 400 kcal aktif enerji alındı.',{exact:true}).waitFor();
  assert.equal(await remaining.textContent(),'2.180kcal');
  assert.match(await banner.innerText(),/Net\s+220/);
  await page.getByRole('region',{name:'Günlük özet'}).getByText('Net 220 kcal',{exact:true}).waitFor();
  assert.equal(new URL(page.url()).searchParams.has('health-return'),false);
  await beginPull();
  await sendActive(0);
  await page.goto(base+'/?health-return=success');
  await banner.getByText('Sağlık 0 kcal gönderdi. Var olan aktif enerji kaydı korundu.',{exact:true}).waitFor();
  assert.equal(await remaining.textContent(),'2.180kcal');
  await sendActive(400);
  await beginPull();
  await page.goto(base+'/?health-return=cancel');
  await banner.getByText('Sağlık eşitlemesi iptal edildi.',{exact:true}).waitFor();
  assert.equal(await remaining.textContent(),'2.180kcal');
  await nav('Analiz').click();
  await page.getByRole('heading',{name:'Günlük kalori (yenen − yakılan)',exact:true}).waitFor();
  const afterSync=await (await page.request.get(base+'/api/docs')).json();
  assert.deepEqual(afterSync.docs.find(doc=>doc.id==='core').data.goals,savedGoals);
  assert.deepEqual(issues,[]);
  console.log('PASS mobile USDA, AI fallback, diet removal, Health sync and calorie balance');
}finally{
  await browser?.close();
  if(server.exitCode===null){const ended=once(server,'exit');server.kill();await ended}
  await rm(dir,{recursive:true,force:true});
}
