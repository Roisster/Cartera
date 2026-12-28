// XP-BRAIN 120-S10. Coeficientes cerrados en diciembre de 2021.
(function(host){
'use strict'
const A=host.XPBrain118,F=host.XpCortesVL
const C=(()=>{
const A=host.XpCoord15,C=host.XpC18
function anchor(rows){
 const h=A.history(rows),p=C.propose(h).plain,l=C.lineOf(p),width=l.hi-l.lo
 const floor=C.level(l,'lo',-1),y=h.at(-1).value
 return {anchor:p,level:floor,width,slope:l.slope,pos:(y-floor)/width}
}
// Geometría previa congelada. Una rotura no puede desaparecer al redibujar el canal hoy.
function measure(rows,now,prev){
 const h=A.history(rows),val=h.at(-1).value,w=now.width
 const pos=q=>(q.value-(now.level+now.slope*(q.x+1)))/w
 const previous=h.slice(-6,-1).map(pos)
 const prevPos=h.slice(-6).map(t=>(t.value-(prev.level+prev.slope*(t.x-h.at(-2).x)))/prev.width)
 const p=prevPos.at(-2),q=prevPos.at(-1)
 // Igualdad numérica sobre el borde. Se conserva la coordenada completa para la distancia.
 const a=+p.toFixed(10),b=+q.toFixed(10)
 const br=b>1&&a<=1?1:b<0&&a>=0?-1:0
 const test=a>1&&b<=1?1:a<0&&b>=0?-1:0
 return {level:now.level,width:w,slope:now.slope,pos:now.pos,mid:now.level+w/2,high:now.level+w,
   br,test,prevPos:p,projected:q,anchor:now.anchor,change1:now.pos-previous.at(-1),change5:now.pos-previous[0],
   start:h[0].day,last:val}
}
function vector(ch,sd){
 const unit=sd*ch.last
 return [ch.pos,ch.slope/unit,Math.log(ch.width/unit),ch.change1,ch.change5,ch.br,ch.test]
}
return {anchor,measure,vector}
})()
const J=11, dates=[1,2,3,5,10],sum=x=>x.reduce((a,b)=>a+b,0)
const min=x=>x.indexOf(Math.min(...x)),max=x=>x.indexOf(Math.max(...x))
const range=n=>Array.from({length:n},(_,i)=>i), days=range(J)
function validate(ok,msg){if(!ok)throw new Error(msg)}
function grid({i,op,clock,cutoff,limit,issue,available}){
 validate(clock<cutoff&&available<=issue&&op[0]>=issue,'Recalcular calendario tras el corte')
 validate(op.length===J+A.E[i]&&op.every((d,j)=>d<limit&&(!j||op[j-1]<d)),'Ventana fuera de ciclo')
 return days.map(j=>({j,send:op[j],nav:op[j+A.P[i]],exec:op[j+A.E[i]]}))
}
function kalman(k,issue,cut){
 validate(k.issue===issue&&k.cut===cut&&k.us<=k.pending&&k.pending<issue&&k.cut<k.pending&&(!k.mature||k.mature<=cut),'Entrada de Kalman no disponible')
 if(!k.z)return {...k,j:0,gain:0,curve:null}
 const gains=k.z.map((z,a)=>z*k.sig*Math.sqrt(dates[a]))
 let j=0,gain=0
 gains.forEach((v,a)=>{if(k.z[a]>.15&&v>gain){j=dates[a];gain=v}})
 const curve=days.map(h=>{
  if(!h)return 0
  const b=dates.findIndex(v=>v>=h),a=dates[b-1]||0,t=(h-a)/(dates[b]-a)
  return (gains[b-1]||0)*(1-t)+gains[b]*t
 })
 return {...k,j,gain,gains,curve}
}
function checkGiro(q,cut,issue,op){
 if(!q)return 'sin emisión'
 if(q.vl>cut||q.em>issue||q.vl>q.em)throw Error('GIROS posterior al corte')
 if(!q.on)return 'inactiva'
 if(q.vl!==cut)return 'desfasada'
 if(![1,-1].includes(q.z)||!(q.P>0))return 'inválida'
 if(!op.includes(q.T))return 'fuera de ventana'
 return 'activa'
}
function distance(x,y){let s=0;for(let i=0;i<x.length;i++)s+=(x[i]-y[i])**2;return s/x.length}
function weights(rows,key){
 const n=rows.length,nn=Math.min(80,n)
 const order=range(n).sort((a,b)=>rows[a][key]-rows[b][key])
 const band=Math.max(.05,rows[order[nn-1]][key])
 const part=order.slice(0,nn).map(h=>Math.exp(-.5*rows[h][key]/band)),z=sum(part)
 const w=Array(n).fill(.20/n)
 for(let j=0;j<nn;j++)w[order[j]]+=.8*part[j]/z
 return w
}
function quant(x,w){
 const ord=range(x.length).sort((a,b)=>x[a]-x[b])
 let a=0,ans=[],p=[.1,.5,.9]
 for(const k of ord){
  a+=w[k]
  while(ans.length<3&&a>=p[ans.length])ans.push(x[k])
  if(ans.length===3)return ans
 }
 throw Error('Masa insuficiente')
}
function estimate(rows,key,grid,show){
 const w=weights(rows,key),vl=days.map(()=>0),curve=days.map(()=>0)
 const dist=[days.map(()=>0),days.map(()=>0)],level=[days.map(()=>0),days.map(()=>0)]
 for(let h=0;h<rows.length;h++){
  const y=rows[h].y
  for(let j=0;j<J;j++){vl[j]+=w[h]*y[j];curve[j]+=w[h]*(y[0]/y[j]-1)}
  if(show==='G'){
   const t=[min(y),max(y)]
   for(let b=0;b<2;b++){const j=t[b];dist[b][j]+=w[h];level[b][j]+=w[h]*y[j]}
  }
 }
 const j=max(curve),r={j,vl,curve,n:rows.length,until:rows[0].end}
 if(show==='G'){
  const extremes=dist.map((mass,b)=>{
   const at=max(mass),px=level[b].map((x,i)=>mass[i]?x/mass[i]:null)
   return {at,date:grid[at].nav,value:px[at],mass,px,band:quant(rows.map(r=>b?Math.max(...r.y):Math.min(...r.y)),w)}
  })
  r.low=extremes[0];r.high=extremes[1]
 }
 if(show==='C'){
  r.zone=quant(rows.map(o=>o.y[j]),w)
  r.direction=vl.at(-1)>vl[0]?'alza':vl.at(-1)<vl[0]?'baja':'lateral'
 }
 return r
}
// El estado de Predict y la geometría se calculan independientemente.
// Se comparten fechas y trayectorias para que el contraste sea emparejado.
function propose({i,issue,cut,op,grid,visible,gap,channel,channelHistory,signal,k,no=false}){
 const {days:d,p,states}=visible,t=d.length-1,here=states[t],lead=A.P[i],last=10+lead
 validate(d[t]<=cut&&cut<issue&&gap>=1&&here&&d.length===p.length&&d.length===states.length,'Historial sin cerrar')
 validate(channel&&channel.asof===cut&&channel.width>0,'C18 desfasado')
 const ch=C.vector(channel,here.sigma),K=kalman(k,issue,cut)
 const status=checkGiro(signal,cut,issue,op.slice(0,last+1))
 const on=status==='activa',high=on&&signal.z===1,ti=on?op.indexOf(signal.T):-1
 const joint=!!(high&&channel.pos>=.75&&K.j>0&&signal.T<grid[K.j].nav)
 const rows=[],base=Math.exp(p[t])
 for(let u=t-gap-last;u>=63&&rows.length<1260;u--){
  const end=d[u+gap+last],prior=channelHistory[d[u]]
  if(!prior||no&&prior.start<'2021'&&end>='2020')continue
  validate(prior.asof===d[u]&&end<=d[t],'Análogo no maduro')
  const s=states[u],scale=Math.max(.4,Math.min(2.5,here.sigma/s.sigma))
  const path=[]
  for(let j=0;j<=last;j++)path.push(base*Math.exp((p[u+gap+j]-p[u])*scale))
  const state=distance(here.x,s.x),dc=distance(ch,C.vector(prior,s.sigma))
  let dg=state
  if(on){
   const b=high?max(path):min(path)
   const z=Math.log(path[b]/signal.P)/(here.sigma*Math.sqrt(gap+ti))
   dg+=z*z+((b-ti)/last)**2
  }
  rows.push({end,state,dc,dg,mix:dc+dg,y:path.slice(lead)})
 }
 validate(rows.length>=24,'Muestra de precios insuficiente')
 const G=estimate(rows,'dg',grid,'G'),G0=high?estimate(rows,'state',grid):G
 const Channel=estimate(rows,'dc',grid,'C'),Confluence=joint?estimate(rows,'mix',grid):null
 return {i,issue,cut,used:d[t],gap,grid,channel,signal,status,joint,high,K,G,G0,Channel,Confluence}
}

const beta=Object.freeze([-0.10453558624372261, 0.4874706812647707, 0.24747525124427905, 0.19171672436585188, 0.06824801038490105])
function choose(x,p,eligible,b=beta){
 const h=x.K.j
 if(!eligible||!h||h===10||h===p||!x.K.curve)return p
 function value(j){
  if(!j)return 0
  const w=x.K.sig*Math.sqrt(j)
  return w*(b[0]*Math.sqrt(j/10)+b[1]*(x.K.curve[j]/w)+b[2]*(x.Channel.curve[j]/w)+b[3]*(x.G.curve[j]/w)+b[4]*Number(j===h&&x.joint))
 }
 return value(h)>value(p)?h:p
}
function geometry(rows){
 const history=Object.create(null)
 let prev
 for(let k=Math.max(60,rows.length-1550);k<rows.length;k++){
  const w=rows.slice(Math.max(0,k-125),k+1),t=C.anchor(w),asof=rows[k][0]
  if(prev)history[asof]={...C.measure(w,t,prev),asof}
  prev=t
 }
 return history
}
function review(brain,line,pred,cal,series,cut,op,pending,vix){
 if(!pred||pred.h===10||!pred.h||line.H!=='K'||line.blocked||!line.amount||line.U.send!==line.N.send||brain.via!=='A'||brain.without118)return brain
 try{
  const {i}=line,issue=cal.first,p=op.indexOf(brain.send),h=pred.h
  const fund=F.funds[i]
  if(p<0||p>10||h===p||h!==op.indexOf(line.K.send)||fund.lag!==A.P[i]||fund.ejecucion!==A.E[i])return brain
  op=op.slice(0,J+A.E[i])
  const grid=days.map(j=>({j,send:op[j],nav:op[j+A.P[i]],exec:op[j+A.E[i]]}))
  if(!grid.every(q=>q.exec<cal.limit&&cal.days.includes(q.send)&&F.estimate(i,q.send,'antes')?.vl===q.nav&&F.estimarEjecucion(i,q.send,'antes')?.ejecucion===q.exec)||grid[h].exec!==line.K.vl||grid[p].exec!==brain.exec)return brain
  const rows=series.filter(q=>q[0]<=cut)
  if(rows.at(-1)?.[0]!==cut||!(pred.sig>0))return brain
  const open=host.XPRevision118.dates(i,cal)
  const visible=A.history(open.filter(d=>d<=cut),rows)
  const gap=A.lower(open,issue)-A.lower(open,cut)
  if(gap!==2||visible.days.at(-1)!==cut)return brain
  const signal=host.XPSignalAt118(i,rows,vix,cut,issue)
  const channelHistory=geometry(rows)
  const k={issue,cut,pending,us:pred.lastUS,z:pred.choices.map(o=>o.z),sig:pred.sig}
  // La agenda toma los dos cierres anteriores a la primera apertura.
  const x=propose({i,issue,cut,op,grid,visible,gap,channel:channelHistory[cut],channelHistory,signal,k})
  if(x.K.j!==h||choose(x,p,true)!==h)return brain
  return {...brain,via:'K',send:line.K.send,exec:line.K.vl,detail:{...brain.detail,reason:'selector120',brain:brain.send,channel:x.Channel.j,giros:x.G.j,joint:x.joint}}
 }catch{return brain}
}
host.XPSelector120=Object.freeze({review,choose,propose,geometry})
})(window)
