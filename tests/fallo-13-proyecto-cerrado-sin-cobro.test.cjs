// Fallo 13: marcar un proyecto como «Cerrado» sin apuntar el cobro no puede borrar el dinero ni inventar una pérdida.
const assert=require('node:assert/strict'),{cargar,cartera}=require('./app-simulada.cjs');
const proyecto=(estado,cobros)=>({id:'p',nombre:'Proyecto',part:1,coste:500,alt:{modalidad:'prestamo',estado,inicio:'2026-06-01',fin:'2026-12-01',objetivo:10,cobros}});
(async()=>{
 const ve=async(estado,cobros)=>{const a=await cargar({datos:cartera({vl:{'2026-12-18':[10,10,10,10]},extra:{carteras:{c:{id:'c',nombre:'Alternativos',tipo:'Alternativos',fondos:[proyecto(estado,cobros)]}}}})});
  a.g.__f=proyecto(estado,cobros);return{r:a.t('altRes(__f)'),V:a.t('valCart(CARTS[0]).V'),avisos:a.t('JSON.stringify(avisos())')}};
 let x=await ve('cerrado',[]);assert.equal(x.V,500,'sin cobro apuntado siguen siendo 500 €');assert.equal(x.r.cerrado,false);assert.match(x.avisos,/cerrado sin cobro final/);
 // Solo intereses: el capital sigue pendiente.
 x=await ve('cerrado',[{fecha:'2026-11-01',tipo:'interes',importe:20}]);assert.equal(x.V,500);assert.equal(x.r.porCobrar,true);
 // Con la liquidación o con todo el capital devuelto, queda cerrado de verdad.
 x=await ve('cerrado',[{fecha:'2026-12-01',tipo:'salida',importe:540}]);assert.equal(x.V,0);assert.equal(x.r.cobrado,540);assert.equal(x.r.cerrado,true);
 x=await ve('cerrado',[{fecha:'2026-12-01',tipo:'capital',importe:500},{fecha:'2026-12-01',tipo:'interes',importe:40}]);assert.equal(x.V,0);assert.equal(x.r.cerrado,true);
 x=await ve('curso',[]);assert.equal(x.V,500);assert.doesNotMatch(x.avisos,/sin cobro final/);
 console.log('PASS: cerrar un proyecto sin cobro no borra su dinero y avisa');
})().catch(e=>{console.error(e);process.exit(1)});
