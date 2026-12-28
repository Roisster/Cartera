/* xPerity v115. Sin acceso a precios de ejecución, almacenamiento ni funciones de reparto. */
(function(host){
'use strict'
const M=typeof module==='object'?require('./xp-coordinador15.js'):host.XpCoord15
const check=(x,s)=>{if(!x)throw Error(s)}
const sum=a=>a.reduce((x,y)=>x+y,0)
const date=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
const sd=a=>{const m=sum(a)/a.length;return Math.sqrt(sum(a.map(x=>(x-m)**2))/(a.length-1))}
function week(series,asof){
 let shock=0,down=0
 for(const rows of series.slice(0,3)){
  const s=rows.filter(q=>q[0]<=asof).slice(-69)
  check(s.length===69,'Faltan cierres para calcular la señal semanal.')
  const log=s.map(x=>Math.log(x[1])),r=log.slice(1).map((x,i)=>x-log[i])
  const prior=sd(r.slice(0,63)),move=log[68]-log[63]
  if(move<0)down++
  if(move < -Math.sqrt(5)*prior && sd(r.slice(-5))>prior)shock++
 }
 return {shock,down}
}
// Fechas de ejecución de E5. El campo vl es la fecha operativa. La fecha de comunicación es la primera apertura inclusiva.
function grid(i,cal,op){
 const d=cal.days[0],opens=op.filter(x=>x>=d)
 check(opens.length>3&&opens.every((a,k)=>date(a)&&(!k||a>opens[k-1])),'Calendario insuficiente o desordenado.')
 const u=cal.days.map(send=>({send,h:opens.findIndex(x=>x>=send)})).filter(a=>a.h>=0)
 return (t,h)=>{
  const row=u.find(o=>o.h===h),vl=opens[h+(i<2?t:i===2?2:1)]
  return row&&date(vl)&&vl>=row.send&&vl<cal.limit?{send:row.send,vl}:null
 }
}
function vote(i,t,m,cal,op){
 if(!m)return {ok:false,g:0}
 const limit=cal.days[15]||cal.limit,options=[],days=op.filter(d=>d>=cal.days[0])
 for(const send of cal.days.slice(0,15)){
  const h=days.findIndex(d=>d>=send)
  if(h<0)break
  const vl=days[h+(i===2?2:t)]
  if(!vl||vl>=limit||vl>m.q.at(-1).day)break
  options.push({send,vl})
 }
 const a=M.economic(m,options,limit,null)
 return a?.wait?{ok:true,g:a.choice.gain}:{ok:false,g:0}
}
function prepare({series,cuts,cal,opens,t,maps}){
 const day=cal.days[0],asof=cuts.slice().sort()[0]
 check(t===3&&date(day)&&date(cal.limit)&&cal.days.every((d,i)=>date(d)&&d<cal.limit&&(!i||d>cal.days[i-1])),'Plazo o calendario inválido.')
 check(cuts.length===4&&series.length===4&&opens.length===4,'Se necesitan los cuatro fondos.')
 const visible=series.map((s,i)=>{
  const rows=s.filter(q=>q[0]<=cuts[i])
  check(date(cuts[i])&&cuts[i]<day&&rows.at(-1)?.[0]===cuts[i]&&rows.every(([d,p],k)=>date(d)&&Number.isFinite(p)&&p>0&&(!k||d>rows[k-1][0])),'Hay un corte de VL sin confirmar.')
  return rows
 })
 const votes=visible.slice(0,3).map((s,i)=>{
  const m=maps===undefined?M.prepare(i,s,day,M.simulate):maps[i]
  check(!m||m.cut===cuts[i],'El mapa y el VL tienen cortes distintos.')
  return [1,2,3].map(h=>vote(i,h,m,cal,opens[i]))
 })
 const schedules=opens.map((op,i)=>{
  const entry=grid(i,cal,op),n=entry(t,0)
  check(n&&n.send===day,'Falta la primera fecha de valoración.')
  return {N:n,U:i===3?null:entry(t,10),P:i===3?null:entry(t,11)}
 })
 return {day,limit:cal.limit,asof,t,cuts,votes,schedules,...week(visible,asof)}
}
function rule(a,cash,vix,fear,uni){
 const tests=a.votes.map(x=>uni?x:[x[a.t-1]])
 const candidate=tests.map(s=>s.every(v=>v.ok))
 const n=candidate.filter(Boolean).length
 const state=(a.shock>=2&&vix<20&&!fear&&n>=2)||(n===3&&a.down>=2)
 const wait=tests.map((s,i)=>state&&candidate[i]&&!fear&&!cash[3]&&cash[i]>=200&&s.every(v=>cash[i]*v.g>=20))
 return {n,state,wait}
}
function decide(a,{cash,vix,fear,col,k}){
 check(cash.length===4&&cash.every(c=>Number.isSafeInteger(c)&&c>=0)&&Number.isFinite(vix)&&vix>0&&Number.isFinite(col)&&typeof fear==='boolean'&&fear===(vix>30&&col>=.10),'Reparto, VIX o colchón inválido.')
 const u=rule(a,cash,vix,fear,true),p=rule(a,cash,vix,fear,false)
 const lines=cash.map((amount,i)=>{
  const g=a.schedules[i],N=g.N
  const U=col>=.10&&u.wait[i]&&g.U?g.U:N,P=col>=.10&&p.wait[i]&&g.P?g.P:N
  const stop=!!(fear||col<.1||!amount)
  const K=stop?N:k[i]
  check(date(K.send)&&date(K.vl)&&K.send>=a.day&&K.vl>=K.send&&K.vl<a.limit&&(K.send===a.day?K.vl===N.vl:K.vl>N.vl),'Fecha de Kalman incoherente.')
  const unum=U.send>a.day,kal=K.send>a.day
  const H=stop?'N':unum?'U':kal?'K':'N'
  const D=!stop&&unum&&kal?'U':'N'
  return {i,amount,N,U,K,P,H,D,both:unum&&kal,blocked:stop,reason:!amount?'cero':fear?'miedo':col<.1?'colchon':unum&&kal?'ambos':unum?'unanimidad':kal?'kalman':'inmediato'}
 })
 return {day:a.day,t:a.t,asof:a.asof,limit:a.limit,shock:a.shock,down:a.down,n:u.n,np:p.n,lines}
}
if(typeof module==='object')module.exports={week,vote,prepare,rule,decide}
else host.XPFiltro115={week,vote,prepare,rule,decide}
})(typeof window==='undefined'?globalThis:window)
