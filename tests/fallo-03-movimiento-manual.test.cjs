// Fallo 3: una compra o venta en «Otros movimientos» también cambia lo aportado, el suelo y la Sombra. Un traspaso o un ajuste, no.
const assert=require('node:assert/strict'),{cargar,registra,cartera}=require('./app-simulada.cjs');
const cerca=(a,b,m,e=.01)=>assert(Math.abs(a-b)<e,`${m}: ${a} en vez de ${b}`);
const vl={'2026-12-07':[10,10,10,10],'2026-12-15':[11,10,10,10],'2026-12-18':[11,10,10,10],'2026-12-21':[11,10,10,10]};
const caso=mov=>cargar({datos:cartera({vl,mov})});
const mov=(tipo,d,eur)=>[{id:'m1',fecha:'2026-12-18',tipo,d,eur,ts:100}];
(async()=>{
 const sin=await caso([]);cerca(sin.t('NOW.B'),4000,'Base sin movimientos');const s0=sin.t("brazosEn(0,VL.at(-1),true)[0]");
 // Compra: 110 € de World el 18/12 (10 participaciones a 11 €).
 let a=await caso(mov('compra',[[0,10]],110));
 cerca(a.t('NOW.W'),4210,'Patrimonio');cerca(a.t('NOW.inv'),4110,'Invertido');cerca(a.t('NOW.B'),4110,'Aportado');cerca(a.t('.7*NOW.B'),2877,'Suelo');cerca(a.t('NOW.pnl'),100,'El resultado no cambia por comprar');
 for(let i=0;i<16;i++)cerca(a.t(`brazosEn(0,VL.at(-1),true)[${i}]-(${sin.t(`brazosEn(0,VL.at(-1),true)[${i}]`)})`),110,'Sombra '+a.t(`S70.BRAZOS[${i}][0]`)+' recibe los mismos 110 €');
 cerca(a.t('serie().at(-1).B'),4110,'Suelo de la gráfica');cerca(a.t('serie().find(p=>p.f==="2026-12-15").B'),4000,'Antes de la compra no cambia');
 cerca(a.t('tramo99(inicio99(),VL.at(-1)).g[0]'),sin.t('tramo99(inicio99(),VL.at(-1)).g[0]'),'Comprar no es ganar (Sombra)');cerca(a.t('tramo99(inicio99(),VL.at(-1)).rR'),sin.t('tramo99(inicio99(),VL.at(-1)).rR'),'Comprar no es ganar (Núcleo real)',1e-9);
 // En el plan siguiente la base sigue y la Sombra no salta.
 for(const x of [sin,a])await registra(x,600,100);
 cerca(a.t('RR[1].B'),4710,'Aportado en el plan siguiente');cerca(a.t('exactitud80.estado(conMovs(),RR).baseReal.map(Number).reduce((x,y)=>x/y)*100'),4710,'Base exacta del reparto');
 cerca(a.t('RR[1].sombra[0].W'),s0+110+600,'S70 de la Sombra en el plan siguiente');cerca(a.t('RR[1].W-RR[1].sombra[0].W'),sin.t('RR[1].W-RR[1].sombra[0].W'),'Misma distancia con el Núcleo real');
 // Venta: sale el 10 % de la cartera y el 10 % de lo aportado; el margen sobre el suelo no se mueve.
 a=await caso(mov('venta',[[0,-37.272727]],410));cerca(a.t('NOW.B'),3600,'Aportado tras vender el 10 %',.02);cerca(a.t('NOW.def'),sin.t('NOW.W')&&4100/4000-1,'Margen tras vender',1e-5);
 // Traspaso y ajuste: no es dinero nuevo.
 a=await caso(mov('traspaso',[[0,-10],[3,11]]));cerca(a.t('NOW.B'),4000,'Traspaso');a=await caso(mov('ajuste',[[0,.5]]));cerca(a.t('NOW.B'),4000,'Ajuste');
 // Formulario: importe con punto de miles y venta con lo recibido.
 a=await caso([]);Object.assign(a.$('uF'),{value:'2026-12-18'});a.$('uT').value='compra';a.$('uFo').value='0';a.$('uN').value='100';a.$('uE').value='1.100';await a.$('fU').emite('submit');await a.espera();cerca(a.t('MU[0].eur'),1100,'1.100 son mil cien euros');
 console.log('PASS: las compras y ventas fuera del plan entran en lo aportado, el suelo y la Sombra');
})().catch(e=>{console.error(e);process.exit(1)});
