/* xPerity · v120-S10 · XP-BRAIN, E5 Unanimidad y Kalman · Fechas orientativas. No escribe en el diario ni envía órdenes. */
(function(host){
'use strict';
const iso=d=>d.toISOString().slice(0,10);
const add=(s,n)=>iso(new Date(Date.parse(s+'T12:00Z')+n*86400000));
function month(m,offset){const [y,k]=m.split('-').map(Number);return iso(new Date(Date.UTC(y,k-1+offset,1))).slice(0,7)}
function payday(m){
 const d=m+'-28',w=new Date(d+'T12:00Z').getUTCDay();return add(d,w===6?-1:w===0?-2:0);
}
function calendar(m,session){
 const paid=payday(m),limit=payday(month(m,1)),days=[];
 for(let d=paid;d<limit;d=add(d,1))if(session(d))days.push(d);
 return {m,paid,limit,days,first:days[0]};
}
function nav(i,d,t,open){
 let k=i<2?t:i===2?2:1;
 for(let j=i<2?1:0;j<=30;j++){
  const u=add(d,j),trades=open(i,u);
  if(trades==null)return null;
  if(trades&&!--k)return u;
 }
 return null;
}
function score(h){
 if(!Array.isArray(h)||h.length!==4||!h.every(x=>x.length>=61&&x.slice(-61).every(a=>a>0&&Number.isFinite(a))))return null;
 return 100*[.8,.1,.1,-1].reduce((z,w,i)=>z+w*Math.log(h[i].at(-1)/h[i].at(-21)),0);
}
function decide(days,t,h,cash,fear){
 if(![1,2,3].includes(t)||!days.length||days.some((x,i)=>i&&x<=days[i-1])||cash.length!==4||!cash.every(c=>Number.isSafeInteger(c)&&c>=0))throw Error('Datos incompletos');
 const s=score(h),n=days.filter(x=>x.slice(0,7)===days[0].slice(0,7)).length-1;
 const ok=fear===false&&!cash[3]&&s!==null&&s>3;
 const lines=[];
 cash.forEach((c,i)=>{
  if(!c)return;
  const k=ok&&i<3&&c>=200?Math.max(0,Math.min(5,n-(i<2?t:1))):0;
  lines.push({i,c,k,send:days[k]});
 });
 return {lines,s,n};
}
function ritmo(h){
 const s=score(h)
 if(s===null)return {s,ok:false}
 const r=k=>100*[.8,.1,.1].reduce((a,w,i)=>a+w*Math.log(h[i].at(-1)/h[i].at(-1-k)),0)
 const cinco=r(5),dos=r(2),antes=(cinco-dos)/3,ahora=dos/2
 return {s,antes,ahora,ok:cinco>0&&ahora<antes}
}
function agenda(cal,t,cash,fear,today,read,open,advise){
 if(advise||host.document){
  const lines=[]
  for(const [i,c] of cash.entries()){
   if(!c)continue
   let analysis=null
   try{analysis=advise?.(i)}catch(e){console.warn('Análisis de entrada no disponible',i,e)}
   const veto=fear!==false||cash[3]>0||c<200||i===3
   const dest=analysis?.effective
   const k=dest&&!veto?cal.days.indexOf(dest.send):0
   const valid=dest&&k>=0&&dest.send===cal.days[k]&&nav(i,dest.send,t,open)===dest.vl&&dest.vl<cal.limit
   lines.push({i,c,k:valid?k:0,waiting:!!valid&&k>0,send:cal.days[valid?k:0],analysis:valid?analysis:null})
  }
  return {lines,missing:lines.some(l=>!l.analysis)}
 }
 // Conservada para reproducir la referencia v109 sin depender de la interfaz.
 const base=read(cal.first),r=ritmo(base.h),lines=[]
 let missing=false
 cash.forEach((c,i)=>{
  if(!c)return
  let k=0,waiting=false
  if(!fear&&!cash[3]&&i<3&&c>=200&&r.ok){
   while(k<5&&cal.days[k+1]){
    const day=cal.days[k],a=read(day)
    if(a.s===null||a.x[i]===null){missing=true;break}
    if(a.s<=3&&!a.x[i])break
    const next=cal.days[k+1],v=nav(i,next,t,open)
    if(!v||v>=cal.limit)break
    k++
    if(next>today){waiting=true;break}
   }
  }
  lines.push({i,c,k,waiting,send:cal.days[k]})
 })
 return {lines,r,missing,base}
}
const api={agenda,ritmo,payday,calendar,score,decide,nav};
if(typeof module!=='undefined')module.exports=api;
if(!host.document)return;
const $=id=>document.getElementById(id);
const names=['iShares World','iShares Emergentes','Vanguard Small Cap','Vanguard Bonos'];
const colors=['#ffcf72','#8ab9ff','#5de2bd','#c7b5fa'];
const fmt=(n,d=2)=>n.toLocaleString('es-ES',{minimumFractionDigits:d,maximumFractionDigits:d});
const eur=c=>fmt(c/100)+' €';
const date=(d,opts)=>new Date(d+'T12:00Z').toLocaleDateString('es-ES',{...opts,timeZone:'UTC'});
const short=d=>date(d,{day:'numeric',month:'short'}).replace('.','');
const caption=d=>date(d,{weekday:'long',day:'numeric',month:'long'});
const key='xperity.nomina105.plazo';
function readT(){try{const n=Number(localStorage.getItem(key));if([1,2,3].includes(n))return n}catch{}return 2}
let t=readT(),timer,cache='',dismissed=false;
function showCalendar(a){
 let str='';
 for(let i=23;i<=29;i++){
  const d=a.m+'-'+i,w=new Date(d+'T12:00Z').getUTCDay();
  str+='<span class="'+(a.paid===d?'pay':d.endsWith('28')?'moved':w===0||w===6?'off':'')+'"><small>'+'DLMXJVS'[w]+'</small><b>'+i+'</b></span>';
 }
 return '<div class="xpMonth"><div class="xpBetween"><b>'+date(a.paid,{month:'long',year:'numeric'})+'</b><span>Cuenta del Núcleo</span></div><div class="xpWeek">'+str+'</div><div class="xpBetween"><span>Cobro'+(a.paid.endsWith('28')?'':' adelantado')+'</span><strong>'+caption(a.paid)+'</strong></div>'+(a.first!==a.paid?'<div class="xpBetween"><span>Primera sesión</span><strong>'+short(a.first)+'</strong></div>':'')+'</div>';
}
function plot(cash){
 const total=cash.reduce((a,b)=>a+b,0);let z=0,stops='';
 const rows=cash.map((c,i)=>{
  if(!c)return '';
  const begin=z;z+=c*100/total;
  stops+=(begin?',':'')+colors[i]+' '+begin+'% '+z+'%';
  return '<div class="xpBetween"><span><i style="background:'+colors[i]+'"></i>'+names[i]+'</span><b>'+eur(c)+'</b></div>';
 }).join('');
 const pct=Math.round((total-cash[3])*100/total);
 return '<div class="xpKick">01 &nbsp; / &nbsp; S70 · VIX</div><h3>Tu reparto del mes</h3><div class="xpBreak"><div class="xpRing" style="background:conic-gradient('+stops+')"><b>'+fmt(total/100,total%100?2:0)+' €</b></div><div><strong>'+pct+' % bolsa</strong><br>'+(100-pct)+' % bonos</div></div>'+rows;
}
function nextDays(cal,clock,available){
 return cal.days.filter(d=>(!available||d>=available)&&(d>clock.fecha||d===clock.fecha&&clock.min<600))
}
function data15(g){
 // Lectura técnica de la ficha sin suponer una aportación ni trasladarla al plan.
 const clock=host.XpCortesVL.nowMadrid(),i=host.XpCoord15.ids.indexOf(g.fund.isin)
 const rows=g.fullHistory.map(x=>[x.day,x.value])
 let first=clock.fecha
 for(let k=0;k<15&&(first<=rows.at(-1)[0]||first===clock.fecha&&clock.min>=600||!host.XpOrdenX11.sesion(first));k++)first=add(first,1)
 const days=[]
 for(let k=0;k<40&&days.length<16;k++)if(host.XpOrdenX11.sesion(add(first,k)))days.push(add(first,k))
 const a=host.XpCoord15.analyze({i,rows,days,limit:days.at(-1),t,nav,open:host.XpCortesVL.open,asOf:Date.now()})
 return a
}
function inspect15(g){
 const a=data15(g)
 return a?'<details><summary>Ensayo Mapa 15 · plazos históricos</summary><p data-xp-copy="exp" style="display:none!important">Fechas de comparación. Consulta «Cuándo enviar» para el calendario por fondo.</p>'+host.XpMapa15View.render(a)+'</details>':''
}
function disclose15(node){
 if(!node.open)return
 const i=Number(node.dataset.fund),latest=node.dataset.cut,lib=host.XpCoord15
 if(!lib.ids[i]||!latest)return
 try{
  const k=lib.key(i),raw=localStorage.getItem(k),list=JSON.parse(raw||'[]')
  if(!Array.isArray(list))throw Error()
  if(!list.some(a=>a.type==='seen'&&a.latest===latest)){
   if(localStorage.getItem(k)!==raw)throw Error()
   list.push({type:'seen',day:latest,latest,at:new Date().toISOString()})
   localStorage.setItem(k,JSON.stringify(list))
  }
  host.dispatchEvent(new CustomEvent('xp15seen',{detail:{isin:lib.ids[i],latest}}))
 }catch{node.querySelector('.xpHint15').textContent='No se ha podido registrar la consulta del mapa en este dispositivo.'}
}
let offers=new Map()
function renderTrials(raw,today){
 const el=$('trials15')
 if(!el)return
 let rows
 try{rows=host.XpCoord15.trials(localStorage,raw?.history,today)}catch{el.hidden=true;return}
 el.hidden=!rows.length
 const price=x=>x?fmt(x,4)+' €':'pendiente'
 const amount=x=>x===null?'Pendiente':(x>0?'+':'')+fmt(x)+' €'
 let str=''
 for(const kind of ['plan','preview']){
  const list=rows.filter(a=>a.kind===kind)
  if(!list.length)continue
  const t=host.XpCoord15.totals(list,kind)
  str+='<div class="xpBetween"><b>'+(kind==='plan'?'Planes registrados':'Simulaciones')+'</b><b>'+amount(t.euros)+'</b></div>'+
   '<p>Mi canal · '+t.wins+' mejores · '+t.losses+' peores · '+t.ties+' empates · '+t.pending+' pendientes</p>'
  for(const a of list)str+='<div class="xpBetween"><b>'+names[a.i]+' · '+short(a.paid)+' '+a.paid.slice(0,4)+'</b></div>'+
   '<div class="xpBetween"><span>Mi VL · '+short(a.manualDay)+'</span><b>'+price(a.mine)+'</b></div>'+
   '<div class="xpBetween"><span>VL Mapa 15 · '+short(a.mapDay)+'</span><b>'+price(a.map)+'</b></div>'+
   '<div class="xpBetween"><span>Sobre '+eur(a.cents)+'</span><b>'+amount(a.euros)+'</b></div>'+
   '<div class="xpBetween"><span>Por 100 €</span><b>'+amount(a.delta)+'</b></div>'+
   '<p>Guardado el '+short(a.day)+' · Cierre del '+short(a.cut)+(a.seen?' · Corregido tras ver el mapa':'')+'</p>'
 }
 const body=el.querySelector('div')
 if(body.innerHTML!==str)body.innerHTML=str
}
function trialButton(a,cal,clock,kind){
 const problem='<p>No se pudo guardar la comparación local. El plan sigue disponible.</p>'
 if(!a.manual||!a.shadow||a.expired)return ''
 try{
  const lib=host.XpCoord15,k=kind==='pending'?'plan':'preview'
  const saved=localStorage.getItem(lib.trialKey(a.m.i,cal.paid,k))
  if(saved!==null)return '<p data-xp-copy="exp" style="display:none!important">Primera comparación guardada para esta nómina. Las ediciones posteriores no la sustituyen.</p>'
  const r=lib.snapshotTrial(a,cal.paid,cal.limit,clock,Date.now(),k)
  if(!r)return ''
  if(k==='plan')return lib.saveTrial(localStorage,r)?'<p>Comparación guardada en este dispositivo.</p>':problem
  offers.set(r.i,r)
  return '<button class="xpSave15" type="button" data-trial="'+r.i+'">Guardar simulación</button><p data-xp-copy="exp" style="display:none!important">Una simulación por fondo y nómina. Se registra aparte del plan.</p>'
 }catch{return problem}
}
// Mantener la primera decisión válida del plan hasta el envío. El registro del
// canal no participa en esta clave ni en la elección del cierre de referencia.
function planned15({cal,c,clock,cash,days,series,i,open,asOf}){
 const lib=host.XpCoord15,live=days[0],registered=c.kind==='pending'&&clock.fecha>=cal.paid
 const key='xp.mapa15.e1.'+cal.paid+'.'+lib.ids[i]
 const profile=JSON.stringify([cash,c.x9.miedo,i<2?t:0])
 let record=null,offline=false
 if(registered)try{
  const r=JSON.parse(localStorage.getItem(key)||'null')
  if(r&&r.profile===profile&&cal.days.includes(r.first)&&r.first<=live&&(!c.available||r.first>=c.available)&&
   r.cut<r.first&&r.cut<=clock.fecha&&r.send>=r.first&&r.vl>=r.send&&r.vl<cal.limit)record=r
 }catch{offline=true}
 function compute(first,cut,single=false){
  const limit=cal.days[15]&&first<cal.days[15]?cal.days[15]:cal.limit
  const horizon=single||cal.days.indexOf(first)>=15?[first]:cal.days.slice(cal.days.indexOf(first))
  const rows=series[i].filter(r=>r[0]<=cut&&r[0]<first)
  return lib.analyze({i,rows,days:horizon,limit,t,nav,open,cash,fear:c.x9.miedo,asOf})
 }
 if(record){
  const prior=record.send>=live&&compute(record.first,record.cut)
  if(prior&&prior.m.cut===record.cut&&prior.effective.send===record.send&&prior.effective.vl===record.vl)return {...prior,fixed:true}
  // Si el envío ya pasó o el calendario se corrigió, no encadenar nuevas esperas.
  const a=compute(live,clock.fecha,true)
  return a&&{...a,expired:true}
 }
 const a=compute(live,clock.fecha)
 if(!a||!registered)return a
 try{
  localStorage.setItem(key,JSON.stringify({profile,first:live,cut:a.m.cut,send:a.effective.send,vl:a.effective.vl}))
  return {...a,fixed:true}
 }catch{offline=true}
 return {...a,offline}
}
function detail(cal,c,raw,clock){
 const cash=c.amounts.map(a=>Math.round(a*100));
 if(!cash.some(Boolean)||!cash.every(a=>Number.isSafeInteger(a)&&a>=0))return '';
 let view=plot(cash);
 if(c.resto>0)view+='<p>Resto sin asignar por el motor · '+eur(c.resto)+'</p>';
 const before=clock.fecha<cal.first;
 const current=clock.fecha.slice(0,7)===cal.m;
 const reparto=view
 const safety=msg=>reparto+'<details class="antes114"><summary>Estado del ensayo Mapa 15</summary><div class="xpNote">'+msg+'</div></details>';
 if(clock.fecha>=cal.limit)return safety('El plazo terminó. Revisa las órdenes del plan antes de abrir otro.');
 if(!current&&before)return safety('El cálculo de fechas se activa en el mes de cobro. Vuelve a analizar el plan entonces.');
 if(!c.x9||typeof c.x9.miedo!=='boolean'||!Number.isFinite(c.x9.vix)||c.x9.mesVix!==month(cal.m,-1))return safety('Falta el VIX del mes anterior al cobro. Actualiza el plan para calcular las fechas.');
 const days=nextDays(cal,clock,c.available)
 if(!days.length)return safety('No queda un envío con margen antes de la próxima nómina. Revisa el plan.')
 const first=days[0],open=host.XpCortesVL.open
 // En vivo ya conocemos las publicaciones recibidas. Nunca adelantar un cierre ni rehacer una orden.
 const series=host.XPCierres105(raw.history,first),asOf=Date.now()
 const advise=i=>c.sent?.includes(i)?null:planned15({cal,c,clock,cash,days,series,i,open,asOf})
 const {lines}=agenda({...cal,first,days},t,cash,c.x9.miedo,clock.fecha,null,open,advise)
 const keep=lines.filter(x=>!c.sent?.includes(x.i)).sort((a,b)=>a.send.localeCompare(b.send))
 if(!keep.length)return safety('Todas las órdenes de este plan ya están registradas.')
 const later=keep.some(x=>x.waiting),missing=keep.some(x=>!x.analysis)
 const label=missing?'Revisar datos':later?'Esperar en '+keep.filter(x=>x.waiting).length+' de '+keep.length:'Sin aplazamiento'
 const why=c.x9.miedo?'Prioridad del VIX.':cash[3]?'El reparto incluye bonos. Se mantiene el primer envío disponible.':
  missing?'Faltan cierres o fechas verificables. Las líneas sin cálculo solo indican el calendario.':
  later?'La simulación estima un ahorro suficiente. Esperar también puede encarecer la compra.':'La simulación no justifica retrasar las compras.'
 view+='<details class="antes114"><summary>Comparar con Mapa 15 · ensayo anterior</summary><p data-xp-copy="exp" style="display:none!important">Estas fechas usan los plazos del ensayo. Los avisos de envío por fondo se calculan arriba.</p>'
 view+='<div class="xpNote"><strong>'+label+'</strong>'+why+'</div>'
 view+='<p data-xp-copy="exp" style="display:none!important">Abre el fondo para ver el mapa. Tu canal se compara por separado y nunca modifica el plan. Corrígelo antes de ver el mapa para que C18 aprenda.</p>'
 if(keep.some(x=>x.analysis?.expired))view+='<p class="xpAlert">La fecha inicial pasó o cambió el calendario. Revisa lo ya enviado. No se propone una nueva espera.</p>'
 if(keep.some(x=>x.analysis?.offline))view+='<p class="xpAlert">No se ha podido fijar la fecha en este dispositivo. Puede recalcularse al abrir la app.</p>'
 if(keep.some(x=>x.analysis?.fixed))view+='<p data-xp-copy="exp" style="display:none!important">Se conserva la primera fecha calculada con este reparto y plazo en este dispositivo.</p>'
 const kind=c.kind
 for(const {i,c,analysis:a} of keep){
  if(!a){view+='<p class="xpAlert">'+names[i]+' · Sin cálculo. Revisa el historial y el calendario.</p>';continue}
  const alt=a.shadow?(a.changes?'Mi canal propone el '+short(a.shadow.choice.send):'Mi canal coincide'):
   a.block?'Sin comparación por el reparto':!a.storage?'Historial local no disponible':a.stale?'Anclajes caducados':'Cierre '+short(a.m.cut)
  const msg='VL estimado · '+short(a.effective.vl)+' · '+alt
  view+='<details class="xpSignal15" data-fund="'+i+'" data-cut="'+a.m.cut+'"><summary><div class="xpBetween"><b>'+names[i]+'</b><span class="xpOrigin15">Ensayo · '+short(a.effective.send)+'</span></div><div class="xpHint15">'+msg+'</div></summary>'+host.XpMapa15View.render(a,c)+trialButton(a,cal,clock,kind)+'</details>'
 }
 if(cal.first<first)view+='<p>Revisión desde el '+short(first)+'. Comprueba los envíos anteriores y evita duplicarlos.</p>'
 const preview=before||c.kind==='preview';
 let table='',prev='',late=false;
 for(const x of keep){
  const v=nav(x.i,x.send,t,host.XpCortesVL.open);
  if(!v||v>=cal.limit)return safety('No hay calendario confirmado con margen hasta el próximo cobro. Comprueba las fechas con la gestora.');
  const expired=x.send<clock.fecha||(x.send===clock.fecha&&clock.min>600);
  late=late||expired;
  if(prev!==x.send){
   table+='<div class="xpDate">'+(expired?'Hora prevista pasada · ':'Envío · ')+caption(x.send)+'</div>';prev=x.send;
  }
  table+='<div class="xpBetween"><span>'+names[x.i]+'<small>'+(!x.analysis?'Solo calendario · ':'')+'VL estimado · '+short(v)+'</small></span><b>'+eur(x.c)+'</b></div>';
 }
 view+='<h3>Fechas simuladas</h3>'+table;
 if(!later&&late&&keep.every(x=>x.send<clock.fecha||(x.send===clock.fecha&&clock.min>600)))view=view.replace('<strong>'+label+'</strong>','<strong>Horario pasado</strong>');
 if(late)view+='<p class="xpAlert">La hora simulada de al menos una orden ya pasó. Comprueba lo enviado y la hora de corte en MyInvestor. No repitas órdenes.</p>';
 if(before)view+='<p>Vista previa con los cierres disponibles. Revisa la señal al cobrar.</p>';
 view+='<div class="xpBetween xpLimit"><span>Siguiente nómina</span><b>'+short(cal.limit)+'</b></div><p data-xp-copy="exp" style="display:none!important">El ensayo usaba las 10:00 de Madrid. Las horas de corte actuales se muestran en «Cuándo enviar».</p></details>';

 return view;
}
function mostrarPrecios(top,app){
 const precios=app?.NOW?.preciosS70;
 let box=$('fuentes1151');
 if(!precios){box?.remove();return}
 if(!box){
  box=document.createElement('details');box.id='fuentes1151';
  (top.querySelector('.xpMonth')||top).append(box)
 }
 const sig=JSON.stringify(precios);
 if(box.dataset.sig===sig)return;
 const fechas=[...new Set(precios.map(p=>p.fecha))].sort();
 const resumen=document.createElement('summary');
 resumen.textContent='S70 · VL por fondo · '+fechas.map(f=>app.fd(f).slice(0,5)).join(' · ');
 box.replaceChildren(resumen);
 precios.forEach((p,i)=>{
  const fila=document.createElement('div');fila.className='xpBetween';
  for(const texto of [app.NL[i],app.fd(p.fecha),p.vl.toLocaleString('es-ES',{maximumFractionDigits:8})+' €']){
   const cell=document.createElement('span');cell.textContent=texto;fila.append(cell)
  }
  box.append(fila)
 });
 box.dataset.sig=sig
}
function render(){
 const top=$('pay105'),amount=$('pz94'),R=$('pz94R');
 if(!top||!amount||!R||!host.XpCortesVL||!host.XpOrdenX11)return;
 let node=$('nom105');
 if(!node){
  node=document.createElement('div');node.id='nom105';R.before(node);
  top.closest('.mpSectionHead').querySelector('.mpKicker').textContent='newralitee    /    v120-S10';
  const conf=document.createElement('div');conf.id='config105';conf.innerHTML='<details id="ajustesEnsayo114"><summary>Simulaciones anteriores · ajustar plazos</summary><p data-xp-copy="exp" style="display:none!important">Estos controles solo afectan a los ensayos. Para calcular el envío, xPerity descuenta de la fecha de ejecución 3 sesiones en iShares (provisional), 2 en Small Cap y 1 en Bonos. El precio aplicado puede corresponder a otro día.</p><div class="xpBetween"><label for="delay105">iShares en el ensayo</label><select id="delay105"><option value="1">T+1</option><option value="2">T+2</option><option value="3">T+3</option></select></div><details><summary>Cómo se calculaban las fechas del ensayo</summary><p data-xp-copy="exp" style="display:none!important">Cobro el 28 o el viernes anterior si cae en fin de semana. Si el mercado cierra, se toma la primera sesión posterior.</p><p data-xp-copy="exp" style="display:none!important">Mapa 15 compara cada fecha de VL con la del primer envío. Solo aplaza con un 55 % de escenarios más baratos y un ahorro medio de al menos el 0,10 % y 0,20 € por fondo. Elige el mayor ahorro estimado. La ventaja no es estable en todas las épocas.</p><p data-xp-copy="exp" style="display:none!important">Al registrar el plan desde la nómina se fija la fecha en este dispositivo. Tu canal corregido se evalúa aparte con los mismos precios. Si discrepa, solo en la prueba se duplica el ahorro mínimo. Se guarda la primera comparación disponible antes del envío.</p><p data-xp-copy="exp" style="display:none!important">El reparto no cambia. Con bonos, prioridad VIX o menos de 2 € se mantiene el envío inicial. T+2 es un supuesto para ambos iShares. Small Cap usa la segunda apertura contando la del envío y bonos la primera. Una revisión no amplía las 15 sesiones de la nómina. Comprueba los cortes en MyInvestor.</p></details></details>';
  conf.insertAdjacentHTML('beforeend','<details hidden id="trials15"><summary>Mi canal frente al Mapa 15</summary><p data-xp-copy="exp" style="display:none!important">Un signo positivo favorece a tu canal. Comparamos las participaciones que compraría el mismo importe al último de los dos VL. Si falta un cierre exacto, queda pendiente. Solo en este dispositivo. Las simulaciones se contabilizan aparte.</p><div></div></details>')
  node.addEventListener('click',e=>{
   const btn=e.target.closest('button[data-trial]')
   if(!btn)return
   const i=Number(btn.dataset.trial),old=offers.get(i)
   const stamp=o=>JSON.stringify(o&&{...o,at:null})
   render()
   const fresh=offers.get(i)
   if(!old||!fresh||stamp(old)!==stamp(fresh)){
    if(btn.isConnected)btn.textContent='Datos cambiados. Revisa las fechas.'
    return
   }
   try{
    if(host.XpCoord15.saveTrial(localStorage,fresh)){render();return}
   }catch{}
   btn.textContent='No se pudo guardar la comparación.'
  })
  $('pz94B').before(conf);$('delay105').value=String(t);
  $('delay105').addEventListener('change',e=>{t=Number(e.target.value);try{localStorage.setItem(key,String(t))}catch{}refresh()});
 }

 let calendarioListo=false
 try{
  const clock=host.XpCortesVL.nowMadrid(),raw=host.XPEntryInput101?.();
  offers=new Map()
  let c=raw?.context||{};
  const app=host.mp91?.(),m=app?.SM?.at(-1);
  if(c.blocked&&m&&!m.fechaOrden&&m.guardado){
   const lines=(app.RR?.at(-1)?.lines||[]).filter(l=>!l.rechazado&&l.tipo==='aportacion'&&l.importe>0);
   const sent=lines.filter(l=>app.ST(m.hechos?.[l.id])>0).map(l=>l.a);
   if(sent.length&&sent.length<lines.length&&new Set(lines.map(l=>l.a)).size===lines.length){
    c={kind:'pending',plan:m.mes,x9:m.x9,sent,amounts:[0,1,2,3].map(i=>lines.find(x=>x.a===i)?.importe||0)};
   }
  }
  let ref=String(c.plan||'').slice(0,7);
  const today=clock.fecha.slice(0,7);
  let mon=clock.fecha>payday(today)?month(today,1):today;
  if(/^\d{4}-(0[1-9]|1[0-2])$/.test(ref))mon=month(ref,-1);
  else if(m?.mes&&m.mes>mon)mon=m.mes;
  const cal=calendar(mon,host.XpOrdenX11.sesion);
  host.XPEnvios?.refresh(cal,c,raw,clock);calendarioListo=true
  const str=showCalendar(cal);
  if(top.dataset.month!==mon){top.innerHTML=str;top.dataset.month=mon}
  mostrarPrecios(top,app)
  const out=dismissed&&c.kind!=='pending'?'':c.blocked?'<p class="xpNote">Revisa las órdenes pendientes antes de calcular otro envío.</p>':
   c.amounts&&raw?detail(cal,c,raw,clock):$('pz94A').value.trim()?'<p class="xpNote">Para ver el reparto, comprueba los datos del Núcleo y el IPCA en el plan de S70.</p>':'';
  renderTrials(raw,clock.fecha)
  if(out!==cache){
   const keep=new Set([...node.querySelectorAll('.xpSignal15[open]')].map(n=>n.dataset.fund+'|'+n.dataset.cut))
   const anterior=node.querySelector('.antes114')?.open;
   node.innerHTML=out;cache=out
   if(anterior&&node.querySelector('.antes114'))node.querySelector('.antes114').open=true;
   for(const n of node.querySelectorAll('.xpSignal15')){
    n.ontoggle=()=>disclose15(n)
    if(keep.has(n.dataset.fund+'|'+n.dataset.cut))n.open=true
   }
  }
  node.toggleAttribute('data-ready',!!c.amounts&&!!out);
 }catch(e){if(!calendarioListo)host.XPEnvios?.reset();cache='';node.removeAttribute('data-ready');node.textContent='Calendario no disponible. Revisa los datos del plan.'}
}
function refresh(){clearTimeout(timer);timer=setTimeout(render,35)}
host.XpNomina={calendar,payday,nav,refresh,inspect15,data15,render115:render};
host.addEventListener('xpchannelchange',refresh)
host.addEventListener('storage',e=>{if(!e.key||e.key.startsWith('xp.mapa15.e1.')||e.key.startsWith('xp.c18.v1.fund.')||e.key.startsWith('xp.c18.vs-mapa15.v2.'))refresh()})
for(const name of ['DOMContentLoaded','xp177refresh','xpentry101updated','hashchange','pageshow','focus'])host.addEventListener(name,refresh);
document.addEventListener('visibilitychange',refresh);
document.addEventListener('click',e=>{
 if(e.target.closest('#rec99')){dismissed=true;refresh()}
 if(e.target.closest('#pz94B')){dismissed=false;refresh()}
},true);
document.addEventListener('input',e=>{if(['pz94A','pA'].includes(e.target.id)){dismissed=false;refresh()}});
setTimeout(refresh,950);
setInterval(()=>{if(!document.hidden&&$('inversion')?.classList.contains('on'))refresh()},60000);
})(typeof window==='undefined'?globalThis:window);
