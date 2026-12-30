/* NEURAL-CONTEXT, solo Shadow. Lee VL públicos y su propio cuaderno local; no conoce cartera, órdenes, S70/VIX ni BRAIN. */
(function(host,factory){const api=factory();if(typeof module==='object'&&module.exports)module.exports=api;else host.XPNeuralContext=api})(typeof globalThis==='undefined'?this:globalThis,function(){
'use strict';
const STORE='xpneuralcontext.shadow.v1',H=5,VENTANA=260,DESDE='2025-01-01',MAX_DIAS=10,CALENDARIO='2026-12-30';
// Cada previsión guarda la versión del calendario: si cambia, hay que dar otro nombre y conservar este para poder revisar las antiguas.
// Laborables sin VL previstos: tools/neural-context/activacion/calendarios_2027.json (la prueba exige que coincidan). Ninguno está confirmado.
const VANGUARD={cerrados:['2026-12-25','2027-01-01','2027-03-26','2027-12-27'],dudosos:[],hasta:'2027-12-31'};
const FONDOS=[
 {n:'World',isin:'IE000ZYRH0Q7',cal:{cerrados:['2026-12-25','2026-12-28','2027-01-01','2027-01-18','2027-02-15','2027-03-26','2027-03-29','2027-05-03','2027-05-31','2027-06-18','2027-07-05','2027-08-30','2027-09-06','2027-11-25','2027-12-24','2027-12-27','2027-12-28'],dudosos:['2026-12-24','2026-12-31','2027-12-31'],hasta:'2027-12-31'}},
 {n:'Emergentes',isin:'IE000QAZP7L2',cal:{cerrados:['2026-12-25','2026-12-28','2027-01-01','2027-03-26','2027-03-29','2027-05-03','2027-05-31','2027-08-30','2027-12-27','2027-12-28'],dudosos:['2026-12-24','2026-12-31','2027-06-18','2027-12-24','2027-12-31'],hasta:'2027-12-31'}},
 {n:'Small-Cap',isin:'IE00B42W4L06',cal:VANGUARD},
 {n:'Global Bond',isin:'IE00B18GC888',cal:VANGUARD}];
const dia=d=>Date.parse(d+'T00:00:00Z')/864e5,iso=n=>new Date(n*864e5).toISOString().slice(0,10);
const esDia=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(dia(d))&&iso(dia(d))===d;
const vale=v=>typeof v==='number'&&Number.isFinite(v)&&v>0;
const sg=x=>1/(1+Math.exp(-Math.max(-30,Math.min(30,x)))),sp=x=>Math.max(0,x)+Math.log1p(Math.exp(-Math.abs(x)));
const mul=(x,w,b)=>b.map((c,j)=>x.reduce((s,v,i)=>s+v*w[i][j],c));
const media=a=>a.reduce((s,v)=>s+v,0)/a.length,sd=a=>{const m=media(a);return Math.sqrt(media(a.map(v=>(v-m)**2)))};
/** Cálculo completo: q son cinco sesiones × [Q10,Q50,Q90] del cambio logarítmico, igual que registro/modelo.py; capas guarda lo que pasa por dentro. */
function calcula(red,vl,f){
 if(vl.length!==VENTANA||!vl.every(vale))throw Error('Hacen falta 260 VL');
 const l=vl.map(Math.log),r=l.map((v,i)=>i?v-l[i-1]:0),n=l.length,S=[];
 for(let i=n-24;i<n;i++)S.push([r[i],l[i]-l[i-5],l[i]-l[i-15],l[i]-l[i-30],l[i]-l[i-60],Math.max(sd(r.slice(i-19,i+1)),.0005),sd(r.slice(i-59,i+1)),l[i]-Math.max(...l.slice(i-59,i+1))]);
 const m=k=>S[0].map((_,j)=>media(S.slice(-k).map(q=>q[j])));
 const x=[0,1,2,3].map(i=>+(i===f)).concat(S[23],m(4),m(12),m(24)).map((v,i)=>Math.max(-6,Math.min(6,(v-red.mean[i])/red.std[i])));
 const capas=[],Q=Array.from({length:H},()=>[0,0,0]);
 for(const w of red.miembros){
  const z=x.map((v,i)=>2*v*sg(v*w.Wg[i]+w.bg[i])),a=mul(z,w.W1,w.b1).map(Math.tanh),b=mul(a,w.W2,w.b2).map(Math.tanh),o=mul(a.map((v,i)=>v+.5*b[i]),w.W3,w.b3);
  capas.push({z,a,b,centro:Array.from({length:H},(_,h)=>o[4*h])});
  for(let h=0;h<H;h++){const c=o[4*h];[c-sp(o[4*h+1]),c,c+sp(o[4*h+2])].forEach((v,k)=>Q[h][k]+=v/red.miembros.length)}
 }
 const q=Q.map((a,h)=>a.map(v=>v*S[23][5]*Math.sqrt(h+1)));
 if(!q.every(a=>a.every(v=>Number.isFinite(v)&&Math.abs(v)<1)&&a[0]<a[1]&&a[1]<a[2]))throw Error('Cuantiles no válidos');
 return {q,capas};
}
const predice=(red,vl,f)=>calcula(red,vl,f).q;
/** Sesiones previstas. Fuera del periodo con calendario no se inventa: devuelve null en su lugar. */
function objetivos(origen,cal){
 const r=[];let d=dia(origen);
 while(r.length<H){d++;const x=iso(d);if(x>cal.hasta){r.push(null);continue}
  if([0,6].includes(new Date(d*864e5).getUTCDay())||cal.cerrados.includes(x))continue;r.push(x)}
 return r;
}
/** Última hora admitida para emitir: 23:00 UTC del día anterior, como el registro. */
const limite=d=>dia(d)*864e5-36e5;
/** Actividad real de la red con los últimos VL. Cada enlace es |señal × peso|: mide cuánto pasa por él, no una causa. */
function actividad(red,serie,f){
 const s=serie.slice(-VENTANA);if(s.length<VENTANA||hueco(s))return null;
 let c;try{c=calcula(red,s.map(x=>x[1]),f).capas}catch(_){return null}
 const n=c[0].a.length,datos=Array(8).fill(0),tramos=Array(4).fill(0),A=Array.from({length:8},()=>[]),B=[],D=[],uno=[],dos=[];
 c.forEach((m,r)=>{const w=red.miembros[r];uno.push(...m.a);dos.push(...m.b);
  for(let k=0;k<n;k++){const e=Array(8).fill(0);for(let i=4;i<36;i++){const v=Math.abs(m.z[i]*w.W1[i][k]),j=(i-4)%8;e[j]+=v;datos[j]+=v;tramos[(i-4)/8|0]+=v}e.forEach((v,j)=>A[j].push(v));
   m.a.forEach((v,i)=>B.push([r*n+i,r*n+k,Math.abs(v*w.W2[i][k])]));
   for(let h=0;h<H;h++){D.push([1,r*n+k,h,Math.abs(.5*m.b[k]*w.W3[k][4*h])]);D.push([0,r*n+k,h,Math.abs(m.a[k]*w.W3[k][4*h])])}}});
 const parte=a=>{const t=a.reduce((x,y)=>x+y,0)||1;return a.map(v=>100*v/t)};
 return {uno,dos,salida:Array.from({length:H},(_,h)=>media(c.map(m=>m.centro[h]))),entradaUno:A,unoDos:B,aSalida:D,datos:parte(datos),tramos:parte(tramos)};
}
/** Une la serie pública incluida en la app con los cierres oficiales. Un VL oficial que contradice la serie bloquea el fondo. */
function une(base,oficial,hoy){
 const m=new Map();let conflicto=null;
 for(const [d,v] of base||[])if(esDia(d)&&d>=DESDE&&d<hoy&&vale(v))m.set(d,v);
 for(const [d,v] of Object.entries(oficial||{})){if(!esDia(d)||d<DESDE||d>=hoy||!vale(v))continue;if(m.has(d)&&Math.abs(m.get(d)-v)>.0005)conflicto=d;m.set(d,v)}
 return {serie:[...m].sort((a,b)=>a[0]<b[0]?-1:1),conflicto};
}
function hueco(s){for(let i=1;i<s.length;i++)if(dia(s[i][0])-dia(s[i-1][0])>MAX_DIAS)return true;return false}
/** Pronóstico con lo conocido hasta el corte; {falta} explica por qué no lo hay. */
function pronostica(red,serie,f,hoy){
 const s=serie.slice(-VENTANA);if(s.length<VENTANA)return {falta:'Faltan VL: '+s.length+' de '+VENTANA};
 if(hueco(s))return {falta:'Hueco de más de 10 días en los VL'};
 const [origen,base]=s.at(-1);if(hoy&&dia(hoy)-dia(origen)>MAX_DIAS)return {falta:'Último VL con más de 10 días'};
 try{return {origen,base,q:predice(red,s.map(x=>x[1]),f),fechas:objetivos(origen,FONDOS[f].cal)}}catch(e){return {falta:e.message}}
}
function lee(store){try{const x=JSON.parse(store.getItem(STORE)||'{}');return x&&typeof x==='object'&&!Array.isArray(x)?x:null}catch(_){return null}}
const SIN_CORTE='falta el VL de su corte';
const claves=(x,k)=>x&&typeof x==='object'&&!Array.isArray(x)&&Object.keys(x).sort().join()===k;
const ident=(modelo,isin,origen)=>[modelo,isin,origen].join('|');
/** Revisa una previsión guardada sin fiarse de lo que dice de sí misma. Devuelve null si es coherente o el motivo para no usarla.
 *  Con modelo y serie, además, vuelve a calcularla. No detecta una hora falsa pero posible: el cuaderno local no está sellado. */
function revisa(e,{id,modelo,serie,ahora}={}){
 if(!claves(e,'base,calendario,emitida,isin,modelo,origen,sesiones')||typeof e.modelo!=='string'||!esDia(e.origen)||!vale(e.base))return 'forma no válida';
 const f=FONDOS.findIndex(x=>x.isin===e.isin);if(f<0||e.calendario!==CALENDARIO||modelo&&e.modelo!==modelo.id||id!==undefined&&id!==ident(e.modelo,e.isin,e.origen))return 'identificación no válida';
 const t=typeof e.emitida==='string'?Date.parse(e.emitida):NaN;if(!Number.isFinite(t)||new Date(t).toISOString()!==e.emitida)return 'hora no válida';
 const d0=dia(e.origen)*864e5;if(t<d0+792e5||t>d0+(MAX_DIAS+2)*864e5||ahora!==undefined&&t>ahora+12e4)return 'hora incompatible con el corte';
 if(!Array.isArray(e.sesiones)||e.sesiones.length!==H)return 'sesiones no válidas';
 const F=objetivos(e.origen,FONDOS[f].cal);
 for(let i=0;i<H;i++){const x=e.sesiones[i];
  if(!claves(x,'fecha,h,valida,vl')||x.h!==i+1||x.fecha!==F[i])return 'fechas no válidas';
  if(!Array.isArray(x.vl)||x.vl.length!==3||!x.vl.every(vale)||!(x.vl[0]<x.vl[1]&&x.vl[1]<x.vl[2]))return 'cuantiles no válidos';
  if(x.valida!==(!!F[i]&&t<limite(F[i])))return 'plazo no válido'}
 if(!e.sesiones.some(x=>x.valida))return 'plazo no válido';
 if(modelo&&serie){const k=serie.findIndex(x=>x[0]===e.origen);
  if(k<0)return SIN_CORTE;
  if(Math.abs(serie[k][1]-e.base)>.0005)return 'el VL de su corte ha cambiado';
  const p=pronostica(modelo.red,serie.slice(0,k+1),f);
  if(p.falta||p.q.some((q,i)=>q.some((v,j)=>Math.abs(p.base*Math.exp(v)/e.sesiones[i].vl[j]-1)>1e-6)))return 'no se reproduce con los VL conocidos'}
 return null;
}
/** Guarda una sola previsión por modelo, fondo y corte, y nunca la cambia. Solo cuentan las sesiones cuya hora límite no ha pasado. */
function emite(store,modelo,serie,f,ahora,hoy){
 const p=pronostica(modelo.red,serie,f,hoy);if(p.falta)return p;
 const F=FONDOS[f],id=ident(modelo.id,F.isin,p.origen),L=lee(store);if(!L)return {falta:'Cuaderno local ilegible'};
 if(Object.hasOwn(L,id)){const m=revisa(L[id],{id,modelo,serie,ahora});return m?{falta:'Previsión guardada descartada: '+m}:{emision:L[id]}}
 const e={modelo:modelo.id,isin:F.isin,origen:p.origen,base:p.base,calendario:CALENDARIO,emitida:new Date(ahora).toISOString(),sesiones:p.q.map((q,h)=>({h:h+1,fecha:p.fechas[h],vl:q.map(v=>p.base*Math.exp(v)),valida:!!p.fechas[h]&&ahora<limite(p.fechas[h])}))};
 if(!e.sesiones.some(x=>x.valida))return {falta:'Todas las sesiones previstas ya han pasado'};
 const m=revisa(e,{id,modelo,serie,ahora});if(m)return {falta:'Previsión no guardada: '+m};
 L[id]=e;try{store.setItem(STORE,JSON.stringify(L))}catch(_){return {falta:'No se puede guardar la previsión'}}
 return {emision:e};
}
/** Compara cada sesión guardada con el VL real de esa misma sesión y fecha. Si la previsión no es coherente, todo queda en N/D. */
function compara(e,serie,contexto){
 const motivo=revisa(e,{serie,...contexto});if(motivo)return Array.from({length:H},(_,i)=>({h:i+1,fecha:null,vl:null,valida:false,estado:'descartada',motivo,real:null,conocido:null,error:null,repetir:null,dentro:null}));
 const i=serie.findIndex(x=>x[0]===e.origen),cambio=i<0||Math.abs(serie[i][1]-e.base)>.0005;
 return e.sesiones.map(x=>{const r=cambio?null:serie[i+x.h];let estado='pendiente',real=null;
  if(!x.valida)estado='fuera de plazo';else if(cambio)estado='anulada';
  else if(r){if(r[0]===x.fecha){estado='comparada';real=r[1]}else estado='anulada'}
  return {...x,estado,real,conocido:r&&r[0]===x.fecha?r[1]:null,error:real==null?null:100*Math.abs(x.vl[1]/real-1),repetir:real==null?null:100*Math.abs(e.base/real-1),dentro:real==null?null:real>=x.vl[0]&&real<=x.vl[2]}});
}
function resume(filas){const a=filas.filter(x=>x.real!=null);return a.length?{n:a.length,error:media(a.map(x=>x.error)),repetir:media(a.map(x=>x.repetir)),dentro:100*media(a.map(x=>+x.dentro))}:{n:0,error:null,repetir:null,dentro:null}}
/** Seguimiento local de un fondo: las previsiones coherentes, ya comparadas, y cuántas se han descartado. El cuaderno no se modifica. */
function seguimiento(store,modelo,serie,f,ahora){
 const L=lee(store),r={filas:[],descartadas:0,sinCorte:0,ilegible:!L},p=ident(modelo.id,FONDOS[f].isin,'');
 for(const [id,e] of Object.entries(L||{})){if(!id.startsWith(p))continue;const c=compara(e,serie,{id,modelo,ahora});if(c[0].motivo===SIN_CORTE)r.sinCorte++;else if(c[0].estado==='descartada')r.descartadas++;else r.filas.push(...c)}
 return r;
}
/** Reconstrucción: qué habría dicho la red h sesiones antes. Calculada hoy, con VL anteriores al objetivo; nunca es una emisión. */
function reconstruye(red,serie,f,h=H,cuantas=30){
 const r=[];for(let j=Math.max(0,serie.length-cuantas);j<serie.length;j++){const s=serie.slice(0,j-h+1),p=j>=h?pronostica(red,s,f):{falta:1},real=serie[j][1],x={fecha:serie[j][0],real,vl:null,error:null,repetir:null,dentro:null};
  if(!p.falta){x.vl=p.q[h-1].map(v=>p.base*Math.exp(v));x.error=100*Math.abs(x.vl[1]/real-1);x.repetir=100*Math.abs(p.base/real-1);x.dentro=real>=x.vl[0]&&real<=x.vl[2]}r.push(x)}
 return r;
}
return {STORE,H,VENTANA,CALENDARIO,FONDOS,predice,actividad,objetivos,limite,une,pronostica,emite,revisa,compara,resume,seguimiento,reconstruye};
});
