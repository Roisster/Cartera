// Fallo 12: el VIX del informe semanal no puede activar «Comprar con miedo» en la compra real. Solo valen los VIX apuntados y los cierres de Cboe de la app.
const assert=require('node:assert/strict'),{cargar,registra,cartera}=require('./app-simulada.cjs');
const VL={'2027-01-29':[10,10,10,10],'2027-02-02':[10,10,10,10]},HOY='2027-02-03T09:00:00Z';
const plan2027=()=>({mes:'2027-01',fecha:'2027-01-04',valores:[3200,400,400,100],partInicio:[320,40,40,10],base:4100,ipca:100,aportacion:0,sinTraspasos:true,hechos:{},creado:2});
// Cierre de enero de 2027: 45 en el informe semanal; «mio» es el VIX apuntado por el titular el último día del mes.
const datos=(informe,mio)=>{const d=cartera({vl:VL,meses:{'2027-01':plan2027()}});Object.assign(d.s70meses['2026-12'],{valores:[3200,400,400,100],partInicio:[320,40,40,10],base:4100}); // casi todo en bolsa: S70 normal compra bonos
 if(informe)d.s70.vix102={meses:{'2027-01':{cierre:informe,fuente:'informe semanal',fecha:'2027-01-29'}}};
 if(mio)for(const i of [4,5,6,7,8,11,12,13,14,15,18,19,20,21,22,25,26,27,28,29]){const f='2027-01-'+String(i).padStart(2,'0');d.vl[f]={...d.vl[f],fecha:f,vix:mio}}return d};
const compra=async d=>{const app=await cargar({datos:d,hoy:HOY});await registra(app,1000,100);const m=app.datos().s70meses['2027-02'];assert.ok(m,'se registra el plan de febrero');return{app,m,reparto:JSON.stringify(app.t("calcularS70().at(-1).lines.map(x=>[x.a,Math.round(x.importe*100)])"))}};
(async()=>{
 const sin=await compra(datos()),inf=await compra(datos(45)),mio=await compra(datos(null,45)),calma=await compra(datos(45,15));
 assert.equal(sin.m.x9.miedo,false);
 assert.equal(inf.m.x9.miedo,false,'el informe no activa la compra con miedo');assert.equal(inf.m.x9.vix,null);
 assert.equal(inf.reparto,sin.reparto,'el reparto es el mismo con informe y sin él');
 assert.equal(mio.m.x9.miedo,true,'tu VIX sí la activa');assert.notEqual(mio.reparto,sin.reparto);
 assert.equal(calma.m.x9.miedo,false);assert.equal(calma.m.x9.vix,15);
 // La Sombra «Comprar con miedo» sigue usando el cierre del informe, y así lo dice su detalle.
 assert.equal(inf.app.t("X9.cierre('2027-01')").v,45);
 // Un cierre mensual aislado no sustituye la media.
 assert.equal(inf.app.t("X9.decideWB('2026-12',4000,4000,'2026-12-22')").vix,null); // no sustituir por el último cierre
 console.log('PASS: el VIX del informe semanal no influye en la compra');
})().catch(e=>{console.error(e);process.exit(1)});
