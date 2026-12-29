const test=require('node:test'),assert=require('node:assert/strict'),{cargar,cartera}=require('./app-simulada.cjs');
const fs=require('node:fs');
test('XP-NEURAL: pestaña Neural usa la red, grafica desde 7/12 y no toca los registros oficiales',async()=>{
 const days=Array.from({length:150},(_,i)=>new Date(Date.UTC(2026,7,i+1)).toISOString().slice(0,10)).filter(d=>d<'2026-12-29'&&![0,6].includes(new Date(d).getUTCDay()));
 const vl=Object.fromEntries(days.map((day,i)=>[day,[10,20,400,98].map((v,j)=>v*Math.exp(.0003*i+.005*Math.sin(i+j)))]));
 const a=await cargar({datos:cartera({vl}),hoy:'2026-12-29T17:00:00Z'});await a.completa();
 const original=JSON.stringify(a.datos());
 a.t('renderNeuralPage()');const node=a.$('xpNeuralPage');
 assert.match(node.innerHTML,/XP-NEURAL/);assert.match(node.innerHTML,/Cerebro/);assert.match(node.innerHTML,/VL previsto frente al real/);assert.match(node.innerHTML,/Desde 07\/12\/2026/);assert.match(node.innerHTML,/Aprendizaje diario · v0/);
 const ledger=JSON.parse(a.g.localStorage.getItem('xpneural01.forecasts.v1'));assert.equal(Object.keys(ledger).length,4);
 a.t('renderNeuralPage()');assert.deepEqual(JSON.parse(a.g.localStorage.getItem('xpneural01.forecasts.v1')),ledger);assert.equal(JSON.stringify(a.datos()),original);
 assert.equal(a.g.XPNeuralModel.name,'XP-NEURAL-TFT-01');
 const html=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
 assert.match(html,/<section id="neural" aria-label="XP-NEURAL">\s*<div id="xpNeuralPage"/);
 assert.equal((html.match(/id="xpNeuralPage"/g)||[]).length,1);assert.match(html,/<a href="#neural"/);
 assert.doesNotMatch(a.$('test94T').innerHTML,/xpNeuralPage/);assert.match(html,/renderTest94\(\);renderTot95\(\).*renderNeuralPage\(\)/);
});
