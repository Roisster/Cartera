/* xPerity | Graham · lectura de la valoración del Núcleo. Sin conexión al planificador. */
(function(){
'use strict';
const valid=x=>Number.isFinite(x)&&x>=0;
function calculate(n,drop=35,bond=5,a=null,cash=0){
 const error=message=>({error:message});
 if(!n||!Array.isArray(n.v)||n.v.length!==4||!n.v.every(valid)||!valid(n.W)||!(n.B>0&&Number.isFinite(n.B)))return error('Faltan una valoración y una base S70 válidas.');
 if(n.falta||!Array.isArray(n.un)||n.un.length!==4||!n.un.every(valid))return error('Faltan participaciones confirmadas. Revisa las operaciones del Núcleo.');
 if([n.tras,n.tran,n.pend,n.sinEj].some(v=>!valid(v)||v>.000001))return error('Hay órdenes pendientes o en tránsito. El margen se actualizará al conciliarlas.');
 const eq=n.v[0]+n.v[1]+n.v[2],fixed=n.v[3],W=eq+fixed;
 if(!Number.isFinite(W)||Math.abs(W-n.W)>.005)return error('Las posiciones y el patrimonio del motor no coinciden.');
 if(![30,35,40].includes(drop)||![0,5].includes(bond))return error('Escenario no válido.');
 if(!valid(cash))return error("Caja no válida.");
 const floor=n.B*.7,afterBonds=W+cash-fixed*bond/100,buffer=afterBonds-floor;
 const value=afterBonds-eq*drop/100;
 const clean=x=>Math.abs(x)<1e-8?0:x;
 const margin=clean(value-floor);
 const gain=(30-bond)/100;
 const need=x=>Math.max(0,Math.ceil((-x/gain)*100-1e-6)/100);
 const post=valid(a)?clean(margin+gain*a):null;
 return {eq,fixed,W,floor,initial:clean(W+cash-floor),buffer:clean(buffer),limit:eq>0?clean(100*buffer/eq):null,
  value,margin,gain,need:need(margin),post,extra:post==null?null:need(post)};
}
// Solo se admite el saldo ejecutado y, aparte, una propuesta identificada del planificador.
function evaluate(app,preview){
 const n=app?.NOW,m=app?.SM?.at(-1);
 if(!n||!m)return {error:'Faltan posiciones conciliadas o precios confirmados.'};
 if(!valid(n.pend))return {error:'Revisa las órdenes del Núcleo.'};
 const saved=n.pend>0;
 let plan;
 if(saved){
  const rec=m.recomendacionR75,lines=n.u?.lines?.filter(l=>l.tipo==='aportacion'&&!l.rechazado)||[];
  if(!m.guardado||!lines.length||!rec||m.fechaOrden||lines.some(l=>app.ST(m.hechos?.[l.id])!==0)||Math.abs(n.pend-m.aportacion)>.005)
   return {error:'Hay órdenes sin conciliar. Se recalculará al confirmar las participaciones.'};
  const amounts=[0,1,2,3].map(i=>lines.filter(l=>l.a===i).reduce((a,l)=>a+l.importe,0));
  plan={amounts,x9:m.x9,resto:0,confirmed:true};
 }else if(preview?.kind==='preview')plan=preview;
 const settled=saved?{...n,pend:0,sinEj:n.sinEj-n.pend}:n;
 if(saved&&Math.abs(settled.sinEj)<1e-7)settled.sinEj=0;
 const today=calculate(settled);
 if(today.error)return today;
 const res={today,settled,saved};
 if(!plan)return res;
 const a=plan.amounts;
 if(!Array.isArray(a)||a.length!==4||!a.every(valid)||!Number.isSafeInteger(plan.resto)||plan.resto<0)return res;
 const cash=plan.resto/100,total=a.reduce((s,x)=>s+x,cash),W=n.W+total;
 if(!(total>0)||saved&&Math.abs(total-n.pend)>.005)return res;
 // La vista preliminar expone el colchón CPPI exacto (W − 0,7 B) / W, sin redondear.
 // En un plan guardado, B ya incluye su IPCA y solo las compras efectivamente abonadas.
 const B=saved?n.B+total:W*(1-plan.x9?.col)/.7;
 if(!Number.isFinite(B)||B<=total)return res;
 const target={...settled,v:n.v.map((x,i)=>x+a[i]),W:W-cash,B};
 const after=calculate(target,35,5,null,cash);
 if(after.error)return res;
 return {...res,after,target,cash,total,equity:a[0]+a[1]+a[2],bonds:a[3],
    vix:plan.x9?.vix,priority:!!plan.x9?.miedo,confirmed:plan.confirmed};
}
if(typeof module!=='undefined'&&module.exports&&typeof document==='undefined'){module.exports={calculate,evaluate};return}
const doc=document,by=x=>doc.getElementById(x),summary=by('sRes'),root=by('cS70');
if(!summary||!root||by('xpGraham'))return;
const group=doc.createElement('div');
group.id='xpGraham';group.style.cssText='grid-column:1/-1;min-width:0;border-top:1px solid var(--line);margin-top:4px;padding-top:12px';
group.innerHTML='<dt style="font-size:15px;color:var(--ink);font-weight:680;display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:4px">Prueba de resistencia <span style="font-size:10px;font-weight:700;color:var(--acc);letter-spacing:1.3px">GRAHAM</span></dt><dd style="display:block;margin:0;text-align:left;white-space:normal;min-width:0;font-weight:400"></dd>';
const host=doc.createElement('div');group.lastElementChild.append(host);
const r=host.attachShadow({mode:'open'});
const card=summary.closest('.card');
card.id=card.id||'cppi70';card.style.scrollMarginTop='12px';
const shortcut=doc.createElement('button');
shortcut.type='button';shortcut.id='xpCPPIlink';shortcut.textContent='Ver protección CPPI 70  ›';
shortcut.style.cssText='width:100%;margin-top:12px;border:0;border-radius:0;border-top:1px solid var(--line);background:transparent;color:var(--ink);text-align:left;padding:12px 0 0;font:600 13px var(--f,system-ui);min-height:36px';
root.firstElementChild.append(shortcut);
shortcut.onclick=()=>{card.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});card.querySelector('h2').setAttribute('tabindex','-1');card.querySelector('h2').focus({preventScroll:true})};
r.innerHTML=`<style>
:host{display:block;color:var(--ink);text-align:left;font:13px/1.4 var(--f,system-ui);font-variant-numeric:tabular-nums;--green:#087455;--soft:#eaf6ef;--red:#af3726;--tint:#fff0eb;--dim:#57636f}
@media(prefers-color-scheme:dark){:host{--green:#82e1b5;--soft:#123932;--red:#ffac98;--tint:#432721;--dim:#c0c9d2}}
*{box-sizing:border-box}[hidden]{display:none!important}p{margin:6px 0;color:var(--dim);font-size:12px}
#key{display:flex;justify-content:space-between;align-items:center;gap:5px;margin:6px 0 8px;flex-wrap:wrap;color:var(--dim)}
#key b{font-size:26px;font-weight:680;line-height:1.15;letter-spacing:-.7px;color:var(--ink)}
.row{display:grid;grid-template-columns:1fr minmax(0,1.21fr) minmax(0,1.24fr);align-items:center;gap:3px;padding:6px 7px;text-align:right}
.row.single{grid-template-columns:1fr 1.4fr}.row>*:first-child{text-align:left}.row>*{min-width:0;overflow-wrap:anywhere}
.row b{font-weight:650;letter-spacing:-.3px}.res{display:flex;flex-direction:column;align-items:flex-end;gap:2px}.res b{color:var(--ink)}.res small{font-size:11px;font-weight:600;line-height:1.2}.head{font-size:11.5px;color:var(--dim);padding:3px 7px}
.good{color:var(--green)}.bad{color:var(--red)}.featured{background:var(--soft);border-radius:8px;font-weight:650}.featured.loss{background:var(--tint)}
#scenario{font-weight:570;color:var(--ink);margin:7px 0 4px}summary{cursor:pointer;min-height:35px;display:flex;align-items:center;justify-content:space-between;font-size:12px;font-weight:640;list-style:none}summary::-webkit-details-marker{display:none}summary:after{content:'+';font-size:18px;color:var(--acc)}details[open] summary:after{content:'−'}details{border-top:1px solid var(--line);margin-top:8px}#warn,#missing{color:var(--dim)}#plan{font-size:12px}#spec{font-weight:640;color:var(--ink)}@media(max-width:365px){.row{font-size:11px;padding:6px 3px}.head{font-size:10.5px}}
</style>
<p id="missing" role="status" hidden></p>
<div id="data"><div id="key"><span>Caída límite de bolsa</span><b id="limit"></b></div>
<p id="meaning"></p><p id="floor"></p>
<p id="scenario">Si, además, los bonos caen un 5 %</p>
<div id="table" role="table" aria-label="Patrimonio restante y diferencia respecto al suelo del CPPI" aria-live="polite"></div>
<p>Verde: por encima del suelo. Rojo: por debajo. Simulación, no garantía.</p>
<p id="plan"></p><p id="warn" hidden></p>
<details id="more"><summary>Otros escenarios y cómo se calcula</summary>
<p id="date"></p><p id="spec"></p><p id="flow"></p><p id="need"></p><p id="alternative"></p>
<p id="flatLabel">Si los bonos mantienen su valor</p><div id="flat" role="table" aria-label="Bonos estables"></div>
<p id="other"></p><p data-xp-copy="exp" style="display:none!important">El umbral indica qué caída conjunta de World, Emergentes y Small Cap agotaría el margen sobre el suelo del 70 %, con bonos al −5 %. La tabla descuenta las pérdidas y resta el suelo de cada columna.</p>
<p>Escenarios hipotéticos, no previsiones. Suelo no garantizado.</p></details></div>`;
const $=k=>r.getElementById(k),put=(k,v)=>{$(k).textContent=v},num=new Intl.NumberFormat('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2,useGrouping:'always'});
const money=x=>num.format(Math.abs(x))+' €',sign=x=>(x<0?'−':x>0?'+':'')+(Math.abs(x)>0&&Math.abs(x)<.005?'<0,01 €':money(x));
const limit=c=>c.buffer<0?'Sin margen':!c.eq?'Sin bolsa':c.limit>100?'Sin cruce':num.format(c.limit)+' %';
function table(z,bond){
 const both=!!z.after,cls=both?'row':'row single';
 let rows='<div role="row" class="'+cls+' head"><span role="columnheader">Caída bolsa</span><span role="columnheader">'+(both?'Ahora':'Te quedarían')+'</span>'+(both?'<span role="columnheader">Tras el plan</span>':'')+'</div>';
 const val=c=>'<div role="cell" class="res"><b>'+money(c.value)+'</b><small class="'+(c.margin<0?'bad':'good')+'">'+sign(c.margin)+' respecto al suelo</small></div>';
 for(const d of [30,35,40]){
  const c=calculate(z.settled,d,bond),p=both&&calculate(z.target,d,bond,null,z.cash);
  rows+='<div role="row" data-drop="'+d+'" class="'+cls+(d===35?' featured'+(c.margin<0||p?.margin<0?' loss':''):'')+'"><span role="rowheader">−'+d+' %</span>'+val(c)+(both?val(p):'')+'</div>';
 }
 return rows
}
function show(){
 const priv=doc.body.classList.contains('priv');
 group.hidden=shortcut.hidden=priv;
 if(priv)return;
 const anchor=summary.querySelector('.s70Group');
 if(group.parentNode!==summary)summary.insertBefore(group,anchor);
 const fail=txt=>{$('data').hidden=true;$('missing').hidden=false;put('missing',txt)};
 try{
  const a=window.mp91?.(),n=a?.NOW,warn=window.avisoCierreActual?.()||'';
  if(!n||!Array.isArray(n.un)||n.un.length!==4)return fail('Falta una valoración conciliada del Núcleo.');
  if(typeof faltaCosteInicial==='function'&&faltaCosteInicial())return fail('Hay costes iniciales sin confirmar.');
  const ref=n.f&&a.referenciasS70(n.f);
  if(!ref||!a.SM?.length||a.SM.some(m=>!(+m.ipca>0&&Number.isFinite(+m.ipca)))||
    !ref.precios.every((o,i)=>o.fecha===(n.preciosS70?.[i]?.fecha||n.f)&&Math.abs(o.vl*n.un[i]-n.v[i])<.005))
   return fail('Faltan precios confirmados o una base con IPCA válido.');
  if(warn.includes('movimientos posteriores'))return fail('Hay movimientos posteriores al último VL del fondo. Esperando su actualización.');
  const z=evaluate(a,window.XPEntryPreview101);
  if(z.error)return fail(z.error);
  const c=z.today,p=z.after;
  $('missing').hidden=true;$('data').hidden=false;
  put('limit',limit(c));
  put('meaning',c.buffer<0?'Con los bonos al −5 %, el Núcleo estaría por debajo del suelo.':!c.eq?'No hay exposición a bolsa.':c.limit>100?'Ni una caída del 100 % en bolsa agotaría el colchón bajo esta hipótesis.':'Si los bonos caen un 5 %, esa caída de la bolsa llevaría el Núcleo a tu suelo de seguridad.');
  put('floor','Suelo objetivo (70 % del capital aportado ajustado por inflación): '+money(c.floor)+' · Colchón actual: '+sign(c.initial)+'.');
  $('table').innerHTML=table(z,5);$('flat').innerHTML=table(z,0);
  put('date',ref.mixto?ref.precios.map((p,i)=>a.NL[i]+' '+a.fd(p.fecha)).join(' · '):'Cierre común del '+n.f.split('-').reverse().join('/')+'.');
  put('spec',p?'Tras aportar '+money(z.total)+': suelo de '+money(p.floor)+' · caída límite '+limit(p):'');
  $('spec').hidden=!p;
  put('plan',p?(z.saved?'Plan pendiente de ':z.priority?'Plan VIX de ':'Plan de ')+money(z.total)+' · '+money(z.equity)+' a bolsa y '+money(z.bonds)+' a bonos.'+(z.cash?' Caja sin asignar de '+money(z.cash)+'.':''):'');
  $('plan').hidden=!p;
  const warning=[warn,p&&!z.saved&&!z.confirmed?'Simulación sin confirmar.':'',p&&z.vix==null?'VIX incompleto. El reparto puede cambiar.':'',!p&&by('pA')?.value?'Faltan datos válidos para proyectar el plan.':''].filter(Boolean).join(' ');
  $('warn').hidden=!warning;put('warn',warning);
  put('flow',p?'Con ese reparto, tu colchón tras una caída del 35 % en bolsa y del 5 % en bonos cambiaría en '+sign(p.margin-c.margin)+'.':'Cuando prepares otra aportación en Invertir, podrás comparar tu resistencia antes y después.');
  const moneyGap=[30,35,40].map(d=>{const calc=p?calculate(z.target,d,5,null,z.cash):calculate(z.settled,d,5);return calc.need?'Para resistir una caída del '+d+' % en bolsa y del 5 % en bonos, '+(p?'después del plan ':'')+'haría falta una aportación nueva de '+money(calc.need)+' solo a bonos.':''}).filter(Boolean);
  put('need',moneyGap.length?moneyGap.join(' ')+' No es una orden de inversión: de cada 100 € nuevos a bonos quedarían 95 € tras la caída, y el suelo subiría 70 €; el colchón aumenta 25 €.':'Con bonos al −5 %, los tres escenarios conservan el suelo.');
  let alt='';
  if(p){
   const stress=calculate(z.settled,40,5),all=stress.margin+z.total*.95-(p.floor-c.floor),missing=Math.max(0,Math.ceil(-all*400-1e-6)/100);
   alt='Comparación al −40 % en bolsa y −5 % en bonos. Si los '+money(z.total)+' fueran íntegramente a bonos, el margen sería '+sign(all)+'.'+(missing?' Faltarían '+money(missing)+' más de aportación a bonos.':'')+' Es un supuesto, sin cambio de reparto.';
  }
  put('alternative',alt);
  put('other','Con bonos estables, la caída límite de la bolsa sería '+limit(calculate(z.settled,35,0))+(p?' ahora y '+limit(calculate(z.target,35,0,null,z.cash))+' tras el plan.':'.'));
 }catch(_){fail('No se puede calcular el margen con los datos actuales.')}
}
let queued=false;
function refresh(){if(queued)return;queued=true;queueMicrotask(()=>{queued=false;show()})}
const watch=new MutationObserver(refresh);
for(const el of [by('pSteps'),summary])if(el)watch.observe(el,{childList:true});
watch.observe(doc.body,{attributes:true,attributeFilter:['class']});
watch.observe(root,{attributes:true,attributeFilter:['hidden']});
for(const k of ['xp177refresh','hashchange','pageshow'])window.addEventListener(k,refresh);
show();
})();
