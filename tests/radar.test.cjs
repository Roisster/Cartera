const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),radar=require('../xp-radar.js'),source=require('../radar-seed.json');
const now=new Date('2026-12-29T13:56:00Z');
const clone=()=>structuredClone(source);
test('RADAR: informe real, productos válidos, 0 recomendados, N/D sin datos',()=>{
 const d=radar.validate(clone(),now),h=radar.html(d,'online',now);
 assert.equal(d.topics.length,3);assert.equal(d.topics.flatMap(x=>x.funds).length,3);
 assert.match(h,/LU2286300988/);assert.match(h,/IE00BYSJTY39/);assert.match(h,/LU2146190835/);
 assert.equal((h.match(/En estudio/g)||[]).length,1);assert.equal((h.match(/Buscar alternativa/g)||[]).length,2);assert.match(h,/<strong>0<\/strong><span>A revisar/);assert.equal((h.match(/N\/D/g)||[]).length,9);
 assert.match(h,/Extra vs World <b>\+2,04 pp/);assert.doesNotMatch(h,/Criterios de validación|radar-method/);assert.match(h,/<span>Sombra<\/span>/);assert.doesNotMatch(h,/Cuarentena/);assert.match(h,/Satélite/);
});
test('RADAR: datos futuros, fuentes duplicadas, URL peligrosa, traspaso de dinero, ISIN inválido y rentabilidad falsa rechazados',()=>{
 const bad=[
 d=>d.generated='2027-01-01T00:00:00Z', d=>d.topics[0].evidence[0].date='2027-01-01',d=>d.topics[0].evidence[1].url=d.topics[0].evidence[0].url,
 d=>d.topics[0].funds[0].isin='IE00BYSJTY38',d=>d.topics[0].funds[0].doc='javascript:alert(1)',d=>d.topics[0].funds[0].ter=-1,
 d=>d.topics[0].funds[0].gate='buy',d=>d.topics[0].funds[0].overlap=101,d=>d.topics[0].funds[0].netExcess='100 %'
 ];
 for(const change of bad){const d=clone();change(d);assert.throws(()=>radar.validate(d,now))}
});
test('RADAR: HTML seguro, informe antiguo visible, no simulación con datos ausentes',()=>{
 const d=clone();d.topics[0].title='<script>evil()</script>';radar.validate(d,now);const h=radar.html(d,'snapshot',new Date('2027-01-02'));
 assert(!h.includes('<script>'));assert.match(h,/&lt;script&gt;/);assert.match(h,/Informe antiguo/);
 assert.equal(radar.gates(d.topics[0].funds[0]).filter(Boolean).length,2);
});
test('RADAR: no escribe registros ni expone cartera, precarga y archivo separados',()=>{
 const code=fs.readFileSync(require.resolve('../xp-radar.js'),'utf8'),sw=fs.readFileSync(require.resolve('../sw.js'),'utf8'),html=fs.readFileSync(require.resolve('../index.html'),'utf8');
 assert(!/localStorage|indexedDB|S70\.calcular|XpPlan|\.post\(/.test(code));
 assert.match(code,/credentials:'omit'/);assert.match(html,/id="xp-radar"/);assert.match(html,/<section id="shadow"[^>]*>\s*<div class="mpSectionHead"/);assert.match(html,/<section id="radar" aria-label="RADAR">\s*<div id="xp-radar"/);assert.match(html,/<a href="#radar" aria-label="RADAR"/);assert(!html.includes('id="radar-template"'));assert.match(sw,/xp-radar\.js\?v=6/);
});
test('RADAR: actual browser bootstrap and network-failure fallback without portfolio access',async()=>{
 const vm=require('node:vm'),listeners={},elements={'radar-content':{},'radar-status':{},'radar-update':{addEventListener:(k,fn)=>listeners['button']=fn}};
 const doc={hidden:false,getElementById:id=>elements[id],addEventListener:(k,fn)=>listeners[k]=fn};
 let calls=[],fail=false;
 const fetch=async (u,o)=>{calls.push({u,o});if(fail&&u.startsWith('https:'))throw Error('offline');return{ok:true,text:async()=>JSON.stringify(source)}};
 const clock=class extends Date{constructor(...a){super(...(a.length?a:['2026-12-29T13:56:00Z']))}static now(){return +now}};
 const win={document:doc,location:{hash:'#radar'},XPRadarEngine:require('../xp-radar-engine.js'),addEventListener:(k,fn)=>listeners[k]=fn};
 vm.runInNewContext(fs.readFileSync(require.resolve('../xp-radar.js'),'utf8'),{window:win,Date:clock,URL,AbortController,fetch,setTimeout,clearTimeout});
 listeners.DOMContentLoaded();await new Promise(r=>setImmediate(r));assert.equal(elements['radar-status'].textContent,'Informe consultado');assert.match(elements['radar-content'].innerHTML,/Ciberataques/);
 assert.equal(calls[0].o.credentials,'omit');assert.match(calls[0].u,/xp-series-radar\/radar.json/);
 fail=true;await listeners.button();await new Promise(r=>setImmediate(r));assert.equal(elements['radar-status'].textContent,'Sin informe nuevo');assert.match(elements['radar-content'].innerHTML,/Ciberataques/);assert.match(calls.at(-1).u,/radar-seed.json/);
});

test('Los números sin evidencia no autorizan la promoción de un candidato',()=>{const f=clone().topics[0].funds[0];f.valuation=10;f.overlap=1;f.netExcess=100;assert.equal(radar.gates(f).filter(Boolean).length,2);});

test('RADAR: cálculo real de diferenciales, fecha y concentración parcial',()=>{
 const E=require('../xp-radar-engine.js'),d=clone(),now=new Date('2026-12-29T13:56:00Z');
 const rr=E.check(d.topics[0].funds[0],d.registry[0],d.topics[0].signalMeta,now,{usa:50,date:'2026-11-30'});
 assert(Math.abs(rr.delta-.3)<1e-8);assert(Math.abs(rr.impact.to-50.83)<1e-8);assert.equal(rr.ready,false);
 const cyber=E.check(d.topics[1].funds[0],d.registry[1],d.topics[1].signalMeta,now,{usa:50,date:'2026-11-30'});
 assert(Math.abs(cyber.delta+18.65)<1e-8);assert.equal(cyber.impact,null);assert.equal(cyber.label,'Buscar alternativa');
});
test('RADAR: caducidad táctica desde evento, nunca desde refresco',()=>{
 const E=require('../xp-radar-engine.js'),m={type:'tactical',observedAt:'2026-12-27T09:00:00Z',reviewedAt:'2026-12-29T13:55:00Z',expiresAt:'2026-12-30T09:00:00Z'};
 assert(E.validSignal(m,'2026-12-29T13:55:00Z'));assert(!E.validSignal({...m,expiresAt:'2026-12-31T09:00:00Z'},'2026-12-29T13:55:00Z'));
 assert.equal(E.signal(m,new Date('2026-12-30T09:00:00Z')).state,'expired');
});
test('RADAR: simulación de mezcla con aportaciones iguales y datos netos sin reserva 22–24',()=>{
 const E=require('../xp-radar-engine.js'),rows=Array.from({length:24},(_,i)=>({month:new Date(Date.UTC(2020,i,1)).toISOString().slice(0,7),core:0,fund:1,inflation:1,contribution:100}));
 const a=E.mix(rows,.1);assert.equal(a.base,2400);assert(a.value>2400);assert.equal(a.worst,0);assert(E.mix(rows,.15).delta>a.delta);
 assert.equal(E.mix([...rows,{month:'2022-01',core:0,fund:1,inflation:1,contribution:100}],.1),null);
 assert.equal(E.mix(rows.slice(1,11),.1),null);
});
test('RADAR: perfil cuantitativo completo solo propone revisión; evidencia tardía no habilita la vía táctica',()=>{
 const E=require('../xp-radar-engine.js'),data=clone(),e=data.registry[0],f=data.topics[0].funds[0];e.fullPositions=true;
 e.assessment={sealedAt:'2026-12-29T13:54:00Z',valuation:{metric:'PE',historyRatio:.9,sectorRatio:.9,asOf:'2026-11-30',source:e.source},overlap:{scope:'S70-model',method:'issuer-min-full',pct:12,asOf:'2026-11-30',source:e.source},panel:{isin:e.isin,currency:'EUR',coreMethod:'S70-VIX-S10-monthly-reference',netOfFundFees:true,fixedBeforeEvaluation:true,source:e.source,digest:'a'.repeat(64),rows:Array.from({length:24},(_,i)=>({month:new Date(Date.UTC(2025,i,1)).toISOString().slice(0,7),core:0,fund:1,inflation:1,contribution:100}))}};
 // Synthetic positive panel only exercises the gate; never included in the live report.
 e.screenedAt=e.catalogueDate='2027-01-02';e.assessment.sealedAt='2027-01-02T13:54:00Z';e.assessment.valuation.asOf=e.assessment.overlap.asOf='2026-12-31';
 assert(E.validEntry(e,'2027-01-02T14:00:00Z',radar.isin));
 const n=new Date('2027-01-02T14:00:00Z'),struct={type:'structural',observedAt:'2027-01-01T11:00:00Z',reviewedAt:'2027-01-02T13:54:00Z',expiresAt:'2027-01-31T11:00:00Z'};assert(E.check(f,e,struct,n).ready);
 const m={type:'tactical',observedAt:'2027-01-02T11:00:00Z',reviewedAt:'2027-01-02T13:54:00Z',expiresAt:'2027-01-04T11:00:00Z'};
 assert(!E.check(f,e,m,n).ready);
 // Even a pre-sealed passport cannot activate a tactic before the applied NAV is verified.
 e.assessment.sealedAt='2027-01-02T10:00:00Z';assert(!E.check(f,e,m,n).ready);
 e.execution={kind:'applied-vl-confirmed',verifiedAt:'2027-01-02T13:00:00Z',earliestVlAt:'2027-01-05T00:00:00Z',source:e.source};assert(!E.check(f,e,m,n).ready);
 e.execution.earliestVlAt='2027-01-03T20:00:00Z';assert(E.check(f,e,m,n).ready);
 assert(!E.check(f,e,m,new Date('2027-01-05')).ready);
});
