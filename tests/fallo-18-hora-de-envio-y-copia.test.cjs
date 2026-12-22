// Fallo 18: una orden enviada antes de guardar horas puede recibir la suya, y el seguimiento viaja en la copia de seguridad.
const assert=require('node:assert/strict'),{cargar,cartera}=require('./app-simulada.cjs');
const plan={mes:'2027-01',fecha:'2026-12-18',valores:[1000,1000,1000,1000],partInicio:[100,100,100,100],aportacion:1000,ipca:100,sinTraspasos:true,creado:2,hechos:{ap0:'E:2026-12-28'},
 recomendacionR75:{version:'R75',ipca:{mes:'2026-11',estado:'definitivo',nivel:100},vl:[10,10,10,10].map(v=>({vl:v})),compras:[{id:'ap0',a:0,centimos:100000}],cajaCentimos:0}};
const datos=()=>cartera({vl:{'2026-12-18':[10,10,10,10]},meses:{'2027-01':structuredClone(plan)}});
const K={l:'motorPatrimonial.seguimientoLiquidaciones.v1',h:'motorPatrimonial.horaEnvioRetro.v1',f:'motorPatrimonial.infoCorteVL.v1'};
(async()=>{
 const hoy='2027-01-04T09:00:00Z',a=await cargar({datos:datos(),hoy});
 // La orden sin hora se ve como tal y admite la hora real (Madrid).
 assert.match(a.$('sSteps').innerHTML,/sin hora/);assert.match(a.$('sSteps').innerHTML,/Hora de envío/);
 assert.equal(await a.g.xpGuardaEnvio('2027-01','ap0','2026-12-28','08:30'),'');await a.espera();
 let m=a.datos().s70meses['2027-01'];assert.equal(m.xpEnvios.ap0,Date.parse('2026-12-28T07:30:00Z'));assert.equal(m.xpEnviosOrigen.ap0,'indicada');assert.match(a.$('sSteps').innerHTML,/a las 08:30/);
 assert.notEqual(await a.g.xpGuardaEnvio('2027-01','ap0','2026-12-28','25:00'),'');
 // Copia: sale con el seguimiento…
 const clave='2027-01|2|ap0|1000|2026-12-28',seg={[clave]:{i:0,baseKey:clave,date:'2026-12-28',realArrival:'2026-12-31'}},LS=a.g.localStorage;
 LS.setItem(K.l,JSON.stringify(seg));LS.setItem(K.h,JSON.stringify({x:{fecha:'2026-12-28',min:510}}));LS.setItem(K.f,JSON.stringify({y:'antes'}));
 const c=JSON.parse(a.t('JSON.stringify(exportar())'));assert.deepEqual(c.seguimiento?.liquidaciones,seg);
 // …y entra en otro móvil sin pisar lo que ya tuviera.
 const b=await cargar({datos:datos(),hoy});b.g.localStorage.setItem(K.f,JSON.stringify({y:'despues'}));await b.importa(c);
 assert.deepEqual(JSON.parse(b.g.localStorage.getItem(K.l)),seg);assert.equal(JSON.parse(b.g.localStorage.getItem(K.h)).x.min,510);assert.equal(JSON.parse(b.g.localStorage.getItem(K.f)).y,'despues','no se pisa lo del móvil');
 console.log('PASS: la hora de envío se puede poner y el seguimiento viaja en la copia');
})().catch(e=>{console.error(e);process.exit(1)});
