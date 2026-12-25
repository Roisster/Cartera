/* XP-ENTRY C11 · VISUAL ONLY. Back-project heatmap scenarios onto actual
 * common reference NAVs. Every hypothesis requires pre-cut price reactions;
 * do not promote to a confirmed structural channel or alter EV/S70.
 */
(function(host){
'use strict';
const standalone=typeof module!=='undefined'&&module.exports;
const C=standalone?require('./xp-channel-visual.js'):host.XpChannelVisual;
const mean=a=>a.reduce((s,x)=>s+x,0)/a.length,clamp=(v,l,h)=>Math.max(l,Math.min(h,v));
const quantile=(a,q)=>{let b=a.slice().sort((x,y)=>x-y),i=(b.length-1)*q,j=Math.floor(i);return b[j]+(b[Math.min(j+1,b.length-1)]-b[j])*(i-j)};
const signs=c=>c.slope<0?-1:c.slope>0?1:0;
const unique=a=>[...new Set(a)];
function directional(c){return Math.abs(c.slope)*15<=.12*(c.hi-c.lo)?0:signs(c)}
function pivots(p,z){
 // Multiple scales; no unconfirmed pivot at the right edge.
 return p.map((v,i)=>i).filter(i=>[2,3,5].some(w=>i>=w&&i+w<p.length&&p.slice(i-w,i+w+1).every(x=>z*p[i]>=z*x)))
}
function touches(p,idx,x,c,hi,tol){
 let out=[];for(let i of idx){let y=(hi?c.hi:c.lo)+c.slope*x[i];if(Math.abs(p[i]-y)<=tol){
  if(!out.length||x[i]-x[out.at(-1)]>=5)out.push(i);else if(Math.abs(p[i]-y)<Math.abs(p[out.at(-1)]-((hi?c.hi:c.lo)+c.slope*x[out.at(-1)])))out[out.length-1]=i
 }}return out
}
function heatEvidence(g,c){
 let inside=0,low=0,edge=0,dates=[],width=c.hi-c.lo;
 for(let j=0;j<g.x.length;j++){
  const h=g.x[j],l=c.lo+c.slope*h,u=l+width,row=g.heat[j];let n=0,floor=0,ed=0;
  row.forEach((v,k)=>{let a=g.min+(k+.5)*g.bin;if(a>=l-.12*width&&a<=u+.12*width)n+=v;if(a>=l-.12*width&&a<=l+.25*width)floor+=v;if(Math.abs(a-l)<=.15*width||Math.abs(a-u)<=.15*width)ed+=v});
  inside+=n;low+=floor;edge+=ed;dates.push({h,floor,inside:n,edge:ed})
 }
 dates.sort((a,b)=>b.floor-a.floor||a.h-b.h);
 return {inside:inside/g.x.length,lower:low/g.x.length,edge:edge/g.x.length,best:dates[0]||null}
}
function mainChannel(g){
 // Use the existing causal C10 detector on the same reference basket, never
 // the old actual-holdings index with a differently normalized future map.
 if(!C||!Array.isArray(g.history)||g.history.length<40)return null;
 const history=g.fullHistory||g.history,n=history.length,seq=history.map(q=>q.value),t=n-1;
 const frame=C.build(seq).at(-1);let q=frame?.main;
 if(!q||q.start>=t)return null;
 const x0=history[q.start].x,x1=history[t].x,span=t-q.start;
 const slope=q.slope*span/(x1-x0),lo=q.low+q.slope*q.start-slope*x0,hi=lo+(q.high-q.low);
 const lowTouches=q.touchesLow.map(i=>history[i]).filter(Boolean),highTouches=q.touchesHigh.map(i=>history[i]).filter(Boolean);
 const highs=pivots(seq,1).filter(i=>i>=q.start);
 const width=hi-lo,tol=Math.max(width*.10,q.vol*.7),lastHit=highs.filter(i=>Math.abs(seq[i]-(hi+slope*history[i].x))<=tol).at(-1);
 const later=highs.filter(i=>lastHit!=null&&i>lastHit);
 const gap=later.length?Math.min(...later.slice(-3).map(i=>hi+slope*history[i].x-seq[i])):0;
 const from=Math.max(q.start,t-65);let breaches=[];for(let i=from;i<=t;i++)if(seq[i]<lo+slope*history[i].x-tol)breaches.push(i);
 const recent=highs.filter(i=>i>=t-55).slice(-3),weakRecent=recent.length>=2&&recent.every(i=>seq[i]<hi+slope*history[i].x-width*.16);
 const lostCeiling=(later.length>=2&&gap>width*.18)||weakRecent;
 return {lo,hi,slope,start:x0,end:x1,lowTouches,highTouches,status:q.status,lostCeiling,breach:breaches.length>0,breachCount:breaches.length,recovered:breaches.length>0&&seq[t]>=lo+slope*x1-tol,latest:seq[t],kind:'historico'}
}
function find(g,{principal=null}={}){
 const h=g.history;if(!Array.isArray(h)||h.length<20||!g.heat?.length)return {principal:null,candidates:[],selected:null};
 const p=h.map(q=>q.value),x=h.map(q=>q.x),n=p.length,last=x.at(-1),v=Math.max(.06,quantile(p.slice(-60).slice(1).map((z,i)=>Math.abs(z-p.slice(-60)[i])),.5)),lp=pivots(p,-1),hp=pivots(p,1);
 principal=principal||mainChannel(g);
 const offers=[],starts=unique([Math.max(0,n-105),Math.max(0,n-75),Math.max(0,n-50),Math.max(0,n-30),...lp,...hp].filter(i=>n-i>=16&&n-i<=106));
 for(const st of starts){
  const lows=lp.filter(i=>i>=st),highs=hp.filter(i=>i>=st);
  if(!lows.length||!highs.length||lows.length+highs.length<3)continue;
  const span=x.at(-1)-x[st],slopes=[0,...(g.alternatives||[]).map(c=>c.slope)];
  for(const a of [lows,highs])for(let i=0;i<a.length;i++)for(let j=i+1;j<a.length;j++){
   let l=a[i],r=a[j],dx=x[r]-x[l];if(dx>=Math.max(7,.20*span))slopes.push((p[r]-p[l])/dx)
  }
  const ss=unique(slopes.map(s=>Math.round(s/(v*.025))*v*.025)).filter(s=>Math.abs(s)<=3*v);
  for(const slope of ss){
   const rr=p.slice(st).map((z,i)=>z-slope*x[st+i]),lr=lows.map(i=>p[i]-slope*x[i]),hr=highs.map(i=>p[i]-slope*x[i]);
   const los=unique([quantile(lr,0),quantile(lr,.20),quantile(lr,.50),quantile(rr,.04)]),his=unique([quantile(hr,.50),quantile(hr,.80),quantile(hr,1),quantile(rr,.96)]);
   for(let lo of los)for(let hi of his){
    const w=hi-lo;if(w<Math.max(3*v,.65)||w>14*v)continue;
    const c={lo,hi,slope,start:x[st],end:last},tol=Math.max(v*.65,w*.09);
    let pos=(p.at(-1)-lo-slope*last)/w;
    if(pos<-.23||pos>1.23)continue;
    let outside=0,big=0,run=0,mrun=0;
    for(let z of rr){let ex=Math.max(lo-z,z-hi);if(ex>tol){outside++;run++;mrun=Math.max(mrun,run)}else run=0;if(ex>w*.40)big++}
    const len=rr.length,cov=1-outside/len;if(cov<.81||big>Math.max(1,.035*len)||mrun>Math.max(4,.13*len))continue;
    const l=touches(p,lows,x,c,false,tol),u=touches(p,highs,x,c,true,tol);
    if(!l.length||!u.length||l.length+u.length<3)continue;
    const list=[...l.map(i=>[i,-1]),...u.map(i=>[i,1])].sort((a,b)=>a[0]-b[0]);let alt=0;for(let i=1;i<list.length;i++)alt+=+(list[i][1]!==list[i-1][1]);
    const coverage=(x[list.at(-1)[0]]-x[list[0][0]])/Math.max(1,span);
    if(alt<2||coverage<.45||x[list.at(-1)[0]]<last-Math.max(18,span*.35))continue;
    c.direction=directional(c);
    // Exclude the historical principal's duplicate, keep opposite-hypothesis
    // and differing narrower/wider ranges.
    if(principal&&c.direction===directional(principal)){
     const start=Math.max(c.start,principal.start,last-40),w0=principal.hi-principal.lo;
     const duplicate=[start,last].every(z=>(Math.abs(c.lo+c.slope*z-(principal.lo+principal.slope*z))+Math.abs(c.hi+c.slope*z-(principal.hi+principal.slope*z)))/2<Math.max(w,w0)*.20);
     if(duplicate)continue;
    }
    const e=heatEvidence(g,c);
    if(e.inside<.32||e.edge<.11)continue;
    // Favor long-lived, alternating historical reactions, not just broad bands.
    // Heatmap only corroborates, never counts as observed contact.
    const transition=principal?.breach&&principal?.lostCeiling&&principal.slope>0&&c.direction===-1?.60:0;
    const score=1.5*Math.min(l.length,u.length)+.40*Math.min(6,alt)+.9*coverage+.8*Math.min(span/65,1.5)+1.4*e.inside+.9*e.edge+.6*e.lower-.60*Math.log(w/v)-1.4*(1-cov)+transition;
    offers.push({...c,score,historyCoverage:cov,heat:e,lowTouches:l.map(i=>h[i]),highTouches:u.map(i=>h[i]),status:'en_formacion',transition:transition>0});
   }
  }
 }
 offers.sort((a,b)=>b.score-a.score);
 let candidates=[];for(let dir of [-1,0,1]){const q=offers.find(c=>c.direction===dir);if(q)candidates.push(q)}
 // In a weakened/violated rising channel an opposite bearish candidate is
 // shown even when a wider range scores slightly higher. It still must qualify.
 let selected=candidates.slice().sort((a,b)=>b.score-a.score)[0]||null;
 if(principal?.lostCeiling&&principal?.breach&&principal.slope>0){
  const bear=candidates.find(c=>c.direction===-1);if(bear)selected=bear
 }
 return {principal,candidates,selected};
}
function graphic(g,fit,result,night=false,range=90){
 if(!g||!fit||!g.history?.length)return '';
 const W=360,H=280,left=8,right=321,top=14,bot=247,ink=night?'#f0f3f5':'#202124',grid=night?'#3b4146':'#e0e1e2',lila=night?'#aa99e9':'#8063b3',candidate=fit.selected,col=candidate?.direction===-1?(night?'#ff9b83':'#b44838'):candidate?.direction===1?(night?'#53c8af':'#168574'):(night?'#deb960':'#997519');
 const all=g.history.filter(q=>q.x>=g.history.at(-1).x-range),xmin=all[0].x,xmax=15.6;
 const rails=[fit.principal,candidate].filter(Boolean).flatMap(c=>{const from=Math.max(xmin,c.start);return [from,15].flatMap(h=>[c.lo+c.slope*h,c.hi+c.slope*h])});
 let min=Math.min(g.min,...all.map(q=>q.value),...rails),max=Math.max(g.max,...all.map(q=>q.value),...rails),pad=(max-min)*.035;
 const X=x=>left+(x-xmin)/(xmax-xmin)*(right-left),Y=y=>top+(max+pad-y)/(max-min+2*pad)*(bot-top);
 const line=(x1,y1,x2,y2,c,sw=1,dash='',opacity=1)=>'<line x1="'+X(x1).toFixed(2)+'" y1="'+Y(y1).toFixed(2)+'" x2="'+X(x2).toFixed(2)+'" y2="'+Y(y2).toFixed(2)+'" stroke="'+c+'" stroke-width="'+sw+'" stroke-dasharray="'+dash+'" opacity="'+opacity+'"/>';
 let out='<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 '+W+' '+H+'" role="img" aria-label="XP-ENTRY: un índice del Núcleo, histórico y heatmap con canales verificados en el pasado" style="width:100%;height:auto;display:block">';
 for(let k=0;k<5;k++){let y=min-pad+(max-min+2*pad)*k/4;out+=line(xmin,y,xmax,y,grid,.6);out+='<text x="326" y="'+(Y(y)+3).toFixed(1)+'" font-size="9" fill="'+ink+'">'+y.toFixed(1)+'</text>'}
 let peak=Math.max(...g.heat.flat());if(peak>0)g.heat.forEach((a,j)=>a.forEach((m,k)=>{if(m<=0)return;let alpha=Math.min(.91,Math.sqrt(m/peak)*.84),p=g.min+k*g.bin,t=m/peak,c=t>.55?'#c94927':t>.25?'#de8b31':'#e7bb55';out+='<rect x="'+X(g.x[j]-.5).toFixed(2)+'" y="'+Y(p+g.bin).toFixed(2)+'" width="'+(X(1)-X(0)).toFixed(2)+'" height="'+Math.max(.4,Y(p)-Y(p+g.bin)).toFixed(2)+'" fill="'+c+'" opacity="'+alpha.toFixed(3)+'"/>'}));
 for(const [role,c,color] of [['principal',fit.principal,lila],['hipotesis',candidate,col]])if(c){
  let from=Math.max(xmin,c.start),end=all.at(-1).x,w=c.hi-c.lo;
  if(from>end)continue;
  // Actual geometry and future extension use identical time and price transforms.
  out+='<g data-channel-role="'+role+'" data-slope="'+c.slope+'">';
  for(const k of [0,.5,1]){let z=c.lo+w*k;out+=line(from,z+c.slope*from,end,z+c.slope*end,color,k===.5?.7:1.75,k===.5?'3 3':'',role==='principal'&&c.breach?.68:1);out+=line(end,z+c.slope*end,15,z+c.slope*15,color,k===.5?.65:1.45,'3 3',.85)}
  if(role==='hipotesis'){
   // Shade the hypothetical lower quarter, not an instruction to trade.
   let lo=c.lo,yy=h=>lo+c.slope*h,fromF=3;
   out+='<path d="M'+X(fromF)+' '+Y(yy(fromF))+' L'+X(15)+' '+Y(yy(15))+' L'+X(15)+' '+Y(yy(15)+w*.25)+' L'+X(fromF)+' '+Y(yy(fromF)+w*.25)+' Z" fill="'+color+'" opacity=".14"/>';
   for(const q of [...c.lowTouches,...c.highTouches])if(q.x>=xmin)out+='<circle data-historical-contact="true" cx="'+X(q.x)+'" cy="'+Y(q.value)+'" r="2.75" fill="'+(night?'#25282b':'#fff')+'" stroke="'+color+'" stroke-width="1.25"><title>'+q.day+' · apoyo o rechazo observado</title></circle>';
   const b=c.heat.best;if(b&&b.floor>=.10){let h=b.h,lo=yy(h),hi=lo+w*.25;out+='<rect data-heat-confluence="true" x="'+X(h-.45)+'" y="'+Y(hi)+'" width="'+(X(.9)-X(0))+'" height="'+(Y(lo)-Y(hi))+'" stroke="#b88c33" stroke-width="1.1" fill="none" stroke-dasharray="2 2"><title>Confluencia de suelo hipotético, solo observación</title></rect>'}
  }
  out+='</g>'
 }
 out+='<path d="'+all.map((q,j)=>(j?'L':'M')+X(q.x).toFixed(2)+' '+Y(q.value).toFixed(2)).join(' ')+'" stroke="'+ink+'" fill="none" stroke-width="2.05" stroke-linejoin="round"/>';
 const last=all.at(-1);out+='<circle cx="'+X(last.x)+'" cy="'+Y(last.value)+'" r="3" fill="'+(night?'#46c9a9':'#168574')+'" stroke="'+ink+'" stroke-width="1"/>';
 out+='<line x1="'+X(0)+'" y1="'+top+'" x2="'+X(0)+'" y2="'+bot+'" stroke="'+ink+'" stroke-dasharray="2 4" opacity=".55"/>';
 const ticks=[{x:xmin,day:all[0].day},{x:all[Math.floor(all.length/2)].x,day:all[Math.floor(all.length/2)].day},{x:last.x,day:last.day},{x:15,day:g.forecastDays.at(-1)}];
 let lastX=-100;for(const tick of ticks){let a=X(tick.x);if(a-lastX<32)continue;lastX=a;out+='<text x="'+a+'" y="267" text-anchor="'+(tick===ticks[0]?'start':tick===ticks.at(-1)?'end':'middle')+'" fill="'+ink+'" font-size="10">'+tick.day.slice(8)+'/'+tick.day.slice(5,7)+'</text>'}
 out+='</svg>';return out
}
const api={find,mainChannel,heatEvidence,directional,pivots,graphic};host.XpEntryGeometry102=api;if(standalone)module.exports=api;
})(typeof window==='undefined'?globalThis:window);
