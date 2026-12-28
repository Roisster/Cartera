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
 for(const name of ['xp-filtro115','xp-revision118','xp-plan115','xp-envios'])vm.runInContext(read(name+'.js'),realm)
 const plan=api.XPPlan115
 await plan.load()
 assert(plan.status().ready)
 return {api,saved,plan,F:api.XpCortesVL}
}
test('El ajuste de Kalman llega al plan, se fija y se exporta con los cortes del fondo',async()=>{
 const {plan,api,saved,F}=await setup()
 const preview=plan.plan(cal,{...ctx,kind:'preview'},raw,clock)
 assert.equal(saved.size,0)
 assert(preview.rows.every(r=>r.via==='A'&&r.fecha===cal.first))
 const fixed=plan.plan(cal,ctx,raw,clock)
 assert(fixed.stored&&!fixed.incomplete&&fixed.rows.length===4)
 for(const r of fixed.rows){
  assert.equal(r.via,'A')
  assert(r.review.original>r.fecha&&r.review.cut<r.fecha&&r.review.initial<r.fecha)
  assert.equal(r.target,F.estimarEjecucion(r.i,r.fecha,'antes').ejecucion)
  assert.equal(r.price,F.estimate(r.i,r.fecha,'antes').vl)
 }
 const events=api.XPEnvios.calendario(fixed.rows,clock,'20270128T073000Z')
 assert.equal(events.match(/BEGIN:VEVENT/g)?.length,4)
 assert(events.includes('20270128T083100')) // Si ya son las 08:30, próximo minuto.
 assert(api.XPEnvios.calendario(fixed.rows,{...clock,min:500},'20270128T072000Z').includes('20270128T083000'))
 api.XPKalman115.predict=()=>{throw Error('No recalcular')}
 const other=plan.plan(cal,{...ctx,sent:[1]},raw,clock)
 assert.equal(other.rows.length,3);assert(other.rows.every(r=>r.i!==1&&r.via==='A'))
 const expired=plan.plan(cal,ctx,raw,{...clock,min:540})
 assert(expired.rows.slice(0,2).every(r=>r.fecha>cal.first&&r.via==='N'&&!r.review))
 assert(expired.rows.slice(2).every(r=>r.via==='A'))
})
test('Planes anteriores, vetos de S70/VIX e importes nulos',async()=>{
 const {plan,saved,api}=await setup()
 api.XPKalman115.predict=()=>({h:0})
 const instant=plan.plan(cal,ctx,raw,clock)
 assert(instant.rows.every(r=>r.via==='N'))
 const [k,v]=Array.from(saved)[0],r=JSON.parse(v)
 delete r.version
 for(const x of r.lines)delete x.detail
 saved.set(k,JSON.stringify(r))
 api.XPKalman115.predict=()=>({h:5})
 const old=plan.plan(cal,ctx,raw,clock)
 assert(old.oldPlan&&old.stored&&old.rows.every(x=>x.via==='N'&&!x.review))
 assert.equal(saved.get(k),JSON.stringify(r))
 for(const x9 of [{vix:31,miedo:true,col:.21},{vix:31,miedo:false,col:.09}]){
  const res=plan.plan(cal,{...ctx,x9:{...ctx.x9,...x9},amounts:[500,0,0,0]},raw,clock)
  assert.equal(res.rows.length,1);assert.equal(res.rows[0].via,'N')
 }
 assert.equal(plan.plan(cal,{...ctx,blocked:true},raw,clock).rows.length,0)
})
test('El preaviso ignora precios posteriores, respeta E5 y vuelve a Kalman si faltan datos',async()=>{
 const {plan,api}=await setup(),B=api.XPRevision118
 const pre={fecha:add(cal.first,-3),min:510}
 const first=B.prealert(cal,{},raw,pre)
 assert.equal(first.length,4)
 const late=series.map((p,i)=>p.map(([d,x])=>[d,d>first[i].cut?x*17:x]))
 assert.deepEqual(B.prealert(cal,{}, {...raw,history:late},pre),first)
 assert.equal(B.prealert(cal,{blocked:true},raw,pre).length,0)
 assert.equal(B.prealert(cal,{},raw,clock).length,0)
 const q=B.projection(0,cal,series[0],plan.agenda(cal).cuts[0],[],clock.fecha)
 const pick=j=>({send:q.g.op[j],vl:q.g.op[j+3]})
 const l={amount:20000,i:0,N:pick(0),U:pick(10),K:pick(5),H:'U'}
 assert.equal(A.decide(q,l).via,'U');assert.equal(A.decide(q,l).j,10)
 assert.equal(B.revise(q,l,cal).via,undefined)
 const h=series.map((p,i)=>i===0?p.filter(([d])=>d!=='2026-12-30'):p)
 const fallback=plan.plan(cal,ctx,{history:h,vix:[]},clock)
 assert.equal(fallback.rows[0].via,'K')
 assert(fallback.rows.slice(1).every(r=>r.via==='A'))
 assert.match(fallback.message,/Kalman/)
})
