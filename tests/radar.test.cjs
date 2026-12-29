const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),radar=require('../xp-radar.js'),source=require('../radar-seed.json');
const now=new Date('2026-12-29T13:22:00Z');
const clone=()=>structuredClone(source);
test('RADAR: informe real, productos válidos, 0 recomendados, N/D sin datos',()=>{
 const d=radar.validate(clone(),now),h=radar.html(d,'online',now);
 assert.equal(d.topics.length,3);assert.equal(d.topics.flatMap(x=>x.funds).length,3);
 assert.match(h,/LU2286300988/);assert.match(h,/IE00BYSJTY39/);assert.match(h,/LU2146190835/);
 assert.equal((h.match(/En estudio/g)||[]).length,3);assert.match(h,/<strong>0<\/strong><span>Validados/);assert.equal((h.match(/N\/D/g)||[]).length,9);
 assert.match(h,/Extra vs World <b>\+2,04 %/);assert.doesNotMatch(h,/Criterios de validación|radar-method/);assert.match(h,/Cuarentena/);assert.match(h,/Satélite/);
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
 assert.match(code,/credentials:'omit'/);assert.match(html,/id="xp-radar"/);assert.match(html,/<section id="shadow"[^>]*>\s*<div class="mpSectionHead"/);assert.match(html,/<section id="radar" aria-label="RADAR">\s*<div id="xp-radar"/);assert.match(html,/<a href="#radar" aria-label="RADAR"/);assert(!html.includes('id="radar-template"'));assert.match(sw,/xp-radar\.js\?v=4/);
});
test('RADAR: actual browser bootstrap and network-failure fallback without portfolio access',async()=>{
 const vm=require('node:vm'),listeners={},elements={'radar-content':{},'radar-status':{},'radar-update':{addEventListener:(k,fn)=>listeners['button']=fn}};
 const doc={hidden:false,getElementById:id=>elements[id],addEventListener:(k,fn)=>listeners[k]=fn};
 let calls=[],fail=false;
 const fetch=async (u,o)=>{calls.push({u,o});if(fail&&u.startsWith('https:'))throw Error('offline');return{ok:true,text:async()=>JSON.stringify(source)}};
 const clock=class extends Date{constructor(...a){super(...(a.length?a:['2026-12-29T13:22:00Z']))}static now(){return +now}};
 const win={document:doc,location:{hash:'#radar'},addEventListener:(k,fn)=>listeners[k]=fn};
 vm.runInNewContext(fs.readFileSync(require.resolve('../xp-radar.js'),'utf8'),{window:win,Date:clock,URL,AbortController,fetch,setTimeout,clearTimeout});
 listeners.DOMContentLoaded();await new Promise(r=>setImmediate(r));assert.equal(elements['radar-status'].textContent,'Informe consultado');assert.match(elements['radar-content'].innerHTML,/Ciberataques/);
 assert.equal(calls[0].o.credentials,'omit');assert.match(calls[0].u,/xp-series-radar\/radar.json/);
 fail=true;await listeners.button();await new Promise(r=>setImmediate(r));assert.equal(elements['radar-status'].textContent,'Sin informe nuevo');assert.match(elements['radar-content'].innerHTML,/Ciberataques/);assert.match(calls.at(-1).u,/radar-seed.json/);
});

test('Los números sin evidencia no autorizan la promoción de un candidato',()=>{const f=clone().topics[0].funds[0];f.valuation=10;f.overlap=1;f.netExcess=100;assert.equal(radar.gates(f).filter(Boolean).length,2);});
