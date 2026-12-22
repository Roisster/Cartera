// N6: XP-REC y las recuperaciones miden solo el dinero ejecutado, como la línea de Inicio. Datos ficticios.
const test=require('node:test'),assert=require('node:assert/strict');
const {cargar,cartera,registra,toca}=require('./app-simulada.cjs');
const mes='2027-01',J=x=>JSON.parse(JSON.stringify(x)),v=x=>[x,x,x,x],cerca=(a,b,m)=>assert(Math.abs(a-b)<1e-9,(m||'')+': '+a+' frente a '+b);
const base=()=>{const h=cartera({vl:{'2026-12-07':v(10),'2026-12-18':v(10)}});h.s70meses['2026-12'].fecha='2026-12-07';delete h.vl['2026-12-04'];return h};
const cierre=(f,x)=>({fecha:f,vl:v(x),propios:[0,1,2,3],otros:{},ts:1});
const medidas="(()=>{const F=homeSeries142(false),r=XpRecovery.series(filasRec114(F));return{motivo:r.reason,rec:r.points.map(p=>p.value/100),un:homeUnits114(F),f:F.map(q=>q.f)}})()";
const viejo="(()=>{const F=homeSeries142(false),r=XpRecovery.series(F);return{motivo:r.reason,rec:r.points.map(p=>p.value/100),un:homeUnits114(F),f:F.map(q=>q.f)}})()";
const mide=a=>J(a.t("typeof filasRec114==='function'")?a.t(medidas):a.t(viejo));
test('N6 · 4.000 € en tránsito no diluyen la subida del Núcleo',async()=>{
 const a=await cargar({datos:base(),hoy:'2026-12-21T09:00:00Z'});await registra(a,4000,101);await toca(a,mes,'ap0','env');
 const d=a.datos();d.vl['2026-12-21']=cierre('2026-12-21',10.1);
 const b=await cargar({datos:d,hoy:'2026-12-21T20:00:00Z'}),m=mide(b);assert.equal(m.motivo,'');
 cerca(m.rec.at(-1),1.01,'XP-REC');cerca(m.un.at(-1),1.01,'recuperaciones');
});
test('N6 · ejecutar la orden no es ganar, ni corta el seguimiento si ese día falta un cierre',async()=>{
 const a=await cargar({datos:base(),hoy:'2026-12-21T09:00:00Z'});await registra(a,600,101);await toca(a,mes,'ap0','env');
 const d=a.datos();d.carteras={sat:{id:'sat',nombre:'Satélite',tipo:'Fondos',creado:1,fondos:[{id:'x',nombre:'X',part:10,coste:100}]}};
 for(const f of ['2026-12-07','2026-12-18'])d.vl[f].otros={x:10};
 d.vl['2026-12-22']=cierre('2026-12-22',10);d.vl['2026-12-23']={...cierre('2026-12-23',10.1),otros:{x:10.1}};
 const b=await cargar({datos:d,hoy:'2026-12-23T20:00:00Z'});await toca(b,mes,'ap0','liq',{eur:'600',n:'60',f:'2026-12-22'});
 const m=mide(b);assert.equal(m.motivo,'');assert(Math.abs(m.rec.at(-1)-1.01)<.002,'XP-REC '+m.rec.at(-1));assert(Math.abs(m.un.at(-1)-1.01)<.002,'recuperaciones '+m.un.at(-1));
});
