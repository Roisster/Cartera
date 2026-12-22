// Fallo 2: la fecha «Otra» de Precios guarda en el día escrito o no guarda.
const assert=require('node:assert/strict'),{cargar,cartera}=require('./app-simulada.cjs');
(async()=>{
 const intenta=async texto=>{const a=await cargar({datos:cartera({vl:{'2026-12-18':[11,10,10,10]}})}),fila={dataset:{k:'vix|VIX'},classList:{toggle(){},remove(){}},querySelector:s=>s==='input'?{value:'18,5'}:{hidden:true,textContent:''}};
  a.$('vq94L').querySelectorAll=s=>s==='.vqr'?[fila]:[];
  await a.$('vq94C').emite('click',{target:{closest:()=>({dataset:{q:'o'}})}});await a.escribe('vq94O',texto);await a.$('vq94B').click();await a.espera();
  const vl=a.datos().vl,dia=Object.keys(vl).filter(k=>vl[k].vix===18.5);return{dia:dia.join(),campo:a.$('vq94O').value,msg:a.$('vq94M').innerHTML}};
 for(const [t,f] of [['04122026','2026-12-04'],['4/12/2026','2026-12-04'],['9/12/2026','2026-12-09'],['18-12-2026','2026-12-18'],['2/1/2026','2026-01-02']])assert.equal((await intenta(t)).dia,f,t+' se guarda en su día');
 // El selector sí interpreta las fechas. Un sábado o festivo no produce un cierre de VIX.
 for(const t of ['05122026','5/12/2026','1/1/2026'])assert.equal((await intenta(t)).dia,'',t+' no es sesión del VIX');
 for(const t of ['24122026','31/11/2026','1812','18/12/26','18122','']){const r=await intenta(t);assert.equal(r.dia,'',t+' no se guarda en ningún día');assert.match(r.msg,/No se ha guardado/,t+' avisa')}
 console.log('PASS: cada precio se guarda en la fecha escrita o no se guarda');
})().catch(e=>{console.error(e);process.exit(1)});
