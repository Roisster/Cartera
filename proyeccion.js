/* xPerity · Proyecciones en EUR. No guarda posiciones ni modifica las colecciones del motor. */
(function(host){
'use strict';
const years=[1,3,5,10], day=86400000;
const validDate=d=>typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d;
const step=(d,m)=>{
 const t=new Date(d),k=Date.UTC(t.getUTCFullYear(),t.getUTCMonth()+m,1),stop=new Date(k);
 stop.setUTCMonth(stop.getUTCMonth()+1,0);
 return new Date(k+day*(Math.min(t.getUTCDate(),stop.getUTCDate())-1)).toISOString().slice(0,10);
};
const median=a=>{const s=a.slice().sort((x,y)=>x-y);return (s[(s.length-1)>>1]+s[s.length>>1])/2};
const finite=Number.isFinite,rate=x=>finite(x)&&x>=-80&&x<=100;
function check(ok,msg='El catálogo de gestoras no es válido.'){if(!ok)throw Error(msg)}
function validate(c,today){
 check(c&&c.schema===1&&Number.isSafeInteger(c.revision)&&c.revision>0&&validDate(c.verified)&&c.verified<=today&&c.currency==='EUR'&&c.unit==='nominal-annualized-pct');
 check(Array.isArray(c.equities)&&c.equities.length<=60&&c.bonds);
 const keys=new Set();
 for(const a of [...c.equities,c.bonds]){
  check(a&&validDate(a.asOf)&&a.asOf<=c.verified&&typeof a.manager==='string'&&a.manager.trim()&&typeof a.source==='string'&&a.source.trim());
  const u=new URL(a.url);check(u.protocol==='https:'&&!u.username&&!u.password);
  if(a===c.bonds){check(a.years===10&&a.basis==='global-aggregate-EUR-hedged'&&rate(a.low)&&rate(a.high)&&a.low<=a.high);continue}
  check(years.includes(a.years)&&a.basis==='EUR-unhedged'&&rate(a.world)&&rate(a.em));
  const k=a.years+'-'+a.manager.trim().toLowerCase();check(!keys.has(k));keys.add(k);
 }
 for(const h of years){const n=c.equities.filter(a=>a.years===h).length;check(n>=2||(h<5&&!n),'Se necesitan dos gestoras distintas por plazo publicado.')}
 return c;
}
function consensus(c){
 const curve={};
 for(const h of years.slice().reverse()){
  const a=c.equities.filter(r=>r.years===h);
  const x=a.length?{world:median(a.map(r=>r.world)),em:median(a.map(r=>r.em)),n:a.length,source:h}:curve[5];
  curve[h]={...x,bond:(c.bonds.low+c.bonds.high)/2};
 }
 return curve;
}
// Curva de factores acumulados. Se interpola en logaritmos, sin promediar plazos distintos.
function interpolate(nodes,m){
 const k=nodes.findIndex(p=>p[0]>=m);
 if(k===0)return nodes[0][1];
 check(k>0,'El plazo queda fuera de la curva.');
 const [a,u]=nodes[k-1],[b,v]=nodes[k];return u+(v-u)*(m-a)/(b-a);
}
function central(p,c,start,custom){
 const ref=consensus(c);
 const series=[0,1,2,3].map(i=>[[0,0],...years.map(h=>{
  const r=ref[h];return [12*h,h*Math.log1p(([r.world,r.em,r.world,r.bond][i])/100)];
 })]);
 const raw=[];
 for(let m=0;m<=120;m++){
  const t=m/12;
  let v=p.cash+p.w.reduce((s,w,i)=>s+w*Math.exp(interpolate(series[i],m)),0);
  for(const a of p.alts){
   const dur=Math.min(t,Math.max(0,(Date.parse(a.end)-Date.parse(start))/(365.25*day)));
   v+=a.weight*Math.pow(1+a.rate/100,dur)*Math.pow(1+ref[10].bond/100,t-dur);
  }
  check(v>0&&finite(v)&&p.fees>=0&&p.fees<100,'Faltan pesos o costes válidos.');
  raw[m]=Math.log(v)+t*Math.log1p(-p.fees/100);
 }
 const delta=[[0,0],...years.map(h=>{
  const x=custom[h];check(x==null||rate(x),'Usa tasas entre −80 % y 100 %.');
  return [12*h,x==null?0:h*Math.log1p(x/100)-raw[h*12]];
 })];
 return raw.map((v,m)=>Math.exp(v+interpolate(delta,m)));
}
// Choques comunes para todos los plazos, pesos al inicio, bloques circulares de 12 meses.
let memo={};
function risk(history,w){
 const key=JSON.stringify([history,w]);if(memo.key===key)return memo.values;
 const z=history.map(r=>Math.log1p(w.reduce((s,x,i)=>s+x*r[i],0)));
 check(z.length>=24&&z.every(finite),'Histórico insuficiente para calcular la banda.');
 const mean=z.reduce((s,x)=>s+x,0)/z.length;
 const n=2000,A=Array.from({length:121},()=>new Float64Array(n));
 for(let k=0;k<n;k++){
  let seed=20261219+k*7919,v=0,i=0;
  for(let m=1;m<=120;m++){
   if((m-1)%12===0){seed=(Math.imul(seed,1664525)+1013904223)>>>0;i=Math.floor(seed/4294967296*z.length)}
   v+=z[i]-mean;i=(i+1)%z.length;A[m][k]=v;
  }
 }
 const values=A.map(a=>{a.sort();const q=p=>{const x=p*(n-1),i=Math.floor(x);return Math.exp(a[i]+(a[i+1]-a[i])*(x-i))};return [q(.1),q(.9)]});
 memo={key,values};return values;
}
// Cada versión distingue cuándo se elaboró y desde qué día se mide.
// El recorrido diario del primer mes interpola la dispersión con raíz del tiempo.
function knots(a){return [...a.points,...(a.cuts||[])].sort((x,y)=>x.d.localeCompare(y.d))}
function level(a,d){
 const nodes=knots(a),i=nodes.findIndex(p=>p.d>=d);
 check(i>=0&&d>=nodes[0].d,'Fecha fuera de la curva guardada.');
 if(!i||nodes[i].d===d)return nodes[i];
 const x=nodes[i-1],y=nodes[i],t=Date.parse(d),b=Date.parse(x.d),e=Date.parse(y.d),origin=Date.parse(nodes[0].d);
 const k=(t-b)/(e-b),v=x.v*Math.pow(y.v/x.v,k);
 const z=e<=Date.parse(a.points[1].d)?(Math.sqrt(t-origin)-Math.sqrt(b-origin))/(Math.sqrt(e-origin)-Math.sqrt(b-origin)):k;
 const lim=type=>v*Math.exp((1-z)*Math.log(x[type]/x.v)+z*Math.log(y[type]/y.v));
 return {d,v,lo:lim('lo'),hi:lim('hi')};
}
function at(plan,date){return level(plan,date).v}
function make(p,c,date,manual,history,prev){
 validate(c,date);
 const opening=!prev&&p.opening&&p.allow?p.opening:null,src=opening||p;
 const first=prev?.origin||opening?.date||date,active=prev?date:first;
 check(validDate(first)&&first<=date&&(!prev||prev.date<=date),'No se puede fechar una revisión en el pasado.');
 check(src.total>0&&finite(src.total)&&src.w.length===4&&src.w.every(x=>finite(x)&&x>=0)&&src.cash>=0&&Math.abs(src.cash+src.alts.reduce((s,x)=>s+x.weight,0)+src.w.reduce((s,x)=>s+x,0)-1)<1e-6,'No se ha podido conciliar el patrimonio.');
 const mid=central(src,c,active,manual);
 const [histY,histM]=(p.historyStart||'2003-05').split('-').map(Number);
 const lastMonth=Math.max(0,(+first.slice(0,4)-histY)*12+(+first.slice(5,7)-histM));
 const sample=history.slice(0,lastMonth);
 const band=prev?null:risk(sample,src.w);
 const anchor=prev?level(prev,date):null;
 const curve=mid.map((v,m)=>[Date.parse(step(active,m)),Math.log(v)]);
 const cuts=prev?[...(prev.cuts||[])]:[];
 if(prev&&!prev.points.some(r=>r.d===date)&&!cuts.some(r=>r.d===date))cuts.push(anchor);
 // Se conserva la incertidumbre acumulada desde el origen al revisar la tasa.
 const points=mid.map((x,m)=>{
  const d=step(first,m);
  if(!prev)return {d,v:x,lo:x*band[m][0],hi:x*band[m][1]};
  const old=prev.points[m];
  if(d<=date)return {...old};
  const v=anchor.v*Math.exp(interpolate(curve,Date.parse(d)));
  return {d,v,lo:v*old.lo/old.v,hi:v*old.hi/old.v};
 });
 return {track:2,date,origin:first,created:prev?.created||prev?.date||date,base:prev?.base||src.total,hold:prev?.hold||p.hold,manual,c,points,cuts,
  n:prev?.n??sample.length,allocation:{w:src.w,cash:src.cash,fees:src.fees,alts:src.alts},observed:p.total};
}
function timeline(plan,p,h,zoom){
 const begin=plan.points[0].d;
 const ok=!p.demo&&p.hold===plan.hold&&p.allow&&p.from<=plan.origin;
 const real=ok?p.real.filter(r=>r.d>=begin&&r.d<=plan.points[120].d).map(r=>({d:r.d,v:r.v/plan.base})):[];
 const canZoom=real.length>1&&real.at(-1).d>begin;
 const detail=zoom&&canZoom;
 const end=detail?real.at(-1).d:plan.points[12*h].d;
 const actual=real.filter(q=>q.d<=end),dates=new Set([begin,end,...actual.map(r=>r.d)]);
 for(const q of knots(plan))if(q.d<=end)dates.add(q.d);
 // Las dos series usan las mismas fechas y la misma escala, sin ajustar la banda a los resultados.
 for(let t=Date.parse(begin)+day;t<Math.min(Date.parse(end),Date.parse(plan.points[1].d));t+=day)dates.add(new Date(t).toISOString().slice(0,10));
 const F=[...dates].sort().map(d=>level(plan,d));
 return {F,real:actual,canZoom,detail,ok,begin,end};
}
function annual(plan,h){return (Math.pow(plan.points[h*12].v/plan.points[0].v,1/h)-1)*100}
function parseRate(x){
 const t=x.trim().replace(',','.');if(!t)return null;
 check(/^[+-]?(?:\d+(?:\.\d*)?|\.\d+)$/.test(t)&&rate(+t),'Usa una tasa anual válida entre −80 % y 100 %.');return +t;
}
function canonical(o){
 if(Array.isArray(o))return '['+o.map(canonical).join(',')+']';
 if(o&&typeof o==='object')return '{'+Object.keys(o).sort().map(k=>JSON.stringify(k)+':'+canonical(o[k])).join(',')+'}';
 return JSON.stringify(o);
}
async function fingerprint(body){
 const digest=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(canonical(body)));
 return [...new Uint8Array(digest)].map(n=>n.toString(16).padStart(2,'0')).join('');
}
async function archive(entries,months,date,scope){
 const body={...(scope==='nucleo'?{scope}:{}),format:'xperity-referencias-v1',date,entries,months};
 return {...body,sha256:await fingerprint(body)};
}
function validateEntries(entries,today,legacy=false){
 check(Array.isArray(entries),'No se pudo leer el archivo de referencias.');
 let prev;
 for(const a of entries){
  check(validDate(a.date)&&a.date<=today&&finite(a.base)&&a.base>0&&a.points?.length===121&&a.points.every((x,j)=>x.d===step(a.track===2?a.origin:a.date,j)&&[x.v,x.lo,x.hi].every(y=>finite(y)&&y>0)&&x.lo<=x.hi),'Revisa el registro de versiones o la fecha del dispositivo.');
  validate(a.c,a.date);
  check(a.origin===entries[0].origin&&a.base===entries[0].base&&a.hold===entries[0].hold&&typeof a.hold==='string');
  check(a.manual&&Object.keys(a.manual).every(k=>years.includes(+k)&&rate(a.manual[k])));
  const x=a.allocation;
  check(x&&Array.isArray(x.w)&&x.w.length===4&&x.w.every(finite)&&finite(x.cash)&&finite(x.fees)&&Array.isArray(x.alts)&&x.alts.every(v=>finite(v.weight)&&validDate(v.end)&&finite(v.rate)));
  if(a.track===2){
   check(validDate(a.origin)&&validDate(a.created)&&a.origin<=a.created&&a.created<=a.date&&Array.isArray(a.cuts)&&a.cuts.every(q=>validDate(q.d)&&q.d<=a.date&&q.d>a.origin&&[q.v,q.lo,q.hi].every(v=>finite(v)&&v>0)));
   check(Math.abs(a.points[0].v-1)<1e-8);
   if(prev){
    // Al eliminar una revisión intermedia, comprobar el tramo común hasta la anterior conservada.
    const joint=prev.date;
    check(a.date>=prev.date&&Math.abs(at(prev,joint)-at(a,joint))<1e-8,'La serie no enlaza con la versión anterior.');
    for(const q of [...knots(prev),...a.cuts.map(r=>level(prev,r.d))])if(q.d<=joint&&q.d>=prev.points[0].d){
     const z=level(a,q.d);check(['v','lo','hi'].every(k=>Math.abs(q[k]-z[k])<1e-8),'La revisión cambia el tramo anterior.');
    }
   }
  }else if(!legacy)check(Math.abs(a.points[0].v-(prev?at(prev,a.date):1))<1e-8,'La serie no enlaza con la versión anterior.');
  prev=a;
 }
 return entries;
}
async function frozen(doc,today){
 const {integridad,...body}=doc,per=doc.periodo,r=doc.niveles_retorno_decimal;
 check(integridad?.algoritmo==='SHA-256'&&typeof doc.id==='string'&&doc.id.length<100&&per&&r,'Elige el JSON de una referencia mensual congelada.');
 check(await fingerprint(body)===integridad.sha256,'La huella de la referencia no coincide.');
 const month=per.desde.slice(0,7);
 check(validDate(per.desde)&&per.desde===month+'-01'&&validDate(per.hasta)&&Date.parse(per.hasta)+day===Date.parse(step(per.desde,1))&&validDate(per.baseline_fecha)&&(Date.parse(per.baseline_fecha)+day===Date.parse(per.desde)||per.baseline_fecha===lastSession(Date.parse(per.desde)-day)));
 check(validDate(doc.fecha_congelacion)&&doc.fecha_congelacion<=today&&doc.fecha_congelacion<per.desde&&[r.inferior,r.central,r.superior].every(x=>finite(x)&&x> -1)&&r.inferior<=r.central&&r.central<=r.superior);
 return {original:doc,id:doc.id,month,created:doc.fecha_congelacion,anchor:per.baseline_fecha,end:per.hasta,low:r.inferior,central:r.central,high:r.superior,digest:integridad.sha256};
}
const panel=`
<div id="xpBody" hidden>
 <div id="xpNumbers" class="xpNumbers"></div>
 <p class="small" id="xpChange"></p><button id="xpCurrent" type="button" hidden>Volver a vigente</button><div id="xpTracking"></div>
 <div class="xpRow"><button type="button" id="xpRefresh">Actualizar previsiones</button><button type="button" id="xpPin">Fijar referencia</button></div>
 <p class="small" id="xpStatus" role="status" aria-live="polite"></p>
 <div id="xpProposed" hidden><div id="xpProposal"></div><button type="button" id="xpApply">Aplicar desde hoy</button></div>
 <details><summary>Ajustar proyección</summary>
  <p class="small" data-xp-copy="exp" style="display:none!important">Indica tasas anuales netas de costes para el tramo futuro. La tasa total desde el inicio combina los tramos anteriores con el nuevo. Deja en blanco los plazos que deban seguir el modelo. Se guarda como ajuste personal desde hoy.</p>
  <div class="xpFields">${years.map(y=>`<label>${y}A · %<input id="xpR${y}" type="text" inputmode="decimal" autocomplete="off" maxlength="10" placeholder="Auto"></label>`).join('')}</div>
  <div class="xpRow"><button type="button" id="xpManual">Guardar ajuste</button><button type="button" id="xpReset">Volver al modelo</button></div>
  <p class="small" id="xpFeedback" role="status"></p>
 </details>
 <details id="xpRecords"><summary>Referencias congeladas</summary><div id="xpList"></div>
  <button type="button" id="xpExport">Exportar referencias</button>
  <p class="small" data-xp-copy="exp" style="display:none!important">Abre una copia de referencias o un archivo mensual JSON. Se comprueba en tu dispositivo. Guarda una copia privada antes de cambiar de navegador.</p>
  <input id="xpFile" type="file" accept=".json,application/json" aria-label="Cargar referencias congeladas">
  <p class="small" id="xpFileStatus" role="status"></p>
 </details>
</div>`;
function verdict(actual,band){
 return actual<band.lo?'Por debajo':actual>band.hi?'Por encima':'Dentro';
}
const calendario=()=>(typeof window==='undefined'?globalThis:window).XpOrdenX11;
function lastSession(end){
 const d=new Date(end);
 // Última sesión con VL: ni fin de semana ni cierre del calendario (marzo de 2029 acaba en Viernes Santo).
 const abre=f=>calendario()?calendario().sesion(f):![0,6].includes(new Date(f).getUTCDay());
 while(!abre(d.toISOString().slice(0,10)))d.setUTCDate(d.getUTCDate()-1);
 return d.toISOString().slice(0,10);
}
function calendarReport(records,origin,created,now,stop){
 const groups=new Map(),current=now.slice(0,7);
 for(const r of records){
  if(r.date>now||r.date<origin||r.date>stop)continue;
  const m=r.date.slice(0,7);
  if(!groups.has(m))groups.set(m,[]);
  groups.get(m).push(r);
 }
 const years=new Map();
 for(let d=origin.slice(0,7)+'-01';d<=now&&d<=stop;d=step(d,1)){
  const key=d.slice(0,7),y=key.slice(0,4);
  const rows=(groups.get(key)||[]).sort((a,b)=>b.date.localeCompare(a.date));
  const due=lastSession(Date.parse(step(d,1))-day);
  const close=rows.length&&rows[0].date>=due?rows[0]:null;
  if(!years.has(y))years.set(y,{y,months:[]});
  years.get(y).months.unshift({key,rows,close,due,current:key===current,partial:d<created});
 }
 return [...years.values()].reverse().map(y=>({...y,current:y.y===now.slice(0,4),
  complete:y.months.length===12&&created<=y.y+'-01-01'&&origin<=y.y+'-01-01',
  close:y.months[0].key.endsWith('-12')?y.months[0].close:null}));
}
function reportHTML(years,fmt,fd,table,row,fixed){
 const names=['Enero','Febrero','Marzo','Abril','Mayo','Junio','Julio','Agosto','Septiembre','Octubre','Noviembre','Diciembre'];
 function result(r){
  if(!r)return '<span class="pending">Falta cierre</span>';
  const v=verdict(r.actual,r.band),ok=v==='Dentro';
  const label=!fixed||r.retro?v:ok?'Cumplida · dentro':'Fuera · '+v.toLowerCase();
  return '<span class="'+(ok?'inside':'outside')+'">'+label+(r.estimate?' · estimado':'')+(!fixed||r.retro?' · retrospectivo':'')+'</span>';
 }
 function details(key,title,status,body){
  return '<details data-period="'+key+'"><summary><b>'+title+'</b>'+status+'</summary>'+body+'</details>';
 }
 function month(m){
  const name=names[+m.key.slice(-2)-1]+' '+m.key.slice(0,4);
  const content=table('Seguimiento por fecha',m.rows.map(r=>row(fd(r.date).slice(0,5),r.date.slice(0,4),r.band,r.actual,fmt,'Pendiente',r.estimate,r.retro)))||'<p>Sin cierres registrados.</p>';
  if(m.current)return '<h4>'+name+' · en curso</h4>'+content;
  return details(m.key,name+(m.partial?' · parcial':''),result(m.close),content);
 }
 return years.map(y=>{
  const body=y.months.map(month).join('');
  if(y.current)return body;
  if(!y.complete)return body;
  return details(y.y,y.y+(y.complete?'':' · parcial'),result(y.close),body);
 }).join('');
}
function init({$,esc,fd,fp,eur,e2,today,history,get,fallback,redraw,download,prefix='',scope='patrimonio'}){
 $('tot95L').insertAdjacentHTML('afterend',prefix?panel.replace(/id="([^"]+)"/g,(_,id)=>'id="'+prefix+id+'"'):panel);
 const ns='motorPatrimonial.xperity.'+(scope==='nucleo'?'nucleo.':''),catKey='motorPatrimonial.xperity.cma.v1',fixedKey=ns+'month.',status=(s,id='xpStatus')=>{$(id).textContent=s};
 const format=x=>x.toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' %';
 const read=k=>{try{return localStorage.getItem(k)}catch(_){return null}};
 const write=(k,value,old)=>{
  check(read(k)===old,'Esta referencia ha cambiado en otra pestaña. Vuelve a abrir la vista.');
  const raw=JSON.stringify(value);
  try{localStorage.setItem(k,raw);if(localStorage.getItem(k)===raw)return}catch(_){}
  throw Error('Sin espacio o sin permiso para guardar en este navegador.');
 };
 const getFixed=m=>{
  const raw=read(fixedKey+m);if(!raw)return null;const f=JSON.parse(raw);
  check(f.month===m&&validDate(f.anchor)&&validDate(f.end)&&validDate(f.created)&&[f.low,f.central,f.high].every(finite),'Revisa la referencia mensual guardada.');return f;
 };
 const indexFixed=()=>{const out=[];try{for(let i=0;i<localStorage.length;i++){const k=localStorage.key(i);if(k.startsWith(fixedKey))out.push(getFixed(k.slice(fixedKey.length)))}}catch(_){}return out.filter(Boolean).sort((a,b)=>a.month.localeCompare(b.month))};
 // Referencias locales previas al archivo importable. Solo lectura, sin reconstruirlas.
 function legacyMonths(){
  if(scope==='nucleo')return [];
  const prefix='motorPatrimonial.monthLevels.v1.',months=[];
  try{
   for(let i=0;i<localStorage.length;i++){
    const key=localStorage.key(i);if(!key?.startsWith(prefix))continue;
    try{
     const m=JSON.parse(read(key));
     if(m?.version===1&&key===prefix+m.month&&validDate(m.month+'-01')&&validDate(m.anchor)&&
       [m.low,m.central,m.high].every(finite)&&m.low<=m.central&&m.central<=m.high)months.push(m);
    }catch(_){}
   }
  }catch(_){}
  return months.sort((a,b)=>a.month.localeCompare(b.month));
 }
 const catalog=()=>{const raw=read(catKey);return validate(raw?JSON.parse(raw):fallback,today())};
 let choice=-1,state=null,proposal=null,editing='';

 function record(){
  const p=get(),priorKey=ns+(p.demo?'example':'portfolio')+'.v1',key=priorKey+'.desdeInicio',raw=read(key),entries=raw?JSON.parse(raw):[];
  // Mantener las series que ya estaban guardadas con origen en el último cierre.
  const legacyRaw=read(priorKey),legacy=JSON.parse(legacyRaw||'[]');
  validateEntries(legacy,today(),true);
  validateEntries(entries,today());
  return {p,key,raw,entries,legacy,priorKey,legacyRaw};
 }
 function append(c,manual){
  const cur=record(),a=cur.entries,old=a.at(-1),d=today();
  check(!cur.p.coverageBlocked,cur.p.coverageBlocked);
  check(state&&state.raw===cur.raw&&state.key===cur.key,'Se han actualizado los datos. Abre otra vez la vista.');
  check(!old||c.revision>=old.c.revision,'No se puede volver a publicar un catálogo antiguo.');
  if(!old&&Object.keys(manual).length)a.push(make(cur.p,c,d,{},history));
  const next=make(cur.p,c,d,manual,history,a.at(-1));
  if(old&&old.date===d&&old.c.revision===next.c.revision&&canonical(old.manual)===canonical(manual)&&old.observed===next.observed&&old.hold===cur.p.hold)return 'Esa versión ya está guardada.';
  a.push(next);write(cur.key,a,cur.raw);choice=-1;editing='';redraw();
  return 'V'+a.length+' guardada desde el '+fd(d)+'. '+(a.length>1?'Se mantienen las versiones anteriores.':'Puedes compararla con la evolución real.');
 }
 function hide(){
  $('xpBody').hidden=true;$('monthLevelNote').textContent='';
 }
 function invalidate(){
  proposal=null;$('xpProposed').hidden=true;editing='';choice=-1;
  status('');status('','xpFeedback');
 }
 function list(){
  const {entries,legacy,raw,priorKey,legacyRaw}=state;
  const items=[];
  function item(label,info,key,snapshot,index,select=false){
   const id=items.length;
   items.push({key,snapshot,index,label});
   return `<div class="xpRef"><div><b>${esc(label)}</b><small>${esc(info)}</small></div><div>${select?'<button type="button" data-see="'+index+'">'+(choice===index?'Volver a vigente':'Ver')+'</button>':''}<button type="button" data-remove="${id}" aria-label="Eliminar ${esc(label)}">Eliminar</button></div></div>`;
  }
  const rows=(arr,key,snapshot,legacyFlag)=>arr.map((v,i)=>item((legacyFlag?'Anterior · ':'')+'V'+(i+1)+' · '+fd(v.date)+(i===arr.length-1&&!legacyFlag?' · vigente':''),years.map(y=>y+'A '+format(annual(v,y))).join(' · '),key,snapshot,i,!legacyFlag&&i<arr.length-1)).reverse().join('');
  const html=rows(entries,state.key,raw,false)+rows(legacy,priorKey,legacyRaw,true)+indexFixed().map(f=>item('Mes '+f.month.slice(5)+'/'+f.month.slice(0,4),[f.low,f.central,f.high].map(v=>fp(v*100)).join(' · '),fixedKey+f.month,read(fixedKey+f.month),null)).join('');
  state.items=items;
  $('xpList').innerHTML=html||'<p>Aún no hay referencias guardadas.</p>';
 }
 $('xpList').onclick=e=>{
  const b=e.target.closest('button');if(!b||!state)return;
  if(b.dataset.see!=null){const i=+b.dataset.see,back=i===choice;invalidate();choice=back?-1:i;redraw();return}
  const item=state.items[+b.dataset.remove];if(!item)return;
  try{
   const {key,snapshot,index,label}=item;
   if(!host.confirm('¿Eliminar «'+label+'» de este navegador? Solo podrás recuperarla si tienes una copia exportada. Tus inversiones no cambiarán.'))return;
   check(snapshot&&read(key)===snapshot,'La referencia cambió. Vuelve a abrir la vista.');
   if(index==null){localStorage.removeItem(key);check(read(key)===null,'No se pudo eliminar el mes.')}
   else{
    const rest=JSON.parse(snapshot);rest.splice(index,1);
    if(key===state.key)validateEntries(rest,today());
    write(key,rest,snapshot);
   }
   invalidate();redraw();status('Referencia eliminada de este navegador.','xpFileStatus');
  }catch(err){status(err.message,'xpFileStatus')}
 };
 $('xpCurrent').onclick=()=>{invalidate();redraw()};
 function show(pct){
  $('xpBody').hidden=false;
  for(const id of ['xpNumbers','xpTracking','xpList'])$(id).innerHTML='';
  $('xpChange').textContent='';$('xpNumbers').hidden=true;
  try{
   state=record();
   const {p,entries,key}=state;
   if(choice>=entries.length)choice=-1;
   if(p.coverageBlocked){
    list();$('xpPin').hidden=true;$('xpCurrent').hidden=choice<0;
    $('xpManual').disabled=$('xpReset').disabled=$('xpRefresh').disabled=$('xpApply').disabled=true;
    $('xpProposed').hidden=true;
    const a=entries[choice<0?entries.length-1:choice]||state.legacy.at(-1);
    $('monthLevelNote').textContent=a&&pct==='twr'?'Referencia previa congelada, sin recalcular. Cobertura actual no acreditada: comparación orientativa.':p.coverageBlocked;
    if(pct!=='twr'||!a)return null;
    state.a=a;
    return {origin:a.origin,ends:years.map(y=>a.points[12*y].d),demo:false,personal:Object.keys(a.manual).length>0,build:view=>build(a,p,pct,view)};
   }
   $('xpApply').disabled=false;
   const a=entries[choice<0?entries.length-1:choice]||make(p,catalog(),today(),{},history);
   state.a=a;
   $('xpPin').textContent=entries.length?'Recalcular desde hoy':'Fijar referencia';
   $('xpCurrent').hidden=choice<0;
   $('xpPin').hidden=choice>=0||p.demo;
   $('xpManual').disabled=$('xpReset').disabled=$('xpRefresh').disabled=choice>=0;
   const formKey=key+'-'+entries.length+'-'+choice;
   if(editing!==formKey){
    years.forEach(y=>{$('xpR'+y).value=a.manual[y]==null?'':String(a.manual[y]).replace('.',',')});editing=formKey;
   }
   list();
   $('monthLevelNote').textContent=p.demo?'Ejemplo con 100 € · añade tu cartera para comparar.':choice>=0?'Referencia del '+fd(a.date):'';
   return {origin:a.origin,ends:years.map(y=>a.points[12*y].d),demo:p.demo,personal:Object.keys(a.manual).length>0,build:view=>build(a,p,pct,view)};
  }catch(e){$('monthLevelNote').textContent=e.message;state=null;return null}
 }
 function build(a,p,pct,{F,vl,pts,end,range,month}){
  const first=pts[0].f,start=a.origin,stop=a.points.at(-1).d;
  // TWR is a display transform only. No frozen node, input or reference is modified.
  const twr=pct==='twr',anchor=F.findIndex(x=>x.f===first),unitBase=vl[anchor];
  const refBase=twr&&first>=start&&first<=stop?level(a,first).v:1;
  const index=F.findIndex(x=>x.f===start),locked=state.entries.length>0||!!(twr&&state.legacy.length);
  const compatible=p.hold===a.hold&&p.allow&&p.from<=start&&index>=0&&finite(vl[index])&&Math.abs(F[index].W-a.base)<.02;
  // La referencia conserva su base en euros. Un histórico recortado solo admite contraste orientativo.
  const indicative=locked&&!compatible&&p.ledger&&p.allow&&F.length&&F[0].f>=start&&F[0].W>0&&finite(vl[0]);
  
  const ok=twr?!!(anchor>=0&&finite(unitBase)&&unitBase>0&&first>=start&&first<=stop&&(!p.coverageBlocked||state.entries.length||state.legacy.length)):p.demo||compatible||indicative;
  // Cada flujo externo entra al cierre y solo participa en el rendimiento posterior.
  const flows=p.ledger&&!twr?p.real.filter(r=>r.d>start&&r.d<=stop&&r.flow).map(r=>({...r,at:level(a,r.d)})):[];
  function invested(date){
   let l=0,h=F.length;
   while(l<h){const mid=(l+h)>>1;if(F[mid].f<=date)l=mid+1;else h=mid}
   return F[Math.max(0,l-1)]?.B;
  }
  function metric(value,date){
   if(twr){const i=F.findIndex(x=>x.f===date);return i>=anchor&&finite(vl[i])?(vl[i]/unitBase-1)*100:null}
   if(!pct)return value;
   const capital=invested(date);
   return capital>0?(value/capital-1)*100:null;
  }
  function projected(q,k){
   if(twr)return (q[k]/refBase-1)*100;
   let value=a.base*q[k];
   for(const r of flows){if(r.d>q.d)break;value+=r.flow*q[k]/r.at[k]}
   return metric(value,q.d);
  }

  // Un único cálculo por fecha y versión para el trazo, el toque, los objetivos y la tabla.
  const display=v=>pct?fp(v):e2(v);
  const byDay=new Map();
  function bandAt(f){
   if(!byDay.has(f)){
    const q=level(a,f);
    byDay.set(f,{f,lo:projected(q,'lo'),mid:projected(q,'v'),hi:projected(q,'hi')});
   }
   return byDay.get(f);
  }
  const from=first>start?first:start,until=end<stop?end:stop;
  const dates=new Set([from,until]);
  // Con fines de semana ocultos, el eje termina el viernes. La meta conserva la fecha natural.
  const session=lastSession(until);
  if(session>=from)dates.add(session);
  for(const q of pts)if(!q.ext&&q.f>=from&&q.f<=until)dates.add(q.f);
  for(const q of [...knots(a),...flows])if(q.d>=from&&q.d<=until)dates.add(q.d);
  for(let t=Date.parse(from)+day;t<Math.min(Date.parse(until),Date.parse(a.points[1].d));t+=day)dates.add(new Date(t).toISOString().slice(0,10));
  const usable=q=>[q.lo,q.mid,q.hi].every(finite);
  const curve=ok&&from<=until?[...dates].sort().map(bandAt).filter(usable):[];
  const z=curve.at(-1),target=month&&z?.f===end?z:null;
  if(z){
   $('xpNumbers').hidden=false;
   $('xpNumbers').innerHTML=[['P10 · Inferior',z.lo],['Central',z.mid],['P90 · Superior',z.hi]].map(([k,v])=>'<div><span>'+k+'</span><b>'+display(v)+'</b></div>').join('');
   const source=Object.keys(a.manual).length?'Ajuste personal':'Consenso en EUR · v'+a.c.revision;
   $('xpChange').textContent=source+' · '+(target?'Cierre del ':'Proyección al ')+fd(z.f)+(years.includes(range)?' · '+format(annual(a,range))+' anualizado':'')+(locked?'':' · sin fijar');
  }else $('xpChange').textContent=ok?'Sin proyección para estas fechas.':'Comparación pendiente de conciliar fechas, importes o movimientos.';
  if(z&&twr)$('xpChange').textContent+=' · escala porcentual desde '+fd(first)+'; referencia original intacta.';
  else if(z&&p.ledger)$('xpChange').textContent+=a.origin===p.from?' · simulación retrospectiva con el reparto actual y los flujos registrados.':' · se conserva el origen de la referencia fijada.';
  const row=(name,date,projected,actual,fmt,wait='Pendiente',estimate=false,retro=false)=>{
   const result=actual==null?wait:verdict(actual,projected);
   const style=actual==null?'pending':result==='Dentro'?'inside':'outside';
   const quality=actual!=null&&(estimate||wait==='Estimado')?'<small>Estimado</small>':'';
   return `<tr><td>${name}${date?'<small>'+date+'</small>':''}</td><td>${fmt(projected.mid)}<small>${fmt(projected.lo)} a ${fmt(projected.hi)}</small></td><td>${actual==null?'—':fmt(actual)}${quality}</td><td><span class="${style}">${result}</span>${retro?'<small>Previo</small>':''}</td></tr>`;
  };
  const table=(title,rows)=>rows.length?`<div class="xpScroll"><table class="xpTable" aria-label="${title}"><thead><tr><th>Fecha</th><th>Proyección<small>P10 a P90</small></th><th>Real</th><th>Estado</th></tr></thead><tbody>${rows.join('')}</tbody></table></div>`:'';
  const realDates=new Map(p.real.map(q=>[q.d,q]));
  // El seguimiento usa el histórico completo, independientemente del rango mostrado.
  const daily=[];
  if(ok&&!p.demo&&!p.coverageBlocked)for(let i=0;i<F.length;i++){
   const point=F[i],date=point.f,real=realDates.get(date);
   if(!real||point.ext||point.noClose||date<=(twr?first:start)||date>stop||date>today()||(pct&&!(point.B>0)))continue;
   const band=bandAt(date);if(!usable(band))continue;
   daily.push({date,band,actual:metric(point.W,date),estimate:!!(indicative||real.estimate||point.estimated),retro:!locked||date<=a.created});
  }
  let html='';
  if(p.coverageBlocked&&twr)html='<p>Referencia histórica congelada. No acredita cobertura de los activos actuales; no se emiten estados dentro/fuera.</p>';
  else if(ok&&!p.demo){
   const report=calendarReport(daily,start,a.created,today(),stop);
   html='<p>Origen '+fd(start)+(locked?' · Fijada el '+fd(a.created):' · Sin fijar')+'</p>';
   if(target)html+='<p data-xp-copy="exp" style="display:none!important">Los niveles de cierre corresponden al fin de mes. Cada día se compara con su propia banda.</p>';
   if(indicative)html+='<p>Comparación estimada. El histórico actual no coincide con la base original.</p>';
   html+=reportHTML(report,display,fd,table,row,locked);
   html+='<p data-xp-copy="exp" style="display:none!important">Se compara el último cierre del periodo con la banda acumulada. El año se evalúa al cierre de diciembre.</p>';
   if(!locked||daily.some(r=>r.retro))html+='<p>'+(locked?'Previo · hasta el '+fd(a.created)+' inclusive.':'Sin referencia fijada.')+' Comparación retrospectiva.</p>';
  }else if(!p.demo)html='<p>Faltan datos comparables para la referencia del '+fd(start)+'.</p>';
  // Las referencias mensuales usan rentabilidad del mes, no la escala acumulada de la cartera.
  const months=indexFixed().map(f=>{
   const r=fixedSeries(f.month),last=r.series.at(-1),due=today()>=f.end;
   const val=due&&last?.date===lastSession(f.end)&&!r.pending?last.ret:null;
   const wait=!r.model.base?'Falta cierre base del '+fd(r.model.baseDate):!due?'Pendiente':r.pending?'Por conciliar':'Falta cierre del '+fd(lastSession(f.end));
   return row(f.month.slice(5)+'/'+f.month.slice(0,4),'Mes',{lo:f.low,mid:f.central,hi:f.high},val,v=>fp(v*100),wait);
  });
  for(const m of legacyMonths()){
   months.push(row(m.month.slice(5)+'/'+m.month.slice(0,4),'Local',{lo:m.low,mid:m.central,hi:m.high},null,v=>fp(v*100),'Guardada'));
  }
  const targets=years.filter(y=>!range||range===y).map(y=>{
   const q=a.points[y*12],r=ok&&!p.demo&&!p.coverageBlocked&&p.real.find(x=>x.d===lastSession(q.d));
   const actual=r&&!r.noClose&&today()>=q.d?metric(r.v,r.d):null;
   const band=bandAt(q.d);if(!usable(band))return '';
   return row(y+'A',fd(q.d),band,actual,display,!ok?'Conciliar':q.d<=today()?'Falta cierre':'Pendiente',!!(r?.estimate||indicative));
  });
  if(!daily.length&&!p.demo&&ok&&!p.coverageBlocked)html+='<p>Pendiente de valoraciones comparables.</p>';
  if(months.length)html+='<h4>Cierres mensuales congelados · % del mes</h4>'+table('Cierres mensuales',months);
  if(!p.coverageBlocked&&(range||!daily.length))html+='<h4>Objetivos desde el '+fd(start)+'</h4>'+table('Cierres por plazo',targets);
  const panel=$('xpTracking');
  const opened=new Set(Array.from(panel.querySelectorAll('details[open]'),el=>el.dataset.period));
  panel.innerHTML=html?'<h3>Seguimiento de la proyección</h3>'+html:'';
  for(const el of panel.querySelectorAll('details[data-period]'))el.open=opened.has(el.dataset.period);
  return {curve,byDay,target};
 }
 $('xpPin').onclick=()=>{try{status(append(state.a.c,state.a.manual))}catch(e){status(e.message)}};
 $('xpManual').onclick=()=>{try{
  const manual={};for(const y of years){const x=parseRate($('xpR'+y).value);if(x!=null)manual[y]=x}
  check(Object.keys(manual).length,'Escribe al menos una tasa o pulsa «Volver al modelo».');
  status(append(state.a.c,manual),'xpFeedback');
 }catch(e){status(e.message,'xpFeedback')}};
 $('xpReset').onclick=()=>{try{editing='';const t=append(state.a.c,{});redraw();status(t,'xpFeedback')}catch(e){status(e.message,'xpFeedback')}};
 $('xpRefresh').onclick=async()=>{
  const b=$('xpRefresh'),controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
  b.disabled=true;proposal=null;$('xpProposed').hidden=true;status('Consultando el catálogo publicado de newraality…');
  try{
   const url=new URL('consenso-eur.json',location.href);
   const r=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:controller.signal});
   check(r.ok&&r.headers.get('content-type')?.includes('json'),'Catálogo no disponible.');
   const t=await r.text();check(t.length<65536);
   const c=validate(JSON.parse(t),today()),cur=record(),prior=cur.entries.at(-1)?.c||catalog();
   check(c.revision>=prior.revision&&c.verified>=prior.verified,'El catálogo recibido es anterior al guardado.');
   if(c.revision===prior.revision){
    check(canonical(c)===canonical(prior),'La revisión publicada cambió sin versión nueva.');
    status('Sin revisiones nuevas en newraality. Última verificación de fuentes el '+fd(prior.verified)+'.');return;
   }
   const next=consensus(c),prev=consensus(prior);
   proposal={c,raw:cur.raw,key:cur.key,cat:read(catKey)};
   $('xpProposal').innerHTML='<b>Revisión '+c.revision+' · '+fd(c.verified)+'</b>'+years.map(y=>`<p class="small">${y}A · Desarrolladas ${format(prev[y].world)} → ${format(next[y].world)} · Emergentes ${format(prev[y].em)} → ${format(next[y].em)}</p>`).join('');
   $('xpProposed').hidden=false;status('Al aplicar se crea una nueva versión con las tasas del modelo. Los ajustes anteriores se conservan.');
  }catch(e){status('No se pudo verificar el catálogo. Las referencias siguen intactas. Revisa la conexión o la versión publicada.')}
  finally{clearTimeout(timeout);b.disabled=false}
 };
 $('xpApply').onclick=()=>{
  try{
   const q=proposal,cur=record();
   check(!cur.p.coverageBlocked,cur.p.coverageBlocked);
   check(q&&q.key===cur.key&&q.raw===cur.raw&&q.cat===read(catKey),'Vuelve a consultar las previsiones antes de aplicar.');
   const d=today(),a=cur.entries,c=validate(q.c,d);
   if(!a.length)a.push(make(cur.p,catalog(),d,{},history));
   a.push(make(cur.p,c,d,{},history,a.at(-1)));
   write(cur.key,a,cur.raw);proposal=null;$('xpProposed').hidden=true;choice=-1;redraw();
   status('Revisión aplicada el '+fd(d)+'. Las referencias anteriores siguen disponibles.');
   try{write(catKey,c,q.cat)}catch(_){status('Revisión guardada para esta cartera. No se pudo actualizar el catálogo general del navegador.')}
  }catch(e){status(e.message)}
 };
 $('xpExport').onclick=async()=>{
  try{
   const cur=record(),months=indexFixed().map(f=>f.original).filter(Boolean);
   const entries=cur.p.demo?[]:cur.entries;
   check(entries.length||months.length,'Fija una referencia de cartera o carga una referencia mensual antes de exportar.');
   const doc=await archive(entries,months,today(),scope);
   const ok=await download('newraality_Referencias_'+(scope==='nucleo'?'Nucleo_':'')+today()+'.json',JSON.stringify(doc,null,2),'application/json');
   status(ok?'Copia privada preparada. Consérvala con tus datos.':'No se pudo descargar la copia.','xpFileStatus');
  }catch(err){status(err.message,'xpFileStatus')}
 };
 async function restore(doc){
  const cur=record(),{sha256,...body}=doc;
  check((doc.scope||"patrimonio")===scope,"La referencia pertenece a otro ámbito; no se ha importado.");
  check(validDate(doc.date)&&doc.date<=today()&&sha256===await fingerprint(body),'La fecha o la huella de la copia no es válida.');
  const saved=validateEntries(doc.entries,doc.date);
  check(saved.every(v=>v.track===2),'Esta copia usa el origen anterior. Se conserva sin recalcularla.');
  check(!saved.length||!cur.p.demo,'Abre antes tu cartera en este navegador para vincular las referencias.');
  const months=await Promise.all(doc.months.map(d=>frozen(d,doc.date)));
  check(new Set(months.map(m=>m.month)).size===months.length);
  for(const f of months){const prev=getFixed(f.month);check(!prev||prev.digest===f.digest,'El mes '+f.month+' ya tiene otra referencia. Se conserva la anterior.')}
  if(saved.length){
   const overlap=Math.min(cur.entries.length,saved.length);
   check(canonical(cur.entries.slice(0,overlap))===canonical(saved.slice(0,overlap)),'La copia pertenece a otra serie. Se conservan las versiones que ya tienes.');
   if(saved.length>cur.entries.length)write(cur.key,saved,cur.raw);
  }
  for(const f of months)if(!getFixed(f.month))write(fixedKey+f.month,f,null);
  choice=-1;editing='';redraw();
  status('Copia comprobada · '+saved.length+' versiones anuales y '+months.length+' referencias mensuales. Se conservan las anteriores.','xpFileStatus');
 }
 $('xpFile').onchange=async e=>{
  const file=e.target.files[0];if(!file)return;
  try{
   check(file.size<8388608,'Elige un archivo de referencias de menos de 8 MB.');
   const doc=JSON.parse(await file.text());if(doc.format==='xperity-referencias-v1'){await restore(doc);return}
   check(scope==='patrimonio'||doc.scope==='nucleo'||doc.ambito==='nucleo','El archivo mensual no identifica explícitamente el Núcleo.');
   check(scope==='nucleo'||(doc.scope!=='nucleo'&&doc.ambito!=='nucleo'),'El archivo mensual pertenece al Núcleo.');
   const f=await frozen(doc,today()),k=fixedKey+f.month,prev=getFixed(f.month);
   check(!prev||prev.digest===f.digest,'Ese mes ya tiene una referencia congelada. Se mantiene la anterior.');
   if(!prev)write(k,f,null);
   status('Referencia de '+f.month+' conservada en este navegador.','xpFileStatus');redraw();
  }catch(err){status(err.message||'No se pudo leer el archivo.','xpFileStatus')}finally{e.target.value=''}
 };
 function fixedSeries(month){
  const f=getFixed(month);if(!f)return null;
  let p=null;try{p=get()}catch(_){}
  // El documento congelado conserva su fecha. Buscamos exclusivamente la sesión que le corresponde.
  const baseDate=lastSession(f.anchor);
  const available=p&&!p.coverageBlocked&&!p.demo&&p.allow&&p.from<=baseDate&&today()>=baseDate;
  const start=available?p.real.find(q=>q.d===baseDate&&!q.noClose&&!q.estimate&&!q.estimated&&!q.provisional&&q.v>0):null;
  const rows=start?p.real.filter(r=>r.d>baseDate&&r.d<=f.end&&r.d<=today()&&lastSession(r.d)===r.d):[];
  const series=rows.filter(r=>!r.noClose&&![0,6].includes(new Date(r.d).getUTCDay())).map(r=>({date:r.d,value:r.v,ret:r.v/start.v-1,oldest:r.d}));
  const pending=!!(rows.some(q=>q.flow)||rows.find(q=>q.d===series.at(-1)?.date)?.estimate);
  return {ok:true,locked:true,pending,model:{...f,baseDate,base:start?.v||null},series,lastDay:+f.end.slice(-2)};
 }
 function origin(){
  const cur=record();return (cur.entries[choice]||cur.entries.at(-1))?.origin||cur.p.opening?.date;
 }
 return {show,hide,getFixed,indexFixed,fixedSeries,origin};
}
host.XpHorizons={init,step,validate,consensus,fingerprint};
if(typeof module!=='undefined'&&module.exports)module.exports={verdict,calendarReport,reportHTML,validate,consensus,central,risk,make,at,step,level,timeline,annual,parseRate,frozen,archive,validateEntries,init};
})(typeof window==='undefined'?globalThis:window);
