/* Prueba del plan con una espera de Kalman controlada y series sintéticas. No necesita red. */
'use strict'
const {test}=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path'),zlib=require('node:zlib')
const read=name=>fs.readFileSync(path.join(__dirname,'..',name),'utf8')
const A=require('../xp-brain118.js'),C=require('../calendario-orden.js'),N=require('../xp-nomina.js')
const add=(d,n)=>new Date(Date.parse(d)+n*86400000).toISOString().slice(0,10)
const cal=N.calendar('2027-01',C.sesion),clock={fecha:cal.first,min:510}
const days=[]
for(let d='2025-08-01';d<cal.first;d=add(d,1))days.push(d)
const series=Array.from({length:4},()=>days.map((d,i)=>[d,100*Math.exp(i*.002)]))
const raw={history:series,vix:[]}
const ctx={kind:'pending',amounts:[300,40,40,20],x9:{mesVix:'2026-12',miedo:false,vix:18,col:.35}}
async function setup(){
 const saved=new Map(),api={XPBrain118:A,XpOrdenX11:C,XpEntry101:require('../xp-entry.js'),
   XpCoord15:{history:p=>p,prepare:()=>null},XpC18:{propose:()=>null},XPCierres105:p=>p,XPSignalAt118:()=>null,
   localStorage:{getItem:k=>saved.get(k),setItem:(k,v)=>saved.set(k,v)},addEventListener(){},
   XPKalman115:{day:d=>typeof d==='string'&&d.length===10,add,us:days.map(d=>[d,10,12]),install(){},predict:()=>({h:5})}}
 const realm=vm.createContext({window:api,localStorage:api.localStorage,AbortController,setTimeout,clearTimeout,TextEncoder,
  fetch:async()=>new Response(zlib.gzipSync(Buffer.alloc(8))),Response,DecompressionStream})
 vm.runInContext(read('index.html').split('<script data-calendario-vl-fondos>')[1].split('</script>')[0],realm)
 for(const name of ['xp-filtro115','xp-precio119p','xp-revision118','xp-plan115','xp-envios'])vm.runInContext(read(name+'.js'),realm)
 const plan=api.XPPlan115
 await plan.load()
 assert(plan.status().ready)
 return {api,saved,plan,F:api.XpCortesVL}
}
test('UI31 · señales originales se conservan sin cambiar el plan y sin inventar Kalman',async()=>{
 const {api,saved,plan,F}=await setup()
 const preview=plan.plan(cal,{...ctx,kind:'preview'},raw,clock)
 assert.equal(saved.size,0)
 assert(preview.rows.every(r=>r.signals?.kalman?.send>cal.first))
 const fixed=plan.plan(cal,ctx,raw,clock)
 assert(fixed.stored&&!fixed.incomplete)
 const dates=fixed.rows.map(r=>[r.fecha,r.target,r.price,r.via])
 const rawSignals=JSON.stringify(fixed.rows.map(r=>r.signals))
 for(const r of fixed.rows){
   const k=r.signals.kalman;assert(k.send>cal.first)
   assert.equal(k.vl,F.estimarEjecucion(r.i,k.send,'antes').ejecucion)
 }
 api.XPKalman115.predict=()=>{throw Error('No recalcular')}
 const locked=plan.plan(cal,ctx,raw,clock)
 assert.equal(JSON.stringify(locked.rows.map(r=>r.signals)),rawSignals)
 assert.equal(JSON.stringify(locked.rows.map(r=>[r.fecha,r.target,r.price,r.via])),JSON.stringify(dates))
 const v=plan.plan(cal,{...ctx,x9:{...ctx.x9,miedo:true,vix:31}},raw,clock)
 assert(v.rows.every(r=>!r.signals&&r.via==='N'))
 const expired=plan.plan(cal,ctx,raw,{...clock,min:720})
 assert(expired.rows.filter(r=>r.note?.includes('corte anterior')).every(r=>!r.signals)); assert(expired.rows.filter(r=>r.via==='K').every(r=>r.signals?.kalman))
 const {api:api2,plan:plan2}=await setup()
 api2.XPKalman115.predict=()=>{throw Error('Sin datos')}
 const missing=plan2.plan(cal,ctx,raw,clock)
 assert(missing.rows.every(r=>!r.signals?.kalman))
})
