/* Reglas puras sobre los datos guardados (22/12/2026, fallos 1 a 4 de la auditoría). Sin red y sin pantalla:
   - unir una copia importada con lo que hay en el móvil, sin que lo antiguo pise lo nuevo;
   - leer la fecha «Otra» de Precios;
   - saber qué mes toca planificar y cuáles se quedaron sin plan;
   - sumar a lo aportado los movimientos hechos fuera del plan. */
(function(host){
'use strict';
const COLS=['s70','s70meses','vl','carteras','proyecciones','movimientos'],BORR='borrados';
const num=x=>+x>0?+x:0;

// ── Copias ──────────────────────────────────────────────────────────────
// Fecha del último cambio de un registro: la que sella la app al guardar (_mod) o, si es anterior a esta versión, ts o creado. 0 = no se sabe.
const fechaDoc=d=>d&&typeof d==='object'?Math.max(num(d._mod),num(d.ts),num(d.creado)):0;
const orden=x=>Array.isArray(x)?x.map(orden):x&&typeof x==='object'?Object.fromEntries(Object.keys(x).sort().map(k=>[k,orden(x[k])])):x;
const sinSello=d=>{if(!d||typeof d!=='object'||Array.isArray(d))return d;const{_mod,...r}=d;return r};
const iguales=(a,b)=>JSON.stringify(orden(sinSello(a)))===JSON.stringify(orden(sinSello(b)));
// Sella un registro solo si su contenido cambia.
function sellar(nuevo,previo,ahora){if(!nuevo||typeof nuevo!=='object'||Array.isArray(nuevo))return nuevo;
 if(previo!==undefined&&iguales(nuevo,previo)){const r=sinSello(nuevo);return num(previo._mod)?{...r,_mod:previo._mod}:r}
 return{...sinSello(nuevo),_mod:ahora}}
const listaBorr=s=>{const l=s&&s[BORR]&&s[BORR].lista;return l&&typeof l==='object'?l:{}};
function marcaBorrado(datos,ruta,ts){const l={...listaBorr(datos.s70)};if(ts)l[ruta]=ts;else if(l[ruta]===undefined)return;else delete l[ruta];
 if(Object.keys(l).length)datos.s70[BORR]={lista:l};else delete datos.s70[BORR]}
/* Une archivo y móvil. Gana el cambio más reciente. Si no se puede saber cuál lo es, se queda el del móvil y se avisa (conflictos).
   Lo que borraste en el móvil después de esa copia no vuelve (borrados). «usarArchivo» = rutas en las que eliges el archivo. */
function unir({movil,archivo,exportado=0,usarArchivo=[]}){
 const datos={},conflictos=[],borrados=[],movilNuevo=[],elegidas=new Set(usarArchivo),BM=listaBorr(movil.s70),BA=listaBorr(archivo.s70),exp=typeof exportado==='number'?exportado:Date.parse(exportado)||0;
 for(const c of COLS){const M=movil[c]||{},A=archivo[c]||{};datos[c]={...M};
  for(const id of Object.keys(A)){const ruta=c+'/'+id;if(ruta==='s70/'+BORR)continue;
   const a=A[id],m=M[id],fa=fechaDoc(a);
   if(elegidas.has(ruta)){datos[c][id]=a;continue}
   if(!Object.hasOwn(M,id)){const b=num(BM[ruta]);if(b&&b>=(fa||exp)){borrados.push(ruta);continue}datos[c][id]=a;continue}
   if(iguales(a,m)){if(fa>fechaDoc(m))datos[c][id]=a;continue}
   const fm=fechaDoc(m);
   if(fa>fm)datos[c][id]=a;
   else if(fm>fa&&(fa||(exp&&num(m._mod)>exp)))movilNuevo.push(ruta);
   else conflictos.push(ruta)}}
 const l={};for(const [r,t] of [...Object.entries(BA),...Object.entries(BM)]){const i=r.indexOf('/'),c=r.slice(0,i),id=r.slice(i+1);if(datos[c]&&!Object.hasOwn(datos[c],id))l[r]=Math.max(num(l[r]),num(t))}
 delete datos.s70[BORR];if(Object.keys(l).length)datos.s70[BORR]={lista:l};
 return{datos,conflictos,borrados,movilNuevo}}

// ── Fecha escrita a mano (dd/mm/aaaa) ───────────────────────────────────
// Pone las barras y completa con 0 un día o un mes de una cifra (5/12/2026 → 05/12/2026).
function formatoFecha(t){t=String(t??'').trim();const iso=t.match(/^(\d{4})-(\d{1,2})-(\d{1,2})$/);if(iso)t=iso[3]+'/'+iso[2]+'/'+iso[1];
 const seg=[''],L=[2,2,4];let cierre=false;
 for(const ch of t){const i=seg.length-1;
  if(/\d/.test(ch)){if(seg[i].length<L[i]){seg[i]+=ch;cierre=false}else if(i<2){seg.push(ch);cierre=false}}
  else if(/[\/.\-\s,]/.test(ch)&&seg[i]&&i<2){seg[i]=seg[i].padStart(2,'0');seg.push('');cierre=true}}
 return seg.join('/')+(cierre&&seg.at(-1)!==''?'/':'')}
// Solo hay fecha con las ocho cifras de un día que existe. Nunca se devuelve otra por aproximación.
function leerFecha(t,hoy){const m=String(t??'').match(/^(\d{2})\/(\d{2})\/(\d{4})$/);
 if(!m)return{fecha:'',completa:false,error:'Escribe la fecha completa, con el año de cuatro cifras. Por ejemplo, 05/12/2026.'};
 const f=m[3]+'-'+m[2]+'-'+m[1],d=new Date(f+'T12:00:00Z');
 if(isNaN(d)||d.toISOString().slice(0,10)!==f)return{fecha:'',completa:true,error:'El '+t+' no existe. Revisa la fecha.'};
 if(hoy&&f>hoy)return{fecha:'',completa:true,error:'La fecha '+t+' es posterior a hoy.'};
 return{fecha:f,completa:true,error:''}}

// ── Mes del plan ────────────────────────────────────────────────────────
const suma=(m,k)=>{const[y,mm]=m.split('-').map(Number),n=y*12+mm-1+k;return Math.floor(n/12)+'-'+String(n%12+1).padStart(2,'0')};
// La orden se da a final de mes (día de la nómina) para el plan del mes siguiente. Hasta el día 14 aún se puede registrar el del mes en curso.
const mesNatural=hoy=>+hoy.slice(8,10)<15?hoy.slice(0,7):suma(hoy.slice(0,7),1);
function mesQueToca(ultimo,hoy){const s=suma(ultimo,1),n=mesNatural(hoy);return n>s?n:s}
function mesesSinPlan(ultimo,hoy){const f=mesQueToca(ultimo,hoy),o=[];for(let m=suma(ultimo,1);m<f&&o.length<60;m=suma(m,1))o.push(m);return o}
// Día con el que se cierra un mes sin aportación: el 28 del mes anterior.
const corteMes=m=>suma(m,-1)+'-28';

// ── Dinero que entra o sale fuera del plan ──────────────────────────────
// flujos: [{f, eur}] con eur > 0 (compra) o < 0 (venta). frac = parte de la cartera que sale en una venta.
// Una compra suma sus euros a lo aportado. Una venta retira la misma proporción de lo aportado que de la cartera, así que no mueve el margen sobre el suelo.
function base(B,flujos){for(const x of flujos||[])B=x.eur>0?B+x.eur:B*(1-x.frac);return B}
// Los brazos de la Sombra reciben los mismos euros el mismo día, repartidos como tengan entonces su cartera. valor(x) = lo que vale ese día sin los flujos.
// Devuelve por cuánto se multiplica la cartera y los flujos con la parte que supone cada venta en ese brazo.
function factor(flujos,valor){let fac=1;const propios=[];
 for(const x of flujos||[]){const V=valor(x)*fac;if(!(V>0)){propios.push({...x,frac:0});continue}const q=Math.max(0,1+x.eur/V);propios.push(x.eur>0?x:{...x,frac:1-q});fac*=q}
 return{fac,flujos:propios}}

const api={fechaDoc,sinSello,iguales,sellar,marcaBorrado,unir,formatoFecha,leerFecha,suma,mesNatural,mesQueToca,mesesSinPlan,corteMes,base,factor};
host.XpNucleo=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
