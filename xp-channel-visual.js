/* XP-CHANNEL · C05 visual. Geometría causal, sin órdenes ni cambios de GIROS.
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
function primary(p){
 let n=p.length;if(n<80)return null;let s=Math.max(0,n-252),v=p.slice(s),m=v.length,x=v.map((_,i)=>i),rv=vol(v),best=[];
 for(let z of [1,-1]){let pp=piv(v,5,z);
  for(let A of pp)for(let B of pp){
   if(B-A<Math.max(15,Math.floor((m-A)*.5),Math.floor(m*.25))||A>m*.65)continue;
   let k=(v[B]-v[A])/(B-A),q=v.map((p,i)=>p-k*i),ss=q.slice(A).sort((a,b)=>a-b),lo=ss[1],hi=ss.at(-2),w=hi-lo;
   if(w<3*rv)continue;let dn=x.map(i=>(lo-q[i])/rv),up=x.map(i=>(q[i]-hi)/rv),st=A;
   while(st>0&&Math.max(dn[st-1],up[st-1])<=.5)st--;
   if(Math.max(dn.at(-1),up.at(-1))>1)continue;
   let count1=0,count2=0,exc=0,loss=0;
   for(let b=0;b<10;b++){let l=Math.floor(b*m/10),r=Math.floor((b+1)*m/10);let hit1=false,hit2=false;
    for(let i=Math.max(st,l);i<r;i++){if(Math.abs(dn[i])<=.5)hit1=true;if(Math.abs(up[i])<=.5)hit2=true;if(Math.max(dn[i],up[i])>1)exc++;loss+=Math.max(0,dn[i])+Math.max(0,up[i]);}
    count1+=+hit1;count2+=+hit2;
   }
   if(!count1||!count2||exc/(m-st)>.05)continue;
   let score=Math.log(w/rv)+.55*st/m-.16*(B-A)/m-.085*(count1+count2+Math.min(count1,count2))+.025*loss;
   best.push({score,c:make('principal',s+st,n-1,k,lo-k*s,hi-k*s,rv,[],[],-score)});
  }
 }
 if(!best.length)return null;let score=Math.min(...best.map(q=>q.score));return best.filter(q=>q.score<=score+.15).sort((a,b)=>a.c.start-b.c.start||a.score-b.score)[0].c;
}
function different(a,b,t){if(!b)return true;let [al,ah]=bounds(a,t),[bl,bh]=bounds(b,t);return Math.sign(a.slope)!==Math.sign(b.slope)||Math.abs(width(a)-width(b))>.18*width(b)||(Math.abs(al-bl)+Math.abs(ah-bh))/2>.14*width(b)}
function alternatives(p,main){
 const n=p.length;if(n<40)return {};const span=Math.min(n,80),s=n-span,v=p.slice(s),rv=vol(v),lp=piv(v,3,1),hp=piv(v,3,-1),res={1:[],'-1':[]};
 let starts=[0,...Array.from({length:Math.ceil((span-24)/8)},(_,i)=>i*8),...lp.filter(i=>i<=span-25),...hp.filter(i=>i<=span-25)];starts=[...new Set(starts)].sort((a,b)=>a-b);
 for(let st of starts){
  let m=span-st,ll=lp.filter(i=>i>=st),hh=hp.filter(i=>i>=st);if(!ll.length||!hh.length||ll.length+hh.length<3)continue;
  const vv=v.slice(st),xx=vv.map((_,i)=>st+i),xm=mean(xx),ym=mean(vv),den=xx.reduce((a,x)=>a+(x-xm)**2,0),slopes=[0,xx.reduce((a,x,i)=>a+(x-xm)*(vv[i]-ym),0)/den];
  for(let a of [ll,hh])for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++)if(a[j]-a[i]>=Math.max(7,m*.2))slopes.push((v[a[j]]-v[a[i]])/(a[j]-a[i]));
  let ks=[...new Set(slopes.map(k=>Math.round(k*m/rv*10)/10))].map(k=>k*rv/m);
  for(let k of ks){
   if(Math.abs(k)*m<.5*rv)continue;let sig=k>0?1:-1,q=vv.map((p,i)=>p-k*(i+st)),rl=ll.map(i=>v[i]-k*i),rh=hh.map(i=>v[i]-k*i),los=[...new Set([0,.25,.5,.75].map(x=>quantile(rl,x)))],his=[...new Set([.25,.5,.75,1].map(x=>quantile(rh,x)))];
   for(let lo of los)for(let hi of his){
    let w=hi-lo;if(w<Math.max(3*rv,quantile(v,.5)*.003))continue;
    if(main&&w>.68*width(main)&&n-1-(s+st)<.75*(n-1-main.start))continue;
    let z=q.map(x=>(x-lo)/w),tol=Math.min(.17,Math.max(.07,.6*rv/w));if(Math.max(-z.at(-1),z.at(-1)-1)>.16)continue;
    let out=z.map(x=>Math.max(-x,x-1));if(out.filter(x=>x>tol).length/m>.34||out.filter(x=>x>.50).length/m>.12)continue;
    let lhit=[],hhit=[];
    for(let [rr,ids,side,hits] of [[rl,ll,1,lhit],[rh,hh,-1,hhit]])for(let i=0;i<ids.length;i++){
     let r=(rr[i]-lo)/w,t=ids[i];if(side===1?!(r>=-.33&&r<=tol):!(r>=1-tol&&r<=1.50))continue;
     let look=z.slice(t-st+1,Math.min(m,t-st+9));if(look.length<3)continue;
     if((side===1?Math.max(...look)-r:r-Math.min(...look))>=.16&&(!hits.length||t-hits.at(-1)>=5))hits.push(t);
    }
    if(!lhit.length||!hhit.length||lhit.length+hhit.length<3)continue;
    let hits=[...lhit.map(t=>[t,1]),...hhit.map(t=>[t,-1])].sort((a,b)=>a[0]-b[0]),alt=hits.slice(1).filter((h,i)=>h[1]!==hits[i][1]).length;
    if(!alt)continue;let touchspan=(hits.at(-1)[0]-hits[0][0]+1)/m;if(touchspan<.38)continue;
    let score=2.2*m/span+.55*Math.min(lhit.length,hhit.length)+.30*Math.min(alt,4)+.45*touchspan-.9*out.filter(x=>x>tol).length/m-mean(out.map(x=>Math.max(x,0)))-.40*(hits[0][0]-st)/m-.15*Math.log(w/rv)-.1*Math.abs(quantile(z,.5)-.5);
    let c=make('secundario',s+st,n-1,k,lo-k*s,hi-k*s,rv,lhit.map(i=>i+s),hhit.map(i=>i+s),score);
    if(different(c,main,n-1))res[sig].push(c);
   }
  }
 }
 let ans={};for(let sign of [1,-1]){if(!res[sign].length)continue;let best=Math.max(...res[sign].map(c=>c.score));ans[sign]=res[sign].filter(c=>c.score>=best-.12).sort((a,b)=>a.start-b.start||b.score-a.score)[0]}return ans;
}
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
 let k=t-3;if(k<=c.issued||k<3)return;let [l,h]=bounds(c,k),v=p[k],x=p.slice(k-3,k+4);
 if(v<=Math.min(...x)&&Math.abs(v-l)<=c.tol&&Math.max(...p.slice(k+1,k+4))-v>=width(c)*.16)c.newLow.push(k);
 if(v>=Math.max(...x)&&Math.abs(v-h)<=c.tol&&v-Math.min(...p.slice(k+1,k+4))>=width(c)*.16)c.newHigh.push(k);
 if(c.newLow.length&&c.newHigh.length&&c.confirmedAt===null)c.confirmedAt=t;
}
const clone=c=>c?{...c,touchesLow:[...c.touchesLow],touchesHigh:[...c.touchesHigh],newLow:[...c.newLow],newHigh:[...c.newHigh]}:null;
function build(p,{seed=null}={}){
 let main=null,secondary={},timeline=[];
 for(let t=0;t<p.length;t++){
  let v=p[t];if(!Number.isFinite(v)||v<=0){timeline.push(null);continue}
  for(let c of [main,...Object.values(secondary)].filter(Boolean)){update(c,v,t);if(c.role!=='principal')confirmedReaction(c,p,t)}
  for(let z of [1,-1]){let c=secondary[z];if(c&&(c.status==='ruptura_confirmada'||c.outside>=10))delete secondary[z]}
  if(seed&&t===seed.issued){
   // Geometry is preserved from the exact reviewed session calendar, not refitted.
   main=make('principal',seed.start,t,seed.slope,seed.low,seed.high,vol(p.slice(0,t+1)),[],[],0);main.manual=true;main.confirmDate=seed.confirmDate;update(main,v,t);
   // Filter existing look-alike proposals but retain genuinely different internal structures.
   for(let z of [1,-1])if(secondary[z]&&!different(secondary[z],main,t))delete secondary[z];
  }
  if(t>=79&&t%5===4){
   let candidate=!main||main.outside>=8||main.status==='ruptura_confirmada'?primary(p.slice(0,t+1)):null;
   if(!main&&candidate){main=candidate;update(main,v,t)}
   else if(main&&candidate&&candidate.start>main.start&&t-candidate.start+1>=Math.min(60,Math.max(40,Math.floor((t-main.start+1)*.45)))){
    let [l,h]=bounds(candidate,t);
    if(v>=l-candidate.tol&&v<=h+candidate.tol&&different(candidate,main,t)){
     const [ml,mh]=bounds(main,t),structural=Math.sign(candidate.slope)!==Math.sign(main.slope)||Math.abs((l+h-ml-mh)/2)>=.45*width(main);
     // A human-reviewed line remains unchanged through noise and persistence.
     // Replace only after a confirmed invalidation. An automatic line can also
     // be invalidated by sustained departure + a genuinely different mature structure.
     const invalid=main.status==='ruptura_confirmada'||(!main.manual&&main.outside>=8&&structural);
     if(invalid){candidate.replaces=main.uid;candidate.transition=t;main=candidate;update(main,v,t)}
     else{
      candidate.role='secundario';candidate.status='en_formacion';candidate.structural=true;let s=candidate.slope>=0?1:-1;
      if(!secondary[s]||candidate.start<secondary[s].start)secondary[s]=candidate;
     }
    }
   }
  }
  if(t>=39&&t%5===4){
   let q=alternatives(p.slice(0,t+1),main);for(let z of [1,-1])if(q[z]){
    let old=secondary[z];if(!old||(q[z].start<=old.start-8&&q[z].score>=old.score+.20&&old.status==='en_formacion'&&!old.structural)){secondary[z]=q[z];update(secondary[z],v,t)}
   }
  }
  let double=null;
  if(main&&main.side&&main.outside>=3&&main.status!=='ruptura_confirmada'){
   let center=main.side===1?main.high:main.low,w=width(main);
   double=make('secundario',main.start,main.breakDate+2,main.slope,center-w,center+w,main.vol,[],[],0);double.double=true;double.source=main.uid;update(double,v,t)
  }
  timeline.push({main:clone(main),up:clone(secondary[1]),down:clone(secondary[-1]),double});
 }
 return timeline;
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
return {build,view,visible,bounds,width,make,primary,alternatives,update,confluence};
});
