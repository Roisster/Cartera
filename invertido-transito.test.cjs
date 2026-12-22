// «Invertido» solo cuenta órdenes ejecutadas: las pendientes o en tránsito van aparte (22/12/2026).
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(__dirname+'/index.html','utf8');
const grab=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i,'No encuentro '+a);return src.slice(i,j)};
const ap=[{id:'ap0',a:0,tipo:'aportacion',importe:3000},{id:'ap3',a:3,tipo:'aportacion',importe:1000}];
const compra=(i,eur,u,f='2026-12-22')=>[{i,s:1,f,eur,u,ts:2}];
// Cartera inicial: 100 participaciones de cada fondo a 10 € (4.000 € invertidos). El 18/12 el World vale 11 €.
function caso(lines,hechos={},mov={}){
 const SM=[{mes:'2026-12',fecha:'2026-12-04',valores:[1000,1000,1000,1000],partInicio:[100,100,100,100],hechos:{}},
  {mes:'2027-01',fecha:'2026-12-18',partInicio:[100,100,100,100],creado:1,hechos,mov}];
 const ctx={SM,MU:[],CFG:{},RR:[{mes:'2026-12',fecha:'2026-12-04',lines:[]},{mes:'2027-01',fecha:'2026-12-18',lines,hold:[1100,1000,1000,1000],B:8000}],
  VL:[{fecha:'2026-12-04',vl:[10,10,10,10]},{fecha:'2026-12-18',vl:[11,10,10,10]}],
  S70:{ISIN:['w','e','s','b'],target:()=>.8,alloc:()=>[.64,.08,.08,.2]},ST:h=>typeof h!=='string'?0:h[0]==='E'?1:2,
  fechaDe:r=>r.fecha||r.mes+'-01',vlEn:()=>({vl:[10,10,10,10]}),e2:n=>n.toFixed(2)+' €'};
 vm.createContext(ctx);
 vm.runInContext(grab('function partIni(','// Otra cartera: valor').replace('function wPlan100(){','function wPlan100(){return null;'),ctx);
 return {...ctx.ahora(),en:ctx.sinEjecutarEn};
}
const cerca=(a,b,m)=>assert(Math.abs(a-b)<1e-6,m+': '+a+' en vez de '+b);
const revisa=(n,inv,sinEj,W,m)=>{cerca(n.inv,inv,m+' · invertido');cerca(n.sinEj,sinEj,m+' · sin ejecutar');cerca(n.W,W,m+' · patrimonio');cerca(n.pnl,100,m+' · resultado');cerca(n.W-n.inv-n.sinEj,n.pnl,m+' · cuadre')};
revisa(caso(ap),4000,4000,8100,'Registradas sin enviar');
revisa(caso(ap,{ap0:'E:2026-12-21',ap3:'E:2026-12-21'}),4000,4000,8100,'Enviadas');
revisa(caso(ap,{ap0:'L:2026-12-22',ap3:'E:2026-12-21'},{ap0:compra(0,3000,3000/11)}),7000,1000,8100,'Una ejecutada');
const fin=caso(ap,{ap0:'L:2026-12-22',ap3:'L:2026-12-22'},{ap0:compra(0,3000,3000/11),ap3:compra(3,1000,100)});
revisa(fin,8000,0,8100,'Todas ejecutadas');
cerca(fin.en('2026-12-18'),4000,'El 18/12 aún no estaban ejecutadas');cerca(fin.en('2026-12-22'),0,'El 22/12 ya sí');
// Un traspaso a medias no es dinero nuevo: sigue contando como invertido.
const tr=caso([{id:'t1',de:0,a:3,tipo:'traspaso',importe:1100}],{t1:'L:2026-12-22'},{t1:[{i:0,s:-1,f:'2026-12-22',eur:1100,u:100,ts:2}]});
cerca(tr.sinEj,0,'Traspaso · sin ejecutar');cerca(tr.inv,4100,'Traspaso · invertido igual que antes del cambio');
console.log('PASS: Invertido solo cambia al ejecutarse las órdenes; resultado y patrimonio no se mueven');
