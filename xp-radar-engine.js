/* RADAR research triage: deterministic freshness & factual screening. No allocations or orders. */
(function(host){'use strict';
const DAY=86400000, HOUR=3600000;
const isDay=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const isUtc=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}Z$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().replace('.000Z','Z')===x;
const num=(x,min,max)=>typeof x==='number'&&Number.isFinite(x)&&x>=min&&x<=max;
const safeUrl=x=>{try{const u=new URL(x);return u.protocol==='https:'&&u.hostname.includes('.')&&!u.username&&!u.password&&x.length<2000}catch{return false}};
const text=(x,max)=>typeof x==='string'&&x.trim().length>0&&x.length<=max;
function validSignal(m,generated){
 if(!m||!['tactical','structural'].includes(m.type)||![m.observedAt,m.reviewedAt,m.expiresAt].every(isUtc))return false;
 const a=Date.parse(m.observedAt),r=Date.parse(m.reviewedAt),e=Date.parse(m.expiresAt),g=Date.parse(generated);
 if(a>r||r>g||e<=a)return false;
 return m.type==='tactical'?e-a<=72*HOUR:e-r<=31*DAY&&e>r;
}
function validEntry(e,generated,isin){
 if(!e||!isin(e.isin)||!text(e.name,180)||!isDay(e.screenedAt)||!isDay(e.catalogueDate)||e.screenedAt>generated.slice(0,10)||e.catalogueDate>generated.slice(0,10)||!num(e.minEur,0,100000000)||!num(e.risk,1,7)||!Number.isInteger(e.risk)||typeof e.fullPositions!=='boolean')return false;
 if(e.fundReturn1y!==null||e.indexReturn1y!==null){
  if(!num(e.fundReturn1y,-100,10000)||!num(e.indexReturn1y,-100,10000)||!isDay(e.asOf)||e.asOf>e.screenedAt||!safeUrl(e.source)||!text(e.benchmark,100))return false;
 }else if(e.asOf!==null||e.benchmark!==null||e.source!==null)return false;
 if(e.usaPct!==null){
  if(!num(e.usaPct,0,100)||!isDay(e.usaAsOf)||e.usaAsOf>e.screenedAt||!safeUrl(e.source)||e.usaAsOf!==e.asOf)return false;
 }else if(e.usaAsOf!==null)return false;
 // Applied-NAV date is a separate current check; execution time is not inferred from generic settlement lag.
 if(e.execution!==undefined&&e.execution!==null){
  const n=e.execution;if(!n||n.kind!=='applied-vl-confirmed' || !isUtc(n.verifiedAt)||!isUtc(n.earliestVlAt)||Date.parse(n.verifiedAt)>Date.parse(generated)||Date.parse(n.earliestVlAt)<Date.parse(n.verifiedAt)||!safeUrl(n.source))return false;
 }
 // Optional evidence passport. Never infer a passed test from unlabelled scalar values.
 if(e.assessment!==undefined){
  const a=e.assessment;
  if(!a||!isUtc(a.sealedAt)||Date.parse(a.sealedAt)>Date.parse(generated))return false;
  const v=a.valuation,o=a.overlap,p=a.panel;
  if(v!==null&&(!v||!text(v.metric,60)||!num(v.historyRatio,.01,100)||!num(v.sectorRatio,.01,100)||!isDay(v.asOf)||v.asOf>a.sealedAt.slice(0,10)||!safeUrl(v.source)))return false;
  if(o!==null&&(!o||o.scope!=='S70-model' ||o.method!=='issuer-min-full'||!e.fullPositions||!num(o.pct,0,100)||!isDay(o.asOf)||o.asOf>a.sealedAt.slice(0,10)||!safeUrl(o.source)))return false;
  if(p!==null){
   if(!p||p.isin!==e.isin||p.currency!=='EUR'||p.coreMethod!=='S70-VIX-S10-monthly-reference'||p.netOfFundFees!==true||p.fixedBeforeEvaluation!==true||!safeUrl(p.source)||!/^([a-f0-9]{64})$/.test(p.digest)||!Array.isArray(p.rows)||p.rows.length<24||p.rows.length>240)return false;
   if(!mix(p.rows,.05)||p.rows.at(-1).month>=a.sealedAt.slice(0,7))return false;
  }
 }
 return true;
}
function signal(m,now){
 if(!m)return {state:'unclassified',label:'Sin horizonte'};
 const left=Date.parse(m.expiresAt)-+now;
 if(left<=0)return {state:'expired',label:'Caducada'};
 return {state:'active',label:m.type==='tactical'?'Táctica':'Estructural',left,expires:m.expiresAt};
}
function costGap(ter){return ter-.06}
function check(f,e,m,now=new Date(),context=null){
 const expiry=signal(m,now),reportAge=e?+now-Date.parse(e.asOf):Infinity;
 const freshCatalogue=e&&+now-Date.parse(e.catalogueDate)<=31*DAY;
 const comparable=e&&e.fundReturn1y!==null&&num(e.fundReturn1y,-100,10000)&&num(e.indexReturn1y,-100,10000)&&reportAge<=120*DAY;
 const delta=comparable?e.fundReturn1y-e.indexReturn1y:null;
 let state='pending',label='Pendiente';
 if(expiry.state==='expired'){state='expired';label='Caducada'}
 else if(!freshCatalogue){state='pending';label='Revisar catálogo'}
 else if(!comparable){state='pending';label='Falta contraste'}
 else if(delta<0){state='review';label='Buscar alternativa'}
 else{state='study';label='En estudio'}
 // A report may bring auditable, already sealed quantitative inputs.
 // Browser calculates the mixes; a positive 12-month benchmark gap alone is never a pass.
 const a=e?.assessment,p=a?.panel,v=a?.valuation,o=a?.overlap;
 const age=(date,limit)=>date&&+now-Date.parse(date)<=limit*DAY&&+now>=Date.parse(date);
 const valuationOK=!!(v&&age(v.asOf,90)&&v.historyRatio<=1&&v.sectorRatio<=1);
 const overlapOK=!!(o&&age(o.asOf,45)&&e.fullPositions&&o.pct<=25); // reference model only, not personal overlap
 let mixResults=[];
 if(p&&age(p.rows.at(-1).month+'-01',90)){
  mixResults=[.05,.10,.15].map(w=>({w,...mix(p.rows,w)}));
 }
 const chosen=mixResults.filter(x=>x.months>=24&&x.delta>0&&x.worst>=x.worstBase-1e-10).sort((a,b)=>a.w-b.w)[0]||null;
 const presealed=!!(a&&m&&Date.parse(a.sealedAt)<=+now&&(m.type!=='tactical'||Date.parse(a.sealedAt)<=Date.parse(m.observedAt)));
 const vl=e?.execution;
 const timingOK=m?.type!=='tactical'||!!(vl&&vl.kind==='applied-vl-confirmed'&&Date.parse(vl.verifiedAt)>=Date.parse(m.observedAt)&&Date.parse(vl.verifiedAt)<=+now&&+now-Date.parse(vl.verifiedAt)<=24*HOUR&&Date.parse(vl.earliestVlAt)>=+now&&Date.parse(vl.earliestVlAt)<Date.parse(m.expiresAt));
 const review=!!(expiry.state==='active'&&freshCatalogue&&comparable&&valuationOK&&overlapOK&&chosen&&presealed&&timingOK);
 if(review){state='candidate';label='Candidata a revisión'}else if(expiry.state==='active'&&m?.type==='tactical'&&!timingOK){state='pending';label='Plazo por confirmar'}
 // A model overlap is not complete actual portfolio exposure.
 // The app never writes positions, sets allocation or approves a trade.

 const impact=e&&context&&e.usaPct!==null&&context.date===e.usaAsOf&&num(context.usa,0,100)?
 {from:context.usa,to:.9*context.usa+.1*e.usaPct,weight:10,date:context.date}:null;
 const minGap=e&&context&&num(context.capital,0,1e15)&&e.minEur>context.capital*.15?true:false;
 if(minGap&&expiry.state!=='expired'){state='review';label='Mínimo elevado'}
 return {state,label,expiry,delta,comparable:!!comparable,impact,minGap,ready:review&&!minGap,valuationOK,overlapOK,chosen,costGap:costGap(f.ter)};
}
// Calculator for aligned source-verified monthly total returns. Descriptive only,
// not S70 replay and not a signal. All supplied rows must use identical EUR month ends.
function mix(rows,weight){
 if(!Array.isArray(rows)||rows.length<12||rows.length>240||![.05,.10,.15].includes(weight))return null;
 let old=null,c=0,f=0,base=0,worst=0,worstBase=0,contributed=0;
 for(const r of rows){
  if(!r||!/^\d{4}-\d{2}$/.test(r.month)||r.month>='2022-01'&&r.month<='2024-12'||!num(r.core,-99.99,300)||!num(r.fund,-99.99,300)||!num(r.inflation,0.5,2)||!num(r.contribution,0,1e8))return null;
  let month=Date.parse(r.month+'-01');if(!Number.isFinite(month)||new Date(month).toISOString().slice(0,7)!==r.month)return null;
  if(old){let d=new Date(old);d.setUTCMonth(d.getUTCMonth()+1);if(+d!==month)return null}
  old=month;
  // Contributions allocated at prior close. Returns net of fund fees, do not deduct twice.
  contributed=(contributed+r.contribution)*r.inflation;
  base=(base+r.contribution)*(1+r.core/100);
  c=(c+r.contribution*(1-weight))*(1+r.core/100);
  f=(f+r.contribution*weight)*(1+r.fund/100);
  if(contributed>0){worst=Math.min(worst,(c+f)/contributed-1);worstBase=Math.min(worstBase,base/contributed-1)}
 }
 return {base,value:c+f,delta:c+f-base,worst,worstBase,months:rows.length};
}
const api={validSignal,validEntry,signal,check,mix};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else host.XPRadarEngine=api;
})(typeof window==='undefined'?globalThis:window);
