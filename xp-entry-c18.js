/* XP-ENTRY C18. Geometry is price-only. All x coordinates are TARGET sessions.
   A and B determine one edge. C translates its parallel. */
(function(host){
'use strict'
const level=(c,edge,x)=>c[edge]+x*c.slope
function lineOf(p){
 const {A,B,C,edge}=p
 if(![A,B,C].every(t=>t&&Number.isInteger(t.x)&&t.x<0&&Number.isFinite(t.value)&&t.value>0)
  ||B.x<=A.x||!['hi','lo'].includes(edge))return null
 const slope=(B.value-A.value)/(B.x-A.x),one=A.value-slope*A.x,two=C.value-slope*C.x
 const c=edge==='hi'?{slope,hi:one,lo:two}:{slope,hi:two,lo:one}
 return c.hi>c.lo+1e-8?c:null
}
const clamp=x=>Math.max(0,Math.min(1,x)),avg=a=>a.reduce((s,v)=>s+v,0)/a.length
const clean=p=>({day:p.day,x:p.x,value:p.value})
function context(h){
 const last=h.at(-1),d=h.slice(-61),chg=d.slice(1).map((q,i)=>Math.abs(q.value-d[i].value)).sort((a,b)=>a-b)
 const vol=Math.max(last.value*.0005,chg[Math.floor(chg.length/2)]||0)
 const move=n=>Math.tanh((last.value-h.at(-Math.min(h.length,n+1)).value)/(vol*Math.sqrt(n)*2))
 return {last,vol,trend:[move(10),move(30),move(60)]}
}
function describe(h,p,ctx=context(h)){
 const c=lineOf(p)
 if(!c)return null
 const {vol,last}=ctx,w=c.hi-c.lo,from=Math.min(p.A.x,p.C.x),len=last.x-from
 let n=0,hits=0,above=0,below=0,inside=0,prior=-Infinity,miss=0,streak=0,run=0
 const tol=Math.min(.09*w,.45*vol)
 for(let i=h.length-1;i>=0&&h[i].x>=from;i--){
  const q=h[i],g=level(c,'hi',q.x)-q.value,b=w-g
  n++
  if(Math.min(g,b)>=-1e-7)inside++
  run=Math.min(g,b)<-tol?run+1:0;streak=Math.max(streak,run)
  miss+=clamp(-Math.min(g,b)/(vol*2))
  if(Math.min(Math.abs(g),Math.abs(b))<=tol&&Math.abs(q.x-prior)>=3){
   hits++;prior=q.x
   if(Math.abs(g)<Math.abs(b))above++;else below++
  }
 }
 const pos=(last.value-level(c,'lo',last.x))/w
 const f=[clamp(len/65),clamp((p.B.x-p.A.x)/45),clamp((last.x-p.B.x)/25),
   clamp((last.x-p.C.x)/50),clamp(w/(vol*14)),clamp(Math.abs(c.slope)/vol),
   clamp(pos),inside/n,clamp(hits/7),clamp(Math.min(above,below)/3),p.edge==='hi'?1:0,
   clamp(.5+(c.slope/vol)*ctx.trend[1])]
 const current=pos>=-1e-7&&pos<=1+1e-7
 const score=.40*inside/n+.14*f[8]+.12*f[9]+.11*f[0]+.08*f[1]+.15*Number(current)-.18*f[4]-.14*miss/n-.08*f[2]-.20*clamp(streak/6)
 return {f,score,n,current,inside,w,streak}
}
// One explicit comparison per last observed close. Never train on the target cut.
function examples(log,day,last){
 const seen=new Map()
 for(const a of log){
  if(a.type!=='manual'||a.seen||a.day>=day||a.latest>=last)continue
  if(a.example)seen.set(a.latest,a.example)
  else seen.delete(a.latest)
 }
 return [...seen.values()]
}
function learn(ctx,labels){
 const theta=Array(12).fill(0)
 let mass=0
 for(const a of labels){
  const sim=Math.exp(-1.6*avg(ctx.trend.map((t,i)=>(t-a.trend[i])**2)))
  const norm=Math.max(1,Math.hypot(...a.delta))
  mass+=sim
  a.delta.forEach((v,i)=>theta[i]+=sim*v/norm)
 }
 return theta.map(v=>.32*v/(mass+1.6))
}
function propose(history,labels=[]){
 const h=history.slice(-126).map(clean),ctx=context(h),wt=learn(ctx,labels)
 const highs=[],lows=[]
 for(let i=2;i<h.length-2;i++){
  const y=h[i].value,a=h.slice(i-2,i+3).map(r=>r.value)
  if(y===Math.max(...a)&&y>Math.min(...a))highs.push(h[i])
  else if(y===Math.min(...a))lows.push(h[i])
 }
 let best=null,plain=null,count=0
 function consider(p,fallback=false){
  const d=describe(h,p,ctx)
  if(!d)return
  if(!fallback&&(!d.current||d.n<12||d.inside/d.n<.70||d.w<ctx.vol||d.w>25*ctx.vol))return
  const bonus=wt.reduce((s,v,i)=>s+v*(d.f[i]-.5),0)
  const score=d.score+Math.max(-.14,Math.min(.14,bonus))
  count++
  if(!best||best.score<score)best={score,p}
  if(!plain||plain.score<d.score)plain={score:d.score,p}
 }
 for(const edge of ['hi','lo']){
  const same=edge==='hi'?highs:lows,other=edge==='hi'?lows:highs
  for(const A of same)for(const B of same){
   if(B.x-A.x<5||ctx.last.x-B.x>20)continue
   for(const C of other){
    if(C.x>B.x||Math.abs(A.x-C.x)<1)continue
    consider({A,B,C,edge})
   }
  }
 }
 if(!count){
  const u=h.slice(-60),mx=avg(u.map(q=>q.x)),my=avg(u.map(q=>q.value))
  const slope=u.reduce((s,q)=>s+(q.x-mx)*(q.value-my),0)/(u.reduce((s,q)=>s+(q.x-mx)**2,0)||1)
  const offsets=u.map(t=>t.value-slope*t.x)
  const hi=Math.max(...offsets)+ctx.vol*.1,lo=Math.min(...offsets)-ctx.vol*.1
  const pt=(t,v)=>({...t,value:v+t.x*slope})
  consider({edge:'hi',A:pt(u[0],hi),B:pt(u.at(-1),hi),C:pt(u[Math.floor(u.length/2)],lo)},true)
 }
 if(!best)throw Error('Sesiones insuficientes')
 return {p:best.p,plain:plain.p,count,used:labels.length,changed:best.p!==plain.p,
  source:best.p!==plain.p?'Personalizado':count===1?'Base':'Solo precio'}
}
function channel(h,p,x,days){
 const c=lineOf(p);if(!c)return null
 const d=describe(h,p),last=h.at(-1)
 return {c,width:d.w,inside:d.inside,total:d.n,status:d.current?'inside':last.value>level(c,'hi',last.x)?'above':'below',
  bounds:x.map((t,i)=>({x:t,day:days[i],lo:level(c,'lo',t),hi:level(c,'hi',t)}))}
}
// Original price grid and marginal extrema stay unchanged. No channel input.
function heatmap(g){
 const pt=v=>({...v,x:v.h})
 return {heat:g.heat.map(a=>a.slice()),min:pt(g.extrema.min),max:pt(g.extrema.max),bin:g.bin,origin:g.min,
  means:g.heat.map((a,i)=>({day:g.forecastDays[i],value:a.reduce((s,v,k)=>s+v*(g.min+(k+.5)*g.bin),0)/a.reduce((s,v)=>s+v,0)}))}
}
function compare(q,map){
 const gaps=q.bounds.map((r,j)=>{
  let w=0,total=0
  map.heat[j].forEach((m,k)=>{
   const a=map.origin+k*map.bin
   w+=m*clamp((Math.min(a+map.bin,r.hi)-Math.max(a,r.lo))/map.bin);total+=m
  })
  return total?w/total:0
 })
 const gap=(k,edge)=>map[k].value-level(q.c,edge,map[k].x)
 return {overlap:avg(gaps),high:gap('max','hi'),low:gap('min','lo')}
}
function restore(h,a,day){
 if(!a||a.day>day||a.type!=='manual'||!lineOf(a.p))return null
 const p={edge:a.p.edge}
 for(const k of ['A','B','C']){
  const old=a.p[k],t=h.find(t=>t.day===old.day)
  if(!t||!Number.isFinite(a.prices?.[k])||Math.abs(t.value-a.prices[k])>1e-6)return null
  p[k]={...old,x:t.x}
 }
 return lineOf(p)?p:null
}
// La ficha y el plan resuelven la misma secuencia de cambios. Automático
// cancela la edición directa sin borrar ejemplos anteriores autorizados.
function resolve(h,log,day,carry=true){
 const close=h.at(-1).day
 const valid=log.filter(a=>a&&a.day<=day&&a.latest<=close)
 const labels=examples(valid,day,close).filter(a=>Array.isArray(a?.trend)&&a.trend.length===3&&
  Array.isArray(a.delta)&&a.delta.length===12&&a.trend.concat(a.delta).every(Number.isFinite))
 const base=propose(h,labels)
 const prior=valid.filter(a=>['manual','auto'].includes(a.type)&&(carry||a.day===day)).at(-1)
 let saved=null
 if(prior?.p)try{saved=restore(h,prior,day)}catch{}
 return {prior,saved,base}
}
function specimen(h,base,p){
 const next=describe(h,p),prev=describe(h,base.p)
 return {trend:context(h).trend,delta:next.f.map((v,i)=>v-prev.f[i])}
}
function snapshot(day,g,base,map){
 const run=p=>channel(g.history,p,g.x,g.forecastDays).bounds
 return {type:'issue',day,latest:g.history.at(-1).day,at:new Date().toISOString(),
  auto:run(base.p),plain:run(base.plain),used:base.used,map:map.means,changed:base.changed,asOf:g.fund?.asOf}
}
function correction(day,h,base,p,manual,teach,seen){
 // The user's confirmed drawing is the label for this separate imitation metric.
 const distance=q=>{
  const a=lineOf(q),b=lineOf(p)
  return 100*avg([3,9,15].flatMap(x=>['hi','lo'].map(k=>Math.abs(level(a,k,x)-level(b,k,x)))))/h.at(-1).value
 }
 const fit={plain:distance(base.plain),auto:distance(base.p),used:base.used}

 const prices={}
 for(const k of ['A','B','C'])prices[k]=h.find(t=>t.day===p[k].day).value
 return {type:manual?'manual':'auto',at:new Date().toISOString(),day,latest:h.at(-1).day,
  p,prices,shown:base.p,seen,fit,example:manual&&teach&&!seen?specimen(h,base,p):null}
}
// Evaluate the first frozen automatic forecast, never the redrawn one.
function evaluate(log,history){
 const close=new Map(history.map(t=>[t.day,t.value])),end=history.at(-1).day
 const samples=[],used=new Set()
 const human=new Map()
 for(const a of log)if(a.type==='manual'&&!a.seen&&a.bounds&&!human.has(a.day))human.set(a.day,a.bounds)
 for(const a of log){
  if(a.type!=='issue'||a.auto.at(-1).day>end||used.has(a.day))continue
  used.add(a.day)
  const ix=a.auto.map((r,i)=>close.has(r.day)&&r.day>(a.asOf||a.latest)?i:-1).filter(i=>i>=0)
  if(ix.length<10)continue
  const errors={};let change=a.changed
  for(const k of (a.map?['plain','auto','map']:['plain','auto'])){
   errors[k]=100*avg(ix.map(i=>{
    const v=a[k][i],actual=close.get(v.day)
    return Math.abs(actual-(k==='map'?v.value:(v.lo+v.hi)/2))/actual
   }))
  }
  if(human.has(a.day)){
   const bands=human.get(a.day)
   if(bands.every((b,i)=>b.day===a.auto[i].day))
    errors.manual=100*avg(ix.map(i=>{
     const v=bands[i],actual=close.get(v.day)
     return Math.abs(actual-(v.lo+v.hi)/2)/actual
    }))
  }
  samples.push({day:a.day,...errors,change,trained:a.used>0,n:ix.length})
 }
 return samples
}
// One forecast per fund close. The map contains sparse turning points, not
// a distribution of closing prices for each date as in the basket.
// Costes y adquisiciones son una capa de lectura. Ningún VL de una orden
// se incorpora a la serie de cierres, a los anclajes ni al mapa.
function purchasesAt(a,history,session){
 const ok=n=>Number.isFinite(n)&&n>0
 const valid=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&d<=a.today&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
 const index=new Map(history.map(t=>[t.day,t.x]))
 // Localizar sesiones sin cierre sin insertar cotizaciones en el gráfico.
 const at=day=>{
  if(index.has(day))return index.get(day)
  if(day<history[0].day)return history[0].x-1
  if(day>history.at(-1).day)return null
  const i=history.findIndex(t=>t.day>day)
  const l=history[i-1],r=history[i]
  let x=l.x
  if(session&&session(day)){
   for(let ms=Date.parse(l.day)+864e5;ms<=Date.parse(day);ms+=864e5)
    if(session(new Date(ms).toISOString().slice(0,10)))x++
  }else x+=(r.x-l.x)*(Date.parse(day)-Date.parse(l.day))/(Date.parse(r.day)-Date.parse(l.day))
  return x
 }
 const rows=a.executions||a.buys.map(([k,v,u])=>[history[k]?.day,v,u])
 const lots=[]
 for(const [day,value,units] of rows){
  if(!valid(day)||units!==undefined&&!ok(units))continue
  lots.push({day,value:ok(value)?value:null,units:ok(units)?units:null})
 }
 lots.sort((a,b)=>a.day.localeCompare(b.day))
 const total=lots.every(t=>t.units)?lots.reduce((s,t)=>s+t.units,0):0
 // Una fecha, un VL. Si hay varias ejecuciones, sumar participaciones
 // sin deducir precios del cierre ni imputarlos si falta el justificante.
 const byDay=new Map()
 for(const t of lots){
  const prev=byDay.get(t.day)
  if(!prev)byDay.set(t.day,{...t,n:1})
  else{
   if(prev.value!==t.value)prev.value=null
   prev.units=prev.units&&t.units?prev.units+t.units:null
   prev.n++
  }
 }
 const raw=a.costHistory||history.map((t,i)=>[t.day,a.ref[i],a.units?.[i]])
 const steps=[]
 for(const [day,v,u] of raw){
  if(!valid(day))continue
  const value=ok(v)&&u!==0?v:null,units=ok(u)?u:null
  const prev=steps.at(-1)
  if(prev&&prev.value===value&&prev.units===units)continue
  steps.push({day,value,units})
 }
 const peak=Math.max(0,...steps.map(t=>t.units||0))
 const basis=[]
 for(const t of steps){
  t.weight=peak&&t.units?t.units/peak:null
  const x=at(t.day)
  if(x===null)continue
  if(basis.at(-1)?.x===x)basis.pop()
  basis.push({...t,x})
 }
 const entries=[...byDay.values()]
 let j=0,step
 for(const t of entries){
  while(j<steps.length&&steps[j].day<=t.day)step=steps[j++]
  t.pm=step?.value??null
  t.pmWeight=step?.weight??null
  t.weight=total?t.units/total:null
  t.x=at(t.day)
  t.before=t.day<history[0].day
 }
 const buys=entries.filter(t=>t.value!==null)
 const pair=entries.slice(-2)
 const info={buys,basis,pm:steps.at(-1)?.value??null,count:lots.length,pair}
 if(pair.length===2&&pair.every(t=>t.value&&t.units)){
  const [prev,last]=pair
  info.change=(last.value/prev.value-1)*100
  info.saving=(prev.value-last.value)*prev.units
 }
 return info
}
function fundGeometry(rows,a,isin,next,session,issue,cells){
 const last=rows.at(-1)
 if(!last||last>a.today||rows.length<3||rows.length!==a.v.length)return null
 const history=[]
 let x=-1
 for(let i=rows.length-1;i>=0;i--){
  const day=rows[i]
  if(!Number.isFinite(a.v[i])||a.v[i]<=0||day>last||day>=rows[i+1])return null
  history.push({day,x,value:a.v[i]})
  x--
  if(i)for(let t=Date.parse(day)-86400000;t>Date.parse(rows[i-1]);t-=86400000)
   if(session(new Date(t).toISOString().slice(0,10)))x--
 }
 history.reverse()
 const forecastDays=[]
 for(let i=0;i<15;i++)forecastDays.push(next(forecastDays.at(-1)||last))
 const fresh=issue&&issue.vl===last&&issue.em<=a.today
 const valid=d=>d>=a.today&&d>=issue.em&&forecastDays.includes(d)
 const points=fresh?cells.filter(([d,p,w])=>valid(d)&&Number.isFinite(p)&&p>0&&Number.isFinite(w)&&w>0)
  .map(([day,value,weight])=>({day,value,weight,x:forecastDays.indexOf(day)})):[]
 const target=fresh&&issue.on&&valid(issue.T)&&[1,-1].includes(issue.z)&&Number.isFinite(issue.P)&&issue.P>0?
  {day:issue.T,value:issue.P,x:forecastDays.indexOf(issue.T),kind:issue.z===1?'max':'min'}:null
 const map={points,target,issued:fresh?issue.em:null,means:null}
 const ledger=purchasesAt(a,history,session)
 if(ledger.change!==undefined){
  try{ledger.outlook=host.XpRecFondos?.entreCompras?.(host.localStorage,isin,...ledger.pair)}
  catch{ledger.outlook={reason:'No se pudo consultar la previsión guardada.'}}
 }
 const archive=a.signs.filter(q=>q.on&&q.vl<last&&q.em<=a.today&&Number.isFinite(q.P)).reverse()
  .map(q=>q.em+' · '+(q.z>0?'Máx.':'Mín.')+' '+q.T+' · '+q.P.toFixed(3).replace('.',',')+' €')
 const recent=new Map(history.slice(-20).map(t=>[t.day,t])),girosAll=[]
 for(const q of a.signs){
  if(!q.on||![1,-1].includes(q.z)||!/^\d{4}-\d{2}-\d{2}$/.test(q.T||'')||!/^\d{4}-\d{2}-\d{2}$/.test(q.em||'')||!/^\d{4}-\d{2}-\d{2}$/.test(q.vl||'')||!Number.isFinite(q.P)||q.P<=0||q.vl>=q.T||q.em>q.T||q.em>a.today)continue
  girosAll.push({kind:q.z===1?'max':'min',target:q.T,value:q.P,origin:q.em,cut:q.vl,source:q.local===false?'archivo':'reconstruido'})
 }
 const giros=girosAll.filter(q=>recent.has(q.target)).map(q=>({...q,x:recent.get(q.target).x,actual:recent.get(q.target).value}))
 const unique=new Map()
 for(const q of giros){const k=q.kind+'|'+q.target,old=unique.get(k);if(!old||old.source!=='archivo'&&q.source==='archivo'||old.source===q.source&&q.origin<old.origin)unique.set(k,q)}
 return {fund:{isin,map,...ledger,archive,giros:[...unique.values()],girosCandidates:giros,girosAll,asOf:a.today},history:history.slice(-126),
  fullHistory:history,forecastDays,x:forecastDays.map((_,i)=>i)}
}
const api={purchasesAt,fundGeometry,level,lineOf,describe,examples,propose,channel,heatmap,compare,restore,resolve,specimen,snapshot,correction,evaluate}
host.XpC18=api;if(typeof module==='object')module.exports=api
})(typeof window==='undefined'?globalThis:window)
