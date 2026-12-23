// Fallo 16: la tarjeta de P1 aplica cada aportación registrada con sus reglas selladas (R80.1): S70 reparte según el riesgo y la pasiva repite 64/8/8/20.
// Los resultados esperados salen del motor original de P1 (en Python) con estos mismos precios, planes e IPCA, todos inventados.
const assert=require('node:assert/strict'),{cargar}=require('./app-simulada.cjs');
const vl={"2026-12-15":[10.0953,11.068,12.1275,10.5334],
 "2027-01-01":[9.1117,10.6085,10.7094,10.6018],
 "2027-01-05":[9.2771,10.3639,10.6595,10.5728],
 "2027-02-02":[9.4605,9.9427,11.0718,10.5343],
 "2027-02-04":[9.5807,9.8311,11.0215,10.4931],
 "2027-03-05":[9.8399,10.5061,11.2793,10.4239],
 "2027-03-08":[9.8131,10.4056,11.3517,10.421],
 "2027-03-31":[9.3259,10.1564,11.9477,10.4197],
 "2027-04-02":[9.4359,9.9565,11.9371,10.4244],
 "2027-04-30":[8.9287,9.5627,11.6853,10.5112],
 "2027-05-04":[9.2318,9.6553,11.4173,10.4686],
 "2027-06-07":[9.7731,9.6059,10.6844,10.442],
 "2027-06-09":[9.547,9.446,10.6515,10.474],
 "2027-06-18":[9.5905,9.4327,10.851,10.5056]};
const plan=[["2027-01","2027-01-04","232.82","105.28"],["2027-02","2027-02-03","946.61","105.30"],["2027-03","2027-03-07","774.98","105.60"],["2027-04","2027-04-01","643.21","105.59"],["2027-05","2027-05-03","1140.11","105.84"],["2027-06","2027-06-08","1134.68","105.77"]]; // mes, día de registro, aportación, IPCA
const compras=[[[19351,1026,2904,0],[14900,1862,1862,4656]],[[15244,4372,1969,73074],[60583,7572,7572,18932]],[[61838,7186,8297,175],[49598,6199,6199,15499]],[[54740,6202,3377,0],[41165,5145,5145,12864]],[[60306,7908,6025,39770],[72967,9120,9120,22802]],[[22626,6920,11005,72915],[72619,9077,9077,22693]]]; // céntimos por fondo: [S70, pasiva]
const fin={S70:7885.224179,PASIVA:7886.591946,coste:[8044.05, 8044.03]};
const datos=n=>{const V={},m={'2026-12':{mes:'2026-12',fecha:'2026-12-04',valores:[1000,1000,1000,1000],partInicio:[100,100,100,100],base:4000,ipca:105.91,aportacion:0,sinTraspasos:true,hechos:{},creado:1}};
 for(const [f,v] of Object.entries({'2026-12-04':[10,10,10,10],...vl}))V[f]={fecha:f,vl:v,propios:[0,1,2,3],otros:{},ts:1};
 for(const [mes,dia,a,ip] of plan.slice(0,n))m[mes]={mes,fecha:Object.keys(V).filter(x=>x<dia).sort().at(-1),valores:[1000,1000,1000,1000],partInicio:[100,100,100,100],aportacion:+a,ipca:+ip,sinTraspasos:true,hechos:{ap0:'L:'+dia},mov:{ap0:[{i:0,s:1,f:dia,eur:+a,u:+a/10}]},creado:Date.parse(dia+'T09:00:00Z')};
 return{s70:{config:{soloAportacionHasta:'2030-12'}},s70meses:m,vl:V,carteras:{},proyecciones:{},movimientos:{}}};
const cent=(a,b,t)=>assert(Math.abs(a-b)<.005,t+': '+a+' en vez de '+b);
(async()=>{
 const hoy=Object.keys(vl).at(-1)+'T21:00:00Z';
 let a=await cargar({datos:datos(6),hoy}),r=JSON.parse(a.t('JSON.stringify(p1Libros99())'));
 assert.equal(r.planes.length,6);r.planes.forEach((p,i)=>assert.deepEqual([p.S70,p.PASIVA],compras[i],p.mes));
 for(const [i,k] of ['S70','PASIVA'].entries())cent(r[k].valor,fin[k],k),cent(r[k].coste,fin.coste[i],'coste '+k);
 // Sin aportaciones nuevas, las dos siguen iguales.
 a=await cargar({datos:datos(0),hoy});r=JSON.parse(a.t('JSON.stringify(p1Libros99())'));assert.equal(r.S70.valor,r.PASIVA.valor);assert.equal(r.S70.coste,3171.75);
 // Si falta un dato, se detiene y lo dice.
 const sin=datos(2);sin.s70meses['2027-02'].ipca=null;a=await cargar({datos:sin,hoy});r=JSON.parse(a.t('JSON.stringify(p1Libros99())'));assert.equal(r.planes.length,1);assert.match(r.falta,/Falta el IPCA/);
 console.log('PASS: P1 aplica las aportaciones igual que su motor original');
})().catch(e=>{console.error(e);process.exit(1)});
