const assert=require('node:assert/strict'),{test}=require('node:test');
const S=require('../escenarios.js'),Q=require('../cuarentena.js');
const {cargar,cartera}=require('./app-simulada.cjs');
const iso='2026-12-07',start=[10,10,10,10],old=[100,100,100,100],next=[200,200,200,200];
const dates=['2026-12-07','2026-12-08','2026-12-09','2027-01-29'];
const quotes=dates.map((fecha,i)=>({fecha,vl:start.map(x=>i>1?i===3?12:11:x)}));
const doc={origin:iso,created:iso,base:4000,prices:start,units:old,isin:['a','b','c','d'],ter:[.1,.1,.1,.1],flow:2000,points:[{d:iso,q:[1,1,1,1,1],eur:[4000,4000,4000,4000,4000]},{d:dates[3],q:[.8,.9,1.05,1.1,1.3],eur:[5200,5600,6200,6400,7200]}]};
const x={today:dates[3],quotes,confirmedQuotes:quotes,units:d=>d<dates[1]?old:next,isin:doc.isin,ter:doc.ter};
const near=(a,b)=>assert(Math.abs(a-b)<1e-8,a+' != '+b);
test('S70 daily series and scenario share the frozen return basis; deposits do not jump the line',()=>{
 const orig=JSON.stringify(doc),p=S.performanceView(doc,x,Q.nucleoSeries,1);
 assert.equal(p.performance,true);assert.equal(p.actual.length,4);near(p.actual[0].eur,0);near(p.actual[1].eur,0);near(p.actual[2].pct,10);near(p.actual[3].pct,20);
 near(p.curve[1].B,4000);near(p.curve[1].mid,200);near(p.curve[1].hi,1200);near(p.actual[3].eur,800);
 const alt=S.performanceView({...doc,flow:0,points:doc.points.map(v=>({...v,eur:v.q.map(q=>q*4000)}))},x,Q.nucleoSeries,1);
 assert.deepEqual(alt.curve,p.curve);assert.deepEqual(alt.actual,p.actual);assert.equal(JSON.stringify(doc),orig);
});
test('Incomplete close where units changed stops comparison, does not bridge or mutate the forecast',()=>{
 const p=S.performanceView(doc,{...x,quotes:[quotes[0],quotes[2],quotes[3]]},Q.nucleoSeries,1);
 assert.deepEqual(p.actual.map(x=>x.f),[iso]);assert(p.pending);assert.equal(p.curve.length,2);
 const corrected=S.performanceView(doc,{...x,confirmedQuotes:[{...quotes[0],vl:[10.1,10,10,10]},...quotes.slice(1)]},Q.nucleoSeries,1);
 assert.equal(corrected.actual.length,0);assert.equal(corrected.curve.length,0);assert.match(corrected.message,/corrigieron los VL/);
});
test('Main app uses the real reconciled index and frozen scenario, not the PNL chart',async()=>{
 const a=await cargar({datos:cartera({vl:{'2026-12-07':[10,10,10,10],'2026-12-08':[11,10,10,10]}}),hoy:'2026-12-09T08:00:00Z'});
 const snapshot=a.t('scenarioSnapshot112()');
 const verified={...doc,isin:Array.from(snapshot.isin),ter:Array.from(snapshot.ter)};
 a.g.XpScenarios.latestVerified=async()=>verified;
 const p=await a.g.XPHomeProjection194('scen',1);
 // Use a full 12-month verified scenario, instead of forcing a one-month fixture.
 assert.equal(p.actual.length,0);
 verified.points=Array.from({length:13},(_,i)=>i===0?doc.points[0]:{...doc.points[1],d:new Date(Date.UTC(2026,12+i,0)).toISOString().slice(0,10)});
 const b=await a.g.XPHomeProjection194('scen',1);
 assert.equal(b.performance,true);assert.equal(b.origin,iso);assert.equal(b.actual[0].eur,0);near(b.actual[1].pct,2.5);
 assert.equal(b.curve[0].B,4000);assert.equal(b.curve[12].B,4000);assert.equal(b.monthly,undefined);
 assert.equal(a.datos().s70meses['2026-12'].base,4000);
});
