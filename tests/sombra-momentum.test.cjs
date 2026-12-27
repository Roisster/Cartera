// Sombra «S70 + Momentum 20 %» (MO20): sin dinero, sin ventas, sin cambiar S70 ni las demás sombras. Datos ficticios.
const assert=require('node:assert/strict'),{cargar,registra,cartera}=require('./app-simulada.cjs'),{validarCopia}=require('../nucleo-datos.js');
const cerca=(a,b,m,e=1e-6)=>assert(Math.abs(a-b)<e,`${m}: ${a} en vez de ${b}`);
const vl={'2026-12-07':[10,10,10,10],'2026-12-15':[11,10,10,10],'2026-12-21':[11,10,10,10]};
(async()=>{
 const a=await cargar({datos:cartera({vl})});a.t('J=S70.BRAZOS.findIndex(b=>b[0]==="MO20")');
 const s=JSON.parse(a.t('JSON.stringify(RR[0].sombra[J])')),A=JSON.parse(a.t('JSON.stringify(RR[0].sombra.find(x=>x.n==="S70A"))'));
 cerca(s.W,A.W,'Empieza con los mismos euros que S70 solo aportación');cerca(s.euV/(s.h[0]+s.h[1]+s.h[2]+s.euV),.2,'20 % de la bolsa');cerca(s.h[0]/s.euV,3,'World 60 / Momentum 20');cerca(s.h[3],A.h[3],'Mismos bonos');
 // Precio: usa el cierre del ETF, no el World.
 a.t('F=(f0,f1)=>euFac({n:"MO20",euV:1,euRef:f0},{vl:vlEn(f0).vl},vlEn(f1))');
 cerca(a.t('F("2026-12-07","2026-12-15")'),89.48/92.08,'Factor del ETF');
 cerca(a.t('F("2026-12-07","2026-12-21")'),93.94/92.08,'Factor del ETF hasta el 21/12');
 // Con el último precio atrasado conserva lo rendido y sigue con el World.
 a.t('W0=MOMD.mundo;MOMD.mundo=f=>f>"2026-12-23"?12.1:f>="2026-12-15"?11:10');cerca(a.t('MOMD.estima("2026-12-07","2027-01-15")'),94.29/92.08*1.1,'Precio atrasado');
 cerca(a.t('MOMD.estima("2026-11-10","2026-12-23")'),94.29/91.51*1.1/1.1,'Sin precio al empezar: World hasta el primero');a.t('MOMD.mundo=W0');
 // Un precio apuntado sustituye al incluido; Europa no se mezcla.
 a.t('MOMD.deRAW({x:{fecha:"2026-12-21",moVL:100},y:{fecha:"2026-12-22",euVL:5}})');cerca(a.t('F("2026-12-07","2026-12-21")'),100/92.08,'Precio apuntado');assert.equal(a.t('MOMD.en("2026-12-22").v'),93.57);a.t('MOMD.deRAW({})');
 // Motor: solo compra; y añadir el brazo no mueve el plan ni las otras sombras.
 const r=JSON.parse(a.t(`(()=>{const P=[{mes:'2026-12',fecha:'2026-12-03',valores:[2400,300,300,1000],ipca:100,aportacion:0},{mes:'2027-01',fecha:'2026-12-23',valores:[3600,300,300,1000],rent:[.5,0,0,0],ipca:100,aportacion:100}];
  const con=S70.calcular(P),B=S70.BRAZOS;S70.BRAZOS=B.filter(b=>b[0]!=='MO20');const sin=S70.calcular(P);S70.BRAZOS=B;
  return JSON.stringify({con,sin})})()`));
 const q=r.con.map(x=>x.sombra.find(y=>y.n==='MO20')),f=94.29/94.94;
 cerca(q[1].W,q[0].h[0]*1.5+q[0].h[1]+q[0].h[2]+q[0].h[3]+q[0].euV*f+100,'Valor del mes siguiente');assert.equal(q[1].euProxy,0);
 assert(q[1].h[0]>=q[0].h[0]*1.5-1e-9&&q[1].h[1]>=q[0].h[1]-1e-9&&q[1].h[2]>=q[0].h[2]-1e-9&&q[1].h[3]>=q[0].h[3]-1e-9&&q[1].euV>=q[0].euV*f-1e-9,'Nunca vende');
 for(const x of r.con)x.sombra=x.sombra.filter(y=>y.n!=='MO20');assert.deepEqual(r.con,r.sin,'S70 y las demás sombras no cambian');
 // Una compra manual entra ese día con los mismos euros.
 const v2={'2026-12-07':[10,10,10,10],'2026-12-18':[11,10,10,10]},x=async mov=>(await cargar({datos:cartera({vl:v2,mov})})).t("brazosEn(0,VL.at(-1),true)[S70.BRAZOS.findIndex(b=>b[0]==='MO20')]");
 cerca(await x([{id:'m1',fecha:'2026-12-18',tipo:'compra',d:[[0,10]],eur:110,ts:100}])-await x([]),110,'Compra manual',.01);
 // Pantallas.
 assert.match(a.t('detBrazo(J)'),/Momentum mundial<div class="small">IE00BP3QZ825/);assert(!/undefined|NaN/.test(a.t('detBrazo(J)')));
 assert.match(a.t("filaSombra97('mo|MO')"),/IS3R · IE00BP3QZ825\. Sin dinero/);assert.equal(a.t('COLB.length'),a.t('S70.BRAZOS.length'));assert.equal(a.t('DASHB.length'),a.t('S70.BRAZOS.length'));
 // Guardar a mano en Precios: solo cambia moVL.
 const intenta=async(k,texto)=>{const b=await cargar({datos:cartera({vl})}),antes=JSON.stringify([b.datos().carteras,b.datos().s70,b.datos().s70meses]),error={hidden:true,textContent:''},input={value:texto};
  const fila={dataset:{k},classList:{toggle(){},remove(){}},querySelector:x=>x==='input'?input:error};b.$('vq94L').querySelectorAll=x=>x==='.vqr'?[fila]:[];
  await b.$('vq94C').emite('click',{target:{closest:()=>({dataset:{q:'o'}})}});await b.escribe('vq94O','21122026');await b.$('vq94B').click();await b.espera();if(/Falta un paso/.test(b.$('vq94M').innerHTML)){await b.$('vq94B').click();await b.espera()}
  assert.equal(JSON.stringify([b.datos().carteras,b.datos().s70,b.datos().s70meses]),antes,'no toca carteras ni planes');return{d:b.datos().vl['2026-12-21'],msg:b.$('vq94M').innerHTML,e:error.textContent}};
 let g=await intenta('mo|MO','95,5');assert.equal(g.d.moVL,95.5);assert.equal(g.d.euVL,undefined);assert.deepEqual([...g.d.vl],[11,10,10,10]);assert.match(g.msg,/Momentum 20 %/);
 g=await intenta('mo|MO','955');assert.equal(g.d.moVL,undefined);assert.match(g.e,/Revisa la coma/);
 g=await intenta('eu|EU','21,54');assert.equal(g.d.euVL,21.54);assert.equal(g.d.moVL,undefined);assert.match(g.msg,/Europa 10 % y 20 %/);
 const copia=v=>({s70meses:{},vl:{'2026-12-18':{fecha:'2026-12-18',moVL:v}}});validarCopia(copia(94.17),'2026-12-23');for(const v of [0,-1,'x'])assert.throws(()=>validarCopia(copia(v),'2026-12-23'),/momentum/);
 console.log('PASS: Momentum 20 % en Sombra, sin dinero y sin tocar S70');
})().catch(e=>{console.error(e);process.exit(1)});
