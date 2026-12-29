const test=require('node:test');
const assert=require('node:assert/strict');
const {cargar,cartera}=require('./app-simulada.cjs');
const fs=require('node:fs');
test('Selector de tipo independiente de las vistas específica y de robot',()=>{
 const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
 assert.equal((html.match(/id="oT"/g)||[]).length,1);
 assert.ok(html.indexOf('id="carteraTipo"')<html.indexOf('id="rAccount"'));
 assert.ok(html.indexOf('id="carteraTipo"')<html.indexOf('id="cOtra"'));
});
test('Volver a Gestión propia restaura la tabla y conserva fondos, VL, costes y flujos',async()=>{
 const datos=cartera();
 datos.carteras.sat={id:'sat',nombre:'Satélite',tipo:'Roboadvisor',fondos:[{id:'f1',nombre:'Fondo de prueba',isin:'TEST',part:5,coste:100,aportes:[{fecha:'2026-12-10',importe:100}]}],liquidez:{importe:0,fecha:'2026-12-10'}};
 datos.vl['2026-12-20']={fecha:'2026-12-20',vl:[10,10,10,10],propios:[0,1,2,3],otros:{f1:21},ts:1};
 const app=await cargar({datos});
 // La prueba usa la navegación y el evento de cambio reales. El panel dinámico
 // se sustituye por un no-op porque este DOM de pruebas no interpreta innerHTML.
 app.g.XpFlows.panel=()=>{};
 app.t("SEL='sat';renderCartera()");
 assert.equal(app.$('carteraTipo').hidden,false);
 assert.equal(app.$('oT').value,'Roboadvisor');
 assert.equal(app.$('rAccount').hidden,false);
 assert.equal(app.$('cOtra').hidden,true);
 const antes=app.datos(),fondo=antes.carteras.sat.fondos;
 app.$('oT').value='Gestión propia';
 await app.$('oT').emite('change');await app.espera();
 assert.equal(app.datos().carteras.sat.tipo,'Gestión propia');
 assert.deepEqual(app.datos().carteras.sat.fondos,fondo);
 assert.deepEqual(app.datos().vl,antes.vl);
 assert.deepEqual(app.datos().movimientos,antes.movimientos);
 assert.deepEqual(app.datos().carteras.sat.liquidez,antes.carteras.sat.liquidez);
 assert.equal(app.$('rAccount').hidden,true);
 assert.equal(app.$('cOtra').hidden,false);
 assert.match(app.$('oTab').tBodies[0].innerHTML,/Fondo de prueba/);
 app.$('oT').value='Roboadvisor';await app.$('oT').emite('change');await app.espera();
 assert.equal(app.$('carteraTipo').hidden,false);
 assert.equal(app.$('rAccount').hidden,false);
 assert.deepEqual(app.datos().carteras.sat.fondos,fondo);
});
