// XP-REC por fondo. Series inventadas.
const assert=require('node:assert/strict'),{test}=require('node:test'),crypto=require('node:crypto');
const X=require('./rec-fondos.js'),W='IE000ZYRH0Q7';
const dia=i=>{let t=Date.parse('2026-12-07');for(;i>0;){t+=864e5;if(![0,6].includes(new Date(t).getUTCDay()))i--}return new Date(t).toISOString().slice(0,10)};
const serie=V=>V.map((value,i)=>({f:dia(i),value})),onda=(n,r=.01)=>serie(Array.from({length:n+1},(_,i)=>10*Math.exp(i%2?r:0)));
const caja=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)}};
test('la huella es SHA-256',()=>{for(const t of ['','abc','ñ€'.repeat(40),'x'.repeat(119)])assert.equal(X.sha256(t),crypto.createHash('sha256').update(t).digest('hex'))});
test('sin 12 variaciones seguidas, o con un ISIN desconocido, no estima',()=>{
 assert.deepEqual(X.estimar(W,onda(11),9).horizontes,[]);assert.equal(X.estimar('XX',onda(30),9),null);
 const c=onda(40),h=[...c.slice(0,20),...c.slice(32)];const e=X.estimar(W,h,9);assert.equal(e.variaciones,8,'tras un hueco largo se vuelve a contar');assert.deepEqual(e.horizontes,[]);
});
test('la probabilidad de bajar del precio medio crece con el plazo y con la cercanía',()=>{
 const p=pm=>X.estimar(W,onda(30),pm).horizontes.map(h=>h.bajaPm),cerca=p(9.8),lejos=p(9);
 assert(cerca[0]<cerca[1]&&cerca[1]<cerca[2]);cerca.forEach((x,i)=>assert(x>lejos[i]&&x<1&&lejos[i]>=0));
 assert.equal(p(12)[1],null,'si ya está por debajo no hay probabilidad que dar');assert.equal(X.estimar(W,onda(30),null).horizontes[1].bajaPm,null);
});
test('recuperación: solo tras una caída del 5 % y un rebote suficiente',()=>{
 assert.equal(X.estimar(W,onda(30),9).posibleRecuperacion,false);
 const c=X.estimar(W,serie([...Array(20).fill(10),9.8,9.6,9.4,9.2]),9);assert.equal(c.detectada,true);assert.equal(c.posibleRecuperacion,false);
 const r=X.estimar(W,serie([...Array(20).fill(10),9.8,9.6,9.4,9.2,...Array(20).fill(9.2),9.4,9.6,9.8]),9);assert.equal(r.fMin,dia(23));assert.equal(r.posibleRecuperacion,true);
 assert(r.horizontes[1].sinMinimoNuevo>c.horizontes[1].sinMinimoNuevo);
});
test('el registro no se reescribe, y una alteración se detecta y lo detiene',()=>{
 const st=caja(),c=onda(30),e=X.estimar(W,c,9.8),t=e.f+'T20:00:00.000Z';
 assert.equal(X.registrar(st,[e],t).length,1);const uno=st.getItem(X.KEY);
 const corregido=X.estimar(W,[...c.slice(0,-1),{f:e.f,value:8}],9.8);X.registrar(st,[corregido],t);assert.equal(st.getItem(X.KEY),uno,'corregir el VL no cambia lo emitido');
 X.registrar(st,[X.estimar(W,onda(31),9.8)],dia(31)+'T20:00:00.000Z');const L=X.leer(st);assert.equal(L.length,2);assert.equal(L[1].previa,L[0].huella);
 for(const daña of [x=>{x[0].pm=1},x=>{x.shift()},x=>{x[1].previa='0'}]){const z=JSON.parse(JSON.stringify(L));daña(z);assert.equal(X.integro(z),false)}
 L[0].vl=1;st.setItem(X.KEY,JSON.stringify(L));assert.equal(X.registrar(st,[X.estimar(W,onda(32),9.8)],t),null);assert.equal(JSON.parse(st.getItem(X.KEY)).length,2);
});
test('solo puntúan plazos cumplidos, desde el VL al que se puede comprar y emitidos a tiempo',()=>{
 const c=onda(30,.002),pm=9.9,f=c.at(-1).f,guarda=ahora=>{const s=caja();X.registrar(s,[X.estimar(W,c,pm)],ahora);return X.leer(s)};
 const sigue=V=>[...c,...V.map((value,i)=>({f:dia(31+i),value}))],L=guarda(f+'T20:00:00Z');
 assert.equal(X.evaluar(L,W,sigue(Array(22).fill(10))).cumplidas,0,'faltan los dos días de la orden');
 assert.equal(X.evaluar(L,W,sigue([9,...Array(22).fill(10)])).pm.real,0,'el VL del día siguiente ya no se puede comprar');
 assert.equal(X.evaluar(L,W,sigue([10,9,...Array(21).fill(10)])).pm.real,1);
 const tarde=X.evaluar(guarda(dia(40)+'T20:00:00Z'),W,sigue(Array(23).fill(10)));assert.equal(tarde.tardias,1);assert.equal(tarde.cumplidas,0);
});
test('en la app: se registra al abrir, se muestra en el fondo y sale en la exportación',async()=>{
 const {cargar,cartera}=require('./tests/app-simulada.cjs'),vl={};for(let i=0;i<14;i++)vl[dia(i)]=Array(4).fill(10+(i%2)*.05);
 const a=await cargar({datos:cartera({vl}),hoy:dia(14)+'T09:00:00Z'}),L=JSON.parse(a.g.localStorage.getItem(X.KEY));
 assert.equal(L.length,4);assert.deepEqual(new Set(L.map(r=>r.isin)).size,4);assert(X.integro(L));assert.equal(L[0].pm,10);
 assert.equal(JSON.parse(a.t('JSON.stringify(exportar())')).predicciones_xprec.length,4);
 a.t("pintaRec(fondoInfo('s70','0'))");assert.equal(a.$('fRec').hidden,false);assert.match(a.$('fRec').innerHTML,/experimental/);assert.match(a.$('fRec').innerHTML,/originales de este fondo: 1\./);
});
