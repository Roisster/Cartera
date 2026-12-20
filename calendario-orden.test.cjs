const test=require('node:test'),assert=require('node:assert/strict'),X=require('./calendario-orden.js');
test('Pascua y cierres TARGET',()=>{
 assert.equal(X.pascua(2026).toISOString().slice(0,10),'2026-04-05');
 assert.equal(X.pascua(2027).toISOString().slice(0,10),'2027-03-28');
 assert.ok(!X.sesion('2026-12-25'));assert.ok(!X.sesion('2027-03-26'));assert.ok(!X.sesion('2027-03-29'));
 assert.ok(!X.sesion('2026-12-26'));assert.ok(X.sesion('2026-12-30'));assert.ok(!X.sesion('2027-01-02'));
});
test('Diciembre 2026: regla C ordena el lunes 28 (nómina), B el 30',()=>{
 const o=X.ordenMes(2026,12);
 assert.equal(o.nomina,'2026-12-28');assert.equal(o.penultima,'2026-12-30');assert.equal(o.ultima,'2026-12-31');
 assert.equal(o.orden,'2026-12-28');assert.equal(o.vl,'2026-12-29');assert.equal(o.ordenB,'2026-12-30');assert.ok(!o.vlUltimoDia);
});
test('Nómina en fin de semana pasa al viernes anterior',()=>{
 const o=X.ordenMes(2027,3);// 28/03/2027 es domingo de Pascua; 26 Viernes Santo → nómina jueves 25
 assert.equal(o.nomina,'2027-03-25');assert.equal(o.ultima,'2027-03-31');assert.equal(o.orden,'2027-03-25');assert.equal(o.vl,'2027-03-30');assert.equal(o.ordenB,'2027-03-30');
});
test('Febrero 2027: la nómina es la última sesión y el VL pasa a marzo',()=>{
 const o=X.ordenMes(2027,2);// 26/02/2027 viernes = última sesión ≤ 28 y última del mes
 assert.equal(o.nomina,'2027-02-26');assert.equal(o.orden,'2027-02-26');assert.equal(o.vl,null);assert.ok(!o.vlUltimoDia);
});
test('Próxima orden desde hoy',()=>{
 assert.equal(X.proximaOrden('2026-12-20').orden,'2026-12-28');
 assert.ok(X.proximaOrden('2026-12-28').hoy);
 assert.equal(X.proximaOrden('2026-12-29').orden,'2027-01-28');
});
