(function(host){
'use strict';
const clamp=(v,l,h)=>Math.max(l,Math.min(v,h));
function fit(a,b,width,start){
 const w=clamp(width,Math.min(b-a,2*86400000),b-a);
 const left=clamp(start,a,b-w);
 return [left,left+w];
}
function scale(a,b,[l,r],k,at,to=at){
 const w=fit(a,b,(r-l)*k,a);
 return fit(a,b,w[1]-w[0],l+(r-l)*at-(w[1]-w[0])*to);
}
const cache=new WeakMap();
function mount(svg,bar){
 let a,b,view,id,paint,frame,gesture,drag=false,last=0;
 const touches=new Map(),buttons=bar.querySelectorAll('button'),slider=bar.querySelector('input');
 const pos=x=>clamp((x-svg.getBoundingClientRect().left-8)/Math.max(1,svg.clientWidth-74),0,1);
 function update(){
  const [l,r]=view,w=r-l,space=b-a-w;
  buttons[0].disabled=space<1;buttons[1].disabled=w<=172800001;buttons[2].disabled=space<1;
  slider.disabled=space<1;slider.value=space<1?500:Math.round((l-a)/space*1000);
  slider.setAttribute('aria-valuetext',new Date(l).toISOString().slice(0,10)+' – '+new Date(r).toISOString().slice(0,10));
  svg.style.cursor=space<1?'crosshair':drag?'grabbing':'grab';
 }
 function apply(v){
  if(view[0]===v[0]&&view[1]===v[1])return;
  view=v;
  if(!frame)frame=requestAnimationFrame(()=>{frame=0;paint()});
 }
 function zoom(k,p=.5){apply(scale(a,b,view,k,p))}
 function slide(k){apply(fit(a,b,view[1]-view[0],view[0]+k*(view[1]-view[0])))}
 buttons[0].onclick=()=>zoom(1.6);buttons[1].onclick=()=>zoom(1/1.6);buttons[2].onclick=()=>apply([a,b]);
 slider.oninput=()=>{const w=view[1]-view[0];apply(fit(a,b,w,a+(b-a-w)*slider.value/1000))};
 svg.setAttribute('tabindex','0');
 svg.addEventListener('keydown',e=>{
  if(e.ctrlKey||e.metaKey||e.altKey)return;
  const fn=({ArrowLeft:()=>slide(-.25),ArrowRight:()=>slide(.25),'+':buttons[1].onclick,'=':buttons[1].onclick,'-':buttons[0].onclick,'0':buttons[2].onclick})[e.key];
  if(typeof fn==='function'){e.preventDefault();fn()}
 });
 svg.addEventListener('wheel',e=>{
  if(!e.deltaX&&!e.deltaY)return;
  if(e.shiftKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)){
   if(view[1]-view[0]>=b-a)return;
   slide((e.deltaX||e.deltaY)/Math.max(svg.clientWidth,1));
  }else{
   if(e.deltaY>0&&view[0]===a&&view[1]===b&&!e.ctrlKey)return;
   zoom(Math.exp(clamp(e.deltaY*(e.deltaMode ? .04 : .003),-.45,.45)),pos(e.clientX));
  }
  e.preventDefault();
 },{passive:false});
 const point=e=>({x:e.clientX,y:e.clientY});
 function measure(){
  const [p,q]=touches.values();
  return {x:q?(p.x+q.x)/2:p.x,d:q?Math.max(8,Math.hypot(p.x-q.x,p.y-q.y)):0};
 }
 function begin(){gesture={...measure(),view}}
 svg.addEventListener('pointerdown',e=>{
  if(e.button!==0||touches.size>=2)return;
  if(!touches.size)drag=false;
  touches.set(e.pointerId,point(e));begin();
  if(touches.size===2){drag=true;last=0}
  svg.setPointerCapture?.(e.pointerId);
 });
 svg.addEventListener('pointermove',e=>{
  if(!touches.has(e.pointerId))return;
  touches.set(e.pointerId,point(e));const g=measure();
  if(!drag&&Math.abs(g.x-gesture.x)<4)return;
  drag=true;last=0;
  apply(scale(a,b,gesture.view,g.d?gesture.d/g.d:1,pos(gesture.x),pos(g.x)));
 });
 function finish(e){
  if(!touches.delete(e.pointerId))return;
  if(touches.size){begin();return}
  if(!drag&&e.type==='pointerup'&&e.pointerType==='touch'){
   const now=Date.now();
   if(now-last<320){zoom(.5,pos(e.clientX));last=0}else last=now;
  }
  drag=false;update();
 }
 for(const name of ['pointerup','pointercancel','lostpointercapture'])svg.addEventListener(name,finish);
 svg.addEventListener('dblclick',e=>{if(e.pointerType!=='touch'&&!e.sourceCapabilities?.firesTouchEvents)zoom(.5,pos(e.clientX))});
 return (start,end,key,redraw)=>{
  paint=redraw;
  if(start!==a||end!==b||key!==id){a=start;b=end;id=key;view=[a,b];touches.clear();drag=false}
  bar.hidden=b-a<=172800000;update();
  return {start:view[0],end:view[1],active:view[1]-view[0]<b-a-1,dragging:()=>drag};
 };
}
function use(svg,bar,...args){
 if(!cache.has(svg))cache.set(svg,mount(svg,bar));
 return cache.get(svg)(...args);
}
const api={use,fit,scale};
host.XpZoom=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
