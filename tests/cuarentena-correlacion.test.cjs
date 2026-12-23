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

// La vista entrega cada pareja; sin 52 semanas usa la estimación y luego la medida propia.
const carts=[{id:'s',nombre:'Robeco',fondos:[{id:'r',isin:'LU0329355670',part:1}]},{id:'k',nombre:'Rock',tipo:'Roboadvisor',fondos:[{id:'k1',part:1}]},{id:'v',nombre:'Revolut',tipo:'Roboadvisor',fondos:[{id:'v1',part:1}]}];
const make=n=>{const N=serie(n,0),E=serie(n,1),V=serie(n,2);return N.map((p,i)=>({fecha:p.date,vl:[p.value,E[i].value,p.value,p.value],otros:{r:E[i].value,k1:p.value,v1:V[i].value}}))};
const view=n=>{const quotes=make(n);return q.view({carts,quotes,docs:{},today:quotes.at(-1).fecha,flows,unitsAt:()=>[1,0,0,0]})};
for(const x of view(3)){assert.equal(x.corr.length,x.id==='robeco'?4:3);for(const c of x.corr){assert.equal(c.measured,false);assert.equal(c.weeks,3);assert.notEqual(c.value,null)}}
const full=view(56),get=(a,b)=>full.find(x=>x.id===a).corr.find(c=>c.id===b);
assert.ok(get('robeco','em').measured&&get('robeco','em').value>.999);assert.ok(get('rock','nucleo').value>.999);
assert.equal(get('rock','revolut').value.toFixed(10),get('revolut','rock').value.toFixed(10));
assert.ok(q.view({carts:[],quotes:[],docs:{},today:'2026-12-20',flows}).every(x=>x.corr.every(c=>c.weeks===0)));
console.log('OK · correlación propia y estimada, y criterios de quitar, seguir o invertir más');
