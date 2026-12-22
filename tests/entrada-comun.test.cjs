// Regla del titular (22/12/2026): el 07/12/2026 es la fecha común de entrada de todos los fondos.
// Si falta ese cierre, la app lo dice; no toma el primer cierre como si el dinero hubiera entrado ese día.
const assert=require('node:assert/strict'),{cargar,cartera}=require('./app-simulada.cjs');
const plano=[10,10,10,10],F=['2026-12-07','2026-12-08','2026-12-09'],J=x=>JSON.parse(JSON.stringify(x));
const ver="homeSeries142(false).map(q=>[q.f.slice(8),q.W,q.B])",avisa="[...sinBase95(CARTS,VLD,XpFlows.live(flowDocs())).values()]";
const datos=(c,precios,mov={})=>{const d=cartera({vl:Object.fromEntries(F.map(f=>[f,plano])),extra:{carteras:{c},movimientos:mov}});F.forEach((f,i)=>{for(const k in precios)if(precios[k][i])d.vl[f].otros[k]=precios[k][i]});return d};
const robo=(f={},c={})=>({id:'r',nombre:'Robo',tipo:'Roboadvisor',creado:Date.parse('2026-12-08'),...c,fondos:[{id:'fr',nombre:'Saldo',part:1,coste:500,...f}]});
const solo=[['07',4000,4000],['08',4000,4000],['09',4000,4000]];
(async()=>{
 const ve=async(d)=>{const a=await cargar({datos:d});return [J(a.t(ver)),J(a.t(avisa)),a]};
 // Con el 07/12 apuntado, lo invertido está completo desde el primer día. Ni la fecha de alta ni «heredado.inicio» son una entrada.
 let [s,n]=await ve(datos(robo({}, {heredado:{inicio:'2026-12-08'}}),{fr:[480,490,500]}));
 assert.deepEqual(s,[['07',4480,4500],['08',4490,4500],['09',4500,4500]]);assert.deepEqual(n,[]);
 // Falta el 07/12: sin salto el 08/12 y con aviso.
 let a;[s,n,a]=await ve(datos(robo({}, {heredado:{inicio:'2026-12-08'}}),{fr:[0,490,500]}));
 assert.deepEqual(s,solo,'sin entrada deducida');assert.deepEqual(n,['Robo']);
 // El libro dice que el dinero entró antes del 07/12: tampoco.
 [s,n]=await ve(datos(robo(),{fr:[0,490,500]},{m:{account:'r',kind:'in',date:'2026-11-02',money:50000,ts:1}}));assert.deepEqual(s,solo);assert.deepEqual(n,['Robo']);
 // Compra apuntada después: entra entonces.
 [s,n]=await ve(datos(robo({aportes:[{fecha:'2026-12-08',importe:500}]}),{fr:[0,490,500]}));assert.deepEqual(s,[['07',4000,4000],['08',4490,4500],['09',4500,4500]]);assert.deepEqual(n,[]);
 [s,n]=await ve(datos(robo(),{fr:[0,490,500]},{m:{account:'r',kind:'in',date:'2026-12-08',money:50000,ts:1}}));assert.deepEqual(s[1],['08',4490,4500]);assert.deepEqual(n,[]);
 // Cartera de fondos: el aviso dice cuál falta. Un fondo nuevo se da de alta con la fecha de su compra.
 const c={id:'c',nombre:'Mía',tipo:'',creado:1,fondos:[{id:'fa',nombre:'A',part:10,coste:100},{id:'fb',nombre:'B',part:5,coste:50}]};
 [s,n]=await ve(datos(c,{fa:[10,10,10],fb:[0,10,10]}));assert.deepEqual(s,solo);assert.deepEqual(n,['Mía (B)']);
 const uno={...c,fondos:[c.fondos[0]]};[s,n,a]=await ve(datos(uno,{fa:[10,10,10]}));
 a.t("SEL='c';OED=null;0");for(const[k,v]of Object.entries({ofN:'B',ofI:'',ofP:5,ofC:'50',ofD:'2026-12-09'}))a.$(k).value=String(v);await a.$('fO').emite('submit');await a.espera();
 const d=a.datos();d.vl['2026-12-09'].otros[d.carteras.c.fondos[1].id]=10;[s,n]=await ve(d);assert.deepEqual(s,[['07',4100,4100],['08',4100,4100],['09',4150,4150]]);assert.deepEqual(n,[]);
 // Cuarentena nombra el cierre que falta.
 const q=await cargar({datos:datos(robo({}, {nombre:'Robo Rock'}),{fr:[0,490,500]})});assert.match(q.$('qList').innerHTML,/Falta el cierre del 07\/12\/2026 de: Robo Rock\./);
 console.log('PASS: el 07/12/2026 es la entrada común y la app no deduce otra');
})().catch(e=>{console.error(e);process.exit(1)});
