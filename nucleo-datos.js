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
// ── Órdenes del plan ────────────────────────────────────────────────────
// Primer día en que pudo enviarse una orden del plan: el plan puede registrarse tarde, con precios posteriores al envío,
// pero la orden nunca es anterior al corte del plan previo ni al mes anterior al del plan. El primer plan no tiene previo: vale su propia fecha.
const pisoOrden=(mes,previo,propia)=>{if(!previo)return propia;const a=suma(mes,-1)+'-01';return previo>a?previo:a};
// Antes de escribir se contrasta el archivo y también el resultado de la unión.
// Las fechas de precio y de ejecución son hechos pasados. Un plan futuro sí
// puede existir con corte, órdenes y datos disponibles hasta hoy.
const mapa=x=>x!==null&&typeof x==='object'&&!Array.isArray(x);
const fechaReal=(f,hoy)=>typeof f==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(f)&&f<=hoy&&
 Number.isFinite(Date.parse(f+'T12:00:00Z'))&&new Date(f+'T12:00:00Z').toISOString().slice(0,10)===f;
const numero=x=>typeof x==='number'&&Number.isFinite(x);
const positivo=x=>numero(x)&&x>0, noNeg=x=>numero(x)&&x>=0;
const importe=x=>noNeg(x)&&Number.isSafeInteger(Math.round(x*100))&&Math.abs(x*100-Math.round(x*100))<1e-6;
const cuatro=(a,test)=>Array.isArray(a)&&a.length===4&&a.every(test);
const idx=i=>Number.isInteger(i)&&i>=0&&i<4;
const indices=a=>Array.isArray(a)&&a.every(idx)&&new Set(a).size===a.length;
const exigir=(ok,msg)=>{if(!ok)throw Error(msg)};
function validarCopia(d,hoy,op={}){
 const fecha=x=>fechaReal(x,hoy);
 exigir(mapa(d)&&mapa(d.vl)&&mapa(d.s70meses),'Faltan precios o planes de la copia.');
 for(const k of COLS)if(Object.hasOwn(d,k)){
  exigir(mapa(d[k]),'Colección inválida ('+k+').');
  for(const id of Object.keys(d[k]))exigir(id&&!['__proto__','constructor','prototype'].includes(id)&&mapa(d[k][id]),'Registro inválido ('+k+').');
 }
 for(const [f,v] of Object.entries(d.vl)){
  const err='Revisa el cierre del '+f+'. ';
  exigir(fecha(f)&&v.fecha===f,err+'Fecha inválida o posterior a hoy.');
  for(const k of ['propios','repetido','desdeEuros'])if(v[k]!=null)exigir(indices(v[k]),err+'Índice de fondo inválido o repetido.');
  const propios=v.propios??(v.vl==null?[]:[0,1,2,3].filter(i=>!v.repetido?.includes(i)));
  if(v.vl!=null)exigir(cuatro(v.vl,x=>x==null||noNeg(x)),err+'Los VL deben tener cuatro posiciones.');
  exigir(propios.every(i=>positivo(v.vl?.[i])&&!v.repetido?.includes(i)),err+'Falta el precio de un fondo marcado como propio.');
  if(v.otros!=null)exigir(mapa(v.otros)&&Object.values(v.otros).every(noNeg),err+'Hay valores externos no válidos.');
  if(v.vix!=null)exigir(numero(v.vix)&&v.vix>=8&&v.vix<=90,err+'VIX fuera de rango.');
  if(v.euVL!=null)exigir(positivo(v.euVL),err+'VL europeo no válido.');
  if(v.usVL!=null)exigir(positivo(v.usVL),err+'VL del S&P 500 no válido.');
  if(v.baa10y!=null)exigir(numero(v.baa10y)&&v.baa10y>0&&v.baa10y<30&&fecha(v.baa10yDisponible)&&v.baa10yDisponible>=f,err+'Crédito BAA10Y o disponibilidad no válida.');
  if(v.revisiones!=null)exigir(Array.isArray(v.revisiones)&&v.revisiones.every(mapa),err+'Revisiones no válidas.');
 }
 const meses=Object.keys(d.s70meses).sort();
 if(op.completa&&meses.length){
  exigir(meses[0]==='2026-12','Falta el plan inicial de diciembre de 2026 o la serie comienza en otro mes. Revisa la copia.');
  meses.slice(1).forEach((m,i)=>exigir(m===suma(meses[i],1),'Falta el plan de '+suma(meses[i],1)+'. Revisa la copia.'));
 }
 for(const [j,mes] of meses.entries()){
  const m=d.s70meses[mes],piso=pisoOrden(mes,j?d.s70meses[meses[j-1]].fecha:'',m.fechaOrden||m.fecha),err='Plan '+mes+'. ',H=m.hechos??{},M=m.mov??{},r=m.recomendacionR75;
  exigir(/^\d{4}-(0[1-9]|1[0-2])$/.test(mes)&&m.mes===mes&&fecha(m.fecha),err+'Mes o fecha de corte inválidos.');
  for(const k of ['fechaOrden','fechaVl','guardado'])if(m[k])exigir(fecha(m[k]),err+'Fecha inválida ('+k+').');
  exigir(cuatro(m.valores,noNeg)&&positivo(m.ipca)&&importe(m.aportacion??0)&&(m.base==null||noNeg(m.base)),err+'Valoración, IPCA, base o aportación inválidos.');
  exigir(cuatro(m.partInicio,noNeg),err+'Faltan participaciones iniciales verificadas. No se calcularán con los precios.');
  exigir((!m.fechaOrden||m.fechaOrden>=m.fecha)&&(!m.guardado||m.guardado>=m.fecha),err+'El plan está fechado antes de su corte.');
  if(m.creado!=null)exigir(noNeg(m.creado),err+'Fecha de registro inválida.');
  if(m.vlPlan!=null)exigir(cuatro(m.vlPlan,positivo),err+'Precios de partida inválidos.');
  if(m.comprasIniciales!=null){
   exigir(Array.isArray(m.comprasIniciales),err+'Compras iniciales inválidas.');
   for(const c of m.comprasIniciales){
    exigir(mapa(c)&&(!op.isin||op.isin.includes(c.isin)),err+'Fondo inicial desconocido.');
    for(const k of ['fecha','fechaEjecucion'])if(c[k]!=null)exigir(fecha(c[k]),err+'Fecha inicial inválida.');
    exigir(!(c.fecha&&c.fechaEjecucion&&c.fechaEjecucion<c.fecha)&&(!c.fechaEjecucion||c.fechaEjecucion<='2026-12-07'),err+'Revisa la fecha de ejecución inicial y su orden.');
    for(const k of ['part','vl','eurReal','eurEstimado','comision'])if(c[k]!=null&&c[k]!=='')exigir(noNeg(c[k]),err+'Dato de compra inicial inválido.');
   }
  }
  exigir(mapa(H)&&mapa(M)&&['xpFechasEnvio','xpEnvios','xpDeshechas'].every(k=>mapa(m[k]??{})),err+'Órdenes o movimientos inválidos.');
  const linea=new Map();
  if(r!=null){
   exigir(r.version==='R75'&&m.sinTraspasos===true&&Array.isArray(r.compras)&&r.compras.length,err+'Recomendación sin desglose válido.');
   if(r.cajaCentimos!=null)exigir(Number.isSafeInteger(r.cajaCentimos)&&r.cajaCentimos>=0,err+'Caja sin asignar no válida.');
   let total=0;
   for(const z of r.compras){
    exigir(mapa(z)&&idx(z.a)&&!linea.has(z.id)&&z.id==='ap'+z.a&&Number.isSafeInteger(z.centimos)&&z.centimos>=(op.minimos?.[z.a]??1),err+'Orden duplicada, fuera de rango o inválida.');
    linea.set(z.id,z);total+=z.centimos;
   }
   exigir(Number.isSafeInteger(total)&&total===Math.round(m.aportacion*100),err+'Las órdenes no suman la aportación en céntimos.');
   if(r.vl!=null)exigir(cuatro(r.vl,(p,i)=>mapa(p)&&positivo(p.vl)&&(!p.fecha||fecha(p.fecha)&&p.fecha<=m.fecha)&&(!p.isin||!op.isin||p.isin===op.isin[i])),err+'VL de referencia inválido.');
   if(r.ipca?.nivel!=null)exigir(r.ipca.nivel===m.ipca,err+'El IPCA no coincide con la recomendación.');
  }
  const tr=m.xpSelectivo;
  if(tr!=null){const future=x=>fechaReal(x,'9999-12-31');exigir(r&&mapa(tr)&&tr.version==='TR8-v1'&&tr.mes===mes&&fecha(tr.fecha)&&fecha(tr.registrado)&&tr.fecha<=tr.registrado&&positivo(tr.creado)&&cuatro(tr.precios,positivo)&&cuatro(tr.unidades,noNeg)&&numero(tr.objetivo)&&tr.objetivo>=0&&tr.objetivo<=1&&numero(tr.desvio)&&tr.desvio>.05&&positivo(tr.vix)&&future(tr.first)&&future(tr.limit)&&tr.registrado<=tr.first&&tr.first<tr.limit&&Array.isArray(tr.pares)&&tr.pares.length&&mapa(tr.cancelados??{}),err+'Propuesta selectiva inválida.');const ids=new Set(),reservas=[0,0,0,0],busy=['','','',''];let globalBook='';for(const p of tr.pares){exigir(mapa(p)&&/^tr8\d{3}$/.test(p.id)&&!ids.has(p.id)&&idx(p.de)&&idx(p.a)&&p.de!==p.a&&positivo(p.qty)&&Number.isSafeInteger(Math.round(p.qty*1e6))&&Math.abs(p.qty*1e6-Math.round(p.qty*1e6))<1e-5&&Number.isSafeInteger(p.centimos)&&p.centimos>=100&&p.switch===(p.de>=2&&p.a>=2)&&p.gap===(p.switch?0:8)&&[p.send,p.admit,p.sell,p.buy,p.book].every(future)&&tr.first<=p.send&&p.send<=p.admit&&p.admit<p.sell&&(p.switch?p.sell===p.buy:p.sell<p.buy)&&p.buy<p.book&&p.book<tr.limit&&p.send>busy[p.de]&&p.send>busy[p.a]&&p.send>globalBook&&Math.abs(p.centimos-Math.floor(p.qty*tr.precios[p.de]*100+1e-7))<=1,err+'Par selectivo inválido.');ids.add(p.id);reservas[p.de]+=p.qty;busy[p.de]=busy[p.a]=p.book;globalBook=p.book;linea.set(p.id,p)}exigir(reservas.every((u,i)=>u<=tr.unidades[i]+1e-8),err+'Traspasos por encima de las participaciones de partida.');exigir(tr.pares.filter(p=>H[p.id]?.startsWith?.('E:')).length<=1,err+'Solo un traspaso activo a la vez.');for(const [id,x] of Object.entries(tr.cancelados||{}))exigir(ids.has(id)&&mapa(x)&&fecha(x.fecha)&&x.fecha>=tr.registrado&&(!x.envioAnterior||fecha(x.envioAnterior)&&x.envioAnterior<=x.fecha)&&!H[id]&&!M[id]?.length&&!m.xpFechasEnvio?.[id],err+'Cancelación selectiva incoherente.');}
  const claves=new Set([...Object.keys(H),...Object.keys(M),...Object.keys(m.xpFechasEnvio||{}),...Object.keys(m.xpEnvios||{})]);
  for(const id of claves){
   const h=H[id],L=M[id]??[],ap=/^ap[0-3]$/.test(id),orden=err+'Orden '+id+'. ';
   exigir((ap||/^tr\d+$/.test(id))&&(!r||linea.has(id))&&Array.isArray(L),orden+'No está en el desglose.');
   if(!h){exigir(!L.length&&(h===undefined||h===false)&&!m.xpFechasEnvio?.[id]&&!m.xpEnvios?.[id],orden+'Hay movimientos sin estado.');continue}
   exigir(typeof h==='string'&&/^[EL]:/.test(h)&&fecha(h.slice(2)),orden+'Falta una fecha real de envío o ejecución.');
   const f=h.slice(2),env=m.xpFechasEnvio?.[id],ts=m.xpEnvios?.[id];
   const fechaHora=positivo(ts)&&Number.isFinite(new Date(ts).getTime())?new Date(ts).toLocaleDateString('sv-SE',{timeZone:'Europe/Madrid'}):null;
   exigir((ts==null||fechaHora&&fecha(fechaHora))&&(!env||fecha(env))&&(!env||!fechaHora||env===fechaHora),orden+'Envío incoherente.');
   const salida=env||fechaHora;
   exigir(f>=piso&&(!salida||salida>=piso&&salida<=f&&(h[0]==='L'||salida===f)),orden+'Fecha anterior al envío o al plan previo.');
   const sel=tr?.pares?.find(p=>p.id===id);
   if(sel){exigir(!tr.cancelados?.[id]&&env&&env>=sel.send&&env>=tr.registrado&&L.length<=(h[0]==='E'?1:2)&&(h[0]==='E'||L.length===2),orden+'Estado selectivo no válido.');for(const [k,x] of L.entries()){const desfase=x.vl==null?0:desfaseVL(+x.vl,+x.u,+x.eur);exigir(mapa(x)&&fecha(x.f)&&x.f>=env&&idx(x.i)&&positivo(x.u)&&Math.abs(x.u*1e6-Math.round(x.u*1e6))<1e-5&&importe(x.eur)&&x.eur>0&&positivo(x.ts)&&x.i===(k?sel.a:sel.de)&&x.s===(k?1:-1)&&desfase!==null&&(desfase===0?x.desfaseConfirmado==null:x.vlConfirmado===true&&x.desfaseConfirmado===desfase),orden+'Justificante selectivo no válido.');}if(L.length===2)exigir(L[1].f>=L[0].f&&L[1].ts>=L[0].ts&&L[1].eur<=L[0].eur&&f===L[1].f,orden+'Entrada anterior o de importe superior a la salida.');continue;}
   if(h[0]==='E'){exigir(!L.length,orden+'En tránsito con movimientos ejecutados.');continue}
   exigir(L.length===(ap?1:2),orden+'Falta el detalle de la ejecución.');
   for(const x of L)exigir(mapa(x)&&x.f===f&&idx(x.i)&&positivo(x.u)&&positivo(x.eur)&&(x.ts==null||positivo(x.ts))&&(x.vl==null||positivo(x.vl)),orden+'Revisa fecha, unidades y efectivo ejecutado.');
   if(ap){
    const x=L[0];
    // Las versiones antiguas redondeaban por separado las unidades y el VL a seis decimales.
    const desfase=x.vl==null?0:desfaseVL(+x.vl,+x.u,+x.eur);
    exigir(desfase!==null&&(desfase===0?x.desfaseConfirmado==null:
      x.vlConfirmado===true&&x.desfaseConfirmado===desfase),orden+'El VL aplicado no coincide con los euros y las participaciones.');
    exigir(x.s===1&&id==='ap'+x.i&&(!r||importe(x.eur)&&(Math.round(x.eur*100)===linea.get(id).centimos||x.netoFinal===true&&x.vlConfirmado===true&&positivo(x.vl)&&Math.round(x.eur*100)<linea.get(id).centimos)),orden+'El importe o fondo de la compra no coincide con el plan.');
   }else exigir(L[0].s===-1&&L[1].s===1&&L[0].i!==L[1].i,orden+'Traspaso incoherente.');
  }
 }
 const lista=d.s70?.participaciones?.lista??[],vistos=new Set();
 exigir(Array.isArray(lista),'Lista de movimientos manuales inválida.');
 for(const m of lista){
  exigir(mapa(m)&&fecha(m.fecha)&&typeof m.id==='string'&&m.id&&!vistos.has(m.id)&&['compra','venta','ajuste','traspaso'].includes(m.tipo),'Movimiento manual inválido, repetido o posterior a hoy.');
  exigir(positivo(m.ts),'Falta la fecha de registro del movimiento manual del '+m.fecha+'.');
  vistos.add(m.id);
  const a=m.d;
  exigir(Array.isArray(a)&&a.length===(m.tipo==='traspaso'?2:1)&&a.every(z=>Array.isArray(z)&&z.length===2&&idx(z[0])&&numero(z[1])&&z[1]!==0),'Participaciones de movimiento manual inválidas.');
  if(m.tipo==='compra'||m.tipo==='venta')exigir(positivo(m.eur)&&importe(m.eur)&&(m.tipo==='compra'?a[0][1]>0:a[0][1]<0),'Revisa el importe pagado o recibido del movimiento del '+m.fecha+'.');
  if(m.tipo==='traspaso')exigir(a[0][0]!==a[1][0]&&a[0][1]<0&&a[1][1]>0,'Traspaso manual incoherente.');
 }
 // La apertura de cada mes ya contiene los movimientos registrados antes
 // de abrir ese plan. Se contrasta el diario, sin calcular unidades a partir
 // de un precio que puede haberse corregido después.
 if(op.completa&&meses.length){
  const planes=meses.map(k=>d.s70meses[k]),primero=planes[0],inicio=primero.creado||0;
  exigir(lista.every(x=>x.ts>inicio),'Hay movimientos anteriores al registro de la primera apertura. Revisa el diario.');
  const eventos=lista.map(x=>({ts:x.ts,f:x.fecha,d:x.d}));
  for(const [j,m] of planes.entries()){
   if(j){
    const antes=planes[j-1];
    exigir(!m.creado||!antes.creado||m.creado>=antes.creado,'El orden de registro de los planes no es válido.');
    const un=primero.partInicio.slice();
    for(const ev of eventos)if(ev.ts<=(m.creado||0))for(const [i,n] of ev.d)un[i]+=n;
    exigir(m.partInicio.every((u,i)=>Math.abs(un[i]-u)<.000001),'Las participaciones de apertura de '+m.mes+' no cuadran con el diario. Revisa las ejecuciones y movimientos manuales.');
   }
   for(const [id,lista] of Object.entries(m.mov||{}))for(const x of lista)eventos.push({ts:x.ts||0,f:x.f,d:[[x.i,x.s*x.u]],selectivo:!!m.xpSelectivo?.pares?.some(p=>p.id===id)});
  }
  const saldo=primero.partInicio.slice();
  for(const ev of eventos)for(const [i,n] of ev.d)saldo[i]+=n;
  exigir(saldo.every(n=>n>=-.0000005),'El diario dejaría participaciones negativas.');
  if(eventos.some(e=>e.selectivo)){const saldoF=primero.partInicio.slice();for(const ev of eventos.slice().sort((a,b)=>a.f.localeCompare(b.f)||a.ts-b.ts)){for(const [i,n] of ev.d)saldoF[i]+=n;if(ev.selectivo)exigir(saldoF.every(n=>n>=-.0000005),'Traspaso con saldo negativo en la fecha efectiva.');}}
 }
 for(const [id,c] of Object.entries(d.carteras||{})){
  exigir(c.id===id&&typeof c.nombre==='string'&&Array.isArray(c.fondos),'Cartera externa no válida ('+id+').');
  if(c.liquidez!=null)exigir(noNeg(c.liquidez.importe)&&(!c.liquidez.fecha||fecha(c.liquidez.fecha)),'Liquidez o fecha inválida ('+id+').');
  const fondos=new Set();
  for(const f of c.fondos){
   exigir(mapa(f)&&typeof f.id==='string'&&f.id&&!fondos.has(f.id)&&noNeg(f.part)&&noNeg(f.coste),'Fondo inválido o repetido ('+id+').');fondos.add(f.id);
   if(f.alt?.cobros!=null)exigir(Array.isArray(f.alt.cobros)&&f.alt.cobros.every(x=>mapa(x)&&fecha(x.fecha)&&
    (positivo(x.importe)||x.tipo==='salida'&&x.importe===0&&x.perdidaConfirmada===true)),'Cobros inválidos ('+id+').');
   for(const [k,campo] of [['aportes','importe'],['partHist','part'],['costeHist','coste']])if(f[k]!=null)
    exigir(Array.isArray(f[k])&&f[k].every(x=>mapa(x)&&fecha(x.fecha)&&noNeg(x[campo])),'Histórico inválido ('+k+', '+id+').');
  }
 }
 for(const [id,x] of Object.entries(d.movimientos||{})){
  exigir(/^m[a-f0-9]{32}$/.test(id)&&Number.isSafeInteger(x.ts),'Registro de movimientos externos inválido.');
  if(!x.deleted)op.validarFlujo(x,hoy);
 }
 return d;
}

// Dos dispositivos pueden corregir fondos distintos del mismo cierre. Solo
// unimos automáticamente si podemos reconstruir el mismo punto de partida
// con las revisiones registradas y las ramas editan índices disjuntos.
function unirCierre(m,a){
 const base=x=>{const {vl,propios,repetido,ts,_mod,apuntado,revisiones,...otros}=x;return otros};
 if(!iguales(base(m),base(a))||!cuatro(m.vl,positivo)||!cuatro(a.vl,positivo))return null;
 const enteros=x=>x.propios?.length===4&&indices(x.propios)&&!x.repetido?.length;
 if(!enteros(m)||!enteros(a))return null;
 const M=m.revisiones||[],A=a.revisiones||[];let k=0;
 while(k<M.length&&k<A.length&&iguales(M[k],A[k]))k++;
 const origen=x=>{
  const vl=x.vl.slice(),campos=new Set(),fechas={...x.apuntado};
  for(const z of (x.revisiones||[]).slice(k).reverse()){
   const i=+z.fondo;
   if(z.cartera!=='s70'||!idx(i)||vl[i]!==z.nuevo||!positivo(z.anterior))return null;
   campos.add(i);vl[i]=z.anterior;delete fechas[i];
  }
  return{vl,campos,fechas};
 };
 const u=origen(m),v=origen(a);
 if(!u||!v||!iguales(u.vl,v.vl)||[...u.campos].some(i=>v.campos.has(i)))return null;
 for(const i of v.campos)delete u.fechas[i];
 for(const i of u.campos)delete v.fechas[i];
 if(!iguales(u.fechas,v.fechas))return null;
 if(!v.campos.size)return u.campos.size?m:null;
 if(!u.campos.size)return a;
 const r={...m,vl:m.vl.slice(),apuntado:{...m.apuntado},ts:Math.max(fechaDoc(a),fechaDoc(m)),revisiones:M.concat(A.slice(k))};
 for(const i of v.campos){r.vl[i]=a.vl[i];if(a.apuntado?.[i])r.apuntado[i]=a.apuntado[i]}
 return r;
}
// Una corrección de otra orden no puede borrar una ejecución. Partimos de
// un mismo plan identificado y se une orden a orden:
// - la que solo está en un lado se añade;
// - enviada en los dos y ejecutada en uno: vale la ejecución, salvo que se deshiciera después de anotarla;
// - cualquier otra diferencia no se puede decidir: se queda la del móvil y su nombre va en «dudas».
const CAMPOS_ORDEN=['hechos','mov','xpEnvios','xpEnviosOrigen','xpFechasEnvio','xpDeshechas'];
const datosOrden=(x,id)=>{const h=x.hechos?.[id]||false;return{h,est:h?String(h)[0]:'',mov:x.mov?.[id]||[],
 dia:x.xpFechasEnvio?.[id]||(String(h)[0]==='E'?h.slice(2):''),ts:num(x.xpEnvios?.[id]),sinHora:x.xpEnviosOrigen?.[id]==='sin hora'}};
// Copia de la que manda en una orden que está en los dos lados: m, a o null si no se puede saber.
function mandaOrden(m,a,id){
 const p=datosOrden(m,id),q=datosOrden(a,id);
 if(p.dia&&q.dia&&p.dia!==q.dia||p.ts!==q.ts&&(p.ts&&q.ts||p.sinHora||q.sinHora))return null;
 if(p.h===q.h&&iguales(p.mov,q.mov))return !p.ts&&q.ts||!p.dia&&q.dia?a:m;
 const sel=(m.xpSelectivo?.pares||[]).some(z=>z.id===id)||(a.xpSelectivo?.pares||[]).some(z=>z.id===id);
 if(sel){if(p.dia!==q.dia)return null;const extend=(x,y)=>x.est==='E'&&y.mov.length>x.mov.length&&x.mov.every((v,i)=>iguales(v,y.mov[i]))&&(y.est==='E'&&y.mov.length===1||y.est==='L'&&y.mov.length===2);if(extend(p,q))return a;if(extend(q,p))return m;return null;}
 if([p.est,q.est].sort().join('')!=='EL')return null;
 const [L,E,x,y]=p.est==='L'?[m,a,p,q]:[a,m,q,p];
 if(y.dia>x.h.slice(2))return null;
 return num(E.xpDeshechas?.[id])>Math.max(0,...x.mov.map(z=>num(z.ts)))?E:L;
}
function unirPlan(m,a){
 const campos=CAMPOS_ORDEN;
 const base=x=>Object.fromEntries(Object.entries(x).filter(([k])=>!campos.includes(k)&&k!=='_mod'));
 if(!m.creado||!iguales(base(m),base(a)))return null;
 const ids=x=>new Set(campos.flatMap(k=>Object.keys(x[k]||{})));
 const M=ids(m),A=ids(a),r={...m};
 const dudas=[],delArchivo=[];
 for(const k of campos)if(m[k]||a[k])r[k]={...m[k]};
 for(const id of A){
  const g=M.has(id)?mandaOrden(m,a,id):a;
  if(!g){dudas.push(id);continue}
  const o=g===a?m:a,x=datosOrden(g,id),y=datosOrden(o,id);
  if(g===a){
   if(x.h!==y.h||!iguales(x.mov,y.mov))delArchivo.push(id);
   for(const k of campos)if(Object.hasOwn(a[k]||{},id))r[k][id]=a[k][id];else if(r[k])delete r[k][id];
  }
  // Lo que solo sabe la otra copia sobre el mismo envío no se pierde.
  if(!M.has(id)||!x.h)continue;
  if(!x.dia&&y.dia)r.xpFechasEnvio={...r.xpFechasEnvio,[id]:y.dia};
  if(!x.ts&&y.ts){r.xpEnvios={...r.xpEnvios,[id]:y.ts};if(o.xpEnviosOrigen?.[id])r.xpEnviosOrigen={...r.xpEnviosOrigen,[id]:o.xpEnviosOrigen[id]}}
 }
 // Si el resultado es una de las dos copias, se guarda tal cual.
 const limpio=x=>Object.fromEntries(Object.entries(x).filter(([k,v])=>!campos.includes(k)||Object.keys(v||{}).length));
 for(const x of [a,m])if(iguales(limpio(r),limpio(x)))return{plan:x,dudas,delArchivo};
 r._mod=Math.max(fechaDoc(a),fechaDoc(m));
 return{plan:r,dudas,delArchivo};
}

/* Une archivo y móvil. Gana el cambio más reciente. Si no se puede saber cuál lo es, se queda el del móvil y se avisa (conflictos).
   Lo que borraste en el móvil después de esa copia no vuelve (borrados). «usarArchivo» = rutas en las que eliges el archivo. */
function unir({movil,archivo,exportado=0,usarArchivo=[]}){
 const datos={},conflictos=[],borrados=[],movilNuevo=[],ordenes={},elegidas=new Set(usarArchivo),BM=listaBorr(movil.s70),BA=listaBorr(archivo.s70),exp=typeof exportado==='number'?exportado:Date.parse(exportado)||0;
 for(const c of COLS){const M=movil[c]||{},A=archivo[c]||{};datos[c]={...M};
  for(const id of Object.keys(A)){const ruta=c+'/'+id;if(ruta==='s70/'+BORR)continue;
   const a=A[id],m=M[id],fa=fechaDoc(a);
   if(elegidas.has(ruta)){if(c==='s70meses'&&m?.xpSelectivo){const prev=m.xpSelectivo,after=a?.xpSelectivo;
    const preserves=after&&iguales(prev.pares,after.pares)&&Object.entries(prev.cancelados||{}).every(([k,v])=>iguales(v,after.cancelados?.[k]))&&prev.pares.every(q=>{const x=m.mov?.[q.id]||[],y=a.mov?.[q.id]||[];return x.every((z,i)=>iguales(z,y[i]))&&(!m.hechos?.[q.id]||a.hechos?.[q.id]===m.hechos[q.id]||x.length<y.length&&m.hechos[q.id][0]==='E')});
    if(!preserves){conflictos.push(ruta);continue}}datos[c][id]=a;continue}
   if(!Object.hasOwn(M,id)){const b=num(BM[ruta]);if(b&&b>=(fa||exp)){borrados.push(ruta);continue}datos[c][id]=a;continue}
   if(iguales(a,m)){if(fa>fechaDoc(m))datos[c][id]=a;continue}
   const fm=fechaDoc(m);
   const p=c==='s70meses'?unirPlan(m,a):null,u=c==='vl'?unirCierre(m,a):p?.plan;
   if(p&&(p.dudas.length||p.delArchivo.length))ordenes[id]={dudas:p.dudas,delArchivo:p.delArchivo};
   if(u){datos[c][id]=u;if(p?.dudas.length)conflictos.push(ruta);continue}
   // La fecha de creación de un archivo antiguo no demuestra que su contenido sea posterior.
   const distintaCreacion=m.creado!==a.creado&&(!num(m._mod)||!num(a._mod));
   if(!fm||!fa||distintaCreacion||c==='vl'||c==='s70meses'||ruta==='s70/participaciones')conflictos.push(ruta);
   else if(fa>fm)datos[c][id]=a;
   else if(fm>fa&&(fa||(exp&&num(m._mod)>exp)))movilNuevo.push(ruta);
   else conflictos.push(ruta)}}
 const l={};for(const [r,t] of [...Object.entries(BA),...Object.entries(BM)]){const i=r.indexOf('/'),c=r.slice(0,i),id=r.slice(i+1);if(datos[c]&&!Object.hasOwn(datos[c],id))l[r]=Math.max(num(l[r]),num(t))}
 delete datos.s70[BORR];if(Object.keys(l).length)datos.s70[BORR]={lista:l};
 return{datos,conflictos,borrados,movilNuevo,ordenes}}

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

// El efectivo del justificante prevalece. Un céntimo de diferencia requiere
// confirmación separada y queda registrado sin deducir unidades ni precio.
function desfaseVL(precio,u,eur){
 if(![precio,u,eur].every(x=>Number.isFinite(x)&&x>0))return null;
 const producto=precio*u;
 if(Math.abs(producto-eur)<=.005+.00000051*(precio+u))return 0;
 const diferencia=Math.round(producto*100)-Math.round(eur*100);
 return Math.abs(diferencia)===1?diferencia:null;
}
const api={pisoOrden,desfaseVL,validarCopia,fechaReal,fechaDoc,sinSello,iguales,sellar,marcaBorrado,unir,formatoFecha,leerFecha,suma,mesNatural,mesQueToca,mesesSinPlan,corteMes,base,factor};
host.XpNucleo=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
