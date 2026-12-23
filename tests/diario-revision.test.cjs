const test=require('node:test');
const assert=require('node:assert/strict');
const {cargar,cartera,registra,elemento}=require('./app-simulada.cjs');
const fecha='2026-12-18',mes='2027-01',precio=[10,10,10,10];
function base(vl={}){
 const h=cartera({vl:{'2026-12-07':precio,[fecha]:precio,...vl}});
 h.s70meses['2026-12'].fecha='2026-12-07';delete h.vl['2026-12-04'];
 return h;
}
const plan=a=>a.datos().s70meses[mes];
async function registrar(euros=600,ipca='105,09'){
 const a=await cargar({datos:base()});
 await registra(a,euros,ipca);return a;
}
async function compra(a,dia){
 for(const [k,v] of Object.entries({uT:'compra',uF:dia,uFo:'0',uN:'10,000000',uE:'100,00'}))a.$(k).value=v;
 await a.$('fU').emite('submit');await a.espera();
}
// «veces»: toques seguidos en el mismo botón, para confirmar un aviso.
async function toca(a,accion,campos={},id='ap0',veces=1){
 const say=elemento('span');
 const box={querySelector:s=>{const k=/data-q="(\w+)"/.exec(s);if(k)return Object.hasOwn(campos,k[1])?{value:campos[k[1]],checked:campos[k[1]]===true}:null;return say},querySelectorAll:()=>[]};
 const b=Object.assign(elemento('button'),{dataset:{s:id,a:accion,m:mes},closest:s=>/button/.test(s)?b:box});
 for(;veces>0;veces--){say.textContent='';await a.$('sSteps').emite('click',{target:b});await a.espera()}return say.textContent;
}
test('A01 editar el importe cancela incluso una propuesta que se sigue calculando',async()=>{
 const a=await cargar({datos:base()});await a.carga('MERCADO94=');
 const cola=[];a.g.setTimeout=f=>{cola.push(f);return 1};
 a.$('pA').dispatchEvent=()=>{};a.$('pz94A').value='600';await a.$('pz94B').click();
 assert.ok(cola.length);a.$('pz94A').value='200';await a.$('pz94A').emite('input');
 while(cola.length)cola.shift()();
 assert.equal(a.$('pz94R').hijos.length,0);assert.equal(a.$('pA').value,'200');assert.equal(plan(a),undefined);
});
test('A02–05 una sola orden requiere importe completo y unidades inequívocas',async()=>{
 const a=await registrar();
 await toca(a,'env');const pendiente=plan(a);
 const campos={eur:'600,00',n:'54,545455',f:'2026-12-22'};
 for(const intento of [{eur:''},{eur:'300'},{eur:'600,001'},{n:'0.0000001'},{n:'0'},{t:'160'},{n:'54abc'},{n:'',t:'99'}]){
  assert.ok(await toca(a,'liq',{...campos,...intento}));assert.deepEqual(plan(a),pendiente);assert.equal(a.t('NOW.inv'),4000);
 }
 // 11 € por participación frente a un VL de 10 €: avisa (N3) y se guarda al confirmarlo.
 await toca(a,'liq',campos,'ap0',2);
 assert.equal(plan(a).mov.ap0[0].u,54.545455);assert.equal(a.t('NOW.inv'),4600);
});
test('A06 el IPCA admite coma decimal y rechaza el índice sin separador o malformado',async()=>{
 const a=await registrar('2.000');assert.equal(plan(a).aportacion,2000);assert.equal(plan(a).ipca,105.09);
 for(const valor of ['10509','105,123','10.5,09','105,09x'])assert.equal((await registrar(600,valor)).datos().s70meses[mes],undefined);
 const b=await cargar({datos:base(),hoy:'2027-01-26T09:00:00Z'});
 const campo={value:'10509'};b.$('pAtras').querySelector=()=>campo;
 await b.t("cerrarMeses(['2027-01'])");assert.equal(plan(b),undefined);
 campo.value='105,09';await b.t("cerrarMeses(['2027-01'])");assert.equal(plan(b).ipca,105.09);
});
test('A13, A52 el envío sin hora limita la ejecución y el resumen separa posiciones y cotizaciones',async()=>{
 const a=await registrar();await toca(a,'env');await toca(a,'envf',{ef:'2026-12-21',eh:''});
 await toca(a,'liq',{f:'2026-12-22',eur:'600',t:'160,000000'});
 assert.equal(plan(a).xpFechasEnvio.ap0,'2026-12-21');assert.equal(plan(a).xpEnvios.ap0,undefined);
 assert.ok(await toca(a,'liqf',{f:fecha}));assert.equal(plan(a).hechos.ap0,'L:2026-12-22');
 const x=a.t('exportar().calculado.ahora');assert.equal(x.fecha_posiciones,'2026-12-22');assert.equal(x.fecha_ultimo_vl,fecha);
 assert.equal(x.fechas_vl[0],fecha);assert.equal(x.sin_cierre_posterior.join(),'true,false,false,false');
});
test('A15 recuperar enero en febrero exige fechas históricas y usa solo ese cierre',async()=>{
 const a=await cargar({datos:base({'2027-02-25':[12,12,12,12]}),hoy:'2027-02-26T09:00:00Z'});
 await a.$('pAtras').emite('click',{target:{closest:()=>({dataset:{at:'si'},disabled:false})}});await a.espera();
 await registra(a,600,101);assert.equal(plan(a),undefined);
 a.$('pOrdenHistorica').value='2026-12-28';a.$('pCorteHistorico').value='2027-02-25';
 await registra(a,600,101);assert.equal(plan(a),undefined);
 a.$('pCorteHistorico').value=fecha;await registra(a,600,101);
 assert.equal(plan(a).fecha,fecha);assert.equal(plan(a).fechaOrden,'2026-12-28');assert.deepEqual(plan(a).valores,[1000,1000,1000,1000]);
 await toca(a,'env');assert.equal(plan(a).hechos.ap0,'E:2026-12-28');
});
test('A16–17 fecha válida de Madrid y bloqueo de borrado si el movimiento forma parte de un plan',async()=>{
 const a=await cargar({datos:base(),hoy:'2026-12-21T23:30:00Z'});
 for(const f of ['2026-12-23','2026-11-31']){await compra(a,f);assert.equal(a.t('NOW.inv'),4000)}
 await compra(a,'2026-12-15');assert.equal(a.t('NOW.inv'),4100);
 await registra(a,600,101);assert.equal(plan(a).partInicio[0],110);
 const b={dataset:{u:a.t('MU[0].id'),c:'1'}};
 await a.$('tU').emite('click',{target:{closest:()=>b}});await a.espera();
 assert.match(a.$('uMsg').textContent,/plan posterior/);assert.equal(a.t('NOW.inv'),4100);assert.equal(a.t('NOW.un[0]'),110);
});
test('A18 dos órdenes concurrentes se conservan, también tras ejecutar solo una',async()=>{
 const a=await registrar('2000,50'),compras=plan(a).recomendacionR75.compras;
 assert.equal(compras.length,2);
 await Promise.all(compras.map(c=>toca(a,'env',{},c.id)));
 assert.equal(a.t('NOW.tran'),2000.5);assert.equal(a.t('NOW.inv'),4000);
 const c=compras[0];await toca(a,'liq',{n:String(c.centimos/1000),eur:String(c.centimos/100),f:'2026-12-22'},c.id);
 assert.equal(a.t('NOW.tran'),compras[1].centimos/100);assert.equal(a.t('NOW.inv'),4000+c.centimos/100);
});
test('A18 anular con una versión anterior no borra el envío ni lo restaura tras anular',async()=>{
 const a=await registrar(),anterior=plan(a);
 await toca(a,'env');await assert.rejects(a.t('db').anularPlan(anterior));assert.equal(plan(a).hechos.ap0,'E:2026-12-22');
 await toca(a,'undo');const deshecho=plan(a);await a.$('pU').click();await a.$('pU').click();await a.espera();
 await assert.rejects(a.t('db').guardarOrden(deshecho,'ap0',{hechos:{ap0:'E:2026-12-22'}}));assert.equal(plan(a),undefined);
});
test('A51 los costes iniciales sin confirmar no generan un resultado y se pueden conciliar',async()=>{
 const h=base(),isin=['IE000ZYRH0Q7','IE000QAZP7L2','IE00B42W4L06','IE00B18GC888'];
 h.s70meses['2026-12'].comprasIniciales=isin.map(isin=>({isin,fecha:'2026-12-07',part:100,eurEstimado:1200}));
 const a=await cargar({datos:h});assert.equal(a.$('gInv').textContent,'N/D');assert.equal(a.t('NOW.W'),4000);
 await registra(a,600,101);assert.equal(plan(a),undefined);
 for(let i=0;i<4;i++)a.$('coI'+i).value='1.000,00';
 await a.$('fCo').emite('submit');assert.match(a.$('coMsg').textContent,/fecha de ejecución/);
 for(let i=0;i<4;i++)a.$('coF'+i).value='2026-12-07';
 await a.$('fCo').emite('submit');await a.espera();
 assert.equal(a.t('NOW.inv'),4000);assert.equal(a.t('NOW.pnl'),0);assert.equal(a.t('NOW.un.join()'),'100,100,100,100');
});
test('A14 la fecha máxima de llegada es el día de registro, no el día de ejecución',async()=>{
 const datos=(await registrar()).datos(),a=await cargar({datos,hoy:'2027-01-05T09:00:00Z'});
 await toca(a,'env');await toca(a,'envf',{ef:'2026-12-28',eh:'08:30'});
 await toca(a,'liq',{eur:'600',n:'60',f:'2026-12-30'});
 let inicio;const prev=a.g.setTimeout;
 a.$('liquidacionesXP').querySelector=()=>elemento();
 a.g.setTimeout=(fn,ms)=>{if(ms===800)inicio=fn;else return prev(fn,ms)};
 await a.carga('function syncL(');a.g.setTimeout=prev;inicio();
 const historial=JSON.parse(a.g.localStorage.getItem('motorPatrimonial.seguimientoLiquidaciones.v1'));
 const [r]=Object.values(historial);
 assert.equal(r.date,'2026-12-28');assert.equal(r.execution,'2026-12-30');assert.equal(r.observed,'2027-01-05');
 assert.ok(!r.realArrival);
});
test('El VL aplicado procede del justificante y queda separado del cierre',async()=>{
 const a=await registrar();await toca(a,'env');
 const campos={eur:'600,00',n:'54,545455',f:'2026-12-22'};
 assert.match(await toca(a,'liq',{...campos,vl:'10'}),/no cuadra/);
 assert.equal(a.t('NOW.inv'),4000);
 await toca(a,'liq',campos,'ap0',2);
 assert.equal(plan(a).mov.ap0[0].vl,null);
 assert.equal(a.t('entradas(0).at(-1).vl'),null);
 assert.match(a.$('sSteps').innerHTML,/Falta confirmar el VL/);
 await toca(a,'liqf',{f:campos.f,vl:'11,00'});
 assert.equal(plan(a).mov.ap0[0].vl,11);
 assert.equal(a.t('entradas(0).at(-1).vl'),11);
 assert.equal(a.t('OWN[0].at(-1).vl'),10);
 assert.equal(a.t('NOW.inv'),4600);
 const b=await registrar();await toca(b,'env');await toca(b,'liq',{...campos,vl:'11,00'},'ap0',2);
 assert.equal(plan(b).mov.ap0[0].vl,11);
 assert.equal(plan(b).mov.ap0[0].u,54.545455);
});
test('El neto definitivo requiere justificante y conserva el importe solicitado',async()=>{
 const a=await registrar();
 await toca(a,'env');
 const antes=plan(a),q={eur:'599,99',n:'59,999',f:'2026-12-22',vl:'10'};
 for(const intento of [q,{...q,final:true,vl:''},{...q,final:true,vl:'11'},{...q,final:true,n:'60,001',eur:'600,01'}]){
  assert.ok(await toca(a,'liq',intento));
  assert.deepEqual(plan(a),antes);
 }
 await toca(a,'liq',{...q,final:true});
 assert.equal(plan(a).mov.ap0[0].eur,599.99);
 assert.deepEqual(plan(a).recomendacionR75,antes.recomendacionR75);
 assert.equal(a.t('NOW.tran'),0);
 assert.equal(a.t('NOW.inv'),4599.99);
 assert.equal(a.t('conMovs().at(-1).aportacion'),599.99);
});
test('Un céntimo con justificante exige confirmación, persiste en copia y se elimina al corregir VL',async()=>{
 const a=await registrar();await toca(a,'env');
 const previo=plan(a),q={eur:'599,99',n:'60',f:'2026-12-22',final:true,vl:'10'};
 a.g.confirm=()=>false;
 assert.match(await toca(a,'liq',q),/Cancelado/);
 assert.deepEqual(plan(a),previo);
 a.g.confirm=()=>true;
 assert.match(await toca(a,'liq',{...q,vl:'10,0002'}),/no cuadra/);
 await toca(a,'liq',q);
 const x=plan(a).mov.ap0[0];
 assert.equal(x.desfaseConfirmado,1);
 assert.equal(x.eur,599.99);assert.equal(x.u,60);assert.equal(x.vl,10);
 const b=await cargar({datos:a.datos()});
 assert.equal(plan(b).mov.ap0[0].desfaseConfirmado,1);
 await toca(a,'liqf',{f:q.f,vl:'9,99983'});
 assert.equal(plan(a).mov.ap0[0].desfaseConfirmado,undefined);
 assert.equal(a.t('NOW.inv'),4599.99);
});
