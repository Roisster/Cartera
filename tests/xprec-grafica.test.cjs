// XP-REC: capa visual, no altera cálculos ni registro. Datos ficticios.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {cargar,cartera}=require('./app-simulada.cjs'),X=require('../rec-fondos.js');
function dia(i){let t=Date.parse('2026-12-07');while(i>0){t+=864e5;if(![0,6].includes(new Date(t).getUTCDay()))i--}return new Date(t).toISOString().slice(0,10)}
test('XP-REC: capa del fondo, horizontes, OFF y registro inmutable',async()=>{
 const vl={};for(let i=0;i<15;i++)vl[dia(i)]=Array(4).fill(10+(i%2)*.05);
 const a=await cargar({datos:cartera({vl}),hoy:dia(15)+'T09:00:00Z'});
 const original=a.g.localStorage.getItem(X.KEY),datos=JSON.stringify(a.datos());
 a.$('fChart').clientWidth=320;a.$('fChart').clientHeight=240;
 a.t("FX=fondoInfo('s70','0');pintaRec(FX);drawFondo()");
 assert.equal(a.$('fRecControls').hidden,false);
 for(const h of [5,21,63]){
  await a.$('fRecHorizons').emite('click',{target:{closest:()=>({dataset:{h:String(h)}})}});
  const q=a.t('FRecState.e.horizontes.find(p=>p.h===FRecHorizon)');
  assert.equal(q.h,h);assert.match(a.$('fChart').innerHTML,/fRecBand/);
  assert.ok(a.$('fChart').innerHTML.includes('+'+h+'D'));
  assert.ok(a.$('fRecK').innerHTML.includes(a.t('recV(FRecState.e.horizontes.find(p=>p.h===FRecHorizon).p10)')));
  assert.ok(!a.$('fChart').innerHTML.includes('NaN'));
 }
 await a.$('fRecSwitch').click();
 assert.equal(a.$('fRecK').hidden,true);assert.doesNotMatch(a.$('fChart').innerHTML,/fRecBand/);
 assert.equal(a.$('fRecControls').hidden,false);
 await a.$('fRecSwitch').click();
 assert.match(a.$('fChart').innerHTML,/fRecBand/);
 assert.equal(a.g.localStorage.getItem(X.KEY),original);assert.equal(JSON.stringify(a.datos()),datos);
 assert(X.integro(JSON.parse(original)));
 // Si el origen no coincide o falta horizonte, no se dibuja una estimación antigua.
 a.t("FRecState={...FRecState,e:{...FRecState.e,f:'2000-01-03'}};drawFondo()");
 assert.equal(a.$('fRecControls').hidden,true);assert.doesNotMatch(a.$('fChart').innerHTML,/fRecBand/);
 a.t("pintaRec(FX);FRecState={...FRecState,e:{...FRecState.e,horizontes:[]}};drawFondo()");
 assert.equal(a.$('fRecControls').hidden,true);assert.doesNotMatch(a.$('fChart').innerHTML,/fRecBand/);
});
