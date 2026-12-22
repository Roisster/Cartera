// Fallo 20: con pocos episodios abiertos a la vez, el P90 casi nunca se puede fijar. La app dice hasta dónde llega el dato («posterior al…») y la calibración puede empezar.
const assert=require('node:assert/strict'),{cargar,cartera}=require('./app-simulada.cjs');
// 52 caídas inventadas del 6 % con recuperaciones de 6 a 20 sesiones y, al final, una caída abierta.
const filas=()=>{const V=[100];let max=100;for(let k=0;k<52;k++){const n=6+(k*7)%15;V.push(max*.97,max*.94);for(let i=1;i<=n;i++)V.push(max*(.94+.0601*i/n));max=V.at(-1);V.push(max*1.0001);max=V.at(-1);if(k===51)V.push(max*.97,max*.94,max*.941)}
 const out=[];let t=Date.parse('2026-12-07');for(const v of V){while([0,6].includes(new Date(t).getUTCDay()))t+=864e5;out.push({f:new Date(t).toISOString().slice(0,10),W:v,B:100});t+=864e5}return out};
(async()=>{
 const a=await cargar({datos:cartera({vl:{'2026-12-18':[10,10,10,10]}})});await a.carga('XP-REC visual experimental');const g=a.g,R=filas(),hoy=R.at(-1).f;g.__r=R;
 const api=Object.values(g).find(x=>x&&x.series&&x.episodes&&x.km);assert(api,'motor de recuperación');g.__api=api;
 const s=g.XpRecVisual.evaluate(R,api,hoy);assert.equal(s.a.gate,true,'hay histórico suficiente: '+JSON.stringify(s.a.coverage)+s.block);
 assert(s.dates[0]&&s.dates[1],'P10 y mediana');assert.equal(s.dates[2],null,'el P90 no es identificable con esta muestra');
 assert(s.p90min>s.dates[1],'se dice a partir de cuándo caería el P90');
 // La calibración registra el episodio con lo que hay y, al cerrarse, puntúa la mediana sin inventar la cobertura.
 const m=new Map(),st={getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v)},C=g.XpRecCalibracion;
 assert.equal(C.track(s,st,hoy).episodiosRegistrados,1,'la calibración empieza con la mediana');
 console.log('PASS: el intervalo y la calibración pueden llegar a mostrarse');
})().catch(e=>{console.error(e);process.exit(1)});
