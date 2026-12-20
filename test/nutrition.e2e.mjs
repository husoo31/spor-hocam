// Run with node --test test/nutrition.e2e.mjs on a machine with Chromium installed.
import assert from 'node:assert/strict';
import {spawn} from 'node:child_process';
import {once} from 'node:events';
import {mkdtemp, readFile, rm} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {setTimeout as delay} from 'node:timers/promises';
import {test} from 'node:test';

const base='http://127.0.0.1:18339';
async function until(read){
  for(let i=0;i<150;i++){
    const result=await read().catch(()=>null);
    if(result)return result;
    await delay(100);
  }
  assert.fail('Beklenen sonuç zamanında gelmedi: '+read);
}
async function stop(child){
  if(!child?.pid||child.exitCode!==null||child.signalCode!==null)return;
  const ended=once(child,'exit');
  child.kill();
  await ended;
}

test('Chromium: bileşenler, geçmiş düzeltmesi ve yemek fotoğrafında USDA eşlemesi', {timeout:85000}, async()=>{
  const dir=await mkdtemp(join(tmpdir(),'spor-nutrition-browser-'));
  const root=new URL('../',import.meta.url);
  const app=spawn(process.execPath,['--disable-warning=ExperimentalWarning','server.js'],{
    cwd:root,env:{...process.env,PORT:'18339',DATA_DIR:join(dir,'data'),INVITE_CODE:'egg-browser',ALLOW_EPHEMERAL_DATA:'true',TZ:'UTC'},
    stdio:'ignore',
  });
  let chrome,socket,cookie='',id=0;
  try{
    await until(async()=> (await fetch(base+'/api/health')).ok);
    const api=async(method,path,body)=>{
      const response=await fetch(base+'/api'+path,{method,headers:{Cookie:cookie,'X-Requested-With':'spor-hocam','Content-Type':'application/json'},
        body:body===undefined?undefined:JSON.stringify(body)});
      const result=await response.json();
      assert.ok(response.ok,JSON.stringify(result));
      if(response.headers.get('set-cookie'))cookie=response.headers.get('set-cookie').split(';')[0];
      return result;
    };
    await api('POST','/register',{username:'egg-browser',password:'Zx9!kLmQ2pRtV7',invite:'egg-browser'});
    await api('PUT','/docs/core',{data:{profile:{age:34,sex:'f'},goals:{kcal:2100,protein:130}}});
    const date=days=>new Date(Date.now()+days*864e5).toISOString().slice(0,10);
    const today=date(0), yesterday=date(-1), month=d=>'m-'+d.slice(0,7);
    const input='Haşlanmış yumurta (3 sarı + 2 beyaz)';
    const legacy={v:2,name:'Çiğ yumurta (3 sarı + 2 beyaz)',type:'Öğle',g:180,kcal:279,protein:22.68,carbs:1.98,fat:19.08,chol:1173,conf:'orta',basis:'tahmin'};
    const oldRice={v:2,name:'Basmati pirinç (çiğ)',type:'Akşam',g:200,kcal:730,protein:14.2,carbs:156,fat:1.4,conf:'düşük',basis:'tahmin'};
    const oldSalt={v:2,name:'Tuz',type:'Akşam',g:2,sodium:750,conf:'düşük',basis:'tahmin'};
    const previous=date(-2),documents={};
    for(const [d,meals] of [[yesterday,[legacy]],[previous,[oldRice,{...oldRice,g:150,kcal:547.5},oldSalt,{...oldSalt,g:3,sodium:1100},oldSalt]]]){
      (documents[month(d)]||={days:{}}).days[d]={meals};
    }
    for(const [id,data] of Object.entries(documents))await api('PUT','/docs/'+id,{data});
    const readDay=async d=>(await api('GET','/docs')).docs.find(doc=>doc.id===month(d))?.data.days[d];
    const browserDir=join(dir,'chrome');
    chrome=spawn(process.env.CHROMIUM_BIN||'chromium',['--headless','--no-sandbox','--disable-dev-shm-usage',
      '--remote-debugging-port=0','--window-size=412,900','--user-data-dir='+browserDir,'about:blank'],{stdio:'ignore',env:{...process.env,TZ:'UTC'}});
    chrome.on('error',()=>{});
    const port=(await until(()=>readFile(join(browserDir,'DevToolsActivePort'),'utf8'))).split('\n')[0];
    const [tab]=await (await fetch('http://127.0.0.1:'+port+'/json/list')).json();
    socket=new WebSocket(tab.webSocketDebuggerUrl);
    await once(socket,'open');
    const pending=new Map();
    const send=(method,params={})=>new Promise((resolve,reject)=>{
      const request=++id;
      pending.set(request,{resolve,reject});
      socket.send(JSON.stringify({id:request,method,params}));
    });
    socket.addEventListener('message',({data})=>{
      const msg=JSON.parse(data);
      if(msg.method==='Page.javascriptDialogOpening')void send('Page.handleJavaScriptDialog',{accept:true});
      const reply=pending.get(msg.id);
      if(!reply)return;
      pending.delete(msg.id);
      if(msg.error)reply.reject(new Error(msg.error.message));
      else reply.resolve(msg.result);
    });
    const js=async expression=>{
      const {result,exceptionDetails}=await send('Runtime.evaluate',{expression,returnByValue:true,awaitPromise:true});
      if(exceptionDetails)throw new Error(result.description);
      return result.value;
    };
    const value=selector=>js(`document.querySelector(${JSON.stringify(selector)})?.value`);
    const click=selector=>js(`document.querySelector(${JSON.stringify(selector)})?.click()`);
    const ready=()=>until(()=>js('!!document.querySelector(\'[data-i="food"]\')'));
    const fill=text=>js(`{const el=document.querySelector('[data-i="food"]');el.value=${JSON.stringify(text)};el.dispatchEvent(new Event('input',{bubbles:true}));}`);
    async function reload(){
      const loaded=new Promise(resolve=>{
        const listener=({data})=>{
          if(JSON.parse(data).method!=='Page.loadEventFired')return;
          socket.removeEventListener('message',listener);
          resolve();
        };
        socket.addEventListener('message',listener);
      });
      await send('Page.reload');
      await loaded;
      await ready();
    }
    await send('Page.enable');
    await send('Page.addScriptToEvaluateOnNewDocument',{source:`
      Object.defineProperty(navigator,'mediaDevices',{value:undefined});
      const fetchOriginal=window.fetch.bind(window);
      window.fetch=(url,options)=>{
        if(url==='/api/lookup'&&JSON.parse(options.body).direct)return Promise.resolve(Response.json({results:[]}));
        if(url==='/api/ai'){
          const {prompt}=JSON.parse(options.body);
          if(!prompt.includes('haşlanmış yumurta sarısı')||!prompt.includes('haşlanmış yumurta akı'))throw new Error('Yumurta parçalarının ayrı gönderilmesi gerekiyor.');
          return Promise.resolve(Response.json({json:{items:[
            {name:'Haşlanmış yumurta sarısı',g:51,basis:'tahmin',per100:{kcal:360,protein:16.7,carbs:0,fat:32.6,chol:1175}},
            {name:'Haşlanmış yumurta akı',g:66,basis:'tahmin',per100:{kcal:52,protein:13,carbs:0,fat:0,chol:0}}
          ]}}));
        }
        return fetchOriginal(url,options);
      };
    `});
    const equals=cookie.indexOf('=');
    await send('Network.setCookie',{url:base,name:cookie.slice(0,equals),value:cookie.slice(equals+1)});
    await send('Page.navigate',{url:base});
    await ready();
    await fill(input);
    await click('[data-a="analyze"]');
    await until(()=>value('#pg1'));
    assert.deepEqual(await Promise.all([value('#pg0'),value('#pg1')]),['51','66']);
    assert.match(await js("document.querySelector('.pv').innerText"),/güven: düşük · tahmin/);
    await click('[data-a="padd"]');
    const saved=await until(async()=> (await readDay(today))?.meals?.length===2 && (await readDay(today)).meals);
    assert.deepEqual(saved.map(item=>[item.foodId,item.chol]),[[undefined,599.25],[undefined,undefined]]);
    await click('[data-a="gtog"][data-g="0"][aria-expanded="false"]');
    await until(()=>js("document.body.innerText.includes('599 mg')"));
    assert.equal(await js("document.body.innerText.includes('300 mg')"),false);
    await click('[data-a="gtog"][data-g="1"]');
    await until(()=>js("document.body.innerText.includes('Krom')&&document.body.innerText.includes('Veri yok')"));
    await click('[data-a="day"][data-n="-1"]');
    assert.doesNotMatch(await js("document.body.innerText"),/Güven orta|gerekçesi saklanmamış/);
    await click('[data-a="medit"][data-ix="0"]');
    await click('[data-a="mreference"][data-ix="0"]');
    await until(async()=> (await readDay(yesterday))?.nutritionCorrections?.length===1);
    const corrected=await readDay(yesterday);
    assert.deepEqual(corrected.nutritionCorrections[0].original,legacy);
    assert.deepEqual(corrected.meals.map(item=>item.g),[51,66]);
    await reload();
    await click('[data-a="day"][data-n="-1"]');
    await click('[data-a="mrestore"][data-ix="0"]');
    await until(async()=> (await readDay(yesterday))?.meals[0].kcal===279);
    assert.deepEqual((await readDay(yesterday)).meals,[legacy]);
    assert.deepEqual((await readDay(today)).meals,saved);

    await click('[data-a="day"][data-n="1"]');
    await js(`{
      const fetchReal=window.fetch.bind(window);
      window.foodAiPrompts=[];
      window.fetch=(url,options)=>{
        if(url!=='/api/ai')return fetchReal(url,options);
        const {prompt}=JSON.parse(options.body);
        window.foodAiPrompts.push(prompt);
        const beef={name:'az yağlı çiğ kıyma',g:300,basis:'tahmin',per100:{kcal:190,protein:18,carbs:0,fat:13}};
        const other={name:'menemen',g:150,basis:'tahmin',per100:{kcal:100,protein:5,carbs:2,fat:8}};
        return Promise.resolve(Response.json({json:{items:prompt.startsWith('Sen bağımsız')?[other]:[beef,other]}}));
      };
    }`);
    await fill('500 gr az yağlı çiğ kıyma');
    await click('[data-a="analyze"]');
    await until(()=>js(`document.querySelector('.pv')?.innerText.includes('güven: yüksek · USDA')`));
    assert.equal(await value('#pg0'),'500');
    assert.equal(await js("document.querySelector('#pvs-0').innerText.split(' kcal')[0]"),'880');
    await click('[data-a="pcancel"]');

    await js(`(async()=>{
      const blob=await (await fetch('/icon-192.png')).blob();
      const input=document.querySelector('[data-i="fimg"][data-kind="meal"]');
      const files=new DataTransfer();
      files.items.add(new File([blob],'meal.png',{type:blob.type}));
      input.files=files.files;
      input.dispatchEvent(new Event('change',{bubbles:true}));
    })()`);
    await until(()=>js(`!!document.querySelector('img[alt="Yemek fotoğrafı 1"]')`));
    await fill('500gr. dana kıyması, az yağlı, çiğ');
    await click('[data-a="analyze"]');
    await until(()=>js(`document.querySelector('.pv')?.innerText.includes('güven: yüksek · USDA')`));
    assert.equal(await js('window.foodAiPrompts.length'),0);
    assert.equal(await value('#pg0'),'500');
    assert.equal(await js("document.querySelector('#pvs-0').innerText.split(' kcal')[0]"),'880');
    await click('[data-a="pcancel"]');

    await fill('500 gr az yağlı çiğ kıyma ve 150 g menemen');
    await click('[data-a="analyze"]');
    await until(()=>value('#pg1'));
    assert.deepEqual(await Promise.all([value('#pg0'),value('#pg1')]),['500','150']);
    assert.equal(await js(`document.querySelector('.pv').innerText.includes('güven: yüksek · USDA')`),true);
    assert.equal(await js("document.querySelector('#pvs-0').innerText.split(' kcal')[0]"),'880');
    const estimateText=await js("document.querySelectorAll('.pv')[1].innerText");
    assert.match(estimateText,/güven: düşük · fotoğraf/);
    assert.match(estimateText,/Besin veya miktar fotoğraftan tahmin edildi/);
    assert.equal(await js(`window.foodAiPrompts[1]?.split('Asistanın JSON').at(-1).includes('kıyma')`),false);
    await click('[data-a="padd"]');
    const beef=await until(async()=> (await readDay(today))?.meals?.find(item=>item.foodId==='usda:174030:sr2018-v2'));
    assert.deepEqual([beef.g,beef.kcal,beef.basis],[500,880,'USDA']);
    const menemen=(await readDay(today)).meals.find(item=>item.name==='menemen');
    assert.equal(menemen.confidenceReason,'Besin veya miktar fotoğraftan tahmin edildi.');
    assert.doesNotMatch(await js("document.body.innerText"),/güven:? düşük|Besin veya miktar fotoğraftan tahmin edildi/i);

    const aiCalls=await js('window.foodAiPrompts.length');
    await fill('3 yumurta beyazı 100 gram çiğ pirinç 500 gram çiğ tavuk');
    await click('[data-a="analyze"]');
    await until(()=>value('#pg2'));
    assert.deepEqual(await Promise.all([value('#pg0'),value('#pg1'),value('#pg2')]),['99','100','500']);
    assert.equal(await js('window.foodAiPrompts.length'),aiCalls);
    assert.match(await js("document.querySelector('#pvt').innerText"),/1011 kcal/);
    await click('[data-a="pcancel"]');
    await fill('180–200 g yumurta, 100 g çiğ patates');
    await click('[data-a="analyze"]');
    await until(()=>value('#pg0'));
    assert.equal(await value('#pg0'),'100');
    assert.match(await js("document.body.innerText"),/180–200 g yumurta.*birden fazla miktar/);
    assert.equal(await js('window.foodAiPrompts.length'),aiCalls);

    await click('[data-a="pcancel"]');
    await fill('160 gram kaymaksız yoğurt');
    await click('[data-a="analyze"]');
    await until(()=>value('#pg0'));
    assert.equal(await value('#pg0'),'160');
    const yogurtSource=await js("document.querySelector('.pv').innerText");
    assert.match(yogurtSource,/güven: orta · USDA/);
    assert.match(yogurtSource,/Yağ oranı belirtilmediği için/);
    assert.match(yogurtSource,/Yogurt, plain, low fat/);
    assert.equal(await js(`!!document.querySelector('.pv [data-a="palt"]')`),false);
    assert.equal(await js('window.foodAiPrompts.length'),aiCalls);
    await click('[data-a="padd"]');
    const yogurt=await until(async()=> (await readDay(today))?.meals?.find(item=>item.foodId==='usda:170886:sr2018-v2'));
    assert.equal(yogurt.g,160);
    assert.equal(yogurt.basis,'USDA');
    assert.match(yogurt.confidenceReason,/Yağ oranı belirtilmediği için/);
    assert.ok(Math.abs(yogurt.kcal-100.8)<.00001);

    const shortcuts=await js(`Array.from(document.querySelectorAll('[data-a="qadd"]'),button=>button.innerText)`);
    assert.equal(shortcuts.filter(text=>text.startsWith('Tuz')).length,1);
    assert.equal(shortcuts.filter(text=>text.startsWith('Basmati pirinç')).length,1);
    await js(`Array.from(document.querySelectorAll('[data-a="qadd"]')).find(button=>button.innerText.startsWith('Basmati pirinç')).click()`);
    const rice=await until(async()=> (await readDay(today))?.meals?.find(item=>item.foodId==='usda:450905:fdc-v2'));
    assert.deepEqual([rice.g,rice.kcal,rice.basis],[150,534,'USDA']);
    assert.deepEqual((await readDay(previous)).meals,documents[month(previous)].days[previous].meals);

    const existing=(await readDay(today)).meals.length;
    await js(`{const field=document.querySelector('[data-i="mealtype"]');field.value='Akşam';field.dispatchEvent(new Event('input',{bubbles:true}));}`);
    await fill('15 g zeytin yağı 200 g basmati pirinç (çiğ) 600 g tavuk göğsü (pişmiş) 90 g yumurta beyazı 2 g tuz');
    await click('[data-a="analyze"]');
    await until(()=>value('#pg4'));
    assert.deepEqual(await Promise.all(Array.from({length:5},(_,i)=>value('#pg'+i))),['15','200','600','90','2']);
    assert.equal(await js('window.foodAiPrompts.length'),aiCalls);
    const riceSource=await js("document.querySelectorAll('.pv')[1].innerText");
    assert.match(riceSource,/712 kcal/);
    assert.match(riceSource,/güven: yüksek · USDA/);
    assert.match(riceSource,/Tilda kuru basmati etiketi/);
    assert.doesNotMatch(riceSource,/Referans değerini kullan/);
    const chickenSource=await js("document.querySelectorAll('.pv')[2].innerText");
    assert.match(chickenSource,/güven: orta · USDA/);
    assert.match(chickenSource,/Pişirme yöntemi belirtilmediği için/);
    assert.match(chickenSource,/derisiz fırın tavuk göğsü referansı/);
    await click('[data-a="padd"]');
    await until(async()=> (await readDay(today)).meals.length===existing+5);
    const dinner=(await readDay(today)).meals.slice(existing);
    assert.deepEqual(dinner.map(item=>Number(item.kcal.toFixed(2))),[132.6,712,990,46.8,0]);
    assert.deepEqual(dinner.map(item=>item.type),Array(5).fill('Akşam'));
    assert.ok(dinner.every(item=>item.foodId));
    assert.match(dinner[2].note,/derisiz fırın tavuk göğsü referansı/);
    assert.equal(dinner[4].sodium,775.16);

    await click('[data-a="medit"][data-ix="'+(existing+2)+'"]');
    const chickenEdit=await js("document.querySelector('[data-f=mupdate]').innerText");
    assert.match(chickenEdit,/USDA/);
    assert.doesNotMatch(chickenEdit,/Pişirme yöntemi belirtilmediği için/);
    await click('[data-a="medit"][data-ix="'+(existing+1)+'"]');
    await js(`{const form=document.querySelector('[data-f="mupdate"]');form.elements.g.value='300';form.requestSubmit();}`);
    await until(async()=> (await readDay(today)).meals[existing+1].kcal===1068);

    await click('[data-a="mdel"][data-ix="'+(existing+4)+'"]');
    await until(async()=> (await readDay(today)).meals.length===existing+4);
    await click('[data-a="mundo"]');
    await until(async()=> (await readDay(today)).meals.length===existing+5);
    await fill('200 g pişmiş basmati pirinç');
    await click('[data-a="analyze"]');
    await until(()=>value('#pg0'));
    assert.match(await js("document.querySelector('#pvs-0').innerText"),/^296 kcal/);
    assert.match(await js("document.querySelector('.pv').innerText"),/suda pişirilmiş basmati/);
    assert.equal(await js('window.foodAiPrompts.length'),aiCalls);
    await click('[data-a="pcancel"]');
    await reload();
    assert.deepEqual((await readDay(today)).meals.slice(existing).map(item=>[item.g,Number(item.kcal.toFixed(2))]),
      [[15,132.6],[300,1068],[600,990],[90,46.8],[2,0]]);
    assert.match(await js("document.body.innerText"),/1068/);
    assert.doesNotMatch(await js("document.body.innerText"),/güven:? (orta|düşük)|Pişirme yöntemi belirtilmediği için/i);

    await fill('300 g fırında tavuk göğsü');
    await click('[data-a="analyze"]');
    await until(()=>value('#pg0'));
    assert.match(await js("document.querySelector('.pv').innerText"),/güven: yüksek · USDA/);
    assert.match(await js("document.querySelector('#pvs-0').innerText"),/^495 kcal/);
  }finally{
    socket?.close();
    await stop(chrome);
    await stop(app);
    await rm(dir,{recursive:true,force:true});
  }
});
