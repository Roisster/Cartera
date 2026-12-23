// XP-UI-01: fixtures synthetic only, no private portfolio data.
const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs');
const {cargar,cartera}=require('./app-simulada.cjs'),S=require('../escenarios.js'),Q=require('../cuarentena.js');
const date='2026-12-23T09:00:00Z',creado=Date.parse('2026-12-22T09:00:00Z');
const vl={'2026-12-07':[10,10,10,10],'2026-12-18':[10,10,10,10],'2026-12-21':[11,10,10,10],'2026-12-22':[11,10,10,10],'2027-01-29':[12,11,11,10]};
const plan=(hechos={},mov={})=>({'2027-01':{mes:'2027-01',fecha:'2026-12-18',valores:[1000,1000,1000,1000],partInicio:[100,100,100,100],aportacion:2000,ipca:100,sinTraspasos:true,creado,hechos,mov}});
const close=(a,b)=>assert.ok(Math.abs(a-b)<1e-8,`${a} != ${b}`);
const view=a=>JSON.parse(a.t('JSON.stringify(vistaNucleoUI(NOW))'));
const ledger=a=>JSON.parse(a.t('JSON.stringify(NOW)'));
const app=(meses={},hoy=date)=>cargar({datos:cartera({vl,meses}),hoy});
const render=a=>a.t("SEL='s70';renderCartera();renderExtra();0");
const scenario=x=>({origin:'2026-12-18',created:'2026-12-21',prices:[10,10,10,10],units:[100,100,100,100],isin:Array.from(x.isin),ter:Array.from(x.ter),points:[{d:'2026-12-18',q:[1,1,1,1,1]},{d:'2027-01-29',q:[.8,.9,1,1.1,1.2]},{d:'2027-02-26',q:[.8,.9,1,1.1,1.2]}]});
test('reparto solo en fondos; órdenes fuera del patrimonio sin alterar motor ni diario',async()=>{
 const a=await app(plan()),n=ledger(a),v=view(a),before=a.datos();
 close(v.valor,4100);close(v.pesos[0],1100/4100);close(v.pesos.reduce((s,x)=>s+x,0),1);
 close(n.W,4100);close(n.inv,4000);close(n.pnl,100);
 close(v.ap,2000);close(n.B,4000);
 render(a);assert.deepEqual(a.datos(),before);assert.deepEqual(ledger(a),n);
 assert.match(a.$('repo').innerHTML,/26,83 %/);assert.doesNotMatch(a.$('repo').innerHTML,/18,03 %/);assert.doesNotMatch(a.$('repo').innerHTML,/Reparto previsto/);assert.match(a.$('sTab').tFoot.innerHTML,/Solo fondos/);
 assert.doesNotMatch(a.$('sTab').tFoot.innerHTML,/Total incl. órdenes/);
 assert.doesNotMatch(a.$('sRes').innerHTML,/incl. órdenes/);
});
test('sin órdenes, enviadas, una ejecución y todas; no duplica compras ni coste',async()=>{
 const first=await app(),p=await app(plan()),lines=JSON.parse(p.t('JSON.stringify(RR.at(-1).lines.filter(l=>!l.rechazado))'));
 assert.ok(lines.length>1);close(view(first).ap,0);
 let H={},M={};for(const l of lines)H[l.id]='E:2026-12-22';
 const sent=await app(plan(H,M));close(ledger(sent).tran,2000);close(ledger(sent).W,4100);close(ledger(sent).B,4000);
 const effective=l=>[{i:l.a,s:1,f:'2026-12-22',eur:l.importe,u:l.importe/vl['2026-12-22'][l.a],ts:creado+1000}];
 H={...H,[lines[0].id]:'L:2026-12-22'};M={[lines[0].id]:effective(lines[0])};
 const partial=await app(plan(H,M));close(ledger(partial).inv,4000+lines[0].importe);close(ledger(partial).tran,2000-lines[0].importe);close(ledger(partial).pnl,100);close(ledger(partial).W,4100+lines[0].importe);close(ledger(partial).B,4000+lines[0].importe);
 for(const l of lines){H[l.id]='L:2026-12-22';M[l.id]=effective(l)}
 const done=await app(plan(H,M));close(ledger(done).inv,6000);close(ledger(done).tran,0);close(ledger(done).pnl,100);close(view(done).ap,0);
 close(ledger(done).W,6100);close(ledger(done).B,6000);
});
test('CPPI: umbrales y dominio de escala idénticos; base inválida N/D',async()=>{
 const a=await app();
 for(const [d,level,pos] of [[-.7,'bad',0],[-.35,'bad',35],[-.349,'wa',35.1],[-.30,'wa',40],[-.299,'ok',40.1],[0,'ok',70],[.3,'ok',100],[.8,'ok',100]]){
  const v=JSON.parse(a.t(`JSON.stringify(vistaCPPI({W:100,B:100,def:${d}}))`));assert.equal(v.nivel,level);close(v.pos,pos);
 }
 assert.equal(a.t('vistaCPPI({W:100,B:0,def:0}).valido'),false);
 assert.equal(a.t('vistaNucleoUI({...NOW,v:[0,0,0,0]}).pesos.every(x=>x===null)'),true);
 const html=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
 assert.match(html,/left:0;width:35%;background:var\(--badBg\)/);assert.match(html,/left:35%;width:5%;background:var\(--amberBg\)/);assert.match(html,/left:40%;right:0;background:var\(--okBg\)/);
});
test('plan posterior con fecha económica anterior no invalida ancla; bloqueo de emisión nueva se conserva',async()=>{
 const a=await app(plan()),x=a.t('scenarioSnapshot112()'),doc=scenario(x),copy=JSON.stringify(doc),t=S.track(doc,x,Q.nucleoSeries);
 assert.equal(x.ready,false);assert.equal(t.anchorValid,true);assert.equal(t.state,'waiting');assert.equal(t.first,'2027-01-29');assert.equal(t.last.date,'2026-12-21');close(t.last.value,1.025);
 assert.equal(a.t("scenarioPlan112('2026-12-18')"),0);assert.equal(a.t("scenarioPlan112('2026-12-22')"),1);assert.equal(JSON.stringify(doc),copy);
 const on=await app(plan(),'2027-01-29T18:00:00Z'),blocked=S.track(doc,on.t('scenarioSnapshot112()'),Q.nucleoSeries);assert.equal(blocked.rows[0].zone,'N/D');
});
test('ancla corregida, VL ausentes, órdenes no conciliadas y ejecución retroactiva no se ocultan',async()=>{
 const a=await app(plan()),x=a.t('scenarioSnapshot112()'),doc=scenario(x);
 const both=x.confirmedQuotes.map(z=>z.fecha===doc.origin?{...z,vl:[10.01,10,10,10]}:z);
 assert.match(S.track(doc,{...x,confirmedQuotes:both},Q.nucleoSeries).reason,/corrigieron los VL/);
 assert.match(S.track(doc,{...x,confirmedQuotes:x.confirmedQuotes.filter(z=>z.fecha!==doc.origin)},Q.nucleoSeries).reason,/Faltan los cuatro VL/);
 assert.match(S.track(doc,{...x,units:()=>[101,100,100,100]},Q.nucleoSeries).reason,/corrigieron las participaciones/);
 assert.match(S.track(doc,{...x,quotes:x.quotes.filter(z=>z.fecha!==doc.origin)},Q.nucleoSeries).reason,/sin conciliación/);
 const l=JSON.parse(a.t('JSON.stringify(RR.at(-1).lines.find(l=>!l.rechazado))'));
 const retro=await app(plan({[l.id]:'L:2026-12-18'},{[l.id]:[{i:l.a,s:1,f:'2026-12-18',eur:l.importe,u:l.importe/10,ts:creado+1000}]}));
 assert.equal(retro.t("scenarioPlan112('2026-12-18')"),-1);
 assert.match(S.track(doc,retro.t('scenarioSnapshot112()'),Q.nucleoSeries).reason,/Faltan participaciones conciliadas/);
});
test('primer cierre mensual verificado clasifica sin flujos y no modifica proyección',async()=>{
 const p=await app(plan()),lines=JSON.parse(p.t('JSON.stringify(RR.at(-1).lines.filter(l=>!l.rechazado))'));
 const H={},M={};for(const l of lines){H[l.id]='L:2026-12-22';M[l.id]=[{i:l.a,s:1,f:'2026-12-22',eur:l.importe,u:l.importe/vl['2026-12-22'][l.a],ts:creado+1000}]}
 const a=await app(plan(H,M),'2027-01-29T18:00:00Z'),x=a.t('scenarioSnapshot112()'),doc=scenario(x),saved=JSON.stringify(doc),t=S.track(doc,x,Q.nucleoSeries);
 assert.equal(t.anchorValid,true);assert.equal(t.rows[0].d,'2027-01-29');assert.notEqual(t.rows[0].zone,'N/D');assert.ok(t.rows[0].v>1&&t.rows[0].v<1.2);
 assert.equal(JSON.stringify(doc),saved);
});
test('La orden solo afecta a los saldos y series a partir de su ejecución',async()=>{
 const p=await app(plan()),l=JSON.parse(p.t('JSON.stringify(RR.at(-1).lines.find(l=>!l.rechazado))'));
 const h={[l.id]:'E:2026-12-22'},sent=await app(plan(h));
 const snap=a=>JSON.parse(a.t('JSON.stringify([NOW.W,NOW.inv,NOW.B,NOW.pnl,serieEuros(),serieSha(),homeSeries142(false),coreProjection95().total,lectura81().positions])'));
 assert.deepEqual(snap(p),snap(sent));
 const booked=await app(plan({[l.id]:'L:2026-12-22'},{[l.id]:[{i:l.a,s:1,f:'2026-12-22',eur:l.importe,u:l.importe/vl['2026-12-22'][l.a],ts:creado+1000}]}));
 for(const serie of ['serieEuros()','serieSha()','homeSeries142(false)']){
  const antes=a=>a.t('JSON.stringify('+serie+'.filter(x=>x.f<"2026-12-22"))');
  assert.equal(antes(booked),antes(sent),serie);
 }
 close(booked.t('serieEuros().at(-1).W'),4100+l.importe);
 close(booked.t('serieEuros().at(-1).B'),4000+l.importe);
 close(booked.t('coreProjection95().total'),4100+l.importe);
 close(booked.t('homeSeries142(false).at(-1).W'),4100+l.importe);
 assert.equal(sent.t('lectura81().positions.some(p=>["pending","inTransit"].includes(p.id))'),false);
});
