const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const A=require('../xp-precios.js'),C=require('../calendario-orden.js'),D=require('../nucleo-datos.js');
const html=fs.readFileSync(__dirname+'/../index.html','utf8');
const parts=[['const propios=v=>','function normVL'],['function cambiarDato(','// R90 · Guardar VL'],['function cambiarVIX103','function cambiarEU97']];
const ctx={structuredClone,hoyM:()=>'2026-12-27',esSaldo:()=>false};
vm.runInNewContext(parts.map(([a,b])=>html.slice(html.indexOf(a),html.indexOf(b,html.indexOf(a)))).join('\n'),ctx);
const adapt=(d,f,i,v)=>i===4?ctx.cambiarVIX103(d,f,v,null):ctx.cambiarDato({c:'s70',f:String(i)},f,v,null,d);
const day='2026-12-22',url=['www.blackrock.com/es/345277/nav','www.blackrock.com/es/345276/nav','www.ch.vanguard/fund/9159/nav','www.ch.vanguard/fund/9197/nav','cdn-api.cboe.com/VIX_History.csv'];
const make=()=>({schema:110,generated:'2026-12-26T14:00:00+00:00',series:Object.fromEntries(A.keys.map((id,i)=>[id,{currency:i===4?'INDEX':'EUR',ok:true,source:'https://'+url[i],values:{[day]:[12.511875,12.896771,437.7108,98.7836,17.35][i]}}]))});
function report(src=make()){return A.parse(src,'2026-12-27',C.sesionVix)}
test('Rellena huecos sin alterar registros, satélites, participaciones o planes. Repetir no cambia nada',()=>{
 const d={s70:{config:{x:1}},s70meses:{plan:1},vl:{[day]:{fecha:day,vl:[12.5,null,432,null],propios:[0],repetido:[1,2,3],otros:{otro:19},usVL:18,vix:16}}};
 const r=report();A.merge(d,r,adapt);const v=d.vl[day];
 assert.deepEqual(v.vl,[12.5,12.896771,437.7108,98.7836]);assert.deepEqual(v.otros,{otro:19});assert.equal(v.usVL,18);assert.equal(v.vix,16);
 assert.equal(r[0].conflict,1);assert.equal(r[4].conflict,1);
 assert.equal(v.revisiones.length,3);assert.equal(d.s70meses.plan,1);assert.equal(d.s70.config.x,1);
 const saved=JSON.stringify(d);assert.equal(A.merge(d,report(),adapt).size,0);assert.equal(JSON.stringify(d),saved);
 D.validarCopia({vl:d.vl,s70meses:{}},'2026-12-27');
});
test('No inventa precios en sesiones distintas ni acepta moneda, fecha, fuente, ISIN o valores incorrectos',()=>{
 const p=make(),s=Object.values(p.series);
 s[0].currency='USD';s[1].values[day]=-1;s[2].source=s[3].source;s[3].values['2026-12-29']=99;
 const d={vl:{}};A.merge(d,report(p),adapt);assert.equal(d.vl[day].vl,undefined);assert.equal(d.vl[day].vix,17.35);
 assert.equal(Object.keys(d.vl).length,1);delete p.series.VIX;assert.ok(report(p).every(r=>!r.rows.length));
 assert.throws(()=>report({}));D.validarCopia({...d,s70meses:{}},'2026-12-27');
});
test('Borrado voluntario y fecha duplicada permanecen intactos',()=>{
 for(const d of [{vl:{},s70:{borrados:{lista:{['vl/'+day]:1}}}},{vl:{extra:{fecha:day}}}]){
  assert.equal(A.merge(d,report(),adapt).size,0)
 }
});
