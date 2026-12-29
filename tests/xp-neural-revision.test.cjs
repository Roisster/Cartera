// Una prueba por cada fallo de la revisión independiente del PR 69 (29/12/2026; Maestro, pp. 303 y 304). Series inventadas.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const X=require('../xp-neural.js'),{cargar,cartera}=require('./app-simulada.cjs');
const g={window:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','xp-neural-model.js'),'utf8'),g);const M=JSON.parse(JSON.stringify(g.window.XPNeuralModel));
const almacen=(v={})=>({v:{...v},getItem(k){return this.v[k]??null},setItem(k,x){this.v[k]=String(x)},removeItem(k){delete this.v[k]}});
const copiar=x=>JSON.parse(JSON.stringify(x));
const dias=(a,n)=>{const r=[];for(let t=Date.parse(a);r.length<n;t+=864e5)if(![0,6].includes(new Date(t).getUTCDay()))r.push(new Date(t).toISOString().slice(0,10));return r};
const serie=D=>[10,20,400,98].map((v,j)=>D.map((d,i)=>[d,v*Math.exp(.0003*i+.012*Math.sin(i*(1.1+j/7)+j))]));
const D=dias('2028-06-01',500),S=serie(D);
const hasta=(hoy,s=S)=>s.map(a=>a.filter(q=>q[0]<hoy)),cambia=(f,d,k,s=S)=>s.map((a,i)=>i===f?a.map(q=>q[0]===d?[d,q[1]*k]:q):a);
const emite=(st,m,s,hoy,fondos=[0,1,2,3])=>fondos.map(i=>X.issue(st,m,X.forecast(m,hasta(hoy,s)[i],i,hoy),hoy,Date.parse(hoy)));
const dia=(st,hoy,s=S)=>{const m=X.learn(st,M,hasta(hoy,s),hoy);emite(st,m,s,hoy);return m};
const libro=st=>JSON.parse(st.getItem(X.STORE)||'{}'),archivo=st=>JSON.parse(st.getItem(X.ARCHIVE)),pesos=m=>JSON.stringify([m.weights.o,m.weights.ob]);
const resumen=(st,hoy,s=S)=>[0,1,2,3].map(f=>X.summary(st,M,f,hasta(hoy,s)[f],hoy));
const datosApp=()=>{const dd=dias('2026-08-03',106).filter(d=>d<'2026-12-29');return cartera({vl:Object.fromEntries(dd.map((d,i)=>[d,[10,20,400,98].map((v,j)=>v*Math.exp(.0003*i+.005*Math.sin(i+j)))]))})};

test('fallo 1 · Small-Cap y Global Bond publican el Lunes de Pascua, el 1 de mayo y el 26 de diciembre: si falta ese VL, se avisa',()=>{
 for(const f of [2,3])for(const d of ['2025-04-21','2025-05-01','2025-12-26','2026-04-06','2026-05-01','2027-03-29'])assert.equal(X.noClose(f,d,{}),false,f+' '+d);
 // Sus festivos comunes y los de World y Emergentes no cambian.
 for(const f of [0,1,2,3])for(const d of ['2025-04-18','2025-12-25','2026-01-01','2026-04-03'])assert.equal(X.noClose(f,d,{}),true,f+' '+d);
 for(const f of [0,1])for(const d of ['2025-04-21','2025-05-01','2025-12-26','2026-04-06','2026-05-01'])assert.equal(X.noClose(f,d,{}),true,f+' '+d);
 const E=dias('2025-10-01',160).filter(d=>!['2025-12-25','2026-01-01','2026-04-03'].includes(d)),s=serie(E),falta='2026-04-06',hoy='2026-04-16',sin=s.map(a=>a.filter(q=>q[0]!==falta));
 for(const f of [2,3]){const st=almacen();emite(st,M,s,'2026-04-02',[f]);
  const r=X.summary(st,M,f,hasta(hoy,sin)[f],hoy);assert.equal(r.missing,falta);assert.equal(r.n,0);assert.equal(X.learn(st,M,hasta(hoy,sin),hoy).learning.samples,0);
  // Con el VL añadido, el del 07/04 es el tercer cierre desde el origen (01/04), no el segundo.
  const filas=X.outcomes(Object.values(libro(st))[0],hasta(hoy,s)[f],{}).rows;assert.equal(filas.find(q=>q.date==='2026-04-07').h+1,3);assert.equal(X.summary(st,M,f,hasta(hoy,s)[f],hoy).missing,null);
  // Si ese año no publicó, se confirma con el botón y todo sigue.
  assert.ok(X.setClosed(st,f,falta));assert.equal(X.summary(st,M,f,hasta(hoy,sin)[f],hoy).missing,null)}
});
test('fallo 2 · solo se rechaza la emisión sin huella, no toda la copia',()=>{
 const a=almacen();for(let i=150;i<185;i++)dia(a,D[i+1]);const c=copiar(X.backup(a)),k=Object.keys(c.emisiones)[0],n=Object.keys(c.emisiones).length;delete c.emisiones[k].seal;
 const b=almacen(),r=X.restore(b,M,c,D[186]);assert.equal(r.ok,true);assert.equal(r.rejected,1);assert.equal(Object.keys(libro(b)).length,n-1);assert.ok(!libro(b)[k]);
 // Emisiones de la versión anterior en un móvil sin espacio para guardar las huellas: la copia sale con ellas.
 const viejo=almacen();emite(viejo,M,S,D[151]);const L=libro(viejo);for(const q of Object.values(L)){delete q.seal;delete q.inputs;delete q.gaps}viejo.v={[X.STORE]:JSON.stringify(L)};viejo.setItem=()=>{throw Error('QuotaExceededError')};
 const z=almacen(),q=X.restore(z,M,copiar(X.backup(viejo,D[151])),D[151]);assert.deepEqual([q.added,q.rejected],[4,0]);
});
test('fallo 2 · la app no llama copia de seguridad a un archivo con pronósticos rechazados',async()=>{
 const datos=datosApp(),a=await cargar({datos,hoy:'2026-12-29T17:00:00Z'});await a.completa();a.t('renderNeuralPage()');const x=copiar(a.t('exportar()')),y=copiar(x);delete Object.values(y.neural.emisiones)[0].seal;
 const importa=async z=>{const b=await cargar({datos,hoy:'2026-12-29T18:00:00Z'});await b.completa();await b.importa(z);return {texto:b.$('dMsg').textContent,marca:b.g.localStorage.getItem('motorPatrimonial.copia94'),n:+/Neural añadidos: (\d+)/.exec(b.$('dMsg').textContent)?.[1],datos:b.datos()}};
 const bien=await importa(x),mal=await importa(y);
 assert.match(bien.texto,/ya es tu copia de seguridad/);assert.ok(bien.marca);assert.equal(bien.n,4);
 assert.doesNotMatch(mal.texto,/ya es tu copia de seguridad/);assert.match(mal.texto,/rechazados por no llevar una huella válida: 1\./);assert.equal(mal.marca,null);assert.equal(mal.n,3);
 assert.deepEqual(mal.datos,bien.datos);
});
test('fallo 3 · importar una copia antigua no vuelve a sumar lo que ya está en los totales por mes',()=>{
 const st=almacen();let vieja,media;for(let i=100;i<400;i++){dia(st,D[i+1]);if(i===130)vieja=copiar(X.backup(st));if(i===330)media=copiar(X.backup(st))}
 const hoy=D[401],cuenta=()=>resumen(st,hoy).map(q=>[q.count,q.n,q.mae]),antes=cuenta(),guardado=JSON.stringify(st.v);assert.ok(Object.keys(archivo(st).m).length>0);
 for(const c of [vieja,vieja,media]){const r=X.restore(st,M,c,hoy);assert.equal(r.rejected,0);assert.equal(r.added,0);assert.deepEqual(cuenta(),antes)}
 assert.equal(JSON.stringify(st.v),guardado);
 // Tampoco después de seguir usando la app, y sin perder una emisión que aquí no estaba en ningún total.
 dia(st,D[402]);const n=resumen(st,D[402]).map(q=>q.n);X.restore(st,M,vieja,D[402]);assert.deepEqual(resumen(st,D[402]).map(q=>q.n),n);
 const A=archivo(st),mes=Object.keys(A.m)[0],dd=A.m[mes].d[0];A.m[mes].d.shift();st.v[X.ARCHIVE]=JSON.stringify(A);X.restore(st,M,vieja,D[402]);const clave=mes+'-'+String(dd).padStart(2,'0');assert.ok(archivo(st).e[clave]||libro(st)[clave]);
 // En un móvil nuevo llegan los totales y el detalle, una sola vez.
 const c=copiar(X.backup(st)),otro=almacen();X.restore(otro,M,c,D[402]);X.restore(otro,M,vieja,D[402]);assert.deepEqual(resumen(otro,D[402]).map(q=>q.n),resumen(st,D[402]).map(q=>q.n));
});
test('fallo 4 · si se corrige un VL que sirvió de entrada, la emisión se conserva, avisa y no puntúa ni enseña',()=>{
 const i=150,hoy=D[i+8],malo=cambia(0,D[i],1.1),st=almacen();emite(st,M,malo,D[i+2],[0]);const guardada=st.v[X.STORE]; // origen D[i+1], con el VL anterior un 10 % mal
 assert.equal(resumen(st,hoy,malo)[0].n,5);
 const z=resumen(st,hoy)[0];assert.equal(z.n,0);assert.equal(z.void.length,1);assert.equal(z.void[0].why,'input');assert.equal(X.learn(st,M,hasta(hoy),hoy).learning.samples,0);assert.equal(st.v[X.STORE],guardada);
 // Lo ya enseñado en los últimos 20 cierres se rehace como si esa emisión no existiera.
 const t=almacen();for(let k=0;k<6;k++)emite(t,M,k?S:malo,D[i+2+k],[0]);X.learn(t,M,hasta(hoy,malo),hoy);const L=libro(t),u=almacen(t.v);delete L[M.name+'|0|'+D[i+1]];u.v[X.STORE]=JSON.stringify(L);
 assert.equal(pesos(X.learn(t,M,hasta(hoy),hoy)),pesos(X.learn(u,M,hasta(hoy),hoy)));
 // Un VL fuera de los 84 cierres de entrada, o de otro fondo, no anula nada; el primero de los 84, sí.
 const w=almacen();emite(w,M,S,D[i+1],[0]);assert.equal(resumen(w,hoy,cambia(0,D[i-84],1.1))[0].n,6);assert.equal(resumen(w,hoy,cambia(1,D[i],1.1))[0].n,6);assert.equal(resumen(w,hoy,cambia(0,D[i-83],1.1))[0].n,0);
 // Añadir un VL olvidado no es corregirlo: la emisión sigue contando. Si además se corrige otro, se anula.
 const o=almacen(),olvido=S.map((a,j)=>j?a:a.filter(q=>q[0]!==D[i-5]));emite(o,M,olvido,D[i+1],[0]);assert.equal(resumen(o,hoy,olvido)[0].n,6);assert.equal(resumen(o,hoy)[0].n,6);assert.equal(resumen(o,hoy,cambia(0,D[i-2],1.1))[0].n,0);
 // También en emisiones de la versión anterior, que no guardaron la huella de sus entradas.
 const v=almacen(),q=X.forecast(M,hasta(D[i+2],malo)[0],0,D[i+2]);v.v[X.STORE]=JSON.stringify({[M.name+'|0|'+q.origin]:{model:M.name,version:0,fund:0,origin:q.origin,issued:D[i+2],ts:7,base:q.base,scale:q.scale,embedding:q.embedding,points:q.points}});
 assert.equal(resumen(v,hoy,malo)[0].n,5);assert.equal(resumen(v,hoy)[0].n,0);assert.equal(resumen(v,hoy)[0].void.length,1);
 // Y en las ya archivadas.
 const a=almacen();for(let k=100;k<150;k++)dia(a,D[k+1]);const clave=M.name+'|0|'+D[101],corregida=cambia(0,D[99],1.1);assert.ok(archivo(a).e[clave]);assert.equal(resumen(a,D[150])[0].void.length,0);
 assert.ok(resumen(a,D[150],corregida)[0].void.some(x=>x.origin===D[101]&&x.why==='input'));
});
test('fallo 4 · la pestaña Neural avisa de las emisiones anuladas por un VL de entrada corregido',async()=>{
 const datos=datosApp(),a=await cargar({datos,hoy:'2026-12-29T17:00:00Z'});await a.completa();a.t('renderNeuralPage()');const x=copiar(a.t('exportar()'));
 const otros=copiar(datos);otros.vl['2026-12-10'].vl[0]*=1.05;const b=await cargar({datos:otros,hoy:'2026-12-29T17:30:00Z'});await b.completa();b.g.localStorage.setItem(X.STORE,JSON.stringify(x.neural.emisiones));b.g.localStorage.setItem(X.ARCHIVE,JSON.stringify(x.neural.archivo));b.t('renderNeuralPage()');
 assert.doesNotMatch(a.$('xpNeuralPage').innerHTML,/anulada/);assert.match(b.$('xpNeuralPage').innerHTML,/Emisión del 29\/12 anulada: después cambió algún VL con el que se calculó/);
});
