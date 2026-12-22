/* Calendario de flujos previstos y reales de Urbanitae. No añade intereses al saldo. */
(function(host){
'use strict';
const valid=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const iso=d=>d.toISOString().slice(0,10),round=n=>Math.round((n+Number.EPSILON)*100)/100,delta=(a,b)=>(Date.parse(b)-Date.parse(a))/864e5;
const n=x=>Number(x),positive=x=>Number.isFinite(n(x))&&n(x)>0;
const endOf=(y,m)=>iso(new Date(Date.UTC(y,m,0)));
function addYears(d,y){const x=new Date(d),end=new Date(Date.UTC(x.getUTCFullYear()+y,x.getUTCMonth()+1,0)).getUTCDate();return iso(new Date(Date.UTC(x.getUTCFullYear()+y,x.getUTCMonth(),Math.min(x.getUTCDate(),end))))}
function isTenerife(f){const a=f?.alt||{};return a.proyecto==='P000534'||/P000534|playa de las am[eé]ricas/i.test(String(f.nombre||''))||(/\btenerife\b/i.test(String(f.nombre||''))&&n(a.objetivo)>=9.7&&n(a.objetivo)<=9.75)}
function legacyPlan(f){const rows=f?.alt?.previstos||[];return isTenerife(f)&&rows.length>0&&rows.every(p=>/^p\d+$/.test(p.id||'')&&/cash 5,75|4 % PIYC|devoluci[oó]n del principal/i.test(p.nota||''));}
function plan(f,mode='capital'){
 const a=f?.alt||{},cost=n(f?.coste),ret=.19;
 const manual=(legacyPlan(f)?[]:(a.previstos||[])).filter(p=>valid(p.fecha)&&positive(p.importe));
 if(manual.length){return {source:'Calendario anotado de la ficha · importes netos',rows:manual.map(p=>({date:p.fecha,kind:['interes','renta','capital','salida'].includes(p.tipo)?p.tipo:'indefinido',net:round(n(p.importe)),gross:null})).sort((a,b)=>a.date.localeCompare(b.date)),provisional:false}}
 if(!isTenerife(f)||a.modalidad!=='prestamo'||!positive(cost))return {source:'Falta calendario de cobros de la ficha.',rows:[],provisional:true};
 const confirmed=valid(a.disposicion),start=confirmed?a.disposicion:a.inicio;
 if(!valid(start))return {source:'Introduce la fecha de disposición para calcular el calendario de Tenerife.',rows:[],provisional:true};
 const end=addYears(start,2);
 const dates=[];
 for(let y=+start.slice(0,4);y<=+end.slice(0,4);y++)for(const m of [3,6,9,12]){const d=endOf(y,m);if(d>start&&d<end)dates.push(d)}
 dates.push(end);
 let prev=start,bal=cost,capitalized=0;
 const rows=[];
 for(const d of dates){
  const frac=delta(prev,d)/360,mandatory=bal*.0575*frac,opt=bal*.04*frac,last=d===end;
  if(mode==='capital'){capitalized+=opt;bal+=opt;const gross=round(mandatory+(last?capitalized:0));rows.push({date:d,kind:'interes',gross,net:round(gross*(1-ret)),optional:round(opt),capitalized:round(capitalized)});}
  else {const gross=round(mandatory+opt);rows.push({date:d,kind:'interes',gross,net:round(gross*(1-ret)),optional:round(opt)});}
  if(last)rows.push({date:d,kind:'capital',gross:cost,net:cost});
  prev=d;
 }
 return {source:'P000534 · contrato 5,75 % trimestral + 4 % opcional · 24 meses · días reales/360. Retención orientativa 19 %.',start,end,rows,provisional:!confirmed,scenario:mode==='capital'?'4 % capitalizado hasta vencimiento (supuesto)':'4 % pagado en efectivo (supuesto)'};
}
function ledger(f,today,mode='capital',kind='interest'){
 const p=plan(f,mode),a=f?.alt||{};
 const actual=(a.cobros||[]).filter(x=>valid(x.fecha)&&x.fecha<=today&&(positive(x.importe)||x.tipo==='salida'&&x.importe===0&&x.perdidaConfirmada===true)).map(x=>({date:x.fecha,kind:x.tipo,net:round(n(x.importe))}));
 const interest=x=>x.kind==='interes'||x.kind==='renta',include=kind==='interest'?interest:()=>true;
 const forecast=p.rows.filter(include),real=actual.filter(include),sum=(l,d)=>round(l.filter(x=>x.date<=d).reduce((s,x)=>s+x.net,0));
 const dates=[...new Set([...(p.start?[p.start]:[]),...forecast.map(x=>x.date),...real.map(x=>x.date),...(valid(today)?[today]:[])])].sort();
 const points=dates.map(d=>({date:d,expected:sum(forecast,d),actual:d<=today?sum(real,d):null}));
 const total=l=>round(l.reduce((s,x)=>s+x.net,0));
 return {...p,kind,forecast,real,points,expected:total(forecast),due:sum(forecast,today),received:total(real),unclassified:actual.some(x=>x.kind==='salida'||x.kind==='indefinido')||p.rows.some(x=>x.kind==='salida'||x.kind==='indefinido')};
}
const api={valid,isTenerife,legacyPlan,plan,ledger};host.XpUrbanPayments=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
