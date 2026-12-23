/* XP-REC · Aportación. Bandas orientativas de cierre. No genera órdenes.
   El original de cada cierre queda en el dispositivo. Sin reconstrucción histórica. */
(function(host){
'use strict';
const standalone=typeof module!=='undefined'&&module.exports;
const cal=standalone?require('./calendario-orden.js'):host.XpOrdenX11;
const hash=(standalone?require('./rec-fondos.js'):host.XpRecFondos).sha256;
const KEY='xp.rec.aportacion.v1', MODEL='R28-V1', ZERO='0'.repeat(64), DAY=864e5;
const valid=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const pos=x=>Number.isFinite(x)&&x>0, fmt=(x,n=2)=>x.toLocaleString('es-ES',{minimumFractionDigits:n,maximumFractionDigits:n});
const cache=new Map();
function open(f){
 if(!cache.has(f))cache.set(f,cal.sesion(f));
 return cache.get(f);
}
function distance(a,b){
 let h=0;
 for(let t=Date.parse(a)+DAY,end=Date.parse(b);t<=end;t+=DAY){
  if(open(new Date(t).toISOString().slice(0,10)))h++;
  if(h>40)break;
 }
 return h;
}
function windowDates(today){
 const [y,m]=today.split('-').map(Number);
 for(let k=0;k<2;k++){
  const dt=new Date(Date.UTC(y,m-1+k,1));
  const dates=cal.sesionesMes(dt.getUTCFullYear(),dt.getUTCMonth()+1).filter(d=>d>today&&+d.slice(8)>=26&&+d.slice(8)<=30);
  if(dates.length)return dates;
 }
 return [];
}
function estimate(points,today){
 const last=points.at(-1),empty=reason=>({reason,bands:[]});
 if(!valid(today)||!last||!valid(last.f)||last.f>today||!pos(last.value))return empty('Falta un cierre confirmado.');
 if(distance(last.f,today)>1||Date.parse(today)-Date.parse(last.f)>7*DAY)return empty('Pendiente de un cierre reciente.');
 const changes=[];
 for(let i=points.length-1;i>0&&changes.length<63;i--){
  const a=points[i-1],b=points[i];
  if(!valid(a.f)||a.f>=b.f||!pos(a.value))return empty('Revisa las fechas de cierre.');
  // El calendario de un VL confirmado puede diferir de TARGET.
  const k=Math.max(1,distance(a.f,b.f));
  if(k>10)break;
  changes.push({k,q:Math.log(b.value/a.value)**2/k});
 }
 if(changes.length<12)return empty(changes.length+'/12 variaciones confirmadas. Esperando más cierres.');
 changes.reverse();
 let v=changes.slice(0,12).reduce((s,c)=>s+c.q,0)/12;
 for(const {k,q} of changes.slice(12)){const w=.94**k;v=w*v+(1-w)*q}
 if(!pos(v))return empty('Aún no hay variación suficiente para estimar un intervalo.');
 const bands=windowDates(today).map(f=>{
  const z=1.2815515655*Math.sqrt(v*distance(last.f,f));
  return {f,lo:last.value*Math.exp(-z),hi:last.value*Math.exp(z)};
 });
 if(!bands.length||bands.some(b=>!pos(b.lo)||!pos(b.hi)||b.lo>=b.hi))return empty('Sin intervalo disponible.');
 return {bands,reason:'',n:changes.length};
}
function signature(row){const {digest,...fields}=row;return hash(JSON.stringify(fields))}
function read(st){
 try{
  const log=JSON.parse(st.getItem(KEY)??'[]');
  if(!Array.isArray(log))return null;
  const seen=new Set();
  for(let i=0;i<log.length;i++){
   const r=log[i],key=r.scope+'|'+r.origin;
   if(r.model!==MODEL||typeof r.scope!=='string'||seen.has(key)||!valid(r.origin)||!valid(r.issued)||r.origin>r.issued||
    r.prev!==(i?log[i-1].digest:ZERO)||r.digest!==signature(r)||!Array.isArray(r.bands)||!r.bands.length||
    r.bands.some((b,j)=>!valid(b.f)||b.f<=r.issued||!pos(b.lo)||!pos(b.hi)||b.lo>=b.hi||(j&&r.bands[j-1].f>=b.f)))return null;
   seen.add(key);
  }
  return log;
 }catch{return null}
}
function record(st,scope,points,today,block=''){
 if(block)return {rows:[],reason:block};
 const log=read(st);
 if(!log)return {rows:[],reason:'Registro de aportación no disponible. Revisa el almacenamiento local.'};
 const last=points.at(-1),out=estimate(points,today);
 if(!last||!valid(today)||!valid(last.f)||last.f>today)return {rows:[],reason:out.reason};
 const all=log.filter(r=>r.scope===scope);
 let reason=out.reason;
 if(!reason&&!all.some(r=>r.origin>=last.f||r.issued>today)){
  const r={scope,origin:last.f,issued:today,model:MODEL,bands:out.bands,prev:log.at(-1)?.digest||ZERO};
  r.digest=signature(r);
  try{
   st.setItem(KEY,JSON.stringify([...log,r]));
   all.push(r);
  }catch{reason='No se pudo guardar la nueva previsión. Comprueba el espacio disponible.'}
 }
 const dates=windowDates(today);
 const rows=all.filter(r=>r.origin<=last.f&&r.issued<=today&&r.bands.some(b=>dates.includes(b.f)));
 if(!rows.length&&!reason)reason='La ventana ha cambiado. Esperando el siguiente cierre confirmado.';
 return {rows,dates,reason};
}
// Segmentación exacta. Cada emisión solo puede votar una vez por fecha.
function cells(rows,dates){
 const out=[];
 for(const f of dates){
  const intervals=rows.map(r=>r.bands.find(b=>b.f===f)).filter(Boolean);
  const cuts=[...new Set(intervals.flatMap(b=>[b.lo,b.hi]))].sort((a,b)=>a-b);
  for(let i=1;i<cuts.length;i++){
   const lo=cuts[i-1],hi=cuts[i],n=intervals.filter(b=>b.lo<=lo&&b.hi>=hi).length;
   if(n)out.push({f,lo,hi,n,total:intervals.length});
  }
 }
 return out;
}
// Unión de tramos máximos y búsqueda exhaustiva de la mayor superficie
// rectangular común. No unir al atravesar un día ausente o un hueco de precio.
function hottest(cells){
 const peak=cells.reduce((p,c)=>Math.max(p,c.n),0);
 if(peak<2)return null;
 const groups=new Map();
 for(const c of cells.filter(c=>c.n===peak).sort((a,b)=>a.f.localeCompare(b.f)||a.lo-b.lo)){
  if(!groups.has(c.f))groups.set(c.f,[]);
  const spans=groups.get(c.f),tail=spans.at(-1);
  if(tail&&c.lo<=tail.hi)tail.hi=Math.max(c.hi,tail.hi);
  else spans.push({lo:c.lo,hi:c.hi});
 }
 let best=null,prev=[],date='';
 for(const [f,spans] of groups){
  const active=spans.map(s=>({...s,first:f}));
  if(Date.parse(f)-Date.parse(date)===DAY)for(const a of prev)for(const b of spans){
   const lo=Math.max(a.lo,b.lo),hi=Math.min(a.hi,b.hi);
   if(hi>lo)active.push({first:a.first,lo,hi});
  }
  for(const s of active){
   const area=(s.hi-s.lo)*(1+(Date.parse(f)-Date.parse(s.first))/DAY);
   if(!best||area>best.area)best={...s,last:f,area,n:peak};
  }
  date=f;prev=active;
 }
 return best;
}
const alpha=n=>1-.76**n;
function frame(x,y,w,h){
 if(![x,y,w,h].every(Number.isFinite)||w<=0||h<=0)return '';
 return '<rect data-xp-hot="true" x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" rx="'+Math.min(2,h/5,w/5)+'" fill="none" stroke="#efb52a" stroke-width="'+Math.min(2.4,Math.max(1,h/3))+'" pointer-events="none"/>';
}
function classic(cells,X,Y,left,right,width){
 const best=cells.filter(c=>c.n>=2).sort((a,b)=>b.n-a.n||(b.hi-b.lo)-(a.hi-a.lo))[0];
 if(!best)return '';
 const x=X(best),a=Math.max(left,x-width/2),b=Math.min(right,x+width/2);
 return frame(a,Y(best.hi),b-a,Y(best.lo)-Y(best.hi));
}
function draw(svg,points,dates,layers,hot,fund){
 const W=svg.clientWidth,H=svg.clientHeight;
 const L= Math.min(W*.25,fund?62:51),R=W-6,T=20,B=H-27;
 const price=v=>fund?fmt(v,v<25?3:2):fmt(v-100)+' %';
 const label=(x,y,s,a='middle',c='var(--ink2)')=>'<text x="'+x+'" y="'+y+'" text-anchor="'+a+'" font-size="10" fill="'+c+'">'+s+'</text>';
 const date=f=>new Date(f+'T00:00:00Z').toLocaleDateString('es-ES',{day:'numeric',month:'short',timeZone:'UTC'});
 svg.innerHTML='';
 if(!W||!H||!points.length||R<=L||B<=T)return;
 const first=points[0],last=points.at(-1),start=Date.parse(first.f),end=Date.parse(last.f);
 const values=[...points.map(p=>p.value),...layers.flatMap(c=>[c.lo,c.hi])];
 const min=Math.min(...values),max=Math.max(...values),pad=Math.max((max-min)*.09,max*.0003),lo=min-pad,hi=max+pad;
 const slots=dates.length?1+Math.round((Date.parse(dates.at(-1))-Date.parse(dates[0]))/DAY):0;
 const w=Math.min(45,(R-L)*.46/Math.max(3,slots)),base=R-w*slots;
 const Y=v=>T+(B-T)*(hi-v)/(hi-lo),X=f=>base+w*(Date.parse(f)-Date.parse(dates[0]))/DAY;
 const stop=base-(slots?14:0),P=f=>start===end?stop:L+(stop-L)*(Date.parse(f)-start)/(end-start);
 let g='';
 for(let i=0;i<5;i++){
  const v=lo+(hi-lo)*i/4,y=Y(v);
  g+='<path d="M'+L+' '+y+'H'+R+'" stroke="var(--line)" stroke-width=".8"/>'+label(L-6,y+3,price(v),'end');
 }
 const path=points.map(p=>P(p.f).toFixed(2)+' '+Y(p.value).toFixed(2)).join('L');
 g+='<path d="M'+path+'" stroke="var(--ink)" stroke-width="2.1" fill="none" stroke-linejoin="round"/>'+
  '<circle cx="'+P(last.f)+'" cy="'+Y(last.value)+'" r="3.3" fill="var(--ink)"/>';
 if(stop-L>87&&first.f!==last.f)g+=label(L,H-8,date(first.f),'start');
 g+=label(stop,H-8,date(last.f),'end');
 for(const c of layers){
  g+='<rect shape-rendering="crispEdges" data-xp28-cell="'+c.n+'" x="'+X(c.f)+'" y="'+Y(c.hi)+'" width="'+w+'" height="'+(Y(c.lo)-Y(c.hi))+
   '" fill="var(--xp28-blue,#0b428f)" fill-opacity="'+alpha(c.n)+'"><title>'+date(c.f)+' · '+price(c.lo)+' – '+price(c.hi)+' · '+c.n+' de '+c.total+'</title></rect>';
 }
 if(hot)g+=frame(X(hot.first),Y(hot.hi),X(hot.last)+w-X(hot.first),Y(hot.lo)-Y(hot.hi));
 for(const f of dates)g+=label(X(f)+w/2,H-8,f.slice(8),'middle',f.endsWith('-28')?'var(--amber)':'var(--ink2)');
 if(slots)g+=label(R,11,new Date(dates[0]+'T00:00:00Z').toLocaleDateString('es-ES',{month:'long',year:'numeric',timeZone:'UTC'}),'end');
 svg.innerHTML=g;
 svg.setAttribute('aria-label',(fund?'Valor liquidativo':'Rentabilidad ajustada por aportaciones')+' y confluencia experimental de cierres en torno al día 28');
}
function render(svg,panel,data,visible,fund=false){
 let step=data.rows.length;
 const dates=data.dates||[],nf=v=>fund?fmt(v,v<25?4:2)+' €':fmt(v-100)+' %';
 const date=f=>new Date(f+'T12:00:00Z').toLocaleDateString('es-ES',{day:'numeric',month:'short',timeZone:'UTC'});
 function paint(){
  const rows=data.rows.slice(0,step),last=rows.at(-1),layers=cells(rows,dates),hot=hottest(layers);
  const pts=step===data.rows.length?visible:visible.filter(p=>p.f<=last.origin);
  draw(svg,pts,dates,layers,hot,fund);
  const span=hot?(hot.first===hot.last?date(hot.first):hot.first.slice(8)+'–'+date(hot.last)):'';
  const info=hot?'<div class="xp28-result"><div>Máxima confluencia · '+span+'<b>'+nf(hot.lo)+' – '+nf(hot.hi)+'</b></div><div>Coinciden<b>'+hot.n+' de '+step+'</b></div></div>':
    step===1?'Primera banda guardada. El marco aparecerá cuando coincidan dos o más previsiones.':step>1?'Aún no coinciden los intervalos.':'';
  panel.innerHTML=info+(data.reason?'<p class="xp28-reason"></p>':'')+
   (last?'<div class="xp28-steps"><button type="button" aria-label="Previsión anterior" '+(step<2?'disabled':'')+'>‹</button><span>VL del '+date(last.origin)+' · '+step+' / '+data.rows.length+'</span><button type="button" aria-label="Previsión siguiente" '+(step===data.rows.length?'disabled':'')+'>›</button></div>':'')+
   '<div class="xp28-note">Experimental · El azul indica coincidencias, no probabilidades. Fechas de cierre según TARGET, sujetas al calendario de cada fondo.</div>';
  if(data.reason)panel.querySelector('.xp28-reason').textContent=data.reason;
  panel.querySelectorAll('button').forEach((el,i)=>el.onclick=()=>{step=Math.max(1,Math.min(data.rows.length,step+(i?1:-1)));paint()});
 }
 paint();
}
const api=Object.freeze({KEY,MODEL,estimate,record,read,windowDates,cells,hottest,classic,alpha,render,draw,distance});
if(standalone)module.exports=api;else host.XpRec28=api;
})(typeof globalThis==='undefined'?this:globalThis);
