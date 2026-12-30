const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const E=require('../xp-radar2-engine.js'),V=require('../xp-radar2.js'),datos=require('../radar2.json');
const h=new Date(Math.max(Date.parse('2026-12-29T18:00:00Z'),Date.parse(datos.generado))),copia=()=>structuredClone(datos);
// Serie sintética que termina en 11/2026.
const S=x=>x.map((e,i)=>{const n=2026*12+10-(x.length-1-i);return{mes:`${Math.floor(n/12)}-${String(n%12+1).padStart(2,'0')}`,exceso:e,rel:1}});
const f={directo:true,verificado:'2026-12-29'},p=[{editor:'A',tipo:'hecho',url:'https://a.org',revisada:'2026-12-20',publicada:'2026-12-10',dato:'x'},{editor:'B',tipo:'dinero',url:'https://b.org',revisada:'2026-12-20',publicada:'2026-12-10',dato:'x'}];
const ev=(m,x={})=>E.evaluar({meses:S(m),fondo:f,pruebas:p,...x},x.h||h).estado;
test('RADAR-2: entra solo el mes del cruce y con dos editores y dinero',()=>{
 a.equal(ev([0,0,10.01]),'entrar');a.equal(ev([0,0,10]),'espera');a.equal(ev([0,11,12]),'en_marcha');a.equal(ev([0,11,5,12]),'en_marcha');a.equal(ev([15,5,12]),'en_marcha');
 a.equal(ev([0,11],{pruebas:[p[0]]}),'revisar');a.equal(ev([0,11],{pruebas:[p[1],{...p[0],editor:' b '}]}),'revisar');a.equal(ev([0,11],{pruebas:[p[0],{...p[0],editor:'C'}]}),'revisar');a.equal(ev([0,11],{pruebas:p.map(x=>({...x,revisada:'2026-11-01'}))}),'revisar');
});
test('RADAR-2: otra alarma cuenta a los 36 meses, no a los 35',()=>{const s=k=>[0,11,...Array(k-1).fill(0),11];a.equal(ev(s(36)),'entrar');a.equal(ev(s(35)),'en_marcha')});
test('RADAR-2: mes sin cerrar, datos atrasados y producto sin revisar no dan alarma',()=>{
 a.equal(ev([0,11],{h:new Date('2026-11-30T20:00:00Z'),fondo:{...f,verificado:'2026-11-01'},pruebas:p.map(x=>({...x,publicada:'2026-11-01'}))}),'sin_datos');a.equal(ev([0,11],{h:new Date('2027-01-12T00:00:00Z'),fondo:{...f,verificado:'2027-01-01'}}),'sin_datos');
 a.equal(ev([0,11],{fondo:{...f,directo:false}}),'sin_fondo');a.equal(ev([0,11],{fondo:{...f,verificado:'2026-09-01'}}),'sin_fondo');
});
test('RADAR-2: escalones, salida del 15 %, 36 meses y tope del 10 %',()=>{const q={relEntrada:1,meses:3,completa:false},s=(x,r)=>E.seguir({...q,...x},r).accion;
 a.equal(s({},.84),'salir');a.equal(s({},.85),'mantener');a.equal(s({meses:6},1.01),'completar');a.equal(s({meses:6},1),'salir');a.equal(s({meses:9,completa:true},.9),'mantener');a.equal(s({meses:36,completa:true},2),'salir');a.equal(s({},NaN),'sin_datos');
 a(E.cupo(9,1));a(!E.cupo(51,1));a(!E.cupo(null,1));
});
// Este archivo cambia cada día: se comprueba la forma, no los valores.
test('RADAR-2: archivo publicado válido, con el dato del día y sin precios',()=>{
 const d=E.validar(copia(),V.isin,h);a(d.temas.length>=1&&d.temas.length<=E.R.temas);a(d.temas.every(t=>E.vigente(t,h)));
 a(d.temas.every(t=>t.meses.every(m=>Object.keys(m).join()==='mes,exceso,rel')&&Object.keys(t.hoy).join()==='fecha,exceso,rel'));
 a(d.temas.every(t=>E.diario(t,h).estado!=='sin_dia'));
});
test('RADAR-2: el dato diario avisa, pero solo el cierre del mes da la alarma',()=>{
 const t=(m,e,x={})=>({meses:S(m),fondo:f,pruebas:p,hoy:{fecha:'2026-12-28',exceso:e,rel:1,...x}}),v=(...z)=>E.diario(t(...z),new Date('2026-12-29T18:00:00Z')).estado;
 a.equal(v([0,0],10.01),'provisional');a.equal(v([0,0],10),'al_dia');a.equal(v([0,11],12),'al_dia');a.equal(v([0,11,5],12),'al_dia');a.equal(E.evaluar(t([0,0],40),h).estado,'espera');
 a.equal(v([0,0],12,{fecha:'2026-12-22'}),'atrasado');a.equal(v([0,0],12,{fecha:'2026-12-30'}),'atrasado');a.equal(v([0,0],12,{fecha:'2026-11-30'}),'sin_dia');a.equal(v([0,0],NaN),'sin_dia');
});
test('RADAR-2: una fuente en contra se enseña y no cuenta para entrar',()=>{a.equal(ev([0,11],{pruebas:[p[1],{...p[0],tipo:'contra'}]}),'revisar')});
test('RADAR-2: un tema sin fuente de 90 días o solo con fuentes contrarias se retira',()=>{const q=(x,y=0)=>[{...p[0],publicada:x},{...p[1],publicada:y||x}],k={h:new Date('2026-12-29T00:00:00Z')};
 a.equal(ev([0,0],{...k,pruebas:q('2026-09-30')}),'espera');a.equal(ev([0,11],{...k,pruebas:q('2026-09-29')}),'caducado');a.equal(ev([0,11],{...k,pruebas:p.map(x=>({...x,tipo:'contra'}))}),'caducado');a.equal(ev([0,11],{...k,pruebas:[]}),'caducado');});
test('RADAR-2: el estado en pantalla sigue al dato del día',()=>{const h=new Date('2026-12-29T18:00:00Z'),v=(m,e)=>{const d=copia();d.temas=d.temas.slice(0,1);d.mes='2026-11';d.cambios=[];d.sombra=[];d.generado='2026-12-29T17:00:00Z';Object.assign(d.temas[0],{meses:S(m),hoy:{fecha:'2026-12-28',exceso:e,rel:1},fondo:{...d.temas[0].fondo,verificado:'2026-12-29'},pruebas:p});return V.html(E.validar(d,V.isin,h),h).match(/radar2-state (\w+)/)[1]};
 a.equal(v([15,5],16.6),'en_marcha');a.equal(v([0,5],16.6),'provisional');a.equal(v([0,11,12],3),'espera');a.equal(v([0,11],3),'entrar')});
test('RADAR-2: rechaza datos alterados',()=>{for(const c of[d=>d.temas[0].hoy.fecha='2020-01-01',d=>d.temas[0].hoy.rel=0,d=>d.temas[0].hoy=null,d=>delete d.cambios,d=>delete d.temas[0].pruebas[0].publicada,d=>d.temas[0].pruebas[0].publicada='2099-01-01',d=>d.temas=Array.from({length:11},(_,i)=>({...d.temas[0],id:'t'+i})),d=>d.temas[0].fondo.isin='IE00BM67HQ31',d=>d.temas[0].fondo.ficha='javascript:alert(1)',d=>d.temas[0].meses.splice(5,1),d=>d.temas[0].meses.pop(),d=>d.temas[0].meses[3].rel=0,d=>d.generado='2099-02-01T00:00:00Z',d=>d.temas[1].id=d.temas[0].id,d=>d.sombra.push({tema:'x'}),d=>d.sombra.push({tema:'agua',entrada:'2099-01-04',relEntrada:1,completa:false,salida:null})]){const d=copia();c(d);a.throws(()=>E.validar(d,V.isin,h))}});
test('RADAR-2: pantalla segura, sombra visible y sin acceso a cartera u órdenes',()=>{
 const d=copia();d.temas[0].problema='<img src=x>';d.temas.find(t=>t.id==='agua').hoy.rel=1;d.sombra.push({tema:'agua',entrada:'2026-08-03',relEntrada:1.1,completa:false,salida:null});const t=V.html(E.validar(d,V.isin,h),h);
 a(!t.includes('<img'));a.match(t,/sin dinero real/);a.match(t,/−?-?9,1 % frente al Mundo/);a.match(t,/No está demostrado que gane dinero/);
 for(const n of['xp-radar2.js','xp-radar2-engine.js'])a(!/localStorage|indexedDB|S70|XpPlan|NOW\b/.test(fs.readFileSync(path.join(__dirname,'..',n),'utf8')));
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),sw=fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8');
 for(const n of['xp-radar2-engine.js?v=4','xp-radar2.js?v=4']){a(html.includes(n));a(sw.includes(n))}a(sw.includes('./radar2.json'));a(!t.includes('<details'));a(!/Informe de noticias|id="radar-content"/.test(html));a(html.indexOf('xp-radar2-engine.js')<html.indexOf('xp-radar2.js'));
});
