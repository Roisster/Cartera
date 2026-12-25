const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const C=require('../xp-channel-visual.js'),Old=require('../canal-candidato.js');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),basePath=path.join(__dirname,'..','..','index.v90.html'),base=fs.existsSync(basePath)?fs.readFileSync(basePath,'utf8'):null;
const x=(s,a,b)=>{let i=s.indexOf(a),j=s.indexOf(b,i);assert(i>=0&&j>i);return s.slice(i,j)};
assert.equal(require('node:crypto').createHash('sha256').update(x(src,'function giros177(','const slot=document.createElement')).digest('hex'),'9f494ff6e71afc7735ff6119dcf5bf5287ce541351589b8dd146a14d22b5ac33');
let ctx=vm.createContext({});vm.runInContext(x(src,'function giros177(','const slot=document.createElement')+'\nthis.engine=engine',ctx);const E=ctx.engine;
let hs=vm.createContext({window:{XpChannelVisual:C}});vm.runInContext(x(src,'function canalesVigentes180(','function render(){')+'\nthis.refs=referenciasManuales190',hs);
let c=C.make('principal',0,80,0,100,110,1,[],[],0);C.update(c,98,81);assert.equal(c.status,'ruptura_en_observacion');C.update(c,101,82);assert.equal(c.status,'vigente');assert.equal(c.falseBreaks,1);
C.update(c,97,83);C.update(c,96,84);C.update(c,95,85);assert.equal(c.status,'ruptura_persistente');C.update(c,99,86);C.update(c,97,87);assert.equal(c.status,'ruptura_confirmada');
const matchData=(html,k,v)=>html.includes('data-axis-level="'+k+'" data-price="'+v+'"');
let n=0,prefix=0,rendered=0;
for(let f=0;f<4;f++){
 let p=Array.from(E.sets[f][0],x=>[x[0],x[1]]);if(f===0)p.push(['2026-12-23',12.641]);if(f===1)p.push(['2026-12-23',12.873]);
 let rows=p.map(x=>x[0]),v=p.map(x=>x[1]),k=v.length-1,ref=hs.referenciaDisponible190(f+1,rows,k);assert(ref);
 let g=hs.geometriaManual190(ref.r.points,ref.o),base0=g.at(0),seed={start:g.j,issued:ref.review,slope:g.slope,low:Math.min(base0,base0+g.width),high:Math.max(base0,base0+g.width),confirmDate:ref.r.cut};
 let trace=C.build(v,{seed});assert.equal(trace.length,v.length);assert.equal(trace[k].main.manual,true);assert.equal(trace[k].main.low,seed.low);assert.equal(trace[k].main.high,seed.high);assert.equal(trace[k].main.slope,seed.slope);
 for(let i=0;i<trace.length;i++){let frame=trace[i];for(let q of [frame.main,frame.up,frame.down,frame.double].filter(Boolean)){assert(q.issued<=i);assert(q.start<=i);assert(C.width(q)>0);assert(q.confirmedAt===null||q.confirmedAt<=i);assert(!q.manual||i>=seed.issued);n++}if(frame.double){let b=frame.double,m=frame.main,mw=C.width(m);assert(Math.abs(C.width(b)-2*mw)<1e-8);let center=(b.high+b.low)/2;assert(Math.abs(center-(m.side===1?m.high:m.low))<1e-8)}}
 for(let i of [49,99,Math.floor(k*.7),k-1]){assert.deepEqual(C.build(v.slice(0,i+1),{seed}).at(-1),trace[i]);prefix++}
 const dates=rows.slice();while(dates.length<rows.length+7)dates.push(E.next(dates.at(-1)));
 let q={on:true,em:E.next(rows.at(-1)),vl:rows.at(-1),T:dates.at(-2),P:v.at(-1)*1.01,z:1,local:true,p:.5,cells:[[dates.at(-2),v.at(-1)*1.01,1]]};
 for(let W of [320,390,800,1280])for(let night of [true,false])for(let show of [true,false])for(let hist of [true,false]){
  let sidx=hist?40:-1;let plot={clientWidth:W,clientHeight:410,setAttribute(){},innerHTML:''};let nodes={};let $=id=>nodes[id]??(nodes[id]={hidden:false,style:{},setAttribute(){},children:Array.from({length:5},()=>({})),textContent:''});
  const data={v,ref:v.map(()=>v[k-3]),buys:[[k-3,v[k-3]]],signs:[q],heat:[],units:v.map(()=>0),dates,dy:.03,today:q.em,groups:[],events:[],candidates:Old.build(v,{includeForming:true}),visualTimeline:trace};
  const obj={window:{XpCanalCandidato:Old,XpChannelVisual:C},a:data,rows,idx:f+1,end:v.length,num:60,cur:sidx,span:1,percent:false,home:false,night,toggles:{pm:true,rec:true,buys:true,cost:true,levels:true,channels:show},plot,$,clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),f:(v,n=2)=>Number(v).toFixed(n),eur:(v,n=2)=>Number(v).toFixed(n)+' €',sg:v=>v>0?'+':'',day:s=>s.slice(5),left:0,right:0,X:null};let vmctx=vm.createContext(obj);let orig=JSON.stringify(q);vm.runInContext(x(src,'function canalesVigentes180(','\nlet points=new Map()')+'\nrender();',vmctx);
  assert.doesNotMatch(plot.innerHTML,/NaN|undefined|Infinity/);assert.equal(JSON.stringify(q),orig);assert.match(plot.innerHTML,/data-axis-level="vl"/);
  if(!show)assert.doesNotMatch(plot.innerHTML,/data-candidate-channel=|data-channel-review=/);
  if(show&&!hist){assert.match(plot.innerHTML,/data-channel-review="human"/);assert.match(nodes.channelState.textContent,/Principal revisado/)}
  assert((plot.innerHTML.match(/data-candidate-channel=/g)||[]).length<=2);
  if(show&&!hist&&/data-candidate-channel=/.test(plot.innerHTML)){let X=vmctx.X;assert(Math.abs(X(1)-X(0)-(X(60)-X(59)))<1e-8)}
  // Preserve all financial and chart labels from v90.
  if(base){let baselinePlot={clientWidth:W,clientHeight:410,setAttribute(){},innerHTML:''},nodesOld={},$old=id=>nodesOld[id]??(nodesOld[id]={hidden:false,style:{},setAttribute(){},children:Array.from({length:5},()=>({})),textContent:''});let bc=vm.createContext({...obj,plot:baselinePlot,$:$old,X:null});
  vm.runInContext(x(base,'function canalesVigentes180(','\nlet points=new Map()')+'\nrender();',bc);
  const tags=s=>Array.from(s.matchAll(/data-axis-level="([^"]+)" data-price="([^"]+)" data-date="([^"]+)"/g),x=>x.slice(1,4)).sort((a,b)=>a[0].localeCompare(b[0]));
  assert.deepEqual(tags(plot.innerHTML).filter(t=>!['max','min'].includes(t[0])),tags(baselinePlot.innerHTML).filter(t=>!['max','min'].includes(t[0])));
  const allTags=Object.fromEntries(tags(plot.innerHTML).map(t=>[t[0],t.slice(1)]));assert.equal(+allTags.max[0],Math.max(...v));assert.equal(+allTags.min[0],Math.min(...v));assert.equal(allTags.max[1],rows[v.indexOf(Math.max(...v))]);assert.equal(allTags.min[1],rows[v.indexOf(Math.min(...v))]);
  for(let key of ['figure','diff','day'])assert.equal(nodes[key].textContent,nodesOld[key].textContent);
  }else{const point=k-(hist?19:0);assert(matchData(plot.innerHTML,'vl',v[point]));}
  if(f===2&&W===390&&!night&&!hist&&show){
   const sig=svg=>svg.match(/data-channel-width="[^"]+" data-channel-slope="[^"]+" data-channel-origin="[^"]+" data-channel-base="[^"]+" data-chart-channel-cut="[^"]+"/)?.[0]
   const before=sig(plot.innerHTML),levels=svg=>Array.from(svg.matchAll(/data-axis-level="(max|min)" data-price="([^"]+)" data-date="([^"]+)"/g),x=>x.slice(1,4)).sort((a,b)=>a[0].localeCompare(b[0])),originalLevels=levels(plot.innerHTML);assert(before)
   for(let [newEnd,newNum,newCur] of [[v.length,60,0],[v.length,60,30],[v.length,5,-1],[v.length,120,-1],[v.length-15,60,-1],[v.length-30,30,10]]){
    assert(newEnd-1>=seed.start)
    vmctx.end=newEnd;vmctx.num=newNum;vmctx.cur=newCur;vm.runInContext('render()',vmctx);assert.equal(sig(plot.innerHTML),before,'Principal must not move on pan, zoom or cursor');assert.deepEqual(levels(plot.innerHTML),originalLevels,'Full-history high/low must not change under pan or zoom')
   }
   vmctx.end=v.length;vmctx.num=60;vmctx.cur=-1;vm.runInContext('render()',vmctx);
   console.log('PASS: principal geométricamente idéntico bajo seis operaciones de zoom, pan y cursor');
  }
  if(base&&f===2&&W===390&&!night&&!hist&&show)fs.writeFileSync(path.join(__dirname,'..','..','preview-small.svg'),'<svg xmlns="http://www.w3.org/2000/svg" width="390" height="410" viewBox="0 0 390 410">'+plot.innerHTML+'</svg>');
  rendered++;
 }
 console.log('PASS',f,trace.length,'seed',seed.confirmDate,'proposals',C.visible(trace[k],k).map(c=>[c.z,c.start,c.status]));
}
console.log('PASS',n,'geometry states;',prefix,'prefix comparisons;',rendered,'renders; GIROS byte-identical; amount/VL/PM unchanged.');
