// Fallos 1, 2 y 3 de la segunda revisión del PR 69 (29/12/2026; Maestro, pp. 305 y 306). Los VL desde el 23/12/2026 son inventados.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const X=require('../xp-neural.js'),{cargar,cartera}=require('./app-simulada.cjs');
const g={window:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','xp-neural-model.js'),'utf8'),g);const M=JSON.parse(JSON.stringify(g.window.XPNeuralModel));
const F=[0,1,2,3],CLAVES=[X.STORE,X.ARCHIVE,X.LEARN,X.CLOSED],copiar=x=>JSON.parse(JSON.stringify(x));
const almacen=(v={})=>({v:{...v},getItem(k){return this.v[k]??null},setItem(k,x){this.v[k]=String(x)},removeItem(k){delete this.v[k]}});
const libro=st=>JSON.parse(st.getItem(X.STORE)||'{}'),archivo=st=>JSON.parse(st.getItem(X.ARCHIVE)||'{"e":{}}').e,pesos=m=>JSON.stringify([m.weights.o,m.weights.ob]);
const dias=(a,b)=>{const r=[];for(let t=Date.parse(a);t<=Date.parse(b);t+=864e5){const d=new Date(t).toISOString().slice(0,10);if(!F.every(f=>X.noClose(f,d,{})))r.push(d)}return r};
// Una emisión como la guardaba la versión publicada: sin huellas ni huecos.
const antigua=(s,f,hoy)=>{const q=X.forecast(M,s.filter(q=>q[0]<hoy),f,hoy);return [M.name+'|'+f+'|'+q.origin,{model:M.name,version:0,fund:f,origin:q.origin,issued:hoy,ts:Date.parse(hoy),base:q.base,scale:q.scale,embedding:q.embedding,points:q.points}]};
const resumen=(st,s,hoy)=>F.map(f=>{const q=X.summary(st,M,f,s[f].filter(q=>q[0]<hoy),hoy);return {emisiones:q.count,resultados:q.n,anuladas:q.void.length,alteradas:q.altered,falta:q.missing,error:q.mae}});

// ---- La app completa, abierta a diario. El titular solo ha anotado VL desde el 07/12; lo anterior viene en la app.
let incluido;
const D=dias('2026-12-23','2027-02-05'),NUEVOS=[.0006,.0008,.0005,.0001];
const historico=async()=>incluido??=await(async()=>{const a=await cargar({datos:cartera(),hoy:'2026-12-23T17:00:00Z'});await a.completa();return copiar(a.g.XPCierres105([[],[],[],[]],'2026-12-23'))})();
async function mercado(){
 const h=await historico(),s=h.map((p,f)=>p.concat(D.filter(d=>!X.noClose(f,d,{})).map(d=>{const i=D.indexOf(d);return [d,+(p.at(-1)[1]*Math.exp(NUEVOS[f]*i+[.006,.009,.008,.001][f]*Math.sin(i*1.3+f))).toFixed(4)]})));
 const m=s.map(p=>new Map(p)),vl={};for(const d of [...new Set(s.flatMap(p=>p.map(q=>q[0])))].filter(d=>d>='2026-12-07').sort())vl[d]={fecha:d,vl:m.map(x=>x.get(d)??null),propios:F.filter(f=>m[f].has(d)),otros:{},ts:1};
 return {s,vl}
}
const abre=async(vl,hoy,guardado={})=>{const datos=cartera();datos.vl=Object.fromEntries(Object.entries(vl).filter(([d])=>d<hoy));const a=await cargar({datos,hoy:hoy+'T17:00:00Z',almacen:guardado});return a};
const claves=a=>Object.fromEntries(CLAVES.filter(k=>a.g.localStorage.getItem(k)!==null).map(k=>[k,a.g.localStorage.getItem(k)]));

test('fallo 1 · Neural no calcula, aprende ni archiva hasta tener el histórico de la app y los VL anotados',async()=>{
 const {vl}=await mercado(),a=await abre(vl,'2026-12-30');
 // El código principal ya ha pintado la cartera varias veces, pero el histórico incluido todavía no ha llegado.
 assert.equal(a.g.XPCierres105,undefined);a.t('render()');await a.espera();assert.deepEqual(claves(a),{});assert.match(a.$('xpNeuralPage').innerHTML,/Falta cargar el histórico/);
 await a.completa();assert.equal(Object.keys(JSON.parse(claves(a)[X.STORE])).length,4);assert.match(a.$('xpNeuralPage').innerHTML,/Cerebro/);
 // Con el histórico, pero antes de leer los VL del titular, tampoco.
 const b=await abre(vl,'2026-12-30');await b.completa();for(const k of CLAVES)b.g.localStorage.removeItem(k);b.t('vlLeidos=false');b.t('renderNeuralPage()');assert.deepEqual(claves(b),{});
 b.t('vlLeidos=true');b.t('renderNeuralPage()');assert.equal(Object.keys(JSON.parse(claves(b)[X.STORE])).length,4);
});
test('fallos 1 y 2 · abrir la app completa cada día durante más de 20 cierres da lo mismo que calcular siempre con todo el histórico',async()=>{
 const {s,vl}=await mercado(),hoyes=D.filter(d=>d>='2026-12-29'),olvidado='2026-12-28',control=almacen();let guardado={},cierres=0;
 for(const [n,hoy] of hoyes.entries()){
  const hay=s.map(p=>p.filter(q=>q[0]<hoy));
  if(n<3){ // Los tres primeros días, con la versión publicada. El 30 y el 31 falta un VL que se anota después.
   const con=n?hay.map(p=>p.filter(q=>q[0]!==olvidado)):hay,L=JSON.parse(guardado[X.STORE]||'{}');for(const f of F){const [k,r]=antigua(con[f],f,hoy);L[k]??=r}
   guardado={[X.STORE]:JSON.stringify(L)};control.v={...guardado};continue}
  const a=await abre(vl,hoy,guardado);await a.completa();guardado=claves(a);cierres++;
  const m=X.learn(control,M,hay,hoy);hay.forEach((p,f)=>X.issue(control,m,X.forecast(m,p,f,hoy),hoy,Date.parse(hoy)));
  const st=almacen(guardado),r=resumen(st,s,hoy);
  assert.deepEqual(r,resumen(control,s,hoy),hoy);assert.ok(r.every(q=>!q.anuladas&&!q.alteradas&&!q.falta),hoy+' '+JSON.stringify(r));
  if(n===3){const viejas=Object.values(libro(st)).filter(q=>q.issued<hoy);assert.equal(viejas.length,12);assert.ok(viejas.every(q=>/^[0-9a-f]{16}$/.test(q.inputs)&&Array.isArray(q.gaps)))}
  const p=JSON.parse(guardado[X.LEARN]||'null'),c=JSON.parse(control.v[X.LEARN]||'null');assert.equal(p?.samples,c?.samples,hoy);assert.deepEqual([p?.o,p?.ob],[c?.o,c?.ob],hoy);
  assert.deepEqual(Object.keys(archivo(st)),Object.keys(archivo(control)),hoy);
 }
 const st=almacen(guardado),ck=JSON.parse(guardado[X.LEARN]);assert.ok(cierres>20,cierres+' cierres');assert.ok(ck.samples>0,'consolidados '+ck.samples);
 // Las doce emisiones de la versión publicada siguen contando, también las que se hicieron sin el VL olvidado.
 const viejas=[...Object.keys(libro(st)),...Object.keys(archivo(st))].filter(k=>k.slice(-10)<'2026-12-31');assert.ok(viejas.length>=12);
});
test('fallo 2 · en la primera apertura cada emisión antigua guarda su huella y sus huecos, y un VL olvidado no la anula',async()=>{
 const {s}=await mercado(),E=s[0].map(q=>q[0]),i=E.indexOf('2027-01-08'),hoy=E[i+1],fin='2027-01-29';
 for(const faltan of [[],[E[i-1]],[E[i-1],E[i-2]],[E[i-1],E[i-4],E[i-9]],[E[i-40]]])for(const f of F)for(const antes of [true,false]){
  // «antes»: el VL se añade antes de abrir la versión nueva; si no, después.
  const [k,r]=antigua(s[f].filter(q=>!faltan.includes(q[0])),f,hoy),st=almacen({[X.STORE]:JSON.stringify({[k]:r})}),sin=s.map(p=>p.filter(q=>!faltan.includes(q[0])));
  X.learn(st,M,(antes?s:sin).map(p=>p.filter(q=>q[0]<fin)),fin);const q=libro(st)[k],caso=[f,antes,...faltan].join(' ');
  assert.match(q.inputs,/^[0-9a-f]{16}$/,caso);for(const d of faltan)assert.ok(q.gaps.includes((Date.parse(r.origin)-Date.parse(d))/864e5),caso);assert.equal(q.seal,X.seal(q));
  const {seal,sealed,inputs,gaps,days,...igual}=q;assert.deepEqual(igual,copiar(r));
  const z=resumen(st,s,fin)[f];assert.equal(z.anuladas,0,caso);assert.ok(z.resultados>5,caso);
  // Corregir de verdad otro VL de entrada sí la anula, y restaurarlo la recupera.
  const mal=s.map((p,j)=>j===f?p.map(q=>q[0]===E[i-6]?[q[0],q[1]*1.001]:q):p);assert.equal(resumen(st,mal,fin)[f].anuladas,1,caso);assert.equal(resumen(st,s,fin)[f].resultados,z.resultados);
 }
});
test('fallo 2 · si además de añadir un VL se corrigió otro, la emisión antigua se anula, y vuelve si se restaura',async()=>{
 const {s}=await mercado(),E=s[0].map(q=>q[0]),i=E.indexOf('2027-01-08'),hoy=E[i+1],fin='2027-01-29',corte=p=>p.filter(q=>q[0]<fin);
 const mal=s.map(p=>p.map(q=>q[0]===E[i-3]?[q[0],q[1]*1.001]:q)),st=almacen({[X.STORE]:JSON.stringify(Object.fromEntries(F.map(f=>antigua(s[f].filter(q=>q[0]!==E[i-1]),f,hoy))))});
 assert.equal(X.learn(st,M,mal.map(corte),fin).learning.samples,0);assert.ok(resumen(st,mal,fin).every(q=>q.anuladas===1&&q.resultados===0));assert.ok(Object.values(libro(st)).every(q=>q.inputs===undefined));
 assert.ok(X.learn(st,M,s.map(corte),fin).learning.samples>0);assert.ok(resumen(st,s,fin).every(q=>q.anuladas===0&&q.resultados>5));assert.ok(Object.values(libro(st)).every(q=>q.inputs));
});
test('fallo 3 · una emisión antigua terminada mientras había un VL mal se recupera al restaurarlo',async()=>{
 const s=(await historico()).map(p=>p.slice(-260)),corte=(p,hoy)=>p.map(a=>a.filter(q=>q[0]<hoy)),mal=s.map(p=>p.map(q=>q[0]==='2026-08-18'?[q[0],q[1]*1.01]:q));
 const nueva=()=>almacen({[X.STORE]:JSON.stringify(Object.fromEntries(F.map(f=>antigua(s[f],f,'2026-08-20'))))}),fin='2026-12-22';
 const bien=nueva();for(const h of ['2026-08-21','2026-11-05','2026-12-01'])X.learn(bien,M,corte(s,h),h);const espera=resumen(bien,s,fin);assert.ok(espera.every(q=>q.resultados>10&&!q.anuladas));assert.equal(Object.keys(archivo(bien)).length,4);
 // Mal desde la primera apertura, y mal solo después de ella.
 for(const primera of [mal,s]){const st=nueva();X.learn(st,M,corte(primera,'2026-08-21'),'2026-08-21');X.learn(st,M,corte(mal,'2026-11-05'),'2026-11-05');
  assert.ok(resumen(st,mal,fin).every(q=>q.anuladas===1&&q.resultados===0));X.learn(st,M,corte(s,'2026-12-01'),'2026-12-01');assert.deepEqual(resumen(st,s,fin),espera);
  X.learn(st,M,corte(s,fin),fin);assert.equal(Object.keys(archivo(st)).length,4);assert.deepEqual(resumen(st,s,fin),espera)}
});
