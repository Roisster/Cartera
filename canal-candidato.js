/* XP-CHANNEL-C01. Visual, no señales de compra. Cada pivote requiere 3 cierres
 posteriores; los dos últimos pivotes del mismo lado fijan una directriz.
 Nunca se reescriben emisiones GIROS ni se usa información posterior al corte. */
(function(host,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else host.XpCanalCandidato=api})(typeof globalThis==='undefined'?this:globalThis,function(){
'use strict';
const WING=3,MIN_SEP=5,MAX_AGE=40;
function edge(c,i){return c.base+c.slope*(i-c.a)}
function bounds(c,i){let e=edge(c,i);return c.z===1?[e,e+c.width]:[e-c.width,e]}
function build(v,{includeForming=false}={}){
 const timeline=[],pivots={1:[],'-1':[]};
 let candidates={1:null,'-1':null},lastReset=0;
 for(let i=0;i<v.length;i++){
  const y=v[i];if(!Number.isFinite(y)||y<=0){pivots[1]=[];pivots[-1]=[];candidates={1:null,'-1':null};lastReset=i+1;timeline.push(null);continue}
  const k=i-WING;
  if(k>=lastReset+WING)for(const z of [1,-1]){
   const price=z*v[k];
   if(v.slice(k-WING,k+WING+1).every((p,j)=>j===WING||price<z*p)){
    pivots[z].push(k);
    if(pivots[z].length>2)pivots[z].shift();
    const [a,b]=pivots[z];candidates[z]=null;
    if(a==null||b==null||b-a<MIN_SEP||(v[b]-v[a])*z<=0)continue;
    let c=a+1;for(let t=a+2;t<b;t++)if(z*v[t]>z*v[c])c=t;
    let slope=(v[b]-v[a])/(b-a),base=v[a],width=z*(v[c]-base-slope*(c-a));
    if(!(width>0))continue;
    // The opposite parallel must contain the preceding movement. Do not select
    // a convenient narrower line through a peak that is not the true extreme.
    if(v.slice(a,b+1).some((p,t)=>{let e=z*(p-base-slope*t);return e< -1e-10||e>width+1e-10}))continue;
    candidates[z]={z,a,b,c,confirmed:i,slope,base,width,active:null,dead:false};
   }
  }
  let active=[],forming=[];
  for(const z of [1,-1]){
   let c=candidates[z];if(!c||c.dead)continue;
   if(i-c.b>MAX_AGE){c.dead=true;continue}
   let [lo,hi]=bounds(c,i),inside=y>=lo-1e-10&&y<=hi+1e-10;
   if(c.active!==null&&!inside){c.dead=true;continue}
   if(c.active===null&&inside&&z*(y-v[c.c])>0)c.active=i;
   if(c.active!==null&&!c.dead)active.push(c);else if(includeForming&&inside&&!c.dead)forming.push(c);
  }
  active.sort((a,b)=>b.active-a.active||b.b-a.b||b.z-a.z);
  forming.sort((a,b)=>b.confirmed-a.confirmed||b.b-a.b||b.z-a.z);const c=active[0]||forming[0];timeline.push(c?{z:c.z,a:c.a,b:c.b,c:c.c,confirmed:c.confirmed,active:c.active,slope:c.slope,base:c.base,width:c.width}:null);
 }
 return timeline
}
function confluence(c,p,targetIndex,z,relativeTolerance){
 if(!c||c.active===null||c.z!==z||!Number.isFinite(p)||p<=0||!Number.isFinite(targetIndex))return false;
 const [lo,hi]=bounds(c,targetIndex);
 const expected=z===1?hi:lo;
 return Math.abs(p/expected-1)<=relativeTolerance
}
return {build,bounds,confluence,WING,MIN_SEP,MAX_AGE}
});
