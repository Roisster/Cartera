/* Shadow S10. No acceso al diario, las órdenes, sus fechas fijadas o el motor de asignación real.
   El cálculo de pares no recibe VL de ejecución. La liquidación los consume en otra fase. */
(function(host){
'use strict';
const names=['World','Emergentes','Small Cap','Global Bond'];
const arms=[0,5,8],sum=a=>a.reduce((s,x)=>s+x,0),dot=(a,b)=>sum(a.map((x,i)=>x*b[i]));
const date=s=>typeof s==='string'&&/^\d{4}-\d\d-\d\d$/.test(s)&&Number.isFinite(Date.parse(s))&&new Date(s).toISOString().slice(0,10)===s;
const shift=(day,n)=>new Date(Date.parse(day)+n*86400000).toISOString().slice(0,10);
const ok=(b,msg='Datos de Shadow incompletos')=>{if(!b)throw Error(msg)};
const positive=x=>Number.isFinite(x)&&x>0, vector=a=>Array.isArray(a)&&a.length===4;
const weights=w=>[.8*w,.1*w,.1*w,1-w];
const euro=n=>new Intl.NumberFormat('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:'always'}).format(n)+' €';
const signed=n=>Math.abs(n)<.005?'0,00 €':(n>0?'+':'−')+euro(Math.abs(n));
const pct=n=>(100*n).toFixed(2).replace('.',',').replace('-','−')+' %';
const fmt=d=>date(d)?d.split('-').reverse().join('/'):'—';
const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
function allocate(s,r){
 const {marks,amount,ip,vix}=r;
 ok(!s.transit&&!s.pending&&!s.awaiting,'El ciclo anterior sigue abierto');
 ok(vector(marks)&&marks.every(positive)&&positive(ip)&&Number.isSafeInteger(amount)&&amount>=0&&positive(vix));
 ok(vector(s.units)&&s.units.every(n=>Number.isFinite(n)&&n>=0)&&Number.isFinite(s.base)&&s.base>=0&&s.w>=0&&s.w<=1);
 const val=marks.map((x,i)=>x*s.units[i]),money=amount/100,W=sum(val)+money,base=s.base+money/ip;
 ok(W>0);
 const col=1-.70*ip*base/W,miedo=vix>30&&col>=.10,goal=weights(s.w);
 const missing=goal.map((w,i)=>Math.max(0,w*W-val[i]));
 const bond=miedo?0:Math.min(money,missing[3]),need=sum(missing.slice(0,3)),available=money-bond,fill=Math.min(need,available);
 const flow=missing.slice(0,3).map((x,i)=>(need?fill*x/need:0)+(available-fill)*[.8,.1,.1][i]).concat(bond);
 const cents=flow.map(x=>x<1-1e-10?0:Math.floor(x*100+1e-7));
 ok(sum(cents)<=amount&&(!miedo||!cents[3]));
 const post=val.map((v,i)=>v+cents[i]/100),drift=Math.max(...post.map((v,i)=>Math.abs(v/sum(post)-goal[i])));
 return {cents,post,W,drift,goal,col,miedo,vix,base,w:Math.min(1,Math.max(0,8*col/3))};
}
// Previsión causal de pares: usa únicamente valores confirmados y compras
// proyectadas. No autoriza ni promete traspasos. Excluye cualquier fondo comprado.
function preplan({values,cents,w,miedo=false}){
 ok(vector(values)&&values.every(v=>Number.isFinite(v)&&v>=0)&&vector(cents)&&cents.every(n=>Number.isSafeInteger(n)&&n>=0)&&Number.isFinite(w)&&w>=0&&w<=1,'Plan conjunto no válido');
 const post=values.map((v,i)=>v+cents[i]/100),W=sum(post),goal=weights(w);
 if(!(W>0))return {pairs:[],drift:0};
 const drift=Math.max(...post.map((v,i)=>Math.abs(v/W-goal[i])));
 if(miedo||drift<=.05+1e-12)return {pairs:[],drift};
 const left=post.map((v,i)=>cents[i]?0:Math.max(0,v-W*goal[i])),need=post.map((v,i)=>Math.max(0,W*goal[i]-v)),all=[],pairs=[];
 for(let i=0;i<4;i++)for(let j=0;j<4;j++)if(i!==j&&left[i]&&need[j])all.push({i,j,sw:i>=2&&j>=2,max:Math.min(left[i],need[j])});
 all.sort((a,b)=>Number(b.sw)-Number(a.sw)||b.max-a.max||a.i-b.i||a.j-b.j);
 for(const {i,j,sw} of all){const n=Math.floor(Math.min(left[i],need[j],values[i])*100+1e-7);if(n<100)continue;left[i]-=n/100;need[j]-=n/100;pairs.push({i,j,sw,cents:n})}
 return {pairs,drift};
}
function schedule(s,r,gap,a,lines){
 const {ops,first,limit,marks}=r;
 ok(arms.includes(gap)&&vector(ops)&&date(first)&&date(limit)&&first<limit&&vector(lines),'Falta el calendario de S10');
 const busy=['','','',''],buys=[],pairs=[],skipped=[];
 ops.forEach((op,i)=>{
  ok(op.length&&op.every((d,k)=>date(d)&&d>=first&&d<limit&&(!k||d>op[k-1])),'Calendario del fondo incompleto');
  if(!a.cents[i])return;
  const l=lines[i],ix=op.findIndex(d=>d>=l.send),nav=op[ix+(i!==3?1:0)],book=op[ix+[3,3,2,1][i]];
  ok(l.i===i&&date(l.send)&&l.send>=first&&ix>=0&&nav&&book&&book===l.exec&&['N','A','K','U'].includes(l.via),'Fecha S10 fuera del ciclo');
  ok(!(a.miedo||a.col<.10)||ix===0,'La señal contradice el freno');
  buys.push({i,cents:a.cents[i],send:l.send,admit:op[ix],nav,book,via:l.via});
  busy[i]=book;
 });
 if(gap&&!a.miedo&&a.drift>.05+1e-12){
  const dv=a.post.map((x,i)=>x-a.W*a.goal[i]),left=dv.map((x,i)=>r.excludeSources?.includes(i)?0:Math.max(0,x)),need=dv.map(x=>Math.max(0,-x)),all=[];
  const reserve=[0,0,0,0];
  for(let i=0;i<4;i++)for(let j=0;j<4;j++)if(i!==j&&left[i]&&need[j])all.push({i,j,sw:i>=2&&j>=2,max:Math.min(left[i],need[j])});
  all.sort((a,b)=>Number(b.sw)-Number(a.sw)||b.max-a.max||a.i-b.i||a.j-b.j);
  for(const {i,j,sw} of all){
   const amount=Math.min(left[i],need[j],s.units[i]*marks[i]);
   if(amount<1)continue;
   ok(!a.cents[i]);left[i]-=amount;need[j]-=amount;
   const source=ops[i],dest=ops[j],end=busy[i]>busy[j]?busy[i]:busy[j];
   const send=end?source.find(d=>d>end):first,ix=send?source.findIndex(d=>d>=send):-1;
   let sell=ix<0?null:source[ix+1],buy;
   if(sell&&sw){sell=source.slice(ix+1).find(d=>dest.includes(d));buy=sell}
   else if(sell)buy=dest.filter(d=>d>sell)[gap-1];
   const book=buy&&dest[dest.indexOf(buy)+(j<2?2:1)];
   if(!book||book>=limit){skipped.push({i,j,amount});continue}
   const qty=amount/marks[i];reserve[i]+=qty;
   ok(reserve[i]<=s.units[i]+1e-8&&send>end&&sell>=source[ix]&&buy>=sell);
   pairs.push({i,j,sw,qty,send,admit:source[ix],sell,buy,book,gap:sw?0:gap});
   busy[i]=busy[j]=book;
  }
 }
 return {first,limit,gap,base:a.base,w:a.w,prior:s.w,col:a.col,miedo:a.miedo,vix:a.vix,drift:a.drift,amount:r.amount,buys,pairs,skipped};
}
function settle(s,plan,asof,price){
 ok(date(asof)&&asof>=plan.first&&!s.transit&&!s.pending&&!s.awaiting,'Falta cerrar el ciclo anterior');
 const u=s.units.slice(),cash=s.cash+plan.amount/100;
 let pending=0,spent=0,transit=0,volume=0,n=0,switches=0,awaiting=0;
 function quote(i,d){
  ok(d<=asof);
  const x=price(i,d);ok(positive(x),'Falta el VL de '+names[i]+' del '+fmt(d));return x;
 }
 for(const b of plan.buys){
  ok(Number.isSafeInteger(b.cents)&&b.cents>0&&date(b.nav)&&plan.first<=b.send&&b.send<=b.admit&&b.admit<=b.nav&&b.nav<=b.book&&b.book<plan.limit,'Compra simulada no válida');
  const value=b.cents/100;
  if(b.nav>asof){pending+=value;continue}
  u[b.i]+=value/quote(b.i,b.nav);spent+=value;
 }
 for(const p of plan.pairs){
  ok(plan.gap&&positive(p.qty)&&p.i!==p.j&&p.sw===(p.i>=2&&p.j>=2)&&p.gap===(p.sw?0:plan.gap)&&!plan.miedo&&plan.drift>.05+1e-12&&
   plan.first<=p.send&&p.send<=p.admit&&p.admit<p.sell&&(p.sw?p.sell===p.buy:p.sell<p.buy)&&p.buy<p.book&&p.book<plan.limit,'Traspaso simulado no válido');
  if(p.sell>asof){awaiting++;continue}
  const value=p.qty*quote(p.i,p.sell);
  u[p.i]-=p.qty;volume+=value;
  if(p.buy>asof){transit+=value;continue}
  u[p.j]+=value/quote(p.j,p.buy);n++;if(p.sw)switches++;
 }
 ok(u.every(v=>Number.isFinite(v)&&v>=-1e-8)&&cash-spent-pending>=-1e-7,'Libro simulado descuadrado');
 return {units:u.map(v=>Math.max(0,v)),cash:Math.max(0,cash-spent),pending,transit,volume:s.volume+volume,
  n:s.n+n,switches:s.switches+switches,awaiting,base:plan.base,w:plan.w,omitted:s.omitted+plan.skipped.length};
}
const init=seed=>({units:seed.units.slice(),cash:0,volume:0,transit:0,pending:0,n:0,switches:0,omitted:0,base:seed.base,w:seed.w});
function value(s,marks){return dot(s.units,marks)+s.cash+s.transit}
const vl=x=>positive(x)?' ('+x.toFixed(6).replace('.',',')+' €)':'';
const label=g=>g?'TR '+g:'S70/VIX';
const study=[
 {gap:0,final:332910.97422924807,net:286975.0111873511,low:-.34528596851484816,rv:.811859974093025,tir:.09717227611718274,vol:.12290542420855496,c30:6,n:0,sw:0,turn:0,miss:0},
 {gap:5,final:376630.3984495747,net:318890.19086818956,low:-.2981170501092869,rv:.9052074926019372,tir:.10899938431420787,vol:.132168697666284,c30:0,n:35,sw:17,turn:56003.43703354016,miss:19},
 {gap:8,final:377102.6042038417,net:319234.90106880444,low:-.2991806481019016,rv:.9039808146775229,tir:.10911884632635392,vol:.1318666774008778,c30:0,n:35,sw:17,turn:53189.33174590835,miss:19}
];
const api={allocate,schedule,settle,init,value,study,preplan};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
// Pure replay. One frozen schedule per scenario and payroll, even after VL corrections.
function replay({seed,history,today,plans,make,stored}){
 ok(date(seed.day)&&date(today)&&seed.day<=today&&vector(seed.units)&&seed.units.every(x=>Number.isFinite(x)&&x>=0)&&positive(seed.base)&&Number.isFinite(seed.w)&&seed.w>=0&&seed.w<=1);
 ok(vector(history),'Sin series de los cuatro fondos');
 const quotes=history.map(list=>{
  const q=new Map();
  for(const [d,p] of list)if(date(d)&&d<=today&&positive(p)){
   ok(!q.has(d)||q.get(d)===p,'Hay cierres contradictorios');q.set(d,p);
  }
  return q;
 });
 const common=[...quotes[0].keys()].filter(d=>d>=seed.day&&quotes.every(q=>q.has(d))).sort();
 const last=common.at(-1),price=(i,d)=>quotes[i].get(d);
 ok(last&&common[0]===seed.day,'Falta el cierre común de partida');
 const seedMarks=quotes.map(q=>q.get(seed.day));
 if(seed.marks)ok(vector(seed.marks)&&seed.marks.every((v,i)=>v===seedMarks[i]),'Cambió un VL de partida. Se conserva el registro.');
 const start=dot(seed.units,seedMarks);
 ok(positive(start),'Sin saldo de partida');
 let states=arms.map(()=>init(seed)),added=0,previous=seed.day;
 const cycles=[],next={},worst=arms.map(()=>null);
 let trackedFrom=seed.day,ipFor=seed.ipca;
 const track=(ss,d,ip)=>{
  if(!positive(ip))return;
  const marks=quotes.map(q=>q.get(d));
  ss.forEach((s,i)=>{const def=value(s,marks)/(s.base*ip)-1;
   if(Number.isFinite(def))worst[i]=worst[i]===null?def:Math.min(worst[i],def)});
 };
 for(const plan of plans){
  const {first,limit,amount,ip,vix,stamp}=plan;
  if(first>today)break;
  ok(date(first)&&date(limit)&&first>=previous&&first>seed.day&&first<limit,'Ciclos incompatibles');
  previous=limit;
  const frozen=stored[first];
  const stampNow=JSON.stringify([stamp,amount,ip,vix,limit]);
  if(frozen)ok(date(frozen.seen)&&frozen.seen>=first&&frozen.seen<=today&&frozen.stamp===stampNow,'El plan de '+fmt(first)+' cambió después del registro de Shadow');
  const batch=frozen||{stamp:stampNow,seen:today,late:plan.late,plans:make(states,plan,price)};
  ok(batch.plans?.length===3&&batch.plans.every((p,i)=>p.gap===arms[i]&&p.first===first&&p.limit===limit&&p.amount===amount),'Registro de Shadow no válido');
  next[first]=batch;
  ok(last>=first||limit>today,'Falta el cierre del ciclo anterior');
  // Observe common closes only, with the frozen portfolio and the IPCA known for each cycle.
  for(const d of common)if(d>=trackedFrom&&d<first)track(states,d,ipFor);
  if(last>=first){
   const initial=states;
   for(const d of common)if(d>=first&&d<limit)track(initial.map((s,i)=>settle(s,batch.plans[i],d,price)),d,ip);
   states=initial.map((s,i)=>settle(s,batch.plans[i],last,price));added+=amount/100;
   ipFor=ip;trackedFrom=limit;
  }else trackedFrom=first;
  // Los VL ejecutados se leen a posteriori. No se incluyen en el objeto congelado.
  const observed=(i,d)=>d<=last?price(i,d):null;
  cycles.push({...batch,plans:batch.plans.map(p=>({...p,
   buys:p.buys.map(v=>({...v,price:observed(v.i,v.nav)})),
   pairs:p.pairs.map(v=>({...v,exit:observed(v.i,v.sell),entry:observed(v.j,v.buy)}))
  }))});
  if(last<first)break;
  if(limit<=today&&last<limit&&batch.plans.some(p=>p.buys.some(b=>b.nav>last)||p.pairs.some(t=>t.buy>last)))
   throw Error('Cierres pendientes del ciclo anterior');
 }
 for(const d of common)if(d>=trackedFrom)track(states,d,ipFor);
 const finalMarks=quotes.map(q=>q.get(last));
 const rows=states.map((s,i)=>({...s,gap:arms[i],balance:value(s,finalMarks),invested:dot(s.units,finalMarks),equity:dot(s.units.slice(0,3),finalMarks),deficit:positive(ipFor)?value(s,finalMarks)/(s.base*ipFor)-1:null,worstDeficit:worst[i]}));
 for(const row of rows){
  ok(positive(row.balance));row.profit=row.balance-start-added;row.delta=row.balance-rows[0].balance;
 }
 return {rows,cycles,next,last,start,added,day:seed.day};
}
api.replay=replay;
if(!host?.document)return;
const tag='xp.shadow.s10.v2.';
let engine=null,preparing=null,bad=false,request=0,openDetails=new Set();
// Use a separate Kalman bank on cold starts. Loading a bank in the live plan
// would call its refresh and could pin a real date. Here there is no planner UI.
async function isolated(){
 const f=host.document.createElement('iframe');f.hidden=true;f.title='Cálculo local de Shadow';f.setAttribute('aria-hidden','true');
 host.document.body.appendChild(f);
 try{
  const w=f.contentWindow;
  const base=w.document.createElement('base');base.href=host.document.baseURI;w.document.head.appendChild(base);
  for(const key of ['XpCortesVL','XPFiltro115','XpOrdenX11','XpCoord15','XpC18','XPRevision118','XPSelector120'])w[key]=host[key];
  for(const path of ['xp-kalman115.js?v=120s10','xp-plan115.js?v=120s10']){
   await new Promise((resolve,reject)=>{
    const el=w.document.createElement('script');el.src=new URL('./'+path,host.document.baseURI).href;
    el.onload=resolve;el.onerror=reject;w.document.head.appendChild(el);
   });
  }
  await w.XPPlan115.load();ok(w.XPPlan115.status().ready);
  return w;
 }catch(e){f.remove();throw e}
}
function runtime(redraw){
 if(host.XPPlan115.status().ready)return host;
 if(engine)return engine;
 if(!preparing&&!bad){
  preparing=isolated().then(w=>{engine=w},()=>{bad=true}).finally(()=>{preparing=null;redraw()});
 }
 throw Error(bad?'S10 pendiente de los datos de Kalman. Vuelve a abrir la app.':'Preparando XP-BRAIN v120-S10…');
}
function usSeries(first){
 const us=host.XPKalman115.us.slice(),last=host.XPPlan115.status().last;
 const extra=JSON.parse(host.localStorage.getItem('xp.115.factores')||'[]');
 for(const [dateUS,factor,v] of extra){
  if(dateUS>last||dateUS>=first)break;
  ok(date(dateUS)&&dateUS>us.at(-1)[0]&&factor>.7&&factor<1.3&&v>=8&&v<=90,'Revisa los cierres de EE. UU.');
  us.push([dateUS,us.at(-1)[1]*factor,v]);
 }
 return us.filter(q=>q[0]<first);
}
function makeBatch(raw,states,r,price,redraw){
 const {opens,pending,cuts}=host.XPPlan115.agenda(r.cal);
 ok(cuts.every((d,i)=>date(d)&&d<r.first&&positive(price(i,d))),'Falta el segundo cierre previo de algún fondo');
 const marks=cuts.map((d,i)=>price(i,d)),p={...r,marks,ops:opens};
 const memo=new Map();
 return states.map((s,k)=>{
  const a=allocate(s,p),cash=a.cents;
  const key=JSON.stringify([cash,a.miedo,a.col<.1]);
  if(!memo.has(key)){
   let lines;
   if(a.miedo||a.col<.10||!sum(cash)){
    lines=opens.map((o,i)=>({i,send:r.first,exec:o[[3,3,2,1][i]],via:'N'}));
   }else{
    const w=runtime(redraw);
    ok(typeof host.XPCierres105==='function'&&Array.isArray(raw.vix)&&host.XPBrain118&&host.XPPrecio119P&&host.XPSignalAt118,'Faltan componentes de S10');
    ok(host.XPSelector120&&w.XPSelector120&&host.XPRevision118?.version==='119-P','Selector v120-S10 no disponible');
    const series=host.XPCierres105(raw.history,r.first).map((xs,i)=>xs.filter(q=>q[0]<=cuts[i]));
    const out=w.XPPlan115.model({series,cal:r.cal,cash,x9:{col:a.col,vix:r.vix,miedo:a.miedo},opens,pending,cuts,
     us:usSeries(r.first),vixSeries:raw.vix.filter(x=>x[0]<r.first)});
    ok(!out.errors.length,'Faltan datos de S10 para esta nómina. Actualiza los cierres.');
    lines=out.lines;
   }
   memo.set(key,lines);
  }
  const lines=memo.get(key);
  return {...schedule(s,p,arms[k],a,lines),cuts,marks,partial:lines.some(l=>cash[l.i]&&l.without118&&l.via==='K')};
 });
}
function monthBefore(m){return shift(m+'-01',-1).slice(0,7)}
function live(context,redraw){
 const {sm,today,media,confirmedHistory,readSeed,readActual,manual}=context;
 ok(sm.length,'Sin planes del Núcleo. La comparación comienza con un saldo conciliado.');
 ok(host.XpNomina&&host.XPPlan115&&host.XpCortesVL&&host.XPEntryInput101,'Cargando el calendario…');
 const raw=host.XPEntryInput101();
 ok(raw?.history&&raw.history.length===4,'Faltan cierres del Núcleo');
 const history=typeof confirmedHistory==='function'?confirmedHistory(raw.history):raw.history;
 const id=JSON.stringify([sm[0].mes,sm[0].creado,sm[0].partInicio,sm[0].base]);
 const key=tag+String(sm[0].creado||sm[0].mes);
 const store=host.localStorage,txt=store.getItem(key),cache=txt?JSON.parse(txt):null;
 if(cache)ok(cache.id===id,'Cambió la cartera de partida. Se conserva el registro anterior.');
 let seed=cache?.seed||readSeed(history);
 ok(seed,'A la espera de un cierre común con los cuatro fondos conciliados.');
 const base=sm.findIndex(m=>m.mes===seed.month&&m.creado===seed.created);
 ok(base>=0,'Falta el plan inicial de Shadow');
 if(!seed.marks){
  ok(!Object.keys(cache?.cycles||{}).length,'Registro anterior sin VL de partida congelados. Comparación prospectiva en pausa.');
  const verified=readSeed(history);
  ok(verified&&verified.month===seed.month&&verified.created===seed.created&&verified.day===seed.day&&verified.units.every((u,i)=>u===seed.units[i]),'Inicio anterior pendiente de verificar');
  seed=verified;
  store.setItem(key,JSON.stringify({id,seed,cycles:{}}));
 }
 ok(!manual.some(d=>d>seed.day&&d<=today),'Movimiento externo tras el inicio. Comparación en pausa para no mezclar flujos.');
 const plans=[];
 for(const m of sm.slice(base+1)){
  const cal=host.XpNomina.calendar(monthBefore(m.mes),host.XpOrdenX11.sesion);
  const {first,limit}=cal;
  ok(date(first)&&date(limit)&&cal.days.every(d=>[0,1,2,3].every(i=>typeof host.XpCortesVL.open(i,d)==='boolean')),'Calendario aún sin confirmar');
  if(first>today)continue;
  ok(first>seed.day&&date(first)&&date(limit),'No hay calendario para ese ciclo');
  const amount=Math.round(100*m.aportacion)+(m.recomendacionR75?.cajaCentimos||0);
  const x=m.x9,mp=monthBefore(first.slice(0,7));
  const vix=x?.mesVix===mp&&x.regla==='X09-A-MES-v1'&&positive(x.vix)?x.vix:media(first);
  ok(positive(vix),'Media mensual del VIX pendiente para '+fmt(first));
  ok(m.ipca>0&&Number.isSafeInteger(amount)&&amount>=0,'Falta el importe o IPCA');
  const clock=host.XpCortesVL.nowMadrid();
  const late=today!==first||clock.fecha!==first||!(clock.min<540);
  plans.push({cal,first,limit,late,ip:+m.ipca,amount,vix,stamp:[m.mes,m.creado,m.guardado]});
 }
 const stored=cache?.cycles||{};
 ok(Object.keys(stored).every(k=>plans.some(p=>p.first===k)),'Falta un plan de la serie ya fijada');
 ok(!Object.values(stored).some(b=>b.late),'Registro anterior contiene reconstrucciones. No se mezcla con seguimiento prospectivo.');
 ok(!plans.some(p=>p.late&&!stored[p.first]),'No se fijó la señal antes del corte. Comparación en pausa, sin reconstrucción.');
 // All three schedules commit together. Never persist an incomplete decision.
 const result=replay({seed,history,today,plans,stored,make:(states,p,price)=>{
  const clock=host.XpCortesVL.nowMadrid();ok(clock.fecha===p.first&&clock.min<540,'Ya pasó el corte; no se reconstruye la señal.');
  const batch=makeBatch(raw,states,p,price,redraw);
  const done=host.XpCortesVL.nowMadrid();ok(done.fecha===p.first&&done.min<540,'El cálculo terminó después del corte.');
  const next={...stored,[p.first]:{stamp:JSON.stringify([p.stamp,p.amount,p.ip,p.vix,p.limit]),seen:today,seenAt:Date.now(),late:false,plans:batch}};
  store.setItem(key,JSON.stringify({id,seed,cycles:next}));Object.assign(stored,next);
  return batch;
 }});
 if(!cache&&!plans.length)store.setItem(key,JSON.stringify({id,seed,cycles:{}}));
 try{result.actual=typeof readActual==='function'?readActual(seed,result.last,result.added,plans):null}catch(_){result.actual=null}
 const lastMonth=sm[base+plans.length].mes;
 result.upcoming=host.XpNomina.payday(lastMonth);
 return result;
}
api.live=live;
function section(id,title,content,initial=false){
 const show=openDetails.has(id)||initial&&!openDetails.has('-'+id);
 return `<details data-xs10="${id}"${show?' open':''}><summary>${title}</summary>${content}</details>`;
}
function table(rows){
 const num=(x,g)=>x==null?'—':g?'<b class="'+(x>.005?'pos':x<-.005?'neg':'')+'">'+signed(x)+'</b>':'Base';
 const head='<div class="xs10line xs10head"><span>Estrategia</span><span>Patrimonio</span><span>Δ vs. S70/VIX</span></div>';
 return head+rows.map(row=>{
  const g=row.gap,v=row.balance,delta=row.delta;
  const risk=Number.isFinite(row.deficit)?'<small class="'+(row.deficit<=-.30?'neg':'')+'">Déficit '+pct(row.deficit)+'</small>':'';
  return `<div class="xs10line" data-xs10-gap="${g}"><span><strong>${label(g)}</strong><small>${g?g+' sesiones':'Control'}</small>${risk}</span><strong>${v==null?'—':euro(v)}</strong><span>${num(delta,g)}</span></div>`
 }).join('');
}
function detailsUI(x){
 const positions=x.rows.map(r=>`<p><b>${label(r.gap)}</b> · Bolsa ${pct(r.equity/r.balance)} · Resultado ${signed(r.profit)}<br>
 Invertido ${euro(r.invested)} · Δ Núcleo real ${positive(x.actual)?signed(r.balance-x.actual):'N/D'}<br>
 Peor déficit real ${Number.isFinite(r.worstDeficit)?pct(r.worstDeficit):'—'}<br>
 Caja ${euro(r.cash)} (reservada ${euro(r.pending)}) · En tránsito ${euro(r.transit)}<br>
 ${r.n} traspasos con VL de entrada · ${r.switches} switches · ${euro(r.volume)} reembolsados · ${r.omitted} omitidos</p>`).join('');
 const log=x.cycles.slice().reverse().map(b=>{
  const p=b.plans[0],t=p.first;
  const entries=b.plans.map(z=>{
   const note=!z.gap?'Solo aportaciones':z.miedo?'Bloqueo por VIX':z.drift<=.05+1e-12?'Dentro de banda':z.pairs.length?z.pairs.length+' pares previstos':'Sin pares viables';
   const buys=z.buys.map(v=>`${names[v.i]} · ${euro(v.cents/100)} · ${({N:'Inicial',A:'Ajuste',K:'Kalman',U:'E5'})[v.via]} · Envío ${fmt(v.send)} · VL ${fmt(v.nav)}${vl(v.price)} · Registro ${fmt(v.book)}`);
   const pairs=z.pairs.map(v=>`<b>${names[v.i]} → ${names[v.j]}</b> · ${v.sw?'Switch Vanguard':v.gap+' sesiones fuera'} · ${v.qty.toFixed(6).replace('.',',')} part.${v.exit?' · '+euro(v.exit*v.qty):''}<br>Envío ${fmt(v.send)} · Admisión ${fmt(v.admit)} · VL de salida ${fmt(v.sell)}${vl(v.exit)} · VL de entrada ${fmt(v.buy)}${vl(v.entry)} · Registro ${fmt(v.book)}`);
   const skip=z.skipped.map(v=>`${names[v.i]} → ${names[v.j]} · Omitido por plazo`);
   return `<p><b>${label(z.gap)}</b> · Desvío máximo ${pct(z.drift).replace(' %',' pp')} · ${note} · Colchón ${pct(z.col)}${z.partial?' · Historia parcial de S10':''}</p>`+[...buys,...pairs,...skip].map(s=>'<p>'+s+'</p>').join('');
  }).join('');
  return section('m'+t,fmt(t)+' · '+euro(p.amount/100),`<p>VIX medio ${p.vix.toFixed(2).replace('.',',')} · ${b.late?'Reconstrucción con cortes previos':'Registrado antes del corte'} el ${fmt(b.seen)} · Fechas simuladas</p><p>Cierres usados para decidir<br>${p.cuts.map((d,i)=>names[i]+' · '+fmt(d)+vl(p.marks[i])).join('<br>')}</p>`+entries);
 }).join('');
 return section('positions','Detalle de las tres carteras',positions)+(log?section('moves','Registro por nómina',log):'');
}
function render(x,error){
 const active=!!x?.cycles.length,started=active&&x.cycles[0].plans[0].first<=x.last;
 const rows=x?.rows.map(r=>started?r:{...r,delta:null})||arms.map(gap=>({gap}));
 let status=escape(error||'');
 if(x){
  const n=x.cycles.length,p=x.cycles.at(-1)?.plans[0];
  const waiting=p&&p.first>x.last;
  status=(started?`${fmt(x.day)} – ${fmt(x.last)} · Aportado desde el inicio ${euro(x.added)}<br>`:'Saldo común del '+fmt(x.day)+'. ')+
   (waiting?'Nómina fijada. Falta su primer cierre común.':!n?'Pendiente del plan de la nómina del '+fmt(x.upcoming)+'.':
   n+(n===1?' nómina':' nóminas')+' · '+(x.rows.some(r=>r.n||r.transit||r.awaiting)?'Traspasos simulados en el registro.':'Sin traspasos activados.'));
  const late=x.cycles.filter(b=>b.late).length;
  if(late)status+=' '+late+' con reconstrucción posterior al corte.';
 }
 return `<div role="region" class="xs10" aria-label="Traspasos selectivos"><div class="xs10title"><h3>Traspasos selectivos</h3><span>Simulación</span></div>
 <p>XP-BRAIN v120-S10 · plazos de traspaso estimados</p>
 <div class="xs10private"><p class="xs10status" role="status">${status}</p>
 ${table(rows)}${x?'<p><b>Núcleo real · mismo periodo</b> '+(positive(x.actual)?euro(x.actual)+' · Δ control '+signed(x.actual-x.rows[0].balance):'N/D · flujos no conciliados')+'</p>':''}${x?detailsUI(x):''}</div>

 </div>`;
}
let current;
function refresh(){
 if(current&&current.box.isConnected!==false)mount(current.box,current.read);
}
function mount(box,read){
 if(!box)return;
 current={box,read};
 const id=++request;
 const draw=()=>{
  if(id!==request||box.isConnected===false)return;
  let x,error;
  try{x=live(read(),refresh)}
  catch(e){error=e instanceof Error?e.message:'No se pudo completar la comparación.'}
  try{
   box.innerHTML=render(x,error);
   for(const node of box.querySelectorAll('details[data-xs10]')){
    node.ontoggle=()=>{
     if(id!==request)return;
     const key=node.dataset.xs10;
     openDetails.delete(node.open?'-'+key:key);openDetails.add(node.open?key:'-'+key);
    };
   }
  }catch{box.textContent='Comparación de Shadow pendiente de datos.'}
 };
 host.setTimeout(draw,0);
}
host.document.addEventListener('DOMContentLoaded',refresh);
host.document.addEventListener('visibilitychange',()=>{if(!host.document.hidden)refresh()});
host.addEventListener('hashchange',()=>{if(host.location.hash==='#shadow')refresh()});
host.addEventListener('online',()=>{if(bad&&current){bad=false;mount(current.box,current.read)}});
host.XPShadowS10=Object.freeze({...api,mount});
})(typeof window==='undefined'?null:window);
