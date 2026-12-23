const {test}=require('node:test'),assert=require('node:assert/strict');
const {cargar,cartera}=require('./app-simulada.cjs');
const date=i=>{let t=Date.parse('2026-12-07');while(i>0){t+=864e5;if(![0,6].includes(new Date(t).getUTCDay()))i--}return new Date(t).toISOString().slice(0,10)};
test('D1 uses prior comparable closes without moving graph origin; both charts',async()=>{
 const vl={};for(let i=0;i<12;i++)vl[date(i)]=Array(4).fill(10+(i%2)*.05);
 const a=await cargar({datos:cartera({vl}),hoy:'2026-12-22T09:00:00Z'});await a.carga('XP-REC visual experimental');
 const original=JSON.stringify(a.datos());
 for(const [scope,rows,warm] of [['nucleo','coreHeatRows(serieEuros())','coreWarmupRows(coreHeatRows(serieEuros()))'],['main','homeSeries142(false)','mainWarmupRows(homeSeries142(false))']]){
  const R=a.t(rows),W=a.t(warm),v=a.g.XpRecVisual,st=a.g.localStorage,s=v.evaluate(R,a.g.XpRecovery,'2026-12-22');
  assert.equal(s.points.length,12,scope);assert.equal(s.points[0].f,'2026-12-07');assert.equal(W.length,1,scope);
  const x=v.agHistory(s,W,R[0]);assert.equal(x.warmup,1,scope);assert.equal(x.points[0].f,'2026-12-04');assert.equal(x.points[1].value,100);assert.equal(x.last.value,s.last.value);
  const hv=v.agView(x,st,scope,'2026-12-22');assert.ok(hv.cells.length>=2,scope);assert.match(hv.notice,/1 cierre común anterior/);
  const stored=v.agRead(st).find(r=>r.scope===scope);assert.equal(stored.historyStart,'2026-12-04');assert.equal(stored.origin,'2026-12-22');
  const bytes=JSON.stringify(stored);v.agTrack(x,st,scope,'2026-12-22');assert.equal(JSON.stringify(v.agRead(st).find(r=>r.scope===scope)),bytes);
 }
 a.$('gTot95').clientWidth=320;a.$('gTot95').clientHeight=240;a.t('COREHEAT=true;drawTot95()');assert.match(a.$('gTot95').innerHTML,/data-rec-heat-aggregate/);assert.match(a.$('gTot95').innerHTML,/7 dic/);assert.doesNotMatch(a.$('gTot95').innerHTML,/4 dic/);
 a.$('home114Graph').clientWidth=320;a.$('home114Graph').clientHeight=240;a.t('homeRecVisual=true;drawHome114()');assert.match(a.$('home114Graph').innerHTML,/data-rec-heat-aggregate/);assert.match(a.$('home114Graph').innerHTML,/7 dic/);assert.doesNotMatch(a.$('home114Graph').innerHTML,/4 dic/);
 assert.equal(JSON.stringify(a.datos()),original);
});
test('Warmup excludes gaps, flow changes, estimated, and scope mismatch',async()=>{
 const a=await cargar({});await a.carga('XP-REC visual experimental');const v=a.g.XpRecVisual;
 const base={f:'2026-12-07',W:100,B:100,byAccount:{s70:{W:100,B:100}}},s={points:[{f:base.f,value:100}],last:{f:base.f,value:100},block:''};
 const old={...base,f:'2026-12-04',W:99};
 for(const p of [{...old,f:'2026-12-03'},{...old,B:99},{...old,noClose:true},{...old,estimated:true},{...old,provisional:true},{...old,byAccount:{s70:{W:99,B:90}}},{...old,byAccount:{other:{W:99,B:100}}}])assert.equal(v.agHistory(s,[p],base),s);
 assert.equal(v.agHistory(s,[old],base).points[0].value,99);
 assert.equal(v.agHistory({...s,block:'no'},[old],base).warmup,undefined);
});
