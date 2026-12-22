// Auditoría de copias y recuperación. Todos los datos son ficticios.
const test=require('node:test'),assert=require('node:assert/strict');
const {cargar,cartera,registra,elemento}=require('./app-simulada.cjs');
const K='motorPatrimonial.personal.R89',B='motorPatrimonial.copias.R89',L='motorPatrimonial.seguimientoLiquidaciones.v1';
const f='2026-12-21',mes='2027-01',inicio='2026-12',ejec='2026-12-22',q=[10,10,10,10];
const hora=m=>'2026-12-22T10:'+String(m).padStart(2,'0')+':00Z';
const archivo=d=>({formato:'motor-patrimonial-datos',version_formato:1,exportado:hora(18),colecciones:d});
function base(p=10){
 const d=cartera({vl:{'2026-12-07':q,'2026-12-18':q,[f]:[p,10,10,10]}});
 delete d.vl['2026-12-04'];
 Object.assign(d.s70meses[inicio],{fecha:'2026-12-07',partInicio:[256,32,32,80],valores:[2560,320,320,800]});
 return d;
}
function externa(){
 const d=base();
 d.carteras.sat={id:'sat',nombre:'Satélite',tipo:'Roboadvisor',fondos:[{id:'ext',nombre:'EXT',part:2,coste:600}],liquidez:{importe:10,fecha:f}};
 return d;
}
async function orden(a,id,accion,campos={}){
 const say=elemento('span');
 const box={querySelector:s=>{const k=/data-q="(\w+)"/.exec(s);if(!k)return say;return Object.hasOwn(campos,k[1])?{value:campos[k[1]]}:null},querySelectorAll:()=>[]};
 const b=Object.assign(elemento('button'),{dataset:{s:id,a:accion,m:mes},closest:s=>/button/.test(s)?b:box});
 await a.$('sSteps').emite('click',{target:b});await a.espera();
}
async function conPlan(){
 const a=await cargar({datos:base(),hoy:hora(0)});await registra(a,2000,100);
 assert.ok(a.datos().s70meses[mes],a.$('pMsg').textContent);return a.datos();
}
async function procesar(a,id,n,eur){
 await orden(a,id,'env');await orden(a,id,'liq',{n,f:ejec,eur});
 assert.equal(a.datos().s70meses[mes].hechos[id],'L:'+ejec);
}
async function rechaza(a,d){
 const antes=a.datos();await a.importa(archivo(d));
 assert.deepEqual(a.datos(),antes,'El rechazo conserva todos los datos locales');
 assert.match(a.$('dMsg').textContent,/No se han importado|No se ha completado/);
}
test('A19 · Dos correcciones del mismo día conservan los dos VL y sus revisiones',async()=>{
 const a=await cargar({datos:base(),hoy:hora(0)}),b=await cargar({datos:base(),hoy:hora(5)});
 for(const [app,i,v] of [[a,0,11],[b,1,12]]){
  await app.t("db.guardarPrecio('"+f+"',RAW['"+f+"'],cambiarDato({c:'s70',f:'"+i+"'},'"+f+"',"+v+",10,RAW['"+f+"']))");await app.espera();
 }
 const A=a.t('exportar()'),D=b.t('exportar()');
 await a.importa(D);await b.importa(A);
 for(const app of [a,b]){
  assert.deepEqual(app.datos().vl[f].vl,[11,12,10,10]);assert.equal(app.datos().vl[f].revisiones.length,2);
  assert.equal(app.t('NOW.W'),4320);assert.equal(app.t('NOW.inv'),4000);
 }
});
test('A19 y A22 · Unir órdenes independientes y rechazar un importe que no es el de la orden',async()=>{
 const datos=await conPlan(),a=await cargar({datos,hoy:hora(5)}),b=await cargar({datos,hoy:hora(10)});
 await procesar(a,'ap0','128','1280');await procesar(b,'ap3','40','400');
 await a.importa(b.t('exportar()'));
 assert.deepEqual(Object.keys(a.datos().s70meses[mes].hechos).sort(),['ap0','ap3']);assert.equal(a.t('NOW.inv'),5680);
 for(const corromper of [
  m=>m.aportacion+=.01,m=>m.mov.ap3[0].eur-=1,m=>m.mov.ap3[0].eur+=1,m=>m.mov.ap3[0].vl+=1,m=>m.hechos.ap3='E:'+ejec,m=>m.mov.ap3[0].i=7,
  m=>m.recomendacionR75.compras.push(m.recomendacionR75.compras[0]),m=>m.recomendacionR75.compras[0].a=7,
  m=>m.hechos.ap3='L:2026-12-32',m=>m.xpFechasEnvio={ap3:'2026-12-23'}
 ]){
  const mal=a.datos();corromper(mal.s70meses[mes]);await rechaza(b,mal);
 }
});
test('A20 · Dos carteras sin revisiones comparables requieren una elección explícita',async()=>{
 const a=await cargar({datos:externa()}),d=externa();d.carteras.sat.creado=5;
 Object.assign(d.carteras.sat.fondos[0],{part:1,coste:300});
 await a.importa(archivo(d));assert.equal(a.datos().carteras.sat.fondos[0].coste,600);
 const [p,b]=a.$('dMsg').hijos;assert.match(p.textContent,/600.*300/);
 await b.click();assert.equal(a.datos().carteras.sat.fondos[0].coste,300);
});
test('A21 · Fechas de Madrid, índices, precios, efectivo y participaciones se validan antes de escribir',async()=>{
 const a=await cargar({datos:base(),hoy:'2027-01-03T23:10:00Z'});
 for(const fecha of ['2026-12-32','2026-02-29','2027-01-05']){
  const d=base();d.vl[fecha]={...d.vl[f],fecha,vl:[11,10,10,10]};await rechaza(a,d);
 }
 for(const vl of [{vl:[10,null,10,10]},{vl:[10,10,10]},{vl:[10,-1,10,10]},{propios:[7]},{propios:[1,1]},{repetido:[7]}]){
  const d=base();Object.assign(d.vl[f],vl);await rechaza(a,d);
 }
 const m=await conPlan();m.s70meses[mes].partInicio[0]+=10;await rechaza(a,m);
 const faltan=base();delete faltan.s70meses[inicio].partInicio;await rechaza(a,faltan);
 for(const manual of [{fecha:'2027-01-05',eur:100},{fecha:f}]){
  const d=base();d.s70.participaciones={lista:[{...manual,id:'m1',tipo:'compra',d:[[0,10]],ts:2}]};await rechaza(a,d);
 }
 const d=base(),fecha='2027-01-04';d.vl[fecha]={fecha,vl:[11,null,null,null],propios:[0]};
 await a.importa(archivo(d));assert.equal(a.t('OWN[0].at(-1).vl'),11);assert.equal(a.t('OWN[0].at(-1).fecha'),fecha);
 assert.equal(a.t('NOW.W'),4000,'El saldo usa el último cierre conjunto');
 d.vl[fecha]={fecha,vl:[11,10,10,10],propios:[0,1,2,3]};
 await a.importa(archivo(d));await a.$('dMsg').hijos.at(-1).click();await a.espera();
 assert.equal(a.t('NOW.W'),4256,'Al completar el cierre se actualiza el saldo');
});
test('A41 · Se avisa del mes inicial ausente y TF10 no bloquea el saldo real',async()=>{
 const a=await cargar({datos:base(),hoy:'2027-01-05T10:00:00Z'}),d=base();
 d.s70meses[mes]={...d.s70meses[inicio],mes,fecha:'2027-01-04'};delete d.s70meses[inicio];
 const nuevo=await cargar({hoy:'2027-01-05T10:00:00Z'});await rechaza(nuevo,d);
 assert.match(nuevo.$('dMsg').textContent,/diciembre/);
 const [r]=a.t('S70.calcular('+JSON.stringify(Object.values(d.s70meses))+')');
 assert.equal(r.W,4000);assert.equal(r.sombra.find(x=>x.tf).W,null);
});
const hist=(realArrival,modLlegada)=>({x:{i:0,baseKey:'x',date:'2026-12-15',observed:'2026-12-20',realArrival,modLlegada}});
test('A23 · Una llegada eliminada no revive y se aceptan nuevas correcciones',async()=>{
 const a=await cargar({datos:base()}),ls=a.g.localStorage,d=archivo(base());
 const trae=async(x,t)=>{d.seguimiento={liquidaciones:hist(x,t)};await a.importa(d);return JSON.parse(ls.getItem(L)).x.realArrival};
 ls.setItem(L,JSON.stringify(hist(null,15)));
 assert.equal(await trae('2026-12-16',10),null);
 assert.doesNotMatch(a.$('dMsg').textContent,/ya es tu copia/);
 assert.equal(await trae('2026-12-17',20),'2026-12-17');
 assert.equal(await trae('2026-12-18'),'2026-12-17');
 assert.match(a.$('dMsg').hijos[0].textContent,/seguimiento/);
 await a.$('dMsg').hijos[1].click();assert.equal(JSON.parse(ls.getItem(L)).x.realArrival,'2026-12-18');
});
test('A24 · La copia general trae las versiones y se revierte si falla la escritura principal',async()=>{
 const a=await cargar({datos:base()}),ls=a.g.localStorage,k='xp.scen.01.test',doc={id:'test'};
 // La prueba aísla el guardado. La verificación de versiones corresponde a escenarios.js.
 a.g.XpScenarios={respaldo:s=>s.getItem(k)?{[k]:JSON.parse(s.getItem(k))}:{},conciliar:async x=>x};
 const d=archivo(base());d.colecciones.vl[ejec]={...base().vl[f],fecha:ejec};d.escenarios={[k]:doc};d.seguimiento={liquidaciones:hist('2026-12-16',1)};
 const write=ls.setItem.bind(ls);ls.setItem=(key,v)=>{if(key===K)throw Error('quota');write(key,v)};
 await a.importa(d);assert.equal(ls.getItem(k),null);assert.equal(ls.getItem(L),null);assert.equal(a.datos().vl[ejec],undefined);
 ls.setItem=write;await a.importa(d);
 assert.deepEqual(JSON.parse(ls.getItem(k)),doc);assert.deepEqual(JSON.parse(a.t('JSON.stringify(exportar().escenarios)')),d.escenarios);
});
test('A49 y A50 · Sin respaldo verificado o si se mueve la lista se cancela la recuperación',async()=>{
 for(const prueba of ['cuota','rotacion','control']){
  const a=await cargar({datos:base()}),ls=a.g.localStorage;
  const lista=Array.from({length:8},(_,j)=>({ts:hora(j),motivo:'prueba',texto:JSON.stringify(base(j+11)),seguimiento:{liquidaciones:hist('2026-12-16',1)}}));
  ls.setItem(B,JSON.stringify(lista));ls.setItem(L,JSON.stringify(hist(null,5)));
  await a.t('globalThis.boton={};recupera89("c:0",boton)');
  if(prueba==='cuota'){const write=ls.setItem.bind(ls);ls.setItem=(key,v)=>{if(key===B)throw Error('quota');write(key,v)}}
  if(prueba==='rotacion')ls.setItem(B,JSON.stringify(lista.slice(1)));
  await a.t('recupera89("c:0",boton)');await a.espera();
  const ok=prueba==='control';
  assert.equal(a.datos().vl[f].vl[0],ok?11:10);
  assert.equal(JSON.parse(ls.getItem(L)).x.realArrival,ok?'2026-12-16':null);
  if(ok)assert.equal(JSON.parse(ls.getItem(B)).at(-1).seguimiento.liquidaciones.x.modLlegada,5);
  else assert.match(a.$('dCopM').textContent,/No se ha podido recuperar/);
 }
});
test('L2 · Si no se escribe el cambio de liquidez o tipo se recupera el valor visible y se avisa',async()=>{
 const a=await cargar({datos:externa()}),ls=a.g.localStorage,write=ls.setItem.bind(ls);
 a.t("SEL='sat';renderLiq(CARTS[0],valCart(CARTS[0]))");
 ls.setItem=(key,v)=>{if(key===K)throw Error('quota');write(key,v)};
 a.$('oLiqI').value='11,37';a.$('oLiqF').value=f;await a.$('fLiq').emite('submit');
 assert.equal(a.$('oLiqI').value,'10');assert.match(a.$('oGuardado').textContent,/No se ha podido guardar la liquidez/);
 a.$('oT').value='Gestión propia';await a.$('oT').emite('change');
 assert.equal(a.$('oT').value,'Roboadvisor');assert.match(a.$('oGuardado').textContent,/No se ha podido guardar el tipo/);
 assert.deepEqual(a.datos().carteras,externa().carteras);
});
