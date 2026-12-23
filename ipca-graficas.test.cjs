// Un plan nuevo cambia el IPCA de lo aportado (euros de hoy): eso mueve el suelo de S70, nunca el resultado de las gráficas (22/12/2026).
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const F=require('./movimientos.js');
const src=fs.readFileSync(__dirname+'/index.html','utf8');
const grab=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i,'No encuentro '+a);return src.slice(i,j)};
const cerca=(a,b,m)=>assert(Math.abs(a-b)<1e-6,m+': '+a+' en vez de '+b);
const ap=[{id:'ap0',a:0,tipo:'aportacion',importe:3000},{id:'ap3',a:3,tipo:'aportacion',importe:1000}];
const compra=(i,eur,u,f='2026-12-22')=>[{i,s:1,f,eur,u,ts:2}];
// 100 participaciones de cada fondo a 10 € = 4.000 € invertidos. El 18/12 el World vale 11 € (resultado real: +100 €) y entra un plan de 4.000 €.
function caso(ipca,hechos={},mov={}){
 const B=4000*ipca/105.91+4000,l0=[10,10,10,10],l1=[11,10,10,10];
 const ctx={SM:[{mes:'2026-12',fecha:'2026-12-07',valores:[1000,1000,1000,1000],partInicio:[100,100,100,100],hechos:{}},
   {mes:'2027-01',fecha:'2026-12-18',partInicio:[100,100,100,100],creado:1,hechos,mov}],MU:[],CFG:{},
  RR:[{mes:'2026-12',fecha:'2026-12-07',lines:[],W:4000,B:4000},{mes:'2027-01',fecha:'2026-12-18',lines:ap,hold:[1100,1000,1000,1000],W:4100,B:B+Object.values(mov).flat().reduce((s,x)=>s+x.eur,0)-4000}],
  VL:[{fecha:'2026-12-07',vl:l0},{fecha:'2026-12-18',vl:l1},{fecha:'2026-12-22',vl:l1}],
  S70:{ISIN:['w','e','s','b']},ST:h=>typeof h!=='string'?0:h[0]==='E'?1:2,fechaDe:r=>r.fecha,vlEn:()=>({vl:l0}),e2:String,exactitud80:{}};
 vm.createContext(ctx);
 vm.runInContext(grab('function partIni(','// R100 (muestra)')+grab('function valorNucleoEn(','function brazosEn(')+grab('function serie(){','// Línea del patrimonio partida')
  +grab('function base106(','function periods95(')+grab('function perf105(','function spark('),ctx);
 return {ctx,B,serie:ctx.serie(),g:ctx.serieEuros(),libro:ctx.serieEuros(true)};
}
const L={ap0:'L:2026-12-22',ap3:'L:2026-12-22'},mov={ap0:compra(0,3000,3000/11),ap3:compra(3,1000,100)};
for(const ipca of [105.91,105.09,106.5]){
 const m='IPCA '+ipca;
 // En tránsito: ni salto ni dinero nuevo, y el resultado es el real.
 const t=caso(ipca,{ap0:'E:2026-12-21',ap3:'E:2026-12-21'}),z=t.g.at(-1);
 for(const q of t.g.slice(1)){cerca(q.W,4100,m+' · valor sin ejecutar');cerca(q.B,4000,m+' · invertido sin ejecutar')}
 cerca(t.ctx.transito().tran,4000,m+' · en tránsito');assert.deepEqual(Object.keys(t.ctx.base106(t.g).ap),[],m+' · sin marca de aportación hasta ejecutar');
 cerca(.7*z.S,.7*(t.B-4000),m+' · el suelo de S70 no cambia');cerca(t.ctx.sueloDe(z),.7*(t.B-4000),m+' · suelo con IPCA de lo ejecutado');
 // Ejecutado: entran los euros reales y la rentabilidad no se mueve por el plan.
 const e=caso(ipca,L,mov),y=e.g.at(-1);
 cerca(y.W,8100,m+' · valor ejecutado');cerca(y.B,8000,m+' · invertido ejecutado');cerca(e.ctx.sueloDe(y),.7*e.B,m+' · suelo ejecutado');
 cerca(e.ctx.base106(e.g).ap['2026-12-22'],4000,m+' · la marca dice los euros aportados');
 cerca(e.ctx.base106(e.g).vl.at(-1),1.025,m+' · rentabilidad encadenada');cerca(e.ctx.perf105(e.g).at(-1).W,.025,m+' · minigráfica');
 // Media orden ejecutada.
 const p=caso(ipca,{...L,ap3:'E:2026-12-21'},{ap0:mov.ap0}).g.at(-1);cerca(p.B,7000,m+' · ejecución parcial');cerca(p.W-p.B,100,m+' · resultado parcial');
 // Inicio: el libro de movimientos recibe aportaciones reales, no el ajuste del IPCA.
 for(const [n,c] of [['tránsito',t],['ejecutado',e]]){
  const book=F.compute(F.sources({carts:[],summary:[{id:'s70',I:n==="tránsito"?4000:8000}],sn:c.libro,sm:c.ctx.SM,quotes:c.ctx.VL,today:'2026-12-22'}),[],'2026-12-22').series.at(-1);
  cerca(book.W-book.B,100,m+' · Inicio '+n);cerca(book.B,n==="tránsito"?4000:8000,m+' · aportado en Inicio '+n);
 }
}
// La serie de S70 sigue en euros de hoy: la corrección no la toca.
const s=caso(105.09);cerca(s.serie.at(-1).B,4000*105.09/105.91,'serie() conserva la base con IPCA');
// Quien dibuja o calcula resultados usa la serie en euros reales.
for(const uso of ['const P=serieEuros(),{available,cuts}','sn:serieEuros(true),sm:SM','const SN=serieEuros(true),hoy','F=serieEuros().filter'])assert(src.includes(uso),'Falta '+uso);
assert.equal(src.split('spark(serieEuros())').length-1,2,'Las dos minigráficas del Núcleo');assert(!src.includes('spark(serie())'));
console.log('PASS: el IPCA de un plan nuevo mueve el suelo, no lo invertido ni la rentabilidad de las gráficas');
