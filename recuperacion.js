/* XP-REC-01 v2. Observational only, no orders, no duplicate personal data store. */
(function(host){
'use strict';
const BASE='2026-12-07',LEVELS=[1,2,3,4,5,7.5,10,12.5,15,20,25,30,35,40,45,50,55,60,65,70,75,80,85,90,95,100],EPS=1e-10;
const valid=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const days=(a,b)=>Math.round((Date.parse(b)-Date.parse(a))/864e5);
const eligible=q=>q&&valid(q.f)&&q.f>=BASE&&![0,6].includes(new Date(q.f).getUTCDay())&&!q.ext&&!q.noClose&&!q.estimated&&!Object.values(q.byAccount||{}).some(a=>a.estimated)&&Number.isFinite(q.W)&&q.W>0&&Number.isFinite(q.B)&&q.B>0;
function series(rows){
 const arr=rows.filter(q=>q&&valid(q.f)&&q.f>=BASE).slice().sort((a,b)=>a.f.localeCompare(b.f)),out=[];
 if(!arr.length||arr[0].f!==BASE||!eligible(arr[0]))return {points:[],reason:'Falta el cierre común del 07/12/2026.'};
 // «ej» = compras del plan ya ejecutadas: pasan de tránsito a invertido, no son dinero nuevo de fuera.
 let prev=arr[0],value=100,reason='';const fuera=q=>q.B-(q.ej||0);
 out.push({f:prev.f,value});
 for(let i=1;i<arr.length;i++){
  const q=arr[i];
  if(q.f===arr[i-1].f){reason='Fecha duplicada: seguimiento interrumpido.';break}
  if(!eligible(q)){if(!Number.isFinite(q.B)||Math.abs(fuera(q)-fuera(prev))>.0051){reason='Movimiento sin cierre confirmado: seguimiento interrumpido.';break}continue;}
  // Existing close-to-close convention: external net flow booked at end of interval.
  const flow=q.B-prev.B+(q.aj||0)-(prev.aj||0),factor=(q.W-flow)/prev.W;
  if(!Number.isFinite(factor)||factor<=0){reason='Flujo o cierre no conciliado: seguimiento interrumpido.';break}
  value*=factor;if(!Number.isFinite(value)||value<=0){reason='Serie no válida.';break}
  out.push({f:q.f,value});prev=q;
 }
 return {points:out,reason};
}
// Any positive threshold; a decline cannot reach 100% in a positive index.
const validLevel=(d,l)=>[1,-1].includes(d)&&Number.isFinite(l)&&l>0&&(d===1||l<100);
function autoLevels(points,d){
 const levels=LEVELS.filter(l=>validLevel(d,l));
 if(d===1&&points.length){let lo=Infinity,hi=0;for(const p of points){lo=Math.min(lo,p.value);hi=Math.max(hi,p.value)}
 const max=(hi/lo-1)*100;for(let l=125;l<=Math.min(max,1000);l+=25)levels.push(l);
 for(let l=1250;l<=max&&Number.isFinite(l);l*=2)levels.push(l);}
 return levels;
}
function episodes(points,direction,threshold){
 if(!points.length||!validLevel(direction,threshold))return {closed:[],open:null};
 const closed=[];let anchor=points[0],active=null;
 const move=q=>direction*(q.value/anchor.value-1)*100;
 for(const q of points.slice(1)){
  if(active){
   if(move(q)<=EPS){
    closed.push({...active,end:q.f,days:days(active.start,q.f),event:true});active=null;anchor=q;
   }else if(move(q)>active.maxMove)active.maxMove=move(q);
   continue;
  }
  if(move(q)<-EPS){anchor=q;continue;}
  if(move(q)>=threshold-EPS)active={anchor:anchor.f,target:anchor.value,start:q.f,threshold,maxMove:move(q)};
 }
 const last=points.at(-1),open=active?{...active,days:days(active.start,last.f),event:false,currentMove:move(last)}:null;
 return {closed,open};
}
function coverage(points){
 if(points.length<2)return {years:0,ratio:0,maxGap:0};
 const first=points[0].f,last=points.at(-1).f;let weekdays=0,maxGap=0;
 for(let t=Date.parse(first);t<=Date.parse(last);t+=864e5){if(![0,6].includes(new Date(t).getUTCDay()))weekdays++}
 for(let i=1;i<points.length;i++)maxGap=Math.max(maxGap,days(points[i-1].f,points[i].f));
 return {years:days(first,last)/365.25,ratio:Math.min(1,points.length/weekdays),maxGap};
}
// Kaplan-Meier: close events before right censoring on tied time.
// Keep the sole open non-overlapping episode in the historical distribution,
// but omit it from its own conditional forecast (no self influence).
function km(rows){
 const sorted=rows.filter(r=>Number.isFinite(r.days)&&r.days>=0).slice().sort((a,b)=>a.days-b.days);
 const steps=[];let n=sorted.length,s=1,i=0;
 while(i<sorted.length){const t=sorted[i].days;let events=0,censored=0;
  while(i<sorted.length&&sorted[i].days===t){if(sorted[i].event)events++;else censored++;i++}
  if(events)s*=1-events/n;
  steps.push({t,s,risk:n,events,censored});n-=events+censored;
 }
 return {steps,n:sorted.length,at(t){let x=1;for(const p of steps){if(p.t>t)break;x=p.s}return x},risk(t){return sorted.filter(r=>r.days>=t).length},median(from=0,minRisk=10){
  const base=from>0?this.at(from):1;if(base<=0)return null;
  const hit=steps.find(p=>p.t>=from&&p.s<=base*.5&&p.risk>=minRisk);
  return hit?hit.t-from:null;
 }};
}
function analyze(points,result,reason=''){
 const sample=[...result.closed,...(result.open?[result.open]:[])],c=coverage(points),closed=result.closed.length;
 // Conservative preregistered publication gate. Descriptive historical estimates,
 // not evidence of predictive validity. No extrapolation beyond supported risk sets.
 const gate=!reason&&c.years>=3&&c.ratio>=.90&&c.maxGap<=14&&sample.length>=40&&closed>=30;
 if(!gate)return {sample:sample.length,closed,gate:false,coverage:c,median:null,remaining:null,fastest:null,slowest:null,historical:[],probabilities:[]};
 const model=km(sample),median=model.median(),open=result.open;
 let remaining=null,probabilities=[];
 if(open){
  const past=km(result.closed),age=open.days,baseline=past.at(age);
  if(baseline>0&&past.risk(age)>=10){
   remaining=past.median(age);
   // Limit probabilities to horizons with at least 10 historical episodes at risk.
   probabilities=[30,90,180,365].map(h=>({h,p:past.risk(age+h)>=10?Math.max(0,Math.min(1,1-past.at(age+h)/baseline)):null}));
  }
 }
 const durations=result.closed.map(e=>e.days),historical=[30,90,180,365].map(h=>({h,p:model.risk(h)>=10?1-model.at(h):null}));
 return {sample:sample.length,closed,gate:true,coverage:c,median,remaining,fastest:Math.min(...durations),slowest:Math.max(...durations),historical,probabilities};
}
const api={BASE,LEVELS,validLevel,autoLevels,series,episodes,coverage,km,analyze};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else host.XpRecovery=api;
})(typeof globalThis!=='undefined'?globalThis:this);
