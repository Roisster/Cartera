/* Presentación compartida entre la ficha y las fechas del plan. */
(function(host){
'use strict'
const date=d=>d.slice(8)+'/'+d.slice(5,7)
const n=(x,k=2)=>x.toFixed(k).replace('.',',')
const pct=x=>n(x*100,1)+' %'
const reasons={
 none:'El mapa no encuentra una espera con ventaja media y mayoría de escenarios favorables.',
 weak:'El ahorro o la probabilidad no llegan al mínimo exigido.',
 floor:'El cierre está junto al suelo o por debajo. Esperar exige el doble de ahorro.',
 low:'Mitad baja sin pendiente bajista. Esperar exige el doble de ahorro.',
 break:'La mediana perfora el suelo proyectado. Esperar exige el doble de ahorro.',
 invalid:'La proyección del canal no es válida.',
 retest:'La mediana sigue sobre el techo. Puede ser un retesteo. Esperar exige el doble de ahorro.',
 gap:'Faltan cierres consecutivos. Se mantiene la fecha inicial.',
 calendar:'No hay otra fecha de VL disponible en la ventana.',
 ok:'El ahorro previsto supera los mínimos aplicables.',
 bonds:'El reparto incluye bonos. El plan mantiene el primer envío.',
 vix:'La prioridad del VIX impide aplazar el envío.',
 small:'El tramo es inferior a 2 €. Se mantiene el primer envío.'
}
const style=`<style>
.xm15{display:block;box-sizing:border-box;font:14px/1.42 system-ui,sans-serif;font-variant-numeric:tabular-nums;color:#f0f6fc;background:#101b27;border:1px solid #2c4355;border-radius:16px;padding:14px;margin:12px 0;min-width:0;text-align:left;overflow-wrap:anywhere}
.xm15 .mr15{display:flex;align-items:baseline;justify-content:space-between;flex-wrap:wrap;gap:3px 8px;padding:5px 0}
.xm15 .mr15 span,.xm15 .sub15{color:#afc2d2;font-size:12px}
.xm15 .mr15 b{color:#f1f8fb;font-size:14px;font-weight:600;white-space:normal}
.xm15 .hd15{font-size:15px;letter-spacing:-.02em;color:#eaf3fb;font-weight:680}
.xm15 .lab15{color:#71e1c4;font-size:11px;letter-spacing:1.1px;font-weight:700;text-transform:uppercase}
.xm15 .out15{font-size:21px;letter-spacing:-.55px;font-weight:680;line-height:1.2;color:#fff;margin:4px 0}
.xm15 .sub15{margin:3px 0 7px;line-height:1.47}
.xm15 .tip15{color:#c3efdf;font-size:13px;border-left:2px solid #52d8b8;margin:9px 0 4px;padding:3px 0 3px 10px}
.xm15 .warn15{color:#ffc792;font-size:13px;margin:6px 0}
.xm15 .sep15{height:1px;background:#2c4151;margin:13px 0}
.xm15 .key15{display:flex;align-items:center;gap:3px 13px;flex-wrap:wrap;font-size:11.5px;color:#c0d0dc;margin:3px 0}
.xm15 svg.heat15{width:100%;height:auto;display:block;margin:5px 0;touch-action:pan-y}
.xm15 details summary,#nom105 .xm15 details summary{color:#a7d6ff;font-size:13px;padding:12px 0 3px;min-height:38px;cursor:pointer}
.xm15 .row15{display:grid;grid-template-columns:repeat(4,1fr);gap:3px;padding:6px 0;border-bottom:1px solid #2c4151;font-size:11px;text-align:right}
.xm15 .row15 span:first-child{text-align:left}
.xm15 .row15:first-of-type{color:#acbdcf}
</style>`
function plot(m,ch){
 const q=m.q,bands=ch?.bands||[]
 const bottom=Math.min(m.min,...bands.map(x=>x.lo)),top=Math.max(m.max,...bands.map(x=>x.hi))
 const y=v=>9+156*(top-v)/(top-bottom),x=j=>12+j*18.6
 const mx=Math.max(...q.flatMap(r=>r.density))
 const f=x=>x.toFixed(2)
 const text=(x,y,t,alignment='middle')=>'<text x="'+x+'" y="'+f(y)+'" text-anchor="'+alignment+'" fill="#acc0d2" font-size="12">'+t+'</text>'
 let s='<svg role="img" aria-label="Distribución de VL para 15 sesiones, mediana y canal C18" class="heat15" viewBox="0 0 342 194">'
 for(let k=0;k<5;k++){
  const v=bottom+(top-bottom)*k/4
  s+='<path d="M3 '+f(y(v))+'H282" stroke="#304050"/>'+text(341,y(v)+4,n(v,3),'end')
 }
 q.forEach((v,j)=>{
  const t=(m.max-m.min)/v.density.length
  v.density.forEach((w,k)=>{
   if(!w)return
   const a=m.min+t*k,b=a+t
   s+='<rect x="'+f(x(j)-9.13)+'" y="'+f(y(b))+'" width="18.26" height="'+f(Math.max(.12,y(a)-y(b)-.13))+'" fill="#ffa456" opacity="'+f(.92*Math.sqrt(w/mx))+'"/>'
  })
  if([0,5,9,14].includes(j))s+=text(Math.max(19,x(j)),187,date(v.day))
 })
 const line=(list,c,width,dash='')=>'<polyline points="'+list.map((v,j)=>f(x(j))+','+f(y(v))).join(' ')+'" fill="none" stroke="'+c+'" stroke-width="'+width+'" stroke-linejoin="round" stroke-dasharray="'+dash+'"/>'
 if(bands.length)for(const k of ['lo','hi'])s+=line(bands.map(o=>o[k]),'#59e3bf',2.2)
 if(bands.length)s+=line(bands.map(o=>(o.hi+o.lo)/2),'#60bba7',1,'4 4')
 s+=line(q.map(a=>a.mid),'#192d40',4.6)+line(q.map(a=>a.mid),'#ffffff',2.35)
 const vals=q.map(a=>a.mid),indices=[vals.indexOf(Math.min(...vals)),vals.indexOf(Math.max(...vals))]
 for(const j of new Set(indices))s+='<circle cx="'+f(x(j))+'" cy="'+f(y(vals[j]))+'" r="3.5" fill="#fff" stroke="#192d40" stroke-width="1.7"/>'
 return s+'</svg>'
}
const row=(a,b)=>'<div class="mr15"><span>'+a+'</span><b>'+b+'</b></div>'
const sub=s=>'<div class="sub15">'+s+'</div>'
const section=s=>'<div class="sep15"></div><div class="hd15">'+s+'</div>'
function render(a,cents=null,displayPlot=true){
 const {m,channel:ch,origin,manual,result:r,shadow,block,effective:e}=a,q=m.q,d=r.detail
 const technical=cents===null,other=shadow?.choice
 let s=style+'<div class="xm15" data-source="'+origin+'" data-send="'+e.send+'" data-nav="'+e.vl+'" data-shadow-send="'+(other?.send||'')+'">'
 s+='<div class="lab15">Mapa 15 · Filtro económico</div>'
 s+='<div class="out15">'+(technical?'Simulación':'Envío del plan')+' · '+date(e.send)+'</div>'
 s+=sub('VL previsto el '+date(e.vl)+(technical?' · Sin aplicar el reparto ni el mínimo en euros.':' · '+n(cents/100)+' €')+' Cierre de referencia del '+date(m.cut)+'.')
 if(block)s+='<div class="warn15">'+reasons[block]+'</div>'
 else s+='<div class="tip15">'+reasons[r.reason]+'</div>'
 if(displayPlot){s+=section('Proyección de 15 sesiones')
 s+='<div class="key15"><span style="color:#fff">━ Mediana</span>'+(ch?'<span style="color:#65dfc2">━ '+(manual?'Mi canal':'Canal C18')+'</span>':'')+'<span style="color:#ffb972">▦ Densidad</span></div>'+plot(m,ch)}
 const lo=q.reduce((u,v)=>v.mid<u.mid?v:u),hi=q.reduce((u,v)=>v.mid>u.mid?v:u)
 s+=row('Mín. de la mediana · '+date(lo.day),n(lo.mid,3)+' €')+row('Máx. de la mediana · '+date(hi.day),n(hi.mid,3)+' €')
 s+=sub('El color muestra dónde se concentran los 4.096 escenarios. La línea blanca une las medianas de cada sesión.')
 if(d){
  const u=q[d.a],v=q[d.b]
  s+=section('¿Compensa esperar?')
  s+=sub('Medianas de VL según el día de envío y el plazo del fondo.'+(block?' El reparto tiene prioridad sobre esta simulación.':''))
  s+=row('Enviar '+date(r.first.send)+' → VL '+date(u.day),n(u.mid,4)+' €')+row('Enviar '+date(d.send)+' → VL '+date(v.day),n(v.mid,4)+' €')
  s+=row('Escenarios con VL más bajo',pct(d.prob))
  const gain=x=>technical?n(x*100,2)+' %':n(x*cents/100)+' €'
  s+=row('Ahorro medio estimado',gain(d.gain))+row('Coste de subidas ya incluido',gain(d.cost))
 }
 s+=sub('Para esperar se exige un 55 % de escenarios favorables y un ahorro medio del 0,10 %'+(technical?'':' y 0,20 € como mínimo')+'. El cálculo compara los dos VL dentro de cada escenario. Puede fallar.')
 s+=section(manual?'Mi canal · solo comparación':'Canal en paralelo')
 if(!a.storage||a.stale||!ch)s+=sub(!a.storage?'Historial local no disponible.':a.stale?'Los anclajes guardados han caducado.':'Sin canal válido para este cierre.')
 if(ch){
  const z=ch.z,nearest=z>1?pct(m.price/(ch.c.hi-ch.c.slope)-1)+' por encima':z<0?pct(1-m.price/(ch.c.lo-ch.c.slope))+' por debajo':pct(z)+' desde el suelo'
  if(other){
   s+=row('Con mi corrección',date(other.send)+' → VL '+date(other.vl))
   s+='<div class="tip15">'+(a.changes?'Las fechas difieren. El plan mantiene el '+date(e.send)+'.':'Tu canal coincide con el plan.')+'</div>'
   s+=sub('Solo en esta prueba, si el canal desaconseja la espera, se exige un ahorro del 0,20 %'+(technical?'':' y 0,40 €')+'. El mapa y el plan se mantienen independientes.')
   const cause=r.wait&&host.XpCoord15.check(ch,d.b,m)
   if(cause)s+=sub(reasons[cause])
  }else if(!manual)s+=sub('Aquí se muestra el canal sugerido. Corrígelo y guárdalo en la ficha del fondo para comparar fechas. El trazado sugerido no puntúa.')
  else s+=sub('El reparto impide esperar. Esta línea no puntúa.')
  s+=row(ch.zone,nearest)+row('Anclajes A · B · C',ch.anchors.map(date).join(' · '))
  if(d){
   const w=ch.bands[d.b]
   s+=row('Canal al '+date(q[d.b].day),n(w.lo,3)+' – '+n(w.hi,3)+' €')
   s+=row('Escenarios dentro del canal',pct(w.inside))
   s+=sub(pct(w.above)+' sobre el techo y '+pct(w.below)+' bajo el suelo. La posición al cierre no confirma un retesteo.')
  }
 }
 s+='<details><summary>VL y bandas por sesión</summary><div class="row15"><span>Fecha</span><span>Suelo</span><span>Mediana</span><span>Techo</span></div>'
 for(const [j,z] of q.entries())s+='<div class="row15"><span>'+date(z.day)+'</span><span>'+(ch?n(ch.bands[j].lo,3):'—')+'</span><span>'+n(z.mid,3)+'</span><span>'+(ch?n(ch.bands[j].hi,3):'—')+'</span></div>'
 return s+'</details></div>'
}
const compactStyle=`<style>
.mcompact15{font:14px/1.35 system-ui,sans-serif;color:#f0f6fc;font-variant-numeric:tabular-nums}.mcompact15 h3{margin:4px 0 6px;font-size:22px;letter-spacing:-.3px}.mcompact15 small{color:#acbdcd;font-size:12px}.mcompact15 .decision15{border:1px solid #355160;border-radius:14px;padding:12px;margin:8px 0}.mcompact15 .decision15[data-wait=true]{border-color:#58d4b8;color:#79e5ce}.mcompact15 .decision15[data-wait=false]{border-color:#a98d50;color:#ebce7d}.mcompact15 .compare15{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:12px 0}.mcompact15 .compare15>div{background:#1a2938;border-radius:11px;padding:10px;min-width:0}.mcompact15 strong{display:block;font-size:18px;margin:4px 0}.mcompact15 .metrics15{display:grid;grid-template-columns:1fr 1fr;gap:10px;margin-bottom:12px}.mcompact15 .metric15{border:1px solid #355160;border-radius:10px;padding:9px;min-width:0}.mcompact15 .metric15[data-pass=true] strong{color:#79e5ce}.mcompact15 .metric15[data-pass=false] strong{color:#ebce7d}.mcompact15 .channel15{border-top:1px solid #355160;padding-top:10px}.mcompact15 .channel15 b{font-size:15px}
@media(prefers-color-scheme:light){.mcompact15{color:#202b33}.mcompact15 small{color:#53646c}.mcompact15 .compare15>div{background:#eff3f3}.mcompact15 .decision15,.mcompact15 .metric15,.mcompact15 .channel15{border-color:#d6dee1}.mcompact15 .decision15[data-wait=true]{color:#137e70;border-color:#8ec4b8}.mcompact15 .decision15[data-wait=false]{color:#806319;border-color:#cdbb83}.mcompact15 .metric15[data-pass=true] strong{color:#137e70}.mcompact15 .metric15[data-pass=false] strong{color:#806319}}
</style>`
function compact(a){
 const {m,result:r,effective:e,shadow,block,manual,channel}=a,d=r.detail,q=m.q
 const wait=!block&&r.wait
 const insufficient=!d||['gap','calendar','invalid'].includes(r.reason)
 const verdict=block?'Envío inicial por regla':wait?'Compensa esperar':insufficient?'Sin señal de espera':'No compensa esperar'
 const shortReason=block?reasons[block]:r.reason==='gap'?'Faltan cierres consecutivos':!d?'Sin fecha alternativa':r.reason==='none'?'Sin ventaja media suficiente':r.reason==='weak'?(d.prob<.55&&d.gain<.001?'Probabilidad y ahorro insuficientes':d.prob<.55?'Probabilidad insuficiente':'Ahorro insuficiente'):''
 let s=compactStyle+'<div class="mcompact15" data-mode="simulation"><div class="decision15" data-wait="'+wait+'"><small>MAPA 15 · SIMULACIÓN'+(m.cut?' · Cierre '+date(m.cut):'')+'</small><h3>'+verdict+'</h3><b>Envío '+date(e.send)+' → VL '+date(e.vl)+'</b>'+(shortReason?'<div><small>'+shortReason+'</small></div>':'')+'</div>'
 if(d&&q[d.a]&&q[d.b]){
  const option=(title,send,v)=>'<div><small>'+title+'</small><strong>'+n(v.mid,3)+' €</strong><small>Envío '+date(send)+' · VL '+date(v.day)+'</small></div>'
  s+='<div class="compare15">'+option('Primer envío',r.first.send,q[d.a])+option('Alternativa',d.send,q[d.b])+'</div>'
  const metric=(title,val,pass,min)=>'<div class="metric15" data-pass="'+pass+'"><small>'+title+'</small><strong>'+val+'</strong><small>Mín. '+min+'</small></div>'
  s+='<div class="metrics15">'+metric('Prob. de VL menor',pct(d.prob),d.prob>=.55,'55 %')+metric('Ahorro medio',n(d.gain*100,2)+' %',d.gain>=.001,'0,10 %')+'</div>'
 }
 if(manual&&shadow?.choice){const other=shadow.choice;s+='<div class="channel15"><small>MI CANAL · CONTRASTE</small><div><b>'+(a.changes?'Propone otra fecha':'Coincide con Mapa 15')+'</b></div>'+(a.changes?'<small>Envío '+date(other.send)+' → VL '+date(other.vl)+'</small>':'')+'</div>'}
 else if(manual||a.stale||!a.storage)s+='<div class="channel15"><small>MI CANAL · '+(a.stale?'Caducado':!a.storage?'Historial no disponible':'Sin contraste')+'</small></div>'
 return s+'</div>'
}
host.XpMapa15View={render,compact}
})(window)
