const assert=require('node:assert/strict'),q=require('../cuarentena.js');
const prices=[
 {date:'2026-12-07',v:[100,100,100,100]},
 {date:'2027-01-04',v:[102,103,101,99]},
 {date:'2027-01-06',v:[103,104,101,100]},
 {date:'2027-04-02',v:[108,106,100,102]},
 {date:'2028-01-03',v:[300,300,300,300]}
];
const closes=[{date:'2026-12-07',value:1000},{date:'2027-01-04',value:1040},{date:'2027-01-06',value:1045},{date:'2027-04-02',value:1080},{date:'2028-01-03',value:4000}];
const args={weights:q.SPECS[0].weights,prices,closes};
assert.equal(q.calculate({...args,today:'2026-12-06'}).state,'pending');
let r=q.calculate({...args,today:'2027-01-04'});
assert.ok(Math.abs(r.delta-1)<1e-10);assert.ok(Math.abs(r.eur-10)<1e-10);assert.equal(r.base,'2026-12-07');
r=q.calculate({...args,today:'2028-02-01'});assert.equal(r.date,'2027-04-02');assert.equal(r.state,'review');
assert.equal(q.calculate({...args,closes:closes.map(x=>({...x,legacy:true})),today:'2027-01-04'}).state,'missing');
assert.equal(q.calculate({...args,flows:[{date:'2027-01-05',value:100}],today:'2027-01-06'}).state,'missing');
r=q.calculate({...args,closes:closes.map(x=>x.date==='2027-01-04'?{...x,value:1140}:x),flows:[{date:'2027-01-04',value:100}],today:'2027-01-04'});
assert.ok(Math.abs(r.actual-4)<1e-10);assert.ok(Math.abs(r.eur-10)<1e-10);
r=q.calculate({...args,prices:prices.map(x=>x.date==='2027-01-04'?{...x,v:[100,null,100,100]}:x),today:'2027-01-04'});assert.equal(r.state,'base');
const quotes=prices.map(p=>({fecha:p.date,vl:p.v}));
const benchmark=q.nucleoSeries(quotes,()=>[8,0,0,2],'2027-01-04');
r=q.calculate({...args,benchmark,today:'2027-01-04'});assert.ok(Math.abs(r.ref-1.4)<1e-10);
const unitChanges=f=>f>='2027-01-04'?[1,0,0,9]:[8,0,0,2];
const bc=q.nucleoSeries(quotes,unitChanges,'2027-01-06');assert.ok(Math.abs(bc.rows[1].value-1.014)<1e-12);assert.ok(Math.abs(bc.rows[2].value-1.014*(103+900)/(102+891))<1e-12);
const noClose=q.nucleoSeries(quotes,f=>f>='2026-12-10'?[1,0,0,9]:[8,0,0,2],'2027-01-06');assert.equal(noClose.rows.length,1);assert.match(noClose.note,/sin los cuatro VL/);
assert.equal(q.nucleoSeries(quotes,()=>null,'2027-01-04').rows.length,0);
assert.equal(q.calculate({...args,benchmark:{rows:[]},today:'2027-01-04'}).state,'missing');
// Regla vigente: beneficio positivo y al menos +1 pp anualizado de ventaja, con el resultado completo.
const final=(actual,ref,extra={})=>({state:'review',date:'2027-12-30',elapsed:388,actual,ref,delta:actual-ref,eur:(actual-ref)*10,...extra});
assert.equal(q.review(final(4.7,5),'2028-01-01').label,'Revisar consolidación');
assert.equal(q.review(final(5.3,5),'2028-01-01').label,'Revisar consolidación'); // ventaja menor de 1 pp
assert.equal(q.review(final(-1,-5),'2028-01-01').label,'Revisar consolidación'); // gana al comparador, pero pierde dinero
assert.equal(q.review(final(7,5),'2028-01-01').label,'Revisar continuidad');
assert.equal(q.review(final(7,5,{partial:true}),'2028-01-01').label,'Revisar datos');
assert.equal(q.review(final(7,5,{date:'2027-12-20'}),'2028-01-01').label,'Revisar datos');
assert.equal(q.review({state:'review',delta:.3,eur:5,date:'2027-12-30'},'2028-01-01').label,'Revisar datos'); // faltan rentabilidades
assert.equal(q.review(final(7,5),'2027-12-30'),null);
assert.equal(q.getSpec({nombre:'Urbanitae'}),null);
assert.equal(q.getSpec({nombre:'Robeco',fondos:[]}).id,'robeco');
assert.equal(q.getSpec({nombre:'Rock',fondos:[]}).id,'rock');
const result=q.view({carts:[],quotes:[],docs:{},today:'2026-12-20',flows:{}});assert.equal(result.length,3);assert.ok(result.every(x=>x.c===null));
const two=q.view({carts:[{id:'one',nombre:'Rock'},{id:'two',nombre:'Rock'}],quotes:[],docs:{},today:'2026-12-20',flows:{}});assert.equal(two[1].c,null);
console.log('14 casos superados: cortes, flujos, Núcleo S70 real, base, datos faltantes, fechas y exclusión Urbanitae.');
let before=q.calculate({...args,today:'2026-12-20'});assert.equal(before.state,'base');assert.equal(before.base,'2026-12-07');
let frozen=q.calculate({...args,closes:[...closes,{date:'2026-12-18',value:1001}],prices:[...prices,{date:'2026-12-18',v:[100,100,100,100]}],frozenBase:'2026-12-07',today:'2027-01-04'});assert.equal(frozen.base,'2026-12-07');
// Un registro antiguo solo entra si es un cierre confirmado; uno reconstruido no llega a compararse.
const rebuilt=x=>q.calculate({...args,closes:closes.map(c=>({...c,legacy:true,exactQuote:true,...x})),today:'2027-01-04'});
for(const x of [{},{confirmed:false}]){const r=rebuilt(x);assert.equal(r.state,'missing');assert.equal(r.base,undefined);assert.match(r.note,/Falta el cierre/)}
const exact=rebuilt({confirmed:true});assert.equal(exact.base,'2026-12-07');assert.equal(exact.partial,false);assert.ok(Math.abs(exact.delta-1)<1e-10);
console.log('Inicio adelantado, base congelada y cierres sin confirmar rechazados.');

assert.equal(q.calculate({...args,closes:closes.filter(x=>x.date!==q.BASE),today:'2027-01-04'}).state,'missing');
assert.equal(q.calculate({...args,today:'2027-01-04',frozenBase:'2026-12-17'}).base,'2026-12-07');
console.log('Fecha única 07/12 y rechazo de sustitución por otra fecha: OK');
const older=[{date:'2026-12-04',v:[99,98,100,100]},...prices];
const olderCloses=[{date:'2026-12-04',value:970},...closes];
const oldest=q.firstCommon(olderCloses,older.map(p=>({fecha:p.date,vl:p.v})));
assert.equal(oldest,'2026-12-04');
const hist=q.calculate({...args,prices:older,closes:olderCloses,baseDate:oldest,today:'2027-01-04'});
assert.equal(hist.base,'2026-12-04');assert.equal(q.calculate({...args,prices:older,closes:olderCloses,today:'2027-01-04'}).base,'2026-12-07');
assert.equal(q.nucleoSeries(older.map(p=>({fecha:p.date,vl:p.v})),()=>[8,0,0,2],'2027-01-04',oldest).rows[0].date,oldest);
console.log('Histórico independiente de la evaluación oficial: OK');
