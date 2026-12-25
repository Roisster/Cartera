/* Índice técnico del Núcleo: ninguna aportación ni efectivo se trata como retorno. */
(function(r,f){const a=f();if(typeof module==='object'&&module.exports)module.exports=a;else r.XpCoreIndex100=a})(typeof globalThis==='undefined'?this:globalThis,function(){
'use strict';
const REF=[.64,.08,.08,.20];
function build(archives,own,holdings,today){
 if(!Array.isArray(archives)||archives.length!==4)return {series:[],firstReal:null};
 const db=archives.map((a,i)=>{const map=new Map();for(const [d,v] of [...a,...(own?.[i]||[])])if(typeof d==='string'&&d<=today&&Number.isFinite(v)&&v>0)map.set(d,v);return map});
 const ds=[...db[0].keys()].filter(d=>db.every(m=>m.has(d))).sort();
 if(ds.length<2)return {series:[],firstReal:null};
 const byDate=new Map((holdings||[]).filter(([d,u])=>typeof d==='string'&&d<=today&&Array.isArray(u)&&u.length===4&&u.every(x=>Number.isFinite(x)&&x>=0)&&u.some(x=>x>0)));
 let level=100,firstReal=null,series=[[ds[0],100]],lastUnits=null;
 for(let j=1;j<ds.length;j++){
  const prev=ds[j-1],d=ds[j],a=db.map(m=>m.get(prev)),b=db.map(m=>m.get(d)),u=byDate.get(prev);
  if(u)lastUnits=u;
  let weights=REF;
  if(lastUnits){let v=lastUnits.map((x,i)=>x*a[i]),sum=v.reduce((s,x)=>s+x,0);if(sum>0){weights=v.map(x=>x/sum);firstReal??=prev}}
  level*=1+weights.reduce((s,w,i)=>s+w*(b[i]/a[i]-1),0);
  if(!Number.isFinite(level)||level<=0)return {series:[],firstReal:null};
  series.push([d,level])
 }
 return {series,firstReal}
}
return {build,REF:REF.slice()};
});
