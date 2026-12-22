// Fallo 10: anular un plan no puede borrar compras ya enviadas o ejecutadas.
const assert=require('node:assert/strict'),{cargar,cartera}=require('./app-simulada.cjs');
const plan=(hechos,mov)=>({'2027-01':{mes:'2027-01',fecha:'2026-12-18',valores:[1000,1000,1000,1000],partInicio:[100,100,100,100],aportacion:1000,ipca:100,sinTraspasos:true,creado:2,hechos,mov}});
const L={ap0:'L:2026-12-21',ap1:'L:2026-12-21',ap2:'L:2026-12-21',ap3:'L:2026-12-21'},M=Object.fromEntries([0,1,2,3].map(i=>['ap'+i,[{i,s:1,f:'2026-12-21',eur:100,u:10,ts:3}]]));
const anula=async(h,m)=>{const a=await cargar({datos:cartera({vl:{'2026-12-18':[10,10,10,10]},meses:plan(h,m)})});for(let i=0;i<2;i++){await a.$('pU').click();await a.espera()}return a};
(async()=>{
 let a=await anula(L,M);assert.equal(a.t('SM.length'),2,'Con órdenes ejecutadas no se borra');assert.match(a.$('pMsg').textContent,/ejecutada/);assert.match(a.$('pMsg').textContent,/World/);
 a=await anula({ap0:'E:2026-12-21'},{});assert.equal(a.t('SM.length'),2,'Con una orden enviada no se borra');assert.match(a.$('pMsg').textContent,/enviada/);
 a=await anula({},{});assert.equal(a.t('SM.length'),1,'Sin órdenes marcadas sí se anula');
 console.log('PASS: anular un plan nunca borra compras reales');
})().catch(e=>{console.error(e);process.exit(1)});
