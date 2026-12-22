// Fallo 22: con compras apuntadas, lo invertido es su suma. Editar el fondo no lo cambia a escondidas.
const assert=require('node:assert/strict'),{cargar,cartera}=require('./app-simulada.cjs');
const fondo=x=>({id:'f',nombre:'Fondo',isin:'',part:50,coste:500,aportes:[{fecha:'2026-12-07',importe:500}],...x});
const nueva=f=>cargar({datos:cartera({vl:{'2026-12-18':[10,10,10,10]},extra:{carteras:{c:{id:'c',nombre:'Robo',tipo:'Otra',fondos:[f]}}}})});
(async()=>{
 const edita=async(a,coste,part)=>{a.t("SEL='c';OED='f'");a.$('ofN').value='Fondo';a.$('ofI').value='';a.$('ofP').value=part;a.$('ofC').value=coste;a.$('ofD').value='';await a.$('fO').emite('submit');await a.espera();return a.datos().carteras.c.fondos[0]};
 let a=await nueva(fondo()),f=await edita(a,'700','50');
 assert.equal(f.coste,500,'el coste sigue siendo la suma de sus compras');assert.match(a.$('ofMsg').textContent,/compras apuntadas/);
 // Las participaciones sí se corrigen.
 f=await edita(a,'500','51');assert.equal(f.part,51);assert.equal(f.coste,500);
 // Sin compras apuntadas, el coste se escribe a mano como siempre.
 a=await nueva(fondo({aportes:undefined}));f=await edita(a,'700','50');assert.equal(f.coste,700);
 // Un coste antiguo que no cuadra con sus compras: la compra siguiente lo dice.
 a=await nueva(fondo({coste:650}));a.t("SEL='c'");await a.t("guardaApo(CARTS[0],0,[{fecha:'2026-12-07',importe:500},{fecha:'2026-12-21',importe:100}],'Compra apuntada')");await a.espera();
 assert.equal(a.datos().carteras.c.fondos[0].coste,600);assert.match(a.$('invMsg').textContent,/diferencia de 150,00/);
 console.log('PASS: lo invertido de un fondo con compras es siempre su suma');
})().catch(e=>{console.error(e);process.exit(1)});
