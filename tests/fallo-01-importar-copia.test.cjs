// Fallo 1: importar una copia antigua no puede pisar lo que cambiaste después en el móvil.
const assert=require('node:assert/strict'),{cargar,cartera}=require('./app-simulada.cjs');
const fondo=(part,coste)=>({id:'c1',nombre:'Satélite',creado:5,tipo:'',fondos:[{id:'f1',nombre:'Fondo',part,coste}]});
const copia=(c,exportado)=>({formato:'motor-patrimonial-datos',version_formato:1,exportado,colecciones:structuredClone(c)});
const inicial=()=>cartera({vl:{'2026-12-18':[11,10,10,10]},extra:{carteras:{c1:fondo(1,300)},proyecciones:{}}});
(async()=>{
 const vieja=copia(inicial(),'2026-12-17T20:00:00Z');
 // Cambios guardados con la app: ganan a la copia vieja.
 let a=await cargar({datos:inicial()});
 await a.t(`db.doc('carteras/c1').set(${JSON.stringify(fondo(2,600))})`);await a.t("db.doc('s70meses/2026-12').set({...SM[0],nota:'nueva'})");await a.espera();
 await a.importa(vieja);
 assert.equal(a.t('CARTS[0].fondos[0].coste'),600,'La cartera editada después de la copia se conserva');
 assert.equal(a.t('SM[0].nota'),'nueva','El plan editado después de la copia se conserva');
 // Un plan o una cartera borrados después de la copia no vuelven solos.
 const conPlan=inicial();conPlan.s70meses['2027-01']={mes:'2027-01',fecha:'2026-12-18',valores:[1100,1000,1000,1000],partInicio:[100,100,100,100],aportacion:600,ipca:100,sinTraspasos:true,hechos:{},creado:Date.parse('2026-12-17T10:00:00Z')};
 a=await cargar({datos:conPlan});await a.t("db.doc('s70meses/2027-01').delete()");await a.t("db.doc('carteras/c1').delete()");await a.espera();
 await a.importa(copia(conPlan,'2026-12-17T20:00:00Z'));
 assert.equal(a.t('SM.length'),1,'El plan anulado no reaparece');assert.equal(a.t('CARTS.length'),0,'La cartera borrada no reaparece');
 // Datos de antes de esta versión, sin fecha de cambio: se queda el móvil, se avisa y se puede elegir el archivo.
 const movil=inicial();movil.carteras.c1=fondo(2,600);a=await cargar({datos:movil});await a.importa(vieja);
 assert.equal(a.t('CARTS[0].fondos[0].coste'),600,'Sin fechas para comparar se conserva el móvil');
 const [p,b]=a.$('dMsg').hijos.slice(-2);assert.match(p.textContent,/cartera Satélite/);await b.click();await a.espera();
 assert.equal(a.t('CARTS[0].fondos[0].coste'),300,'Con el botón se usa lo del archivo');
 // Un archivo más nuevo sí actualiza, y lo que falta se añade.
 a=await cargar({datos:inicial()});const nueva=inicial();nueva.carteras.c1={...fondo(3,900),_mod:Date.parse('2026-12-21T10:00:00Z')};nueva.vl['2026-12-21']={fecha:'2026-12-21',vl:[12,10,10,10],propios:[0,1,2,3],otros:{},ts:9};
 await a.importa(copia(nueva,'2026-12-21T20:00:00Z'));assert.equal(a.t('CARTS[0].fondos[0].coste'),900,'El archivo más reciente gana');assert.equal(a.t("VL.at(-1).fecha"),'2026-12-21');
 // Importar tu propia copia recién exportada no cambia nada ni pide otra.
 await a.importa(a.t('exportar()'));assert.equal(a.$('dMsg').hijos.length,0);assert.match(a.$('dMsg').textContent,/ya es tu copia de seguridad/);
 console.log('PASS: una copia antigua no pisa ni resucita nada');
})().catch(e=>{console.error(e);process.exit(1)});
