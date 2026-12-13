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

test('Chromium: bileşenler, günlük analiz ve kalıcı geçmiş düzeltmesi', {timeout:65000}, async()=>{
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
    const legacy={v:2,name:input,type:'Öğle',g:180,kcal:279,protein:22.68,carbs:1.98,fat:19.08,chol:1173};
    await api('PUT','/docs/'+month(yesterday),{data:{days:{[yesterday]:{meals:[legacy]}}}});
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
      const {result,exceptionDetails}=await send('Runtime.evaluate',{expression,returnByValue:true});
      if(exceptionDetails)throw new Error(result.description);
      return result.value;
    };
    const value=selector=>js(`document.querySelector(${JSON.stringify(selector)})?.value`);
    const click=selector=>js(`document.querySelector(${JSON.stringify(selector)})?.click()`);
    const ready=()=>until(()=>js('!!document.querySelector(\'[data-i="food"]\')'));
    await send('Page.enable');
    const equals=cookie.indexOf('=');
    await send('Network.setCookie',{url:base,name:cookie.slice(0,equals),value:cookie.slice(equals+1)});
    await send('Page.navigate',{url:base});
    await ready();
    await js(`{const el=document.querySelector('[data-i="food"]');el.value=${JSON.stringify(input)};el.dispatchEvent(new Event('input',{bubbles:true}));}`);
    await click('[data-a="analyze"]');
    await until(()=>value('#pg1'));
    assert.deepEqual(await Promise.all([value('#pg0'),value('#pg1')]),['51','66']);
    await click('[data-a="padd"]');
    const saved=await until(async()=> (await readDay(today))?.meals?.length===2 && (await readDay(today)).meals);
    assert.deepEqual(saved.map(item=>[item.foodId,item.chol]),[['cofid:12-942:2021',599.25],['cofid:12-941:2021',0]]);
    await click('[data-a="gtog"][data-g="0"][aria-expanded="false"]');
    await until(()=>js("document.body.innerText.includes('599 mg')"));
    assert.equal(await js("document.body.innerText.includes('300 mg')"),false);
    await click('[data-a="gtog"][data-g="1"]');
    await until(()=>js("document.body.innerText.includes('Krom')&&document.body.innerText.includes('Veri yok')"));
    await click('[data-a="day"][data-n="-1"]');
    await click('[data-a="medit"][data-ix="0"]');
    await click('[data-a="mreference"][data-ix="0"]');
    await until(async()=> (await readDay(yesterday))?.nutritionCorrections?.length===1);
    const corrected=await readDay(yesterday);
    assert.deepEqual(corrected.nutritionCorrections[0].original,legacy);
    assert.deepEqual(corrected.meals.map(item=>item.g),[51,66]);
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
    await click('[data-a="day"][data-n="-1"]');
    await click('[data-a="mrestore"][data-ix="0"]');
    await until(async()=> (await readDay(yesterday))?.meals[0].kcal===279);
    assert.deepEqual((await readDay(yesterday)).meals,[legacy]);
    assert.deepEqual((await readDay(today)).meals,saved);
  }finally{
    socket?.close();
    await stop(chrome);
    await stop(app);
    await rm(dir,{recursive:true,force:true});
  }
});
