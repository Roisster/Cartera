// Fallo 17: «Máximo/Mínimo absoluto observado» elegía el día por % y enseñaba los euros de ese día.
const assert=require('node:assert/strict'),{cargar}=require('./app-simulada.cjs');
(async()=>{const a=await cargar();
 const texto=filas=>a.t(`(()=>{const r=${JSON.stringify(filas)}.map(([f,W,B])=>({f,W,B,v:(W-B)/B*100}));renderHomeRecovery142(r,false);return $('homeRecoveryBody142').innerHTML})()`);
 const celda=(h,n)=>h.match(new RegExp(n+' absoluto observado</span><br><b>([^<]*)'))[1].replace(/\s/g,' ');
 // Tras aportar, +10 % de 100 € son 10 €, pero +5 % de 1.000 € son 50 €.
 let h=texto([['2026-12-07',100,100],['2026-12-08',110,100],['2026-12-09',1050,1000],['2026-12-10',1040,1000]]);assert.equal(celda(h,'Máximo'),'+50,00 €');assert.equal(celda(h,'Mínimo'),'0,00 €');
 h=texto([['2026-12-07',100,100],['2026-12-08',90,100],['2026-12-09',950,1000],['2026-12-10',960,1000]]);assert.equal(celda(h,'Mínimo'),'−50,00 €');assert.equal(celda(h,'Máximo'),'0,00 €');
 console.log('PASS: los extremos absolutos son el mayor y el menor resultado en euros');
})().catch(e=>{console.error(e);process.exit(1)});
