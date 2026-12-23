// N2 (casilla «Neto inferior definitivo» de la v71): lo invertido es el importe neto de MyInvestor, aunque sea menor que el pedido. Si falta, se dice y no se deduce. Datos ficticios.
const test=require('node:test'),assert=require('node:assert/strict');
const {cargar,cartera,registra,toca}=require('./app-simulada.cjs');
const q=[10,10,400,10],mes='2027-01',f='2026-12-24',J=x=>JSON.parse(JSON.stringify(x));
function base(){const h=cartera({vl:{'2026-12-07':q,'2026-12-18':q}});Object.assign(h.s70meses['2026-12'],{fecha:'2026-12-07',partInicio:[256,32,.1,80],valores:[2560,320,40,800],base:3720});delete h.vl['2026-12-04'];return h}
const plan=a=>a.datos().s70meses[mes];
// Todo va a Small-Cap y a los demás según S70; se usa la orden de Small-Cap, la que más diferencia deja.
async function enviado(){const a=await cargar({datos:base(),hoy:'2026-12-28T09:00:00Z'});await registra(a,1000,101);const c=plan(a).recomendacionR75.compras.find(x=>x.a===2);assert(c,'hay orden de Small-Cap');
 await toca(a,mes,'ap2','env');await toca(a,mes,'ap2','envf',{ef:'2026-12-22',eh:''});const u=Math.floor(c.centimos/400)/100;return{a,pedido:c.centimos/100,u,neto:Math.round(u*40000)/100}}
test('N2 · se guarda el neto real y el resto no queda ni invertido ni en tránsito',async()=>{
 const {a,pedido,u,neto}=await enviado(),antes=a.t('NOW.inv'),tran=a.t('NOW.tran');assert(neto<pedido);
 const r=await toca(a,mes,'ap2','liq',{eur:String(neto).replace('.',','),n:String(u).replace('.',','),f,vl:'400',final:true});assert.equal(r.aviso,'');
 assert.equal(plan(a).mov.ap2[0].eur,neto);assert.equal(plan(a).mov.ap2[0].vl,400,'el VL es el del justificante');
 assert.ok(Math.abs(a.t('NOW.inv')-antes-neto)<1e-9);assert.ok(Math.abs(tran-a.t('NOW.tran')-pedido)<1e-9);assert.ok(Math.abs(a.t('NOW.pnl'))<1e-9,'el resto devuelto no es pérdida');
 assert.ok(Math.abs(a.t('tramo99(inicio99(),{...VL.at(-1),fecha:"2026-12-24"}).gR'))<1e-9,'tampoco en el test de estrategias');
 assert.match(a.$('sSteps').innerHTML,/Sin invertir/);assert.equal(plan(a).aportacion,1000,'el plan y el reparto S70 no cambian');
 const b=await cargar({hoy:'2026-12-28T09:00:00Z'});await b.importa(a.t('exportar()'));assert.equal(plan(b)?.mov.ap2[0].eur,neto,b.$('dMsg').textContent);
});
test('N2 · sin importe neto, sin casilla o sin VL no se guarda y se dice; nunca más de lo pedido',async()=>{
 const {a,pedido,u,neto}=await enviado(),antes=J(plan(a)),n=String(u).replace('.',','),eur=String(neto).replace('.',',');
 for(const [campos,dice] of [[{eur:'',n,f,final:true},/[Ff]alta el importe neto/],[{eur,n,f,vl:'400'},/marca la casilla/],[{eur,n,f,final:true},/confirma el VL/],[{eur:String(pedido+50).replace('.',','),n,f,vl:'400',final:true},/no coincide/]]){
  assert.match((await toca(a,mes,'ap2','liq',campos)).aviso,dice);assert.deepEqual(plan(a),antes);}
});
