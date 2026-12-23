// Correlación y criterios de Cuarentena. Datos ficticios.
const assert=require('node:assert/strict'),flows=require('../movimientos.js'),q=require('../cuarentena.js');
const day=(n,from='2026-12-07')=>new Date(Date.parse(from)+n*864e5).toISOString().slice(0,10);
// Serie semanal con ruido determinista
const wave=(i,k)=>Math.sin(i*1.7+k)*.02+Math.cos(i*.61+k*2)*.015;
const serie=(n,k,sign=1,lag=0)=>{let v=100;return Array.from({length:n},(_,i)=>({date:day(i*7+lag),value:i?v*=1+sign*wave(i,k):v}))};
const A=serie(56,0);
assert.ok(Math.abs(q.correlation(A,A).value-1)<1e-12);
assert.ok(q.correlation(A,serie(56,0,-1)).value<-.95);
assert.ok(Math.abs(q.correlation(A,serie(56,1.4)).value)<.95);
assert.equal(q.correlation(A.slice(0,51),A).value,null);assert.equal(q.correlation(A.slice(0,51),A).weeks,51); // muestra corta
assert.equal(q.correlation(A,serie(56,0,1,1)).weeks,0); // sin fechas comunes no hay medida
assert.equal(q.correlation(A,A.map(p=>({...p,value:100}))).value,null); // comparador plano
assert.equal(q.correlation(A.filter((_,i)=>i%2===0),A).value,null);
const daily=A.flatMap(p=>[p,{date:day(1,p.date),value:p.value*1.01}]);
assert.equal(q.correlation(daily,daily).weeks,56); // un cierre por semana
assert.deepEqual([[.95,.99],.9,.77,.2,null].map(q.corrLabel),['Casi lo mismo','Casi lo mismo','Parecido','Distinto','']);

const res=(actual,ref,extra={})=>({state:'review',date:'2027-12-31',elapsed:365,actual,ref,delta:actual-ref,eur:1,series:[{va:1000}],...extra});
const act=(a,b,id,e)=>q.verdict(res(a,b,e),id).action;
assert.equal(act(5.99,5,'robeco'),'remove');assert.equal(act(6,5,'robeco'),'stay');
assert.equal(act(7.99,5,'robeco'),'stay');assert.equal(act(8,5,'robeco'),'more');
assert.equal(act(-1,-9,'robeco'),'remove'); // gana al comparador, pero pierde dinero
assert.equal(act(23.5,20,'revolut'),'stay'); // +3,5 pp que se explican por su mayor riesgo
assert.ok(q.verdict(res(23.5,20),'revolut').riskPP<0);
assert.equal(act(27.5,20,'revolut'),'more');
assert.equal(act(50,0,'rock',{elapsed:364}),'wait');assert.equal(q.verdict(res(5,0,{elapsed:14}),'rock').daysLeft,351);
assert.equal(act(50,0,'rock',{partial:true}),'wait');assert.equal(q.verdict({state:'missing'},'rock').action,'wait');
assert.equal(q.verdict(res(6,5),'rock').stayEUR,10);assert.equal(q.verdict(res(6,5),'rock').moreEUR,30);
assert.equal(q.review(res(9,5),'2028-01-01','robeco').label,'Revisar ampliación');
assert.equal(q.review(res(7,5),'2028-01-01','robeco').label,'Revisar continuidad');
assert.equal(q.review(res(5,5),'2028-01-01','robeco').label,'Revisar consolidación');

// Cada producto lleva solo la correlación con su comparador; sin 52 semanas usa la estimación y luego la medida propia.
const carts=[{id:'s',nombre:'Robeco',fondos:[{id:'r',isin:'LU0329355670',part:1}]},{id:'k',nombre:'Rock',tipo:'Roboadvisor',fondos:[{id:'k1',part:1}]},{id:'v',nombre:'Revolut',tipo:'Roboadvisor',fondos:[{id:'v1',part:1}]}];
const make=n=>{const N=serie(n,0),E=serie(n,1),V=serie(n,2);return N.map((p,i)=>({fecha:p.date,vl:[p.value,E[i].value,p.value,p.value],otros:{r:E[i].value,k1:p.value,v1:V[i].value}}))};
const view=n=>{const quotes=make(n);return q.view({carts,quotes,docs:{},today:quotes.at(-1).fecha,flows,unitsAt:()=>[1,0,0,0]})};
assert.deepEqual(view(3).map(x=>[x.id,x.corr.id,x.corr.value]),[['robeco','em',[.95,.99]],['rock','nucleo',.99],['revolut','nucleo',.99]]);
for(const x of view(3)){assert.equal(x.corr.measured,false);assert.equal(x.corr.weeks,3)}
const full=view(56),get=a=>full.find(x=>x.id===a).corr;
assert.ok(get('robeco').measured&&get('robeco').value>.999);assert.ok(get('rock').value>.999);
assert.ok(get('revolut').measured&&get('revolut').value<.95);
assert.ok(q.view({carts:[],quotes:[],docs:{},today:'2026-12-20',flows}).every(x=>x.corr.weeks===0));
// Candidato al Núcleo: sin dinero, desde el primer cierre común y sin inventar VL.
const raw={},qs=make(3);qs.forEach((x,i)=>{raw[x.fecha]={fecha:x.fecha,...(i?{euVL:20+i}:{})}});
const cand=o=>q.candidates({quotes:qs,docs:raw,today:qs.at(-1).fecha,flows,...o})[0];
assert.equal(cand().calc.base,qs[1].fecha);assert.ok(Math.abs(cand().calc.actual-100*(22/21-1))<1e-9);
assert.ok(Math.abs(cand().calc.ref-100*(qs[2].vl[0]/qs[1].vl[0]-1))<1e-9);assert.equal(cand().corr.value,.85);assert.equal(cand().corr.measured,false);
assert.equal(cand({docs:{}}).calc.state,'missing');
assert.equal(cand({docs:{...raw,[qs[1].fecha]:{...raw[qs[1].fecha],provisional:true}}}).calc.base,qs[2].fecha);
assert.equal(cand({quotes:qs.map((x,i)=>i===1?{...x,propios:[1,2,3]}:x)}).calc.base,qs[2].fecha);
// S&P 500: campo propio, sin mezclarse con Europa.
const us=o=>q.candidates({quotes:qs,docs:raw,today:qs.at(-1).fecha,flows,...o})[1];
assert.equal(us().calc.state,'missing'); // hay VL de Europa, pero ninguno del S&P 500
const both={...raw,[qs[2].fecha]:{...raw[qs[2].fecha],usVL:12}};
assert.equal(us({docs:both}).calc.base,qs[2].fecha);assert.equal(cand({docs:both}).calc.base,qs[1].fecha);
assert.deepEqual([us().rule,us().corr.value,us().corr.measured],['EEUU',.99,false]);
console.log('OK · correlación propia y estimada, y criterios de quitar, seguir o invertir más');
