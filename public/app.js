
import { MACROS, applyMealNutrition, calorieBalance, carbsForEnergy, energyCheck, nutrientValues, nutritionCoverage, nutritionEvidence, plausibleProfile, portionNutrition, quantity, roundNutrition, scaleNutrition, sumNutrition, supplementNutrition, usesSeparateActivity } from './nutrition.js';
import { intakeReferences, intakeUpperLimits } from './nutrition-reference.js';
import { dietFoodPreview, dietView } from './diet-view.js';
/* ---------- yardımcılar ---------- */
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pad=n=>String(n).padStart(2,'0');
const ymd=d=>d.getFullYear()+'-'+pad(d.getMonth()+1)+'-'+pad(d.getDate());
const parseD=s=>{const [y,m,d]=s.split('-').map(Number);return new Date(y,m-1,d)};
const addDays=(s,n)=>{const d=parseD(s);d.setDate(d.getDate()+n);return ymd(d)};
const num=v=>{const n=parseFloat(String(v??'').replace(',','.'));return isFinite(n)?n:0};
const r0=n=>roundNutrition(n);
const r1=n=>roundNutrition(n,1);
const r2=n=>roundNutrition(n,2);
const f1=n=>{n=num(n);return n>=100?String(r0(n)):String(r2(n)).replace('.',',')};
const clone=o=>JSON.parse(JSON.stringify(o));
const TODAY=ymd(new Date());
const dlabel=s=>s===TODAY?'Bugün':s===addDays(TODAY,-1)?'Dün':parseD(s).toLocaleDateString('tr-TR',{day:'numeric',month:'long',weekday:'long'});
const dfull=s=>parseD(s).toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric',weekday:'long'});
const dshort=s=>{const d=parseD(s);return d.getDate()+'/'+(d.getMonth()+1)};
const dmid=s=>parseD(s).toLocaleDateString('tr-TR',{day:'numeric',month:'short',weekday:'short'});
const mlabel=k=>{const [y,m]=k.split('-').map(Number);return new Date(y,m-1,1).toLocaleDateString('tr-TR',{month:'long',year:'numeric'})};
const WD=['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'];

/* ---------- besin tablosu: anahtar, ad, birim ---------- */
const N=[
 ['kcal','Kalori','kcal'],['protein','Protein','g'],['carbs','Karbonhidrat','g'],['fat','Yağ','g'],['sat','Doymuş yağ','g'],['mono','Tekli doymamış yağ','g'],['poly','Çoklu doymamış yağ','g'],['omega3','Omega-3 toplamı','g'],['omega6','Omega-6 toplamı','g'],['ala','ALA (Omega-3)','g'],['la','Linoleik asit (Omega-6)','g'],['sugar','Şeker (toplam)','g'],['fiber','Lif','g'],['chol','Besin kolesterolü','mg'],
 ['sodium','Sodyum','mg'],['potassium','Potasyum','mg'],['calcium','Kalsiyum','mg'],['phosphorus','Fosfor','mg'],['iron','Demir','mg'],['magnesium','Magnezyum','mg'],['zinc','Çinko','mg'],['copper','Bakır','mg'],['manganese','Manganez','mg'],['selenium','Selenyum','mcg'],['iodine','İyot','mcg'],['chromium','Krom','mcg'],['molybdenum','Molibden','mcg'],['chloride','Klorür','mg'],['fluoride','Florür','mg'],
 ['vitA','A vitamini (RAE)','mcg'],['retinol','Retinol','mcg'],['vitC','C vitamini','mg'],['vitD','D vitamini','mcg'],['vitE','E vitamini (alfa-tokoferol)','mg'],['syntheticVitE','Sentetik E vitamini','mg'],['vitK','K vitamini','mcg'],['b1','B1 (tiamin)','mg'],['b2','B2 (riboflavin)','mg'],['b3','B3 (niasin)','mg'],['niacinEquivalent','Niasin eşdeğeri','mg'],['addedNiacin','Eklenmiş niasin','mg'],['b5','B5 (pantotenik asit)','mg'],['b6','B6 vitamini','mg'],['b7','B7 (biyotin)','mcg'],['b12','B12 vitamini','mcg'],['folate','Folat (DFE)','mcg'],['folicAcid','Eklenmiş folik asit','mcg'],['choline','Kolin','mg']
];
const NK=N.map(x=>x[0]);
const LB=Object.fromEntries(N.map(x=>[x[0],[x[1],x[2]]]));
const KEYDOC=N.map(x=>`${x[0]} (${x[1]}, ${x[2]})`).join('; ');
const GROUPS=[
 ['Lif, şeker ve yağ asitleri',['fiber','sugar','sat','mono','poly','omega3','ala','omega6','la','chol']],
 ['Mineraller',['sodium','potassium','calcium','phosphorus','iron','magnesium','zinc','copper','manganese','selenium','iodine','chromium','molybdenum','chloride','fluoride']],
 ['Vitaminler',['vitA','vitC','vitD','vitE','vitK','b1','b2','b3','niacinEquivalent','b5','b6','b7','b12','folate','choline']]
];
/* Tek porsiyon/doz için olağandışı üst sınırlar (birim hatası yakalamak için) */
const PLAUS={kcal:3000,protein:200,carbs:400,fat:200,sat:80,mono:100,poly:100,omega3:20,sugar:300,fiber:80,chol:2000,sodium:8000,potassium:6000,calcium:3000,phosphorus:3000,iron:200,magnesium:1500,zinc:200,copper:20,manganese:30,selenium:1000,iodine:2000,chromium:2000,molybdenum:1000,vitA:15000,vitC:6000,vitD:500,vitE:1500,vitK:5000,b1:300,b2:300,b3:1500,b5:2000,b6:500,b7:10000,b12:20000,folate:5000,choline:3000};

/* ---------- doğrulama / düzeltme ---------- */
function clean(raw,label){
  const n=nutrientValues(raw),flags=[];
  if(!label)for(const key of NK)if(!MACROS.includes(key)&&n[key]===0)delete n[key];
  const energy=energyCheck(n);
  if(energy?.flagged)flags.push('Kalori ve makrolar arasında fark var. Etiketteki değerleri kontrol et.');
  Object.keys(n).forEach(k=>{if(PLAUS[k]&&n[k]>PLAUS[k])flags.push(`${LB[k][0]} ${f1(n[k])} ${LB[k][1]} olağandışı yüksek; birimi (IU/mcg/mg) kontrol et.`)});
  return {n,flags};
}

/* ---------- durum ---------- */
const defaultS=()=>({profile:{sex:'m',age:'',height:'',weight:'',act:'1.55',goal:'cut'},goals:{kcal:0,protein:0,carbs:0,fat:0,tdee:0,bmr:0,water:0},supps:[],lib:[],prefs:{precise:true},programs:[],active:null,plan:{days:{}},months:{}});
let S=defaultS();
const chatDefault=()=>({sessions:[],sid:null,title:'',msgs:[],imgs:[],busy:false,err:'',draft:'',open:false,loading:false,loadingMsgs:false,booted:false,rec:false});
const hr=new Date().getHours();
const dietDefault=()=>({snapshot:null,error:'',loading:false,busy:false,readVersion:0,step:null,draft:null,preview:null,checkDraft:null,foodQuery:'',foodResults:null,foodDraft:null,offset:0,historyId:null});
let V={diet:dietDefault(),sys:{open:false,busy:false,data:null,err:''},tab:'today',date:TODAY,food:'',mealType:hr<11?'Kahvaltı':hr<16?'Öğle':hr<21?'Akşam':'Atıştırmalık',preview:null,pnotes:[],busy:false,busyMsg:'',err:'',edit:null,undo:null,
  fimgs:[],simgs:[],cap:null,og:{0:true},
  coach:'',coachBusy:false,range:14,
  chat:chatDefault(),
  stext:'',sbusy:false,serr:'',spreview:null,snotes:[],sedit:null,sf:{},hm:'',hmore:false,save:'',saveAt:'',
  st:'profile',smsg:null,newCode:null,am:'login',au:'',aerr:'',abusy:false,pending:null,
  bc:{open:false,code:'',busy:false,err:''},fs:{open:false,q:'',res:null,info:null,err:'',busy:false,online:false},manualFood:false,
  adm:{sub:'users',data:null,log:null,uid:null,ud:null,uTab:'day',date:addDays(TODAY,-1),temp:null,newInvite:null},accessLog:null};

/* ---------- depolama: veritabanı (db, parçalı) + cihaz yedeği ---------- */
let col=null,dbErr=false,LSKEY='spor-hocam';
/* yakılan kalori (Apple Sağlık / elle): sunucuda ayrı bir kayıtta; HB = { 'YYYY-MM-DD': {kcal, steps?, src} } */
let HB={},HS={enabled:false,last:null};
/* uyku (Apple Sağlık): SL = { 'YYYY-MM-DD' (uyanılan gün): {bed,asleepAt,wake,out,asleep,inBed,deep,core,rem,unspec,awake,nap,stages,segs} }, SLM = {last,info} */
let SL={},SLM={last:null,info:null};
const burnOf=d=>num((HB[d]||{}).kcal);
const cacheBurn=()=>{try{localStorage.setItem(LSKEY+':burn',JSON.stringify({HB,HS,SL,SLM}))}catch(e){}};
let burnLoadId=0;
async function loadBurn(){
  const id=++burnLoadId,user=AUTH.cur,key=LSKEY;
  try{
    const [j,s]=await Promise.all([api('/burn'),api('/sleep').catch(()=>null)]);
    if(id!==burnLoadId||user!==AUTH.cur)return false;
    HB=j.days||{};HS=j.sync||{enabled:false,last:null};
    if(s){SL=s.days||{};SLM={last:s.last||null,info:s.info||null}}
    cacheBurn();
    return true;
  }catch(e){
    if(id!==burnLoadId||user!==AUTH.cur)return false;
    try{const c=JSON.parse(localStorage.getItem(key+':burn')||'null');if(c){HB=c.HB||{};HS=c.HS||HS;SL=c.SL||{};SLM=c.SLM||SLM}}catch(x){}
    return false;
  }
}
/* "Sağlık'tan çek" düğmesi: iPhone'daki Kısayollar uygulamasındaki bu adlı kısayolu çalıştırır; kısayol Sağlık'tan okuyup sunucuya gönderir */
const SC_NAME='Spor Hocam Saglik';
const isIOS=()=>/iPhone|iPad|iPod/.test(navigator.userAgent)||(navigator.platform==='MacIntel'&&navigator.maxTouchPoints>1);
let healthPull=null,healthMessage='',healthRetry=null,burnRefreshTask=null;
function setHealthPull(pull){
  clearTimeout(healthRetry);
  healthPull=pull;
  try{
    if(pull)localStorage.setItem(LSKEY+':health-pull',JSON.stringify(pull));
    else localStorage.removeItem(LSKEY+':health-pull');
  }catch(e){}
}
function restoreHealthPull(){
  const url=new URL(location.href),callback=url.searchParams.get('health-return');
  if(callback){
    for(const key of ['health-return','result','errorMessage','errorCode'])url.searchParams.delete(key);
    history.replaceState(history.state,'',url);
  }
  let pull;
  try{pull=JSON.parse(localStorage.getItem(LSKEY+':health-pull')||'null')}catch(e){}
  if(callback==='cancel'||callback==='error'){
    setHealthPull(null);
    healthMessage=callback==='cancel'?'Sağlık eşitlemesi iptal edildi.':'Sağlık kısayolu çalışmadı. Kısayolun adını ve Sağlık izinlerini kontrol et.';
  }else if(pull&&Date.now()-pull.started<600000){
    healthPull=pull;
    void burnRefresh();
  }
}
function burnRefresh(){
  if(!AUTH.cur||!col||document.hidden)return Promise.resolve(false);
  if(burnRefreshTask)return burnRefreshTask;
  clearTimeout(healthRetry);
  const user=AUTH.cur,before=JSON.stringify([HB,HS,SL,SLM]);
  burnRefreshTask=loadBurn().then(ok=>{
    if(user!==AUTH.cur)return false;
    const changed=ok&&JSON.stringify([HB,HS,SL,SLM])!==before;
    let message='';
    if(healthPull){
      const receipt=HS.receipt;
      const saved=ok&&HS.last&&HS.last!==healthPull.last;
      if(saved){
        const date=Object.keys(HB).find(d=>HB[d]?.ts===HS.last)||receipt?.date;
        message=date?`${dlabel(date)} için ${r0(burnOf(date))} kcal aktif enerji alındı.`:'Aktif enerji kaydı güncellendi.';
      }else if(ok&&receipt&&receipt.at!==healthPull.receipt){
        message=receipt.result==='skipped_zero'
          ?HB[receipt.date]?'Sağlık 0 kcal gönderdi. Var olan aktif enerji kaydı korundu.':'Sağlık 0 kcal gönderdi. Kısayoldaki Aktif Enerji adımını kontrol et.'
          :'Uyku verisi geldi. Kısayol aktif enerji göndermedi.';
      }else if(Date.now()-healthPull.started>=60000){
        message=ok?'Kısayoldan aktif enerji gelmedi. Kısayollar’daki Aktif Enerji adımını kontrol et.'
          :'Sağlık kayıtları sunucudan okunamadı. Bağlantını kontrol et.';
      }
      if(message){setHealthPull(null);healthMessage=message}
      else healthRetry=setTimeout(burnRefresh,2000);
    }
    if((changed||message)&&!V.burnEdit)render();
    if(message)toast(message,true);
    return ok;
  }).finally(()=>{burnRefreshTask=null});
  return burnRefreshTask;
}
const chunkN={};
function coreObj(){
  const o={profile:S.profile,goals:S.goals,supps:S.supps,lib:S.lib,prefs:S.prefs,programs:S.programs,active:S.active};
  if(S.program!==undefined)o.program=S.program;
  return o;
}
function applyData(o){
  if(!o||typeof o!=='object')return;
  S.profile={...S.profile,...(o.profile||{})};
  S.goals={...S.goals,...(o.goals||{})};
  S.supps=Array.isArray(o.supps)?o.supps:S.supps||[];
  S.lib=Array.isArray(o.lib)?o.lib:S.lib||[];
  S.prefs={...S.prefs,...(o.prefs||{})};
  S.programs=o.programs||S.programs||[];
  S.active=o.active??S.active;
  if(o.program!==undefined)S.program=o.program;
  if(o.plan&&o.plan.days&&typeof o.plan.days==='object')S.plan=o.plan; // antrenman programı (eski 'program/programs' alanlarından ayrı)
  if(o.months&&typeof o.months==='object')S.months=o.months;
}
async function load(){
  let local=null,pend=[];
  try{const raw=localStorage.getItem(LSKEY);if(raw)local=JSON.parse(raw)}catch(e){}
  try{pend=JSON.parse(localStorage.getItem(LSKEY+':dirty')||'[]')}catch(e){}
  let dbHas=false;
  if(col){
    try{
      const snap=await col.get();
      dbHas=!snap.empty;
      snap.docs.forEach(doc=>{
        const id=doc.id,data=clone(doc.data()||{});
        if(id==='core')applyData(data);
        else if(id==='plan'){if(data&&data.days&&typeof data.days==='object')S.plan=data}
        else if(id.startsWith('m-')){
          const [key,part]=id.slice(2).split('.');
          const m=S.months[key]||(S.months[key]={days:{},workouts:{}});
          m.days=Object.assign(m.days||{},data.days||{});
          if(data.workouts)m.workouts=Object.assign(m.workouts||{},data.workouts);
          chunkN[key]=Math.max(chunkN[key]||0,part?+part:1);
        }
      });
    }catch(e){dbErr=true}
  }
  if(local&&(!col||dbErr||!dbHas)){
    applyData(local);
    if(col&&!dbErr){persist('core');Object.keys(S.months).forEach(k=>persist(k));if(Object.keys((S.plan||{}).days||{}).length)persist('plan')}
  }else if(local&&pend.length){
    pend.forEach(k=>{
      if(k==='core')applyData({profile:local.profile,goals:local.goals,supps:local.supps,lib:local.lib,prefs:local.prefs,programs:local.programs,active:local.active});
      else if(k==='plan'){if(local.plan&&local.plan.days)S.plan=local.plan}
      else if(local.months&&local.months[k])S.months[k]=local.months[k];
      persist(k);
    });
  }
  V.save=col&&!dbErr?'cloud':'local';
}
const dirty=new Set();let pt=null;
function mirror(){try{localStorage.setItem(LSKEY,JSON.stringify(S))}catch(e){}}
function storeDirty(){try{localStorage.setItem(LSKEY+':dirty',JSON.stringify([...dirty]))}catch(e){}}
function setStatus(st){
  V.save=st;if(st==='saved'||st==='cloud')V.saveAt=pad(new Date().getHours())+':'+pad(new Date().getMinutes());
  const el=document.getElementById('sv');if(el)el.innerHTML=statusHtml();
  const e2=document.getElementById('sv2');if(e2)e2.innerHTML=statusHtml();
}
function statusHtml(){
  const s=V.save;
  if(s==='saving')return 'Kaydediliyor…';
  if(s==='error')return '<span style="color:var(--bad)">Buluta kaydedilemedi, cihazda tutuluyor. Tekrar deneniyor…</span>';
  if(s==='local')return '💾 Bu cihazda saklanıyor';
  return '☁ Kaydedildi'+(V.saveAt?' · '+V.saveAt:'');
}
function persist(key){
  if(!AUTH.cur)return;
  try{
    dirty.add(key);mirror();storeDirty();
    if(window.pushSyncSoon)pushSyncSoon(); // bildirim sunucusu açıksa hatırlatma ayarı/bugünkü durum eşitlenir
    if(col&&!dbErr){setStatus('saving');clearTimeout(pt);pt=setTimeout(flush,500)}
  }catch(e){console.error(e)}
}
async function writeMonth(k){
  const m=S.months[k];if(!m)return;
  const days=Object.keys(m.days||{}).sort(),chunks=[];
  let cur={},size=0;
  days.forEach(d=>{const len=JSON.stringify(m.days[d]).length;if(size+len>110000&&Object.keys(cur).length){chunks.push(cur);cur={};size=0}cur[d]=m.days[d];size+=len});
  chunks.push(cur);
  for(let i=0;i<chunks.length;i++){
    const body={days:chunks[i]};if(i===0)body.workouts=m.workouts||{};
    await col.doc(i===0?'m-'+k:`m-${k}.${i+1}`).set(body);
  }
  for(let i=chunks.length;i<(chunkN[k]||0);i++){try{await col.doc(`m-${k}.${i+1}`).delete()}catch(e){}}
  chunkN[k]=chunks.length;
}
let flushing=false,again=false;
async function flush(){
  if(!col||dbErr||!dirty.size)return;
  if(flushing){again=true;return}
  flushing=true;
  const keys=[...dirty];dirty.clear();
  try{
    for(const k of keys){
      if(k==='core')await col.doc('core').set(coreObj());
      else if(k==='plan')await col.doc('plan').set(S.plan);
      else await writeMonth(k);
    }
    storeDirty();setStatus('saved');
  }catch(e){
    console.error(e);keys.forEach(k=>dirty.add(k));storeDirty();setStatus('error');
    clearTimeout(pt);pt=setTimeout(flush,6000);
  }
  flushing=false;
  if(again){again=false;if(dirty.size){clearTimeout(pt);pt=setTimeout(flush,200)}}
}
addEventListener('pagehide',()=>{clearTimeout(pt);flush()});
document.addEventListener('visibilitychange',()=>{
  if(document.visibilityState==='hidden'){clearTimeout(pt);flush()}
  else void burnRefresh();
});
addEventListener('focus',()=>void burnRefresh());
addEventListener('pageshow',event=>{if(event.persisted)void burnRefresh()});

const mon=d=>{const k=d.slice(0,7);const m=S.months[k]??(S.months[k]={});m.days=m.days||{};m.workouts=m.workouts||{};return m};
const getDay=d=>{const m=mon(d);const x=m.days[d]??(m.days[d]={});if(!Array.isArray(x.meals))x.meals=[];return x};
const getDayRO=d=>(S.months[d.slice(0,7)]?.days||{})[d]||{meals:[]};
const save=d=>persist(d.slice(0,7));
const hasData=d=>{const x=getDayRO(d);return (x.meals||[]).length>0||(x.water||[]).length>0||!!x.weight||Object.keys(x.sup||{}).length>0||liftHas(x.lift)||Object.keys(x.chk||{}).length>0||(x.cardio||[]).length>0||Object.keys(x.meas||{}).length>0};

/* günlük toplamlar: yiyecek + takviye */
function suppTotals(d){
  return sumNutrition(supplementNutrition(getDayRO(d).sup),NK);
}
const foodTotals=d=>sumNutrition(getDayRO(d).meals||[],NK);
function totals(d){const f=foodTotals(d),s=suppTotals(d);NK.forEach(k=>f[k]+=s[k]);return f}
function otherTotals(d){
  const m={};
  Object.values(getDayRO(d).sup||{}).forEach(s=>(s.other||[]).forEach(o=>{const k=(o.n||'')+'|'+(o.u||'');if(!o.n)return;m[k]=m[k]||{n:o.n,u:o.u||'',v:0};m[k].v+=num(o.v)*num(s.c)}));
  return Object.values(m);
}
const waterSum=d=>(getDayRO(d).water||[]).reduce((a,b)=>a+num(b),0);
const waterGoal=()=>S.goals.water||r0(num(S.profile.weight)*35/50)*50||2500;

/* ---------- hedef hesabı ---------- */
// Daha önce hareketsiz bazla kaydedilen hedeflerin tahmini harcama hesabı.
const BASE_ACT=1.2;
// güncel kilo: son 30 gündeki son tartı, yoksa profildeki kilo
const curWeight=()=>{const a=weightPts(30);return a.length?a[a.length-1].v:num(S.profile.weight)};
function estimatedBmr(p,w,h,a){
  const fat=lastMeas('yag',TODAY),fresh=fat&&fat.d>=addDays(TODAY,-89);
  const bmr=fresh&&window.ATH?ATH.bodyFatBmr(w,fat.v):null;
  return {bmr:bmr||10*w+6.25*h-5*a+(p.sex==='m'?5:-161),fat:bmr?fat:null};
}
function calcGoals(){
  const p=S.profile,w=curWeight(),h=num(p.height),a=num(p.age),act=num(p.act);
  if(!(w>0&&h>0&&a>0&&act>=1))return false;
  const bmr=estimatedBmr(p,w,h,a).bmr;
  if(!(bmr>0))return false;
  const tdee=bmr*act;
  // hedef kilo (ve tarih) varsa kalori ona göre; yoksa seçili hedefe göre (yağ yak −%20, kas +300). Yön hedef kilodan gelir ve Hedef seçimini günceller.
  const ca=window.ATH?ATH.calorieAdjust({weight:w,target:p.tw,targetDate:p.td,today:TODAY,tdee,bmr,goal:p.goal}):null;
  if(ca&&ca.target)p.goal=ca.dir;
  const adj=p.goal==='cut'?-Math.min(500,tdee*.2):p.goal==='bulk'?300:0;
  const kcal=ca?ca.kcal:Math.max(r0(tdee+adj),Math.ceil(bmr));
  const fat=r0(kcal*.25/9);
  const protein=Math.min(r0(w*(p.goal==='cut'?2:1.8)),Math.floor(carbsForEnergy(kcal,0,fat)));
  const carbs=carbsForEnergy(kcal,protein,fat);
  S.goals={kcal,protein,carbs,fat,tdee:r0(tdee),bmr:r0(bmr),water:r0(w*35/50)*50,auto:true,burnBase:false};
  persist('core');return true;
}
function setCalorieGoal(kcal){
  const goals=S.goals,carbs=carbsForEnergy(kcal,num(goals.protein),num(goals.fat));
  if(carbs<0){toast('Bu hedef için önce protein veya yağ hedefini düzenle.');return false}
  Object.assign(goals,{kcal,carbs,auto:false});
  return true;
}

/* ---------- hesap sistemi (sunucu tabanlı) ---------- */
const AUTH={cur:null,config:{registration:'closed',hasUsers:true,ai:true,images:null},offline:false,noAuth:false};
function unauth(){
  if(!AUTH.cur)return;
  AUTH.cur=null;col=null;
  Object.assign(V,{am:'login',aerr:'Oturumun süresi doldu, tekrar giriş yap. Kaydedilmemiş verilerin cihazında korunuyor.',pending:null});
  render();
}
async function api(path,opts){
  opts=opts||{};
  let r;
  try{
    r=await fetch('/api'+path,{method:opts.method||'GET',credentials:'same-origin',
      headers:{'Content-Type':'application/json','X-Requested-With':'spor-hocam'},
      body:opts.body!==undefined?JSON.stringify(opts.body):undefined});
  }catch(e){const err=new Error('Sunucuya ulaşılamıyor. İnternet bağlantını kontrol et.');err.code='network';throw err}
  let j=null;try{j=await r.json()}catch(e){}
  if(!r.ok){
    const err=new Error((j&&j.error)||('Sunucu hatası ('+r.status+')'));
    err.code=(j&&j.code)||('http_'+r.status);err.status=r.status;
    if(j?.code==='diet_disabled')AUTH.config.diet=false;
    if(r.status===401&&!/^\/(login|me|register|reset)/.test(path))unauth();
    throw err;
  }
  return j;
}
const colApi={
  async get(){const j=await api('/docs');return {docs:j.docs.map(d=>({id:d.id,data:()=>d.data})),empty:!j.docs.length}},
  doc(id){const u='/docs/'+encodeURIComponent(id);return {set:d=>api(u,{method:'PUT',body:{data:d}}),delete:()=>api(u,{method:'DELETE'})}}
};
const normU=s=>String(s||'').trim().toLocaleLowerCase('tr-TR');
const validU=s=>/^[\p{L}\p{N}._-]{3,24}$/u.test(String(s||'').trim());
function applyTheme(){
  const t=S.prefs.theme,r=document.documentElement;
  if(t==='light'||t==='dark')r.dataset.theme=t;else delete r.dataset.theme;
}
function pwCheck(pw,pw2,u){
  if(pw.length<8)throw {message:'Şifre en az 8 karakter olmalı.'};
  if(pw!==pw2)throw {message:'Şifreler aynı değil.'};
  if(normU(pw)===normU(u))throw {message:'Şifre kullanıcı adıyla aynı olamaz.'};
}
async function enterApp(user){
  clearTimeout(healthRetry);healthPull=null;healthMessage='';
  AUTH.cur=user;LSKEY='spor-hocam:'+user.id;col=colApi;dbErr=false;
  try{localStorage.setItem('spor-hocam-last',JSON.stringify(user))}catch(e){}
  S=defaultS();Object.keys(chunkN).forEach(k=>delete chunkN[k]);dirty.clear();
  HB={};HS={enabled:false,last:null};SL={};SLM={last:null,info:null};
  await load();
  await loadBurn();
  V.chat=chatDefault();
  V.diet=dietDefault();
  applyTheme();
  setTimeout(pushInit,1500);
  Object.assign(V,{tab:S.goals.kcal?'today':'settings',st:'profile',date:TODAY,preview:null,pnotes:[],food:'',err:'',edit:null,undo:null,fimgs:[],simgs:[],spreview:null,sedit:null,coach:'',smsg:null,newCode:null,pending:null,aerr:''});
  restoreHealthPull();
  chatBoot();
}
async function leaveApp(){
  setHealthPull(null);healthMessage='';
  clearTimeout(pt);try{await flush()}catch(e){}
  try{if(PUSH.on&&PUSH.ep){await api('/push/unsubscribe',{method:'POST',body:{endpoint:PUSH.ep}});const r=await navigator.serviceWorker.ready,sb=await r.pushManager.getSubscription();if(sb)await sb.unsubscribe()}}catch(e){} // çıkış yapınca bu cihaza bildirim gelmesin
  PUSH.on=false;PUSH.ep='';
  try{await api('/logout',{method:'POST'})}catch(e){}
  try{localStorage.removeItem('spor-hocam-last')}catch(e){}
  AUTH.cur=null;col=null;dirty.clear();S=defaultS();applyTheme();
  Object.assign(V,{am:'login',aerr:'',pending:null,smsg:null,newCode:null,chat:chatDefault(),diet:dietDefault()});
}
async function dietRefresh(checkDate){
  const state=V.diet,user=AUTH.cur?.id;
  if(!user||state.busy)return;
  const readVersion=++state.readVersion;
  state.loading=true;state.error='';
  if(V.tab==='diet')render();
  try{
    const query=new URLSearchParams({offset:String(state.offset)});
    if(state.historyId)query.set('history',state.historyId);
    const day=checkDate||state.snapshot?.checkDate;
    if(day&&day!==state.snapshot?.today)query.set('day',day);
    const snapshot=await api('/diet?'+query);
    if(state.readVersion===readVersion&&V.diet===state&&AUTH.cur?.id===user)state.snapshot=snapshot;
  }catch(error){
    if(state.readVersion===readVersion)state.error=errMsg(error);
  }finally{
    if(state.readVersion===readVersion){
      state.loading=false;
      if(V.tab==='diet'&&V.diet===state)render();
    }
  }
}
function dietRead(fd){
  const state=V.diet,next={...state.draft,...Object.fromEntries(fd)};
  if(state.step===1){
    next.trainingDays=next.training==='0'?[]:fd.getAll('trainingDays').map(Number);
    next.cycle=next.training!=='0'&&fd.has('cycle');
  }
  state.draft=next;
}
async function dietMutate(path,body){
  const state=V.diet,plan=state.snapshot?.plan,user=AUTH.cur?.id;
  if(state.busy||!user)return;
  state.readVersion++;state.loading=false;state.busy=true;state.error='';
  try{
    const result=await api('/diet/'+path,{method:'POST',body:{id:plan?.id,revision:plan?.revision,...body}});
    if(V.diet!==state||AUTH.cur?.id!==user)return;
    state.snapshot=result;state.preview=null;state.step=null;state.foodDraft=null;state.checkDraft=null;
    state.offset=0;state.historyId=null;
  }catch(error){state.error=errMsg(error)}
  finally{state.busy=false;if(V.diet===state)render()}
}
function dietCheckFields(fd){
  return {...Object.fromEntries(fd),trained:fd.has('trained')};
}
const FORMS={
  async dietwizard(fd){
    const state=V.diet;
    dietRead(fd);state.error='';
    if(state.step<2){state.step++;return}
    const inputs=state.draft;
    if(inputs.trainingDays.length&&inputs.trainingDays.length!==Number(inputs.training)){
      state.error='Seçili antrenman günleri haftalık sayıyla aynı olmalı.';state.step=1;return;
    }
    try{
      const result=await api('/diet/preview',{method:'POST',body:inputs});
      if(V.diet===state){state.preview=result.preview;state.step=3}
    }catch(error){state.error=errMsg(error)}
  },
  async dietsearch(fd){
    const state=V.diet;
    const q=String(fd.get('q')||'').trim();
    state.foodQuery=q;state.error='';state.foodDraft=null;state.foodResults=null;
    if(q.length<2){state.error='Arama için en az iki karakter yaz.';return}
    try{
      const r=await api('/foods/search?q='+encodeURIComponent(q)+'&limit=16&online=1');
      if(V.diet===state&&state.foodQuery.trim()===q)state.foodResults=r.items.flatMap(item=>item.profile?[{...item.profile,name:item.name}]:[]);
    }catch(error){if(V.diet===state&&state.foodQuery.trim()===q)state.error=errMsg(error)}
  },
  dietfood(fd){
    const state=V.diet,food=state.foodDraft;
    if(!food||state.loading)return;
    Object.assign(food,Object.fromEntries(fd));
    return dietMutate('food',{action:food.entryId?'edit':'add',date:state.snapshot.checkDate,entryId:food.entryId,foodId:food.foodId,grams:food.grams,meal:food.meal});
  },
  dietcheck(fd){
    const state=V.diet;
    state.checkDraft=dietCheckFields(fd);
    return dietMutate('checkin',{date:state.snapshot.checkDate,...state.checkDraft});
  },
  manualfood(fd){
    const name=String(fd.get('name')||'').trim(),g=quantity(fd.get('g'));
    const per100=nutrientValues(Object.fromEntries(fd));
    if(!name||!g||MACROS.some(k=>per100[k]===undefined)){toast('Besin adını, miktarı ve 100 g başına dört değeri gir.');return}
    if(!plausibleProfile(per100)){toast('100 g değerleri geçerli aralıkta olmalı.');return}
    V.preview=[...(V.preview||[]),toPreviewFood({name,g,per100,basis:'kullanıcı girdisi',conf:'orta'})];
    V.manualFood=false;
  },
  mupdate(fd){
    const ix=Number(fd.get('ix')),meal=getDayRO(V.date).meals?.[ix];
    if(!meal)return;
    const base=quantity(meal.g),g=base?quantity(fd.get('g')):null;
    if(base&&!g){toast('0 ile 5.000 g arasında bir miktar gir.');return}
    const entered=nutrientValues(Object.fromEntries(fd));
    if(MACROS.some(key=>String(fd.get(key)||'').trim()&&entered[key]===undefined)){
      toast('Besin değerleri sıfır veya pozitif bir sayı olmalı.');return;
    }
    const per100={...(meal.per100||(base?scaleNutrition(nutrientValues(meal),100/base):{}))};
    let changed=false;
    if(!meal.foodId){
      for(const key of MACROS){
        const value=entered[key];
        if(value===undefined||value===r2(num(meal[key])))continue;
        changed=true;
        meal[key]=value;
        if(base)per100[key]=value*100/base;
      }
    }
    if(base&&(changed||g!==base)){
      applyMealNutrition(meal,g,per100);meal.v=3;meal.qty=`${f1(g)} g`;
    }
    if(changed)delete meal.confidenceReason;
    if(changed||(base&&g!==base))save(V.date);
    V.edit=null;
  },
  async login(fd){
    const r=await api('/login',{method:'POST',body:{username:String(fd.get('u')||''),password:String(fd.get('pw')||''),remember:fd.get('remember')==='on'}});
    if(r.user.mustChange){AUTH.cur=r.user;V.am='force';return}
    await enterApp(r.user);
  },
  async chat(fd){await sendChat(String(fd.get('text')||''))},
  async force(fd){
    const nw=String(fd.get('n1')||''),nw2=String(fd.get('n2')||'');
    pwCheck(nw,nw2,AUTH.cur.username);
    const r=await api('/account/force-password',{method:'POST',body:{new:nw}});
    AUTH.cur=r.user;V.aerr='';await enterApp(r.user);
  },
  async adm_user(fd){
    const u=V.adm.data.users.find(x=>x.id===V.adm.uid),lim=String(fd.get('limit')||'').trim();
    const body={aiLimit:lim===''?null:lim,disabled:fd.get('disabled')==='on'};
    const wantAdmin=fd.get('isAdmin')==='on';
    if(wantAdmin!==u.isAdmin){body.isAdmin=wantAdmin;body.adminPassword=String(fd.get('adminPassword')||'')}
    await api('/admin/users/'+u.id+'/update',{method:'POST',body});
    V.adm.data=await api('/admin/overview');V.smsg={ok:true,t:'Kaydedildi.'};
  },
  async adm_reset(fd){
    const u=V.adm.data.users.find(x=>x.id===V.adm.uid);
    const r=await api('/admin/users/'+u.id+'/reset-password',{method:'POST',body:{adminPassword:String(fd.get('adminPassword')||'')}});
    V.adm.temp={id:u.id,pw:r.tempPassword};V.adm.data=await api('/admin/overview');
  },
  async adm_wipe(fd){
    const u=V.adm.data.users.find(x=>x.id===V.adm.uid);
    if(!confirm(u.username+' kullanıcısının tüm verileri silinecek. Emin misin?'))return;
    await api('/admin/users/'+u.id+'/wipe-data',{method:'POST',body:{adminPassword:String(fd.get('adminPassword')||'')}});
    V.adm.ud=null;V.adm.data=await api('/admin/overview');V.smsg={ok:true,t:'Verileri silindi.'};await admOpenUser(u.id,true);
  },
  async adm_delete(fd){
    const u=V.adm.data.users.find(x=>x.id===V.adm.uid);
    if(!confirm(u.username+' hesabı kalıcı olarak silinecek. Emin misin?'))return;
    await api('/admin/users/'+u.id+'/delete',{method:'POST',body:{adminPassword:String(fd.get('adminPassword')||'')}});
    V.adm.uid=null;V.adm.ud=null;V.adm.data=await api('/admin/overview');V.smsg={ok:true,t:'Hesap silindi.'};
  },
  async burn(fd){
    const raw=String(fd.get('kcal')||'').trim();
    try{const r=await api('/burn',{method:'POST',body:{date:V.date,kcal:raw===''?null:raw}});HB=r.days||{};V.burnEdit=false;cacheBurn()}
    catch(e){toast(errMsg(e))}
  },
  async adm_backup(fd){
    let r;
    try{
      r=await fetch('/api/admin/backup',{method:'POST',credentials:'same-origin',headers:{'Content-Type':'application/json','X-Requested-With':'spor-hocam'},body:JSON.stringify({adminPassword:String(fd.get('adminPassword')||'')})});
    }catch(e){throw {message:'Sunucuya ulaşılamıyor. İnternet bağlantını kontrol et.'}}
    if(!r.ok){let j=null;try{j=await r.json()}catch(e){}throw {message:(j&&j.error)||('Sunucu hatası ('+r.status+')')}}
    const blob=await r.blob(),a=document.createElement('a');
    a.href=URL.createObjectURL(blob);a.download='spor-hocam-yedek-'+TODAY+'.db';
    document.body.appendChild(a);a.click();a.remove();
    setTimeout(()=>URL.revokeObjectURL(a.href),3000);
    V.adm.data=await api('/admin/overview');V.smsg={ok:true,t:'Yedek indirildi ('+fmtBytes(blob.size)+'). Güvenli bir yerde sakla: tüm kullanıcıların verilerini ve şifre özetlerini içerir.'};
  },
  async adm_invite(fd){
    const r=await api('/admin/invites',{method:'POST',body:{label:String(fd.get('label')||''),maxUses:String(fd.get('maxUses')||'0'),expiresDays:String(fd.get('expiresDays')||'0')}});
    V.adm.newInvite=r.code;V.adm.data=await api('/admin/overview');
  },
  async adm_settings(fd){
    const body={registration:String(fd.get('registration')),aiUserLimit:String(fd.get('aiUserLimit')),aiGlobalLimit:String(fd.get('aiGlobalLimit')),maxUsers:String(fd.get('maxUsers')),showAccessLog:fd.get('showAccessLog')==='on',chatEnabled:fd.get('chatEnabled')==='on',dietEnabled:fd.get('dietEnabled')==='on'};
    if(body.registration===V.adm.data?.settings.registration)delete body.registration;
    const pw=String(fd.get('adminPassword')||'');if(pw)body.adminPassword=pw;
    await api('/admin/settings',{method:'POST',body});
    AUTH.config.diet=body.dietEnabled;
    V.adm.data=await api('/admin/overview');V.smsg={ok:true,t:'Ayarlar kaydedildi.'};
    // sohbet açılıp kapandıysa kendi ekranında da hemen görünsün
    try{const me=await api('/me');if(me&&me.config)AUTH.config=me.config}catch(e){}
  },
  async register(fd){
    const u=String(fd.get('u')||'').trim(),pw=String(fd.get('pw')||''),pw2=String(fd.get('pw2')||'');
    if(!validU(u))throw {message:'Kullanıcı adı 3-24 karakter olmalı; harf, rakam, nokta, tire ve alt çizgi kullanabilirsin.'};
    pwCheck(pw,pw2,u);
    const r=await api('/register',{method:'POST',body:{username:u,password:pw,invite:String(fd.get('invite')||'')}});
    AUTH.config.hasUsers=true;
    V.pending={user:r.user,code:r.recoveryCode,next:'enter',title:'Hesabın hazır!'};V.am='code';
  },
  async reset(fd){
    const pw=String(fd.get('pw')||''),pw2=String(fd.get('pw2')||''),u=String(fd.get('u')||'');
    pwCheck(pw,pw2,u);
    const r=await api('/reset',{method:'POST',body:{username:u,code:String(fd.get('code')||''),password:pw}});
    V.pending={code:r.recoveryCode,next:'login',title:'Şifren sıfırlandı'};V.am='code';
  },
  async chuser(fd){
    const u=String(fd.get('u')||'').trim();
    if(!validU(u))throw {message:'Kullanıcı adı 3-24 karakter olmalı; harf, rakam, nokta, tire ve alt çizgi kullanabilirsin.'};
    const r=await api('/account/username',{method:'POST',body:{username:u,password:String(fd.get('pw')||'')}});
    AUTH.cur=r.user;try{localStorage.setItem('spor-hocam-last',JSON.stringify(r.user))}catch(e){}
    V.smsg={ok:true,t:'Kullanıcı adın güncellendi.'};
  },
  async chpw(fd){
    const nw=String(fd.get('n1')||''),nw2=String(fd.get('n2')||'');
    pwCheck(nw,nw2,AUTH.cur.username);
    await api('/account/password',{method:'POST',body:{current:String(fd.get('pw')||''),new:nw}});
    V.smsg={ok:true,t:'Şifren güncellendi. Diğer cihazlardaki oturumların kapatıldı.'};
  },
  async newcode(fd){
    const r=await api('/account/recovery',{method:'POST',body:{password:String(fd.get('pw')||'')}});
    V.newCode=r.recoveryCode;
  },
  async delacct(fd){
    clearTimeout(pt);
    await api('/account/delete',{method:'POST',body:{password:String(fd.get('pw')||'')}});
    const id=AUTH.cur.id;dirty.clear();
    try{localStorage.removeItem('spor-hocam:'+id);localStorage.removeItem('spor-hocam:'+id+':dirty');localStorage.removeItem('spor-hocam:'+id+':chat');localStorage.removeItem('spor-hocam:'+id+':chatmodel');localStorage.removeItem('spor-hocam-last')}catch(e){}
    AUTH.cur=null;col=null;S=defaultS();applyTheme();AUTH.config.hasUsers=false;
    Object.assign(V,{am:'login',aerr:'',pending:null,smsg:null,chat:chatDefault()});
    try{const me=await api('/me');AUTH.config=me.config;V.am=me.config.hasUsers?'login':'register'}catch(e){}
  },
  async wipe(fd){
    const c=String(fd.get('c')||'').trim().toLocaleUpperCase('tr-TR');
    if(c!=='SİL'&&c!=='SIL')throw {message:'Onaylamak için SİL yazmalısın.'};
    clearTimeout(pt);dirty.clear();
    await api('/docs',{method:'DELETE'});
    try{localStorage.removeItem(LSKEY);localStorage.removeItem(LSKEY+':dirty');localStorage.removeItem(LSKEY+':burn');localStorage.removeItem(LSKEY+':chat');localStorage.removeItem(LSKEY+':chatmodel')}catch(e){}
    Object.keys(chunkN).forEach(k=>delete chunkN[k]);
    HB={};SL={};SLM={last:null,info:null}; // sunucu yakılan kalori ve uyku kayıtlarını da sildi
    S=defaultS();applyTheme();
    Object.assign(V,{tab:'settings',st:'data',preview:null,spreview:null,edit:null,undo:null,smsg:{ok:true,t:'Tüm verilerin silindi. Hesabın duruyor.'},chat:chatDefault(),diet:dietDefault()});
  }
};
const AUTHFORMS=['login','register','reset','force'];
document.addEventListener('submit',async e=>{
  const f=e.target;if(!f||!f.dataset||!f.dataset.f||!FORMS[f.dataset.f])return;
  e.preventDefault();
  if(V.abusy)return;
  const name=f.dataset.f,fd=new FormData(f),auth=AUTHFORMS.includes(name);
  V.abusy=true;
  if(auth){V.aerr='';V.au=String(fd.get('u')||'')}else V.smsg=null;
  try{await FORMS[name](fd)}
  catch(err){
    console.error(err);
    const m=(err&&err.message)||'Bir hata oldu, tekrar dene.';
    if(auth)V.aerr=m;else V.smsg={ok:false,t:m};
  }
  V.abusy=false;render();
});

/* ---------- hata bildirimi ---------- */
let toastT=null;
function toast(msg,info){ // info=true: hata değil, bilgi mesajı (kırmızı değil, "Bir sorun oluştu" öneki yok)
  let el=document.getElementById('toast');
  if(!el){el=document.createElement('div');el.id='toast';el.setAttribute('role','alert');document.body.appendChild(el)}
  el.textContent=(info?'':'Bir sorun oluştu: ')+msg;el.classList.toggle('info',!!info);el.style.display='block';
  el.style.animation='none';void el.offsetWidth;el.style.animation='';
  clearTimeout(toastT);toastT=setTimeout(()=>{el.style.display='none'},8000);
}
// Yalnızca bu uygulamanın kendi hatalarını göster; tarayıcı eklentilerinden/üçüncü taraf betiklerden gelen hatalar kullanıcıyı korkutmasın (konsola yazılır)
addEventListener('error',e=>{
  if(e.filename?!String(e.filename).startsWith(location.origin):/^Script error/i.test(e.message||'')){console.warn('Dış kaynaklı hata yok sayıldı:',e.message,e.filename||'');return}
  toast(e.message||'bilinmeyen hata');
});
addEventListener('unhandledrejection',e=>{
  const st=(e.reason&&e.reason.stack)||'';
  if(st&&!st.includes(location.origin)){console.warn('Dış kaynaklı hata yok sayıldı:',e.reason&&e.reason.message);return}
  toast((e.reason&&e.reason.message)||String(e.reason));
});

/* ---------- Yapay zekâ (sunucu üzerinden) ---------- */
async function blobToB64(b){
  return new Promise((res,rej)=>{
    const fr=new FileReader();
    fr.onload=()=>{const s=String(fr.result);res({mime:b.type||'image/jpeg',data:s.slice(s.indexOf(',')+1)})};
    fr.onerror=()=>rej({message:'Fotoğraf okunamadı.'});
    fr.readAsDataURL(b);
  });
}
async function ask(prompt,opts,json){
  opts=opts||{};
  const body={prompt,json:!!json,tier:opts.modelTier||'default',cache:opts.cache!==false};
  if(opts.images&&opts.images.length)body.images=await Promise.all(opts.images.map(blobToB64));
  const r=await api('/ai',{method:'POST',body});
  return json?r.json:r.text;
}
async function askJson(prompt,opts){
  opts=opts||{};
  try{return await ask(prompt,opts,true)}
  catch(e){
    if(e&&(e.code==='invalid_json'||e.code==='empty_completion'))return await ask(prompt,{...opts,cache:false},true);
    throw e;
  }
}
const ERRS={network:'Sunucuya ulaşılamıyor. İnternet bağlantını kontrol et.',image_rejected:'Fotoğraf okunamadı; daha net bir JPEG/PNG dene.',refused:'Bu istek yanıtlanamadı, farklı yaz.',invalid_json:'Cevap okunamadı, tekrar dene.'};
const errMsg=e=>(e&&e.code&&ERRS[e.code])||(e&&e.message)||'Bir hata oldu, tekrar dene.';
// "Yiyeceği elle girebilirsin" yalnızca yemek bölümünde gösterilir; diğer yapay zekâ yerlerinde sade mesaj kalır.
const AI_ERR_CODES=['ai_disabled','quota','upstream_error','empty_completion','refused','invalid_json'];
const foodErr=e=>errMsg(e)+(e&&AI_ERR_CODES.includes(e.code)?' Yiyeceği elle girebilirsin.':'');

/* ---------- sohbet: oturumlar sunucuda (SQLite) ---------- */
const CHAT_SUGG=[
  'Bugünkü hedefime göre ne yemeliyim?',
  'Haftada kaç gün antrenman yapmalıyım?',
  'Kilo vermek için kalori açığım ne olmalı?',
  'Sakatlığım var, hangi hareketleri değiştireyim?',
];
/* Modelin gördüğü kullanıcı özeti: profil, hedefler, bugünün verisi, kilo eğilimi, uyku, antrenman ve sakatlıklar. */
function chatContext(){
  try{
    const p=S.profile,g=S.goals,t=totals(TODAY),parts=[];
    if(p.name)parts.push('ad: '+p.name);
    if(p.sex||p.age||p.height||p.weight)parts.push(`profil: ${p.sex==='f'?'kadın':'erkek'}, ${p.age||'?'} yaş, ${p.height||'?'} cm, ${p.weight||'?'} kg`);
    if(p.goal)parts.push('hedef: '+(p.goal==='cut'?'yağ yak':p.goal==='bulk'?'kas kazan':'formu koru'));
    if(num(p.tw))parts.push('hedef kilo: '+f1(p.tw)+' kg'+(p.td?' ('+p.td+')':''));
    if(g.kcal)parts.push(`günlük hedef: ${r0(g.kcal)} kcal, ${r0(g.protein)} g protein, ${r0(g.carbs)} g karbonhidrat, ${r0(g.fat)} g yağ, ${r0(waterGoal())} ml su`);
    parts.push(`bugün: ${r0(t.kcal)} kcal, ${r0(t.protein)} g protein, ${r0(t.carbs)} g karbonhidrat, ${r0(t.fat)} g yağ, ${r0(waterSum(TODAY))} ml su${burnOf(TODAY)?', yakılan '+r0(burnOf(TODAY))+' kcal':''}`);
    const sl=SL[TODAY];if(sl&&sl.asleep)parts.push('son uyku: '+fmtDur(sl.asleep));
    const w=weightPts(30);if(w.length>=2)parts.push(`son 30 gün kilo: ${f1(w[0].v)} kg → ${f1(w[w.length-1].v)} kg`);
    const L=liftOf(TODAY);
    if(L)parts.push('bugünkü antrenman: '+(L.rest?'dinlenme günü':L.skip?'atlandı':liftHas(L)?L.ex.filter(e=>(e.s||[]).some(x=>num(x.r)>0)).length+' hareket yapıldı':'planlandı'));
    const inj=injActive();if(inj.length)parts.push('sakatlık/ağrı: '+inj.map(x=>x.area+(x.note?' ('+x.note+')':'')).join(', '));
    if(Array.isArray(S.supps)&&S.supps.length)parts.push('kullandığı takviyeler: '+S.supps.slice(0,8).map(s=>s.name+(s.dose?' ('+s.dose+')':'')).join(', '));
    return parts.join('; ').slice(0,3800);
  }catch(e){return ''}
}
/* Sohbet listesini tarihe göre gruplar (ChatGPT benzeri sol panel). */
function chatGroups(){
  const now=parseD(TODAY).getTime(),list=V.chat.sessions||[];
  const labels=['Bugün','Dün','Son 7 gün','Son 30 gün','Daha eski'];
  const out=labels.map(label=>({label,items:[]}));
  list.forEach(s=>{
    const day=Math.round((now-parseD(ymd(new Date(s.updated||s.created||now))).getTime())/864e5);
    const ix=day<=0?0:day===1?1:day<=7?2:day<=30?3:4;
    out[ix].items.push(s);
  });
  return out.filter(g=>g.items.length);
}
function chatUpsert(s){
  if(!s||!s.id)return;
  const c=V.chat,old=c.sessions.find(x=>x.id===s.id)||{};
  c.sessions=[{...old,...s},...c.sessions.filter(x=>x.id!==s.id)].sort((a,b)=>(b.updated||0)-(a.updated||0)).slice(0,200);
}
async function chatImportLocal(){ // eski sürümde cihazda tutulan geçmişi bir kez sunucuya taşı
  let old=[];
  try{
    const a=JSON.parse(localStorage.getItem(LSKEY+':chat')||'[]');
    if(Array.isArray(a))old=a.filter(m=>m&&typeof m.content==='string'&&(m.role==='user'||m.role==='assistant')).slice(-100);
  }catch(e){}
  if(!old.length)return;
  try{
    await api('/chat/import',{method:'POST',body:{messages:old.map(m=>({role:m.role,content:m.content,model:m.model||null,ms:m.ms||null}))}});
    try{localStorage.removeItem(LSKEY+':chat')}catch(e){}
  }catch(e){if(e&&e.code==='exists'){try{localStorage.removeItem(LSKEY+':chat')}catch(x){}}}
}
async function chatBoot(){
  const c=V.chat;
  if(c.booted||c.loading)return;
  if(AUTH.config&&AUTH.config.chat===false)return; // sohbet kapalı: sunucuya hiç sorulmaz
  c.loading=true;
  try{
    await chatImportLocal();
    const r=await api('/chat/sessions');
    c.sessions=Array.isArray(r.sessions)?r.sessions:[];
    c.booted=true;c.err='';
  }catch(e){c.err=errMsg(e)}
  c.loading=false;
  if(V.tab==='chat')render();
}
function chatNew(){
  const c=V.chat;
  if(c.busy)return;
  chatImgsClear();
  c.sid=null;c.title='';c.msgs=[];c.err='';c.draft='';c.open=false;
  render();
  chatFocus();
}
async function chatOpen(id){
  const c=V.chat;
  if(c.busy)return;
  chatImgsClear();
  c.open=false;c.err='';
  if(!id){c.sid=null;c.title='';c.msgs=[];render();return}
  if(c.sid===id&&c.msgs.length){render();return}
  c.loadingId=id;c.loadingMsgs=true;render();
  try{
    const r=await api('/chat/sessions/'+encodeURIComponent(id));
    if(c.loadingId!==id)return;
    c.sid=id;c.title=(r.session&&r.session.title)||'';c.msgs=Array.isArray(r.messages)?r.messages:[];
    if(r.session)chatUpsert(r.session);
  }catch(e){if(c.loadingId===id)c.err=errMsg(e)}
  if(c.loadingId!==id)return;
  c.loadingId=null;c.loadingMsgs=false;render();
  if(V.tab==='chat')chatScroll(true);
}
async function chatDel(id){
  const c=V.chat,s=c.sessions.find(x=>x.id===id);
  if(!id||c.busy)return;
  if(!confirm('“'+((s&&s.title)||'Bu sohbet')+'” silinsin mi? Bu işlem geri alınamaz.'))return;
  try{await api('/chat/sessions/'+encodeURIComponent(id),{method:'DELETE'})}
  catch(e){toast(errMsg(e));return}
  c.sessions=c.sessions.filter(x=>x.id!==id);
  if(c.sid===id){c.sid=null;c.title='';c.msgs=[]}
  c.err='';render();toast('Sohbet silindi.',true);
}
async function sendChat(text){
  text=String(text||'').trim();
  const c=V.chat,imgs=(c.imgs||[]).slice();
  if((!text&&!imgs.length)||c.busy||c.loadingMsgs)return;
  if(AUTH.config&&AUTH.config.ai===false){c.err='Yapay zekâ bu sunucuda kapalı.';render();return}
  if(!c.sid&&c.sessions.length>=200){c.err='Sohbet sayısı sınırına ulaşıldı; eski sohbetlerden birini sil.';render();return}
  const tmp={id:'tmp-'+Date.now(),role:'user',content:text,created:Date.now()};
  if(imgs.length)tmp.images=imgs.map(x=>x.thumb);
  c.msgs.push(tmp);c.draft='';c.imgs=[];c.err='';c.busy=true;render();chatScroll(true);
  try{
    const body={sessionId:c.sid||undefined,content:text,context:chatContext()};
    if(imgs.length){
      body.images=await Promise.all(imgs.map(x=>blobToB64(x.blob)));
      body.thumbs=imgs.map(x=>x.thumb);
    }
    const r=await api('/chat',{method:'POST',body});
    imgs.forEach(x=>{try{URL.revokeObjectURL(x.url)}catch(e){}});
    c.sid=r.sessionId||c.sid;
    c.title=(r.session&&r.session.title)||c.title;
    const ix=c.msgs.findIndex(m=>m.id===tmp.id);
    if(ix>=0)c.msgs[ix]=r.userMessage||{...tmp,id:tmp.id};
    if(r.message)c.msgs.push(r.message);
    if(r.session)chatUpsert({...r.session,count:c.msgs.length,preview:text.slice(0,90)||'📷 Fotoğraf'});
  }catch(e){
    c.err=errMsg(e);
    const ix=c.msgs.findIndex(m=>m.id===tmp.id);
    if(ix>=0)c.msgs.splice(ix,1); // sunucuya yazılmadı; yazıyı ve fotoğrafları giriş alanına geri koy
    if(!c.draft)c.draft=text;
    if(imgs.length&&!c.imgs.length)c.imgs=imgs;
  }
  c.busy=false;render();
  if(V.tab==='chat'){chatScroll(true);chatFocus()}
}
function chatScroll(instant){
  const box=document.getElementById('chatbox');
  if(box){
    if(instant){box.style.scrollBehavior='auto';box.scrollTop=box.scrollHeight;
      requestAnimationFrame(()=>{try{box.style.scrollBehavior=''}catch(e){}});
    }else box.scrollTop=box.scrollHeight;
    return;
  }
  requestAnimationFrame(()=>{const el=document.getElementById('chatend');if(el)el.scrollIntoView({block:'end'})});
}
function chatFocus(){
  requestAnimationFrame(()=>{
    const el=document.querySelector('[data-i="chat"]');
    if(!el)return;
    if(window.matchMedia&&matchMedia('(pointer:fine)').matches&&V.tab==='chat')el.focus();
    else document.body.classList.remove('kb');
  });
}
async function shrink(file){
  const bmp=await createImageBitmap(file);
  const sc=Math.min(1,1600/Math.max(bmp.width,bmp.height)),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(bmp.width*sc));c.height=Math.max(1,Math.round(bmp.height*sc));
  c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
  return new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej({message:'Fotoğraf işlenemedi.'}),'image/jpeg',.88));
}
/* Sohbet fotoğrafı: modele 1280 px JPEG gider, ekranda ve veritabanında küçük önizleme kalır. */
function chatImgBlob(bmp,max,q){
  const sc=Math.min(1,max/Math.max(bmp.width,bmp.height)),c=document.createElement('canvas');
  c.width=Math.max(1,Math.round(bmp.width*sc));c.height=Math.max(1,Math.round(bmp.height*sc));
  c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
  return new Promise((res,rej)=>c.toBlob(b=>b?res(b):rej({message:'Fotoğraf işlenemedi.'}),'image/jpeg',q));
}
async function chatImgMake(file){
  const bmp=await createImageBitmap(file);
  const full=await chatImgBlob(bmp,1280,.85),th=await chatImgBlob(bmp,360,.6),td=await blobToB64(th);
  return {blob:full,url:URL.createObjectURL(full),thumb:'data:'+td.mime+';base64,'+td.data};
}
async function chatAddImgs(files){
  const c=V.chat,room=Math.max(0,Math.min(4,imgMax()||4)-c.imgs.length);
  const picked=Array.from(files||[]).slice(0,room);
  if(!picked.length){if(room===0)toast('En fazla 4 fotoğraf ekleyebilirsin.');return}
  c.err='';
  for(const f of picked){
    if(!/^image\//.test(f.type)){toast('Yalnızca fotoğraf ekleyebilirsin.');continue}
    try{c.imgs.push(await chatImgMake(f))}catch(e){toast(errMsg(e))}
  }
  if(V.tab==='chat'){render();chatScroll(true);chatFocus()}
}
function chatImgsClear(){
  const c=V.chat;
  (c.imgs||[]).forEach(x=>{try{URL.revokeObjectURL(x.url)}catch(e){}});
  c.imgs=[];
}
/* Form çekme: kamerayla kısa kayıt yapılırken hareketin eşit aralıklı kareleri otomatik
   seçilir ve mesaja fotoğraf olarak eklenir (video işlenmez; model kareleri birlikte görür). */
async function chatRecordFrames(){
  const c=V.chat,room=Math.max(0,Math.min(4,imgMax()||4)-c.imgs.length);
  if(c.busy||c.rec)return;
  if(!camOk()){toast('Bu tarayıcıda kamera kullanılamıyor.');return}
  if(room<=0){toast('En fazla 4 görsel; önce ekli fotoğrafları kaldır.');return}
  const MAX_MS=12000,STEP_MS=300;
  const ov=camOverlay(`<video playsinline muted autoplay style="flex:1;width:100%;min-height:0;object-fit:contain;background:#000"></video>
    <div id="frmt" style="padding:10px 14px 2px;text-align:center;color:#fff;font-size:14px">Telefonu hareketin görüneceği yere koy, sonra ● Başla'ya bas</div>
    <div style="display:flex;gap:10px;margin:8px 14px calc(14px + env(safe-area-inset-bottom,0px))">
      <button class="btn alt" id="frmx">Vazgeç</button>
      <button class="btn alt" id="frmf" style="flex:none;min-width:54px" aria-label="Kamerayı çevir" title="Kamerayı çevir">🔄</button>
      <button class="btn" id="frfb" style="flex:1" disabled>● Başla</button></div>`);
  const video=ov.querySelector('video'),tim=ov.querySelector('#frmt'),bF=ov.querySelector('#frfb'),
    bX=ov.querySelector('#frmx'),bR=ov.querySelector('#frmf');
  let stream=null,face='environment',rec=false,fin=false,t0=0,tick=null,samp=null,closed=false;
  const frames=[];let lastSnap=null,pending=null;
  const close=()=>{if(closed)return;closed=true;clearInterval(tick);clearInterval(samp);fin=true;
    try{stream&&stream.getTracks().forEach(t=>t.stop())}catch(e){}ov.remove();
    if(c.rec){c.rec=false;render()}};
  const snap=()=>{ // son kare bitince gelmesin diye çağrılmaz; bekleyen varsa beklenir
    if(fin)return pending||Promise.resolve();
    if(pending)return pending;
    if(!video.videoWidth)return Promise.resolve();
    const sc=Math.min(1,1280/Math.max(video.videoWidth,video.videoHeight)),cv=document.createElement('canvas');
    cv.width=Math.max(1,Math.round(video.videoWidth*sc));cv.height=Math.max(1,Math.round(video.videoHeight*sc));
    cv.getContext('2d').drawImage(video,0,0,cv.width,cv.height);
    return pending=new Promise(res=>cv.toBlob(b=>{pending=null;if(b&&!fin){lastSnap=Date.now();frames.push(b)}res()},
      'image/jpeg',.82));
  };
  const openCam=async f=>{
    let st;
    try{st=await navigator.mediaDevices.getUserMedia({video:{facingMode:{exact:f},width:{ideal:1280},height:{ideal:720}},audio:false})}
    catch(e){st=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:f},width:{ideal:1280},height:{ideal:720}},audio:false})}
    if(closed){try{st.getTracks().forEach(t=>t.stop())}catch(e){}return} // izin ekranı beklenirken kapatıldı: akıntı sızdırma
    try{stream&&stream.getTracks().forEach(t=>t.stop())}catch(e){}
    stream=st;video.srcObject=st;await video.play();
    video.style.transform=f==='user'?'scaleX(-1)':'';
  };
  const finish=async()=>{ // kaydı bitir: kareleri seç, işle, mesaja ekle (yarışta ikinci çağrı yok sayılır)
    if(fin)return;
    fin=true;clearInterval(tick);clearInterval(samp);await pending;close();
    if(frames.length<2){toast('Hareketi biraz daha uzun çek (en az ~1 sn).');return}
    const n=Math.min(room,4,frames.length),pick=[];
    for(let i=0;i<n;i++)pick.push(frames[Math.min(frames.length-1,Math.floor((i+.5)*frames.length/n))]);
    const made=[];
    for(const b of pick){try{made.push(await chatImgMake(b))}catch(e){}}
    if(!made.length){toast('Kareler işlenemedi, tekrar dene.');return}
    c.imgs=c.imgs.concat(made);
    if(!c.draft.trim())c.draft='Formumu değerlendir';
    c.rec=false;render();chatScroll(true);
    toast(`${made.length} kare eklendi · istersen hareketinin adını da yaz, sonra gönder`,true);
  };
  const start=()=>{
    rec=true;t0=Date.now();
    tim.textContent='⏺ Hareketini baştan sona yap…';
    samp=setInterval(()=>{if(Date.now()-lastSnap>=STEP_MS)snap()},120);
    tick=setInterval(()=>{
      const el=Date.now()-t0;
      tim.textContent=`⏺ ${(el/1000).toFixed(1).replace('.',',')} sn · en fazla 12 sn`;
      if(el>=MAX_MS)finish();
    },200);
    bF.textContent='■ Bitir';
  };
  bF.onclick=()=>{
    if(!rec){start();return}
    if(Date.now()-t0<900){toast('Hareketi biraz daha uzun çek.');return}
    finish();
  };
  bX.onclick=close;
  bR.onclick=async()=>{
    const nxt=face==='user'?'environment':'user';
    try{await openCam(nxt);face=nxt}
    catch(e){toast('Kamera çevrilemedi.')}
  };
  try{await openCam(face)}
  catch(e){close();toast('Kameraya erişilemedi; izin ver ya da fotoğrafı galeriden ekle.');return}
  if(closed)return; // izlerken Vazgeç'e basıldı
  c.rec=true;render(); // kayıt sürerken 🎥 düğmesi ⏺ olur ve kilitlenir
  bF.disabled=false;
}
const imgMax=()=>(V.cap&&V.cap.images&&V.cap.images.maxCount)||0;
const imgAccept=()=>(V.cap&&V.cap.images&&V.cap.images.mediaTypes&&V.cap.images.mediaTypes.join(','))||'image/*';
async function addImgs(listKey,files,kind){
  const list=V[listKey],room=Math.max(0,Math.min(4,imgMax())-list.length);
  for(const f of Array.from(files).slice(0,room)){
    try{const b=await shrink(f);list.push({blob:b,url:URL.createObjectURL(b),kind:kind||'label'})}catch(e){toast(errMsg(e))}
  }
  render();
}

/* ---------- ortak görünüm parçaları ---------- */
function bar(p,color){return `<div class="bar thin"><i style="width:${Math.min(100,Math.max(0,p))}%;background:${color}"></i></div>`}
function confChip(conf,basis){
  const level=['yüksek','orta','düşük'].includes(conf)?`güven: ${conf}`:'';
  const label=level?[level,basis].filter(Boolean).join(' · '):(basis?`Kaynak: ${basis}`:'');
  if(!label)return '';
  const color=conf==='yüksek'?'var(--fat)':conf==='düşük'?'var(--bad)':conf==='orta'?'var(--carb)':'var(--mut)';
  return `<span class="chip" style="border:1px solid ${color}"><span class="dot" style="background:${color}"></span>${esc(label)}</span>`;
}
function dayNav(){
  return `<div class="top"><button class="ghost" data-a="day" data-n="-1" aria-label="Önceki gün">‹</button>
  <div class="d dp"><div>${dlabel(V.date)} <span class="mut" style="font-weight:400">▾</span></div><div class="mut small" style="font-weight:400">${dfull(V.date)}</div><input type="date" data-i="pickdate" max="${TODAY}" value="${V.date}" aria-label="Tarih seç"></div>
  <button class="ghost" data-a="day" data-n="1" aria-label="Sonraki gün" ${V.date>=TODAY?'disabled style="opacity:.3"':''}>›</button></div>`;
}
function carbSplit(coverage,rows){
  const available=rows.map(row=>{
    if(!Number.isFinite(row.carbs)||!row.foodId)return null;
    if(row.foodId.startsWith('cofid:'))return row.carbs;
    return row.foodId.startsWith('usda:')&&Number.isFinite(row.fiber)?Math.max(0,row.carbs-row.fiber):null;
  });
  const net=available.every(v=>v!==null)?available.reduce((sum,value)=>sum+value,0):null;
  const sugar=coverage.sugar;
  const other=net===null||sugar.amount===null||sugar.partial?null:Math.max(0,net-sugar.amount);
  const grams=value=>value===null?'veri yok':f1(value)+' g';
  return `toplam ${intakeText(coverage.carbs,'g')} · şeker ${intakeText(sugar,'g')} · lif ${intakeText(coverage.fiber,'g')} · nişasta ve diğerleri ${grams(other)} · net ${grams(net)}`;
}
function macroSplit(t){
  const p=t.protein*4,c=t.carbs*4,f=t.fat*9,s=p+c+f;
  if(!s)return '';
  const pc=x=>r0(x/s*100);
  return `<div class="split" role="img" aria-label="Makro dağılımı"><i style="width:${p/s*100}%;background:var(--pro)"></i><i style="width:${c/s*100}%;background:var(--carb)"></i><i style="width:${f/s*100}%;background:var(--fat)"></i></div>
  <div class="row small" style="margin-top:6px;flex-wrap:wrap;gap:4px 14px"><span><span class="dot" style="background:var(--pro)"></span>Protein %${pc(p)}</span><span><span class="dot" style="background:var(--carb)"></span>Karb. %${pc(c)}</span><span><span class="dot" style="background:var(--fat)"></span>Yağ %${pc(f)}</span></div>`;
}
function intakeText(row,unit){
  if(row.amount===null)return row.trace?'Eser miktar':'Veri yok';
  return `${f1(row.amount)} ${unit}${row.partial||row.trace?' · kısmi':''}`;
}
function nRows(coverage,keys,references,limits,fromSupplements){
  return keys.map(key=>{
    const [name,unit]=LB[key],row=coverage[key],reference=references[key]||{},limit=limits[key];
    const target=reference.RDA??reference.AI,kind=reference.RDA?'RDA':'AI',percent=target&&row.amount!==null?row.amount/target*100:null;
    const cdrr=reference.CDRR&&row.amount>reference.CDRR;
    const color=limit?.exceeded?'var(--bad)':cdrr?'var(--kcal)':row.partial||row.trace?'var(--mut)':'var(--pro)';
    const supp=fromSupplements?.[key].amount;
    return `<div style="margin-top:10px"><div class="row between small"><span>${name}</span><span class="num" style="color:${limit?.exceeded?'var(--bad)':'inherit'}"><b>${intakeText(row,unit)}</b>${target?` / ${f1(target)} ${unit} ${kind}`:''}${percent===null?'':` <span class="mut">(%${r0(percent)})</span>`}</span></div>
    ${percent===null?'':bar(percent,color)}
    ${reference.CDRR?`<div class="small ${cdrr?'':'mut'}" style="color:${cdrr?'var(--kcal)':'inherit'}">Kronik hastalık riskini azaltma eşiği (CDRR) ${f1(reference.CDRR)} ${unit}${cdrr?' · aşıldı':''}</div>`:''}
    ${limit?`<div class="small" style="color:${limit.exceeded?'var(--bad)':'var(--mut)'}">UL ${f1(limit.limit)} ${unit}${limit.note?` (${limit.note})`:''}${limit.exceeded?' · aşıldı':limit.amount===null?' · değerlendirilemedi':limit.partial?' · kısmi veri':''}</div>`:''}
    ${supp>0?`<div class="small mut">Bunun ${intakeText(fromSupplements[key],unit)} kadarı takviyeden</div>`:''}</div>`;
  }).join('');
}
function nGroups(coverage,references,limits={},fromSupplements){
  const content=GROUPS.map(([name,keys],i)=>{
    const open=!!V.og[i];
    return `<button class="gbtn" data-a="gtog" data-g="${i}" aria-expanded="${open}"><span>${name}</span><span class="mut small">${open?'▴':'▾'}</span></button>${open?nRows(coverage,keys,references,limits,fromSupplements):''}`;
  }).join('');
  return content+`<p class="note">“Kısmi” yalnızca miktarı bilinen katkıları gösterir. “Veri yok” kaynağın değer bildirmediğini gösterir. ${Object.keys(references).length?'RDA önerilen, AI yeterli alım referansıdır. UL tolere edilebilir üst alım düzeyidir.':'Yaş ve cinsiyet bilgisiyle günlük referanslar gösterilir.'}</p>`;
}
function upperWarnings(limits){
  return Object.entries(limits).flatMap(([key,limit])=>limit.exceeded
    ?[`${LB[key][0]} ${intakeText(limit,LB[key][1])} · UL ${f1(limit.limit)} ${LB[key][1]}${limit.note?` (${limit.note})`:''}`]:[]);
}
function nutritionDetails(day,profile){
  const meals=day.meals||[], supplements=supplementNutrition(day.sup),rows=[...meals,...supplements],references=intakeReferences(profile);
  return {rows,references,coverage:nutritionCoverage(rows,NK),fromSupplements:nutritionCoverage(supplements,NK),
    limits:intakeUpperLimits(references,meals,supplements)};
}
const nutrientText=n=>n===undefined?'–':String(r2(num(n))).replace('.',',');
const nSummary=n=>`P ${nutrientText(n.protein)} · K ${nutrientText(n.carbs)} · Y ${nutrientText(n.fat)}`;

/* ---------- yemek hesaplama: istemler ---------- */
const foodNameKey=s=>String(s??'').trim().toLocaleLowerCase('tr').replace(/\s+/g,' ');
const mealEvidence=meal=>meal.nutritionEvidence||nutritionEvidence(meal.basis,meal.foodId);
const canCorrectMeal=meal=>!meal.nutritionCorrectionId&&quantity(meal.g)&&(!meal.foodId||String(meal.foodId).endsWith(':sr2018')||/\([^)]*(?:sarı|beyaz|akı)/iu.test(meal.name));
const lookupMealText=(text,usdaOnly=false)=>api('/offline-estimate',{method:'POST',body:{text,strict:true,usdaOnly}});
function foodConfidenceReason(food){
  if(!['orta','düşük'].includes(food.conf))return '';
  if(food.invalidGrams)return 'Porsiyon miktarı doğrulanamadı.';
  if(food.confidenceReason)return food.confidenceReason;
  const values=nutrientValues(food.per100||food.n||food);
  if(MACROS.some(key=>values[key]===undefined&&!food.nutritionTrace?.includes(key)))return 'Bazı temel besin değerleri eksik.';
  if(food.conf==='orta'){
    if(food.photo)return 'Besin değerleri referanstan alındı. Besin türü veya porsiyon fotoğrafa göre belirlendi.';
    if(food.inferredReference)return 'Besin, tanınan açıklamaya göre bir referansla eşleştirildi. Ürün çeşidi veya hazırlama şekli kesinleşmedi.';
    if(food.energyMismatch)return 'Kaynağın kalorisi ile makrolardan hesaplanan enerji arasında belirgin fark var.';
    if(food.basis==='etiket okuma')return 'Değerler etiket fotoğrafından okundu. 100 g değerlerini ve porsiyonu etiketle karşılaştır.';
    if(food.basis==='kullanıcı girdisi')return 'Girdiğin besin değerleri kullanıldı. Bu değerler ayrıca bir kaynakla doğrulanmadı.';
    if(food.basis==='Open Food Facts'&&!food.note)return 'Değerler topluluk veri tabanından alındı. Paketin güncel etiketini kontrol et.';
    return food.note||'Bu kayıtta güven düzeyinin gerekçesi saklanmamış.';
  }
  if(food.basis==='etiket okuma')return food.energyMismatch
    ?'Etiketten okunan kalori ile makrolar arasında belirgin fark var. Etiketi kontrol et.'
    :'Etiketteki değerler güvenle okunamadı.';
  if(food.ref&&!food.useRef)return 'Aday kaydın ürünle ve hazırlama şekliyle eşleşmesi doğrulanamadı.';
  if(food.photo||food.basis==='fotoğraf')return 'Besin veya miktar fotoğraftan tahmin edildi.';
  if(food.referenceUnavailable)return 'Bir besin kaynağına ulaşılamadı. Değerler yapay zekâ tahmini.';
  if(!food.foodId)return 'Uygun USDA veya Open Food Facts kaydı bulunamadı. Değerler yapay zekâ tahmini.';
  return 'Besin veya porsiyon bilgisi kesinleşmedi.';
}
function foodPreviewReason(food){
  const reason=foodConfidenceReason(food);
  return reason?`<b>Neden ${esc(food.conf)}?</b> <span>${esc(reason)}</span>`:'';
}
function savedFoodPreview(item){
  if(item.hasQuantity&&!item.g)return null;
  const matches=S.lib.filter(x=>/^(usda|off):/.test(x.foodId)&&foodNameKey(x.name)===foodNameKey(item.name));
  if(matches.length!==1)return null;
  const saved=matches[0],g=quantity(saved.g);
  if(!g)return null;
  const per100=saved.per100||scaleNutrition(nutrientValues(saved.n),100/g);
  return toPreviewFood({...saved,g:item.g||g,per100,basis:saved.basis||'kayıtlı ürün'});
}
function foodPrompt(txt,nLabel,nMeal,knownNames=[]){
  const imgTxt=nLabel?`\nEkte ${nLabel} adet ürün besin değeri etiketi fotoğrafı var. Değerleri etiketten OKU (etikette hem 100 g hem porsiyon sütunu varsa 100 g sütununu kullan; yüzde yazıyorsa değil, miktarı al). Bu ürün için basis="etiket", conf="yüksek" yaz. Okuyamadığın değeri uydurma, null bırak. Gramajı kullanıcının yazdığı miktardan al; yazmadıysa etiketteki porsiyon gramajını kullan.\n`:'';
  const mealTxt=nMeal?`\nEkte ${nMeal} adet YEMEK FOTOĞRAFI var (tabak/porsiyon fotoğrafı; besin etiketi değil). Fotoğraftan şu sırayla çalış:
a) Görünen her yiyecek ve içecek için AYRI kalem çıkar; sos, yağ, peynir, ekmek, tatlandırıcı, içecek gibi görünen eklemeleri de say. Görünmeyen ama olası malzemeler için (pişirme yağı, yemeğin içi/altı) makul varsayım yap ve note'a yaz.
b) Porsiyonu referans nesnelerle ölç: standart yemek tabağı çapı ≈ 24-26 cm, çorba kasesi ≈ 14-16 cm çap / 250-300 ml, çatal ≈ 18-20 cm, çay bardağı 100 ml, su bardağı 200 ml, kutu içecek 330 ml, ekmek dilimi 25-30 g, avuç içi ≈ 8-9 cm. Referans nesne yoksa tipik bir porsiyon varsay ve note'a "referans nesne yok" yaz. Yığın yüksekliğini, kase derinliğini ve tabağın doluluk oranını hesaba kat.
c) "g" alanına en olası PİŞMİŞ/hazır hâl ağırlığını yaz (sıvıda ml). "gLow" ve "gHigh" alanlarına makul alt ve üst sınırı yaz; belirsizlik büyükse aralığı geniş tut, ama gLow ≤ g ≤ gHigh olsun.
d) Kullanıcı yazıyla gram ya da adet verdiyse yazıyı esas al; fotoğrafı yalnızca yiyeceğin ne olduğunu anlamak için kullan.
e) basis="fotoğraf" yaz. Porsiyon görsel tahmin olduğundan conf en fazla "orta"; yiyecek net tanınmıyorsa "düşük". Tanımadığın yiyeceği uydurma, note'a yaz.
f) Paketli ürün görünüyor ve markası okunuyorsa brand alanına yaz; etiket/barkod görünmüyorsa tipik ürün değerlerini kullan ve conf="düşük" yap.
`:'';
  return `Kullanıcının yazdığı yiyecek ve içecekleri tek tek ayır. Referans kaydı eşleşmemiş kalemlerde porsiyon gramajını ve 100 g (içeceklerde 100 ml) başına besin değerlerini tahmin et. Bir tahmini doğrulanmış veri olarak sunma.

Kurallar:
1. Kullanıcı rakam yazdıysa (gram, kalori, etiket değeri) bunu aynen kullan, kendi tahminin ile değiştirme.
2. Porsiyon belirtilmediyse tipik bir Türk porsiyonunu varsay. "g" alanına gram (sıvıda ml) yaz. Ölçüler: 1 su bardağı = 200 ml, 1 çay bardağı = 100 ml, 1 yemek kaşığı = 15 g, 1 tatlı kaşığı = 10 g, 1 çay kaşığı = 5 g, 1 dilim ekmek = 25-30 g, 1 orta yumurta = 50 g (kabuksuz), 1 tabak pilav = 200 g pişmiş.
3. Pişmiş / çiğ ayrımına dikkat et; değerler yazılan hale ait olsun. Yağ, şeker, sos gibi eklenen şeyleri unutma; gerekiyorsa ayrı kalem yap.
4. Markalı ürünse bilinen etiket değerlerini kullan; bilmiyorsan benzer ürünün tipik değerleriyle tahmin et ve conf="düşük" yap.
5. Değerler 100 g başınadır. Mikro besin değerlerini yalnızca etikette okunuyorsa ya da kaynakta bildiriliyorsa doldur. Diğerlerini null bırak. Kolesterol mg, selenyum ve D vitamini mcg cinsindendir. Retinol, folik asit, eklenmiş niasin ve sentetik E için formun açıkça yazılması gerekir. Yumurta akı, sarısı ve tam yumurtayı ayrı kalemlerde tut ve belirtilen gramajları aynen koru.
6. İç tutarlılık: kcal ≈ 4×protein + 4×karbonhidrat + 9×yağ (±%10); sat+mono+poly ≤ fat; sugar ≤ carbs; fiber ≤ carbs.
7. conf: "yüksek" (kullanıcının rakamı, etiket ya da çok bilinen standart besin), "orta", "düşük" (belirsiz ürün veya porsiyon). basis: "kullanıcı", "etiket", "veri tabanı" ya da "tahmin".
8. "search": USDA FoodData Central'da aranacak İngilizce, GENEL (markasız) besin adı; pişirme halini ekle (örn. "chicken breast cooked roasted", "rice white cooked", "egg whole boiled", "olive oil", "lentils cooked boiled"). Türk yemekleri ve karışık yemekler (menemen, mantı, lahmacun, çorba, börek vb.) ya da markalı ürünler için null yaz. "brand": markalı paketli ürünse marka ve ürün adı (örn. "Ülker Çikolatalı Gofret"), değilse null. "barcode": kullanıcı barkod numarası yazdıysa rakamları, yoksa null.
9. İçeceklerde (enerji içeceği, kola, gazoz, meyve suyu, süt, ayran, kahve, çay vb.) değerler 100 ml başınadır ve "g" alanına yazılan hacmi ml olarak aynen yaz (250 ml → 250; 1 kutu → kutu boyu, örn. 330/500; 1 su bardağı → 200). Markanın çeşidini ayırt et: şekerli ile şekersiz/zero/light/ultra aynı değildir (şekersiz içecek ≈ 0-5 kcal/100 ml; şekerli kola/enerji içeceği ≈ 40-47 kcal/100 ml). Enerji içeceğinde kafein miktarını note'a yaz.
${imgTxt}${mealTxt}
${knownNames.length?`Şu kalemlerin besin değerleri zaten referanstan bulundu: ${JSON.stringify(knownNames)}. Bu kalemlerde yalnızca adını ve porsiyon gramajını ver, per100 alanını boş bırak.`:''}
Anahtarlar ve birimler: ${KEYDOC}.
Sadece JSON döndür: {"items":[{"name":"kısa Türkçe ad","qty":"yazılan porsiyon","g":0,"conf":"orta","basis":"veri tabanı","note":"varsa kısa uyarı","gLow":0,"gHigh":0,"search":"chicken breast cooked roasted","brand":null,"barcode":null,"per100":{"kcal":0,"protein":0}}]} (per100 içinde yukarıdaki tüm anahtarlar bulunmalı).

Yazılan: ${txt||(nMeal&&!nLabel?'(yazı yok, yemek fotoğrafına bak)':'(yazı yok, etiket fotoğrafına bak)')}`;
}
function auditPrompt(txt,items,nMeal){
  return `Sen bağımsız bir besin değerleri denetçisisin. Aşağıda kullanıcının yazdığı metin ve bir asistanın çıkardığı JSON var. Her kalemi şu açılardan kontrol et; hatalıysa DÜZELT:
(1) Gramaj, yazılan porsiyonla gerçekçi mi? (porsiyon abartısı ya da eksikliği en sık hatadır)
(2) 100 g tahmini, verilen ürün ve hazırlanma şekliyle uyumlu mu? Sık hatalar: pişmiş-çiğ karışması, eklenen yağ/şeker/sosun unutulması, mg-mcg birim hatası.
(3) kcal ≈ 4×protein + 4×karbonhidrat + 9×yağ (±%10).
(4) Kullanıcının yazdığı rakamlar korunmuş mu?
(5) Kalem sayısını DEĞİŞTİRME: yalnızca verilen kalemleri kontrol et ve aynı sayıda kalem döndür.${nMeal?'\n(6) Ekte yemek fotoğrafı var: gramajları fotoğraftaki tabak/kap ve referans nesnelerle karşılaştır; gerçekçi değilse düzelt ve gLow/gHigh aralığını koru ya da güncelle.':''}
Emin olmadığın değeri değiştirme. Kesin bilmediğin mikro besin için null kullan.
Aynı şemayla düzeltilmiş JSON döndür ve "changes" dizisine kısa Türkçe notlar ekle (değişiklik yoksa boş dizi): {"items":[{"name":"","qty":"","g":0,"conf":"","basis":"","note":"","per100":{}}],"changes":["Pilav gramajı 300'den 200 g'a çekildi"]}

Kullanıcı yazısı: ${txt}
Asistanın JSON'u: ${JSON.stringify({items})}`;
}
const MICRO_KEYS=GROUPS.flatMap(g=>g[1]);
function toPreviewFood(i){
  const parsedGrams=quantity(i.g);
  const g=parsedGrams||100;
  const ref=i.ref||i.profile||null,useRef=!!(ref&&(i.profile||i.useRef));
  const per100=nutrientValues(useRef?ref.per100:i.per100);
  if(!useRef&&['tahmin','fotoğraf'].includes(i.basis)){
    for(const key of NK)if(!MACROS.includes(key)&&per100[key]===0)delete per100[key];
  }
  const energy=energyCheck(per100);
  const flags=[];
  const trace=useRef?ref.trace:i.nutritionTrace;
  if(useRef&&ref.trace?.length)flags.push('Kaynak bazı değerleri eser miktar olarak bildiriyor.');
  if(useRef&&ref.kcalDerived)flags.push('Kaynak kalori bildirmedi. Enerji makrolardan hesaplandı.');
  if(energy?.flagged)flags.push('Enerji ile makrolar arasında belirgin fark var. Kaynaktaki değerler korundu.');
  const lo=num(i.gLow),hi=num(i.gHigh),range=(lo>0&&hi>=lo&&lo<=g&&g<=hi&&hi/lo<=6)?[lo,hi]:null;
  const photo=i.basis==='fotoğraf';
  const refConfidence=['USDA','CoFID'].includes(ref?.source)?'yüksek':'orta';
  let conf=(useRef?(i.profile&&i.conf)||refConfidence:i.conf)||'orta';
  const incomplete=MACROS.some(k=>per100[k]===undefined&&!trace?.includes(k));
  if(conf==='yüksek'&&(photo||i.inferredReference||!parsedGrams||energy?.flagged||incomplete))conf='orta';
  if(conf!=='düşük'&&incomplete)flags.unshift('Bazı temel besin değerleri eksik. Etiketi veya kaynağı kontrol et.');
  const basis=useRef?ref.source:(i.basis||'tahmin');
  return {name:String(i.name),qty:String(i.qty||''),g,range,photo,conf,basis,note:String(i.note||''),flags,per100,confidenceReason:i.confidenceReason,
    invalidGrams:!parsedGrams,gramsInput:parsedGrams?undefined:String(i.g??''),inferredReference:i.inferredReference,
    energyMismatch:energy?.flagged,referenceUnavailable:i.referenceUnavailable,
    n:portionNutrition(per100,g),saved:false,ref,useRef,foodId:useRef?ref.id:(i.foodId||null),nutritionTrace:trace,nutritionPartial:useRef?ref.partial:i.nutritionPartial,
    missing:useRef?MICRO_KEYS.filter(k=>per100[k]===undefined).length:0,raw:i};
}
function withRef(item,result){
  const ref=result?.ref?.profile;
  if(!ref)return item;
  const useRef=!!result.ref.accepted;
  return {...item,ref,useRef,...(useRef&&{inferredReference:true,note:result.ref.note||''})};
}
function barcodeItem(p){
  const name=[p.brand,p.name].filter(Boolean).join(' ')||'Ürün '+p.id;
  return toPreviewFood({name,qty:p.quantity?('Paket: '+p.quantity):'',g:p.servingG||100,conf:'orta',
    basis:'Open Food Facts',per100:p.per100,profile:p.profile,
    note:p.servingG?'Open Food Facts topluluk verisi; paketteki etikete göre kontrol et.':'Porsiyon bilgisi yok; miktarı (g) kendin gir.'});
}
function mealFromPreview(item,type){
  const meal={v:3,type,name:item.name,qty:`${f1(item.g)} g`,conf:item.conf,basis:item.basis,nutritionEvidence:nutritionEvidence(item.basis,item.foodId),
    nutritionTrace:item.nutritionTrace,nutritionPartial:item.nutritionPartial};
  if(item.foodId){meal.foodId=item.foodId;if(item.note)meal.note=item.note}
  const reason=foodConfidenceReason(item);
  if(reason)meal.confidenceReason=reason;
  return applyMealNutrition(meal,item.g,item.per100);
}
async function addShortcutMeal(record,library=false){
  const date=V.date,type=V.mealType,user=AUTH.cur;
  const grams=quantity(record.g);
  const evidence=mealEvidence(record);
  let meal;
  try{
    if(grams&&!record.foodId&&(evidence==='estimate'||(evidence==='unknown'&&record.conf==='düşük'))){
      const {items,issues,remaining}=await lookupMealText(`${grams} g ${record.name}`,true);
      const item=items.length===1&&!issues?.length&&!remaining?.length&&items[0];
      if(item?.profile&&item.g===grams)meal=mealFromPreview(toPreviewFood(item),type);
    }
  }catch(e){toast(errMsg(e));return}
  if(AUTH.cur!==user)return;
  if(!meal&&library)meal=record.v===3?mealFromPreview(record,type):{v:2,type,name:record.name,qty:`${f1(record.g)} g`,g:record.g,conf:'orta',basis:'kayıtlı ürün',...clone(record.n)};
  if(!meal)meal={...clone(record),type};
  delete meal.nutritionCorrectionId;
  getDay(date).meals.push(meal);save(date);render();
}
/* ---------- kamera: barkod tarama ve fotoğraf çekme ---------- */
let ZXP=null;
function loadZX(){
  if(window.ZXing)return Promise.resolve(window.ZXing);
  return ZXP||(ZXP=new Promise((res,rej)=>{
    const sc=document.createElement('script');sc.src='/zxing.min.js';
    sc.onload=()=>res(window.ZXing);
    sc.onerror=()=>{ZXP=null;rej({message:'Barkod okuyucu yüklenemedi; internet bağlantını kontrol et.'})};
    document.head.appendChild(sc);
  }));
}
const BC_FORMATS=['ean_13','ean_8','upc_a','upc_e'];
/* Okuyucu: tarayıcının yerleşik BarcodeDetector'ı varsa o, yoksa ZXing (her cihazda çalışır).
   detect(kaynak) -> [{code,fmt}] */
async function makeDetector(){
  if('BarcodeDetector' in window){
    try{
      const sup=await BarcodeDetector.getSupportedFormats(),want=BC_FORMATS.filter(f=>sup.includes(f));
      if(want.length){const d=new BarcodeDetector({formats:want});
        return {name:'yerleşik',detect:async src=>(await d.detect(src)).map(x=>({code:x.rawValue,fmt:x.format}))}}
    }catch(e){/* ZXing'e düş */}
  }
  const Z=await loadZX();
  const hints=new Map();
  hints.set(Z.DecodeHintType.POSSIBLE_FORMATS,[Z.BarcodeFormat.EAN_13,Z.BarcodeFormat.EAN_8,Z.BarcodeFormat.UPC_A,Z.BarcodeFormat.UPC_E]);
  hints.set(Z.DecodeHintType.TRY_HARDER,true);
  const reader=new Z.MultiFormatReader();reader.setHints(hints);
  const FM={};FM[Z.BarcodeFormat.EAN_13]='ean_13';FM[Z.BarcodeFormat.EAN_8]='ean_8';FM[Z.BarcodeFormat.UPC_A]='upc_a';FM[Z.BarcodeFormat.UPC_E]='upc_e';
  const cv=document.createElement('canvas'),cx=cv.getContext('2d',{willReadFrequently:true});
  const tryDecode=(gray,w,h)=>{
    try{const r=reader.decode(new Z.BinaryBitmap(new Z.HybridBinarizer(new Z.RGBLuminanceSource(gray,w,h))));return {code:r.getText(),fmt:FM[r.getBarcodeFormat()]||''}}
    catch(e){return null}
  };
  return {name:'zxing',detect:async src=>{
    const w0=src.videoWidth||src.width,h0=src.videoHeight||src.height;
    if(!w0||!h0)return [];
    const sc=Math.min(1,1280/Math.max(w0,h0)),w=Math.round(w0*sc),h=Math.round(h0*sc);
    cv.width=w;cv.height=h;cx.drawImage(src,0,0,w,h);
    const px=cx.getImageData(0,0,w,h).data,gray=new Uint8ClampedArray(w*h);
    for(let i=0,j=0;i<px.length;i+=4,j++)gray[j]=(px[i]*77+px[i+1]*150+px[i+2]*29)>>8;
    let r=tryDecode(gray,w,h);
    if(!r){ // barkod dik tutulmuş olabilir: 90° döndürüp tekrar dene
      const rot=new Uint8ClampedArray(w*h);
      for(let y=0;y<h;y++)for(let x=0;x<w;x++)rot[x*h+(h-1-y)]=gray[y*w+x];
      r=tryDecode(rot,h,w);
    }
    return r?[r]:[];
  }};
}
// Okunan ham değerleri doğrula (kontrol hanesi); geçersizse null
const bcAccept=(list)=>{for(const x of list||[]){const c=window.BCU?BCU.accept(x.code,x.fmt):String(x.code||'').replace(/\D/g,'');if(c)return c}return null};
const camStream=()=>navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1920},height:{ideal:1080}},audio:false});
function camOverlay(inner){
  const ov=document.createElement('div');
  ov.style.cssText='position:fixed;inset:0;z-index:20;background:#000;display:flex;flex-direction:column';
  ov.innerHTML=inner;document.body.appendChild(ov);return ov;
}
async function scanBarcode(){
  if(!camOk()){toast('Bu tarayıcıda kamera kullanılamıyor; numarayı elle yaz ya da fotoğraftan oku.');return}
  const ov=camOverlay('<video playsinline muted autoplay style="flex:1;width:100%;min-height:0;object-fit:cover"></video><div id="bcm" style="padding:14px;text-align:center;color:#fff;font-size:14px">Barkodu çerçevenin ortasına getir, sabit tut</div><button class="btn" id="bcx" style="margin:0 14px calc(14px + env(safe-area-inset-bottom,0px))">Vazgeç</button>');
  const video=ov.querySelector('video'),msg=ov.querySelector('#bcm');let stream=null,stop=false;
  const done=()=>{stop=true;try{stream&&stream.getTracks().forEach(t=>t.stop())}catch(e){}ov.remove()};
  ov.querySelector('#bcx').onclick=done;
  try{
    msg.textContent='Kamera ve okuyucu hazırlanıyor…';
    const det=await makeDetector();
    stream=await camStream();video.srcObject=stream;await video.play();
    msg.textContent='Barkodu çerçevenin ortasına getir, sabit tut';
    const t0=Date.now();let last=null,hits=0;
    while(!stop){
      let code=null;
      try{code=bcAccept(await det.detect(video))}catch(e){}
      if(code){hits=(code===last)?hits+1:1;last=code;if(hits>=2){done();V.bc.code=code;V.bc.open=true;await A.bcsearch();return}}
      else{last=null;hits=0}
      if(Date.now()-t0>12000)msg.textContent='Okunmuyor mu? Işığı artır, barkodu yaklaştır/uzaklaştır; olmazsa numarayı elle yaz.';
      await new Promise(r=>setTimeout(r,180));
    }
  }catch(e){done();toast(e&&e.message&&!/Permission|NotAllowed|NotFound|denied/i.test(e.message)?e.message:'Kameraya erişilemedi; izin ver ya da numarayı elle yaz.')}
}
// Fotoğraftan barkod oku (canlı tarama zorlaşırsa)
async function barcodeFromFile(f){
  const det=await makeDetector(),bmp=await createImageBitmap(f);
  let code=bcAccept(await det.detect(bmp));
  if(!code){ // büyük görseli küçültüp bir daha dene
    const sc=Math.min(1,1000/Math.max(bmp.width,bmp.height)),c=document.createElement('canvas');
    c.width=Math.round(bmp.width*sc);c.height=Math.round(bmp.height*sc);c.getContext('2d').drawImage(bmp,0,0,c.width,c.height);
    code=bcAccept(await det.detect(c));
  }
  return code;
}
/* Uygulama içi kamera: deklanşörle fotoğraf çeker; "Galeriden seç" ile dosya da alınır. */
function cameraCapture(hint){
  return new Promise(async resolve=>{
    const ov=camOverlay(`<video playsinline muted autoplay style="flex:1;width:100%;min-height:0;object-fit:cover"></video>
      <div style="padding:10px 14px;text-align:center;color:#fff;font-size:14px">${esc(hint)}</div>
      <div style="display:flex;gap:10px;margin:0 14px calc(14px + env(safe-area-inset-bottom,0px))">
        <button class="btn alt" id="camx">Vazgeç</button>
        <button class="btn" id="camg" style="flex:1" disabled>📸 Çek</button>
        <label class="btn alt filebtn" style="color:var(--ink)">Galeri<input type="file" accept="${esc(imgAccept())}" id="camf" style="display:none"></label></div>`);
    const video=ov.querySelector('video');let stream=null,fin=false;
    const end=v=>{if(fin)return;fin=true;try{stream&&stream.getTracks().forEach(t=>t.stop())}catch(e){}ov.remove();resolve(v)};
    ov.querySelector('#camx').onclick=()=>end(null);
    ov.querySelector('#camf').onchange=e=>end((e.target.files||[])[0]||null);
    ov.querySelector('#camg').onclick=()=>{
      const c=document.createElement('canvas');c.width=video.videoWidth;c.height=video.videoHeight;
      c.getContext('2d').drawImage(video,0,0);
      c.toBlob(b=>end(b),'image/jpeg',.92);
    };
    try{stream=await camStream();video.srcObject=stream;await video.play();ov.querySelector('#camg').disabled=false}
    catch(e){toast('Kameraya erişilemedi; izin ver ya da "Galeri" ile fotoğraf seç.')}
  });
}

/* ---------- Bugün ---------- */
function freqFoods(){
  const foods=new Map();
  for(const month of Object.values(S.months)) for(const [date,day] of Object.entries(month.days||{})) for(const item of day.meals||[]){
    const name=foodNameKey(item.name);
    if(!name||(item.v===3&&!quantity(item.g)))continue;
    const ownValues=['manual','label'].includes(mealEvidence(item));
    const key=item.foodId||(ownValues?JSON.stringify([name,item.per100||nutrientValues(item)]):name);
    const entry=foods.get(key)||{count:0,date:'',it:item,ownValues};
    entry.count++;
    if(date>=entry.date){entry.date=date;entry.it=item}
    foods.set(key,entry);
  }
  const frequent=[...foods.values()].filter(food=>food.count>=2);
  const verifiedNames=new Set(frequent.filter(food=>food.it.foodId).map(food=>foodNameKey(food.it.name)));
  return frequent.filter(food=>food.it.foodId||food.ownValues||!verifiedNames.has(foodNameKey(food.it.name)))
    .sort((a,b)=>b.count-a.count||b.date.localeCompare(a.date)).slice(0,8);
}
function waterCard(d){
  const ml=waterSum(d),goal=waterGoal(),p=ml/goal*100;
  return `<div class="card"><div class="row between"><h3>Su</h3><span class="mut small num">hedef ${goal} ml</span></div>
  <div class="row" style="align-items:flex-end;margin-top:6px"><div class="num" style="font-size:40px;font-weight:700;line-height:1">${(ml/1000).toFixed(2).replace('.',',')}<span class="mut" style="font-size:16px"> L</span></div><div class="mut small" style="margin-bottom:3px">${r0(ml)} / ${goal} ml · %${r0(p)}</div></div>
  <div class="bar" style="margin-top:10px"><i style="width:${Math.min(100,p)}%;background:var(--water)"></i></div>
  <div class="btnrow" style="margin-top:12px">${[200,330,500,750].map(v=>`<button class="btn alt sm" data-a="wadd" data-v="${v}">+${v}</button>`).join('')}<button class="btn alt sm" data-a="wundo" ${ml?'':'disabled'} aria-label="Son eklemeyi geri al">↶ Geri al</button></div>
  <div class="row" style="margin-top:8px"><input id="wc" inputmode="numeric" placeholder="Farklı miktar (ml)" aria-label="Özel su miktarı"><button class="btn sm" style="min-width:70px" data-a="wcustom">Ekle</button></div></div>`;
}
/* ---------- antrenman günlüğü ----------
   Günün kaydında: day.lift = { rest:true }  ya da  { ex:[ { n:'Squat', s:[ {w:60,r:8}, … ] } ] }  (w: kg, r: tekrar).
   Mevcut alanlara dokunulmaz; eski 'workouts'/'programs' alanları kullanılmaz. */
const LIFT_COMMON=['Squat','Bench press','Deadlift','Overhead press','Barbell row','Barfiks','Chin-up','Paralel (dips)','Lat pulldown','Seated cable row','Dumbbell bench press','Incline bench press','Incline dumbbell press','Dumbbell shoulder press','Lateral raise','Face pull','Biceps curl','Hammer curl','Preacher curl','Triceps pushdown','Skull crusher','Overhead triceps extension','Leg press','Romanian deadlift','Front squat','Hack squat','Lunge','Bulgarian split squat','Leg extension','Leg curl','Calf raise','Hip thrust','Cable fly','Pec deck','Dumbbell row','T-bar row','Shrug','Good morning','Push-up','Cable crunch'];
const normEx=s=>String(s||'').trim().toLocaleLowerCase('tr-TR').replace(/\s+/g,' ');
const liftOf=d=>getDayRO(d).lift||null;
const e1rm=(w,r)=>w>0?(r<=1?w:w*(1+Math.min(r,12)/30)):0;          // Epley; 12 tekrarın üstü sınırlanır
const setScore=x=>x.w>0?e1rm(x.w,x.r):x.r;                           // ağırlıksız harekette ölçüt tekrar sayısı
const bestOf=sets=>sets.reduce((a,x)=>Math.max(a,setScore(x)),0);
const setTxt=x=>(x.w>0?f1(x.w)+'×':'')+r0(x.r)+(x.f?'🔥':'');   // 🔥: tükeniş seti
function liftHistory(){ // { 'squat': { name, s:[{d, sets:[{w,r}]}] (tarihe göre artan) } }
  const m={};
  Object.keys(S.months).forEach(k=>{const days=(S.months[k]||{}).days||{};Object.keys(days).forEach(d=>{
    const L=days[d]&&days[d].lift;if(!L||!Array.isArray(L.ex))return;
    L.ex.forEach(e=>{
      const key=normEx(e&&e.n);if(!key)return;
      const sets=(e.s||[]).map(x=>({w:num(x.w),r:num(x.r),f:!!x.f})).filter(x=>x.r>0);if(!sets.length)return;
      (m[key]=m[key]||{name:e.n,s:[]}).s.push({d,sets});
    });
  })});
  Object.values(m).forEach(x=>x.s.sort((a,b)=>a.d<b.d?-1:a.d>b.d?1:0));
  return m;
}
const exUnit=h=>h.s.some(q=>q.sets.some(x=>x.w>0))?'kg':'tekrar';
const planDays=()=>{if(!S.plan||typeof S.plan!=='object'||!S.plan.days)S.plan={days:{}};return S.plan.days};
function compactSumTxt(e){
  const v=(e.s||[]).map(x=>({w:num(x.w),r:num(x.r),f:!!x.f})).filter(x=>x.r>0);
  if(!v.length)return '';
  const reps=v.reduce((a,x)=>a+x.r,0),vol=v.reduce((a,x)=>a+x.w*x.r,0);
  return `${v.length} set · ${reps} tekrar${vol>0?' · '+r0(vol).toLocaleString('tr-TR')+' kg hacim':''}${v.some(x=>x.f)?' · 🔥 tükeniş':''}`;
}
function liftSumTxt(d){
  const L=liftOf(d);let vol=0,nset=0;
  ((L&&L.ex)||[]).forEach(e=>(e.s||[]).forEach(x=>{if(num(x.r)>0){nset++;vol+=num(x.w)*num(x.r)}}));
  return nset?`${nset} set · ${r0(vol).toLocaleString('tr-TR')} kg hacim`:'';
}
/* ---------- antrenman programı: haftanın her günü için dinlenme ya da hareket listesi (set sayısıyla) ----------
   Ayrı bir 'plan' kaydında tutulur: S.plan = { since:'YYYY-MM-DD', days:{ 0..6 (0=Pazar): { t:'train'|'rest', name, ex:[{n, s}] } } } */
const WD_ORDER=[1,2,3,4,5,6,0];
const WD_NAME=['Pazar','Pazartesi','Salı','Çarşamba','Perşembe','Cuma','Cumartesi'];
const planActive=()=>Object.values((S.plan&&S.plan.days)||{}).some(x=>x&&x.t==='train'&&(x.ex||[]).length>0);
// o tarihte hangi haftanın gününün programı geçerli: normalde tarihin kendi günü; "Programı değiştir" ile iki gün bu hafta için yer değiştirebilir (S.plan.over)
const planWd=d=>{const o=S.plan&&S.plan.over&&S.plan.over[d];return o!==undefined&&o!==null&&+o>=0&&+o<=6?+o:parseD(d).getDay()};
const planDay=d=>(S.plan&&S.plan.days&&S.plan.days[planWd(d)])||null;
const weekDates=d=>{const st=addDays(d,-((parseD(d).getDay()+6)%7));return Array.from({length:7},(_,i)=>addDays(st,i))}; // pazartesi başlangıçlı hafta
const planLabel=d=>{const p=planDay(d);return p&&p.t==='train'&&(p.ex||[]).length?(p.name||'Antrenman')+' · '+p.ex.length+' hareket':'Dinlenme'};
// plan değişince o günün antrenman kaydını yeni programa uydur: girilmiş set varsa korunur, boş hareketler yeni programa göre yenilenir
function syncLiftToPlan(d){
  const day=getDay(d),L=day.lift;if(!L)return;
  if(!liftDone(L)){delete day.lift;save(d);return}
  const want=planExercises(d);
  L.ex=(L.ex||[]).filter(e=>(e.s||[]).some(x=>num(x.r)>0)||want.some(w=>normEx(w.n)===normEx(e.n)));
  want.forEach(w=>{if(!L.ex.some(e=>normEx(e.n)===normEx(w.n)))L.ex.push(w)});
  save(d);
}
function swapCard(d){
  if(!planActive())return '';
  const wk=weekDates(d),over=(S.plan&&S.plan.over)||{},changed=wk.some(x=>over[x]!==undefined);
  const open=V.swapOpen;
  let h=`<div class="card"><div class="row between"><h3>🔁 Programı değiştir</h3><button class="chip ${open?'on':''}" style="margin:0" data-a="swapopen">${open?'Kapat':'Gün seç'}</button></div>
    <p class="mut small" style="margin:6px 0 0">${d===TODAY?'Bugün':esc(dlabel(d))} programda <b>${esc(planLabel(d))}</b> yazıyor. Başka günün antrenmanını yaptıysan seç; iki gün bu hafta için programlarını takas eder.</p>`;
  if(open){
    h+=`<div style="margin-top:10px">${wk.map(x=>{const cur=x===d,ov=over[x]!==undefined;
      return `<button class="chip ${cur?'on':''}" style="display:block;width:100%;text-align:left;margin:6px 0 0;padding:10px 12px" data-a="swapday" data-d="${x}" ${cur?'disabled':''}><b>${esc(WD_NAME[parseD(x).getDay()])}</b> ${x===TODAY?'(bugün)':''}<span class="mut"> · ${esc(planLabel(x))}${ov?' · değiştirildi':''}</span>${cur?' · şu an':''}</button>`}).join('')}</div>
    <p class="mut small" style="margin:8px 0 0">Örnek: bugün Salı programını yaptıysan <b>Salı</b>'ya dokun; bugün Salı'nın, Salı da bugünün programını alır.</p>`;
  }
  if(changed)h+=`<div class="row" style="margin-top:10px;gap:8px;flex-wrap:wrap;align-items:center"><span class="small" style="color:var(--carb)">Bu haftanın programı değiştirildi.</span><button class="chip" style="margin:0" data-a="swapreset">↩ Eski düzene döndür</button></div>`;
  return h+'</div>';
}
// 'train' | 'rest' | null (program yok ya da program öncesi bir gün: her gün sorulur)
function planKind(d){
  if(!planActive()||d<(S.plan.since||'0000-00-00'))return null;
  const p=planDay(d);return p&&p.t==='train'&&(p.ex||[]).length?'train':'rest';
}
// kilo programdaki değerle önceden dolar (düzenlenebilir); tekrar boş kalır, tekrar girilmeyen set kayda sayılmaz
const planExercises=d=>{const p=planDay(d);return p&&p.t==='train'?(p.ex||[]).map(e=>({n:e.n,s:Array.from({length:Math.max(1,Math.min(10,Math.round(+e.s)||3))},()=>({w:e.w>0?e.w:'',r:''}))})):[]};
const planTarget=(d,name)=>{const p=planDay(d);return p&&p.t==='train'?(p.ex||[]).find(e=>normEx(e.n)===normEx(name))||null:null};
const liftHas=L=>!!L&&!!(L.rest||L.skip||(L.ex||[]).some(e=>(e.s||[]).some(x=>num(x.r)>0)));
const rirRow=(e,i)=>`<div class="row" style="gap:8px;margin-top:8px;align-items:center"><span class="small mut" style="font-weight:600;white-space:nowrap">💪 RIR</span><select data-i="rir" data-e="${i}" aria-label="${esc(e.n)} için RIR: sonda kaç tekrar daha yapabilirdin" style="flex:1"><option value="">kaç tekrar daha yapabilirdin?</option>${[[0,'0 · tükendim, hiç yapamazdım'],[1,'1 tekrar daha'],[2,'2 tekrar daha'],[3,'3 tekrar daha'],[4,'4+ · kolaydı']].map(([v,l])=>`<option value="${v}" ${e.rir!==undefined&&e.rir!==''&&+e.rir===v?'selected':''}>${l}</option>`).join('')}</select></div>`;
function liftCard(d){
  const who=d===TODAY?'Bugün':dlabel(d),kind=planKind(d),pd=planDay(d);
  let L=liftOf(d);
  // programdaki antrenman günü: hareketleri uygulama kendisi yazar, sen yalnızca kilo ve tekrar girersin
  if(kind==='train'&&!L&&d===TODAY){getDay(d).lift={ex:planExercises(d)};L=liftOf(d)}
  if(kind==='train'&&!L)return `<div class="card"><h3>🏋 ${esc(who)} antrenman${pd.name?' · '+esc(pd.name):''}</h3>
    <p class="mut small" style="margin:6px 0 0">Programa göre: ${pd.ex.map(e=>esc(e.n)).join(', ')}</p>
    <div class="row" style="gap:10px;margin-top:10px"><button class="btn" style="flex:1" data-a="liftplan">🏋 Setleri gir</button><button class="btn alt" style="flex:1" data-a="liftskip">⏭ Yapmadım</button></div></div>`;
  if(kind==='rest'&&(!L||L.rest))return `<div class="card"><div class="row between"><h3>😴 Dinlenme günü</h3><button class="chip" style="margin:0" data-a="liftyes">Yine de antrenman gir</button></div>
    <p class="mut small" style="margin:6px 0 0">Programına göre ${d===TODAY?'bugün':'bu gün'} dinlenme; soru sormuyorum.</p></div>`;
  if(!L)return `<div class="card"><h3>${esc(who)} antrenman yaptın mı?</h3>
    <div class="row" style="gap:10px;margin-top:10px"><button class="btn" style="flex:1" data-a="liftyes">🏋 Yaptım</button><button class="btn alt" style="flex:1" data-a="liftrest">😴 Dinlenme günü</button></div></div>`;
  if(L.rest)return `<div class="card"><div class="row between"><h3>😴 Dinlenme günü</h3><button class="chip" style="margin:0" data-a="liftreset">Değiştir</button></div></div>`;
  if(L.skip)return `<div class="card"><div class="row between"><h3>⏭ Bu günün antrenmanı atlandı</h3><button class="chip" style="margin:0" data-a="liftreset">Değiştir</button></div></div>`;
  const H=liftHistory(),ex=L.ex||[];
  const mine=new Set(Object.keys(H));
  const opts=[...Object.values(H).map(h=>h.name),...LIFT_COMMON.filter(n=>!mine.has(normEx(n)))];
  const blocks=ex.map((e,i)=>{
    const sets=e.s||[],valid=sets.map(x=>({w:num(x.w),r:num(x.r)})).filter(x=>x.r>0);
    const h=H[normEx(e.n)],before=h?h.s.filter(q=>q.d<d):[],prev=before[before.length-1];
    const best=bestOf(valid),prevBest=before.reduce((a,q)=>Math.max(a,bestOf(q.sets)),0);
    const pr=before.length&&best>0&&best>prevBest;
    const tg=planTarget(d,e.n),tgR=tg&&tg.r>0?tg.r:'tekrar';
    // tek satır (Set × Tekrar @ Kilo [+ tükeniş]) girişi: setler aynı biçimdeyse (son set tükeniş olabilir) gösterilir; aksi hâlde set set
    const nS=sets.length,lastS=sets[nS-1],first=sets[0]||{};
    const eq=(a,b)=>String(a.w??'')===String(b.w??'')&&String(a.r??'')===String(b.r??'');
    const shape=nS===0||(sets.slice(0,-1).every(x=>eq(x,first)&&!x.f)&&String(lastS.w??'')===String(first.w??'')&&(!!lastS.f||eq(lastS,first)));
    const compact=!e.d&&shape;
    const failV=nS&&lastS.f?(lastS.r??''):'',repsV=nS&&!(nS===1&&lastS.f)?first.r:'',kgV=nS?first.w:'';
    return `<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)">
      <div class="row between"><b>${esc(e.n)}</b>${pr?'<span class="chip on" style="margin:0">🎉 Yeni rekor</span>':''}<button class="ghost" data-a="exdel" data-e="${i}" aria-label="${esc(e.n)} hareketini sil">✕</button></div>
      ${tg&&(tg.r>0||tg.w>0)?`<div class="mut small" style="margin-top:4px">🎯 Hedef: <span class="num">${tg.s||3}${tg.r>0?'×'+tg.r:' set'}${tg.w>0?' · '+f1(tg.w)+' kg':''}</span>${tg.r>0?` <button class="chip" style="margin:0 0 0 6px" data-a="plantick" data-e="${i}">✅ Hedefteki gibi</button>`:''}</div>`:''}
      ${prev?`<div class="mut small" style="margin-top:4px">Geçen sefer (${esc(dmid(prev.d))}): <span class="num">${prev.sets.map(setTxt).join(' · ')}</span> <button class="chip" style="margin:0 0 0 6px" data-a="copylast" data-e="${i}">↺ Kopyala</button></div>`:''}
      ${rirRow(e,i)}
      ${compact?`<div class="row" style="gap:6px;margin-top:8px;align-items:flex-end">
        <div style="flex:1;min-width:0"><div class="small mut" style="font-weight:600">Set</div><input inputmode="numeric" data-i="cs" data-e="${i}" value="${nS||''}" placeholder="3" aria-label="Set sayısı"></div>
        <span class="mut" style="padding-bottom:13px">×</span>
        <div style="flex:1;min-width:0"><div class="small mut" style="font-weight:600">Tekrar</div><input inputmode="numeric" data-i="cr" data-e="${i}" value="${repsV===''||repsV==null?'':esc(repsV)}" placeholder="${esc(tgR)}" aria-label="Kaç tekrar"></div>
        <span class="mut" style="padding-bottom:13px">@</span>
        <div style="flex:1.2;min-width:0"><div class="small mut" style="font-weight:600">Kilo (kg)</div><input inputmode="decimal" data-i="cw" data-e="${i}" value="${kgV===''||kgV==null?'':esc(kgV)}" placeholder="kaç kg" aria-label="Kaç kilo (kg)"></div></div>
        <div style="margin-top:8px"><div class="small mut" style="font-weight:600">🔥 Tükeniş (isteğe bağlı)</div>
          <input inputmode="numeric" data-i="cf" data-e="${i}" value="${failV===''?'':esc(failV)}" placeholder="son sette kaç tekrar yaptın?" aria-label="Tükeniş setinde tekrar sayısı"></div>
        <div class="mut small num" id="csum${i}" style="margin-top:6px">${compactSumTxt(e)}</div>
        <button class="chip" style="margin:8px 0 0" data-a="liftdetail" data-e="${i}">Setleri ayrı ayrı gir</button>`
      :`<div class="row mut small" style="gap:6px;margin-top:8px"><span style="width:20px"></span><span style="flex:1;font-weight:600">Kilo (kg)</span><span style="width:10px"></span><span style="flex:1;font-weight:600">Tekrar</span><span style="width:34px;flex:none">🔥</span><span style="width:34px;flex:none"></span></div>
      ${sets.map((x,j)=>`<div class="row" style="gap:6px;margin-top:6px"><span class="mut small num" style="width:20px">${j+1}.</span>
        <input inputmode="decimal" data-i="lw" data-e="${i}" data-j="${j}" value="${x.w===''||x.w==null?'':esc(x.w)}" placeholder="kaç kg" aria-label="${j+1}. set kilo (kg)">
        <span class="mut">×</span>
        <input inputmode="numeric" data-i="lr" data-e="${i}" data-j="${j}" value="${x.r===''||x.r==null?'':esc(x.r)}" placeholder="${esc(tgR)}" aria-label="${j+1}. set tekrar">
        <button class="ghost" style="${x.f?'':'opacity:.35'};width:34px;flex:none" data-a="setfail" data-e="${i}" data-j="${j}" aria-pressed="${!!x.f}" aria-label="${j+1}. sette tükenişe gittim">🔥</button>
        <button class="ghost" data-a="setdel" data-e="${i}" data-j="${j}" aria-label="${j+1}. seti sil">✕</button></div>`).join('')}
      <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:8px"><button class="chip" style="margin:0" data-a="setadd" data-e="${i}">＋ Set</button>${shape?`<button class="chip" style="margin:0" data-a="liftcompact" data-e="${i}">Tek satırda gir</button>`:''}</div>`}</div>`;
  }).join('');
  return `<div class="card"><div class="row between"><h3>🏋 ${esc(who)} antrenman${kind==='train'&&pd&&pd.name?' · '+esc(pd.name):''}</h3><span class="mut small num" id="liftsum">${liftSumTxt(d)}</span></div>
    <button class="btn full" style="margin-top:12px" data-a="workoutopen">▶ Antrenman modunu aç</button>
    ${kind==='train'&&ex.some(e=>{const t=planTarget(d,e.n);return t&&t.r>0})?`<button class="btn alt full" style="margin-top:10px" data-a="plantickall">✅ Hepsini programdaki gibi yaptım</button><p class="mut small" style="margin:6px 0 0">Farklı yaptıysan sonra satırları düzelt; kilo ve tekrar kutuları programdaki hedefle dolar.</p>`:''}
    ${ex.length?restBar():''}${blocks||'<p class="mut small" style="margin:8px 0 0">Bir hareket ekleyerek başla.</p>'}
    <datalist id="exlist">${opts.map(n=>`<option value="${esc(n)}">`).join('')}</datalist>
    <div class="row" style="margin-top:14px"><input id="exnew" data-i="exnew" list="exlist" placeholder="Hareket ekle (örn. Squat)" aria-label="Hareket adı" autocomplete="off" maxlength="40"><button class="btn sm" style="min-width:70px" data-a="exadd">Ekle</button></div>
    <p class="mut small" style="margin:6px 0 0">Her sete <b>kaç kiloyla</b> yaptığını ve <b>kaç tekrar</b> yaptığını yaz; güç analizi bu kilolara göre hesaplanır. Vücut ağırlığıyla yapılan harekette (barfiks, şınav) kiloyu boş bırak.</p>
    <div class="row" style="gap:8px;flex-wrap:wrap;margin-top:12px"><button class="chip" style="margin:0" data-a="liftreset">Bu günün antrenmanını sıfırla</button>${kind==='train'?`<button class="chip" style="margin:0" data-a="liftskip">⏭ ${d===TODAY?'Bugün':'Bu gün'} yapmadım</button>`:''}</div></div>`;
}
function viewWorkout(){
  const d=V.date,L=liftOf(d),ex=L&&Array.isArray(L.ex)?L.ex:[],ix=Math.max(0,Math.min(V.workoutIndex||0,ex.length-1)),e=ex[ix];
  const H=liftHistory(),h=e&&H[normEx(e.n)],before=h?h.s.filter(q=>q.d<d):[],prev=before[before.length-1],target=e&&planTarget(d,e.n);
  const completed=ex.reduce((a,x)=>a+(x.s||[]).filter(s=>num(s.r)>0).length,0),total=ex.reduce((a,x)=>a+(x.s||[]).length,0);
  const opts=[...Object.values(H).map(x=>x.name),...LIFT_COMMON.filter(n=>!H[normEx(n)])];
  return `<div class="workout">${dayNav()}<div class="row between"><h2 style="margin:2px 0 0">Antrenman modu</h2><button class="btn alt sm" data-a="workoutclose">Kapat</button></div>
    ${planActive()?`<div class="card" style="margin-top:14px"><div class="row between"><h3>📅 Yapılacak program</h3><button class="btn alt sm" data-a="workoutprogramopen" aria-expanded="${!!V.workoutProgramOpen}">${V.workoutProgramOpen?'Kapat':'Program seç'}</button></div><p class="small mut">${esc(dlabel(d))} kaydı · ${esc(WD_NAME[planWd(d)])} programı${planDay(d)&&planDay(d).name?' · '+esc(planDay(d).name):''}</p><p class="note">Örneğin cuma günü pazartesi programını seçebilirsin; kayıt tarihi cuma kalır ve diğer gün değişmez.</p>${V.workoutProgramOpen?`<div class="btnrow">${WD_ORDER.map(w=>{const p=(S.plan.days||{})[w];if(!p||p.t!=='train'||!(p.ex||[]).length)return '';return `<button class="chip ${planWd(d)===w?'on':''}" data-a="workoutprogram" data-w="${w}" aria-pressed="${planWd(d)===w}">${esc(WD_NAME[w])}${p.name?' · '+esc(p.name):''}</button>`}).join('')}</div>`:''}</div>`:''}
    ${L&&(L.rest||L.skip)?`<div class="card" style="margin-top:14px"><h3>Bu gün dinlenme veya atlama olarak işaretlenmiş</h3><p class="mut small">İstersen bu durumu değiştirip antrenman başlatabilirsin.</p><button class="btn alt sm" data-a="workoutresume">Antrenman başlat</button></div>`:`<div class="card workout-progress"><div class="row between"><span class="mut small">İlerleme</span><b class="num">${completed} / ${total} set</b></div>${bar(total?completed/total*100:0,'var(--fat)')}</div>
    ${ex.length?`<div class="workout-nav" aria-label="Hareketler">${ex.map((x,i)=>`<button class="chip ${i===ix?'on':''}" data-a="workoutselect" data-e="${i}" ${i===ix?'aria-current="true"':''}>${i+1}. ${esc(x.n)}</button>`).join('')}</div>`:''}
    ${e?`<div class="card workout-exercise"><div class="mut small">Hareket ${ix+1} / ${ex.length}</div><h2 style="margin:3px 0 8px">${esc(e.n)}</h2>
      ${target?`<div class="small mut">Hedef: ${target.s||3} set${target.r?' × '+target.r+' tekrar':''}${target.w?' · '+f1(target.w)+' kg':''}</div>`:''}
      <div class="workout-previous small">${prev?`Son antrenman · ${esc(dmid(prev.d))}<br><b class="num">${prev.sets.map(setTxt).join(' · ')}</b>`:'Bu hareket için önceki kayıt yok.'}</div>
      <div class="row between" style="margin-top:12px"><h3>Setler</h3><span class="mut small">Kilo boşsa vücut ağırlığı</span></div>
      ${(e.s||[]).map((s,j)=>`<div class="workout-set ${num(s.r)>0?'is-done':''}"><span class="workout-number num">${j+1}</span><label>Kilo (kg)<input id="wmw${j}" inputmode="decimal" value="${s.w==null?'':esc(s.w)}" placeholder="—"></label><label>Tekrar<input id="wmr${j}" inputmode="numeric" value="${s.r==null?'':esc(s.r)}" placeholder="${target&&target.r?esc(target.r):'0'}"></label><button class="workout-check ${num(s.r)>0?'done':''}" data-a="workoutdone" data-e="${ix}" data-j="${j}" aria-label="${j+1}. seti ${num(s.r)>0?'güncelle':'tamamla'}">${num(s.r)>0?'✓':'Kaydet'}</button></div>`).join('')}
      <button class="chip" data-a="workoutaddset" data-e="${ix}">＋ Set ekle</button>
      <div class="workout-rest"><label for="wmrest">Set sonrası dinlenme</label><select id="wmrest" data-i="workoutrest">${[[60,'60 saniye'],[90,'90 saniye'],[120,'2 dakika'],[180,'3 dakika']].map(([v,l])=>`<option value="${v}" ${(V.workoutRest||90)===v?'selected':''}>${l}</option>`).join('')}</select><p class="note">Yeni bir set kaydedilince sayaç otomatik başlar.</p>${restBar()}</div>
      <div class="row between" style="margin-top:12px"><button class="btn alt sm" data-a="workoutselect" data-e="${ix-1}" ${ix===0?'disabled':''}>← Önceki</button><button class="btn alt sm" data-a="workoutselect" data-e="${ix+1}" ${ix===ex.length-1?'disabled':''}>Sonraki →</button></div></div>`:`<div class="card"><p class="mut small">Hareket ekleyerek antrenmanına başla.</p></div>`}
    <div class="card"><label for="exnew">Hareket ekle</label><div class="row"><input id="exnew" data-i="exnew" list="exlist" placeholder="Örn. Squat" maxlength="40"><button class="btn sm" data-a="exadd">Ekle</button></div><datalist id="exlist">${opts.map(n=>`<option value="${esc(n)}">`).join('')}</datalist></div>`}</div>`;
}
function suppCard(d){
  const day=getDayRO(d),sup=day.sup||{};
  const gone=Object.entries(sup).filter(([id])=>!S.supps.find(s=>s.id===id));
  if(!S.supps.length&&!gone.length)return `<div class="card"><h3>Takviyeler</h3><p class="mut small">Vitamin veya takviye kullanıyorsan ekle; aldığın miktarlar günlük besin toplamına katılsın.</p><button class="btn alt sm" data-a="tab" data-t="supp">Takviye ekle</button></div>`;
  const oth=otherTotals(d);
  return `<div class="card"><h3>Takviyeler</h3>${S.supps.map(s=>{
    const c=(sup[s.id]||{}).c||0;
    return `<div class="meal"><div class="grow"><div>${esc(s.name)}</div><div class="mut small">${esc(s.dose||'')}</div></div>${c?`<div class="stepper"><button data-a="stk" data-op="dec" data-id="${s.id}" aria-label="Azalt">−</button><b class="num" style="min-width:20px;text-align:center">${c}</b><button data-a="stk" data-op="inc" data-id="${s.id}" aria-label="Artır">+</button></div>`:`<button class="btn sm" data-a="stk" data-op="inc" data-id="${s.id}">Aldım</button>`}</div>`;
  }).join('')}${gone.map(([id,s])=>`<div class="meal"><div class="grow"><div>${esc(s.name)}</div><div class="mut small">listeden silinmiş · ${s.c} doz alındı</div></div></div>`).join('')}
  ${oth.length?`<div class="small mut" style="margin-top:8px">Diğer etken maddeler: ${oth.map(o=>`${esc(o.n)} ${f1(o.v)} ${esc(o.u)}`).join(' · ')}</div>`:''}</div>`;
}
function thumbs(listKey){
  const l=V[listKey];
  return l.length?`<div class="thumbs">${l.map((x,i)=>`<div class="thumb"><img src="${x.url}" alt="${x.kind==='meal'?'Yemek':'Etiket'} fotoğrafı ${i+1}"><span class="small" style="position:absolute;left:4px;bottom:4px;background:rgba(0,0,0,.6);color:#fff;padding:1px 6px;border-radius:8px">${x.kind==='meal'?'🍽 yemek':'🏷 etiket'}</span><button data-a="imgdel" data-k="${listKey}" data-ix="${i}" aria-label="Fotoğrafı kaldır">✕</button></div>`).join('')}</div>`:'';
}
const camOk=()=>!!(navigator.mediaDevices&&navigator.mediaDevices.getUserMedia);
function foodPhotoBtn(kind,label){
  if(!imgMax())return '';
  const full=V.fimgs.length>=Math.min(4,imgMax());
  if(camOk())return `<button class="btn alt sm" data-a="cam" data-kind="${kind}" ${full?'disabled style="opacity:.45"':''}>${label}</button>`;
  return `<label class="btn alt sm filebtn" ${full?'style="opacity:.45;pointer-events:none"':''}>${label}<input type="file" accept="${esc(imgAccept())}" multiple data-i="fimg" data-kind="${kind}" style="display:none"></label>`;
}
function photoBtn(listKey,inputKey,label){
  if(!imgMax())return '';
  const full=V[listKey].length>=Math.min(4,imgMax());
  return `<label class="btn alt sm filebtn" ${full?'style="opacity:.45;pointer-events:none"':''}>📷 ${label}<input type="file" accept="${esc(imgAccept())}" multiple data-i="${inputKey}" style="display:none"></label>`;
}
const precBtn=()=>`<button class="chip ${S.prefs.precise?'on':''}" data-a="prec" aria-pressed="${!!S.prefs.precise}">🔍 Hassas mod: ${S.prefs.precise?'açık':'kapalı'}</button>`;
/* ---------- uyku kartı (Apple Sağlık) ---------- */
const fmtDur=m=>{m=r0(num(m));const h=Math.floor(m/60),mm=m%60;return h?`${h} sa${mm?' '+mm+' dk':''}`:`${mm} dk`};
const hhmm=ts=>{const x=new Date(ts);return pad(x.getHours())+':'+pad(x.getMinutes())};
const SLC={d:'var(--sl-deep)',c:'var(--sl-core)',r:'var(--sl-rem)',a:'var(--sl-awake)',u:'var(--sl-core)'};
const SLROW={a:0,r:1,c:2,u:2,d:3};
function sleepChart(n){
  const tot=Math.max(1,num(n.inBed));
  const bars=(n.segs||[]).map(([c,o,l])=>`<i style="left:${(num(o)/tot*100).toFixed(2)}%;width:${Math.max(.4,num(l)/tot*100).toFixed(2)}%;${n.stages?`top:${SLROW[c]*25}%;`:''}background:${SLC[c]||SLC.u}"></i>`).join('');
  return `<div class="hyp ${n.stages?'':'flat'}" role="img" aria-label="Uyku evreleri çizelgesi">${bars}</div>
    <div class="row between mut small num" style="margin-top:4px"><span>${hhmm(n.bed)}</span><span>${hhmm(n.wake)}</span></div>`;
}
/* ---------- sporcu takibi (mantık: public/athlete-util.js): sabah kontrolü, kardiyo, ölçüler, protein, sakatlık, dinlenme zamanlayıcısı, hatırlatmalar ---------- */
const MEAL_TYPES=['Kahvaltı','Öğle','Akşam','Atıştırmalık','Antrenman öncesi','Antrenman sonrası'];
const CHK_Q=[['en','⚡ Enerji','düşük','yüksek'],['sleepq','😴 Uyku kalitesi','kötü','iyi'],['mot','🔥 Motivasyon','düşük','yüksek'],['sore','💢 Kas ağrısı','yok','çok'],['stress','🧠 Stres','az','çok']];
const MEAS=[['bel','Bel','cm'],['gogus','Göğüs','cm'],['kol','Kol','cm'],['kalca','Kalça','cm'],['uyluk','Uyluk','cm'],['boyun','Boyun','cm'],['yag','Yağ oranı','%']];
const INJ_AREAS=['Boyun','Omuz','Dirsek','Bilek / el','Sırt (üst)','Bel','Kalça','Diz','Ayak bileği / ayak','Kas gerilmesi','Diğer'];
const badgesOf=(d,x)=>{const r=readyOf(d),cm=(x.cardio||[]).reduce((a,y)=>a+num(y.min),0);return (r?` · 🔋 ${r.score}`:'')+(cm?` · 🏃 ${r0(cm)} dk`:'')+(Object.keys(x.meas||{}).length?' · 📏':'')};
const readyOf=d=>window.ATH?ATH.readiness(getDayRO(d).chk,(SL[d]||{}).asleep||0):null;
const cardioWeight=()=>num(S.profile.weight)||num((weightPts(60).slice(-1)[0]||{}).v)||75;
const lastMeas=(k,before)=>{for(let i=0;i<400;i++){const d=addDays(before||TODAY,-i),v=num((getDayRO(d).meas||{})[k]);if(v>0)return {d,v}}return null};
const injActive=()=>((S.plan&&S.plan.inj)||[]).filter(x=>x&&x.on);
function injBanner(){
  const a=injActive();if(!a.length)return '';
  return `<div class="card warn"><h3>🩹 Aktif sakatlık / ağrı</h3><p class="small" style="margin:6px 0 0">${a.map(x=>`<b>${esc(x.area)}</b>${x.note?' — '+esc(x.note):''}`).join('<br>')}</p><p class="mut small" style="margin:6px 0 0">Bu bölgeyi zorlayan hareketlerde kiloyu düşür, ağrı artarsa bırak. Ağrı geçmiyorsa bir sağlık uzmanına danış.</p></div>`;
}
function checkinCard(d){
  if(!window.ATH)return '';
  const c=getDayRO(d).chk||{},rd=readyOf(d),who=d===TODAY?'Bugün':dlabel(d);
  if(rd&&!V.chkOpen){
    const col=rd.score>=75?'var(--fat)':rd.score>=55?'var(--carb)':'var(--bad)';
    return `<div class="card"><div class="row between"><h3>🔋 Hazır oluş</h3><button class="chip" style="margin:0" data-a="chkopen">Düzenle</button></div>
      <div class="row" style="align-items:flex-end;gap:10px;margin-top:6px"><div class="num" style="font-size:40px;font-weight:700;line-height:1">${rd.score}<span class="mut" style="font-size:16px">/100</span></div><div style="margin-bottom:4px"><b>${esc(rd.label)}</b></div></div>
      <div class="bar thin" style="margin-top:8px"><i style="width:${rd.score}%;background:${col}"></i></div>
      <p class="small" style="margin:8px 0 0">${esc(rd.advice)}</p></div>`;
  }
  const q=CHK_Q.map(([k,l,lo,hi])=>`<div style="margin-top:10px"><div class="row between small"><span>${l}</span><span class="mut">${c[k]?c[k]+'/5':`1 = ${lo} · 5 = ${hi}`}</span></div>
    <div class="seg" style="margin-top:4px">${[1,2,3,4,5].map(v=>`<button data-a="chk" data-k="${k}" data-v="${v}" class="${+c[k]===v?'on':''}" aria-label="${esc(l)} ${v}">${v}</button>`).join('')}</div></div>`).join('');
  return `<div class="card"><div class="row between"><h3>🔋 ${who} nasılsın?</h3>${rd?`<button class="chip on" style="margin:0" data-a="chkopen">Tamam</button>`:''}</div>
    <p class="mut small" style="margin:4px 0 0">10 saniyelik kontrol; en az 3 soruyu cevapla, hazır oluş skorunu ve bugünkü antrenman önerisini göstereyim.</p>${q}</div>`;
}
function cdPreview(){
  if(!window.ATH)return;
  const eid=id=>document.getElementById(id);
  const gv=id=>{const el=eid(id);return el&&!el.hidden?String(el.value||''):''};
  const t=(eid('cdt')||{}).value||'Diğer',min=num(gv('cdm')),el=eid('cdpv');
  if(!el)return;
  if(!(min>0)){el.textContent='Süre ve hız girince mesafe ile tahmini kalori otomatik hesaplanır.';return}
  const est=ATH.cardioEstimate({t,min,speed:num(gv('cds')),incline:num(gv('cdi')),weight:cardioWeight()});
  const p=[];if(est.km>0)p.push(`≈ ${String(est.km).replace('.',',')} km`);p.push(`≈ ${est.kcal} kcal`);
  el.textContent=p.join(' · ')+' (tahmini; en üstteki kalori hesabına eklenmez)';
}
function cardioCard(d){
  if(!window.ATH)return '';
  const list=getDayRO(d).cardio||[],who=d===TODAY?'Bugün':dlabel(d);
  const sel=ATH.CARDIO.includes(V.cdType)?V.cdType:ATH.CARDIO[0];
  const all=['speed','incline'].map(k=>ATH.CARDIO_DETAIL[k]);
  return `<div class="card"><h3>🏃 ${who} kardiyo</h3>
    ${list.length?list.map((x,i)=>`<div class="row between" style="margin-top:8px"><div><b>${esc(x.t)}</b> <span class="mut small num">${esc(ATH.cardioStat(x.t,x.min,x.km,x))}</span></div><button class="ghost" data-a="cardiodel" data-ix="${i}" aria-label="${esc(x.t)} kaydını sil">✕</button></div>`).join(''):'<p class="mut small" style="margin:6px 0 0">Koşu, yürüyüş, bisiklet gibi kardiyoyu buraya yaz.</p>'}
    <div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap"><select id="cdt" data-i="cdt" aria-label="Kardiyo türü" style="flex:1.4;min-width:110px">${ATH.CARDIO.map(t=>`<option ${t===sel?'selected':''}>${t}</option>`).join('')}</select>
      <input id="cdm" data-i="cdcalc" inputmode="numeric" placeholder="dk" aria-label="Süre (dk)" style="flex:1;min-width:70px;text-align:center"></div>
    <div class="row" id="cdextra" style="gap:6px;margin-top:6px;flex-wrap:wrap">${all.map(f=>`<input id="${f.k==='speed'?'cds':'cdi'}" data-cdf="${f.k}" data-i="cdcalc" inputmode="decimal" placeholder="${f.ph}" aria-label="${f.label} (${f.unit}), isteğe bağlı" title="${f.label} (${f.unit}), isteğe bağlı" style="flex:1;min-width:78px;text-align:center">`).join('')}
      <button class="btn sm" data-a="cardioadd" style="min-width:84px">Ekle</button></div>
    <div class="mut small" id="cdpv" style="margin-top:6px">Süre ve hız girince mesafe ile tahmini kalori otomatik hesaplanır.</div>
    <p class="note">Kardiyo kalorisi yalnızca burada ve koç yorumunda görünür; en üstteki kalori hesabına/net kaloriye eklenmez. Kardiyo yorumu için Analiz → 🏋️ Antrenman → "Antrenmanımı yorumla".</p></div>`;
}
function measCard(d){
  const m=getDayRO(d).meas||{},has=Object.keys(m).length,open=V.measOpen||has>0;
  if(!open)return `<div class="card"><div class="row between"><h3>📏 Vücut ölçüleri</h3><button class="chip" style="margin:0" data-a="measopen">Ölçü ekle</button></div><p class="mut small" style="margin:4px 0 0">Bel, göğüs, kol… Kilo yağ mı kas mı değişti, ölçüler gösterir (haftada bir yeter).</p></div>`;
  return `<div class="card"><h3>📏 Vücut ölçüleri · ${d===TODAY?'bugün':esc(dlabel(d))}</h3><div class="grid2" style="margin-top:8px">${MEAS.map(([k,l,u])=>{const lm=lastMeas(k,addDays(d,-1));return `<div><label for="ms${k}">${l} (${u})</label><input id="ms${k}" data-i="meas" data-k="${k}" inputmode="decimal" value="${m[k]?esc(m[k]):''}" placeholder="${lm?String(lm.v).replace('.',','):''}"></div>`}).join('')}</div>
    <p class="mut small" style="margin:8px 0 0">Yağ oranını spor salonu ölçümünden girebilirsin. Ölçüm mevcut hedefini değiştirmez; son 90 günlük ölçüm, Hedeflerimi hesapla düğmesine bastığında kullanılır. Silik rakam geçen ölçümündür.</p></div>`;
}
function proteinCard(d){
  if(!window.ATH)return '';
  const meals=getDayRO(d).meals||[];if(!meals.length)return '';
  const w=num(S.profile.weight)||num((weightPts(60).slice(-1)[0]||{}).v),L=liftOf(d);
  const trained=planKind(d)==='train'||liftHas(L);
  const p=ATH.proteinPlan({weightKg:w,goal:S.profile.goal,meals:meals.map(m=>({type:m.type,protein:num(m.protein)})),trained});
  const fg=x=>String(r1(x)).replace('.',',');
  const lines=[];
  if(p.status==='low')lines.push(`Günlük protein düşük: hedef ${fg(p.range[0])}–${fg(p.range[1])} g/kg (≈ ${r0(p.range[0]*w)}–${r0(p.range[1]*w)} g).`);
  else if(p.status==='high')lines.push('Protein yüksek: gereğinden fazlası ek fayda sağlamaz; kalan kaloriyi karbonhidrat ve yağa ayırabilirsin.');
  if(p.spread==='zayif')lines.push(`Proteinin çoğu tek öğünde. Kas yapımı için 3–4 öğüne, öğün başına ≈ ${p.perMeal} g yaymak daha verimli.`);
  else if(p.spread==='orta')lines.push(`İki öğünde yeterli protein var; bir öğün daha ≈ ${p.perMeal} g ile tamamla.`);
  if(p.timing==='eksik')lines.push(`Antrenmanın var: antrenmandan sonraki 1–2 saatte ≈ ${p.perMeal} g protein + karbonhidrat al (öğün türü: “Antrenman sonrası”).`);
  const chips=MEAL_TYPES.filter(t=>p.by[t]>0).map(t=>`<span class="chip">${t} <b class="num">${r0(p.by[t])} g</b></span>`).join('');
  return `<div class="card"><div class="row between"><h3>🥩 Protein planı</h3><span class="mut small num">${w?fg(p.gkg)+' g/kg':r0(p.total)+' g'}</span></div>
    <div style="margin-top:6px">${chips}</div>${lines.length?lines.map(t=>`<p class="small" style="margin:6px 0 0">• ${esc(t)}</p>`).join(''):'<p class="small" style="margin:6px 0 0;color:var(--fat)">✓ Protein miktarı ve dağılımı iyi görünüyor.</p>'}</div>`;
}

/* dinlenme zamanlayıcısı: sayfa yeniden çizilse de kalır (ayrı bir öğe); bitince titreşim + ses */
let restT=null,restEnd=0;
function restEl(){
  let el=document.getElementById('restbar');
  if(!el){el=document.createElement('div');el.id='restbar';el.setAttribute('role','timer');el.style.cssText='position:fixed;left:12px;right:12px;bottom:calc(env(safe-area-inset-bottom,0px) + 74px);z-index:8;background:var(--ink);color:var(--bg);padding:10px 12px;border-radius:14px;font-size:15px;box-shadow:0 4px 16px rgba(0,0,0,.25);max-width:536px;margin:0 auto;display:none;align-items:center;gap:10px';document.body.appendChild(el)}
  return el;
}
// tek bir ses bağlamı: ilk dokunuşta (kullanıcı hareketiyle) açılır, böylece süre bitince telefonda da ses çalabilir
let acx=null;
function audioCtx(){try{const C=window.AudioContext||window.webkitAudioContext;if(!acx&&C)acx=new C();if(acx&&acx.state==='suspended')acx.resume();return acx}catch(e){return null}}
function restBeep(){
  try{navigator.vibrate&&navigator.vibrate([250,120,250,120,400])}catch(e){}
  try{const c=audioCtx();if(c)[0,.25,.5].forEach(t=>{const o=c.createOscillator(),g=c.createGain();o.frequency.value=880;g.gain.value=.2;o.connect(g);g.connect(c.destination);o.start(c.currentTime+t);o.stop(c.currentTime+t+.15)})}catch(e){}
}
// alarm gibi: süre bitince Durdur/Kapat'a basılana kadar (en çok 1 dk) 1,5 sn arayla çalar; Tercihler'den kapatılabilir
const restAlarmOn=()=>S.prefs.restAlarm!==false;
let alarmT=null,restDoneAt=0;
function alarmStop(){clearInterval(alarmT);alarmT=null;try{navigator.vibrate&&navigator.vibrate(0)}catch(e){}}
function alarmStart(){alarmStop();restBeep();if(!restAlarmOn())return;let n=0;alarmT=setInterval(()=>{restBeep();if(++n>=40)alarmStop()},1500)}
function restPaint(){
  const el=restEl(),left=Math.max(0,Math.ceil((restEnd-Date.now())/1000));
  if(restEnd&&left<=0){clearInterval(restT);restT=null;restEnd=0;restDoneAt=Date.now();alarmStart();if(!document.hidden)pushRest(0);else if(!(typeof PUSH!=='undefined'&&PUSH.on))notify('⏱ Dinlenme bitti','Sıradaki sete!',{requireInteraction:restAlarmOn(),renotify:true,tag:'sh-rest',vibrate:[600,200,600,200,600,200,600]});el.innerHTML=`<span class="grow"><b>⏱ Dinlenme bitti</b> — sıradaki sete!</span><button class="chip" style="margin:0" data-a="reststop">Kapat</button>`;el.style.display='flex';return}
  if(!restEnd){el.style.display='none';return}
  el.innerHTML=`<span class="grow">⏱ Dinlenme <b class="num" style="font-size:20px">${Math.floor(left/60)}:${String(left%60).padStart(2,'0')}</b></span><button class="chip" style="margin:0" data-a="restadd">+30 sn</button><button class="chip" style="margin:0" data-a="reststop">Durdur</button>`;
  el.style.display='flex';
}
// bildirim sunucusu açıksa süre dolunca sunucu cihaza bildirim gönderir (ekran kilitliyken de); sec=0 iptal eder
function pushRest(sec){if(typeof PUSH==='undefined'||!PUSH.on||!PUSH.ep)return;api('/push/rest',{method:'POST',body:{endpoint:PUSH.ep,seconds:sec,alarm:restAlarmOn()}}).catch(()=>{})}
function restStart(sec){alarmStop();audioCtx();restDoneAt=0;restEnd=Date.now()+sec*1000;clearInterval(restT);restT=setInterval(restPaint,500);restPaint();pushRest(sec)}
document.addEventListener('visibilitychange',()=>{
  if(document.hidden)return;
  if(restEnd)restPaint();
  if(restDoneAt&&Date.now()-restDoneAt<180000){pushRest(0);restDoneAt=0} // sunucudaki tekrarlar dursun
  try{navigator.serviceWorker.ready.then(r=>r.getNotifications({tag:'sh-rest'}).then(ns=>ns.forEach(n=>n.close())))}catch(e){} // ekrandaki dinlenme bildirimini kaldır
});
const fmtRest=sec=>sec>=60&&sec%60===0?(sec/60)+' dk':sec>60?Math.floor(sec/60)+':'+String(sec%60).padStart(2,'0'):sec+' sn';
const restBar=()=>{const last=+S.prefs.restLast,pre=[60,90,120,180];return `<div class="row" style="gap:6px;margin-top:10px;flex-wrap:wrap;align-items:center"><span class="mut small">⏱ Dinlenme:</span>${[[60,'60 sn'],[90,'90 sn'],[120,'2 dk'],[180,'3 dk']].map(([s,l])=>`<button class="chip" style="margin:0" data-a="rest" data-s="${s}">${l}</button>`).join('')}${last>=10&&!pre.includes(last)?`<button class="chip" style="margin:0" data-a="rest" data-s="${last}">↺ ${fmtRest(last)}</button>`:''}</div>
  <div class="row" style="gap:6px;margin-top:8px;align-items:center"><input id="restc" data-i="restc" placeholder="kendi süren: 75 sn, 1:30, 2 dk" aria-label="Kendi dinlenme süren" autocomplete="off" style="flex:1;min-width:0"><button class="btn sm" data-a="restgo" style="min-width:76px">Başlat</button></div>`};

/* hatırlatmalar: uygulama açıkken (ya da arka planda canlıyken) bildirim; kapalıyken gönderilemez (anlık bildirim sunucusu yok) */
const REM_DEF=[['chk','🔋 Sabah kontrolü','Hazır oluş sorularını cevapla'],['supp','💊 Takviyeler','Takviyelerini almayı unutma'],['weigh','⚖ Tartılma','Bugün tartılma günün'],['train','🏋 Antrenman','Antrenman saatin geldi'],['water','💧 Su','Su içmeyi unutma']];
const remCfg=()=>(S.prefs&&S.prefs.rem)||{};
const hmToMin=s=>{const m=/^(\d{1,2}):(\d{2})$/.exec(s||'');return m?(+m[1])*60+(+m[2]):null};
function remDue(now){
  const R=remCfg(),out=[];if(!AUTH.cur)return out;
  const cur=now.getHours()*60+now.getMinutes(),day=getDayRO(TODAY);
  const add=(id,at,title,body,slot)=>{if(at!==null&&cur>=at)out.push({id,title,body,at,key:TODAY+'|'+id+'|'+(slot||0),fresh:cur-at<=20})};
  if(R.chk&&!Object.keys(day.chk||{}).length)add('chk',hmToMin(R.chk),'🔋 Sabah kontrolü','Nasıl hissediyorsun? Hazır oluş sorularını cevapla.');
  if(R.supp&&S.supps.length&&Object.keys(day.sup||{}).length<S.supps.length)add('supp',hmToMin(R.supp),'💊 Takviyeler','Bugünkü takviyelerini işaretlemeyi unutma.');
  if(R.weigh&&R.weighDay!==undefined&&R.weighDay!==''&&+R.weighDay===now.getDay()&&!day.weight)add('weigh',hmToMin(R.weigh),'⚖ Tartılma günü','Bugün tartılma günün; sabah aç karnına tart.');
  if(R.train&&planKind(TODAY)==='train'&&!liftHas(day.lift)&&!(day.lift&&day.lift.skip))add('train',hmToMin(R.train),'🏋 Antrenman','Bugün antrenman günün.');
  const wh=+R.water||0;
  if(wh>0){for(let h=9,i=0;h<=21;h+=wh,i++){if(cur>=h*60){const exp=waterGoal()*Math.min(1,(h-8)/13)*.8;if(waterSum(TODAY)<exp)add('water',h*60,'💧 Su','Su içmeyi unutma; bugün şu ana kadar '+(waterSum(TODAY)/1000).toFixed(1).replace('.',',')+' L.',i)}}}
  return out;
}
const remFired=key=>{try{return localStorage.getItem('sh-rem|'+key)==='1'}catch(e){return false}};
const remMark=key=>{try{localStorage.setItem('sh-rem|'+key,'1')}catch(e){}};
async function notify(title,body,opts){
  try{if(window.Notification&&Notification.permission==='granted'&&navigator.serviceWorker){const r=await navigator.serviceWorker.ready;await r.showNotification(title,{body,icon:'/icon-192.png',badge:'/icon-192.png',tag:title,...(opts||{})});return true}}catch(e){}
  toast(title+' — '+body,true);return false;
}
function remTick(){
  if(typeof PUSH!=='undefined'&&PUSH.on)return; // bildirim sunucusu açıksa bildirimi o gönderir (çift bildirim olmasın)
  const R=remCfg();if(!R||!Object.keys(R).length)return;
  const seen={};
  remDue(new Date()).forEach(it=>{if(!it.fresh||remFired(it.key)||seen[it.id])return;seen[it.id]=1;remMark(it.key);notify(it.title,it.body)});
}
function remBanner(d){
  if(d!==TODAY)return '';
  const due=remDue(new Date()),by={};due.forEach(x=>{by[x.id]=x});
  const list=Object.values(by);if(!list.length)return '';
  return `<div class="card" style="border-color:var(--carb)"><div class="small"><b>⏰ Bekleyenler</b></div>${list.map(x=>`<div class="small" style="margin-top:4px">${esc(x.title)} <span class="mut">— ${esc(x.body)}</span></div>`).join('')}</div>`;
}
setInterval(()=>{try{remTick()}catch(e){}},30000);
/* ---------- bildirim sunucusu (Web Push): uygulama kapalıyken de hatırlatma ----------
   Cihaz aboneliği + hatırlatma ayarı + bugünkü durum sunucuya eşitlenir; sunucu saati gelince yalnızca yapılmamış işler için bildirim yollar (server.js, pushrules.js). */
const PUSH={on:false,busy:false,msg:'',ep:'',last:''};
const pushOk=()=>!!(window.PushManager&&window.Notification&&navigator.serviceWorker)&&(location.protocol==='https:'||location.hostname==='localhost');
const b64uBytes=s=>{const b=atob((s+'='.repeat((4-s.length%4)%4)).replace(/-/g,'+').replace(/_/g,'/'));return Uint8Array.from(b,c=>c.charCodeAt(0))};
const sameBytes=(a,b)=>a&&b&&a.byteLength===b.byteLength&&new Uint8Array(a).every((v,i)=>v===b[i]);
function pushCfg(){
  const days=planActive()?WD_ORDER.filter(w=>{const p=(S.plan.days||{})[w];return p&&p.t==='train'&&(p.ex||[]).length}):[];
  return {rem:{...remCfg()},trainDays:days,hasSupps:S.supps.length>0,waterGoal:waterGoal()};
}
function pushState(){
  const x=getDayRO(TODAY);
  return {date:TODAY,chk:Object.keys(x.chk||{}).length>0,suppDone:S.supps.length>0&&Object.keys(x.sup||{}).length>=S.supps.length,weigh:!!x.weight,trainDone:liftHas(x.lift),waterMl:waterSum(TODAY)};
}
const pushTz=()=>{try{return Intl.DateTimeFormat().resolvedOptions().timeZone}catch(e){return 'Europe/Istanbul'}};
let pushT=null;
function pushSyncSoon(){if(!PUSH.on)return;clearTimeout(pushT);pushT=setTimeout(pushSync,3000)}
async function pushSync(){
  if(!PUSH.on||!PUSH.ep||!AUTH.cur)return;
  const body={endpoint:PUSH.ep,tz:pushTz(),cfg:pushCfg(),state:pushState()},j=JSON.stringify(body);
  if(j===PUSH.last)return;PUSH.last=j;
  try{await api('/push/sync',{method:'POST',body})}catch(e){PUSH.last=''}
}
async function pushRegister(sub){
  const j=sub.toJSON();
  await api('/push/subscribe',{method:'POST',body:{subscription:{endpoint:j.endpoint,keys:j.keys},tz:pushTz(),cfg:pushCfg(),state:pushState()}});
  PUSH.ep=j.endpoint;PUSH.last='';
}
// giriş sonrası: bu cihazda abonelik varsa sunucuya yeniden bildir (adres değişmiş olabilir) ve eşitlemeyi aç
async function pushInit(){
  PUSH.on=false;PUSH.ep='';PUSH.last='';
  if(!pushOk()||!AUTH.cur||AUTH.offline)return;
  try{
    const reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();
    if(sub&&Notification.permission==='granted'){await pushRegister(sub);PUSH.on=true;render()}
  }catch(e){}
}


/* ---------- sporcu takibi: Analiz kartları ---------- */
const liftDone=L=>!!L&&(L.ex||[]).some(e=>(e.s||[]).some(x=>num(x.r)>0));
// son n gün içinde (offset gün öncesinden başlayarak) girilen RIR değerlerinin ortalaması
function rirStats(n,off){
  const v=[];for(let i=0;i<n;i++){const L=liftOf(addDays(TODAY,-(off||0)-i));if(L&&L.ex)L.ex.forEach(e=>{if(e.rir!==undefined&&e.rir!==''&&e.rir!==null&&liftDone({ex:[e]}))v.push(num(e.rir))})}
  return {n:v.length,avg:v.length?v.reduce((a,b)=>a+b,0)/v.length:null};
}
function periodStats(n,off){
  const days=Array.from({length:n},(_,i)=>addDays(TODAY,-((off||0)*n+n-1-i)));
  const lg=days.filter(d=>(getDayRO(d).meals||[]).length),loggedN=lg.length,sum=k=>lg.reduce((a,d)=>a+totals(d)[k],0);
  const sl=days.map(d=>(SL[d]||{}).asleep).filter(v=>v>0),rd=days.map(d=>readyOf(d)).filter(Boolean).map(x=>x.score);
  const cd=days.flatMap(d=>getDayRO(d).cardio||[]),wp=days.map(d=>({d,v:num(getDayRO(d).weight)})).filter(x=>x.v>0);
  return {n:loggedN,kcal:loggedN?sum('kcal')/loggedN:null,protein:loggedN?sum('protein')/loggedN:null,sess:days.filter(d=>liftDone(liftOf(d))).length,
    sleep:sl.length?sl.reduce((a,b)=>a+b,0)/sl.length:null,ready:rd.length?rd.reduce((a,b)=>a+b,0)/rd.length:null,
    cMin:cd.reduce((a,x)=>a+num(x.min),0),cKm:cd.reduce((a,x)=>a+num(x.km),0),cKcal:cd.reduce((a,x)=>a+num(x.kcal),0),cN:cd.length,wChange:wp.length>=2?wp[wp.length-1].v-wp[0].v:null};
}
function weekStats(off){return periodStats(7,off)}
const dlt=(a,b,u,inv)=>{if(a===null||b===null||a===undefined||b===undefined)return '';const x=a-b;if(Math.abs(x)<(u==='%'?1:0.05)&&u!=='%')return '';const up=x>0;const good=inv?!up:up;return `<span class="small" style="color:${good?'var(--fat)':'var(--bad)'}">${up?'▲':'▼'} ${String(r1(Math.abs(x))).replace('.',',')}${u||''}</span>`};
function weeklySummary(n=7){
  if(!window.ATH)return '';
  const a=periodStats(n,0),b=periodStats(n,1);
  if(!a.n&&!a.sess&&!a.cN&&a.ready===null&&a.sleep===null)return '';
  const w=num(S.profile.weight)||num((weightPts(60).slice(-1)[0]||{}).v),fm=x=>x===null||x===undefined?'–':String(r1(x)).replace('.',',');
  const tile=(l,v,u,dl)=>`<div class="card" style="margin:0"><div class="mut small">${l}</div><div class="num" style="font-size:24px;font-weight:700">${v}<span class="mut small"> ${u}</span></div><div>${dl||'&nbsp;'}</div></div>`;
  const pl=planActive()?WD_ORDER.filter(x=>((S.plan.days||{})[x]||{}).t==='train').length:null;
  const say=[];
  if(a.n>=3&&w&&S.profile.goal){const pr=ATH.proteinPlan({weightKg:w,goal:S.profile.goal,meals:[{type:'x',protein:a.protein}]});if(pr.status==='low')say.push(`Ortalama protein ${fm(a.protein/w)} g/kg: hedefin (${fm(pr.range[0])}–${fm(pr.range[1])}) altında.`);else if(pr.status==='ok')say.push(`Protein ortalaman ${fm(a.protein/w)} g/kg: hedef aralığında.`)}
  if(pl&&a.sess<pl)say.push(`Programda haftada ${pl} antrenman var, bu hafta ${a.sess} yapabildin.`);
  else if(a.sess>0)say.push(`${a.sess} antrenman yaptın${pl?' (program: '+pl+')':''}.`);
  if(a.sleep!==null&&a.sleep<7*60)say.push(`Uyku ortalaman ${fmtDur(a.sleep)}; toparlanma için 7–9 saati hedefle.`);
  if(a.ready!==null&&a.ready<55)say.push(`Hazır oluş ortalaman ${r0(a.ready)}/100 — bu hafta yük ya da uykuyu gözden geçir.`);
  if(a.cN)say.push(`Kardiyo: ${a.cN} seans, ${r0(a.cMin)} dk${a.cKm?`, ${fm(a.cKm)} km`:''}${a.cKcal?`, ≈ ${r0(a.cKcal)} kcal`:''} (kardiyo kalorisi günlük net kaloriye eklenmez).`);
  return `<h2 style="margin-top:0">Dönem özeti</h2><div class="mut small" style="margin:-6px 0 8px">Son ${n} gün · okların yanı önceki ${n} güne göre fark</div>
    <div class="grid2">${tile('Ort. kalori',a.kcal===null?'–':r0(a.kcal),'kcal',dlt(a.kcal,b.kcal,'',true))}${tile('Ort. protein',a.protein===null?'–':r0(a.protein),'g',dlt(a.protein,b.protein,''))}
    ${tile('Antrenman',a.sess,'gün',dlt(a.sess,b.sess,''))}${tile('Uyku',a.sleep===null?'–':fmtDur(a.sleep),'',a.sleep!==null&&b.sleep!==null?dlt(a.sleep/60,b.sleep/60,' sa'):'')}
    ${tile('Hazır oluş',a.ready===null?'–':r0(a.ready),'/100',dlt(a.ready,b.ready,''))}${tile('Kilo değişimi',a.wChange===null?'–':(a.wChange>0?'+':'')+fm(a.wChange),'kg','')}</div>
    ${say.length?`<div class="card" style="margin-top:12px"><h3>Bu hafta</h3>${say.map(t=>`<p class="small" style="margin:6px 0 0">• ${esc(t)}</p>`).join('')}</div>`:''}`;
}
function readinessChart(n=14){
  if(!window.ATH)return '';
  const rd=Array.from({length:n},(_,i)=>addDays(TODAY,-(n-1-i))).map(d=>({d,s:(readyOf(d)||{}).score||0}));
  if(rd.filter(x=>x.s).length<2)return '';
  return `<div class="card"><h3>🔋 Hazır oluş (${n} gün)</h3>${barChart(rd.map(x=>x.s),rd.map(x=>dshort(x.d)),75,'var(--fat)')}<p class="note">Sabah kontrolü ve (varsa) Apple Sağlık uykusundan. 75 üstü yüklenmeye hazır, 55 altı hafifletme zamanı.</p></div>`;
}
function trainWeeksStreak(){let c=0;for(let w=0;w<20;w++){let s=0;for(let i=0;i<7;i++)if(liftDone(liftOf(addDays(TODAY,-(w*7+i)))))s++;if(s>=2)c++;else break}return c}
function rirDeloadCard(){
  if(!window.ATH)return '';
  const r=rirStats(14,0),rp=rirStats(14,14),W=weekCompare(0),rd=weekStats(0).ready;
  const sess14=Array.from({length:14},(_,i)=>liftDone(liftOf(addDays(TODAY,-i)))).filter(Boolean).length;
  const dl=ATH.deload({consecutiveWeeks:trainWeeksStreak(),rirAvg:r.avg,readinessAvg:rd,strengthChange:W&&W.avgS!==undefined?W.avgS:null,sessions14:sess14});
  const fm=x=>String(r1(x)).replace('.',',');
  let h=`<div class="card"><h3>💪 Zorluk (RIR) ve deload</h3>`;
  if(r.avg===null)h+=`<p class="mut small" style="margin:6px 0 0">Antrenmanda her harekete “kaç tekrar daha yapabilirdin (RIR)” bilgisini girersen yükün ne kadar zorladığını ve deload zamanını burada izlerim.</p>`;
  else h+=`<div class="row" style="align-items:flex-end;gap:10px;margin-top:6px"><div class="num" style="font-size:34px;font-weight:700;line-height:1">${fm(r.avg)}</div><div class="mut small" style="margin-bottom:4px">ortalama RIR (son 14 gün, ${r.n} hareket)${rp.avg!==null?` · önceki 14 gün ${fm(rp.avg)}`:''}</div></div>
    <p class="small" style="margin:8px 0 0">${r.avg<=0.8?'Setlerin çoğunu tükenişe çok yakın bitiriyorsun: toparlanmayı zorlayabilir; çoğu sette 1–3 tekrar bırakmayı dene.':r.avg<=3.2?'İdeal bölge (RIR 1–3): gelişim için yeterince zor, toparlanma için yeterince güvenli.':'Setler kolay kalıyor (RIR yüksek): kiloyu ya da tekrarı artırmak gelişimi hızlandırır.'}</p>`;
  if(dl.need)h+=`<div class="card warn" style="margin:12px 0 0"><h3>⚠ Deload (hafif hafta) öneriyorum</h3><p class="small" style="margin:6px 0 0">${dl.reasons.map(x=>esc(x)).join('; ')}.</p><p class="small" style="margin:6px 0 0">${esc(dl.plan)}</p></div>`;
  else if(dl.info)h+=`<p class="small mut" style="margin:10px 0 0">Not: ${esc(dl.reasons[0])}. Bir işaret daha eklenirse deload öneririm.</p>`;
  return h+'</div>';
}
function goalCard(){
  if(!window.ATH)return '';
  const tw=num(S.profile.tw);
  if(!tw)return `<div class="card"><h3>🎯 Kilo hedefi</h3><p class="mut small" style="margin:6px 0 8px">Hedef kilonu yazarsan hızını, tahmini varış tarihini ve önerilen kalori ayarını gösteririm.</p><button class="btn alt sm" data-a="tab" data-t="settings" data-st="profile">Hedef kilo belirle</button></div>`;
  const pts=weightPts(180),cur=pts.length?pts[pts.length-1].v:num(S.profile.weight),tr=trend(weightPts(28));
  const G=ATH.weightGoal({cur,target:tw,perWeek:tr?tr.perWeek:null,targetDate:S.profile.td||'',today:TODAY});
  if(!G)return '';
  const fm=x=>String(r1(x)).replace('.',','),f2=x=>String(Math.round(x*100)/100).replace('.',',');
  const fd=s=>parseD(s).toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'});
  let h=`<div class="card"><div class="row between"><h3>🎯 Kilo hedefi</h3><span class="mut small num">${fm(cur)} → ${fm(tw)} kg</span></div>`;
  if(G.reached)return h+`<p class="small" style="margin:8px 0 0">🎉 Hedef kilona ulaştın. Yeni bir hedef belirleyebilir ya da kiloyu korumaya geçebilirsin (Profil → Hedef).</p></div>`;
  const first=pts.length?pts[0].v:cur,tot=Math.abs(tw-first),done=Math.max(0,Math.min(1,tot>0?1-Math.abs(tw-cur)/tot:0));
  h+=`<div class="bar thin" style="margin-top:8px"><i style="width:${Math.round(done*100)}%;background:var(--fat)"></i></div><div class="mut small" style="margin-top:4px">Kalan: <b class="num" style="color:var(--ink)">${fm(G.remaining)} kg</b> ${G.dir==='loss'?'vermen':'almanı'} gerekiyor</div>`;
  const lines=[];
  if(G.rate!==undefined)lines.push(`Şu anki hızın: <b class="num">${G.rate>=0?'+':''}${f2(G.rate)} kg/hafta</b> (önerilen ${f2(G.recLow)}–${f2(G.recHigh)} kg/hafta).`);
  else lines.push('Hız hesabı için son 4 haftada birkaç gün tartılman gerekiyor.');
  if(G.onTrack)lines.push(`Bu hızla yaklaşık <b>${r0(G.weeks)} hafta</b> sonra, <b>${esc(fd(G.eta))}</b> civarında hedefe varırsın.`);
  else if(G.rate!==undefined)lines.push(`Trend hedefe doğru gitmiyor${G.dir==='loss'?' (kilo azalmıyor)':' (kilo artmıyor)'}: kaloriyi gözden geçir.`);
  if(G.neededRate!==undefined)lines.push(`${esc(fd(S.profile.td))} tarihine yetişmek için gereken hız: <b class="num">${f2(G.neededRate)} kg/hafta</b>${G.aggressive?' — <span style="color:var(--bad)">çok agresif; tarihi uzatmayı düşün</span>':''}.`);
  else if(G.pastDue)lines.push('Belirlediğin hedef tarihi geçti; Profil\'den yenisini seç.');
  const snap=statsSnapshot(),btns=[];
  const mk=tdee=>ATH.calorieAdjust({weight:cur,target:tw,targetDate:S.profile.td||'',today:TODAY,tdee,bmr:S.goals.bmr||0,goal:S.profile.goal});
  if(S.goals.tdee){
    const c=mk(S.goals.tdee);
    lines.push(`Hedefine göre günlük kalori: <b class="num">${c.kcal} kcal</b> (harcama ${S.goals.tdee} ${c.delta<0?'−':'+'} ${Math.abs(c.delta)}) ≈ haftada ${f2(c.rate)} kg${c.eta?`, varış ${esc(fd(c.eta))}`:''}.`);
    if(c.capped)lines.push(`<span style="color:var(--bad)">Tarihe yetişmek için gereken hız güvenli sınırın üstünde; kalori güvenli hızda tutuldu.</span>`);
    if(Math.abs((S.goals.kcal||0)-c.kcal)>30){lines.push(`Şu anki hedefin ${S.goals.kcal||'–'} kcal.`);btns.push([c.kcal,'Günlük hedefimi '+c.kcal+' kcal yap'])}
    else lines.push('<span style="color:var(--fat)">✓ Günlük kalori hedefin bu hedef kiloya uygun.</span>');
  }
  const measuredBase=snap.real-(usesSeparateActivity(S.goals)?snap.avgBurn:0);
  if(snap.real&&measuredBase>=num(S.goals.bmr)){
    const c2=mk(measuredBase);
    if(Math.abs(c2.kcal-(S.goals.kcal||0))>60){lines.push(`Tahmini harcamana göre önerilen: <b class="num">${c2.kcal} kcal</b>.`);btns.push([c2.kcal,'Harcamama göre '+c2.kcal+' kcal yap'])}
  }
  return h+lines.map(t=>`<p class="small" style="margin:8px 0 0">${t}</p>`).join('')+(btns.length?`<div class="btnrow" style="margin-top:10px">${btns.map(([k,l])=>`<button class="btn alt sm" data-a="applykcal" data-k="${k}">${l}</button>`).join('')}</div>`:'')+`<p class="note">Haftada vücut ağırlığının %0,5–0,75'i kadar kayıp (alırken %0,25–0,5) kas kaybını en aza indirir. Bu bir tahmindir; sağlık sorunun varsa uzmana danış.</p></div>`;
}
function measStatsCard(){
  const rows=MEAS.map(([k,l,u])=>{const pts=[];Object.keys(S.months).sort().forEach(mk=>Object.keys((S.months[mk].days)||{}).sort().forEach(d=>{const v=num(((S.months[mk].days[d]||{}).meas||{})[k]);if(v>0)pts.push({d,v})}));return {k,l,u,pts}}).filter(x=>x.pts.length);
  if(!rows.length)return `<div class="card"><h3>📏 Vücut ölçüleri</h3><p class="mut small" style="margin:6px 0 8px">Bel, göğüs, kol gibi ölçüler kilo aynı kalsa bile yağ/kas değişimini gösterir.</p><button class="btn alt sm" data-a="measgo">Ölçü ekle</button></div>`;
  const fm=x=>String(r1(x)).replace('.',',');
  return `<div class="card"><div class="row between"><h3>📏 Vücut ölçüleri</h3><button class="chip" style="margin:0" data-a="measgo">Ölçü ekle</button></div>${rows.map(x=>{const f=x.pts[0],l=x.pts[x.pts.length-1],dd=l.v-f.v;
    return `<div class="row between" style="margin-top:8px"><span>${x.l}</span><span class="num small"><b>${fm(l.v)}</b> ${x.u} <span class="mut">(${dmid(l.d)})</span> ${x.pts.length>1?`<span style="color:${(x.k==='yag'||x.k==='bel')?(dd<=0?'var(--fat)':'var(--bad)'):'var(--ink)'}">${dd>0?'▲':'▼'} ${fm(Math.abs(dd))}</span>`:''}</span></div>`}).join('')}
    <p class="note">Okun yanındaki değer ilk ölçümüne göre farktır. Bel ve yağ oranında düşüş, kilo yağdan gidiyorsa iyi işarettir.</p></div>`;
}
/* ilerleme fotoğrafları: yalnızca bu cihazın tarayıcı deposunda (IndexedDB) tutulur; sunucuya gönderilmez */
const PH={db:null,uid:''};
const phOpen=()=>new Promise((res,rej)=>{
  const uid=AUTH.cur?AUTH.cur.id:'x';if(PH.db&&PH.uid===uid)return res(PH.db);
  if(!window.indexedDB)return rej({message:'Bu tarayıcı fotoğraf deposunu desteklemiyor.'});
  const r=indexedDB.open('sh-photos-'+uid,1);r.onupgradeneeded=()=>r.result.createObjectStore('p',{keyPath:'id'});
  r.onsuccess=()=>{PH.db=r.result;PH.uid=uid;res(r.result)};r.onerror=()=>rej({message:'Fotoğraf deposu açılamadı.'});
});
const phTx=(mode,fn)=>phOpen().then(db=>new Promise((res,rej)=>{const t=db.transaction('p',mode),st=t.objectStore('p');const q=fn(st);t.oncomplete=()=>res(q&&q.result);t.onerror=()=>rej(t.error)}));
async function photosLoad(){
  const uid=AUTH.cur?AUTH.cur.id:'x';
  if(V.photos!==undefined&&V.photosUid===uid)return;
  (V.photos||[]).forEach(x=>{try{URL.revokeObjectURL(x.url)}catch(e){}});
  V.photos=[];V.photosUid=uid;V.photoErr='';
  try{const all=await phTx('readonly',s=>s.getAll());V.photos=(all||[]).sort((a,b)=>a.d<b.d?1:a.d>b.d?-1:b.t-a.t).map(x=>({...x,url:URL.createObjectURL(x.blob)}));render()}catch(e){V.photoErr=errMsg(e);render()}
}
function photosCard(){
  photosLoad();
  const L=V.photos||[],poses=['Ön','Yan','Arka'];
  const cmp=poses.map(p=>{const x=L.filter(q=>q.pose===p);return x.length>=2?{p,a:x[x.length-1],b:x[0]}:null}).filter(Boolean);
  return `<div class="card"><h3>📸 İlerleme fotoğrafları</h3><p class="mut small" style="margin:4px 0 8px">Aynı ışıkta, aynı yerden, sabah çek. Fotoğraflar <b>yalnızca bu cihazda</b> saklanır (sunucuya gönderilmez); tarayıcı verisini silersen kaybolur.</p>
    <div class="btnrow">${poses.map(p=>`<label class="btn alt sm filebtn" style="color:var(--ink)">📷 ${p}<input type="file" accept="image/*" data-i="pphoto" data-pose="${p}" style="display:none"></label>`).join('')}</div>
    ${V.photoErr?`<p class="small" style="color:var(--bad)">${esc(V.photoErr)}</p>`:''}
    ${cmp.map(c=>`<div style="margin-top:12px"><div class="small"><b>${c.p}</b> · ${esc(dmid(c.a.d))} → ${esc(dmid(c.b.d))} (${Math.round((parseD(c.b.d)-parseD(c.a.d))/864e5)} gün)</div>
      <div class="grid2" style="margin-top:6px"><img src="${c.a.url}" alt="${c.p} ilk fotoğraf" style="width:100%;border-radius:10px"><img src="${c.b.url}" alt="${c.p} son fotoğraf" style="width:100%;border-radius:10px"></div></div>`).join('')}
    ${L.length?`<div class="thumbs" style="margin-top:12px">${L.map(x=>`<div class="thumb"><img src="${x.url}" alt="${x.pose} ${esc(x.d)}"><span class="small" style="position:absolute;left:4px;bottom:4px;background:rgba(0,0,0,.6);color:#fff;padding:1px 6px;border-radius:8px">${x.pose} · ${esc(dshort(x.d))}</span><button data-a="photodel" data-id="${x.id}" aria-label="Fotoğrafı sil">✕</button></div>`).join('')}</div>`:''}</div>`;
}
function cardioStatsCard(n=14){
  const a=periodStats(n,0),rd=Array.from({length:n},(_,i)=>addDays(TODAY,-(n-1-i)));
  const mins=rd.map(d=>(getDayRO(d).cardio||[]).reduce((s,x)=>s+num(x.min),0));
  if(!mins.some(v=>v>0))return '';
  const all=rd.flatMap(d=>getDayRO(d).cardio||[]),by={};all.forEach(x=>{by[x.t]=(by[x.t]||0)+num(x.min)});
  return `<div class="card"><h3>🏃 Kardiyo (${n} gün)</h3>${barChart(mins.map(v=>r0(v)),rd.map(d=>dshort(d)),0,'var(--water)')}
    <div class="mut small" style="margin-top:6px">Seçili dönem: <b class="num" style="color:var(--ink)">${a.cN}</b> seans · <b class="num" style="color:var(--ink)">${r0(a.cMin)}</b> dk${a.cKm?` · <b class="num" style="color:var(--ink)">${String(r1(a.cKm)).replace('.',',')}</b> km`:''}${a.cKcal?` · ≈ <b class="num" style="color:var(--ink)">${r0(a.cKcal)}</b> kcal`:''}</div>
    <div style="margin-top:6px">${Object.entries(by).map(([t,m])=>`<span class="chip">${esc(t)} <b class="num">${r0(m)} dk</b></span>`).join('')}${(()=>{const v=all.map(x=>num(x.incline)).filter(x=>x>0);return v.length?`<span class="chip">Ortalama eğim <b class="num">%${String(r1(v.reduce((a,b)=>a+b,0)/v.length)).replace('.',',')}</b></span>`:''})()}</div>
    <p class="note">Sağlık Kurumları yetişkinlere haftada en az 150 dk orta şiddette kardiyo önerir. Kardiyo kalorisi yalnızca burada ve koç yorumunda görünür; en üstteki kalori hesabına/net kaloriye eklenmez (Apple Sağlık aktif enerjisiyle çakışmasın diye).</p></div>`;
}
function proteinStatsCard(rd){
  if(!window.ATH)return '';
  const w=num(S.profile.weight)||num((weightPts(60).slice(-1)[0]||{}).v);if(!w||!S.profile.goal)return '';
  const days=rd.filter(x=>x.logged);if(!days.length)return '';
  const P=days.map(x=>ATH.proteinPlan({weightKg:w,goal:S.profile.goal,meals:(getDayRO(x.d).meals||[]).map(m=>({type:m.type,protein:num(m.protein)})),trained:false}));
  const avg=P.reduce((a,p)=>a+p.gkg,0)/P.length,inr=P.filter(p=>p.status==='ok').length,low=P.filter(p=>p.status==='low').length,good=P.filter(p=>p.spread==='iyi').length;
  const fm=x=>String(r1(x)).replace('.',','),rg=ATH.PRO_RANGE[S.profile.goal]||ATH.PRO_RANGE.keep;
  return `<div class="card"><h3>🥩 Protein (g/kg ve dağılım)</h3><div class="grid2" style="margin-top:6px"><div><div class="mut small">Ortalama</div><div class="num" style="font-size:28px;font-weight:700">${fm(avg)}<span class="mut small"> g/kg</span></div></div><div><div class="mut small">Hedef aralığı</div><div class="num" style="font-size:28px;font-weight:700">${fm(rg[0])}–${fm(rg[1])}</div></div></div>
    <div style="margin-top:8px"><span class="chip">Aralıkta: <b class="num">${inr}/${days.length}</b> gün</span><span class="chip">Düşük: <b class="num">${low}</b> gün</span><span class="chip">3+ öğüne yayılmış: <b class="num">${good}/${days.length}</b> gün</span></div>
    <p class="note">Kas yapımı için protein günde 3–5 öğüne, öğün başına ≈ ${ATH.proteinPlan({weightKg:w,goal:S.profile.goal,meals:[]}).perMeal} g olacak şekilde yayılınca daha verimli kullanılır.</p></div>`;
}

/* ---------- sporcu takibi: ayarlar kartları ve dışa aktarma ---------- */
function athleteObj(){
  const r=rirStats(14,0),ws=weekStats(0);
  return {sakatlik_agri:injActive().map(x=>x.area+(x.note?' ('+x.note+')':'')+' - '+x.since+' tarihinden beri'),hedef_kilo_kg:num(S.profile.tw)||null,hedef_tarih:S.profile.td||null,
    rir_ortalama_son14gun:r.avg===null?null:r1(r.avg),hazir_olus_son7gun_ort:ws.ready===null?null:r0(ws.ready),ust_uste_antrenman_haftasi:trainWeeksStreak(),kardiyo_son7gun_dk:r0(ws.cMin),kardiyo_son7gun_kcal:r0(ws.cKcal)};
}
function cardioObj(){
  if(!window.ATH)return null;
  const days=[];
  for(let i=13;i>=0;i--){
    const day=addDays(TODAY,-i),cd=getDayRO(day).cardio||[];
    if(!cd.length)continue;
    days.push({tarih:day,seanslar:cd.map(x=>({tur:x.t,sure_dk:num(x.min),
      mesafe_km:num(x.km)||ATH.cardioDistance(x),
      hiz_km_sa:num(x.speed)||null,
      egim_yuzde:x.incline===undefined||x.incline===''?null:num(x.incline),
      tahmini_kcal:num(x.kcal)||ATH.cardioBurn(Object.assign({},x,{weight:cardioWeight()}))}))});
  }
  if(!days.length)return null;
  const a=weekStats(0),b=weekStats(1),by={};
  days.forEach(d=>d.seanslar.forEach(s=>{by[s.tur]=(by[s.tur]||0)+s.sure_dk}));
  return {bu_hafta:{seans:a.cN,dakika:r0(a.cMin),mesafe_km:r1(a.cKm),tahmini_kcal:r0(a.cKcal)},
    gecen_hafta:{seans:b.cN,dakika:r0(b.cMin),mesafe_km:r1(b.cKm),tahmini_kcal:r0(b.cKcal)},
    tur_dagilimi_dk:by,gunler:days};
}
function dlFile(name,text){
  const b=new Blob(['﻿'+text],{type:'text/csv;charset=utf-8'}),a=document.createElement('a');
  a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(a.href),3000);
}
function csvRows(kind){
  const days=[];Object.keys(S.months).sort().forEach(mk=>Object.keys(S.months[mk].days||{}).sort().forEach(d=>{if(hasData(d))days.push(d)}));
  if(kind==='food'){
    const rows=[];days.forEach(d=>(getDayRO(d).meals||[]).forEach(m=>rows.push([d,m.type,m.name,m.qty,r2(num(m.kcal)),r2(num(m.protein)),r2(num(m.carbs)),r2(num(m.fat)),r2(num(m.sugar)),r2(num(m.fiber))])));
    return {h:['Tarih','Öğün','Yiyecek','Miktar','Kalori (kcal)','Protein (g)','Karbonhidrat (g)','Yağ (g)','Şeker (g)','Lif (g)'],rows};
  }
  if(kind==='lift'){
    const rows=[];days.forEach(d=>{const L=liftOf(d);if(L&&L.ex)L.ex.forEach(e=>(e.s||[]).forEach((s,j)=>{if(num(s.r)>0)rows.push([d,e.n,j+1,s.w===''||s.w==null?'':num(s.w),num(s.r),s.f?'evet':'',e.rir===undefined||e.rir===''?'':num(e.rir),r1(e1rm(num(s.w),num(s.r))),num(s.w)*num(s.r)])}))});
    return {h:['Tarih','Hareket','Set','Kilo (kg)','Tekrar','Tükeniş','RIR','Tahmini 1RM (kg)','Hacim (kg)'],rows};
  }
  if(kind==='cardio'){
    const rows=[],withHr=days.some(d=>(getDayRO(d).cardio||[]).some(x=>num(x.hr)>0));
    days.forEach(d=>(getDayRO(d).cardio||[]).forEach(x=>rows.push([d,x.t,num(x.min),x.km?num(x.km):'',x.speed?num(x.speed):'',x.incline!==undefined&&x.incline!==''?num(x.incline):'',...(withHr?[x.hr?num(x.hr):'']:[]),x.kcal?num(x.kcal):'',window.ATH?ATH.cardioStat(x.t,x.min,x.km,x):''])));
    return {h:['Tarih','Tür','Süre (dk)','Mesafe (km)','Hız (km/sa)','Eğim (%)',...(withHr?['Ortalama nabız (atım/dk)']:[]),'Tahmini kalori (kcal)','Özet'],rows};
  }
  const rows=days.map(d=>{const x=getDayRO(d),t=totals(d),c=x.chk||{},rd=readyOf(d),m=x.meas||{},cd=x.cardio||[];
    return [d,x.weight?num(x.weight):'',x.meals&&x.meals.length?r0(t.kcal):'',x.meals&&x.meals.length?r1(t.protein):'',x.meals&&x.meals.length?r1(t.carbs):'',x.meals&&x.meals.length?r1(t.fat):'',waterSum(d)||'',burnOf(d)?r0(burnOf(d)):'',SL[d]?r1(SL[d].asleep/60):'',
      rd?rd.score:'',c.en||'',c.sleepq||'',c.mot||'',c.sore||'',c.stress||'',cd.reduce((a,y)=>a+num(y.min),0)||'',cd.reduce((a,y)=>a+num(y.km),0)||'',...MEAS.map(([k])=>m[k]?num(m[k]):'')]});
  return {h:['Tarih','Kilo (kg)','Kalori (kcal)','Protein (g)','Karbonhidrat (g)','Yağ (g)','Su (ml)','Yakılan (kcal)','Uyku (sa)','Hazır oluş (0-100)','Enerji (1-5)','Uyku kalitesi (1-5)','Motivasyon (1-5)','Kas ağrısı (1-5)','Stres (1-5)','Kardiyo (dk)','Kardiyo (km)',...MEAS.map(([,l,u])=>l+' ('+u+')')],rows};
}
function remCard(){
  const R=remCfg(),perm=window.Notification?Notification.permission:'unsupported';
  const permTxt=perm==='granted'?'✅ Bildirim izni verildi.':perm==='denied'?'⛔ Bildirimler tarayıcıdan engellenmiş; hatırlatmalar yalnızca uygulama içinde görünür.':perm==='unsupported'?'Bu tarayıcı bildirim göstermiyor; hatırlatmalar uygulama içinde görünür.':'Bildirim izni henüz verilmedi.';
  return `<div class="card"><h3>⏰ Hatırlatmalar</h3><p class="small mut" style="margin:6px 0 0">Saat boşsa o hatırlatma kapalıdır. Yalnızca henüz yapmadığın şeyler için hatırlatır.</p>
    ${REM_DEF.map(([k,l])=>k==='water'
      ?`<div class="row between" style="margin-top:10px"><label for="rm${k}" style="margin:0">${l}</label><select id="rm${k}" data-i="rem" data-k="water" style="width:auto"><option value="">Kapalı</option>${[1,2,3].map(h=>`<option value="${h}" ${+R.water===h?'selected':''}>Her ${h} saatte (09–21)</option>`).join('')}</select></div>`
      :`<div class="row between" style="margin-top:10px"><label for="rm${k}" style="margin:0">${l}</label><input id="rm${k}" type="time" data-i="rem" data-k="${k}" value="${esc(R[k]||'')}" style="width:auto"></div>${k==='weigh'?`<div class="row between" style="margin-top:6px"><label for="rmwd" style="margin:0">Tartılma günü</label><select id="rmwd" data-i="rem" data-k="weighDay" style="width:auto"><option value="">Seç</option>${[1,2,3,4,5,6,0].map(w=>`<option value="${w}" ${R.weighDay!==undefined&&R.weighDay!==''&&+R.weighDay===w?'selected':''}>${WD_NAME[w]}</option>`).join('')}</select></div>`:''}`).join('')}
    ${toggleRow('restalarm','⏱ Dinlenme alarmı','Set arası süre bitince alarm gibi çalar: uygulama açıkken Kapat\'a basana kadar (en çok 1 dk) sesle; bildirim sunucusu açıkken kilitli ekranda da 20 sn arayla en çok 7 bildirim. Durdur\'a basınca, bildirime dokununca ya da kaydırınca susar.',restAlarmOn())}
    ${pushOk()?`<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)"><div><b>🔔 Bildirim sunucusu</b> <span class="small mut">· uygulama kapalıyken de</span></div>
      <p class="small mut" style="margin:6px 0 0">Sunucu, seçtiğin saatte ve yalnızca henüz yapmadığın işler için bu cihaza bildirim gönderir.</p>
      <p class="small" style="margin:8px 0 0">${PUSH.on?'✅ Bu cihazda açık.':'Bu cihazda kapalı.'}</p>
      <div class="row" style="gap:8px;margin-top:8px;flex-wrap:wrap">${PUSH.on?`<button class="btn alt sm" data-a="pushtest">Deneme bildirimi gönder</button><button class="btn alt sm" data-a="pushcheck">Durum kontrolü</button><button class="btn alt sm" data-a="pushoff">Bu cihazda kapat</button>`:`<button class="btn sm" data-a="pushon" ${PUSH.busy?'disabled':''}>${PUSH.busy?'Açılıyor…':'🔔 Bildirim sunucusunu aç'}</button>`}</div>
      ${PUSH.msg?`<p class="small" style="margin:8px 0 0;white-space:pre-line">${esc(PUSH.msg)}</p>`:''}</div>`
    :`<div class="row" style="gap:8px;margin-top:12px;flex-wrap:wrap"><button class="btn alt sm" data-a="remperm">🔔 Bildirimlere izin ver</button><button class="btn alt sm" data-a="remtest">Deneme gönder</button></div>
    <p class="small" style="margin:8px 0 0">${permTxt}</p>
    <p class="small" style="margin:8px 0 0">${PUSH.msg?esc(PUSH.msg):(location.protocol!=='https:'&&location.hostname!=='localhost'?'Uygulama kapalıyken bildirim için https adresi gerekir; şu an yalnızca uygulama açıkken bildirim gelir.':'Bu tarayıcı anlık bildirimi desteklemiyor; hatırlatmalar yalnızca uygulama açıkken bildirim olarak gelir. iPhone\'da önce uygulamayı ana ekrana ekle (iOS 16.4+).')}</p>`}
    <p class="note">Saat boşsa hatırlatma kapalıdır. Bildirimler Android'de Chrome, iPhone'da ana ekrana eklenmiş uygulama (iOS 16.4+) ile çalışır; telefonun pil tasarrufu uygulamayı kısıtlıyorsa bildirim gecikebilir. Uygulamayı açınca Bugün ekranının başında “Bekleyenler” kartı da çıkar.</p></div>`;
}
function injCard(){
  const L=(S.plan&&S.plan.inj)||[];
  return `<div class="card"><h3>🩹 Sakatlık / ağrı notları</h3><p class="small mut" style="margin:6px 0 0">Aktif bir sakatlık ya da ağrı yazarsan Bugün ekranında uyarı çıkar ve yapay zekâ koç yorumlarında bunu dikkate alır.</p>
    ${L.length?L.map(x=>`<div class="row between" style="margin-top:10px"><div class="grow" style="${x.on?'':'opacity:.6'}"><b>${esc(x.area)}</b>${x.note?' — '+esc(x.note):''}<div class="mut small">${esc(dmid(x.since))}${x.on?' · aktif':' · iyileşti'+(x.end?' ('+esc(dmid(x.end))+')':'')}</div></div>
      <button class="chip ${x.on?'on':''}" style="margin:0" data-a="injtog" data-id="${esc(x.id)}">${x.on?'İyileşti':'Tekrar aktif'}</button><button class="ghost" data-a="injdel" data-id="${esc(x.id)}" aria-label="Notu sil">✕</button></div>`).join(''):''}
    <div class="row" style="gap:6px;margin-top:12px;flex-wrap:wrap"><select id="injarea" aria-label="Bölge" style="flex:1;min-width:120px">${INJ_AREAS.map(a=>`<option>${a}</option>`).join('')}</select><input id="injnote" placeholder="not (örn. sağ, squat'ta sızlıyor)" maxlength="80" aria-label="Not" style="flex:2;min-width:140px" autocomplete="off"><button class="btn sm" data-a="injadd" style="min-width:64px">Ekle</button></div></div>`;
}
/* ---------- USDA ve Open Food Facts ürün arama ---------- */
function fsResHtml(){
  const F=V.fs;
  if(F.busy)return '<p class="small mut" role="status">Open Food Facts’te aranıyor…</p>';
  if(F.err)return `<p class="small" style="color:var(--bad)">${esc(F.err)}</p>${F.online?'<button class="chip" data-a="fsremote">Tekrar ara</button>':''}`;
  if(F.info===false&&!F.res?.length&&F.q.trim().length<2)return '<p class="small mut">Yerel besinleri burada arayabilir, paketli ürünler için barkod okutabilirsin.</p>';
  if(!F.res)return '';
  if(!F.res.length)return F.q.trim().length<2?'':`<p class="small mut">“${esc(F.q)}” için sonuç yok.</p>${F.online
    ?'<p class="small mut">Ürün adını yazıyla hesaplat veya barkodu dene.</p>'
    :'<button class="chip" data-a="fsremote">Open Food Facts’te ara</button>'}`;
  return F.res.map((r,i)=>{
    const p=r.per100,sg=r.servingG,title=`${r.brand?esc(r.brand)+' · ':''}${esc(r.name)}`;
    return `<div class="meal" style="align-items:center"><div class="grow"><div>${title}</div><div class="mut small num">100 g: ${r0(p.kcal)} kcal · P ${p.protein===undefined?'–':f1(p.protein)} · K ${p.carbs===undefined?'–':f1(p.carbs)} · Y ${p.fat===undefined?'–':f1(p.fat)}${sg?` · porsiyon ${r0(sg)} g ≈ ${r0(p.kcal*sg/100)} kcal`:''}${r.nutri?` · Nutri-Score ${esc(r.nutri.toUpperCase())}`:''}</div></div><button class="chip on" style="margin:0" data-a="fspick" data-ix="${i}">Ekle</button></div>`;
  }).join('')+'<p class="note">USDA FoodData Central ve Open Food Facts. Paketli ürün değerlerini etiketle karşılaştır.</p>';
}
function fsCard(){
  if(!V.fs.open)return '';
  return `<div class="card"><div class="row between"><h3>🔎 Ürün ara</h3><button class="ghost" data-a="fsopen" aria-label="Kapat">✕</button></div><p class="mut small" style="margin:4px 0 8px">Besin veya marka adı yaz. Ürünü seçince miktarını girebilirsin.</p>
    <input id="fsq" data-i="fsq" placeholder="Besin veya marka ara…" value="${esc(V.fs.q)}" autocomplete="off" aria-label="Ürün ara"><div id="fsres" style="margin-top:8px">${fsResHtml()}</div></div>`;
}
const fsPaint=()=>{const el=document.getElementById('fsres');if(el)el.innerHTML=fsResHtml()};
let fsT=null,fsReq=0;
async function fsRun(online=false){
  const F=V.fs,q=F.q.trim();
  const id=++fsReq;
  F.online=online;F.busy=online;F.err='';
  if(q.length<2&&F.info!==null&&F.info!==undefined){F.res=null;F.busy=false;fsPaint();return}
  if(online)fsPaint();
  try{
    const r=await api('/foods/search?q='+encodeURIComponent(q)+'&limit=20'+(online?'&online=1':''));
    if(id!==fsReq||q!==F.q.trim())return;
    F.res=q.length<2?null:r.items;F.info=r.catalog;
  }catch(e){if(id!==fsReq||q!==F.q.trim())return;F.err=errMsg(e)}
  F.busy=false;
  fsPaint();
}

function sleepCard(d){
  const n=SL[d],isToday=d===TODAY;
  const when=isToday?'dün gece':dmid(addDays(d,-1))+' gecesi';
  // Bağlı değilken "Sağlık'a bağla"; bağlanınca o düğme kalkar, yerine "Sağlık'tan çek" gelir (yalnızca bugün)
  const btn=!isToday?'':HS.enabled?`<button class="btn sm" data-a="pullhealth">🔄 Sağlık'tan çek</button>`
    :`<button class="btn alt sm" data-a="tab" data-t="settings" data-st="health">🍎 Sağlık'a bağla</button>`;
  let h=`<div class="card sleep"><div class="row between"><h3>😴 Uyku</h3><span class="mut small">${when}</span></div>`;
  if(!n){
    h+=`<p class="mut small" style="margin:8px 0 ${btn?'12px':'0'}">${HS.enabled
      ?(SLM.last?'Bu gün için uyku verisi yok.':'Uyku verisi henüz gelmedi. Düğmeyle çek; gelmezse kısayoluna uyku adımlarını ekle (Ayarlar → Sağlık).')
      :(isToday?'Uyku süreni, evrelerini ve yattığın–uyandığın saatleri iPhone\'daki Sağlık uygulamasından çekmek için Sağlık\'a bağlan.':'Bu gün için uyku verisi yok.')}</p>${btn?`<div class="btnrow">${btn}</div>`:''}</div>`;
    return h;
  }
  const eff=n.inBed>0?r0(n.asleep/n.inBed*100):0;
  h+=`<div class="row" style="align-items:flex-end;margin-top:6px;gap:12px;flex-wrap:wrap"><div class="num" style="font-size:40px;font-weight:700;line-height:1">${fmtDur(n.asleep)}</div>
    <div class="mut small" style="margin-bottom:4px"><b class="num" style="color:var(--ink)">${hhmm(n.asleepAt)} → ${hhmm(n.wake)}</b> arası uyudun</div></div>
    <div style="margin-top:12px">${sleepChart(n)}</div>`;
  const chips=[];
  if(n.stages){[['d','Derin',n.deep],['c','Çekirdek',n.core],['r','REM',n.rem]].forEach(([c,l,m])=>{if(m>0)chips.push(`<span class="chip"><i class="sdot" style="background:${SLC[c]}"></i>${l} <b class="num">${fmtDur(m)}</b> <span class="mut">%${r0(m/n.asleep*100)}</span></span>`)});
    if(n.unspec>0)chips.push(`<span class="chip"><i class="sdot" style="background:${SLC.u}"></i>Evresiz <b class="num">${fmtDur(n.unspec)}</b></span>`)}
  if(n.awake>0)chips.push(`<span class="chip"><i class="sdot" style="background:${SLC.a}"></i>Uyanık <b class="num">${fmtDur(n.awake)}</b></span>`);
  if(chips.length)h+=`<div style="margin-top:10px">${chips.join('')}</div>`;
  h+=`<div class="mut small" style="margin-top:4px;line-height:1.6">Yatağa girdin <b class="num" style="color:var(--ink)">${hhmm(n.bed)}</b> · yatakta ${fmtDur(n.inBed)}${eff?` · verimlilik %${eff}`:''}${n.nap>0?` · +${fmtDur(n.nap)} gündüz uykusu`:''}</div>`;
  if(!n.stages)h+=`<div class="mut small" style="margin-top:4px">Evre verisi yok (derin/REM için Apple Watch ile uyku takibi gerekir); yalnızca toplam süre gösteriliyor.</div>`;
  if(btn)h+=`<div class="btnrow" style="margin-top:12px">${btn}</div>`;
  return h+'</div>';
}
function viewToday(){
  if(V.workoutMode)return viewWorkout();
  const g=S.goals,d=V.date,t=totals(d),day=getDayRO(d),meals=day.meals||[];
  const burn=burnOf(d),bd=HB[d]||{};
  const {compared,net,left,deficit,expenditure}=calorieBalance(t.kcal,burn,g);
  const over=left<0,pct=g.kcal?Math.max(0,Math.min(100,Math.round(compared/g.kcal*100))):0;
  // 0% mavi, hedefe yaklaştıkça sarı, %100'de kırmızı: halka doluluğu ve renk aynı veriyi anlatır.
  const ringColor=over?'var(--bad)':`hsl(${Math.round(210-pct*2.1)} 82% 52%)`;
  const todayPlan=planDay(d),todayKind=planKind(d);
  const workoutDetail=todayKind==='train'?(todayPlan.name||'Programın hazır'):todayKind==='rest'?'Bugün dinlenme günü':'Kendi antrenmanını oluştur';
  let h=`<div class="today-heading"><div><span class="today-eyebrow">GÜNLÜK TAKİP</span><h1>Gününe odaklan.</h1><p>Beslenmen ve antrenmanın bir arada.</p></div></div>`+dayNav();
  h+=`<button class="workout-launch" data-a="workoutopen"><span class="workout-launch-icon" aria-hidden="true">↗</span><span class="workout-launch-copy"><span class="workout-launch-label">ANTRENMAN</span><strong>Antrenman modunu aç</strong><span>${esc(workoutDetail)}</span></span><span class="workout-launch-arrow" aria-hidden="true">→</span></button>`;
  const doneSets=((day.lift&&day.lift.ex)||[]).reduce((n,e)=>n+(e.s||[]).filter(s=>num(s.r)>0).length,0);
  const weekDays=Array.from({length:7},(_,i)=>addDays(d,-i));
  const trainingDays=weekDays.filter(x=>((liftOf(x)||{}).ex||[]).some(e=>(e.s||[]).some(s=>num(s.r)>0))).length;
  const history=liftHistory();
  const records=Object.values(history).filter(x=>{const current=x.s.filter(q=>q.d===d),before=x.s.filter(q=>q.d<d);return current.length&&before.length&&bestOf(current.flatMap(q=>q.sets))>Math.max(...before.map(q=>bestOf(q.sets)))}).length;
  const overviewMetrics=[['Yenen kalori',t.kcal,'kcal',g.kcal,'var(--carb)'],['Protein',t.protein,'g',g.protein,'var(--pro)'],['Su',waterSum(d),'ml',waterGoal(),'var(--water)']];
  h+=`<section class="daily-overview" aria-label="Günlük özet">
    <div class="overview-head"><div><span class="overview-kicker">GÜNLÜK TAKİP</span><h2>Günün özeti</h2></div><span class="overview-date">${esc(dlabel(d))}</span></div>
    <div class="overview-grid">
      ${overviewMetrics.map(([label,value,unit,goal,color],index)=>`<div class="overview-metric" style="--metric-color:${color}">
        <span class="overview-label"><i aria-hidden="true"></i>${label}</span>
        <strong>${r0(value).toLocaleString('tr-TR')} <small>${unit}</small></strong>
        <small>${goal?'Hedef '+r0(goal).toLocaleString('tr-TR')+' '+unit:'Hedef belirlenmedi'}</small>
        ${index===0&&burn?`<small>Net ${r0(net).toLocaleString('tr-TR')} kcal</small>`:''}
        <div class="overview-track" aria-hidden="true"><i style="--progress:${goal?Math.min(1,Math.max(0,(index===0?compared:value)/goal)):0}"></i></div>
      </div>`).join('')}
      <div class="overview-metric overview-training">
        <span class="overview-label"><i aria-hidden="true"></i>Antrenman</span>
        <strong>${doneSets} <small>set</small></strong>
        <small>${doneSets?'Kaydedildi':'Henüz kayıt yok'}</small>
        <div class="overview-track" aria-hidden="true"><i style="--progress:${doneSets?1:0}"></i></div>
      </div>
    </div>
    <div class="quick-actions"><button data-a="quickfood"><span aria-hidden="true">＋</span> Öğün ekle</button><button data-a="wadd" data-v="200"><span aria-hidden="true">＋</span> 200 ml su</button></div>
    <p class="overview-week"><span class="overview-week-icon" aria-hidden="true">↗</span><span>Son 7 gün <b>${trainingDays} antrenman günü</b>${records?' · '+records+' harekette kişisel rekor':''}</span></p>
  </section>`;
  h+=remBanner(d);
  if(V.undo)h+=`<div class="undo"><span>Silindi: ${esc(V.undo.m.name)}</span><button data-a="mundo">Geri al</button></div>`;
  if(!g.kcal){
    h+=`<div class="card"><h3>Önce hedeflerini belirle</h3><p class="mut">Profil sekmesine boy, kilo ve yaşını gir; günlük kalori ve protein hedefini hesaplayayım.</p><button class="btn" data-a="tab" data-t="settings" data-st="profile">Ayarlara git</button></div>`;
  }else{
    h+=`<div class="card hero" style="--ring-color:${ringColor}">
      <div class="heroHead">
        <div class="heroMain">
          <div class="mut small">${over?'Hedefi aştın':'Kalan kalori'}</div>
          <div class="big num ${over?'over':''}">${Math.abs(r0(left)).toLocaleString('tr-TR')}<span class="unit">kcal</span></div>
        </div>
        <div class="hring${over?' over':''}" style="--p:${pct}" role="img" aria-label="Günlük kalori hedefinin yüzde ${pct} kadarı">
          <svg viewBox="0 0 48 48" aria-hidden="true"><circle class="rbg" cx="24" cy="24" r="20"></circle><circle class="rfg" cx="24" cy="24" r="20"></circle></svg>
          <span class="rp"><b class="num">${pct}</b><i>%</i></span>
        </div>
      </div>
      <div class="bar"><i style="width:${Math.max(0,Math.min(100,compared/g.kcal*100))}%;background:${over?'var(--bad)':'var(--kcal)'}"></i></div>
      <div class="row between small mut" style="margin-top:8px"><span>Yenen <b class="num" style="color:var(--ink)">${r0(t.kcal)}</b></span>${burn?`<span>Yakılan <b class="num" style="color:var(--ink)">−${r0(burn)}</b></span><span>Net <b class="num" style="color:var(--ink)">${r0(net)}</b></span>`:''}<span>Hedef <b class="num" style="color:var(--ink)">${g.kcal}</b></span></div>
      <div style="margin-top:12px">${deficit!==null?`<span class="chip">${deficit>=0?'Kalori açığı':'Kalori fazlası'}: <b class="num">${Math.abs(r0(deficit))}</b> kcal <span class="mut">(harcama ~${r0(expenditure)})</span></span>`:''}${(()=>{const lbl=burn?`Yakılan ${r0(burn)} kcal · ${bd.src==='manual'?'elle':'Apple Sağlık'}${bd.steps?' · '+Number(bd.steps).toLocaleString('tr-TR')+' adım':''}`:'';
        // Sağlık bağlıyken bugün elle giriş yok (yalnızca Sağlık'tan çek); geçmiş günlerde kısayol kaçırdıysa elle girilebilir
        if(HS.enabled&&d===TODAY)return burn?`<span class="chip">🔥 ${lbl}</span>`:'';
        if(HS.enabled)return `<button class="chip" data-a="burnedit" aria-expanded="${!!V.burnEdit}">🔥 ${lbl||'Geçmiş gün için yakılan kalori ekle'}</button>`;
        return `<button class="chip" data-a="burnedit" aria-expanded="${!!V.burnEdit}">🔥 ${lbl||'Yakılan kalori ekle'}</button>`})()}${HS.enabled&&d===TODAY?`<button class="chip" data-a="pullhealth">🔄 Sağlık'tan çek</button>`:''}${!HS.enabled&&d===TODAY?`<button class="chip" data-a="tab" data-t="settings" data-st="health">🍎 Sağlık'a bağla</button>`:''}</div>
      ${V.burnEdit&&(!HS.enabled||d!==TODAY)?`<form data-f="burn" class="row" style="gap:8px;margin-top:10px" autocomplete="off"><input name="kcal" inputmode="numeric" placeholder="Yakılan kcal (aktif enerji)" aria-label="Yakılan kalori" value="${burn?r0(burn):''}"><button class="btn sm">Kaydet</button>${HB[d]?`<button type="button" class="btn alt sm" data-a="burndel">Sil</button>`:''}</form>`:''}
      ${d===TODAY&&(healthPull||healthMessage)?`<p class="small mut" role="status">${esc(healthPull?'Sağlık’tan aktif enerji bekleniyor…':healthMessage)}</p>`:''}
    </div>
    <div class="card grid3">
      ${[['Protein',t.protein,g.protein,'var(--pro)'],['Karb.',t.carbs,g.carbs,'var(--carb)'],['Yağ',t.fat,g.fat,'var(--fat)']].map(([n,v,tg,c])=>`<div class="macro"><div class="mut small">${n}</div><div class="v num">${r0(num(v))}<span class="mut small"> /${tg}g</span></div>${bar(num(tg)>0?num(v)/num(tg)*100:0,c)}</div>`).join('')}
    </div>`;
  }
  h+=proteinCard(d);
  h+=checkinCard(d);
  h+=sleepCard(d);
  h+=waterCard(d);
  h+=`<div class="card" id="food-card"><h3>Ne yedin?</h3>
    <p class="mut small" style="margin:4px 0 8px">Doğal yaz: “2 yumurta, 1 dilim tam buğday ekmeği, bir bardak süt”. Gramaj ya da etiket değeri yazarsan aynen kullanırım.</p>
    <textarea data-i="food" placeholder="Yediklerini buraya yaz…">${esc(V.food)}</textarea>
    ${thumbs('fimgs')}
    <div class="btnrow" style="margin-top:8px">${foodPhotoBtn('meal','🍽 Yemek fotoğrafı')}${foodPhotoBtn('label','🏷 Etiket fotoğrafı')}<button class="btn alt sm" data-a="bcopen" aria-expanded="${V.bc.open}">▥ Barkod</button><button class="btn alt sm" data-a="fsopen">🔎 Ürün ara</button><button class="btn alt sm" data-a="manualopen" aria-expanded="${!!V.manualFood}">Elle ekle</button>${precBtn()}</div>
    <p class="mut small" style="margin:8px 0 0">En doğru sonuç için: paketli üründe <b>barkodu</b> tara; yemekte fotoğrafı üstten çek, tabağın tamamı ve yanında çatal/kaşık gibi bir ölçü nesnesi görünsün; biliyorsan gramajı yazıya ekle.</p>
    <div class="row" style="margin-top:8px"><select data-i="mealtype" style="width:auto" aria-label="Öğün">${MEAL_TYPES.map(m=>`<option ${m===V.mealType?'selected':''}>${m}</option>`).join('')}</select>
    <button class="btn grow" data-a="analyze" ${V.busy?'disabled':''}>${V.busy?esc(V.busyMsg||'Hesaplıyorum…'):'Kaloriyi hesapla'}</button></div>
    ${V.err?`<p class="small" style="color:var(--bad)">${esc(V.err)}</p>`:''}
    ${S.lib.length?`<div class="small mut" style="margin:12px 0 6px">Ürünlerim (dokun ekle)</div>${S.lib.slice(0,12).map(x=>`<button class="chip" data-a="ladd" data-id="${x.id}">⭐ ${esc(x.name)} · ${r0(x.n.kcal||0)}</button>`).join('')}`:''}
    ${(()=>{const ff=freqFoods();return ff.length?`<div class="small mut" style="margin:12px 0 6px">Sık yediklerin</div>${ff.map((x,i)=>`<button class="chip" data-a="qadd" data-ix="${i}">${esc(x.it.name)} · ${x.it.kcal===undefined?'–':r0(num(x.it.kcal))}</button>`).join('')}`:''})()}
  </div>`;
  if(V.bc.open){
    h+=`<div class="card" id="bccard"><h3>Barkodla ekle</h3><p class="mut small" style="margin:4px 0 8px">Paketli ürünün barkod numarasını yaz ya da kamerayla tara. Değerler Open Food Facts veritabanından gelir (topluluk verisi; etiketle karşılaştırman iyi olur).</p>
      <div class="row"><input data-i="bc" inputmode="numeric" placeholder="örn. 8690504010001" value="${esc(V.bc.code)}" aria-label="Barkod numarası"><button class="btn sm" data-a="bcsearch" ${V.bc.busy?'disabled':''} style="min-width:72px">${V.bc.busy?'…':'Ara'}</button></div>
      <div class="btnrow" style="margin-top:8px">${camOk()?`<button class="btn alt sm" data-a="bcscan">📷 Kamerayla tara</button>`:''}<label class="btn alt sm filebtn">🖼 Fotoğraftan oku<input type="file" accept="image/*" data-i="bcfile" style="display:none"></label></div>
      <p class="mut small" style="margin:6px 0 0">Kontrol hanesi geçmeyen (yanlış okunmuş) barkodlar otomatik reddedilir.</p>
      ${V.bc.err?`<p class="flag">⚠ ${esc(V.bc.err)}</p>`:''}</div>`;
  }
  h+=fsCard();
  if(V.manualFood)h+=`<form class="card" data-f="manualfood">
    <h3>Elle besin ekle</h3><p class="small mut">Etiketteki 100 g değerlerini ve yediğin miktarı gir.</p>
    <div class="grid2"><label>Besin adı<input name="name" maxlength="120" value="${esc(V.manualFood?.name||'')}" required></label><label>Miktar (g)<input name="g" inputmode="decimal" value="${esc(V.manualFood?.g||'')}" required></label>
    ${MACROS.map(k=>`<label>${esc(LB[k][0])} (${LB[k][1]}/100 g)<input name="${k}" inputmode="decimal" required></label>`).join('')}</div>
    <div class="btnrow" style="margin-top:8px"><button type="button" class="btn alt sm" data-a="manualopen">İptal</button><button class="btn sm">Önizle</button></div>
  </form>`;
  if(V.preview){
    h+=`<div class="card" style="border-color:var(--pro)"><h3>Şunları buldum</h3><p class="small mut" style="margin:2px 0 0">Miktarı (g/ml) düzeltirsen değerler otomatik güncellenir.</p>${V.preview.map((i,ix)=>{
      const reason=foodConfidenceReason(i);
      return `<div class="pv">
      <div class="row"><b class="grow">${esc(i.name)}</b><button class="ghost" data-a="pdel" data-ix="${ix}" aria-label="Çıkar">✕</button></div>
      <div class="mut small">${esc(i.qty)}</div>
      ${i.photo?`<div class="small mut">📸 Fotoğraftan tahmin${i.range?`: ${r0(i.range[0])}–${r0(i.range[1])} g aralığında`:''}. Tartıyla ya da ölçüyle doğrulayıp miktarı düzeltirsen değerler güncellenir.</div>`:''}
      <div class="row" style="align-items:flex-end;margin-top:6px"><div style="width:96px"><label for="pg${ix}">Miktar (${['USDA','CoFID'].includes(i.basis)?'g':'g/ml'})</label><input id="pg${ix}" data-i="pg" data-ix="${ix}" inputmode="decimal" value="${esc(i.gramsInput??i.g)}" aria-invalid="${!!i.invalidGrams}"></div><div class="grow num" id="pvs-${ix}">${pvLine(i)}</div></div>
      <div style="margin-top:6px">${confChip(i.conf,i.basis)}<button class="chip" data-a="plib" data-ix="${ix}" ${i.saved?'disabled':''}>${i.saved?'⭐ kaydedildi':'⭐ Ürünlerime kaydet'}</button></div>
      <div id="pvr-${ix}" class="small mut">${foodPreviewReason(i)}</div>
      ${i.ref?(i.useRef?`<div class="small" style="margin-top:6px">📚 <b>${esc(i.ref.source)}</b>: ${esc(i.ref.name)}${i.missing?` <span class="mut">· kaynağın vermediği besinler toplama katılmaz</span>`:''}</div>`
        :`<div class="small" style="margin-top:6px">📚 Aday: ${esc(i.ref.source)} · ${esc(i.ref.name)}. Ürün ve hazırlama şekli aynıysa seç. <button class="chip" data-a="palt" data-ix="${ix}">Referans değerini kullan</button></div>`):''}
      ${i.note&&i.note!==reason?`<div class="small mut">${esc(i.note)}</div>`:''}${i.flags.map(f=>`<div class="flag">⚠ ${esc(f)}</div>`).join('')}</div>`;
    }).join('')}
    <div class="mut small" style="margin-top:4px" id="pvt">${pvTotal(V.preview)}</div>
    ${V.pnotes.length?`<div class="small" style="margin-top:8px"><b>Doğrulama düzeltmeleri:</b><br>${V.pnotes.map(esc).join('<br>')}</div>`:''}
    <div class="row" style="margin-top:10px"><button class="btn alt grow" data-a="pcancel">İptal</button><button class="btn grow" data-a="padd">${dlabel(d)} ekle</button></div></div>`;
  }
  if(!meals.length)h+=`<div class="card meal-empty"><h3>Henüz öğün eklenmedi</h3><p>İlk öğününü ekleyerek günlük takibine başla.</p><button class="btn alt sm" data-a="quickfood">Öğün ekle</button></div>`;
  if(meals.length){
    h+=`<h2>Öğünler</h2>`;
    MEAL_TYPES.forEach(gn=>{
      const items=meals.map((m,ix)=>({...m,ix})).filter(m=>m.type===gn);
      if(!items.length)return;
      const sub=sumNutrition(items,MACROS);
      h+=`<div class="card"><div class="row between"><h3>${gn}</h3><span class="mut small num">${r0(sub.kcal)} kcal · ${nutrientText(sub.protein)}g protein</span></div>${items.map(m=>{
        const ed=V.edit===m.ix;
        return `<div class="meal"><div class="grow"><div>${esc(m.name)}</div><div class="mut small">${esc(m.qty||'')} · P ${nutrientText(m.protein)}g K ${nutrientText(m.carbs)}g Y ${nutrientText(m.fat)}g</div></div><b class="num">${m.kcal===undefined?'–':r0(num(m.kcal))}</b><button class="ghost" data-a="medit" data-ix="${m.ix}" aria-label="Düzenle">✎</button><button class="ghost" data-a="mdel" data-ix="${m.ix}" aria-label="Sil">✕</button></div>
        ${ed?`<form class="grid2" data-f="mupdate" style="padding:0 0 10px"><input type="hidden" name="ix" value="${m.ix}">
          ${quantity(m.g)?`<label>Miktar (${['USDA','CoFID'].includes(m.basis)?'g':'g/ml'})<input name="g" inputmode="decimal" value="${esc(m.g)}" required></label>`:''}
          ${m.foodId?`<div class="small mut">${esc(m.basis||'')}</div>`:MACROS.map(k=>`<label>${esc(LB[k][0])}<input name="${k}" inputmode="decimal" value="${esc(m[k]===undefined?'':r2(num(m[k])))}"></label>`).join('')}
          ${canCorrectMeal(m)?`<button type="button" class="btn alt sm" data-a="mreference" data-ix="${m.ix}">Standart referansı kontrol et</button>`:''}
          <button class="btn sm" style="grid-column:1/-1">Kaydet</button></form>`:''}`;
      }).join('')}</div>`;
    });
  }
  if(day.nutritionCorrections?.length)h+=`<div class="card"><h3>Besin düzeltmeleri</h3>${day.nutritionCorrections.map((entry,i)=>`<div class="meal"><span class="grow">${esc(entry.original.name)}</span><button class="chip" data-a="mrestore" data-ix="${i}">Düzeltmeyi geri al</button></div>`).join('')}</div>`;
  h+=injBanner();
  // Antrenman ayrıntıları yalnızca Spor Modu içinde girilir; ana ekranda üstteki giriş düğmesi yeterlidir.
  h+=swapCard(d);
  h+=cardioCard(d);
  h+=measCard(d);   // antrenman: yemek bölümünün (Ne yedin? ve Öğünler) altında
  h+=suppCard(d);
  const supTaken=Object.keys(day.sup||{}).length>0;
  if(meals.length||supTaken){
    const {coverage, references, limits, fromSupplements, rows}=nutritionDetails(day,S.profile);
    const saturated=coverage.sat.amount!==null&&coverage.kcal.amount>0&&!coverage.sat.partial&&!coverage.kcal.partial
      ?coverage.sat.amount*9/coverage.kcal.amount*100:null;
    const wr=S.prefs.ulWarn===false?[]:upperWarnings(limits);
    if(wr.length)h+=`<div class="card warn"><h3>⚠ Üst sınır uyarısı</h3><p class="small" style="margin:6px 0">${wr.map(esc).join('<br>')}</p><p class="note" style="margin:6px 0 0">Bu karşılaştırma yaşa, cinsiyete ve kayıtlı kaynaklara dayanır.</p></div>`;
    h+=`<div class="card"><h3>Detaylı besin analizi</h3>
      ${macroSplit(t)}
      <div class="small" style="margin-top:12px"><b>Karbonhidrat dağılımı:</b> <span class="num">${carbSplit(coverage,rows)}</span></div>
      <div class="small" style="margin-top:6px"><b>Yağ dağılımı:</b> <span class="num">toplam ${intakeText(coverage.fat,'g')} · doymuş ${intakeText(coverage.sat,'g')} · tekli doymamış ${intakeText(coverage.mono,'g')} · çoklu doymamış ${intakeText(coverage.poly,'g')}</span></div>
      ${saturated!==null&&num(S.profile.age)>=2?`<p class="small mut" style="color:${saturated>10?'var(--kcal)':'var(--mut)'}">Doymuş yağ toplam enerjinin %${f1(saturated)}’i · DSÖ önerisi en çok %10</p>`:''}
      ${nGroups(coverage,references,limits,fromSupplements)}
      ${supTaken?`<p class="note" style="margin-top:6px">Toplamlara aldığın takviyeler de dahil.</p>`:''}
    </div>`;
  }
  h+=`<div class="card"><label for="wt">Sabah kilon (kg)</label><input id="wt" data-i="weight" inputmode="decimal" placeholder="örn. 78.4" value="${esc(getDayRO(d).weight??'')}"></div>`;
  return h;
}
function pvLine(i){return `<b>${i.n.kcal===undefined?'–':r0(i.n.kcal)}</b> kcal · ${nSummary(i.n)}`}
function pvTotal(items){
  const total=nutritionCoverage(items.map(i=>({...i.n,nutritionTrace:i.nutritionTrace,nutritionPartial:i.nutritionPartial})),[...MACROS,'sat']);
  return `Toplam <b class="num" style="color:var(--ink)">${intakeText(total.kcal,'kcal')}</b> · P ${intakeText(total.protein,'g')} · K ${intakeText(total.carbs,'g')} · Y ${intakeText(total.fat,'g')} (doymuş ${intakeText(total.sat,'g')})`;
}
function updPv(ix){
  const it=V.preview&&V.preview[ix];if(!it)return;
  const a=document.getElementById('pvs-'+ix);if(a)a.innerHTML=pvLine(it);
  const b=document.getElementById('pvt');if(b)b.innerHTML=pvTotal(V.preview);
  const reason=document.getElementById('pvr-'+ix);if(reason)reason.innerHTML=foodPreviewReason(it);
}

/* ---------- Sohbet ---------- */
function viewChat(){
  const c=V.chat,off=!!(AUTH.config&&AUTH.config.ai===false);
  const active=c.sessions.find(s=>s.id===c.sid);
  const title=c.sid?((active&&active.title)||c.title||'Sohbet'):'Yeni sohbet';
  const groups=chatGroups();
  const list=groups.length?groups.map(g=>`<div class="cgroup"><div class="cgroup-t">${esc(g.label)}</div>${g.items.map(s=>`<div class="csess ${s.id===c.sid?'on':''}" data-a="chatopen" data-id="${esc(s.id)}" role="button" tabindex="0">
      <span class="csess-ico" aria-hidden="true">◌</span>
      <span class="csess-main"><span class="csess-t">${esc(s.title||'Sohbet')}</span>${s.preview?`<span class="csess-p">${esc(s.preview)}</span>`:''}</span>
      <button class="ghost csess-x" data-a="chatdel" data-id="${esc(s.id)}" aria-label="Sohbeti sil" title="Sil">✕</button>
    </div>`).join('')}</div>`).join(''):`<div class="cside-empty">Henüz sohbet yok.<br>İlk mesajınla yeni bir sohbet başlat.</div>`;

  let h=`<div class="chatwrap${c.open?' side-open':''}">
  <aside class="cside" id="chatside" aria-label="Sohbet geçmişi">
    <div class="cside-top">
      <button class="btn cnew" data-a="chatnew">＋ Yeni sohbet</button>
      <button class="ghost cside-close" data-a="chatside" aria-label="Paneli kapat">✕</button>
    </div>
    <div class="cside-head">Sohbet geçmişi <span>${c.sessions.length}</span></div>
    <div class="cside-list">${c.loading?`<div class="cside-load"><span class="skel"></span><span class="skel"></span><span class="skel"></span></div>`:list}</div>
    <div class="cside-foot"><span class="mut small">Sohbetlerin hesabına kaydedilir.</span></div>
  </aside>
  <div class="cside-scrim" data-a="chatside" aria-hidden="true"></div>
  <div class="cmain">
    <header class="ctop">
      <button class="ghost cmenu" data-a="chatside" aria-label="Sohbet geçmişi" aria-expanded="${c.open}" aria-controls="chatside">☰</button>
      <div class="chat-avatar" aria-hidden="true">✳</div><div class="ctop-t"><div class="ctitle">${esc(title)}</div><div class="chat-status"><i aria-hidden="true"></i>${off?'Yapay zekâ kapalı':'Spor Hocam · AI asistanın'}</div></div>
      <button class="ghost ctop-new" data-a="chatnew" aria-label="Yeni sohbet" title="Yeni sohbet">＋</button>
    </header>
    <div class="chatbox" id="chatbox" role="log" aria-live="polite" aria-label="Sohbet mesajları">`;

  if(off)h+=`<div class="chat-off">⚙️ Yapay zekâ bu sunucuda kapalı. Yönetici bir API anahtarı eklediğinde sohbet otomatik açılır. Geçmiş sohbetlerini okumaya devam edebilirsin.</div>`;

  if(c.loadingMsgs){
    h+=`<div class="cmsg-load"><span class="skel wide"></span><span class="skel"></span><span class="skel wide"></span></div>`;
  }else if(!c.msgs.length){
    h+=`<div class="chatstart">
      <div class="chatstart-ico" aria-hidden="true">✳</div>
      <div class="chatstart-label">SPOR HOCAM AI</div><h3>${c.sid?'Bu sohbet boş':'Birlikte daha ileriye.'}</h3>
      <p class="mut small">Antrenmanından beslenmene, aklındaki her şeyi sor. Boy, kilo, hedeflerin ve günlük verilerin yanıt oluşturmak için modele otomatik iletilir.</p>
      ${off?'':`<div class="chatsug">${CHAT_SUGG.map(q=>`<button class="chip" data-a="chatsug" data-t="${esc(q)}">${esc(q)} <span aria-hidden="true">↗</span></button>`).join('')}</div>`}
    </div>`;
  }

  h+=c.msgs.map(m=>{
    const user=m.role==='user';
    const pics=(Array.isArray(m.images)&&m.images.length)?`<div class="msgimgs">${m.images.slice(0,4).map((src,i)=>`<img src="${esc(src)}" alt="Fotoğraf ${i+1}" loading="lazy">`).join('')}</div>`:'';
    return `<div class="msg ${user?'user':'ai'}">${!user?'<div class="msg-author"><span aria-hidden="true">✳</span> Spor Hocam</div>':''}${pics}${m.content?`<div class="bubble">${esc(m.content)}</div>`:''}</div>`;
  }).join('');
  if(c.busy)h+=`<div class="msg ai typingrow"><div class="bubble typing" role="status" aria-label="Yapay zekâ yazıyor"><span></span><span></span><span></span></div></div>`;
  if(c.err)h+=`<div class="msg ai"><div class="bubble err">${esc(c.err)}</div></div>`;
  h+=`</div>`;

  if(!off){
    const canImgs=imgMax()>0,fullImgs=c.imgs.length>=Math.min(4,imgMax()||4);
    const strip=c.imgs.length?`<div class="cattach-strip">${c.imgs.map((x,i)=>`<div class="cattach"><img src="${x.thumb}" alt="Fotoğraf ${i+1}"><button type="button" class="cattach-x" data-a="chatimgdel" data-ix="${i}" aria-label="Fotoğrafı kaldır">✕</button></div>`).join('')}</div>`:'';
    h+=`<form data-f="chat" class="cform" autocomplete="off">
    ${strip}
    <div class="cform-box">
      ${canImgs?`<label class="cattach-btn${c.busy||fullImgs?' off':''}" title="Fotoğraf ekle" aria-label="Fotoğraf ekle">📷<input type="file" accept="${esc(imgAccept())}" multiple data-i="chatimg" ${c.busy||fullImgs?'disabled':''} style="display:none"></label>`:''}
      ${canImgs?`<button type="button" class="cattach-btn${c.busy||fullImgs||c.rec?' off':''}" data-a="chatrec" title="Form çek" aria-label="Egzersiz formunu kaydet">${c.rec?'⏺':'🎥'}</button>`:''}
      <textarea data-i="chat" name="text" rows="1" maxlength="4000" placeholder="Aklındaki soruyu yaz…" aria-label="Mesaj">${esc(c.draft)}</textarea>
      <button class="csend" type="submit" ${c.busy?'disabled':''} aria-label="Gönder">${c.busy?'<span class="csend-busy"></span>':'↑'}</button>
    </div>
    ${c.imgs.length?`<div class="cattach-count mut small"><b>${c.imgs.length} fotoğraf</b> eklendi</div>`:''}
  </form>`;
  }

  h+=`</div></div>`;
  return h;
}

/* ---------- Takviye ---------- */
function suppChips(n){
  const a=NK.filter(k=>num(n[k])>0);
  return a.length?a.map(k=>`<span class="chip">${LB[k][0]} ${f1(n[k])} ${LB[k][1]}</span>`).join(''):'<span class="mut small">İçerik bilgisi yok</span>';
}
const otherChips=o=>(o&&o.length)?o.map(x=>`<span class="chip">${esc(x.n)} ${f1(x.v)} ${esc(x.u)}</span>`).join(''):'';
function viewSupp(){
  let h=`<h2 style="margin-top:6px">Takviyelerim</h2>`;
  if(!S.supps.length)h+=`<div class="empty" style="padding:8px">Henüz takviye eklemedin.</div>`;
  S.supps.forEach(s=>{
    const ed=V.sedit===s.id;
    const shown=ed?NK.filter(k=>num((s.n||{})[k])>0||(V.sf[s.id]||[]).includes(k)):[];
    const free=NK.filter(k=>!shown.includes(k));
    h+=`<div class="card"><div class="row between"><div class="grow"><h3>${esc(s.name)}</h3><div class="mut small">Bir doz: ${esc(s.dose||'1 doz')}</div></div><button class="ghost" data-a="sedit" data-id="${s.id}" aria-label="Düzenle">✎</button><button class="ghost" data-a="sdel" data-id="${s.id}" aria-label="Sil">✕</button></div>
    <div style="margin-top:8px">${suppChips(s.n||{})}${otherChips(s.other)}</div>
    <div style="margin-top:4px">${s.conf?confChip(s.conf,s.basis):''}</div>${s.note?`<p class="small mut">${esc(s.note)}</p>`:''}
    ${ed?`<div style="margin-top:10px"><div class="grid2"><div><label>Ad</label><input data-i="sname" data-id="${s.id}" value="${esc(s.name)}"></div><div><label>Bir doz</label><input data-i="sdose" data-id="${s.id}" value="${esc(s.dose||'')}"></div></div>
      <p class="small mut" style="margin:10px 0 4px">Bir dozdaki miktarlar (etiketle karşılaştırıp düzelt)</p><div class="grid2">${shown.map(k=>`<div><label>${LB[k][0]} (${LB[k][1]})</label><input data-i="sfield" data-id="${s.id}" data-k="${k}" inputmode="decimal" value="${(s.n||{})[k]||''}"></div>`).join('')}</div>
      <div style="margin-top:8px"><select data-i="saddf" data-id="${s.id}" aria-label="Alan ekle"><option value="">+ Başka bir değer ekle…</option>${free.map(k=>`<option value="${k}">${LB[k][0]} (${LB[k][1]})</option>`).join('')}</select></div>
      <p class="small mut" style="margin:10px 0 4px">Diğer etken maddeler (kreatin, kafein, CFU…)</p>
      ${(s.other||[]).map((o,oi)=>`<div class="row" style="margin-bottom:6px"><input data-i="so" data-id="${s.id}" data-ix="${oi}" data-f="n" placeholder="Ad" value="${esc(o.n)}" aria-label="Etken madde adı"><input data-i="so" data-id="${s.id}" data-ix="${oi}" data-f="v" inputmode="decimal" placeholder="Miktar" value="${esc(o.v)}" style="max-width:90px" aria-label="Miktar"><input data-i="so" data-id="${s.id}" data-ix="${oi}" data-f="u" placeholder="Birim" value="${esc(o.u)}" style="max-width:72px" aria-label="Birim"><button class="ghost" data-a="sodel" data-id="${s.id}" data-ix="${oi}" aria-label="Sil">✕</button></div>`).join('')}
      <div class="btnrow"><button class="btn alt sm" data-a="soadd" data-id="${s.id}">+ Etken madde</button><button class="btn sm" data-a="sedit" data-id="${s.id}">Tamam</button></div></div>`:''}</div>`;
  });
  h+=`<h2>Takviye ekle</h2><div class="card">
    <p class="mut small" style="margin:0 0 8px">Ürün adını (marka + ürün) ve dozunu yaz. En doğru sonuç için etiketin (Supplement Facts / Besin Değerleri) fotoğrafını ekle; etiketteki değerleri aynen okurum. Örn: “Solgar D3 1000 IU günde 1 kapsül”, “Whey protein 1 ölçek”.</p>
    <textarea data-i="stext" placeholder="Takviyeni yaz…">${esc(V.stext)}</textarea>
    ${thumbs('simgs')}
    <div class="btnrow" style="margin-top:8px">${photoBtn('simgs','simg','Etiket fotoğrafı')}${precBtn()}</div>
    <button class="btn full" style="margin-top:8px" data-a="sparse" ${V.sbusy?'disabled':''}>${V.sbusy?esc(V.busyMsg||'Hesaplıyorum…'):'İçeriğini hesapla'}</button>
    ${V.serr?`<p class="small" style="color:var(--bad)">${esc(V.serr)}</p>`:''}</div>`;
  if(V.spreview){
    h+=`<div class="card" style="border-color:var(--pro)"><h3>Şunları buldum</h3>${V.spreview.map((s,i)=>`<div class="pv"><div class="row between"><b>${esc(s.name)}</b><button class="ghost" data-a="spdel" data-ix="${i}" aria-label="Çıkar">✕</button></div><div class="mut small">Bir doz: ${esc(s.dose)}</div><div style="margin-top:6px">${suppChips(s.n)}${otherChips(s.other)}</div><div style="margin-top:4px">${confChip(s.conf,s.basis)}</div>${s.note?`<p class="small mut">${esc(s.note)}</p>`:''}${s.flags.map(f=>`<div class="flag">⚠ ${esc(f)}</div>`).join('')}${s.conf==='düşük'?`<div class="small mut">Güven düşük: etiket fotoğrafı ekleyerek tekrar hesapla ya da ekledikten sonra ✎ ile etikete göre düzelt.</div>`:''}</div>`).join('')}
    ${V.snotes.length?`<div class="small" style="margin-top:8px"><b>Doğrulama düzeltmeleri:</b><br>${V.snotes.map(esc).join('<br>')}</div>`:''}
    <div class="row" style="margin-top:10px"><button class="btn alt grow" data-a="spcancel">İptal</button><button class="btn grow" data-a="spadd">Takviyelerime ekle</button></div></div>`;
  }
  h+=`<p class="note">Bugün sekmesinde her gün aldığın dozu işaretle; içerik günlük kalori, makro, vitamin ve mineral toplamına otomatik eklenir. Ürün formülleri markaya ve ülkeye göre değişebilir; güveni düşük olanları etiketle doğrula. Bu uygulama tıbbi tavsiye vermez.</p>`;
  return h;
}

/* ---------- Geçmiş ---------- */
function viewHistory(){
  const months=[...new Set([TODAY.slice(0,7),...Object.keys(S.months)])].sort().reverse();
  if(!V.hm||!months.includes(V.hm))V.hm=months[0];
  const all=Object.keys(S.months[V.hm]?.days||{}).filter(hasData).sort().reverse();
  const shown=V.hmore?all:all.slice(0,31);
  const logged=all.filter(d=>(getDayRO(d).meals||[]).length);
  const avg=f=>logged.length?logged.reduce((a,d)=>a+f(d),0)/logged.length:0;
  const wd=all.filter(d=>waterSum(d)>0);
  let h=`<h2 style="margin-top:6px">Geçmiş</h2>
  <div class="card"><label for="hd">Tarihe git</label><input id="hd" type="date" data-i="hdate" max="${TODAY}" value="" aria-label="Tarih seç">
  <p class="small mut" style="margin:8px 0 0">Bir tarih seç; o günün yemekleri, kalorisi, suyu, takviyeleri ve besin detayları açılır. Ya da aşağıdan bir güne dokun.</p></div>
  <div class="card"><label for="hm">Ay</label><select id="hm" data-i="hmonth">${months.map(m=>`<option value="${m}" ${m===V.hm?'selected':''}>${mlabel(m)}</option>`).join('')}</select>
  <div class="grid3" style="margin-top:12px">
    <div><div class="mut small">Kayıtlı gün</div><div class="num" style="font-size:24px;font-weight:700">${all.length}</div></div>
    <div><div class="mut small">Ort. kalori</div><div class="num" style="font-size:24px;font-weight:700">${logged.length?r0(avg(d=>totals(d).kcal)):'–'}</div></div>
    <div><div class="mut small">Ort. protein</div><div class="num" style="font-size:24px;font-weight:700">${logged.length?r0(avg(d=>totals(d).protein)):'–'}<span class="mut small"> g</span></div></div></div>
  ${wd.length?`<div class="mut small" style="margin-top:8px">Ortalama su: <b class="num" style="color:var(--ink)">${r0(wd.reduce((a,d)=>a+waterSum(d),0)/wd.length)} ml</b> (${wd.length} gün)</div>`:''}</div>`;
  if(!all.length)h+=`<div class="empty">Bu ayda kayıt yok.</div>`;
  else{
    h+=`<div class="card" style="padding:4px 14px">${shown.map(d=>{
      const t=totals(d),x=getDayRO(d),w=waterSum(d),sup=Object.keys(x.sup||{}).length;
      return `<div class="hrow" data-a="open" data-d="${d}" role="button" tabindex="0"><div style="min-width:74px"><b>${dmid(d)}</b></div><div class="grow"><div class="num"><b>${r0(t.kcal)}</b> kcal · P ${r0(t.protein)}g · K ${r0(t.carbs)}g · Y ${r0(t.fat)}g</div><div class="mut small">${w?`💧 ${(w/1000).toFixed(1).replace('.',',')} L`:''}${SL[d]?` · 😴 ${fmtDur(SL[d].asleep)}`:''}${sup?` · 💊 ${sup} takviye`:''}${x.weight?` · ⚖ ${f1(x.weight)} kg`:''}${x.lift&&x.lift.rest?' · 😴 dinlenme':x.lift&&x.lift.skip?' · ⏭ atlandı':liftHas(x.lift)?` · 🏋 ${x.lift.ex.filter(e=>(e.s||[]).some(s=>num(s.r)>0)).length} hareket`:''}${badgesOf(d,x)}</div></div><span class="mut">›</span></div>`;
    }).join('')}</div>`;
    if(all.length>shown.length)h+=`<button class="btn alt full" data-a="hmore">Tümünü göster (${all.length})</button>`;
  }
  return h;
}

/* ---------- grafikler ---------- */
function barChart(vals,labels,target,color){
  const W=340,H=130,pl=6,pb=18,pt=8,n=vals.length;
  const max=Math.max(target||0,...vals,1)*1.1,bw=(W-pl*2)/n;
  const y=v=>pt+(H-pt-pb)*(1-v/max);
  let s=`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Grafik">`;
  vals.forEach((v,i)=>{const x=pl+i*bw+bw*.18,w=bw*.64;if(v>0)s+=`<rect x="${x}" y="${y(v)}" width="${w}" height="${H-pb-y(v)}" rx="3" fill="${color}"/>`;
    if(n<=16||i%Math.ceil(n/10)===0)s+=`<text x="${x+w/2}" y="${H-5}" text-anchor="middle">${labels[i]}</text>`});
  if(target)s+=`<line x1="0" x2="${W}" y1="${y(target)}" y2="${y(target)}" stroke="var(--ink)" stroke-dasharray="4 3" stroke-width="1"/><text x="${W-2}" y="${y(target)-3}" text-anchor="end">hedef ${target}</text>`;
  return s+'</svg>';
}
function lineChart(pts,color,unit){
  if(pts.length<2)return '<div class="empty" style="padding:10px">Grafik için en az 2 ölçüm gerek.</div>';
  const W=340,H=130,p=14,vs=pts.map(x=>x.v),mn=Math.min(...vs)-.5,mx=Math.max(...vs)+.5;
  const X=i=>p+(W-p*2)*i/(pts.length-1),Y=v=>p+(H-p*2-8)*(1-(v-mn)/(mx-mn));
  let s=`<svg viewBox="0 0 ${W} ${H}" width="100%" role="img" aria-label="Çizgi grafik"><polyline fill="none" stroke="${color}" stroke-width="2.5" stroke-linejoin="round" points="${pts.map((q,i)=>X(i)+','+Y(q.v)).join(' ')}"/>`;
  pts.forEach((q,i)=>{s+=`<circle cx="${X(i)}" cy="${Y(q.v)}" r="3" fill="${color}"/>`});
  s+=`<text x="${p}" y="${H-2}">${dshort(pts[0].d)}</text><text x="${W-p}" y="${H-2}" text-anchor="end">${dshort(pts[pts.length-1].d)}</text><text x="${X(pts.length-1)}" y="${Y(pts[pts.length-1].v)-8}" text-anchor="end">${f1(pts[pts.length-1].v)} ${unit||''}</text>`;
  return s+'</svg>';
}

/* ---------- Analiz hesapları ---------- */
function rangeData(n){
  const out=[];for(let i=n-1;i>=0;i--){const d=addDays(TODAY,-i);out.push({d,...totals(d),water:waterSum(d),burn:burnOf(d),logged:(getDayRO(d).meals||[]).length>0})}return out;
}
function trend(pts){
  if(pts.length<3)return null;
  const x0=parseD(pts[0].d).getTime(),xs=pts.map(p=>(parseD(p.d).getTime()-x0)/864e5);
  if(xs[xs.length-1]<6)return null;
  const n=pts.length,mx=xs.reduce((a,b)=>a+b)/n,my=pts.reduce((a,p)=>a+p.v,0)/n;
  let nu=0,de=0;xs.forEach((x,i)=>{nu+=(x-mx)*(pts[i].v-my);de+=(x-mx)**2});
  const sl=nu/de;return {perDay:sl,perWeek:sl*7};
}
function weightPts(n){const a=[];for(let i=n-1;i>=0;i--){const d=addDays(TODAY,-i),w=num(getDayRO(d).weight);if(w)a.push({d,v:w})}return a}
/* ---------- Güç takibi ve program analizi (Analiz sekmesi) ---------- */
const liftWin=(x,a,b)=>{const v=x.s.filter(q=>q.d>addDays(TODAY,-a)&&q.d<=addDays(TODAY,-b)).map(q=>bestOf(q.sets));return v.length?Math.max(...v):0};
function liftRows(H){ // her hareket için: son 28 gün (cur), önceki 28 gün (prv), değişim %, rekor, durağanlık
  return Object.entries(H).map(([k,x])=>{
    const cur=liftWin(x,28,0),prv=liftWin(x,56,28),pts=x.s.map(q=>bestOf(q.sets)),all=Math.max(...pts);
    let plateau=false;
    if(pts.length>=4){const l3=Math.max(...pts.slice(-3)),bf=Math.max(...pts.slice(0,-3));plateau=l3<=bf}
    return {k,x,name:x.name,unit:exUnit(x),cur,prv,ch:cur&&prv?(cur-prv)/prv*100:null,all,n:x.s.length,
      lastD:x.s[x.s.length-1].d,prDay:x.s.find(q=>bestOf(q.sets)===all).d,plateau};
  }).filter(r=>r.lastD>=addDays(TODAY,-180));
}
function planAdherence(){ // son 4 hafta (7'şer günlük pencereler, bugünden geriye), güncel programa göre
  if(!planActive())return null;
  const out=[];
  for(let w=0;w<4;w++){
    let planned=0,done=0,skipped=0,missed=0,extra=0;
    for(let i=0;i<7;i++){
      const d=addDays(TODAY,-(w*7+i)),kind=planKind(d),L=liftOf(d);
      if(kind==='train'){
        if(L&&L.skip){planned++;skipped++}
        else if(L&&!L.rest&&liftHas(L)){planned++;done++}
        else if(d!==TODAY){planned++;missed++}      // bugün henüz girilmediyse "kaçırıldı" sayma
      }else if(kind==='rest'&&L&&!L.rest&&!L.skip&&liftHas(L))extra++;
    }
    out.push({w,planned,done,skipped,missed,extra});
  }
  return out;
}
function weeklyVolume(n){ // son n hafta (7'şer gün) toplam hacim kg
  const out=[];
  for(let w=n-1;w>=0;w--){
    let v=0;for(let i=0;i<7;i++){const L=liftOf(addDays(TODAY,-(w*7+i)));((L&&L.ex)||[]).forEach(e=>(e.s||[]).forEach(s=>{if(num(s.r)>0&&num(s.w)>0)v+=num(s.w)*num(s.r)}))}
    out.push({d:addDays(TODAY,-(w*7+6)),v:r0(v)});
  }
  return out;
}
function nextHint(r){
  const last=r.x.s[r.x.s.length-1],top=last.sets.slice().sort((a,b)=>setScore(b)-setScore(a))[0];
  if(r.unit==='kg'&&top.w>0){
    if(top.r>=10)return `Son antrenmanda ${f1(top.w)} kg × ${r0(top.r)} yaptın; üst tekrar aralığına ulaştın. Sonraki antrenmanda <b>${f1(top.w+2.5)} kg</b> dene (tekrar 6-8'e düşebilir, normaldir).`;
    return `Son antrenmanda en iyi set ${f1(top.w)} kg × ${r0(top.r)}. Aynı kiloda önce <b>${r0(top.r)+1} tekrar</b> hedefle; 10 tekrara ulaşınca kiloyu 2,5 kg artır.`;
  }
  return `Son antrenmanda en iyi set ${r0(top.r)} tekrar. Sonraki hedefin <b>${r0(top.r)+1} tekrar</b>.`;
}
/* haftalık karşılaştırma: k=0 → son 7 gün ile önceki 7 gün; k=1 → bir önceki hafta ile ondan önceki; ... */
function weekCompare(k){
  const a=7*k,H=liftHistory(),rows=[];
  const win=(q,from,to)=>q.d>addDays(TODAY,-to)&&q.d<=addDays(TODAY,-from);
  const agg=ss=>{
    let vol=0,reps=0,repsW=0,sets=0,sc=0,best=null,topW=0,fN=0,fSc=0,fBest=null;
    ss.forEach(q=>q.sets.forEach(x=>{sets++;reps+=x.r;vol+=x.w*x.r;if(x.w>0)repsW+=x.r;topW=Math.max(topW,x.w);const s=setScore(x);if(s>sc){sc=s;best=x}
      if(x.f){fN++;if(s>fSc){fSc=s;fBest=x}}}));                       // tükeniş setleri
    return {vol,reps,sets,sc,best,topW,n:ss.length,avgW:repsW?vol/repsW:0,fN,fSc,fBest}; // avgW: tekrar başına ortalama çalışma kilosu
  };
  Object.values(H).forEach(h=>{
    const c=agg(h.s.filter(q=>win(q,a,a+7))),p=agg(h.s.filter(q=>win(q,a+7,a+14)));
    if(!c.n&&!p.n)return;
    const both=!!(c.n&&p.n);
    rows.push({name:h.name,unit:exUnit(h),c,p,both,
      chS:both&&p.sc?(c.sc-p.sc)/p.sc*100:null,
      chV:both&&p.vol?(c.vol-p.vol)/p.vol*100:null,
      chT:both&&p.topW&&c.topW?(c.topW-p.topW)/p.topW*100:null,       // en yüksek kilo değişimi
      chA:both&&p.avgW&&c.avgW?(c.avgW-p.avgW)/p.avgW*100:null,       // ortalama çalışma kilosu değişimi
      chF:p.fSc&&c.fSc?(c.fSc-p.fSc)/p.fSc*100:null});                 // tükeniş setinin değişimi
  });
  const cmp=rows.filter(r=>r.chS!==null);
  const avgS=cmp.length?cmp.reduce((x,r)=>x+r.chS,0)/cmp.length:null;
  const mean=k=>{const a=rows.filter(r=>r[k]!==null);return a.length?a.reduce((x,r)=>x+r[k],0)/a.length:null};
  const avgT=mean('chT'),avgA=mean('chA');
  const cv=rows.reduce((x,r)=>x+r.c.vol,0),pv=rows.reduce((x,r)=>x+r.p.vol,0);
  const days=(from,to)=>{let n=0;for(let i=from;i<to;i++){const L=liftOf(addDays(TODAY,-i));if(L&&!L.rest&&!L.skip&&liftHas(L))n++}return n};
  return {rows,cmp,avgS,avgT,avgA,cv,pv,chV:pv?(cv-pv)/pv*100:null,sessC:days(a,a+7),sessP:days(a+7,a+14)};
}
const pct1=n=>String(r1(Math.abs(n))).replace('.',',');
const sgn=n=>n>=0?'+':'−';
function weeklyCard(){
  const W=weekCompare(0);
  if(!W.rows.length)return '';
  const col=n=>n===null?'var(--mut)':n>=2?'var(--fat)':n<=-2?'var(--bad)':'var(--mut)';
  let head,sub='';
  if(W.avgS===null){
    head='<div class="small" style="margin-top:6px">Geçen haftayla karşılaştırmak için aynı hareketin hem son 7 günde hem önceki 7 günde kaydı olmalı.</div>';
  }else{
    const v=W.avgS;
    head=`<div class="num" style="font-size:34px;font-weight:700;color:${col(v)};margin-top:4px">${v>=2?'💪 ':v<=-2?'📉 ':'➖ '}${Math.abs(v)<2?'Aynı seviye':sgn(v)+'%'+pct1(v)}</div>
      <div class="small" style="margin-top:2px">${v>=10?'Harika bir hafta: geçen haftaya göre belirgin şekilde güçlendin.':v>=2?'Geçen haftaya göre güçlendin; böyle devam.':v<=-10?'Geçen haftaya göre belirgin bir düşüş var. Uyku, dinlenme, kalori/protein ve antrenman yoğunluğunu gözden geçir.':v<=-2?'Geçen haftaya göre hafif bir düşüş var; tek haftalık dalgalanma normal olabilir.':'Gücün geçen haftayla aynı seviyede.'} <span class="mut">(ortak ${W.cmp.length} hareketin ortalama tahmini 1RM değişimi)</span></div>`;
  }
  const volTxt=W.pv||W.cv?`Hacim: <b class="num">${r0(W.cv).toLocaleString('tr-TR')} kg</b>${W.chV!==null?` (geçen hafta ${r0(W.pv).toLocaleString('tr-TR')} kg, <span style="color:${col(W.chV)}">${sgn(W.chV)}%${pct1(W.chV)}</span>)`:''}`:'';
  const sessTxt=`Antrenman: <b class="num">${W.sessC}</b> gün (geçen hafta ${W.sessP})`;
  const kiloTxt=W.avgA!==null||W.avgT!==null?`Kilolar: ${W.avgA!==null?`ortalama çalışma kilosu <b style="color:${col(W.avgA)}">${Math.abs(W.avgA)<.5?'aynı':sgn(W.avgA)+'%'+pct1(W.avgA)}</b>`:''}${W.avgA!==null&&W.avgT!==null?' · ':''}${W.avgT!==null?`en yüksek kilolar <b style="color:${col(W.avgT)}">${Math.abs(W.avgT)<.5?'aynı':sgn(W.avgT)+'%'+pct1(W.avgT)}</b>`:''}`:'';
  const rows=W.rows.slice().sort((a,b)=>(b.chS===null?-999:b.chS)-(a.chS===null?-999:a.chS));
  const trend=[0,1,2,3].map(k=>({k,v:weekCompare(k).avgS})).filter(x=>x.v!==null);
  const best=W.cmp.slice().sort((a,b)=>b.chS-a.chS)[0],worst=W.cmp.slice().sort((a,b)=>a.chS-b.chS)[0];
  return `<div class="card"><h3>Haftalık analiz</h3><div class="mut small">Son 7 gün, önceki 7 güne göre</div>${head}
    <div class="small" style="margin-top:8px;line-height:1.7">${kiloTxt}${kiloTxt?'<br>':''}${volTxt}${volTxt?'<br>':''}${sessTxt}</div>
    ${best&&best.chS>=2?`<div class="small" style="margin-top:6px">🏆 En çok ilerleyen: <b>${esc(best.name)}</b> (${sgn(best.chS)}%${pct1(best.chS)})</div>`:''}
    ${worst&&worst.chS<=-2&&worst!==best?`<div class="small" style="margin-top:4px">⚠ En çok gerileyen: <b>${esc(worst.name)}</b> (${sgn(worst.chS)}%${pct1(worst.chS)})</div>`:''}
    <div style="margin-top:10px">${rows.map(r=>{
      const ct=r.c.n?`${r.c.best?setTxt(r.c.best):'—'}`:'yapılmadı',pt=r.p.n?`${r.p.best?setTxt(r.p.best):'—'}`:'yapılmadı';
      return `<div class="meal" style="align-items:flex-start"><div class="grow"><div><b>${esc(r.name)}</b></div>
        <div class="mut small num">Geçen hafta ${pt} → bu hafta ${ct}</div>
        ${r.c.topW>0||r.p.topW>0?`<div class="mut small num">Kilo: ${r.p.topW>0?f1(r.p.topW):'—'} → ${r.c.topW>0?f1(r.c.topW):'—'} kg en yüksek${r.chT!==null?` (${Math.abs(r.chT)<.5?'aynı':sgn(r.chT)+'%'+pct1(r.chT)})`:''} · ort. ${r.p.avgW?f1(r.p.avgW):'—'} → ${r.c.avgW?f1(r.c.avgW):'—'} kg</div>`:''}
        ${r.c.fN||r.p.fN?`<div class="mut small num">🔥 Tükeniş: ${r.p.fBest?setTxt(r.p.fBest):'—'} → ${r.c.fBest?setTxt(r.c.fBest):'—'}${r.chF!==null?` (${Math.abs(r.chF)<.5?'aynı':sgn(r.chF)+'%'+pct1(r.chF)})`:''}</div>`:''}
        <div class="mut small num">${r.c.sets} set · ${r.c.reps} tekrar${r.c.vol?` · ${r0(r.c.vol).toLocaleString('tr-TR')} kg`:''}${r.chV!==null?` (hacim ${sgn(r.chV)}%${pct1(r.chV)})`:''}</div></div>
        <div style="text-align:right;min-width:78px"><div class="num" style="font-weight:700;color:${col(r.chS)}">${r.chS===null?(r.c.n?'yeni':'—'):sgn(r.chS)+'%'+pct1(r.chS)}</div><div class="mut small">${r.chS===null?(r.c.n?'geçen hafta yok':'bu hafta yok'):'güç'}</div></div></div>`}).join('')}</div>
    ${trend.length>=2?`<div class="small mut" style="margin:10px 0 4px">Son haftalar (genel güç değişimi)</div><div>${trend.map(x=>`<span class="chip" style="color:${col(x.v)}">${x.k===0?'Bu hafta':x.k+' hafta önce'}: <b class="num">${Math.abs(x.v)<2?'±0':sgn(x.v)+'%'+pct1(x.v)}</b></span>`).join('')}</div>`:''}
    <p class="note">Güç değişimi, her hareketin en iyi setinin tahmini 1RM değerinin (kg × (1 + tekrar/30)) iki hafta arasındaki farkıdır; ağırlıksız harekette tekrar sayısı kullanılır. Yalnızca iki haftada da yapılan hareketler karşılaştırılır.</p></div>`;
}
function planTargets(){ // programdaki hedeflerle (set × tekrar @ kg) son antrenmanı karşılaştırır
  if(!planActive())return [];
  const H=liftHistory(),seen=new Set(),out=[];
  WD_ORDER.forEach(wd=>{const p=(S.plan.days||{})[wd];if(!p||p.t!=='train')return;(p.ex||[]).forEach(e=>{
    const key=normEx(e.n);if(seen.has(key)||!(e.r>0||e.w>0))return;seen.add(key);
    const h=H[key],last=h&&h.s[h.s.length-1];
    let st=null,notes=[];
    if(last){
      const sets=last.sets,topW=Math.max(...sets.map(x=>x.w)),avgR=sets.reduce((a,x)=>a+x.r,0)/sets.length;
      const wB=e.w>0&&topW<e.w*.97,wA=e.w>0&&topW>e.w*1.01,rB=e.r>0&&avgR<e.r-.5,rA=e.r>0&&avgR>e.r+.5,sB=sets.length<(e.s||3);
      if(wB)notes.push(`kilo hedefin altında (${f1(topW)} < ${f1(e.w)} kg)`);
      if(rB)notes.push(`ortalama tekrar hedefin altında (${r1(avgR)} < ${e.r})`);
      if(sB)notes.push(`${sets.length} set yaptın, hedef ${e.s||3}`);
      st=notes.length?'below':(wA||rA)?'above':'ok';
      if(st==='above')notes.push(`${wA?`${f1(topW)} kg ile hedefin üstüne çıktın`:`ortalama ${r1(avgR)} tekrar ile hedefi aştın`}; programdaki hedefi artırabilirsin`);
    }
    out.push({e,last,st,notes});
  })});
  return out;
}
function viewLifts(){
  const H=liftHistory(),rows=liftRows(H);
  let h=`<h2>Güç</h2>`;
  if(!rows.length)return h+`<div class="card"><p class="mut small" style="margin:0">Henüz antrenman kaydı yok. Bugün ekranındaki antrenman kartından hareket, set, kilo ve tekrar girdikçe güç gelişimin ve program uyumun burada görünür.</p></div>`;

  h+=weeklyCard();
  h+=rirDeloadCard();
  /* 1) Program uyumu */
  const ad=planAdherence();
  if(ad){
    const P=ad.reduce((a,x)=>a+x.planned,0),D=ad.reduce((a,x)=>a+x.done,0),Sk=ad.reduce((a,x)=>a+x.skipped,0),M=ad.reduce((a,x)=>a+x.missed,0),E=ad.reduce((a,x)=>a+x.extra,0);
    const pct=P?r0(D/P*100):0;
    h+=`<div class="card"><h3>Program uyumu</h3><div class="mut small">Son 4 hafta, güncel programına göre</div>
      <div class="num" style="font-size:30px;font-weight:700;margin-top:4px">${D}<span class="mut small"> / ${P} antrenman</span> <span style="font-size:18px">%${pct}</span></div>
      ${bar(pct,pct>=80?'var(--fat)':pct>=50?'var(--carb)':'var(--bad)')}
      <div class="mut small" style="margin-top:6px">${Sk?`${Sk} atladın`:'atlama yok'} · ${M?`${M} gün boş bıraktın`:'boş gün yok'}${E?` · ${E} ekstra antrenman`:''}</div>
      ${ad.map(x=>`<div style="margin-top:8px"><div class="row between small"><span>${x.w===0?'Son 7 gün':x.w+' hafta önce'}</span><span class="num"><b>${x.done}</b> / ${x.planned}</span></div>${bar(x.planned?x.done/x.planned*100:0,'var(--kcal)')}</div>`).join('')}
      <div class="small" style="margin-top:10px">${pct>=80?'💪 Programa çok iyi uyuyorsun; gelişim için en önemli şey bu.':pct>=50?'👍 Programın yarısından fazlasını uyguluyorsun; düzenli gitmek gelişimi hızlandırır.':P?'⚠ Antrenmanların çoğu yapılmamış görünüyor; programı gerçekçi bir güne/hareket sayısına indirmeyi düşün.':'Henüz değerlendirilecek antrenman günü yok.'}</div></div>`;
  }else{
    let train=0,rest=0;for(let i=0;i<7;i++){const L=liftOf(addDays(TODAY,-i));if(L&&L.rest)rest++;else if(liftHas(L)&&!L.skip)train++}
    h+=`<div class="card"><div class="mut small">Son 7 gün</div><div class="num" style="font-size:24px;font-weight:700">${train}<span class="mut small"> antrenman</span>${rest?` · ${rest}<span class="mut small"> dinlenme</span>`:''}</div>
      <p class="note" style="margin-top:6px">Ayarlar → Program'dan haftalık programını girersen program uyumunu da burada görürsün.</p></div>`;
  }

  /* 1b) Programdaki hedefler (set × tekrar @ kg) ile gerçekleşen */
  const PT=planTargets();
  if(PT.length)h+=`<div class="card"><h3>Program hedefleri</h3><div class="mut small" style="margin-bottom:4px">Programdaki hedefin ve son antrenmanında yaptığın</div>
    ${PT.map(({e,last,st,notes})=>`<div class="meal" style="align-items:flex-start"><div class="grow"><div><b>${esc(e.n)}</b></div>
      <div class="mut small num">Hedef: ${e.s||3}${e.r>0?'×'+e.r:' set'}${e.w>0?' @ '+f1(e.w)+' kg':''}</div>
      <div class="small num">${last?`Son (${esc(dmid(last.d))}): ${last.sets.map(setTxt).join(' · ')}`:'Henüz yapılmadı'}</div>
      ${notes.length?`<div class="small mut" style="margin-top:2px">${notes.map(esc).join(' · ')}</div>`:''}</div>
      <span class="chip" style="margin:0;color:${st==='below'?'var(--bad)':st==='above'||st==='ok'?'var(--fat)':'var(--mut)'}">${st==='below'?'⚠ altında':st==='above'?'⬆ aştın':st==='ok'?'✅ tuttu':'—'}</span></div>`).join('')}</div>`;

  /* 2) Genel değerlendirme */
  const cmp=rows.filter(r=>r.ch!==null),up=cmp.filter(r=>r.ch>=2),dn=cmp.filter(r=>r.ch<=-2),fl=cmp.filter(r=>r.ch>-2&&r.ch<2);
  let overall;
  if(!cmp.length)overall='Karşılaştırma için bir hareketin hem son 4 haftada hem önceki 4 haftada kaydı olmalı. Birkaç hafta düzenli girdikçe burada genel değerlendirme çıkar.';
  else{
    const avg=cmp.reduce((a,r)=>a+r.ch,0)/cmp.length;
    overall=`${avg>=2?'💪':avg<=-2?'📉':'➖'} Karşılaştırılabilen ${cmp.length} hareketten <b>${up.length}</b> tanesinde güçlendin, <b>${fl.length}</b> tanesi aynı, <b>${dn.length}</b> tanesinde gerilediğin görülüyor. Ortalama değişim <b>%${r1(avg)}</b>.`;
    if(up.length)overall+=`<br>En çok ilerleyen: <b>${esc(up.slice().sort((a,b)=>b.ch-a.ch)[0].name)}</b> (%${r1(up.slice().sort((a,b)=>b.ch-a.ch)[0].ch)}).`;
    if(dn.length)overall+=`<br>Dikkat: <b>${esc(dn.slice().sort((a,b)=>a.ch-b.ch)[0].name)}</b> geriledi (%${r1(dn.slice().sort((a,b)=>a.ch-b.ch)[0].ch)}); uyku, dinlenme ve kalori yeterliliğine bak.`;
    const tr=trend(weightPts(28));
    if(S.profile.goal==='cut'&&tr&&tr.perWeek<-0.1&&avg>=-2)overall+=`<br>🔥 Kalori açığında (kilo ${String(r1(tr.perWeek)).replace('.',',')} kg/hafta) gücünü koruyor ya da artırıyorsun; bu, yağ yakarken kas korumanın iyi bir işareti.`;
    if(S.profile.goal==='cut'&&tr&&tr.perWeek<-0.1&&avg<-2)overall+=`<br>⚠ Kilo verirken güç düşüyor; açık fazla agresif olabilir. Protein hedefine ve uykuya bak.`;
  }
  h+=`<div class="card"><h3>Genel değerlendirme</h3><div class="small" style="margin-top:6px;line-height:1.6">${overall}</div></div>`;

  /* 3) Haftalık hacim */
  const wv=weeklyVolume(8);
  if(wv.some(x=>x.v>0)){
    const last=wv[wv.length-1].v,prev=wv[wv.length-2].v;
    h+=`<div class="card"><h3>Haftalık hacim (kg × tekrar)</h3>${barChart(wv.map(x=>x.v),wv.map(x=>dshort(x.d)),0,'var(--carb)')}
      <div class="mut small">Son 7 gün: <b class="num" style="color:var(--ink)">${last.toLocaleString('tr-TR')} kg</b>${prev?` · önceki hafta ${prev.toLocaleString('tr-TR')} kg (${last>=prev?'+':''}%${r0((last-prev)/prev*100)})`:''}</div></div>`;
  }

  /* 4) Tüm hareketler */
  const sorted=rows.slice().sort((a,b)=>(b.ch===null?-999:b.ch)-(a.ch===null?-999:a.ch));
  const key=rows.some(r=>r.k===V.liftSel)?V.liftSel:sorted[0].k;
  h+=`<div class="card"><h3>Tüm hareketler</h3><div class="mut small" style="margin-bottom:4px">Son 4 hafta, önceki 4 haftaya göre (tahmini 1RM; ağırlıksız harekette en iyi set tekrarı). Ayrıntı için dokun.</div>
    ${sorted.map(r=>`<div class="hrow" data-a="liftsel" data-k="${esc(r.k)}" role="button" tabindex="0" style="${r.k===key?'background:rgba(127,127,127,.12);border-radius:10px':''}">
      <div class="grow"><b>${esc(r.name)}</b><div class="mut small">${r.n} antrenman${r.plateau?' · ⏸ durağan':''}</div></div>
      <div style="text-align:right"><div class="num"><b>${f1(r.cur||r.all)}</b><span class="mut small"> ${r.unit}</span></div>
      <div class="small" style="color:${r.ch===null?'var(--mut)':r.ch>=2?'var(--fat)':r.ch<=-2?'var(--bad)':'var(--mut)'}">${r.ch===null?'karşılaştırma yok':(r.ch>=2?'📈 +':r.ch<=-2?'📉 ':'➖ ')+'%'+r1(r.ch)}</div></div></div>`).join('')}</div>`;

  /* 5) Seçili hareketin ayrıntısı */
  const r=rows.find(x=>x.k===key),x=r.x,pts=x.s.map(q=>({d:q.d,v:r1(bestOf(q.sets))})),last=pts[pts.length-1];
  let verdict;
  if(r.ch!==null)verdict=r.ch>=2?`💪 Son 4 haftada <b>%${r1(r.ch)} güçlendin</b> (önceki 4 hafta: ${f1(r.prv)} ${r.unit}).`:r.ch<=-2?`📉 Son 4 haftada <b>%${r1(-r.ch)} geriledin</b> (önceki 4 hafta: ${f1(r.prv)} ${r.unit}). Dinlenme ve uyku yeterli mi?`:`➖ Son 4 haftada aynı seviyedesin (±%2).`;
  else verdict=r.cur?'Karşılaştırma için önceki 4 haftada bu harekete ait kayıt yok.':'Son 4 haftada bu harekete ait kayıt yok.';
  let plateau='';
  if(r.plateau){const bf=Math.max(...pts.slice(0,-3).map(p=>p.v));plateau=`<div class="small" style="margin-top:8px">⏸ Son 3 antrenmanda rekorun (${f1(bf)} ${r.unit}) geçilmedi. Kilo ya da tekrarı artırmayı, setlerarası dinlenmeyi ve uykuyu gözden geçir.</div>`}
  const wPts=x.s.map(q=>({d:q.d,v:Math.max(...q.sets.map(s=>s.w))}));
  const wWin=(a,b)=>{const v=x.s.filter(q=>q.d>addDays(TODAY,-a)&&q.d<=addDays(TODAY,-b)).flatMap(q=>q.sets.map(s=>s.w));return v.length?Math.max(...v):0};
  const wNow=wWin(28,0),wPrev=wWin(56,28);
  const wTxt=r.unit==='kg'&&wNow?`⚖ Kullandığın en yüksek kilo: <b>${f1(wNow)} kg</b>${wPrev?` (önceki 4 hafta ${f1(wPrev)} kg, ${Math.abs(wNow-wPrev)<.01?'aynı':sgn(wNow-wPrev)+'%'+pct1((wNow-wPrev)/wPrev*100)})`:''}`:'';
  // tükeniş setleri: aynı kiloda tükeniş tekrarı artıyor mu
  const fs=x.s.flatMap(q=>q.sets.filter(s=>s.f).map(s=>({d:q.d,s})));
  let failTxt='';
  if(fs.length){
    const lastF=fs[fs.length-1],sameW=fs.slice(0,-1).reverse().find(o=>Math.abs(o.s.w-lastF.s.w)<.01);
    failTxt=`<div class="small mut" style="margin:12px 0 4px">🔥 Tükeniş setleri</div>${fs.slice(-5).reverse().map(o=>`<div class="meal"><div style="min-width:74px"><b>${esc(dmid(o.d))}</b></div><div class="grow num small">${setTxt(o.s)} tekrar</div></div>`).join('')}`
      +(sameW?`<div class="small" style="margin-top:6px">${lastF.s.w>0?f1(lastF.s.w)+' kg ile':'Ağırlıksız'} tükeniş tekrarı: <b>${r0(sameW.s.r)} → ${r0(lastF.s.r)}</b> ${lastF.s.r>sameW.s.r?'💪 (+'+r0(lastF.s.r-sameW.s.r)+' tekrar, güçlendin)':lastF.s.r<sameW.s.r?'📉 ('+r0(lastF.s.r-sameW.s.r)+' tekrar)':'(aynı)'}</div>`:'');
  }
  h+=`<div class="card" id="liftdetail"><h3>${esc(r.name)}</h3><div class="mut small">${r.unit==='kg'?'Tahmini 1RM (en iyi set)':'En iyi set (tekrar)'}</div>
    <div class="grid2" style="margin-top:6px"><div><div class="mut small">Son antrenman</div><div class="num" style="font-size:26px;font-weight:700">${f1(last.v)}<span class="mut small"> ${r.unit}</span></div></div>
    <div><div class="mut small">Rekor · ${esc(dmid(r.prDay))}</div><div class="num" style="font-size:26px;font-weight:700">${f1(r.all)}<span class="mut small"> ${r.unit}</span></div></div></div>
    ${lineChart(pts.slice(-30),'var(--carb)',r.unit)}
    ${r.unit==='kg'?`<div class="small mut" style="margin:10px 0 0">Kullandığın en yüksek kilo (her antrenman)</div>${lineChart(wPts.slice(-30),'var(--pro)','kg')}`:''}
    <div style="margin-top:8px">${verdict}</div>${wTxt?`<div class="small" style="margin-top:6px">${wTxt}</div>`:''}${plateau}
    <div class="small" style="margin-top:8px">🎯 ${nextHint(r)}</div>
    <div class="small mut" style="margin:12px 0 4px">Son antrenmanlar</div>
    ${x.s.slice(-5).reverse().map(q=>`<div class="meal"><div style="min-width:74px"><b>${esc(dmid(q.d))}</b></div><div class="grow num small">${q.sets.map(setTxt).join(' · ')}</div></div>`).join('')}
    ${failTxt}
    ${r.unit==='kg'?'<p class="note">Tahmini 1RM, Epley formülüyle (kg × (1 + tekrar/30)) hesaplanır; farklı kilo/tekrar kombinasyonlarını karşılaştırılabilir kılar. 12 tekrarın üstü 12 sayılır.</p>':''}</div>`;

  /* 6) Yapay zekâ ile ayrıntılı yorum */
  h+=`<div class="card"><h3>Ayrıntılı yorum (yapay zekâ)</h3><p class="mut small" style="margin:4px 0 10px">Programını, uyumunu, hareketlerindeki gelişimi, haftalık hacmini ve kardiyo verilerini birlikte yorumlayıp somut öneriler verir.</p>
    <button class="btn full" data-a="liftcoach" ${V.liftCoachBusy?'disabled':''}>${V.liftCoachBusy?'Analiz ediyorum…':'Antrenmanımı yorumla'}</button>
    ${V.liftCoach?`<div class="coach" style="margin-top:12px">${esc(V.liftCoach)}</div>`:''}</div>`;
  return h;
}
function statsSnapshot(){
  const lg=rangeData(29).slice(0,-1).filter(x=>x.logged);
  const tr=trend(weightPts(29).filter(point=>point.d<TODAY));
  const avgIn=lg.length?lg.reduce((a,x)=>a+x.kcal,0)/lg.length:0;
  const avgBurn=lg.length?lg.reduce((a,x)=>a+x.burn,0)/lg.length:0;
  const real=(tr&&lg.length>=10)?avgIn-tr.perDay*7700:null;
  return {tr,real,avgBurn};
}

// Bugün tamamlanmamış olabileceği için karşılaştırma son 14 tamamlanmış günle yapılır.
function weeklyReviewData(){
  if(!window.ATH)return null;
  const days=rangeData(15).slice(0,14),old=days.slice(0,7),recent=days.slice(7),weights=a=>a.map(x=>num(getDayRO(x.d).weight)).filter(x=>x>=20&&x<=400);
  const pw=weights(old),cw=weights(recent),p=S.profile,age=num(p.age),height=num(p.height),logged=a=>a.filter(x=>x.logged),avg=(a,k)=>a.length?a.reduce((s,x)=>s+x[k],0)/a.length:null;
  if(age<18||!height||cw.length<3)return {incomplete:true};
  const burnBase=usesSeparateActivity(S.goals);
  const weight=cw.reduce((s,x)=>s+x,0)/cw.length,bmr=estimatedBmr(p,weight,height,age).bmr,tdee=bmr*(burnBase?BASE_ACT:num(p.act));
  const o=logged(old),n=logged(recent),review=ATH.weeklyCalorieReview({currentWeights:cw,previousWeights:pw,currentFoodDays:n.length,previousFoodDays:o.length,target:p.tw,currentKcal:S.goals.kcal,tdee,bmr,goal:p.goal});
  if(!review)return {incomplete:true};
  return {...review,burnBase,bmr:r0(bmr),tdee:r0(tdee),goal:num(p.tw),currentKcal:num(S.goals.kcal),oldCount:pw.length,recentCount:cw.length,oldFood:o.length,recentFood:n.length,
    oldKcal:r0(avg(o,'kcal')),recentKcal:r0(avg(n,'kcal')),oldNet:r0(o.reduce((s,x)=>s+x.kcal-x.burn,0)/o.length),recentNet:r0(n.reduce((s,x)=>s+x.kcal-x.burn,0)/n.length),
    dates:[old[0].d,old[6].d,recent[0].d,recent[6].d]};
}
function weeklyReviewCard(){
  const x=weeklyReviewData();
  if(!x||x.incomplete)return `<div class="card"><h3>📊 Haftalık kilo ve kalori değerlendirmesi</h3><p class="mut small">Öneri için 18 yaş ve üzeri profil, hedef kilo, mevcut kalori hedefi ve son iki tamamlanmış haftanın her birinde en az 3 tartı ve 5 günlük yemek kaydı gerekli.</p></div>`;
  const same=V.weeklyReviewKey===JSON.stringify(x),report=same&&V.weeklyReviewText,applied=S.prefs.weeklyAppliedWeek===weeklyReviewWeek();
  return `<div class="card"><h3>📊 Haftalık kilo ve kalori değerlendirmesi</h3><p class="mut small">${esc(dmid(x.dates[0]))}–${esc(dmid(x.dates[1]))} → ${esc(dmid(x.dates[2]))}–${esc(dmid(x.dates[3]))} · bugün dahil değil</p>
    <div class="grid2" style="margin-top:10px"><div><div class="small mut">Önceki hafta · ${x.oldCount} tartı</div><b class="num">${f1(x.previous)} kg</b></div><div><div class="small mut">Son hafta · ${x.recentCount} tartı</div><b class="num">${f1(x.current)} kg</b></div></div>
    <p class="small">Değişim: <b class="num">${x.change>=0?'+':''}${f1(x.change)} kg</b> · Son hafta ortalama yenen ${x.recentKcal} kcal (${x.recentFood} gün); net ${x.recentNet} kcal.</p>
    <p class="small">${x.reached?'Hedefe ulaşıldı veya geçildi; koruma için kademeli bir hedef öneriliyor.':'Güncel haftalık ortalamaya göre hesaplanan hedef:'} <b class="num">${x.proposed} kcal/gün</b> <span class="mut">(mevcut ${x.currentKcal}; tahmini harcama ${x.tdee}).</span></p>
    <p class="note">${x.rapidLoss?'Haftalık kayıp yüksek göründüğünden daha düşük kalori önerilmez. ':''}Öneri hesaplamaya dayanır, kesin ölçüm değildir. Tek değerlendirmede en fazla 150 kcal değişir; hedef kendiliğinden değişmez. Yapay zekâ raporu için haftalık özetlerin bağlı sağlayıcıya gönderilir.</p>
    <div class="btnrow"><button class="btn alt sm" data-a="weeklyreport" ${V.weeklyReviewBusy?'disabled':''}>${V.weeklyReviewBusy?'Rapor hazırlanıyor…':'Yapay zekâ raporu al'}</button>${x.proposed!==x.currentKcal&&!applied?`<button class="btn sm" data-a="weeklyapply">${x.proposed} kcal hedefini uygula</button>`:''}</div>${applied?'<p class="note">Bu hafta öneri uygulandı; yeni bir değişiklik için gelecek haftayı bekle.</p>':''}
    ${V.weeklyReviewErr?`<p class="small" role="alert" style="color:var(--bad)">${esc(V.weeklyReviewErr)}</p>`:''}${report?`<div class="coach" style="margin-top:12px">${esc(report)}</div>`:''}</div>`;
}
function weeklyReviewWeek(){return addDays(TODAY,-((parseD(TODAY).getDay()+6)%7))}

/* ---------- Analiz ---------- */
function viewStats(){
  const g=S.goals,rd=rangeData(V.range),lg=rd.filter(x=>x.logged),n=lg.length;
  const avg=k=>n?lg.reduce((a,x)=>a+x[k],0)/n:0;
  let h=`<div class="seg" style="margin-bottom:12px">${[7,14,30].map(k=>`<button data-a="range" data-n="${k}" class="${V.range===k?'on':''}">${k} gün</button>`).join('')}</div>`;
  const wsum=weeklySummary(V.range);h+=wsum+readinessChart(V.range);
  h+=`<h2${wsum?'':' style="margin-top:0"'}>Beslenme</h2>`;
  const balance=x=>calorieBalance(x.kcal,x.burn,g);
  const defSum=lg.reduce((a,x)=>a+(balance(x).deficit??0),0);
  const nb=lg.filter(x=>x.burn>0),anyBurn=rd.some(x=>x.burn>0);
  h+=`<div class="grid2"><div class="card"><div class="mut small">Ort. yenen kalori</div><div class="num" style="font-size:30px;font-weight:700">${n?r0(avg('kcal')):'–'}</div><div class="mut small">${n} gün kayıtlı${nb.length?` · ort. yakılan ${r0(nb.reduce((a,x)=>a+x.burn,0)/nb.length)}`:''}</div></div>
  <div class="card"><div class="mut small">Ort. protein</div><div class="num" style="font-size:30px;font-weight:700">${n?r0(avg('protein')):'–'}<span class="mut small"> g</span></div><div class="mut small">${num(S.profile.weight)&&n?f1(avg('protein')/num(S.profile.weight))+' g/kg · ':''}hedef ${g.protein||'–'}</div></div></div>`;
  if(g.kcal&&n){
    const okK=lg.filter(x=>Math.abs(balance(x).left)/g.kcal<=.1).length,okP=lg.filter(x=>x.protein>=g.protein*.9).length,under=lg.filter(x=>balance(x).left>=0).length;
    h+=`<div class="card"><h3>Hedefe uyum</h3><div style="margin-top:8px"><span class="chip">Kalori hedefi ±%10: <b class="num">${okK}/${n}</b> gün</span><span class="chip">Protein hedefi (≥%90): <b class="num">${okP}/${n}</b> gün</span><span class="chip">Kalori altında: <b class="num">${under}/${n}</b> gün</span></div>
    ${g.tdee?`<div class="mut small" style="margin-top:6px">Toplam ${defSum>=0?'kalori açığı':'fazlası'}: <b class="num" style="color:var(--ink)">${Math.abs(r0(defSum)).toLocaleString('tr-TR')} kcal</b> ≈ ${(Math.abs(defSum)/7700).toFixed(2)} kg yağ eşdeğeri (kabaca)</div>`:''}</div>`;
    h+=proteinStatsCard(rd);
    h+=`<div class="card"><h3>Ortalama makro dağılımı</h3>${macroSplit({protein:avg('protein'),carbs:avg('carbs'),fat:avg('fat')})}
      <div class="mut small num" style="margin-top:8px">Protein ${r0(avg('protein'))} g · Karbonhidrat ${r0(avg('carbs'))} g · Yağ ${r0(avg('fat'))} g (doymuş ${f1(avg('sat'))} · tekli ${f1(avg('mono'))} · çoklu ${f1(avg('poly'))} g)</div></div>`;
  }
  const nutrientDays=rd.map(x=>getDayRO(x.d)).filter(day=>day.meals?.length||Object.keys(day.sup||{}).length);
  if(nutrientDays.length){
    const coverageDays=nutrientDays.map(day=>nutritionCoverage([...(day.meals||[]),...supplementNutrition(day.sup)],NK));
    const averages=Object.fromEntries(NK.map(key=>{
      const days=coverageDays.map(day=>day[key]),known=days.filter(row=>row.amount!==null);
      return [key,{amount:known.length?known.reduce((sum,row)=>sum+row.amount,0)/known.length:null,
        partial:known.length<days.length||known.some(row=>row.partial),trace:days.some(row=>row.trace)}];
    }));
    h+=`<div class="card"><h3>Ortalama vitamin ve mineraller (günlük)</h3>${nGroups(averages,intakeReferences(S.profile))}<p class="note">Her değer, miktarın bilindiği kayıtlı günlerin ortalamasıdır. Takviyeler dahildir. Üst sınır karşılaştırması günlük kayıtta gösterilir.</p></div>`;
  }
  h+=`<div class="card"><h3>Günlük kalori${anyBurn?' (yenen − yakılan)':''}</h3>${barChart(rd.map(x=>x.logged?Math.max(0,r0(balance(x).compared)):0),rd.map(x=>dshort(x.d)),g.kcal,'var(--kcal)')}</div>`;
  h+=`<div class="card"><h3>Günlük protein</h3>${barChart(rd.map(x=>r0(x.protein)),rd.map(x=>dshort(x.d)),g.protein,'var(--pro)')}</div>`;
  if(n){
    const mt=MEAL_TYPES,ms={};mt.forEach(k=>ms[k]={k:0,p:0});
    rd.forEach(x=>(getDayRO(x.d).meals||[]).forEach(m=>{if(ms[m.type]){ms[m.type].k+=num(m.kcal);ms[m.type].p+=num(m.protein)}}));
    const tk=Object.values(ms).reduce((a,b)=>a+b.k,0)||1;
    h+=`<div class="card"><h3>Öğün dağılımı</h3>${mt.map(k=>`<div style="margin-top:8px"><div class="row between small"><span>${k}</span><span class="num">${r0(ms[k].k/n)} kcal · ${r0(ms[k].p/n)} g protein <span class="mut">(%${r0(ms[k].k/tk*100)})</span></span></div>${bar(ms[k].k/tk*100,'var(--kcal)')}</div>`).join('')}</div>`;
    const wk=Array.from({length:7},()=>({k:0,c:0}));
    rangeData(Math.max(V.range,28)).forEach(x=>{if(x.logged){const i=(parseD(x.d).getDay()+6)%7;wk[i].k+=balance(x).net;wk[i].c++}});
    h+=`<div class="card"><h3>Haftanın günlerine göre net kalori</h3><div class="mut small">Son ${Math.max(V.range,28)} gün ortalaması</div>${barChart(wk.map(x=>x.c?Math.max(0,r0(x.k/x.c)):0),WD,g.kcal,'var(--kcal)')}</div>`;
  }
  const wg=waterGoal(),wdays=rd.filter(x=>x.water>0),okW=rd.filter(x=>x.water>=wg*.9).length;
  h+=`<h2>Su</h2><div class="card"><div class="grid2"><div><div class="mut small">Ortalama</div><div class="num" style="font-size:30px;font-weight:700">${wdays.length?(wdays.reduce((a,x)=>a+x.water,0)/wdays.length/1000).toFixed(2).replace('.',','):'–'}<span class="mut small"> L</span></div></div><div><div class="mut small">Hedefe ulaşılan gün</div><div class="num" style="font-size:30px;font-weight:700">${okW}<span class="mut small"> / ${V.range}</span></div></div></div>
    ${barChart(rd.map(x=>r0(x.water)),rd.map(x=>dshort(x.d)),wg,'var(--water)')}</div>`;
  if(S.supps.length){
    h+=`<h2>Takviyeler</h2><div class="card">${S.supps.map(s=>{
      const c=rd.filter(x=>(getDayRO(x.d).sup||{})[s.id]).length;
      return `<div style="margin-top:8px"><div class="row between small"><span>${esc(s.name)}</span><span class="num"><b>${c}</b> / ${V.range} gün</span></div>${bar(c/V.range*100,'var(--fat)')}</div>`;
    }).join('')}</div>`;
  }
  const wp=weightPts(V.range),tr=trend(wp);
  h+=`<h2>Kilo</h2><div class="card">${lineChart(wp,'var(--fat)','kg')}
    ${tr?`<div class="mut small" style="margin-top:6px">Son ${V.range} gün trendi: <b class="num" style="color:var(--ink)">${tr.perWeek>=0?'+':''}${String(r1(tr.perWeek)).replace('.',',')} kg/hafta</b></div>`:'<div class="mut small">Trend için en az 3 ölçüm ve 1 haftalık aralık gerek.</div>'}</div>`;
  h+=weeklyReviewCard()+goalCard()+measStatsCard()+photosCard()+cardioStatsCard(V.range);
  const snap=statsSnapshot();
  if(snap.real&&g.tdee)h+=`<div class="card"><h3>Gerçek harcama tahmini</h3><div class="num" style="font-size:30px;font-weight:700">~${r0(snap.real)} kcal</div><div class="mut small">Yediklerin ve kilo trendinden hesaplandı (formül tahmini: ${g.tdee}). Kayıtların eksiksiz olduğu sürece daha doğrudur.</div></div>`;
  h+=viewLifts();
  h+=`<h2>Koç yorumu</h2><div class="card"><p class="mut small" style="margin:0 0 10px">Son 14 günlük beslenme, vitamin/mineral, takviye, su ve kilo verilerini birlikte yorumlayıp somut öneriler verir.</p>
    <button class="btn full" data-a="coach" ${V.coachBusy?'disabled':''}>${V.coachBusy?'Analiz ediyorum…':'Verilerimi analiz et'}</button>
    ${V.coach?`<div class="coach" id="coachtxt" style="margin-top:12px">${esc(V.coach)}</div>`:''}</div>`;
  return h;
}

/* ---------- Giriş ekranları ---------- */
const pwField=(id,label,ac,name)=>`<div style="margin-top:10px"><label for="${id}">${label}</label><div class="row" style="gap:4px"><input id="${id}" name="${name}" type="password" autocomplete="${ac}" autocapitalize="none" spellcheck="false" required><button type="button" class="ghost" data-a="pwtog" data-t="${id}" aria-label="Şifreyi göster/gizle">👁</button></div></div>`;
function viewAuth(){
  if(V.am==='force'&&AUTH.cur)return viewForce();
  const m=V.am,err=V.aerr?`<p class="flag" role="alert">⚠ ${esc(V.aerr)}</p>`:'';
  const head=`<div class="authHero"><div class="authMark" aria-hidden="true">💪</div><h1>Spor Hocam</h1><div class="mut small">Beslenme, takviye ve su takibin</div></div>`;
  let body='';
  if(m==='err'){
    body=`<div class="card warn"><h3>Bağlantı sorunu</h3><p class="small">${esc(V.aerr||'Sunucuya şu an ulaşılamadı.')} Verilerin güvende; internet bağlantını kontrol edip tekrar dene.</p><button class="btn full" data-a="retryboot">Tekrar dene</button></div>`;
  }else if(m==='code'&&V.pending){
    const p=V.pending;
    body=`<div class="card" style="border-color:var(--pro)"><h3>${esc(p.title||'')}</h3><p class="small">Kurtarma kodun aşağıda. Şifreni unutursan hesabını yalnızca bu kodla açabilirsin. Güvenli bir yere yaz; <b>bir daha gösterilmeyecek</b>.</p>
      <div class="code num" id="rc">${esc(p.code)}</div>
      <div class="btnrow" style="margin-top:12px"><button class="btn alt sm" data-a="copycode">Kopyala</button><button class="btn grow" data-a="codego">Kodu kaydettim, devam et</button></div></div>`;
  }else if(m==='register'){
    body=`<form class="card" data-f="register" autocomplete="on"><h3>Hesap oluştur</h3>
      <div style="margin-top:10px"><label for="ru">Kullanıcı adı</label><input id="ru" name="u" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(V.au)}" required></div>
      ${pwField('rp','Şifre (en az 8 karakter)','new-password','pw')}
      ${pwField('rp2','Şifre (tekrar)','new-password','pw2')}
      ${AUTH.config.registration==='invite'?`<div style="margin-top:10px"><label for="ri">Davet kodu</label><input id="ri" name="invite" autocomplete="off" autocapitalize="none" spellcheck="false" required></div>`:''}
      ${err}
      <button class="btn full" style="margin-top:12px" ${V.abusy?'disabled':''}>Hesap oluştur</button>
      ${AUTH.config.hasUsers?`<div style="text-align:center;margin-top:10px"><button type="button" class="ghost" style="font-size:13px" data-a="am" data-m="login">Zaten hesabım var</button></div>`:''}
      <p class="note">Hesap oluşturunca sana bir kurtarma kodu verilir. Şifreler düz metin olarak saklanmaz. Bu sunucunun yöneticisi, uygulamanın bakımı için kayıtlı verilerini (yemek, kilo, takviye) görebilir.</p></form>`;
  }else if(m==='reset'){
    body=`<form class="card" data-f="reset" autocomplete="off"><h3>Şifremi unuttum</h3><p class="small mut" style="margin:4px 0 0">Hesap oluştururken aldığın kurtarma kodunu gir.</p>
      <div style="margin-top:10px"><label for="xu">Kullanıcı adı</label><input id="xu" name="u" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(V.au)}" required></div>
      <div style="margin-top:10px"><label for="xc">Kurtarma kodu</label><input id="xc" name="code" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX" required></div>
      ${pwField('xp','Yeni şifre','new-password','pw')}
      ${pwField('xp2','Yeni şifre (tekrar)','new-password','pw2')}
      ${err}
      <button class="btn full" style="margin-top:12px" ${V.abusy?'disabled':''}>Şifreyi sıfırla</button>
      <div style="text-align:center;margin-top:10px"><button type="button" class="ghost" style="font-size:13px" data-a="am" data-m="login">Girişe dön</button></div></form>`;
  }else{
    body=`<form class="card" data-f="login" autocomplete="on"><h3>Giriş yap</h3>
      <div style="margin-top:10px"><label for="lu">Kullanıcı adı</label><input id="lu" name="u" autocomplete="username" autocapitalize="none" spellcheck="false" value="${esc(V.au)}" required></div>
      ${pwField('lp','Şifre','current-password','pw')}
      <label class="chk" style="margin-top:12px"><input type="checkbox" name="remember" checked> Bu cihazda oturumu açık tut</label>
      ${err}
      <button class="btn full" style="margin-top:12px" ${V.abusy?'disabled':''}>Giriş yap</button>
      <div class="row between" style="margin-top:10px">${AUTH.config.registration!=='closed'?`<button type="button" class="ghost" style="font-size:13px" data-a="am" data-m="register">Hesap oluştur</button>`:'<span></span>'}<button type="button" class="ghost" style="font-size:13px" data-a="am" data-m="reset">Şifremi unuttum</button></div></form>`;
  }
  return `<div class="auth">${head}${body}</div>`;
}

/* ---------- Ayarlar ---------- */
const msgBox=()=>V.smsg?`<div class="card ${V.smsg.ok?'':'warn'}" role="status"><span class="small">${V.smsg.ok?'✓ ':'⚠ '}${esc(V.smsg.t)}</span></div>`:'';
const toggleRow=(act,title,desc,on)=>`<div class="row between" style="margin-top:14px"><div class="grow"><div>${title}</div><div class="small mut">${desc}</div></div><button class="chip ${on?'on':''}" data-a="${act}" role="switch" aria-checked="${on}" style="min-width:64px;text-align:center;margin:0">${on?'Açık':'Kapalı'}</button></div>`;
function setAccount(){
  const a=AUTH.cur;
  if(AUTH.noAuth)return `<div class="card"><h3>Giriş sistemi kullanılamıyor</h3><p class="small mut">Bu tarayıcı güvenli şifreleme (WebCrypto) sağlamadığı için kullanıcı girişi devre dışı. Uygulama giriş olmadan çalışıyor.</p></div>`;
  return `${msgBox()}
  <div class="card"><div class="row"><div class="avatar">${esc((a.username[0]||'?').toUpperCase())}</div><div class="grow"><h3>${esc(a.username)}</h3><div class="mut small">Üyelik tarihi: ${esc(a.created||'-')}</div></div></div></div>
  ${V.newCode?`<div class="card" style="border-color:var(--pro)"><h3>Yeni kurtarma kodun</h3><div class="code num" id="rc">${esc(V.newCode)}</div><p class="small mut">Güvenli bir yere yaz; eski kodun artık geçersiz. Bu kod bir daha gösterilmeyecek.</p><div class="btnrow"><button class="btn alt sm" data-a="copycode">Kopyala</button><button class="btn sm" data-a="codeok">Kaydettim</button></div></div>`:''}
  <div class="card"><h3>Kullanıcı adını değiştir</h3><form data-f="chuser" autocomplete="off">
    <div style="margin-top:10px"><label for="nu">Yeni kullanıcı adı</label><input id="nu" name="u" autocapitalize="none" spellcheck="false" required></div>
    ${pwField('cp1','Mevcut şifre','current-password','pw')}
    <button class="btn full" style="margin-top:12px">Kaydet</button></form></div>
  <div class="card"><h3>Şifreyi değiştir</h3><form data-f="chpw" autocomplete="off">
    ${pwField('cp2','Mevcut şifre','current-password','pw')}${pwField('np1','Yeni şifre (en az 8 karakter)','new-password','n1')}${pwField('np2','Yeni şifre (tekrar)','new-password','n2')}
    <button class="btn full" style="margin-top:12px">Şifreyi güncelle</button></form></div>
  <div class="card"><h3>Kurtarma kodu</h3><p class="small mut" style="margin:4px 0 0">Şifreni unutursan giriş ekranından bu kodla sıfırlarsın. Kaybettiysen yenisini üret; eskisi geçersiz olur.</p>
    <form data-f="newcode" autocomplete="off">${pwField('cp3','Mevcut şifre','current-password','pw')}<button class="btn alt full" style="margin-top:12px">Yeni kod üret</button></form></div>
  <div class="card"><button class="btn alt full" data-a="logout">Oturumu kapat</button></div>
  <div class="card warn"><h3>Hesabı sil</h3><p class="small" style="margin:6px 0 0">Hesabın ve tüm verilerin kalıcı olarak silinir; geri alınamaz. Önce Veri sekmesinden yedek indirmeni öneririm.</p>
    <form data-f="delacct" autocomplete="off">${pwField('cp4','Mevcut şifre','current-password','pw')}<button class="btn full" style="margin-top:12px;background:var(--bad);color:#fff">Hesabı kalıcı olarak sil</button></form></div>
  <p class="note">Bu giriş uygulamayı, bu cihazı ya da bağlantıyı kullanan başkalarından ayırır. Verilerin ayrıca Claude hesabına bağlı özel bir alanda tutulur.</p>`;
}
function targetInfo(){
  const p=S.profile,w=curWeight(),tw=num(p.tw);
  if(!window.ATH||!tw||!w)return '';
  if(!S.goals.tdee)return `<p class="small" style="margin:8px 0 0">Kalori hedefini görmek için yaş, boy ve kiloyu doldurup “Hedeflerimi hesapla”ya bas.</p>`;
  const c=ATH.calorieAdjust({weight:w,target:tw,targetDate:p.td||'',today:TODAY,tdee:S.goals.tdee,bmr:S.goals.bmr,goal:p.goal});
  const fm=x=>String(Math.round(x*100)/100).replace('.',','),fd=x=>parseD(x).toLocaleDateString('tr-TR',{day:'numeric',month:'long',year:'numeric'});
  if(!c.target)return `<p class="small" style="margin:8px 0 0">Hedef kilona ulaştın (ya da çok yakınsın); kalori hedefin kiloyu koruma/seçili hedefe göre hesaplanır.</p>`;
  let h=`<div class="small" style="margin-top:10px;line-height:1.55">Günlük kalori: <b class="num">${c.kcal} kcal</b> <span class="mut">(harcama ${S.goals.tdee} ${c.delta<0?'−':'+'} ${Math.abs(c.delta)})</span><br>Haftada yaklaşık <b class="num">${fm(c.rate)} kg</b> ${c.dir==='cut'?'vermen':'almanı'} bekleniyor${c.eta?`; hedefe <b>${esc(fd(c.eta))}</b> civarında varırsın`:''}.</div>`;
  if(c.capped)h+=`<p class="small" style="margin:8px 0 0;color:var(--bad)">⚠ ${esc(fd(p.td))} tarihine yetişmek haftada ${fm(c.needed)} kg gerektirir; bu güvenli sınırın üstünde. Kaloriyi güvenli hızda tuttum; tarihi uzatmayı düşün.</p>`;
  if(c.pastDue)h+=`<p class="small" style="margin:8px 0 0;color:var(--bad)">Hedef tarihi geçmiş; yeni bir tarih seç ya da boş bırak.</p>`;
  if(S.goals.kcal&&Math.abs(S.goals.kcal-c.kcal)>30)h+=`<p class="small mut" style="margin:8px 0 0">Şu anki kalori hedefin ${S.goals.kcal} kcal. Hedef kiloya göre güncellemek için “Hedeflerimi hesapla”ya bas.</p>`;
  return h;
}
function setProfile(){
  const p=S.profile,g=S.goals;
  let h=`<div class="card"><label for="pn">Görünen ad (isteğe bağlı)</label><input id="pn" data-i="prof" data-k="name" value="${esc(p.name||'')}" placeholder="${esc(AUTH.cur.username)}"></div>
  <div class="card"><div class="grid2">
    <div><label for="p1">Cinsiyet</label><select id="p1" data-i="prof" data-k="sex"><option value="m" ${p.sex==='m'?'selected':''}>Erkek</option><option value="f" ${p.sex==='f'?'selected':''}>Kadın</option></select></div>
    <div><label for="p2">Yaş</label><input id="p2" data-i="prof" data-k="age" inputmode="numeric" value="${esc(p.age)}"></div>
    <div><label for="p3">Boy (cm)</label><input id="p3" data-i="prof" data-k="height" inputmode="numeric" value="${esc(p.height)}"></div>
    <div><label for="p4">Kilo (kg)</label><input id="p4" data-i="prof" data-k="weight" inputmode="decimal" value="${esc(p.weight)}"></div>
  </div>
  <div style="margin-top:10px"><label for="p5">Aktivite düzeyi</label><select id="p5" data-i="prof" data-k="act">
    ${[['1.2','Masa başı, az hareket'],['1.375','Haftada 1–3 antrenman'],['1.55','Haftada 3–5 antrenman'],['1.725','Haftada 6–7 antrenman']].map(([v,t])=>`<option value="${v}" ${p.act===v?'selected':''}>${t}</option>`).join('')}</select></div>
  <div style="margin-top:10px"><label for="p6">Hedef</label><select id="p6" data-i="prof" data-k="goal"><option value="cut" ${p.goal==='cut'?'selected':''}>Yağ yakmak (kalori açığı)</option><option value="keep" ${p.goal==='keep'?'selected':''}>Kiloyu korumak</option><option value="bulk" ${p.goal==='bulk'?'selected':''}>Kas kazanmak</option></select></div>
  <button class="btn full" style="margin-top:12px" data-a="calc">Hedeflerimi hesapla</button></div>`;
  h+=`<div class="card"><h3>🎯 Kilo hedefi (isteğe bağlı)</h3><div class="grid2" style="margin-top:8px"><div><label for="ptw">Hedef kilo (kg)</label><input id="ptw" data-i="prof" data-k="tw" inputmode="decimal" value="${esc(p.tw||'')}"></div><div><label for="ptd">Hedef tarih</label><input id="ptd" type="date" data-i="prof" data-k="td" min="${TODAY}" value="${esc(p.td||'')}"></div></div><p class="mut small" style="margin:8px 0 0">Hedef kilo girince günlük kalori hedefin otomatik buna göre hesaplanır.</p>${targetInfo()}</div>`;
  if(g.kcal){
    h+=`<div class="card"><h3>Günlük hedeflerin</h3><p class="mut small" style="margin:4px 0 10px">Hesap sonucu; istersen elle değiştir. Tahmini günlük harcaman: ${g.tdee} kcal (bazal ${g.bmr}).</p><div class="grid2">
      <div><label for="g1">Kalori (kcal)</label><input id="g1" data-i="goal" data-k="kcal" inputmode="numeric" value="${g.kcal}"></div>
      <div><label for="g2">Protein (g)</label><input id="g2" data-i="goal" data-k="protein" inputmode="numeric" value="${g.protein}"></div>
      <div><label for="g3">Karbonhidrat (g)</label><input id="g3" data-i="goal" data-k="carbs" inputmode="numeric" value="${g.carbs}"></div>
      <div><label for="g4">Yağ (g)</label><input id="g4" data-i="goal" data-k="fat" inputmode="numeric" value="${g.fat}"></div>
      <div><label for="g5">Su (ml)</label><input id="g5" data-i="goal" data-k="water" inputmode="numeric" value="${waterGoal()}"></div></div></div>`;
  }
  const fat=lastMeas('yag',TODAY),fresh=fat&&fat.d>=addDays(TODAY,-89);
  return h+`<div class="card"><h3>Vücut yağ ölçümü</h3><p class="small mut">${fat?`Son kayıt: %${f1(fat.v)} · ${esc(dmid(fat.d))}${fresh?'':' (90 günden eski)'}.`:'Henüz yağ oranı kaydı yok.'} Bugün → Vücut ölçüleri bölümünden ölçüm tarihini seçerek yağ oranını gir.</p><button class="btn alt sm" data-a="measgo">Ölçüm gir</button><p class="note">Son 90 günlük ölçüm varsa hesaplama yağsız kütleye dayalı Katch–McArdle tahminini kullanır; yoksa Mifflin-St Jeor kullanılır. Salon cihazlarının ölçümü ve kalori sonucu tahmindir. Manuel hedefler otomatik değiştirilmez.</p></div><p class="note">Sağlık sorunun varsa ya da hedefin agresifse bir doktor/diyetisyene danış.</p>`;
}
function setPrefs(){
  const th=S.prefs.theme||'auto';
  return `<div class="card"><h3>Görünüm</h3><div class="seg" style="margin-top:8px">${[['auto','Otomatik'],['light','Açık'],['dark','Koyu']].map(([k,l])=>`<button data-a="theme" data-v="${k}" class="${th===k?'on':''}">${l}</button>`).join('')}</div></div>
  <div class="card"><h3>Hesaplama</h3>
    ${toggleRow('prec','Hassas mod','Yazıyla hesaplarken ikinci bir adımda sonuçları yeniden denetler; biraz daha yavaş, daha az hata.',!!S.prefs.precise)}
    ${toggleRow('ulw','Üst sınır uyarıları','Vitamin ve mineral güvenli üst sınırı aşılınca uyarı göster.',S.prefs.ulWarn!==false)}</div>
  ${remCard()}
  <div class="card"><h3>Oturum</h3>
    <p class="small mut" style="margin:6px 0 0">Giriş yaparken “oturumu açık tut” seçtiysen bu cihazda 30 gün açık kalır. Kapatmak için Hesap sekmesinden oturumu kapat.</p></div>`;
}
function setData(){
  const nDays=Object.values(S.months).reduce((a,m)=>a+Object.keys(m.days||{}).filter(hasData).length,0);
  let h=`${msgBox()}<div class="card"><div class="small" id="sv2">${statusHtml()}</div>
    <p class="small mut" style="margin:6px 0">${col&&!dbErr?'Verilerin sunucudaki veritabanında hesabına bağlı olarak saklanıyor. Ayrıca bu cihazda da bir kopya tutuluyor; bağlantı kopsa bile kayıt girebilirsin, internet gelince eşitlenir.':'Sunucuya şu an ulaşılamıyor; veriler bu cihazda tutuluyor ve bağlantı gelince otomatik eşitlenecek.'}</p>
    <p class="small mut" style="margin:0 0 10px">${nDays} günlük kayıt · ${S.supps.length} takviye · ${S.lib.length} kayıtlı ürün</p>
    <div class="btnrow"><button class="btn alt sm" data-a="backup">Yedeği indir (JSON)</button><label class="btn alt sm filebtn" style="color:var(--ink)">Yedekten yükle<input type="file" accept=".json,application/json" data-i="import" style="display:none"></label></div></div>`;
  h+=`<div class="card"><h3>Excel / CSV olarak indir</h3><p class="small mut" style="margin:4px 0 8px">Excel ve Google Sheets'te açılır (ayraç ; ve ondalık virgül).</p><div class="btnrow"><button class="btn alt sm" data-a="csv" data-t="daily">Günlük özet</button><button class="btn alt sm" data-a="csv" data-t="food">Yemekler</button><button class="btn alt sm" data-a="csv" data-t="lift">Antrenman</button><button class="btn alt sm" data-a="csv" data-t="cardio">Kardiyo</button></div></div>`;
  h+=`<div class="card"><h3>Yönetici erişimi</h3><p class="small mut" style="margin:4px 0 6px">Bu sunucunun yöneticisi kayıtlı verilerini (yemek, kilo, takviye) görebilir. Hesabını doğrudan etkileyen işlemler (şifre sıfırlama, veri silme gibi) aşağıda görünür.</p>${V.accessLog?(V.accessLog.length?V.accessLog.slice(0,15).map(x=>`<div class="meal"><div class="grow small"><b>${esc(x.admin)}</b> ${esc(ADM_ACT[x.action]||x.action)}</div><span class="mut small">${fmtTs(x.ts)}</span></div>`).join(''):'<div class="small mut">Gösterilecek işlem yok.</div>'):'<div class="small mut">Yükleniyor…</div>'}</div>`;
  if(S.lib.length)h+=`<div class="card"><h3>Ürünlerim</h3><p class="mut small" style="margin:4px 0 6px">Kaydettiğin ürünlerin besin değerleri tekrar kullanılabilir.</p>${S.lib.map(x=>`<div class="meal"><div class="grow"><div>${esc(x.name)}</div><div class="mut small">${f1(x.g)} g · ${r0(x.n.kcal||0)} kcal · ${nSummary(x.n)}</div></div><button class="ghost" data-a="ldel" data-id="${x.id}" aria-label="Sil">✕</button></div>`).join('')}</div>`;
  h+=`<div class="card warn"><h3>Tüm verilerimi sil</h3><p class="small" style="margin:6px 0 0">Yemek, su, takviye, profil ve ürün kayıtların silinir; hesabın kalır. Geri alınamaz.</p>
    <form data-f="wipe" autocomplete="off"><div style="margin-top:10px"><label for="wc2">Onaylamak için SİL yaz</label><input id="wc2" name="c" autocapitalize="characters" autocomplete="off" required></div><button class="btn full" style="margin-top:12px;background:var(--bad);color:#fff">Tüm verilerimi sil</button></form></div>`;
  h+=`<p class="note">Referans besin verileri: USDA FoodData Central (kamu malı) ve Open Food Facts (ODbL lisanslı topluluk verisi).</p>`;
  return h;
}
function setHealth(){
  const url=location.origin+'/api/health-sync',key=V.syncKey,kk=key||'ANAHTARIN';
  let h=`${msgBox()}<div class="card"><h3>Apple Sağlık (iPhone)</h3>
    <p class="small mut" style="margin:4px 0 8px"><b>Sağlık’tan çek</b> iPhone’da kurduğun kısayolu çalıştırır ve aktif enerjiyi alır. Alınan aktif enerji o günün kalan kalorisine otomatik eklenir. Masaüstünde düğme sunucudaki son kaydı yeniler. Kısayolda uyku ayarı varsa uyku verisi de gelir.</p>
    ${HS.enabled?'':`<div class="small" style="margin-bottom:10px;padding:10px 12px;border-radius:12px;background:var(--card2,rgba(127,127,127,.12))"><b>Nereden başlayacağım?</b><br>1) Aşağıdaki <b>Anahtar üret</b> düğmesine bas.<br>2) Çıkan anahtarı kopyala, aşağıdaki <b>Kısayol kurulumu</b> adımlarını iPhone'da uygula.<br>3) Bugün ekranında <b>🔄 Sağlık'tan çek</b> düğmesi belirir.${isIOS()?'':'<br><span class="mut">Not: Kısayol iPhone\'da kurulur; bu sayfayı iPhone\'da da açabilirsin.</span>'}</div>`}
    <div class="small" style="margin-bottom:10px">Durum: ${HS.enabled?`<b style="color:var(--fat)">● Bağlı</b> · son kalori eşitlemesi ${HS.last?fmtTs(HS.last):'henüz yok'}`:'<b>○ Kurulmadı</b>'}
      ${HS.enabled?`<br>Uyku: ${SLM.last?`son eşitleme ${fmtTs(SLM.last)}${SLM.info?` · ${SLM.info.segments} parça okundu, ${SLM.info.nights} gece bulundu${SLM.info.skipped?`, <b style="color:var(--bad)">${SLM.info.skipped} satır atlandı</b>`:''}`:''}`:'henüz gelmedi (aşağıdaki Uyku kurulumunu yap)'}${SLM.info&&SLM.info.unknown&&SLM.info.unknown.length?`<br><span style="color:var(--bad)">Tanınmayan evre adı: ${SLM.info.unknown.map(esc).join(', ')}</span>`:''}`:''}</div>
    <div class="btnrow"><button class="btn sm" data-a="synckey">${HS.enabled?'Yeni anahtar üret':'Anahtar üret'}</button>${HS.enabled?'<button class="btn alt sm" data-a="pullhealth">🔄 Şimdi Sağlık\'tan çek</button>':''}${HS.enabled?'<button class="btn alt sm" data-a="syncoff">Bağlantıyı kapat</button>':''}</div>
    ${healthPull||healthMessage?`<p class="small mut" role="status">${esc(healthPull?'Sağlık’tan aktif enerji bekleniyor…':healthMessage)}</p>`:''}</div>`;
  if(key)h+=`<div class="card" style="border-color:var(--pro)"><h3>Kişisel anahtarın</h3><div class="code num" id="rc" style="word-break:break-all">${esc(key)}</div>
    <p class="small mut">Bir daha gösterilmeyecek; şimdi kısayola yapıştır. Kaybedersen yenisini üret (eskisi iptal olur). Bu anahtarı kimseyle paylaşma.</p>
    <div class="btnrow"><button class="btn alt sm" data-a="copycode">Kopyala</button><button class="btn sm" data-a="synckeyok">Tamam</button></div></div>`;
  h+=`<div class="card"><h3>Kısayol kurulumu (bir kez, 5 dk)</h3>
    <ol class="small" style="margin:8px 0 0;padding-left:20px;line-height:1.7">
      <li>iPhone'da <b>Kısayollar</b> → <b>Kısayollarım</b> → <b>+</b> ile yeni kısayol oluştur ve adını tam olarak <span class="num">${esc(SC_NAME)}</span> yap.</li>
      <li>Eylem ekle: <b>Sağlık Örneklerini Bul</b> (Find Health Samples). Filtre: Tür = <i>Aktif Enerji</i>, Başlangıç Tarihi = <i>bugün</i>.</li>
      <li>Eylem ekle: <b>İstatistikleri Hesapla</b> → <i>Toplam</i> (girdi: Sağlık Örnekleri).</li>
      <li>Eylem ekle: <b>Tarihi Biçimlendir</b>: Şimdiki Tarih, Özel biçim <span class="num">yyyy-MM-dd</span>.</li>
      <li>Eylem ekle: <b>URL İçeriklerini Al</b>. URL: <span class="num" id="surl" style="word-break:break-all">${esc(url)}</span> <button class="chip" data-a="copyurl" style="margin:0">Kopyala</button><br>Yöntem: <b>POST</b>. Başlıklar: <span class="num">Authorization</span> = <span class="num" style="word-break:break-all">Bearer ${esc(kk)}</span><br>İstek Gövdesi: <b>JSON</b>, iki alan: <span class="num">kcal</span> (Sayı) = <i>İstatistikler</i> sonucu, <span class="num">date</span> (Metin) = <i>Biçimlendirilmiş Tarih</i>.</li>
      <li>Uykuyu da istiyorsan aşağıdaki <b>Uyku kurulumu</b> kartındaki adımları, bu <b>URL İçeriklerini Al</b> eyleminden ÖNCE ekle (gövdeye üçüncü alan <span class="num">sleep</span> gelir).</li>
      <li>Kısayolu kaydet. İlk çalıştırmada iPhone Sağlık verisine ve internete erişim izni isteyecek; izin ver.</li>
      <li>Artık Bugün ekranındaki <b>🔄 Sağlık'tan çek</b> düğmesine basman yeter. Kısayollar uygulaması kısa süre açılır, veriyi gönderir; uygulamaya dönünce yakılan kalori güncellenmiş olur.</li></ol>
    <p class="small mut" style="margin:10px 0 0">Safari, kısayol tamamlandığında uygulamaya dönmeyi dener. Ana ekrana eklenmiş uygulamaya Kısayollar’dan elle dönebilirsin. Kilitli telefondan 0 kcal gelirse kayıtlı değer korunur. Bugünün aktif enerjisini elle girmek için <b>Bağlantıyı kapat</b> düğmesini kullanabilirsin.</p></div>`;
  h+=`<div class="card"><h3>😴 Uyku kurulumu (aynı kısayola ek, 5 dk)</h3>
    <p class="small mut" style="margin:4px 0 8px">Yeni kısayol gerekmez: kalori için kurduğun <span class="num">${esc(SC_NAME)}</span> kısayoluna şu eylemleri ekle. Hepsi <b>URL İçeriklerini Al</b>'dan önce olmalı.</p>
    <ol class="small" style="margin:8px 0 0;padding-left:20px;line-height:1.7">
      <li>Eylem ekle: <b>Sağlık Örneklerini Bul</b>. Filtreler: Tür = <i>Uyku</i> (Uyku Analizi), Başlangıç Tarihi = <i>son 2 gün içinde</i>. Sırala: <i>Başlangıç Tarihi, En Eskiden Yeniye</i>. <b>Limit kapalı</b> olsun (yoksa gecenin yarısı gelmez).</li>
      <li>Eylem ekle: <b>Her Öğe İçin Tekrarla</b>; girdi: bu uyku örnekleri (kalori adımındaki örneklerle karıştırma).</li>
      <li>Döngünün İÇİNE <b>Metin</b> eylemi ekle ve tam şunu kur (arada dik çizgi <span class="num">|</span> olsun): <br><span class="num" style="word-break:break-all">[Tekrarlanan Öğe → Değer] | [Tekrarlanan Öğe → Başlangıç Tarihi] | [Tekrarlanan Öğe → Bitiş Tarihi]</span><br>İki tarih değişkenine dokun → <b>Tarih Biçimi</b> → <b>ISO 8601</b> seç. Uyku adımının "Değer" alanı Core / Deep / REM / Awake / In Bed gibi evre adını verir (Türkçe de olur: Çekirdek, Derin, Uyanık…).</li>
      <li>Metnin hemen altına, yine döngünün içine <b>Değişkene Ekle</b>: değişken adı <span class="num">UykuSatirlari</span>.</li>
      <li>Döngü bittikten sonra <b>Metni Birleştir</b>: <i>UykuSatirlari</i>, ayırıcı <b>Yeni Satırlar</b>.</li>
      <li><b>URL İçeriklerini Al</b>'ın JSON gövdesine üçüncü alan ekle: <span class="num">sleep</span> (Metin) = <i>Birleştirilmiş Metin</i>. Kalori ve tarih alanları olduğu gibi kalır.</li>
      <li>Bu kadar. Bugün ekranında <b>🔄 Sağlık'tan çek</b>'e bas; Su kartının üstündeki Uyku kartı dolar. Her gün otomatik gelsin istersen: Kısayollar → <b>Otomasyon</b> → <b>+</b> → <b>Uyku</b> → <b>Uyandığımda</b> (alarmı kapattığında) → <b>Hemen Çalıştır</b> → eylem: <b>Kısayolu Çalıştır</b> → <span class="num">${esc(SC_NAME)}</span>. Telefon o sırada açık olduğu için Sağlık verisi okunur. (Menü adları iOS sürümüne göre biraz değişebilir.)</li></ol>
    <p class="small mut" style="margin:10px 0 0"><b>İpuçları:</b> Derin/Çekirdek/REM ayrımı için Apple Watch ile uyku takibi gerekir; yalnızca iPhone varsa toplam süre ve yatış–uyanış saati gelir. Gün, <b>uyandığın gün</b> sayılır: dün 23:00'te yatıp bugün 07:00'de kalktıysan bugünün kartında görünür. Bir şey ters giderse yukarıdaki <b>Durum</b> satırı kaç parça okunduğunu ve tanınmayan evre adı olup olmadığını gösterir.</p></div>`;
  return h;
}
function setPlan(){
  const P=(S.plan&&S.plan.days)||{};
  const mine=new Set(Object.keys(liftHistory()));
  const opts=[...Object.values(liftHistory()).map(h=>h.name),...LIFT_COMMON.filter(n=>!mine.has(normEx(n)))];
  let h=`<div class="card"><h3>Haftalık antrenman programın</h3>
    <p class="small mut" style="margin:6px 0 0">Her gün için <b>dinlenme</b> ya da <b>antrenman</b> seç; antrenman günlerine hareketleri ve set sayısını yaz. Uygulama o gün hareketleri kendisi ekler, sen yalnızca <b>kilo ve tekrar</b> girersin. Dinlenme günlerinde antrenman sormaz. Hiç antrenman günü seçmezsen her gün "antrenman yaptın mı?" diye sorar.</p>
    ${planActive()?`<p class="small" style="margin:8px 0 0">✅ Program aktif${S.plan.since?` (${esc(dmid(S.plan.since))} tarihinden beri)`:''}. Analiz sekmesindeki <b>Güç</b> bölümü programa uyumunu ve gelişimini gösterir.</p>`:''}</div>
    <datalist id="explan">${opts.map(n=>`<option value="${esc(n)}">`).join('')}</datalist>`;
  WD_ORDER.forEach(w=>{
    const p=P[w]||{t:'rest',ex:[]},train=p.t==='train';
    h+=`<div class="card"><div class="row between"><h3>${WD_NAME[w]}</h3>
      <div class="seg" style="margin:0;min-width:210px"><button data-a="plankind" data-w="${w}" data-t="rest" class="${train?'':'on'}">😴 Dinlenme</button><button data-a="plankind" data-w="${w}" data-t="train" class="${train?'on':''}">🏋 Antrenman</button></div></div>`;
    if(train){
      h+=`<div style="margin-top:10px"><label for="pn${w}">Antrenman adı (isteğe bağlı)</label><input id="pn${w}" data-i="pname" data-w="${w}" value="${esc(p.name||'')}" placeholder="örn. Push, Bacak, Üst vücut" maxlength="40" autocomplete="off"></div>`;
      h+=(p.ex||[]).map((e,x)=>`<div style="margin-top:12px;padding-top:10px;border-top:1px solid var(--line)">
        <div class="row" style="gap:6px"><input data-i="pex" data-w="${w}" data-x="${x}" value="${esc(e.n)}" aria-label="Hareket adı" maxlength="40" autocomplete="off">
          ${x>0?`<button class="ghost" data-a="planup" data-w="${w}" data-x="${x}" aria-label="Yukarı taşı">↑</button>`:'<span style="width:34px;flex:none"></span>'}
          <button class="ghost" data-a="plandel" data-w="${w}" data-x="${x}" aria-label="Hareketi sil">✕</button></div>
        <div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">
          <input inputmode="numeric" data-i="pset" data-w="${w}" data-x="${x}" value="${esc(e.s||3)}" aria-label="Set sayısı" style="width:60px;flex:none;text-align:center"><span class="mut small">set ×</span>
          <input inputmode="numeric" data-i="prep" data-w="${w}" data-x="${x}" value="${e.r?esc(e.r):''}" placeholder="tekrar" aria-label="Hedef tekrar" style="width:76px;flex:none;text-align:center"><span class="mut small">tekrar @</span>
          <input inputmode="decimal" data-i="pkg" data-w="${w}" data-x="${x}" value="${e.w?esc(e.w):''}" placeholder="kg" aria-label="Kaç kiloyla" style="width:76px;flex:none;text-align:center"><span class="mut small">kg</span></div></div>`).join('');
      h+=`<div style="margin-top:14px;padding-top:12px;border-top:1px solid var(--line)"><div class="small" style="margin-bottom:6px"><b>Hareket ekle</b></div>
        <input id="pnew${w}" data-i="pnew" data-w="${w}" list="explan" placeholder="Hareket adı (örn. Bench press)" aria-label="Hareket adı" autocomplete="off" maxlength="40">
        <div class="row" style="gap:6px;margin-top:6px;flex-wrap:wrap">
          <input id="pns${w}" inputmode="numeric" value="3" aria-label="Set sayısı" style="width:60px;flex:none;text-align:center"><span class="mut small">set ×</span>
          <input id="pnr${w}" inputmode="numeric" placeholder="tekrar" aria-label="Hedef tekrar" style="width:76px;flex:none;text-align:center"><span class="mut small">tekrar @</span>
          <input id="pnk${w}" inputmode="decimal" placeholder="kg" aria-label="Kaç kiloyla" style="width:76px;flex:none;text-align:center"><span class="mut small">kg</span>
          <button class="btn sm" style="margin-left:auto;min-width:70px" data-a="planadd" data-w="${w}">Ekle</button></div></div>`;
    }else h+=`<p class="small mut" style="margin:8px 0 0">Bu gün dinlenme.</p>`;
    h+=`</div>`;
  });
  return h+injCard();
}
function viewSettings(){
  const tabs=[['account','Hesap'],['profile','Profil'],['plan','Program'],['health','Sağlık'],['prefs','Tercihler'],['data','Veri'],['news','Sürümler']];
  if(AUTH.cur&&AUTH.cur.isAdmin)tabs.push(['admin','Yönetim']);
  const body=V.st==='account'?setAccount():V.st==='prefs'?setPrefs():V.st==='data'?setData():V.st==='health'?setHealth():V.st==='plan'?setPlan():V.st==='news'?setNews():V.st==='admin'?viewAdmin():setProfile();
  return `<h2 style="margin-top:6px">Ayarlar</h2><div class="seg" style="margin-bottom:12px">${tabs.map(([k,l])=>`<button data-a="sub" data-s="${k}" class="${V.st===k?'on':''}">${l}</button>`).join('')}</div>${body}`;
}

/* ---------- Sürüm notları (public/changelog-data.js) ---------- */
const MON_TR=['Oca','Şub','Mar','Nis','May','Haz','Tem','Ağu','Eyl','Eki','Kas','Ara'];
const KIND_TR={yeni:['✨','Yeni'],iyi:['⚙️','İyileştirme'],fix:['🛠','Düzeltme'],geri:['↩️','Geri alındı']};
const fmtVer=d=>{const m=/^(\d{4})-(\d{2})-(\d{2}) (\d{2}:\d{2})$/.exec(d||'');return m?`${+m[3]} ${MON_TR[+m[2]-1]} ${m[1]} · ${m[4]}`:esc(d||'')};
function setNews(){
  const L=(window.CHANGELOG||[]).slice().reverse();
  if(!L.length)return `<div class="card"><p class="mut small" style="margin:0">Sürüm notu bulunamadı.</p></div>`;
  return `<div class="card"><div class="row between"><h3>Şu anki sürüm: ${esc(L[0].v)}</h3><span class="mut small">${fmtVer(L[0].d)}</span></div>
    <p class="mut small" style="margin:6px 0 0">Uygulamaya şimdiye kadar eklenen özellikler ve düzeltilen hatalar. Saatler Türkiye saatidir.</p></div>`
  +L.map(r=>`<div class="card"><div class="row between"><h3>${esc(r.v)} · ${esc(r.title)}</h3><span class="mut small" style="white-space:nowrap">${fmtVer(r.d)}</span></div>
    <ul class="small" style="margin:8px 0 0;padding-left:0;list-style:none;line-height:1.5">${r.items.map(([k,t])=>{const kd=KIND_TR[k]||['•',''];return `<li style="margin-top:5px"><span title="${esc(kd[1])}">${kd[0]}</span> ${esc(t)}</li>`}).join('')}</ul>
    ${r.commits&&r.commits.length?`<details style="margin-top:8px"><summary class="mut small" style="cursor:pointer">Commit'ler (${r.commits.length})</summary>${r.commits.map(c=>`<div class="mut small" style="margin-top:4px"><code>${esc(c[0])}</code> · ${fmtVer(c[1])} · ${esc(c[2])}</div>`).join('')}</details>`:''}</div>`).join('');
}

/* ---------- Yönetim paneli (yalnızca yöneticiler) ---------- */
const ADM_ACT={view_data:'verilerini görüntüledi',reset_password:'şifreni sıfırladı',wipe_data:'verilerini sildi',update_user:'hesap ayarlarını değiştirdi',delete_user:'bir hesabı sildi',
  create_invite:'davet kodu üretti',revoke_invite:'davet kodunu iptal etti',restore_invite:'davet kodunu geri açtı',delete_invite:'davet kodunu sildi',update_settings:'sistem ayarlarını değiştirdi',download_backup:'veritabanı yedeğini indirdi'};
const fmtTs=ts=>{if(!ts)return '—';const d=new Date(ts);return d.toLocaleDateString('tr-TR',{day:'numeric',month:'short'})+' '+pad(d.getHours())+':'+pad(d.getMinutes())};
const fmtBytes=n=>n>=1048576?(n/1048576).toFixed(1).replace('.',',')+' MB':n>=1024?r0(n/1024)+' KB':n+' B';
let AV=null;   // yönetici panelinde görüntülenen kullanıcının verisi (salt okunur kopya)
function parseDocs(docs){
  const o={profile:{},goals:{},supps:[],months:{},health:{days:{},last:null}};
  (docs||[]).forEach(d=>{
    const data=d.data||{};
    if(d.id==='core'){o.profile=data.profile||{};o.goals=data.goals||{};o.supps=data.supps||[]}
    else if(d.id==='health'){o.health={days:data.days||{},last:data.last||null}}
    else if(d.id.startsWith('m-')){
      const key=d.id.slice(2).split('.')[0],m=o.months[key]||(o.months[key]={days:{}});
      Object.assign(m.days,data.days||{});
    }
  });
  return o;
}
const avDay=d=>((AV&&AV.months[d.slice(0,7)])||{days:{}}).days[d]||{meals:[]};
const avBurn=d=>num(((((AV&&AV.health&&AV.health.days)||{})[d])||{}).kcal);
function avTotals(d){
  const day=avDay(d),t=sumNutrition(day.meals,NK),st=sumNutrition(supplementNutrition(day.sup),NK);
  NK.forEach(k=>t[k]+=st[k]);
  const burn=avBurn(d);
  return {t,st,day,burn,net:t.kcal-burn};
}
const avWater=d=>(avDay(d).water||[]).reduce((a,b)=>a+num(b),0);
const admPwField=id=>`<div style="margin-top:8px"><label for="${id}">Yönetici şifren</label><div class="row" style="gap:4px"><input id="${id}" name="adminPassword" type="password" autocomplete="current-password" required><button type="button" class="ghost" data-a="pwtog" data-t="${id}" aria-label="Göster/gizle">👁</button></div></div>`;
async function admLoad(){
  try{V.adm.data=await api('/admin/overview')}
  catch(e){V.smsg={ok:false,t:errMsg(e)}}
  render();
}
function admDayView(){
  const u=V.adm.ud;
  if(!u)return '<div class="empty">Yükleniyor…</div>';
  const d=V.adm.date,{t,day,burn,net}=avTotals(d),g=AV.goals||{},p=AV.profile||{},meals=day.meals||[];
  const ww=avWater(d),wgoal=g.water||(num(p.weight)?r0(num(p.weight)*35/50)*50:0);
  const bd=((AV.health&&AV.health.days)||{})[d]||{};
  const {left,compared}=calorieBalance(t.kcal,burn,g),over=left<0;
  let h=`<div class="top"><button class="ghost" data-a="admday" data-n="-1" aria-label="Önceki gün">‹</button>
    <div class="d dp"><div>${dlabel(d)} <span class="mut" style="font-weight:400">▾</span></div><div class="mut small" style="font-weight:400">${dfull(d)}</div><input type="date" data-i="admdate" max="${TODAY}" value="${d}" aria-label="Tarih seç"></div>
    <button class="ghost" data-a="admday" data-n="1" aria-label="Sonraki gün" ${d>=TODAY?'disabled style="opacity:.3"':''}>›</button></div>`;
  if(!meals.length&&!ww&&!Object.keys(day.sup||{}).length&&!day.weight&&!burn)h+=`<div class="empty">${esc(u.username)} bu gün için kayıt girmemiş.</div>`;
  else{
    h+=`<div class="card"><div class="row between"><div><div class="mut small">Yenen</div><div class="num" style="font-size:34px;font-weight:700;line-height:1">${r0(t.kcal)}<span class="mut small"> kcal</span></div></div>
      <div style="text-align:right" class="mut small">${g.kcal?`hedef ${g.kcal} kcal<br>${over?'<span style="color:var(--bad)">'+r0(-left)+' fazla</span>':'kalan '+r0(left)}`:'hedef yok'}</div></div>
      ${g.kcal?`<div class="bar"><i style="width:${Math.max(0,Math.min(100,compared/g.kcal*100))}%;background:${over?'var(--bad)':'var(--kcal)'}"></i></div>`:''}
      <div class="row between small mut" style="margin-top:8px"><span>Yenen <b class="num" style="color:var(--ink)">${r0(t.kcal)}</b></span>${burn?`<span>Yakılan <b class="num" style="color:var(--ink)">−${r0(burn)}</b></span><span>Net <b class="num" style="color:var(--ink)">${r0(net)}</b></span>`:''}<span>Hedef <b class="num" style="color:var(--ink)">${g.kcal||'—'}</b></span></div>
      ${burn?`<div class="mut small" style="margin-top:6px">🔥 Yakılan ${r0(burn)} kcal${bd.src?` · ${bd.src==='manual'?'elle':'Apple Sağlık'}`:''}${bd.steps?' · '+Number(bd.steps).toLocaleString('tr-TR')+' adım':''}</div>`:''}
      <div class="grid3" style="margin-top:12px">${[['Protein',t.protein,g.protein,'var(--pro)'],['Karb.',t.carbs,g.carbs,'var(--carb)'],['Yağ',t.fat,g.fat,'var(--fat)']].map(([n,v,tg,c])=>`<div class="macro"><div class="mut small">${n}</div><div class="v num" style="font-size:20px">${r0(v)}<span class="mut small">${tg?' /'+tg:''}g</span></div>${tg?bar(v/tg*100,c):''}</div>`).join('')}</div>
      <div class="mut small" style="margin-top:10px">💧 ${(ww/1000).toFixed(2).replace('.',',')} L${wgoal?` / ${(wgoal/1000).toFixed(1).replace('.',',')} L`:''}${day.weight?` · ⚖ ${f1(day.weight)} kg`:''}</div></div>`;
    MEAL_TYPES.forEach(gn=>{
      const items=meals.filter(m=>m.type===gn);if(!items.length)return;
      h+=`<div class="card"><div class="row between"><h3>${gn}</h3><span class="mut small num">${r0(sumNutrition(items,['kcal']).kcal)} kcal</span></div>${items.map(m=>`<div class="meal"><div class="grow"><div>${esc(m.name)}</div><div class="mut small">${esc(m.qty||'')} · P ${nutrientText(m.protein)}g K ${nutrientText(m.carbs)}g Y ${nutrientText(m.fat)}g${m.basis?' · '+esc(m.basis):''}</div></div><b class="num">${m.kcal===undefined?'–':r0(num(m.kcal))}</b></div>`).join('')}</div>`;
    });
    const sups=Object.values(day.sup||{});
    if(sups.length)h+=`<div class="card"><h3>Takviyeler</h3>${sups.map(s=>`<div class="meal"><div class="grow">${esc(s.name)}</div><b class="num">${s.c} doz</b></div>`).join('')}</div>`;
    if(meals.length||sups.length){
      const {coverage,references,limits,fromSupplements}=nutritionDetails(day,p);
      h+=`<div class="card"><h3>Vitamin ve mineraller</h3>${nGroups(coverage,references,limits,fromSupplements)}</div>`;
    }
  }
  /* son 14 gün */
  const rows=[];for(let i=0;i<14;i++){const x=addDays(TODAY,-i),tt=avTotals(x);if(tt.day.meals&&tt.day.meals.length||avWater(x)||tt.burn)rows.push({d:x,k:tt.net,p:tt.t.protein,w:avWater(x),y:tt.t.kcal,b:tt.burn})}
  if(rows.length)h+=`<h2>Son günler</h2><div class="card" style="padding:4px 14px">${rows.map(r=>`<div class="hrow" data-a="admpick" data-d="${r.d}" role="button" tabindex="0"><div style="min-width:74px"><b>${dmid(r.d)}</b></div><div class="grow num">${r0(r.k)} kcal${r.b?` <span class="mut" style="font-weight:400">(yenen ${r0(r.y)}, yakılan ${r0(r.b)})</span>`:''} · P ${r0(r.p)}g${r.w?` · 💧 ${(r.w/1000).toFixed(1).replace('.',',')} L`:''}</div><span class="mut">›</span></div>`).join('')}</div>`;
  return h;
}
function admUserManage(u){
  return `${V.adm.temp&&V.adm.temp.id===u.id?`<div class="card" style="border-color:var(--pro)"><h3>Geçici şifre</h3><div class="code num" id="rc">${esc(V.adm.temp.pw)}</div><p class="small mut">Bunu ${esc(u.username)} ile güvenli bir yoldan paylaş. Bir daha gösterilmeyecek. İlk girişte yeni şifre belirlemesi istenecek.</p><div class="btnrow"><button class="btn alt sm" data-a="copycode">Kopyala</button><button class="btn sm" data-a="admtempok">Tamam</button></div></div>`:''}
  <div class="card"><h3>Limit ve durum</h3><form data-f="adm_user" autocomplete="off">
    <div style="margin-top:10px"><label for="al">Günlük yapay zekâ limiti (boş = varsayılan ${V.adm.data.settings.aiUserLimit}, 0 = kapalı)</label><input id="al" name="limit" inputmode="numeric" value="${u.aiLimit===null||u.aiLimit===undefined?'':u.aiLimit}"></div>
    <label class="chk" style="margin-top:12px"><input type="checkbox" name="disabled" ${u.disabled?'checked':''}> Hesabı askıya al (giriş yapamaz)</label>
    <label class="chk" style="margin-top:10px"><input type="checkbox" name="isAdmin" ${u.isAdmin?'checked':''}> Yönetici (yönetim paneline erişir)</label>
    <p class="small mut" style="margin:6px 0 0">Yönetici yetkisini değiştirmek için şifreni gir.</p>${admPwField('apw1')}
    <button class="btn full" style="margin-top:12px">Kaydet</button></form></div>
  <div class="card"><h3>Şifreyi sıfırla</h3><p class="small mut" style="margin:4px 0 0">Geçici bir şifre üretir ve açık oturumları kapatır. Kullanıcı ilk girişte kendi şifresini belirler. Mevcut şifreyi göremezsin.</p>
    <form data-f="adm_reset" autocomplete="off">${admPwField('apw2')}<button class="btn alt full" style="margin-top:12px">Geçici şifre üret</button></form></div>
  <div class="card warn"><h3>Tehlikeli işlemler</h3>
    <form data-f="adm_wipe" autocomplete="off"><p class="small" style="margin:6px 0 0">Yemek, su, takviye ve profil verilerini siler; hesap kalır.</p>${admPwField('apw3')}<button class="btn full" style="margin-top:10px;background:var(--bad);color:#fff">Verilerini sil</button></form>
    <form data-f="adm_delete" autocomplete="off" style="margin-top:14px;border-top:1px solid var(--line);padding-top:12px"><p class="small" style="margin:0">Hesabı ve tüm verilerini kalıcı olarak siler. Geri alınamaz.</p>${admPwField('apw4')}<button class="btn full" style="margin-top:10px;background:var(--bad);color:#fff">Hesabı sil</button></form></div>`;
}
function admUsers(){
  const D=V.adm.data;
  if(V.adm.uid){
    const u=D.users.find(x=>x.id===V.adm.uid);
    if(!u){V.adm.uid=null;return admUsers()}
    return `<div class="top"><button class="ghost" data-a="admback" aria-label="Geri">‹</button><div class="d">${esc(u.username)}${u.isAdmin?' · yönetici':''}</div><span style="width:34px"></span></div>
      <div class="seg" style="margin-bottom:12px">${[['day','Günlük'],['manage','Yönet']].map(([k,l])=>`<button data-a="admutab" data-t="${k}" class="${V.adm.uTab===k?'on':''}">${l}</button>`).join('')}</div>
      ${msgBox()}${V.adm.uTab==='day'?admDayView():admUserManage(u)}`;
  }
  return `${msgBox()}<div class="grid3" style="margin-bottom:10px"><div class="card" style="margin:0"><div class="mut small">Kullanıcı</div><div class="num" style="font-size:24px;font-weight:700">${D.stats.users}</div></div>
    <div class="card" style="margin:0"><div class="mut small">Bugün YZ</div><div class="num" style="font-size:24px;font-weight:700">${D.stats.aiToday}<span class="mut small">/${D.settings.aiGlobalLimit}</span></div></div>
    <div class="card" style="margin:0"><div class="mut small">Veri</div><div class="num" style="font-size:24px;font-weight:700">${fmtBytes(D.stats.dbBytes)}</div></div></div>
    ${D.users.map(u=>`<div class="card" data-a="admuser" data-id="${u.id}" style="cursor:pointer"><div class="row"><div class="avatar" style="${u.disabled?'opacity:.4':''}">${esc((u.username[0]||'?').toUpperCase())}</div><div class="grow"><div class="row between"><h3>${esc(u.username)}</h3><span>${u.isAdmin?'<span class="chip on">Yönetici</span>':''}${u.disabled?'<span class="chip" style="color:var(--bad)">Askıda</span>':''}${u.mustChange?'<span class="chip">Şifre bekliyor</span>':''}</span></div>
      <div class="mut small">Son giriş ${fmtTs(u.lastLogin)} · son kayıt ${fmtTs(u.lastActivity)}</div>
      <div class="mut small">YZ bugün <b class="num" style="color:var(--ink)">${u.aiToday}</b>/${u.aiLimit===null||u.aiLimit===undefined?D.settings.aiUserLimit:u.aiLimit} · hafta ${u.aiWeek} · ${fmtBytes(u.bytes)}</div></div><span class="mut">›</span></div></div>`).join('')}`;
}
function admInvites(){
  const D=V.adm.data;
  return `${msgBox()}${V.adm.newInvite?`<div class="card" style="border-color:var(--pro)"><h3>Yeni davet kodu</h3><div class="code num" id="rc">${esc(V.adm.newInvite)}</div><div class="btnrow"><button class="btn alt sm" data-a="copycode">Kopyala</button><button class="btn sm" data-a="admtempok">Tamam</button></div></div>`:''}
  <div class="card"><h3>Davet kodu oluştur</h3><form data-f="adm_invite" autocomplete="off"><div style="margin-top:10px"><label for="il">Etiket (kimin için)</label><input id="il" name="label" placeholder="örn. Cem"></div>
    <div class="grid2" style="margin-top:10px"><div><label for="im">Kaç kişi kullanabilir (0 = sınırsız)</label><input id="im" name="maxUses" inputmode="numeric" value="1"></div><div><label for="id2">Kaç gün geçerli (0 = süresiz)</label><input id="id2" name="expiresDays" inputmode="numeric" value="7"></div></div>
    <button class="btn full" style="margin-top:12px">Kod üret</button></form></div>
  ${D.masterInvite?`<p class="note" style="margin-top:0">Ortam değişkenindeki ana davet kodu (INVITE_CODE) her zaman geçerlidir ve burada gösterilmez.</p>`:''}
  ${D.invites.length?D.invites.map(i=>`<div class="card"><div class="row between"><b class="num">${esc(i.code)}</b><span class="chip" style="${i.status==='geçerli'?'':'color:var(--bad)'}">${esc(i.status)}</span></div>
    <div class="mut small">${esc(i.label||'etiketsiz')} · ${i.uses}${i.maxUses?'/'+i.maxUses:''} kullanım · ${i.expires?'bitiş '+fmtTs(i.expires):'süresiz'}</div>
    <div class="btnrow" style="margin-top:8px"><button class="btn alt sm" data-a="admcopyinv" data-code="${esc(i.code)}">Kopyala</button>${i.status==='iptal'?`<button class="btn alt sm" data-a="admiv" data-op="restore" data-id="${i.id}">Geri aç</button>`:`<button class="btn alt sm" data-a="admiv" data-op="revoke" data-id="${i.id}">İptal et</button>`}<button class="btn alt sm" data-a="admiv" data-op="delete" data-id="${i.id}">Sil</button></div></div>`).join(''):'<div class="empty">Henüz davet kodu üretilmemiş.</div>'}`;
}
function admSystem(){
  const D=V.adm.data,S_=D.settings,sy=D.system;
  const ok=b=>b?'<span style="color:var(--fat)">● tanımlı</span>':'<span style="color:var(--bad)">● yok</span>';
  return `${msgBox()}<div class="card"><h3>Sistem ayarları</h3><form data-f="adm_settings" autocomplete="off">
    <div style="margin-top:10px"><label for="sr">Kayıt modu</label><select id="sr" name="registration">${[['invite','Davet kodu ile'],['closed','Kapalı (kimse kayıt olamaz)'],['open','Herkese açık (önerilmez)']].map(([v,l])=>`<option value="${v}" ${S_.registration===v?'selected':''}>${l}</option>`).join('')}</select></div>
    <div class="grid2" style="margin-top:10px"><div><label for="su">Kişi başı günlük YZ limiti</label><input id="su" name="aiUserLimit" inputmode="numeric" value="${S_.aiUserLimit}"></div><div><label for="sg">Toplam günlük YZ limiti</label><input id="sg" name="aiGlobalLimit" inputmode="numeric" value="${S_.aiGlobalLimit}"></div>
    <div><label for="sm2">En fazla kullanıcı</label><input id="sm2" name="maxUsers" inputmode="numeric" value="${S_.maxUsers}"></div></div>
    <label class="chk" style="margin-top:14px;align-items:flex-start"><input type="checkbox" name="chatEnabled" ${S_.chatEnabled?'checked':''} style="margin-top:2px"><span>💬 Sohbet sekmesi açık <span class="mut small">(kapatınca sohbet sekmesi yönetici dahil herkese kaybolur ve asistana mesaj gönderilemez. Sohbetler silinmez; yeniden açınca aynı yerlerinde geri gelir. Diğer yapay zekâ özellikleri —koç yorumu, takviye ve etiket okuma— bundan etkilenmez.)</span></span></label>
    <label class="chk" style="margin-top:14px;align-items:flex-start"><input type="checkbox" name="dietEnabled" ${S_.dietEnabled?'checked':''} style="margin-top:2px"><span>Diyet sekmesi açık <span class="mut small">Kapattığında Diyet tüm hesaplardan gizlenir. Yeniden açtığında kayıtlı planlar ve günlükler geri gelir.</span></span></label>
    <label class="chk" style="margin-top:14px;align-items:flex-start"><input type="checkbox" name="showAccessLog" ${S_.showAccessLog?'checked':''} style="margin-top:2px"><span>Kullanıcılar, verilerine baktığımı kendi ekranlarında görsün <span class="mut small">(kapalıyken yalnızca şifre sıfırlama, veri silme gibi hesabı etkileyen işlemler görünür)</span></span></label>
    <p class="small mut" style="margin:10px 0 0">Kaydı herkese açmak için şifreni gir (diğer değişikliklerde boş bırakabilirsin).</p>${admPwField('apw5').replace(' required','')}
    <button class="btn full" style="margin-top:12px">Kaydet</button></form></div>
  <div class="card"><h3>Yedek</h3><p class="small mut" style="margin:4px 0 8px">Veritabanı günde bir kez otomatik yedeklenir, son 14 yedek saklanır.</p>
    <div class="small">${D.backup&&D.backup.last?`Son yedek: <b>${fmtTs(D.backup.last.at)}</b> · ${fmtBytes(D.backup.last.bytes)} · ${D.backup.count} yedek`:'<span style="color:var(--bad)">Henüz yedek yok</span>'}</div>
    <button class="btn alt sm" style="margin-top:8px" data-a="admbackup">Şimdi yedekle</button></div>
  <div class="card"><h3>Veritabanı yedeği</h3>
    <p class="small mut" style="margin:4px 0 0">Tüm kullanıcıların verilerini içeren tek bir <span class="num">.db</span> dosyası indirir. Şifre özetleri de içindedir; güvenli bir yerde sakla, kimseyle paylaşma. İndirmek şifreni ister ve işlem kayıtlarına yazılır.</p>
    <form data-f="adm_backup" autocomplete="off">${admPwField('apw6')}<button class="btn alt full" style="margin-top:12px">Yedeği indir (.db)</button></form></div>
  <div class="card"><h3>Durum</h3><div class="small" style="line-height:1.9">Gemini anahtarı: ${ok(sy.geminiKey)}<br>OpenRouter anahtarı: ${ok(sy.openrouterKey)}<br>NVIDIA anahtarı: ${ok(sy.nvidiaKey)}<br>Groq anahtarı: ${ok(sy.groqKey)}<br>Cerebras anahtarı: ${ok(sy.cerebrasKey)}<br>Mistral anahtarı: ${ok(sy.mistralKey)}<br>USDA anahtarı: ${ok(sy.usdaKey)}<br>Model zinciri: <span class="num">${esc(sy.chain.join(' → '))}</span><br>Geçerli kayıt modu: <b>${esc(sy.registrationEffective)}</b><br>Önbellek: ${D.stats.aiCache} YZ cevabı · ${D.stats.foodCache} besin araması<br>Veritabanı: ${fmtBytes(D.stats.dbBytes)}<br>Saat dilimi: ${esc(sy.tz)}</div>
    <p class="note">Model zinciri, API anahtarları ve USDA anahtarı Coolify ortam değişkenlerinden değişir; sunucu yeniden başlatılır.</p></div>`;
}
function admLog(){
  const L=V.adm.log;
  if(!L)return '<div class="empty">Yükleniyor…</div>';
  return `<div class="card" style="padding:4px 14px">${L.length?L.map(x=>`<div class="meal" style="align-items:flex-start"><div class="grow"><div><b>${esc(x.admin)}</b>${x.target?` → <b>${esc(x.target)}</b>`:''}</div><div class="small">${esc(ADM_ACT[x.action]||x.action)}${x.detail&&x.action==='delete_user'?' ('+esc(x.detail.username||'')+')':''}</div></div><span class="mut small">${fmtTs(x.ts)}</span></div>`).join(''):'<div class="empty">Kayıt yok.</div>'}</div><p class="note">Yöneticilerin tüm işlemleri burada kayıtlıdır. Kullanıcılar kendi ekranlarında yalnızca hesabı etkileyen işlemleri (şifre sıfırlama, veri silme vb.) görür; “verilerine baktı” kayıtlarını görmeleri Sistem sekmesindeki ayara bağlıdır.</p>`;
}
function viewAdmin(){
  if(!AUTH.cur||!AUTH.cur.isAdmin)return '<div class="empty">Bu bölüm yalnızca yöneticiler içindir.</div>';
  if(!V.adm.data)return '<div class="empty">Yükleniyor…</div>';
  const tabs=[['users','Kullanıcılar'],['invites','Davet'],['system','Sistem'],['log','Kayıt']];
  const body=V.adm.sub==='invites'?admInvites():V.adm.sub==='system'?admSystem():V.adm.sub==='log'?admLog():admUsers();
  return `${V.adm.uid?'':`<div class="seg" style="margin-bottom:12px">${tabs.map(([k,l])=>`<button data-a="admsub" data-s="${k}" class="${V.adm.sub===k?'on':''}">${l}</button>`).join('')}</div>`}${body}`;
}
function viewForce(){
  const err=V.aerr?`<p class="flag" role="alert">⚠ ${esc(V.aerr)}</p>`:'';
  return `<div class="auth"><div style="text-align:center;margin:26px 0 18px"><div style="font-size:46px;line-height:1">🔑</div><h1 style="font-size:24px;margin-top:8px">Yeni şifre belirle</h1><div class="mut small">Yönetici şifreni sıfırladı. Devam etmek için kendi şifreni seç.</div></div>
    <form class="card" data-f="force" autocomplete="off">${pwField('fp1','Yeni şifre (en az 8 karakter)','new-password','n1')}${pwField('fp2','Yeni şifre (tekrar)','new-password','n2')}${err}
    <button class="btn full" style="margin-top:12px" ${V.abusy?'disabled':''}>Şifreyi kaydet</button>
    <div style="text-align:center;margin-top:10px"><button type="button" class="ghost" style="font-size:13px" data-a="logout">Çıkış yap</button></div></form></div>`;
}

/* ---------- ana render ---------- */
/* ---------- sistem durumu ---------- */
const SYS_COL={ok:'var(--fat)',warn:'var(--carb)',down:'var(--bad)',off:'var(--mut)'};
function sysDot(){
  const d=V.sys.data,col=d?(SYS_COL[d.summary]||SYS_COL.off):'var(--mut)';
  return `<button class="sysdot" data-a="sys" aria-label="Sistem durumu" aria-expanded="${V.sys.open}"><i class="${d&&d.summary==='ok'?'live':''}" style="background:${col}"></i>${V.sys.busy&&!d?'…':'Sistem'}</button>`;
}
function sysPanel(){
  const d=V.sys.data,lab={ok:'aktif',down:'çalışmıyor',off:'kapalı'};
  return `<div class="card syspanel" role="region" aria-label="Sistem durumu"><div class="row between"><h3>Sistem durumu</h3><button class="ghost" data-a="sys" aria-label="Kapat">✕</button></div>
  ${V.sys.err?`<p class="small" style="color:var(--bad)">${esc(V.sys.err)}</p>`:''}
  ${d?d.items.map(i=>`<div class="srow"><i style="background:${SYS_COL[i.state]||SYS_COL.off}"></i><div class="grow"><div>${esc(i.name)}</div><div class="mut small">${lab[i.state]||i.state}${i.detail&&i.detail!=='çalışıyor'?' · '+esc(i.detail):''}</div></div><span class="ms">${i.ms===null?'—':i.ms+' ms'}</span></div>`).join(''):`<p class="mut small">${V.sys.busy?'Kontrol ediliyor…':'Henüz kontrol edilmedi.'}</p>`}
  ${d&&d.chain&&d.chain.length?`<div class="small mut" style="margin:12px 0 4px">Yapay zekâ sırası</div>${d.chain.map(c=>`<div class="small" style="display:flex;gap:8px;padding:2px 0"><span style="color:${c.state==='hazır'?'var(--fat)':'var(--carb)'}">●</span><span class="grow" style="overflow-wrap:anywhere">${esc(c.model)}${c.image?'':' <span class="mut">(yalnız metin)</span>'}</span><span class="mut">${c.state==='hazır'?'hazır':'bekliyor '+c.seconds+' sn'+(c.reason?' · '+esc(c.reason):'')}</span></div>`).join('')}`:''}
  <div class="row between" style="margin-top:10px"><span class="mut small">${d?'Son kontrol '+pad(new Date(d.at).getHours())+':'+pad(new Date(d.at).getMinutes())+':'+pad(new Date(d.at).getSeconds()):''}</span><button class="btn alt sm" data-a="sysrefresh" ${V.sys.busy?'disabled':''}>${V.sys.busy?'…':'Yenile'}</button></div>
  <p class="note" style="margin:8px 0 0">Süreler bu sunucudan ölçülür; yapay zekâ kotası harcanmaz. "Aktif" servisin cevap verdiğini gösterir, modelin kotasının dolmadığını garanti etmez.</p></div>`;
}
async function loadSys(force){
  if(V.sys.busy)return;
  if(!force&&V.sys.data&&Date.now()-V.sys.data.at<20000)return;
  const paint=()=>{
    const status=V.tab==='diet'&&!V.sys.open&&document.querySelector('.sysdot');
    if(status)status.outerHTML=sysDot();
    else render();
  };
  V.sys.busy=true;V.sys.err='';paint();
  try{V.sys.data=await api('/status')}catch(e){V.sys.err=errMsg(e)}
  V.sys.busy=false;paint();
}
function render(){
  const app=document.getElementById('app');
  if(!AUTH.cur||AUTH.cur.mustChange){document.body.classList.remove('chatmode');app.innerHTML=viewAuth();return}
  const views={today:viewToday,supp:viewSupp,chat:viewChat,hist:viewHistory,stats:viewStats,settings:viewSettings,diet:()=>dietView(V.diet,esc)};
  // sohbet yöneticiden kapatıldıysa sekme hiç görünmez (yönetici dahil), açıkken o anda sohbet açıksa Bugün'e dön
  const chatOn=!(AUTH.config&&AUTH.config.chat===false);
  if(!chatOn&&V.tab==='chat'){V.tab='today';V.chat.open=false}
  const dietOn=AUTH.config.diet!==false;
  if(!dietOn&&V.tab==='diet'){V.tab='today';V.diet=dietDefault()}
  const icons={diet:'<path d="M12 22V12M12 16C6 16 3 12 3 6c6 0 9 3 9 8M12 12c0-6 3-9 9-9 0 6-3 9-9 9"/>',today:'<circle cx="12" cy="12" r="7"/><circle cx="12" cy="12" r="3"/>',supp:'<path d="M8 4a4 4 0 0 1 6 0l6 6a4 4 0 0 1-6 6l-6-6a4 4 0 0 1 0-6Z"/><path d="m11 7 6 6"/>',chat:'<path d="M4 5h16v11H9l-5 4z"/>',hist:'<rect x="4" y="6" width="16" height="14" rx="2"/><path d="M8 3v6m8-6v6M4 10h16"/>',stats:'<path d="M4 20V4m0 16h16M7 16l4-5 3 2 5-7"/>',settings:'<circle cx="12" cy="12" r="3"/><path d="M12 3v2m0 14v2M3 12h2m14 0h2M5.6 5.6 7 7m10 10 1.4 1.4m0-12.8L17 7M7 17l-1.4 1.4"/><circle cx="12" cy="12" r="7"/>'};
  const icon=k=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${icons[k]}</svg>`;
  const tabs=[['today',icon('today'),'Bugün'],['supp',icon('supp'),'Takviye'],...(chatOn?[['chat',icon('chat'),'Sohbet']]:[]),['hist',icon('hist'),'Geçmiş'],['stats',icon('stats'),'Analiz'],...(dietOn?[['diet',icon('diet'),'Diyet']]:[]),['settings',icon('settings'),'Ayarlar']];
  app.innerHTML=`<div class="svw"><span class="small mut">👤 ${esc(S.profile.name||AUTH.cur.username)}</span><div class="row" style="gap:8px;margin:0"><div class="sv" id="sv">${statusHtml()}</div>${sysDot()}</div></div>`+(V.sys.open?sysPanel():'')+(views[V.tab]||viewToday)()+`<nav class="tabs" aria-label="Sekmeler"><div><i class="tpill" aria-hidden="true"></i>${tabs.map(([k,i,t])=>`<button data-a="tab" data-t="${k}" class="${V.tab===k?'on':''}" ${V.tab===k?'aria-current="page"':''}><span>${i}</span>${t}</button>`).join('')}</div></nav>`;
  document.body.classList.toggle('chatmode',V.tab==='chat');
  if(V.tab==='chat'&&V.chat.msgs.length&&!V.chat.loadingMsgs)chatScroll();
  // seçili sekmeyi yatayda ortala; scrollIntoView sayfayı da dikeyde kaydırdığı için (program ekranında 7 gün var, en alta atıyordu) yalnızca kutunun kendi kaydırması değiştirilir
  document.querySelectorAll('.seg').forEach(s=>{const b=s.querySelector('button.on');if(!b||s.scrollWidth<=s.clientWidth)return;const sr=s.getBoundingClientRect(),br=b.getBoundingClientRect();s.scrollLeft+=br.left-sr.left-(sr.width-br.width)/2});
}

/* ---------- takviye istemleri ---------- */
const CONV='D vitamini IU→mcg (IU÷40), A vitamini IU→mcg RAE (retinol için IU×0,3; beta-karoten için IU×0,15 ya da etikette RAE yazıyorsa onu kullan), E vitamini IU→mg (doğal d-alfa tokoferol için ×0,67; sentetik dl-alfa için ×0,45), folat mcg DFE (folik asit ×1,7; metilfolat/folat mcg DFE yazıyorsa aynen), niasin mg NE, K vitamini mcg, B12 mcg, biyotin mcg, omega-3 gram (EPA+DHA+ALA toplamı; balık yağı kapsülünde toplam yağ değil omega-3 miktarı), mg↔mcg dikkatli çevir (1 mg = 1000 mcg). Etkin elementi al: "Magnezyum sitrat 500 mg" gibi bir ifadede elemental magnezyum miktarı farklıdır, etikette elemental miktar yazıyorsa onu kullan.';
function suppPrompt(txt,nImg){
  const img=nImg?`\nEkte ürün etiketi fotoğraf(lar)ı var. Değerleri etiketten OKU: "Serving size / Önerilen kullanım / Porsiyon" satırındaki miktar için yazan değerleri al. Yalnızca yüzde (%NRV / %DV) yazıyor ve miktar yoksa AB NRV ya da ABD DV referansıyla miktara çevir. Bu durumda basis="etiket", conf="yüksek" yaz. Okuyamadığın veya görünmeyen değeri uydurma: null bırak ve note'ta belirt. Etiketteki porsiyon, kullanıcının aldığı dozdan farklıysa (örn. etiket 2 kapsül, kullanıcı 1 kapsül yazdı) kullanıcının aldığı doza göre orantıla.\n`:'';
  return `Sen takviye ürünleri (vitamin, mineral, protein tozu, omega-3, kreatin, gummy, şurup vb.) konusunda uzman bir eczacı ve diyetisyensin. Kullanıcı bir veya birden fazla ürün yazdı${nImg?' ve etiket fotoğrafı ekledi':''}. Her ürün için bir "doz" (kullanıcının bir defada aldığı miktar: 1 tablet, 2 kapsül, 1 ölçek vb.) başına içerikleri ver.

Kurallar:
1. Kullanıcı rakam yazdıysa (örn. "D3 2000 IU") aynen kullan.${img}
2. Etiket yoksa ürünü adından ve markasından tanı: marka, ürün serisi, ülke formülasyonu (Türkiye/ABD/AB) farkını düşün. İçeriğinden emin olduğun ürünlerde bilinen etiket değerlerini kullan (basis="ürün bilgisi", conf="yüksek" ya da "orta"). Tam tanıyamıyorsan benzer tipik ürünün değerleriyle tahmin et, basis="tahmin", conf="düşük" yap ve note'ta neyin belirsiz olduğunu yaz (örn. "Formülasyon ülkeye göre değişir; etiketi doğrula"). Asla uydurma kesinlik gösterme.
3. Birim dönüşümleri: ${CONV}
4. Kalori, protein, karbonhidrat, yağ, şeker, lif gibi makro değerleri de ver (protein tozu, gummy, şurup, balık yağı için önemli). Tablet/kapsüllerde ihmal edilebilir değerleri 0 yaz.
5. Aşağıdaki anahtarlarda olmayan etken maddeleri (kreatin, kafein, BCAA, L-karnitin, koenzim Q10, glutamin, kolajen peptid, probiyotik CFU, bitki özleri vb.) "other" listesine yaz: {"n":"Kreatin monohidrat","v":5,"u":"g"}.
6. Bilmediğin değer null, ürün içermiyorsa 0.
7. İç tutarlılık: kcal ≈ 4×protein + 4×karbonhidrat + 9×yağ; sat+mono+poly ≤ fat; sugar ≤ carbs.
Anahtarlar ve birimler: ${KEYDOC}.
Sadece JSON döndür: {"items":[{"name":"marka + ürün adı","dose":"1 kapsül","conf":"yüksek|orta|düşük","basis":"etiket|ürün bilgisi|tahmin","note":"","n":{"vitD":25},"other":[{"n":"","v":0,"u":""}]}]}

Yazılan: ${txt||'(yazı yok, etiket fotoğrafına bak)'}`;
}
function suppAudit(txt,items){
  return `Sen bağımsız bir takviye içerik denetçisisin. Aşağıda kullanıcının yazdığı metin ve bir asistanın çıkardığı JSON var. Her ürünü kontrol et; hatalıysa DÜZELT:
(1) Ürün doğru tanındı mı? Marka/seri/formülasyon belirsizse conf'u "düşük" yap; kesin bilmediğin değeri null yap ve note'a yaz.
(2) Birimler: ${CONV}
(3) Doz: değerler kullanıcının aldığı bir doz için mi (günlük toplam ya da şişe toplamı değil mi)?
(4) Makul aralıklar: tek dozda olağandışı yüksek vitamin/mineral değeri genellikle birim hatasıdır (IU↔mcg, mg↔mcg).
(5) Kullanıcının yazdığı rakamlar korunmuş mu?
Emin olmadığın değeri değiştirme. Aynı şemayla düzeltilmiş JSON döndür ve "changes" dizisine kısa Türkçe notlar ekle (değişiklik yoksa boş dizi): {"items":[{"name":"","dose":"","conf":"","basis":"","note":"","n":{},"other":[]}],"changes":["D3: 1000 IU = 25 mcg olarak düzeltildi"]}

Kullanıcı yazısı: ${txt}
Asistanın JSON'u: ${JSON.stringify({items})}`;
}
function toPreviewSupp(i){
  const label=i.basis==='etiket';
  const c=clean(i.n||{},label);
  const other=(Array.isArray(i.other)?i.other:[]).filter(o=>o&&o.n&&num(o.v)>0).map(o=>({n:String(o.n),v:r2(num(o.v)),u:String(o.u||'')}));
  return {name:String(i.name),dose:String(i.dose||'1 doz'),conf:i.conf||'orta',basis:i.basis||'',note:String(i.note||''),flags:c.flags,n:c.n,other};
}

const A={
  dietreload(){return dietRefresh()},
  dietnew(){
    const state=V.diet,s=state.snapshot;
    if(!s)return;
    state.error='';state.step=0;state.preview=null;
    state.draft=s.plan?{...s.plan.inputs,weight:s.currentWeight,screen:''}:
      {strategy:'balanced',cycle:true,...s.defaults};
    render();
  },
  dietback(){
    const state=V.diet,form=document.querySelector('[data-f="dietwizard"]');
    if(form instanceof HTMLFormElement)dietRead(new FormData(form));
    state.step=Math.max(0,state.step-1);state.error='';render();
  },
  dietcancel(){V.diet.step=null;V.diet.error='';render()},
  dietstart(){
    const state=V.diet;
    if(!state.preview)return;
    return dietMutate('start',{inputs:state.draft});
  },
  diettoggle(){
    const paused=V.diet.snapshot?.plan?.status==='paused';
    if(paused&&!confirm('Sağlık taramasındaki koşullar hâlâ senin için geçerli değilse planı sürdür.'))return;
    return dietMutate('change',{action:paused?'resume':'pause',screen:paused?'clear':undefined});
  },
  dietadjust(ds){
    if(!confirm('Yeni Akıllı Diyet kalori hedefini uygula? Önceki hedef geçmişe taşınır.'))return;
    return dietMutate('change',{action:'adjust',kcal:Number(ds.kcal)});
  },
  dietcopy(){return dietMutate('checkin',{date:V.diet.snapshot.checkDate,source:'tracker'})},
  dietfoodpick(ds){
    const state=V.diet,profile=state.foodResults?.find(item=>item.id===ds.id);
    if(!profile||state.loading||state.busy)return;
    state.foodDraft={...profile,foodId:profile.id,grams:'',meal:''};state.error='';render();
  },
  dietfoodedit(ds){
    const state=V.diet,entry=state.snapshot.currentDay.entries.find(item=>item.id===ds.id);
    if(!entry||state.loading||state.busy)return;
    state.foodDraft={...entry,entryId:entry.id,grams:entry.g};state.error='';render();
  },
  dietfoodremove(ds){
    const state=V.diet;
    if(state.busy||state.loading||!confirm('Bu besin kaydını silmek istiyor musun?'))return;
    return dietMutate('food',{action:'remove',date:state.snapshot.checkDate,entryId:ds.id});
  },
  dietfoodcancel(){V.diet.foodDraft=null;V.diet.error='';render()},
  diethistory(ds){V.diet.historyId=ds.id;return dietRefresh()},
  dietclosehistory(){V.diet.historyId=null;return dietRefresh()},
  dietpage(ds){V.diet.historyId=null;V.diet.offset=Math.max(0,V.diet.offset+Number(ds.dir)*20);return dietRefresh()},
  tab(ds){V.workoutMode=false;V.tab=ds.t;if(ds.st)V.st=ds.st;V.undo=null;if(ds.t!=='chat')V.chat.open=false;if(ds.t==='chat'&&!V.chat.booted)chatBoot();if(ds.t==='diet')dietRefresh();window.scrollTo(0,0);render()},
  day(ds){const n=addDays(V.date,+ds.n);if(n>TODAY)return;V.date=n;V.workoutIndex=0;V.preview=null;V.err='';V.edit=null;V.undo=null;render()},
  open(ds){V.date=ds.d;V.tab='today';V.preview=null;V.edit=null;V.undo=null;window.scrollTo(0,0);render()},
  hmore(){V.hmore=true;render()},
  async admbackup(){try{await api('/admin/backup-now',{method:'POST'});V.adm.data=await api('/admin/overview');V.smsg={ok:true,t:'Yedek alındı.'}}catch(e){V.smsg={ok:false,t:errMsg(e)}}render()},
  sys(){V.sys.open=!V.sys.open;render();if(V.sys.open)loadSys(false)}, // önce paneli çiz, veri bayatsa arkadan yenile
  sysrefresh(){loadSys(true)},
  chatsug(ds){return sendChat(ds.t||'')},
  chatsend(){return sendChat(V.chat.draft)},
  chatnew(){chatNew()},
  chatside(){V.chat.open=!V.chat.open;render()},
  chatopen(ds){return chatOpen(ds.id)},
  chatdel(ds){return chatDel(ds.id)},
  chatimgdel(ds){const c=V.chat,x=c.imgs[+ds.ix];if(x){try{URL.revokeObjectURL(x.url)}catch(e){}c.imgs.splice(+ds.ix,1)}render()},
  chatrec(){return chatRecordFrames()},
  range(ds){V.range=+ds.n;render()},
  gtog(ds){V.og[ds.g]=!V.og[ds.g];render()},
  prec(){S.prefs.precise=!S.prefs.precise;persist('core');render()},
  calc(){if(!calcGoals()){alert('Yaş, boy ve kiloyu doldur.');return}render()},
  applykcal(ds){const k=Math.round(+ds.k);if(!(k>=1000&&k<=6000)||!setCalorieGoal(k))return;persist('core');toast('Günlük kalori hedefin '+k+' kcal yapıldı (karbonhidrat buna göre ayarlandı).',true);render()},
  weeklyapply(){
    const x=weeklyReviewData();if(!x||x.incomplete||x.proposed===x.currentKcal||S.prefs.weeklyAppliedWeek===weeklyReviewWeek()){toast('Öneri artık geçerli değil; kayıtlarını kontrol et.');return}
    if(!setCalorieGoal(x.proposed))return;
    S.goals.bmr=x.bmr;S.goals.tdee=x.tdee;S.goals.burnBase=x.burnBase;S.prefs.weeklyAppliedWeek=weeklyReviewWeek();if(x.reached)S.profile.goal='keep';
    persist('core');V.weeklyReviewText='';V.weeklyReviewKey='';render();toast('Günlük hedefin '+x.proposed+' kcal olarak güncellendi.',true);
  },
  async weeklyreport(){
    const x=weeklyReviewData();if(!x||x.incomplete||V.weeklyReviewBusy)return;
    V.weeklyReviewBusy=true;V.weeklyReviewErr='';V.weeklyReviewText='';V.weeklyReviewKey=JSON.stringify(x);render();
    try{
      const result=await ask(`Türkçe, kısa ve dikkatli bir sporcu haftalık değerlendirmesi yaz. Aşağıdaki veriler iki tamamlanmış haftanın kayıtlı gün ortalamalarıdır. Kalori önerisi uygulama tarafından hesaplanmıştır; yeni bir kalori sayısı, tıbbi teşhis, kesin harcama veya tedavi üretme. Veri eksikliği, su/kilo dalgalanması ve hesapların tahmini olduğunu belirt. Yenen ve yakılan çıkarılmış net kaloriyi karıştırma. Öneri onaylanmadan uygulanmaz. En fazla 150 kelime, düz metin. Veri: ${JSON.stringify(x)}`,{modelTier:'complex',cache:false},false);
      if(typeof result!=='string'||!result.trim())throw {message:'Yapay zekâ boş yanıt verdi.'};
      V.weeklyReviewText=result.slice(0,5000);
    }catch(e){V.weeklyReviewErr=errMsg(e)}
    V.weeklyReviewBusy=false;render();
  },
  imgdel(ds){const l=V[ds.k],x=l[+ds.ix];if(x){try{URL.revokeObjectURL(x.url)}catch(e){}l.splice(+ds.ix,1)}render()},
  /* yemek */
  async analyze(){
    const imgs=V.fimgs.map(x=>x.blob);
    const labelImgs=V.fimgs.filter(x=>x.kind!=='meal'),mealImgs=V.fimgs.filter(x=>x.kind==='meal');
    let txt=V.food.trim();
    if((!txt&&!imgs.length)||V.busy)return;
    const asBarcode=/^(?:barkod\s*:?\s*)?(\d{8}|\d{12,14})$/iu.exec(txt);
    if(asBarcode&&!imgs.length){
      V.err='';
      V.bc.code=asBarcode[1];
      await A.bcsearch();
      if(V.bc.err){V.err=V.bc.err;render()}
      return;
    }
    const resolved=[],notes=[],failedReferences=new Set();
    let pending=[], typedReferences=[];
    V.busy=true;V.err='';V.busyMsg='Hesaplanıyor…';render();
    try{
      if(txt&&!labelImgs.length){
        const local=await lookupMealText(txt,true);
        if(local.issues?.length){
          resolved.push(...local.items.map(toPreviewFood));
          txt=local.remaining.map(item=>item.text).join(', ');
          throw {message:local.issues.join(' ')};
        }
        pending=local.remaining;
        if(pending.length){
          try{
            const {results}=await api('/lookup',{method:'POST',body:{direct:true,items:pending.map(({name},ix)=>({ix,name}))}});
            for(const {ix,why} of results)if(why==='unavailable'&&pending[ix])failedReferences.add(pending[ix]);
            const references=new Map(results.filter(({ref})=>ref?.accepted&&ref.profile).map(({ix,ref})=>[ix,ref]));
            pending=pending.filter((input,ix)=>{
              const ref=references.get(ix);
              if(!ref)return true;
              const g=input.g||(!input.hasQuantity?quantity(ref.servingG)||100:null);
              const portionNote=input.g?'':g?`Miktar yazılmadığı için ${f1(g)} g/ml başlangıç porsiyonu kullanıldı.`
                :'Bu ölçünün gramajı kaynakta bulunamadı. Yediğin miktarı gir.';
              const note=[ref.note,portionNote].filter(Boolean).join(' ');
              local.items.push({name:input.name,g,inputGrams:input.g,profile:ref.profile,useRef:true,
                qty:input.hasQuantity&&!input.g?input.text:'',conf:input.g&&ref.profile.source==='USDA'?'yüksek':'orta',note});
              return false;
            });
          }catch(e){
            if(e?.code==='unauthorized')throw e;
            for(const item of pending)failedReferences.add(item);
          }
        }
        const completeText=local.items.length&&!pending.length&&local.items.every(item=>item.inputGrams&&item.profile);
        if(!mealImgs.length||local.components||completeText){
          if(mealImgs.length)imgs.length=0;
          resolved.push(...local.items.map(toPreviewFood));
          pending=pending.filter(item=>{
            const saved=savedFoodPreview(item);
            if(saved){resolved.push(saved);return false}
            return true;
          });
          txt=pending.map(item=>item.text).join(', ');
        }else typedReferences=local.items.filter(item=>item.inputGrams&&item.profile);
      }
      if(txt||imgs.length){
        const withMealPhoto=!!(imgs.length&&mealImgs.length);
        const opts={modelTier:withMealPhoto?'complex':'default'};
        if(imgs.length)opts.images=imgs;
        const knownNames=typedReferences.map(item=>item.name);
        const r=await askJson(foodPrompt(txt,labelImgs.length,withMealPhoto?mealImgs.length:0,knownNames),opts);
        let items=(r.items||[]).filter(i=>i&&i.name);
        if(!items.length)throw {code:'empty_completion',message:'Besin için bir tahmin oluşturulamadı.'};
        const inputFor=item=>{
          const same=pending.filter(input=>foodNameKey(input.name)===foodNameKey(item.name));
          return same.length===1?same[0]:!withMealPhoto&&pending.length===1&&items.length===1?pending[0]:null;
        };
        if(!labelImgs.length){
          const queries=items.flatMap((item,ix)=>item.useRef?[]:[{
            ix,name:item.name,search:item.search||null,brand:item.brand||null,inputName:inputFor(item)?.name,inferred:true,
          }]);
          try{
            if(queries.length){
              const result=await api('/lookup',{method:'POST',body:{items:queries}});
              items=items.map((item,ix)=>{
                const match=result.results.find(x=>x.ix===ix);
                return withRef({...item,referenceUnavailable:match?.why==='unavailable'},match);
              });
            }
          }catch(e){
            if(e?.code==='unauthorized')throw e;
            notes.push('Referans tablosuna ulaşılamadı. Kalan değerler tahmini.');
          }
        }

        if(typedReferences.length){
          const matches=(item,typed)=>item.ref?.id===typed.profile.id||foodNameKey(item.name)===foodNameKey(typed.name);
          items=items.map(item=>{
            const expected=typedReferences.filter(typed=>matches(item,typed));
            if(expected.length!==1||items.filter(other=>matches(other,expected[0])).length!==1)return item;
            return {...expected[0],useRef:true};
          });
        }

        const need=items.map((item,ix)=>ix).filter(ix=>!items[ix].useRef);
        if(S.prefs.precise&&!labelImgs.length&&need.length){
          try{
            const sub=need.map(ix=>{
              const {name,qty,g,gLow,gHigh,conf,basis,note,per100}=items[ix];
              return {name,qty,g,gLow,gHigh,conf,basis,note,per100};
            });
            const audit=await askJson(auditPrompt(txt,sub,withMealPhoto?mealImgs.length:0),withMealPhoto?{modelTier:'complex',images:mealImgs.map(x=>x.blob)}:{modelTier:'default'});
            const reviewed=(audit.items||[]).filter(i=>i&&i.name);
            if(reviewed.length===sub.length){
              need.forEach((ix,k)=>{items[ix]={...items[ix],...reviewed[k]}});
              if(Array.isArray(audit.changes))notes.push(...audit.changes.map(String));
            }else notes.push('Denetim farklı sayıda kalem döndürdü. İlk tahmin gösteriliyor.');
          }catch(e){notes.push('Denetim tamamlanamadı. İlk tahmin gösteriliyor.')}
        }
        resolved.push(...items.map(item=>{
          const recorded=inputFor(item);
          if(recorded?.g&&!item.inputGrams)item={...item,g:recorded.g};
          if(item.useRef)return toPreviewFood(withMealPhoto&&!item.inputGrams&&!recorded?.g?{...item,basis:'fotoğraf'}:item);
          const label=labelImgs.length&&item.basis==='etiket';
          const photo=!label&&(withMealPhoto||item.basis==='fotoğraf');
          const per100=nutrientValues(item.per100);
          const readable=label&&quantity(item.g)&&plausibleProfile(per100)&&!energyCheck(per100)?.flagged;
          return toPreviewFood({
            ...item,basis:label?'etiket okuma':photo?'fotoğraf':'tahmin',
            referenceUnavailable:item.referenceUnavailable||failedReferences.has(recorded),
            conf:readable&&item.conf!=='düşük'?'orta':'düşük',
          });
        }));
      }
    }catch(e){
      const message=foodErr(e);
      if(!imgs.length&&pending.length===1&&AI_ERR_CODES.includes(e?.code))V.manualFood=pending[0];
      if(resolved.length)notes.push((txt?`Hesaplanamayan kalemler: ${txt}. `:'')+message);
      else V.err=message;
    }
    V.preview=resolved.length?resolved:null;V.pnotes=notes;V.busy=false;render();
  },
  palt(ds){
    const it=V.preview?.[+ds.ix];if(!it?.ref||it.useRef)return;
    V.preview[+ds.ix]=toPreviewFood({...it.raw,g:it.g,useRef:true});render();
  },
  bcopen(){V.bc.open=!V.bc.open;V.bc.err='';render();
    // kart "Ne yedin?" altına ekleniyor; telefonda ekranın altında kalabiliyor — görünür alana getir
    if(V.bc.open)setTimeout(()=>{const el=document.getElementById('bccard');
      if(el)el.scrollIntoView({block:'nearest',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'auto':'smooth'})},50)},
  async bcsearch(){
    const raw=String(V.bc.code||'').replace(/\D/g,'');
    if(raw.length<8||raw.length>14){V.bc.err='Barkod 8-14 haneli bir sayı olmalı.';render();return}
    const code=window.BCU?BCU.accept(raw):raw;
    if(!code){V.bc.err='Barkodun kontrol hanesi geçersiz. Numarayı kontrol et.';render();return}
    V.bc.busy=true;V.bc.err='';render();
    try{
      const r=await api('/barcode/'+code);
      V.preview=[barcodeItem(r.product)];V.pnotes=[];V.bc.open=false;V.bc.code='';
    }catch(e){V.bc.err=e?.code==='not_found'?'Barkod Open Food Facts’te bulunamadı. Ürün adını ve miktarını yaz veya etiket fotoğrafı ekle.':errMsg(e)}
    V.bc.busy=false;render();
    // önizleme kartı ekranın altında kalabiliyor (telefon): bulunan ürünü görünür alana getir
    if(V.preview&&V.preview.length&&!V.bc.err)setTimeout(()=>{const pv=document.querySelector('.pv');if(pv)pv.scrollIntoView({block:'center'})},60);
  },
  bcscan(){return scanBarcode()},
  async bcfromfile(f){
    V.bc.err='';V.bc.busy=true;render();
    try{
      const code=await barcodeFromFile(f);
      if(!code){V.bc.err='Fotoğrafta geçerli bir barkod okunamadı. Barkodu net, düz ve yakın çek; ya da numarayı elle yaz.';V.bc.busy=false;render();return}
      V.bc.code=code;V.bc.busy=false;await A.bcsearch();return;
    }catch(e){V.bc.err=errMsg(e)}
    V.bc.busy=false;render();
  },
  async cam(ds){
    const kind=ds.kind==='meal'?'meal':'label';
    if(V.fimgs.length>=Math.min(4,imgMax()))return;
    const hint=kind==='meal'?'Tabağı üstten çek: tüm yemek ve yanında çatal/kaşık/bardak görünsün':'Besin değerleri tablosunu düz, net ve yakın çek';
    const f=await cameraCapture(hint);
    if(f)await addImgs('fimgs',[f],kind);
  },
  pdel(ds){V.preview.splice(+ds.ix,1);if(!V.preview.length)V.preview=null;render()},
  pcancel(){V.preview=null;V.pnotes=[];render()},
  plib(ds){
    const it=V.preview[+ds.ix];if(!it||it.saved)return;
    if(it.invalidGrams){toast('0 ile 5.000 g arasında bir miktar gir.');return}
    if(!Object.keys(it.per100).length){toast('Kaydetmek için besin değerleri gerekli.');return}
    const same=S.lib.find(x=>it.foodId?x.foodId===it.foodId:
      !x.foodId&&foodNameKey(x.name)===foodNameKey(it.name)&&JSON.stringify(x.per100)===JSON.stringify(it.per100));
    if(!same){
      const {g,name,foodId,per100,n,conf,basis,nutritionPartial,nutritionTrace}=it;
      const confidenceReason=foodConfidenceReason(it);
      const evidence={...(foodId&&it.note&&{note:it.note}),...(confidenceReason&&{confidenceReason})};
      S.lib.unshift({v:3,id:'l'+(crypto.randomUUID?.()||Date.now().toString(36)+Math.random().toString(36).slice(2)),name,g,foodId,per100,n,conf,basis,nutritionPartial,nutritionTrace,...evidence});
      persist('core');
    }
    it.saved=true;render();
  },
  padd(){
    if(V.preview.some(i=>i.invalidGrams)){toast('0 ile 5.000 g arasında bir miktar gir.');return}
    if(V.preview.some(i=>!Object.keys(i.per100).length)){toast('Değeri bulunamayan kalemleri çıkar ya da elle gir.');return}
    const day=getDay(V.date);
    V.preview.forEach(i=>day.meals.push(mealFromPreview(i,V.mealType)));
    V.preview=null;V.pnotes=[];V.food='';V.fimgs.forEach(x=>{try{URL.revokeObjectURL(x.url)}catch(e){}});V.fimgs=[];V.undo=null;save(V.date);render();
  },
  ladd(ds){
    const x=S.lib.find(l=>l.id===ds.id);if(!x)return;
    return addShortcutMeal(x,true);
  },
  ldel(ds){S.lib=S.lib.filter(l=>l.id!==ds.id);persist('core');render()},
  qadd(ds){const entry=freqFoods()[+ds.ix];if(entry)return addShortcutMeal(entry.it)},
  medit(ds){V.edit=V.edit===+ds.ix?null:+ds.ix;render()},
  manualopen(){V.manualFood=!V.manualFood;render()},
  async mreference(ds){
    const d=V.date,ix=+ds.ix,meal=getDayRO(d).meals?.[ix],g=quantity(meal?.g);
    if(!meal||!canCorrectMeal(meal))return;
    try{
      const original=await lookupMealText(meal.name);
      const r=original.components||original.issues?.length?original:await lookupMealText(`${g} g ${meal.name}`);
      if(V.date!==d||getDayRO(d).meals?.[ix]!==meal)return;
      if(!r.items.length||r.remaining.length||r.issues?.length||r.items.some(item=>!item.profile)){toast(r.issues?.[0]||'Bu adla kesin bir referans bulunamadı. Ürün aramadan doğru çeşidi seçebilirsin.');return}
      const next=r.items.map(item=>mealFromPreview(toPreviewFood(item),meal.type));
      const summary=next.map(item=>`${item.name} (${f1(item.g)} g)`).join(' + ');
      const kcal=sumNutrition(next,['kcal']).kcal;
      if(!confirm(`${summary}. Kaydı ${r0(num(meal.kcal))} kcal yerine ${r0(kcal)} kcal olarak güncelle? Önceki kayıt geri almak için saklanır.`))return;
      const day=getDay(d),id=crypto.randomUUID();
      (day.nutritionCorrections||=[]).push({id,original:clone(meal),position:ix});
      day.meals.splice(ix,1,...next.map(item=>({...item,nutritionCorrectionId:id})));
      V.undo=null;V.edit=null;save(d);render();
    }catch(e){toast(errMsg(e))}
  },
  mrestore(ds){
    const day=getDay(V.date),ix=+ds.ix,entry=day.nutritionCorrections?.[ix];
    if(!entry||!confirm(`${entry.original.name} için önceki kaydı geri yükle?`))return;
    const first=day.meals.findIndex(meal=>meal.nutritionCorrectionId===entry.id);
    day.meals=day.meals.filter(meal=>meal.nutritionCorrectionId!==entry.id);
    day.meals.splice(first<0?Math.min(entry.position,day.meals.length):first,0,entry.original);
    day.nutritionCorrections.splice(ix,1);
    V.undo=null;V.edit=null;save(V.date);render();
  },
  mdel(ds){const d=getDay(V.date),ix=+ds.ix,m=d.meals[ix];if(!m)return;d.meals.splice(ix,1);V.undo={d:V.date,ix,m};V.edit=null;save(V.date);render()},
  mundo(){const u=V.undo;if(!u)return;const d=getDay(u.d);d.meals.splice(Math.min(u.ix,d.meals.length),0,u.m);V.undo=null;save(u.d);render()},
  /* su */
  wadd(ds){const d=getDay(V.date);(d.water=d.water||[]).push(+ds.v);save(V.date);render()},
  wcustom(){const el=document.getElementById('wc'),v=num(el&&el.value);if(v<=0||v>5000){toast('Su miktarını 1-5000 ml arasında gir.');return}const d=getDay(V.date);(d.water=d.water||[]).push(r0(v));save(V.date);render()},
  /* antrenman */
  workoutopen(){
    if(planKind(V.date)==='train'&&!liftOf(V.date)&&V.date===TODAY)getDay(V.date).lift={ex:planExercises(V.date)};
    V.workoutMode=true;V.workoutIndex=0;window.scrollTo(0,0);render();
  },
  workoutclose(){V.workoutMode=false;render()},
  workoutresume(){const L=liftOf(V.date);if(!L)return;delete L.rest;delete L.skip;L.ex=Array.isArray(L.ex)?L.ex:planExercises(V.date);save(V.date);render()},
  quickfood(){const el=document.querySelector('[data-i="food"]');if(el){el.scrollIntoView({block:'center'});el.focus({preventScroll:true})}},
  workoutprogramopen(){V.workoutProgramOpen=!V.workoutProgramOpen;render()},
  workoutprogram(ds){
    const raw=String(ds.w),w=Number(raw),d=V.date,p=(S.plan&&S.plan.days||{})[w];
    if(!/^[0-6]$/.test(raw)||!p||p.t!=='train'||!Array.isArray(p.ex)||!p.ex.length)return;
    const over=S.plan.over=S.plan.over||{};if(w===parseD(d).getDay())delete over[d];else over[d]=w;
    const day=getDay(d),L=day.lift||(day.lift={ex:[]});delete L.rest;delete L.skip;L.ex=Array.isArray(L.ex)?L.ex:[];
    planExercises(d).forEach(x=>{if(!L.ex.some(e=>normEx(e.n)===normEx(x.n)))L.ex.push(x)});
    persist('plan');save(d);V.workoutProgramOpen=false;V.workoutIndex=0;render();toast(WD_NAME[w]+' programı bu tarihe eklendi; mevcut kayıtlar korundu.',true);
  },
  workoutselect(ds){const L=liftOf(V.date),i=+ds.e;if(!L||!L.ex||i<0||i>=L.ex.length)return;V.workoutIndex=i;window.scrollTo(0,0);render()},
  workoutaddset(ds){const L=liftOf(V.date),e=L&&L.ex&&L.ex[+ds.e];if(!e)return;const s=e.s||[];if(s.length>=30){toast('Bir harekete en fazla 30 set eklenebilir.',true);return}const last=s[s.length-1];s.push({w:last?last.w:'',r:''});e.s=s;save(V.date);render()},
  workoutdone(ds){
    const L=liftOf(V.date),e=L&&L.ex&&L.ex[+ds.e],s=e&&e.s&&e.s[+ds.j];if(!s)return;
    const weight=(document.getElementById('wmw'+ds.j)||{}).value||'',reps=(document.getElementById('wmr'+ds.j)||{}).value||'',w=num(weight),r=num(reps);
    if(!/^\d+$/.test(reps.trim())||r<1||r>200||weight.trim()&&(!/^\d+(?:[.,]\d+)?$/.test(weight.trim())||w<0||w>1000)){toast('Tekrarı 1–200, kiloyu 0–1000 aralığında gir.',true);return}
    const wasDone=num(s.r)>0;s.w=weight.trim()?w:'';s.r=r;save(V.date);render();
    if(!wasDone){restStart(V.workoutRest||90);toast('Set kaydedildi; dinlenme başladı.',true)}else toast('Set güncellendi.',true);
  },
  liftyes(){getDay(V.date).lift={ex:[]};save(V.date);render();setTimeout(()=>{const el=document.getElementById('exnew');if(el)el.focus()},50)},
  liftrest(){getDay(V.date).lift={rest:true};save(V.date);render()},
  liftreset(){
    const L=liftOf(V.date);
    if(L&&(L.ex||[]).length&&!confirm('Bu günün antrenman kaydı silinsin mi?'))return;
    delete getDay(V.date).lift;save(V.date);render();
  },
  exadd(){
    const el=document.getElementById('exnew'),n=String(el&&el.value||'').trim().replace(/\s+/g,' ').slice(0,40);
    if(!n){toast('Hareket adını yaz.',true);return}
    const d=getDay(V.date);if(!d.lift||!Array.isArray(d.lift.ex))d.lift={ex:[]};
    if(d.lift.ex.some(e=>normEx(e.n)===normEx(n))){toast('Bu hareket bugün zaten ekli.',true);return}
    const known=liftHistory()[normEx(n)];
    // geçmişi varsa set sayısı ve kilo geçen seferden önceden dolar (tekrar boş: girilmeyen set kayda sayılmaz); yoksa 3 boş set
    const ls=known&&known.s[known.s.length-1],cnt=ls?Math.min(10,ls.sets.length):3,w0=ls?(Math.max(...ls.sets.map(x=>x.w))||''):'';
    d.lift.ex.push({n:known?known.name:n,s:Array.from({length:cnt},()=>({w:w0,r:''}))});if(V.workoutMode)V.workoutIndex=d.lift.ex.length-1;save(V.date);render();
    const i=d.lift.ex.length-1;
    setTimeout(()=>{const f=document.querySelector(`[data-i="${w0===''?'cw':'cr'}"][data-e="${i}"]`);if(f)f.focus()},50);
  },
  exdel(ds){
    const L=liftOf(V.date),e=L&&L.ex&&L.ex[+ds.e];if(!e)return;
    if((e.s||[]).some(x=>num(x.r)>0)&&!confirm(e.n+' hareketi silinsin mi?'))return;
    L.ex.splice(+ds.e,1);save(V.date);render();
  },
  setadd(ds){
    const L=liftOf(V.date),e=L&&L.ex&&L.ex[+ds.e];if(!e)return;
    const last=(e.s||[])[(e.s||[]).length-1];
    (e.s=e.s||[]).push({w:last?last.w:'',r:''});save(V.date);render();
    setTimeout(()=>{const f=document.querySelector(`[data-i="lr"][data-e="${ds.e}"][data-j="${e.s.length-1}"]`);if(f)f.focus()},50);
  },
  setdel(ds){
    const L=liftOf(V.date),e=L&&L.ex&&L.ex[+ds.e];if(!e||!e.s)return;
    e.s.splice(+ds.j,1);save(V.date);render();
  },
  copylast(ds){
    const L=liftOf(V.date),e=L&&L.ex&&L.ex[+ds.e];if(!e)return;
    const h=liftHistory()[normEx(e.n)],before=h?h.s.filter(q=>q.d<V.date):[],prev=before[before.length-1];
    if(!prev)return;
    e.s=prev.sets.map(x=>({w:x.w||'',r:x.r,...(x.f?{f:1}:{})}));delete e.d;save(V.date);render();
  },
  setfail(ds){const L=liftOf(V.date),e=L&&L.ex&&L.ex[+ds.e],s=e&&(e.s||[])[+ds.j];if(!s)return;if(s.f)delete s.f;else s.f=1;save(V.date);render()},
  liftdetail(ds){const L=liftOf(V.date),e=L&&L.ex&&L.ex[+ds.e];if(!e)return;e.d=1;save(V.date);render()},
  liftcompact(ds){const L=liftOf(V.date),e=L&&L.ex&&L.ex[+ds.e];if(!e)return;delete e.d;save(V.date);render()},
  liftsel(ds){V.liftSel=ds.k;render();const el=document.getElementById('liftdetail');if(el)el.scrollIntoView({block:'start'})},
  async liftcoach(){
    if(V.liftCoachBusy)return;V.liftCoachBusy=true;V.liftCoach='';render();
    try{
      const H=liftHistory(),rows=liftRows(H).slice(0,15),ad=planAdherence(),tr=trend(weightPts(28));
      const data={hedef:S.profile.goal,kilo_kg:num(S.profile.weight)||null,kilo_trendi_kg_hafta:tr?r1(tr.perWeek):null,
        program:planActive()?WD_ORDER.map(w=>{const p=(S.plan.days||{})[w];return p&&p.t==='train'?{gun:WD_NAME[w],tur:'antrenman',ad:p.name||'',hareketler:(p.ex||[]).map(e=>e.n+' '+(e.s||3)+' set'+(e.r?' x '+e.r+' tekrar':'')+(e.w?' @ '+e.w+' kg':''))}:{gun:WD_NAME[w],tur:'dinlenme'}}):'program girilmemiş',
        haftalik_karsilastirma:(()=>{const W=weekCompare(0);return {son7gun_vs_onceki7gun_ortalama_guc_degisimi_yuzde:W.avgS===null?null:r1(W.avgS),hacim_kg:[r0(W.cv),r0(W.pv)],hacim_degisimi_yuzde:W.chV===null?null:r1(W.chV),antrenman_gunu:[W.sessC,W.sessP],onceki_haftalar_guc_degisimi_yuzde:[1,2,3].map(k=>{const v=weekCompare(k).avgS;return v===null?null:r1(v)}),ortalama_calisma_kilosu_degisimi_yuzde:W.avgA===null?null:r1(W.avgA),en_yuksek_kilo_degisimi_yuzde:W.avgT===null?null:r1(W.avgT),hareketler:W.rows.map(r=>({ad:r.name,bu_hafta_en_iyi_set:r.c.best?setTxt(r.c.best):null,gecen_hafta_en_iyi_set:r.p.best?setTxt(r.p.best):null,bu_hafta_en_yuksek_kilo:r.c.topW||null,gecen_hafta_en_yuksek_kilo:r.p.topW||null,bu_hafta_ort_kilo:r.c.avgW?r1(r.c.avgW):null,gecen_hafta_ort_kilo:r.p.avgW?r1(r.p.avgW):null,tukenis_bu_hafta:r.c.fBest?setTxt(r.c.fBest):null,tukenis_gecen_hafta:r.p.fBest?setTxt(r.p.fBest):null,guc_degisimi_yuzde:r.chS===null?null:r1(r.chS),en_yuksek_kilo_degisimi_yuzde:r.chT===null?null:r1(r.chT),hacim_degisimi_yuzde:r.chV===null?null:r1(r.chV)}))}})(),
        program_hedefleri:planTargets().map(({e,last,st,notes})=>({ad:e.n,hedef:(e.s||3)+'x'+(e.r||'?')+(e.w?' @ '+e.w+' kg':''),son:last?last.d+': '+last.sets.map(setTxt).join(' '):null,durum:st,notlar:notes})),
        ...athleteObj(),
        program_uyumu_son4hafta:ad?ad.map(x=>({hafta_once:x.w,planli:x.planned,yapilan:x.done,atlanan:x.skipped,bos:x.missed,ekstra:x.extra})):null,
        haftalik_hacim_kg_eskiden_yeniye:weeklyVolume(8).map(x=>x.v),
        hareketler:rows.map(r=>({ad:r.name,birim:r.unit,son28gun_en_iyi:r1(r.cur),onceki28gun_en_iyi:r1(r.prv),degisim_yuzde:r.ch===null?null:r1(r.ch),rekor:r1(r.all),rekor_tarihi:r.prDay,antrenman_sayisi:r.n,duragan:r.plateau,son_5:r.x.s.slice(-5).map(q=>q.d+': '+q.sets.map(setTxt).join(' '))})),
        kardiyo:cardioObj()};
      V.liftCoach=await ask(`Sen deneyimli ve dürüst bir kuvvet ve kondisyon antrenörüsün. Aşağıdaki antrenman verilerini analiz et ve Türkçe yaz.\n\nVeri (JSON; birim "kg" ise değerler tahmini 1RM kg cinsindendir, Epley formülü; "tekrar" ise ağırlıksız harekette en iyi set tekrarıdır; haftalık hacim = kg × tekrar toplamı; setlerdeki 🔥 işareti tükenişe gidilen setti: tükeniş setleri güç ve zorluk için en güvenilir göstergedir, aynı kiloda tükeniş tekrarının artmasını güçlenme say; "kardiyo" alanı son 14 günün kardiyo seanslarıdır: mesafe hız × süre ile, tahmini_kcal MET/ACSM denklemiyle (eğim ve kilo dahil) hesaplanmış tahmindir, kesin ölçüm değildir ve günlük net kaloriye/Apple Sağlık aktif enerjisine DAHİL DEĞİLDİR; nabız verisi yoksa nabız üzerinden yorum yapma; kardiyo boşsa null):${JSON.stringify(data)}\n\nŞu başlıklarla yaz (başlıkları BÜYÜK HARFLE yaz): GENEL DURUM (güçleniyor mu, gerileyen ya da durağan hareket var mı), BU HAFTA GEÇEN HAFTAYA GÖRE (haftalik_karsilastirma: ortalama güç değişimi yüzdesi, hacim ve antrenman günü; hareketlerden en çok ilerleyen ve gerileyen; "%10 güçlendin" gibi net ve sayılı yaz), PROGRAM HEDEFLERİ (program_hedefleri: hedef kilo/tekrar/set tutuldu mu, aşıldı mı, altında kaldı mı; hedefi artırılacak hareketler), HAREKET HAREKET (en önemli 3-5 hareketin gelişimi ve somut sayılar), PROGRAM UYUMU (program varsa uyum ve neden önemli; yoksa program girmeyi öner), KARDİYO (yalnızca kardiyo verisi varsa: haftalık seans/süre/mesafe/tahmini kcal, haftada 150 dk hedefiyle karşılaştır, tür dağılımı, hız ve eğim; yoksa bu başlığı yazma), DURAĞANLIK VE RİSKLER (durağan hareketler için olası nedenler: hacim, dinlenme, kalori/protein, uyku), SONRAKİ 2 HAFTA İÇİN 4 NET ADIM. Veri azsa ya da karşılaştırma için yetersizse bunu açıkça söyle, uydurma; sayılara dayan. Markdown işaretleri kullanma, düz metin olsun, en fazla 500 kelime. Tıbbi teşhis koyma; ağrı ya da sakatlık belirtisi görürsen uzmana danışmasını söyle.`,{modelTier:'complex',cache:false},false);
    }catch(e){V.liftCoach=errMsg(e)}
    V.liftCoachBusy=false;render();
  },
  plantick(ds){
    const L=liftOf(V.date),e=L&&L.ex&&L.ex[+ds.e],t=e&&planTarget(V.date,e.n);
    if(!e||!t||!(t.r>0))return;
    (e.s||[]).forEach(x=>{if(x.r===''||x.r==null)x.r=t.r;if((x.w===''||x.w==null)&&t.w>0)x.w=t.w});
    save(V.date);render();
  },
  plantickall(){
    const L=liftOf(V.date);if(!L||!L.ex)return;
    L.ex.forEach(e=>{const t=planTarget(V.date,e.n);if(!t||!(t.r>0))return;(e.s||[]).forEach(x=>{if(x.r===''||x.r==null)x.r=t.r;if((x.w===''||x.w==null)&&t.w>0)x.w=t.w})});
    save(V.date);render();
  },
  liftplan(){getDay(V.date).lift={ex:planExercises(V.date)};save(V.date);render()},
  liftskip(){
    const L=liftOf(V.date);
    if(L&&liftHas(L)&&!L.skip&&!confirm('Bu günün girdiğin setleri silinip gün "atlandı" olarak işaretlensin mi?'))return;
    getDay(V.date).lift={skip:true};save(V.date);render();
  },
  /* program (Ayarlar → Program) */
  plankind(ds){
    const D=planDays(),p=D[ds.w]||(D[ds.w]={t:'rest',name:'',ex:[]});
    p.t=ds.t==='train'?'train':'rest';p.ex=p.ex||[];
    if(planActive()&&!S.plan.since)S.plan.since=TODAY;
    persist('plan');render();
  },
  planadd(ds){
    const el=document.getElementById('pnew'+ds.w),n=String(el&&el.value||'').trim().replace(/\s+/g,' ').slice(0,40);
    if(!n){toast('Hareket adını yaz.',true);return}
    const D=planDays(),p=D[ds.w]||(D[ds.w]={t:'train',name:'',ex:[]});p.ex=p.ex||[];
    if(p.ex.some(e=>normEx(e.n)===normEx(n))){toast('Bu hareket bu günde zaten var.',true);return}
    const known=liftHistory()[normEx(n)];
    const gv=id=>{const el=document.getElementById(id);return el?num(el.value):0};
    const ns=Math.round(gv('pns'+ds.w)),nr=Math.round(gv('pnr'+ds.w)),nk=gv('pnk'+ds.w);
    const ex={n:known?known.name:n,s:ns>=1&&ns<=10?ns:3};
    if(nr>=1&&nr<=100)ex.r=nr;
    if(nk>0&&nk<=1000)ex.w=nk;
    p.ex.push(ex);
    if(!S.plan.since)S.plan.since=TODAY;
    persist('plan');render();
    setTimeout(()=>{const f=document.getElementById('pnew'+ds.w);if(f)f.focus()},50);
  },
  plandel(ds){const p=planDays()[ds.w];if(!p||!p.ex)return;p.ex.splice(+ds.x,1);persist('plan');render()},
  planup(ds){const p=planDays()[ds.w],x=+ds.x;if(!p||!p.ex||x<1)return;[p.ex[x-1],p.ex[x]]=[p.ex[x],p.ex[x-1]];persist('plan');render()},
  wundo(){const d=getDay(V.date);if(d.water&&d.water.length){d.water.pop();save(V.date);render()}},
  /* programı değiştir */
  swapopen(){V.swapOpen=!V.swapOpen;render()},
  swapday(ds){
    const d=V.date,x=ds.d;if(!x||x===d||!weekDates(d).includes(x))return;
    if(!S.plan)S.plan={days:{}};const o=S.plan.over=S.plan.over||{},wd=planWd(d),wx=planWd(x);
    o[d]=wx;o[x]=wd; // iki gün birbirinin programını alır
    [d,x].forEach(k=>{if(o[k]===parseD(k).getDay())delete o[k]}); // kendi gününe dönmüşse kaydı sil
    Object.keys(o).forEach(k=>{if(k<addDays(TODAY,-90))delete o[k]});
    persist('plan');syncLiftToPlan(d);syncLiftToPlan(x);V.swapOpen=false;
    toast(`${WD_NAME[parseD(d).getDay()]} ile ${WD_NAME[parseD(x).getDay()]} günlerinin programı bu hafta için yer değiştirdi.`,true);render();
  },
  swapreset(){
    const o=S.plan&&S.plan.over;if(!o)return;
    weekDates(V.date).forEach(k=>delete o[k]);
    persist('plan');weekDates(V.date).forEach(syncLiftToPlan);V.swapOpen=false;render();
  },
  /* ürün arama */
  fsopen(){V.fs.open=!V.fs.open;V.fs.err='';render();if(V.fs.open)setTimeout(()=>{const f=document.getElementById('fsq');if(f)f.focus();fsRun()},50)},
  fsremote(){return fsRun(true)},
  fspick(ds){
    const r=V.fs.res&&V.fs.res[+ds.ix];if(!r)return;
    const item=toPreviewFood({name:(r.brand?r.brand+' ':'')+r.name,qty:r.servingG?`1 porsiyon (${r0(r.servingG)} g)`:'100 g',g:r.servingG||100,
      conf:'orta',profile:r.profile,note:r.src==='off'?'Open Food Facts topluluk verisi. Değerleri paketteki etiketle karşılaştır.':'İlk porsiyon 100 g olarak gösteriliyor. Yediğin miktarı gir.'});
    V.preview=[...(V.preview||[]),item];V.pnotes=V.pnotes||[];render();
    setTimeout(()=>{const l=document.querySelectorAll('.pv'),pv=l[l.length-1];if(pv)pv.scrollIntoView({block:'center'})},60);
  },
  /* sporcu takibi */
  chk(ds){const d=getDay(V.date);d.chk=d.chk||{};if(+d.chk[ds.k]===+ds.v)delete d.chk[ds.k];else d.chk[ds.k]=+ds.v;if(!Object.keys(d.chk).length)delete d.chk;V.chkOpen=true;save(V.date);render()},
  chkopen(){V.chkOpen=!V.chkOpen;render()},
  cardioadd(){
    const val=id=>String((document.getElementById(id)||{}).value||'').trim();
    const t=(document.getElementById('cdt')||{}).value||'Diğer',min=Math.round(num(val('cdm')));
    if(!(min>=1&&min<=600)){toast('Süreyi dakika olarak yaz (1–600).',true);return}
    const fk=(window.ATH?ATH.cardioFields(t):[]).map(f=>f.k),uses=k=>fk.includes(k);
    const rawS=uses('speed')?val('cds'):'',rawI=uses('incline')?val('cdi'):'';
    const sp=num(rawS),inc=num(rawI);
    if(rawS!==''&&!(sp>0&&sp<=80)){toast('Hızı km/sa olarak yaz (0–80).',true);return}
    if(rawI!==''&&!(inc>=0&&inc<=40)){toast('Eğimi % olarak yaz (0–40).',true);return}
    // Mesafe ve kalori kullanıcıdan istenmez: hız × süre ile mesafe, MET/ACSM ile tahmini kalori hesaplanır.
    const est=window.ATH?ATH.cardioEstimate({t,min,speed:rawS!==''?sp:0,incline:rawI!==''?inc:0,weight:cardioWeight()}):{km:0,kcal:0};
    const e={t,min};
    if(rawS!=='')e.speed=r1(sp);
    if(rawI!=='')e.incline=r1(inc);
    if(est.km>0)e.km=est.km;
    if(est.kcal>0)e.kcal=est.kcal;
    const d=getDay(V.date);(d.cardio=d.cardio||[]).push(e);save(V.date);render();
  },
  cardiodel(ds){const d=getDay(V.date);if(d.cardio){d.cardio.splice(+ds.ix,1);if(!d.cardio.length)delete d.cardio;save(V.date);render()}},
  measopen(){V.measOpen=true;render();setTimeout(()=>{const f=document.getElementById('msbel');if(f)f.focus()},50)},
  measgo(){V.tab='today';V.date=TODAY;V.preview=null;V.measOpen=true;window.scrollTo(0,0);render()},
  rest(ds){restStart(Math.max(10,Math.min(900,+ds.s||90)))},
  restgo(){
    const sec=window.ATH&&ATH.parseRest((document.getElementById('restc')||{}).value);
    if(!sec){toast('Süreyi şöyle yaz: 75 sn, 1:30 ya da 2 dk (10 sn – 15 dk).',true);return}
    if(![60,90,120,180].includes(sec)){S.prefs.restLast=sec;persist('core')}
    restStart(sec);
  },
  restalarm(){S.prefs.restAlarm=!restAlarmOn();persist('core');render()},
  restadd(){restEnd=Math.max(Date.now(),restEnd)+30000;if(!restT)restT=setInterval(restPaint,500);restPaint();pushRest(Math.ceil((restEnd-Date.now())/1000))},
  reststop(){alarmStop();restDoneAt=0;restEnd=0;clearInterval(restT);restT=null;restPaint();pushRest(0)},
  injadd(){
    const a=(document.getElementById('injarea')||{}).value||'Diğer',n=String((document.getElementById('injnote')||{}).value||'').trim().slice(0,80);
    if(!S.plan)S.plan={days:{}};(S.plan.inj=S.plan.inj||[]).unshift({id:'i'+Date.now(),area:a,note:n,since:TODAY,on:true});persist('plan');render();
  },
  injtog(ds){const x=((S.plan||{}).inj||[]).find(q=>q.id===ds.id);if(x){x.on=!x.on;if(x.on)delete x.end;else x.end=TODAY;persist('plan');render()}},
  injdel(ds){if(S.plan&&S.plan.inj){S.plan.inj=S.plan.inj.filter(q=>q.id!==ds.id);persist('plan');render()}},
  async remperm(){
    if(!window.Notification){toast('Bu tarayıcı bildirim göstermiyor; hatırlatmalar uygulama içinde görünür.',true);return}
    try{const p=await Notification.requestPermission();toast(p==='granted'?'Bildirimlere izin verildi.':'Bildirim izni verilmedi; hatırlatmalar yalnızca uygulama içinde görünür.',true)}catch(e){toast(errMsg(e))}
    render();
  },
  /* bildirim sunucusu */
  async pushon(){
    if(PUSH.busy)return;
    if(!pushOk()){PUSH.msg=location.protocol!=='https:'&&location.hostname!=='localhost'?'Anlık bildirim yalnızca https adresinde çalışır.':'Bu tarayıcı anlık bildirimi desteklemiyor. iPhone\'da önce uygulamayı ana ekrana ekle (Paylaş → Ana Ekrana Ekle, iOS 16.4+) ve oradan aç.';render();return}
    PUSH.busy=true;PUSH.msg='';render();
    try{
      if(await Notification.requestPermission()!=='granted')throw {message:'Bildirim izni verilmedi. Tarayıcı/telefon ayarlarından bu site için bildirimlere izin ver.'};
      const reg=await navigator.serviceWorker.ready,{key}=await api('/push/key'),kb=b64uBytes(key);
      let sub=await reg.pushManager.getSubscription();
      if(sub&&!sameBytes(sub.options&&sub.options.applicationServerKey,kb)){await sub.unsubscribe();sub=null} // sunucu anahtarı değişmişse yeniden abone ol
      if(!sub)sub=await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:kb});
      await pushRegister(sub);PUSH.on=true;PUSH.msg='Bildirim sunucusu açık: uygulama kapalıyken de hatırlatma gelir.';
    }catch(e){PUSH.msg=errMsg(e)}
    PUSH.busy=false;render();
  },
  async pushoff(){
    try{const reg=await navigator.serviceWorker.ready,sub=await reg.pushManager.getSubscription();if(sub){try{await api('/push/unsubscribe',{method:'POST',body:{endpoint:sub.endpoint}})}catch(e){}await sub.unsubscribe()}}catch(e){}
    PUSH.on=false;PUSH.ep='';PUSH.msg='Bildirim sunucusu bu cihazda kapatıldı.';render();
  },
  async pushtest(){
    PUSH.msg='Gönderiliyor… (en çok 15 sn sürer)';render();
    try{
      const r=await api('/push/test',{method:'POST',body:{}}),mine=PUSH.ep?new URL(PUSH.ep).host:'';
      const lines=(r.results||[]).map((f,i)=>`${(r.results.length>1?(f.host===mine?'Bu cihaz':'Diğer cihaz')+': ':'')}${f.host||'push servisi'} → ${f.ok?'kabul etti':'REDDETTİ'} (HTTP ${f.status||'yanıt yok'})${f.detail?' — '+f.detail:''}`);
      PUSH.msg=(r.ok?'Deneme bildirimi push servisine ulaştı. Birkaç saniye içinde gelmeli; gelmezse “Durum kontrolü”ne bas ve sonucu bana ilet.':'Gönderilemedi. Bu mesajı bana ilet.')+'\n'+lines.join('\n');
    }catch(e){PUSH.msg='Hata: '+errMsg(e)+(e&&e.status?' (HTTP '+e.status+')':'')+'. Bu mesajı bana ilet.'}
    toast(PUSH.msg.split('\n')[0],true);render();
  },
  // bildirim zincirinin her halkasını tek ekranda gösterir: izin, servis çalışanı, abonelik, sunucu kaydı, sürümler
  async pushcheck(){
    PUSH.msg='Kontrol ediliyor…';render();
    const L=[];
    try{
      L.push('Bildirim izni: '+(window.Notification?Notification.permission:'desteklenmiyor'));
      L.push('Anlık bildirim (PushManager): '+(window.PushManager?'var':'YOK'));
      const reg=navigator.serviceWorker&&await Promise.race([navigator.serviceWorker.ready,new Promise(r=>setTimeout(()=>r(null),4000))]);
      L.push('Servis çalışanı: '+(reg?((reg.active&&reg.active.state)||'etkin değil')+' · kapsam '+String(reg.scope||'/').replace(location.origin,''):'HAZIR DEĞİL (4 sn beklendi)'));
      const sub=reg&&await reg.pushManager.getSubscription();
      L.push('Bu cihazın aboneliği: '+(sub?new URL(sub.endpoint).host:'YOK'));
      try{const k=await api('/push/key');L.push('Sunucuda kayıtlı cihaz: '+k.devices+(sub&&k.devices===0?' (abonelik var ama sunucuya kaydedilmemiş!)':''))}catch(e){L.push('Sunucuya ulaşılamadı: '+errMsg(e))}
      try{const t=await (await fetch('/sw.js',{cache:'no-store'})).text(),v=(/sh-shell-(v\d+)/.exec(t)||[])[1],ks=(window.caches&&await caches.keys())||[];L.push('Servis çalışanı sürümü: '+(v||'?')+' · önbellek: '+(ks.join(', ')||'yok'))}catch(e){}
      L.push('Uygulama sürümü: '+(((window.CHANGELOG||[]).slice(-1)[0]||{}).v||'?')+' · https: '+(location.protocol==='https:'?'evet':'HAYIR'));
      L.push('Sayfa: '+(PUSH.on?'bildirim sunucusu AÇIK':'bildirim sunucusu KAPALI'));
    }catch(e){L.push('Kontrol hatası: '+errMsg(e))}
    PUSH.msg=L.join('\n');render();
  },
  remtest(){notify('🔔 Deneme bildirimi','Hatırlatmalar böyle görünecek.')},
  csv(ds){const r=csvRows(ds.t);dlFile('spor-hocam-'+({food:'yemekler',lift:'antrenman',cardio:'kardiyo'}[ds.t]||'gunluk')+'-'+TODAY+'.csv',ATH.toCsv(r.h,r.rows))},
  async photoadd(f,pose){
    try{
      const b=await shrink(f),rec={id:'p'+Date.now()+Math.random().toString(36).slice(2,6),d:TODAY,pose,t:Date.now(),blob:b};
      await phTx('readwrite',s=>s.put(rec));await photosLoad();
      V.photos.unshift({...rec,url:URL.createObjectURL(b)});V.photos.sort((a,b2)=>a.d<b2.d?1:a.d>b2.d?-1:b2.t-a.t);render();
    }catch(e){V.photoErr=errMsg(e);render()}
  },
  async photodel(ds){
    if(!confirm('Bu fotoğraf silinsin mi?'))return;
    try{await phTx('readwrite',s=>s.delete(ds.id));const x=(V.photos||[]).find(q=>q.id===ds.id);if(x){try{URL.revokeObjectURL(x.url)}catch(e){}}V.photos=(V.photos||[]).filter(q=>q.id!==ds.id);render()}catch(e){V.photoErr=errMsg(e);render()}
  },
  /* takviye */
  stk(ds){
    const d=getDay(V.date),s=S.supps.find(x=>x.id===ds.id);if(!s)return;
    d.sup=d.sup||{};const cur=d.sup[ds.id];
    if(ds.op==='inc'){if(cur)cur.c++;else d.sup[ds.id]={name:s.name,c:1,n:clone(s.n||{}),other:clone(s.other||[])}}
    else if(cur){cur.c--;if(cur.c<=0)delete d.sup[ds.id]}
    save(V.date);render();
  },
  async sparse(){
    const txt=V.stext.trim(),imgs=V.simgs.map(x=>x.blob);
    if((!txt&&!imgs.length)||V.sbusy)return;
    V.sbusy=true;V.serr='';V.busyMsg='Hesaplanıyor…';render();
    try{
      const opts={modelTier:'default'};if(imgs.length)opts.images=imgs;
      const r=await askJson(suppPrompt(txt,imgs.length),opts);
      let items=(r.items||[]).filter(i=>i&&i.name),notes=[];
      if(!items.length)throw {message:'Takviyeyi anlayamadım, adını ve dozunu biraz daha açık yaz.'};
      if(S.prefs.precise&&!imgs.length&&txt){
        V.busyMsg='Doğrulanıyor (2/2)…';render();
        try{
          const r2=await askJson(suppAudit(txt,items),{modelTier:'default'});
          const it2=(r2.items||[]).filter(i=>i&&i.name);
          if(it2.length){items=it2;notes=Array.isArray(r2.changes)?r2.changes.map(String):[]}
        }catch(e){notes=['Doğrulama adımı tamamlanamadı; ilk hesap gösteriliyor.']}
      }
      V.spreview=items.map(toPreviewSupp);V.snotes=notes;
    }catch(e){V.serr=errMsg(e)}
    V.sbusy=false;render();
  },
  spdel(ds){V.spreview.splice(+ds.ix,1);if(!V.spreview.length)V.spreview=null;render()},
  spcancel(){V.spreview=null;V.snotes=[];render()},
  spadd(){
    V.spreview.forEach((s,i)=>S.supps.push({id:'s'+Date.now()+i,name:s.name,dose:s.dose,conf:s.conf,basis:s.basis,note:s.note,n:s.n,other:s.other}));
    V.spreview=null;V.snotes=[];V.stext='';V.simgs.forEach(x=>{try{URL.revokeObjectURL(x.url)}catch(e){}});V.simgs=[];persist('core');render();
  },
  sedit(ds){V.sedit=V.sedit===ds.id?null:ds.id;render()},
  sdel(ds){if(!confirm('Takviye listeden silinsin mi? Geçmiş günlerdeki kayıtların korunur.'))return;S.supps=S.supps.filter(s=>s.id!==ds.id);persist('core');render()},
  soadd(ds){const s=S.supps.find(x=>x.id===ds.id);if(!s)return;(s.other=s.other||[]).push({n:'',v:'',u:'mg'});persist('core');render()},
  sodel(ds){const s=S.supps.find(x=>x.id===ds.id);if(!s||!s.other)return;s.other.splice(+ds.ix,1);persist('core');render()},
  /* koç */
  async coach(){
    if(V.coachBusy)return;V.coachBusy=true;V.coach='';render();
    const g=S.goals,days=[];
    for(let i=13;i>=0;i--){
      const d=addDays(TODAY,-i),dd=getDayRO(d);
      if((dd.meals||[]).length||dd.weight||waterSum(d)||dd.lift||dd.chk||dd.cardio||dd.meas){const o={tarih:d,kilo:dd.weight||null,su_ml:waterSum(d),takviyeler:Object.values(dd.sup||{}).map(s=>s.name+' x'+s.c)};if(burnOf(d))o.yakilan_aktif_kcal=r0(burnOf(d));if(SL[d]){o.uyku_saat=r1(SL[d].asleep/60);if(SL[d].stages)o.derin_uyku_dk=SL[d].deep}if(dd.lift)o.antrenman=dd.lift.rest?'dinlenme':(dd.lift.ex||[]).map(e=>e.n+': '+(e.s||[]).filter(x=>num(x.r)>0).map(x=>(num(x.w)||'BW')+'x'+num(x.r)+(x.f?'(tükeniş)':'')).join(', '));{const rdy=readyOf(d);if(rdy)o.hazir_olus_0_100=rdy.score;if(dd.chk)o.sabah_kontrolu_1_5=dd.chk;if(dd.cardio){o.kardiyo=dd.cardio.map(x=>x.t+' '+x.min+' dk'+(x.km?' '+x.km+' km':'')+(x.speed?' hız '+x.speed+' km/sa':'')+(x.incline?' eğim %'+x.incline:'')+(x.hr?' nabız '+x.hr:'')+(x.kcal?' ≈'+x.kcal+' kcal':''));const ck=dd.cardio.reduce((a,x)=>a+num(x.kcal),0);if(ck)o.kardiyo_tahmini_kcal=ck}if(dd.meas)o.vucut_olculeri=dd.meas}const details=nutritionDetails(dd,S.profile);NK.forEach(k=>{const value=details.coverage[k].amount;if(value!==null)o[k]=value});o.kısmi=NK.filter(k=>details.coverage[k].partial||details.coverage[k].trace);o.takviyeden=Object.fromEntries(NK.flatMap(k=>details.fromSupplements[k].amount>0?[[k,details.fromSupplements[k].amount]]:[]));days.push(o)}
    }
    const snap=statsSnapshot();
    try{
      V.coach=await ask(`Sen samimi ama dürüst, bilimsel bilgisi güçlü bir beslenme koçusun. Aşağıdaki son 14 günlük verileri analiz et ve Türkçe yaz.\n\nProfil: ${JSON.stringify(S.profile)}\nGünlük hedefler: ${JSON.stringify(g)} (yakilan_aktif_kcal varsa o gün Apple Sağlık/elle girilen aktif enerjidir; kalori hedefi yenenden bu miktar düşülerek, yani net kaloriyle karşılaştırılır; uyku_saat varsa o günün sabahı uyanılan gecenin uyku süresidir)\nBesin referans değerleri: ${JSON.stringify(intakeReferences(S.profile))}\nGünlük kayıtlar (besin değerleri yiyecek + takviye toplamıdır; anahtarlar ve birimler: ${KEYDOC}; yazılmayan anahtar bilinmiyor demektir. Belirtilen değerler yalnızca bilinen katkıların toplamı olabilir; "takviyeden" alanı sadece takviyelerin katkısı; "antrenman" alanı o günkü ağırlık antrenmanıdır, hareket: kilo x tekrar biçiminde, BW = vücut ağırlığı, "dinlenme" = dinlenme günü; "kardiyo" alanı kardiyo seanslarıdır ve içindeki ≈ kcal tahmini kardiyo enerjisidir, günlük kalori hedefine/net kaloriye DAHİL DEĞİLDİR, Apple Sağlık aktif enerjisiyle çakışmasın diye ayrıca hesaplanmıştır): ${JSON.stringify(days)}\nKilo trendi (kg/hafta, son 28 gün): ${snap.tr?r1(snap.tr.perWeek):'yok'}. Tahmini gerçek günlük harcama: ${snap.real?r0(snap.real):'hesaplanamadı'}. Su hedefi: ${waterGoal()} ml.\nSporcu bilgileri: ${JSON.stringify(athleteObj())} (rir = sette bırakılan tekrar; hazir_olus 0-100 öznel sabah kontrolü ve uykudan; sakatlık varsa önerilerini ona göre sınırla).\n\nŞu başlıklarla yaz: BESLENME (kalori, protein ve makro uyumu; yağ kalitesi, lif, şeker, sodyum), VİTAMİN VE MİNERALLER (takviyeler dahil hangi kayıtlı ortalamalar referansa yakın, verisi eksik olanları belirt. Referansın üzerinde kalmak UL aşımı değildir. Tek günlük ya da kısmi kayıttan eksiklik veya takviye gereksinimi çıkarma), SU VE KİLO (su alışkanlığı, kilo trendi ve kalori açığı hedefle uyumlu mu, sürdürülebilir mi), ANTRENMAN VE KARDİYO (yalnızca antrenman/kardiyo verisi varsa: hangi hareketlerde güçlendiği, hangilerinin durağan kaldığı, set/tekrar dengesi; kardiyoda süre, mesafe, eğim, hız ve tahmini kcal'i yorumla, kardiyo kalorisinin günlük net kaloriye dahil olmadığını hatırlat; yoksa bu başlığı yazma), ÖNÜMÜZDEKİ HAFTA İÇİN 4 NET ADIM. Veri azsa ya da eksikse bunu açıkça söyle, uydurma; sayılara dayan. Referans, etiket ve tahmin kayıtlarının beraber bulunabileceğini hesaba kat. kısmi listesindeki besinlerin kayıt kapsamı yetersiz olabilir. Markdown işaretleri kullanma, başlıkları BÜYÜK HARFLE yaz, düz metin olsun, en fazla 320 kelime. Tıbbi teşhis koyma; takviye dozu üst sınıra yakınsa ya da olağandışı bir durum görürsen doktor/eczacıya danışmasını söyle.`,{modelTier:'complex',cache:false},false);
    }catch(e){V.coach=(V.coach?V.coach+'\n\n':'')+errMsg(e)}
    V.coachBusy=false;render();
  },
  /* yedek */
  async backup(){
    try{
      const blob=new Blob([JSON.stringify(S)],{type:'application/json'}),a=document.createElement('a');
      a.href=URL.createObjectURL(blob);a.download='spor-hocam-yedek-'+TODAY+'.json';
      document.body.appendChild(a);a.click();a.remove();
      setTimeout(()=>URL.revokeObjectURL(a.href),3000);
    }catch(e){alert(errMsg(e))}
  }
};
Object.assign(A,{
  async sub(ds){
    V.st=ds.s;V.smsg=null;V.newCode=null;V.syncKey=null;window.scrollTo(0,0);render();
    if(ds.s==='health'){await loadBurn();render()}
    if(ds.s==='admin'&&!V.adm.data)await admLoad();
    if(ds.s==='data'){try{V.accessLog=(await api('/account/access-log')).log}catch(e){V.accessLog=null}render()}
  },
  am(ds){V.am=ds.m;V.aerr='';render()},
  pwtog(ds){const el=document.getElementById(ds.t);if(el)el.type=el.type==='password'?'text':'password'},
  async copycode(){
    const el=document.getElementById('rc');
    try{await navigator.clipboard.writeText(el?el.textContent:'');toast('Kod kopyalandı.')}catch(e){toast('Kopyalanamadı; kodu elle not al.')}
  },
  async codego(){
    const p=V.pending;if(!p)return;
    if(p.next==='enter'){await enterApp(p.user)}
    else{V.am='login';V.pending=null}
    render();
  },
  codeok(){V.newCode=null;render()},
  async logout(){await leaveApp();render()},
  async retryboot(){await boot()},
  pullhealth(){
    if(!HS.enabled){toast('Önce Ayarlar → Sağlık bölümünden bağlantıyı kur.',true);return}
    if(!isIOS())return burnRefresh().then(ok=>{
      healthMessage=ok?(burnOf(TODAY)?`Bugün için kayıtlı aktif enerji ${r0(burnOf(TODAY))} kcal.`:'Bugün için aktif enerji kaydı yok.'):
        'Sağlık kayıtları sunucudan okunamadı.';
      render();
    });
    if(healthPull)return burnRefresh();
    healthMessage='';
    setHealthPull({started:Date.now(),last:HS.last,receipt:HS.receipt?.at});
    render();
    healthRetry=setTimeout(burnRefresh,2000);
    const name=encodeURIComponent(SC_NAME);
    if(matchMedia('(display-mode: standalone)').matches||navigator.standalone){
      location.href='shortcuts://run-shortcut?name='+name;
      return;
    }
    const back=kind=>encodeURIComponent(location.origin+'/?health-return='+kind);
    location.href=`shortcuts://x-callback-url/run-shortcut?name=${name}&x-success=${back('success')}&x-cancel=${back('cancel')}&x-error=${back('error')}`;
  },
  burnedit(){V.burnEdit=!V.burnEdit;render()},
  async burndel(){
    try{const r=await api('/burn',{method:'POST',body:{date:V.date,kcal:null}});HB=r.days||{};V.burnEdit=false}catch(e){toast(errMsg(e))}
    render();
  },
  async synckey(){
    if(HS.enabled&&!confirm('Yeni anahtar üretilince eski anahtar çalışmaz; kısayolundaki anahtarı güncellemen gerekir. Devam edilsin mi?'))return;
    try{const r=await api('/sync-key',{method:'POST',body:{}});V.syncKey=r.key;HS.enabled=true;V.smsg=null}catch(e){V.smsg={ok:false,t:errMsg(e)}}
    render();
  },
  synckeyok(){V.syncKey=null;render()},
  async syncoff(){
    if(!confirm('Apple Sağlık bağlantısı kapatılsın mı? Kısayolun veri gönderemez. Mevcut kayıtların silinmez.'))return;
    try{await api('/sync-key/revoke',{method:'POST',body:{}});HS.enabled=false;V.syncKey=null;V.smsg=null}catch(e){V.smsg={ok:false,t:errMsg(e)}}
    render();
  },
  async copyurl(){try{await navigator.clipboard.writeText(location.origin+'/api/health-sync');toast('Adres kopyalandı.',true)}catch(e){toast('Kopyalanamadı; adresi elle yaz.')}},
  theme(ds){S.prefs.theme=ds.v;applyTheme();persist('core');render()},
  ulw(){S.prefs.ulWarn=S.prefs.ulWarn===false;persist('core');render()}
});

async function admOpenUser(id,keepTab){
  V.adm.uid=id;V.adm.ud=null;if(!keepTab){V.adm.uTab='day';V.adm.date=addDays(TODAY,-1)}V.adm.temp=null;V.smsg=null;render();
  try{
    const r=await api('/admin/users/'+id+'/data');
    AV=parseDocs(r.docs);V.adm.ud=r.user;
  }catch(e){V.smsg={ok:false,t:errMsg(e)};V.adm.ud={username:'—'};AV=parseDocs([])}
  render();
}
Object.assign(A,{
  async admsub(ds){
    V.adm.sub=ds.s;V.adm.uid=null;V.smsg=null;V.adm.newInvite=null;
    if(ds.s==='log'){V.adm.log=null;render();try{V.adm.log=(await api('/admin/log')).log}catch(e){V.smsg={ok:false,t:errMsg(e)}}}
    else if(ds.s!=='users')await admLoadQuiet();
    render();
  },
  admuser(ds){return admOpenUser(ds.id)},
  admback(){V.adm.uid=null;V.adm.ud=null;AV=null;V.smsg=null;V.adm.temp=null;admLoadQuiet().then(render);render()},
  admutab(ds){V.adm.uTab=ds.t;V.smsg=null;render()},
  admday(ds){const n=addDays(V.adm.date,+ds.n);if(n>TODAY)return;V.adm.date=n;render()},
  admpick(ds){V.adm.date=ds.d;window.scrollTo(0,0);render()},
  admtempok(){V.adm.temp=null;V.adm.newInvite=null;render()},
  async admcopyinv(ds){try{await navigator.clipboard.writeText(ds.code);toast('Kod kopyalandı.')}catch(e){toast('Kopyalanamadı; kodu elle not al.')}},
  async admiv(ds){
    try{
      if(ds.op==='delete'&&!confirm('Davet kodu silinsin mi?'))return;
      await api('/admin/invites/'+ds.id+'/'+ds.op,{method:'POST',body:{}});V.adm.data=await api('/admin/overview');V.smsg=null;
    }catch(e){V.smsg={ok:false,t:errMsg(e)}}
    render();
  }
});
async function admLoadQuiet(){try{V.adm.data=await api('/admin/overview')}catch(e){}}
function importFile(file){
  const fr=new FileReader();
  fr.onload=()=>{
    try{
      const o=JSON.parse(fr.result);
      if(!o||typeof o!=='object'||(!o.months&&!o.profile))throw 0;
      if(!confirm('Yedekteki veriler mevcut verilerinin üzerine yazılacak. Devam edilsin mi?'))return;
      S.months={};applyData(o);
      persist('core');Object.keys(S.months).forEach(k=>persist(k));if(Object.keys((S.plan||{}).days||{}).length||((S.plan||{}).inj||[]).length)persist('plan');
      flush();render();
    }catch(e){alert('Bu dosya geçerli bir Spor Hocam yedeği değil.')}
  };
  fr.readAsText(file);
}
document.addEventListener('click',e=>{
  const pd=e.target.closest&&e.target.closest('[data-i="pickdate"],[data-i="admdate"]');
  if(pd){try{pd.showPicker&&pd.showPicker()}catch(x){}return}
  const b=e.target.closest('[data-a]');
  if(b&&!b.disabled&&A[b.dataset.a]){
    try{const r=A[b.dataset.a](b.dataset);if(r&&r.catch)r.catch(x=>toast(x&&x.message||String(x)))}
    catch(x){console.error(x);toast(x&&x.message||String(x))}
  }
});
document.addEventListener('keydown',e=>{
  if(e.key==='Escape'&&V.chat&&V.chat.open){V.chat.open=false;render();return}  if(e.key==='Enter'&&e.target&&e.target.dataset&&e.target.dataset.i==='exnew'){e.preventDefault();A.exadd();return}
  if(e.key==='Enter'&&!e.shiftKey&&e.target&&e.target.dataset&&e.target.dataset.i==='chat'){e.preventDefault();A.chatsend();return}
  if(e.key==='Enter'&&e.target&&e.target.dataset&&e.target.dataset.i==='restc'){e.preventDefault();A.restgo();return}
  if(e.key==='Enter'&&e.target&&e.target.dataset&&e.target.dataset.i==='pnew'){e.preventDefault();A.planadd(e.target.dataset);return}
  if(e.key==='Enter'&&e.target&&e.target.dataset&&e.target.dataset.i==='bc'){e.preventDefault();A.bcsearch();return}
  if((e.key==='Enter'||e.key===' ')&&e.target.matches&&e.target.matches('.hrow, .csess')){e.preventDefault();(A[e.target.dataset.a]||A.open)(e.target.dataset)}});
// Sohbet alanına panodan fotoğraf yapıştırma (masaüstü)
document.addEventListener('paste',e=>{
  if(!V.chat||V.tab!=='chat'||V.chat.busy||!e.target||e.target.dataset.i!=='chat')return;
  const files=Array.from((e.clipboardData&&e.clipboardData.files)||[]).filter(f=>/^image\//.test(f.type));
  if(!files.length)return;
  e.preventDefault();chatAddImgs(files);
});
function jump(v){if(!v||v>TODAY||v===V.date&&V.tab==='today')return;V.date=v;V.workoutIndex=0;V.tab='today';V.preview=null;V.edit=null;V.undo=null;window.scrollTo(0,0);render()}
// hedef kilo/tarih değişince kalori hedefini ona göre yeniden hesapla (elle değiştirdiysen dokunmaz)
function onTargetChange(){
  const p=S.profile;
  if(!num(p.weight)||!num(p.height)||!num(p.age)){render();return}
  if(S.goals.kcal&&S.goals.auto===false){render();toast('Hedefin kaydedildi. Kalori hedefini elle değiştirdiğin için dokunmadım; hedef kiloya göre yenilemek için “Hedeflerimi hesapla”ya bas.',true);return}
  calcGoals();render();toast('Günlük hedeflerin hedef kiloya göre güncellendi: '+S.goals.kcal+' kcal.',true);
}
document.addEventListener('change',e=>{
  const t=e.target,k=t.dataset&&t.dataset.i;if(!k)return;
  if(k==='pickdate'||k==='hdate')jump(t.value);
  else if(k==='prof'&&(t.dataset.k==='tw'||t.dataset.k==='td'))onTargetChange();
  else if(k==='meas'&&t.dataset.k==='yag'){
    const value=t.value.trim(),v=num(value);
    if(value&&!(v>0&&v<=70)){toast('Yağ oranını %0 ile %70 arasında gir.',true);return}
    toast('Ölçüm kaydedildi; kalori hedefin değişmedi. Yenilemek için Hedeflerimi hesapla düğmesini kullan.',true);
  }
  else if(k==='admdate'){if(t.value&&t.value<=TODAY){V.adm.date=t.value;render()}}
  else if(k==='import'&&t.files&&t.files[0]){importFile(t.files[0]);t.value=''}
  else if(k==='fimg'||k==='simg'){const files=Array.from(t.files||[]),kd=(t.dataset&&t.dataset.kind)||'label';t.value='';addImgs(k==='fimg'?'fimgs':'simgs',files,kd)}
  else if(k==='chatimg'){const files=Array.from(t.files||[]);t.value='';chatAddImgs(files)}
  else if(k==='dietcheckdate'&&t instanceof HTMLInputElement&&t.value&&t.validity.valid){
    V.diet.checkDraft=null;
    V.diet.foodDraft=null;
    dietRefresh(t.value);
  }
  else if(k==='pphoto'&&t.files&&t.files[0]){const f=t.files[0],pose=t.dataset.pose;t.value='';A.photoadd(f,pose)}
  else if(k==='bcfile'){const f=(t.files||[])[0];t.value='';if(f)A.bcfromfile(f)}
  else if(k==='saddf'&&t.value){const id=t.dataset.id;(V.sf[id]=V.sf[id]||[]).push(t.value);render()}
});
document.addEventListener('input',e=>{
  const field=e.target;
  if(field instanceof HTMLInputElement||field instanceof HTMLSelectElement){
    const form=field.form;
    if(form?.dataset.f==='dietwizard'){
      if(field.name==='training'){
        const options=form.querySelector('[data-diet-training]');
        if(options instanceof HTMLFieldSetElement)options.hidden=options.disabled=field.value==='0';
      }
      dietRead(new FormData(form));
    }
    if(form?.dataset.f==='dietcheck')V.diet.checkDraft=dietCheckFields(new FormData(form));
    if(form?.dataset.f==='dietsearch')V.diet.foodQuery=field.value;
    if(form?.dataset.f==='dietfood'&&V.diet.foodDraft){
      Object.assign(V.diet.foodDraft,Object.fromEntries(new FormData(form)));
      const preview=form.querySelector('[data-diet-food-preview]');
      if(preview)preview.textContent=dietFoodPreview(V.diet.foodDraft);
    }
  }
  const t=e.target,k=t.dataset&&t.dataset.i;if(!k)return;const ds=t.dataset;
  if(k==='food')V.food=t.value;
  else if(k==='chat'){V.chat.draft=t.value;t.style.height='auto';t.style.height=Math.min(120,Math.max(46,t.scrollHeight))+'px'}
  else if(k==='mealtype')V.mealType=t.value;
  else if(k==='workoutrest'){const v=+t.value;if([60,90,120,180].includes(v))V.workoutRest=v}
  else if(k==='cdt'){V.cdType=t.value;const keys=(window.ATH?ATH.cardioFields(t.value):[]).map(f=>f.k);document.querySelectorAll('#cdextra [data-cdf]').forEach(el=>{el.hidden=!keys.includes(el.dataset.cdf)});cdPreview()}
  else if(k==='cdcalc')cdPreview();
  else if(k==='fsq'){V.fs.q=t.value;clearTimeout(fsT);fsT=setTimeout(fsRun,300)}
  else if(k==='stext')V.stext=t.value;
  else if(k==='bc')V.bc.code=t.value;
  else if(k==='pickdate'||k==='hdate')jump(t.value);
  else if(k==='admdate'){if(t.value&&t.value<=TODAY){V.adm.date=t.value;render()}}
  else if(k==='hmonth'){V.hm=t.value;V.hmore=false;render()}
  else if(k==='pg'&&t instanceof HTMLInputElement){
    const it=V.preview?.[+ds.ix],g=quantity(t.value);if(!it)return;
    it.gramsInput=t.value;it.invalidGrams=!g;t.setAttribute('aria-invalid',String(!g));
    if(g){it.g=g;it.n=portionNutrition(it.per100,g)}
    updPv(+ds.ix);
  }
  else if(k==='prof'){S.profile[ds.k]=t.value;persist('core')}
  else if(k==='meas'){const d=getDay(V.date),v=num(t.value);d.meas=d.meas||{};if(t.value.trim()&&v>0&&v<=(ds.k==='yag'?70:300))d.meas[ds.k]=v;else if(!t.value.trim())delete d.meas[ds.k];else return;if(!Object.keys(d.meas).length)delete d.meas;save(V.date)}
  else if(k==='rem'){S.prefs.rem=S.prefs.rem||{};if(t.value==='')delete S.prefs.rem[ds.k];else S.prefs.rem[ds.k]=t.value;persist('core');if(ds.k==='weighDay'||ds.k==='water')remTick()}
  else if(k==='rir'){const L=liftOf(V.date),e=L&&L.ex&&L.ex[+ds.e];if(e){if(t.value==='')delete e.rir;else e.rir=Math.max(0,Math.min(4,Math.round(num(t.value))));save(V.date)}}
  else if(k==='goal'){S.goals[ds.k]=num(t.value);if(ds.k!=='water')S.goals.auto=false;persist('core')}
  else if(k==='weight'){const d=getDay(V.date),v=num(t.value);if(t.value.trim()&&v>=20&&v<=400)d.weight=v;else if(!t.value.trim())delete d.weight;save(V.date)}
  else if(k==='lw'||k==='lr'){ // antrenman seti: durumu doğrudan güncelle, yeniden çizme (odak kaybolmasın)
    const L=liftOf(V.date),s=L&&L.ex&&L.ex[+ds.e]&&(L.ex[+ds.e].s||[])[+ds.j];
    if(s){const v=t.value.trim(),n=v===''?'':num(v);
      if(k==='lw')s.w=n===''?'':Math.min(1000,Math.max(0,n));else s.r=n===''?'':Math.min(200,Math.max(0,Math.round(n)));
      save(V.date);const sm=document.getElementById('liftsum');if(sm)sm.textContent=liftSumTxt(V.date)}
  }
  else if(k==='cs'||k==='cr'||k==='cw'||k==='cf'){ // tek satır giriş: Set × Tekrar @ Kilo (+ tükeniş seti); setler bu üç/dört değerden yeniden kurulur
    const L=liftOf(V.date),e=L&&L.ex&&L.ex[+ds.e];
    if(e){
      const g=n=>document.querySelector(`[data-i="${n}"][data-e="${ds.e}"]`);
      const sv=g('cs').value.trim(),rv=g('cr').value.trim(),wv=g('cw').value.trim(),fv=g('cf').value.trim();
      const n=sv===''?(e.s||[]).length:Math.max(0,Math.min(20,Math.round(num(sv))));
      const r=rv===''?'':Math.min(200,Math.max(0,Math.round(num(rv)))),w=wv===''?'':Math.min(1000,Math.max(0,num(wv)));
      const fr=fv===''?'':Math.min(200,Math.max(0,Math.round(num(fv))));
      e.s=Array.from({length:n},(_,j)=>j===n-1&&fr!==''?{w,r:fr,f:1}:{w,r});
      save(V.date);
      const cs=document.getElementById('csum'+ds.e);if(cs)cs.textContent=compactSumTxt(e);
      const ls=document.getElementById('liftsum');if(ls)ls.textContent=liftSumTxt(V.date);
    }
  }
  else if(k==='pname'){const p=planDays()[ds.w];if(p){p.name=t.value.slice(0,40);persist('plan')}}
  else if(k==='pex'){const p=planDays()[ds.w],e=p&&p.ex&&p.ex[+ds.x];if(e){e.n=t.value.slice(0,40);persist('plan')}}
  else if(k==='prep'){const p=planDays()[ds.w],e=p&&p.ex&&p.ex[+ds.x],n=Math.round(num(t.value));if(e){if(t.value.trim()==='')delete e.r;else if(n>=1&&n<=100)e.r=n;persist('plan')}}
  else if(k==='pkg'){const p=planDays()[ds.w],e=p&&p.ex&&p.ex[+ds.x],n=num(t.value);if(e){if(t.value.trim()==='')delete e.w;else if(n>0&&n<=1000)e.w=n;persist('plan')}}
  else if(k==='pset'){const p=planDays()[ds.w],e=p&&p.ex&&p.ex[+ds.x],n=Math.round(num(t.value));if(e&&n>=1&&n<=10){e.s=n;persist('plan')}}
  else if(k==='sname'){const s=S.supps.find(x=>x.id===ds.id);if(s){s.name=t.value;persist('core')}}
  else if(k==='sdose'){const s=S.supps.find(x=>x.id===ds.id);if(s){s.dose=t.value;persist('core')}}
  else if(k==='sfield'){const s=S.supps.find(x=>x.id===ds.id);if(s){s.n=s.n||{};const v=num(t.value);if(v>0)s.n[ds.k]=v;else delete s.n[ds.k];persist('core')}}
  else if(k==='so'){const s=S.supps.find(x=>x.id===ds.id);if(s&&s.other&&s.other[+ds.ix]){s.other[+ds.ix][ds.f]=ds.f==='v'?(t.value===''?'':num(t.value)):t.value;persist('core')}}
});

/* ---------- başlat ---------- */
async function boot(){
  V.am='login';
  let me=null;
  try{me=await api('/me')}
  catch(e){
    if(e.code==='network'){
      let last=null;try{last=JSON.parse(localStorage.getItem('spor-hocam-last'))}catch(x){}
      if(last&&last.id){AUTH.offline=true;await enterApp(last);render();return}
    }
    V.am='err';V.aerr=e.message;render();return;
  }
  AUTH.config=me.config||AUTH.config;V.cap=AUTH.config;
  if(me.user&&me.user.mustChange){AUTH.cur=me.user;V.am='force';render();return}
  if(me.user){await enterApp(me.user);render();setTimeout(()=>loadSys(false),1200);return} // noktanın rengi için bir kez arka planda kontrol
  V.am=AUTH.config.hasUsers?'login':'register';
  render();
}
addEventListener('online',()=>{if(AUTH.offline||dbErr)location.reload()});
// Sohbet yüksekliği görünür alana uysun: mobil klavye açılınca/adres çubuğu küçülünce giriş alanı görünür kalsın.
if(window.visualViewport){
  const vv=window.visualViewport;
  const syncVV=()=>document.documentElement.style.setProperty('--vvh',Math.round(vv.height)+'px');
  vv.addEventListener('resize',syncVV);
  vv.addEventListener('scroll',syncVV);
  syncVV();
}
const TEXTY='input:not([type=checkbox]):not([type=radio]):not([type=file]),textarea,select';
document.addEventListener('focusin',e=>{if(e.target.matches&&e.target.matches(TEXTY))document.body.classList.add('kb')});
document.addEventListener('focusout',()=>setTimeout(()=>{const a=document.activeElement;if(!(a&&a.matches&&a.matches(TEXTY)))document.body.classList.remove('kb')},150));
(async()=>{
  if('serviceWorker' in navigator)navigator.serviceWorker.register('/sw.js').catch(()=>{});
  await boot();
})();
