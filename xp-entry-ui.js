/* Local-only XP-ENTRY observation UI. Does not call the order/ledger APIs. */
(function(host){
'use strict';
const by=id=>document.getElementById(id),api=()=>host.XpEntry101,cal=()=>host.XpOrdenX11;
const fmt=(x,n=2)=>Number(x).toLocaleString('es-ES',{minimumFractionDigits:n,maximumFractionDigits:n}),dd=d=>d?d.slice(8)+'/'+d.slice(5,7):'—';
const KEY='xp.entry101.journal.v1';
let cacheKey='',last=null,ctx=null,scheduled=false,storageWarning=false,visual=null,visualRange=126;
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
function record(r,c){
 if(!r?.amounts||c?.kind!=='pending'||!c.available||r.reason)return;
 try{
  const log=journal(),id=JSON.stringify([c.plan,c.amounts,r.day,r.latest]);
  if(log.some(v=>v.id===id))return;
  const fixedDay=c.available;
  log.push({id,model:r.model,created:new Date().toISOString(),plan:c.plan,available:c.available,day:r.day,latest:r.latest,amounts:r.amounts,limit:r.limit,action:r.recommendation,best:r.best?{...r.best}:null,
   fixedOrder:fixedDay,fixedVL:api().L.map(l=>api().next(fixedDay,l)),nextVL:r.decisions[0].valuation,bands:r.decisions.map(q=>({day:q.day,bands:q.bands,prob:q.prob,mean:q.mean}))});
  localStorage.setItem(KEY,JSON.stringify(log))
 }catch{storageWarning=true}
}
function name(r,c){
 if(!r||r.reason)return 'Datos pendientes';
 if(r.recommendation==='observe')return c?.blocked?'Solo observación':'A la espera de un plan';
 return r.recommendation==='wait'?'Esperar':'Invertir '+(r.day===localDay().date?'hoy':'el '+dd(r.day))
}
function summary(r,c){ 
 if(!r||r.reason)return r?.reason||'Esperando VL conciliados.';
 if(!r.amounts)return c?.blocked||'Introduce el importe en S70 para calcular la entrada.';
 if(r.recommendation==='wait'){
  const b=r.best,lo=b.valuation.filter((_,i)=>r.amounts[i]>0).sort();
  return 'Ventana orientativa de orden: '+dd(b.day)+' · VL estimado '+dd(lo[0])+(lo.at(-1)!==lo[0]?'–'+dd(lo.at(-1)):'')+' · mejora estimada '+fmt(b.mean*100)+' % · prob. simulada '+fmt(b.prob*100,0)+' %.';
 }
 return r.limit===0?'Se agotó la ventana de espera. El modelo no recomienda prolongarla.':'No se detecta una mejora esperada suficiente para esperar. Fecha de orden de referencia: '+dd(r.day)+'.';
}
function renderCard(){
 const c=by('xpEntry101');if(!c)return;
 const title=by('xpEntryStatus101'),desc=by('xpEntryDetail101'),mode=by('xpEntryMode101'),ref=by('xpEntryCut101'),hist=by('xpEntryJournal101');
 if(!title||!desc||!mode||!ref||!hist)return;
 title.textContent=name(last,ctx);desc.textContent=summary(last,ctx);mode.textContent=ctx?.kind==='pending'?'Plan pendiente · experimental':ctx?.kind==='preview'?'Simulación · experimental':'Observación · experimental';
 title.dataset.state=last?.recommendation||'observe';
 ref.textContent=(last?.latest?'Últimos VL '+[...new Set(last.latest)].map(dd).join(' / ')+' · ':'')+'T+3 / T+3 / T+2 / T+1 estimados; referencia antes de las 09:00. Sin envío de órdenes.';
 if(storageWarning)ref.textContent+=' No se ha podido guardar el historial local.';
 hist.replaceChildren();
 const entries=journal().slice(-8).reverse();
 for(const x of entries){const d=document.createElement('div');d.className='xpEntryLog101';const a=document.createElement('b'),b=document.createElement('span');a.textContent=dd(x.day)+' · '+(x.action==='wait'?'Esperar':'Invertir');b.textContent='Fija de referencia '+dd(x.fixedOrder)+' · '+(x.best?'objetivo '+dd(x.best.day):'sin demora');d.append(a,b);hist.append(d)}
 if(!entries.length){const p=document.createElement('div');p.textContent='Se empieza a registrar al guardar un plan pendiente íntegro.';p.className='small';hist.append(p)}
}
function evaluate(){
 scheduled=false;
 let input;
 try{input=host.XPEntryInput101?.();if(!input||!host.XPEntrySource101||!api()||!cal()){last={reason:'Esperando datos del Núcleo.'};ctx=null;renderCard();return}
  let day=orderDay(),c=input.context||{kind:'observe'},amounts=c.amounts||null,limit=15;
  if(c.kind==='pending'){
   if(!c.available||c.available>day){amounts=null;c={...c,blocked:'Fecha de disponibilidad pendiente de confirmar.'}}
   else limit=Math.max(0,15-api().dist(c.available,day))
  }
  if(c.kind==='observe')amounts=null;
  const key=JSON.stringify([day,limit,input.history,input.vix,c,input.holdings]);
  if(key===cacheKey){renderCard();return}
  cacheKey=key;ctx=c;
  const s=host.XPEntrySource101(input.history,input.vix,day,input.holdings);
  last=api().evaluate({series:s.series,signals:s.signals,day,amounts,limit,display:s.display});
  visual=null;
  record(last,c);renderCard();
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
 const g=last.displayGeometry||last.geometry,dark=matchMedia('(prefers-color-scheme: dark)').matches,box=document.createElement('div');
 const geom=host.XpEntryGeometry102;
 if(geom&&g.history?.length){
  let editor=null
  if(g===last.displayGeometry && host.XpC18View){
   try{editor=host.XpC18View.mount(node,g,last.day)}catch(e){console.warn('C18 no disponible. Se conserva la gráfica original.',e)}
  }
  const classic=editor?document.createElement('details'):node;
  if(editor){
   editors.set(node,{result:last,editor});
   const label=document.createElement('summary');label.textContent='Ver gráfica original de XP-ENTRY';
   const issued=last
   classic.addEventListener('toggle',()=>{
    if(!classic.open||issued!==last||box.parentNode)return
    editor.disclose()
    drawClassic()
   })
   classic.append(label);classic.style.cssText='margin-top:12px;font-size:13px';node.append(classic)
  }
  function drawClassic(){
   if(!visual)visual=geom.find(g);
   box.innerHTML=geom.graphic(g,visual,last,dark,visualRange);classic.append(box);
   const controls=document.createElement('div');controls.style.cssText='display:flex;justify-content:center;gap:6px;margin:5px 0';
   for(const [label,n] of [['1M',22],['3M',66],['6M',126]]){let b=document.createElement('button');b.type='button';b.textContent=label;b.setAttribute('aria-pressed',String(visualRange===n));b.style.cssText='padding:4px 10px;border:1px solid currentColor;border-radius:6px;font-size:11px';b.onclick=()=>{
     visualRange=n;box.innerHTML=geom.graphic(g,visual,last,dark,n)
     for(const btn of controls.children)btn.setAttribute('aria-pressed',String(btn===b))
    };controls.append(b)}
   classic.append(controls);const legend=document.createElement('div');legend.style.cssText='display:flex;flex-direction:column;gap:5px;font-size:12px;margin:5px 0';
   const main=visual.principal,c=visual.selected;
   if(main){const b=document.createElement('span');b.style.color='#aa99e9';b.textContent='Lila · '+(main.lostCeiling?'techo sin alcanzar · ':'')+(main.breach?(main.recovered?'suelo perforado · reentrada':'ruptura en observación'):'canal histórico');legend.append(b)}
   if(c){const b=document.createElement('span');b.style.color=c.direction===-1?(dark?'#ff9b83':'#b44838'):c.direction===1?'#168574':'#a38729';
    b.textContent='Posible canal '+['bajista','lateral','alcista'][c.direction+1]+' · '+c.lowTouches.length+' apoyos / '+c.highTouches.length+' rechazos · '+fmt(c.heat.inside*100,0)+'% masa media dentro';legend.append(b);
    const p=document.createElement('span');p.style.cssText='font-size:10px;opacity:.8';p.textContent='Continuo: ajuste a VL observados · punteado: proyección · círculos: contactos reales. En formación, no confirmado.';legend.append(p);
    if(c.transition){const alt=visual.candidates.filter(x=>x.direction!==c.direction).sort((a,b)=>b.score-a.score)[0];if(alt){const a=document.createElement('span');a.style.cssText='font-size:10px;opacity:.8';a.textContent='Escenario alternativo '+['bajista','lateral','alcista'][alt.direction+1]+' ('+fmt(alt.heat.inside*100,0)+'% masa media dentro).';legend.append(a)}}
   }else{const b=document.createElement('span');b.textContent='Sin nuevo canal respaldado por contactos históricos y heatmap.';legend.append(b)}
   classic.append(legend);
  }
  if(!editor)drawClassic()
 }else{box.innerHTML=api().svg(last,dark);node.append(box)}

 const p=document.createElement('p');p.style.cssText='font-size:12px;margin:8px 0';p.textContent=name(last,ctx)+' · '+summary(last,ctx);node.append(p);
 const small=document.createElement('p');small.style.cssText='font-size:10px;opacity:.76;margin:6px 0';small.textContent=(last.displayGeometry?'El mapa visual se normaliza al índice técnico con los pesos de la cesta al último cierre común. ':'Índice técnico de referencia 64/8/8/20. ')+'XP-ENTRY mantiene su regla de entrada y S70 conserva el reparto. Masas no calibradas.';node.append(small);
}
const ui={refresh,renderCore,get:()=>last,name,summary};host.XpEntryUI101=ui;
document.addEventListener('DOMContentLoaded',()=>{by('xpEntryMap101')?.addEventListener('click',()=>host.XPEntryOpen101?.());refresh()});
host.addEventListener('hashchange',refresh);host.addEventListener('xp177refresh',refresh);
})(window);
