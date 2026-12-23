// N5: dos copias del mismo mes con compras distintas se unen orden a orden. Lo que no se puede unir se dice. Datos ficticios.
const test=require('node:test'),assert=require('node:assert/strict');
const {cargar,cartera,registra,toca}=require('./app-simulada.cjs');
const q=[10,10,10,10],mes='2027-01',f='2026-12-22',L='motorPatrimonial.seguimientoLiquidaciones.v1',hora=m=>'2026-12-22T10:'+String(m).padStart(2,'0')+':00Z';
const base=()=>{const h=cartera({vl:{'2026-12-07':q,'2026-12-18':q}});Object.assign(h.s70meses['2026-12'],{fecha:'2026-12-07',partInicio:[256,32,32,80],valores:[2560,320,320,800]});delete h.vl['2026-12-04'];return h};
const plan=a=>a.datos().s70meses[mes];
// Todas las órdenes enviadas: es el punto común de los dos móviles.
async function enviadas(){const a=await cargar({datos:base(),hoy:hora(0)});await registra(a,2000,100);for(const c of plan(a).recomendacionR75.compras)await toca(a,mes,c.id,'env');return a.datos()}
const compra=(a,id,campos)=>toca(a,mes,id,'liq',{f,...campos});
test('N5 · World ejecutado en un móvil y Bond en otro: quedan los dos ejecutados',async()=>{
 const datos=await enviadas(),a=await cargar({datos,hoy:hora(5)}),b=await cargar({datos,hoy:hora(10)});
 await compra(a,'ap0',{n:'128',eur:'1280'});await compra(b,'ap3',{n:'40',eur:'400'});
 const A=a.t('exportar()'),B=b.t('exportar()');await a.importa(B);await b.importa(A);
 for(const x of [a,b]){assert.equal(plan(x).hechos.ap0,'L:'+f);assert.equal(plan(x).hechos.ap3,'L:'+f);assert.equal(x.t('NOW.inv'),5680);assert.match(x.$('dMsg').textContent,/se han unido/)}
 assert.deepEqual(a.datos().s70meses[mes].mov,b.datos().s70meses[mes].mov);
});
test('N5 · la misma orden con datos distintos no se elige sola: se avisa cuál es y el resto se une',async()=>{
 const datos=await enviadas(),a=await cargar({datos,hoy:hora(5)}),b=await cargar({datos,hoy:hora(10)});
 await compra(a,'ap0',{n:'128',eur:'1280'});await compra(b,'ap0',{n:'127,5',eur:'1280'});await compra(b,'ap3',{n:'40',eur:'400'});
 await a.importa(b.t('exportar()'));
 assert.equal(plan(a).mov.ap0[0].u,128,'se conserva lo del móvil');assert.equal(plan(a).hechos.ap3,'L:'+f,'Bond se une');
 assert.match(a.$('dMsg').hijos[0].textContent,/World/);assert.doesNotMatch(a.$('dMsg').textContent,/ya es tu copia/);
});
test('N5 · una compra deshecha no vuelve con una copia anterior; una compra nueva sí entra',async()=>{
 const datos=await enviadas(),a=await cargar({datos,hoy:hora(5)});await compra(a,'ap0',{n:'128',eur:'1280'});const vieja=a.t('exportar()'),conCompra=a.datos();
 const c=await cargar({datos:conCompra,hoy:hora(20)}),{boton}=await toca(c,mes,'ap0','undo');await toca(c,mes,'ap0','undo',{},boton);assert.equal(plan(c).hechos.ap0,'E:'+f);
 await c.importa(vieja);assert.equal(plan(c).hechos.ap0,'E:'+f,'lo deshecho después manda');
 const d=await cargar({datos:conCompra,hoy:hora(25)});await d.importa(c.t('exportar()'));assert.equal(plan(d).hechos.ap0,'E:'+f,'y también viaja al otro móvil');
 const e=await cargar({datos:c.datos(),hoy:hora(30)});await compra(e,'ap0',{n:'128',eur:'1280'});await c.importa(e.t('exportar()'));assert.equal(plan(c).hechos.ap0,'L:'+f);
});
test('N5 · el seguimiento de la orden no crea un conflicto si solo uno de los móviles la ejecutó',async()=>{
 const datos=await enviadas(),a=await cargar({datos,hoy:hora(5)}),b=await cargar({datos,hoy:hora(10)});await compra(b,'ap3',{n:'40',eur:'400'});
 const r={i:3,baseKey:'k',date:f,phase:'antes',active:true},ej={...r,execution:f,observed:f,price:null};
 a.g.localStorage.setItem(L,JSON.stringify({k:r}));b.g.localStorage.setItem(L,JSON.stringify({k:ej}));
 await a.importa(b.t('exportar()'));assert.equal(a.$('dMsg').hijos.length,0);assert.equal(JSON.parse(a.g.localStorage.getItem(L)).k.execution,f);
});
test('N5 · una copia antigua, sin fecha ni hora de envío guardadas aparte, no pisa la compra ni crea dudas',async()=>{
 const datos=await enviadas(),vieja=structuredClone(datos);for(const k of ['xpFechasEnvio','xpEnvios','xpEnviosOrigen','xpDeshechas'])delete vieja.s70meses[mes][k];
 const a=await cargar({datos,hoy:hora(5)});await compra(a,'ap0',{n:'128',eur:'1280'});const antes=plan(a);
 await a.importa({...a.t('exportar()'),colecciones:vieja});assert.deepEqual(plan(a),antes);assert.equal(a.$('dMsg').hijos.length,0);
 const b=await cargar({datos:vieja,hoy:hora(6)});await b.importa(a.t('exportar()'));assert.equal(plan(b).hechos.ap0,'L:'+f);assert.equal(plan(b).xpEnvios.ap3,antes.xpEnvios.ap3,'la hora que faltaba se completa');
});
