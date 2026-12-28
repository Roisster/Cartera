'use strict'
const test=require('node:test'),a=require('node:assert/strict')
const fs=require('node:fs'),path=require('node:path')
const M=require('../xp-coordinador15.js'),C=require('../xp-entry-c18.js'),N=require('../xp-nomina.js')
const cal=require('../calendario-orden.js')
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8')
const {days,limit,paid}=N.calendar('2026-05',cal.sesion)
const now=Date.parse(paid+'T06:00:00Z')
const options=days.slice(0,4).map((send,k)=>({send,vl:days[k+2]}))
function fixture(){
 const rows=[1,2,3,4,5].flatMap(k=>cal.sesionesMes(2026,k)).filter(d=>d<paid)
  .map((day,k)=>[day,100+Math.cos(k/3)*4])
 rows.at(-1)[1]=100
 const h=M.history(rows)
 const m={cut:h.at(-1).day,price:100,h,i:0,continuous:true,
  q:days.slice(0,15).map((day,x)=>({day,x,mid:100,fraction:v=>v<100?0:1})),pairs:[,,[,,,
   {prob:.55,gain:.0015},{prob:.54,gain:.01},{prob:.56,gain:.0015}]]}
 const base=C.propose(h)
 const p={A:{...h.at(-41),value:99},B:{...h.at(-11),value:99},C:{...h.at(-23),value:105},edge:'lo'}
 const manual={...C.correction(m.cut,h,base,p,true,false,false),at:new Date(now-1).toISOString()}
 return {m,manual,rows}
}
function memory(){
 const db=new Map()
 return {get length(){return db.size},key:j=>[...db.keys()][j],getItem:k=>db.get(k)??null,setItem:(k,v)=>db.set(k,v)}
}
test('El filtro exige los tres mínimos, elige el mayor ahorro y desempata por fecha',()=>{
 const {m}=fixture(),run=c=>M.economic(m,options,limit,c)
 a.equal(run(20000).choice.send,days[1])
 a.equal(run(12000).wait,false)
 m.pairs[2][4].prob=.55
 a.equal(run(20000).choice.vl,days[4])
 m.pairs[2][4].gain=.00099
 m.pairs[2][3].gain=.001
 m.pairs[2][5].gain=.00099
 a.equal(run(20000).wait,true)
 a.equal(run(19999).wait,false)
 a.equal(run(100000).choice.send,days[1])
 m.continuous=false
 a.equal(run(20000).wait,false)
})
test('El mismo VL no es otra compra. El día del siguiente cobro ya no se admite',()=>{
 const {m}=fixture()
 const duplicate={...options[1],vl:options[0].vl}
 a.equal(M.economic(m,[options[0],duplicate,options[2]],limit,20000).wait,false)
 a.equal(M.economic(m,options,days[3],20000).wait,false)
 a.equal(M.economic(m,options,days[2],20000),null)
})
test('C18 puede discrepar en paralelo sin cambiar el Mapa 15, incluido tras reset o ante registros dañados',()=>{
 const {m,manual}=fixture()
 const run=(log,b='')=>M.decide(m,options,limit,log,now,20000,b)
 const expected=run([]),d=run([manual])
 a.ok(d.manual&&d.changes)
 a.deepEqual(d.result,expected.result)
 a.deepEqual(d.effective,expected.effective)
 a.equal(d.effective.send,days[1])
 a.equal(d.shadow.choice.send,paid)
 a.equal(d.shadow.detail.conflict,'floor')
 a.equal(M.check(d.channel,d.result.detail.b,m),'floor')
 for(const log of [[manual,{...manual,type:'auto'}],[{...manual,at:new Date(now+5).toISOString()}],
  [{...manual,prices:{}}],[null,{}],null,[{...manual,latest:days[3]}]]){
  const x=run(log)
  a.deepEqual(x.effective,expected.effective);a.equal(x.shadow,null)
 }
 for(const v of ['vix','bonds','small']){
  const x=run([manual],v)
  a.equal(x.effective.send,paid);a.equal(x.shadow,null)
 }
 m.pairs[2][3].gain=.002
 a.equal(run([manual]).changes,false)
})
test('Las fechas de la agenda conservan euros, vetos, primera sesión y plazo de VL',()=>{
 const cash=[20000,13000,4000,0],cfg={days,first:paid,limit}
 const open=(i,d)=>cal.sesion(d)
 const plan=(fear,c=cash,fn=i=>({effective:{send:days[1],vl:N.nav(i,days[1],2,open)},shadow:{choice:options[0]}}))=>
  N.agenda(cfg,2,c,fear,paid,null,open,fn).lines
 a.ok(plan(false).every((x,i)=>x.send===days[1]&&x.c===cash[i]))
 a.ok(plan(true).every(x=>x.send===paid))
 a.ok(plan(false,[20000,13000,4000,1]).every(x=>x.send===paid))
 a.ok(plan(false,[199,0,0,0]).every(x=>x.send===paid))
 a.ok(plan(false,cash,()=>null).every(x=>x.send===paid&&!x.analysis))
 a.ok(plan(false,cash,()=>({effective:{send:days[1],vl:limit}})).every(x=>x.send===paid&&!x.analysis))
 a.equal(M.vet(3,cash,false),'bonds')
 a.equal(M.vet(0,cash,null),'vix')
 a.equal(M.vet(0,[199,0,0,0],false),'small')
})
test('Comparación prospectiva inmutable, pendiente sin ambos VL exactos, signo y separación de simulaciones',()=>{
 const {m,manual}=fixture(),storage=memory()
 const d={...M.decide(m,options,limit,[manual],now,20000),t:2,storage:true}
 const snap=(fecha=paid,min=480,kind='plan')=>M.snapshotTrial(d,paid,limit,{fecha,min},now,kind)
 a.equal(snap(m.cut),null);a.equal(snap(paid,600),null);a.equal(snap(days[1]),null)
 a.equal(M.snapshotTrial({...d,manual:false},paid,limit,{fecha:paid,min:480},now),null)
 const r=snap()
 a.ok(M.saveTrial(storage,r))
 a.ok(!M.saveTrial(storage,{...r,cents:10000}))
 a.ok(M.saveTrial(storage,{...r,kind:'preview',mine:r.map}))
 a.equal(storage.length,2)
 const scores=(p,today=limit)=>M.trials(storage,[[[days[2],100],[days[3],p],[days[4],60]]],today)
 a.equal(M.totals(scores(110,days[2])).pending,1)
 a.equal(M.totals(scores(null)).pending,1)
 a.equal(M.totals(scores(110)).wins,1)
 a.equal(M.totals(scores(110),'preview').ties,1)
 a.ok(Math.abs(M.totals(scores(110)).euros-20)<1e-8)
 a.equal(M.totals(scores(80)).losses,1)
 a.ok(Math.abs(M.totals(scores(80)).euros+40)<1e-8)
})
test('Coeficientes idénticos a GIROS, 4096 trayectorias causales y 15 sesiones sin cambiar el motor anterior',()=>{
 const src=read('index.html'),init=src.split('const engine=giros177(')[1].split('\n')[0]
 const original=JSON.parse(init.slice(0,init.lastIndexOf(')')))[2]
 const coef=JSON.parse(read('xp-coordinador15.js').split('const coef=')[1].split('\n')[0])
 a.deepEqual(coef,original)
 const {rows}=fixture()
 const x=M.simulate(0,rows,paid)
 a.equal(x.paths.length,4096);a.deepEqual(x.dates,days.slice(0,15))
 a.ok(x.paths.every(r=>r.length===15&&r.every(v=>Number.isFinite(v)&&v>0)))
 a.equal(M.prepare(0,[...rows,[paid,101]],paid,M.simulate),null)
 a.equal(M.prepare(0,rows.slice(0,-7),paid,M.simulate),null)
 a.equal(M.prepare(0,rows.slice(-60),paid,M.simulate),null)
})
test('La precarga offline coincide con todas las rutas de la nueva versión',()=>{
 const src=read('index.html'),sw=read('sw.js')
 for(const f of ['xp-coordinador15.js','xp-mapa15-view.js','xp-nomina.js','xp-nomina.css','xp-entry-c18.js','xp-entry-c18-view.js','xp-brain118.js','xp-precio119p.js','xp-revision118.js','xp-plan115.js','xp-envios.js']){
  const ruta='./'+f+'?v='
  const url=ruta+src.split(ruta)[1]?.split('"')[0]
  if(['xp-brain118.js','xp-precio119p.js','xp-revision118.js','xp-plan115.js','xp-envios.js','xp-nomina.js'].includes(f))a.equal(url,ruta+(f==='xp-brain118.js'?'118':'119p'))
  a.ok(src.includes(url)&&sw.includes(url),url)
 }
})
test('La actualización vuelve a descargar las dos entradas HTML junto con el modelo',async()=>{
 const handlers={},scope='https://example.test/Cartera/'
 const self={registration:{scope},addEventListener:(k,fn)=>handlers[k]=fn,skipWaiting(){}}
 let assets,ready
 const caches={open:async()=>({addAll:async requests=>{assets=requests}})}
 require('node:vm').runInNewContext(read('sw.js'),{self,caches,URL,Request})
 handlers.install({waitUntil:p=>{ready=p}})
 await ready
 for(const file of ['./','./index.html']){
  const entry=assets.find(r=>r.url===new URL(file,scope).href)
  a.equal(entry?.cache,'reload')
 }
 a.ok(assets.includes('./xp-precio119p.js?v=119p'))
})
