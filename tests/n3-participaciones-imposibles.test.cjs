// N3: la app avisa si las participaciones no cuadran con el importe y el VL. Datos ficticios.
const test=require('node:test'),assert=require('node:assert/strict');
const {cargar,cartera,registra,toca}=require('./app-simulada.cjs');
const q=[10,10,10,10],mes='2027-01',f='2026-12-22',J=x=>JSON.parse(JSON.stringify(x));
const base=()=>{const h=cartera({vl:{'2026-12-07':q,'2026-12-18':q}});h.s70meses['2026-12'].fecha='2026-12-07';delete h.vl['2026-12-04'];return h};
const plan=a=>a.datos().s70meses[mes];
async function enviado(){const a=await cargar({datos:base()});await registra(a,600,101);await toca(a,mes,'ap0','env');return a}
test('N3 · el total escrito en «nuevas» avisa, sugiere el error y no se guarda al primer toque',async()=>{
 const a=await enviado(),antes=J(plan(a)),r=await toca(a,mes,'ap0','liq',{eur:'600',n:'160',f});
 assert.match(r.aviso,/no cuadran/);assert.match(r.aviso,/total/);assert.deepEqual(plan(a),antes);assert.equal(a.t('NOW.W'),4000,'la orden sin ejecutar no es patrimonio');
 // Si cambia algo, vuelve a comprobarse: el segundo toque solo confirma lo mismo que se avisó.
 assert.match((await toca(a,mes,'ap0','liq',{eur:'600',n:'161',f},r.boton)).aviso,/no cuadran/);assert.deepEqual(plan(a),antes);
 await toca(a,mes,'ap0','liq',{eur:'600',n:'60',f},r.boton);assert.equal(plan(a).mov.ap0[0].u,60);assert.equal(a.t('NOW.W'),4600);
});
test('N3 · las nuevas escritas en «total» también avisan y lo confirmado se guarda',async()=>{
 const a=await enviado(),campos={eur:'600',t:'101',f},r=await toca(a,mes,'ap0','liq',campos);
 assert.match(r.aviso,/no cuadran/);await toca(a,mes,'ap0','liq',campos,r.boton);assert.equal(plan(a).mov.ap0[0].u,1);
});
test('N3 · una compra normal no avisa, aunque el VL aplicado sea de otro día',async()=>{
 const a=await enviado();assert.equal((await toca(a,mes,'ap0','liq',{eur:'600',n:'58,82',f})).aviso,'');assert.equal(plan(a).mov.ap0[0].u,58.82);
});
