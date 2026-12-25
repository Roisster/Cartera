const test=require('node:test'),assert=require('node:assert/strict'),api=require('../xp-entry.js'),fx=require('./entry101-fixture.json')
test('Python XP-REC-15/02 frozen reference: signals, scores, channels and dates',()=>{
 for(const data of fx){
  const q=api.evaluate(data),e=data.expected
  assert.ok(q.geometry,data.day+' '+q.reason)
  assert.equal(q.recommendation==='wait',e.wait,data.day)
  assert.equal(q.best?.h??null,e.best,data.day)
  for(const [a,b] of [['mean','mean'],['prob','prob'],['score','score']])q.decisions.forEach((v,i)=>assert.ok(Math.abs(v[a]-e[b][i])<(a==='prob'?1e-5:2e-7),data.day+' '+a+' '+i+' '+v[a]+' != '+e[b][i]))
  for(const [actual,expected] of [[q.geometry.alternatives,e.alternatives]]){
   assert.equal(actual.length,expected.length)
   actual.forEach((v,i)=>{for(const k of ['mass','slope','lo','hi'])assert.ok(Math.abs(v[k]-expected[i][k])<1e-5,data.day+' '+k+' '+v[k]+' != '+expected[i][k])})
  }
  const svg=api.svg(q)
  assert.ok(svg.includes('XP-ENTRY heatmap')&&!svg.includes('NaN')&&!svg.includes('Infinity'))
 }
})
test('future VL never affect signal; no amounts is observe; stale is unavailable; limit 0 releases',()=>{
 let data=fx[3],a=api.evaluate(data)
 let b=api.evaluate({...data,series:data.series.map(s=>s.concat([[data.day,1e9],['2099-01-01',1e9]]))})
 assert.deepEqual(a,b)
 assert.equal(api.evaluate({...data,amounts:null}).recommendation,'observe')
 assert.equal(api.evaluate({...data,limit:0}).recommendation,'today')
 assert.ok(api.evaluate({...data,day:'2028-01-04',allowStale:false}).reason)
})
test('TARGET and dates use real lag assumptions',()=>{assert.equal(api.next('2026-12-24',1),'2026-12-28');assert.equal(api.next('2026-12-24',3),'2026-12-30')})
