/* XP-RADAR · research-only. No connection to portfolio state or order functions. */
(function(host){
'use strict';
const REMOTE='https://raw.githubusercontent.com/Roisster/Cartera/refs/heads/xp-series-radar/radar.json';
const SEED='./radar-seed.json';
const s=(x,n=300)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
const date=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
function url(x){try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password&&u.hostname.includes('.')&&x.length<=2000}catch{return false}}
function isin(x){if(typeof x!=='string'||!/^([A-Z]{2})([A-Z0-9]{9})[0-9]$/.test(x))return false;let d=[...x].map(c=>/[A-Z]/.test(c)?String(c.charCodeAt(0)-55):c).join(''),total=0;for(let i=d.length-1;i>=0;i--){let n=+d[i]*( (d.length-1-i)%2?2:1);total+=n>9?n-9:n}return total%10===0}
const evidenceOK=(e,day)=>e&&s(e.publisher,80)&&date(e.date)&&e.date<=day&&url(e.url)&&s(e.fact,420);
const metric=x=>x===null||Number.isFinite(x);
function validate(r,now=new Date()){
 const t=Date.parse(r?.generated),day=r?.generated?.slice?.(0,10);
 if(r?.schema!==1||!Number.isFinite(t)||t>+now+600000||!s(r.edition,50)||!Array.isArray(r.topics)||r.topics.length>5)throw Error('Informe inválido');
 const ids=new Set(),fundIds=new Set();
 for(const x of r.topics){
  if(!x||!s(x.id,40)||ids.has(x.id)||!s(x.title,110)||!s(x.sector,110)||!s(x.signal,40)||!s(x.signalLabel,120)||!s(x.thesis,420)||!s(x.counter,420)||!Array.isArray(x.evidence)||x.evidence.length<2||x.evidence.length>6||!x.evidence.every(e=>evidenceOK(e,day))||new Set(x.evidence.map(e=>e.url)).size<2||!Array.isArray(x.funds)||x.funds.length>5)throw Error('Tema inválido');
  ids.add(x.id);
  for(const f of x.funds){
   if(!f||!isin(f.isin)||fundIds.has(f.isin)||!s(f.name,180)||!['Fondo','ETF'].includes(f.type)||f.currency!=='EUR'||!Number.isFinite(f.ter)||f.ter<0||f.ter>10||!date(f.feeDate)||f.feeDate>day||!date(f.catalogueDate)||f.catalogueDate>day||!url(f.doc)||!s(f.match,140)||!metric(f.valuation)||!metric(f.overlap)||!metric(f.netExcess)||(f.overlap!==null&&(f.overlap<0||f.overlap>100))||f.gate!=='watch')throw Error('Producto inválido');
   fundIds.add(f.isin);
  }
 }
 return r;
}
// Schema 1 verifies discovery and catalogue identity only. Numerical presence alone is not a passed investment test.
function gates(f){return [true,true,false,false,false]}
const esc=x=>String(x).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const pct=x=>x==null?'N/D':x.toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' %';
const fmt=x=>new Date(x).toLocaleString('es-ES',{timeZone:'Europe/Madrid',dateStyle:'short',timeStyle:'short'});
function html(r,mode,now=new Date()){
 const stale=(+now-Date.parse(r.generated))>36*3600000;
 const count=r.topics.reduce((n,x)=>n+x.funds.length,0);
 return '<div class="radar-meta"><span class="radar-badge '+(stale?'old':'')+'">'+(stale?'Informe antiguo':mode==='online'?'Informe recibido': 'Último informe incluido')+'</span><span>'+esc(fmt(r.generated))+'</span></div>'+
 '<div class="radar-overview"><div><strong>'+r.topics.length+'</strong><span>Temas detectados</span></div><div><strong>'+count+'</strong><span>Fondos en estudio</span></div><div><strong>0</strong><span>Validados</span></div></div>'+
 '<div class="radar-flow" aria-label="Proceso de incorporación al Satélite"><span class="active">RADAR</span><i>›</i><span>Validación</span><i>›</i><span>Cuarentena</span><i>›</i><span>Satélite</span></div>'+
 '<details class="radar-method"><summary>Criterios de validación</summary><ol><li>Problema acreditado con fuentes independientes.</li><li>ISIN, catálogo y mandato de inversión verificados; exposición efectiva por posiciones, pendiente si falta cartera.</li><li>Valoración fundamental frente a historia y sector.</li><li>Solapamiento con Núcleo y Satélite con posiciones verificadas.</li><li>Ventaja económica contrastada fuera de muestra: coste, riesgo, fiscalidad y plazos reales. Prueba de 5, 10 y 15 % (sin cambiar la asignación real).</li></ol><p>Solo un candidato con pruebas completas pasa a seguimiento en Cuarentena. Tras suficiente evidencia prospectiva, se propone una incorporación al Satélite, nunca una orden automática.</p><p>Los informes actuales son de descubrimiento: ningún fondo tiene validación cuantitativa completa.</p></details>'+
 (r.topics.length?'':'<p class="radar-empty">Sin nuevas oportunidades verificadas.</p>')+
 r.topics.map(x=>'<article class="radar-topic"><div class="radar-theme"><span>'+esc(x.sector)+'</span><h3>'+esc(x.title)+'</h3></div><div class="radar-signal"><b>'+esc(x.signal)+'</b><small>'+esc(x.signalLabel)+'</small></div><p class="radar-thesis">'+esc(x.thesis)+'</p>'+
 x.funds.map(f=>{let g=gates(f);return '<div class="radar-fund"><div class="radar-fund-top"><b>'+esc(f.name)+'</b><span>En estudio</span></div><div class="radar-isin">'+esc(f.isin)+' · '+esc(f.type)+' · '+esc(f.currency)+'</div><div class="radar-row"><span>Gastos corrientes <b>'+pct(f.ter)+'</b></span><span>Extra vs World <b>+'+pct(f.ter-.06)+'</b></span><span>Catálogo <b>Verificado '+esc(f.catalogueDate.slice(8)+'/'+f.catalogueDate.slice(5,7))+'</b></span></div><div class="radar-meter" aria-label="'+g.filter(Boolean).length+' de 5 filtros superados en descubrimiento">'+g.map(k=>'<i class="'+(k?'done':'')+'"></i>').join('')+'</div><div class="radar-checks"><span>Valoración <b>'+ (f.valuation===null?'N/D':esc(f.valuation))+'</b></span><span>Solapamiento <b>'+pct(f.overlap)+'</b></span><span>Δ Núcleo <b>'+pct(f.netExcess)+'</b></span></div><small>'+esc(f.match)+' · Posiciones por contrastar</small> <a href="'+esc(f.doc)+'" target="_blank" rel="noopener noreferrer">Ficha ›</a></div>'}).join('')+
 '<details class="radar-evidence"><summary>Fuentes y riesgos</summary><p>'+esc(x.counter)+'</p>'+x.evidence.map(e=>'<a href="'+esc(e.url)+'" target="_blank" rel="noopener noreferrer">'+esc(e.publisher)+' · consulta '+esc(e.date)+'</a><p>'+esc(e.fact)+'</p>').join('')+'</details></article>').join('')+
 '<div class="radar-footer">Selección experimental · sin órdenes ni cambios en S70/VIX.</div>';
}
let busy=false,lastTry=0,current=null;
async function read(path,signal){const res=await fetch(path,{cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer',signal});if(!res.ok)throw Error('No disponible');const t=await res.text();if(t.length>180000)throw Error('Tamaño');return validate(JSON.parse(t))}
async function refresh(force=false){
 const box=host.document?.getElementById('radar-content');if(!box||busy||(!force&&Date.now()-lastTry<60000))return;
 busy=true;lastTry=Date.now();const btn=host.document.getElementById('radar-update');if(btn)btn.disabled=true;
 const status=host.document.getElementById('radar-status');if(status)status.textContent='Consultando…';
 try{
  let next,mode='online';const ctl=new AbortController(),timer=setTimeout(()=>ctl.abort(),8000);
  try{next=await read(REMOTE+'?t='+Math.floor(Date.now()/60000),ctl.signal)}catch{mode='snapshot';}finally{clearTimeout(timer)}
  if(!next){try{next=await read(SEED)}catch{}}
  if(next&&(!current||Date.parse(next.generated)>=Date.parse(current.generated)))current=next;else if(current)mode='snapshot';
  if(current){box.innerHTML=html(current,mode);if(status)status.textContent=mode==='online'?'Informe consultado':'Sin informe nuevo';}
  else {box.textContent='Informe no disponible.';if(status)status.textContent='No disponible';}
 }catch{if(status)status.textContent='Error de actualización';}finally{busy=false;if(btn)btn.disabled=false}
}
const api={validate,html,gates,isin};
if(typeof module!=='undefined'&&module.exports)module.exports=api;
else{host.XPRadar=api;host.document.addEventListener('DOMContentLoaded',()=>{
 host.document.getElementById('radar-update')?.addEventListener('click',()=>refresh(true));refresh(true)});host.document.addEventListener('visibilitychange',()=>{if(!host.document.hidden)refresh()});host.addEventListener('hashchange',()=>{if(host.location.hash==='#radar')refresh()});}
})(typeof window==='undefined'?globalThis:window);
