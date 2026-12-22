// Fallo 19: desde enero el análisis no puede llamar «mes pasado» a noviembre. Los meses cerrados salen de los VL apuntados y se nombran.
const assert=require('node:assert/strict'),{cargar,cartera}=require('./app-simulada.cjs');
const analiza=async(vl,hoy)=>{const a=await cargar({datos:cartera({vl}),hoy});await a.carga('MERCADO94=');return JSON.parse(a.t('JSON.stringify(window.mp94piensa(1000))'))};
const paso=(r,t)=>r.pasos.find(p=>p.t===t);
(async()=>{
 const nov=[10,10,10,10],dic=[11,10,10,10],ene=[11.55,10,10,10];
 // Con el cierre de diciembre apuntado, el último mes es diciembre: +10 %.
 let r=await analiza({'2026-11-30':nov,'2026-12-31':dic,'2027-01-14':ene},'2027-01-15T09:00:00Z');
 let e=paso(r,'Estado de tus fondos');assert.match(e.tabla,/diciembre 2026/);assert.match(e.tabla,/<td>World<\/td><td>\+10,0 %/);assert.doesNotMatch(e.tabla,/Mes pasado/i);
 assert.match(paso(r,'Tendencia del mercado mundial').d,/cierre de diciembre 2026/);assert.doesNotMatch(paso(r,'Fecha de los datos')?.d||'',/World|Emergentes|Small-Cap|Global Bond/);
 // Sin ese cierre, lo dice y nombra el mes que tiene de verdad.
 r=await analiza({'2026-11-30':nov,'2026-12-10':dic,'2027-01-14':ene},'2027-01-15T09:00:00Z');
 assert.match(paso(r,'Fecha de los datos').d,/World \(hasta noviembre 2026\)/);assert.match(paso(r,'Tendencia del mercado mundial').d,/noviembre 2026/);
 console.log('PASS: cada periodo del análisis lleva el nombre de su mes');
})().catch(e=>{console.error(e);process.exit(1)});
