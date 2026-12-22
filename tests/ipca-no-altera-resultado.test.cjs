// El IPCA solo mueve el suelo de S70 (y los brazos con suelo). Valor, invertido, resultado y rentabilidad son euros reales, sea cual sea el índice.
const assert=require('node:assert/strict'),{cargar,cartera}=require('./app-simulada.cjs');
const vl={'2026-12-07':[10,10,10,10],'2026-12-18':[11,10,10,10],'2026-12-21':[11.5,10,9,10]};
const caso=ip=>cargar({datos:cartera({vl,meses:{'2027-01':{mes:'2027-01',fecha:'2026-12-18',valores:[1100,1000,1000,1000],partInicio:[100,100,100,100],aportacion:400,ipca:ip,sinTraspasos:true,creado:2,
 recomendacionR75:{version:'R75',ipca:{mes:'2026-11',estado:'definitivo',nivel:ip},vl:[11,10,10,10].map(v=>({vl:v})),compras:[{id:'ap0',a:0,centimos:40000}],cajaCentimos:0},hechos:{ap0:'L:2026-12-18'},mov:{ap0:[{i:0,s:1,f:'2026-12-18',eur:400,u:36.363636,ts:3}]}}}})});
(async()=>{const [a,b]=await Promise.all([caso(100),caso(130)]);
 for(const e of ['NOW.W','NOW.inv','NOW.pnl','NOW.v','NOW.co','resumenCarteras()','serieEuros().map(p=>[p.f,p.W,p.B])','met105(serieEuros())','tramo99(inicio99(),VL.at(-1)).gR','tramo99(inicio99(),VL.at(-1)).rR','retsNucleo()'])assert.deepEqual(JSON.stringify(a.t(e)),JSON.stringify(b.t(e)),e+' no depende del IPCA');
 assert(b.t('NOW.B')>a.t('NOW.B')+1000,'El suelo sí usa el IPCA');
 for(const x of [a,b]){x.t("SEL='s70';renderCartera();0");
  const real=x.t("dif(NOW.pnl)"),fila=x.$('tMes').tBodies[0].innerHTML;
  assert(x.$('sReal').textContent.includes(real),'La tarjeta de protección enseña también el resultado en euros');
  assert(/>\+100 €</.test(fila),'La tabla de meses da el resultado en euros del día del plan');assert.match(fila,/con IPCA/)}
 const col=x=>x.$('sSom').tBodies[0].innerHTML.split('</tr>')[0];assert.equal(col(a),col(b),'Rentabilidad del Núcleo real en Shadow');
 console.log('PASS: el IPCA no toca valor, invertido, resultado ni rentabilidad');
})().catch(e=>{console.error(e);process.exit(1)});
