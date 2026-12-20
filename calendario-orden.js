/* X11-C · Día recomendado para dar la orden del Núcleo (Maestro p. 249, aprobado por el titular el 20/12/2026).
   Regla B del prerregistro X11 v1.0: orden en O = máx(N, penúltima sesión del mes), con
   N = última sesión ≤ día 28 (nómina) y retraso de 1 sesión entre orden y VL aplicado.
   Así el VL aplicado suele ser el del último día del mes. Solo informa: no cambia S70, ni importes, ni reparto. */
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
function sesionesMes(y,m){const out=[],n=new Date(Date.UTC(y,m,0)).getUTCDate();for(let d=1;d<=n;d++){const f=iso(utc(y,m,d));if(sesion(f))out.push(f)}return out}
// Orden recomendada del mes (y, m): devuelve fecha de orden, nómina y si el VL aplicado será el del último día del mes.
function ordenMes(y,m,diaNomina=28){const S=sesionesMes(y,m),nom=S.filter(f=>+f.slice(8)<=diaNomina).pop()||S[0],pen=S[S.length-2],
 orden=nom>pen?nom:pen;return{orden,nomina:nom,penultima:pen,ultima:S[S.length-1],vlUltimoDia:orden===pen}}
// Próxima orden a partir de hoy (incluido). Si ya pasó la de este mes, la del mes siguiente.
function proximaOrden(hoy,diaNomina=28){let y=+hoy.slice(0,4),m=+hoy.slice(5,7);const a=ordenMes(y,m,diaNomina);if(hoy<=a.orden)return Object.assign({hoy:hoy===a.orden},a);
 m++;if(m>12){m=1;y++}return Object.assign({hoy:false},ordenMes(y,m,diaNomina))}
const api={pascua,festivos,sesion,sesionesMes,ordenMes,proximaOrden};host.XpOrdenX11=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
