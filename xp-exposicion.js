/* Exposición informativa. Composición publicada por cada gestora al 30/11/2026.
   Los importes actuales se reciben del mismo NOW.v que la tabla del Núcleo.
   Las posiciones publicadas son parciales; no se atribuye el resto a países/empresas. */
(function(host){
'use strict';
const DATE='2026-11-30';
const SOURCES=[
 {isin:'IE000ZYRH0Q7',name:'World',url:'https://www.blackrock.com/es/particulares/productos/345277/'},
 {isin:'IE000QAZP7L2',name:'Emergentes',url:'https://www.blackrock.com/es/particulares/productos/345276/ishares-emerging-markets-index-fund-ie'},
 {isin:'IE00B42W4L06',name:'Small Cap',url:'https://www.vanguard.co.uk/professional/product/fund/equity/9159/global-small-cap-index-fund-eur-acc'},
 {isin:'IE00B18GC888',name:'Global Bond',url:'https://www.vanguard.co.uk/professional/product/fund/bond/9197/global-bond-index-fund-eur-hedged-acc'}
];
// Fuente: columna Fondo, no benchmark. No se asigna a una región el resto de países no publicados.
const COUNTRIES=[
 [['Estados Unidos',72.76],['Japón',5.64],['Reino Unido',3.52],['Canadá',3.42],['Suiza',2.36],['Francia',2.28],['Alemania',2.05],['Australia',1.54],['Países Bajos',1.21],['España',.93],['Efectivo/derivados',.23],['Otros',4.05]],
 [['Taiwán',27.23],['China',20.16],['Corea del Sur',18.24],['India',14.09],['Brasil',3.76],['Sudáfrica',3],['Arabia Saudita',2.5],['México',1.78],['Emiratos Árabes Unidos',1.58],['Polonia',1.18],['Otros',6.48]],
 [['Estados Unidos',62.98],['Japón',12.38],['Reino Unido',4.14],['Canadá',3.95],['Australia',3.44],['Suecia',1.78],['Suiza',1.51],['Israel',1.37],['Alemania',1.24],['Francia',1.23],['Noruega',.86],['Italia',.83],['Singapur',.74],['Dinamarca',.69],['Hong Kong',.50]],
 [['Estados Unidos',48.28],['Japón',5.89],['Francia',5.52],['Alemania',5.17],['Reino Unido',4.52],['Canadá',4.14],['Italia',3.65],['Supranacional',3.21],['España',2.57],['Australia',2],['Corea del Sur',1.68],['Países Bajos',1.33],['Bélgica',1.08],['Suiza',.90],['China',.90]]
];
// Diez posiciones por fondo: agrupar las clases de acción del mismo emisor.
// No añadir exposición corporativa vía deuda: no está en esta lista de acciones.
const COMPANIES=[
 [['Apple',5.98],['NVIDIA',4.04],['Microsoft',3.98],['Amazon',2.91],['Alphabet',2.01],['Broadcom',1.70],['Meta',1.62],['Alphabet',1.59],['Tesla',1.37],['Eli Lilly',1.29]],
 [['TSMC',15.56],['Samsung Electronics',6.18],['SK Hynix',4.79],['Tencent',2.57],['Alibaba',1.81],['MediaTek',1.60],['China Construction Bank',1.00],['HDFC Bank',.99],['ICICI Bank',.89],['Samsung Electronics',.86]],
 [['US Foods',.23045],['Viatris',.22115],['Tenet Healthcare',.21548],['Royal Gold',.20392],['Woodward',.19873],['Guardant Health',.19512],['ITT',.19106],['Rubrik',.17797],['Reinsurance Group of America',.17082],['Unity Software',.16582]]
];
const GROUPS={
 'América del Norte':['Estados Unidos','Canadá'],
 'Europa':['Reino Unido','Suiza','Francia','Alemania','Países Bajos','España','Polonia','Suecia','Noruega','Italia','Dinamarca','Bélgica'],
 'Asia-Pacífico':['Japón','Australia','Taiwán','China','Corea del Sur','India','Singapur','Hong Kong'],
 'Latinoamérica':['Brasil','México'],
 'Oriente Medio y África':['Sudáfrica','Arabia Saudita','Emiratos Árabes Unidos','Israel'],
 'Otros / sin desglose':['Otros','Supranacional','Efectivo/derivados']
};
const byCountry=new Map(Object.entries(GROUPS).flatMap(([g,keys])=>keys.map(k=>[k,g])));
const sum=a=>a.reduce((s,n)=>s+n,0);
function weights(values,solo=false){
 if(!Array.isArray(values)||values.length!==4||values.some(v=>!Number.isFinite(v)||v<0))return null;
 const v=values.map((n,i)=>solo&&i===3?0:n),total=sum(v);
 return total>0?{total,w:v.map(n=>n/total)}:null;
}
const add=(m,key,val)=>m.set(key,(m.get(key)||0)+val);
const order=m=>Array.from(m,([name,pct])=>({name,pct})).sort((a,b)=>b.pct-a.pct||a.name.localeCompare(b.name,'es'));
function regions(values,solo=false){
 const x=weights(values,solo);if(!x)return null;
 const countries=new Map(),groups=new Map();
 COUNTRIES.forEach((list,i)=>{
  if(!x.w[i])return;
  // Los valores de países se publican con redondeo, en el caso de Vanguard
  // sobre exposición de valores (sin ciertos efectivos/derivados).
  // Mantener los pesos publicados y dejar el residual en Otros.
  const s=sum(list.map(([,p])=>p));
  const scale=s>100?100/s:1;
  for(const [name,p] of list)add(countries,name,p*scale*x.w[i]);
  if(s<100)add(countries,'Otros',(100-s)*x.w[i]);
 });
 for(const [name,p] of countries)add(groups,byCountry.get(name)||'Otros / sin desglose',p);
 return {countries:order(countries),regions:order(groups),total:x.total};
}
function companies(values,solo=false){
 const x=weights(values,solo);if(!x)return null;
 const m=new Map();
 COMPANIES.forEach((list,i)=>{if(x.w[i]>0)for(const [name,p] of list)add(m,name,p*x.w[i])});
 const rows=order(m).map(r=>({...r,eur:r.pct*x.total/100}));
 return {rows,coverage:sum(rows.map(r=>r.pct)),total:x.total};
}
const api={DATE,SOURCES,regions,companies};
if(typeof module==='object')module.exports=api;else host.XpExposicion=api;
})(typeof window==='undefined'?globalThis:window);
