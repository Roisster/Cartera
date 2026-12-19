// node --test proyeccion.test.cjs · sin cuentas, red ni datos personales
const t=require('node:test'),a=require('node:assert/strict'),xp=require('./proyeccion.js'),cat=require('./consenso-eur.json');
const date='2026-12-19',copy=x=>JSON.parse(JSON.stringify(x));
const p={cash:0,w:[1,0,0,0],alts:[],fees:0,hold:'prueba',total:100};
const history=Array.from({length:64},(_,i)=>[Math.sin(i)*.08,.04,.05,-.005]);
const near=(x,y)=>a.ok(Math.abs(x-y)<1e-10,x+' vs '+y);
t('medianas EUR, escenarios derivados, trayectoria común y vencimientos',()=>{
 const curve=xp.consensus(cat),s=xp.make(p,cat,date,{},history);
 a.equal(curve[1].source,5);a.equal(curve[3].source,5);near(curve[5].em,7.4);near(curve[10].em,6.4);
 for(const h of [1,3,5,10])near(xp.annual(s,h),h===10?5.15:6.4);
 a.equal(s.points.length,121);a.equal(s.points[120].d,'2036-12-19');
 a.equal(xp.step('2028-02-29',12),'2029-02-28');a.equal(xp.step('2027-01-31',1),'2027-02-28');
 a.deepEqual(s,xp.make(p,cat,date,{},history));
 a.ok(s.points.every(q=>q.hi>=q.lo&&q.lo>0));
});
t('sin USD, fechas posteriores, fuentes duplicadas, cobertura incoherente o tasas imposibles',()=>{
 for(const bad of [c=>c.currency='USD',c=>c.verified='2027-03-11',c=>c.equities[0].asOf='2027-01-01',c=>c.equities.pop(),c=>c.equities[0].world='5',c=>c.equities[0].basis='hedged',c=>c.equities[0].url='http://example.org/',c=>c.equities[0].manager=c.equities[1].manager,c=>c.bonds.high=-5]){
  const b=copy(cat);bad(b);a.throws(()=>xp.validate(b,date));
 }
 a.equal(xp.parseRate('4,2'),4.2);a.equal(xp.parseRate('0'),0);a.equal(xp.parseRate('  '),null);
 for(const x of ['-100','NaN','5 7','21qq','2000'])a.throws(()=>xp.parseRate(x));
});
t('revisión de 6 a 4 sin reescribir lo ya publicado, incluso el mismo día',()=>{
 const rates=x=>({1:x,3:x,5:x,10:x});
 const first=xp.make(p,cat,date,rates(6),history),before=JSON.stringify(first);
 const second=xp.make(p,cat,'2027-12-19',rates(4),history,first);
 near(second.points[12].v,1.06);near(second.points[24].v,1.06*1.04);
 a.deepEqual(second.points.slice(0,13),first.points.slice(0,13));
 const third=xp.make(p,cat,second.date,rates(3),history,second);
 near(third.points[12].v,1.06);a.equal(JSON.stringify(first),before);
 a.throws(()=>xp.make(p,cat,'2026-12-01',{},history,first));
 a.throws(()=>xp.make(p,cat,'2037-01-01',{},history,first));
});
t('efectivo, gastos, préstamo y cambio a bonos al vencimiento',()=>{
 const x={...p,w:[0,0,0,0],cash:1},s=xp.make(x,cat,date,{},history);
 near(s.points[120].hi,1);near(s.points[120].lo,1);
 near(xp.make({...p,fees:1},cat,date,{},history).points[12].v,1.064*.99);
 const y=xp.make({...x,cash:0,alts:[{rate:8,weight:1,end:date}]},cat,date,{},history);
 near(y.points[12].v,1.031);a.throws(()=>xp.make({...x,cash:1.02},cat,date,{},history));
});
t('origen común y revisiones entre dos cierres sin mover ni recortar la línea real',()=>{
 const opening={...p,date:'2026-11-30'},obs={...p,total:68,opening,real:[{d:opening.date,v:100},{d:'2026-12-10',v:68}],allow:true,from:opening.date};
 const first=xp.make(obs,cat,date,{},history);
 a.equal(first.origin,opening.date);a.equal(first.date,date);a.equal(first.base,100);
 for(const h of [1,3,5,10])for(const zoom of [true,false]){
  const {F,real}=xp.timeline(first,obs,h,zoom);a.equal(F[0].d,real[0].d);a.equal(F[0].v,real[0].v);
  a.equal(real[1].v,.68);a.ok(real[1].v<F.find(q=>q.d===real[1].d).lo);
  a.equal(F.at(-1).d,zoom?real[1].d:xp.step(opening.date,12*h));
 }
 const second=xp.make(obs,cat,date,{1:4},history,first);
 for(const d of [opening.date,'2026-12-10',date])for(const k of ['lo','hi','v'])near(xp.level(first,d)[k],xp.level(second,d)[k]);
 a.ok(xp.level(second,'2026-12-22').hi>xp.level(second,'2026-12-22').v);
 a.equal(xp.timeline(second,{...obs,hold:'cambio'},5,true).real.length,0);
 xp.validateEntries([first,second],date);
});
t('seguimiento en el rango visible, cambio de unidad y borrado individual confirmado',()=>{
 const nodes={},data=new Map(),$=id=>nodes[id]??={insertAdjacentHTML(){},querySelectorAll(){return []}};
 const oldStore=global.localStorage,oldConfirm=global.confirm;
 global.localStorage={getItem:k=>data.get(k)??null,setItem:(k,v)=>data.set(k,v),get length(){return data.size},key:i=>[...data.keys()][i]};
 try{
  const d='2026-12-01',portfolio={...p,allow:true,from:d,opening:{...p,date:d},real:[{d,v:100},{d:date,v:60}],total:60};
  let view;
  const ui=xp.init({$,esc:String,fd:d=>d.split('-').reverse().join('/'),fp:String,e2:String,today:()=>date,history,get:()=>portfolio,fallback:cat,redraw:()=>view=ui.show(true)});
  const F=[{f:d,W:100,B:100},{f:date,W:60,B:100}],pts=F.map(q=>({...q,v:q.W-100}));
  for(const pct of [true,false]){
   view=ui.show(pct);
   const v=view.build({F,vl:[1,.6],pts:pct?pts:F.map(x=>({...x,v:x.W})),end:date,range:0});
   a.equal(v.curve[0].f,d);a.equal(v.curve.at(-1).f,date);a.equal(v.curve[0].mid,pct?0:100);
   a.match($('xpTracking').innerHTML,/Por debajo/);
   a.equal(view.build({F,vl:[1,.6],pts:pts.slice(1),end:date,range:0}).curve[0].f,date);
  }
  $('xpPin').onclick();const k=[...data.keys()].find(k=>k.endsWith('desdeInicio'));a.ok(k);
  const remove=()=>$('xpList').onclick({target:{closest:()=>({dataset:{remove:0}})}});
  global.confirm=()=>false;remove();a.equal(JSON.parse(data.get(k)).length,1);
  global.confirm=()=>true;remove();a.equal(JSON.parse(data.get(k)).length,0);
 }finally{if(oldStore===undefined)delete global.localStorage;else global.localStorage=oldStore;if(oldConfirm===undefined)delete global.confirm;else global.confirm=oldConfirm}
});
t('OFF limita los plazos al histórico y amplía la selección al acumular datos',()=>{
 const html=require('node:fs').readFileSync(__dirname+'/index.html','utf8');
 const fn=require('node:vm').runInNewContext(html.slice(html.indexOf('function ranges95('),html.indexOf('function drawTot95('))+';ranges95');
 const options=(first,on=false)=>[...fn([first,'2026-12-15','2026-12-18'].map(f=>({f})),date,on).available];
 a.deepEqual(options('2026-12-04'),['todo','1m','1s']);
 for(const [first,n] of [['2025-12-19',0],['2025-12-18',1],['2023-12-18',3],['2021-12-18',5],['2016-12-18',10]]){
  for(const years of [1,3,5,10])a.equal(options(first).includes(years+'a'),years<=n);
 }
 a.ok(options('2026-12-04',true).includes('10a'));
});
t('extremos teóricos en el tramo posterior a una aportación',()=>{
 const html=require('node:fs').readFileSync(__dirname+'/index.html','utf8');
 const node=()=>({style:{},querySelector:node,querySelectorAll:()=>[],addEventListener(){},setAttribute(){},insertAdjacentHTML(pos,s){this.innerHTML+=s}});
 const draw=require('node:vm').runInNewContext(html.slice(html.indexOf('function base106('),html.indexOf('function drawEvo('))+';draw106',{$:node,fd:String,fp:String,e2:x=>x.toFixed(2),grp:String,segVR:()=>''});
 const F=[100,110,90,100,150,152].map((W,i)=>({W,B:i<4?100:150,f:'2026-12-0'+(i+1)}));
 for(const modo of ['eur','pct']){
  const s=node(),leg=node();draw(s,320,280,F,{F,st:{modo},leg,unified:true});
  a.match(s.innerHTML,/data-teorico="max"/);a.match(s.innerHTML,/data-teorico="min"/);
  a.match(leg.innerHTML,/165.00/);a.match(leg.innerHTML,/135.00/);
 }
});
t('Comparación inclusiva y estimaciones independientes de la posición en la banda',()=>{
 const b={lo:90,hi:110};
 a.deepEqual([89,90,100,110,111].map(v=>xp.verdict(v,b)),['Por debajo','Dentro','Dentro','Dentro','Por encima']);
});
const daily18=(date,actual=100)=>({date,actual,band:{lo:90,mid:100,hi:110}});
const report18=(records,now)=>xp.calendarReport(records,'2026-12-07','2026-12-19',now,'2036-12-07');
const render18=years=>xp.reportHTML(years,String,v=>v.split('-').reverse().join('/'),(_,rows)=>rows.join(''),(d,y,b,v)=>d+' '+v,true);
t('Diciembre parcial se cierra por el último dato y enero sigue visible',()=>{
 const rows=[daily18('2026-12-23',85),daily18('2026-12-31'),daily18('2027-01-04',120)];
 const html=render18(report18(rows,'2027-01-05'));
 a.match(html,/Enero 2027 · en curso/);a.match(html,/04\/01 120/);
 a.match(html,/data-period="2026-12"/);a.match(html,/Cumplida · dentro/);
 a.doesNotMatch(html,/data-period="2026"/);
});
t('Año natural con doce meses se pliega por el cierre de diciembre y es desplegable',()=>{
 const rows=Array.from({length:12},(_,i)=>daily18(new Date(Date.UTC(2027,i+1,0)).toISOString().slice(0,10),i===11?88:100));
 const y=report18(rows,'2028-01-03'),html=render18(y);
 a.equal(y[1].complete,true);a.equal(y[1].close.actual,88);
 a.match(html,/data-period="2027"><summary><b>2027<\/b>.*Fuera · por debajo/);
 a.match(html,/Enero 2028 · en curso/);a.equal((html.match(/data-period="2027-/g)||[]).length,12);
});
t('Fin de semana admite viernes, ausencia de cierre no se convierte en cumplimiento',()=>{
 const y=report18([daily18('2027-01-29'),daily18('2027-02-25')],'2027-03-02');
 a.equal(y[0].months[1].close,null);a.equal(y[0].months[2].close.date,'2027-01-29');
 a.match(render18(y),/Falta cierre/);
});
t('Porcentaje principal sobre lo invertido, independiente del primer cierre del mes',()=>{
 const html=require('node:fs').readFileSync(__dirname+'/index.html','utf8');
 const fn=html.slice(html.indexOf('const vl=C.unified?'),html.indexOf('const bA=$(C.tramo)'));
 const actual=require('node:vm').runInNewContext(fn+';vl.map(v=>(v-1)*100)',{C:{unified:true,monthAnchor:'2026-03-01'},F:[{W:980,B:1000},{W:981,B:1000},{W:1481,B:1500}]});
 near(actual[0],-2);near(actual[1],-1.9);near(actual[2],-19/1500*100);
});
t('Inicio conserva seguimiento unificado y lectura de referencias sin la ficha duplicada',()=>{
 const html=require('node:fs').readFileSync(__dirname+'/index.html','utf8');
 a.doesNotMatch(html,/Proyección y evolución real|id="pcC"|drawPc\(|renderComp\(|pcGraf/);
 a.match(html,/function pcRealEn\(/);
 a.match(html,/db.collection\('proyecciones'\).onSnapshot/);
 a.match(html,/function xpSetup\(/);
});
