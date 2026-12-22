const test=require('node:test'),assert=require('node:assert/strict'),X=require('./xpc.js');
const st0=()=>({L:X.D.L.slice(),MX:X.D.MX,armado:true,activo:false});
test('Crédito en la decisión del 27/11/2026: igual que el motor sellado (p90 2,19 %, 0 de 20)',()=>{
 const c=X.credito('2026-11-27');assert.equal(c.C,0);assert.equal(c.n,0);assert.ok(Math.abs(c.p90-2.19)<1e-9);assert.equal(c.ult,'2026-11-25');
 assert.equal(X.ultimaFecha(),'2026-12-18');assert.equal(X.credito('2021-01-01').C,null);
});
test('Plan 2026-12: cesta 3,1 % bajo su máximo, sin señal',()=>{
 const s=st0(),o=X.paso(s,.2,X.credito('2026-11-27'));
 assert.ok(Math.abs(o.caida-.030839)<1e-5);assert.ok(Math.abs(o.media-5.246005)<1e-5);assert.equal(o.senal,false);assert.equal(o.venta,false);assert.ok(s.armado);
});
test('Señal de bolsa bloqueada por el crédito: no vende ni consume la señal',()=>{
 const s=st0();s.L.push(X.D.MX*.79);const o=X.paso(s,.3,{C:0});
 assert.ok(o.senal&&o.bloqueada&&!o.venta);assert.ok(s.armado&&!s.activo);assert.ok(o.F);
 const o2=X.paso(s,.3,{C:null});assert.ok(o2.nd&&!o2.venta&&s.armado);
});
test('Con crédito en estrés vende; vuelve cuando la cesta supera la media; se rearma bajo el 10 %',()=>{
 const s=st0();s.L.push(X.D.MX*.84);let o=X.paso(s,.05,{C:1});assert.ok(o.venta&&s.activo&&!s.armado);assert.ok(!o.F);
 s.L.push(X.D.MX*.80);o=X.paso(s,.2,{C:1});assert.ok(!o.venta&&!o.vuelta&&s.activo);
 s.L.push(X.D.MX*.95);o=X.paso(s,.2,{C:0});assert.ok(o.vuelta&&!s.activo&&!s.armado);
 s.L.push(X.D.MX*.85);o=X.paso(s,.2,{C:1});assert.ok(!o.senal);// no armada: caída no bajó del 10 %
 s.L.push(X.D.MX*.95);X.paso(s,.2,{C:1});assert.ok(s.armado);
});
test('Percentil tipo 7',()=>{assert.equal(X.p([1,2,3,4,5],.9),4.6);assert.equal(X.p([10],.9),10)});
test('Empalme 27/11 → 03/12/2026: el primer plan siguiente incluye el tramo, y solo una vez',()=>{
 const s=Object.assign(X.inicio('2026-12'),{armado:true,activo:false}),l0=5.409098262;
 X.encadena(s,[0,0,0,0]);const l1=s.L.at(-1);
 // cesta 80/10/10 del panel G28_RES entre el 27/11 y el 03/12: +3,0594 %
 assert.ok(Math.abs(l1/l0-1.0305944376)<1e-9);assert.ok(l1<X.D.MX);
 X.encadena(s,[.01,.02,.03,0]);assert.ok(Math.abs(s.L.at(-1)/l1-1.013)<1e-12);
 assert.deepEqual(X.D.EMP,[1.027948590,1.055496045,1.026859611]);// el estado no modifica los datos fijos
});
