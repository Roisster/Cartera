// Fallos menores de la app: aviso de la orden, doble toque, informe semanal, hora de Madrid, frontera y textos.
const fs=require('node:fs'),path=require('node:path'),{test}=require('node:test'),assert=require('node:assert/strict'),{webcrypto,createHash}=require('node:crypto'),vm=require('node:vm'),{cargar,cartera}=require('./app-simulada.cjs');
const html=fs.readFileSync(process.env.INDEX||path.join(__dirname,'../index.html'),'utf8'),diez=[10,10,10,10];
test('Aviso de la orden: cada fondo con el VL de su propio calendario',async()=>{
 const a=await cargar({datos:cartera({vl:{'2026-12-18':diez}})});await a.carga('Previsión informativa de VL de compras');
 const i=html.indexOf('function vlPrevistos(');assert(i>0,'el aviso usa el calendario de cada fondo');vm.runInContext(html.slice(i,html.indexOf('function pintar(',i)),a.g);
 const K=a.g.XpCortesVL,t=vm.runInContext("vlPrevistos('2026-12-28')",a.g),dd=x=>x.slice(8)+'/'+x.slice(5,7);
 K.funds.forEach((f,j)=>{const e=K.estimate(j,'2026-12-28','antes');assert(t.includes('→ '+dd(e.vl)),f.name+': '+t)});
 assert(!html.includes('entrará al VL de la sesión siguiente'),'ya no promete el mismo día para todos');
});
test('Aviso de la orden: se renueva al cambiar de día',async()=>{
 const a=await cargar({datos:cartera({vl:{'2026-12-18':diez}}),hoy:'2026-12-28T20:00:00Z'});let n=0;a.g.xpPintaMes=()=>n++;
 assert.equal(a.t('siCambiaDia()'),false);a.t('{const R=Date,D=9*36e5;globalThis.Date=class extends R{constructor(...x){if(x.length)super(...x);else super(R.now()+D)}static now(){return R.now()+D}}}');
 assert.equal(a.t('siCambiaDia()'),true);assert.equal(n,1);
});
test('Analizar: un doble toque no duplica los pasos',async()=>{
 const a=await cargar({datos:cartera({vl:{'2026-12-18':diez}})});await a.carga('MERCADO94=');
 const cola=[],caja=a.$('pz94R');a.g.setTimeout=f=>(cola.push(f),1);a.$('pz94A').value='1000';
 const dibuja=async veces=>{cola.length=0;for(let i=0;i<veces;i++)await a.$('pz94B').emite('click');while(cola.length)cola.shift()();return caja.hijos.length};
 const uno=await dibuja(1);assert(uno>3);assert.equal(await dibuja(2),uno);
});
test('Informe semanal: borrarlo es definitivo y vale hasta el final del día que dice',async()=>{
 const r={tipo:'informe_motor',version:2,id:'x',generado:'2026-12-21T06:00:00Z',valido_hasta:'2026-12-28',bolsa:[],fondos_candidatos:[]};r.huella=createHash('sha256').update(JSON.stringify(r)).digest('hex');
 const abre=async(hoy,datos)=>{const a=await cargar({datos:datos||cartera({vl:{'2026-12-18':diez}}),hoy});Object.assign(a.g,{crypto:webcrypto,TextEncoder,fetch:async()=>({ok:true,json:async()=>structuredClone(r)}),mp91:a.g.mp91});a.g.setTimeout=(f,ms)=>setTimeout(f,Math.min(ms,5));a.g.document.getElementById=id=>id==='inf101'?null:a.$(id);
  await a.carga('URL101=');await new Promise(r=>setTimeout(r,60));return a};
 let a=await abre('2026-12-28T22:30:00Z');assert.equal((await a.g.mp101.valida(r)).vigente,true,'el 28/12 a las 23:30 sigue valiendo');
 a=await abre('2026-12-28T23:30:00Z');assert.equal((await a.g.mp101.valida(r)).vigente,false,'el 29/12 ya no');
 a=await abre('2026-12-22T09:00:00Z');assert(a.g.mp101.estado(),'el publicado entra solo');
 await a.$('inf101X').emite('click');await new Promise(r=>setTimeout(r,30));assert.equal(a.g.mp101.estado(),null);
 a=await abre('2026-12-22T10:00:00Z',a.datos());assert.equal(a.g.mp101.estado(),null,'al reabrir no vuelve');
 await a.$('inf101B').emite('click');await new Promise(r=>setTimeout(r,60));assert(a.g.mp101.estado(),'vuelve si tú lo pides');
});
test('Hora: a las 00:30 de Madrid ya es el día siguiente',async()=>{
 const a=await cargar({datos:cartera({vl:{'2026-12-18':diez}}),hoy:'2026-12-22T23:30:00Z'}); // 23/12, 00:30 en Madrid
 a.g.__f={id:'p',nombre:'P',coste:100,alt:{modalidad:'prestamo',estado:'curso',fin:'2026-12-23',cobros:[]}};assert.equal(a.t('altRes(__f).dias'),0);
 assert(!/new Date\(\)\.toISOString\(\)\.slice\(0,\s*10\)/.test(html),'ninguna fecha de «hoy» sale en hora UTC');
});
test('Frontera: un mes sin cierre se dice y no detiene los siguientes',async()=>{
 const a=await cargar({datos:cartera({vl:{'2026-11-30':diez,'2027-01-29':[11,11,11,10],'2027-02-26':[12,12,12,10]}}),hoy:'2027-03-02T09:00:00Z'});a.t('fro99()');
 const I=JSON.parse(a.t('JSON.stringify(FR99I)'));assert(I.tuyos.includes('2027-02'),JSON.stringify(I));assert(I.faltan.includes('2026-12'));
});
test('Textos: sin &amp; a la vista, sin pasos pendientes falsos y con el estado al día',()=>{
 assert(!html.includes('Faltan los pasos «Estado de la bolsa» y «Miedo del mercado»'));assert(!html.includes('R92 · 14/12/2026 · 217 pp.'));
 assert(!/TER '\+nf\(c\.ter,2\)\+' % · '\+h\(/.test(html),'el motivo no se escapa dos veces');
 const v=/motor-xperity-robo-v(\d+)/.exec(fs.readFileSync(path.join(path.dirname(process.env.INDEX||path.join(__dirname,'../index.html')),'sw.js'),'utf8'))[1];assert(html.includes('<dt>App</dt><dd>v'+v+' ·'),'«Estado del proyecto» dice la versión publicada');assert(html.includes('version_web:'+v+','),'la exportación lleva la versión publicada');
});
test('Crédito: el aviso de caducidad está a la vista',async()=>{
 for(const [hoy,re] of [['2026-12-22T09:00:00Z',/renovarla antes del 18\/01\/2027/],['2027-01-19T09:00:00Z',/ATENCIÓN.*caducada/]]){const a=await cargar({datos:cartera({vl:{'2026-12-18':diez}}),hoy});assert.match(a.t('xpcCad()'),re)}
});
test('Fronteras continuas · pesos, límites y máximo Sharpe analítico',async()=>{
 const a=await cargar({datos:cartera({}),hoy:'2026-12-23T09:00:00Z'});
 const ok=a.t(`(()=>{fro99();
 const {libre,cinco,mu,cov}=FR;
 for(const [f,min] of [[libre,0],[cinco,.05]]){
  if(f.limite(.01)!==null)return false;
  for(const [s,m,...w] of [...f.curva,f.estrella]){
   const h=stFR(w);
   if(w.some(x=>x<min-1e-10)||Math.abs(w.reduce((a,b)=>a+b)-1)>1e-9||Math.abs(s-h.vol)>1e-10||Math.abs(m-h.mu)>1e-10||h.sharpe>stFR(f.estrella.slice(2)).sharpe+1e-9)return false;
  }
 }
 const ref=frontera75([.06,.08,.04,.05],mu.map((_,i)=>mu.map((_,j)=>i===j?.01:0)),0,.02);
 return ref.estrella.slice(2).every((x,i)=>Math.abs(x-[4,6,2,3][i]/15)<1e-9)&&cinco.curva.every(([s,m])=>libre.limite(s)[1]+1e-10>=m);
 })()`);
 assert.equal(ok,true);
});
test('Frontera · corrección sin cambio de fecha e inicio incompleto',async()=>{
 const a=await cargar({datos:cartera({}),hoy:'2026-12-31T23:01:00Z'});
 assert.equal(a.t("OWN=Array.from({length:4},()=>[{fecha:'2026-11-30',vl:100},{fecha:'2026-12-31',vl:101}]);fro99();FR.n"),284);
 const m=a.t('FR.mu[0]');
 assert.ok(Math.abs(a.t('OWN[0][1].vl=102;fro99();FR.mu[0]')-m-.12/284)<1e-10);
 assert.equal(a.t("OWN[0][0].fecha='2026-12-03';fro99();FR.n"),283);
});
test('CPPI 70 · extremos de cierres con su base ajustada, sin fines de semana ni series incompletas',async()=>{
 const a=await cargar({datos:cartera({}),hoy:'2026-12-23T09:00:00Z'});
 const serie=[['04',400,100],['07',98,100],['08',202,200],['09',250,0],['10',null,100],['11',196,200],['12',10,100],['13',800,100]].map(([dia,W,S])=>({f:'2026-12-'+dia,W,S,B:999}));
 const run=s=>a.t('rango76('+JSON.stringify(s)+')');
 run(serie);
 assert.equal(a.$('low76').style.left,'68%');
 assert.equal(a.$('high76').style.left,'71%');
 assert.match(a.$('range76').innerHTML,/−2,00 %.*07\/12\/2026.*\+1,00 %.*08\/12\/2026/);
 run([serie[1]]);assert.equal(a.$('high76').hidden,true);
 run([{...serie[1],W:10},{...serie[2],W:300}]);
 assert.equal(a.$('low76').style.left,'0%');assert.equal(a.$('high76').style.left,'100%');
 run([]);assert.equal(a.$('low76').hidden,true);assert.equal(a.$('high76').hidden,true);
});
