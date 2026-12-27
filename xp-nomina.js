/* xPerity v109 · Fechas orientativas. No escribe en el diario ni envía órdenes. */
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
function agenda(cal,t,cash,fear,today,read,open){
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
  str+='<span class="'+(a.paid===d?'pay':d.endsWith('28')?'moved':w===0||w===6?'off':'')+'"><small>'+'DLXJVSD'[w]+'</small><b>'+i+'</b></span>';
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
function detail(cal,c,raw,clock){
 const cash=c.amounts.map(a=>Math.round(a*100));
 if(!cash.some(Boolean)||!cash.every(a=>Number.isSafeInteger(a)&&a>=0))return '';
 let view=plot(cash);
 if(c.resto>0)view+='<p>Resto sin asignar por el motor · '+eur(c.resto)+'</p>';
 const before=clock.fecha<cal.first;
 const current=clock.fecha.slice(0,7)===cal.m;
 const safety=msg=>view+'<div class="xpNote">'+msg+'</div>';
 if(clock.fecha>=cal.limit)return safety('El plazo terminó. Revisa las órdenes del plan antes de abrir otro.');
 if(!current&&before)return safety('El cálculo de fechas se activa en el mes de cobro. Vuelve a analizar el plan entonces.');
 if(!c.x9||typeof c.x9.miedo!=='boolean'||!Number.isFinite(c.x9.vix)||c.x9.mesVix!==month(cal.m,-1))return safety('Falta el VIX del mes anterior al cobro. Actualiza el plan para calcular las fechas.');
 const memo=new Map()
 function read(day){
  if(memo.has(day))return memo.get(day)
  const cuts=[],x=[]
  const h=host.XPCierres105(raw.history,day).map((a,i)=>{
   let seen=0,end=null
   for(let n=1;n<20;n++){
    const d=add(day,-n),open=host.XpCortesVL.open(i,d)
    if(open==null)break
    if(open&&++seen===2){end=d;break}
   }
   const rows=end?a.filter(r=>r[0]<=end):a.slice(0,-1)
   const last=rows.at(-1)?.[0]
   if(!last||last>=day||host.XpOrdenX11.sesionesEntre(last,day)>5||(!before&&end&&last!==end)){x[i]=null;return []}
   cuts.push(last)
   x[i]=i===3?false:host.XpCiclos107?.entrada?.(i,rows)??null
   return rows.map(q=>q[1])
  })
  const a={h,x,cuts,s:score(h)};memo.set(day,a);return a
 }
 const {lines,r,missing,base}=agenda(cal,t,cash,c.x9.miedo,clock.fecha,read,host.XpCortesVL.open)
 const s=r.s,cuts=base.cuts
 const keep=lines.filter(x=>!c.sent?.includes(x.i)).sort((a,b)=>a.send.localeCompare(b.send))
 if(!keep.length)return safety('Todas las órdenes de este plan ya están registradas.')
 const later=keep.some(x=>x.waiting)
 const label=later?(keep.every(x=>x.waiting)?'Esperar y revisar':'Revisar por fondo'):keep.some(x=>x.k)?'Revisar envío':'Al cobrar'
 const why=c.x9.miedo?'Prioridad del VIX.':cash[3]?'El reparto incluye bonos.':s===null?'Faltan cierres recientes. Sin aplazamiento calculado.':!r.ok?'No coinciden subida y desaceleración al cobro.':later?'Hay un aviso activo. Actualiza los cierres antes de cada revisión.':'Sin espera adicional. Revisa las fechas de cada fondo.'
 view+='<div class="xpKick">02 &nbsp; / &nbsp; C22 + XP-CICLOS</div><h3>¿Comprar o esperar?</h3>'
 if(s!==null)view+='<div class="xpBetween"><span>Bolsa menos bonos · 20 cierres</span><b>'+fmt(s)+'</b></div><div class="xpBetween"><span>Ritmo diario · 3 → 2 cierres</span><b>'+fmt(r.antes)+' % → '+fmt(r.ahora)+' %</b></div><p>Corte inicial · '+short(cuts.sort()[0])+' · XP-CICLOS activo al inicio en '+(names.filter((_,i)=>base.x[i]).join(', ')||'ningún fondo con datos')+'.</p>'
 if(missing)view+='<p class="xpAlert">Faltan datos de seguimiento. Actualiza y verifica el plan antes de enviar.</p>'
 view+='<div class="xpNote"><strong>'+label+'</strong>'+why+'</div>';
 const preview=before||c.kind==='preview';
 let table='',prev='',late=false;
 for(const x of keep){
  if(x.waiting){
   table+='<div class="xpDate">Revisar · '+caption(x.send)+'</div><div class="xpBetween"><span>'+names[x.i]+'<small>Espera provisional · sesión '+x.k+' de 5</small></span><b>'+eur(x.c)+'</b></div>';prev='';continue
  }
  const v=nav(x.i,x.send,t,host.XpCortesVL.open);
  if(!v||v>=cal.limit)return safety('No hay calendario confirmado con margen hasta el próximo cobro. Comprueba las fechas con la gestora.');
  const expired=x.send<clock.fecha||(x.send===clock.fecha&&clock.min>600);
  late=late||expired;
  if(prev!==x.send){
   table+='<div class="xpDate">'+(expired?'Hora prevista pasada · ':'Envío · ')+caption(x.send)+'</div>';prev=x.send;
  }
  table+='<div class="xpBetween"><span>'+names[x.i]+'<small>VL estimado · '+short(v)+'</small></span><b>'+eur(x.c)+'</b></div>';
 }
 view+='<div class="xpKick">03 &nbsp; / &nbsp; '+(preview?'Simulación':'Plan registrado')+'</div><h3>'+(c.sent?'Órdenes sin enviar':'Cuándo enviar')+'</h3>'+table;
 if(!later&&late&&keep.every(x=>x.send<clock.fecha||(x.send===clock.fecha&&clock.min>600)))view=view.replace('<strong>'+label+'</strong>','<strong>Horario pasado</strong>');
 if(late)view+='<p class="xpAlert">La hora simulada de al menos una orden ya pasó. Comprueba lo enviado y la hora de corte en MyInvestor. No repitas órdenes.</p>';
 if(before)view+='<p>Vista previa con los cierres disponibles. Revisa la señal al cobrar.</p>';
 view+='<div class="xpBetween xpLimit"><span>Siguiente nómina</span><b>'+short(cal.limit)+'</b></div><p>Envío manual a las 10:00 de Madrid. Confirma los plazos en MyInvestor. La app no cursa órdenes.</p>';

 return view;
}
function render(){
 const top=$('pay105'),amount=$('pz94'),R=$('pz94R');
 if(!top||!amount||!R||!host.XpCortesVL||!host.XpOrdenX11)return;
 let node=$('nom105');
 if(!node){
  node=document.createElement('div');node.id='nom105';R.before(node);
  top.closest('.mpSectionHead').querySelector('.mpKicker').textContent='xPerity    /    XP-ENTRY';
  const conf=document.createElement('div');conf.id='config105';conf.innerHTML='<div class="xpBetween"><label for="delay105">Plazo iShares</label><select id="delay105"><option value="1">T+1</option><option value="2">T+2</option><option value="3">T+3</option></select></div><details><summary>Cómo se calculan las fechas</summary><p>Cobro el 28 o el viernes anterior si cae en fin de semana. Si el mercado cierra, se toma la primera sesión posterior.</p><p>v109 · Regla experimental. Si la bolsa (80/10/10) subió en cinco intervalos y su ritmo bajó, se espera mientras C22 supere tres puntos frente a bonos en 20 cierres o XP-CICLOS avise de caída en ese fondo. Actualiza cada sesión. Máximo cinco sesiones incluso al cambiar de mes. Se mantiene la compra inmediata con bonos, prioridad VIX o líneas inferiores a 2 €. El ensayo histórico favoreció esta regla, pero no fue la mejor en 2026.</p><p>T+2 es un supuesto para ambos iShares. Small Cap usa una sesión desde la primera apertura y bonos esa misma apertura. El VL estimado puede variar por festivos y cortes. El plazo solo ajusta la estimación de fechas.</p></details>';
  $('pz94B').before(conf);$('delay105').value=String(t);
  $('delay105').addEventListener('change',e=>{t=Number(e.target.value);try{localStorage.setItem(key,String(t))}catch{}refresh()});
 }

 try{
  const clock=host.XpCortesVL.nowMadrid(),raw=host.XPEntryInput101?.();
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
  const str=showCalendar(cal);
  if(top.dataset.month!==mon){top.innerHTML=str;top.dataset.month=mon}
  const out=dismissed&&c.kind!=='pending'?'':c.blocked?'<p class="xpNote">Revisa las órdenes pendientes antes de calcular otro envío.</p>':
   c.amounts&&raw?detail(cal,c,raw,clock):$('pz94A').value.trim()?'<p class="xpNote">Para ver el reparto, comprueba los datos del Núcleo y el IPCA en el plan de S70.</p>':'';
  if(out!==cache){node.innerHTML=out;cache=out}
  node.toggleAttribute('data-ready',!!c.amounts&&!!out);
 }catch(e){cache='';node.removeAttribute('data-ready');node.textContent='Calendario no disponible. Revisa los datos del plan.'}
}
function refresh(){clearTimeout(timer);timer=setTimeout(render,35)}
host.XpNomina={...api,refresh};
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
