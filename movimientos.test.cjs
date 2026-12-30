const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const api=require('./movimientos.js'),html=fs.readFileSync(__dirname+'/index.html','utf8');
const take=(a,b)=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)));
const ctx={setTimeout,localStorage:new class extends Map{getItem(k){return this.get(k)??null}setItem(k,v){this.set(k,v)}removeItem(k){this.delete(k)}},window:{XpFlows:api},hoyM:()=>today,navigator:{},addEventListener(){}};
ctx.XpNucleo=require('./nucleo-datos.js');
vm.createContext(ctx);
vm.runInContext(take('function base106(F)','function periods95(')+take("const LSK='motorPatrimonial.personal.",'const copiaRecuperacion=')+
 take("const CPK89=",'function resumen89(')+take('const SEGXP=','const validarDatos89='),ctx);
const today='2026-10-25',d=n=>'2026-10-'+String(n).padStart(2,'0');
const acc=(id,cost,flows=[],prices=[])=>({id,name:id,cost,flows,marks:new Map(prices)});
const r=(day,account,money,kind='in',balance=null,to='')=>({date:d(day),account,money,kind,balance,to});
const assets=[acc('A',80000,[[d(10),80000]]),acc('B',60000,[[d(11),60000]])];
const events=[r(1,'A',80000),r(2,'B',40000),r(3,'B',20000)];
test('Entradas retroactivas sustituyen el coste de cada cuenta sin duplicarlo',()=>{
 const log=api.compute(assets,[...events].reverse(),today);
 assert.deepEqual(log.series.map(q=>q.W),[800,1200,1400]);assert.deepEqual(log.series.map(q=>q.B),[800,1200,1400]);assert.equal(log.warnings.length,0);
 assert.deepEqual([...ctx.base106(log.series).vl],[1,1,1]);assert.ok(log.provisional);
});
test('Cierres, retirada y traspaso entre cuentas conservan el rendimiento',()=>{
 const log=api.compute(assets,[...events,r(4,'A',88000,'mark'),r(5,'B',10000,'out'),r(6,'A',15000,'move',null,'B')],today);
 assert.deepEqual(log.series.slice(-2).map(q=>[q.W,q.B]),[[1380,1300],[1380,1300]]);
 const {vl}=ctx.base106(log.series);assert.equal(vl[3],vl[4]);assert.equal(vl[4],vl[5]);
 assert.ok(Math.abs(vl[3]-1480/1400)<1e-10);
});
test('Mismo día, céntimos, saldo opcional y correcciones',()=>{
 const log=api.compute(assets,[r(1,'A',80000,'in',80100),r(1,'B',60000,'in',60000)],today);
 assert.equal(log.series.length,1);assert.equal(log.series[0].W,1401);assert.equal(log.series[0].B,1400);
 assert.equal(api.amount('1.234,56 €'),123456);assert.equal(api.amount('1234.56'),123456);assert.throws(()=>api.amount('1,001'));
});
test('Rechaza duplicados, fechas incorrectas, saldos negativos y traspasos a la misma cuenta',()=>{
 for(const bad of [events[0],r(32,'A',100),r(28,'A',100),r(1,'B',-10),r(3,'A',90000,'out'),r(3,'B',100,'move',null,'B'),r(4,'Z',10)])assert.throws(()=>api.compute(assets,[...events,bad],today));
});
test('Saldos importados vigentes, otros activos y movimientos en almacenamiento local',async()=>{
 const seed={carteras:{A:{nombre:'A'}},s70meses:{},vl:{}},db=ctx.localDb(seed),id='m'+'a'.repeat(32);
 await db.guardarFlujo(id,{...events[0],ts:1},'{}');
 const copy=db.todo();assert.equal(copy.movimientos[id].money,80000);assert.equal(copy.carteras.A.nombre,'A');
 assert.equal(ctx.localDb({}).todo().movimientos[id].money,80000);
 await assert.rejects(db.guardarFlujo(id,{deleted:true,ts:2},'{}'));
 await db.guardarFlujo(id,{deleted:true,ts:2},JSON.stringify(copy.movimientos));assert.equal(api.live(db.todo().movimientos).length,0);
});
test('Formulario de alta, vista previa, edición y eliminación con confirmación',async()=>{
 const nodes={},docs={},$=id=>nodes[id]??={value:'',textContent:'',focus(){}};
 $('flowKind').value='in';$('flowAccount').value='A';
 api.mount({$,esc:String,fd:String,e2:String,today:()=>today,read:()=>docs,accounts:()=>assets,save:(id,row)=>{docs[id]=row},redraw(){}});
 $('flowDate').value=d(1);$('flowMoney').value='800';$('flowMoney').oninput();assert.match($('flowPreview').textContent,/800/);assert.equal(Object.keys(docs).length,0);
 await $('flowSave').onclick();assert.equal(api.live(docs).length,1);
 const event=dataset=>({target:{closest:()=>({dataset})}});
 await $('flowRows').onclick(event({edit:0}));$('flowMoney').value='799,99';$('flowMoney').oninput();await $('flowSave').onclick();assert.equal(api.live(docs)[0].money,79999);
 global.confirm=()=>false;await $('flowRows').onclick(event({del:0}));assert.equal(api.live(docs).length,1);
 global.confirm=()=>true;await $('flowRows').onclick(event({del:0}));assert.equal(api.live(docs).length,0);delete global.confirm;
});
test('Gestión externa · cierre total reemplaza el anterior sin duplicar caja',()=>{
 const c={id:'a',tipo:'Roboadvisor',fondos:[{id:'one',part:1,coste:490}],liquidez:{fecha:'2026-01-01',importe:10}};
 const quotes=[{fecha:'2026-01-02',otros:{one:510}}],today='2026-01-04';
 const docs={a:{kind:'in',account:'a',money:50000,date:'2026-01-01'}};
 assert.equal(api.external(c,quotes,docs,today).value,52000);
 docs.b={kind:'mark',account:'a',money:51500,date:'2026-01-02'};
 const r=api.external(c,quotes,docs,today);
 assert.equal(r.value,51500);assert.equal(r.closes.length,1);assert.equal(r.net,50000);
 const a=api.sources({carts:[c],summary:[],sn:[],quotes,today});
 assert.equal(api.compute(a,api.live(docs),today).series.at(-1).W,515);
});
test('Gestión externa · cuenta sin fondos, corrección y aportación posterior',()=>{
 const c={id:'x',tipo:'Roboadvisor',fondos:[]},today='2026-03-10';
 const docs={a:{kind:'in',account:'x',money:20000,date:'2026-03-01'},b:{kind:'mark',account:'x',money:21500,date:'2026-03-02'},c:{kind:'in',account:'x',money:3000,date:today}};
 docs.c.money=4000;
 const r=api.external(c,[],docs,today);
 assert.equal(r.value,25500);assert.equal(r.net,24000);assert.equal(r.payments.length,2);
 assert.equal(r.end.money,21500);
});
test('Abrir ambos roboadvisors desde Precios y Fondos sin ocultar los formularios al navegar',()=>{
 const carts=['A','B'].map(id=>({id,nombre:id,tipo:'Roboadvisor'}));
 const nodes={};const get=id=>nodes[id]??={dataset:{},hidden:true};
 const env={CARTS:carts,$:get,esc:String,SEL:null,FSEL:null,location:{},window:{scrollTo(){},XpFlows:api,XpQuarantine:{getSpec:c=>c.id==='A'?{id:'a'}:null}},renderExtra(){},urbanOnly124:()=>false,VLD:[],flowDocs:()=>({}),flowSave(){},flowAccounts(){},hoyM:()=>today,fd:String,e2:String,render(){}};
 const prior=global.document;
 global.document={createElement(tag){return {tag,querySelector(q){return q==='form'?{elements:[{form:{}},{},{},{}]}:{}},lastElementChild:{}}}};
 try{
  const box=get('rAccount');box.parts=[];box.append=p=>box.parts.push(p);
  // Como en el navegador: reescribir innerHTML borra lo añadido y querySelectorAll ve lo que hay en ese momento.
  let added=[];Object.defineProperty(box,'innerHTML',{get:()=>'',set(){added=[]}});
  box.insertAdjacentHTML=(at,h)=>{const n={at,h,remove(){added=added.filter(x=>x!==n)}};added.push(n)};
  box.querySelectorAll=s=>{assert.equal(s,'p[data-robo-quarantine-link]');return added.filter(n=>/^<p\b[^>]*\sdata-robo-quarantine-link[\s>]/.test(n.h))};
  const links=()=>added.filter(n=>n.h.includes('href="#cuarentena"')).length;
  vm.runInNewContext(take('function roboLinks()', 'const abrirCartera=')+';roboLinks()',env);
  env.FSEL={c:'s70'};env.roboLinks();assert.equal(get('rFromFunds').hidden,true);assert.equal(get('rFromFunds').innerHTML,'');assert.equal(get('rFromPrices').hidden,false);
  env.FSEL={c:'satelite'};env.roboLinks();assert.equal(get('rFromFunds').hidden,false);
  for(const [id,k] of [['rFromFunds','A'],['rFromPrices','B']]){
   const b=get(id);assert.ok(b.innerHTML.includes('data-robo-open="'+k+'"'));
   b.onclick({target:{closest:()=>({dataset:{roboOpen:k}})}});
   assert.equal(env.location.hash,'#cartera');assert.equal(box.hidden,false);assert.equal(get('cOtra').hidden,true);
   const fields=box.parts.slice(-2);assert.equal(fields.length,2);
   assert.match(fields[0].innerHTML,/Guardar aportación/);assert.match(fields[1].innerHTML,/Guardar cierre/);
   assert.ok(fields.every(p=>p.tag==='article'));
   // Un solo enlace a Cuarentena si la cartera está en ella, también al repintar; ninguno si no lo está.
   assert.equal(links(),k==='A'?1:0);env.renderCartera();assert.equal(links(),k==='A'?1:0);
  }
 }finally{global.document=prior}
});
test('Gráfica externa · cierres, salto del capital y corrección sin doble liquidez',()=>{
 const c={id:'a',fondos:[{id:'one',part:1,coste:490}],liquidez:{importe:10}};
 const quotes=['2026-01-02','2026-01-04'].map(fecha=>({fecha,otros:{one:510}}));
 const draw=(q,d)=>api.accountGraph(c,api.external(c,q,d,'2026-01-05'),String,String,String);
 assert.match(draw([],{}),/primer cierre/);
 assert.match(draw(quotes.slice(0,1),{}),/520/);
 const svg=draw(quotes,{a:{account:'a',date:'2026-01-01',money:50000,kind:'in'},b:{account:'a',date:'2026-01-03',money:20000,kind:'in'},c:{account:'a',date:'2026-01-04',money:69900,kind:'mark'}});
 assert.match(svg,/700 aportados/);assert.match(svg,/699/);
 // Conflicting quotations remain excluded, not silently counted as confirmed.
 assert.equal(svg.match(/<circle/g).length,1);assert.doesNotMatch(svg,/NaN|Infinity|undefined/);
 const confirmed=api.external(c,quotes.slice(0,1),{a:{account:'a',date:'2026-01-01',money:50000,kind:'in'},b:{account:'a',date:'2026-01-03',money:20000,kind:'in'},c:{account:'a',date:'2026-01-04',money:69900,kind:'mark'}},'2026-01-05');
 assert.deepEqual(api.profitPoints(confirmed),[{date:'2026-01-02',value:20},{date:'2026-01-04',value:-1}]);
 const graph=api.profitGraph(api.profitPoints(confirmed),String,String,String);
 assert.match(graph,/fill="var\(--ok\)"/);assert.match(graph,/fill="var\(--bad\)"/);assert.match(graph,/stroke="var\(--ink\)"/);
 assert.equal(graph.match(/<circle/g).length,2);assert.doesNotMatch(graph,/NaN|Infinity|undefined/);
});
test('Efectivo registrado conserva todos los demás datos y el cierre sin efectivo',()=>{
 const c={id:'a',tipo:'Roboadvisor',fondos:[{id:'one',part:1,coste:490}],liquidez:{valorSinEfectivo:true,importe:10,fecha:'2026-12-07'}};
 const original=JSON.stringify(c),docs={};
 const n=api.cashUpdate(c,'2026-12-08',1137,'2026-12-09',docs);
 assert.equal(JSON.stringify(c),original);assert.equal(n.liquidez.valorSinEfectivo,true);
 assert.equal(api.cashAt(n,docs,'2026-12-07'),1000);assert.equal(api.cashAt(n,docs,'2026-12-08'),1137);
 assert.deepEqual(n.fondos,c.fondos);assert.throws(()=>api.cashUpdate(c,'2026-12-10',200,'2026-12-09',docs));
});
