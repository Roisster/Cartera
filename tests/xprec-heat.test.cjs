const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const html=fs.readFileSync(require('path').join(__dirname,'../index.html'),'utf8');
const src=html.slice(html.indexOf('function recHeatCells('),html.indexOf('function recFondoVista('));
const fn=vm.runInNewContext(src+';recHeatCells');
const dia=t=>{const d=t/864e5-4;return d-2*Math.floor(d/7)};
const past='2026-11-09',now='2026-12-01',asof=dia(Date.parse(now));
const row=(f,h,lo,hi,isin='A',emitida=f)=>({f,isin,emitida,h:[[h,lo,0,hi]]});
test('same date, exact overlap count, different horizon; immutable',()=>{
 const L=[row(past,21,9,12),row(now,5,10,13),row(now,5,10,13),row(now,5,1,100,'B')],orig=JSON.stringify(L);
 const cells=JSON.parse(JSON.stringify(fn(L,'A',asof,21,dia)));
 assert.deepEqual(cells.map(c=>[c.lo,c.hi,c.n]),[[9,10,1],[10,12,2],[12,13,1]]);
 assert.equal(new Set(cells.map(c=>c.d)).size,1);assert.equal(JSON.stringify(L),orig);
});
test('no hindsight, no expired/late/cross-series/invalid rows, no fabricated history',()=>{
 const L=[row('2026-12-02',5,9,12),row('2026-10-01',5,9,12),row(past,21,9,12,'A',now),row(now,5,9,12,'X'),row(now,5,12,9)];
 assert.equal(fn(L,'A',asof,21,dia).length,0);assert.equal(fn(null,'A',asof,21,dia).length,0);
});
test('separate target dates never overlap and horizon limit respected',()=>{
 const L=[row(now,5,9,12),row(now,21,10,13)];
 assert.equal(fn(L,'A',asof,5,dia).length,1);assert.equal(fn(L,'A',asof,21,dia).length,2);
 assert.ok(fn(L,'A',asof,21,dia).every(c=>c.n===1));
});
test('fondo: heatmap drawn from original storage at 320px, off hides it',async()=>{
 const {cargar,cartera}=require('./app-simulada.cjs'),X=require('../rec-fondos.js');
 const d=i=>{let t=Date.parse('2026-12-07');while(i>0){t+=864e5;if(![0,6].includes(new Date(t).getUTCDay()))i--}return new Date(t).toISOString().slice(0,10)};
 const vl={};for(let i=0;i<15;i++)vl[d(i)]=Array(4).fill(10+(i%2)*.05);
 const a=await cargar({datos:cartera({vl}),hoy:d(15)+'T09:00:00Z'}),original=a.g.localStorage.getItem(X.KEY),datos=JSON.stringify(a.datos());
 a.$('fChart').clientWidth=320;a.$('fChart').clientHeight=240;
 a.t("FX=fondoInfo('s70','0');pintaRec(FX);drawFondo()");
 assert.match(a.$('fChart').innerHTML,/fRecHeatCell/);assert.doesNotMatch(a.$('fChart').innerHTML,/NaN/);
 await a.$('fRecSwitch').click();assert.doesNotMatch(a.$('fChart').innerHTML,/fRecHeatCell/);
 assert.equal(a.g.localStorage.getItem(X.KEY),original);assert.equal(JSON.stringify(a.datos()),datos);
});
