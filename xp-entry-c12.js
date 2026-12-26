/* Extremos C12 de las trayectorias originales para el contraste en C18. */
(function(host){
'use strict';
function extremes(paths,weights,days){
 if(!paths.length||!days.length||weights.length!==paths.length)return null
 const sums=a=>a.reduce((s,v)=>s+v,0),quant=(a,q)=>{let b=a.slice().sort((u,v)=>u[0]-v[0]),sum=sums(b.map(x=>x[1])),part=0;for(let [z,v] of b)if((part+=v)>=q*sum)return z}
 let out={},first=0,second=0,all=[]
 for(let i=0;i<paths.length;i++){
  let a=paths[i],w=weights[i];if(a.length!==days.length||!a.every(Number.isFinite)||!(w>0))continue;
  let m=a.indexOf(Math.min(...a)),M=a.indexOf(Math.max(...a))
  if(m<M)first+=w;else if(m>M)second+=w;all.push({min:m,max:M,a,w})
 }
 if(!all.length)return null
 for(const kind of ['min','max']){
  let dates=all.map(q=>[q[kind],q.w]),t=quant(dates,.5),at=all.filter(q=>q[kind]===t)
  out[kind]={day:days[t],h:t+3,value:quant(at.map(q=>[q.a[t],q.w]),.5),from:days[quant(dates,.25)],to:days[quant(dates,.75)]}
 }
 out.first=first===second?'tie':first>second?'min':'max';out.firstMass=(first+second)?Math.max(first,second)/(first+second):null
 return out
}
const api={extremes};host.XpC12=api;if(typeof module==='object'&&module.exports)module.exports=api
})(typeof window==='undefined'?globalThis:window)
