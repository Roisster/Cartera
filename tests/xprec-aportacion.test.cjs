const {test}=require('node:test'),assert=require('node:assert/strict');
const m=require('../rec-aportacion.js'),{cargar,cartera}=require('./app-simulada.cjs');
const dec=d=>'2026-12-'+String(d).padStart(2,'0');
const p=[4,7,8,9,10,11,14,15,16,17,18,21,22,23].map((d,i)=>({f:dec(d),value:10+.05*(i%2)}));
function storage(){const map=new Map();return {getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v)}}
const dates=[26,27,28,29,30].map(d=>'2026-10-'+d);
const demo=[[983,1031],[976,1018],[972,1008],[968,1001],[978,1007],[987,1012],[994,1015]].map(([a,b],k)=>({
 origin:'2026-10-'+(18+k),bands:dates.map((f,i)=>({f,lo:(a-2*i-+(k===0&&i>0))/10,hi:(b+2*i-+(k===0&&i>0))/10}))
}));
test('28 ±2 · solo sesiones futuras, fin de semana, febrero y nuevo año',()=>{
 assert.deepEqual(m.windowDates(dec(23)),[28,29,30].map(dec));
 assert.deepEqual(m.windowDates(dec(28)),[29,30].map(dec));
 assert.deepEqual(m.windowDates(dec(30)),['2027-01-26','2027-01-27','2027-01-28','2027-01-29']);
 assert.deepEqual(m.windowDates('2027-02-24'),['2027-02-26']);
 assert.ok(!m.windowDates('2027-03-23').includes('2027-03-26'));
});
test('28 ±2 · confirmaciones, huecos, cierre futuro, antigüedad y escala por sesión',()=>{
 assert.deepEqual(m.estimate(p.slice(0,12),dec(21)).bands,[]);
 for(const d of [dec(21),dec(28)])assert.deepEqual(m.estimate(p,d).bands,[]);
 assert.deepEqual(m.estimate([...p,{f:'2027-01-22',value:10}],'2027-01-22').bands,[]);
 assert.deepEqual(m.estimate([...p,p.at(-1)],dec(23)).bands,[]);
 const {bands,n}=m.estimate(p,dec(23));
 assert.equal(n,13);assert.equal(bands.length,3);assert.equal(m.distance(dec(23),dec(28)),2);
 assert.ok(Math.abs(bands[0].hi-p.at(-1).value*Math.exp(Math.log(10.05/10)*1.2815515655*Math.sqrt(2)))<1e-10);
 assert.ok(bands[2].lo<bands[0].lo&&bands[2].hi>bands[0].hi);
});
test('28 ±2 · una emisión por serie y cierre, sin completar huecos ni reescribir originales',()=>{
 const st=storage();assert.equal(m.record(st,'a',p,dec(23),'bloqueo').rows.length,0);
 const a=m.record(st,'a',p.slice(0,-1),dec(22));assert.equal(a.rows.length,1);
 const first=st.getItem(m.KEY);
 m.record(st,'a',p.slice(0,-2).concat({f:dec(22),value:10.4}),dec(23));assert.equal(st.getItem(m.KEY),first);
 const b=m.record(st,'a',p,dec(23));assert.equal(b.rows.length,2);
 assert.deepEqual(b.rows[0],a.rows[0]);assert.equal(m.record(st,'b',p,dec(23)).rows.length,1);
 assert.equal(m.read(st).length,3);assert.equal(m.record(st,'a',p,dec(30)).rows.length,0);
 const bad=JSON.parse(st.getItem(m.KEY));bad[0].bands[0].hi++;st.setItem(m.KEY,JSON.stringify(bad));
 assert.equal(m.read(st),null);assert.equal(m.record(st,'a',p,dec(23)).rows.length,0);assert.deepEqual(JSON.parse(st.getItem(m.KEY)),bad);
});
test('28 ±2 · reproducción de la muestra aprobada en sus siete pasos',()=>{
 const clone=JSON.stringify(demo);
 for(let n=1;n<=7;n++){
  const layers=m.cells(demo.slice(0,n),dates),box=m.hottest(layers);
  if(n===1){assert.equal(box,null);continue}
  assert.equal(box.n,n);
  if(n===3)assert.deepEqual([box.first,box.last,box.lo,box.hi],[dates[0],dates[4],98.3,100.8]);
  if(n===7)assert.deepEqual([box.first,box.last,box.lo,box.hi],[dates[2],dates[4],99,100.5]);
  for(const r of demo.slice(0,n))for(const b of r.bands)if(b.f>=box.first&&b.f<=box.last)assert.ok(b.lo<=box.lo&&b.hi>=box.hi);
  assert.ok(m.alpha(n)>m.alpha(n-1));
 }
 assert.equal(JSON.stringify(demo),clone);
});
test('28 ±2 · máximo parcial sin unir huecos de precio ni días sin sesión',()=>{
 const d=[dec(24),dec(28)],rows=[[0,2],[1,2],[4,6],[4,7],[8,9]].map(([lo,hi])=>({bands:d.map(f=>({f,lo,hi}))}));
 const box=m.hottest(m.cells(rows,d));
 assert.deepEqual([box.first,box.last,box.lo,box.hi,box.n],[d[0],d[0],4,6,2]);
 assert.equal(m.hottest(m.cells([rows[0],rows[2]],d)),null);
 assert.equal(m.hottest(m.cells([{bands:[rows[0].bands[0]]},{bands:[rows[1].bands[1]]}],d)),null);
 assert.equal(m.classic([{n:1,lo:1,hi:2}],()=>40,x=>100-x,0,100,10),'');
 assert.match(m.classic(m.cells(rows,d),()=>40,x=>100-x,0,100,10),/data-xp-hot/);
});
test('28 ±2 · navegación en móvil, un marco, sin contornos de capa ni cono',()=>{
 const btn=[{},{}],panel={querySelectorAll:()=>btn},svg={clientWidth:320,clientHeight:240,setAttribute(){}};
 const visible=demo.map((r,i)=>({f:r.origin,value:100+i/10}));
 m.render(svg,panel,{rows:demo,dates},visible,true);
 for(let n=7;n>=1;n--){
  assert.equal((svg.innerHTML.match(/data-xp-hot/g)||[]).length,+(n>1));
  assert.doesNotMatch(svg.innerHTML,/NaN|undefined|<polygon|data-xp28-cell[^>]*stroke/);
  assert.ok(panel.innerHTML.includes(n+' / 7'));
  if(n>1)btn[0].onclick();
 }
 btn[1].onclick();assert.ok(panel.innerHTML.includes('2 / 7'));
});
test('28 ±2 · Inicio, Núcleo y los cuatro fondos a 320 px, sin alterar los registros anteriores',async()=>{
 const vl=Object.fromEntries(p.map(o=>[o.f,Array(4).fill(o.value)]));
 const a=await cargar({datos:cartera({vl}),hoy:dec(23)+'T09:00:00Z'});await a.carga('XP-REC visual experimental');
 const arr=[['home28','home114Graph'],['core28','gTot95'],['fund28','fChart']];
 for(const [,svg] of arr)Object.assign(a.$(svg),{clientWidth:320,clientHeight:240});
 a.t("COREHEAT=true;homeRecVisual=true;FX=fondoInfo('s70','0');pintaRec(FX);registraHeatAgregado();drawHome114();drawTot95();drawFondo()");
 const st=a.g.localStorage,keys=['motorPatrimonial.personal.R89','xp.rec.visual.forecasts.v1',a.g.XpRecFondos.KEY,a.g.XpRecVisual.AGKEY,m.KEY];
 const snap=()=>keys.map(k=>st.getItem(k)),before=snap();
 for(const [id,svg] of arr){
  await a.$(id+'New').click();
  assert.equal(a.$(id+'Info').hidden,false);assert.match(a.$(id+'Info').innerHTML,/Primera banda/);
  assert.match(a.$(svg).innerHTML,/data-xp28-cell/);assert.doesNotMatch(a.$(svg).innerHTML,/NaN|data-xp-hot|undefined/);
  if(id==='fund28')for(let i=1;i<4;i++){
   a.t("FX=fondoInfo('s70','"+i+"');pintaRec(FX);drawFondo()");assert.match(a.$(svg).innerHTML,/data-xp28-cell/);
  }
  await a.$(id+'Old').click();assert.equal(a.$(id+'Info').hidden,true);assert.doesNotMatch(a.$(svg).innerHTML,/data-xp28-cell/);
 }
 assert.equal(m.read(st).length,6);assert.deepEqual(snap(),before);
 a.$('home114Graph').querySelector=()=>a.$('mockHit');
 a.$('tot95T').querySelector=()=>a.$('mockAnt');
 a.t('COREHEAT=false;homeRecVisual=false;FRecOn=false;drawHome114();drawTot95();drawFondo()');
 for(const [id] of arr)assert.ok(a.$(id+'Tabs').hidden&&a.$(id+'Info').hidden);
});
test('28 ±2 · segundo cierre simulado y recarga en la misma serie',async()=>{
 const load=async(end,day)=>{
  const vl=Object.fromEntries(p.slice(0,end).map(o=>[o.f,Array(4).fill(o.value)]));
  const a=await cargar({datos:cartera({vl}),hoy:dec(day)+'T12:00:00Z'});await a.carga('XP-REC visual experimental');
  return a;
 };
 const first=await load(13,22);
 first.t('registraHeatAgregado()');
 const stored=first.g.localStorage.getItem(m.KEY);
 assert.equal(JSON.parse(stored).length,6);
 const a=await load(14,23);
 a.g.localStorage.setItem(m.KEY,stored);
 a.t("registraRec();registraHeatAgregado();COREHEAT=true;homeRecVisual=true;FX=fondoInfo('s70','0');pintaRec(FX)");
 const arr=[['home28','home114Graph'],['core28','gTot95'],['fund28','fChart']];
 for(const [,svg] of arr)Object.assign(a.$(svg),{clientWidth:320,clientHeight:240});
 a.t('drawHome114();drawTot95();drawFondo()');
 for(const [id,svg] of arr){
  await a.$(id+'New').click();
  assert.match(a.$(id+'Info').innerHTML,/2 de 2/);
  assert.equal((a.$(svg).innerHTML.match(/data-xp-hot/g)||[]).length,1);
 }
 const rows=m.read(a.g.localStorage);assert.equal(rows.length,12);assert.deepEqual(rows.slice(0,6),JSON.parse(stored));
});
test('Bayes mensual · series, anchura fija, huecos, original inmutable y selector',()=>{
 for(const scope of ['main|abc','nucleo|abc','IE000ZYRH0Q7','IE000QAZP7L2','IE00B42W4L06','IE00B18GC888']){
  const st=storage();
  m.record(st,scope,p.slice(0,13),dec(22));
  const data=m.record(st,scope,p,dec(23)),snap=st.getItem(m.KEY),last=data.rows.at(-1);
  const hot=m.hottest(m.cells(data.rows,data.dates)),b=m.bayes(last,p,data.dates,hot);
  assert.equal(b.bands.length,3); assert.ok(b.bands.every(o=>o.lo<o.mid&&o.mid<o.hi));
  assert.ok(Math.abs((b.box.hi-b.box.lo)-(hot.hi-hot.lo))<1e-10);
  assert.equal(b.box.first,hot.first);assert.equal(b.box.last,hot.last);
  assert.equal(m.bayes(last,p.filter((_,i)=>i!==10),data.dates,hot),null);
  const nav=[{},{}],tabs=[{},{}],panel={querySelectorAll:s=>s.includes('steps')?nav:tabs};
  const svg={clientWidth:320,clientHeight:240,setAttribute(){}};
  m.render(svg,panel,data,p,true);
  assert.match(panel.innerHTML,/Recuadro Bayes/);assert.match(svg.innerHTML,/data-bayes-band/);
  tabs[1].onclick();assert.doesNotMatch(svg.innerHTML,/data-bayes-band/);
  tabs[0].onclick();nav[0].onclick();assert.match(panel.innerHTML,/Histórico original/);
  nav[1].onclick();assert.match(panel.innerHTML,/Recuadro Bayes/);
  assert.equal(st.getItem(m.KEY),snap);
 }
});
