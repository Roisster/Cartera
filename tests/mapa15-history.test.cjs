const test=require('node:test'),a=require('node:assert/strict')
const h=require('../xp-mapa15-history.js'),c=require('../xp-coordinador15.js'),cal=require('../calendario-orden.js')
function fixture(){
 const rows=[];for(let t=Date.parse('2026-04-01');rows.length<100;t+=864e5){const d=new Date(t).toISOString().slice(0,10);if(cal.sesion(d))rows.push([d,12+rows.length*.003+Math.sin(rows.length/4)*.3])}
 return rows
}
test('Replay de Mapa15: misma mediana y extremos que el modelo, solo prefijo disponible',()=>{
 const rows=fixture(),cut=rows.slice(0,90),first=rows[90][0]
 const m=c.prepare(0,cut,first,c.simulate);a.ok(m)
 const r=h.replay(0,cut,first);a.deepEqual(r.extremes,h.extremes(m.q));a.equal(r.cut,cut.at(-1)[0])
 a.equal(h.replay(0,rows,first),null)
 const modified=rows.map((r,j)=>j>=90?[r[0],r[1]*9]:r)
 a.deepEqual(h.replay(0,modified.slice(0,90),first),r)
})
test('Registro congelado, prioridad de emisión real, solo fechas objetivo observadas recientes',()=>{
 const rows=fixture(),g={fullHistory:rows.map(([day,value],j)=>({day,value,x:j-rows.length})),fund:{isin:c.ids[0]}}
 const m=c.prepare(0,rows.slice(0,85),rows[85][0],c.simulate);a.ok(m)
 const data={},storage={getItem:k=>data[k]??null,setItem:(k,v)=>data[k]=v}
 a.equal(h.save(storage,c.ids[0],m,m.cut),true)
 a.equal(h.save(storage,c.ids[0],{...m,q:m.q.map(t=>({...t,mid:t.mid*2}))},m.cut),false)
 const s=h.read(storage,c.ids[0]);a.equal(s.length,1);a.deepEqual(s[0].extremes,h.extremes(m.q))
 const candidates=h.recent(g,s,[{cut:m.cut,first:m.q[0].day,extremes:h.extremes(m.q).map(t=>({...t,value:t.value*10}))}])
 a.ok(candidates.length>0);a.ok(candidates.every(t=>t.source==='guardado'&&t.actual===g.fullHistory.find(z=>z.day===t.target).value&&t.x>=-20))
 a.equal(h.save(storage,c.ids[0],m,rows.at(-1)[0]),false)
 a.deepEqual(h.origins(g.fullHistory),Array.from({length:34},(_,i)=>65+i))
})

test('Curva M15 fija el quinto cierre previsto y conserva la procedencia; no rellena huecos',()=>{
 const rows=fixture(),storageData={},storage={getItem:k=>storageData[k]??null,setItem:(k,v)=>storageData[k]=v},isin=c.ids[0]
 const g={fullHistory:rows.map(([day,value],j)=>({day,value,x:j})),fund:{isin}}
 const m=c.prepare(0,rows.slice(0,85),rows[85][0],c.simulate),r=h.replay(0,rows.slice(0,85),rows[85][0])
 a.deepEqual(r.q,m.q.map(t=>({day:t.day,mid:t.mid})))
 a.equal(h.save(storage,isin,m,m.cut),true)
 const past=h.read(storage,isin);a.deepEqual(past[0].q,r.q)
 a.equal(h.save(storage,isin,{...m,q:m.q.map(t=>({...t,mid:t.mid+10}))},m.cut),false)
 const points=h.curve(g,past,[{...r,q:r.q.map(t=>({...t,mid:t.mid+5}))}])
 a.equal(points.length,1);a.equal(points[0].source,'guardado');a.equal(points[0].target,r.q[4].day);a.equal(points[0].value,r.q[4].mid)
 a.equal(points[0].actual,rows.find(t=>t[0]===r.q[4].day)[1]);a.equal(points[0].horizon,5)
 a.equal(h.curve(g,[{...past[0],q:undefined}],[r])[0].source,'reconstruido')
 a.equal(h.curve(g,[{...past[0],seen:r.q[4].day}],[r])[0].source,'reconstruido')
 a.equal(h.curve({...g,fullHistory:g.fullHistory.filter(t=>t.day!==r.q[4].day)},past,[r]).length,0)
})

test('Una emisión con inicio tardío usa +5 desde el VL del corte, no el quinto punto',()=>{
 const rows=fixture(),g={fullHistory:rows.map(([day,value],j)=>({day,value,x:j})),fund:{isin:c.ids[0]}}
 const cut=rows[84][0],first=rows[87][0],q=rows.slice(87,100).map(([day,mid])=>({day,mid}))
 let day=q.at(-1).day;while(q.length<15){do{day=new Date(Date.parse(day)+864e5).toISOString().slice(0,10)}while(!cal.sesion(day));q.push({day,mid:13})}
 const saved={cut,first,seen:first,q,extremes:h.extremes(q)}
 const curve=h.curve(g,[saved],[])
 a.equal(curve.length,1);a.equal(curve[0].target,rows[89][0]);a.equal(curve[0].value,q[2].mid)
 a.notEqual(curve[0].target,q[4].day);a.equal(curve[0].horizon,5)
 const r=h.replay(0,rows.slice(0,87),rows[87][0])
 a.equal(h.curve(g,[saved],[r]).find(z=>z.target===q[4].day).source,'reconstruido')
})

test('Consenso: promedio exacto de fecha y VL de extremos del mismo corte y tipo; sin lookahead',()=>{
 const rows=fixture(),g={fullHistory:rows.map(([day,value],j)=>({day,value,x:j})),fund:{}},d=j=>rows[j][0]
 const m={cut:d(82),first:d(83),extremes:[{kind:'max',target:d(89),value:12.4},{kind:'min',target:d(91),value:11.0}]}
 const replayed=[m]
 const g1={kind:'max',target:d(87),cut:d(82),origin:d(83),source:'archivo',value:12.8}
 const b={kind:'min',target:d(90),cut:d(82),origin:d(83),source:'archivo',value:11.4}
 g.fund.girosCandidates=[g1,b,{...g1,cut:d(81),value:100},{...b,origin:d(92),value:1}]
 const c=h.consensus(g,[],replayed)
 assertNoLookahead()
 function assertNoLookahead(){
  // Require exact unrounded arithmetic midpoint; independent of actual VLs.
  require('node:assert/strict').deepEqual(c.map(t=>[t.x,t.value,t.kind]),[[88,(12.4+12.8)/2,'max'],[90.5,(11+11.4)/2,'min']])
  require('node:assert/strict').ok(c.every(t=>t.source==='reconstruido'))
  require('node:assert/strict').deepEqual(h.consensus({...g,fullHistory:g.fullHistory.map(t=>({...t,value:t.value*20}))},[],replayed).map(t=>[t.x,t.value]),c.map(t=>[t.x,t.value]))
  require('node:assert/strict').equal(h.consensus(g,[],[]).length,0)
 }
})

test('UI39: cada trayectoria tiene un corte fijo, sin mirar cierres posteriores',()=>{
 const rows=fixture(),g={fullHistory:rows.map(([day,value],j)=>({day,value,x:j})),fund:{}},d=j=>rows[j][0]
 const old=h.replay(0,rows.slice(0,85),d(85)),newer=h.replay(0,rows.slice(0,90),d(90))
 const saved={...newer,seen:newer.cut,q:newer.q.map(t=>({...t,mid:t.mid*1.01}))}
 g.fund.girosCandidates=[{cut:newer.cut,origin:d(90),target:d(95),kind:'max',value:13,source:'archivo'},{cut:old.cut,origin:d(85),target:d(95),kind:'min',value:10,source:'archivo'}]
 const v=h.vintages(g,[saved],[old,newer]);a.equal(v.length,2);a.equal(v[0].cut,old.cut);const nv=v.find(t=>t.cut===newer.cut);a.equal(nv.source,'guardado')
 a.ok(v.every(t=>t.points.every(p=>p.cut===t.cut&&p.source===t.source)&&t.giros.every(z=>z.cut===t.cut)))
 a.deepEqual(nv.points.map(t=>t.base),saved.q.filter(t=>t.day>d(90)&&g.fullHistory.some(z=>z.day===t.day)).map(t=>t.mid))
 const changed={...g,fullHistory:g.fullHistory.map(t=>({...t,value:t.value*99}))}
 a.deepEqual(h.vintages(changed,[saved],[old,newer]).map(t=>t.points.map(p=>p.value)),v.map(t=>t.points.map(p=>p.value)))
})

test('Los imanes atraen la mediana hacia el VL de la señal, sin unir cortes',()=>{
 const q=Array.from({length:9},(_,i)=>({day:String(i),mid:100}))
 const a=h.magnet(q,[{target:'4',value:110},{target:'4',value:100}]);a;
 require('node:assert/strict').equal(a[4].mid,105)
 require('node:assert/strict').equal(a[0].mid,100)
 require('node:assert/strict').ok(a[3].mid>100&&a[3].mid<105.1)
 require('node:assert/strict').equal(h.magnet(q,[{target:'4',value:90}])[4].mid,90)
 require('node:assert/strict').deepEqual(q.map(t=>t.mid),Array(9).fill(100))
})
