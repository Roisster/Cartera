'use strict';
const test=require('node:test');
const assert=require('node:assert/strict');
const {cargar,cartera,registra}=require('./app-simulada.cjs');
const fecha=n=>'2026-12-'+String(n).padStart(2,'0');
const precios=(w=10)=>[w,10,10,10];
const base=()=>cartera({vl:{[fecha(7)]:precios(),[fecha(18)]:precios(),[fecha(21)]:precios()}});
const app=datos=>cargar({datos});
const lista=(a,s)=>JSON.parse(JSON.stringify(a.t(s)));
const cambia=async(a,n,v)=>{
 const f=fecha(n);
 await a.t("db.guardarPrecio('"+f+"',RAW['"+f+"'],cambiarDato({c:'s70',f:'0'},'"+f+"',"+v+",RAW['"+f+"'].vl[0],RAW['"+f+"']))");
 await a.espera();
};
function externo(d,asset={},precio=10){
 d.carteras.ext={id:'ext',nombre:'Fondo externo',tipo:'Fondos',fondos:[{id:'y',nombre:'Fondo',part:50,coste:500,...asset}]};
 for(const v of Object.values(d.vl))v.otros.y=precio;
 return d;
}
function compras(d,inicial={}){
 const isins=['IE000ZYRH0Q7','IE000QAZP7L2','IE00B42W4L06','IE00B18GC888'];
 d.s70meses['2026-12'].comprasIniciales=isins.map((isin,i)=>({isin,fecha:fecha(1),fechaEjecucion:fecha(4),part:100,vl:10,eurReal:1000,...(!i?inicial:{})}));
 return d;
}
async function formulario(a,form,campos){
 for(const [k,v] of Object.entries(campos))a.$(k).value=String(v);
 await a.$(form).emite('submit');await a.espera();
}
test('A07 · un cierre editable no proporciona las participaciones de partida',async()=>{
 const d=base();delete d.s70meses['2026-12'].partInicio;
 const a=await app(d);
 for(const v of [10,12.5]){
  if(v!==10)await cambia(a,4,v);
  assert.equal(a.t('partIni(SM[0])'),null);
  assert.equal(a.t('serieEuros().length'),0);
  assert.match(a.$('atenL').innerHTML,/participaciones iniciales/);
 }
});
test('A08 y A11 · compras sin unidades y cambios de participaciones documentados',async()=>{
 const aportes=[{fecha:fecha(7),importe:100},{fecha:fecha(21),importe:100}];
 for(const documentado of [true,false]){
  const partHist=documentado?[{fecha:fecha(21),anterior:10,part:20,costeAnterior:100,coste:200}]:[];
  const a=await app(externo(base(),{aportes,partHist,part:20,coste:200}));
  for(const vl of [10,12]){
   if(vl===12){
    await a.t("db.guardarPrecio('2026-12-21',RAW['2026-12-21'],cambiarDato({c:'ext',f:'y'},'2026-12-21',12,10,RAW['2026-12-21']))");
    await a.espera();
   }
   assert.equal(a.t("fondoInfo('ext','y').hist.find(h=>h.fecha==='2026-12-07').val"),documentado?100:null);
   assert.equal(a.t('homeSeries142(false)[0].W'),documentado?4100:4000);
   assert.equal(a.t('CARTS[0].fondos[0].part'),20);
   assert.equal(a.t('valCart(CARTS[0]).V'),20*vl);
   if(!documentado)assert.match(a.$('atenL').innerHTML,/faltan participaciones históricas/);
  }
 }
});
test('A12 · compras y ventas manuales requieren el importe de ejecución aunque haya cierre',async()=>{
 const a=await app(base());
 for(const tipo of ['compra','venta']){
  await formulario(a,'fU',{uT:tipo,uF:fecha(18),uFo:0,uN:10,uE:''});
  assert.equal(a.t('MU.length'),0);
  assert.match(a.$('uMsg').textContent,/importe/i);
 }
 await formulario(a,'fU',{uT:'compra',uF:fecha(18),uFo:0,uN:10,uE:'100,00'});
 await cambia(a,18,11);
 assert.deepEqual(lista(a,'[NOW.inv,NOW.pnl,NOW.un[0]]'),[4100,0,110]);
 const d=base();d.s70.participaciones={lista:[{id:'m1',ts:3,tipo:'compra',fecha:fecha(18),d:[[0,10]]}]};
 const b=await app(d);assert.match(b.$('atenL').innerHTML,/importe real/);
 assert.equal(b.t('serieEuros().length'),0);
});
test('A25 · el 07/12 exige los cuatro cierres propios y confirmados',async()=>{
 for(const clase of ['nulo','arrastre','provisional']){
  const d=base(),v=d.vl[fecha(7)];v.vl[1]=11;
  if(clase==='nulo'){delete v.propios;v.vl[0]=null}
  if(clase==='arrastre')v.propios=[1,2,3];
  if(clase==='provisional')v.provisional=true;
  const a=await app(d);
  assert.deepEqual(lista(a,'[serieEuros().length,homeSeries142(false).length,serieSha().length]'),[0,0,0]);
  assert.match(a.t('avisoBaseNucleo()'),/07.12.2026/);
  if(clase!=='provisional')assert.match(a.t('avisoBaseNucleo()'),/World/);
 }
});
test('A26 y A29 · corregir el cierre de un plan sin ejecutar conserva la referencia y el denominador',async()=>{
 for(const antigua of [false,true]){
  const d=base();
  if(antigua)d.movimientos['m'+'1'.repeat(32)]={ts:1,kind:'mark',account:'s70',money:400000,date:fecha(7)};
  const a=await app(d);await registra(a,1000,100);
  await cambia(a,21,11);
  assert.equal(a.t('SM.at(-1).recomendacionR75.vl[0].vl'),10);
  assert.deepEqual(lista(a,'[NOW.W,NOW.inv,NOW.pnl]'),[4100,4000,100]);
  assert.deepEqual(lista(a,'serieEuros().map(q=>[q.W,q.B,NOW.sinEj]).at(-1)'),[4100,4000,1000]);
  assert.deepEqual(lista(a,'homeSeries142(false).map(q=>[q.W,q.B,NOW.sinEj,homeEconomic132(q.W,q.B)]).at(-1)'),[4100,4000,1000,2.5]);
 }
});
test('A27 · comisiones iniciales en ficha, Inicio y Núcleo',async()=>{
 const a=await app(compras(base(),{comision:3}));
 assert.deepEqual(lista(a,"[NOW.inv,NOW.pnl,fondoInfo('s70','0').co,serieEuros().at(-1).B,homeSeries142(false).at(-1).B]"),[4003,-3,1003,4003,4003]);
});
test('A28 · dos fracciones de céntimo suman un céntimo al redondear juntas',async()=>{
 const d=externo(base(),{part:1,coste:10},10.004);
 d.vl[fecha(21)].vl[0]=10.00004;
 const a=await app(d);
 assert.equal(a.t('homeSeries142(false).at(-1).W'),4010.01);
 assert.match(a.$('gVal').textContent,/4\.010,01/);
 assert.match(a.$('gPnl').textContent,/0,01/);
});
test('A30 · el suelo en euros se coloca en su coordenada de la escala del gráfico',async()=>{
 const d=base();d.vl[fecha(21)].vl[0]=11;
 const a=await app(d);
 a.$('tot95T').querySelector=()=>a.$('myBtn');
 a.t("G106.tot.modo='eur';G106.tot.suelo=true;$('gTot95').clientWidth=660;$('gTot95').clientHeight=300; drawTot95()");
 const svg=a.$('gTot95').innerHTML;
 assert.match(svg,/SUELO 70 % · 2\.800/);
 // 4.100 es el máximo, 2.800 el suelo. Mismo margen del 12 % a ambos lados.
 const m=svg.match(/<path d="M[\d.]+ ([\d.]+)[^"]+" style="fill:#B42318"/);
 assert.ok(m);assert.equal(Number(m[1]),236);
 // La diferencia de 100 € entre el primer y el último cierre ocupa 100/1.300 del rango útil.
 const yInicial=12+24+200*100/1300;
 assert.ok(svg.includes(' '+yInicial.toFixed(1))||svg.includes(' '+yInicial.toFixed(2)),svg.slice(0,200));
});
test('A43 · el plan no se fecha por coincidencia de valores',async()=>{
 const d=base();d.s70meses['2026-12'].fecha=fecha(11);
 for(const n of [10,11])d.vl[fecha(n)]={...structuredClone(d.vl[fecha(7)]),fecha:fecha(n),vl:precios(n===11?11:10)};
 const a=await app(d);
 for(const v of [10,11]){
  if(v===11)await cambia(a,10,v);
  assert.deepEqual(lista(a,"[fechaDe(SM[0]),inicio99().fecha,!!malFecha(SM[0],'2026-12-10')]"),[fecha(11),fecha(7),true]);
  assert.match(a.$('atenL').innerHTML,/fecha de valoración/);
 }
});
test('A44 y A54 · el coste es la suma de las compras y el desglose incluye una sola vez la liquidez',async()=>{
 const d=externo(base(),{coste:650,aportes:[{fecha:fecha(7),importe:500}]});
 d.carteras.ext.liquidez={fecha:fecha(7),importe:30};
 const a=await app(d);
 assert.deepEqual(lista(a,"[valCart(CARTS[0]).I,fondoInfo('ext','y').co,homeSeries142(false).at(-1).B,lectura81().total]"),[500,500,4530,4530]);
 assert.deepEqual(lista(a,"lectura81().positions.filter(p=>p.type==='cash').map(p=>p.value)"),[30]);
 assert.match(a.$('atenL').innerHTML,/coste guardado difiere/);
});
function proyecto(d,inicio){
 d.carteras.inm={id:'inm',nombre:'Inmobiliaria',tipo:'Alternativos',fondos:[{id:'p',nombre:'Mi proyecto',part:1,coste:500,alt:{modalidad:'prestamo',estado:'cerrado',inicio,fin:fecha(20),objetivo:10,cobros:[]}}]};
 return d;
}
test('A45 · el cobro desconocido conserva el valor y la liquidación a cero confirmada registra la pérdida',async()=>{
 const a=await app(proyecto(base(),'2026-06-01'));a.t("SEL='inm'");
 const guarda=(cT,cI)=>formulario(a,'fAC',{cP:'p',cF:fecha(21),cT,cI});
 await guarda('salida','');await guarda('interes','0');
 a.g.confirm=()=>false;await guarda('salida','0,00');
 assert.equal(a.t('valCart(CARTS[0]).V'),500);
 a.g.confirm=()=>true;await guarda('salida','0,00');
 assert.deepEqual(lista(a,'[valCart(CARTS[0]).V,valCart(CARTS[0]).pnl,CARTS[0].fondos[0].alt.cobros[0].perdidaConfirmada]'),[0,-500,true]);
});
test('A46 · sábado excluido de las velas diarias, semanales y mensuales',async()=>{
 const d=base();d.vl[fecha(19)]={...structuredClone(d.vl[fecha(18)]),fecha:fecha(19),vl:precios(12)};
 const a=await app(d);
 assert.deepEqual(lista(a,"['D','S','M'].map(t=>Math.max(...periods95(serieEuros().map(p=>({...p,v:p.W})),t).map(q=>q.high)))"),[4000,4000,4000]);
 assert.match(a.$('atenL').innerHTML,/19.12.2026/);
});
test('A47 · se mantiene la base global y se identifica el proyecto posterior que la impide',async()=>{
 const d=proyecto(externo(base(),{isin:'LU0329355670',nombre:'Robeco'}),fecha(18));
 const a=await app(d);a.t('renderQuarantine()');
 assert.equal(a.t("confirmedComparisonDates(CARTS,VLD,[],unEn).has('2026-12-07')"),false);
 assert.match(a.$('qList').innerHTML,/base común.*Mi proyecto.*18.12.2026/);
 assert.match(a.$('qList').innerHTML.split('</article>')[0],/qChart/);
 const sale="XpQuarantine.view({carts:CARTS,quotes:VLD,docs:flowDocs(),today:hoyM(),flows:XpFlows,unitsAt:unEn})[0].calc";
 assert.equal(a.t(sale+'.base'),fecha(7));
 const d2=structuredClone(d);
 d2.vl[fecha(7)].propios=[1];
 const b=await app(d2);
 assert.equal(b.t(sale+'.base'),fecha(7),'basta el VL propio del comparador y el de Robeco');
 d2.vl[fecha(7)].propios=[0,2,3];
 const c=await app(d2);
 assert.equal(c.t(sale+'.state'),'missing','sin el propio VL de emergentes no hay comparación');
});
test('A53 · el precio aplicado a una orden no añade un cierre diario',async()=>{
 const d=compras(base(),{fechaEjecucion:fecha(2),vl:9,eurReal:900});
 const a=await app(d);
 a.t("FX=fondoInfo('s70','0');$('fChart').clientWidth=660;$('fChart').clientHeight=300;drawFondo()");
 assert.match(a.$('fGn').textContent,/4 VL de cierre.*0,00 %/);
 assert.match(a.$('fEnt').innerHTML,/11,11 %/);
 assert.match(a.$('fChart').innerHTML,/#C77C02/);
});
test('A48 · la base mensual se resuelve en la última sesión solo si hay cierre confirmado',async t=>{
 require('../calendario-orden.js');
 const xp=require('../proyeccion.js'),cat=require('../consenso-eur.json');
 const nodes={},$=id=>nodes[id]??={insertAdjacentHTML(){},querySelectorAll(){return []}},map=new Map();
 const anterior=Object.getOwnPropertyDescriptor(globalThis,'localStorage');
 Object.defineProperty(globalThis,'localStorage',{configurable:true,value:{getItem:k=>map.get(k)??null,setItem:(k,v)=>map.set(k,v),get length(){return map.size},key:i=>[...map.keys()][i]}});
 t.after(()=>{if(anterior)Object.defineProperty(globalThis,'localStorage',anterior);else delete globalThis.localStorage});
 const history=Array.from({length:64},(_,i)=>[Math.sin(i)*.08,.04,.05,-.005]),d=fecha(7);
 const p={cash:0,w:[1,0,0,0],alts:[],fees:0,hold:'prueba',total:100};
 const pf={...p,allow:true,from:d,opening:{...p,date:d},real:[{d,v:100},{d:'2027-01-28',v:99},{d:'2027-01-29',v:100},{d:'2027-02-26',v:115},{d:'2027-03-01',v:115}],total:115};
 const ui=xp.init({$,esc:String,fd:String,fp:String,e2:String,today:()=> '2027-03-02',history,get:()=>pf,fallback:cat,redraw:()=>ui.show(true)});
 const doc={id:'fixed',periodo:{desde:'2027-02-01',hasta:'2027-02-28',baseline_fecha:'2027-01-31'},fecha_congelacion:'2027-01-28',niveles_retorno_decimal:{inferior:-.02,central:.01,superior:.02}};
 doc.integridad={algoritmo:'SHA-256',sha256:await globalThis.XpHorizons.fingerprint(doc)};
 await $('xpFile').onchange({target:{files:[{size:1024,text:async()=>JSON.stringify(doc)}]}});
 const serie=()=>ui.fixedSeries('2027-02');
 assert.equal(serie().model.anchor,'2027-01-31');
 assert.equal(serie().model.baseDate,'2027-01-29');
 assert.equal(serie().model.base,100);
 assert.ok(Math.abs(serie().series.at(-1).ret-.15)<1e-10);
 pf.real[2].estimate=true;assert.equal(serie().model.base,null);
 pf.real.splice(2,1);assert.deepEqual(serie().series,[],'El cierre del jueves no sustituye al del viernes');
});
test('Ficha de fondo · VL sin importes y viernes seguido de lunes',async()=>{
 const d=compras(cartera({vl:Object.fromEntries([7,17,18,19,20,21,22].map(n=>[fecha(n),precios()]))}),{fechaEjecucion:fecha(2),vl:9,eurReal:900});
 const a=await app(d);
 a.t("FX=fondoInfo('s70','0');$('fChart').clientWidth=660;$('fChart').clientHeight=300;drawFondo()");
 const svg=a.$('fChart').innerHTML;
 assert.doesNotMatch(svg,/€|19\/12|20\/12/);
 assert.match(svg,/02\/12 · 9,00/);
 assert.match(a.$('fEnt').innerHTML,/900/);
 const xs=[...svg.matchAll(/<circle cx="([^"]+)"[^>]*fill="#27408B"/g)].map(m=>Number(m[1])).slice(-4);
 assert.equal(xs.length,4);
 assert.ok(Math.abs((xs[2]-xs[1])-(xs[1]-xs[0]))<0.2 && Math.abs((xs[2]-xs[1])-(xs[3]-xs[2]))<0.2);
});
test('Ficha de fondo · grosor relativo y coste ponderado por participaciones',async()=>{
 const d=compras(base());
 d.s70.participaciones={lista:[{tipo:'compra',fecha:fecha(18),d:[[0,25]],eur:500,vl:20,vlConfirmado:true,ts:123}]};
 const a=await app(d);
 a.t("FX=fondoInfo('s70','0');$('fChart').clientWidth=660;$('fChart').clientHeight=300;drawFondo()");
 const svg=a.$('fChart').innerHTML;
 assert.equal(a.t('NOW.co[0]/NOW.un[0]'),12);
 assert.match(svg,/Medio 12,0/);
 assert.doesNotMatch(svg,/€/);
 assert.match(svg,/stroke="#C77C02" stroke-width="7.0"/);
 assert.match(svg,/stroke="#C77C02" stroke-width="4.2"/);
});
