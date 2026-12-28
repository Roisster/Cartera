/* xPerity v118. Modelo puro compartido por la demostración y el ensayo.
   La previsión recibe cierres truncados y el calendario. Solo la contabilidad ve los precios realizados. */
(function(host){
'use strict'
const E=Object.freeze([3,3,2,1]),P=Object.freeze([1,1,1,0]),J=11
const check=(x,msg)=>{if(!x)throw Error(msg)}
const clip=(x,l,h)=>Math.max(l,Math.min(h,x)),zeros=()=>Array(J).fill(0)
function lower(a,d){let l=0,h=a.length;while(l<h){let m=(l+h)>>1;if(a[m]<d)l=m+1;else h=m}return l}
function state(p,k){
 let v=0,a=0,b=0
 for(let j=0;j<63;j++){
  const z=p[k-j]-p[k-j-1]
  v+=z*z
  a+=p[k-j];b+=(31-j)*p[k-j]
 }
 const sigma=Math.max(1e-6,Math.sqrt(v/63)),slope=b/20832
 const mom=[1,3,5,10,21,63].map(d=>clip((p[k]-p[k-d])/(sigma*Math.sqrt(d)),-3,3))
 return {sigma,x:[...mom,Math.log(sigma)*1.5,clip((p[k]-a/63-31*slope)/(sigma*Math.sqrt(5)),-3,3),clip(slope*Math.sqrt(63)/sigma,-3,3)]}
}
function history(op,quotes){
 const m=new Map(quotes)
 const a=op.map(d=>m.get(d)),first=a.findIndex(v=>v>0)
 check(first!==-1&&a.slice(first).every(v=>v>0&&Number.isFinite(v)),'Faltan cierres de sesiones abiertas')
 const days=op.slice(first),p=a.slice(first).map(Math.log)
 return {days,p,states:p.map((_,k)=>k<63?null:state(p,k))}
}
function grid(i,open,pay,limit){
 const b=lower(open,pay),op=open.slice(b,b+J+E[i])
 check(b>=8&&op.length===J+E[i]&&op.at(-1)<limit,'Ventana sin completar antes de la siguiente nómina')
 return {i,pay,limit,early:open[b-5],op,last:b}
}
function prefix(cache,cut){
 const n=lower(cache.days,cut+'T')
 return {days:cache.days.slice(0,n),p:cache.p.slice(0,n),states:cache.states.slice(0,n)}
}
function model({i,issue,cut,visible,grid:g,gap,channel=null,giros=null,no=false}){
 const {days,p,states}=visible,k=p.length-1,span=gap+10+E[i]
 check(k>=0&&days[k]<=cut&&cut<issue&&issue<=g.pay&&gap>=1,'Corte sin confirmar')
 check(!giros||giros.em<=issue&&giros.vl<=cut,'Emisión aún no conocida')
 if(k<63+span+23)return null
 const here=states[k],near=[]
 for(let a=k-span;a>=63&&near.length<1260;a--){
  if(no&&days[a-63]<'2021'&&days[a+span]>='2020')continue
  const f=states[a].x
  let d=0
  for(let n=0;n<f.length;n++)d+=(here.x[n]-f[n])**2
  near.push({a,d:d/f.length})
 }
 if(near.length<24)return null
 const lastEnd=days[near[0].a+span]
 near.sort((a,b)=>a.d-b.d||b.a-a.a)
 const nn=Math.min(80,near.length),band=Math.max(.05,near[nn-1].d)
 let sm=0
 for(let h=0;h<nn;h++)sm+=Math.exp(-.5*near[h].d/band)
 const own=giros?.on&&giros.vl===cut&&giros.z===-1&&giros.P>0&&giros.em>=cut&&giros.T>=issue
 const ti=own?g.op.indexOf(giros.T):-1
 const channelOk=channel&&channel.width>0&&channel.level>0
 const base=Math.exp(p[k])
 let s=0
 for(let h=0;h<near.length;h++){
  const r=near[h],u=r.a,scale=clip(here.sigma/states[u].sigma,.40,2.50)
  let w=.20/near.length+(h<nn?.80*Math.exp(-.5*r.d/band)/sm:0)
  const path=[]
  for(let j=0;j<g.op.length;j++)path.push(Math.exp((p[u+gap+j]-p[u])*scale))
  if(channelOk){
   let best=Infinity,at=-1
   for(let j=E[i];j<E[i]+J;j++)if(path[j]<best){best=path[j];at=j}
   const floor=channel.level+channel.slope*(gap+at)
   const z=(base*best-floor)/Math.max(channel.width*.4,base*here.sigma*2)
   w*=.75+.25*Math.exp(-.5*z*z)
  }
  if(ti>=P[i]){
   const z=Math.log(base*path[ti]/giros.P)/Math.max(here.sigma*1.5,i===3?.0025:.006)
   w*=.50+.50*Math.exp(-.5*z*z)
  }
  r.path=path;r.w=w;s+=w
 }
 for(const r of near)r.w/=s
 function evaluate(lead){
  const empirical=zeros(),cost=zeros(),mass=zeros(),hit=zeros(),mid=zeros()
  for(const {w,path} of near){
   let lo=Infinity,idx=0
   for(let j=0;j<J;j++){const v=path[lead+j];if(v<lo){idx=j;lo=v}}
   mass[idx]+=w;empirical[idx]+=1
   for(let j=0;j<J;j++){
    const price=path[lead+j],x=price/lo-1
    cost[j]+=w*Math.min(.05,x)
    if(x<=.01)hit[j]+=w
    mid[j]+=w*price*base
   }
  }
  const j=cost.indexOf(Math.min(...cost))
  const target=g.op[lead+j],send=g.op[g.op.indexOf(target)-lead],execution=g.op[E[i]+j]
  check(send===g.op[j]&&execution<g.limit,'Plazo fuera de ciclo')
  // Probabilidad de mínimo alcanzable por sesión. Tres sesiones incluso en los extremos.
  const prior=empirical.map(n=>n/near.length)
  const dist=prior.map((v,t)=>.75*v+.25*mass[t])
  const windows=dist.slice(0,J-2).map((v,t)=>v+dist[t+1]+dist[t+2])
  const peak=dist.indexOf(Math.max(...dist)),lo=windows.indexOf(Math.max(...windows))
  const minimum={dist,prior,conditional:mass,peak,day:g.op[lead+peak],launch:g.op[peak],lo,
   start:g.op[lead+lo],end:g.op[lead+lo+2],sendStart:g.op[lo],sendEnd:g.op[lo+2],confidence:windows[lo]}
  return {minimum,j,target,send,execution,level:mid[j],chance:hit[j],mass:mass.slice(Math.max(0,j-1),j+2).reduce((a,b)=>a+b,0),risk:cost[j]}
 }
 const operational=evaluate(E[i]),price=evaluate(P[i])
 function compare(refLead,j){
  const gains=zeros(),probs=zeros()
  for(const {path,w} of near){
   const t=path[refLead+j]
   for(let h=0;h<J;h++){
    const g=path[refLead+h]/t-1
    gains[h]+=w*clip(g,-.05,.05)
    if(g>0)probs[h]+=w
   }
  }
  return {gains,probs}
 }
 return {issue,cut,used:days[k],until:lastEnd,gap,n:near.length,withGiro:ti>=P[i],withChannel:!!channelOk,operational,price,
  atExec:compare(E[i],operational.j),atNav:compare(P[i],operational.j),atNavOnly:compare(P[i],price.j)}
}
function emit({i,open,cache,pay,limit,cut,lag=0,no=false,channel=null,giros=null,earlyOnly=false}){
 const g=grid(i,open,pay,limit)
 function get(d,asof,isEarly){
  const visible=prefix(cache,asof)
  const gap=g.last-lower(open,visible.days.at(-1))
  return model({i,issue:d,cut:asof,visible,grid:g,gap,channel:isEarly?null:channel,giros:isEarly?null:giros,no})
 }
 const early=get(g.early,open[g.last-7-lag],true)
 const final=earlyOnly?null:get(pay,cut,false)
 return {i,g,early,final}
}
function legacy(a,line,mode='Y'){
 const {g,i,early,final}=a
 check(line.i===i&&line.N.vl===g.op[E[i]],'Divergencia en el calendario')
 const fallback=line[line.H],h=g.op.indexOf(fallback.vl)-E[i]
 check(h>=0&&h<J,'Fecha de la referencia no cubierta')
 const key=mode==='V'?'price':'operational',p=early?.[key],q=final?.[key]
 let score=0,prob=0,j=h,reason='falta'
 if(line.blocked||!line.amount){reason='veto';j=0}
 else if(q){
  const forecasts=mode==='V'?[final.atNavOnly]:[final.atNav,final.atExec]
  score=Math.min(...forecasts.map(x=>x.gains[h]))
  prob=Math.min(...forecasts.map(x=>x.probs[h]))
  if(q.j===h)reason='igual'
  else if(mode==='R'){j=q.j;reason='directo'}
  else if(!p)reason='sin_preaviso'
  else if(Math.abs(p.j-q.j)>2)reason='inestable'
  else if(!q.j&&p.j)reason='sin_margen'
  else if(score<.001||score*line.amount<20)reason='importe'
  else if(prob<.55)reason='probabilidad'
  else{j=q.j;reason='cambio'}
 }
 const change=j!==h
 return {j,h,via:change?'A':line.H,send:g.op[j],vl:g.op[j+E[i]],price:g.op[j+P[i]],change,reason,score,prob,
  known:change&&p?.j===j?early.issue:g.pay,margin:change&&p?.j===j?5+j:j}
}
function windowMass(p,j){
 const a=clip(j-1,0,J-3)
 return p[a]+p[a+1]+p[a+2]
}
// Solo cambia el momento de una espera K. La protección de E5 precede a cualquier filtro.
function decide(a,line,mode='Z'){
 check(mode==='Z'||mode==='I','Versión desconocida')
 const {g,i}=a,plan=line[line.H],h=g.op.indexOf(plan.vl)-E[i]
 check(line.i===i && h>=0 && h<J && line.N.vl===g.op[E[i]],'Calendario de referencia inválido')
 const keep={j:h,h,via:line.H,send:g.op[h],vl:plan.vl,price:g.op[h+P[i]],change:false,known:g.pay,margin:h,score:0,prob:0}
 if(line.blocked||!line.amount)return {...keep,reason:'veto'}
 if(line.H==='U'||line.U.send>g.pay)return {...keep,reason:'E5'}
 if(line.H!=='K'||h===0)return {...keep,reason:'inmediata'}
 const candidate=legacy(a,line)
 if(!candidate.change)return candidate
 const p=a.final?.operational?.minimum?.dist
 if(!p||p.length!==J||!p.every(x=>Number.isFinite(x)&&x>=0)||Math.abs(p.reduce((a,b)=>a+b,0)-1)>1e-8)
  return {...keep,reason:'falta'}
 const oldMass=windowMass(p,h),newMass=windowMass(p,candidate.j)
 const info={oldMass,newMass,alt:candidate.j,score:candidate.score,prob:candidate.prob}
 if(mode==='Z'&&newMass<oldMass)return {...keep,...info,reason:'ventana'}
 return {...candidate,...info,via:'A'}
}

const api={E,P,J,lower,history,grid,prefix,model,emit,legacy,decide,windowMass}
if(typeof module==='object')module.exports=api
else host.XPBrain118=api
})(typeof window==='undefined'?globalThis:window)
