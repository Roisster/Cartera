/* XP-BRAIN v119-P · Lectura de cierres por ISIN y conversión a fechas operativas.
   Sin importes nuevos, red ni almacenamiento. Solo corrige una espera exclusiva de Kalman. */
(function(host){
'use strict'
const A=host.XPBrain118,F=host.XpCortesVL,K=host.XPKalman115
// Excepciones al calendario laborable de las series anteriores a la agenda operativa.
const closed=[["2025-08-25","2025-09-01","2025-11-27","2025-12-24","2025-12-25","2025-12-26","2025-12-31","2026-01-01","2026-01-19","2026-02-16","2026-04-03","2026-04-06","2026-05-01","2026-05-04","2026-05-25","2026-06-19","2026-07-03","2026-08-31","2026-09-07","2026-11-26"],["2025-08-25","2025-12-24","2025-12-25","2025-12-26","2025-12-31","2026-01-01","2026-02-17","2026-02-18","2026-02-19","2026-02-20","2026-04-03","2026-04-06","2026-05-01","2026-05-04","2026-05-25","2026-06-19","2026-08-31","2026-09-25","2026-10-09"],["2025-11-27","2025-12-25","2025-12-26","2026-01-01","2026-01-19","2026-02-16","2026-04-03","2026-04-06","2026-05-01","2026-05-25","2026-06-19","2026-07-03","2026-09-07","2026-11-26"],["2025-10-13","2025-11-11","2025-11-27","2025-12-24","2025-12-25","2025-12-26","2025-12-31","2026-01-01","2026-01-19","2026-02-16","2026-04-03","2026-04-06","2026-05-01","2026-05-25","2026-06-19","2026-07-03","2026-09-07","2026-10-12","2026-11-11","2026-11-26"]].map(x=>new Set(x))
const prior=closed.map(ex=>{
 const days=[]
 for(let d='2025-08-01';d<'2026-12-01';d=K.add(d,1)){
  if(![0,6].includes(new Date(d).getUTCDay())&&!ex.has(d))days.push(d)
 }
 return days
})
function dates(i,cal){
 if(!K.day(cal.first)||!K.day(cal.limit)||cal.first<'2026-12-01'||cal.limit>'2028-01-01')throw Error('Sin calendario')
 const open=prior[i].slice()
 for(let d='2026-12-01';d<cal.limit;d=K.add(d,1)){
  const trading=F.open(i,d)
  if(trading==null)throw Error('Sin calendario individual')
  if(trading)open.push(d)
 }
 return open
}
function channel(visible){
 const C=host.XpC18,t=host.XpCoord15.history(visible)
 const plain=C.propose(t)?.plain,line=plain&&C.lineOf(plain)
 return line?{level:C.level(line,'lo',-1),slope:line.slope,width:line.hi-line.lo}:null
}
function projection(i,cal,series,cut,vix,asof){
 const pre=asof<cal.first
 const open=dates(i,cal),g=A.grid(i,open,cal.first,cal.limit)
 if(asof<g.early||asof>cal.first)return null
 const last=pre?open[g.last-7]:cut
 if(!K.day(last)||last>=asof||!Array.isArray(series))return null
 const p=series.filter(q=>q[0]<=last)
 const cache=A.history(open.filter(d=>d<=last),p)
 if(cache.days.at(-1)!==last)return null
 const giros=pre?null:host.XPSignalAt118(i,p,vix,last,cal.first)
 const a=A.emit({i,open,cache,pay:cal.first,limit:cal.limit,cut:last,
   channel:pre?null:channel(p),giros,earlyOnly:pre})
 return a.early&&(pre||a.final)?a:null
}
function summary(a){
 const f=a.final||a.early,m=f.price.minimum
 return {issue:f.issue,cut:f.used,start:m.start,end:m.end,peak:m.day,prob:m.confidence,
  initial:a.early.issue,candidate:f.price.send,basis:'VL'}
}
function revise(a,line,cal){
 if(!a?.final||!a.early||a.g.pay!==cal.first||a.g.limit!==cal.limit)return null
 // El modelo de precio se carga por separado. Sin él se conserva el plan de referencia.
 if(!host.XPPrecio119P||!a.final.price?.minimum||!a.early.price?.minimum)return null
 const z=host.XPPrecio119P.decide(a,line),detail=summary(a)
 const extra={detail:{...detail,reason:z.reason}}
 if(line.H==='K')extra.detail.original=line.K.send
 if(!z.change)return extra
 const fund=F.funds[line.i],op=F.estimarEjecucion(line.i,z.send,'antes'),nav=F.estimate(line.i,z.send,'antes')
 if(line.H!=='K'||line.blocked||!line.amount||line.U.vl!==line.N.vl||z.margin<1||
    !cal.days.includes(z.send)||op?.vigencia!==z.send||op.ejecucion!==z.vl||z.vl>=cal.limit||
    nav?.vl!==z.price||fund.ejecucion!==A.E[line.i]||fund.lag!==A.P[line.i])return null
 return {...extra,via:'A',send:z.send,exec:z.vl}
}
function apply(lines,{cal,series,cuts,decision,vix}){
 return lines.map((base,i)=>{
  const line=decision.lines[i]
  if(!line.amount||line.blocked)return base
  try{
   const a=projection(i,cal,series[i],cuts[i],vix,cal.first)
   const result=revise(a,line,cal)
   if(result)return {...base,...result}
  }catch{}
  return {...base,without118:true}
 })
}
let savedKey='',saved=null
function prealert(cal,context,raw,clock){
 if(!host.XPPrecio119P||!cal||!raw?.history||context.blocked||context.sent?.length||context.x9?.miedo||
  context.x9?.col<.1||clock.fecha>=cal.first||clock.fecha<K.add(cal.first,-18))return []
 const key=JSON.stringify([cal.first,cal.limit,clock.fecha,raw.history])
 if(key!==savedKey){
  const series=host.XPCierres105(raw.history,clock.fecha)
  saved=series.map((p,i)=>{
   try{
    const a=projection(i,cal,p,null,null,clock.fecha)
    if(a)return {i,...summary(a)}
   }catch{}
   return null
  }).filter(Boolean)
  savedKey=key
 }
 return saved.filter(r=>!context.amounts||context.amounts[r.i]>0)
}
host.XPRevision118={dates,projection,apply,revise,prealert,version:'119-P'}
})(typeof window==='undefined'?globalThis:window)
