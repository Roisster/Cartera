// VL del S&P 500 en estudio: se guarda en Precios, sin tocar carteras, y la copia lo valida. Datos ficticios.
const assert=require('node:assert/strict'),{cargar,cartera}=require('./app-simulada.cjs'),{validarCopia}=require('../nucleo-datos.js');
(async()=>{
 const intenta=async(texto,previos={})=>{const datos=cartera({vl:{'2026-12-18':[11,10,10,10]}});for(const[f,v]of Object.entries(previos))datos.vl[f]={...(datos.vl[f]||{fecha:f}),usVL:v};
  const a=await cargar({datos}),antes=JSON.stringify([a.datos().carteras,a.datos().s70,a.datos().s70meses]),error={hidden:true,textContent:''},input={value:texto};
  const fila={dataset:{k:'us|US'},classList:{toggle(){},remove(){}},querySelector:s=>s==='input'?input:error};a.$('vq94L').querySelectorAll=s=>s==='.vqr'?[fila]:[];
  await a.$('vq94C').emite('click',{target:{closest:()=>({dataset:{q:'o'}})}});await a.escribe('vq94O','18122026');
  await a.$('vq94B').click();await a.espera();const pide=/Falta un paso/.test(a.$('vq94M').innerHTML);if(pide){await a.$('vq94B').click();await a.espera()}
  assert.equal(JSON.stringify([a.datos().carteras,a.datos().s70,a.datos().s70meses]),antes,'no toca carteras ni planes');
  return{d:a.datos().vl['2026-12-18'],msg:a.$('vq94M').innerHTML,error:error.textContent,pide}};
 let r=await intenta('12,5');assert.equal(r.d.usVL,12.5);assert.deepEqual([...r.d.vl],[11,10,10,10]);assert.equal(r.d.euVL,undefined);
 assert.equal(r.d.revisiones.at(-1).cartera,'estudio');assert.match(r.msg,/Candidatos al Núcleo/);
 for(const t of ['abc','0','-3']){r=await intenta(t);assert.equal(r.d.usVL,undefined,t);assert.ok(r.error,t)}
 r=await intenta('125',{'2026-12-17':12.4});assert.equal(r.d.usVL,undefined);assert.match(r.error,/Revisa la coma/);
 r=await intenta('12,6',{'2026-12-18':12.5});assert.ok(r.pide,'sustituir pide confirmación');assert.equal(r.d.usVL,12.6);
 const copia=v=>({s70meses:{},vl:{'2026-12-18':{fecha:'2026-12-18',usVL:v}}});
 validarCopia(copia(12.5),'2026-12-23');for(const v of [0,-1,'x'])assert.throws(()=>validarCopia(copia(v),'2026-12-23'),/S&P 500/);
 console.log('PASS: el VL del S&P 500 se guarda, se comprueba y no toca el Núcleo');
})().catch(e=>{console.error(e);process.exit(1)});
