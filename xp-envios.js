/* xPerity 120-S10. Avisos del plan y simulación de fechas por ISIN. */
(function(host){
'use strict'
const F=host.XpCortesVL, E=host.XpEntry101, fondos=F.funds
const nombres=['iShares World','iShares Emergentes','Vanguard Small Cap','Vanguard Bonos']
const valida=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
const mover=(d,n)=>new Date(Date.parse(d)+86400000*n).toISOString().slice(0,10)
const fecha=(d,det=false)=>new Intl.DateTimeFormat('es-ES',{weekday:'long',day:'numeric',month:det?'long':'short',...(det?{year:'numeric'}:{}),timeZone:'UTC'}).format(new Date(d)).replace(',','').replace(/\./g,'')
const corta=d=>fecha(d).replace(/ de /g,' ')
const titulo=s=>s[0].toUpperCase()+s.slice(1)
const dos=n=>String(n).padStart(2,'0'),hora=m=>dos(Math.floor(m/60))+':'+dos(m%60)
const hoy=()=>F.nowMadrid()
const correcto=x=>Number.isFinite(x)&&x>0
const blanco=()=>({individual:[null,null,null,null],comun:null})
function senales(raw,d,core){
 const a=blanco()
 if(!raw?.history||!valida(d))return a
 // Usar solo cierres y emisiones disponibles. El límite superior de XPEntrySource101 es exclusivo.
 const s=host.XPEntrySource101(raw.history,raw.vix,mover(d,1),raw.holdings)
 const log=core?.displayGeometry, minimo=log?.extrema?.min
 const diaMapa=(host.XpOrdenX11.sesion(d)&&d===core?.day)||core?.day===E.next(d)
 if(diaMapa&&valida(minimo?.day)&&minimo.day>=d&&correcto(minimo.value)&&log.forecastDays?.includes(minimo.day)
    &&core.latest?.length===4&&core.latest.every((f,i)=>valida(f)&&f<=d&&f===s.series[i].filter(v=>v[0]<core.day).at(-1)?.[0])){
  a.comun={day:minimo.day,origin:'Núcleo'}
 }
 s.signals.forEach((g,i)=>{
  const last=s.series[i]?.at(-1)?.[0]
  if(!g?.on||g.z!==-1||!correcto(g.P)||!valida(last)||g.vl!==last||last>d||!valida(g.em)||g.em>d||g.em<last||
     !valida(g.T)||g.T<d||g.T<g.em||g.T<=last||g.T>E.next(last,15)||!host.XpOrdenX11.sesion(g.T))return
  a.individual[i]={day:g.T,origin:'GIROS-10'}
 })
 return a
}
function situacion(i,c,cal,s,objetivo){
 if(c.blocked)return 'Revisa las órdenes pendientes'
 if(c.sent?.includes(i))return 'Ya enviada'
 if(c.kind!=='pending'&&c.kind!=='preview')return ''
 if(!correcto(c.amounts?.[i]))return 'Sin importe asignado'
 if(!valida(cal?.first)||!valida(cal?.limit))return 'Revisa la nómina'
 if(c.x9?.miedo===true||c.x9?.col<.1)return 'Prioridad S70/VIX · sin espera'
 if(!c.x9||c.x9.mesVix!==mover(cal.m+'-01',-1).slice(0,7)||!Number.isFinite(c.x9.vix)||
   typeof c.x9.miedo!=='boolean'||!Number.isFinite(c.x9.col)||c.x9.miedo!==(c.x9.vix>30&&c.x9.col>=.10))return 'Revisa el VIX y el colchón'
 if(!s)return ''
 if(s<cal.first)return 'Envío anterior a la nómina'
 if(s>=cal.limit||objetivo>=cal.limit)return 'Fuera del ciclo de nómina'
 if(c.disponible&&s<c.disponible)return 'Plan todavía no disponible'
 return ''
}
function clasificar(i,signal,clock,c={},cal=null,sim=false){
 const f=fondos[i],base={i,plazo:f.ejecucion,corte:f.corte,target:signal?.day,origin:signal?.origin,provisional:!!f.provisional}
 if(!valida(signal?.day))return {...base,state:'none',note:'Sin mínimo vigente'}
 const z=F.paraObjetivo(i,base.target)
 if(z.error)return {...base,state:z.error,note:z.error==='cerrado'?'Fondo cerrado el día objetivo':'Falta calendario para esa fecha'}
 const row={...base,...z}
 if(sim)return {...row,state:'demo',note:z.reducida?'Horario reducido · confirma el corte':''}
 const motivo=situacion(i,c,cal,row.fecha,base.target)
 if(motivo)return {...row,state:'blocked',note:motivo}
 if(row.fecha<clock.fecha||row.fecha===clock.fecha&&clock.min>=row.corte){
  const first=F.estimarEjecucion(i,clock.fecha,F.phaseAt(i,clock.min))
  const siguiente=first?.ejecucion
  return {...row,state:'late',siguiente,note:siguiente?'Si envías ahora, la ejecución se estima para el '+corta(siguiente)+(first.reducida?' · revisar horario':''):'Sin calendario para otra ejecución'}
 }
 if(row.reducida)return {...row,state:'check',note:'Horario reducido · confirma el corte'}
 return {...row,state:row.fecha===clock.fecha?'today':'future'}
}
const vigente=x=>['today','future'].includes(x.state)
const revisarFecha=r=>vigente(r)||r.state==='check'
const ordenar=(a,b)=>Number(revisarFecha(b))-Number(revisarFecha(a))||(a.fecha||'z').localeCompare(b.fecha||'z')||a.corte-b.corte||a.i-b.i
function programar(datos,clock,c,cal,modo='auto',dia=''){
 return fondos.map((_,i)=>{
  const signal=modo==='demo'?{day:dia,origin:'Ejemplo'}:modo==='core'?datos.comun:datos.individual[i]||datos.comun
  return clasificar(i,signal,clock,c,cal,modo==='demo')
 }).sort(ordenar)
}
// La disponibilidad heredada usa las 09:00 para todos. Para los avisos se aplica el corte de cada ISIN.
function contexto(plan,cal){
 const c={kind:plan.kind,x9:plan.x9,blocked:plan.blocked,sent:plan.sent?.slice(),amounts:plan.amounts?.slice(),disponible:plan.available}
 const x=host.mp91?.(),m=x?.SM?.at(-1)
 const mismoCiclo=m?.mes===cal?.limit?.slice(0,7)||c.kind==='observe'&&/^\d{4}-\d{2}$/.test(m?.mes||'')&&clock.fecha<host.XpNomina.payday(m.mes)
 if(mismoCiclo&&m?.guardado){
  const lines=(x.RR?.at(-1)?.lines||[]).filter(l=>!l.rechazado&&l.tipo==='aportacion'&&l.importe>0)
  c.sent=[...new Set([...(c.sent||[]),...lines.filter(l=>x.ST(m.hechos?.[l.id])>0).map(l=>l.a)])]
  if(c.kind==='pending'&&valida(m.guardado))c.disponible=m.guardado
  if(m.fechaOrden&&m.fechaOrden<m.guardado)c.blocked=true
 }
 return c
}
function eventos(rows){
 return rows.filter(revisarFecha).sort(ordenar)
}
function calendario(rows,clock,stamp){
 const activos=eventos(rows).filter(vigente).filter(x=>x.fecha>clock.fecha||x.corte>clock.min+1)
 if(!activos.length)return ''
 const fmt=s=>s.replace(/-/g,'')
 const out=F.calendarText([],stamp).split('END:VCALENDAR')[0].trimEnd().split('\r\n')
 out[2]='PRODID:-//xPerity//Avisos de envio 120-S10//ES'
 for(const r of activos){
  const m=r.fecha===clock.fecha?Math.max(clock.min+1,r.corte-30):r.corte-30
  const texto='Envío de '+nombres[r.i]
  out.push('BEGIN:VEVENT','UID:ejecucion-'+fondos[r.i].isin+'-'+fmt(r.target)+'@xperity.local','DTSTAMP:'+stamp,
   'DTSTART;TZID=Europe/Madrid:'+fmt(r.fecha)+'T'+hora(m).replace(':','')+'00','DURATION:PT1M',
   'SUMMARY:xPerity · '+texto+' antes de las '+hora(r.corte),
   'DESCRIPTION:'+(r.via&&valida(r.price)?'VL estimado '+r.price+'. ':'')+'Ejecución estimada '+r.target+'. '+(r.provisional?'Plazo provisional. ':'')+'Revisa la señal antes de decidir.',
   'BEGIN:VALARM','TRIGGER:PT0M','ACTION:DISPLAY','DESCRIPTION:'+texto+' en xPerity','END:VALARM','END:VEVENT')
 }
 // RFC 5545, plegado por octetos sin partir caracteres españoles.
 return out.concat('END:VCALENDAR','').map(line=>{
  let s='',n=0
  for(const ch of line){const len=new TextEncoder().encode(ch).length;if(n+len>75){s+='\r\n ';n=1}n+=len;s+=ch}
  return s
 }).join('\r\n')
}
const api={clasificar,programar,senales,calendario,eventos}
host.XPEnvios=api
if(typeof module!=='undefined')module.exports=api
if(!host.document)return
const id=s=>document.getElementById(s)
const enlaces=new Map()
function enPantalla(){
 for(const [b,actualiza] of enlaces)if(b.isConnected)actualiza();else enlaces.delete(b)
}
const style=document.createElement('style')
style.textContent=`
#aviso114inicio{order:-7}
.avisos114 [data-pre118]{margin-top:10px}
#av114dialog .av114item .rev118{display:block;color:#b9d1da;line-height:1.55;font-size:12px;margin:6px 0 0}
.avisos114{min-width:0;margin:0 0 12px;color:var(--ink);font:500 14px/1.45 var(--f,system-ui)}
.avisos114:empty{display:none}
body.priv .avisos114,body.priv #aviso114open{display:none!important}
#inicio.priv .avisos114{display:none}
.avisos114 .av114card{color:inherit;background:var(--card);border-radius:14px;padding:15px 16px;border:1px solid var(--line);font-size:14px;letter-spacing:0;margin:0;text-align:left}
.avisos114 .av114card[data-hoy]{border:2px solid #179977;padding:14px 15px}
.avisos114 .av114card strong{display:block;color:var(--ink);font-size:16px;line-height:1.3;margin:6px 0 3px;letter-spacing:-.3px}
.avisos114 .av114head{display:flex;align-items:center;justify-content:space-between;gap:6px;font-size:10px;font-weight:750;text-transform:uppercase;letter-spacing:1.05px;color:var(--ok)}
body .avisos114 button.av114link{border:0;box-shadow:none;background:var(--amberBg);color:var(--acc);padding:7px 11px;border-radius:8px;font:650 12px system-ui;cursor:pointer;min-height:34px;width:auto;text-transform:none;letter-spacing:0}
.avisos114 .av114sub{display:block;color:var(--ink2);font-size:13px;line-height:1.5}
.avisos114 .av114row{display:flex;align-items:center;justify-content:space-between;gap:8px;border-top:1px solid var(--line);padding:10px 0;font-size:13px;line-height:1.4}
.avisos114 .av114row:last-of-type{padding-bottom:0}
.avisos114 .av114row>div+div{text-align:right;flex:0 0 auto;max-width:51%}
.avisos114 .av114row>div+div b{font-size:12px}
.avisos114 .av114row>div:first-child small{margin-top:3px}
.avisos114 .av114row>div:first-child small span{display:block}
.avisos114 .av114row>div:first-child small span+span{color:var(--ink)}
.avisos114 .av114row b{font-weight:680;display:block}
.avisos114 .av114row small{color:var(--ink2);display:block;font-size:12px}
.avisos114 .av114row[data-state=today] b{color:var(--ok)}
.avisos114 .av114row[data-state=late] b{color:var(--bad)}
.avisos114 .av114table{margin-top:11px}
.avisos114 .av114warning{color:var(--acc);font-size:12px;margin:9px 0 0}
#nom105 details.antes114{margin-top:15px;border-top:1px solid var(--line);padding:14px 0}
#nom105 details.antes114>summary{cursor:pointer;font-size:13px}
#av114dialog{background:#0d1924;color:#edf5fa;padding:0;width:min(594px,96vw);max-width:96vw;max-height:92vh;max-height:92dvh;border:1px solid #374957;border-radius:21px;margin:auto;font:500 14px/1.45 system-ui;text-align:left;overflow:auto;overscroll-behavior:contain;color-scheme:dark;box-shadow:0 28px 98px #0005}
#av114dialog::backdrop{background:rgba(4,12,22,.80)}
body:has(#av114dialog[open]){overflow:hidden}
#av114dialog *{box-sizing:border-box;font-family:inherit}
#av114dialog .av114pad{padding:0 20px 20px}
#av114dialog .av114hdr{display:flex;align-items:center;justify-content:space-between;gap:8px;background:#0d1924;position:sticky;top:0;z-index:1;padding:18px 20px 15px}
#av114dialog .av114hdr small,#av114dialog .av114tag{display:block;margin:0;color:#78dec0;font-weight:720;letter-spacing:1.32px;text-transform:uppercase;font-size:10px}
#av114dialog h2,#av114dialog h3{text-transform:none;margin:4px 0 0;font:700 26px/1.16 system-ui;color:#f6fafc;letter-spacing:-.8px}
#av114dialog h3{font-size:22px}
#av114dialog button{width:auto;min-height:40px;line-height:1.25;font-size:13px;font-weight:660;text-transform:none;letter-spacing:0;border:1px solid #334956;border-radius:10px;cursor:pointer;padding:9px 13px;color:#e3eff5;background:#162735;box-shadow:none}
#av114dialog button:focus-visible,#av114dialog input:focus-visible{outline:2px solid #ffffff;outline-offset:3px}
#av114dialog button:hover{border-color:#7bbcab}
#av114dialog #av114exit{width:40px;font-size:23px;padding:0;line-height:1.1;border-radius:50%}
#av114dialog .av114tabs{display:flex;background:#172734;gap:3px;border-radius:12px;padding:4px}
#av114dialog .av114tabs button{flex:1;background:none;color:#b9c9d6;padding:8px 6px;border:none;min-height:37px;font-size:13px}
#av114dialog .av114tabs button[aria-pressed=true]{color:#10262d;background:#80e1c4}
#av114dialog [hidden]{display:none!important}
#av114dialog #av114picker{margin-top:14px}
#av114dialog #av114picker label{display:block;font-size:12px;color:#c1d1dd;margin-bottom:5px}
#av114dialog input{padding:7px 9px;width:100%;max-width:100%;min-width:0;text-align:left;border:1px solid #405667;background:#142533;color:#ecf5f8;border-radius:8px;min-height:44px;font:600 16px system-ui}
#av114dialog .av114field{position:relative;min-width:0}
#av114dialog .av114field input{height:100%;margin:0}
#av114dialog .av114field span{position:absolute;inset:1px 36px 1px 1px;border-radius:8px 0 0 8px;display:flex;align-items:center;color:#e3eff5;font-weight:650;font-size:15px;background:#142533;padding-left:9px;pointer-events:none}
#av114dialog .av114field input:focus+span{display:none}
#av114dialog .av114field input:not(:focus){color:transparent}
#av114dialog .av114pickline{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px}
#av114dialog #av114example{padding:7px 10px;color:#f0d286;font-size:12px}
#av114dialog .av114summary{padding:20px 0 14px}
#av114dialog .av114summary small,#av114dialog .av114item small,#av114dialog .av114foot{display:block;color:#a8bdce;font-size:12px;line-height:1.5;font-weight:470;margin-top:3px}
#av114dialog .av114summary small{font-size:13px;margin-top:7px}
#av114dialog .av114item{font-variant-numeric:tabular-nums;padding:11px 0 12px;border-top:1px solid #2a3d4d}
#av114dialog .av114item b{font-size:15px;line-height:1.28;color:#f6fafc;display:block;font-weight:680;letter-spacing:-.24px}
#av114dialog .av114fund{display:flex;align-items:baseline;gap:4px;justify-content:space-between}
#av114dialog .av114fund span{font-size:12px;color:#c3d1db;font-weight:550}
#av114dialog .av114send{display:flex;align-items:baseline;gap:8px;justify-content:space-between;margin-top:5px}
#av114dialog .av114send b{color:#86e2c7;font-weight:690;font-size:15px}
#av114dialog .av114send span{font-size:12px;color:#c5d5e0;font-weight:550}
#av114dialog .av114item[data-state=today]{background:#153036;margin:0 -8px;padding:12px 8px;border-radius:8px}
#av114dialog .av114item[data-state=late] b{color:#f3b49f}
#av114dialog .av114item[data-state=late] .av114send span{color:#f3b49f}
#av114dialog .av114item[data-state=check] .av114send b{color:#ebcc83}
#av114dialog #av114tipo{font-size:12px;display:flex;align-items:center;gap:5px;margin:9px 0 0}
#av114dialog #av114tipo button{flex:1;font-size:12px;padding:6px;min-height:33px;color:#becdd7}
#av114dialog #av114tipo button[aria-pressed=true]{color:#ffdc95;border-color:#bc9d60}
#av114dialog #av114hora{width:112px;min-height:39px;font-size:14px}
#av114dialog #av114horaLabel{display:flex;align-items:center;justify-content:space-between;margin:9px 0 0}
#av114dialog .av114pista{margin:8px 0 0;color:#e8c986;font-size:12px}
#av114dialog .av114item em{display:block;font-style:normal;color:#efce83;font-size:12px;line-height:1.42;margin-top:4px}
#av114dialog details{font-size:12px;color:#b6c8d6;padding:11px 0;margin:0}
#av114dialog summary{color:#f3ce80;font-size:13px;font-weight:620;cursor:pointer}
#av114dialog details p{font-size:12px;margin:6px 0 2px;color:#c2d4e4}
#av114dialog details summary+div{margin-top:7px}
#av114dialog .av114foot{border-top:1px solid #2a3d4d;padding-top:12px;margin:0}
#av114dialog #av114calendar{width:100%;margin:12px 0 6px;color:#9be6d5}
#av114dialog #av114calendarText{font-size:12px;color:#abbfce}
#av114dialog .av114tag.sim{color:#f3ce80}
#av114dialog .av114empty{text-align:left;padding:15px;border-radius:13px;background:#162938;border:1px solid #293f50;margin-bottom:16px}
#av114dialog .av114empty b{display:block;font-size:16px;color:#f5f9fa}
#av114dialog .av114empty span{display:block;color:#bfd0de;margin-top:5px}
#av114dialog .av114empty button{width:100%;color:#0d2332;background:#efcb80;border:0;margin:16px 0 0}
@media(max-width:450px){
 #av114dialog .av114tabs{display:grid;grid-template-columns:repeat(2,minmax(0,1fr))}
 #av114dialog .av114tabs:has(#av114plan[hidden]){grid-template-columns:repeat(3,minmax(0,1fr))}
 #av114dialog .av114tabs button{padding:7px 3px}
 #av114dialog .av114hdr{padding:16px 15px 13px}
 #av114dialog .av114pad{padding:0 15px 17px}
 #av114dialog .av114item b{font-size:14px}
 #av114dialog .av114item small{font-size:11.5px}
 #av114dialog .av114summary{padding:14px 0 12px}
 #av114dialog .av114fund span{font-size:11.5px}
 #av114dialog .av114tabs button{font-size:12px}
}
@media(max-width:350px){#av114dialog .av114send{flex-wrap:wrap;gap:2px 6px}#av114dialog .av114fund{flex-wrap:wrap}#av114dialog .av114pickline{grid-template-columns:1fr}}
`
document.head.append(style)
const diag=document.createElement('dialog')
diag.id='av114dialog'
diag.setAttribute('aria-labelledby','av114title')
diag.innerHTML=`<div class="av114hdr"><div><small>xPerity &nbsp; / &nbsp; Avisos de envío</small><h2 id="av114title">Cuándo enviar</h2></div><button id="av114exit" type="button" aria-label="Cerrar" autofocus>×</button></div>
<div class="av114pad"><div class="av114tabs" role="group" aria-label="Origen del objetivo"><button type="button" id="av114plan" hidden>Mi plan</button><button id="av114auto" type="button">Por fondo</button><button id="av114core" type="button">Núcleo</button><button id="av114demo" type="button">Simular fecha</button></div>
<div id="av114picker" hidden><label for="av114date" id="av114fechaLabel">Fecha del mínimo que quieres probar</label><div class="av114pickline"><div class="av114field"><input id="av114date" type="date" min="2026-12-01" max="2027-12-31"><span aria-hidden="true" id="av114dateDisplay"></span></div><button type="button" id="av114example">Probar viernes</button></div>
<div id="av114tipo" role="group" aria-label="Tipo de cálculo"><button id="av114atras" type="button">Cuándo enviar</button><button id="av114ida" type="button">Si envío ese día</button></div>
<label id="av114horaLabel" hidden>Hora de envío en Madrid<input type="time" value="08:30" id="av114hora"></label></div>
<div id="av114list" role="status" aria-live="polite"></div>
<div class="av114foot">Hora de Madrid. * El plazo de tres sesiones para iShares es provisional. La fecha de ejecución y la del precio aplicado pueden ser distintas.</div>
<div id="av114download" hidden><button type="button" id="av114calendar">Descargar avisos para el calendario</button><div id="av114calendarText"><span id="av114excluidas" hidden>Los días de horario reducido requieren confirmación y quedan fuera del archivo. </span>Importa el archivo para recibir un recordatorio por envío 30 minutos antes del corte. Si falta menos tiempo, se avisa al minuto siguiente. Después de un cambio o envío, elimina los avisos antiguos del calendario.</div></div></div>`
document.body.append(diag)
const panel=id('aviso114plan'),inicio=id('aviso114inicio')
id('pz94')?.before(panel)
let plan115=null,early118=[]
let datos=blanco(),context={},calendarioPlan=null,modo='auto',clock=hoy(),lastKey='',desdeEnvio=false
function muestraViernes(){
 const ref='2027-01-22'
 if(clock.fecha<='2027-01-18'||clock.fecha>'2027-12-18')return ref
 for(let k=7;k<29;k++){
  const d=mover(clock.fecha,k)
  if(new Date(d).getUTCDay()===5&&fondos.every((_,i)=>F.paraObjetivo(i,d).fecha))return d
 }
 return ref
}
function lineas(modoEnUso=modo){
 if(modoEnUso==='plan')return (plan115?.rows||[]).slice().sort(ordenar)
 return programar(datos,clock,context,calendarioPlan,modoEnUso,id('av114date').value)
}
function textoFecha(r){
 if(r.state==='blocked')return 'Sin aviso'
 if(!r.fecha)return 'Sin fecha'
 if(r.state==='late')return 'Plazo vencido'
 if(r.state==='today')return 'Hoy · '+corta(r.fecha).split(' ').slice(1).join(' ')
 return titulo(corta(r.fecha))
}
const ddmm=s=>valida(s)?s.slice(-2)+'/'+s.slice(5,7):'—'
function review118(r){
 if(!r.via||!r.fecha)return ''
 const z=r.review
 let text=valida(r.price)?'VL estimado del '+ddmm(r.price)+'. ':''
 if(z?.basis==='VL'&&[z.start,z.end,z.peak,z.cut,z.initial].every(valida)&&Number.isFinite(z.prob)&&z.prob>=0&&z.prob<=1){
  text+='Mínimo previsto del VL entre el '+ddmm(z.start)+' y el '+ddmm(z.end)+' ('+Math.round(z.prob*100)+' %). Día más probable '+ddmm(z.peak)+'.'
  if(r.via==='A'&&valida(z.original))text+=' Kalman proponía enviar el '+ddmm(z.original)+'. XP-BRAIN cambia la fecha para buscar un VL más bajo.'
  if(z.reason==='selector120'&&valida(z.brain))text+=' El selector conserva Kalman tras comparar su fecha con el '+ddmm(z.brain)+' de v119-P mediante Channel y GIROS.'
  else if(r.via==='K')text+=' Se mantiene la espera de Kalman.'
  if(r.via==='U')text+=' E5 tiene prioridad.'
  text+=' Preaviso calculado para el '+ddmm(z.initial)+' y revisión con cierre del '+ddmm(z.cut)+'.'
 }
 return text?'<small class="rev118">'+text+'</small>':''
}
function componer(r,peque,unico=false){
 const extra=r.via?(peque?'<span>'+r.origin+'</span>'+(valida(r.price)?'<span>VL estimado '+ddmm(r.price)+'</span>':'')+'<span>Ejecución '+corta(r.target)+'</span>':r.origin+' · ejecución '+corta(r.target)):r.target&&r.origin!=='Ejemplo'&&(!unico||datos.comun&&datos.individual.some(Boolean)&&modo==='auto')?r.origin+' · mínimo '+corta(r.target):''
 const valido=r.fecha&&r.state!=='blocked'
 const horaLimite=r.state==='check'||r.reducida?'Confirma el corte':'Antes de las '+hora(r.corte)
 const msg=r.note||''
 if(peque){
  return '<div class="av114row" data-state="'+r.state+'" data-i="'+r.i+'"><div><b>'+nombres[r.i]+'</b>'+
   (extra?'<small>'+extra+'</small>':'')+'</div><div><b>'+(valido?(r.state==='late'?'Plazo vencido':'Enviar · '+textoFecha(r)):'Sin envío')+'</b><small>'+(valido&&r.state!=='late'?horaLimite:msg)+'</small></div></div>'
 }
 const periodo=r.plazo+' '+(r.plazo===1?'sesión':'sesiones')+(r.provisional?'*':'')
 const envio='<div class="av114send"><b>'+(r.state==='late'?'Plazo vencido':'Enviar · '+textoFecha(r))+'</b><span>'+(r.state==='late'?titulo(corta(r.fecha))+' · '+hora(r.corte):horaLimite)+'</span></div>'
 return '<div class="av114item" data-state="'+r.state+'" data-i="'+r.i+'"><div class="av114fund"><b>'+nombres[r.i]+'</b><span>'+periodo+'</span></div>'+
  (extra?'<small>'+extra+'</small>':'')+(valido?envio+review118(r):'')+(msg&&r.state!=='check'?'<em>'+msg+'</em>':'')+'</div>'
}
function explicar(){
 return '<details><summary>¿Qué precio se aplicará?</summary><p>El valor liquidativo (VL) fija el precio de compra. En «Mi plan», v120-S10 busca un VL más bajo al revisar una espera de Kalman. La ejecución puede aparecer después. En «Simular fecha», el día objetivo sigue siendo el de ejecución.</p><p>La ficha y el historial de MyInvestor permiten comprobar el valor liquidativo aplicado. Los plazos de iShares son estimaciones.</p></details>'
}
function simularEnvio(d,hm){
 if(!valida(d)||!/^([01]\d|2[0-3]):[0-5]\d$/.test(hm))return '<div class="av114summary">Elige una fecha y una hora de envío.</div>'
 const [h,m]=hm.split(':').map(Number)
 const cab='<div class="av114summary"><span class="av114tag sim">Envío simulado · '+hora(h*60+m)+'</span><h3>'+titulo(fecha(d,true))+'</h3><small>Cuándo se ejecutaría la compra según tus plazos.</small></div>'
 const partes=fondos.map((f,i)=>{
  const fase=F.phaseAt(i,h*60+m),q=F.estimarEjecucion(i,d,fase)
  const regla=q?(q.vigencia!==d?'Entrada '+corta(q.vigencia):'Antes del corte'):''
  const nota=!q?'Sin calendario suficiente':q.reducida?'Confirma el horario reducido':(q.vigencia!==d?(F.open(i,d)===false?'Cerrado ese día. ':'Corte superado. '):'')+regla
  return '<div class="av114item" data-i="'+i+'"><div class="av114fund"><b>'+nombres[i]+'</b><span>Corte '+hora(f.corte)+'</span></div>'+
    (q?'<div class="av114send"><b>'+titulo(corta(q.ejecucion))+'</b><span>'+f.ejecucion+' '+(f.ejecucion===1?'sesión':'sesiones')+(q.provisional?'*':'')+'</span></div>':'')+'<small>'+nota+'</small></div>'
 })
 return cab+partes.join('')+explicar()
}
function resumen(rows){
 const live=eventos(rows),first=live[0],targets=[...new Set(rows.map(r=>r.target).filter(Boolean))]
 const own=rows.some(r=>r.origin==='GIROS-10'),basket=rows.some(r=>r.origin==='Núcleo')
 const today=first?.state==='today'||first?.state==='check'&&first.fecha===clock.fecha,late=rows.filter(r=>r.state==='late')
 const mismas=first&&live.filter(r=>r.fecha===first.fecha&&r.corte===first.corte&&r.target===first.target)
 const names=first?(mismas.length===2&&mismas.every(r=>r.i<2)?'Los dos iShares':nombres[first.i]):''
 const encabezado=targets.length===1?'Mínimo previsto el '+corta(targets[0]):targets.length?'Mínimos previstos por fondo':'Sin mínimo vigente'
 const texto=first?(today?'':'Enviar · ')+names+' · '+(today?'hoy':corta(first.fecha))+(first.state==='check'?' · confirmar horario reducido':' antes de las '+hora(first.corte)):late.length?'El plazo para llegar a la ejecución prevista ya pasó.':targets.length?'Consulta la situación de cada fondo.':'Prueba qué día enviarías cada orden si el mínimo cayera en viernes.'
 const estado=context.blocked?'Revisa las órdenes pendientes.':context.kind==='pending'?'Plan registrado.':context.kind==='preview'?'Vista previa del reparto.':'Solo referencia. Sin plan pendiente.'
 const origen=own&&basket?'GIROS-10 por fondo y, donde falta un mínimo propio, la referencia del Núcleo.':own?'Mínimos individuales de GIROS-10.':basket?'El mínimo del Núcleo es una referencia común para los cuatro fondos.':''
 const otros=today?live.filter(r=>r.fecha===clock.fecha&&!mismas.includes(r)).map(r=>'Enviar · '+nombres[r.i]+(r.state==='check'?' · confirmar corte':' antes de las '+hora(r.corte))):[]
 return {targets,today,late,encabezado,texto,estado,origen,first,own,basket,otros}
}
const pintar=(e,s)=>{if(e._avhtml!==s){e.innerHTML=s;e._avhtml=s}}
function resumenPlan(){
 const rows=lineas('plan'),first=eventos(rows)[0],isToday=first?.fecha===clock.fecha
 const today=isToday&&!plan115.preview&&!plan115.waiting
 const main=plan115.waiting?'Calculando la señal…':!first?'Revisar el plan':first.state==='check'?'Confirmar horario · '+corta(first.fecha):(isToday?'Hoy':titulo(corta(first.fecha)))+' antes de las '+hora(first.corte)
 const group=first?rows.filter(q=>q.fecha===first.fecha&&q.corte===first.corte).map(r=>nombres[r.i]).join(' y '):''
 const preview=plan115.preview?'Simulación de nómina':plan115.stored?'Plan de nómina · fechas fijadas':'Plan de nómina'
 const sub=first&&!plan115.waiting?group+' · ejecución estimada el '+corta(first.target):''
 return {rows,first,today,main,preview,sub}
}
function panelPlan(){
 const {rows,first,today,main,preview,sub}=resumenPlan()
 for(const el of [inicio,panel]){
  const completo=el===panel
  const detalle=completo&&rows.length&&!plan115.waiting?'<div class="av114table">'+rows.map(r=>componer(r,true)).join('')+'</div>':''
  const note=plan115.message?'<span class="av114sub">'+plan115.message+'</span>':''
  const aviso=first&&rows.some(r=>r.provisional)?'Los plazos de iShares son provisionales. ':''
  const more=!completo&&first&&!plan115.waiting&&rows.some(r=>r.fecha===first.fecha&&r.corte!==first.corte)?'<span class="av114sub">Hay más cortes ese día. Consulta las horas por fondo.</span>':''
  const caption=(plan115.preview?'Vista previa':today?'Envío de hoy':'Nómina')+(plan115.oldPlan?' · Plan anterior':' · XP-BRAIN v120-S10')
  pintar(el,'<div class="av114card"'+(today?' data-hoy':'')+'><div class="av114head"><span>'+caption+'</span><button type="button" class="av114link" aria-haspopup="dialog">Ver fechas</button></div><strong>'+main+'</strong>'+(sub?'<span class="av114sub">'+sub+'</span>':'')+more+note+detalle+
   (first?'<div class="av114warning">Hora de Madrid. '+aviso+'El precio puede ser de otro día.</div>':'')+'</div>'+(completo?pre118():''))
 }
}
function detallePlan(){
 const {rows,preview,main,sub}=resumenPlan()
 const stamp=host.XPPlan115.status().last
 const table=plan115.waiting?'':rows.map(r=>componer(r,false)).join('')
 return '<div class="av114summary"><span class="av114tag">'+preview+'</span><h3>'+main+'</h3>'+(sub?'<small>'+sub+'</small>':'')+(plan115.message?'<small>'+plan115.message+'</small>':'')+'</div>'+table+
  '<details><summary>Cómo decide XP-BRAIN v120-S10</summary><p>S70/VIX fija los importes. La fecha inicial es la primera apertura disponible tras cobrar. Con prioridad del VIX o un colchón inferior al 10 % se mantiene esa fecha.</p><p>Si las señales de E5 coinciden y superan sus filtros de mercado y ahorro, se aplaza el envío diez aperturas del fondo. Para los demás casos, Kalman puede proponer esperar 1, 2, 3, 5 o 10 aperturas. XP-BRAIN solo puede modificar la espera de Kalman. Respeta las órdenes inmediatas y las de E5.</p><p>Cinco aperturas antes de poder enviar se estima el mínimo por fondo. Al cobrar, el modelo revisa once posibles fechas de envío. El intervalo cubre tres fechas posibles de VL. El envío elegido busca un precio de compra más bajo y puede corresponder a un VL fuera de ese intervalo.</p><p>El cambio requiere avisos estables, margen de envío, una mejora prevista de al menos el 0,10 % y 0,20 € y al menos un 55 % de escenarios más baratos según el VL de ficha. La probabilidad de que el mínimo caiga en las tres fechas de VL alrededor de la propuesta debe igualar o superar la de Kalman. Son estimaciones.</p><p>Si v119-P modifica una espera de 1, 2, 3 o 5 aperturas, el selector compara ambas fechas con Kalman, Channel y GIROS. Puede recuperar la fecha de Kalman. Con 10 aperturas prevalece siempre v119-P. La ventaja del selector sigue sin confirmarse fuera de muestra.</p><p>Abre el plan antes de las 09:00 de Madrid el primer día para llegar a todos los cortes. Si ya pasó uno, se usa la siguiente apertura de ese fondo. Las fechas calculadas con datos completos quedan fijadas en este dispositivo. Las pestañas de mínimos muestran alternativas de XP-REC. xPerity nunca envía órdenes.</p><p>Referencia de EE. UU. hasta el '+corta(stamp)+'.</p></details>'+explicar()
}

function pre118(){
 if(!early118.length)return ''
 const list=early118.map(q=>'<div class="av114row"><div><b>'+nombres[q.i]+'</b><small>Posible mínimo del VL</small></div><div><b>'+ddmm(q.start)+' – '+ddmm(q.end)+'</b><small>'+Math.round(q.prob*100)+' % · aviso del '+ddmm(q.issue)+'</small></div></div>').join('')
 return '<div class="av114card" data-pre118><div class="av114head">XP-BRAIN · Preaviso de nómina</div>'+list+'<span class="av114sub">Tres posibles fechas de VL por fondo. Al cobrar se confirma si conviene cambiar la espera de Kalman. No envíes una orden con este preaviso.</span></div>'
}
function principal(){
 id('av114plan').hidden=!plan115
 if(plan115){panelPlan();return}
 if(modo==='plan')modo='auto'
 const rows=lineas('auto'),z=resumen(rows),tiene=z.targets.length>0
 for(const el of [inicio,panel]){
  const completo=el===panel
  const etiqueta=z.today?'Envío de hoy · Madrid':z.basket&&!z.own?'Mínimo del Núcleo':z.own?'Mínimos por fondo':'Avisos de envío'
  const tituloAviso=z.today?z.texto:z.encabezado
  const detalle=(z.today?z.encabezado:completo&&tiene?z.origen:z.texto)
  const tabla=completo&&tiene?'<div class="av114table">'+rows.map(r=>componer(r,true)).join('')+'</div>':''
  const resto=completo?'':z.otros.map(o=>'<span class="av114sub">'+o+'</span>').join('')
  const alerta=z.late.length&&z.first?'Ya venció el plazo de '+z.late.map(r=>nombres[r.i]).join(' y ')+'.':''
  const extra=tiene?z.estado+(rows.some(r=>r.target&&r.provisional)?' Plazo provisional en iShares.':'')+' El precio puede ser de otro día.':completo?'XP-BRAIN v120-S10 se activa con tu plan de nómina. Abre el plan el primer día antes de las 09:00.':''
  pintar(el,'<div class="av114card"'+(z.today?' data-hoy':'')+'><div class="av114head"><span>'+etiqueta+'</span><button type="button" class="av114link" aria-haspopup="dialog">'+(tiene?'Ver fechas':'Probar viernes')+'</button></div><strong>'+tituloAviso+'</strong><span class="av114sub">'+detalle+'</span>'+resto+tabla+
    (alerta?'<div class="av114warning">'+alerta+'</div>':'')+(extra?'<div class="av114warning">'+extra+'</div>':'')+'</div>'+(completo?pre118():''))
 }
}
const descargable=(r)=>vigente(r)&&(r.fecha>clock.fecha||r.corte>clock.min+1)
function mostrar(){
 if(!diag.open)return
 const demo=modo==='demo'
 const rows=lineas(),z=resumen(rows),pendientes=eventos(rows)
 for(const k of ['plan','auto','core','demo'])id('av114'+k).setAttribute('aria-pressed',String(modo===k))
 id('av114picker').hidden=!demo
 const d=id('av114date').value
 id('av114dateDisplay').textContent=valida(d)?d.split('-').reverse().join(' / '):'dd / mm / aaaa'
 id('av114download').hidden=demo||!!plan115&&(modo!=='plan'||plan115.waiting||!!plan115.incomplete)||!pendientes.some(descargable)||!!context.blocked||context.kind==='preview'
 const excluidas=pendientes.some(r=>r.state==='check')
 id('av114calendar').textContent='Descargar '+pendientes.filter(descargable).length+' '+(pendientes.filter(descargable).length===1?'aviso':'avisos')+' para el calendario'
 id('av114excluidas').hidden=!excluidas
 if(modo==='plan'&&plan115){pintar(id('av114list'),detallePlan());return}
 const ida=demo&&desdeEnvio
 id('av114atras').setAttribute('aria-pressed',String(!ida))
 id('av114ida').setAttribute('aria-pressed',String(ida))
 id('av114horaLabel').hidden=!ida
 id('av114fechaLabel').textContent=ida?'Fecha de envío que quieres probar':'Fecha del mínimo que quieres probar'
 id('av114example').textContent=ida?'Probar jueves':'Probar viernes'
 if(ida){
  id('av114download').hidden=true
  pintar(id('av114list'),simularEnvio(d,id('av114hora').value))
  return
 }
 const solo=z.targets.length===1
 const tag=demo?'Mínimo simulado · sin avisos':modo==='core'||z.basket&&!z.own?'Objetivo de ejecución · Núcleo':'Objetivo de ejecución por fondo'
 const tituloVista=solo?titulo(fecha(z.targets[0],true)):z.targets.length?'Objetivos por fondo':demo?'Elige una fecha':'Sin mínimo vigente'
 const leyenda=demo?'Fechas para lanzar las órdenes si buscas que se ejecuten ese día.':z.targets.length?z.origen+' '+z.estado+' El precio puede ser de otro día.':''
 const encabezado=(plan115&&!demo?'<p class="av114pista">Simulación de XP-REC. Para tu nómina, consulta «Mi plan».</p>':'')+'<div class="av114summary"><span class="av114tag'+(demo?' sim':'')+'">'+tag+'</span><h3>'+tituloVista+'</h3>'+(leyenda?'<small>'+leyenda+'</small>':'')+'</div>'
 const empty=demo?'':('<div class="av114empty"><b>¿Y si el mínimo fuese el viernes?</b><span>Prueba el calendario de los cuatro fondos sin cambiar tu plan ni guardar una previsión.</span><button id="av114try" type="button">Ver ejemplo del viernes</button></div>')
 pintar(id('av114list'),encabezado+(z.targets.length?rows.map(r=>componer(r,false,solo)).join('')+explicar():empty))
}
function refresh(cal,c,raw,t){
 try{
  clock=t;calendarioPlan=cal;context=contexto(c,cal)
  try{plan115=host.XPPlan115.plan(cal,context,raw,t)}catch{plan115={rows:[],message:'No se han podido comprobar las fechas. Revisa los datos del plan.'}}
  try{early118=host.XPRevision118?.prealert(cal,context,raw,t)||[]}catch{early118=[]}
  const core=host.XpEntryUI101?.get()
  const key=JSON.stringify([t.fecha,core?.day,core?.displayGeometry?.extrema?.min,core?.latest,raw?.history,raw?.vix,raw?.holdings])
  if(key!==lastKey){try{datos=senales(raw,t.fecha,core);lastKey=key}catch{datos=blanco();lastKey=''}}
  principal();mostrar();enPantalla()
 }catch(err){console.warn('No se pudo leer el mínimo en este cierre.',err);reset()}
}
function reset(){
 plan115=null;early118=[];datos=blanco();lastKey='';context={};calendarioPlan=null;clock=hoy();principal();mostrar();enPantalla()
}
function activar(k){
 desdeEnvio=false;modo=k
 if(k==='demo'&&!id('av114date').value)id('av114date').value=muestraViernes()
 mostrar();diag.scrollTop=0
}
function abrir(k=plan115?'plan':'auto'){
 if(document.body.classList.contains('priv'))return
 clock=hoy()
 host.XpNomina?.refresh()
 if(!diag.open)diag.showModal()
 activar(k)
}
function enGrafica(dest,isin,objetivo){
 const i=fondos.findIndex(f=>f.isin===isin)
 if(!valida(objetivo)||isin&&i<0)return
 const b=document.createElement('button')
 b.type='button';b.style.cssText='grid-column:1/-1;width:100%;border:1px solid #34786b;background:#122e33;color:#92ebd3;font-size:13px;font-weight:650;line-height:1.45;white-space:normal;height:auto;min-height:44px;padding:10px 12px'
 b.textContent='Mínimo '+corta(objetivo)+' · Ver plazos por fondo'
 if(i>=0){
  const actualiza=()=>{
   const r=lineas('auto').find(x=>x.i===i)
   const txt=datos.individual[i]?.day!==objetivo?'Revisar el aviso vigente del fondo':vigente(r)?(plan115?'Simulación · enviar ':'Enviar ')+corta(r.fecha)+' antes de las '+hora(r.corte)+' · ejecución estimada '+corta(r.target):r.note
   if(b.textContent!==txt)b.textContent=txt
  }
  enlaces.set(b,actualiza);actualiza()
 }
 b.addEventListener('click',()=>abrir(i<0?'core':'auto'))
 dest.append(b)
}
Object.assign(api,{refresh,reset,enGrafica,abrir,consultar:()=>lineas('auto'),nomina:()=>lineas('plan')})

for(const x of [inicio,panel])x.addEventListener('click',e=>{
 if(e.target.closest('.av114link')){
  if(plan115||lineas('auto').some(r=>r.target))abrir()
  else{id('av114date').value=muestraViernes();abrir('demo')}
 }
})
for(const k of ['plan','auto','core','demo'])id('av114'+k).onclick=()=>activar(k)
id('av114exit').onclick=()=>diag.close()
id('av114date').oninput=mostrar
id('av114date').onchange=mostrar
id('av114hora').oninput=mostrar
id('av114hora').onchange=mostrar
id('av114atras').onclick=()=>{desdeEnvio=false;mostrar()}
id('av114ida').onclick=()=>{desdeEnvio=true;mostrar()}
diag.addEventListener('click',e=>{
 if(e.target.id==='av114example'&&desdeEnvio){
  id('av114date').value=mover(muestraViernes(),-1);id('av114hora').value='08:30';mostrar()
 }else if(['av114example','av114try'].includes(e.target.id)){id('av114date').value=muestraViernes();activar('demo')}
})
id('av114calendar').onclick=()=>{
 if(modo==='demo'||plan115&&(modo!=='plan'||plan115.waiting||plan115.incomplete)||context.kind==='preview'||context.blocked)return
 const wasPlan=modo==='plan';clock=hoy();host.XpNomina?.render115?.();mostrar()
 if(wasPlan!== (modo==='plan')||id('av114download').hidden)return
 const stamp=new Date().toISOString().replace(/[-:]/g,'').slice(0,15)+'Z'
 const content=calendario(lineas(),clock,stamp)
 if(!content)return
 const link=document.createElement('a')
 link.href=URL.createObjectURL(new Blob([content],{type:'text/calendar;charset=utf-8'}))
 link.download='xPerity-avisos-'+clock.fecha+'.ics'
 document.body.append(link);link.click();link.remove();setTimeout(()=>URL.revokeObjectURL(link.href),30000)
}
// Un cambio de sesión o de corte debe actualizar también Inicio y el modal ya abierto.
function tick(){
 if(document.hidden)return
 const t=hoy(),nuevo=t.fecha!==clock.fecha||t.min>=540&&clock.min<540
 if(nuevo)host.XpEntryUI101?.refresh()
 if(!plan115&&(nuevo||t.min!==clock.min)){clock=t;principal();mostrar()}
 host.XpNomina?.refresh()
}
document.addEventListener('visibilitychange',tick)
host.addEventListener('focus',tick)
host.addEventListener('pageshow',tick)
host.addEventListener('storage',e=>{if(!e.key||e.key.startsWith('xp180.giros10.')||e.key.startsWith('xp.115.fecha.')){lastKey='';tick()}})
new MutationObserver(()=>{if(document.body.classList.contains('priv')&&diag.open)diag.close()}).observe(document.body,{attributes:true,attributeFilter:['class']})
function proximoMinuto(){
 const ms=Date.now()
 setTimeout(()=>{tick();proximoMinuto()},60080-ms%60000)
}
proximoMinuto();host.XpNomina.refresh()
})(typeof window==='undefined'?globalThis:window)
