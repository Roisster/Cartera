const test=require('node:test'),assert=require('node:assert/strict')
const prices=require('../xp-entry-c18.js'),R=require('../rec-fondos.js'),cal=require('../calendario-orden.js')
const funds=['IE000ZYRH0Q7','IE000QAZP7L2','IE00B42W4L06','IE00B18GC888']
const storage=()=>({v:'[]',getItem(){return this.v},setItem(k,v){assert.equal(k,R.KEY);this.v=v}})
const dates=[]
for(let ms=Date.parse('2026-03-02');dates.length<110;ms+=864e5){
 const d=new Date(ms)
 if(d.getUTCDay()%6)dates.push(d.toISOString().slice(0,10))
}
function predict(st,isin,n=25,issued=dates[n]+'T18:00:00.000Z'){
 const rows=dates.slice(0,n+1).map((f,i)=>({f,value:100+Math.cos(i)}))
 const e=R.estimar(isin,rows,null)
 R.registrar(st,[e],issued)
 return e
}
const at=(n,value)=>({day:dates[n],value})
const hist=dates.slice(25,60).map((day,i)=>({day,x:i-35,value:100}))
const purchases=(executions,costHistory=[])=>prices.purchasesAt({executions,costHistory,today:dates[59]},hist)
test('Precio ponderado desde la ejecución y comparación de las mismas participaciones',()=>{
 const rows=[[dates[51],90,10],[dates[26],100,3],[dates[27],95,2],[dates[60],1,1000]]
 const q=purchases(rows,[[dates[26],100,3],[dates[27],98,5],[dates[32],98,5],[dates[51],92.66667,15]])
 assert.deepEqual(q.basis.map(t=>[t.x,t.value]),[[-34,100],[-33,98],[-9,92.66667]])
 assert.deepEqual(q.buys.map(t=>t.weight),[3/15,2/15,10/15])
 assert.equal(q.saving,10)
 assert.equal(q.pair[0].day,dates[27])
 assert.equal(q.pair[0].pm,98)
 assert.equal(q.pair[1].pm,q.pm)
 assert.equal(purchases([[dates[32],100,2],[dates[33],120,4]]).saving,-40)
 assert.equal(purchases([[dates[32],100,2],[dates[33],100,4]]).saving,0)
})
test('Agrupar ejecuciones por día, no saltar un VL desconocido ni inventar un cierre',()=>{
 const rows=[[dates[29],100,2],[dates[29],100,4],[dates[32],99,1]]
 assert.equal(purchases(rows).saving,6)
 assert.equal(purchases(rows.slice(0,2)).saving,undefined)
 assert.equal(purchases([...rows,[dates[34],null,4]]).saving,undefined)
 const h=[{x:-3,day:'2026-05-04'},{x:-1,day:'2026-05-06'}]
 const g=prices.purchasesAt({today:'2026-05-06',executions:[['2026-05-05',120,2]],costHistory:[['2026-05-05',120,2]]},h,cal.sesion)
 assert.equal(g.buys[0].x,-2);assert.equal(g.basis[0].x,-2);assert.equal(h.length,2)
})
test('XP-REC · las colas se corresponden con los percentiles originales de cada ISIN',()=>{
 const st=storage()
 for(const isin of funds){
  const e=predict(st,isin),a=at(25,e.vl)
  for(const t of e.horizontes){
   const check=v=>R.entreCompras(st,isin,a,at(27+t.h,v))
   const lo=check(t.p10),hi=check(t.p90)
   assert.equal(lo.interpolated,false)
   assert.ok(Math.abs(lo.tail-.10)<1e-6&&Math.abs(hi.tail-.10)<1e-6)
   assert.ok(Math.abs(lo.median-t.p50)<1e-6)
   assert.ok(lo.direction>=lo.tail&&hi.direction>=hi.tail)
  }
  for(let n=32;n<=90;n++){
   const near=R.entreCompras(st,isin,a,at(n,e.vl*.99)),far=R.entreCompras(st,isin,a,at(n,e.vl*.96))
   assert.ok(near.direction>=near.tail&&near.tail>=far.tail)
   assert.equal(near.interpolated,![32,48,90].includes(n))
  }
 }
})
test('Una emisión posterior en Madrid, otro ISIN o un plazo no cubierto no se convierten en aciertos',()=>{
 const st=storage(),i=funds[0],a=at(25,100),b=at(47,98)
 predict(st,i,25,dates[25]+'T23:30:00.000Z')
 assert.ok(R.entreCompras(st,i,a,b).reason)
 const s=storage();predict(s,i)
 const q=R.entreCompras(s,i,a,b)
 assert.ok(q.interpolated)
 assert.ok(R.entreCompras(s,funds[1],a,b).reason)
 assert.ok(R.entreCompras(s,i,a,at(91,98)).reason)
 assert.ok(R.entreCompras(s,i,a,at(26,98)).reason)
 assert.ok(R.entreCompras(s,i,at(31,100),b).reason)
 predict(s,i,26);predict(s,i,43)
 const before=s.v
 assert.deepEqual(R.entreCompras(s,i,a,b),q)
 assert.equal(s.v,before)
 s.v=s.v.replace('"sigma":','"sigma":9')
 assert.ok(R.entreCompras(s,i,a,b).reason)
})
test('Las previsiones anteriores conservan sus tres plazos sin completar otros a posteriori',()=>{
 const s=storage(),i=funds[2],a=at(25,100)
 predict(s,i)
 const [r]=R.leer(s)
 delete r.entre;delete r.huella;r.huella=R.sha256(JSON.stringify(r));s.v=JSON.stringify([r])
 const before=s.v
 assert.ok(R.entreCompras(s,i,a,at(47,97)).reason)
 assert.equal(R.entreCompras(s,i,a,at(48,97)).interpolated,false)
 predict(s,i)
 assert.equal(s.v,before)
 predict(s,i,26)
 assert.deepEqual(R.leer(s)[0],r)
})
