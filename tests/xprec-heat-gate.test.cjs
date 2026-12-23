const {test}=require('node:test'),assert=require('node:assert/strict');
const {cargar}=require('./app-simulada.cjs');
const date=i=>{let t=Date.parse('2026-12-07');while(i>0){t+=864e5;if(![0,6].includes(new Date(t).getUTCDay()))i--}return new Date(t).toISOString().slice(0,10)};
const state=n=>{const points=Array.from({length:n+1},(_,i)=>({f:date(i),value:100+i%2*1.5}));return {points,last:points.at(-1),peak:points.at(-1),block:''}};
test('D1 gate: 22 December 11/12; first eligible 23 December; no backfill',async()=>{
 const a=await cargar({});await a.carga('XP-REC visual experimental');const v=a.g.XpRecVisual,st=a.g.localStorage;
 for(const scope of ['main','nucleo']){
  const before=v.agView(state(11),st,scope,'2026-12-22');
  assert.equal(before.cells.length,0);assert.equal(before.missing,1);assert.match(before.notice,/11\/12 variaciones confirmadas/);
  const after=v.agView(state(12),st,scope,'2026-12-23');
  assert.ok(after.cells.length>=2);assert.equal(after.missing,0);assert.match(after.notice,/sin coincidencias/);
 }
 assert.equal(v.agRead(st).length,2);
});
