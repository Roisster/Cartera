// Fallo 7: comprar más de un fondo que ya tienes multiplicaba también los días anteriores por las participaciones nuevas.
const assert=require('node:assert/strict'),{cargar,cartera}=require('./app-simulada.cjs');
const ver="homeSeries142(false).map(q=>[q.f.slice(8),q.W,q.B])",J=x=>JSON.parse(JSON.stringify(x)),plano=[10,10,10,10];
const PR={'2026-12-07':10,'2026-12-11':11,'2026-12-15':12,'2026-12-16':13};
const datos=(f,tipo='')=>{const d=cartera({vl:Object.fromEntries(Object.keys(PR).map(k=>[k,plano])),extra:{carteras:{c:{id:'c',nombre:'Mía',tipo,creado:1,fondos:[{id:'fa',nombre:'A',part:10,coste:100,...f}]}}}});for(const k in PR)d.vl[k].otros.fa=PR[k];return d};
const antes=[['07',4100,4100],['11',4110,4100]],despues=[['15',4240,4220],['16',4260,4220]];
(async()=>{
 // Comprar desde la app: editar el fondo, con la fecha de la compra.
 const a=await cargar({datos:datos({})});assert.deepEqual(J(a.t(ver)).slice(0,2),antes);
 const edita=async(app,part,coste,fecha)=>{app.t("SEL='c';OED='fa';0");for(const[k,v]of Object.entries({ofN:'A',ofI:'',ofP:part,ofC:coste,ofD:fecha}))app.$(k).value=String(v);await app.$('fO').emite('submit');await app.espera()};
 await edita(a,20,220,'2026-12-15');
 assert.deepEqual(J(a.t(ver)),antes.concat(despues),'los días anteriores no cambian');
 assert.deepEqual(J(a.t("serieOtra(CARTS[0]).map(p=>[p.W,p.B])")),[[100,100],[110,100],[240,220],[260,220]],'gráfica de la cartera');
 assert.equal(a.t("valCart(CARTS[0]).V"),260);assert.equal(a.t("valCart(CARTS[0]).I"),220);
 // Vender también conserva el pasado; vender todo no congela la gráfica.
 await edita(a,0,0,'2026-12-16');assert.deepEqual(J(a.t(ver)),antes.concat([['15',4240,4220],['16',4000,4000]]),'venta total');
 // Sin fecha es una corrección: vale para todo el histórico.
 const b=await cargar({datos:datos({})});await edita(b,20,200,'');assert.deepEqual(J(b.t(ver))[0],['07',4200,4200]);assert.equal(b.t("CARTS[0].fondos[0].partHist"),undefined);
 // Las compras antiguas sin unidades exigen conciliación. Documentarlas recupera los mismos saldos.
 const dos={part:20,coste:220,aportes:[{fecha:'2026-12-07',importe:100},{fecha:'2026-12-15',importe:120}]};
 for(const t of ['','Roboadvisor']){const c=await cargar({datos:datos(dos,t)});
  assert.match(c.$('atenL').innerHTML,/faltan participaciones históricas/);
  assert.deepEqual(J(c.t(ver)),Object.keys(PR).map(d=>[d.slice(8),4000,4000]),'Se excluye el fondo incompleto '+t);
  assert.equal(c.t("valCart(CARTS[0]).V"),260);
  const completo=await cargar({datos:datos({...dos,partHist:[{fecha:'2026-12-15',part:20,anterior:10,coste:220,costeAnterior:100}]},t)});
  assert.deepEqual(J(completo.t(ver)),antes.concat(despues),'compras con sus unidades '+t)}
 // Compra apuntada pero participaciones sin actualizar: no se inventan.
 const e=await cargar({datos:datos({...dos,part:10})});assert.equal(e.t("XpFlows.unidadesDe(CARTS[0].fondos[0],VLD)('2026-12-07')"),null);
 console.log('PASS: una compra o una venta no cambia los días anteriores');
})().catch(e=>{console.error(e);process.exit(1)});
