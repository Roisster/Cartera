// Fallo 4: si se salta un mes, la app propone el mes que toca por la fecha y pide cerrar los que faltan.
const assert=require('node:assert/strict'),{cargar,registra,cartera}=require('./app-simulada.cjs');
const vl={'2026-12-18':[11,10,10,10],'2027-01-27':[12,10,10,10],'2027-02-25':[13,10,10,10]};
const XpIpca={consultar:async m=>({mes:m,nivel:{'2026-11':101,'2026-12':102}[m],fuente:'prueba'})};
const pulsa=(a,q)=>a.$('pAtras').emite('click',{target:{closest:()=>({dataset:{at:q},disabled:false})}});
(async()=>{
 // Último plan: diciembre. El 26/02/2027 toca marzo, con el IPCA de enero; faltan enero y febrero.
 let a=await cargar({datos:cartera({vl}),hoy:'2027-02-26T09:00:00Z',XpIpca});
 assert.equal(a.t('sig()'),'2027-03');assert.equal(a.t('mesIPCA75(sig())'),'2027-01');assert.equal(a.t('sinPlan().join()'),'2027-01,2027-02');
 assert.equal(a.$('pAtras').hidden,false);a.t("$('pA').value='600';$('pI').value='103';$('pEstado75').value='definitivo';0");assert.equal(a.t('candidato75(datos75())'),null,'No recomienda con meses sin cerrar');
 await pulsa(a,'todos');await a.espera(60);
 assert.equal(a.t('SM.map(m=>m.mes).join()'),'2026-12,2027-01,2027-02');assert.equal(a.t('SM[1].ipca+" "+SM[2].ipca'),'101 102');assert.equal(a.t('SM[1].fecha+" "+SM[2].fecha'),'2026-12-18 2027-01-27','VL del día 28 del mes anterior');
 assert.equal(a.t('SM[1].aportacion+SM[2].aportacion'),0);assert.equal(a.t('NOW.un.join()'),'100,100,100,100','Las participaciones no cambian');assert(Math.abs(a.t('NOW.inv')-4000)<1e-9,'Lo invertido no cambia');
 assert.equal(a.t('sinPlan().length'),0);await registra(a,600,103);assert.equal(a.t('SM.at(-1).mes'),'2027-03');
 // Si sí invertiste, se registra ese mes con su IPCA.
 a=await cargar({datos:cartera({vl:{'2026-12-18':vl['2026-12-18']}}),hoy:'2027-01-26T09:00:00Z',XpIpca});assert.equal(a.t('sig()'),'2027-02');await pulsa(a,'si');await a.espera();assert.equal(a.t('sig()'),'2027-01');assert.equal(a.t('mesIPCA75(sig())'),'2026-11');a.$('pOrdenHistorica').value='2026-12-28';a.$('pCorteHistorico').value='2026-12-18';await registra(a,600,101);assert.equal(a.t('SM.at(-1).mes+" "+sig()'),'2027-01 2027-02');
 // Sin meses saltados nada cambia: el siguiente al último plan.
 for(const [hoy,m] of [['2026-12-14','2027-01'],['2026-12-22','2027-01'],['2027-01-10','2027-01']]){a=await cargar({datos:cartera({vl:{'2026-12-10':[10,10,10,10]}}),hoy:hoy+'T09:00:00Z'});assert.equal(a.t('sig()'),m,hoy);assert.equal(a.t('sinPlan().length'),0)}
 console.log('PASS: el mes del plan sigue la fecha real y los meses saltados se cierran con 0 €');
})().catch(e=>{console.error(e);process.exit(1)});
