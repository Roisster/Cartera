// XP-REC · caída adicional. Series inventadas.
const assert=require('node:assert/strict'),{test}=require('node:test');
const X=require('./rec-caida.js'),R=require('./recuperacion.js');
const dia=i=>{let t=Date.parse('2026-12-07');for(;i>0;){t+=864e5;if(![0,6].includes(new Date(t).getUTCDay()))i--}return new Date(t).toISOString().slice(0,10)};
const serie=V=>V.map((value,i)=>({f:dia(i),value})),cerca=(a,b,e=1e-9)=>assert(Math.abs(a-b)<e,a+' frente a '+b);
const zigzag=(n,r)=>serie(Array.from({length:n+1},(_,i)=>100*Math.exp(i%2?r:0)));
test('sin 12 variaciones no estima, pero sí detecta la caída',()=>{
 const c=X.estimar(serie([100,99,94.9]));assert.equal(c.detectada,true);assert.equal(c.cierres,2);assert.deepEqual(c.horizontes,[]);
 assert.equal(X.estimar(serie([100,95.1])).detectada,false);assert.equal(X.estimar(serie([100,95])).detectada,true);
 assert.equal(X.estimar([]),null);assert.equal(X.estimar(serie([100,0])),null);
});
test('la volatilidad propia sustituye a la de partida y manda en la estimación',()=>{
 const suave=X.estimar(zigzag(200,.002)),brusca=X.estimar(zigzag(200,.02));
 cerca(suave.volAnual,.2*Math.sqrt(261),.001);assert(suave.pesoPropio>.99999);
 for(const i of [0,1]){assert(brusca.horizontes[i].mediana>5*suave.horizontes[i].mediana);assert(brusca.horizontes[i].p90>brusca.horizontes[i].mediana)}
 cerca(suave.horizontes[1].mediana,100*(1-Math.exp(-.46724*.002*Math.sqrt(63))),1e-4);
});
test('la caída desde el máximo suma lo ya caído',()=>{
 const c=X.estimar(serie([...Array.from({length:20},()=>100),90])),h=c.horizontes[0];
 cerca(h.medianaDesdeMax,100*(1-.9*(1-h.mediana/100)));assert(c.detectada);
});
test('los aciertos solo cuentan plazos cumplidos y no usan cierres posteriores',()=>{
 const V=Array.from({length:12+21},()=>100);assert.equal(X.estimar(serie(V)).horizontes[0].comprobado.n,0);
 const plana=X.estimar(serie([...V,100])).horizontes[0].comprobado;assert.deepEqual(plana,{n:1,superaP50:0,superaP90:0});
 const hundida=X.estimar(serie([...V,50])).horizontes[0].comprobado;assert.deepEqual(hundida,{n:1,superaP50:1,superaP90:1});
});
test('la pantalla la rotula como no validada y calla si la serie está bloqueada',async()=>{
 const {cargar,cartera}=require('./tests/app-simulada.cjs');
 const a=await cargar({datos:cartera({vl:{'2026-12-18':[10,10,10,10]}})});await a.carga('XP-REC visual experimental');const v=a.g.XpRecVisual;
 const filas=zigzag(30,.01).map(p=>({f:p.f,W:p.value,B:100})),s=v.evaluate(filas,R,filas.at(-1).f),c=v.caida(s);
 assert.match(c.texto,/no validada/);assert.match(c.cells,/No detectada/);assert.match(c.cells,/3 meses/);
 assert.equal(v.caida(v.evaluate(filas,R,'2027-12-31')),null);
});
test('un hueco reparte la variación entre sus días y no cuenta como un solo día',()=>{
 const lunes=[{f:'2027-01-04',value:100},{f:'2027-01-05',value:104}],hueco=[{f:'2027-01-04',value:100},{f:'2027-01-11',value:104}];
 const a=X.varianzas(lunes).at(-1),b=X.varianzas(hueco).at(-1);assert(a>b,'el mismo salto en cinco días es menos volatilidad diaria');
 assert.equal(X.indice('2027-01-11')-X.indice('2027-01-08'),1,'de viernes a lunes hay un día laborable');
});
test('un plazo con demasiados días sin cierre queda sin puntuar',()=>{
 const s=serie(Array.from({length:40},()=>100));assert.equal(X.ventana(s,0,1,21).length,21);
 assert.equal(X.ventana(s.filter((_,i)=>i<3||i>9),0,1,21),null,'faltan siete de 21 días');assert.equal(X.ventana(s.slice(0,15),0,1,21),null,'aún no ha terminado');
});
