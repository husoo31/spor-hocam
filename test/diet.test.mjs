import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import { once } from 'node:events';
import { mkdtemp, rm } from 'node:fs/promises';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import { DatabaseSync } from 'node:sqlite';
import { test } from 'node:test';

test('Diyet API ve ayarları kaldırılırken eski kayıtlar ve ana takip korunur',async()=>{
  const dir=await mkdtemp(join(tmpdir(),'sh-diet-archive-'));
  const base='http://127.0.0.1:18361/api';
  const data={profile:{weight:82,tw:75},goals:{kcal:2410},programs:[{name:'Kişisel plan'}]};
  const doc={days:{'2026-12-08':{meals:[{v:2,kcal:344}]}}};
  let app,cookie='';
  async function launch(){
    app=spawn(process.execPath,['--disable-warning=ExperimentalWarning','server.js'],{
      cwd:new URL('../',import.meta.url),env:{...process.env,PORT:'18361',DATA_DIR:dir,INVITE_CODE:'diet-archive',ALLOW_EPHEMERAL_DATA:'true'},stdio:'ignore',
    });
    for(let i=0;i<80;i++){
      if(await fetch(base+'/health').then(r=>r.ok,()=>false))return;
      await new Promise(resolve=>setTimeout(resolve,50));
    }
    assert.fail('Sunucu başlamadı');
  }
  async function stop(){
    if(app?.exitCode===null){const ended=once(app,'exit');app.kill();await ended}
  }
  async function req(method,path,body,status=200){
    const response=await fetch(base+path,{method,headers:{'X-Requested-With':'spor-hocam','Content-Type':'application/json',Cookie:cookie},
      body:body===undefined?undefined:JSON.stringify(body)});
    const header=response.headers.get('set-cookie');if(header)cookie=header.split(';')[0];
    const json=await response.json();assert.equal(response.status,status,JSON.stringify(json));
    return json;
  }
  try{
    await launch();
    await req('POST','/register',{username:'diet-archive',password:'Test-Archive-2026!',invite:'diet-archive'});
    await req('PUT','/docs/core',{data});
    await req('PUT','/docs/m-2026-12',{data:doc});
    const {user}=await req('GET','/me');
    await stop();
    const file=join(dir,'spor.db');
    const previous=new DatabaseSync(file);
    try{
      previous.exec('CREATE TABLE diet_programs (user_id TEXT NOT NULL, data TEXT NOT NULL); CREATE TABLE diet_checkins (user_id TEXT NOT NULL, data TEXT NOT NULL)');
      previous.prepare('INSERT INTO diet_programs VALUES (?,?)').run(user.id,'{"archivedPlan":true}');
      previous.prepare('INSERT INTO diet_checkins VALUES (?,?)').run(user.id,'{"weight":82}');
    }finally{previous.close()}
    await launch();
    const me=await req('GET','/me');
    assert.equal(me.config.diet,undefined);
    const admin=await req('GET','/admin/overview');
    assert.equal(admin.settings.dietEnabled,undefined);
    await req('GET','/diet',undefined,404);
    await req('POST','/diet/start',{},404);
    const {docs}=await req('GET','/docs');
    assert.deepEqual(docs.find(item=>item.id==='core').data,data);
    assert.deepEqual(docs.find(item=>item.id==='m-2026-12').data,doc);
    const current=new DatabaseSync(file,{readOnly:true});
    try{
      assert.equal(current.prepare('SELECT data FROM diet_programs').get().data,'{"archivedPlan":true}');
      assert.equal(current.prepare('SELECT data FROM diet_checkins').get().data,'{"weight":82}');
      await req('DELETE','/docs');
      assert.equal(current.prepare('SELECT count(*) AS count FROM diet_programs').get().count,0);
      assert.equal(current.prepare('SELECT count(*) AS count FROM diet_checkins').get().count,0);
    }finally{current.close()}
  }finally{
    await stop();
    await rm(dir,{recursive:true,force:true});
  }
});
