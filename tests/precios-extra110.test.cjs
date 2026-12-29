const {test}=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const A=require('../xp-precios.js'),X=require('../xpc.js'),D=require('../nucleo-datos.js');
const html=fs.readFileSync(__dirname+'/../index.html','utf8'),day='2026-12-23',today='2026-12-29';
const parts=[['const propios=v=>','function normVL'],['function cambiarDato(','// R90 · Guardar VL'],['function cambiarEU97','function cuenta94']];
const ctx={structuredClone,hoyM:()=>today,esSaldo:()=>false,EUD:{isin:'IE00BDRK7L36'}};
vm.runInNewContext(parts.map(([a,b])=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)))).join('\n'),ctx);
const make=()=>({schema:110,generated:'2026-12-29T13:00:00Z',series:{
 IE00BDRK7L36:{source:'https://www.blackrock.com/es/particulares/productos/287906/ishares-europe-index-fund-ie',currency:'EUR',ok:true,values:{[day]:21.969059}},
 IE000N4ZYX28:{source:'https://www.blackrock.com/es/particulares/productos/345272/ishares-us-index-fund-ie',currency:'EUR',ok:true,values:{[day]:12.702104}}},
 credit110:{source:'https://fred.stlouisfed.org/data/BAA10Y',currency:'PERCENT',ok:true,values:{'2026-12-22':1.58,[day]:1.58},available:{'2026-12-22':today,[day]:today}}});
const report=p=>A.parseAdditional(p||make(),today);
const adapt=(d,f,id,v,x)=>x?ctx.cambiarDato(x,f,v,null,d):id==='IE00BDRK7L36'?ctx.cambiarEU97(d,f,v,null):ctx.cambiarUS(d,f,v,null);
test('Fondos públicos y crédito: alta exacta por ISIN y fecha, sin modificar dinero privado ni Núcleo',()=>{
 const d={s70:{config:{x:1}},s70meses:{plan:{foo:1}},carteras:{
  own:{id:'own',tipo:'Gestión propia',fondos:[{id:'eu',isin:'IE00BDRK7L36',part:5},{id:'bad',isin:'WRONG',part:1}]},
  robo:{id:'robo',tipo:'Roboadvisor',fondos:[{id:'saldo',isin:'IE000N4ZYX28',part:1}]}
 },vl:{[day]:{fecha:day,vl:[12,12,440,98],propios:[0,1,2,3],euVL:21.969,otros:{saldo:1500},vix:15.68}}};
 const before=JSON.stringify([d.s70,d.s70meses,d.carteras,d.vl[day].vl,d.vl[day].vix]);
 const r=report();assert.equal(A.mergeAdditional(d,r,today,adapt).size,2);
 assert.equal(JSON.stringify([d.s70,d.s70meses,d.carteras,d.vl[day].vl,d.vl[day].vix]),before);
 assert.equal(d.vl[day].euVL,21.969);assert.equal(d.vl[day].usVL,12.702104);
 assert.equal(d.vl[day].otros.eu,21.969059);assert.equal(d.vl[day].otros.saldo,1500);assert.equal(d.vl[day].otros.bad,undefined);
 assert.equal(d.vl[day].baa10y,1.58);assert.equal(d.vl[day].baa10yDisponible,today);
 D.validarCopia({vl:d.vl,s70meses:{}},today);
 const snap=JSON.stringify(d);assert.equal(A.mergeAdditional(d,report(),today,adapt).size,0);assert.equal(JSON.stringify(d),snap);
});
test('Fallos de fuente, moneda, clase, fecha, disponibilidad o salto no contaminan otras fuentes',()=>{
 for(const bad of ['source','currency','date','available']){
  const p=make();
  if(bad==='source')p.series.IE00BDRK7L36.source=p.series.IE000N4ZYX28.source;
  if(bad==='currency')p.series.IE00BDRK7L36.currency='USD';
  if(bad==='date')p.credit110.values['2026-12-30']=1.5;
  if(bad==='available')p.credit110.available[day]='2026-12-21';
  const d={vl:{}};A.mergeAdditional(d,report(p),today,adapt);
  if(['source','currency'].includes(bad))assert.equal(d.vl[day].euVL,undefined);
  else assert.equal(d.vl[day].baa10y,undefined);
  assert.equal(d.vl[day].usVL,12.702104);
 }
});
test('No se pisa una corrección manual ni se resucita un borrado',()=>{
 const d={vl:{[day]:{fecha:day,euVL:22.1,usVL:null,revisiones:[{cartera:'estudio',fondo:'IE000N4ZYX28',nuevo:null}]}},s70:{borrados:{lista:{'vl/2026-12-22':1}}}};
 const r=report();A.mergeAdditional(d,r,today,adapt);
 assert.equal(d.vl[day].euVL,22.1);assert.equal(d.vl[day].usVL,null);assert.equal(d.vl['2026-12-22'],undefined);assert.equal(r[0].conflict,1);
});
test('XP-CRÉDITO mantiene señal histórica y no usa datos antes de estar disponibles localmente',()=>{
 const prior=X.credito('2026-12-28');X.actualizar([{fecha:day,baa10y:1.58,baa10yDisponible:today}],today);
 assert.deepEqual(X.credito('2026-12-28'),prior);
 assert.equal(X.credito(today).ult,'2026-12-18');
 assert.equal(X.credito('2027-01-28').ult,day);assert.equal(X.credito('2027-01-28').C,null); // 36 días -> caducada
 assert.equal(X.credito('2027-01-05').ult,day);assert.ok(X.credito('2027-01-05').C!==null);
 assert.equal(X.ultimaFecha(),day);assert.equal(X.caduca(),'2027-01-23');
 X.actualizar([],today);assert.equal(X.ultimaFecha(),'2026-12-18');
});
test('Copia rechaza BAA10Y inválido y no toca los registros existentes',()=>{
 for(const [v,a] of [[0,today],[1.5,'2026-12-22'],[1.5,'2026-12-30']]){
  assert.throws(()=>D.validarCopia({vl:{[day]:{fecha:day,baa10y:v,baa10yDisponible:a}},s70meses:{}},today),/BAA10Y/);
 }
});
test('Camino real de localDb actualiza ambos VL de seguimiento y crédito, nunca planes ni posiciones',async()=>{
 const {cargar,cartera}=require('./app-simulada.cjs');
 const datos=cartera({vl:{'2026-12-07':[10,10,10,10],[day]:[12,12,440,98]}});
 const app=await cargar({datos,hoy:'2026-12-29T13:30:00Z'});
 const before=JSON.stringify([app.datos().s70,app.datos().s70meses,app.datos().carteras]);
 const rp=app.g.XpPrecios110.parseAdditional(make(),today);
 await app.g.mp91().db.completar110(rp,new AbortController().signal);await app.espera();
 const saved=app.datos();assert.equal(saved.vl[day].euVL,21.969059);assert.equal(saved.vl[day].usVL,12.702104);
 assert.equal(saved.vl[day].baa10y,1.58);assert.equal(saved.vl[day].baa10yDisponible,today);
 assert.equal(JSON.stringify([saved.s70,saved.s70meses,saved.carteras]),before);
 assert.equal(app.g.XPC.ultimaFecha(),day);assert.equal(app.g.XPC.credito('2026-12-28').ult,'2026-12-18');
});
