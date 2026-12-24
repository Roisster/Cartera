/* X11-C · Día recomendado para dar la orden del Núcleo (Maestro p. 249).
   Regla C fijada por el titular el 20/12/2026: orden el día de la nómina N = última sesión ≤ día 28
   (retraso de 1 sesión hasta el VL aplicado). En X11 era la regla informativa, no la sellada (B = máx(N, penúltima sesión)):
   +0,36 % por aportación en 2003–2021 y +0,48 % en 2022–2026 frente a A (VL del 2.º día del mes); B dio +0,30 % / +0,45 %.
   Solo informa: no cambia S70, ni importes, ni reparto. */
(function(host){
'use strict';
const iso=d=>d.toISOString().slice(0,10);
const utc=(y,m,d)=>new Date(Date.UTC(y,m-1,d,12));
// Domingo de Pascua (algoritmo gregoriano anónimo).
function pascua(y){const a=y%19,b=Math.floor(y/100),c=y%100,d=Math.floor(b/4),e=b%4,f=Math.floor((b+8)/25),g=Math.floor((b-f+1)/3),
 h=(19*a+b-d-g+15)%30,i=Math.floor(c/4),k=c%4,l=(32+2*e+2*i-h-k)%7,m=Math.floor((a+11*h+22*l)/451),mes=Math.floor((h+l-7*m+114)/31),dia=(h+l-7*m+114)%31+1;
 return utc(y,mes,dia)}
// Días sin VL de los fondos del Núcleo: fines de semana y cierres TARGET (1/1, Viernes Santo, Lunes de Pascua, 1/5, 25/12, 26/12).
function festivos(y){const p=pascua(y),vs=new Date(p),lp=new Date(p);vs.setUTCDate(p.getUTCDate()-2);lp.setUTCDate(p.getUTCDate()+1);
 return new Set([y+'-01-01',iso(vs),iso(lp),y+'-05-01',y+'-12-25',y+'-12-26'])}
function sesion(f){const d=new Date(f+'T12:00:00Z'),k=d.getUTCDay();return k!==0&&k!==6&&!festivos(d.getUTCFullYear()).has(f)}
// Sesiones que hay después de la fecha a y hasta la fecha b, incluida. Se deja de contar al pasar de tope.
function sesionesEntre(a,b,tope=40){let n=0;for(let t=Date.parse(a)+864e5,z=Date.parse(b);t<=z&&n<=tope;t+=864e5)if(sesion(new Date(t).toISOString().slice(0,10)))n++;return n}
function sesionesMes(y,m){const out=[],n=new Date(Date.UTC(y,m,0)).getUTCDate();for(let d=1;d<=n;d++){const f=iso(utc(y,m,d));if(sesion(f))out.push(f)}return out}
// Orden recomendada del mes (y, m), regla C: el día de la nómina. Devuelve también la de la regla B (sellada) y la sesión del VL aplicado.
function ordenMes(y,m,diaNomina=28){const S=sesionesMes(y,m),nom=S.filter(f=>+f.slice(8)<=diaNomina).pop()||S[0],pen=S[S.length-2],
 ordenB=nom>pen?nom:pen,i=S.indexOf(nom),vl=i+1<S.length?S[i+1]:null;return{orden:nom,ordenB,nomina:nom,penultima:pen,ultima:S[S.length-1],vl,vlUltimoDia:vl===S[S.length-1]}}
// Próxima orden a partir de hoy (incluido). Si ya pasó la de este mes, la del mes siguiente.
function proximaOrden(hoy,diaNomina=28){let y=+hoy.slice(0,4),m=+hoy.slice(5,7);const a=ordenMes(y,m,diaNomina);if(hoy<=a.orden)return Object.assign({hoy:hoy===a.orden},a);
 m++;if(m>12){m=1;y++}return Object.assign({hoy:false},ordenMes(y,m,diaNomina))}
// Nunca repetir la nómina de un plan ya registrado. El plan de enero se financia en diciembre.
function avisoOrden(hoy,ultimoPlan) {
 const siguiente=proximaOrden(hoy);
 if(!ultimoPlan||siguiente.orden.slice(0,7)>=ultimoPlan)return siguiente;
 const [y,m]=ultimoPlan.split('-').map(Number);
 const o=ordenMes(y,m);
 return {...o,hoy:o.orden===hoy};
}
// Calendario del índice VIX, no de acciones: Cboe también publica cierres en festivos con Global Trading Hours.
// Cboe Hours & Holidays, calendario 2026/2027: https://www.cboe.com/about/hours/us-options
// Contrastado con todos los cierres oficiales Cboe de enero a noviembre de 2026.
const vixCerrado=new Set('2026-01-01 2026-04-03 2026-12-25 2027-01-01 2027-03-26 2027-12-24'.split(' '));
function sesionVix(f) {
 const d=new Date(f+'T12:00:00Z');
 return Number.isFinite(+d)&&iso(d)===f&&d.getUTCDay()>0&&d.getUTCDay()<6&&!vixCerrado.has(f)&&!['01-01','12-25'].includes(f.slice(5));
}
function sesionesVixMes(m) {
 if(!/^(2026|2027)-(0[1-9]|1[012])$/.test(m||''))return null;
 const [y,mo]=m.split('-').map(Number),out=[],n=new Date(Date.UTC(y,mo,0)).getUTCDate();
 for(let d=1;d<=n;d++){const f=iso(utc(y,mo,d));if(sesionVix(f))out.push(f)}
 return out;
}
function ultimoCierre(mes,abierto=sesion) {
 const [y,m]=mes.split('-').map(Number);
 if(!(y>=1900&&y<9999&&m>=1&&m<=12))return null;
 const d=new Date(Date.UTC(y,m,0,12));
 for(;d.getUTCMonth()===m-1;d.setUTCDate(d.getUTCDate()-1))if(abierto(iso(d)))return iso(d);
 return null;
}
const api={avisoOrden,ultimoCierre,sesionVix,sesionesVixMes,pascua,festivos,sesion,sesionesEntre,sesionesMes,ordenMes,proximaOrden};host.XpOrdenX11=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
