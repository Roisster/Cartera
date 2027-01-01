/* NC-VIX-INTEGRADA-01, adaptación de amplitud del pronóstico actual y experimental. No reemplaza pronósticos o cuadernos previos. */
(function(host,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else host.XPNeuralContextVol=api})(typeof globalThis==='undefined'?this:globalThis,function(){
'use strict';
const STORE='xpneuralcontext.vol.shadow.v1', H=5;
const avg=a=>a.reduce((s,v)=>s+v,0)/a.length, rms=a=>Math.sqrt(avg(a.map(x=>x*x))), clip=(v,l,h)=>Math.max(l,Math.min(h,v)), day=d=>Date.parse(d+'T00:00:00Z')/864e5;
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(day(d))&&new Date(day(d)*864e5).toISOString().slice(0,10)===d;
const validVix=x=>typeof x==='number'&&Number.isFinite(x)&&x>0&&x<1000;
const med=a=>{const b=[...a].sort((a,b)=>a-b);return b[(b.length-1)>>1]};
function merge(seed,rows,today){const m=new Map();for(const [d,v] of seed||[])if(validDate(d)&&d<today&&validVix(v))m.set(d,v);
 for(const [d,v] of rows||[]){if(!validDate(d)||d>=today||!validVix(v))continue;if(m.has(d)&&Math.abs(m.get(d)-v)>.005+1e-10)return {falta:'Discrepancia entre cierres oficiales del VIX'};m.set(d,v)}
 return {rows:[...m].sort((a,b)=>a[0].localeCompare(b[0]))}}
function net(n,x){const z=x.map((v,i)=>clip((v-n.mean[i])/n.scale[i],-5,5));const p=n.members.map(m=>m.W.reduce((a,w,k)=>m.b[k].map((v,j)=>{const s=a.reduce((t,y,i)=>t+y*w[i][j],v);return k<m.W.length-1?Math.tanh(s):s}),z));return p[0].map((_,i)=>avg(p.map(a=>a[i])))}
function forecast(M,X,B,serie,vix,f){
 if(!Number.isInteger(f)||f<0||f>3||serie.length<X.VENTANA)return {falta:'Historial insuficiente'};
 const s=serie.slice(-64);if(!s.every((x,i)=>validDate(x[0])&&Number.isFinite(x[1])&&x[1]>0&&(!i||day(x[0])-day(s[i-1][0])>0&&day(x[0])-day(s[i-1][0])<=10)))return {falta:'Historial con huecos o VL inválidos'};
 const [cut,anchor]=s.at(-1),v=vix.filter(x=>x[0]<cut).slice(-21);if(v.length!==21||day(cut)-day(v.at(-1)[0])>7||!v.every((x,i)=>validDate(x[0])&&validVix(x[1])&&(!i||day(x[0])-day(v[i-1][0])>0&&day(x[0])-day(v[i-1][0])<=7)))return {falta:'VIX previo insuficiente o atrasado'};
 const l=s.map(x=>100*Math.log(x[1])),r=l.slice(1).map((x,i)=>x-l[i]),i=l.length-1,one=[0,1,2,3].map(x=>+(x===f)),vx=v.at(-1)[1];
 const weight=r.map((_,j)=>.94**(r.length-1-j));const ew=Math.sqrt(r.reduce((a,x,j)=>a+weight[j]*x*x,0)/weight.reduce((a,x)=>a+x,0));
 const features=[...one,...[1,2,3,5,10,21,63].map(h=>l[i]-l[i-h]),...[rms(r.slice(-5)),rms(r.slice(-21)),rms(r),ew].map(x=>Math.log(Math.max(x,.02))),l[i]-Math.max(...l.slice(-63)),l[i]-Math.min(...l.slice(-63)),...r.slice(-10)];
 const z=[Math.log(vx),Math.log(vx/v[15][1]),Math.log(vx/med(v.map(x=>x[1])))],x=[...features,...z,...one.map(o=>o*z[0])];
 const amp=clip(Math.exp(net(M.amp,x)[0]),.02,20);
 // La dirección sale del modelo de producción sin cambiar ni un peso.
 // Q50 está en log-retorno, normalizado originalmente por la desviación de 20 cierres.
 const original=X.pronostica(B.red,serie,f);if(original.falta)return original;
 const r20=r.slice(-20),mu=avg(r20),vol20=Math.max(.05,Math.sqrt(avg(r20.map(x=>(x-mu)**2))));
 const q=original.q.map(a=>100*.5*a[1]*amp/vol20);
 const points=q.map((y,h)=>({center:anchor*Math.exp(y/100),lower:anchor*Math.exp(M.bounds[f][0][h]*amp*Math.sqrt(h+1)/100),upper:anchor*Math.exp(M.bounds[f][1][h]*amp*Math.sqrt(h+1)/100)}));
 if(!Number.isFinite(amp)||!points.every(p=>[p.center,p.lower,p.upper].every(v=>Number.isFinite(v)&&v>0)&&p.lower<anchor&&p.upper>anchor))return {falta:'Resultado no válido'};
 return {cut,anchor,vix:vx,vixDate:v.at(-1)[0],rms:amp,points};
}
function read(store){try{const r=JSON.parse(store.getItem(STORE)||'{}');return r&&typeof r==='object'&&!Array.isArray(r)?r:null}catch(_){return null}}
function emit(store,M,X,B,base,serie,vix,f,now){
 if(!base)return {falta:'Sin previsión base registrada'};
 const id=[M.id,base.isin,base.origen].join('|'),all=read(store);if(!all)return {falta:'Registro local ilegible'};
 const p=forecast(M,X,B,serie.filter(x=>x[0]<=base.origen),vix,f);if(p.falta)return p;
 if(p.cut!==base.origen||Math.abs(p.anchor-base.base)>.0005)return {falta:'Corte distinto al de NEURAL'};
 const make=t=>({id,model:M.id,baseModel:base.modelo,isin:base.isin,cut:p.cut,anchor:p.anchor,vix:p.vix,vixDate:p.vixDate,rms:p.rms,issued:new Date(t).toISOString(),sessions:base.sesiones.map((s,h)=>({h:h+1,date:s.fecha,valid:!!s.valida&&!!s.fecha&&t<X.limite(s.fecha),...p.points[h]}))});
 if(Object.hasOwn(all,id)){const old=all[id],t=Date.parse(old?.issued);if(!Number.isFinite(t)||t<Date.parse(base.emitida)||t>now||JSON.stringify(old)!==JSON.stringify(make(t)))return {falta:'Registro VIX incoherente; conservado sin cambios'};return {record:old}}
 const e=make(now);if(!e.sessions.some(x=>x.valid))return {falta:'Sin sesiones futuras elegibles'};
 try{all[id]=e;store.setItem(STORE,JSON.stringify(all))}catch(_){return {falta:'No se pudo guardar la curva'}}
 return {record:e}
}
function reconstruction(M,X,B,s,vix,f,h=5,n=30){return s.slice(-n).map((x,k)=>{const j=Math.max(0,s.length-n)+k,cut=j-h,p=cut>=0?forecast(M,X,B,s.slice(0,cut+1),vix,f):{falta:'historial'};return {date:x[0],actual:x[1],point:p.falta?null:p.points[h-1],origin:p.cut}})}
return {STORE,merge,forecast,emit,reconstruction};
});
