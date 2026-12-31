const test=require('node:test'),a=require('node:assert/strict'),S=require('../escenarios.js'),Q=require('../cuarentena.js'),{cargar,cartera}=require('./app-simulada.cjs');
const base='2026-12-18',before='2026-12-21',c23='2026-12-23',gap='2026-12-24',c29='2026-12-29',c30='2026-12-30';
const old=[100,100,100,100],px=[10,10,10,10];
const close=(fecha,vl)=>({fecha,vl});
const quotes=[close(base,px),close(before,px),close(c23,px),close(c29,[11,10,10,10])];
const doc={origin:base,created:base,base:4000,prices:px,units:old,isin:['a','b','c','d'],ter:[.1,.1,.1,.1],flow:2000,points:[{d:base,q:[1,1,1,1,1],eur:[4000,4000,4000,4000,4000]},...Array.from({length:12},(_,i)=>({d:new Date(Date.UTC(2027,i+1,0)).toISOString().slice(0,10),q:[.8,.9,1.05,1.1,1.3],eur:[3200,3600,4200,4400,5200]}))]};
const buy={date:gap,units:[0,0,10,0],value:100},newU=[100,100,110,100];
const near=(x,y)=>a.ok(Math.abs(x-y)<1e-8,`${x} != ${y}`);
test('XP-SCEN reuses reconciled flows, preserves frozen quantiles and avoids fake closes',()=>{
 const x={today:c30,quotes:quotes.slice(0,2),confirmedQuotes:quotes,trackingQuotes:quotes,units:d=>d>=gap?newU:old,isin:doc.isin,ter:doc.ter,readFlows:(f,g)=>f===c23?[buy]:[]};
 const original=JSON.stringify(doc),p=S.performanceView(doc,x,Q.nucleoSeries,12);
 a.deepEqual(p.actual.map(x=>x.f),[base,before,c23,c29]);a.equal(p.pending,false);a.equal(p.estimated,true);
 near(p.actual.at(-1).eur,4000*100/(4000+100*5/6));a.match(p.message,/estimada/);
 a.equal(JSON.stringify(doc),original);
 a.deepEqual(p.curve,S.performanceView(doc,{...x,trackingQuotes:undefined},Q.nucleoSeries,12).curve);
 const invalid=S.performanceView(doc,{...x,readFlows:()=>[]},Q.nucleoSeries,12);
 a.equal(invalid.actual.at(-1).f,c23);a.equal(invalid.pending,true);a.match(invalid.message,/24\/12/);
});
test('App: confirmed later executions recover earlier closes without relaxing new-issue eligibility',async()=>{
 const plan={mes:'2027-01',fecha:before,guardado:'2026-12-22',creado:Date.parse('2026-12-22T07:00:00Z'),valores:[1000,1000,1000,1000],partInicio:old,aportacion:200,ipca:100,sinTraspasos:true,x9:{regla:'X09-A-MES-v1',vix:20,col:.3,miedo:false,mesVix:'2026-11'},hechos:{ap2:'L:2026-12-24',ap0:'L:2026-12-30'},mov:{ap2:[{i:2,s:1,f:gap,eur:100,u:10,vl:10,vlConfirmado:true,manual:true,ts:Date.parse('2026-12-24T10:00:00Z')}],ap0:[{i:0,s:1,f:c30,eur:110,u:10,vl:11,vlConfirmado:true,manual:true,ts:Date.parse('2026-12-30T10:00:00Z')}]},recomendacionR75:{version:'R75',calculo:'R80',compras:[{id:'ap0',a:0,centimos:10000},{id:'ap2',a:2,centimos:10000}],cajaCentimos:0,vl:[0,1,2,3].map(()=>({fecha:before,vl:10})),ipca:{mes:'2026-11',estado:'definitivo',nivel:100}}};
 plan.aportacion=210;plan.recomendacionR75.compras[0].centimos=11000;
 const data=cartera({vl:{[base]:px,[before]:px,[c23]:px,[gap]:px,[c29]:[11,10,10,10]},meses:{'2027-01':plan}});data.vl[gap].propios=[2,3];
 const app=await cargar({datos:data,hoy:'2026-12-31T10:00:00Z'});
 const x=app.t('scenarioSnapshot112()');
 a.ok(!x.quotes.some(q=>q.fecha===c29),'original eligibility must stay strict');a.ok(x.trackingQuotes.some(q=>q.fecha===c29));a.ok(!x.trackingQuotes.some(q=>q.fecha===gap));
 const saved={...doc,isin:Array.from(x.isin),ter:Array.from(x.ter)};const pre=JSON.stringify(saved),dataBefore=app.datos();
 app.g.XpScenarios.latestVerified=async()=>saved;
 const p=await app.g.XPHomeProjection194('scen',1);
 a.equal(p.actual.at(-1).f,c29);a.equal(p.pending,false);a.equal(p.estimated,true);
 near(p.actual.at(-1).eur,4000*100/(4000+100*5/6));a.equal(JSON.stringify(saved),pre);
 a.deepEqual(app.datos(),dataBefore);
 // Still-open order: the same historical gap must remain blocked.
 const unresolved=structuredClone(data);unresolved.s70meses['2027-01'].hechos.ap0='E:2026-12-22';delete unresolved.s70meses['2027-01'].mov.ap0;
 const app2=await cargar({datos:unresolved,hoy:'2026-12-31T10:00:00Z'});
 app2.g.XpScenarios.latestVerified=async()=>saved;
 const q=await app2.g.XPHomeProjection194('scen',1);
 a.equal(q.actual.at(-1).f,before);a.equal(q.pending,true);
 a.match(q.message,/23\/12/);
});
test('Monthly estimated bridge is labelled, never treated as an exact scenario hit',()=>{
 const d='2027-01-29',x={today:d,quotes:[...quotes,close(d,[12,10,10,10])],confirmedQuotes:[...quotes,close(d,[12,10,10,10])],units:f=>f>=gap?newU:old,isin:doc.isin,ter:doc.ter,readFlows:(f,g)=>f===c23?[buy]:[]};
 const t=S.track({...doc,points:doc.points.map((p,i)=>i===1?{...p,d}:p)},x,Q.nucleoSeries);
 a.equal(t.rows[0].d,d);a.equal(t.rows[0].zone,'Estimado');a.equal(t.rows[0].estimated,true);
 a.ok(t.rows[0].v>1);
});
