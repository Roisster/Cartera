/* RADAR-2: reglas en Sombra. Solo lectura: no conoce posiciones reales ni crea órdenes. */
(function(host){'use strict';
const R=Object.freeze({alarma:10,previa:36,confirma:6,tope:.85,maximo:36,fondoDias:100,pruebaDias:31,datosDias:41,diaDias:6,temaDias:90,temas:10,inicial:1,completo:3,satelite:10});
const DIA=864e5,num=x=>typeof x==='number'&&Number.isFinite(x);
const dia=x=>typeof x==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(x)&&Number.isFinite(Date.parse(x))&&new Date(x).toISOString().slice(0,10)===x;
const nmes=m=>/^\d{4}-(0[1-9]|1[0-2])$/.test(m)?+m.slice(0,4)*12+ +m.slice(5)-1:NaN;
const url=x=>{try{const u=new URL(x);return u.protocol==='https:'&&!u.username&&!u.password&&x.length<=2000}catch{return false}};
const edad=(d,h)=>dia(d)?(+h-Date.parse(d))/DIA:NaN;
// Mes cerrado: el primer instante UTC del mes siguiente ya pasó.
const fin=m=>Date.UTC(Math.floor((nmes(m)+1)/12),(nmes(m)+1)%12,1);
function serieOK(s){return Array.isArray(s)&&s.length>=2&&s.length<=120&&s.every((x,i)=>x&&Number.isFinite(nmes(x.mes))&&num(x.exceso)&&Math.abs(x.exceso)<1000&&num(x.rel)&&x.rel>0&&(i===0||nmes(x.mes)===nmes(s[i-1].mes)+1))}
// La alarma es el cruce de +10 puntos de abajo arriba, sin otra alarma en los 36 meses previos.
// Si la serie ya empieza por encima, el cruce fue anterior y cuenta como alarma pasada.
function alarma(s){if(!serieOK(s))return{estado:'sin_datos'};const u=s.length-1;let ultima=s[0].exceso>R.alarma?0:null;
 for(let i=1;i<=u;i++)if(s[i].exceso>R.alarma&&s[i-1].exceso<=R.alarma&&(ultima===null||i-ultima>=R.previa))ultima=i;
 const b={exceso:s[u].exceso,mes:s[u].mes,historia:Math.min(R.previa,u)};
 return{estado:s[u].exceso<=R.alarma?'espera':ultima===u&&u>=1?'salta':'en_marcha',...b}}
function pruebasOK(p,h){const v=(p||[]).filter(x=>x.tipo!=='contra'&&edad(x.revisada,h)>=0&&edad(x.revisada,h)<=R.pruebaDias);return new Set(v.map(x=>x.editor.trim().toLowerCase())).size>=2&&v.some(x=>x.tipo==='dinero')}
// Un tema sigue vivo mientras una fuente publicada en los últimos 90 días confirme el problema. Las contrarias no cuentan.
const vigente=(t,h)=>(t.pruebas||[]).some(x=>x.tipo!=='contra'&&edad(x.publicada,h)>=0&&edad(x.publicada,h)<=R.temaDias);
function evaluar(t,h){const f=t.fondo,a=alarma(t.meses);
 if(!vigente(t,h))return{...a,estado:'caducado'};
 if(f.directo!==true||!(edad(f.verificado,h)>=0&&edad(f.verificado,h)<=R.fondoDias))return{...a,estado:'sin_fondo'};
 if(a.estado==='sin_datos'||+h<fin(a.mes)||+h-fin(a.mes)>R.datosDias*DIA)return{...a,estado:'sin_datos'};
 if(a.estado!=='salta')return a;
 return pruebasOK(t.pruebas,h)?{...a,estado:'entrar',peso:R.inicial}:{...a,estado:'revisar'}}
// Dato diario: el mes en curso, medido como el cierre mensual. Avisa, pero solo el cierre del mes confirma la alarma.
const mesDe=f=>f.slice(0,7),hoyOK=(x,m)=>!!x&&dia(x.fecha)&&nmes(mesDe(x.fecha))===nmes(m)+1&&num(x.exceso)&&Math.abs(x.exceso)<1000&&num(x.rel)&&x.rel>0;
function diario(t,h){const x=t.hoy;if(!serieOK(t.meses)||!hoyOK(x,t.meses.at(-1).mes))return{estado:'sin_dia'};
 const e=edad(x.fecha,h);if(!(e>=0&&e<=R.diaDias))return{estado:'atrasado',...x};
 const hoy=alarma([...t.meses,{mes:mesDe(x.fecha),exceso:x.exceso,rel:x.rel}]).estado;return{estado:hoy==='salta'?'provisional':'al_dia',hoy,...x}}
function seguir(p,rel){if(!p||!num(rel)||rel<=0||!num(p.relEntrada)||p.relEntrada<=0||!Number.isInteger(p.meses)||p.meses<0)return{accion:'sin_datos'};
 const r=rel/p.relEntrada;if(r<R.tope)return{accion:'salir',r};if(p.meses>=R.maximo)return{accion:'salir',r};
 if(!p.completa&&p.meses>=R.confirma)return{accion:r>1?'completar':'salir',r};return{accion:'mantener',r}}
const cupo=(sat,peso)=>num(sat)&&sat>=0&&num(peso)&&peso>0&&sat+peso<=R.satelite+1e-9;
function validar(d,isin,h=new Date()){const mal=()=>{throw Error('RADAR-2: datos inválidos')},s=(x,n)=>typeof x==='string'&&x.trim().length>0&&x.length<=n;
 if(d?.esquema!==1||!Number.isFinite(Date.parse(d.generado))||Date.parse(d.generado)>+h+6e5||!s(d.fuente,200)||!Array.isArray(d.temas)||d.temas.length>R.temas||!Array.isArray(d.cambios)||d.cambios.length>10||!d.cambios.every(c=>c&&dia(c.fecha)&&Date.parse(c.fecha)<=+h&&['entra','sale'].includes(c.tipo)&&s(c.problema,60)&&s(c.motivo,200))||!Array.isArray(d.sombra)||d.sombra.length>200)mal();
 const ids=new Set();for(const t of d.temas){const f=t?.fondo;if(!t||!s(t.id,30)||ids.has(t.id)||!s(t.problema,60)||!s(t.tesis,300)||!s(t.riesgo,300)||!f||!s(f.nombre,120)||!isin(f.isin)||!s(f.ticker,12)||!num(f.coste)||f.coste<0||f.coste>10||!url(f.ficha)||typeof f.directo!=='boolean'||!dia(f.verificado)||!serieOK(t.meses)||t.meses.at(-1).mes!==d.mes||t.hoy!==undefined&&(!hoyOK(t.hoy,d.mes)||Date.parse(t.hoy.fecha)>Date.parse(d.generado))||!Array.isArray(t.pruebas)||t.pruebas.length>10||!t.pruebas.every(p=>p&&s(p.editor,80)&&url(p.url)&&dia(p.revisada)&&dia(p.publicada)&&p.publicada<=p.revisada&&['hecho','dinero','contra'].includes(p.tipo)&&s(p.dato,300)))mal();ids.add(t.id)}
 for(const p of d.sombra)if(!p||!ids.has(p.tema)||!dia(p.entrada)||Date.parse(p.entrada)>+h||!num(p.relEntrada)||p.relEntrada<=0||typeof p.completa!=='boolean'||!(p.salida===null||dia(p.salida)&&p.salida>=p.entrada&&num(p.relSalida)&&p.relSalida>0))mal();
 return d}
const api={R,vigente,alarma,evaluar,diario,seguir,cupo,validar,serieOK,nmes};
if(typeof module!=='undefined'&&module.exports)module.exports=api;else host.XPRadar2Engine=api;
})(typeof window==='undefined'?globalThis:window);
