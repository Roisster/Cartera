const test=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),E=require('../xp-entry.js'),G=require('../xp-entry-geometry.js'),Core=require('../xp-core-index.js');
const src=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8'),g={};vm.runInContext(src.slice(src.indexOf('function giros177('),src.indexOf('const slot=document.createElement'))+'this.engine=engine',vm.createContext(g));
const series=g.engine.sets.map(q=>Array.from(q[0],x=>[x[0],x[1]]));
function fixture(day){const s=series.map(a=>a.filter(q=>q[0]<day)),sig=s.map((p,i)=>g.engine.run(i,p,[]).filter(q=>q.em<day).at(-1)),display=Core.build(s,[],[],day);return {series:s,signals:sig,day,display,amounts:[320,40,40,100]}}
test('public cut: loss of upper rail, floor breached, opposite hypothesis with confirmed contacts and future heat consistency',()=>{
 const f=fixture('2026-12-28'),base=E.evaluate({...f,display:null}),r=E.evaluate(f),v=r.displayGeometry,q=G.find(v);
 assert.equal(JSON.stringify(r.decisions),JSON.stringify(base.decisions),'pure visual geometry cannot change EV');
 assert.equal(r.recommendation,base.recommendation);assert.equal(v.last,f.display.series.at(-1)[1]);
 assert.ok(q.principal&&q.principal.slope>0&&q.principal.lostCeiling&&q.principal.breach);
 assert.equal(q.selected?.direction,-1);assert.ok(q.selected.lowTouches.length>=1&&q.selected.highTouches.length>=1);
 assert.ok(q.selected.lowTouches.length+q.selected.highTouches.length>=3&&q.selected.heat.inside>=.32);
 assert.ok([...q.selected.lowTouches,...q.selected.highTouches].every(c=>c.day<f.day));
 assert.ok(q.selected.hi>q.selected.lo&&q.selected.start<0);
 const snapshot=JSON.stringify(q);for(let n of [22,66,126])for(let dark of [true,false]){
  const svg=G.graphic(v,q,r,dark,n);assert.match(svg,/data-channel-role="principal"/);assert.match(svg,/data-channel-role="hipotesis"/);assert.match(svg,/data-historical-contact="true"/);assert.doesNotMatch(svg,/NaN|Infinity|undefined/);
 }
 assert.equal(JSON.stringify(q),snapshot)
 const extra=E.evaluate({...f,series:f.series.map(a=>a.concat([['2099-01-01',999999]])),display:{...f.display,series:f.display.series.concat([['2099-01-01',999999]])}});
 assert.deepEqual(extra.displayGeometry,v);assert.deepEqual(G.find(extra.displayGeometry),q)
 if(process.env.XP_PREVIEW_PATH)fs.writeFileSync(process.env.XP_PREVIEW_PATH,G.graphic(v,q,r,true,126))
})
test('causal hypotheses, no drawn unsupported scenario, zoom does not refit',()=>{
 for(const day of ['2025-11-28','2026-02-27','2026-06-26','2026-09-28','2026-10-28']){
  const f=fixture(day),r=E.evaluate(f);if(!r.displayGeometry)continue;const q=G.find(r.displayGeometry);
  for(const c of q.candidates){assert.equal(c.status,'en_formacion');assert.ok(c.lowTouches.length+c.highTouches.length>=3);assert.ok([...c.lowTouches,...c.highTouches].every(x=>x.day<day));assert.ok(c.heat.inside>=.32&&c.heat.edge>=.11)}
  assert.doesNotMatch(G.graphic(r.displayGeometry,q,r),/NaN|Infinity/)
 }
 assert.equal(G.find({history:[]}).selected,null)
})
test('SVG duplicate hidden via reflected hidden attribute and explicit display property',()=>{
 assert.match(src,/plot\.toggleAttribute\('hidden',!!on\);plot\.style\.display=on\?'none':''/);assert.match(src,/xp-entry-geometry\.js\?v=1/)
})
