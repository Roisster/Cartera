// Una prueba por cada error de la auditoría XP-NEURAL-01 del 29/12/2026 (Maestro, p. 302). Series inventadas.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const X=require('../xp-neural.js'),{cargar,cartera,registra}=require('./app-simulada.cjs');
const g={window:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','xp-neural-model.js'),'utf8'),g);const M=JSON.parse(JSON.stringify(g.window.XPNeuralModel));
const almacen=(v={})=>({v:{...v},getItem(k){return this.v[k]??null},setItem(k,x){this.v[k]=String(x)},removeItem(k){delete this.v[k]}});
const dias=(a,n)=>{const r=[];for(let t=Date.parse(a);r.length<n;t+=864e5){const d=new Date(t).toISOString().slice(0,10);if(![0,6].includes(new Date(t).getUTCDay()))r.push(d)}return r};
const D=dias('2028-06-01',500),S=[10,20,400,98].map((v,j)=>D.map((d,i)=>[d,v*Math.exp(.0003*i+.012*Math.sin(i*(1.1+j/7)+j))]));
const hasta=(today,s=S)=>s.map(a=>a.filter(q=>q[0]<today)),sin=(f,d)=>S.map((a,i)=>i===f?a.filter(q=>q[0]!==d):a);
const emite=(st,m,s,today,fondos=[0,1,2,3])=>fondos.map(i=>X.issue(st,m,X.forecast(m,hasta(today,s)[i],i,today),today,Date.parse(today)));
const libro=st=>JSON.parse(st.getItem(X.STORE)||'{}'),pesos=m=>JSON.stringify([m.weights.o,m.weights.ob]);
const dia=(st,today,s=S)=>{const m=X.learn(st,M,hasta(today,s),today);emite(st,m,s,today);return m};

test('1 · un cierre se identifica por su fecha: rellenar un VL ausente no lo enseña dos veces',()=>{
 const st=almacen(),i=150;emite(st,M,S,D[i+1],[0]);const falta=D[i+3],hoy=D[i+8];
 const hueco=X.learn(st,M,hasta(hoy,sin(0,falta)),hoy);
 // Solo +2 (el día anterior al hueco); los posteriores esperan.
 assert.equal(hueco.learning.samples,1);assert.equal(hueco.learning.last,D[i+2]);
 assert.equal(X.summary(st,M,0,sin(0,falta)[0],hoy).missing,falta);
 const relleno=X.learn(st,M,hasta(hoy),hoy),limpio=almacen({[X.STORE]:st.v[X.STORE],[X.ARCHIVE]:st.v[X.ARCHIVE]});
 assert.equal(relleno.learning.samples,6);assert.equal(pesos(relleno),pesos(X.learn(limpio,M,hasta(hoy),hoy)));
 const r=Object.values(libro(st))[0],filas=X.outcomes(r,hasta(hoy)[0],{}).rows;
 assert.deepEqual(filas.map(q=>[q.h,q.date]),[1,2,3,4,5,6].map(h=>[h,D[i+1+h]]));
 // Repetir no vuelve a aprender.
 assert.equal(pesos(X.learn(st,M,hasta(hoy),hoy)),pesos(relleno));
});
test('1 · tampoco se repite si el VL se añade cuando el aprendizaje ya es definitivo',()=>{
 const st=almacen(),i=150,falta=D[i+3];emite(st,M,S,D[i+1],[0]);
 const hoy=D[i+45],a=X.learn(st,M,hasta(hoy,sin(0,falta)),hoy);assert.equal(a.learning.samples,1);
 const b=X.learn(st,M,hasta(hoy),hoy);assert.equal(b.learning.samples,1);assert.equal(pesos(a),pesos(b));
});
test('1 · un festivo conocido o confirmado no detiene el aprendizaje',()=>{
 assert.ok(X.noClose(0,'2026-11-26',{}));assert.ok(!X.noClose(3,'2026-11-26',{}));assert.ok(X.noClose(1,'2026-12-25',{}));assert.ok(!X.noClose(1,'2026-02-17',{}));
 const st=almacen(),i=150,falta=D[i+3],s=sin(1,falta),hoy=D[i+6];emite(st,M,S,D[i+1],[1]);
 assert.equal(X.summary(st,M,1,s[1],hoy).n,1);assert.ok(X.setClosed(st,1,falta));
 const r=X.summary(st,M,1,s[1],hoy);assert.equal(r.n,3);assert.equal(r.missing,null);
 X.setClosed(st,1,falta,false);assert.equal(X.summary(st,M,1,s[1],hoy).n,1);
});
test('2 · el registro tiene un tamaño máximo y conserva lo emitido',()=>{
 const st=almacen(),tam=[];let total=0,muestra;
 for(let i=100;i<499;i++){dia(st,D[i+1]);total+=4;if(i===101)muestra=Object.entries(libro(st))[0];tam.push(Object.values(st.v).reduce((a,v)=>a+v.length,0))}
 const A=JSON.parse(st.v[X.ARCHIVE]),L=libro(st);
 assert.equal(Object.keys(A.e).length,X.MAX_ARCHIVE);assert.ok(Object.keys(L).length<200);
 assert.ok(Math.max(...tam)<1e6,'máximo '+Math.max(...tam));assert.ok(tam.at(-1)-tam.at(-60)<2e4,'crece '+(tam.at(-1)-tam.at(-60)));
 // Nada se pierde de la cuenta: detalle, activas y totales por mes suman todos los resultados.
 const hoy=D[499],n=X.summary(st,M,3,hasta(hoy)[3],hoy).n;let espera=0;for(let i=100;i<499;i++)espera+=Math.max(0,Math.min(15,498-i)-1);
 // En lunes a viernes +1 coincide con la emisión; el viernes se emite el lunes: también.
 assert.equal(n,espera);assert.ok(total>1500);assert.ok(Object.keys(A.m).length>0);
 const [k,r]=muestra;assert.ok(!L[k]);assert.ok(A.e[k]||A.m[k.slice(0,-3)]);assert.equal(r.points.length,15);
});
test('2 · si no queda espacio, el registro se queda como estaba y no se corrompe',()=>{
 const st=almacen();for(let i=100;i<112;i++)dia(st,D[i+1]);const antes=JSON.stringify(st.v);
 st.setItem=()=>{throw Error('QuotaExceededError')};const m=X.learn(st,M,hasta(D[150]),D[150]);
 assert.equal(m.learning.ok,false);assert.equal(X.issue(st,m,X.forecast(m,hasta(D[150])[0],0,D[150]),D[150]),null);assert.equal(JSON.stringify(st.v),antes);
});
test('3 · +1 no puntúa ni enseña en día laborable, y reconstruido y emitido se comparan al mismo horizonte',()=>{
 const st=almacen(),i=150,hoy=D[i+4];emite(st,M,S,D[i+1],[0]);
 const f=X.outcomes(Object.values(libro(st))[0],hasta(hoy)[0],{}).rows;assert.deepEqual(f.map(q=>q.h),[1,2]);assert.ok(f.every(q=>q.date>D[i+1]));
 const E=dias('2026-07-01',150),s=E.map((d,j)=>[d,10*Math.exp(.0003*j+.01*Math.sin(j))]),en=E.indexOf('2026-12-29'),t2=almacen();
 for(let j=en-1;j<en+3;j++){const t=E[j+1];X.issue(t2,M,X.forecast(M,s.filter(q=>q[0]<t),0,t),t,j)}
 const filas=X.daily(M,t2,0,s,E[en+5]);assert.ok(filas.some(q=>q.kind==='replay')&&filas.some(q=>q.kind==='live'&&q.h));
 for(const q of filas)if(q.h&&q.date<=E[en+4])assert.equal(q.h,2,q.date+' '+q.kind);
 const r=filas.find(q=>q.date==='2026-12-15'),k=E.indexOf('2026-12-15');assert.equal(r.pred,X.forecast(M,s.slice(0,k-1),0,E[k-1]).points[1][1]);
});
test('4 · corregir un VL avisa, conserva la emisión y rehace lo aprendido',()=>{
 const st=almacen(),i=150,hoy=D[i+6];emite(st,M,S,D[i+1],[0]);const guardada=st.v[X.STORE];
 const origen=S.map((a,j)=>j?a:a.map(q=>q[0]===D[i]?[q[0],q[1]*1.0001]:q)),z=X.summary(st,M,0,hasta(hoy,origen)[0],hoy);
 assert.equal(z.n,0);assert.equal(z.void.length,1);assert.equal(z.void[0].origin,D[i]);assert.ok(z.void[0].now>z.void[0].base);assert.equal(st.v[X.STORE],guardada);
 const malo=S.map((a,j)=>j?a:a.map(q=>q[0]===D[i+3]?[q[0],q[1]*10]:q)),bien=X.learn(almacen(st.v),M,hasta(hoy),hoy);
 assert.notEqual(pesos(X.learn(st,M,hasta(hoy,malo),hoy)),pesos(bien));assert.equal(pesos(X.learn(st,M,hasta(hoy),hoy)),pesos(bien));
 // Pasado el plazo ya no se rehace, pero se avisa.
 const t=almacen(st.v),tarde=D[i+45];X.learn(t,M,hasta(tarde),tarde);assert.deepEqual(X.learn(t,M,hasta(tarde,malo),tarde).learning.late,[D[i+3]]);
});
test('5 · emisiones, archivo y aprendizaje viajan en la copia de seguridad',()=>{
 const st=almacen();let m;for(let i=100;i<150;i++)m=dia(st,D[i+1]);X.setClosed(st,1,'2028-10-10');
 const c=JSON.parse(JSON.stringify(X.backup(st))),hoy=D[150],otro=almacen(),r=X.restore(otro,M,c,hoy);
 assert.ok(r.ok&&r.learning);assert.equal(r.rejected,0);assert.deepEqual(X.backup(otro),c);
 assert.equal(pesos(X.learn(otro,M,hasta(hoy),hoy)),pesos(X.learn(st,M,hasta(hoy),hoy)));
 // Unir otra vez no duplica; lo alterado se rechaza y lo local no se borra.
 assert.equal(X.restore(otro,M,c,hoy).added,0);const k=Object.keys(c.emisiones)[0];c.emisiones[k].points[3][1]*=1.01;const vacio=almacen();assert.equal(X.restore(vacio,M,c,hoy).rejected,1);assert.ok(!libro(vacio)[k]);
 const lleno=almacen(st.v);X.restore(lleno,M,{formato:'xp-neural-copia/1',emisiones:{},archivo:{schema:1,e:{},m:{}},aprendizaje:null,sin_vl:{}},hoy);assert.deepEqual(libro(lleno),libro(st));
 assert.equal(X.restore(lleno,M,{formato:'otro'},hoy).ok,false);assert.equal(X.restore(lleno,M,undefined,hoy),null);
});
test('5 · la app exporta e importa los pronósticos sin mezclarlos con la cartera',async()=>{
 const dd=dias('2026-08-03',106).filter(d=>d<'2026-12-29'),vl=Object.fromEntries(dd.map((d,i)=>[d,[10,20,400,98].map((v,j)=>v*Math.exp(.0003*i+.005*Math.sin(i+j)))]));
 const datos=cartera({vl}),a=await cargar({datos,hoy:'2026-12-29T17:00:00Z'});await a.completa();a.t('renderNeuralPage()');const x=JSON.parse(JSON.stringify(a.t('exportar()')));
 assert.equal(Object.keys(x.neural.emisiones).length,4);
 const b=await cargar({datos,hoy:'2026-12-29T18:00:00Z'});await b.completa();await b.importa(x);
 assert.deepEqual(JSON.parse(b.g.localStorage.getItem(X.STORE)),x.neural.emisiones);assert.deepEqual(b.datos(),a.datos());
});
test('6 · la evaluación 2025–26 no se llama validación y enseña intervalo, congelada y subida típica',async()=>{
 const dd=dias('2026-08-03',106).filter(d=>d<'2026-12-29'),vl=Object.fromEntries(dd.map((d,i)=>[d,[10,20,400,98].map((v,j)=>v*Math.exp(.0003*i+.005*Math.sin(i+j)))]));
 const a=await cargar({datos:cartera({vl}),hoy:'2026-12-29T17:00:00Z'});await a.completa();a.t('renderNeuralPage()');const h=a.$('xpNeuralPage').innerHTML;
 assert.doesNotMatch(h,/Validación · 2025/);assert.match(h,/Evaluación por avance · 2025–26/);assert.match(h,/entrenado con todo el histórico hasta el 07\/12\/2026, así que no se puede medir con ese periodo/);assert.match(h,/no mejora la predicción/);
 assert.match(h,/intervalo del 95 % de −0,17 a \+0,03: no demuestra diferencia/);assert.match(h,/−0,09 a \+0,15: no demuestra diferencia/);
 for(const t of ['Red que aprende','Red congelada','Subida típica 2004–14','Sin cambio'])assert.ok(h.includes(t),t);
 // En v0 la congelada es la propia red; la subida típica sale solo de los datos fijos 2004–2014.
 const f=X.forecast(M,hasta(D[151])[0],0,D[151]);X.frozen(M,f).forEach((v,k)=>assert.ok(Math.abs(v/f.points[k][1]-1)<1e-12));
 X.drift(0,f.base,f.scale).forEach((v,k)=>assert.ok(Math.abs(Math.log(v/f.base)/f.scale/Math.sqrt(k+1)-X.DRIFT[0][k])<1e-9));
});
test('7 · una emisión modificada a mano se detecta, no puntúa y no enseña',()=>{
 const i=150,hoy=D[i+6],cambios=[r=>{r.points=r.points.map(()=>[9,10,11])},r=>{r.version=9},r=>{r.issued=D[i-1]},r=>{delete r.seal},r=>{r.ts++}];
 for(const c of cambios){const st=almacen();emite(st,M,S,D[i+1],[0]);assert.equal(X.summary(st,M,0,hasta(hoy)[0],hoy).altered,0);
  const L=libro(st);c(Object.values(L)[0]);st.v[X.STORE]=JSON.stringify(L);const z=X.summary(st,M,0,hasta(hoy)[0],hoy);assert.equal(z.altered,1);assert.equal(z.n,0);
  assert.equal(X.learn(st,M,hasta(hoy),hoy).learning.samples,0);assert.equal(Object.keys(libro(st)).length,1)}
 const st=almacen();for(let k=100;k<150;k++)dia(st,D[k+1]);const A=JSON.parse(st.v[X.ARCHIVE]);Object.values(A.e)[0][4][5]+=9;st.v[X.ARCHIVE]=JSON.stringify(A);
 assert.equal([0,1,2,3].reduce((n,f)=>n+X.summary(st,M,f,hasta(D[150])[f],D[150]).altered,0),1);
 const E=JSON.parse(st.v[X.LEARN]);E.o[0][0]+=.01;st.v[X.LEARN]=JSON.stringify(E);assert.equal(X.learn(st,M,hasta(D[150]),D[150]).learning.reset,true);
});
test('8 y 9 · leyenda con el color de cada línea, textos de 11 px o más y zonas táctiles amplias',async()=>{
 const css=fs.readFileSync(path.join(__dirname,'..','xp-neural.css'),'utf8'),ui=fs.readFileSync(path.join(__dirname,'..','xp-neural-ui.js'),'utf8');
 assert.doesNotMatch(css,/xn-legend span:nth-child/);for(const [,n] of css.matchAll(/font-size:(?:clamp\()?(\d+)px/g))assert.ok(+n>=11,n+' px');
 const dd=dias('2026-08-03',106).filter(d=>d<'2026-12-29'),vl=Object.fromEntries(dd.map((d,i)=>[d,[10,20,400,98].map((v,j)=>v*Math.exp(.0003*i+.005*Math.sin(i+j)))]));
 const a=await cargar({datos:cartera({vl}),hoy:'2026-12-29T17:00:00Z'});await a.completa();a.t('renderNeuralPage()');const h=a.$('xpNeuralPage').innerHTML;
 const color=t=>new RegExp('stroke="var\\((--xn-\\w+)\\)"[^>]*/></svg>'+t).exec(h)?.[1];
 assert.equal(color('Real'),'--xn-ink');assert.equal(color('Emitido'),'--xn-gold');assert.match(ui,/r\.kind==='live',r=>r\.pred\)\+'" fill="none" stroke="var\(--xn-gold\)"/);
 const p=[...h.matchAll(/class="xn-hit" cx="([\d.]+)" cy="([\d.]+)" r="(\d+)"/g)].map(q=>q.slice(1).map(Number));assert.equal(p.length,37);
 for(let i=0;i<p.length;i++)for(let j=0;j<i;j++)if(p[i][0]===p[j][0]&&p[i][0]>300)assert.ok(Math.abs(p[i][1]-p[j][1])>=26);
 assert.ok(p.every(q=>q[2]>=12));
});
test('las emisiones ya registradas por la versión anterior se conservan sin cambios y solo ganan la huella, los huecos de sus entradas y sus fechas previstas',()=>{
 const st=almacen(),i=150,viejas={};for(const f of [0,1,2,3]){const q=X.forecast(M,hasta(D[i+1])[f],f,D[i+1]);viejas[M.name+'|'+f+'|'+q.origin]={model:M.name,version:0,fund:f,origin:q.origin,issued:D[i+1],ts:7,base:q.base,scale:q.scale,embedding:q.embedding,points:q.points}}
 st.v[X.STORE]=JSON.stringify(viejas);st.v['xpneural01.learning.v1']='{"anterior":true}';const m=X.learn(st,M,hasta(D[i+5]),D[i+5]);
 for(const [k,r] of Object.entries(libro(st))){const {seal,sealed,inputs,gaps,days,...x}=r,q=X.forecast(M,hasta(D[i+1])[r.fund],r.fund,D[i+1]);assert.deepEqual(x,viejas[k]);assert.deepEqual([inputs,gaps,days],[q.inputs,q.gaps,X.targets(r.fund,r.origin)]);assert.equal(sealed,D[i+5]);assert.equal(seal,X.seal(r))}
 assert.equal(Object.keys(libro(st)).length,4);assert.equal(m.learning.samples,12);assert.equal(st.v['xpneural01.learning.v1'],'{"anterior":true}');
});
test('S70/VIX, órdenes, traspasos y datos personales son iguales con y sin XP-NEURAL',async()=>{
 const dd=dias('2026-08-03',106).filter(d=>d<'2026-12-29'),vl=Object.fromEntries(dd.map((d,i)=>[d,[10,20,400,98].map((v,j)=>v*Math.exp(.0003*i+.005*Math.sin(i+j)))]));
 const corre=async activo=>{const a=await cargar({datos:cartera({vl}),hoy:'2026-12-29T17:00:00Z'});await a.completa();if(!activo){a.g.XPNeuralUI=null;for(const k of [X.STORE,X.ARCHIVE,X.LEARN])a.g.localStorage.removeItem(k)}
  const antes=JSON.stringify(a.datos());a.t('render()');assert.equal(JSON.stringify(a.datos()),antes);
  await registra(a,1000,100.3);a.t('render()');await a.espera();assert.ok(a.datos().s70meses['2027-01'],'hay un plan con órdenes');
  const claves=Object.keys(a.datos()).length,x=JSON.parse(JSON.stringify(a.t('exportar()')));assert.equal(x.neural?Object.keys(x.neural.emisiones).length>0:false,activo);
  delete x.neural;delete x.exportado;return JSON.stringify([claves,x,a.datos()],(k,v)=>['_mod','ts','creado'].includes(k)?0:k==='predicciones_xprec'&&v?v.map(({emitida,huella,previa,...q})=>q):typeof v==='string'&&/^\d{4}-\d\d-\d\dT[\d:.]+Z$/.test(v)?'hora':v)};
 assert.ok(await corre(true)===await corre(false),'cambia algo ajeno a XP-NEURAL');
});
