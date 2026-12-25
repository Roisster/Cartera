const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'..','index.html'),'utf8'),x=(a,b)=>{let i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i);return src.slice(i,j)};
const Old=require('../canal-candidato.js'),C=require('../xp-channel-visual.js');
const ctx=vm.createContext({});vm.runInContext(x('function base106(F)','// Suelo del 70 % de S70:')+x('const entradas95=','function flowDocs(')+x('function beneficioActual194','// R194 · Las referencias'),ctx);
const dates=['2026-12-07','2026-12-08','2026-12-09','2026-12-10','2026-12-11'];
const f=dates.map((d,i)=>({f:d,W:[1000,1010,1710,1690,1190][i],B:[1000,1000,1700,1700,1200][i]}));
const clone=JSON.stringify(f);let q=ctx.serieVisual192(f,'home114');
assert.equal(clone,JSON.stringify(f));
assert.equal(q.series[2][1],1710);assert.equal(q.rendimiento[1][1],10);assert.equal(q.rendimiento[2][1],10);assert.equal(q.rendimiento[1][2],1);assert.equal(q.rendimiento[2][2],10/1700*100);assert.equal(q.rendimiento[4][2],-10/1200*100);assert.equal(q.rendimiento[3][1],-10);
const account=ctx.serieVisual192([{f:dates[0],W:1000,B:1000},{f:dates[1],W:1750,B:1700,aj:50}],'home114');
assert.equal(account.rendimiento[1][1],50);assert.equal(account.rendimiento[1][2],50/1700*100);
assert.equal(ctx.serieVisual192([{f:dates[0],W:1000,B:undefined},{f:dates[1],W:1700,B:1700}],'home114').rendimiento,null);
assert.match(src,/if\(mode==='inicio'\)return serieVisual192/);assert.match(src,/mode==='cartera'&&SEL==='s70'\)\{\s*const q=serieVisual192/);
assert.match(src,/--bg:#181a1d;--card:#23262b;--ink:#fafafa;--ink2:#bdc2cb/);assert.match(src,/--acc:#dbba65/);
function render(home,percent,balanceMode,night,range,valid=true,preview=false,snapshot=false){
 let data={v:f.map(q=>q.W),ref:f.map(q=>q.B),performance:valid?Array.from(q.rendimiento):undefined,balanceMode,buys:[],signs:[],heat:[],units:[],dates};let nodes={},$=id=>nodes[id]??{hidden:false,style:{},setAttribute(){},children:Array.from({length:5},()=>({})),textContent:''};
 $=id=>nodes[id]??(nodes[id]={hidden:false,style:{},setAttribute(){},children:Array.from({length:5},()=>({})),textContent:''});
 const chartDates=dates.slice();if(snapshot){ctx.actualVisible194(data,chartDates,{V:7684.33,I:7660.10,P:24.23,date:'2026-12-25'});range=chartDates.length}
 let plot={clientWidth:390,clientHeight:410,setAttribute(){},innerHTML:''};let vmctx=vm.createContext({window:{XpCanalCandidato:Old,XpChannelVisual:C},a:data,rows:chartDates,idx:0,end:chartDates.length,num:range,cur:-1,span:1,percent,home,night,toggles:{pm:true,rec:false,buys:false,cost:true,levels:true,channels:false},plot,$,clamp:(v,a,b)=>Math.max(a,Math.min(v,b)),f:(v,n=2)=>preview?Number(v).toLocaleString('es-ES',{useGrouping:'always',minimumFractionDigits:n,maximumFractionDigits:n}):Number(v).toFixed(n),eur:(v,n=2)=>(preview?Number(v).toLocaleString('es-ES',{useGrouping:'always',minimumFractionDigits:n,maximumFractionDigits:n}):Number(v).toFixed(n))+' €',sg:v=>v>0?'+':'',day:s=>preview?s.slice(8)+'/'+s.slice(5,7):s.slice(5),left:0,right:0,X:null});
 vm.runInContext(x('function canalesVigentes180(','\nlet points=new Map()')+'\nrender();',vmctx);
 assert.doesNotMatch(plot.innerHTML,/NaN|undefined|Infinity/);return {svg:plot.innerHTML,nodes};
}
for(let home of [true,false])for(let night of [true,false]){
 let p=render(home,false,false,night,5);assert.equal(p.nodes.figure.textContent,'-10.00 €');assert.match(p.svg,night?/data-benefit-trace="ink"[^>]*stroke="#f4f4f4"/:/data-benefit-trace="ink"[^>]*stroke="#202124"/);assert.match(p.svg,/data-benefit-fill="gain"[^>]*clip-path="url\(#inkGain197\)"/);assert.match(p.svg,/data-benefit-fill="loss"[^>]*clip-path="url\(#inkLoss197\)"/);assert.equal(p.nodes.chartSummary196.hidden,home);assert.equal(p.nodes.figure.hidden,home);assert.equal(p.nodes.day.hidden,home);assert.match(p.nodes.diff.textContent,/retorno/);assert.match(p.nodes.day.textContent,/saldo 1190.00 €/);assert.match(p.svg,/data-axis-level="max" data-price="10"/);assert.match(p.svg,/data-axis-level="min" data-price="-10"/);
 let pc=render(home,true,false,night,5);assert.match(pc.nodes.figure.textContent,/%$/);assert.match(pc.nodes.diff.textContent,/resultado/);
 let saldo=render(home,false,true,night,5);assert.equal(saldo.nodes.figure.textContent,'1190.00 €');assert.match(saldo.nodes.diff.textContent,/incluye aportaciones/);assert.match(saldo.svg,/data-axis-level="max" data-price="1710"/);
 let zoom=render(home,false,false,night,3);assert.equal(zoom.nodes.figure.textContent,'-10.00 €');assert.match(zoom.svg,/data-axis-level="max" data-price="10"/);
 let tiny=render(home,false,false,night,2);assert.equal(tiny.nodes.figure.textContent,'-10.00 €');assert.match(tiny.svg,/data-axis-level="max" data-price="10"[^>]+data-extreme-offscreen="up"/);assert.doesNotMatch(tiny.svg,/data-level="max"/);
 let saldoTiny=render(home,false,true,night,2);assert.match(saldoTiny.svg,/data-axis-level="min" data-price="1000"[^>]+data-extreme-offscreen="down"/);assert.doesNotMatch(saldoTiny.svg,/data-level="min"/);
 let pctZoom=render(home,true,false,night,2);assert.equal(pctZoom.nodes.figure.textContent,pc.nodes.figure.textContent);assert.match(pctZoom.svg,/data-extreme-scope="historico"/);
 let live=render(home,false,false,night,5,true,false,true);assert.equal(live.nodes.figure.textContent,"+24.23 €");assert.match(live.svg,/data-current-snapshot="true"/);assert.match(live.svg,/data-axis-level="max" data-price="10"/);assert.match(live.nodes.day.textContent,/Actual.*últimos VL disponibles/);let livePct=render(home,true,false,night,5,true,false,true);assert.equal(livePct.nodes.figure.textContent,"+0.32 %");assert.match(livePct.nodes.diff.textContent,/\+24.23 €/);let unknown=render(home,false,true,night,5,false);assert.equal(unknown.nodes.figure.textContent,'N/D');assert.match(unknown.nodes.diff.textContent,/Rentabilidad pendiente de conciliar/);assert.equal(unknown.svg,'');
}
console.log('PASS: Inicio/Núcleo, aportación 700, retirada 500, cartera entrante con resultado previo, datos ausentes, zoom, €/% y saldo, ambas apariencias; sin modificar libro.');

if(process.env.XP_PREVIEW_PATH){
 const first=render(true,false,true,true,5,true,true),second=render(true,false,false,true,5,true,true)
 const esc=x=>String(x).replaceAll('&','&amp;').replaceAll('<','&lt;')
 const card=(r,y,title)=>'<rect x="16" y="'+y+'" width="418" height="510" rx="18" fill="#23262b" stroke="#393e45"/><text x="36" y="'+(y+28)+'" fill="#dbba65" style="font:600 16px Arial">'+title+'</text><text x="36" y="'+(y+66)+'" fill="#fafafa" style="font:bold 30px Arial">'+esc(r.nodes.figure.textContent)+'</text><text x="36" y="'+(y+87)+'" fill="#bdc2cb" style="font:12px Arial">'+esc(r.nodes.diff.textContent)+'</text><svg x="28" y="'+(y+92)+'" width="390" height="410" viewBox="0 0 390 410">'+r.svg.replaceAll('id="tint"','id="tint'+y+'"').replaceAll('url(#tint)','url(#tint'+y+')')+'</svg>'
 fs.writeFileSync(process.env.XP_PREVIEW_PATH,'<svg xmlns="http://www.w3.org/2000/svg" width="450" height="1090" viewBox="0 0 450 1090"><rect width="450" height="1090" fill="#181a1d"/><text x="24" y="24" fill="#dbba65" style="font:bold 15px Arial">xPerity · EJEMPLO SIMULADO</text>'+card(first,36,'Saldo real (incluye aportaciones)')+card(second,564,'Rendimiento sin aportaciones')+'</svg>')
}
