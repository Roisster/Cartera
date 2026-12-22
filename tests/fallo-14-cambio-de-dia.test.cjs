// Fallo 14: con la app abierta de un día para otro, Precios no puede seguir guardando con la fecha de ayer.
const assert=require('node:assert/strict'),{cargar,cartera}=require('./app-simulada.cjs');
(async()=>{
 const a=await cargar({datos:cartera({vl:{'2026-12-18':[10,10,10,10]}}),hoy:'2026-12-22T20:00:00Z'});
 a.t('renderVQ94()');assert.equal(a.t('VQF'),'2026-12-21','último día hábil visto el 22/12');
 // Pasan nueve horas: ya es 23/12 en Madrid.
 a.t('{const R=Date,D=9*36e5;globalThis.Date=class extends R{constructor(...x){if(x.length)super(...x);else super(R.now()+D)}static now(){return R.now()+D}}}');
 assert.equal(a.t('hoyM()'),'2026-12-23');
 // Guardar justo después del cambio se detiene y lo dice; no apunta nada con la fecha vieja.
 a.t("globalThis.__a=vqLista94();for(const x of vqLista94())$('vq94L').querySelector=()=>null");
 await a.$('vq94B').emite('click');await a.espera();
 assert.equal(a.t('VQF'),'2026-12-22','la fecha se pone al día');assert.match(a.$('vq94M').innerHTML+a.$('vq94M').textContent,/Ha cambiado el día/);
 assert.deepEqual(Object.keys(a.datos().vl).sort(),['2026-12-04','2026-12-18'],'no se guarda nada en silencio');
 // «Ayer» también se recalcula; una fecha escrita a mano no se toca.
 a.t("VQSEL='1';VQOTRA=false;renderVQ94()");assert.equal(a.t('VQF'),'2026-12-22');
 a.t("VQOTRA=true;VQF='2026-12-21';renderVQ94()");assert.equal(a.t('VQF'),'2026-12-21');
 console.log('PASS: la fecha de Precios sigue al día de hoy');
})().catch(e=>{console.error(e);process.exit(1)});
