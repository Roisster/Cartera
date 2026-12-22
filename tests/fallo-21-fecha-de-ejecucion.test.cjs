// Fallo 21: la fecha de ejecución es la de MyInvestor, no el día en que tocas el botón, y se puede corregir. También la de envío (fallo 18).
const assert=require('node:assert/strict'),{cargar,cartera,elemento}=require('./app-simulada.cjs');
const plan={mes:'2027-01',fecha:'2026-12-18',valores:[1000,1000,1000,1000],partInicio:[100,100,100,100],aportacion:1000,ipca:100,sinTraspasos:true,creado:2,hechos:{ap0:'E:2026-12-28'},xpEnvios:{ap0:Date.parse('2026-12-28T10:00:00Z')},
 recomendacionR75:{version:'R75',ipca:{mes:'2026-11',estado:'definitivo',nivel:100},vl:[10,10,10,10].map(v=>({vl:v})),compras:[{id:'ap0',a:0,centimos:100000}],cajaCentimos:0}};
// Toca un botón de «Órdenes» con lo escrito en sus casillas.
const toca=async(a,accion,campos={})=>{const say=elemento('span'),box={querySelector:s=>{const k=/data-q="(\w+)"/.exec(s);if(k)return Object.hasOwn(campos,k[1])?{value:campos[k[1]]}:null;return say},querySelectorAll:()=>[]};
 const b=Object.assign(elemento('button'),{dataset:{s:'ap0',a:accion,m:'2027-01'},closest:s=>/button/.test(s)?b:box});await a.$('sSteps').emite('click',{target:b});await a.espera();return say.textContent};
(async()=>{
 const nueva=()=>cargar({hoy:'2027-01-04T09:00:00Z',datos:cartera({vl:{'2026-12-18':[10,10,10,10],'2026-12-30':[11,10,10,10]},meses:{'2027-01':structuredClone(plan)}})});
 let a=await nueva();const m=()=>a.datos().s70meses['2027-01'];
 assert.match(a.$('sSteps').innerHTML,/data-q="f"/,'hay casilla de fecha de ejecución');
 await toca(a,'liq',{eur:'1.000,00',n:'90.909091',f:'2026-12-30'});assert.equal(m().hechos.ap0,'L:2026-12-30','se guarda la fecha real');assert.equal(m().mov.ap0[0].f,'2026-12-30');
 // Se corrige sin tocar participaciones ni euros.
 const antes=m().mov.ap0[0];await toca(a,'liqf',{f:'2026-12-31'});assert.equal(m().hechos.ap0,'L:2026-12-31');assert.deepEqual({...m().mov.ap0[0],f:0},{...antes,f:0});
 // Fechas imposibles: no se guardan.
 for(const f of ['2026-12-27','2027-01-05',''])assert.notEqual(await toca(a,'liqf',{f}),''),assert.equal(m().hechos.ap0,'L:2026-12-31','«'+f+'»');
 // Envío: fecha y hora reales, en hora de Madrid. Sin hora se queda sin hora.
 a=await nueva();await toca(a,'envf',{ef:'2026-12-28',eh:'08:30'});assert.equal(m().xpEnvios.ap0,Date.parse('2026-12-28T07:30:00Z'));
 await toca(a,'envf',{ef:'2026-12-29',eh:''});assert.equal(m().hechos.ap0,'E:2026-12-29');assert.equal(m().xpEnvios.ap0,undefined,'no se inventa la hora');
 assert.notEqual(await toca(a,'envf',{ef:'2027-01-05',eh:'08:30'}),'','no admite un envío futuro');
 console.log('PASS: las fechas de envío y ejecución son las reales y se pueden corregir');
})().catch(e=>{console.error(e);process.exit(1)});
