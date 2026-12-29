/* XP-NEURAL: read-only TFT-inspired predictor. No engine, no orders, no LLM/API. */
(function(host,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else host.XPNeural=api})(typeof globalThis==='undefined'?this:globalThis,function(){
'use strict';
const sigmoid=x=>1/(1+Math.exp(-Math.max(-30,Math.min(30,x))));
const sp=x=>Math.max(0,x)+Math.log1p(Math.exp(-Math.abs(x)));
const softmax=x=>{let m=Math.max(...x),a=x.map(v=>Math.exp(v-m)),s=a.reduce((n,v)=>n+v,0);return a.map(v=>v/s)};
const mul=(x,w,b)=>w[0].map((_,j)=>x.reduce((s,v,i)=>s+v*w[i][j],b?b[j]:0));
const valid=x=>Number.isFinite(x)&&x>0;
const sd=a=>{let m=a.reduce((n,v)=>n+v,0)/a.length;return Math.sqrt(a.reduce((n,v)=>n+(v-m)**2,0)/a.length)};
// VL que ve la red, tal como los ve: los mismos para calcular y para comprobar después las entradas.
function closes(series,today='9999'){
 const map=new Map();for(const q of series||[]){const d=q[0],v=+q[1];if(typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d<today&&valid(v))map.set(d,v)}
 return [...map].sort((a,b)=>a[0].localeCompare(b[0]))
}
const inputPrint=recent=>sha(JSON.stringify(recent)).slice(0,16);
// Días laborables sin VL dentro de las entradas, contados hacia atrás desde el origen: añadirlos después no es corregir.
function inputGaps(recent){const has=new Set(recent.map(q=>q[0])),end=Date.parse(recent.at(-1)[0]),r=[];for(let t=end,k=0,a=Date.parse(recent[0][0]);t>a;t-=DAY,k++)if(working(t)&&!has.has(iso(t)))r.push(k);return r}
function features(model,series,today){
 const ss=closes(series,today);if(ss.length<60+model.T)return null;
 const n=ss.length-1,prices=ss.map(q=>Math.log(q[1])),r=prices.map((p,i)=>i?p-prices[i-1]:0);
 // Refuse to forecast from interrupted or stale observations, not synthetic forward-filled closes.
 const recent=ss.slice(-60-model.T);const days=d=>Date.parse(d)/86400000;
 if(days(today)-days(ss[n][0])>10||recent.some((q,i)=>i&&days(q[0])-days(recent[i-1][0])>10))return null;
 let scale=null,X=[];
 for(let i=n-model.T+1;i<=n;i++){
  const p=prices[i],vol=Math.max(sd(r.slice(i-19,i+1)),.0005);scale=vol;
  const feat=[r[i],p-prices[i-5],p-prices[i-15],p-prices[i-30],p-prices[i-60],vol,sd(r.slice(i-59,i+1)),p-Math.max(...prices.slice(i-59,i+1))];
  X.push(feat.map((v,j)=>Math.max(-7,Math.min(7,(v-model.mean[j])/model.std[j]))))
 }
 return {X,dates:ss.slice(-model.T).map(q=>q[0]),origin:ss[n][0],base:ss[n][1],scale,recent:ss.slice(-24),inputs:inputPrint(recent),gaps:inputGaps(recent)}
}
function infer(model,X,fund){
 const {T,H,F,C,N,weights:p}=model; if(X.length!==T||fund<0||fund>3||X.some(x=>x.length!==F||!x.every(Number.isFinite)))throw Error('Entrada neuronal incompleta');
 let h=Array(H).fill(0), c=h.slice(),M=[],V=[];
 for(const a of X){
  const v=softmax(mul(a,p.vs,p.vb));V.push(v);const x=a.map((w,j)=>w*v[j]*F).concat(Array.from({length:4},(_,j)=>+(j===fund)),h);
  const z=mul(x,p.l,p.lb);const i=z.slice(0,H).map(sigmoid),f=z.slice(H,2*H).map(sigmoid),o=z.slice(2*H,3*H).map(sigmoid),g=z.slice(3*H).map(Math.tanh);
  c=c.map((v,j)=>f[j]*v+i[j]*g[j]);h=c.map((v,j)=>o[j]*Math.tanh(v));M.push(h.slice())
 }
 const att=Array.from({length:C},(_,j)=>softmax(M.map(v=>v.reduce((s,x,k)=>s+x*p.a[k][j],0)/Math.sqrt(H))));
 const ctx=att.flatMap(a=>Array.from({length:H},(_,j)=>a.reduce((s,w,k)=>s+w*M[k][j],0)));
 const u=h.concat(ctx),gate=mul(u,p.g,p.gb).map(sigmoid);const embedding=u.map((v,j)=>v*gate[j]);const raw=mul(embedding,p.o,p.ob);
 const pred=Array.from({length:N},(_,j)=>{const a=raw[3*j],b=raw[3*j+1],c=raw[3*j+2];return [a-sp(b),a,a+sp(c)]});
 return {pred,vs:V,att:Array.from({length:T},(_,i)=>att.map(a=>a[i])),mem:M,gate,embedding}
}
function forecast(model,series,fund,today){let a=features(model,series,today);if(!a)return null;const t=infer(model,a.X,fund),points=t.pred.map((q,i)=>q.map(x=>a.base*Math.exp(x*a.scale*Math.sqrt(i+1))));
 if(points.some(q=>!q.every(valid)))return null;return {...a,...t,points,fund}}
// Mediana por fondo y horizonte del cambio normalizado (log VL / volatilidad / raíz de h) en los orígenes de entrenamiento 2004–2014.
// Referencia fija «subida típica»: no se ajusta con datos posteriores.
const DRIFT=[[.1059,.1503,.19405,.18682,.18895,.23618,.25477,.258,.27035,.28654,.29657,.30299,.30047,.31455,.3162],[.10832,.13695,.17268,.17921,.21224,.26537,.25928,.28563,.30216,.29843,.31954,.32876,.32954,.35971,.3687],[.11536,.17195,.21094,.20181,.21525,.23574,.24981,.25983,.29871,.30502,.31098,.29252,.30744,.31577,.31887],[0,.27452,.29739,.35285,.37557,.43065,.44036,.48694,.50847,.54487,.55739,.57931,.61859,.63792,.66641]];
const drift=(fund,base,scale)=>DRIFT[fund].map((d,h)=>base*Math.exp(d*scale*Math.sqrt(h+1)));
// La versión congelada se obtiene del mismo estado interno con los pesos de salida originales.
function frozen(model,r){const p=model.weights,raw=mul(r.embedding,p.o,p.ob);return Array.from({length:model.N},(_,h)=>r.base*Math.exp(raw[3*h]*r.scale*Math.sqrt(h+1)))}
const STORE='xpneural01.forecasts.v1',ARCHIVE='xpneural01.archive.v1',LEARN='xpneural01.learning.v2',CLOSED='xpneural01.closed.v1';
const GRACE=20;      // cierres durante los que el aprendizaje se puede rehacer si se corrige o añade un VL
const MAX_ARCHIVE=1040; // unas 13 meses de emisiones terminadas con detalle; las anteriores quedan en totales por mes
const DAY=864e5,iso=t=>new Date(t).toISOString().slice(0,10),isDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&iso(Date.parse(d))===d;
const isMap=x=>!!x&&typeof x==='object'&&!Array.isArray(x),working=d=>![0,6].includes(new Date(d).getUTCDay()),clone=x=>JSON.parse(JSON.stringify(x));
const node=typeof module==='object'&&module.exports;
const sha=t=>(node?require('./rec-fondos.js'):globalThis.XpRecFondos).sha256(t);
const calendar=()=>node?require('./calendario-orden.js'):globalThis.XpOrdenX11;
const seal=r=>{const {seal:_,...x}=r;return sha(JSON.stringify(x))};
const sig=(v,n)=>Number(v.toPrecision(n));
// ---- Días sin VL. Contrastado con los cierres de 2025–2026 de cada fondo. Solo se consulta cuando falta el VL.
const yearClosed=new Map();
function holidays(fund,y){
 const k=fund+'|'+y;if(yearClosed.has(k))return yearClosed.get(k);
 const s=new Set(calendar().festivos(y)),at=(m,d)=>iso(Date.UTC(y,m-1,d)),wd=(m,w,n)=>{const f=new Date(Date.UTC(y,m-1,1)).getUTCDay();return at(m,1+(w-f+7)%7+7*(n-1))},last=(m,w)=>{const e=new Date(Date.UTC(y,m,0));return at(m,e.getUTCDate()-(e.getUTCDay()-w+7)%7)};
 const observed=(m,d)=>{const w=new Date(Date.UTC(y,m-1,d)).getUTCDay();return at(m,w===6?d-1:w===0?d+1:d)};
 if(fund<2)for(const d of [at(12,24),at(12,31),wd(5,1,1),last(5,1),last(8,1),observed(6,19)])s.add(d);
 if(fund===0)for(const d of [wd(1,1,3),wd(2,1,3),observed(7,4),wd(9,1,1),wd(11,4,4)])s.add(d);
 // Small-Cap y Global Bond publicaron VL el 21/04, 01/05 y 26/12/2025 y el 06/04 y 01/05/2026: esos días se esperan.
 if(fund>1){const p=calendar().pascua(y);p.setUTCDate(p.getUTCDate()+1);for(const d of [iso(+p),at(5,1),at(12,26)])s.delete(d)}
 yearClosed.set(k,s);return s
}
const readClosed=store=>{try{const x=JSON.parse(store.getItem(CLOSED)||'{}');return isMap(x)?x:{}}catch(_){return {}}};
function setClosed(store,fund,date,on=true){
 if(![0,1,2,3].includes(fund)||!isDate(date))return false;
 const x=readClosed(store),s=new Set(Array.isArray(x[fund])?x[fund]:[]);on?s.add(date):s.delete(date);x[fund]=[...s].sort();
 try{store.setItem(CLOSED,JSON.stringify(x));return true}catch(_){return false}
}
const noClose=(fund,date,closed)=>!working(date)||holidays(fund,+date.slice(0,4)).has(date)||!!closed[fund]?.includes?.(date);
// Fechas previstas de los 15 cierres que siguen al origen, en días naturales desde él. Se guardan con la emisión.
function targets(fund,origin,n=15){const r=[],o=Date.parse(origin);for(let k=1;r.length<n&&k<60;k++)if(!noClose(fund,iso(o+k*DAY),{}))r.push(k);return r}
const targetDates=r=>(r.days||targets(r.fund,r.origin)).map(k=>iso(Date.parse(r.origin)+k*DAY));
// Las cinco primeras sesiones posteriores al día de la emisión: cada una es una salida propia de la red.
const SESSIONS=5,nextFive=r=>targetDates(r).map((date,h)=>({h,date})).filter(q=>q.date>r.issued).slice(0,SESSIONS);
const clean=(series,today)=>[...new Map(series||[])].filter(q=>isDate(q[0])&&q[0]<today&&working(q[0])&&valid(q[1])).sort((a,b)=>a[0].localeCompare(b[0]));
// Resultados de una emisión, cada uno con la fecha de su cierre. Si entre dos cierres falta un VL esperado, se para ahí:
// sin él no se sabe qué horizonte corresponde a los siguientes.
function outcomes(r,ss,closed,N=15){
 const ix=ss.findIndex(q=>q[0]===r.origin);
 if(ix<0)return {rows:[],problem:'origin'};
 if(Math.abs(ss[ix][1]-r.base)>1e-8)return {rows:[],problem:'base',now:ss[ix][1]};
 const rows=[];let prev=r.origin;
 for(let h=0;h<N&&ix+h+1<ss.length;h++){
  const [date,v]=ss[ix+h+1];
  for(let t=Date.parse(prev)+DAY;t<Date.parse(date);t+=DAY)if(!noClose(r.fund,iso(t),closed))return {rows,missing:iso(t)};
  // El cierre del día de emisión, o anterior, nunca cuenta como pronóstico.
  if(date>r.issued)rows.push({h,date,v});prev=date
 }
 return {rows,done:ix+N<ss.length,last:prev}
}
// ¿Han cambiado los VL con que se calculó la emisión? Compara la huella de sus 84 cierres de entrada. Las emisiones de la
// versión anterior no la llevan: se recalcula el estado interno (el codificador nunca cambia) y se compara con el guardado.
// Si no coincide, se prueba a quitar VL que pudieron añadirse después: uno cualquiera de sus entradas, o hasta tres de los
// últimos 20 cierres. Solo vale una coincidencia exacta; un VL corregido no la da.
const LATE=20;
// Red que hizo una emisión: la actual o la anterior. Las de la anterior se conservan y se comparan, pero no enseñan a la actual.
const owner=(model,r)=>r.model===model.name?model:model.previous&&r.model===model.previous.name?model.previous:null;
function legacy(current,fund,ss,i,r){
 const model=owner(current,r);if(!model)return null;
 const size=60+model.T;if(i===undefined||Math.abs(ss[i][1]-r.base)>1e-8)return null;
 const take=skip=>{const a=[];for(let j=i;j>=0&&a.length<size;j--)if(!skip.includes(j))a.push(ss[j]);return a.reverse()};
 const scale=a=>{const p=a.slice(-21).map(q=>Math.log(q[1]));return Math.max(sd(p.slice(1).map((v,j)=>v-p[j])),.0005)};
 const fit=skip=>{const a=take(skip);if(a.length<size||Math.abs(scale(a)/r.scale-1)>=1e-6)return null;
  const f=features(model,a,r.issued);return f&&infer(model,f.X,fund).embedding.every((v,j)=>Math.abs(v-r.embedding[j])<1e-6)?[f.inputs,f.gaps]:null};
 const all=fit([]);if(all)return all;
 const days=[];for(let j=i-1;j>=0&&j>i-size-1;j--)if(working(ss[j][0]))days.push(j);
 for(const j of days){const z=fit([j]);if(z)return z}
 const near=days.filter(j=>j>=i-LATE);
 for(let a=0;a<near.length;a++)for(let b=a+1;b<near.length;b++){const z=fit([near[a],near[b]]);if(z)return z}
 for(let a=0;a<near.length;a++)for(let b=a+1;b<near.length;b++)for(let c=b+1;c<near.length;c++){const z=fit([near[a],near[b],near[c]]);if(z)return z}
 return null
}
const seen=new Map();
function inputCheck(model,fund,series){
 const ss=closes(series),t=JSON.stringify(ss);let c=seen.get(fund);
 if(c?.t!==t)seen.set(fund,c={t,ix:new Map(ss.map((q,i)=>[q[0],i])),prints:new Map(),old:new Map()});
 const size=60+model.T,upto=(i,gaps)=>{const end=Date.parse(ss[i][0]),skip=new Set(gaps.map(k=>iso(end-k*DAY)));return ss.slice(Math.max(0,i+1-size-gaps.length),i+1).filter(q=>!skip.has(q[0])).slice(-size)};
 const print=r=>{const i=c.ix.get(r.origin);if(i===undefined)return '';const k=i+'|'+r.gaps;if(!c.prints.has(k))c.prints.set(k,inputPrint(upto(i,r.gaps)));return c.prints.get(k)};
 const same=r=>{
  if(r.inputs!==undefined)return r.inputs===print(r);
  return !!of(r)
 };
 // Huella y huecos de las entradas. En una emisión antigua, null mientras los VL actuales no expliquen su cálculo.
 const of=r=>{if(r.inputs!==undefined)return [r.inputs,r.gaps];
  const k=JSON.stringify([r.origin,r.issued,r.scale,r.embedding]);if(!c.old.has(k))c.old.set(k,legacy(model,fund,ss,c.ix.get(r.origin),r));return c.old.get(k)};
 return {same,of}
}
// Primera apertura con esta versión: cada emisión antigua guarda la huella y los huecos de sus entradas. Desde entonces se
// comprueba como las nuevas. Las que no coincidan se quedan sin ellos y se vuelven a mirar cuando cambie algún VL.
function stamp(store,base,x,checks){
 if(!x.archive)return x;const ledger={...x.ledger};let n=0;
 for(const [k,r] of Object.entries(x.good)){if(!owner(base,r)||r.inputs!==undefined)continue;const z=checks[r.fund].of(r);if(!z)continue;
  const {seal:_,...s}=r;s.inputs=z[0];s.gaps=z[1];s.days=targets(r.fund,r.origin);ledger[k]={...s,seal:seal(s)};n++}
 return n&&write(store,[[STORE,JSON.stringify(ledger)]])?read(store):x
}
// Resultados que cuentan: ninguno si después se corrigió o quitó un VL de entrada.
function results(r,ss,closed,N,check){const q=outcomes(r,ss,closed,N);return q.problem||check.same(r)?q:{rows:[],problem:'input'}}
// ---- Registro sellado
const validDays=a=>Array.isArray(a)&&a.length===15&&a.every((v,i)=>Number.isInteger(v)&&v>(i?a[i-1]:0)&&v<60);
const validGaps=a=>Array.isArray(a)&&a.length<=600&&a.every(v=>Number.isInteger(v)&&v>0&&v<999);
function validRecord(r,key){return isMap(r)&&typeof r.model==='string'&&[0,1,2,3].includes(r.fund)&&isDate(r.origin)&&isDate(r.issued)&&r.origin<r.issued&&valid(r.base)&&valid(r.scale)&&
 Number.isInteger(r.version)&&Array.isArray(r.embedding)&&r.embedding.length===36&&r.embedding.every(Number.isFinite)&&Array.isArray(r.points)&&r.points.length===15&&r.points.every(q=>Array.isArray(q)&&q.length===3&&q.every(valid))&&(r.inputs===undefined||/^[0-9a-f]{16}$/.test(r.inputs)&&validGaps(r.gaps))&&(r.days===undefined||validDays(r.days))&&(key===undefined||key===r.model+'|'+r.fund+'|'+r.origin)}
const emptyArchive=()=>({schema:1,e:{},m:{}});
// Emisión terminada: cambios logarítmicos en millonésimas (bajo, central, alto y central congelado de cada horizonte).
function compact(model,r,check){const u=v=>Math.round(1e6*Math.log(v/r.base)),z=frozen(model,r);
 const a=[r.issued,r.version,r.base,r.scale,r.points.flatMap((q,h)=>[...q.map(u),u(z[h])]),r.seal.slice(0,16),...check.of(r),r.days||targets(r.fund,r.origin)];return [...a,archiveSeal(r.model+'|'+r.fund+'|'+r.origin,a)]}
const archiveSeal=(key,a)=>sha(key+JSON.stringify(a.slice(0,9))).slice(0,24);
const validArchive=(key,a)=>Array.isArray(a)&&a.length===10&&/^[0-9a-f]{16}$/.test(a[6])&&validGaps(a[7])&&validDays(a[8])&&isDate(a[0])&&Number.isInteger(a[1])&&valid(a[2])&&valid(a[3])&&Array.isArray(a[4])&&a[4].length===60&&a[4].every(Number.isInteger)&&/^[^|]+\|[0-3]\|\d{4}-\d{2}-\d{2}$/.test(key)&&key.slice(-10)<a[0]&&a[9]===archiveSeal(key,a);
const expand=(key,a)=>{const [model,fund,origin]=key.split('|'),v=x=>a[2]*Math.exp(x/1e6);return {model,fund:+fund,origin,issued:a[0],version:a[1],base:a[2],scale:a[3],inputs:a[6],gaps:a[7],days:a[8],points:Array.from({length:15},(_,h)=>a[4].slice(4*h,4*h+3).map(v)),frozen:Array.from({length:15},(_,h)=>v(a[4][4*h+3])),archived:true}};
// Total de un mes. «d»: días de origen de las emisiones que ya suma, para no volver a sumarlas al importar una copia.
const validMonth=x=>isMap(x)&&['n','inside','net','frozen','flat','drift'].every(k=>Number.isFinite(x[k])&&x[k]>=0)&&x.inside<=x.n&&Array.isArray(x.d)&&x.d.every(v=>Number.isInteger(v)&&v>0&&v<32)&&new Set(x.d).size===x.d.length;
let cache={};
// Una huella ya comprobada no se recalcula mientras el contenido de esa emisión sea el mismo.
const checked=new Map(),once=(k,r,f)=>{const t=JSON.stringify(r);if(checked.get(k)===t)return true;const ok=f();if(ok)checked.set(k,t);else checked.delete(k);return ok};
// Lee y comprueba las huellas una sola vez por contenido. No modifica nada.
function read(store){
 const a=store.getItem(STORE)||'{}',b=store.getItem(ARCHIVE)||'';if(cache.a===a&&cache.b===b)return cache.x;
 const ledger=JSON.parse(a),archive=b?JSON.parse(b):null;if(!isMap(ledger)||archive&&(!isMap(archive.e)||!isMap(archive.m)))throw Error('Registro neuronal ilegible');
 const good={},old={},altered=[];
 for(const [k,r] of Object.entries(ledger)){if(validRecord(r,k)&&(!archive&&r.seal===undefined||once(k,r,()=>r.seal===seal(r))))good[k]=r;else altered.push(k)}
 for(const [k,r] of Object.entries(archive?.e||{})){if(!once('a'+k,r,()=>validArchive(k,r)))altered.push(k);else if(!ledger[k])old[k]=r}
 const x={ledger,archive,good,old,altered};cache={a,b,x};return x
}
function write(store,changes){
 const done=[];
 try{for(const [k,v] of changes){const before=store.getItem(k);done.push([k,before]);v===null?store.removeItem(k):store.setItem(k,v);if(store.getItem(k)!==v)throw Error()}return true}
 catch(_){for(const [k,v] of done.reverse())try{v===null?store.removeItem(k):store.setItem(k,v)}catch(e){}return false}
}
// Primera vez con esta versión: las emisiones ya registradas se conservan tal cual y solo se les añade la huella.
// Después, una emisión sin huella se considera alterada.
function sealAll(x,today){const ledger={};for(const [k,r] of Object.entries(x.ledger)){ledger[k]=r;if(x.good[k]&&!r.seal){const s={...r,sealed:today};ledger[k]={...s,seal:seal(s)}}}return ledger}
function prepare(store,today){
 const x=read(store);if(x.archive)return x;
 const ledger=sealAll(x,today),a=JSON.stringify(ledger);
 return write(store,[...(a==='{}'?[]:[[STORE,a]]),[ARCHIVE,JSON.stringify(emptyArchive())]])?read(store):x
}
function issue(store,model,f,today,now=Date.now()){
 if(!f||!Array.isArray(f.points)||f.origin>=today||!valid(f.base))return null;
 try{const x=prepare(store,today),key=model.name+'|'+f.fund+'|'+f.origin;
 if(x.ledger[key])return x.good[key]||null;
 if(x.archive?.e[key])return null;
 const record={model:model.name,version:model.version||0,fund:f.fund,origin:f.origin,issued:today,ts:now,base:f.base,scale:f.scale,days:targets(f.fund,f.origin),...(f.inputs?{inputs:f.inputs,gaps:f.gaps}:{}),embedding:f.embedding.map(v=>sig(v,8)),points:f.points.map(q=>q.map(v=>sig(v,9)))};record.seal=seal(record);
 return write(store,[[STORE,JSON.stringify({...x.ledger,[key]:record})]])?record:null}catch(_){return null}
}
const zero=()=>({n:0,inside:0,net:0,frozen:0,flat:0,drift:0});
function score(model,r,rows,out=zero()){
 const z=r.frozen||frozen(model,r),d=drift(r.fund,r.base,r.scale),e=(v,p)=>100*Math.abs(Math.log(v/p));
 for(const {h,v} of rows){const [lo,mid,hi]=r.points[h];out.n++;out.inside+=+(v>=lo&&v<=hi);out.net+=e(v,mid);out.frozen+=e(v,z[h]);out.flat+=e(v,r.base);out.drift+=e(v,d[h])}
 return out
}
// «model» es siempre el modelo original: de él salen los pesos congelados.
function summary(store,model,fund,series,today){
 const none={n:0,coverage:null,mae:null,frozen:null,baseline:null,drift:null,void:[],altered:0,missing:null,count:0};
 try{const x=read(store),ss=clean(series,today),closed=readClosed(store),t=zero(),check=inputCheck(model,fund,series);let missing=null,count=0;const bad=[];
 const all=[...Object.values(x.good),...Object.entries(x.old).map(([k,a])=>expand(k,a))].filter(r=>r.fund===fund&&r.model===model.name);
 for(const r of all){count++;
  const q=results(r,ss,closed,model.N,check);
  if(q.problem){bad.push({why:q.problem,origin:r.origin,issued:r.issued,base:r.base,now:q.now??null});continue}
  if(q.missing&&(!missing||q.missing<missing))missing=q.missing;
  score(model,r,q.rows,t)
 }
 for(const [k,m] of Object.entries(x.archive?.m||{}))if(k.startsWith(model.name+'|'+fund+'|')&&validMonth(m))for(const j in t)t[j]+=m[j];
 const g=v=>t.n?v/t.n:null;
 return {n:t.n,coverage:g(t.inside),mae:g(t.net),frozen:g(t.frozen),baseline:g(t.flat),drift:g(t.drift),void:bad,altered:x.altered.filter(k=>k.split('|')[1]===String(fund)).length,missing,count}
 }catch(_){return none}
}
// ---- Aprendizaje. El codificador no cambia; solo la salida, con emisiones registradas cuyo cierre ya se conoce.
// Cada resultado se identifica por emisión y fecha de cierre. Los últimos GRACE cierres se recalculan siempre desde
// un punto consolidado: añadir o corregir un VL rehace esos pasos en vez de sumarlos otra vez.
function validState(st,base){const w=base.weights,near=(v,b)=>Number.isFinite(v)&&Math.abs(v-b)<=.15+1e-9;
 return isMap(st)&&st.schema===2&&st.model===base.name&&Number.isInteger(st.version)&&st.version>=0&&Number.isInteger(st.samples)&&(st.date===null||isDate(st.date))&&(st.last===null||isDate(st.last))&&Array.isArray(st.delta)&&st.delta.length===base.N&&st.delta.every(Number.isFinite)&&Number.isFinite(st.lastDelta)&&isMap(st.vl)&&
 st.o?.length===w.o.length&&st.o.every((a,i)=>a?.length===w.ob.length&&a.every((v,j)=>near(v,w.o[i][j])))&&st.ob?.length===w.ob.length&&st.ob.every((v,j)=>near(v,w.ob[j]))&&st.seal===seal(st)}
function step(st,w,batch,N){
 const shape=w.o.length,dim=w.ob.length,go=Array.from({length:shape},()=>Array(dim).fill(0)),gb=Array(dim).fill(0),count=Array(N).fill(0);
 for(const e of batch){
  const j=3*e.h,u=e.r.embedding,raw=Array.from({length:3},(_,k)=>u.reduce((a,v,i)=>a+v*st.o[i][j+k],st.ob[j+k])),p=[raw[0]-sp(raw[1]),raw[0],raw[0]+sp(raw[2])];
  const q=[.1,.5,.9],dp=p.map((v,k)=>(e.y>v?-q[k]:1-q[k])/3),g=[sum3(dp),-dp[0]*sigmoid(raw[1]),dp[2]*sigmoid(raw[2])];
  for(let k=0;k<3;k++){gb[j+k]+=g[k];for(let i=0;i<shape;i++)go[i][j+k]+=u[i]*g[k]}
  count[e.h]++
 }
 st.delta=Array(N).fill(0);st.lastDelta=0;
 for(let j=0;j<dim;j++){const h=Math.floor(j/3);if(!count[h])continue;
  const b0=st.ob[j];st.ob[j]=clamp(b0-.001*(gb[j]/count[h]+.05*(b0-w.ob[j])),w.ob[j]-.15,w.ob[j]+.15);let change=Math.abs(st.ob[j]-b0);
  for(let i=0;i<shape;i++){const old=st.o[i][j];st.o[i][j]=clamp(old-.001*(go[i][j]/count[h]+.05*(old-w.o[i][j])),w.o[i][j]-.15,w.o[i][j]+.15);change+=Math.abs(st.o[i][j]-old)}
  st.delta[h]+=change;st.lastDelta+=change
 }
 st.version++;st.last=batch[0].date;st.samples+=batch.length
}
function learn(store,base,series,today){
 const w=base.weights,empty=()=>({schema:2,model:base.name,date:null,version:0,samples:0,last:null,delta:Array(base.N).fill(0),lastDelta:0,vl:{},o:w.o.map(a=>a.slice()),ob:w.ob.slice()});
 const adapted=(v,x)=>({...base,version:v.version,weights:{...w,o:v.o,ob:v.ob},learning:{version:v.version,last:v.last,samples:v.samples,delta:v.delta,lastDelta:v.lastDelta,ok:true,reset:false,late:[],...x}});
 let ck,reset=false,x;
 try{const t=store.getItem(LEARN);ck=t?JSON.parse(t):empty();
 // Lo aprendido por la red anterior no sirve para la actual, que empieza desde sus propios pesos. No es un fallo de huella.
 if(t&&base.previous&&ck?.model===base.previous.name)ck=empty();
 else if(t&&!validState(ck,base)){ck=empty();reset=true}}catch(_){ck=empty();reset=true}
 try{x=prepare(store,today)}catch(_){return adapted(ck,{ok:false,reset})}
 const ss=series.map(a=>clean(a,today)),maps=ss.map(a=>new Map(a)),closed=readClosed(store),days=[...new Set(ss.flatMap(a=>a.map(q=>q[0])))].sort(),cut=days.at(-1-GRACE)||null,checks=series.map((a,f)=>inputCheck(base,f,a));
 x=stamp(store,base,x,checks);
 const late=Object.entries(ck.vl).filter(([d,v])=>Array.isArray(v)&&v.some((z,i)=>z!=null&&maps[i]?.get(d)!==z)).map(q=>q[0]);
 const by=new Map(),res=new Map();
 for(const [key,r] of Object.entries(x.good)){
  if(r.model!==base.name)continue;const q=results(r,ss[r.fund],closed,base.N,checks[r.fund]);res.set(key,q);
  for(const {h,date,v} of q.rows){if(ck.date&&date<=ck.date)continue;
   const y=Math.log(v/r.base)/(r.scale*Math.sqrt(h+1));if(!Number.isFinite(y))continue;
   if(!by.has(date))by.set(date,[]);by.get(date).push({key,r,h,date,v,y:clamp(y,-8,8)})}
 }
 const st=clone(ck);let next=ck;
 const advance=cut&&Object.keys(x.good).length&&(!ck.date||cut>ck.date);
 const freeze=()=>{next=clone(st);next.date=cut;for(const d of Object.keys(next.vl).sort().slice(0,-60))delete next.vl[d]};
 let frozenYet=!advance;
 for(const date of [...by.keys()].sort()){
  if(!frozenYet&&date>cut){freeze();frozenYet=true}
  const batch=by.get(date).sort((a,b)=>a.key<b.key?-1:a.key>b.key?1:a.h-b.h);step(st,w,batch,base.N);
  if(!frozenYet){const v=[null,null,null,null];for(const e of batch)v[e.r.fund]=e.v;st.vl[date]=v}
 }
 if(!frozenYet)freeze();
 let ok=true;
 if(advance){const {seal:_,...n}=next;n.seal=seal(n);ok=tidy(store,base,x,n,res,ss,closed,checks)}
 return adapted(st,{ok,reset,late,fixed:advance&&ok?cut:ck.date})
}
// Archiva las emisiones terminadas y consolidadas. Todo o nada: si no cabe, se queda como estaba.
function tidy(store,base,x,state,res,ss,closed,checks){
 if(!x.archive)return write(store,[[LEARN,JSON.stringify(state)]]);
 const ledger={...x.ledger},a={schema:1,e:{...x.archive.e},m:{...x.archive.m}};let moved=0;
 for(const [k,r] of Object.entries(x.good)){
  if(r.model!==base.name)continue;const q=res.get(k),gone=(Date.parse(state.date)-Date.parse(r.origin))/DAY>=35;
  if(!(q?.done&&q.last<=state.date)&&!gone)continue;
  // Una emisión antigua cuyos VL no coinciden espera en el registro: si se restauran, vuelve a contar.
  if(!checks[r.fund].of(r))continue;
  if(!a.e[k])a.e[k]=compact(base,r,checks[r.fund]);delete ledger[k];moved++
 }
 const keys=Object.keys(a.e).filter(k=>once('a'+k,a.e[k],()=>validArchive(k,a.e[k]))).sort((p,q)=>p.slice(-10).localeCompare(q.slice(-10))||p.localeCompare(q));
 for(const k of keys.slice(0,Math.max(0,keys.length-MAX_ARCHIVE))){
  const r=expand(k,a.e[k]),id=r.model+'|'+r.fund+'|'+r.origin.slice(0,7),{d,...t}=validMonth(a.m[id])?a.m[id]:{...zero(),d:[]},q=results(r,ss[r.fund],closed,base.N,checks[r.fund]);
  score(base,r,q.rows,t);for(const j in t)t[j]=sig(t[j],10);a.m[id]={...t,d:[...new Set([...d,+k.slice(-2)])].sort((p,q)=>p-q)};delete a.e[k];moved++
 }
 return write(store,[[LEARN,JSON.stringify(state)],...(moved?[[ARCHIVE,JSON.stringify(a)],[STORE,JSON.stringify(ledger)]]:[])])
}
// ---- Copia de seguridad
const BACKUP='xp-neural-copia/1';
// Si aún no se han podido guardar las huellas (almacenamiento lleno), la copia las lleva igualmente.
function backup(store,today=iso(Date.now())){
 try{const x=read(store),t=store.getItem(LEARN);return {formato:BACKUP,emisiones:x.archive?x.ledger:sealAll(x,today),archivo:x.archive||emptyArchive(),aprendizaje:t?JSON.parse(t):null,sin_vl:readClosed(store)}}catch(_){return null}
}
// Une una copia con lo que hay en el dispositivo. Nunca borra emisiones; si las dos tienen la misma, vale la emitida antes.
// Lo que no lleva una huella válida se rechaza de una en una. Lo que ya está sumado en un total por mes no se añade otra vez.
function restore(store,base,c,today){
 const r={added:0,rejected:0,learning:false,ok:true};if(c==null)return null;
 if(!isMap(c)||c.formato!==BACKUP||!isMap(c.emisiones)||!isMap(c.archivo?.e)||!isMap(c.archivo?.m)||c.archivo.schema!==1)return {...r,ok:false};
 try{
  const x=prepare(store,today),ledger={...x.ledger},a=clone(x.archive||emptyArchive()),has=k=>Object.hasOwn(ledger,k)||Object.hasOwn(a.e,k),months=new Set([...Object.keys(ledger),...Object.keys(a.e)].map(k=>k.slice(0,-3)).concat(Object.keys(a.m)));
  const summed=k=>{const m=a.m[k.slice(0,-3)];return validMonth(m)&&m.d.includes(+k.slice(-2))};
  for(const [k,q] of Object.entries(c.emisiones)){
   if(k==='__proto__'||!validRecord(q,k)||!owner(base,q)||q.issued>today||q.seal!==seal(q)){r.rejected++;continue}
   if(summed(k)||Object.hasOwn(a.e,k)||x.good[k]&&x.good[k].ts<=q.ts)continue;ledger[k]=q;r.added++
  }
  for(const [k,q] of Object.entries(c.archivo.e)){
   if(!validArchive(k,q)||!owner(base,{model:k.split('|')[0]})||q[0]>today){r.rejected++;continue}
   if(!has(k)&&!summed(k)){a.e[k]=q;r.added++}
  }
  for(const [k,q] of Object.entries(c.archivo.m)){if(!/^[^|]+\|[0-3]\|\d{4}-\d{2}$/.test(k)||!owner(base,{model:k.split('|')[0]})||!validMonth(q)){r.rejected++;continue}if(!months.has(k)){a.m[k]=q;r.added++}}
  const changes=[];
  // Los pesos de dos dispositivos no se pueden sumar: solo se toma el aprendizaje de la copia si aquí aún no hay nada consolidado.
  let mine=null;try{mine=JSON.parse(store.getItem(LEARN)||'null')}catch(_){}
  if(validState(c.aprendizaje,base)&&c.aprendizaje.version>0&&(!mine||!validState(mine,base)||!mine.version)){changes.push([LEARN,JSON.stringify(c.aprendizaje)]);r.learning=true}
  const days=readClosed(store);for(const f of [0,1,2,3])if(Array.isArray(c.sin_vl?.[f]))days[f]=[...new Set([...(days[f]||[]),...c.sin_vl[f].filter(isDate)])].sort();
  changes.push([ARCHIVE,JSON.stringify(a)],[STORE,JSON.stringify(ledger)]);if(Object.keys(days).length)changes.push([CLOSED,JSON.stringify(days)]);
  if(!write(store,changes))return {...r,added:0,learning:false,ok:false};
 }catch(_){return {...r,added:0,learning:false,ok:false}}
 return r
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),sum3=a=>a[0]+a[1]+a[2];
const REPLAY_START='2026-12-07', REPLAY_CUTOFF='2026-12-29', REPLAY_H=1;
function daily(model,store,fund,series,today){
 const ss=clean(series,today),closed=readClosed(store),live=new Map(),check=inputCheck(model,fund,series);
 try{const x=read(store);
  for(const r of [...Object.values(x.good),...Object.entries(x.old).map(([k,a])=>({...expand(k,a),ts:0}))]){
   if(!owner(model,r)||r.fund!==fund||r.issued<REPLAY_CUTOFF)continue;
   for(const {h,date} of results(r,ss,closed,model.N,check).rows){const b=live.get(date);if(!b||r.origin>b.r.origin||r.origin===b.r.origin&&r.model===model.name)live.set(date,{r,h})}
  }}catch(_){}
 return ss.flatMap(([date,actual],i)=>{
  if(date<REPLAY_START)return [];
  const row=(q,h,f,d,kind)=>({date,actual,pred:q?.[1]??null,lo:q?.[0]??null,hi:q?.[2]??null,h:q?h+1:null,frozen:f??null,drift:d??null,kind});
  if(date<REPLAY_CUTOFF){
   // Reconstrucción a +2 cierres, el mismo horizonte que tiene normalmente la primera emisión puntuable:
   // se emite el cierre anterior al objetivo y solo conoce los VL previos a ese día.
   // La red ya ha visto los VL hasta «until»: para esos días no hay predicción que enseñar.
   const f=i>REPLAY_H&&!(date<=model.until)?forecast(model,ss.slice(0,i-REPLAY_H),fund,ss[i-1][0]):null,q=f?.points[REPLAY_H];
   return [row(q,REPLAY_H,q?.[1],f&&drift(fund,f.base,f.scale)[REPLAY_H],'replay')]
  }
  const b=live.get(date);if(!b)return [row(null,0,null,null,'live')];
  return [row(b.r.points[b.h],b.h,(b.r.frozen||frozen(owner(model,b.r),b.r))[b.h],drift(fund,b.r.base,b.r.scale)[b.h],'live')]
 });
}
// Predicciones a cinco sesiones, una por día desde el 07/12/2026. Hasta el 28/12 son reconstrucciones con la red actual, sin aprendizaje diario, y
// los VL anteriores a ese día: no se guardan. Desde el 29/12 solo aparecen las emisiones registradas, tal como se emitieron.
function sessions(model,store,fund,series,today){
 const ss=clean(series,today),closed=readClosed(store),check=inputCheck(model,fund,series),out=[];
 const view=(r,kind,q)=>{const real=new Map(q.rows.map(z=>[z.h,z])),ix=ss.findIndex(z=>z[0]===r.origin);
  // Cierres hasta el día de la emisión: se dibujan para no cortar la línea real, pero no se comparan.
  if(!q.problem)for(let h=0;h<model.N;h++){const z=ss[ix+h+1];if(!z||z[0]>r.issued||q.missing&&z[0]>=q.missing)break;real.set(h,{date:z[0],v:z[1]})}
  return {kind,id:r.issued+r.origin+(r.model||''),previous:!!r.model&&r.model!==model.name,issued:r.issued,origin:r.origin,base:r.base,version:r.version,void:q.problem||null,missing:q.missing||null,
  path:targetDates(r).slice(0,(nextFive(r).at(-1)?.h??-1)+1).map((date,h)=>{const z=real.get(h);return {h:h+1,date:z?.date||date,expected:date,future:(z?.date||date)>r.issued,lo:r.points[h][0],mid:r.points[h][1],hi:r.points[h][2],real:z?.v??null}})}};
 for(let t=Date.parse(REPLAY_START);t<Date.parse(REPLAY_CUTOFF);t+=DAY){const day=iso(t);if(day>=today||noClose(fund,day,closed))continue;
  const f=forecast(model,ss.filter(q=>q[0]<day),fund,day);if(!f)continue;const r={...f,issued:day,version:0};out.push(view(r,'replay',outcomes(r,ss,closed,model.N)))}
 try{const x=read(store);for(const r of [...Object.values(x.good),...Object.entries(x.old).map(([k,a])=>expand(k,a))])if(owner(model,r)&&r.fund===fund&&r.issued>=REPLAY_CUTOFF)out.push(view(r,'live',results(r,ss,closed,model.N,check)))}catch(_){}
 return out.sort((a,b)=>a.issued.localeCompare(b.issued)||a.origin.localeCompare(b.origin))
}
return {sessions,targets,features,infer,forecast,issue,summary,daily,learn,frozen,drift,outcomes,noClose,setClosed,readClosed,backup,restore,seal,STORE,ARCHIVE,LEARN,CLOSED,GRACE,MAX_ARCHIVE,DRIFT};
});
