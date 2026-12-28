const {test}=require('node:test');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const {webcrypto,createHash}=require('node:crypto');
const {cargar,cartera,registra}=require('./app-simulada.cjs');
const diez=[10,10,10,10],datos=()=>cartera({vl:{'2026-12-07':diez,'2026-12-15':diez,'2026-12-18':diez,'2026-12-21':diez}});
test('En saldos se acepta el punto de miles y en VL se mantiene la precisión',async()=>{
 const a=await cargar({datos:datos()});
 assert.equal(a.t("saldoEuros90('2.000')"),2000);
 assert.equal(a.t("saldoEuros90('2000,50')"),2000.5);
 assert.equal(a.t("numVL90('2.001')"),2.001);
});
test('Otra fecha permite confirmar el cambio del precio en el segundo clic',async()=>{
 const a=await cargar({datos:datos()});
 const fila={dataset:{k:'s70|0'},classList:{toggle(){},remove(){}},querySelector:s=>s==='input'?{value:'11'}:{hidden:true,textContent:''}};
 a.$('vq94L').querySelectorAll=s=>s==='.vqr'?[fila]:[];
 await a.$('vq94C').emite('click',{target:{closest:()=>({dataset:{q:'o'}})}});
 await a.escribe('vq94O','18122026');
 for(const esperado of [10,11]){
  await a.$('vq94B').click();await a.espera();
  assert.equal(a.datos().vl['2026-12-18'].vl[0],esperado);
  assert.deepEqual(a.datos().s70meses['2026-12'].partInicio,[100,100,100,100]);
 }
});
test('Una media de VIX de 30,001 supera el umbral. Una de 30 no lo supera',async()=>{
 for(const last of [30,30.01]){
  const days=[4,5,6,7,8,11,12,13,14,15,18,19,20,21,22,25,26,27,28,29].map(i=>'2027-01-'+('0'+i).slice(-2));
  const d=cartera({vl:Object.fromEntries([...days,'2026-12-07','2027-02-02'].map(x=>[x,diez]))});
  Object.assign(d.s70meses['2026-12'],{valores:[3200,400,400,100],partInicio:[320,40,40,10],base:4100});
  d.s70meses['2027-01']={...d.s70meses['2026-12'],mes:'2027-01',fecha:'2027-01-04',creado:2};
  days.forEach(x=>d.vl[x].vix=30);d.vl[days.at(-1)].vix=last;
  const a=await cargar({datos:d,hoy:'2027-02-03T09:00:00Z'});await registra(a,1000,100);
  const m=a.datos().s70meses['2027-02'];
  assert.equal(m.x9.miedo,last>30);
  assert.deepEqual(m.recomendacionR75.compras.map(x=>x.centimos),last>30?[80000,10000,10000]:[6400,800,800,92000]);
 }
});
test('La tendencia no usa el último dato de diciembre como si fuera el cierre mensual',async()=>{
 for(const fin of ['2026-12-25','2026-12-28','2026-12-31']){
  const d=cartera({vl:{'2026-11-30':diez,'2026-12-07':diez,[fin]:[11,10,10,10],'2027-01-14':[11.55,10,10,10]}});
  const a=await cargar({datos:d,hoy:'2027-01-15T09:00:00Z'});await a.carga('MERCADO94=');
  const pasos=a.t("mp94piensa(1000).pasos"),texto=pasos.find(x=>x.t==='Tendencia del mercado mundial').d;
  assert.match(texto,fin.endsWith('31')?/cierre de diciembre 2026/:/cierre de noviembre 2026/);
 }
});
test('El informe caduca al pasar la medianoche de Madrid y no anticipa el cierre de diciembre',async()=>{
 const r={tipo:'informe_motor',version:2,id:'prueba',generado:'2026-12-21T06:00:00Z',valido_hasta:'2026-12-28',bolsa:[],fondos_candidatos:[],vix_mensual:[{mes:'2026-12',cierre:45}]};
 r.huella=createHash('sha256').update(JSON.stringify(r)).digest('hex');
 const a=await cargar({datos:datos(),hoy:'2026-12-28T22:30:00Z'});
 Object.assign(a.g,{crypto:webcrypto,TextEncoder,fetch:async()=>({ok:true,json:async()=>structuredClone(r)})});
 a.g.setTimeout=(f,ms)=>setTimeout(f,Math.min(ms,5));a.g.document.getElementById=id=>id==='inf101'?null:a.$(id);
 await a.carga('URL101=');
 for(let i=0;i<100&&!a.g.mp101.estado();i++)await new Promise(r=>setTimeout(r,5));
 assert.equal(a.g.mp101.id(),'prueba');assert.equal(a.g.mp101.estado().v.vixMes.length,0);
 a.t('{const R=Date;globalThis.Date=class extends R{constructor(...x){if(x.length)super(...x);else super(R.now()+3600000)}static now(){return R.now()+3600000}}}');
 assert.equal(a.g.mp101.id(),null);assert.equal(a.g.mp101.estado().v.vigente,false);
});
test('Calendarios de Madrid y del VIX, festivos y plan adelantado de enero',async()=>{
 const a=await cargar({datos:datos(),hoy:'2027-01-03T23:30:00Z'});
 assert.equal(a.t('habil90()'),'2026-12-31');
 const c=a.g.XpOrdenX11;
 assert.equal(c.avisoOrden('2026-12-22','2027-01').orden,'2027-01-28');
 assert.equal(c.sesionVix('2027-01-01'),false);
 assert.equal(c.sesionVix('2027-01-04'),true);
});
test('Crédito caducado en Sombra deja la decisión sin dato',()=>{
 const x=require('../xpc.js'),c=x.credito('2027-02-25');
 assert.equal(c.C,null);assert.equal(c.viejo,true);
 const p=x.paso({L:[...Array(10).fill(120),86],MX:120,armado:true,activo:false},.12,c);
 assert.equal(p.nd,true);assert.equal(p.venta,false);assert.equal(p.bloqueada,false);
});
test('P1 espera el día preciso sin sustituir el precio por un cierre posterior',async()=>{
 const d=datos(),hoy='2027-01-08T10:00:00Z';
 d.s70meses['2027-01']={...d.s70meses['2026-12'],mes:'2027-01',fecha:'2026-12-21',creado:Date.parse('2027-01-04T10:00:00Z'),aportacion:200,hechos:{ap0:'L:2027-01-04'},mov:{ap0:[{i:0,s:1,u:20,eur:200,f:'2027-01-04'}]}};
 d.vl['2027-01-06']={...d.vl['2026-12-07'],fecha:'2027-01-06'};
 let a=await cargar({datos:d,hoy});
 assert.equal(a.t('p1Libros99().espera.prevista'),'2027-01-05');
 assert.equal(a.t('p1Libros99().planes[0].fecha'),null);assert.equal(a.t('p1Libros99().S70.coste'),3171.75);
 delete d.vl['2026-12-15'];a=await cargar({datos:d,hoy});assert.equal(a.t('p1Libros99()'),null);
});
test('Sin red el trabajador no mezcla dos versiones del mismo módulo',async()=>{
 const script=fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8'),handlers={};
 const self={registration:{scope:'https://example.test/'},addEventListener:(k,fn)=>handlers[k]=fn};
 const old=new Response('antigua');
 const caches={match:async(q,op)=>op?.ignoreSearch||q.url?.endsWith('?v=1')?old:null};
 vm.runInNewContext(script,{self,caches,fetch:async()=>{throw Error('offline')},URL,Response,location:{origin:'https://example.test'}});
 for(const v of [1,2]){
  let wait;handlers.fetch({request:new Request('https://example.test/x.js?v='+v),respondWith:p=>wait=p});
  assert.equal((await wait).ok,v===1);
 }
});
test('P1 detiene la compra virtual si aparece un VL de fin de semana entre plan y ejecución',async()=>{
 const d=datos();
 for(const dia of ['07','09','11']){
  const fecha='2027-01-'+dia;d.vl[fecha]={...d.vl['2026-12-07'],fecha};
 }
 d.s70meses['2027-01']={...d.s70meses['2026-12'],mes:'2027-01',fecha:'2027-01-07',creado:Date.parse('2027-01-08T10:00:00Z'),aportacion:600,hechos:{ap0:'L:2027-01-08'},mov:{ap0:[{i:0,s:1,u:60,eur:600,f:'2027-01-08'}]}};
 const a=await cargar({datos:d,hoy:'2027-01-12T10:00:00Z'});
 assert.equal(a.t('p1Libros99().planes[0].fecha'),null);
 assert.match(a.t('p1Libros99().falta'),/fuera de sesión/);
 assert.equal(a.t('p1Libros99().PASIVA.coste'),3171.75);
});
test('El último VL confirmado solo actualiza su fondo y conserva la fecha común del histórico',async()=>{
 const d=datos(),f='2026-12-22';
 d.vl[f]={fecha:f,vl:[12,null,null,null],propios:[0]};
 const a=await cargar({datos:d});
 assert.deepEqual([...a.t('exportar().calculado.ahora.fechas_vl')],[f,'2026-12-21','2026-12-21','2026-12-21']);
 assert.equal(a.t("fondoInfo('s70','0').ult.vl"),12);
 assert.equal(a.t('lectura81().positions[0].date'),f);
 assert.equal(a.t('exportar().calculado.ahora.fecha_valoracion_comun'),'2026-12-21');
});
test('La confirmación de Precios indica si el nuevo día aún no tiene los cuatro VL',async()=>{
 const a=await cargar({datos:datos(),hoy:'2027-01-04T10:00:00Z'});
 const fila={dataset:{k:'s70|0'},classList:{toggle(){},remove(){}},querySelector:s=>s==='input'?{value:'10,50'}:{hidden:true,textContent:''}};
 a.$('vq94L').querySelectorAll=s=>s==='.vqr'?[fila]:[];
 await a.$('vq94B').click();await a.espera();
 assert.match(a.$('vq94M').innerHTML,/Cierre parcial.*último VL confirmado de cada fondo.*Emergentes/);
 assert.equal(a.t('NOW.f'),'2026-12-31');
 assert.equal(a.t('exportar().calculado.ahora.fecha_valoracion_comun'),'2026-12-21');
 assert.equal(a.datos().vl['2026-12-31'].vl[0],10.5);
 assert.match(a.t("estadoCierreGuardado(RAW['2026-12-21'])"),/Cierre común guardado/);
});
