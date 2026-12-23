// N4: «Deshacer» una compra la devuelve a «enviada» con su fecha y su hora. Deshacer el envío sí lo quita. Datos ficticios.
const test=require('node:test'),assert=require('node:assert/strict');
const {cargar,cartera,registra,toca}=require('./app-simulada.cjs');
const q=[10,10,10,10],mes='2027-01',base=()=>{const h=cartera({vl:{'2026-12-07':q,'2026-12-18':q}});h.s70meses['2026-12'].fecha='2026-12-07';delete h.vl['2026-12-04'];return h};
const plan=a=>a.datos().s70meses[mes];
test('N4 · deshacer la compra conserva el envío; se puede volver a anotar sin repetirlo',async()=>{
 const a=await cargar({datos:base(),hoy:'2026-12-23T09:00:00Z'});await registra(a,600,101);
 await toca(a,mes,'ap0','env');await toca(a,mes,'ap0','envf',{ef:'2026-12-21',eh:'08:30'});const ts=plan(a).xpEnvios.ap0;
 await toca(a,mes,'ap0','liq',{eur:'600',n:'60',f:'2026-12-22'});assert.equal(a.t('NOW.inv'),4600);
 const {boton}=await toca(a,mes,'ap0','undo');assert.equal(plan(a).hechos.ap0,'L:2026-12-22','pide un segundo toque');await toca(a,mes,'ap0','undo',{},boton);
 assert.equal(plan(a).hechos.ap0,'E:2026-12-21');assert.equal(plan(a).xpEnvios.ap0,ts);assert.equal(plan(a).xpFechasEnvio.ap0,'2026-12-21');assert.equal(plan(a).xpEnviosOrigen.ap0,'indicada');
 assert.deepEqual(plan(a).mov.ap0,[]);assert.equal(a.t('NOW.inv'),4000);assert.equal(a.t('NOW.tran'),600);
 const b=await cargar({hoy:'2026-12-23T09:00:00Z'});await b.importa(a.t('exportar()'));assert.equal(plan(b)?.hechos.ap0,'E:2026-12-21',b.$('dMsg').textContent);
 await toca(a,mes,'ap0','liq',{eur:'600',n:'60',f:'2026-12-22'});assert.equal(plan(a).hechos.ap0,'L:2026-12-22');
 const otra=await toca(a,mes,'ap0','undo');await toca(a,mes,'ap0','undo',{},otra.boton);await toca(a,mes,'ap0','undo');
 assert.equal(plan(a).hechos.ap0,false);assert.equal(plan(a).xpEnvios.ap0,undefined);assert.equal(plan(a).xpFechasEnvio.ap0,undefined);assert.equal(a.t('NOW.pend'),600);
});
