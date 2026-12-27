/* Precios públicos de las cuatro clases EUR. Solo se solicitan series, nunca datos de cartera. */
(function(host){
'use strict';
const keys=['IE000ZYRH0Q7','IE000QAZP7L2','IE00B42W4L06','IE00B18GC888','VIX'];
const names=['World','Emergentes','Small Cap','Bonos','VIX'];
const ids=['345277','345276','9159','9197','VIX_History.csv'];
const provider=['BlackRock','BlackRock','Vanguard','Vanguard','Cboe'];
const limits=[[3,100],[3,100],[100,3000],[30,300],[8,90]];
function validDate(f){return /^\d{4}-\d\d-\d\d$/.test(f)&&Number.isFinite(Date.parse(f))&&new Date(f).toISOString().slice(0,10)===f&&![0,6].includes(new Date(f).getUTCDay())}
function parse(payload,today,session){
 const ms=Date.parse(payload?.generated);
 if(payload?.schema!==110||!Number.isFinite(ms)||ms>Date.now()+600000||!payload.series)throw Error('Archivo de mercado no válido');
 return keys.map((id,i)=>{
  const src=payload.series[id],info={id,i,name:names[i],provider:provider[i],rows:[],added:0,skipped:0,conflict:0,dates:[],ok:false};
  try{
   const url=new URL(src.source);
   if(url.protocol!=='https:'||url.host!==['www.blackrock.com','www.blackrock.com','www.ch.vanguard','www.ch.vanguard','cdn-api.cboe.com'][i]||!url.pathname.split('/').includes(ids[i])||src.currency!==(i===4?'INDEX':'EUR'))throw Error();
   const entries=Object.entries(src.values).sort(([a],[b])=>a.localeCompare(b));
   let last=null;
   for(const [d,p] of entries){
    if(!validDate(d)||!Number.isFinite(p)||p<limits[i][0]||p>limits[i][1]||d>today||d>payload.generated.slice(0,10))throw Error();
    if(d<(i===4?'2026-11-01':'2026-12-01'))continue;
    if(i===4&&!session(d)){info.skipped++;continue}
    if(i!==4&&last&&(p/last>1.25||p/last<.8))throw Error();
    info.rows.push([d,p]);last=p;
   }
   info.ok=src.ok===true&&!!info.rows.length;
  }catch{info.rows=[]}
  return info;
 });
}
// Marcar como propia solo una observación publicada. Nunca arrastrar un precio al día siguiente.
function merge(data,report,adapter){
 const blocked=new Set(Object.entries(data.vl).filter(([id,r])=>id!==r.fecha).flatMap(([id,r])=>[id,r.fecha]));
 const modified=new Set();
 for(const a of report){
  const i=a.i;
  for(const [f,v] of a.rows){
   const doc=data.vl[f];
   if(blocked.has(f)||data.s70?.borrados?.lista?.['vl/'+f]){a.skipped++;continue}
   const old=i===4?doc?.vix:doc?.vl?.[i];
   const repeated=i<4&&doc?.repetido?.includes(i)&&!doc?.propios?.includes(i);
   if(old!=null&&!repeated){
    if(Math.abs(old-v)>(i===4 ? .005 : .00005)+1e-10){a.conflict++;a.dates.push(f)}
    continue;
   }
   if((i<4&&(doc?.eur?.[i]!=null||doc?.desdeEuros?.includes(i)))||
      doc?.revisiones?.some(r=>r.nuevo==null&&(i===4?r.fondo==='VIX':r.cartera==='s70'&&String(r.fondo)===String(i)))){a.skipped++;continue}
   const next=adapter(doc,f,i,v);
   const rev=next.revisiones.at(-1);
   rev.fuente=a.provider;rev.serie=a.id;rev.automatico=true;
   data.vl[f]=next;modified.add(f);a.added++;
  }
 }
 return modified;
}
async function download(signal){
 const ctl=new AbortController(),stop=()=>ctl.abort(),timer=setTimeout(stop,18000);
 signal.throwIfAborted();signal.addEventListener('abort',stop,{once:true});
 try{
  const res=await fetch('https://raw.githubusercontent.com/Roisster/Cartera/refs/heads/xp-series-110/precios.json?t='+Math.floor(Date.now()/60000),{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal:ctl.signal});
  if(!res.ok)throw Error();
  const raw=await res.text();if(raw.length>2500000)throw Error();
  return JSON.parse(raw);
 }finally{clearTimeout(timer);signal.removeEventListener('abort',stop)}
}
function show(root,report,stamp){
 const total=report.reduce((s,x)=>s+x.added,0),issues=report.some(x=>!x.ok||x.skipped||x.conflict);
 const age=(Date.now()-Date.parse(stamp))/36e5;
 const summary=document.createElement('summary');
 summary.textContent=(total?total+' precios añadidos':'Sin precios nuevos')+(age>24?' · archivo atrasado':issues?' · revisar detalle':' · ver fechas');
 const box=document.createElement('details');box.open=issues||age>24;box.append(summary);
 for(const a of report){
  const row=document.createElement('p'),last=a.rows.at(-1)?.[0];
  row.textContent=a.name+' · '+a.provider+' · '+(last?'hasta '+last.split('-').reverse().join('/'):'sin serie válida')+' · +'+a.added+(!a.ok?' · fuente pendiente':'')+(a.conflict?' · diferencias conservadas: '+a.conflict:'')+(a.skipped?' · omitidos: '+a.skipped:'');
  if(a.dates.length)row.textContent+=' ('+a.dates.map(f=>f.split('-').reverse().join('/')).join(', ')+')';
  box.append(row);
 }
 const p=document.createElement('p');
 p.textContent='Archivo consultado por el servidor el '+new Date(stamp).toLocaleString('es-ES',{timeZone:'Europe/Madrid'})+'. VL desde el 01/12/2026 y VIX desde el 01/11/2026. Solo cierres publicados. Se mantienen los datos propios. Los calendarios pueden diferir.';
 box.append(p);root.replaceChildren(box);
}
const api={parse,merge,download,show,keys};
if(typeof module!=='undefined')module.exports=api;else host.XpPrecios110=api;
})(globalThis);

if(typeof document!=='undefined')document.addEventListener('DOMContentLoaded',()=>{
 const css=document.createElement('style');
 css.textContent='.live110{order:-8;min-width:0;margin:0 0 12px;padding:10px 14px;background:var(--card);border:1px solid var(--line);border-radius:12px;color:var(--ink)}.live110 .head110{display:flex;align-items:center;justify-content:space-between;gap:8px;font-size:14px}.live110 button{width:auto;flex:none;color:white;background:#235c95;min-height:42px;padding:8px 17px;border:none;border-radius:22px;font:inherit;font-weight:650}.live110 button:disabled{opacity:.68}.live110 summary,.live110 [role=status]{font-size:13px;overflow-wrap:anywhere;line-height:1.55}.live110 [role=status]:not(:empty){padding-top:7px}.live110 summary{cursor:pointer;color:var(--ink);font-weight:600}.live110 details p{font-size:13px;margin:6px 0}.live110 button:focus-visible{outline:3px solid var(--amber);outline-offset:2px}';
 document.head.append(css);
 let busy=false;
 const panels=['inicio','inversion','precios'].map(id=>{
  const card=document.createElement('div');card.className='live110';
  card.innerHTML='<div class="head110"><b>VL del Núcleo y VIX</b><button type="button">Actualizar</button></div><div role="status" aria-live="polite"></div>';
  document.getElementById(id).prepend(card);
  const btn=card.querySelector('button'),out=card.lastElementChild;
  btn.id='actualizar110-'+id;
  btn.onclick=()=>refresh(false);
  return {btn,out};
 });
 async function refresh(auto){
   if(busy)return;
   busy=true;
   for(const p of panels){p.btn.disabled=true;p.btn.textContent='Actualizando…';p.out.textContent='Buscando cierres pendientes…'}
   const result=document.createElement('div');
   try{
    await window.completar110(new AbortController().signal,result);
    const title=result.querySelector('summary');
    if(title)title.prepend((auto?'Automático':'Manual')+' · '+new Date().toLocaleTimeString('es-ES',{hour:'2-digit',minute:'2-digit'})+' · ');
   }catch(e){
    result.textContent='No se han podido completar los precios. Se conservan tus registros. Revisa la conexión y el espacio disponible y vuelve a intentarlo.';
   }finally{
    for(const p of panels){
     p.btn.disabled=false;p.btn.textContent='Actualizar';
     p.out.replaceChildren(...Array.from(result.childNodes,n=>n.cloneNode(true)));
    }
    busy=false;
   }

 }
 // Un solo intento al abrir o recuperar la página, aunque se disparen varios eventos.
 let pending=true;
 function resume(){
  if(document.hidden||!pending)return;
  pending=false;
  refresh(true);
 }
 document.addEventListener('visibilitychange',()=>{
  if(document.hidden)pending=true;
  else resume();
 });
 window.addEventListener('pagehide',()=>{pending=true});
 window.addEventListener('pageshow',resume);
 window.addEventListener('online',()=>{pending=true;resume()});
 resume();
});
