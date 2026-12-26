/* XP-ENTRY 101 · XP-REC-15/02 frozen shadow forecast.
 * No orders, payment access, ledger updates or allocation. Inputs are
 * confirmed NAV series and optional S70 amounts; all computation is local.
 */
(function(host){
'use strict';
const standalone=typeof module!=='undefined'&&module.exports;
const B=standalone?require('./xp-entry-bank.js'):host.XpEntryBank101,cal=standalone?require('./calendario-orden.js'):host.XpOrdenX11;
const W=[.64,.08,.08,.20],L=[3,3,2,1],H=15,DAY=864e5,model='XP-REC-15/02';
const sum=a=>a.reduce((s,x)=>s+x,0),dot=(a,b)=>a.reduce((s,x,i)=>s+x*b[i],0),mean=a=>sum(a)/a.length,clip=(x,l,h)=>Math.max(l,Math.min(h,x)),std=a=>Math.sqrt(mean(a.map(v=>(v-mean(a))**2)));
const valid=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
function unpack(s){
 const a=typeof Buffer!=='undefined'?Uint8Array.from(Buffer.from(s,'base64')):Uint8Array.from(atob(s),x=>x.charCodeAt(0));
 const v=new DataView(a.buffer,a.byteOffset,a.byteLength);return Float64Array.from({length:a.length/4},(_,i)=>v.getFloat32(i*4,true))
}
const bank=B?unpack(B.paths):null,features=B?unpack(B.features):null,N=B?.n||0;
const dcache=new Map(),odcache=new Map();
function dist(a,b){
 if(a>b)return -dist(b,a);let key=a+'|'+b;if(dcache.has(key))return dcache.get(key);
 let n=0;for(let t=Date.parse(a)+DAY;t<=Date.parse(b);t+=DAY)if(cal.sesion(new Date(t).toISOString().slice(0,10)))n++;
 if(dcache.size>20000)dcache.clear();dcache.set(key,n);return n
}
function next(d,h=1){let key=d+'|'+h;if(odcache.has(key))return odcache.get(key);
 let t=Date.parse(d);while(h){t+=DAY;if(cal.sesion(new Date(t).toISOString().slice(0,10)))h--}let v=new Date(t).toISOString().slice(0,10);if(odcache.size>20000)odcache.clear();odcache.set(key,v);return v}
function weightedQ(a,w,q){
 const ids=a.map((_,i)=>i).filter(i=>w[i]>0).sort((i,j)=>a[i]-a[j]||i-j);
 if(!ids.length)return NaN;let total=sum(ids.map(i=>w[i])),c=0,lastX=a[ids[0]],lastP=0;
 for(let i of ids){let pt=(c+w[i]/2)/total;if(q<=pt)return pt===lastP?lastX:lastX+(a[i]-lastX)*clip((q-lastP)/(pt-lastP),0,1);lastP=pt;lastX=a[i];c+=w[i]}return lastX
}
function normalize(w){let t=sum(w);return t>0?w.map(x=>x/t):w.map(()=>1/w.length)}
function state(series,d,allowStale=false){
 if(!valid(d)||!Array.isArray(series)||series.length!==4)return null;
 let ps=series.map(a=>a.filter(v=>Array.isArray(v)&&valid(v[0])&&v[0]<d&&Number.isFinite(v[1])&&v[1]>0).slice().sort((x,y)=>x[0].localeCompare(y[0])));
 let p=[],s=[],feat=[],last=[],pos=[],dd=[];
 for(let a of ps){
  if(a.length<13||a.some((x,i)=>i&&x[0]<=a[i-1][0]))return null;
  let k=a.length-1,latest=a[k];last.push(latest[0]);p.push(latest[1]);
  if(!allowStale&&(dist(latest[0],d)>3||Date.parse(d)-Date.parse(latest[0])>7*DAY))return null;
  let chg=[];
  for(let j=k;j>Math.max(0,k-63);j--){
   const n=Math.max(1,dist(a[j-1][0],a[j][0]));if(n>10)break;chg.push([n,Math.log(a[j][1]/a[j-1][1])**2/n])
  }
  if(chg.length<12)return null;chg.reverse();
  let v=mean(chg.slice(0,12).map(x=>x[1]));for(let [n,q] of chg.slice(12))v=.94**n*v+(1-.94**n)*q;
  if(!(v>0))return null;let sd=Math.sqrt(v);s.push(sd);
  const x=a.slice(-7).map(x=>x[1]).reverse(),f=[0,1,3].map((k,j)=>clip(Math.log(x[k]/x[k+j+1])/sd/Math.sqrt(j+1),-4,4));feat.push(f);
  let y=a.slice(-21).map(v=>v[1]),hi=Math.max(...y),lo=Math.min(...y);pos.push((y.at(-1)-lo)/Math.max(hi-lo,y.at(-1)*sd));dd.push(Math.log(y.at(-1)/hi)/sd/Math.sqrt(20));
 }
 const analog=[...Array.from({length:3},(_,j)=>dot(W,feat.map(f=>f[j]))),dot(W,s.map(Math.log)),std(feat.map(f=>f[1])),mean(feat.map(f=>Number(f[0]>0))),dot(W,pos),dot(W,dd)];
 const days=Array.from({length:H+1},(_,k)=>next(d,k)),h=days.map(od=>L.map((l,i)=>Math.max(1,dist(last[i],next(od,l)))));
 return {ps,p,s,feat,last,analog,days,h}
}
function analogWeight(f){
 const fs=f.map((v,i)=>clip((v-B.mean[i])/B.scale[i],-6,6)),a=Array.from({length:N},(_,i)=>[i,mean(fs.map((v,j)=>(features[i*B.dim+j]-v)**2))]).sort((a,b)=>a[1]-b[1]||a[0]-b[0]).slice(0,100);
 const bv=Math.max(.05,a.at(-1)[1]),tot=sum(a.map(v=>Math.exp(-.5*v[1]/bv))),w=Array(N).fill(.4/N);
 for(const [i,d] of a)w[i]+=.6*Math.exp(-.5*d/bv)/tot;return w
}
function prices(st){
 const scale=st.h.map(row=>row.map((v,i)=>st.s[i]*Math.sqrt(v))).flat();
 return Array.from({length:N},(_,k)=>Float64Array.from(scale,(v,j)=>Math.exp(bank[k*64+j]*v)))
}
function weightedPaths(st,px,weights,signals,d){
 let w=analogWeight(st.analog),loss=Array(N).fill(0),mass=0;
 for(let i=0;i<4;i++){
  const q=signals?.[i];if(!q||!q.on||!valid(q.em)||!valid(q.T)||q.em>=d||q.T<=d||Date.parse(d)-Date.parse(q.em)>4*DAY||!Number.isFinite(q.P)||q.P<=0||!Number.isFinite(q.p)||![1,-1].includes(q.z))continue;
  const at=st.days.map((od,h)=>Math.abs(dist(next(od,L[i]),q.T))<=2?h:-1).filter(h=>h>=0);
  if(!at.length)continue;
  let width=Math.max(i===3?.0025:.006,1.25*st.s[i]),a=weights[i]*clip(q.p,.1,1);mass+=a;
  for(let k=0;k<N;k++){
   let xx=at.map(h=>px[k][h*4+i]),v=q.z===-1?Math.min(...xx):Math.max(...xx),e=(Math.log(v)-Math.log(q.P/st.p[i]))/width;
   loss[k]+=a*Math.min(e*e,9)/2;
  }
 }
 if(mass>0){const v=normalize(w.map((x,k)=>x*Math.exp(-loss[k])));w=w.map((x,k)=>.5*x+.5*v[k])}return w
}
const X=Array.from({length:13},(_,i)=>i+3),xc=X.map(x=>x-9),normxc=dot(xc,xc);
function geom(st,px,w,d){
 const yy=px.map(a=>X.map(h=>100*dot(W,L.map((l,i)=>a[(h-l)*4+i])))),slope=yy.map(a=>dot(a,xc)/normxc),sc=Math.max(.03,Math.sqrt(dot(w,slope.map(x=>x*x))));
 const classes=slope.map(x=>x<-.35*sc?-1:x>.35*sc?1:0),anchorFit=Array(N).fill(1),alts=[],anchors=[];
 let common=st.ps[0].map(x=>x[0]);const maps=st.ps.map(a=>new Map(a));common=common.filter(d=>maps.every(m=>m.has(d))).slice(-10);
 const hx=common.map(day=>dist(d,day)),hy=common.map(day=>100*dot(W,maps.map((m,i)=>m.get(day)/st.p[i])));
 for(let kind of [-1,0,1]){
  const ix=classes.map((c,i)=>c===kind?i:-1).filter(i=>i>=0),mass=sum(ix.map(i=>w[i]));if(!(mass>0))continue;
  const v=ix.map(i=>w[i]/mass),y=ix.map(i=>yy[i]);const cy=X.map((_,j)=>dot(v,y.map(a=>a[j]))),ss=dot(cy,xc)/normxc,aa=mean(cy)-ss*9;
  const rr=y.flatMap(a=>a.map((z,j)=>z-aa-ss*X[j])),ww=v.flatMap(z=>X.map(()=>z)),a=weightedQ(rr,ww,.15),b=weightedQ(rr,ww,.85),lo=aa+a,hi=lo+Math.max(.1,b-a);
  alts.push({direction:kind,mass,slope:ss,lo,hi});
  if(hx.length===10){
   const XX=hx.concat(X),YY=hy.concat(cy),fw=hx.map(()=>.5/hx.length).concat(X.map(()=>.5/X.length));
   let cen=dot(fw,XX),cc=dot(fw,YY),sl=sum(fw.map((q,j)=>q*(XX[j]-cen)*(YY[j]-cc)))/sum(fw.map((q,j)=>q*(XX[j]-cen)**2)),inter=cc-sl*cen;
   const rh=hy.map((x,i)=>x-inter-sl*hx[i]),rf=y.flatMap(a=>a.map((z,j)=>z-inter-sl*X[j])),res=rh.concat(rf),rw=hx.map(()=>.5/hx.length).concat(v.flatMap(z=>X.map(()=>z*.5/X.length)));
   let ll=weightedQ(res,rw,.1),uu=weightedQ(res,rw,.9),loA=inter+ll,wi=Math.max(.1,uu-ll),hiA=loA+wi;
   let ph=hy.map((z,j)=>(z-loA-sl*hx[j])/wi),valid=mean(ph.map(z=>Number(z>=-.15&&z<=1.15)))>=.8&&Math.min(...ph)<=.30&&Math.max(...ph)>=.70;
   anchors.push({direction:kind,mass,slope:sl,lo:loA,hi:hiA,valid});
   if(valid)ix.forEach((k,i)=>anchorFit[k]=mean(y[i].map((z,j)=>Number(z>=loA+sl*X[j]&&z<=hiA+sl*X[j]))))
  }
 }
 return {yy,w,alternatives:alts,anchored:anchors,anchorFit,hx,hy,common}
}
// Display the same joint scenarios expressed on the actual contribution-neutral
// technical index. EV decisions keep their original frozen 64/8/8/20 geometry.
function projectDisplay(st,px,geom0,display,day){
 if(!display||!Array.isArray(display.series)||display.series.length<2)return null;
 const history=display.series.filter(q=>valid(q[0])&&q[0]<day&&Number.isFinite(q[1])&&q[1]>0).map(([f,v])=>({day:f,x:dist(day,f),value:v}));
 if(history.length<2)return null;
 const last=history.at(-1),maps=st.ps.map(a=>new Map(a)),p0=maps.map(m=>m.get(last.day));
 if(!p0.every(p=>Number.isFinite(p)&&p>0))return null;
 const w0=Array.isArray(display.weights)&&display.weights.length===4&&display.weights.every(v=>Number.isFinite(v)&&v>=0)&&sum(display.weights)>0?normalize(display.weights):W;
 const scaled=w0.map((v,i)=>v*st.p[i]/p0[i]*last.value),yy=px.map(a=>X.map(h=>dot(scaled,L.map((l,i)=>a[(h-l)*4+i])))),w=geom0.w;
 const slopes=yy.map(a=>dot(a,xc)/normxc),sc=Math.max(.03*last.value/100,Math.sqrt(dot(w,slopes.map(x=>x*x)))),cls=slopes.map(x=>x<-.35*sc?-1:x>.35*sc?1:0),alternatives=[];
 for(let kind of [-1,0,1]){
  const ix=cls.map((c,i)=>c===kind?i:-1).filter(i=>i>=0),mass=sum(ix.map(i=>w[i]));if(!(mass>0))continue;
  const v=ix.map(i=>w[i]/mass),y=ix.map(i=>yy[i]),cy=X.map((_,j)=>dot(v,y.map(a=>a[j]))),slope=dot(cy,xc)/normxc,inter=mean(cy)-9*slope,rr=y.flatMap(a=>a.map((z,j)=>z-inter-slope*X[j])),ww=v.flatMap(z=>X.map(()=>z)),a=weightedQ(rr,ww,.15),b=weightedQ(rr,ww,.85),lo=inter+a,hi=lo+Math.max(.001*last.value,b-a);
  alternatives.push({direction:kind,mass,slope,lo,hi});
 }
 const values=yy.flat(),ww=w.flatMap(v=>X.map(()=>v));let min=weightedQ(values,ww,.015),max=weightedQ(values,ww,.985);
 min=Math.min(min,...alternatives.flatMap(c=>X.map(x=>c.lo+c.slope*x)));max=Math.max(max,...alternatives.flatMap(c=>X.map(x=>c.hi+c.slope*x)));
 min-=.0015*last.value;max+=.0015*last.value;const bin=(max-min)/42;
 const heat=X.map((h,j)=>{let b=Array(42).fill(0);yy.forEach((a,i)=>{let k=Math.floor((a[j]-min)/bin);if(k>=0&&k<42)b[k]+=w[i]});return b});
 return {extrema:host.XpC12?.extremes(yy,w,X.map(h=>next(day,h))),history:history.slice(-126),fullHistory:history,alternatives,min,max,bin,heat,x:X,forecastDays:X.map(h=>next(day,h)),basis:'Índice técnico del Núcleo',last: last.value,weights:w0,lastDate:last.day};
}
function evaluate({series,signals,day,amounts,limit=15,allowStale=false,display=null}={}){
 if(!B||!bank||!cal||!N)return {model,reason:'Modelo no disponible.'};
 const st=state(series,day,allowStale);if(!st)return {model,reason:'Faltan VL confirmados recientes de los cuatro fondos.'};
 const px=prices(st),geom0=geom(st,px,weightedPaths(st,px,W,signals,day),day);
 const a=Array.isArray(amounts)&&amounts.length===4&&amounts.every(v=>Number.isFinite(v)&&v>=0)&&sum(amounts)>0?amounts:null,weights=a?normalize(a):W;
 let w=weightedPaths(st,px,weights,signals,day);w=normalize(w.map((z,k)=>z*(.5+.5*geom0.anchorFit[k])));
 limit=Math.max(0,Math.min(H,Math.floor(limit)));
 let decisions=[],eligible=[];
 for(let h=0;h<=H;h++){
  let win=px.map(v=>dot(weights,L.map((_,i)=>v[i]/v[h*4+i]-1))),m=dot(w,win),prob=dot(w,win.map(v=>Number(v>0))),loss=dot(w,win.map(v=>Math.max(0,-v))),score=m-.25*loss;
  let cost=win.map(v=>1/(1+v)),bands=[.10,.5,.90].map(q=>weightedQ(cost,w,q));
  let r={h,day:st.days[h],mean:m,prob,score,bands,valuation:L.map(l=>next(st.days[h],l))};decisions.push(r);
  if(h>0&&h<=limit&&prob>=.55&&m>=.0005&&score>0)eligible.push(r)
 }
 // Estimate the actual same-session reference index distribution. 42 heatmap bins
 // around signed scenario values; never treat it as an actual mixed-order NAV.
 let values=geom0.yy.flat(),min=weightedQ(values,geom0.w.flatMap(v=>X.map(()=>v)),.015),max=weightedQ(values,geom0.w.flatMap(v=>X.map(()=>v)),.985);
 min=Math.min(min,...geom0.alternatives.flatMap(c=>X.map(x=>c.lo+c.slope*x)),...geom0.hy);
 max=Math.max(max,...geom0.alternatives.flatMap(c=>X.map(x=>c.hi+c.slope*x)),...geom0.hy);
 const bounds=geom0.anchored.filter(c=>c.valid).sort((a,b)=>b.mass-a.mass)[0]||null;
 if(bounds){min=Math.min(min,bounds.lo+bounds.slope*15,bounds.lo+bounds.slope*(geom0.hx[0]??-10));max=Math.max(max,bounds.hi+bounds.slope*15,bounds.hi+bounds.slope*(geom0.hx[0]??-10))}
 min-=.15;max+=.15;let bin=(max-min)/42;
 let heat=X.map((h,j)=>{let b=Array(42).fill(0);geom0.yy.forEach((a,i)=>{let k=Math.floor((a[j]-min)/bin);if(k>=0&&k<42)b[k]+=geom0.w[i]});return b});
 // Full visible reference history uses the exact same fixed basket as the
 // heatmap; the last ten observations still anchor the frozen EV model.
 const maps=st.ps.map(a=>new Map(a)),history=st.ps[0].filter(q=>maps.every(m=>m.has(q[0]))).slice(-126).map(([f])=>({day:f,x:dist(day,f),value:100*dot(W,maps.map((m,i)=>m.get(f)/st.p[i]))}));
 let best=eligible.slice().sort((a,b)=>b.score-a.score||a.h-b.h)[0]||null;
 return {model,day,latest:st.last,days:st.days,limit,displayGeometry:projectDisplay(st,px,geom0,display,day),amounts:a?amounts.slice():null,recommendation:a?(best?'wait':'today'):'observe',best,decisions,geometry:{alternatives:geom0.alternatives,anchor:bounds,hx:geom0.hx,hy:geom0.hy,historyDates:geom0.common,history,min,max,bin,heat,x:X,forecastDays:X.map(h=>next(day,h))}}
}
function svg(result,night=false){
 if(!result?.geometry)return '';
 const g=result.geometry,ink=night?'#e7e8e9':'#202124',grid=night?'#393e45':'#e0e1e2',palette=night?['#ff9b83','#e0be62','#53c8af']:['#b44838','#a18129','#188574'];
 const W0=360,H0=255,left=8,right=321,top=11,bot=225,xmin=Math.min(-10,...g.hx),xmax=15;
 const Xp=x=>left+(x-xmin)/(xmax-xmin)*(right-left),Y=y=>top+(g.max-y)/(g.max-g.min)*(bot-top);
 const line=(x1,y1,x2,y2,c,sw=1,dash='')=>'<line x1="'+Xp(x1).toFixed(2)+'" y1="'+Y(y1).toFixed(2)+'" x2="'+Xp(x2).toFixed(2)+'" y2="'+Y(y2).toFixed(2)+'" stroke="'+c+'" stroke-width="'+sw+'" stroke-dasharray="'+dash+'"/>';
 let s='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W0+' '+H0+'" role="img" aria-label="XP-ENTRY heatmap de 15 sesiones y canales previstos, índice técnico de referencia normalizado a últimos VL confirmados" style="width:100%;height:auto;display:block">';
 for(let k=0;k<5;k++){let y=g.min+(g.max-g.min)*k/4;s+=line(xmin,y,xmax,y,grid,.6);s+='<text x="326" y="'+(Y(y)+3).toFixed(1)+'" font-size="9" fill="'+ink+'">'+y.toFixed(1)+'</text>'}
 let peak=Math.max(...g.heat.flat());if(peak>0)g.heat.forEach((a,j)=>a.forEach((m,k)=>{if(m<=0)return;let alpha=Math.min(.91,Math.sqrt(m/peak)*.84),p=g.min+k*g.bin;let t=m/peak,c=t>.55?'#c94927':t>.25?'#de8b31':'#e7bb55';s+='<rect x="'+Xp(g.x[j]-.5).toFixed(2)+'" y="'+Y(p+g.bin).toFixed(2)+'" width="'+(Xp(1)-Xp(0)).toFixed(2)+'" height="'+Math.max(.45,Y(p)-Y(p+g.bin)).toFixed(2)+'" fill="'+c+'" opacity="'+alpha.toFixed(3)+'"/>'}));
 if(g.anchor){let c=g.anchor,lo=x=>c.lo+c.slope*x,hi=x=>c.hi+c.slope*x;const from=g.hx[0]??xmin;let a=lo(from),b=lo(15),q=(c.hi-c.lo)*.25;s+='<path d="M'+Xp(from)+' '+Y(a)+' L'+Xp(15)+' '+Y(b)+' L'+Xp(15)+' '+Y(b+q)+' L'+Xp(from)+' '+Y(a+q)+' Z" fill="#8265ad" opacity=".14"/>';s+=line(from,a,15,b,'#8265ad',1.25,'3 3')+line(from,hi(from),15,hi(15),'#8265ad',1.25,'3 3')}
 for(const c of g.alternatives){let col=palette[c.direction+1];for(const k of [0,.5,1]){let z=c.lo+(c.hi-c.lo)*k;s+=line(3,z+3*c.slope,15,z+15*c.slope,col,k===.5?.7:1.55,k===.5?'3 3':'')}}
 if(g.hx.length)s+='<path d="'+g.hx.map((x,j)=>(j?'L':'M')+Xp(x).toFixed(2)+' '+Y(g.hy[j]).toFixed(2)).join(' ')+'" stroke="'+ink+'" fill="none" stroke-width="2.2" stroke-linejoin="round"/>';
 s+='<line x1="'+Xp(0)+'" y1="'+top+'" x2="'+Xp(0)+'" y2="'+bot+'" stroke="'+ink+'" stroke-dasharray="3 4" opacity=".7"/>';
 if(result.best&&result.amounts){const u=result.best.h+1,v=Math.min(15,result.best.h+3);s+='<rect x="'+Xp(u-.35)+'" y="'+top+'" width="'+Math.max(0,Xp(v+.35)-Xp(u-.35))+'" height="'+(bot-top)+'" fill="#ce9a24" opacity=".10" stroke="#ba8b29" stroke-dasharray="3 3"/>'}
 for(const h of [0,5,10,15])s+='<text x="'+Xp(h)+'" y="243" text-anchor="middle" fill="'+ink+'" font-size="10">'+result.days[h].slice(8)+'/'+result.days[h].slice(5,7)+'</text>';
 return s+'</svg>'
}
const api={evaluate,svg,dist,next,model,W:W.slice(),L:L.slice(),state};host.XpEntry101=api;if(standalone)module.exports=api;
})(typeof window==='undefined'?globalThis:window);
