// Red 02, entrenada con todo el histórico hasta el 07/12/2026 (Maestro, p. 310). Los VL desde el 23/12/2026 son inventados.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const X=require('../xp-neural.js'),{cargar,cartera}=require('./app-simulada.cjs');
const g={window:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','xp-neural-model.js'),'utf8'),g);const M=JSON.parse(JSON.stringify(g.window.XPNeuralModel)),A=M.previous;
const F=[0,1,2,3],copiar=x=>JSON.parse(JSON.stringify(x)),almacen=(v={})=>({v:{...v},getItem(k){return this.v[k]??null},setItem(k,x){this.v[k]=String(x)},removeItem(k){delete this.v[k]}});
const dias=(f,a,n)=>{const r=[];for(let t=Date.parse(a);r.length<n;t+=864e5){const d=new Date(t).toISOString().slice(0,10);if(!X.noClose(f,d,{}))r.push(d)}return r};
const S=F.map(f=>dias(f,'2026-06-01',220).map((d,i)=>[d,[12,13,430,98][f]*Math.exp(.0003*i+.008*Math.sin(i*(1.1+f/7)+f))])),hasta=(h,s=S)=>s.map(p=>p.filter(q=>q[0]<h));
const libro=st=>JSON.parse(st.getItem(X.STORE)||'{}');
// Emisión tal como la guardaba la app publicada, con la red 01: sin huellas, huecos ni fechas.
const publicada=(s,f,hoy)=>{const q=X.forecast(A,s.filter(q=>q[0]<hoy),f,hoy);return [A.name+'|'+f+'|'+q.origin,{model:A.name,version:0,fund:f,origin:q.origin,issued:hoy,ts:Date.parse(hoy),base:q.base,scale:q.scale,embedding:q.embedding,points:q.points}]};
const abre=(st,hoy,s=S)=>{const h=hasta(hoy,s),m=X.learn(st,M,h,hoy);F.forEach(f=>X.issue(st,m,X.forecast(m,h[f],f,hoy),hoy,Date.parse(hoy)));return m};

test('la red 02 declara hasta dónde se entrenó y lleva la 01 completa solo para leer sus emisiones',()=>{
 assert.equal(M.name,'XP-NEURAL-TFT-02');assert.equal(M.until,'2026-12-07');assert.equal(A.name,'XP-NEURAL-TFT-01');
 for(const m of [M,A])for(const f of F)assert.ok(X.forecast(m,hasta('2027-01-12')[f],f,'2027-01-12').points.every(q=>q[0]<=q[1]&&q[1]<=q[2]));
 assert.notDeepEqual(M.weights,A.weights);
});
test('las emisiones de la red anterior se conservan, se ven y se comparan, pero no enseñan a la nueva',()=>{
 const hoy='2027-01-12',st=almacen({[X.STORE]:JSON.stringify(Object.fromEntries(F.map(f=>publicada(S[f],f,hoy))))}),antes=libro(st),m=abre(st,'2027-01-13');
 for(const [k,r] of Object.entries(antes)){const {seal,sealed,inputs,gaps,days,...igual}=libro(st)[k];assert.deepEqual(igual,copiar(r));assert.match(inputs,/^[0-9a-f]{16}$/)}
 assert.equal(m.learning.reset,false);const fin='2027-01-29',n=X.learn(st,M,hasta(fin),fin);
 for(const f of F){
  const v=X.sessions(M,st,f,hasta(fin)[f],fin).filter(e=>e.kind==='live');assert.deepEqual(v.map(e=>e.previous),[true,false]);assert.ok(v.every(e=>!e.void&&!e.missing));assert.equal(new Set(v.map(e=>e.id)).size,2);
  assert.ok(v[0].path.filter(p=>p.future).every(p=>p.real>0));assert.equal(X.summary(st,M,f,hasta(fin)[f],fin).count,1);
 }
 // Sin las emisiones de la 01, el aprendizaje de la 02 es el mismo.
 const solo=almacen();abre(solo,'2027-01-13');assert.deepEqual(X.learn(solo,M,hasta(fin),fin).weights.o,n.weights.o);assert.ok(n.learning.samples>0);
 // Un VL olvidado, añadido después, tampoco anula una emisión de la red anterior; corregir uno sí.
 const d=S[0].at(S[0].findIndex(q=>q[0]>='2027-01-11')-3)[0],sin=S.map(p=>p.filter(q=>q[0]!==d)),t=almacen({[X.STORE]:JSON.stringify(Object.fromEntries([publicada(sin[0],0,hoy)]))});abre(t,'2027-01-13');
 const e=s=>X.sessions(M,t,0,hasta(fin,s)[0],fin).find(z=>z.previous);assert.equal(e(S).void,null);assert.equal(e(S.map(p=>p.map(q=>q[0]===d?q:q[0]==='2027-01-05'?[q[0],q[1]*1.01]:q))).void,'input');
});
test('lo aprendido por la red anterior no pasa a la nueva ni sale como fallo de huella',()=>{
 const st=almacen(),x={schema:2,model:A.name,date:null,version:3,samples:9,last:'2027-01-08',delta:Array(15).fill(0),lastDelta:0,vl:{},o:A.weights.o,ob:A.weights.ob};x.seal=X.seal(x);st.setItem(X.LEARN,JSON.stringify(x));
 const m=X.learn(st,M,hasta('2027-01-12'),'2027-01-12');assert.equal(m.learning.reset,false);assert.equal(m.version,0);assert.deepEqual(m.weights.o,M.weights.o);
 st.setItem(X.LEARN,JSON.stringify({...x,model:M.name}));assert.equal(X.learn(st,M,hasta('2027-01-12'),'2027-01-12').learning.reset,true);
});
test('la copia de seguridad lleva las emisiones de las dos redes',()=>{
 const st=almacen({[X.STORE]:JSON.stringify(Object.fromEntries(F.map(f=>publicada(S[f],f,'2027-01-12'))))});abre(st,'2027-01-13');const c=X.backup(st,'2027-01-13'),b=almacen(),r=X.restore(b,M,copiar(c),'2027-01-13');
 assert.deepEqual([r.ok,r.added,r.rejected],[true,8,0]);assert.deepEqual(libro(b),libro(st));
 const otro=copiar(c);for(const k of Object.keys(otro.emisiones))if(k.startsWith(A.name)){const q=otro.emisiones[k];delete otro.emisiones[k];q.model='OTRA';q.seal=X.seal(q);otro.emisiones['OTRA'+k.slice(A.name.length)]=q}
 assert.equal(X.restore(almacen(),M,otro,'2027-01-13').rejected,4);
});
test('en la gráfica diaria no se enseña como predicción un VL que la red ya vio al entrenarse',()=>{
 for(const f of F){const r=X.daily(M,almacen(),f,hasta('2026-12-29')[f],'2026-12-29');assert.equal(r[0].date,'2026-12-07');assert.equal(r[0].pred,null);assert.ok(r.slice(1).every(q=>q.pred>0&&q.kind==='replay'))}
});
test('la app completa convive con las emisiones de la red publicada',async()=>{
 const vl=Object.fromEntries(S[3].filter(q=>q[0]>='2026-08-03'&&q[0]<'2027-01-13').map(([d])=>[d,F.map(f=>new Map(S[f]).get(d)??[12,13,430,98][f])])),a0=await cargar({datos:cartera({vl}),hoy:'2027-01-13T17:00:00Z'});await a0.completa();
 const serie=copiar(a0.t('neuralPageInputs()')).series,st=Object.fromEntries(F.map(f=>publicada(serie[f],f,'2027-01-12'))),a=await cargar({datos:cartera({vl}),hoy:'2027-01-13T17:00:00Z',almacen:{[X.STORE]:JSON.stringify(st)}});await a.completa();
 const h=a.$('xpNeuralPage').innerHTML;assert.match(h,/<br>red 01/);assert.match(h,/Emisión real del 13\/01 · red 02 · v0/);assert.doesNotMatch(h,/no coincide con su huella|anulada/);assert.equal(Object.keys(JSON.parse(a.g.localStorage.getItem(X.STORE))).length,8);
});
