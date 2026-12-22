// Fallo 8: la rentabilidad de la Sombra entre dos planes es la del VL de cada fondo, se ejecute la compra al precio que se ejecute.
const assert=require('node:assert/strict'),{cargar,registra,cartera}=require('./app-simulada.cjs');
const cerca=(a,b,m,e=.03)=>assert(Math.abs(a-b)<e,`${m}: ${a} en vez de ${b}`);
// Plan de enero con 1.000 € al World (VL 10 €). El fondo acaba en 11 €. Se ejecuta a 10 €, a 11 € o a 9 €.
const caso=async precio=>{const a=await cargar({hoy:'2027-01-26T09:00:00Z',datos:cartera({vl:{'2026-12-18':[10,10,10,10],'2027-01-25':[11,10,10,10]},meses:{'2027-01':{mes:'2027-01',fecha:'2026-12-18',valores:[1000,1000,1000,1000],partInicio:[100,100,100,100],aportacion:1000,ipca:100,sinTraspasos:true,creado:2,
 recomendacionR75:{version:'R75',ipca:{mes:'2026-11',estado:'definitivo',nivel:100},vl:[10,10,10,10].map(v=>({vl:v})),compras:[{id:'ap0',a:0,centimos:100000}],cajaCentimos:0},hechos:{ap0:'L:2026-12-22'},mov:{ap0:[{i:0,s:1,f:'2026-12-22',eur:1000,u:Math.round(1e9/precio)/1e6,ts:3}]}}}})});
 const hoy=a.t('brazosEn(1,VL.at(-1),true)'),nom=a.t('S70.BRAZOS.map(b=>b[0])');await registra(a,600,100);
 return{hoy,nom,plan:a.t('RR[2].sombra.map(s=>s.W)'),real:a.t('RR[2].W')}};
(async()=>{const [igual,caro,barato]=await Promise.all([10,11,9].map(caso));
 igual.nom.forEach((n,i)=>{cerca(caro.plan[i],igual.plan[i],n+' ejecutando a 11 €');cerca(barato.plan[i],igual.plan[i],n+' ejecutando a 9 €');
  cerca(igual.plan[i]-600,igual.hoy[i],n+' no salta al registrar el plan')});
 assert(caro.real<igual.real&&barato.real>igual.real,'El dinero real sí depende del precio de compra');
 console.log('PASS: la Sombra rinde lo que rinden los VL, no lo que dicte el precio de ejecución');
})().catch(e=>{console.error(e);process.exit(1)});
