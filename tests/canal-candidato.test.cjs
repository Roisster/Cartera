const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const C=require('../canal-candidato.js'),src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8');
let i=src.indexOf('function giros177('),j=src.indexOf('const slot=document.createElement',i),ctx=vm.createContext({});vm.runInContext(src.slice(i,j)+'\nthis.engine=engine',ctx);const engine=ctx.engine;
let total=0;
for(let f=0;f<4;f++){
 const p=Array.from(engine.sets[f][0],x=>[x[0],x[1]]),v=p.map(x=>x[1]),a=C.build(v),b=C.build(v,{includeForming:true});
 for(let k=0;k<v.length;k++){assert.deepEqual(a[k],C.build(v.slice(0,k+1)).at(-1));assert.deepEqual(b[k],C.build(v.slice(0,k+1),{includeForming:true}).at(-1));if(a[k]){assert(a[k].confirmed<=k);assert(a[k].active<=k);assert.deepEqual(a[k],b[k])}total++}
}
function sample(f,vl){let p=Array.from(engine.sets[f][0],x=>[x[0],x[1]]);p.push(['2026-12-23',vl]);let v=p.map(x=>x[1]),c=C.build(v,{includeForming:true}).at(-1);assert(c);assert.equal(p[c.a][0],'2026-11-20');assert.equal(p[c.b][0],'2026-12-15');assert.equal(p[c.c][0],'2026-12-03');return {p,v,c}}
let w=sample(0,12.641),em=sample(1,12.873);assert.equal(w.c.active,w.v.length-1);assert.equal(em.c.active,null);assert(C.confluence(w.c,12.861,w.v.length+1,1,.01));assert(!C.confluence(em.c,13.7,em.v.length+1,1,.01));
// Consecutive closes outside the band are not needed to remove a candidate.
let [lo]=C.bounds(w.c,w.v.length);assert.equal(C.build([...w.v,lo-.1]).at(-1),null);
let fi=src.indexOf('function canalesVigentes180('),fj=src.indexOf('\nlet points=new Map()',fi);assert(fi>=0&&fj>fi);
for(let f=0;f<2;f++)for(let width of [320,390,800])for(let night of [true,false]){
 const {p,v,c}=f===0?w:em;let rows=p.map(x=>x[0]),dates=rows.slice();while(dates.length<rows.length+7)dates.push(engine.next(dates.at(-1)));
 let tgt=f===0?12.861:13.6, q={on:true,em:'2026-12-24',vl:rows.at(-1),T:'2026-12-28',P:tgt,z:1,local:true};let nodes={};const $=id=>nodes[id]??(nodes[id]={hidden:false,style:{},setAttribute(){},children:Array.from({length:5},()=>({})),textContent:''});
 const plot={clientWidth:width,clientHeight:410,setAttribute(){},innerHTML:''},a={v,ref:v.map(()=>null),buys:[],signs:[q],heat:[[dates.indexOf(q.T),q.P,1]],units:v.map(()=>0),dates,dy:.03,today:'2026-12-24',groups:[],events:[],candidates:C.build(v,{includeForming:true})};
 const obj={window:{XpCanalCandidato:C},a,rows,idx:f+1,end:v.length,num:60,cur:-1,span:1,percent:false,home:false,night,toggles:{pm:true,rec:true,buys:true,cost:true,levels:true,channels:true},plot,$,clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),f:(v,n=2)=>Number(v).toFixed(n),eur:(v,n=2)=>Number(v).toFixed(n)+' €',sg:v=>v>0?'+':'',day:s=>s.slice(5),left:0,right:0,X:null};let cctx=vm.createContext(obj);vm.runInContext(src.slice(fi,fj)+'\nrender();',cctx);
 if(f===0){assert.match(plot.innerHTML,/data-candidate-channel="up"/);assert.match(plot.innerHTML,/data-channel-phase="active"/);assert.match(plot.innerHTML,/data-candidate-review="human"/)}else assert.doesNotMatch(plot.innerHTML,/data-candidate-channel=/);
 assert.match(plot.innerHTML,/data-channel-review="human"/);assert.doesNotMatch(plot.innerHTML,/NaN|undefined|Infinity/);
 let X=cctx.X,step=X(1)-X(0),later=X(60)-X(59);assert(Math.abs(step-later)<1e-8,'same session width, so parallels cannot kink');if(f===0)assert.match(nodes.signal.textContent,/Confluencia de precio/);else assert.doesNotMatch(nodes.signal.textContent,/Confluencia/);
 // Changing this display toggle cannot change the alert or the preserved candidate.
 const old=JSON.stringify(q);obj.toggles.channels=false;vm.runInContext('render()',cctx);assert.doesNotMatch(plot.innerHTML,/data-candidate-channel/);assert.equal(JSON.stringify(q),old);assert.match(plot.innerHTML,/data-target=/)
}
console.log('PASS',total,'cuts × two modes; exact example anchors; 12 render variants; uniform axes; no mutation.');
