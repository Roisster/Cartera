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
async function archive(entries,months,date){
 const body={format:'xperity-referencias-v1',date,entries,months};
 return {...body,sha256:await fingerprint(body)};
}
function validateEntries(entries,today){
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
    check(a.date>=prev.date&&Math.abs(at(prev,a.date)-at(a,a.date))<1e-8,'La serie no enlaza con la versión anterior.');
    for(const q of knots(prev))if(q.d<=a.date&&q.d>=prev.points[0].d){
     const z=level(a,q.d);check(['v','lo','hi'].every(k=>Math.abs(q[k]-z[k])<1e-8),'La revisión cambia el tramo anterior.');
    }
   }
  }else check(Math.abs(a.points[0].v-(prev?at(prev,a.date):1))<1e-8,'La serie no enlaza con la versión anterior.');
  prev=a;
 }
 return entries;
}
async function frozen(doc,today){
 const {integridad,...body}=doc,per=doc.periodo,r=doc.niveles_retorno_decimal;
 check(integridad?.algoritmo==='SHA-256'&&typeof doc.id==='string'&&doc.id.length<100&&per&&r,'Elige el JSON de una referencia mensual congelada.');
 check(await fingerprint(body)===integridad.sha256,'La huella de la referencia no coincide.');
 const month=per.desde.slice(0,7);
 check(validDate(per.desde)&&per.desde===month+'-01'&&validDate(per.hasta)&&Date.parse(per.hasta)+day===Date.parse(step(per.desde,1))&&validDate(per.baseline_fecha)&&Date.parse(per.baseline_fecha)+day===Date.parse(per.desde));
 check(validDate(doc.fecha_congelacion)&&doc.fecha_congelacion<=today&&doc.fecha_congelacion<per.desde&&[r.inferior,r.central,r.superior].every(x=>finite(x)&&x> -1)&&r.inferior<=r.central&&r.central<=r.superior);
 return {original:doc,id:doc.id,month,created:doc.fecha_congelacion,anchor:per.baseline_fecha,end:per.hasta,low:r.inferior,central:r.central,high:r.superior,digest:integridad.sha256};
}
const markup=`
<div id="xpTop" hidden>
 <div id="xpRange" class="chips" role="group" aria-label="Horizonte de proyección">
  <button type="button" data-yr="0" id="xpZoom" hidden>Hasta hoy</button>
  ${years.map(y=>`<button type="button" data-yr="${y}" aria-label="${y} ${y===1?'año':'años'}">${y}A</button>`).join('')}
 </div>
 <label id="xpPickWrap" hidden>Referencia <select id="xpPick"></select></label>
</div>`;
const panel=`
<div id="xpBody" hidden>
 <div id="xpNumbers" class="xpNumbers"></div>
 <p class="small" id="xpChange"></p>
 <div class="xpRow"><button type="button" id="xpRefresh">Actualizar previsiones</button><button type="button" id="xpPin">Fijar referencia</button></div>
 <p class="small" id="xpStatus" role="status" aria-live="polite"></p>
 <div id="xpProposed" hidden><div id="xpProposal"></div><button type="button" id="xpApply">Aplicar desde hoy</button></div>
 <details><summary>Gestoras y cálculo</summary><div id="xpSources"></div></details>
 <details><summary>Ajustar proyección</summary>
  <p class="small">Indica tasas anuales netas de costes para el tramo futuro. La tasa total desde el inicio combina los tramos anteriores con el nuevo. Deja en blanco los plazos que deban seguir el modelo. Se guarda como ajuste personal desde hoy.</p>
  <div class="xpFields">${years.map(y=>`<label>${y}A · %<input id="xpR${y}" type="text" inputmode="decimal" autocomplete="off" maxlength="10" placeholder="Auto"></label>`).join('')}</div>
  <div class="xpRow"><button type="button" id="xpManual">Guardar ajuste</button><button type="button" id="xpReset">Volver al modelo</button></div>
  <p class="small" id="xpFeedback" role="status"></p>
 </details>
 <details id="xpRecords"><summary>Referencias congeladas</summary><div id="xpList"></div>
  <button type="button" id="xpExport">Exportar referencias</button>
  <p class="small">Abre una copia de referencias o un archivo mensual JSON. Se comprueba en tu dispositivo. Guarda una copia privada antes de cambiar de navegador.</p>
  <input id="xpFile" type="file" accept=".json,application/json" aria-label="Cargar referencias congeladas">
  <p class="small" id="xpFileStatus" role="status"></p>
 </details>
</div>`;
function init({$,esc,fd,fp,eur,e2,today,history,get,fallback,redraw,openMonth,download}){
 $('tot95M').insertAdjacentHTML('afterend',markup);$('tot95L').insertAdjacentHTML('afterend',panel);
 const ns='motorPatrimonial.xperity.',catKey=ns+'cma.v1',fixedKey=ns+'month.',status=(s,id='xpStatus')=>{$(id).textContent=s};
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
 const catalog=()=>{const raw=read(catKey);return validate(raw?JSON.parse(raw):fallback,today())};
 let h=Number(read(ns+'h')),choice=-1,state=null,proposal=null,editing='';
 if(!years.includes(h))h=5;let zoom=true;
 function record(){
  const p=get(),priorKey=ns+(p.demo?'example':'portfolio')+'.v1',key=priorKey+'.desdeInicio',raw=read(key),entries=raw?JSON.parse(raw):[];
  // Mantener las series que ya estaban guardadas con origen en el último cierre.
  const legacy=JSON.parse(read(priorKey)||'[]');
  validateEntries(legacy,today());
  validateEntries(entries,today());
  return {p,key,raw,entries,legacy};
 }
 function append(c,manual){
  const cur=record(),a=cur.entries,old=a.at(-1),d=today();
  check(state&&state.raw===cur.raw&&state.key===cur.key,'Se han actualizado los datos. Abre otra vez la vista.');
  check(!old||c.revision>=old.c.revision,'No se puede volver a publicar un catálogo antiguo.');
  if(!old&&Object.keys(manual).length)a.push(make(cur.p,c,d,{},history));
  const next=make(cur.p,c,d,manual,history,a.at(-1));
  if(old&&old.date===d&&old.c.revision===next.c.revision&&canonical(old.manual)===canonical(manual)&&old.observed===next.observed&&old.hold===cur.p.hold)return 'Esa versión ya está guardada.';
  a.push(next);write(cur.key,a,cur.raw);choice=-1;editing='';redraw();
  return 'V'+a.length+' guardada desde el '+fd(d)+'. '+(a.length>1?'Se mantienen las versiones anteriores.':'Puedes compararla con la evolución real.');
 }
 const srcTable=c=>{
  const s=consensus(c),b=c.bonds;
  const link=a=>`<a href="${esc(a.url)}" target="_blank" rel="noopener noreferrer" title="${esc(a.source)}">${esc(a.manager)} ↗</a><small>${fd(a.asOf)}</small>`;
  return `<p class="small">Catálogo ${c.revision} · revisado el ${fd(c.verified)}. Mediana de las previsiones anuales en euros por mercado y plazo.</p>
  <table class="xpTable"><thead><tr><th>Gestora</th><th>Plazo</th><th>Desarr.</th><th>Emerg.</th></tr></thead><tbody>${years.map(y=>{
   const rows=c.equities.filter(a=>a.years===y);
   return !rows.length?'':rows.map(a=>`<tr><td>${link(a)}</td><td>${y}A</td><td>${format(a.world)}</td><td>${format(a.em)}</td></tr>`).join('')+
    `<tr class="xpMedian"><td>Consenso</td><td>${y}A</td><td>${format(s[y].world)}</td><td>${format(s[y].em)}</td></tr>`;
  }).join('')}</tbody></table>
  <p class="small">Bonos globales con cobertura en euros · ${link(b)}. El modelo usa el punto medio del intervalo a 10 años (${format(b.low)} a ${format(b.high)}), ${format(s[10].bond)} anual, para todos los plazos. Una sola fuente${today()>step(b.asOf,12)?' con más de un año de antigüedad':''}.</p>
  <p class="small">Los plazos sin dos previsiones comparables usan la tasa de bolsa a 5 años. La curva enlaza los importes acumulados de cada plazo con crecimiento compuesto. Un ajuste personal solo sustituye los objetivos que indiques.</p>`;
 };
 function sources(a,p){
  const x=a.allocation;
  $('xpSources').innerHTML=srcTable(a.c)+
   (p.demo?'<p class="small">Ejemplo con 100 € en bolsa desarrollada, sin gastos.</p>':
    `<p class="small">Pesos al calcular la versión · Desarrollada ${format(x.w[0]*100)}, emergente ${format(x.w[1]*100)}, pequeñas empresas ${format(x.w[2]*100)}, bonos ${format(x.w[3]*100)}, préstamos ${format(x.alts.reduce((s,b)=>s+b.weight,0)*100)} y efectivo ${format(x.cash*100)}. Gastos anuales ponderados ${format(x.fees)}.</p>
     <p class="small">Las pequeñas empresas usan la tasa de desarrolladas. Los robos se aproximan con su reparto de bolsa y bonos. El préstamo usa su objetivo hasta el vencimiento y luego la tasa de bonos. Efectivo y cobros al 0 %. Sin nuevas aportaciones, impuestos, impagos ni cambios automáticos del CPPI.</p>`)+
   `<p class="small">Banda orientativa · 2.000 simulaciones con bloques de 12 meses de la serie histórica de la app (${a.n??history.length} meses anteriores al origen). En cada fecha se omite el 10 % más alto y el 10 % más bajo de los resultados. Son escenarios simulados con pesos iniciales y rendimientos logarítmicos centrados. No son límites de pérdidas ni probabilidades validadas.</p>
    <p class="small">El origen es la primera valoración completa que se puede reconstruir sin flujos pendientes. La serie real y la proyección usan la misma base y las mismas fechas. Para el primer mes se aproxima la dispersión por la raíz del tiempo. Cada revisión conserva el recorrido previo y la amplitud relativa de la banda desde el origen. Los plazos se cuentan desde ese origen.</p>`;
 }
 function comparison(a,p){
  if(p.demo||p.hold!==a.hold||!p.allow||p.from>a.origin)return '';
  const row=years.map(y=>{
   const end=a.points[12*y],due=end.d<=today(),close=due&&p.real.find(v=>v.d===end.d);
   const v=close?close.v/a.base:null;
   const result=!close?(due?'Falta cierre':'Pendiente'):v<end.lo?'Por debajo':v>end.hi?'Por encima':'Dentro';
   return `<tr><td>${y}A<small>${fd(end.d)}</small></td><td>${fp((end.v-1)*100)}</td><td>${close?fp((v-1)*100):'—'}</td><td>${result}</td></tr>`;
  }).join('');
  return `<p class="small">Versión seleccionada · rentabilidad acumulada desde el ${fd(a.origin)}. Se compara con la banda solo si hay valoración para la fecha exacta.</p><table class="xpTable"><thead><tr><th>Plazo</th><th>Central</th><th>Real</th><th>Banda</th></tr></thead><tbody>${row}</tbody></table>`;
 }
 function list(a,entries,p){
  $('xpList').innerHTML='<p class="small">Las versiones anuales y las referencias mensuales importadas se guardan en este navegador. Las proyecciones anteriores de la cartera se conservan en su tabla original.</p>'+
   (entries.length?`<table class="xpTable"><thead><tr><th>Versión</th><th>1A</th><th>3A</th><th>5A</th><th>10A</th></tr></thead><tbody>${entries.map((v,i)=>`<tr><td>V${i+1}<small>${fd(v.date)}</small></td>${years.map(y=>'<td>'+format(annual(v,y))+'</td>').join('')}</tr>`).join('')}</tbody></table><p class="small">Tasas anuales para cada plazo. Selecciona la versión sobre la gráfica para consultarla.</p>`:'')+
   (entries.length?comparison(a,p):'')+
   state.legacy.map((v,j)=>'<p class="small">Referencia anterior desde el '+fd(v.date)+' · '+years.map(y=>y+'A '+format(annual(v,y))).join(' · ')+'</p>').join('')+indexFixed().map(f=>`<p class="small"><b>${esc(f.id)}</b> · ${fd(f.created)}<br>Inferior ${fp(f.low*100)} · central ${fp(f.central*100)} · superior ${fp(f.high*100)}.</p><button type="button" data-fixed="${esc(f.month)}">Ver ${esc(f.month.slice(5)+'/'+f.month.slice(0,4))}</button>`).join('');
 }
 function paint(a,p,pct){
  const svg=$('gTot95'),W=svg.clientWidth,H=250,T=19,B=32;
  const {F,real,canZoom,detail,ok,begin,end}=timeline(a,p,h,zoom);
  $('xpZoom').hidden=!canZoom;
  $('xpRange').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.yr===(detail?0:h))));
  const last=F.at(-1),start=Date.parse(begin),stop=Date.parse(end);
  const relevant=real;
  const all=[...F,...real];
  const value=x=>pct?(x-1)*100:x*a.base;
  const show=x=>pct?fp(value(x)):Math.abs(value(x))<1000?e2(value(x)):eur(value(x));
  const axis=x=>pct?x.toLocaleString('es-ES',{maximumFractionDigits:1})+'%':Math.abs(x)>=100000?(x/1000).toLocaleString('es-ES',{maximumFractionDigits:1})+'k':Math.round(x).toLocaleString('es-ES');
  let low=value(Math.min(1,...all.map(r=>Math.min(r.v,r.lo??r.v)))),high=value(Math.max(1,...all.map(r=>Math.max(r.v,r.hi??r.v))));
  const pad=Math.max((high-low)*.08,pct ? 0.2 : 1);low-=pad;high+=pad;
  const L=Math.max(40,6*Math.max(axis(low).length,axis(high).length)+7),R=7;
  const split=L,X=d=>L+(W-L-R)*(Date.parse(d)-start)/(stop-start);
  const Y=x=>T+(H-T-B)*(high-value(x))/(high-low);
  const path=(arr,k)=>arr.map(r=>X(r.d).toFixed(2)+' '+Y(r[k]).toFixed(2)).join('L');
  const label=(x,y,s,align='middle')=>`<text x="${x}" y="${y}" text-anchor="${align}" fill="var(--ink2)" font-size="10">${esc(s)}</text>`;
  let g='';
  for(let i=0;i<=4;i++){const v=low+(high-low)*i/4,y=H-B-(H-B-T)*i/4;g+=`<path d="M${L} ${y}H${W-R}" stroke="var(--line)"/>`+label(L-6,y+3,axis(v),'end')}
  g+=`<path data-band="true" d="M${path(F,'hi')}L${path(F.slice().reverse(),'lo')}Z" fill="#5795d4" opacity=".14"/>
    <path d="M${path(F,'hi')}M${path(F,'lo')}" stroke="#669bd2" stroke-width="1.25" fill="none" stroke-dasharray="4 4"/>
    <path d="M${L} ${Y(1)}H${W-R}" stroke="var(--ink2)" opacity=".55"/>

    <path d="M${path(F,'v')}" stroke="var(--xpBlue)" stroke-width="2.4" stroke-dasharray="6 4" fill="none"/>`;
  for(const v of ['lo','v','hi'])g+=`<circle cx="${W-R}" cy="${Y(last[v])}" r="3" fill="var(--xpBlue)"><title>${show(last[v])}</title></circle>`;
  if(real.length){
   const z=real.at(-1),xx=X(z.d);
   if(!detail)g+=`<path d="M${xx} ${T}V${H-B}" stroke="var(--ink2)" stroke-dasharray="2 4"/>`+label(Math.max(L+26,Math.min(W-R-27,xx)),T-4,'Último VL');
   g+=`<path data-real="true" d="M${path(real,'v')}" fill="none" stroke="var(--ink)" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"/>`;
   if(detail&&real.length<=64)for(const r of real)g+=`<circle cx="${X(r.d)}" cy="${Y(r.v)}" r="2.35" fill="var(--ink)"/>`;
   g+=`<circle cx="${X(z.d)}" cy="${Y(z.v)}" r="3.6" fill="var(--ink)" stroke="var(--card)" stroke-width="1"/>`;
  }
  if(detail){
   const short=d=>fd(d).slice(0,stop-start>360*day?10:5);
   g+=label(L,H-10,short(begin),'start')+label(W-R,H-10,short(end),'end');
   if(stop-start>=day*3){const m=new Date(start+Math.floor((stop-start)/day/2)*day).toISOString().slice(0,10);g+=label(X(m),H-10,short(m))}
  }else{
   g+=label(L,H-10,'Inicio','start');
   for(const m of [h*6,h*12])g+=label(X(a.points[m].d),H-10,m<12?'+'+m+' meses':'+'+(m/12).toLocaleString('es-ES')+'A',m===12*h?'end':'middle');
  }
  svg.setAttribute('aria-label',(detail?'Proyección y rentabilidad real hasta el '+fd(end):'Proyección a '+h+(h===1?' año':' años'))+'. Central '+show(last.v)+', inferior '+show(last.lo)+', superior '+show(last.hi));
  svg.setAttribute('viewBox','0 0 '+W+' '+H);svg.style.height=H+'px';svg.innerHTML=g;$('figTot95').style.height=H+'px';
  // Inspección al tocar o señalar. El elemento se renueva con cada cambio de vista.
  const tip=$('tTot95');
  if(svg.querySelector){
   svg.insertAdjacentHTML('beforeend',`<line data-guide x1="0" x2="0" y1="${T}" y2="${H-B}" stroke="var(--ink2)" stroke-dasharray="3 3" visibility="hidden"/><rect data-scan x="${split}" y="${T}" width="${Math.max(0,W-R-split)}" height="${H-B-T}" fill="transparent" style="touch-action:pan-y"/>`);
   const hit=svg.querySelector('[data-scan]'),guide=svg.querySelector('[data-guide]');
   const inspect=e=>{
    const box=svg.getBoundingClientRect(),atX=(e.clientX-box.left)*W/box.width;
    const q=F.reduce((a,b)=>Math.abs(X(a.d)-atX)<Math.abs(X(b.d)-atX)?a:b);
    const x=X(q.d);
    guide.setAttribute('x1',x);guide.setAttribute('x2',x);guide.setAttribute('visibility','visible');
    const observed=real.find(r=>r.d===q.d);
    tip.innerHTML='<b>'+fd(q.d)+'</b>'+(observed?'<br>Real '+show(observed.v):'')+'<br>Superior '+show(q.hi)+'<br>Central '+show(q.v)+'<br>Inferior '+show(q.lo);
    tip.hidden=false;tip.style.top='4px';tip.style.left=Math.max(0,Math.min(W-tip.offsetWidth,x+(x>W/2?-tip.offsetWidth-9:9)))+'px';
   };
   const end=()=>{if(hit.isConnected){tip.hidden=true;guide.setAttribute('visibility','hidden')}};
   hit.onpointerdown=hit.onpointermove=inspect;hit.onpointerleave=e=>{if(e.pointerType!=='touch')end()};
   hit.onpointerup=e=>{if(e.pointerType==='touch')setTimeout(end,2400)};hit.onpointercancel=end;
  }
  $('tot95L').innerHTML=(real.length?'<span><i class="lg" style="background:var(--ink)"></i>Real</span>':'')+'<span><i class="lg" style="background:var(--xpBlue)"></i>Proyección</span><span><i class="lg" style="height:9px;background:#5795d455"></i>Banda simulada</span>';
  $('xpNumbers').innerHTML=[['Inferior',last.lo],['Central',last.v],['Superior',last.hi]].map(([k,v])=>`<div><span>${k}</span><b>${show(v)}</b></div>`).join('');
  const q=relevant.at(-1);
  let change=p.demo?'Ejemplo con 100 € en bolsa desarrollada. Añade tu cartera para ver tu proyección.':!ok?'Comparación pendiente de conciliar movimientos o cambios de composición.':q?'Real al '+fd(q.d)+' · '+show(q.v)+' desde el inicio.':'Pendiente de la primera valoración posterior a la referencia.';
  if(a.track===2&&a.origin<a.created)change+=' Tramo retrospectivo hasta el '+fd(a.created)+'.';
  if(!state.entries.length&&!p.demo)change+=' Pulsa «Fijar referencia» para conservar los niveles de hoy.';
  if(detail)$('monthLevelNote').textContent=fd(begin)+' – '+fd(end)+' · Real '+show(real.at(-1).v)+' · Central '+show(last.v);
  else if(!p.demo)$('monthLevelNote').textContent=fd(begin)+' – '+fd(end)+' · '+format(annual(a,h))+' anualizado · '+(a.manual[h]!=null?'Ajuste personal':consensus(a.c)[h].source===h?'Consenso de bolsa a '+h+'A':'Escenario derivado de 5A');
  if(detail)change=(pct?'Rentabilidad':'Patrimonio')+' desde la primera valoración completa del '+fd(begin)+'.'+(a.origin<a.created?' El tramo anterior al '+fd(a.created)+' es retrospectivo.':'')+(!state.entries.length?' Puedes fijar esta referencia.':'');
  $('xpChange').textContent=change+' '+[...new Set(p.hints)].join(' ');
 }
 function hide(){
  $('xpBody').hidden=$('xpTop').hidden=true;$('gTot95').removeAttribute('viewBox');$('gTot95').style.height='';$('figTot95').style.height='280px';
 }
 function show(pct){
  $('xpTop').hidden=$('xpBody').hidden=$('tot95M').hidden=false;
  for(const id of ['monthLevelMonthLabel','tot95T','tot95R','monthLevelDetails','tTot95'])$(id).hidden=true;
  const svg=$('gTot95');
  try{
   state=record();
   const {p,entries,key}=state;
   if(choice>=entries.length)choice=-1;
   const i=choice<0?entries.length-1:choice;
   const a=entries[i]||make(p,catalog(),today(),{},history);
   state.a=a;
   $('xpPickWrap').hidden=!entries.length;
   $('xpPick').innerHTML='<option value="-1">Vigente · V'+entries.length+'</option>'+entries.map((v,j)=>`<option value="${j}">V${j+1} · ${fd(v.date)}${Object.keys(v.manual).length?' · personal':''}</option>`).join('');
   $('xpPick').value=String(choice);
   $('xpRange').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(+b.dataset.yr===h)));
   const model=consensus(a.c)[h],custom=a.manual[h]!=null;
   const kind=custom?'Ajuste personal':(model.source===h?'Bolsa · consenso de '+model.n+' gestoras':'Escenario derivado de '+model.source+'A')+(Object.keys(a.manual).length?' · curva personalizada':'');
   $('monthLevelNote').textContent=(p.demo?'Ejemplo · ':'')+format(annual(a,h))+' anualizado · '+kind+' · hasta el '+fd(a.points[12*h].d);
   $('xpPin').textContent=entries.length?'Recalcular desde hoy':'Fijar referencia';
   $('xpPin').hidden=choice>=0;
   const formKey=key+'-'+entries.length+'-'+choice;
   if(editing!==formKey){
    years.forEach(y=>{$('xpR'+y).value=a.manual[y]==null?'':String(a.manual[y]).replace('.',',')});editing=formKey;
   }
   $('xpManual').disabled=$('xpReset').disabled=choice>=0;
   if(choice>=0)status('Versión congelada. Selecciona «Vigente» para hacer cambios.','xpFeedback');
   paint(a,p,pct);sources(a,p);list(a,entries,p);
  }catch(e){svg.innerHTML='';$('tot95L').innerHTML='';$('xpNumbers').innerHTML='';$('xpSources').innerHTML='';$('xpChange').textContent='';$('monthLevelNote').textContent=e.message;state=null}
 }
 $('xpRange').addEventListener('click',e=>{const b=e.target.closest('button[data-yr]');if(!b)return;zoom=+b.dataset.yr===0;if(zoom){redraw();return}h=+b.dataset.yr;try{localStorage.setItem(ns+'h',String(h))}catch(_){}redraw()});
 $('xpPick').onchange=()=>{choice=+$('xpPick').value;status('','xpFeedback');status('');proposal=null;$('xpProposed').hidden=true;redraw()};
 $('xpPin').onclick=()=>{try{status(append(state.a.c,state.a.manual))}catch(e){status(e.message)}};
 $('xpManual').onclick=()=>{try{
  const manual={};for(const y of years){const x=parseRate($('xpR'+y).value);if(x!=null)manual[y]=x}
  check(Object.keys(manual).length,'Escribe al menos una tasa o pulsa «Volver al modelo».');
  status(append(state.a.c,manual),'xpFeedback');
 }catch(e){status(e.message,'xpFeedback')}};
 $('xpReset').onclick=()=>{try{editing='';const t=append(state.a.c,{});redraw();status(t,'xpFeedback')}catch(e){status(e.message,'xpFeedback')}};
 $('xpRefresh').onclick=async()=>{
  const b=$('xpRefresh'),controller=new AbortController(),timeout=setTimeout(()=>controller.abort(),12000);
  b.disabled=true;proposal=null;$('xpProposed').hidden=true;status('Consultando el catálogo publicado de xPerity…');
  try{
   const url=new URL('consenso-eur.json',location.href);
   const r=await fetch(url,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',redirect:'error',signal:controller.signal});
   check(r.ok&&r.headers.get('content-type')?.includes('json'),'Catálogo no disponible.');
   const t=await r.text();check(t.length<65536);
   const c=validate(JSON.parse(t),today()),cur=record(),prior=cur.entries.at(-1)?.c||catalog();
   check(c.revision>=prior.revision&&c.verified>=prior.verified,'El catálogo recibido es anterior al guardado.');
   if(c.revision===prior.revision){
    check(canonical(c)===canonical(prior),'La revisión publicada cambió sin versión nueva.');
    status('Sin revisiones nuevas en xPerity. Última verificación de fuentes el '+fd(prior.verified)+'.');return;
   }
   const next=consensus(c),prev=consensus(prior);
   proposal={c,raw:cur.raw,key:cur.key,cat:read(catKey)};
   $('xpProposal').innerHTML='<b>Revisión '+c.revision+' · '+fd(c.verified)+'</b>'+years.map(y=>`<p class="small">${y}A · Desarrolladas ${format(prev[y].world)} → ${format(next[y].world)} · Emergentes ${format(prev[y].em)} → ${format(next[y].em)}</p>`).join('')+srcTable(c);
   $('xpProposed').hidden=false;status('Al aplicar se crea una nueva versión con las tasas del modelo. Los ajustes anteriores se conservan.');
  }catch(e){status('No se pudo verificar el catálogo. Las referencias siguen intactas. Revisa la conexión o la versión publicada.')}
  finally{clearTimeout(timeout);b.disabled=false}
 };
 $('xpApply').onclick=()=>{
  try{
   const q=proposal,cur=record();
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
   const doc=await archive(entries,months,today());
   const ok=await download('xPerity_Referencias_'+today()+'.json',JSON.stringify(doc,null,2),'application/json');
   status(ok?'Copia privada preparada. Consérvala con tus datos.':'No se pudo descargar la copia.','xpFileStatus');
  }catch(err){status(err.message,'xpFileStatus')}
 };
 async function restore(doc){
  const cur=record(),{sha256,...body}=doc;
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
   const f=await frozen(doc,today()),k=fixedKey+f.month,prev=getFixed(f.month);
   check(!prev||prev.digest===f.digest,'Ese mes ya tiene una referencia congelada. Se mantiene la anterior.');
   if(!prev)write(k,f,null);
   status('Referencia de '+f.month+' conservada en este navegador.','xpFileStatus');redraw();openMonth(f.month);
  }catch(err){status(err.message||'No se pudo leer el archivo.','xpFileStatus')}finally{e.target.value=''}
 };
 $('xpList').onclick=e=>{const m=e.target.closest('button[data-fixed]')?.dataset.fixed;if(m)openMonth(m)};
 function fixedSeries(month){
  const f=getFixed(month);if(!f)return null;
  let p=null;try{p=get()}catch(_){}
  const available=p&&!p.demo&&p.allow&&p.from<=f.anchor&&today()>=f.anchor;
  const start=available?p.real.find(q=>q.d===f.anchor):null;
  const series=start?p.real.filter(r=>r.d>f.anchor&&r.d<=f.end).map(r=>({date:r.d,value:r.v,ret:r.v/start.v-1,oldest:r.d})):[];
  return {ok:true,locked:true,model:{...f,base:start?.v||null,annual:Math.expm1(Math.log1p(f.central)*365.25/(+f.end.slice(-2)))},series,lastDay:+f.end.slice(-2)};
 }
 return {show,hide,getFixed,indexFixed,fixedSeries};
}
host.XpHorizons={init};
if(typeof module!=='undefined'&&module.exports)module.exports={validate,consensus,central,risk,make,at,step,level,timeline,annual,parseRate,frozen,archive,validateEntries,init};
})(typeof window==='undefined'?globalThis:window);
