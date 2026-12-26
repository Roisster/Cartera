/* Local-only XP-ENTRY observation UI. Does not call the order/ledger APIs. */
(function(host){
'use strict';
const by=id=>document.getElementById(id),api=()=>host.XpEntry101,cal=()=>host.XpOrdenX11;
const fmt=(x,n=2)=>Number(x).toLocaleString('es-ES',{minimumFractionDigits:n,maximumFractionDigits:n}),dd=d=>d?d.slice(8)+'/'+d.slice(5,7):'—';
const KEY='xp.entry101.journal.v1';
let cacheKey='',last=null,scheduled=false,storageWarning=false;
function localDay(){
 let d=new Date();let parts=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Madrid',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).formatToParts(d);
 let p=Object.fromEntries(parts.map(x=>[x.type,x.value]));return {date:p.year+'-'+p.month+'-'+p.day,hour:+p.hour}
}
function orderDay(){
 const {date,hour}=localDay();return cal().sesion(date)&&hour<9?date:api().next(date,1)
}
function journal(){
 try{const x=JSON.parse(localStorage.getItem(KEY)||'[]');return Array.isArray(x)?x.filter(v=>v&&v.model==='XP-REC-15/02'):[]}catch{storageWarning=true;return []}
}
function renderCard(){
 const c=by('xpEntry101');if(!c)return;
 const title=by('xpEntryStatus101'),desc=by('xpEntryDetail101'),mode=by('xpEntryMode101'),ref=by('xpEntryCut101'),hist=by('xpEntryJournal101');
 if(!title||!desc||!mode||!ref||!hist)return;
 title.hidden=desc.hidden=ref.hidden=true;
 mode.textContent='C18 · Gráfica';
 host.XpNomina?.refresh();
 hist.replaceChildren();
 const entries=journal().slice(-8).reverse();
 for(const x of entries){const d=document.createElement('div');d.className='xpEntryLog101';const a=document.createElement('b'),b=document.createElement('span');a.textContent=dd(x.day)+' · '+(x.action==='wait'?'Esperar':'Invertir');b.textContent='Fija de referencia '+dd(x.fixedOrder)+' · '+(x.best?'objetivo '+dd(x.best.day):'sin demora');d.append(a,b);hist.append(d)}
 if(!entries.length){const p=document.createElement('div');p.textContent=storageWarning?'No se pudo leer el historial local.':'Sin recomendaciones anteriores en este dispositivo.';p.className='small';hist.append(p)}
}
function evaluate(){
 scheduled=false;
 let input;
 try{input=host.XPEntryInput101?.();if(!input||!host.XPEntrySource101||!api()||!cal()){last={reason:'Esperando datos del Núcleo.'};renderCard();return}
  const day=orderDay();
  const key=JSON.stringify([day,input.history,input.vix,input.holdings]);
  if(key===cacheKey){renderCard();return}
  cacheKey=key;
  const s=host.XPEntrySource101(input.history,input.vix,day,input.holdings);
  last=api().evaluate({series:s.series,signals:s.signals,day,amounts:null,limit:15,display:s.display});
  renderCard();
  host.dispatchEvent(new Event('xpentry101updated'))
 }catch(e){cacheKey='';last={reason:'No se pudo calcular una previsión válida.'};renderCard();host.dispatchEvent(new Event('xpentry101updated'))}
}
function refresh(){if(scheduled)return;scheduled=true;setTimeout(evaluate,0)}
const editors=new WeakMap();
function renderCore(node){
 if(!node)return;
 const mounted=editors.get(node);
 if(mounted && mounted.result===last && mounted.editor.parentNode===node && mounted.editor.isEditing())return;
 editors.delete(node);
 node.replaceChildren();
 const head=document.createElement('div');head.style.cssText='display:flex;align-items:center;justify-content:space-between;font-size:12px;gap:8px;margin:6px 0';
 const t=document.createElement('strong');t.textContent='XP-ENTRY · 15 sesiones';const badge=document.createElement('span');badge.textContent='Experimental';badge.style.color='#af8a34';head.append(t,badge);node.append(head);
 if(!last||last.reason){let p=document.createElement('p');p.textContent=last?.reason||'Calculando…';node.append(p);return}
 const g=last.displayGeometry;
 let editor
 if(g&&host.XpC18View){
  try{editor=host.XpC18View.mount(node,g,last.day)}catch(e){console.warn('C18 no disponible',e)}
 }
 if(editor)editors.set(node,{result:last,editor});
 else{
  const box=document.createElement('div')
  box.textContent='C18 necesita cierres comunes del Núcleo y los módulos actualizados.'
  node.append(box)
 }

 const small=document.createElement('p');small.style.cssText='font-size:10px;opacity:.76;margin:6px 0';small.textContent=(last.displayGeometry?'El mapa visual se normaliza al índice técnico con los pesos de la cesta al último cierre común. ':'Índice técnico de referencia 64/8/8/20. ')+'Consulta el calendario de C22 en Invertir. El canal y el mapa son independientes del reparto de S70.';node.append(small);
}
const ui={refresh,renderCore,get:()=>last};host.XpEntryUI101=ui;
document.addEventListener('DOMContentLoaded',()=>{by('xpEntryMap101')?.addEventListener('click',()=>host.XPEntryOpen101?.());refresh()});
host.addEventListener('hashchange',refresh);host.addEventListener('xp177refresh',refresh);
})(window);
