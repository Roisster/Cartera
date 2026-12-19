const assert=require('node:assert/strict'),q=require('../cuarentena.js');
const prices=[
 {date:'2026-12-17',v:[100,100,100,100]},
 {date:'2027-01-04',v:[102,103,101,99]},
 {date:'2027-01-06',v:[103,104,101,100]},
 {date:'2027-04-02',v:[108,106,100,102]},
 {date:'2028-01-03',v:[300,300,300,300]}
];
const closes=[{date:'2026-12-17',value:1000},{date:'2027-01-04',value:1040},{date:'2027-01-06',value:1045},{date:'2027-04-02',value:1080},{date:'2028-01-03',value:4000}];
const args={weights:q.SPECS[0].weights,prices,closes};
assert.equal(q.calculate({...args,today:'2026-12-19'}).state,'pending');
let r=q.calculate({...args,today:'2027-01-04'});
assert.ok(Math.abs(r.delta-1)<1e-10);assert.ok(Math.abs(r.eur-10)<1e-10);assert.equal(r.base,'2026-12-17');
r=q.calculate({...args,today:'2028-02-01'});assert.equal(r.date,'2027-04-02');assert.equal(r.state,'review');
assert.equal(q.calculate({...args,closes:closes.map(x=>({...x,legacy:true})),today:'2027-01-04'}).state,'missing');
assert.equal(q.calculate({...args,flows:[{date:'2027-01-05',value:100}],today:'2027-01-06'}).state,'missing');
r=q.calculate({...args,closes:closes.map(x=>x.date==='2027-01-04'?{...x,value:1140}:x),flows:[{date:'2027-01-04',value:100}],today:'2027-01-04'});
assert.ok(Math.abs(r.actual-4)<1e-10);assert.ok(Math.abs(r.eur-10)<1e-10);
r=q.calculate({...args,prices:prices.map(x=>x.date==='2027-01-04'?{...x,v:[100,null,100,100]}:x),today:'2027-01-04'});assert.equal(r.state,'base');
r=q.calculate({...args,weights:q.SPECS[1].weights,today:'2027-01-04'});assert.ok(Math.abs(r.ref-(.78*2-.22))<1e-10);
r=q.calculate({...args,weights:q.SPECS[2].weights,today:'2027-01-04'});assert.ok(Math.abs(r.ref-1.98)<1e-10);
assert.equal(q.getSpec({nombre:'Urbanitae'}),null);
assert.equal(q.getSpec({nombre:'Robeco',fondos:[]}).id,'robeco');
assert.equal(q.getSpec({nombre:'Rock',fondos:[]}).id,'rock');
const result=q.view({carts:[],quotes:[],docs:{},today:'2026-12-20',flows:{}});assert.equal(result.length,3);assert.ok(result.every(x=>x.c===null));
const two=q.view({carts:[{id:'one',nombre:'Rock'},{id:'two',nombre:'Rock'}],quotes:[],docs:{},today:'2026-12-20',flows:{}});assert.equal(two[1].c,null);
console.log('14 casos superados: cortes, flujos, proxies, base, datos faltantes, fechas y exclusión Urbanitae.');
let before=q.calculate({...args,today:'2026-12-20'});assert.equal(before.state,'base');assert.equal(before.base,'2026-12-17');
let frozen=q.calculate({...args,closes:[...closes,{date:'2026-12-18',value:1001}],prices:[...prices,{date:'2026-12-18',v:[100,100,100,100]}],frozenBase:'2026-12-17',today:'2027-01-04'});assert.equal(frozen.base,'2026-12-17');
let provisional=q.calculate({...args,closes:closes.map(x=>({...x,legacy:true,exactQuote:true})),today:'2027-01-04'});assert.equal(provisional.base,'2026-12-17');assert.equal(provisional.partial,true);assert.match(provisional.note,/reconstruidas/);
console.log('Inicio adelantado, base congelada y cierres reconstruidos controlados.');
