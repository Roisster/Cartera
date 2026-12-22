// Fallo 15: «Tu Núcleo real» en % se diluía con las órdenes sin ejecutar. El % mide solo lo invertido; los euros no cambian.
const assert=require('node:assert/strict'),{cargar,cartera}=require('./app-simulada.cjs');
const cerca=(a,b,m)=>assert(Math.abs(a-b)<1e-6,`${m}: ${a} en vez de ${b}`);
const vl={'2026-12-07':[10,10,10,10],'2026-12-18':[10,10,10,10],'2026-12-21':[11,11,11,11],'2026-12-22':[12.1,12.1,12.1,12.1]};
const plan=(eje={})=>({'2027-01':{mes:'2027-01',fecha:'2026-12-18',valores:[1000,1000,1000,1000],partInicio:[100,100,100,100],aportacion:4000,ipca:100,sinTraspasos:true,creado:2,hechos:{},mov:{},...eje}});
const T="tramo99(inicio99(),VL.at(-1))",hoy='2026-12-23T09:00:00Z';
(async()=>{
 const a=await cargar({datos:cartera({vl,meses:plan()}),hoy}),L=JSON.parse(a.t("JSON.stringify(RR.at(-1).lines.map(l=>[l.id,l.a,l.importe]))"));
 cerca(a.t(T+'.rR'),.21,'pendiente');cerca(a.t(T+'.gR'),840,'euros');cerca(a.t('NOW.pnl'),840,'resultado');assert.equal(a.t(T+'.okR'),true);
 // Ejecutadas todas el mismo día, a 11: ganan lo mismo que el resto desde ese día.
 const eje=(f,p)=>plan({hechos:Object.fromEntries(L.map(l=>[l[0],'L:'+f])),mov:Object.fromEntries(L.map(([id,i,eur])=>[id,[{i,s:1,f,eur,u:eur/p,ts:3}]]))});
 const b=await cargar({datos:cartera({vl,meses:eje('2026-12-21',11)}),hoy});cerca(b.t(T+'.rR'),.21,'ejecutadas el 21/12');cerca(b.t(T+'.gR'),840+400,'euros con la compra');
 // Una sola orden ejecutada.
 const m=eje('2026-12-21',11)['2027-01'];for(const l of L.slice(1)){delete m.hechos[l[0]];delete m.mov[l[0]]}
 const c=await cargar({datos:cartera({vl,meses:{'2027-01':m}}),hoy});cerca(c.t(T+'.rR'),.21,'una de varias');
 // Coincide con el % de la gráfica del Núcleo.
 for(const x of [a,b,c])cerca(x.t('(()=>{const v=base106(serieEuros()).vl;return v.at(-1)/v[0]-1})()'),.21,'gráfica del Núcleo');
 console.log('PASS: las órdenes sin ejecutar no diluyen el % del Núcleo real');
})().catch(e=>{console.error(e);process.exit(1)});
