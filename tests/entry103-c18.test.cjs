const test=require('node:test'),assert=require('node:assert/strict')
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const read=file=>fs.readFileSync(path.join(__dirname,'..',file),'utf8')
const html=read('index.html')
class Element {
 constructor(tag){this.tag=tag;this.children=[];this.style={};this.textContent='';this.checked=false;this.dataset={};this.refs={};this.innerHTML=''}
 set innerHTML(html){
  this.html=html
  if(html.includes('id="plot"'))for(const m of html.matchAll(/id="([a-zA-Z]+)"/g)){this.refs[m[1]]=new Element('div')}
 }
 get innerHTML(){return this.html}
 append(...args){for(const n of args)n.parentNode=this;this.children.push(...args)}
 getElementById(k){return this.refs[k]}
 attachShadow(){return this.shadowRoot=new Element('shadow')}
 replaceChildren(){this.children=[]}
 addEventListener(k,f){this[k]=f}
 setAttribute(k,v){this[k]=v}
 getScreenCTM(){return {inverse:()=>({})}}
 setPointerCapture(){}
 dispatchEvent(e){this.lastEvent=e}
}
function setup(){
 const memory={},document={createElement:t=>new Element(t),getElementById:()=>null,addEventListener(){}}
 const localStorage={getItem:k=>memory[k]??null,setItem:(k,v)=>memory[k]=v}
 const ctx={document,localStorage,console,Intl,atob,Event,CustomEvent,matchMedia:()=>({matches:true}),
  DOMPoint:class{constructor(x,y){this.x=x;this.y=y}matrixTransform(){return this}},
  Date:class extends Date{constructor(...a){super(...(a.length?a:['2026-12-26T06:00:00Z']))}},
  setTimeout:f=>f(),addEventListener(){},dispatchEvent(){},XPEntryInput101:()=>({context:{kind:'observe'}})}
 ctx.window=ctx;vm.createContext(ctx)
 for(const m of html.matchAll(/<script src="\.\/((?:calendario-orden|xp-core-index|xp-channel-visual|xp-entry[\w-]*)\.js)\?v=\d+"/g))
  vm.runInContext(read(m[1]),ctx)
 const code=html.slice(html.indexOf('function giros177('),html.indexOf('const slot=document.createElement'))
 vm.runInContext(code+';this.engine=engine',ctx)
 ctx.XPEntrySource101=(hist,vix,day)=>{
  const series=ctx.engine.sets.map(q=>q[0].filter(t=>t[0]<day))
  return {series,display:ctx.XpCoreIndex100.build(series,[],[],day),
   signals:series.map((p,i)=>ctx.engine.run(i,p,[]).filter(q=>q.em<day).at(-1))}
 }
 const ui=ctx.XpEntryUI101
 ui.refresh()
 const mount=(node=new Element('div'))=>{
  ui.renderCore(node)
  const editor=node.children.find(n=>n.className==='xp-c18')
  assert(editor,ui.get()?.reason)
  const r=editor.shadowRoot.refs;r.snap.checked=true
  return {node,editor,r,hit:(...keys)=>keys.forEach(k=>{assert(!r[k].disabled,k);r[k].onclick()})}
 }
 const log=()=>JSON.parse(memory['xp.c18.v1.nucleo'])
 return {ctx,ui,mount,log,memory}
}
test('C18 · arrastre táctil, cancelación, giro de pantalla, guardado y mapa inmutable',()=>{
 const {ctx,ui,mount,log,memory}=setup()
 const initial=JSON.stringify(ui.get()),g=ui.get().displayGeometry
 assert.equal(g.history.at(-1).day,'2026-12-22')
 const {editor,r,node,hit}=mount()
 const base=editor.getProjection(),issue=log()[0]
 assert.equal(base.map,null)
 hit('edit')
 const plot=r.plot, m=plot.innerHTML.match(/<circle cx="([^"]+)" cy="([^"]+)" r="6"/)
 const point=dy=>({clientX:+m[1],clientY:+m[2]+dy,button:0,pointerId:3,preventDefault(){}})
 r.snap.checked=false
 const dy=ctx.XpC18.propose(g.history).p.edge==='hi'?-8:8
 plot.onpointerdown(point(0));plot.onpointermove(point(dy));plot.onpointercancel(point(dy))
 assert(r.apply.disabled)
 plot.onpointerdown(point(0));plot.onpointermove(point(dy));plot.onpointerup(point(dy))
 assert(!r.apply.disabled)
 ui.renderCore(node);assert(node.children.includes(editor))
 hit('apply')
 assert.notDeepEqual(base.forecast.bounds,editor.getProjection().forecast.bounds)
 const restored=mount()
 assert.deepEqual(restored.editor.getProjection(),editor.getProjection())
 restored.hit('toggle')
 assert.deepEqual(restored.editor.getProjection().map,ctx.XpC18.heatmap(g))
 assert.equal(restored.r.learn.disabled,true)
 assert.equal(JSON.stringify(ui.get()),initial)
 assert.deepEqual(log()[0],issue)
 assert.deepEqual(Object.keys(memory),['xp.c18.v1.nucleo'])
})
test('C18 · un ejemplo por cierre, sin anticipación, sin aprender después del contraste',()=>{
 const {mount,ctx,log}=setup(), C=ctx.XpC18
 const a=mount(),first=log()[0]
 a.hit('edit','up','apply','edit','up','apply','reset')
 assert.equal(C.examples(log(),first.day,first.latest).length,0)
 assert.equal(C.examples(log(),'2027-01-05',first.latest).length,0)
 assert.equal(C.examples(log(),'2027-01-05','2027-01-04').length,1)
 a.hit('edit','up');a.r.learn.checked=false;a.hit('apply')
 assert(!a.node.children.some(n=>n.tag==='details'))
 assert.equal(a.node.children.filter(n=>n.className==='xp-c18').length,1)
 a.hit('toggle')
 a.hit('edit','up','apply')
 assert.equal(log().at(-1).example,null)
 assert.equal(C.examples(log(),'2027-01-05','2027-01-04').length,0)
})
test('C18 · una segunda pestaña y los fallos de almacenamiento no generan ejemplos',()=>{
 const {mount,ctx,log}=setup(),a=mount(),b=mount()
 a.hit('toggle');b.hit('edit','up','apply')
 assert.match(b.r.msg.textContent,/otra ventana/)
 assert.deepEqual(log().map(x=>x.type),['issue','seen'])
 ctx.localStorage.setItem=()=>{throw Error('quota')}
 const c=mount();c.hit('edit','up','apply')
 assert.match(c.r.msg.textContent,/temporal/)
 assert.equal(log().length,2)
})
test('v104 · una gráfica por fondo, VL y avisos propios, compras y aprendizaje aislado',()=>{
 const {ctx,memory}=setup(),nodes={},$=id=>nodes[id]??=new Element('div')
 Object.assign(ctx,{$,plot:$('plot'),rows:[],idx:0,activeQ100:null,a:null,entryMode101:false,home:false,percent:false})
 ctx.plot.toggleAttribute=()=>{}
 const slice=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)))
 vm.runInContext(slice('function setup(q){','function canalesVigentes180(')+slice('function emisionVisible189(','// Lote revisado')+
  slice('function fundDisplay104(){','function entryDisplay101(){'),ctx)
 const isin=['IE000ZYRH0Q7','IE000QAZP7L2','IE00B42W4L06','IE00B18GC888']
 const open=(i,d='2026-12-23',today='2026-12-26')=>{
  const price=i===0?12.641:ctx.engine.sets[i][0].at(-1)[1]*1.001
  const series=[['2026-12-23',price],['2027-02-04',99999]]
  if(d>'2026-12-23')series.splice(1,0,[d,price*1.001])
  assert(ctx.setup({key:'fGraf',i,series,steps:[['2026-12-23',price-.01,20]],vx:[],today,es:[['2026-12-23',price]]}))
  const node=$('entryCanvas101')
  assert.equal(node.hidden,false);assert.equal(node.children.length,1)
  assert.equal(ctx.plot.style.display,'none');assert.equal($('layers').hidden,true)
  const editor=node.children[0],r=editor.shadowRoot.refs
  assert(r.close.textContent.includes(d.slice(8)+'/'+d.slice(5,7)))
  assert(!r.quote.innerHTML.includes('99999'))
  assert.match(r.basis.textContent,/PM/)
  return {editor,r,hit:(...keys)=>keys.forEach(k=>{assert(!r[k].disabled,k);r[k].onclick()})}
 }
 for(let i=0;i<4;i++){
  const a=open(i),base=a.editor.getProjection()
  assert.equal(base.used,0);assert.equal(base.mode,'auto');assert.equal(base.map,null)
  assert.equal(a.r.levels,undefined,'UI40 retira máximos/mínimos históricos del fondo');
  a.hit('week','month','pct','purchases','average','all','edit','up','apply')
  const manual=a.editor.getProjection()
  assert.notDeepEqual(base.forecast.c,manual.forecast.c)
  const b=open(i);assert.deepEqual(b.editor.getProjection(),manual)
  b.hit('toggle');assert(b.r.learn.disabled)
  const m=b.editor.getProjection().map
  assert(m.points.length>0&&m.points.every(t=>t.day>='2026-12-26'))
  assert.doesNotMatch(b.r.plot.innerHTML,/NaN|undefined|Infinity/)
  if(!i){assert.equal(m.target.day,'2026-12-28');assert.equal(m.target.value.toFixed(3),'12.861');assert.equal(m.target.kind,'max')}
  if(i===1)assert.equal(m.target,null)
  const next=open(i,'2026-12-24','2026-12-28')
  assert.equal(next.editor.getProjection().used,1)
  assert.equal(next.editor.getProjection().mode,'manual')
  const old=open(i,'2026-12-23','2027-01-20');assert(old.r.toggle.hidden)
  assert(memory['xp.c18.v1.fund.'+isin[i]])
 }
 assert.equal(Object.keys(memory).filter(x=>x.startsWith('xp.c18')).length,4)
 assert(!read('xp-entry-ui.js').includes('Ver gráfica original'))
})
test('Últimas dos compras: precio medio solo en la gráfica, sin duplicado en cabecera',()=>{
 const ctx={window:{XpC18:{}},Intl,console};vm.createContext(ctx)
 vm.runInContext(read('xp-entry-c18-view.js').replace('host.XpC18View={mount}','host.XpC18View={mount,review}'),ctx)
 const f={pair:[{day:'2026-12-02',value:100,units:1,weight:.4,pm:100,pmWeight:.4},{day:'2026-12-24',value:102,units:1.5,weight:.6,pm:101.2,pmWeight:1}],change:2,saving:-2}
 const a=ctx.window.XpC18View.review(f,true),b=ctx.window.XpC18View.review(f,false)
 assert.match(a,/<b>Últimas dos compras<\/b><\/div><svg/)
 assert.doesNotMatch(a,/PM 101,200/)
 assert.match(a,/101,2000/)
 assert.doesNotMatch(b,/101,2000/)
})
