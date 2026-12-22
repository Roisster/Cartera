/* XP-REC: prospective local calibration, observation only. Never feeds the visible model. */
(function(host){
'use strict';
const KEY='xp.rec.calibracion.v1', MODEL='REC-KM-5-v1', VERSION='REC-CAL-SHADOW-1';
const DAY=86400000, TRAIN=12, TEST=12, MAX_SHIFT=7, MIN_BIAS=2;
function day(s){
 if(typeof s!=='string'||!/^\d{4}-\d{2}-\d{2}$/.test(s))return NaN;
 const t=Date.parse(s);
 return Number.isFinite(t)&&new Date(t).toISOString().slice(0,10)===s?t:NaN;
}
const plus=(date,n)=>new Date(day(date)+n*DAY).toISOString().slice(0,10);
const diff=(a,b)=>(day(b)-day(a))/DAY;
const mdn=a=>{const b=[...a].sort((x,y)=>x-y),i=Math.floor(b.length/2);return b.length%2?b[i]:(b[i-1]+b[i])/2;};
const mean=a=>a.reduce((s,n)=>s+n,0)/a.length;
// La corrección se mide sobre la mediana: es lo único imprescindible. P10 o P90 pueden faltar (hacen falta más de cien episodios para fijar el P90).
const validBand=a=>Array.isArray(a)&&a.length===3&&Number.isFinite(day(a[1]))&&[a[0],a[2]].every(x=>x===null||Number.isFinite(day(x)))&&(a[0]===null||a[0]<=a[1])&&(a[2]===null||a[1]<=a[2]);
const fullBand=a=>a[0]!==null&&a[2]!==null;
const within=(b,date)=>b[0]<=date&&date<=b[2];
const empty=()=>({version:VERSION,records:[],trial:null});
function load(storage){
 try{
  const raw=storage.getItem(KEY);if(raw===null)return empty();
  const v=JSON.parse(raw);
  if(v?.version!==VERSION||!Array.isArray(v.records)||!('trial' in v))return null;
  if(v.trial&&(!Number.isInteger(v.trial.shift)||Math.abs(v.trial.shift)>MAX_SHIFT||!Number.isFinite(day(v.trial.frozenOn))))return null;
  const seen=new Set();
  for(const r of v.records){
   if(!r||seen.has(r.episode)||![r.episode,r.issuedOn,r.origin].every(x=>Number.isFinite(day(x)))||
      r.episode>r.origin||r.origin>r.issuedOn||!validBand(r.base)||
      !Number.isFinite(r.target)||r.target<=0||(r.shadow&&!validBand(r.shadow))||
      (r.hit&&(!Number.isFinite(day(r.hit))||r.hit<=r.issuedOn)))return null;
   seen.add(r.episode);
  }
  return v;
 }catch{return null;}
}
function score(records,key){
 const errors=records.map(r=>Math.abs(diff(r[key][1],r.hit)));
 const full=records.filter(r=>fullBand(r[key]));
 return {errorMedioDias:mean(errors),cobertura:full.length?mean(full.map(r=>Number(within(r[key],r.hit)))):null};
}
function summary(v,episode){
 if(!v)return null;
 const resolved=v.records.filter(r=>r.hit&&!r.invalid);
 // Fixed horizon: the first 12 completed paired episodes, not repeated testing until a win.
 const paired=resolved.filter(r=>r.shadow).slice(0,TEST),n=paired.length;
 const base=n?score(paired,'base'):null,shadow=n?score(paired,'shadow'):null;
 const current=episode&&v.records.find(r=>r.episode===episode&&r.shadow&&!r.invalid);
 return {version:VERSION,minimoCalibracion:TRAIN,minimoComparacion:TEST,comparacionActual:current?{original:current.base[1],prueba:current.shadow[1]}:null,episodiosRegistrados:v.records.length,episodiosResueltos:resolved.length,
  calibracion:v.trial,episodiosComparados:n,original:base,candidato:shadow,
  evaluacion:n<TEST?'pendiente':(base.errorMedioDias-shadow.errorMedioDias>=1&&(shadow.cobertura===null||shadow.cobertura>=base.cobertura)?'revisión manual':'no supera el criterio')};
}
function track(state,storage,today){
 if(!storage)return null;
 const v=load(storage);
 if(!v||state?.version!==MODEL||state.block||!Number.isFinite(day(today))||
    !Array.isArray(state.points)||!state.last||!Number.isFinite(day(state.last.f))||state.last.f!==state.points.at(-1)?.f||state.last.f>today||
    state.points.some((p,i)=>!Number.isFinite(day(p.f))||(i>0&&state.points[i-1].f>=p.f)||p.f>today||!Number.isFinite(p.value)))return summary(v);
 let changed=false;
 for(const r of v.records){
  if(r.hit||r.invalid)continue;
  const hit=state.points.find(p=>p.f>r.origin&&p.value>=r.target*(1-1e-10));
  if(!hit)continue;
  // A dated backfill after issuance is not a prospective outcome if the event
  // had already happened on or before that date. Same-date ambiguity stays out.
  if(hit.f<=r.issuedOn)r.invalid='recuperación no posterior a la emisión';
  else {r.hit=hit.f;r.checkedOn=today;}
  changed=true;
 }
 if(!v.trial){
  const closed=v.records.filter(r=>r.hit&&!r.invalid).slice(-TRAIN);
  if(closed.length===TRAIN){
   const errors=closed.map(r=>diff(r.base[1],r.hit)), bias=mdn(errors);
   const agree=errors.filter(x=>Math.sign(x)===Math.sign(bias)).length;
   if(Math.abs(bias)>=MIN_BIAS&&agree>=Math.ceil(.75*TRAIN)){
    v.trial={shift:Math.sign(bias)*Math.min(MAX_SHIFT,Math.round(Math.abs(bias))),frozenOn:today,
     trainingEpisodes:closed.map(r=>r.episode),trainingBiasDays:bias};
    changed=true;
   }
  }
 }
 const ep=state.open?.start,origin=state.last.f,target=state.open?.target;
 // Basta con que la mediana sea futura: el VL llega con un día o más de retraso y un P10 cercano ya habría pasado al emitirla.
 if(validBand(state.dates)&&state.dates[1]>today&&Number.isFinite(day(ep))&&Number.isFinite(day(origin))&&
    ep<=origin&&origin<=today&&Number.isFinite(target)&&target>0&&!v.records.some(r=>r.episode===ep)){
  const base=state.dates.slice();
  const shift=v.trial&&ep>v.trial.frozenOn?v.trial.shift:null;
  const shadow=shift===null?null:base.map(d=>{if(d===null)return null;const q=plus(d,shift);return q>today?q:plus(today,1);});
  v.records.push({episode:ep,origin,issuedOn:today,target,base,shadow,shift,hit:null});
  changed=true;
 }
 if(changed){
  try{storage.setItem(KEY,JSON.stringify(v));}catch{return null;}
 }
 return summary(v);
}
const api=Object.freeze({track,report:(storage,episode)=>summary(load(storage),episode)});
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else host.XpRecCalibracion=api;
})(typeof globalThis!=='undefined'?globalThis:this);
