const test=require('node:test'),assert=require('node:assert/strict'),{use,scale}=require('./zoom.js');
const day=86400000;
test('Zoom mantiene la fecha del puntero, limita los extremos y conserva dos días',()=>{
 const full=[0,20*day];
 assert.deepEqual(scale(...full,full,.5,.25),[2.5*day,12.5*day]);
 assert.deepEqual(scale(...full,full,.001,0),[0,2*day]);
 assert.deepEqual(scale(...full,full,10,.5),full);
});
test('Pellizco, arrastre, rueda, teclado, cambio de rango y restablecimiento',()=>{
 const buttons=[{},{},{}],slider={setAttribute(){}},bar={querySelectorAll:()=>buttons,querySelector:()=>slider},ev={};
 const s={clientWidth:274,style:{},setAttribute(){},addEventListener(k,f){ev[k]=f},getBoundingClientRect:()=>({left:0})};
 let render,state;
 const draw=(key='mes')=>state=use(s,bar,0,20*day,key,()=>draw());
 const event=(pointerId,clientX)=>({pointerId,clientX,clientY:10,button:0,pointerType:'touch'});
 const old=global.requestAnimationFrame;
 global.requestAnimationFrame=f=>{render=f;return 1};
 try{
  draw();ev.pointerdown(event(1,58));ev.pointerdown(event(2,158));
  ev.pointermove(event(1,8));ev.pointermove(event(2,208));render();
  assert.equal(state.start,5*day);assert.equal(state.end,15*day);
  ev.pointerup(event(2,208));ev.pointermove(event(1,108));render();assert.equal(state.start,0);
  ev.pointercancel(event(1,108));assert.equal(state.dragging(),false);
  ev.keydown({key:'ArrowRight',preventDefault(){}});render();assert.equal(state.start,2.5*day);
  ev.wheel({clientX:108,deltaY:-100,deltaX:0,preventDefault(){}});render();assert.ok(state.end-state.start<10*day);
  buttons[2].onclick();render();assert.equal(state.active,false);
  buttons[1].onclick();render();assert.equal(state.active,true);draw('todo');assert.equal(state.active,false);
 }finally{global.requestAnimationFrame=old}
});
