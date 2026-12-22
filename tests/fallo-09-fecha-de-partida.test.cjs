// Fallo 9: el primer plan se anotó el 04/12 con los VL del 03/12. La Sombra debe partir del 03/12.
const assert=require('node:assert/strict'),{cargar,registra,cartera}=require('./app-simulada.cjs');
const cerca=(a,b,m,e=.02)=>assert(Math.abs(a-b)<e,`${m}: ${a} en vez de ${b}`);
const datos=()=>{const d=cartera({vl:{'2026-12-07':[10,10,10,10],'2026-12-03':[10,10,10,10],'2026-12-18':[10.5,10,10,10]}});d.vl['2026-12-04'].vl=[9.5,10.1,9.8,10];Object.assign(d.s70meses['2026-12'],{fechaVl:'2026-12-03',vlPlan:[10,10,10,10]});return d};
(async()=>{const a=await cargar({datos:datos()}),guardado=JSON.stringify(a.datos().s70meses);
 // P80: 3.200 / 400 / 400 / 0 a los precios del 03/12.
 const i=a.t("S70.BRAZOS.findIndex(b=>b[0]==='S70')"),h=a.t(`RR[0].sombra[${i}].h`),bien=h[0]*1.05+h[1]+h[2]+h[3];
 cerca(a.t(`brazosEn(0,VL.at(-1),true)[${i}]`),bien,'S70 de la Sombra hoy');
 cerca(a.t(`brazosEn(0,vlEn('2026-12-04'))[${i}]`),h[0]*.95+h[1]*1.01+h[2]*.98+h[3],'El 04/12 ya se mueve con su VL');
 assert.equal(a.t('serieSha()[0].f'),'2026-12-07','El gráfico parte del cierre común, el diario conserva la valoración anterior');assert.equal(a.t('serie()[0].f'),'2026-12-03');assert.equal(a.t('serie()[1].f'),'2026-12-04');
 const hoy=a.t('brazosEn(0,VL.at(-1),true)'),nom=a.t('S70.BRAZOS.map(b=>b[0])');await registra(a,600,100);
 nom.forEach((n,j)=>cerca(a.t(`RR[1].sombra[${j}].W`)-600,hoy[j],n+' no salta al registrar el plan'));
 assert.equal(JSON.stringify({'2026-12':a.datos().s70meses['2026-12']}),guardado,'No se toca ningún dato guardado');
 // Si el plan ya usa los VL de su día, no se mueve nada.
 const b=await cargar({datos:cartera({vl:{'2026-12-03':[9,9,9,9],'2026-12-18':[11,10,10,10]}})});assert.equal(b.t('serie()[0].f'),'2026-12-04');
 console.log('PASS: la Sombra parte del día de los VL con los que se valoró el primer plan');
})().catch(e=>{console.error(e);process.exit(1)});
