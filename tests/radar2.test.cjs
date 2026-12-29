const {test}=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path');
const E=require('../xp-radar2-engine.js'),V=require('../xp-radar2.js'),datos=require('../radar2.json');
const h=new Date('2026-12-29T18:00:00Z'),copia=()=>structuredClone(datos);
// Serie sintética que termina en 11/2026.
const S=x=>x.map((e,i)=>{const n=2026*12+10-(x.length-1-i);return{mes:`${Math.floor(n/12)}-${String(n%12+1).padStart(2,'0')}`,exceso:e,rel:1}});
const f={directo:true,verificado:'2026-12-29'},p=[{editor:'A',tipo:'hecho',url:'https://a.org',revisada:'2026-12-20',dato:'x'},{editor:'B',tipo:'dinero',url:'https://b.org',revisada:'2026-12-20',dato:'x'}];
const ev=(m,x={})=>E.evaluar({meses:S(m),fondo:f,pruebas:p,...x},x.h||h).estado;
test('RADAR-2: entra solo el mes del cruce y con dos editores y dinero',()=>{
 a.equal(ev([0,0,10.01]),'entrar');a.equal(ev([0,0,10]),'espera');a.equal(ev([0,11,12]),'en_marcha');a.equal(ev([0,11,5,12]),'en_marcha');a.equal(ev([15,5,12]),'en_marcha');
 a.equal(ev([0,11],{pruebas:[]}),'revisar');a.equal(ev([0,11],{pruebas:[p[1],{...p[0],editor:' b '}]}),'revisar');a.equal(ev([0,11],{pruebas:[p[0],{...p[0],editor:'C'}]}),'revisar');a.equal(ev([0,11],{pruebas:p.map(x=>({...x,revisada:'2026-11-01'}))}),'revisar');
});
test('RADAR-2: otra alarma cuenta a los 36 meses, no a los 35',()=>{const s=k=>[0,11,...Array(k-1).fill(0),11];a.equal(ev(s(36)),'entrar');a.equal(ev(s(35)),'en_marcha')});
test('RADAR-2: mes sin cerrar, datos atrasados y producto sin revisar no dan alarma',()=>{
 a.equal(ev([0,11],{h:new Date('2026-11-30T20:00:00Z'),fondo:{...f,verificado:'2026-11-01'}}),'sin_datos');a.equal(ev([0,11],{h:new Date('2027-01-12T00:00:00Z'),fondo:{...f,verificado:'2027-01-01'}}),'sin_datos');
 a.equal(ev([0,11],{fondo:{...f,directo:false}}),'sin_fondo');a.equal(ev([0,11],{fondo:{...f,verificado:'2026-09-01'}}),'sin_fondo');
});
test('RADAR-2: escalones, salida del 15 %, 36 meses y tope del 10 %',()=>{const q={relEntrada:1,meses:3,completa:false},s=(x,r)=>E.seguir({...q,...x},r).accion;
 a.equal(s({},.84),'salir');a.equal(s({},.85),'mantener');a.equal(s({meses:6},1.01),'completar');a.equal(s({meses:6},1),'salir');a.equal(s({meses:9,completa:true},.9),'mantener');a.equal(s({meses:36,completa:true},2),'salir');a.equal(s({},NaN),'sin_datos');
 a(E.cupo(9,1));a(!E.cupo(51,1));a(!E.cupo(null,1));
});
test('RADAR-2: archivo publicado válido, sin alarmas a cierre de noviembre y sin precios',()=>{
 const d=E.validar(copia(),V.isin,h);a.equal(d.temas.length,7);a(d.temas.every(t=>['espera','en_marcha'].includes(E.evaluar(t,h).estado)));a.equal(E.evaluar(d.temas.find(t=>t.id==='ciber'),h).estado,'en_marcha');a.equal(d.sombra.length,0);
 a(d.temas.every(t=>t.meses.every(m=>Object.keys(m).join()==='mes,exceso,rel')));
});
test('RADAR-2: rechaza datos alterados',()=>{for(const c of[d=>d.temas[0].fondo.isin='IE00BM67HQ31',d=>d.temas[0].fondo.ficha='javascript:alert(1)',d=>d.temas[0].meses.splice(5,1),d=>d.temas[0].meses.pop(),d=>d.temas[0].meses[3].rel=0,d=>d.generado='2027-02-01T00:00:00Z',d=>d.temas[1].id=d.temas[0].id,d=>d.sombra.push({tema:'x'}),d=>d.sombra.push({tema:'agua',entrada:'2027-01-04',relEntrada:1,completa:false,salida:null})]){const d=copia();c(d);a.throws(()=>E.validar(d,V.isin,h))}});
test('RADAR-2: pantalla segura, sombra visible y sin acceso a cartera u órdenes',()=>{
 const d=copia();d.temas[0].problema='<img src=x>';d.sombra.push({tema:'agua',entrada:'2026-08-03',relEntrada:1.1,completa:false,salida:null});const t=V.html(E.validar(d,V.isin,h),h);
 a(!t.includes('<img'));a.match(t,/sin dinero real/);a.match(t,/−?-?9,1 % frente al Mundo/);a.match(t,/No está demostrado que gane dinero/);
 for(const n of['xp-radar2.js','xp-radar2-engine.js'])a(!/localStorage|indexedDB|S70|XpPlan|NOW\b/.test(fs.readFileSync(path.join(__dirname,'..',n),'utf8')));
 const html=fs.readFileSync(path.join(__dirname,'../index.html'),'utf8'),sw=fs.readFileSync(path.join(__dirname,'../sw.js'),'utf8');
 for(const n of['xp-radar2-engine.js?v=1','xp-radar2.js?v=1']){a(html.includes(n));a(sw.includes(n))}a(sw.includes('./radar2.json'));a(html.indexOf('xp-radar2-engine.js')<html.indexOf('xp-radar2.js'));
});
