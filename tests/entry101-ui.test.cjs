const assert=require('node:assert/strict'),test=require('node:test'),fs=require('fs'),vm=require('vm'),{cartera,cargar}=require('./app-simulada.cjs'),api=require('../xp-entry.js')
const fx=require('./entry101-fixture.json')
const src=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8'),ui=fs.readFileSync(require('node:path').join(__dirname,'..','xp-entry-ui.js'),'utf8')
function plan(hechos={}){
 return {'2027-01':{mes:'2027-01',fecha:'2026-12-22',valores:[1000,1000,1000,1000],partInicio:[100,100,100,100],aportacion:600,ipca:100,sinTraspasos:true,creado:Date.parse('2026-12-22T09:00:00Z'),guardado:'2026-12-22',hechos}}
}
const fecha='2026-12-23T07:30:00Z',vl={'2026-12-07':[10,10,10,10],'2026-12-18':[10,10,10,10],'2026-12-22':[10.01,10.02,10.03,10.04]};
test('read-only plan adapter, fixed benchmark starts after earliest cutoff, block sent orders',()=>{
 const data={u:{lines:[{id:'a',tipo:'aportacion',a:0,importe:400},{id:'b',tipo:'aportacion',a:3,importe:200}]},falta:0,tran:0,pend:600}
 const m={mes:'2027-01',creado:Date.parse('2026-12-22T09:00:00Z'),guardado:'2026-12-22',hechos:{}},OWN=fx[0].series
 const g={NOW:data,OWN,SM:[m],VLD:[],VL:[],XpFlows:{COMMON_BASE:'2026-12-07'},unEn:()=>[1,1,1,1],XpOrdenX11:require('../calendario-orden.js'),XpEntry101:api,
 hoyM:()=> '2026-12-23',cierresRec:h=>h.map(([f,value])=>({f,value})),duplicateVL:new Set(),RAW:{},origenDato:()=>'',horaMadrid:()=>({fecha:'2026-12-22',hora:'10:00'}),ST:x=>x?1:0};
 g.window=g;const ctx=vm.createContext(g);
 vm.runInContext(src.slice(src.indexOf('window.XPEntryInput101=function(){'),src.indexOf('window.XP177bridge=function(){')),ctx)
 const before=JSON.stringify([data,m,OWN]),input=g.XPEntryInput101()
 assert.equal(input.context.kind,'pending');assert.equal(input.context.available,'2026-12-23');
 assert.equal(input.context.amounts.reduce((a,b)=>a+b,0),600);assert.equal(JSON.stringify([data,m,OWN]),before)
 m.hechos.a='E:2026-12-22';assert.equal(g.XPEntryInput101().context.kind,'observe');assert.ok(g.XPEntryInput101().context.blocked)
})
test('browser UI simulation: local journal immutable, no mutations to ledger, chart renderer',async()=>{
 const f=fx.find(x=>x.expected.wait),g={};const nodes={};
 function node(){return {textContent:'',dataset:{},children:[],style:{},hidden:false,className:'',append(...a){this.children.push(...a)},replaceChildren(){this.children=[]},addEventListener(){}}}
 const journal=JSON.stringify([{model:'XP-REC-15/02',day:f.day,action:'wait',latest:[],amounts:f.amounts}]);const ls=new Map([['xp.entry101.journal.v1',journal]]);const document={getElementById:id=>nodes[id]??(nodes[id]=node()),createElement:()=>node(),addEventListener(){}}
 const current=Date.parse(f.day+'T06:00:00Z');class DateFixed extends Date{constructor(...a){super(...(a.length?a:[current]))}static now(){return current}}
 const context={kind:'pending',plan:'test',available:f.day,amounts:f.amounts}
 Object.assign(g,{document,Date:DateFixed,Intl,Math,JSON,Number,Array,Set,Event:class{},matchMedia:()=>({matches:false}),setTimeout:fn=>fn(),localStorage:{getItem:k=>ls.get(k)||null,setItem:(k,v)=>ls.set(k,v)},XpEntry101:api,XpOrdenX11:require('../calendario-orden.js'),XPEntryInput101:()=>({history:f.series,vix:[],context}),XPEntrySource101:()=>({series:f.series,signals:f.signals}),addEventListener(){},dispatchEvent(){}})
 g.window=g;vm.runInContext(ui,vm.createContext(g));g.XpEntryUI101.refresh();
 assert.equal(nodes.xpEntryStatus101.hidden,true);assert.equal(nodes.xpEntryDetail101.hidden,true)
 assert.equal(g.XpEntryUI101.get().recommendation,'observe');assert.equal(g.XpEntryUI101.get().amounts,null)
 assert.equal(nodes.xpEntryJournal101.children.length,1)
 g.XpEntryUI101.refresh();assert.equal(ls.get('xp.entry101.journal.v1'),journal)
 const n=node();g.XpEntryUI101.renderCore(n);assert.ok(n.children.some(x=>x.textContent?.includes('C18 necesita cierres comunes')));assert(!n.children.some(x=>x.innerHTML?.includes('XP-ENTRY heatmap')))
 context.kind='observe';delete context.amounts;g.XpEntryUI101.refresh();assert.notEqual(nodes.xpEntryStatus101.textContent,'Esperar');assert.equal(ls.get('xp.entry101.journal.v1'),journal);
 assert.match(src,/id=entryMode101 role="switch"/);assert.match(src,/entryDisplay101\(\)/);assert.equal([...ls.keys()].join(),'xp.entry101.journal.v1')
})
test('source reuses GIROS engine and ignores future quotes',()=>{
 const g={};g.window=g;const ctx=vm.createContext(g);
 vm.runInContext(src.slice(src.indexOf('function giros177('),src.indexOf('const slot=document.createElement'))+src.slice(src.indexOf('window.XPCierres105='),src.indexOf('sh.innerHTML=\x60<style>')),ctx)
 const f=fx.find(x=>x.expected.wait),a=g.XPEntrySource101(f.series,[],f.day);
 const b=g.XPEntrySource101(f.series.map(x=>x.concat([['2099-01-01',999999]])),[],f.day);
 assert.equal(JSON.stringify(a),JSON.stringify(b))
 assert.ok(a.series.every(ar=>ar.at(-1)[0]<f.day));assert.ok(a.signals.every(x=>!x||x.em<f.day&&x.vl<f.day))
})
