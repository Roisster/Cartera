const test=require('node:test'),assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const X=require('../xp-shadow-s10.js'),{cargar,cartera}=require('./app-simulada.cjs');
const iso=n=>new Date(Date.UTC(2027,0,1+n)).toISOString().slice(0,10);
const days=Array.from({length:26},(_,j)=>iso(j+3)).filter(d=>![0,6].includes(new Date(d).getUTCDay()));
const cycle={first:days[0],limit:iso(29),ops:[days,days,days,days],ip:100,amount:0,marks:[1,1,1,1],vix:18};
const lines=days=>[3,3,2,1].map((j,i)=>({i,send:days[0],exec:days[j],via:'N'}));
const sample=(units,base=10)=>X.init({units,base,w:.8});
const plan=(s,g,r=cycle)=>X.schedule(s,r,g,X.allocate(s,r),lines(days));
const near=(x,y)=>assert(Math.abs(x-y)<1e-8,x+' ≠ '+y);
test('Shadow S10 · banda estricta y prioridad de la nómina, objetivo previo y presupuesto',()=>{
 const s=sample([690,30,80,200]);
 for(const g of [0,5,8])assert.equal(plan(s,g).pairs.length,0);
 const ss=sample([691,29,80,200]);
 assert.equal(plan(ss,5).pairs.length,1);
 const r={...cycle,amount:10001},a=X.allocate(ss,r);
 assert(a.drift<.05);assert.equal(plan(ss,5,r).pairs.length,0);
 assert(a.cents.reduce((x,y)=>x+y)<=10001);
 near(a.goal[0],.64);
 near(a.w,8*a.col/3);
 assert.throws(()=>X.allocate(s,{...r,amount:-1}));
 assert.throws(()=>X.allocate(s,{...r,vix:null}));
});
test('Shadow S10 · prioridad del VIX, freno, 80/10/10 y sin aplazamiento',()=>{
 const s=sample([900,50,50,0]),r={...cycle,amount:60000,vix:30.01};
 const a=X.allocate(s,r);
 assert(a.miedo);assert.equal(a.cents[3],0);
 assert.equal(plan(s,8,r).pairs.length,0);
 assert(!X.allocate(s,{...r,vix:30}).miedo);
 const l=lines(days);l[0]={i:0,send:days[1],exec:days[4],via:'K'};
 assert.throws(()=>X.schedule(s,r,5,a,l),/freno/);
 const risk=X.allocate(sample([900,50,50,0],16),r);
 assert(risk.col<.1&&!risk.miedo&&risk.cents[3]>0);
 assert.deepEqual(X.allocate(sample([0,0,0,0],0),r).cents,[48000,6000,6000,0]);
});
test('Shadow S10 · cinco y ocho aperturas de destino para iShares, sin anticipar VL, caja en tránsito',()=>{
 const s=sample([710,10,80,200]);
 for(const g of [5,8]){
  const r={...cycle,ops:[days,days.filter((_,k)=>k!==3),days,days]},p=plan(s,g,r),t=p.pairs[0];
  assert.equal(p.pairs.length,1);assert(!t.sw);
  assert.deepEqual([t.i,t.j,t.gap,t.sell,t.buy,t.book],[0,1,g,days[1],days[2+g],days[4+g]]);
  const error=()=>assert.fail('lectura anticipada');
  assert.equal(X.settle(s,p,t.send,error).transit,0);
  const mid=X.settle(s,p,t.sell,(i,d)=>i===0&&d===t.sell?2:error());
  near(mid.transit,140);near(mid.units[0],640);near(X.value(mid,[2,1,1,1]),1710);
  const final=X.settle(s,p,t.book,i=>i===0?2:4);
  near(final.units[1],45);assert.equal(final.transit,0);assert.equal(final.n,1);
  assert.throws(()=>X.settle(s,p,t.book,()=>undefined),/Falta el VL/);
  assert.equal(s.units[0],710);
 }
 assert.equal(plan(s,0).pairs.length,0);
});
test('Shadow S10 · Vanguard en ambas direcciones con VL común, se respetan fondos ocupados',()=>{
 for(const s of [sample([640,80,10,270]),sample([640,80,150,130])]){
  const p=plan(s,8),t=p.pairs[0];assert(t.sw&&t.gap===0&&t.sell===t.buy);
  const end=X.settle(s,p,t.book,()=>1);assert.equal(end.switches,1);near(X.value(end,cycle.marks),1000);
 }
 const s=sample([200,200,200,400]),p=plan(s,8,{...cycle,amount:20000});
 assert(p.skipped.length>0&&p.pairs.length>0);
 const busy={};for(const b of p.buys)busy[b.i]=b.book;
 for(const t of p.pairs){
  assert(t.book<cycle.limit);
  for(const i of [t.i,t.j]){assert(!busy[i]||busy[i]<t.send);busy[i]=t.book}
 }
 const end=X.settle(s,p,cycle.limit,()=>1);near(X.value(end,cycle.marks),1200);
});
test('Shadow S10 · nómina fijada una sola vez, cierres incompletos, integridad de flujos y recarga',()=>{
 const seed={day:iso(0),units:[710,10,80,200],base:10,w:.8};
 const history=cycle.ops.map((op,i)=>[seed.day,...op].map(d=>[d,d>=days[8]&&i===1?2:1]));
 const r={seed,history,today:days.at(-1),plans:[cycle],stored:{},make:states=>states.map((s,k)=>plan(s,[0,5,8][k]))};
 const x=X.replay(r);assert.equal(x.rows[0].balance,1010);
 near(x.rows[1].delta,70);near(x.rows[2].delta,0);
 const copy=JSON.parse(JSON.stringify(x.next));
 const saved={...r,stored:copy,make(){assert.fail('decisión repetida')}};
 assert.deepEqual(X.replay(saved).rows,x.rows);
 assert.throws(()=>X.replay({...saved,plans:[{...cycle,amount:1}]}),/cambió/);
 assert.throws(()=>X.replay({...saved,history:history.map((v,i)=>i===0?v.filter(([d])=>d!==days[1]):v)}),/Falta el VL/);
 assert.throws(()=>X.replay({...saved,today:days[3]}),/cambió/);
 assert.throws(()=>X.replay({...r,seed:{...seed,marks:[1,1,1,2]}}),/VL de partida/);
 const start=X.replay({...r,today:days[0]});
 const early=X.replay({...saved,stored:start.next,today:days[3]});
 near(early.rows[1].transit,70);near(early.rows[2].balance,1000);
 assert.throws(()=>X.replay({...r,plans:[cycle,cycle]}),/incompatibles/);
});
test('Shadow S10 · aislamiento de la aplicación, interfaz y rutas offline',async()=>{
 const data=cartera({vl:{'2026-12-07':[10,10,10,10],'2026-12-23':[11,10,9,10],'2026-12-24':[20,20,20,20]}});
 data.vl['2026-12-24'].provisional=true;
 const app=await cargar({datos:data,hoy:'2026-12-29T10:00:00Z'});
 const before=app.datos(),snapshot=app.t('JSON.stringify([SM,RR,NOW])');
 const ls=app.g.localStorage;ls.setItem('xp.115.fecha.2027-01','protegida');ls.setItem('xp.shadow.s10.v1.1','legacy-cached');
 app.g.XpNomina={payday:m=>m+'-28'};app.g.XPPlan115={};app.g.XpCortesVL={};
 app.t('renderTest94()');await app.espera();
 const ui=app.$('shadowS10').innerHTML;
 assert.match(ui,/XP-BRAIN v120-S10/);assert.match(ui,/Saldo común del/);
 for(const price of ['332.910,97','376.630,40','377.102,60'])assert(!ui.includes(price),'No backtests in prospective UI');
 assert.equal(app.t('JSON.stringify([SM,RR,NOW])'),snapshot);
 assert.deepEqual(app.datos(),before);
 assert.equal(ls.getItem('xp.115.fecha.2027-01'),'protegida');assert.equal(ls.getItem('xp.shadow.s10.v1.1'),'legacy-cached');
 assert.equal(JSON.parse(ls.getItem('xp.shadow.s10.v2.1')).seed.day,'2026-12-23');
 assert.deepEqual(JSON.parse(ls.getItem('xp.shadow.s10.v2.1')).seed.marks,[11,10,9,10]);
 assert.equal(app.t('shadowS10Inputs().readActual(JSON.parse(localStorage.getItem("xp.shadow.s10.v2.1")).seed,"2026-12-23",0,[])'),4000);
 assert.equal(app.t('shadowS10Inputs().readActual(JSON.parse(localStorage.getItem("xp.shadow.s10.v2.1")).seed,"2026-12-23",100,[])'),null);
 for(const f of ['sw.js','index.html']){
  const text=fs.readFileSync(path.join(__dirname,'..',f),'utf8');
  assert(text.includes('./xp-shadow-s10.css?v=1'));assert(text.includes('./xp-shadow-s10.js?v=3'));
 }
});

test('Shadow S10 · no calcula señales retrospectivas ni modifica el registro sellado',async()=>{
 const app=await cargar({datos:cartera({vl:{'2026-12-07':[10,10,10,10],'2026-12-23':[11,10,9,10]}}),hoy:'2027-01-29T10:00:00Z'});
 const ls=app.g.localStorage;
 app.g.XpNomina={payday:m=>m+'-28',calendar:()=>({first:'2027-01-28',limit:'2027-02-26',days:['2027-01-28']})};
 app.g.XPPlan115={};app.g.XpCortesVL={nowMadrid:()=>({fecha:'2027-01-29',min:660}),open:()=>true};
 app.t('renderTest94()');await app.espera();
 const cache=ls.getItem('xp.shadow.s10.v2.1');assert(cache);
 const ctx=app.t('shadowS10Inputs()');
 ctx.sm.push({mes:'2027-02',creado:20270128,guardado:'2027-01-28',aportacion:200,ipca:100,x9:{mesVix:'2026-12',regla:'X09-A-MES-v1',vix:18}});
 assert.throws(()=>app.g.XPShadowS10.live(ctx,()=>{}),/No se fijó la señal antes del corte/);
 assert.equal(ls.getItem('xp.shadow.s10.v2.1'),cache,'Sin escritura ni reconstrucción posterior');
});

test('Shadow S10 · déficit frente a aportaciones reales en cierres comunes, sin nóminas nuevas',()=>{
 const seed={day:"2026-12-01",units:[100,0,0,0],base:10,ipca:100,w:.8,marks:[10,10,10,10]};
 const history=[0,1,2,3].map(i=>[["2026-12-01",10],["2026-12-02",i===0?8:10],["2026-12-03",i===0?9:10]]);
 const x=X.replay({seed,history,today:"2026-12-03",plans:[],stored:{},make(){assert.fail('sin nómina')}});
 for(const r of x.rows){near(r.balance,900);near(r.deficit,-.1);near(r.worstDeficit,-.2)}
});
