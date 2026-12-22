// Fallo 6: un aporte en sábado, o en un día sin todos los cierres, congelaba la gráfica de Inicio. Ahora entra en el siguiente cierre común.
const assert=require('node:assert/strict'),{cargar,cartera}=require('./app-simulada.cjs');
const ver="homeSeries142(false).map(q=>[q.f.slice(8),q.W,q.B])",J=x=>JSON.parse(JSON.stringify(x)),plano=[10,10,10,10];
const datos=(fecha,otros)=>{const d=cartera({vl:Object.fromEntries(Object.keys(otros).map(f=>[f,plano])),extra:{carteras:{r:{id:'r',nombre:'Robo',tipo:'Roboadvisor',creado:1,
 fondos:[{id:'fr',nombre:'Saldo',part:1,coste:700,aportes:[{fecha:'2026-12-07',importe:500},{fecha,importe:200}]}]}}}});for(const f in otros)if(otros[f])d.vl[f].otros.fr=otros[f];return d};
(async()=>{
 const a=await cargar({datos:datos('2026-12-12',{'2026-12-07':500,'2026-12-11':510,'2026-12-14':712,'2026-12-15':720})});
 assert.deepEqual(J(a.t(ver)),[['07',4500,4500],['11',4510,4500],['14',4712,4700],['15',4720,4700]],'aporte en sábado');
 const u=J(a.t("homeUnits114(homeSeries142(false))"));assert(Math.abs(u[2]/u[1]-4512/4510)<1e-12,'el aporte no cuenta como ganancia');
 assert.equal(a.t("XpRecovery.series(homeSeries142(false)).reason"),'');
 // Día laborable en el que falta el cierre del robo.
 const b=await cargar({datos:datos('2026-12-14',{'2026-12-07':500,'2026-12-11':510,'2026-12-14':0,'2026-12-15':720})});
 assert.deepEqual(J(b.t(ver)),[['07',4500,4500],['11',4510,4500],['15',4720,4700]],'aporte en día incompleto');
 console.log('PASS: un aporte sin cierre común pasa al siguiente');
})().catch(e=>{console.error(e);process.exit(1)});
