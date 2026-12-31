/* XP-SCEN-01 · distribuciones de referencia. Sin órdenes ni escrituras en el libro. */
(function(host){
'use strict';
const policy='Nucleo-R112-pesos-fijos-v1',fmt='XP-SCEN-01/1',prefix='xp.scen.01.',n=10000,seed=20261220;
const signature='f307a4691c07568aab58618420d6c15233c1f85468cf3cf29d0aab125f065a4a';
const ok=Number.isFinite, pos=x=>ok(x)&&x>0,vec=(a,f=pos)=>Array.isArray(a)&&a.length===4&&a.every(f);
const sum=a=>a.reduce((x,y)=>x+y,0),same=(a,b)=>JSON.stringify(a)===JSON.stringify(b);
const date=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&ok(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
function check(b,m='Archivo incompatible o incompleto.'){if(!b)throw Error(m)}
function due(origin,m){
 if(m===0)return origin;
 const d=new Date(origin),end=new Date(Date.UTC(d.getUTCFullYear(),d.getUTCMonth()+m+1,0));
 while([0,6].includes(end.getUTCDay()))end.setUTCDate(end.getUTCDate()-1);
 return sesionPrevia(end.toISOString().slice(0,10));
}
// Última sesión con VL hasta esa fecha. Marzo de 2029 acaba en Viernes Santo y su cierre es el del jueves.
function sesionPrevia(f){
 const c=(host||globalThis).XpOrdenX11;if(!c)return f;
 while(!c.sesion(f))f=new Date(Date.parse(f)-86400000).toISOString().slice(0,10);
 return f;
}
const monthEnd=d=>d===due(new Date(Date.parse(d.slice(0,7)+'-01')-86400000).toISOString().slice(0,10),1);
function classify(x,q){
 if(!pos(x)||q?.length!==5||!q.every(pos)||q[1]>=q[3]||q.some((v,i)=>i&&v<q[i-1]))return {zone:'N/D'};
 const zone=x<q[1]?'Pesimista':x>q[3]?'Optimista':'Intermedio';
 const tail=x<q[0]?'Bajo P10':x>q[4]?'Sobre P90':'';
 const labels=['< P10','P10–33','P33–50','P50–67','P67–90','> P90'];
 const pct=x===q[2]?'P50':x===q[3]?'P67':x===q[1]?'P33':x===q[4]?'P90':labels[q.filter(z=>x>=z).length];
 return {zone,tail,pct,excess:x<q[0]?x-q[0]:x>q[4]?x-q[4]:0};
}
async function panel(d,xp){
 check(d?.desde==='1985-02','Histórico incompatible.');
 // Solo se accede a 2001-01 … 2024-01, nunca se recorre el resto del almacén.
 const R=Array.from({length:277},(_,j)=>['W','EM','SM','B'].map(k=>d.s[k][191+j]));
 check(R.every(r=>vec(r,x=>ok(x)&&x> -1&&Math.abs(x*1e6-Math.round(x*1e6))<1e-8))&&await xp.fingerprint(R.map(r=>r.map(x=>Math.round(x*1e6))))===signature,'El panel histórico ha cambiado. Hace falta verificarlo.');
 return R;
}
function simulate(R,w,ter,c,base,flow,origin){
 const L=R.map(z=>z.map(x=>Math.log1p(x))),mean=w.map((_,i)=>sum(L.map(r=>r[i]))/L.length);
 const s=L.map(r=>r.map((v,i)=>v-mean[i]));
 // AD98 es neto. Primero se retira la media logarítmica. Solo el ancla bruta paga TER.
 // A falta de CMA corta, el primer año conserva la deriva neta histórica.
 const drift=w.map((_,i)=>{
  const net=h=>h*(Math.log1p([c[h].world,c[h].em,c[h].world,c[h].bond][i]/100)+Math.log1p(-ter[i]/100));
  const short=12*mean[i],middle=i===3?short*5:net(5);
  return [mean[i],(middle-short)/48,(net(10)-middle)/60];
 });
 const monthly=[0,1,2].map(j=>s.map(r=>sum(r.map((z,i)=>w[i]*Math.exp(z+drift[i][j])))));
 const v=new Float64Array(n).fill(1),eur=new Float64Array(n).fill(base),idx=new Uint16Array(n);
 const probs=[.1,1/3,.5,2/3,.9];
 function quantile(a){
  const sorted=a.slice().sort();
  return probs.map(p=>{const t=(n-1)*p,i=Math.floor(t);return sorted[i]+(t-i)*(sorted[i+1]-sorted[i])});
 }
 let rng=seed;
 const points=[{d:origin,q:probs.map(()=>1),eur:probs.map(()=>base)}];
 for(let m=1;m<=120;m++){
  const factors=monthly[m<=12?0:m<=60?1:2];
  for(let k=0;k<n;k++){
   if(m%12===1){rng=(Math.imul(1664525,rng)+1013904223)>>>0;idx[k]=Math.floor(rng/4294967296*s.length)}
   const f=factors[idx[k]];idx[k]=(idx[k]+1)%s.length;
   v[k]*=f;eur[k]=eur[k]*f+flow;
  }
  const q=quantile(v);
  points.push({d:due(origin,m),q,eur:flow?quantile(eur):q.map(x=>base*x)});
 }
 return points;
}
const source='AD98 · MSCI Net EUR · FTSE WGBI DM EUR H hasta 05/2019, Bloomberg Global Aggregate FA&S EUR H desde 06/2019 · 2001-01 a 2024-01';
function anchor(x){
 check(!x.abiertas,'Nueva proyección pendiente de conciliar las órdenes. El seguimiento de las versiones guardadas se muestra aparte.');
 check(x.ready&&!x.demo&&x.isin?.length===4&&x.quotes.length,'N/D · No se puede emitir una nueva versión sin los cuatro VL, participaciones y órdenes conciliadas. Las versiones guardadas se conservan.');
 const row=x.quotes.at(-1),d=row.fecha,u=x.units(d);
 check(date(d)&&d>='2026-12-01'&&d<=x.today&&Date.parse(x.today)-Date.parse(d)<=10*86400000&&vec(row.vl)&&vec(u,v=>ok(v)&&v>=0),'N/D · Comprueba que el último cierre tenga 10 días o menos y participaciones válidas.');
 const val=u.map((v,i)=>v*row.vl[i]),base=sum(val);
 check(pos(base)&&Math.abs(base-x.total)<.015&&x.latest===d,'N/D · El último cierre completo no concilia con el Núcleo.');
 return {origin:d,base,units:u,prices:row.vl,w:val.map(v=>v/base),isin:x.isin,ter:x.ter};
}
async function issue(x,xp,d,flow,at){
 const a=anchor(x);
 check(ok(flow)&&flow>=0&&flow<=1e8,'Usa una aportación mensual entre 0 y 100 millones de euros.');
 const catalog=xp.validate(x.catalog,x.today);
 const R=await panel(d,xp);
 const body={format:fmt,policy,scope:'nucleo',currency:'EUR',created:x.today,id:at,received:at,
  ...a,catalog,source,signature,paths:n,block:12,seed,precision:'float64',code:'R112.1',flow,
  points:simulate(R,a.w,a.ter,xp.consensus(catalog),a.base,flow,a.origin)};
 return {...body,sha256:await xp.fingerprint(body)};
}
async function verify(doc,xp,today){
 const {sha256,...b}=doc;
 check(b.format===fmt&&b.policy===policy&&b.scope==='nucleo'&&b.currency==='EUR'&&b.code==='R112.1'&&date(b.created)&&date(b.origin)&&b.origin>='2026-12-01'&&b.origin<=b.created&&b.created<=today&&Date.parse(b.created)-Date.parse(b.origin)<=864e6);
 check(typeof b.id==='string'&&ok(Date.parse(b.id))&&new Date(b.id).toISOString()===b.id&&b.received===b.id&&new Date(b.id).toLocaleDateString('sv-SE',{timeZone:'Europe/Madrid'})===b.created);
 check(b.paths===n&&b.block===12&&b.seed===seed&&b.signature===signature&&b.source===source&&b.precision==='float64');
 check(Array.isArray(b.isin)&&b.isin.length===4&&b.isin.every(x=>typeof x==='string'&&/^[A-Z]{2}[A-Z0-9]{10}$/.test(x))&&vec(b.prices)&&vec(b.units,v=>ok(v)&&v>=0)&&vec(b.ter,t=>ok(t)&&t>=0&&t<100));
 check(pos(b.base)&&vec(b.w,v=>ok(v)&&v>=0)&&Math.abs(sum(b.w)-1)<1e-8&&b.w.every((w,i)=>Math.abs(w-b.units[i]*b.prices[i]/b.base)<1e-8)&&ok(b.flow)&&b.flow>=0&&b.flow<=1e8);
 const ordered=a=>Array.isArray(a)&&a.length===5&&a.every((v,i)=>pos(v)&&(!i||v>=a[i-1]));
 check(Array.isArray(b.points)&&b.points.length===121&&b.points.every((p,m)=>(!m?p.d===b.origin:sesionPrevia(p.d)===due(b.origin,m))&&ordered(p.q)&&ordered(p.eur)&&(!m?p.q.every(v=>v===1)&&p.eur.every(v=>v===b.base):p.q[1]<p.q[3])));
 xp.validate(b.catalog,b.created);
 check(sha256===await xp.fingerprint(b),'Huella SHA-256 incorrecta. Se conserva el archivo anterior.');
 return doc;
}
function track(a,x,series){
 const rows=[],missing=reason=>({rows,daily:[],reason,state:'blocked',anchorValid:false});
 if(!same(a.isin,x.isin)||!same(a.ter,x.ter))return missing('Ha cambiado el mandato o el coste.');
 const original=(x.confirmedQuotes||x.quotes).find(z=>z.fecha===a.origin);
 if(!original)return missing('Faltan los cuatro VL propios del ancla '+a.origin+'.');
 if(!same(a.prices,original.vl))return missing('Se corrigieron los VL del ancla '+a.origin+'. Se conserva la versión.');
 const units=x.units(a.origin);
 if(!vec(units,v=>ok(v)&&v>=0))return missing('Faltan participaciones conciliadas del ancla '+a.origin+'.');
 if(!same(a.units,units))return missing('Se corrigieron las participaciones del ancla '+a.origin+'. Se conserva la versión.');
 const quotes=(x.trackingQuotes||x.quotes).filter(z=>z.fecha>=a.origin&&z.fecha<=x.today);
 if(quotes[0]?.fecha!==a.origin)return missing('Ancla sin conciliación de órdenes en '+a.origin+'.');
 const t=series(quotes,x.units,x.today,a.origin,x.readFlows);
 const observed=new Map(t.rows.map(v=>[v.date,v])),prices=new Map(quotes.map(v=>[v.fecha,v.vl]));
 for(const p0 of a.points.slice(1)){
  const p={...p0,d:sesionPrevia(p0.d)}; // versiones guardadas antes de contar los festivos
  if(p.d>x.today)break;
  const observation=p.d>a.created?observed.get(p.d):null,v=observation?observation.value:null;
  const wealth=pos(v)?sum(x.units(p.d).map((u,i)=>u*prices.get(p.d)[i])):null;
  // Un puente Dietz es orientativo: no valida el escenario.
  rows.push({d:p.d,v,wealth,...(observation?.estimated?{...classify(null,p.q),zone:'Estimado',estimated:true}:classify(v,p.q))});
 }
 const last=t.rows.at(-1),first=sesionPrevia(a.points[1].d);
 if(x.today>sesionPrevia(a.points.at(-1).d))return {rows,daily:t.rows,reason:'Horizonte terminado.',state:'ended',anchorValid:true,last,first};
 if(!rows.length&&!t.note)return {rows,daily:t.rows,reason:'Primer cierre mensual previsto el '+first+'.',state:'waiting',anchorValid:true,last,first};
 const fin=rows.at(-1)?.d,confirmado=x.confirmedQuotes?.some(q=>q.fecha===fin);
 const falta=fin&&!prices.has(fin)?(confirmado?'Órdenes o participaciones sin conciliar el ':'Falta el cierre completo del ')+fin+'.':'Falta la conciliación del cierre mensual.';
 return {rows,daily:t.rows,reason:t.note||(!pos(rows.at(-1)?.v)?falta:''),state:'tracking',anchorValid:true,last,first};
}
// Comparación del mismo índice de rentabilidad. q ya está archivado sin
// aportaciones; ni se reemite ni se cambia el documento, ni su SHA-256.
// Equivalente en euros sobre la base congelada: no es el patrimonio de hoy.
function performanceView(a,x,series,months){
 const t=track(a,x,series),fail=message=>({actual:[],curve:[],message,origin:a.origin,created:a.created,performance:true});
 if(!t.anchorValid||!pos(a.base)||!Number.isInteger(months)||months<1||months>=a.points.length)return fail(t.reason||'N/D · Ancla no conciliada.');
 const end=sesionPrevia(a.points[months].d),B=a.base;
 const curve=a.points.slice(0,months+1).map((p,i)=>{
  const euro=k=>B*(p.q[k]-1);
  return {f:i?sesionPrevia(p.d):a.origin,lo:euro(0),l33:euro(1),mid:euro(2),h67:euro(3),hi:euro(4),B};
 });
 const actual=t.daily.filter(r=>r.date>=a.origin&&r.date<=end&&pos(r.value)).map(r=>({f:r.date,eur:B*(r.value-1),pct:100*(r.value-1),...(r.estimated?{estimated:true}:{})}));
 const last=actual.at(-1),estimated=!!last?.estimated;
 const next=x.confirmedQuotes?.find(q=>last&&q.fecha>last.f&&q.fecha<=end);
 const pending=!!(last?.f<end&&t.daily.at(-1)?.date===last?.f&&next);
 const message=pending?(/pendiente de conciliar|incompatib|incompletas/i.test(t.reason)?t.reason:'Órdenes o participaciones sin conciliar desde el '+next.fecha.slice(8)+'/'+next.fecha.slice(5,7)+'.'):estimated?'Rentabilidad estimada · compras entre cierres comunes.':'';
 return {actual,curve,origin:a.origin,created:a.created,performance:true,base:B,
   message,pending,estimated};
}
// Las versiones congeladas son inmutables. La escritura se hará con el
// resto de la copia, solo después de comprobar todos los documentos.
function respaldo(storage){
 const versiones={};
 for(let i=0;i<storage.length;i++){
  const k=storage.key(i);
  if(!k?.startsWith(prefix))continue;
  const doc=JSON.parse(storage.getItem(k));
  check(doc&&k===prefix+doc.id,'Revisa las versiones guardadas en Tres escenarios.');
  versiones[k]=doc;
 }
 return versiones;
}
async function conciliar(archivo,storage,xp,hoy){
 check(archivo&&typeof archivo==='object'&&!Array.isArray(archivo),'La copia de escenarios está incompleta.');
 const nuevos={};
 for(const [k,doc] of Object.entries(archivo)){
  check(doc&&k===prefix+doc.id,'Identificador de escenario incorrecto.');
  await verify(doc,xp,hoy);
  const old=storage.getItem(k);
  if(old===null)nuevos[k]=doc;
  else check(same(JSON.parse(old),doc),'Conflicto de escenarios. Se conserva la versión local.');
 }
 return nuevos;
}
function store(doc,storage){
 const key=prefix+doc.id,old=storage.getItem(key),raw=JSON.stringify(doc);
 if(old){check(old===raw,'Conflicto de versión. El original se conserva.');return false}
 storage.setItem(key,raw);check(storage.getItem(key)===raw,'No se pudo guardar la copia.');return true;
}
const template=`
<style>
#sc112{margin:12px 0;padding:12px 0;border-block:1px solid var(--line,#87929c44);font-size:14px;min-width:0}
#sc112 summary{font-weight:650;cursor:pointer;line-height:1.55}
#sc112 p{line-height:1.5;margin:8px 0}
#sc112 .sxRow{display:flex;align-items:center;gap:8px;flex-wrap:wrap;margin:10px 0}
#sc112 select,#sc112 input{max-width:100%;min-width:0;font:inherit;color:inherit;background:transparent;border:1px solid #87929c80;padding:9px;border-radius:8px}
#sc112 select{flex:1 1 118px}
#sc112 #sxVersion{flex-basis:100%}#sc112 button{min-height:40px;padding:8px 12px;font-size:13px;margin:0}
#sc112 .sxGraph{background:#112334;color:#f4f8fc;border-radius:14px;padding:15px 12px}
#sc112 .sxKey{display:flex;gap:4px;justify-content:space-between;font-size:clamp(10px,2.7vw,12px);text-align:left}
#sc112 .sxKey b{display:block;color:white;font-size:clamp(11px,3.3vw,17px);margin-top:5px;font-variant-numeric:tabular-nums}
#sc112 .sxGraph svg{display:block;width:100%;height:auto;margin:8px 0}
#sc112 .sxState{font-size:14px;font-weight:600;line-height:1.5}
#sc112 .sxTable{display:grid;grid-template-columns:1fr 1.5fr;gap:6px;border-bottom:1px solid #87929c55;padding:9px 0;font-size:13px;font-variant-numeric:tabular-nums}
#sc112 .sxTable span:last-child{text-align:right}
#sc112 details{margin-top:8px}
#sc112 [hidden]{display:none!important}
#sc112 .small{overflow-wrap:anywhere}
</style>
<summary>Tres escenarios del Núcleo · experimental</summary>
<p class="small">Simulación · Pesos fijos · No garantizada</p>
<div id="sxSaved" hidden>
<div class="sxRow"><select id="sxVersion" aria-label="Versión guardada"></select><select id="sxH" aria-label="Horizonte"><option value="12">1 año</option><option value="36">3 años</option><option value="60" selected>5 años</option><option value="120">10 años</option></select><select id="sxMode" aria-label="Medida"><option value="q">Rentabilidad</option><option value="eur">Valor base en €</option></select></div>
<div class="sxGraph" id="sxGraph"></div><p class="small" id="sxInfo"></p>
<details><summary>Cierres y evolución real</summary><div id="sxLog"></div></details>
<details><summary>Supuestos y versiones</summary><div class="small" id="sxMethod"></div></details></div>
<div class="sxRow"><label>Aportación prevista al cierre de mes (€) <input id="sxFlow" type="text" inputmode="decimal" autocomplete="off" value="0" style="width:95px"></label><button id="sxNew" type="button">Guardar nueva versión</button></div>
<p id="sxStatus" role="status" aria-live="polite" class="small"></p>
<details><summary>Copia privada</summary><p class="small" data-xp-copy="exp" style="display:none!important">Solo en este navegador. La copia contiene participaciones y valoraciones. Exporta cada versión antes de cambiar de dispositivo.</p><div class="sxRow"><button type="button" id="sxExport" disabled>Exportar versión</button><input id="sxImport" type="file" accept=".json,application/json" aria-label="Importar versión"></div></details>`;
const pct=v=>(100*(v-1)).toLocaleString('es-ES',{maximumFractionDigits:2})+' %',money=x=>x.toLocaleString('es-ES',{maximumFractionDigits:0})+' €';
function render(root,a,x,series,others){
 const el=id=>root.querySelector('#sx'+id),h=+el('H').value,mode=el('Mode').value,eur=mode==='eur';
 const f=eur?money:pct,p=a.points.slice(0,h+1),t=track(a,x,series),end=p.at(-1);
 const metric=v=>eur?a.base*v:v,q=end.q.map(metric);
 const obs=t.rows.slice(0,h),values=obs.map(r=>r.v),x0=metric(1);
 const days=p.map((v,i)=>i?sesionPrevia(v.d):a.origin),endDay=days.at(-1);
 const daily=(t.daily||[]).filter(r=>r.date>=a.origin&&r.date<=endDay&&pos(r.value));
 const all=[x0,...p.flatMap(d=>d.q.map(metric)),...daily.map(r=>metric(r.value))],lo=Math.min(...all),hi=Math.max(...all);
 const width=Math.max(225,el('Graph').clientWidth-24),H=195,left=width<400?65:80;
 const d0=Date.parse(a.origin),d1=Date.parse(endDay);
 const X=d=>left+(width-left-6)*(Date.parse(d)-d0)/(d1-d0||1),Y=v=>10+147*(hi-v)/(hi-lo||1);
 const line=(arr,c,width)=>'<path d="'+arr.map(([d,v],i)=>(i?'L':'M')+X(d).toFixed(2)+' '+Y(v).toFixed(2)).join(' ')+'" fill="none" stroke="'+c+'" stroke-width="'+width+'" stroke-linejoin="round"/>';
 let svg='<svg role="img" aria-label="Cuantiles congelados y cierres diarios reales" viewBox="0 0 '+width+' '+H+'">';
 const tick=v=>eur?new Intl.NumberFormat('es-ES',{notation:'compact',maximumFractionDigits:1}).format(v):pct(v);
 for(let j=0;j<=4;j++){
  const v=lo+(hi-lo)*j/4,y=Y(v);
  svg+='<path d="M'+left+' '+y+'H'+width+'" stroke="#ffffff22"/><text fill="#c6d5e0" font-size="10" x="'+(left-6)+'" y="'+(y+3)+'" text-anchor="end">'+tick(v)+'</text>';
 }
 const dateLabel=d=>d.slice(5,7)+'/'+d.slice(2,4);
 for(const i of [0,h/2,h])svg+='<text x="'+X(days[i])+'" y="181" font-size="11" fill="#c6d5e0" text-anchor="'+(i===0?'start':i===h?'end':'middle')+'">'+dateLabel(days[i])+'</text>';
 const colors=['#ff9b84','#ffd887','#70dfc4'],names=['Pesimista','Intermedio','Optimista'];
 for(let j=0;j<3;j++)svg+=line(p.map((z,i)=>[days[i],metric(z.q[2*j])]),colors[j],1.7);
 if(t.anchorValid&&daily.length){
  svg+=line(daily.map(r=>[r.date,metric(r.value)]),'#fff',2.4);
  const last=daily.at(-1);svg+='<circle cx="'+X(last.date)+'" cy="'+Y(metric(last.value))+'" r="2.5" fill="white"/>';
 }
 const r=obs.at(-1),state=t.state==='waiting'?'Ancla verificada · '+t.reason:t.state==='ended'?'Horizonte terminado':t.reason&&(!r||!pos(r.v))?'N/D · '+t.reason:r?r.zone+' · '+r.d+(r.tail?' · '+r.tail:''):'N/D · Sin cierre';
 el('Graph').innerHTML='<div class="sxState"></div>'+svg+'</svg><div class="sxKey">'+names.map((s,i)=>'<div style="color:'+colors[i]+'">● '+s+'<b>'+f(q[2*i])+'</b></div>').join('')+'</div>';
 el('Graph').querySelector('.sxState').textContent=(daily.length>1?'Cartera real · ':'')+state;
 el('Info').textContent='Base '+a.origin+' · P10 / P50 / P90 · sin efecto de aportaciones.'+(eur?' Valor equivalente sobre la base.':'');
 const log=el('Log');log.replaceChildren();
 function row(box,k,v){
  const d=document.createElement('div');d.className='sxTable';
  for(const z of [k,v]){const b=document.createElement('span');b.textContent=z;d.append(b)}
  box.append(d);
 }
 let yr,box;
 for(const z of obs.slice().reverse()){
  if(yr!==z.d.slice(0,4)){yr=z.d.slice(0,4);box=document.createElement('details');const l=document.createElement('summary');l.textContent=yr+' · '+z.zone+' al '+z.d;box.append(l);log.append(box)}
  row(box,z.d+(pos(z.v)?' · '+pct(z.v)+' · '+money(z.wealth):''),z.zone+(pos(z.v)&&!z.estimated?' · '+z.pct+(z.tail?' · '+z.tail+' ('+(z.excess*100).toFixed(2)+' pp)':''):''));
 }
 if(!obs.length)log.textContent=t.anchorValid?'Primer cierre mensual previsto el '+t.first+'.':'Seguimiento bloqueado: '+t.reason;
 if(t.anchorValid&&t.last&&t.last.date>a.origin){const k=document.createElement('p');k.className='small';k.textContent=(t.last.estimated?'Último cierre diario estimado desde el ancla: ':'Último cierre diario conciliado desde el ancla: ')+t.last.date+' · '+pct(t.last.value)+'. Lectura informativa sin clasificar el escenario.';log.append(k)}
 const m=el('Method');m.replaceChildren();
 const text=s=>{const b=document.createElement('p');b.textContent=s;m.append(b)};
 text('Versión emitida el '+a.created+' con base en '+a.origin+'. Simulación nominal en EUR, sin impuestos. 10.000 trayectorias conjuntas con bloques de 12 meses. Las tres curvas muestran cuantiles por fecha. Entre P33,33 y P66,67 la zona es intermedia. Las colas se marcan fuera de P10–P90.');
 text('Pesos de partida constantes con rebalanceo mensual simulado. World / EM / Small / bonos · '+a.w.map(v=>(v*100).toFixed(1)+' %').join(' / ')+'. Costes anuales por fondo · '+a.ter.join(' / ')+' %.');
 text('Primer año histórico. Renta variable a 5 y 10 años según el catálogo, Small aproximada por World. Bonos con deriva histórica hasta 5 años y ancla a 10. Interpolación logarítmica entre anclas. Los plazos cortos son aproximaciones. Sin ajustes tácticos.');
 text('Catálogo '+a.catalog.verified+' · '+[...a.catalog.equities,a.catalog.bonds].map(v=>v.manager+' '+v.years+'A').join(', ')+'. '+source+'.');
 text('Lectura en el último lunes a viernes de cada mes. Si falta el cierre exacto, queda N/D. Huella SHA-256 · '+a.sha256);
 for(const v of others)row(m,v.created+' · '+v.id.slice(11,19)+' UTC · '+v.origin,'P50 a '+h/12+' años · '+f(eur?v.base*v.points[h].q[2]:v.points[h].q[2]));
}
function mount({get,xp,container,download,series}){
 if(!container||!series||!xp?.fingerprint||document.getElementById('sc112'))return;
 const root=document.createElement('details');root.id='sc112';root.innerHTML=template;container.prepend(root);
 const el=id=>root.querySelector('#sx'+id),status=s=>el('Status').textContent=s;
 let docs=[],generation=0;
 function paint(){
  const v=docs.find(a=>a.id===el('Version').value);
  el('Saved').hidden=!v;el('Export').disabled=!v;
  if(!v)return;
  try{render(root,v,get(),series,docs)}catch(e){el('Saved').hidden=true;status('No se pudo contrastar la versión. '+e.message)}
 }
 async function refresh(id=el('Version').value){
  if(!root.open)return;
  const gen=++generation;
  try{
   const x=get(),list=[],keys=Object.keys(localStorage).filter(k=>k.startsWith(prefix)).sort().reverse();
   let damaged=0;
   for(const k of keys){
    try{const a=await verify(JSON.parse(localStorage.getItem(k)),xp,x.today);check(k===prefix+a.id);list.push(a)}catch{damaged++}
   }
   if(gen!==generation)return;
   docs=list;const menu=el('Version');
   menu.replaceChildren(...docs.map((v,i)=>new Option(v.created+' · '+v.id.slice(11,19)+' UTC · '+v.sha256.slice(0,5),v.id)));
   if(docs.some(v=>v.id===id))menu.value=id;
   try{const a=anchor(x);xp.validate(x.catalog,x.today);status('Último cierre conciliado · '+a.origin+'. '+(monthEnd(a.origin)?'':'Versión orientativa hasta disponer de cierre mensual. '));el('New').disabled=false}
   catch(e){status(e.message);el('New').disabled=true}
   if(damaged)status('Se han aislado '+damaged+' versiones dañadas o incompatibles. Se conservan sin cambios.');
   paint();
  }catch(e){el('Saved').hidden=true;status(e.message)}
 }
 async function commit(a){
  await verify(a,xp,get().today);
  const added=store(a,localStorage);await refresh(a.id);
  status(added?'Versión guardada en este navegador. Exporta una copia privada.':'Esta versión ya está guardada.');
 }
 el('New').onclick=async()=>{
  el('New').disabled=true;el('Flow').disabled=true;status('Calculando 10.000 trayectorias…');
  try{
   const mensual=host.XpFlows.amount(el('Flow').value)/100;
   await new Promise(resolve=>setTimeout(resolve,30));
   const x=get(),start=anchor(x),v=await issue(x,xp,host.mp98ad1?.D,mensual,new Date().toISOString());
   const now=get();check(same(start,anchor(now))&&same(x.catalog,now.catalog),'Datos modificados. Vuelve a calcular.');
   await commit(v);
  }catch(e){status('Sin guardar. '+e.message)}finally{el('New').disabled=false;el('Flow').disabled=false}
 };
 el('Export').onclick=async()=>{
  try{const a=docs.find(v=>v.id===el('Version').value);await verify(a,xp,get().today);
   const saved=await download('XP-SCEN-01_'+a.created+'_'+a.sha256.slice(0,8)+'.json',JSON.stringify(a),'application/json');
   status(saved?'Copia privada exportada.':'No se confirmó la exportación.');
  }catch(e){status(e.message)}
 };
 el('Import').onchange=async e=>{
  const file=e.target.files[0];e.target.value='';if(!file)return;
  try{check(file.size<=500000,'El archivo es demasiado grande.');await commit(JSON.parse(await file.text()))}catch(err){status('Sin importar. '+err.message)}
 };
 for(const v of ['Version','H','Mode'])el(v).onchange=paint;
 root.ontoggle=()=>refresh();
 host.addEventListener('storage',e=>{if(!e.key||e.key.startsWith(prefix))refresh()});
 host.addEventListener('resize',()=>{if(root.open)paint()});
 return refresh;
}
async function latestVerified(storage,xp,today){
 const keys=Object.keys(storage).filter(k=>k.startsWith(prefix)).sort().reverse();
 for(const key of keys)try{const doc=await verify(JSON.parse(storage.getItem(key)),xp,today);if(key===prefix+doc.id)return doc}catch{}
 return null;
}
function validAnchor(doc,x,series){try{return typeof series==='function'&&track(doc,x,series).anchorValid}catch{return false}}
host.XpScenarios={mount,respaldo,conciliar,latestVerified,validAnchor,performanceView};
if(typeof module!=='undefined'&&module.exports)module.exports={classify,due,monthEnd,simulate,issue,panel,anchor,track,verify,store,respaldo,conciliar,performanceView};
})(typeof window==='undefined'?globalThis:window);
