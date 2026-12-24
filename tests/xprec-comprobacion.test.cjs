// XP-REC: festivos, domingos, comprobación de lo previsto y lectura del registro. Series inventadas.
const {test}=require('node:test'),assert=require('node:assert/strict');
const {cargar}=require('./app-simulada.cjs');
const cal=require('../calendario-orden.js'),m=require('../rec-aportacion.js'),F=require('../rec-fondos.js');
const W='IE000ZYRH0Q7';
const caja=()=>{const c=new Map();return {getItem:k=>c.get(k)??null,setItem:(k,v)=>c.set(k,v)}};
const sesiones=(desde,n)=>{const S=[];for(let t=Date.parse(desde);S.length<n;t+=864e5){const f=new Date(t).toISOString().slice(0,10);if(cal.sesion(f))S.push(f)}return S};
const hasta=(f,n)=>{const S=[];for(let t=Date.parse(f);S.length<n;t-=864e5){const d=new Date(t).toISOString().slice(0,10);if(cal.sesion(d))S.unshift(d)}return S};
const estado=(f,n=14)=>{const points=hasta(f,n).map((d,i)=>({f:d,value:100+i%2*1.5}));return {points,last:points.at(-1),peak:points.at(-1),block:''}};
test('sesiones entre dos fechas: Navidad, Año Nuevo, Semana Santa y fin de semana',()=>{
 for(const [a,b,n] of [['2026-12-24','2026-12-28',1],['2026-12-31','2027-01-04',1],['2027-03-25','2027-03-30',1],['2027-03-25','2027-03-29',0],['2026-12-18','2026-12-20',0],['2026-12-18','2026-12-21',1],['2026-12-18','2026-12-22',2]])assert.equal(cal.sesionesEntre(a,b),n,a+' a '+b);
});
test('mínimos D1: tras un festivo o en domingo se guarda la previsión; un cierre viejo sigue fuera',async()=>{
 const a=await cargar({});await a.carga('XP-REC visual experimental');const v=a.g.XpRecVisual;
 for(const [f,hoy,n] of [['2026-12-24','2026-12-28',1],['2027-03-25','2027-03-30',1],['2026-12-18','2026-12-20',1],['2026-12-18','2026-12-22',0]]){
  const st=caja(),s=estado(f),L=v.agTrack(s,st,'main',hoy);
  assert.equal(L.length,n,f+' a '+hoy);assert.equal(v.agCells(L,'main',hoy,f).length>0,n>0);
 }
});
test('por fondo: una previsión hecha el martes de Pascua no cuenta como tardía',()=>{
 const S=hasta('2027-03-25',20),c=S.map((f,i)=>({f,value:10+i%2*.05})),sigue=[...c,...sesiones('2027-03-30',30).map(f=>({f,value:10}))];
 for(const [dia,tarde] of [['2027-03-30',0],['2027-04-01',1]]){
  const st=caja();F.registrar(st,[F.estimar(W,c,9.9)],dia+'T10:00:00Z');const e=F.evaluar(F.leer(st),W,sigue);
  assert.equal(e.tardias,tarde,dia);assert.equal(e.cumplidas,1-tarde,dia);
 }
});
test('28 ±2: Bayes se guarda al emitir y los dos se comparan con el cierre real',()=>{
 const st=caja(),S=hasta('2026-12-23',14),p=S.map((f,i)=>({f,value:10+i%2*.05}));
 const {rows,score}=m.record(st,W,p,'2026-12-23');assert.equal(score.n,0);
 const r=rows[0],vista=m.bayes(r,p,r.bands.map(b=>b.f),null);
 assert.deepEqual(r.bayes.map(b=>b.f),['2026-12-28','2026-12-29','2026-12-30']);
 r.bayes.forEach((b,i)=>{for(const k of ['lo','hi','mid'])assert.ok(Math.abs(b[k]-vista.bands[i][k])<1e-7)});
 const s=m.evaluate(rows,[...p,{f:'2026-12-28',value:p.at(-1).value},{f:'2026-12-29',value:20}]);
 assert.deepEqual(s,{n:2,original:1,months:1,pairs:2,pairOriginal:1,pairBayes:1});
 const {bayes,...vieja}=r;assert.deepEqual(m.evaluate([vieja],[{f:'2026-12-28',value:p.at(-1).value}]),{n:1,original:1,months:1,pairs:0,pairOriginal:0,pairBayes:0},'las guardadas antes no tienen Bayes');
 const L=JSON.parse(st.getItem(m.KEY));L[0].bayes[0].hi++;st.setItem(m.KEY,JSON.stringify(L));assert.equal(m.read(st),null,'cambiar Bayes rompe la huella');
});
test('28 ±2: el panel enseña los aciertos solo cuando hay cierres que comprobar',()=>{
 const st=caja(),p=hasta('2026-12-23',14).map((f,i)=>({f,value:10+i%2*.05})),svg={clientWidth:320,clientHeight:240,setAttribute(){}},panel={querySelectorAll:()=>[{},{}]};
 m.render(svg,panel,m.record(st,W,p,'2026-12-23'),p,true);assert.doesNotMatch(panel.innerHTML,/data-xp28-score/);
 const q=[...p,{f:'2026-12-24',value:10.02},{f:'2026-12-28',value:10.03}];
 m.render(svg,panel,m.record(st,W,q,'2026-12-28'),q,true);assert.match(panel.innerHTML,/data-xp28-score/);assert.match(panel.innerHTML,/1 cierre previsto en 1 mes/);assert.doesNotMatch(panel.innerHTML,/NaN|undefined/);
});
test('lectura rápida: una alteración se detecta aunque el registro bueno ya se hubiera comprobado',()=>{
 const st=caja(),c=hasta('2026-12-23',20).map((f,i)=>({f,value:10+i%2*.05}));
 F.registrar(st,[F.estimar(W,c,9.9)],'2026-12-23T20:00:00Z');m.record(st,W,c,'2026-12-23');
 for(const [M,leer,cambia] of [[F,F.leer,r=>r.vl=1],[m,m.read,r=>r.bands[0].lo=1]]){
  const bueno=st.getItem(M.KEY);assert.equal(leer(st).length,1);const L=leer(st);cambia(L[0]);assert.equal(leer(st).length,1,'lo leído es una copia');
  st.setItem(M.KEY,JSON.stringify(L));assert.equal(leer(st),null);assert.equal(leer(st),null);st.setItem(M.KEY,bueno);assert.equal(leer(st).length,1);
 }
});
