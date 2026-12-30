/* Vista R110. Solo lectura: no modifica los registros de cartera ni genera órdenes. */
(function(host){
'use strict';
const START=host.XpFlows?.COMMON_BASE||'2026-12-07', END='2027-12-31', BASE=START, APPROVAL='2026-12-20';
const estimateNote='Rentabilidad estimada: aportaciones entre cierres comunes, ajustadas por fecha e importe.';
const SPECS=[
 {id:'robeco',label:'Robeco',subtitle:'Gestión activa · renta variable emergente',benchmark:'MSCI Emerging Markets · iShares S',weights:[0,1,0,0,0],proxy:false},
 {id:'rock',label:'Rock',subtitle:'Roboadvisor · cartera diversificada',benchmark:'Núcleo S70 real',kind:'s70',proxy:false},
 {id:'revolut',label:'Revolut',subtitle:'Roboadvisor · renta variable global',benchmark:'Núcleo S70 real',kind:'s70',proxy:false}
];
const ok=n=>typeof n==='number'&&Number.isFinite(n),date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const d0=s=>Date.parse(s),days=(a,b)=>(d0(b)-d0(a))/864e5,quarter=s=>s.slice(0,4)+'-'+Math.floor((Number(s.slice(5,7))-1)/3);
function getSpec(c){
 const assets=c?.fondos||[],s=String(c?.nombre||'')+' '+String(c?.id||'');
 if(assets.some(f=>String(f.isin||'').toUpperCase()==='LU0329355670')||/\brobeco\b/i.test(s))return SPECS[0];
 if(/\brock\b/i.test(s))return SPECS[1];if(/\brevolut\b/i.test(s))return SPECS[2];return null;
}
function drawdown(P,k){let top=1,dd=0;for(const p of P){top=Math.max(top,p[k]);dd=Math.min(dd,p[k]/top-1)}return dd*100}
// Rendimiento del Núcleo real: unidades históricas al cierre previo, VL propios en los cuatro fondos.
function nucleoSeries(quotes,unitsAt,today,baseDate=BASE,readFlows=null){
 const validUnits=u=>Array.isArray(u)&&u.length===4&&u.every(x=>ok(x)&&x>=0)&&u.some(x=>x>0);
 const full=(quotes||[]).filter(q=>(!host.XpFlows||host.XpFlows.coreClose(q))&&date(q.fecha)&&q.fecha>=baseDate&&q.fecha<=today&&Array.isArray(q.vl)&&q.vl.length===4&&q.vl.every(x=>ok(x)&&x>0)).sort((a,b)=>a.fecha.localeCompare(b.fecha));
 if(!full.length||full[0].fecha!==baseDate||typeof unitsAt!=='function')return {rows:[],note:'Faltan VL propios o participaciones del Núcleo S70 en la fecha base.'};
 let prev=full[0],u=unitsAt(prev.fecha),acc=1;
 if(!validUnits(u))return {rows:[],note:'Faltan participaciones históricas del Núcleo S70.'};
 const rows=[{date:prev.fecha,value:1}],same=(x,y)=>validUnits(x)&&x.every((v,i)=>Math.abs(v-y[i])<1e-8);
 let estimated=false;
 const result=note=>({rows,note,estimated});
 for(const q of full.slice(1)){
  const next=unitsAt(q.fecha);
  if(!validUnits(next))return result('Participaciones históricas del Núcleo incompletas.');
  const v0=u.reduce((sum,n,i)=>sum+n*prev.vl[i],0);
  let before=u,net=0,weighted=0,gap=null,estimatedHere=false;
  for(let t=d0(prev.fecha)+864e5;t<d0(q.fecha);t+=864e5){const day=new Date(t).toISOString().slice(0,10);if(!same(unitsAt(day),u)){gap=day;break;}}
  let events=null;try{events=typeof readFlows==='function'?readFlows(prev.fecha,q.fecha):null}catch(_){}
  // También detectar dos movimientos compensados en una fecha, aunque no varíen las unidades netas.
  if(!gap&&Array.isArray(events))gap=events.find(e=>e&&date(e.date)&&e.date>prev.fecha&&e.date<q.fecha)?.date||null;
  if(gap){
   // No crear VL en días sin valoración. Conciliar ambos extremos con el diario real.
   const fail=()=>result('Cambio de participaciones del Núcleo sin los cuatro VL del día; pendiente de conciliar el '+gap.slice(8)+'/'+gap.slice(5,7)+'.');
   if(!Array.isArray(events)||events.some(e=>!e||!date(e.date)||e.date<=prev.fecha||e.date>q.fecha||!Array.isArray(e.units)||e.units.length!==4||!e.units.every(ok)||!ok(e.value)))return fail();
   const predicted=u.slice();before=u.slice();
   for(const e of events){for(let i=0;i<4;i++){predicted[i]+=e.units[i];if(e.date<q.fecha)before[i]+=e.units[i]}
    if(e.date<q.fecha){net+=e.value;weighted+=e.value*days(e.date,q.fecha)/days(prev.fecha,q.fecha);if(e.value!==0)estimatedHere=true;}}
   // Las unidades de cierre no se sustituyen jamás por una aproximación.
   if(!same(predicted,next)||!validUnits(before))return fail();
  }
  const v1=before.reduce((sum,n,i)=>sum+n*q.vl[i],0),capital=v0+weighted,gross=1+(v1-v0-net)/capital;
  if(!(v0>0&&v1>0&&capital>0&&gross>0&&Number.isFinite(gross)))return result('Saldo o movimiento incompatible con el cálculo.');
  estimated=estimated||estimatedHere;acc*=gap?gross:v1/v0;rows.push({date:q.fecha,value:acc,...(estimated?{estimated:true}:{})});prev=q;u=next;
 }
 return result(estimated?estimateNote:'');
}
function calculate({weights,closes,flows=[],prices,today,frozenBase=null,benchmark=null,baseDate=BASE,commonDates=null}){
 const result={state:'pending',series:[],note:'La comparación usa la fecha común fijada por el titular: 07/12/2026.'};
 if(!date(today)||!date(baseDate)||today<baseDate)return result;
 const upper=today<END?today:END, qmap=new Map(), cmap=new Map();
 if(benchmark!==null){for(const x of benchmark.rows||[])if(date(x.date)&&x.date<=upper&&ok(x.value)&&x.value>0)qmap.set(x.date,x.value)}
 else for(const x of prices||[])if(date(x.date)&&x.date<=upper&&Array.isArray(x.v)&&x.v.length===4&&ok(x.v[1])&&x.v[1]>0)qmap.set(x.date,x.v[1]);
 for(const x of closes||[])if(date(x.date)&&x.date<=upper&&(x.confirmed!==false)&&(!x.legacy||x.confirmed===true)&&ok(x.value)&&x.value>=0){cmap.set(x.date,x.value)}
 const common=[...cmap.keys()].filter(f=>qmap.has(f)&&(!commonDates||commonDates.has(f))).sort();
 const base=common.includes(baseDate)&&cmap.get(baseDate)>0?baseDate:null;
 if(!base)return {...result,state:'missing',note:benchmark?.note||'Falta el cierre de la inversión o del comparador en la fecha base. Pendiente de conciliación.'};
 const v0=cmap.get(base),actualFlows=flows.filter(f=>date(f.date)&&f.date>base&&f.date<=upper);
 if(actualFlows.some(f=>!ok(f.value)))return {...result,state:'missing',base,note:'Hay movimientos sin importe conciliado.'};
 const all=common.filter(f=>f>=base),max=all.at(-1),flowMap=new Map();
 for(const f of actualFlows){if(f.date>max)continue;if(!cmap.has(f.date)||!qmap.has(f.date)||(commonDates&&!commonDates.has(f.date)))return {...result,state:'missing',base,note:'Hay movimientos sin cierre común: completa los registros antes de comparar.'};flowMap.set(f.date,(flowMap.get(f.date)||0)+f.value)}
 let a=1,b=1,oldA=v0,oldB=v0,prev=base;
 const P=[{date:base,a,b,va:v0,vb:v0}];
 for(const f of all.slice(1)){
  const gross=qmap.get(f)/qmap.get(prev),raw=oldB*gross,flow=flowMap.get(f)||0,va=cmap.get(f),vb=raw+flow;
  if(oldA<=0||oldB<=0||raw<=0||va-flow<0||vb<0)return {...result,state:'missing',base,note:'Saldo o movimiento incompatible con el cálculo. Revisa los cierres.'};
  a*=((va-flow)/oldA);b*=gross;
  P.push({date:f,a,b,va,vb});oldA=va;oldB=vb;prev=f;
 }
 if(P.length<2)return {...result,state:'base',base,v0,series:P,note:'Base disponible. Falta un segundo cierre común.'+(benchmark?.note?' '+benchmark.note:'')};
 const z=P.at(-1),elapsed=days(base,z.date),unmatched=actualFlows.some(f=>f.date>z.date),stale=days(z.date,upper)>7;
 // El rendimiento acumulado solo es estimado si incluye el puente hasta este cierre.
 const estimated=!!benchmark?.rows?.find(r=>r.date===z.date)?.estimated;
 const bnote=benchmark?.note||'',estimateOnly=bnote===estimateNote;
 const benchmarkNote=estimateOnly&&!estimated?'':bnote;
 return {state:today>END?'review':'observing',base,date:z.date,series:P,v0,actual:(z.a-1)*100,ref:(z.b-1)*100,
 delta:(z.a-z.b)*100,eur:z.va-z.vb,actualDD:drawdown(P,'a'),refDD:drawdown(P,'b'),elapsed,
 estimated,partial:unmatched||stale||estimated||!!benchmarkNote,note:[benchmarkNote,unmatched?'Hay movimientos posteriores al corte.':'',stale?'Último cierre común desactualizado.':''].filter(Boolean).join(' ')};
}
// Histórico separado: primera coincidencia verificable de los dos instrumentos.
function firstCommon(closes,quotes,unitsAt=null){
 const eligible=new Set(closes.filter(r=>date(r.date)&&r.value>0&&(!r.legacy||r.exactQuote)).map(r=>r.date));
 for(const q of [...(quotes||[])].sort((a,b)=>a.fecha.localeCompare(b.fecha))){
  if(!eligible.has(q.fecha)||!Array.isArray(q.vl)||q.vl.length!==4)continue;
  if(unitsAt){const u=unitsAt(q.fecha);if(q.vl.every(x=>ok(x)&&x>0)&&Array.isArray(u)&&u.length===4&&u.every(x=>ok(x)&&x>=0)&&u.some(x=>x>0))return q.fecha}
  else if(ok(q.vl[1])&&q.vl[1]>0)return q.fecha;
 }return null;
}
function view({carts,quotes,docs,today,flows,bases={},unitsAt,commonDates=null,readFlows=null}){
 const found=new Map();for(const c of carts||[]){const spec=getSpec(c);if(!spec)continue;if(found.has(spec.id))found.set(spec.id,null);else found.set(spec.id,c)}
 const upper=today<END?today:END,benchmark=nucleoSeries(quotes,unitsAt,upper,BASE,readFlows);
 const price=(quotes||[]).filter(q=>flows.confirmedRecord(q)&&flows.ownIndex(q,1)).map(q=>({date:q.fecha,v:q.vl})).filter(q=>Array.isArray(q.v)&&q.v.length===4);
 const items=SPECS.map(spec=>{
  const c=found.get(spec.id);if(!c)return {...spec,c:null,calc:{state:'missing',note:found.has(spec.id)?'Hay más de una cartera con esta identificación.':'Cartera no identificada en los datos locales.'}};
  let data,latest,calc;
  try{
   if(spec.id==='robeco'){
    const asset=(c.fondos||[]).find(x=>String(x.isin||'').toUpperCase()==='LU0329355670')||((c.fondos||[]).length===1?c.fondos[0]:null);
    if(!asset||!(Number(asset.part)>0))throw Error('Faltan las participaciones de Robeco.');
    const closes=(quotes||[]).filter(q=>flows.assetClose(q,asset.id)&&q.fecha>=BASE&&q.fecha<=today).map(q=>({date:q.fecha,value:q.otros[asset.id]*Number(asset.part)})).sort((a,b)=>a.date.localeCompare(b.date));
    latest=closes.at(-1);

    const raw=flows.live(docs).filter(r=>r.account===c.id||r.to===c.id).filter(r=>r.kind!=='mark');
    // Históricos por VL x unidades actuales. Si hay cambios de unidades durante el periodo, se necesitan cierres reales.
    const changes=[...(asset.aportes||[]),...(asset.partHist||[]).filter(h=>+h.part!==+h.anterior)];
    const buy=changes.some(a=>a.fecha>START&&a.fecha<=upper);
    if(buy||raw.some(r=>r.date>START&&r.date<=upper))calc={state:'missing',note:'Hay cambios de capital en Robeco; se necesitan saldos históricos reconciliados.'};
    else {calc=calculate({weights:spec.weights,closes,prices:price,today,frozenBase:bases[spec.id],commonDates});if(calc.base&&(changes.some(a=>a.fecha>calc.base&&a.fecha<=upper)||raw.some(r=>r.date>calc.base&&r.date<=upper)))calc={state:'missing',base:calc.base,note:'Hay cambios de capital en Robeco desde la base; se necesitan saldos históricos reconciliados.'}}
   }else{
    data=flows.external(c,quotes,docs,today);
    // Los cierres de fondos más efectivo y los saldos totales son alternativas.
    // Una discrepancia sin conciliar impide emitir un veredicto.
    const conflict=data.closes.some(r=>r.date>=BASE&&r.date<=upper&&r.conflict);
    const last=data.closes.filter(r=>r.date>=BASE&&r.confirmed).at(-1);latest=last?{date:last.date,value:last.money/100,confirmed:true}:null;
    const closes=data.closes.filter(r=>r.confirmed&&r.date>=BASE).map(r=>({date:r.date,value:r.money/100,confirmed:true})),cashFlows=data.payments.map(r=>({date:r.date,value:r.money/100}));
    calc=calculate({closes,flows:cashFlows,prices:price,benchmark,today,frozenBase:bases[spec.id],commonDates});
    if(conflict)calc={...calc,partial:true,note:'Hay saldos distintos para el mismo cierre. Revisa la cartera.'};
   }
  }catch(e){calc={state:'missing',note:'No se pudieron conciliar los datos de esta cartera.'}}
  return {...spec,c,latest,calc};
 });
 return items.map(withCorrelation);
}
// Correlación. Los VL diarios no se calculan a la misma hora (Robeco va un día por delante del
// indexado emergente), así que la medida propia usa variaciones de cuatro semanas y espera 52 cierres semanales.
// Hasta entonces se enseña una estimación histórica: composición del 08/12/2026, pesos constantes,
// 89 meses de índices en euros (Curvo, 05/2019–10/2026). Robeco se aproxima con el MSCI Emerging Markets.
const CORR=Object.freeze({minWeeks:52,span:4,minWindows:40,high:.9,mid:.7});
const HIST=Object.freeze({'robeco|em':[.95,.99],'rock|nucleo':.99,'revolut|nucleo':.99});
const NAMES={em:'Emergentes indexado',nucleo:'Núcleo S70'};
const DAY=864e5,monday=s=>{const t=d0(s);return t-((new Date(t).getUTCDay()+6)%7)*DAY};
function correlation(A,B){
 const other=new Map((B||[]).filter(p=>date(p.date)&&ok(p.value)&&p.value>0).map(p=>[p.date,p.value])),week=new Map();
 for(const p of (A||[]).filter(p=>date(p.date)&&ok(p.value)&&p.value>0&&other.has(p.date)).sort((x,y)=>x.date.localeCompare(y.date)))week.set(monday(p.date),[p.value,other.get(p.date)]);
 const x=[],y=[];
 for(const [t,v] of week){const w=week.get(t-CORR.span*7*DAY);if(w){x.push(v[0]/w[0]-1);y.push(v[1]/w[1]-1)}}
 const out={weeks:week.size,windows:x.length,value:null};
 if(week.size<CORR.minWeeks||x.length<CORR.minWindows)return out;
 const mean=L=>L.reduce((a,b)=>a+b,0)/L.length,mx=mean(x),my=mean(y);let xy=0,xx=0,yy=0;
 for(let i=0;i<x.length;i++){xy+=(x[i]-mx)*(y[i]-my);xx+=(x[i]-mx)**2;yy+=(y[i]-my)**2}
 return xx>0&&yy>0?{...out,value:Math.max(-1,Math.min(1,xy/Math.sqrt(xx*yy)))}:out;
}
function corrLabel(v){const n=Array.isArray(v)?v[0]:v;return !ok(n)?'':n>=CORR.high?'Casi lo mismo':n>=CORR.mid?'Parecido':'Distinto'}
// Solo la pareja que se compara: cada producto con su comparador, sobre los mismos cierres de su gráfica.
function withCorrelation(x){
 const P=x.calc?.series||[],id=x.kind==='s70'?'nucleo':'em',side=k=>P.map(p=>({date:p.date,value:p[k]}));
 const own=correlation(side('a'),side('b')),measured=own.value!==null,value=measured?own.value:HIST[x.id+'|'+id]??null;
 return {...x,corr:{id,label:NAMES[id],value,measured,weeks:own.weeks,text:corrLabel(value)}};
}
// Fondos en estudio para el Núcleo, sin dinero. Cada uno se compara con el fondo al que quitaría peso (regla AD-1:
// 10 % de la bolsa a costa del World). Empieza en el primer cierre común desde el 07/12; no se rellena ningún VL que falte.
// Decide AD-1 con el histórico: esta comparación diaria es informativa. hist: índice menos TER frente a World, 89 meses (Curvo);
// MSCI Europe para Europa y MSCI USA como aproximación del S&P 500 (proxy).
const CANDIDATES=Object.freeze([Object.freeze({id:'europa',label:'iShares Europa',subtitle:'IE00BDRK7L36 · indexado de Europa · 0,10 % anual',field:'euVL',rule:'Europa',index:0,ref:'World indexado',hist:.85}),
 Object.freeze({id:'sp500',label:'iShares S&P 500',subtitle:'IE000N4ZYX28 · indexado de EE. UU. · 0,05 % anual',field:'usVL',rule:'EEUU',proxy:'MSCI USA',index:0,ref:'World indexado',hist:.99})]);
function candidates({quotes,docs,today,flows}){
 const upper=today<END?today:END,within=f=>date(f)&&f>=BASE&&f<=upper;
 return CANDIDATES.map(x=>{
  const closes=Object.values(docs||{}).filter(d=>flows.confirmedRecord(d)&&within(d.fecha)&&+d[x.field]>0).map(d=>({date:d.fecha,value:+d[x.field]})).sort((a,b)=>a.date.localeCompare(b.date));
  const rows=(quotes||[]).filter(q=>flows.confirmedRecord(q)&&within(q.fecha)&&flows.ownIndex(q,x.index)&&Array.isArray(q.vl)&&+q.vl[x.index]>0).map(q=>({date:q.fecha,value:+q.vl[x.index]})).sort((a,b)=>a.date.localeCompare(b.date));
  const refDates=new Set(rows.map(r=>r.date)),base=closes.find(c=>refDates.has(c.date))?.date;
  const calc=base?calculate({closes,prices:[],benchmark:{rows},today,baseDate:base}):{state:'missing',series:[],note:'Falta un día con el VL de este fondo y el del World.'};
  const P=calc.series||[],own=correlation(P.map(p=>({date:p.date,value:p.a})),P.map(p=>({date:p.date,value:p.b}))),measured=own.value!==null,value=measured?own.value:x.hist;
  return {...x,calc,corr:{label:x.ref,value,measured,weeks:own.weeks,text:corrLabel(value)}};
 });
}
// Los saldos ya incluyen gastos cargados. Solo se neutralizan flujos externos.
// El periodo fijo 07/12/2026–31/12/2027 no contiene ningún 29 de febrero.
const MONITOR=Object.freeze({targetPP:1,minDays:365,tiePP:0.005});
function assess(r){
 const wait={tone:'neutral',label:'Datos pendientes',detail:'Faltan cierres comunes',pass:null,annualPP:null};
 if(r?.estimated&&[r.actual,r.ref,r.delta].every(ok))return {...wait,label:'Comparación estimada',detail:'Ajustada por aportaciones'};
 if(!r||r.partial||![r.actual,r.ref,r.delta,r.eur,r.elapsed].every(ok)||r.elapsed<=0||
    r.actual< -100||r.ref< -100)return {...wait,detail:r?.note?'':'Pendiente de conciliación'};
 const eps=1e-10;
 if(r.elapsed<MONITOR.minDays){
  const label=r.actual<=eps?'Sin beneficio':r.delta>eps?'Por encima':r.delta< -eps?'Por debajo':'En línea';
  return {...wait,label,tone:r.actual< -eps||r.delta< -eps?'neg':'neutral',detail:'Provisional · '+r.elapsed+' de 365 días'};
 }
 // Diferencia de dos rentabilidades compuestas, antes de redondear.
 const annual=p=>100*Math.expm1(Math.log1p(p/100)*365/r.elapsed);
 const annualPP=annual(r.actual)-annual(r.ref);
 if(!ok(annualPP))return wait;
 const pass=r.actual>eps&&annualPP>=MONITOR.targetPP-eps;
 const label=r.actual<=eps?'Sin beneficio':pass?'Cumple el objetivo':annualPP< -eps?'Resta valor':'Ventaja insuficiente';
 return {pass,annualPP,label,tone:pass?'pos':r.actual< -eps||annualPP< -eps?'neg':'neutral',detail:r.state==='review'?'Cierre de cuarentena':'Provisional'};
}
// Tres salidas: quitar, seguir o plantear más dinero. Seguir es la regla del titular del 20/12/2026.
// Para invertir más, la ventaja se mide también a igual riesgo: beta frente al comparador (misma estimación
// histórica; Robeco 1, según su ficha) y un 2,25 % para el dinero sin riesgo.
const CRITERIA=Object.freeze({stayPP:MONITOR.targetPP,morePP:3,rf:2.25,beta:Object.freeze({robeco:1,rock:.98,revolut:1.22})});
function verdict(r,id){
 const m=assess(r),value=r?.series?.at?.(-1)?.va,beta=CRITERIA.beta[id]??1;
 const out={action:'wait',tone:'neutral',label:'Sigue en cuarentena',annualPP:m.annualPP,riskPP:null,
  stayEUR:ok(value)?value*CRITERIA.stayPP/100:null,moreEUR:ok(value)?value*CRITERIA.morePP/100:null,beta,daysLeft:ok(r?.elapsed)?Math.max(0,MONITOR.minDays-r.elapsed):null};
 if(m.pass===null)return {...out,text:out.daysLeft>0&&!r.partial?'Quedan '+out.daysLeft+' días para poder decidir.':'Faltan datos conciliados para decidir.'};
 const year=p=>100*Math.expm1(Math.log1p(p/100)*365/r.elapsed),ref=year(r.ref);
 out.riskPP=year(r.actual)-(CRITERIA.rf+beta*(ref-CRITERIA.rf));
 if(!m.pass)return {...out,action:'remove',tone:'neg',label:'Quitar',text:r.actual<=1e-10?'No ha ganado dinero en el periodo.':'No llega a +1 pp anual sobre su comparador.'};
 if(m.annualPP>=CRITERIA.morePP-1e-10&&out.riskPP>=CRITERIA.morePP-1e-10)return {...out,action:'more',tone:'pos',label:'Candidato a más dinero',text:'Gana al menos +3 pp al año, también a igual riesgo. Decides tú, dentro del límite del satélite.'};
 return {...out,action:'stay',label:'Sigue en cuarentena',text:'Cumple +1 pp, pero no llega a +3 pp a igual riesgo. Sin dinero nuevo.'};
}
function monitor(r){
 const P=(r?.series||[]).filter(p=>p&&date(p.date)&&ok(p.a)&&ok(p.b)).slice().sort((a,b)=>a.date.localeCompare(b.date));
 const points=P.filter(p=>p.date>r.base), seen=new Set(),diffs=[];
 for(const p of points){if(seen.has(p.date))continue;seen.add(p.date);diffs.push({date:p.date,pp:(p.a-p.b)*100})}
 const n=diffs.length,up=diffs.filter(p=>p.pp>=MONITOR.tiePP),down=diffs.filter(p=>p.pp<=-MONITOR.tiePP),equal=n-up.length-down.length;
 const maxUp=up.reduce((a,b)=>!a||b.pp>a.pp?b:a,null),maxDown=down.reduce((a,b)=>!a||b.pp<a.pp?b:a,null);
 return {n,up:up.length,down:down.length,equal,upPct:n?up.length/n*100:null,downPct:n?down.length/n*100:null,maxUp,maxDown,...assess(r)};
}
function review(r,today,id){
 if(today<=END)return null;
 const m=assess(r);
 if(r.state!=='review'||m.pass===null||!date(r.date)||r.date>END||days(r.date,END)>7)return {tone:'neutral',label:'Revisar datos',text:'Faltan cierres o conciliación para decidir.'};
 if(id&&verdict(r,id).action==='more')return {tone:'pos',label:'Revisar ampliación',text:'Supera +3 pp al año, también a igual riesgo. La decisión es manual.'};
 return m.pass?{tone:'pos',label:'Revisar continuidad',text:'Cumple ambos criterios. Se mantiene la revisión manual.'}:
 {tone:'neg',label:'Revisar consolidación',text:'Antes de decidir, revisar los costes y la fiscalidad de salida.'};
}
const api={candidates,CANDIDATES,verdict,CRITERIA,correlation,corrLabel,CORR,HIST,monitor,MONITOR,review,START,END,BASE,APPROVAL,SPECS,getSpec,nucleoSeries,firstCommon,calculate,view};host.XpQuarantine=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
