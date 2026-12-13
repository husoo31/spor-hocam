import { MACROS, nutritionCoverage, portionNutrition, quantity } from './nutrition.js';

const DAYS = ['Pzt','Sal','Çar','Per','Cum','Cmt','Paz'];
const TRAINING_OPTIONS = [['0','Spor yapmıyorum'], ...DAYS.map((_,i)=>[String(i+1),`${i+1} gün`])];
const STRATEGIES = {
  preserve: ['Kas ve güç koruma', 'Daha kontrollü kalori açığı ve daha yüksek protein hedefiyle antrenman performansını korumaya öncelik verir.'],
  balanced: ['Dengeli kilo kaybı', 'Kilo değişim hızıyla antrenman performansı arasında denge kurar.'],
  deadline: ['Hedef tarih öncelikli', 'Başlangıç hızını seçtiğin tarihe göre hesaplar. Daha hızlı değişimde güç ve performans düşebilir.'],
};
const SAFETY = 'Gebelik veya emzirme, yeme bozukluğu öyküsü, diyabet ilacı, böbrek hastalığı ya da özel beslenme tedavisi gerektiren durumlarda önce doktor veya diyetisyen değerlendirmesi al.';
const fmt = value => Number.isFinite(value) ? value.toLocaleString('tr-TR',{maximumFractionDigits:2}) : '–';
const signed = value => Number.isFinite(value) && value > 0 ? '+'+fmt(value) : fmt(value);
const dateLabel = date => date ? new Date(date+'T12:00:00Z').toLocaleDateString('tr-TR',{day:'numeric',month:'short',year:'numeric',timeZone:'UTC'}) : '–';
const wd = date => (new Date(date+'T00:00:00Z').getUTCDay()+6)%7;

/** @param {{type?:string,min?:number,max?:number,step?:string|number,required?:boolean}} [options] */
function field(name,label,d,esc,options={}) {
  const {type='number',min,max,step='any',required=true}=options;
  const raw=String(d[name]??'');
  const value=type==='number'?raw.replace(',','.'):raw;
  return `<label>${label}<input name="${name}" type="${type}" value="${esc(value)}" ${min==null?'':`min="${min}"`} ${max==null?'':`max="${max}"`} ${type==='number'?`step="${step}"`:''} ${required?'required':''}></label>`;
}
function select(name,label,d,options) {
  return `<label>${label}<select name="${name}" required><option value="">Seç</option>${options.map(([k,t])=>`<option value="${k}" ${d[name]===k?'selected':''}>${t}</option>`).join('')}</select></label>`;
}
function stat(label,value,unit='') {
  return `<div><span class="mut small">${label}</span><strong class="num">${value} <small>${unit}</small></strong></div>`;
}
function macroCards(m) {
  return `<div class="diet-macros">${stat('Kalori',fmt(m.kcal),'kcal')}${stat('Protein',fmt(m.protein),'g')}${stat('Karbonhidrat',fmt(m.carbs),'g')}${stat('Yağ',fmt(m.fat),'g')}${stat('Lif',fmt(m.fiber),'g')}</div>`;
}

function estimate(c, inputs, live = null) {
  const deadline = live?.deadline ?? c;
  const projection = live ? live.projection : c;
  const tdee = projection?.tdee ?? (live ? null : c.tdee);
  const theoreticalKcal = tdee != null && deadline.theoretical != null ? tdee + deadline.theoretical : null;
  const needed = deadline.neededWeek;
  return `<div class="card"><h3>Kalori ve hedef tarihi</h3>
    <h4>Girdiğin tarih için teorik hesap</h4><div class="diet-grid">
      ${stat('Seçilen hedef tarih',dateLabel(inputs.date))}${stat('Hedefe kalan süre',fmt(Math.max(0,deadline.days)),'gün')}
      ${stat('Kilo farkı',signed(deadline.difference),'kg')}
      ${stat(needed<0?'Gereken kilo kaybı hızı':needed>0?'Gereken kilo artışı hızı':'Gereken haftalık hız',fmt(needed===null?null:Math.abs(needed)),'kg/hafta')}
      ${stat(deadline.theoretical<0?'Teorik günlük açık':deadline.theoretical>0?'Teorik günlük fazla':'Teorik günlük fark',fmt(deadline.theoretical===null?null:Math.round(Math.abs(deadline.theoretical))),'kcal')}
      ${stat('Teorik günlük alım',fmt(theoreticalKcal===null?null:Math.round(theoreticalKcal)),'kcal')}
    </div><p class="note">${deadline.days<=0?'Hedef tarihe kalan süre doldu. ':''}Teorik hesap 7.700 kcal/kg varsayımını kullanır ve günlük kalori önerisi içermez.</p>
    <h4>Uygulanabilir plan</h4><div class="diet-grid">
      ${stat('Günlük kalori hedefi',fmt(c.targets.average.kcal),'kcal')}
      ${stat('Bazal metabolizma',fmt(Math.round(projection?.bmr ?? c.bmr)),'kcal/gün')}
      ${stat('Tahmini harcama',fmt(Math.round(projection?.tdee ?? c.tdee)),'kcal/gün')}
      ${stat('Tahmini varış',projection?.eta?dateLabel(projection.eta):'Hesaplanamadı')}
      ${projection?.earliest&&projection.earliest!==projection.eta&&!projection.feasible?stat('En erken tahmin',dateLabel(projection.earliest)):''}
    </div>
    <p class="note">Kalori hedefi Mifflin–St Jeor bazal hesabı, hareket, adım, antrenman, strateji ve asgari alım sınırına dayanır. Kilo değiştikçe tahmin güncellenir.</p></div>`;
}

function targetCards(plan, day) {
  const {targets} = plan.calculation, training = plan.inputs.trainingDays.includes(wd(day));
  const dayLabel = plan.inputs.training ? (training?'Antrenman günü':'Dinlenme günü') : 'Her gün';
  return `<div class="card"><h3>Günlük hedefler</h3><p class="small mut">${dayLabel} · Haftalık günlük ortalama ${fmt(targets.average.kcal)} kcal</p>
    ${macroCards(targets[training?'training':'rest'])}
    ${targets.cycled?`<div class="diet-grid diet-cycle">${stat('Antrenman',fmt(targets.training.kcal),'kcal')}${stat('Antrenman karbonhidratı',fmt(targets.training.carbs),'g')}${stat('Dinlenme',fmt(targets.rest.kcal),'kcal')}${stat('Dinlenme karbonhidratı',fmt(targets.rest.carbs),'g')}</div>`:plan.inputs.cycle?'<p class="note">Mevcut sınırlar ve haftalık program için ortak günlük hedef kullanılıyor.</p>':''}</div>`;
}

function wizard(state, esc) {
  const {draft:d,step,snapshot,preview} = state;
  if (step===3 && preview) {
    return `<div class="card"><h3>Plan önizlemesi</h3><p class="mut small">${STRATEGIES[d.strategy][0]}</p></div>
      ${estimate(preview.calculation,preview.inputs)}${targetCards(preview,snapshot.today)}
      <div class="btnrow"><button class="btn alt" data-a="dietback">Geri</button><button class="btn" data-a="dietstart">Planı başlat</button></div>`;
  }
  /** @type {[name:string,label:string,options?:{type?:string,min?:number,max?:number,step?:number}][]} */
  const nameFields = [
    ['weight','Mevcut kilo (kg)',{min:25,max:300}],['target','Hedef kilo (kg)',{min:25,max:300}],
    ['height','Boy (cm)',{min:120,max:230}],['age','Yaş',{min:1,max:120,step:1}],['sex','Formül için cinsiyet'],
    ['date','Hedef tarih',{type:'date'}],
  ];
  const present = nameFields.filter(([key, , options])=>{
    const raw=String(d[key]??'').trim();
    if(!raw)return false;
    if(!options)return ['m','f'].includes(raw);
    if(options.type==='date')return /^\d{4}-\d{2}-\d{2}$/.test(raw);
    const n=Number(raw.replace(',','.'));
    return n>=options.min&&n<=options.max&&(options.step!==1||Number.isInteger(n));
  });
  const core = ([k,l,o])=>k==='sex'?select(k,l,d,[['m','Erkek'],['f','Kadın']]):field(k,l,d,esc,o);
  let form;
  if(step===0)form=`<h3>Kilo ve hedef tarihi</h3><div class="diet-fields">${nameFields.filter(x=>!present.includes(x)).map(core).join('')}</div>
    ${present.length?`<details class="diet-details"><summary>Mevcut bilgileri gör ve düzenle</summary><div class="diet-fields">${present.map(core).join('')}</div></details>`:''}`;
  else if(step===1)form=`<h3>Hareket düzeyi</h3><div class="diet-fields">
    ${field('steps','Günlük ortalama adım',d,esc,{min:0,max:35000,step:1})}
    ${select('training','Haftalık antrenman sayısı',{...d,training:String(d.training??'')},TRAINING_OPTIONS)}
    ${select('activity','Antrenman dışı fiziksel aktivite',d,[['low','Çoğunlukla oturarak'],['light','Gün içinde hafif hareket'],['moderate','Ayakta veya hareketli iş'],['high','Fiziksel iş']])}
    ${field('bodyFat','Yağ oranı, varsa (%)',d,esc,{min:3,max:65,required:false})}</div>
    <fieldset class="diet-options" data-diet-training ${String(d.training)==='0'?'hidden disabled':''}><legend>Antrenman günleri (isteğe bağlı)</legend><div class="diet-checks">${DAYS.map((day,i)=>`<label><input type="checkbox" name="trainingDays" value="${i}" ${d.trainingDays?.includes(i)?'checked':''}>${day}</label>`).join('')}</div><p class="note">Boş bırakırsan seçtiğin sayıya göre günler haftaya dağıtılır.</p>
    <div class="diet-checks"><label><input type="checkbox" name="cycle" ${d.cycle?'checked':''}>Antrenman ve dinlenme günlerinde farklı kalori ve karbonhidrat</label></div></fieldset>`;
  else form=`<h3>Diyet stratejisi</h3>
    <fieldset class="diet-options"><legend>${Number(d.weight)>Number(d.target)?'Kilo verme sürecinde önceliğiniz nedir?':'Süreçte önceliğiniz nedir?'}</legend>
      ${Object.entries(STRATEGIES).map(([key,[title,desc]])=>`<label class="diet-choice"><input type="radio" name="strategy" value="${key}" ${d.strategy===key?'checked':''} required><span><b>${title}</b><small>${desc}</small></span></label>`).join('')}</fieldset>
    <fieldset class="diet-options"><legend>Sağlık taraması</legend><p class="small mut">${SAFETY}</p>
      <label class="diet-choice"><input type="radio" name="screen" value="clear" ${d.screen==='clear'?'checked':''} required>Bu durumlardan hiçbiri benim için geçerli değil.</label>
      <label class="diet-choice"><input type="radio" name="screen" value="review" ${d.screen==='review'?'checked':''}>En az biri geçerli veya emin değilim.</label></fieldset>`;
  return `<form class="card diet-wizard" data-f="dietwizard"><p class="small mut">Adım ${step+1} / 3</p>${form}
    <div class="btnrow"><button type="button" class="btn alt" data-a="${step?'dietback':'dietcancel'}">${step?'Geri':'İptal'}</button>
    <button class="btn">${step===2?'Planı önizle':'Devam et'}</button></div></form>`;
}

function weightChart(title, rows, color, esc) {
  if(rows.length<2)return `<div class="card"><h3>${title}</h3><p class="mut small">${rows.length?fmt(rows[0].weight)+' kg · '+dateLabel(rows[0].date):'Grafik için yeterli veri yok.'}</p></div>`;
  const lo=Math.min(...rows.map(p=>p.weight))-.5, hi=Math.max(...rows.map(p=>p.weight))+.5;
  const t = date=>Date.parse(date+'T00:00:00Z'), first=t(rows[0].date), last=t(rows.at(-1).date);
  const points=rows.map((p,i)=>[last===first?22+i*288/(rows.length-1):22+(t(p.date)-first)*288/(last-first),15+(hi-p.weight)*104/(hi-lo)]);
  const label=`${title}. ${dateLabel(rows[0].date)} ${fmt(rows[0].weight)} kg. ${dateLabel(rows.at(-1).date)} ${fmt(rows.at(-1).weight)} kg.`;
  return `<div class="card"><h3>${title}</h3><svg viewBox="0 0 332 143" width="100%" role="img" aria-label="${esc(label)}">
    <path d="M22 18v103h288M22 71h288" stroke="var(--line)" fill="none"/>
    <polyline points="${points.map(p=>p.join(',')).join(' ')}" stroke="${color}" fill="none" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>
    <circle cx="${points.at(-1)[0]}" cy="${points.at(-1)[1]}" r="4" fill="${color}"/>
    <text x="22" y="137" fill="var(--mut)" font-size="10">${dateLabel(rows[0].date)}</text>
    <text x="310" y="137" fill="var(--mut)" font-size="10" text-anchor="end">${dateLabel(rows.at(-1).date)}</text>
    </svg><p class="small mut">${fmt(rows[0].weight)} kg → ${fmt(rows.at(-1).weight)} kg</p></div>`;
}

const nutritionLine = (n,details) => {
  const amount=key=>n[key]==null&&details?.[key]?.trace?'eser':`${fmt(n[key])}${details?.[key]?.partial?' (kısmi)':''}`;
  return `${amount('kcal')} kcal · P ${amount('protein')} g · K ${amount('carbs')} g · Y ${amount('fat')} g`;
};
const amounts = details => Object.fromEntries(MACROS.map(key=>[key,details[key].amount]));
function dietMealLine(items){
  const rows=items.map(item=>({...item.nutrition,nutritionTrace:item.nutritionTrace,nutritionPartial:item.nutritionPartial}));
  const details=nutritionCoverage(rows,MACROS);
  return nutritionLine(amounts(details),details);
}

export function dietFoodPreview(food) {
  const grams = quantity(food.grams);
  return grams ? nutritionLine(portionNutrition(food.per100,grams)) : 'Hesaplamak için gramajı gir.';
}

function foodJournal(state, esc) {
  const {checkDate,currentDay} = state.snapshot;
  const {entries,intake,intakeDetails,kcal} = currentDay;
  const pending = state.loading || state.busy ? 'disabled' : '';
  const draft = state.foodDraft;
  const meals = new Map();
  for(const entry of entries){
    if(!meals.has(entry.meal))meals.set(entry.meal,[]);
    meals.get(entry.meal).push(entry);
  }
  const rows = [...meals].map(([name,items])=>`<section class="diet-meal"><h4>${esc(name||'Öğün adı girilmemiş')}</h4>
    ${name&&items.length>1?`<p class="small num">${dietMealLine(items)}</p>`:''}
    ${items.map(item=>`<div class="meal">
      <div class="grow"><b>${esc(item.name)}</b><div class="small mut">${fmt(item.g)} g · ${nutritionLine(item.nutrition)}</div></div>
      <button type="button" class="btn alt sm" data-a="dietfoodedit" data-id="${esc(item.id)}" ${pending}>Düzenle</button>
      <button type="button" class="btn alt sm" data-a="dietfoodremove" data-id="${esc(item.id)}" ${pending}>Sil</button>
    </div>`).join('')}</section>`).join('');
  return `<section class="card"><h3>Yediklerim</h3>
    <label class="diet-date">Kayıt tarihi<input type="date" data-i="dietcheckdate" value="${esc(checkDate)}" min="${esc(state.snapshot.firstDay)}" max="${esc(state.snapshot.today)}"></label>
    ${intake?macroCards(intake):'<p class="mut small">Bu gün için besin kaydı yok.</p>'}
    ${intakeDetails&&MACROS.some(key=>intakeDetails[key].partial||intakeDetails[key].trace)?`<p class="note">Bilinen miktarlar · ${nutritionLine(amounts(intakeDetails),intakeDetails)}</p>`:''}
    ${entries.length&&kcal!=null?'<p class="note">Günlük toplam yalnızca aşağıdaki besinleri kullanır. Elle girilen veya kopyalanan toplam eklenmez.</p>':''}
    ${rows}
    <form data-f="dietsearch" class="diet-search">
      <label>Yediğin besini ara<input type="search" name="q" minlength="2" maxlength="80" value="${esc(state.foodQuery)}" required></label>
      <button class="btn alt" ${pending}>Ara</button>
    </form>
    ${draft?'':(state.foodResults?.map(item=>`<div class="meal"><div class="grow">${esc(item.name)}<div class="small mut">${esc(item.source)} · 100 g için ${fmt(item.per100.kcal)} kcal</div></div><button type="button" class="btn alt sm" data-a="dietfoodpick" data-id="${esc(item.id)}" ${pending}>Seç</button></div>`).join('') ?? '')}
    ${state.foodResults?.length===0?'<p class="note">Besin bulunamadı. Ürün veya marka adıyla tekrar ara.</p>':''}
    ${draft?`<form data-f="dietfood" class="diet-meal"><h4>${esc(draft.name)}</h4><div class="diet-fields">
      ${field('grams','Gramaj (g)',draft,esc,{min:0.01,max:5000})}
      <label>Öğün adı (isteğe bağlı)<input name="meal" maxlength="60" value="${esc(draft.meal)}"></label>
      </div><p class="small num" data-diet-food-preview role="status">${dietFoodPreview(draft)}</p>
      <div class="btnrow"><button type="button" class="btn alt" data-a="dietfoodcancel">İptal</button><button class="btn" ${pending}>${draft.entryId?'Değişikliği kaydet':'Besini kaydet'}</button></div></form>`:''}
    </section>`;
}

function weekly(report, issue) {
  return `<div class="card"><h3>Haftalık ilerleme</h3><div class="diet-grid">
    ${stat('Son 7 gün kilo ortalaması',fmt(report.current),'kg')}${stat('Önceki 7 gün',fmt(report.previous),'kg')}
    ${stat('Haftalık değişim',signed(report.change),'kg')}${stat('Kalori hedefine uyum',report.adherence===null?'–':'%'+fmt(report.adherence*100))}
    ${stat('Antrenman günü',fmt(report.trainingDays))}${stat('Güç değişimi',report.strength.change===null?'–':signed(report.strength.change),'%')}
    ${stat('Performans puanı',fmt(report.recentPerformance),'/ 10')}${stat('Puan değişimi',signed(report.performanceChange))}
    ${stat('Adım ortalaması',fmt(report.steps))}${stat('Hedefe kalan',fmt(Math.max(0,report.days)),'gün')}
    </div><p class="small mut">Son hafta ${report.weightDays} tartı, ${report.foodDays} gün kalori kaydı, ${report.stepDays} gün adım ve ${report.strength.matched} karşılaştırılabilir hareket.</p>
    <p class="small">${issue||report.reason}</p>
    ${report.suggestion?`<div class="btnrow"><button class="btn" data-a="dietadjust" data-kcal="${report.suggestion.kcal}">${fmt(report.suggestion.kcal)} kcal hedefini uygula</button></div>`:''}</div>`;
}

export function dietView(state, esc) {
  const s=state.snapshot,p=s?.plan;
  const head=`<div class="today-heading"><div><h1>Akıllı Diyet</h1><p>Kilo hedefin, yediklerin ve ilerlemen.</p></div></div>`;
  const alert=state.error?`<div class="card warn" role="alert">${esc(state.error)}</div>`:'';
  if(!s)return head+alert+(state.loading?'<p class="mut" role="status">Plan yükleniyor…</p>':'<button class="btn alt" data-a="dietreload">Yenile</button>');
  if(state.step!==null)return head+alert+wizard(state,esc);
  if(!p)return head+alert+foodJournal(state,esc)+`<div class="card"><h3>Kalori hedefini oluştur</h3><p class="mut small">Hedefine ve günlük düzenine göre kalori ve makrolarını hesapla.</p><button class="btn" data-a="dietnew">Sihirbazı başlat</button></div>`;
  const denominator=Math.abs(p.inputs.target-p.startWeight);
  const made=Math.sign(p.inputs.target-p.startWeight)*(s.currentWeight-p.startWeight);
  const progress=denominator<.2 ? 100 : Math.round(Math.max(0,Math.min(100,made/denominator*100)));
  const remaining=denominator<.2 ? Math.abs(p.inputs.target-s.currentWeight):Math.max(0,denominator-made);
  const projection=s.projection;
  const check={...s.currentDay,...state.checkDraft};
  const pending=state.busy||state.loading?'disabled':'';
  const history=s.history.length||state.offset?`<div class="card"><h3>Önceki hedefler</h3>${s.history.map(row=>`<button class="chip" data-a="diethistory" data-id="${esc(row.id)}">${dateLabel(row.effective)} · ${fmt(row.target)} kg · ${fmt(row.kcal)} kcal</button>`).join('')}
    <div class="btnrow">${state.offset?'<button class="btn alt sm" data-a="dietpage" data-dir="-1">Daha yeni</button>':''}${s.more?'<button class="btn alt sm" data-a="dietpage" data-dir="1">Daha eski</button>':''}</div></div>`:'';
  return head+alert+`<section class="card diet-summary"><div class="row between"><h3>Hedef kilo</h3><span class="chip">${p.status==='paused'?'Duraklatıldı':'Etkin'}</span></div>
    <p class="small mut">${STRATEGIES[p.inputs.strategy][0]}</p><div class="diet-grid">
      ${stat('Başlangıç',fmt(p.startWeight),'kg')}${stat('Güncel',fmt(s.currentWeight),'kg')}${stat('Hedef',fmt(p.inputs.target),'kg')}
      ${stat(s.currentWeight<p.startWeight?'Verilen kilo':s.currentWeight>p.startWeight?'Alınan kilo':'Kilo değişimi',fmt(Math.abs(s.currentWeight-p.startWeight)),'kg')}${stat('Kalan',fmt(remaining),'kg')}
      ${stat('Hedef tarih',dateLabel(p.inputs.date))}${stat('Tahmini varış',dateLabel(projection?.eta))}
    </div><label class="small">Hedef ilerlemesi <b>%${progress}</b><progress value="${progress}" max="100"></progress></label>
    ${projection?.reached?'<p class="note">Hedef kiloya ulaşıldı.</p>':''}
    <div class="btnrow"><button class="btn alt" data-a="dietnew">Stratejiyi veya planı değiştir</button>
      <button class="btn alt" data-a="diettoggle">${p.status==='paused'?'Diyeti sürdür':'Diyeti duraklat'}</button></div></section>
    ${targetCards(p,s.today)}<details class="diet-explain"><summary>Kalori hesabını gör</summary>${estimate(p.calculation,p.inputs,s)}</details>
    ${foodJournal(state,esc)}
    <form class="card" data-f="dietcheck"><h3>Diyet günlüğü</h3><p class="small mut">${dateLabel(s.checkDate)}</p>
      <div class="diet-fields">${field('weight','Tartı (kg)',check,esc,{min:25,max:300,required:false})}
      ${field('steps','Adım',check,esc,{min:0,max:100000,step:1,required:false})}
      ${field('kcal','Günlük kalori (isteğe bağlı)',check,esc,{min:0,max:20000,required:false})}
      ${field('performance','Antrenman performansı (1–10)',check,esc,{min:1,max:10,step:1,required:false})}</div>
      <div class="diet-checks"><label><input type="checkbox" name="trained" ${check.trained?'checked':''}>Antrenman yaptım</label></div>
      <p class="note">Takipten kopyalama, seçili tarihteki tartı, kalori, adım ve setleri diyet günlüğünde eksik alanlara ekler.${s.currentDay.hasSets?' Bu günün set kaydı haftalık güç karşılaştırmasına dahil.':''}</p>
      <div class="btnrow"><button class="btn" ${pending}>Kaydı güncelle</button><button class="btn alt" type="button" data-a="dietcopy" ${pending}>Takipten kopyala</button></div></form>
    ${weekly(s.report,esc(s.projectionError))}${weightChart('Gerçekleşen kilo',s.weights,'var(--fat)',esc)}
    ${weightChart('Tahmini kilo değişimi',projection?.points||[],'var(--pro)',esc)}
    ${history}
    ${s.selected?`<div class="card"><h3>Geçmiş plan · ${dateLabel(s.selected.effective)}</h3><p>${STRATEGIES[s.selected.inputs.strategy][0]} · Hedef ${fmt(s.selected.inputs.target)} kg</p>${macroCards(s.selected.calculation.targets.average)}
      <button class="btn alt sm" data-a="dietclosehistory">Kapat</button></div>`:''}`;
}
