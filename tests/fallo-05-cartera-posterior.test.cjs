// Fallo 5: una cartera comprada después del 07/12/2026 dejaba vacía la gráfica de Inicio. Entra con su primer cierre solo si consta esa primera compra.
const assert=require('node:assert/strict'),{cargar,cartera}=require('./app-simulada.cjs');
const dias={'2026-12-07':[10,10,10,10],'2026-12-08':[11,10,10,10],'2026-12-09':[11,10,10,10],'2026-12-10':[12,10,10,10]};
const datos=(carteras,otros={})=>{const d=cartera({vl:dias,extra:{carteras}});for(const f in otros)Object.assign(d.vl[f].otros,otros[f]);return d};
const ver="homeSeries142(false).map(q=>[q.f.slice(8),q.W,q.B])",J=x=>JSON.parse(JSON.stringify(x));
const antiguo={id:'r',nombre:'Robo',tipo:'Roboadvisor',creado:1,fondos:[{id:'fr',nombre:'Saldo',part:1,coste:500}]},robo=structuredClone(antiguo);
robo.fondos[0].aportes=[{fecha:'2026-12-08',importe:500}];
const fondo={id:'c',nombre:'Nueva',tipo:'',creado:1,fondos:[{id:'fa',nombre:'A',part:10,coste:100}]};
(async()=>{
 const a=await cargar({datos:datos({r:robo},{'2026-12-08':{fr:480},'2026-12-09':{fr:490},'2026-12-10':{fr:500}})});
 assert.deepEqual(J(a.t(ver)),[['07',4000,4000],['08',4580,4500],['09',4590,4500],['10',4700,4500]],'robo desde el 08/12');
 // La pérdida que el robo traía (−20 €) está en el resultado, pero no es una caída del 08/12.
 const u=J(a.t("homeUnits114(homeSeries142(false))"));assert(Math.abs(u[1]-1.025)<1e-9,'el 08/12 solo se mueve el Núcleo: '+u[1]);
 assert(Math.abs(a.t("XpRecovery.series(homeSeries142(false)).points[1].value")-102.5)<1e-9,'tampoco en Recuperaciones');
 // Una cartera sin ningún precio no tapa a las demás: todavía no entra.
 const b=await cargar({datos:datos({c:fondo})});assert.deepEqual(J(b.t(ver)).map(x=>x[1]),[4000,4100,4100,4200],'cartera sin valorar');
 // Un fondo nuevo en una cartera antigua no borra los cierres anteriores de esa cartera.
 const dos=structuredClone(fondo);dos.fondos.push({id:'fb',nombre:'B',part:5,coste:50,aportes:[{fecha:'2026-12-09',importe:50}]});
 const c=await cargar({datos:datos({c:dos},{'2026-12-07':{fa:10},'2026-12-08':{fa:10},'2026-12-09':{fa:10,fb:10},'2026-12-10':{fa:11,fb:10}})});
 assert.deepEqual(J(c.t(ver)),[['07',4100,4100],['08',4200,4100],['09',4250,4150],['10',4360,4150]],'segundo fondo');
 // Un proyecto inmobiliario que empieza después tampoco.
 const p={id:'p',nombre:'Proyecto',tipo:'Crowdfunding inmobiliario',creado:1,fondos:[{id:'fp',nombre:'P',part:1,coste:300,alt:{inicio:'2026-12-09',modalidad:'prestamo',cobros:[]}}]};
 const e=await cargar({datos:datos({p})});assert.deepEqual(J(e.t(ver)),[['07',4000,4000],['08',4100,4000],['09',4400,4300],['10',4500,4300]],'proyecto posterior');
 // Una cartera que ya tenía cierres sigue siendo obligatoria cada día.
 const f=await cargar({datos:datos({r:antiguo},{'2026-12-07':{fr:500},'2026-12-09':{fr:490},'2026-12-10':{fr:500}})});assert.deepEqual(J(f.t(ver)).map(x=>x[0]),['07','09','10'],'el 08/12 falta el robo');
 console.log('PASS: cada cartera entra en Inicio con su primer cierre');
})().catch(e=>{console.error(e);process.exit(1)});
