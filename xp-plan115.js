/* Fechas de nómina. Entradas de solo lectura y persistencia local separada del libro de cartera. */
(function(host){
'use strict'
const K=host.XPKalman115,F=host.XpCortesVL,H=host.XPFiltro115
const {add,day}=K
const marketKey='xp.115.factores',lockKey='xp.115.fecha.'
const ok=(b,msg)=>{if(!b)throw Error(msg)}
const usClosed=new Set('2026-01-01 2026-01-19 2026-02-16 2026-04-03 2026-05-25 2026-06-19 2026-07-03 2026-09-07 2026-11-26 2026-12-25 2027-01-01 2027-01-18 2027-02-15 2027-03-26 2027-05-31 2027-06-18 2027-07-05 2027-09-06 2027-11-25 2027-12-24'.split(' '))
const usOpen=d=>day(d)&&![0,6].includes(new Date(d).getUTCDay())&&!usClosed.has(d)
const refresh=()=>host.XpNomina?.refresh()
let loading='',ready=false,extra=[],lastInput='',result=null,locks=new Map()
function readMarket(rows,today){
 let last=K.us.at(-1),d=last[0];const a=[]
 for(const [date,factor,v] of rows){
  for(d=add(d,1);!usOpen(d);)d=add(d,1)
  if(date!==d||date>=today||!Number.isFinite(factor)||factor<=.7||factor>=1.3||!Number.isFinite(v)||v<8||v>90)break
  last=[date,last[1]*factor,v];a.push(last)
 }
 return a
}
try{extra=readMarket(JSON.parse(localStorage.getItem(marketKey)||'[]'),F.nowMadrid().fecha)}catch{}
function recibir(payload,report){
 try{
  const until=F.nowMadrid().fecha,vix=new Map(report[4].rows)
  const raw=Object.entries(payload.sp115||{}).sort(([a],[b])=>a.localeCompare(b)).map(([d,z])=>[d,z,vix.get(d)])
  const valid=readMarket(raw,until)
  if(!valid.length||valid.length<extra.length)return
  extra=valid;lastInput='';refresh()
  try{localStorage.setItem(marketKey,JSON.stringify(raw.slice(0,valid.length)))}catch{}
 }catch{}
}
async function load(){
 if(loading||ready)return
 loading='cargando'
 try{
  const arrays=await Promise.all([0,1].map(async i=>{
   const ctrl=new AbortController(),timer=setTimeout(()=>ctrl.abort(),18000)
   try{
    const r=await fetch('./xp-analogos115-'+i+'.bin?v=115',{signal:ctrl.signal})
    if(!r.ok||!r.body)throw Error()
    const bytes=await new Response(r.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()
    return new Float64Array(bytes)
   }finally{clearTimeout(timer)}
  }))
  K.install(arrays);ready=true;loading=''
 }catch{loading='error'}
 lastInput='';refresh()
}
host.addEventListener('online',()=>{if(!ready&&loading==='error'){loading='';refresh()}})
function lastDay(i,d){
 for(let j=0;j<20;j++){d=add(d,-1);const b=F.open(i,d);if(b===true)return d;if(b==null)break}
 throw Error('Falta el calendario anterior a la nómina.')
}
function agenda(cal){
 const opens=F.funds.map((_,i)=>cal.days.filter(d=>F.open(i,d)===true))
 const pending=opens.map((_,i)=>lastDay(i,cal.first))
 const cuts=pending.map((d,i)=>lastDay(i,d))
 return {opens,pending,cuts}
}
// La misma prioridad que en la simulación. Se convierte la predicción a APERTURAS de ese fondo.
function model({series,cal,cash,x9,opens,pending,cuts,us,enabled=true,maps,vixSeries}){
 const {miedo:fear,col,vix}=x9
 const plate=H.prepare({series,cuts,cal,opens,t:3,maps})
 const errors=[],choices=[],predictions=[]
 const k=opens.map((op,i)=>{
  const n=plate.schedules[i].N
  if(!cash[i]||fear||col<.1)return n
  try{
   ok(enabled,'Kalman no disponible')
   let until=pending[i]
   while(!usOpen(until))until=add(until,-1)
   ok(us.some(x=>x[0]===until),'Falta el cierre de EE. UU.')
   const pred=K.predict(i,series[i].filter(q=>q[0]<=cuts[i]),us.filter(q=>q[0]<=until),pending[i])
   const j=pred.h,send=op[j],vl=op[j+F.funds[i].ejecucion]
   predictions[i]=pred
   choices.push({i,h:j,us:pred.lastUS})
   if(!j||!send||!vl||vl>=cal.limit||!cal.days.includes(send))return n
   return {send,vl}
  }catch(e){errors.push(i);return n}
 })
 const decision=H.decide(plate,{cash,vix,fear,col,k})
 const lines=decision.lines.map(r=>({i:r.i,via:r.H,send:r[r.H].send,exec:r[r.H].vl}))
 // La referencia queda disponible si un ISIN no tiene historia suficiente.
 let selected=lines
 if(enabled&&!errors.length&&!fear&&col>=.10&&host.XPRevision118?.version==='119-P'&&Array.isArray(vixSeries)){
  selected=host.XPRevision118.apply(lines,{cal,series,cuts,decision,vix:vixSeries})
  if(host.XPSelector120)selected=selected.map((r,i)=>host.XPSelector120.review(r,decision.lines[i],predictions[i],cal,series[i],cuts[i],opens[i],pending[i],vixSeries))
 }else if(enabled&&!errors.length&&!fear&&col>=.10&&vixSeries!==undefined){
  selected=lines.map(r=>({...r,without118:true}))
 }
 const signals=decision.lines.map((l,i)=>{
  if(l.blocked)return null
  const pred=predictions[i],h=pred?.h
  // Only expose real evaluated proposals with an executable date. Never interpret a missing/invalid prediction as an immediate signal.
  const kalman=Number.isInteger(h)&&((h===0&&l.K.send===l.N.send)||(h>0&&l.K.send===opens[i][h]&&l.K.send!==l.N.send))?{send:l.K.send,vl:l.K.vl,h}:null
  return {kalman,e5:{send:l.U.send,vl:l.U.vl}}
 })
 return {lines:selected,errors,choices,signals,asof:plate.asof,shock:plate.shock,votes:decision.n}
}
const label={N:'Primera fecha útil',U:'E5 Unanimidad',K:'Kalman',A:'XP-BRAIN · ajuste de Kalman'}
const valid=(r,cal,cash)=>r?.lines?.length===4&&r.lines.every((v,i)=>v.i===i&&Object.hasOwn(label,v.via)&&cal.days.includes(v.send)&&v.exec<cal.limit&&v.send>=cal.first&&F.estimarEjecucion(i,v.send,'antes')?.ejecucion===v.exec&&(!cash[i]||v.via==='N'||v.via==='A'||v.send>cal.first))
// View only; old locks are not recalculated or rewritten.
function signalView(calc,i,cal){
 const s=calc?.signals?.[i],l=calc?.lines?.[i]
 const lawful=d=>day(d)&&cal.days.includes(d)&&d>=cal.first&&d<cal.limit&&F.estimarEjecucion(i,d,'antes')?.vigencia===d
 const v=z=>lawful(z?.send)&&F.estimarEjecucion(i,z.send,'antes')?.ejecucion===z.vl?{send:z.send,vl:z.vl}:null
 // Old plans retain only actual chosen Kalman dates or a recorded corrected date, never reconstruct missing evidence.
 const oldDate=l?.via==='K'?l.send:l?.via==='A'?l.detail?.original:null
 const known=lawful(oldDate)?{send:oldDate,vl:F.estimarEjecucion(i,oldDate,'antes').ejecucion}:null
 const kalman=s?v(s.kalman):known,e5=s?v(s.e5):l?.via==='U'?v({send:l.send,vl:l.exec}):null
 return kalman||e5?{kalman,e5}:undefined
}
function plan(cal,c,raw,clock){
 const x=c.x9
 if(c.blocked)return {rows:[],message:'Hay órdenes por conciliar. Revisa su estado antes de enviar otra.'}
 if(!['pending','preview'].includes(c.kind))return null
 const preview=c.kind==='preview',cash=(c.amounts||[]).map(v=>Math.round(100*v))
 const stop=message=>({rows:[],message,preview})
 if(cash.length!==4||!cash.some(Boolean)||!cash.every(n=>Number.isSafeInteger(n)&&n>=0))return stop('Revisa el importe asignado a cada fondo.')
 if(!x||!Number.isFinite(x.vix)||x.vix<=0||!Number.isFinite(x.col)||x.mesVix!==add(cal.m+'-01',-1).slice(0,7)||x.miedo!==(x.vix>30&&x.col>=.10))return stop('Revisa la media mensual del VIX y el colchón del plan.')
 if(!day(cal.first)||clock.fecha>=cal.limit)return stop('Ciclo terminado. Revisa las órdenes registradas.')
 const before=clock.fecha<cal.first
 const missed=F.funds.map((f,i)=>clock.fecha===cal.first&&F.open(i,clock.fecha)===true&&clock.min>=f.corte)
 const affected=missed.some((v,i)=>v&&cash[i])
 const allMissed=cash.every((v,i)=>!v||missed[i])
 const veto=x.miedo||x.col<.1,app=host.mp91?.(),m=app?.SM?.at(-1)
 const key=lockKey+cal.m,stamp=JSON.stringify([cal.first,cal.limit,cash,x.vix,x.col,m?.creado||m?.guardado||c.plan])
 let fixed=null,stored=false,warning='',message='',calc=null
 if(!preview&&!veto&&!before){
  let row=locks.get(key)
  try{row=JSON.parse(localStorage.getItem(key)||'null')||row}catch{}
  if(row?.stamp===stamp&&valid(row,cal,cash)){fixed=row;stored=true}
 }
 if(veto)message=x.miedo?'Prioridad del VIX. Sin aplazamientos.':'Colchón inferior al 10 %. Sin aplazamientos.'
 else if(before)message='Calendario provisional. La señal se calcula el primer día de envío, antes de las 09:00 de Madrid.'
 else if(fixed){calc=fixed;if(fixed.missed)warning='El primer corte ya había pasado en algunos fondos. Se usa su siguiente apertura.'}
 else if(clock.fecha!==cal.first||allMissed||c.sent?.length||c.disponible>cal.first)message='Sin señal fijada a tiempo. Se usa la primera fecha disponible por fondo.'
 else{
  if(!loading&&!ready)load()
  const series=host.XPCierres105(raw.history,cal.first)
  const input=JSON.stringify([cal.m,cal.first,cal.limit,cash,x.vix,x.col,series,raw.vix,ready,extra.at(-1)])
  try{
   if(input!==lastInput){
    const a=agenda(cal)
    ok(a.cuts.every((d,i)=>series[i].some(x=>x[0]===d)),'Faltan cierres de los fondos.')
    result=model({series,cal,cash,x9:x,...a,us:K.us.concat(extra),enabled:ready,vixSeries:raw.vix});lastInput=input
   }
   calc=result
   if(affected){
    warning='El primer corte ya pasó en algunos fondos. Se usa su siguiente apertura.'
    calc={...result,lines:result.lines.map((l,i)=>missed[i]?{i,via:'N',send:cal.first,exec:F.estimarEjecucion(i,cal.first,'antes')?.ejecucion}:l)}
   }
   ok(valid(calc,cal,cash),'Calendario no válido.')
   if(calc.errors.length){
    message=loading==='cargando'?'Preparando Kalman. Espera a que termine el cálculo.':!ready?'No se ha podido cargar Kalman. Solo se aplica E5.':'Kalman incompleto. Actualiza los cierres de EE. UU. En los fondos sin datos se aplica solo E5.'
   }else if(!preview){
    const rec={stamp,lines:calc.lines,signals:calc.signals,missed:affected,version:'120-S10'}
    locks.set(key,rec);stored=true
    try{localStorage.setItem(key,JSON.stringify(rec))}catch{warning='La fecha solo se conserva en esta pestaña.'}
   }
  }catch{calc=null;message='Faltan cierres o calendario. Actualiza los datos. Se muestra la primera fecha disponible, sin señal de espera.'}
 }
 const rows=[]
 const oldPlan=!!(fixed&&fixed.version!=='120-S10')
 if(oldPlan)message=fixed.version===118?'Fechas fijadas con v118. Se conserva el plan original.':'Se conservan las fechas fijadas antes de v120-S10.'
 else if(calc?.lines.some(v=>v.without118&&v.via==='K'))message='Sin previsión completa en algún fondo. Se mantiene la fecha original de Kalman en ese fondo.' 
 for(let i=0;i<4;i++){
  if(!cash[i]||c.sent?.includes(i))continue
  const proposed=calc?.lines[i],f=F.funds[i]
  let send=proposed?.send||cal.first
  if(day(c.disponible)&&c.disponible>send)send=c.disponible
  const original=F.estimarEjecucion(i,send,'antes')
  const expired=original&&(original.vigencia<clock.fecha||original.vigencia===clock.fecha&&clock.min>=f.corte)
  const estimate=expired?F.estimarEjecucion(i,clock.fecha,F.phaseAt(i,clock.min)):original
  const base={i,provisional:!!f.provisional,plazo:f.ejecucion,corte:f.corte}
  if(!estimate||estimate.ejecucion>=cal.limit){rows.push({...base,state:'blocked',note:'Sin margen confirmado antes del próximo cobro'});continue}
  const {vigencia:fecha,ejecucion:target,reducida}=estimate
  const via=expired?'N':proposed?.via||'N'
  const state=reducida?'check':fecha===clock.fecha?'today':'future'
  rows.push({...base,fecha,target,via,origin:label[via],state,reducida,
   price:F.estimate(i,fecha,'antes')?.vl,
   review:!expired&&proposed?.send===send&&!oldPlan?proposed.detail:undefined,
   signals:!veto&&!expired&&!oldPlan&&proposed?.send===send&&!(affected&&missed[i])?signalView(calc,i,cal):undefined,
   note:reducida?'Confirma el horario reducido.':expired?'El corte anterior pasó. Comprueba que aún no la hayas enviado.':''})
 }
 return {rows,preview,stored,oldPlan,incomplete:!veto&&!stored&&(!calc||!!calc.errors?.length),waiting:!!(!fixed&&!veto&&!before&&calc?.errors?.length&&loading==='cargando'),message:[message,warning].filter(Boolean).join(' ')}
}
host.XPPlan115={plan,model,agenda,recibir,load,status:()=>({ready,loading,last:(extra.at(-1)||K.us.at(-1))[0]})}
})(window)
