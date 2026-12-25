/* XP-CHANNEL · C10 visual. Geometría causal, sin órdenes ni cambios de GIROS.
   Las propuestas son experimentales; una revisión humana conserva sus coeficientes.
   Una salida no invalida el canal: persistencia, retest y alternativa estructural
   se distinguen. El techo/suelo anterior puede convertirse en mediana (canal doble). */
(function(root,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else root.XpChannelVisual=api})(typeof globalThis==='undefined'?this:globalThis,function(){
'use strict';
const clamp=(x,a,b)=>Math.max(a,Math.min(x,b)),mean=a=>a.reduce((s,x)=>s+x,0)/a.length;
const quantile=(a,q)=>{let b=a.slice().sort((x,y)=>x-y),i=(b.length-1)*q,j=Math.floor(i);return b[j]+(b[Math.min(j+1,b.length-1)]-b[j])*(i-j)};
const vol=p=>Math.max(quantile(p.slice(-61).slice(1).map((v,i)=>Math.abs(v-p.slice(-61)[i])),.5),p.at(-1)*.00035);
const piv=(p,w,z)=>p.map((v,i)=>i).filter(i=>i>=w&&i+w<p.length&&p.slice(i-w,i+w+1).every(v=>z*p[i]<=z*v));
const bounds=(c,i)=>[c.low+c.slope*i,c.high+c.slope*i],width=c=>c.high-c.low;
function make(role,start,issued,slope,low,high,v,tl,th,score){
 let w=high-low;return {uid:[role,start,issued,slope.toFixed(9),low.toFixed(8),high.toFixed(8)].join(':'),role,start,issued,slope,low,high,vol:v,tol:Math.min(Math.max(v*.45,w*.035),w*.14),touchesLow:tl,touchesHigh:th,score,status:role==='principal'?'vigente':'en_formacion',side:0,outside:0,breakDate:-1,peak:0,retest:false,falseBreaks:0,lastFalse:-1,confirmedAt:null,newLow:[],newHigh:[]};
}
/* C10 · mismas reglas geométricas de los cuatro cortes revisados. */
const roundEven=x=>{let l=Math.floor(x),d=x-l;return d===.5?(l%2?l+1:l):Math.round(x)};
const sortedQ=(a,q)=>{let i=(a.length-1)*q,j=Math.floor(i);return a[j]+(a[Math.min(j+1,a.length-1)]-a[j])*(i-j)};
const sortNum=a=>a.slice().sort((x,y)=>x-y);
const distinct=a=>[...new Set(a)].sort((x,y)=>x-y);
function different(a,b,t){
 if(!b)return true;
 return Math.abs(a.slope-b.slope)*Math.min(t+1-a.start,t+1-b.start)>.36*width(b)||
 Math.abs((a.low+a.high)/2+a.slope*t-(b.low+b.high)/2-b.slope*t)>.35*width(b)||
 (width(a)<.62*width(b)&&a.start>=b.start+12)
}
function fit(p){
 const n=p.length,t=n-1;if(n<24)return {main:null,candidate:null};
 const rv=vol(p),lp=piv(p,3,1),hp=piv(p,3,-1),possible=[];
 const starts=distinct([0,...lp.filter(i=>i<=t-23),...hp.filter(i=>i<=t-23)]);
 for(const start of starts){
  const m=n-start,ls=lp.filter(i=>i>=start),hs=hp.filter(i=>i>=start);
  if(!ls.length||!hs.length)continue;
  let sx=0,sy=0,xm=(start+t)/2;
  for(let i=start;i<n;i++){sx+=(i-xm)**2;sy+=(i-xm)*p[i]}
  const ks=[0,sy/sx];
  for(const a of [ls,hs])for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)if(a[j]-a[i]>=Math.max(7,.25*m))ks.push((p[a[j]]-p[a[i]])/(a[j]-a[i]));
  const slopes=distinct(ks.map(k=>roundEven(k*m/rv*10)/10*rv/m));
  for(const k of slopes){
   const r=p.slice(start).map((v,j)=>v-k*(j+start)),lr=ls.map(i=>p[i]-k*i),hr=hs.map(i=>p[i]-k*i),sr=sortNum(r),sl=sortNum(lr),sh=sortNum(hr);
   const los=distinct([0,.15,.3,.5].map(q=>sortedQ(sl,q)).concat([.015,.04].map(q=>sortedQ(sr,q)))),his=distinct([.5,.7,.85,1].map(q=>sortedQ(sh,q)).concat([.96,.985].map(q=>sortedQ(sr,q))));
   for(const low of los)for(const high of his){
    const w=high-low;if(w<Math.max(3.2*rv,.012*p[t]))continue;
    const tol=Math.min(.17,Math.max(.075,.65*rv/w)),dlast=(r.at(-1)-low)/w;if(Math.max(-dlast,dlast-1)>.22)continue;
    let count=0,big=0,longest=0,run=0,excess=0;
    for(const z of r){let x=(z-low)/w,v=Math.max(-x,x-1);if(v>tol){count++;run++;longest=Math.max(longest,run)}else run=0;if(v>.35)big++;excess+=Math.max(0,v)}
    const out=count/m;if(out>.12||big/m>.025||longest>Math.max(5,Math.floor(.07*m)))continue;
    const l=[],h=[];
    for(let i=0;i<ls.length;i++){let x=(lr[i]-low)/w;if(x>=-tol*1.6&&x<=tol&&(!l.length||ls[i]-l.at(-1)>=7))l.push(ls[i])}
    for(let i=0;i<hs.length;i++){let x=(hr[i]-low)/w;if(x>=1-tol&&x<=1+tol*1.6&&(!h.length||hs[i]-h.at(-1)>=7))h.push(hs[i])}
    if(!l.length||!h.length||l.length+h.length<3)continue;
    const hit=[...l.map(i=>[i,0]),...h.map(i=>[i,1])].sort((a,b)=>a[0]-b[0]);let alt=0;for(let i=1;i<hit.length;i++)alt+=+(hit[i][1]!==hit[i-1][1]);
    const spread=(hit.at(-1)[0]-hit[0][0])/m;if(alt<1||spread<.38)continue;
    const overlap=Math.max(0,Math.min(l.at(-1),h.at(-1))-Math.max(l[0],h[0]))/m;
    const confirmedGeometry=l.length>=2&&h.length>=2&&alt>=2&&spread>=.5&&m>=50&&overlap>=.16&&out<=.075&&t-l.at(-1)<=Math.max(35,.45*m)&&t-h.at(-1)<=Math.max(35,.45*m)&&!(m>=100&&alt<3);
    const score=2.7*m/n+.75*Math.min(l.length,h.length)+.19*Math.min(alt,6)+.65*spread-.55*Math.log(w/rv)-2*out-1.5*excess/m-.5*(hit[0][0]-start)/m-.3*Math.abs((sortedQ(sr,.5)-low)/w-.5);
    possible.push({start,issued:t,slope:k,low,high,score,confirmedGeometry,out,width:w,touches_low:l,touches_high:h})
   }
  }
 }
 const main=possible.filter(x=>x.confirmedGeometry).sort((a,b)=>b.score-a.score)[0]||null;
 const score=c=>c.score+1.1*c.start/n+(main&&c.slope*main.slope<0?.45:0);
 const candidate=possible.filter(x=>different(x,main,t)&&x.start>=Math.max(0,t-105)&&x.start>(main?main.start+10:-1)).sort((a,b)=>score(b)-score(a))[0]||null;
 return {main,candidate}
}
function fromProposal(c,role,p,t){
 if(!c)return null;
 const v=vol(p),x=make(role,c.start,t,c.slope,c.low,c.high,v,c.touches_low,c.touches_high,c.score);
 x.tol=Math.min(.17*width(x),Math.max(.075*width(x),.65*v));return x
}
function primary(p){return fromProposal(fit(p).main,'principal',p,p.length-1)}
function alternatives(p,main){let q=fromProposal(fit(p).candidate,'secundario',p,p.length-1);return q&&different(q,main,p.length-1)?{[q.sign||1]:q}:{}}
function update(c,p,t){
 if(c.status==='ruptura_confirmada')return;
 let [lo,hi]=bounds(c,t),dl=lo-p,dh=p-hi,side=dh>c.tol?1:dl>c.tol?-1:0;
 if(side===0){if(c.side){c.falseBreaks++;c.lastFalse=t}Object.assign(c,{side:0,outside:0,breakDate:-1,peak:0,retest:false,status:c.role==='principal'?'vigente':'en_formacion'});return}
 let dist=side===1?dh:dl;
 if(c.side!==side){Object.assign(c,{side,outside:1,breakDate:t,peak:dist,retest:false,status:'ruptura_en_observacion'});return}
 c.outside++;if(c.peak>=Math.max(.18*width(c),1.8*c.vol)&&dist<=Math.max(.10*width(c),1.1*c.vol))c.retest=true;c.peak=Math.max(c.peak,dist);
 if(c.outside>=5&&c.retest&&dist>=Math.max(.18*width(c),1.8*c.vol)){c.status='ruptura_confirmada';c.confirmedDate=t}else c.status=c.outside>=3?'ruptura_persistente':'ruptura_en_observacion';
}
function confirmedReaction(c,p,t){
 let k=t-3;if(k<c.issued||k<3)return;let [l,h]=bounds(c,k),v=p[k],x=p.slice(k-3,k+4);
 if(v<=Math.min(...x)&&v>=l-.18*width(c)&&v<=l+.12*width(c)&&Math.max(...p.slice(k+1,k+4))-v>=width(c)*.16&&(!c.newLow.length||k-c.newLow.at(-1)>=5))c.newLow.push(k);
 if(v>=Math.max(...x)&&v>=h-.12*width(c)&&v<=h+.18*width(c)&&v-Math.min(...p.slice(k+1,k+4))>=width(c)*.16&&(!c.newHigh.length||k-c.newHigh.at(-1)>=5))c.newHigh.push(k);
 if(c.newLow.length&&c.newHigh.length&&c.confirmedAt===null)c.confirmedAt=t;
}
const clone=c=>c?{...c,touchesLow:[...c.touchesLow],touchesHigh:[...c.touchesHigh],newLow:[...c.newLow],newHigh:[...c.newHigh]}:null;
function archiveData(){
 if(typeof globalThis!=='undefined'&&globalThis.XpChannelArchive100)return globalThis.XpChannelArchive100;
 if(typeof require==='function')try{return require('./xp-channel-cache.js')}catch{}
 return []
}
function archiveFor(p){
 let match=null,best=0;
 for(const a of archiveData()){
  let k=0;while(k<Math.min(p.length,a.values.length)&&Math.abs(p[k]-a.values[k])<=1e-10*Math.max(1,Math.abs(p[k])))k++;
  if(k>best){best=k;match=a}
 }
 return {match,best}
}
function build(p,{seed=null}={}){
 let main=null,alt=null,timeline=[];const {match,best}=archiveFor(p);
 for(let t=0;t<p.length;t++){
  let v=p[t];if(!Number.isFinite(v)||v<=0){timeline.push(null);continue}
  for(let c of [main,alt].filter(Boolean)){update(c,v,t);if(c.role!=='principal')confirmedReaction(c,p,t)}
  if(alt&&(alt.status==='ruptura_confirmada'||alt.outside>=10))alt=null;
  if(main&&(main.status==='ruptura_confirmada'||(!main.manual&&main.outside>=12)))main=null;
  if(seed&&t===seed.issued){
   main=make('principal',seed.start,t,seed.slope,seed.low,seed.high,vol(p.slice(0,t+1)),[],[],0);main.manual=true;main.confirmDate=seed.confirmDate;update(main,v,t);
   if(alt&&!different(alt,main,t))alt=null
  }
  if(t>=39&&t%5===4){
   const pre=p.slice(0,t+1),r=(t<best&&match?.proposals[t])||fit(pre),m=fromProposal(r.main,'principal',pre,t),c=fromProposal(r.candidate,'secundario',pre,t);
   if(m&&(!main||(!main.manual&&main.outside>=8&&different(m,main,t)))){main=m;update(main,v,t)}
   const pool=[c,fromProposal(r.main,'secundario',pre,t)].filter(x=>x&&different(x,main,t)).sort((a,b)=>(b.score+.5*b.start/Math.max(1,t))-(a.score+.5*a.start/Math.max(1,t)));
   if(pool.length){let q=pool[0];if(!alt||(different(q,alt,t)&&(q.start<=alt.start-8||q.score>=alt.score+.35))){alt=q;update(alt,v,t)}}
   if(alt&&main&&!different(alt,main,t))alt=null
  }
  let double=null;
  if(main&&main.side&&main.outside>=3&&main.status!=='ruptura_confirmada'){
   let center=main.side===1?main.high:main.low,w=width(main);
   double=make('secundario',main.start,main.breakDate+2,main.slope,center-w,center+w,main.vol,[],[],0);double.double=true;double.source=main.uid;update(double,v,t)
  }
  timeline.push({main:clone(main),up:clone(alt&&alt.sign>=0?alt:null),down:clone(alt&&alt.sign<0?alt:null),double})
 }
 return timeline
}
function view(c,t){
 if(!c)return null;let z=c.slope<0?-1:1,base=(z===1?c.low:c.high)+c.slope*c.start;
 return {...c,z,a:c.start,b:c.issued,c:c.issued,confirmed:c.issued,active:c.confirmedAt,base,width:width(c),estado:c.status,fuera:c.outside};
}
function visible(frame,t){
 if(!frame)return [];
 const main=frame.main;let candidates=[frame.up,frame.down,frame.double].filter(c=>c&&c.issued<=t&&c.status!=='ruptura_confirmada'&&c.outside<10&&different(c,main,t));
 candidates.sort((a,b)=>+(!!b.structural)-+(!!a.structural)||+(b.confirmedAt!==null)-+(a.confirmedAt!==null)||a.start-b.start||b.score-a.score);
 let out=[];for(let c of candidates){
  const duplicate=x=>{let start=Math.max(c.start,x.start,t-40),w=Math.max(width(c),width(x));return [start,t].every(k=>{let a=bounds(c,k),b=bounds(x,k);return (Math.abs(a[0]-b[0])+Math.abs(a[1]-b[1]))/2<=.18*w})};
  if(out.every(x=>!duplicate(x)))out.push(c);if(out.length===2)break
 }
 return out.map(c=>view(c,t));
}
function confluence(c,p,t,dir,relative){
 if(!c||!Number.isFinite(p)||!Number.isFinite(t)||c.issued>t)return [];
 let [lo,hi]=bounds(c,t),tol=Math.min(p*relative,(hi-lo)/8),levels=[];
 for(let f of [0,.25,.5,.75,1]){let v=lo+f*(hi-lo);if(Math.abs(v-p)<=tol)levels.push({f,v,dir})}
 return levels;
}
return {build,fit,view,visible,bounds,width,make,primary,alternatives,update,confluence};
});
