/* XP-NEURAL-01: read-only TFT-inspired predictor. No engine, no orders, no LLM/API. */
(function(host,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else host.XPNeural=api})(typeof globalThis==='undefined'?this:globalThis,function(){
'use strict';
const sigmoid=x=>1/(1+Math.exp(-Math.max(-30,Math.min(30,x))));
const sp=x=>Math.max(0,x)+Math.log1p(Math.exp(-Math.abs(x)));
const softmax=x=>{let m=Math.max(...x),a=x.map(v=>Math.exp(v-m)),s=a.reduce((n,v)=>n+v,0);return a.map(v=>v/s)};
const mul=(x,w,b)=>w[0].map((_,j)=>x.reduce((s,v,i)=>s+v*w[i][j],b?b[j]:0));
const valid=x=>Number.isFinite(x)&&x>0;
const sd=a=>{let m=a.reduce((n,v)=>n+v,0)/a.length;return Math.sqrt(a.reduce((n,v)=>n+(v-m)**2,0)/a.length)};
function features(model,series,today){
 const map=new Map();for(const q of series||[]){const d=q[0],v=+q[1];if(typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&d<today&&valid(v))map.set(d,v)}
 const ss=[...map].sort((a,b)=>a[0].localeCompare(b[0]));if(ss.length<60+model.T)return null;
 const n=ss.length-1,prices=ss.map(q=>Math.log(q[1])),r=prices.map((p,i)=>i?p-prices[i-1]:0);
 // Refuse to forecast from interrupted or stale observations, not synthetic forward-filled closes.
 const recent=ss.slice(-60-model.T);const days=d=>Date.parse(d)/86400000;
 if(days(today)-days(ss[n][0])>10||recent.some((q,i)=>i&&days(q[0])-days(recent[i-1][0])>10))return null;
 let scale=null,X=[];
 for(let i=n-model.T+1;i<=n;i++){
  const p=prices[i],vol=Math.max(sd(r.slice(i-19,i+1)),.0005);scale=vol;
  const feat=[r[i],p-prices[i-5],p-prices[i-15],p-prices[i-30],p-prices[i-60],vol,sd(r.slice(i-59,i+1)),p-Math.max(...prices.slice(i-59,i+1))];
  X.push(feat.map((v,j)=>Math.max(-7,Math.min(7,(v-model.mean[j])/model.std[j]))))
 }
 return {X,dates:ss.slice(-model.T).map(q=>q[0]),origin:ss[n][0],base:ss[n][1],scale,recent:ss.slice(-24)}
}
function infer(model,X,fund){
 const {T,H,F,C,N,weights:p}=model; if(X.length!==T||fund<0||fund>3||X.some(x=>x.length!==F||!x.every(Number.isFinite)))throw Error('Entrada neuronal incompleta');
 let h=Array(H).fill(0), c=h.slice(),M=[],V=[];
 for(const a of X){
  const v=softmax(mul(a,p.vs,p.vb));V.push(v);const x=a.map((w,j)=>w*v[j]*F).concat(Array.from({length:4},(_,j)=>+(j===fund)),h);
  const z=mul(x,p.l,p.lb);const i=z.slice(0,H).map(sigmoid),f=z.slice(H,2*H).map(sigmoid),o=z.slice(2*H,3*H).map(sigmoid),g=z.slice(3*H).map(Math.tanh);
  c=c.map((v,j)=>f[j]*v+i[j]*g[j]);h=c.map((v,j)=>o[j]*Math.tanh(v));M.push(h.slice())
 }
 const att=Array.from({length:C},(_,j)=>softmax(M.map(v=>v.reduce((s,x,k)=>s+x*p.a[k][j],0)/Math.sqrt(H))));
 const ctx=att.flatMap(a=>Array.from({length:H},(_,j)=>a.reduce((s,w,k)=>s+w*M[k][j],0)));
 const u=h.concat(ctx),gate=mul(u,p.g,p.gb).map(sigmoid);const embedding=u.map((v,j)=>v*gate[j]);const raw=mul(embedding,p.o,p.ob);
 const pred=Array.from({length:N},(_,j)=>{const a=raw[3*j],b=raw[3*j+1],c=raw[3*j+2];return [a-sp(b),a,a+sp(c)]});
 return {pred,vs:V,att:Array.from({length:T},(_,i)=>att.map(a=>a[i])),mem:M,gate,embedding}
}
function forecast(model,series,fund,today){let a=features(model,series,today);if(!a)return null;const t=infer(model,a.X,fund),points=t.pred.map((q,i)=>q.map(x=>a.base*Math.exp(x*a.scale*Math.sqrt(i+1))));
 if(points.some(q=>!q.every(valid)))return null;return {...a,...t,points,fund}}
const STORE='xpneural01.forecasts.v1';
function issue(store,model,f,today,now=Date.now()){
 if(!f||!Array.isArray(f.points)||f.origin>=today||!valid(f.base))return null;
 try{const ledger=JSON.parse(store.getItem(STORE)||'{}');const key=model.name+'|'+f.fund+'|'+f.origin;
 if(ledger[key])return ledger[key];const record={model:model.name,version:model.version||0,fund:f.fund,origin:f.origin,issued:today,ts:now,base:f.base,scale:f.scale,embedding:f.embedding,points:f.points};ledger[key]=record;
 store.setItem(STORE,JSON.stringify(ledger));return record}catch(_){return null}
}
function summary(store,model,fund,series,today){
 try{const ledger=JSON.parse(store.getItem(STORE)||'{}');let n=0,inside=0,err=0,base=0;
 const ss=[...new Map(series)].filter(q=>q[0]<today&&valid(q[1])).sort((a,b)=>a[0].localeCompare(b[0]));
 for(const r of Object.values(ledger)){
  if(r.fund!==fund||r.model!==model.name||r.issued<r.origin)continue;const ix=ss.findIndex(q=>q[0]===r.origin);if(ix<0)continue;
  // Only test later exact 15 session close observations; exclude prices dated before/during issue.
  if(Math.abs(ss[ix][1]-r.base)>1e-8)continue;
  for(let i=0;i<r.points.length&&ix+i+1<ss.length;i++){
   const [date,v]=ss[ix+i+1];if(date<=r.issued)continue;
   const [lo,mid,hi]=r.points[i];if(![lo,mid,hi].every(valid))continue;n++;inside+=+(v>=lo&&v<=hi);err+=Math.abs(Math.log(v/mid));base+=Math.abs(Math.log(v/r.base));
  }
 }return {n,coverage:n?inside/n:null,mae:n?100*err/n:null,baseline:n?100*base/n:null}}catch(_){return {n:0,coverage:null,mae:null,baseline:null}}
}
// Incremental training is prospective and local. The encoder stays fixed;
// only the quantile head learns from previously registered and now matured forecasts.
// No replay rows, calendar estimates, or unobserved values can train.
const LEARN='xpneural01.learning.v1';
function learn(store,base,series,today){
 const w=base.weights,shape=w.o.length,dim=w.ob.length;
 let st;try{st=JSON.parse(store.getItem(LEARN)||'null')}catch(_){}
 const empty=()=>({model:base.name,version:0,o:w.o.map(a=>a.slice()),ob:w.ob.slice(),seen:{},last:null,samples:0,delta:Array(base.N).fill(0),lastDelta:0});
 if(!st||st.model!==base.name||st.o?.length!==shape||st.ob?.length!==dim||!st.o.every(a=>a.length===dim&&a.every(Number.isFinite))||!st.ob.every(Number.isFinite)||!st.seen)st=empty();
 const original=st,adapted=(v,ok=true)=>({...base,version:v.version,weights:{...w,o:v.o,ob:v.ob},learning:{version:v.version,last:v.last,samples:v.samples,delta:v.delta,lastDelta:v.lastDelta,ok}});
 let ledger;try{ledger=JSON.parse(store.getItem(STORE)||'{}')}catch(_){return adapted(st,false)}
 const ss=series.map(a=>[...new Map(a)].filter(q=>q[0]<today&&valid(q[1])).sort((a,b)=>a[0].localeCompare(b[0])));
 const maps=ss.map(a=>new Map(a.map((q,i)=>[q[0],i])));let events=[];
 for(const [key,r] of Object.entries(ledger)){
  if(r.model!==base.name||!Number.isInteger(r.fund)||r.fund<0||r.fund>=4||!valid(r.scale)||!valid(r.base)||!Array.isArray(r.embedding)||r.embedding.length!==shape||!r.embedding.every(Number.isFinite))continue;
  const ix=maps[r.fund].get(r.origin),a=ss[r.fund];if(ix===undefined||Math.abs(a[ix][1]-r.base)>1e-8)continue;
  const bits=st.seen[key]||0;
  for(let h=0;h<base.N&&ix+h+1<a.length;h++){
   const [date,actual]=a[ix+h+1];if(date<=r.issued||(bits&(1<<h)))continue;
   const y=Math.log(actual/r.base)/(r.scale*Math.sqrt(h+1));if(!Number.isFinite(y))continue;
   events.push({key,r,h,date,y:Math.max(-8,Math.min(8,y))});
  }
 }
 if(!events.length)return adapted(st);
 // Batch each published closing date in chronological order; one update/day if multiple funds mature.
 events.sort((a,b)=>a.date.localeCompare(b.date)||a.key.localeCompare(b.key)||a.h-b.h);
 st={...st,o:st.o.map(a=>a.slice()),ob:st.ob.slice(),seen:{...st.seen},delta:Array(base.N).fill(0),lastDelta:0};
 for(const date of [...new Set(events.map(e=>e.date))]){
  const batch=events.filter(e=>e.date===date),go=Array.from({length:shape},()=>Array(dim).fill(0)),gb=Array(dim).fill(0),count=Array(base.N).fill(0);
  for(const e of batch){
   const j=3*e.h,u=e.r.embedding,raw=Array.from({length:3},(_,k)=>u.reduce((a,v,i)=>a+v*st.o[i][j+k],st.ob[j+k])),p=[raw[0]-sp(raw[1]),raw[0],raw[0]+sp(raw[2])];
   const q=[.1,.5,.9],dp=p.map((v,k)=>(e.y>v?-q[k]:1-q[k])/3);
   const g=[sum3(dp),-dp[0]*sigmoid(raw[1]),dp[2]*sigmoid(raw[2])];
   for(let k=0;k<3;k++){gb[j+k]+=g[k];for(let i=0;i<shape;i++)go[i][j+k]+=u[i]*g[k]}
   count[e.h]++;st.seen[e.key]=(st.seen[e.key]||0)|(1<<e.h);
  }
  for(let j=0;j<dim;j++){const h=Math.floor(j/3);if(!count[h])continue;
   const b0=st.ob[j];st.ob[j]=clamp(b0-.001*(gb[j]/count[h]+.05*(b0-w.ob[j])),w.ob[j]-.15,w.ob[j]+.15);let change=Math.abs(st.ob[j]-b0);
   for(let i=0;i<shape;i++){const old=st.o[i][j];st.o[i][j]=clamp(old-.001*(go[i][j]/count[h]+.05*(old-w.o[i][j])),w.o[i][j]-.15,w.o[i][j]+.15);change+=Math.abs(st.o[i][j]-old)}
   st.delta[h]+=change;st.lastDelta+=change
  }
  st.version++;st.last=date;st.samples+=batch.length;
 }
 try{store.setItem(LEARN,JSON.stringify(st));return adapted(st)}catch(_){return adapted(original,false)}
}
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x)),sum3=a=>a[0]+a[1]+a[2];
const REPLAY_START='2026-12-07', REPLAY_CUTOFF='2026-12-29';
function daily(model,store,fund,series,today){
 const ss=[...new Map(series)].filter(q=>q[0]<today&&valid(q[1])).sort((a,b)=>a[0].localeCompare(b[0]));
 let ledger={};try{ledger=JSON.parse(store.getItem(STORE)||'{}')}catch(_){}
 const recorded=Object.values(ledger).filter(r=>r.model===model.name&&r.fund===fund&&r.issued>=REPLAY_CUTOFF&&r.origin<r.issued);
 const ix=new Map(ss.map((q,i)=>[q[0],i]));
 return ss.flatMap(([date,actual],i)=>{
  if(date<REPLAY_START)return [];
  if(date<REPLAY_CUTOFF){
   // Historical reconstruction: only closing values strictly earlier than the target.
   // Not a contemporaneously issued prediction and no claim about historical NAV publication hour.
   const f=forecast(model,ss.slice(0,i),fund,date);
   return [{date,actual,pred:f?.points[0]?.[1]??null,lo:f?.points[0]?.[0]??null,hi:f?.points[0]?.[2]??null,kind:'replay'}]
  }
  let best=null;
  for(const r of recorded){
   const j=ix.get(r.origin),h=i-j-1;
   if(j===undefined||date<=r.issued||h<0||h>=r.points.length||Math.abs(ss[j][1]-r.base)>1e-8)continue;
   if(!best||r.ts>best.r.ts)best={r,h};
  }
  const q=best?.r.points[best.h];return [{date,actual,pred:q?.[1]??null,lo:q?.[0]??null,hi:q?.[2]??null,kind:'live'}]
 });
}
return {features,infer,forecast,issue,summary,daily,learn,STORE,LEARN};
});
