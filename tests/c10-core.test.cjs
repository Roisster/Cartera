const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const C=require('../xp-channel-visual.js'),Core=require('../xp-core-index.js'),Old=require('../canal-candidato.js'),A=require('../xp-channel-cache.js');
const src=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8'),x=(a,b)=>{let i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i);return src.slice(i,j)};
const cases=require('./c10-geometry-fixture.json').cases;
for(let q of cases){const r=C.fit(q.values);for(let k of ['main','candidate']){const a=q[k],b=r[k];assert.equal(!!a,!!b);if(a){assert.equal(a.start,b.start);for(let key of ['slope','low','high','score'])assert(Math.abs(a[key]-b[key])<1e-8);assert.deepEqual(a.touches_low,b.touches_low);assert.deepEqual(a.touches_high,b.touches_high)}}}
let ctx=vm.createContext({});vm.runInContext(x('function giros177(','const slot=document.createElement')+'\nthis.engine=engine',ctx);
let ar=Array.from(ctx.engine.sets,r=>Array.from(r[0],x=>[x[0],x[1]]));
for(let i=0;i<4;i++)assert.deepEqual(ar[i].map(x=>x[1]),A[i].values,'Cache must contain only same public archive prices');
let core=Core.build(ar,[],[],'2026-12-22');
assert.equal(core.series.length,A[4].values.length);core.series.forEach((v,i)=>assert(Math.abs(v[1]-A[4].values[i])<1e-8));
let tiny=Array.from({length:4},()=>[['2026-12-07',10],['2026-12-08',10],['2026-12-09',11],['2026-12-10',11]]);
let q=Core.build(tiny,[],[['2026-12-07',[1,1,1,1]],['2026-12-08',[100,100,100,100]],['2026-12-09',[10,10,10,10]]],'2026-12-10');
assert.equal(q.firstReal,'2026-12-07');assert.equal(q.series[1][1],100);assert(Math.abs(q.series[2][1]-110)<1e-10);assert.equal(q.series[3][1],q.series[2][1]);assert.equal(Core.build(tiny,[],[['2026-12-10',[100,0,0,0]]],'2026-12-09').firstReal,null);
const v=core.series.map(x=>x[1]),rows=core.series.map(x=>x[0]),dates=rows.slice();for(let i=0;i<7;i++)dates.push(ctx.engine.next(dates.at(-1)));
const trace=C.build(v);for(let k of [50,120,222,300])assert.deepEqual(C.build(v.slice(0,k+1)).at(-1),trace[k]);
for(let i=0;i<trace.length;i++)for(let q of [trace[i].main,trace[i].up,trace[i].down,trace[i].double].filter(Boolean)){assert(q.issued<=i);assert(q.start<=i);assert(C.width(q)>0)}
for(let night of [true,false])for(let W of [320,390,800])for(let percent of [true,false]){
 let nodes={},$=id=>nodes[id]??(nodes[id]={hidden:false,style:{},setAttribute(){},children:Array.from({length:5},()=>({})),textContent:''}),plot={clientWidth:W,clientHeight:410,setAttribute(){},innerHTML:''};
 let data={coreIndex:true,v,ref:v.map(()=>null),buys:[],signs:[],heat:[],units:[],dates,today:rows.at(-1),visualTimeline:trace};
 let o={window:{XpChannelVisual:C,XpCanalCandidato:Old},a:data,rows,idx:5,end:v.length,num:v.length,cur:-1,span:2,percent,home:false,night,toggles:{pm:true,rec:true,buys:true,cost:true,levels:true,channels:true},plot,$,clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),f:(v,n=2)=>Number(v).toFixed(n),eur:(v,n=2)=>Number(v).toFixed(n)+' €',sg:v=>v>0?'+':'',day:d=>d.slice(5),left:0,right:0,X:null};let c=vm.createContext(o);vm.runInContext(x('function canalesVigentes180(','\nlet points=new Map()')+'\nrender();',c);
 assert.doesNotMatch(plot.innerHTML,/NaN|undefined|Infinity|data-benefit-trace|data-heat-emission/);assert.match(plot.innerHTML,/data-axis-level="vl"/);assert.match(plot.innerHTML,/data-channel-review="experimental"/);assert.match(nodes.nh.textContent,/Índice técnico/);assert(!nodes.figure.textContent.includes('€'));assert.match(nodes.day.textContent,/sin aportaciones/);assert(nodes.signal.hidden);let old=plot.innerHTML.match(/data-channel-width="[^"]+" data-channel-slope="[^"]+" data-channel-origin="[^"]+" data-channel-base="[^"]+" data-chart-channel-cut="[^"]+"/)?.[0];assert(old);
 c.num=80;vm.runInContext('render()',c);assert.equal(plot.innerHTML.match(/data-channel-width="[^"]+" data-channel-slope="[^"]+" data-channel-origin="[^"]+" data-channel-base="[^"]+" data-chart-channel-cut="[^"]+"/)?.[0],old);
 if(W===390&&night&&!percent&&process.env.XP_PREVIEW_PATH)fs.writeFileSync(process.env.XP_PREVIEW_PATH,'<svg xmlns="http://www.w3.org/2000/svg" width="390" height="410"><rect width="390" height="410" fill="#23262b"/>'+plot.innerHTML+'</svg>')
}
assert.match(src,/id=coreMode100 role="switch"/);assert.match(src,/coreMode100\.onclick|\$\('coreMode100'\)\.onclick/);
console.log('PASS: cuatro cortes aprobados, cache pública, índice sin flujos, estabilidad temporal, 12 renders móviles/escritorio y zoom; GIROS original intacto.');
