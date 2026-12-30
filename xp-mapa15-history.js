/* UI · historial de medianas y extremos de Mapa 15, sin intervenir en el motor. */
(function(host){
'use strict'
const node=typeof module==='object'&&module.exports,coord=node?require('./xp-coordinador15.js'):host.XpCoord15
const cal=node?require('./calendario-orden.js'):host.XpOrdenX11
const key=isin=>'xp.mapa15.extremos.v1.'+isin
const validDate=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d
const validPrice=v=>Number.isFinite(v)&&v>0
const next=d=>{let t=Date.parse(d);do{t+=864e5;d=new Date(t).toISOString().slice(0,10)}while(!cal.sesion(d));return d}
function extremes(q){
 if(!Array.isArray(q)||q.length!==15||q.some((v,i)=>!validDate(v.day)||!validPrice(v.mid)||(i&&v.day<=q[i-1].day)))return []
 const min=q.reduce((a,b)=>a.mid<=b.mid?a:b),max=q.reduce((a,b)=>a.mid>=b.mid?a:b)
 return [{kind:'min',target:min.day,value:min.mid},{kind:'max',target:max.day,value:max.mid}]
}
function read(storage,isin){
 try{const a=JSON.parse(storage.getItem(key(isin))||'[]');return Array.isArray(a)?a.filter(x=>validDate(x.cut)&&validDate(x.first)&&validDate(x.seen)&&x.cut<x.first&&x.cut<=x.seen&&x.seen<=x.first&&Array.isArray(x.extremes)&&x.extremes.length===2&&x.extremes.every(z=>['min','max'].includes(z.kind)&&validDate(z.target)&&z.target>=x.first&&validPrice(z.value))):[]}catch{return []}
}
function save(storage,isin,m,seen){
 // Una observación en la ficha guarda exactamente las medianas y extremos no redondeados.
 if(!validDate(seen)||!validDate(m?.cut)||!validDate(m?.q?.[0]?.day)||m.cut>seen||seen>m.q[0].day||m.cut>=m.q[0].day)return false
 const z=extremes(m.q);if(!z.length)return false
 try{const items=read(storage,isin);if(items.some(x=>x.cut===m.cut&&x.first===m.q[0].day))return false
 items.push({cut:m.cut,first:m.q[0].day,seen,extremes:z,q:m.q.map(t=>({day:t.day,mid:t.mid}))});storage.setItem(key(isin),JSON.stringify(items));return true}catch{return false}
}
function replay(i,rows,first,model=coord.simulate){
 if(rows.length<61||rows.at(-1)[0]>=first)return null
 const raw=model(i,rows,first);if(!raw||raw.cut!==rows.at(-1)[0]||raw.dates.length!==15||raw.dates[0]!==first||raw.paths.length!==4096)return null
 const q=raw.dates.map((day,k)=>{const a=Float64Array.from(raw.paths,r=>r[k]).sort();return {day,mid:a[2047]+(a[2048]-a[2047])*.5}})
 const z=extremes(q);return z.length?{cut:raw.cut,first,extremes:z,q}:null
}
function recent(g,snapshots,replayed){
 const h=g.fullHistory.slice(-20),actual=new Map(h.map(t=>[t.day,t])),last=h.at(-1)?.day,chosen=new Map()
 for(const [list,source] of [[snapshots,'guardado'],[replayed,'reconstruido']])for(const x of list||[])for(const z of x.extremes||[]){
  const t=actual.get(z.target),origin=source==='guardado'?x.seen:x.first
  if(!t||!validPrice(z.value)||!validDate(origin)||x.cut>=z.target||origin>z.target||z.target>last)continue
  const k=z.kind+'|'+z.target,old=chosen.get(k)
  if(!old||old.source===source&&origin<old.origin)chosen.set(k,{...z,source,origin,cut:x.cut,x:t.x,actual:t.value})
 }
 return [...chosen.values()].sort((a,b)=>a.x-b.x||a.kind.localeCompare(b.kind))
}
// Quinta sesión de cada emisión, nunca seleccionar el plazo por acierto posterior.
function curve(g,snapshots,replayed){
 const h=g.fullHistory.slice(-20),actual=new Map(h.map(t=>[t.day,t])),chosen=new Map()
 for(const [list,source] of [[snapshots,'guardado'],[replayed,'reconstruido']])for(const x of list||[]){
  if(!validDate(x.cut)||!validDate(x.first)||!extremes(x.q).length||x.q[0].day!==x.first||x.cut>=x.first)continue
  // +5 significa cinco sesiones de calendario desde el último VL del corte,
  // no cinco posiciones a partir de una fecha de inicio potencialmente tardía.
  let target=x.cut;for(let n=0;n<5;n++)target=next(target)
  const p=x.q.find(v=>v.day===target);if(!p)continue
  const t=actual.get(p.day),origin=source==='guardado'?x.seen:x.first
  if(!t||!validDate(origin)||origin<x.cut||origin>x.first||origin>=p.day)continue
  const old=chosen.get(p.day)
  if(!old||old.source===source&&x.cut<old.cut)chosen.set(p.day,{target:p.day,value:p.mid,actual:t.value,x:t.x,source,origin,cut:x.cut,horizon:5})
 }
 return [...chosen.values()].sort((a,b)=>a.x-b.x)
}
// Punto medio geométrico de extremos comparables de una misma clase y corte.
 // No es una nueva previsión: solo se conectan esos puntos de consenso teórico.
function consensus(g,snapshots,replayed){
 const h=g.fullHistory.slice(-20),actual=new Map(h.map(t=>[t.day,t])),chosen=new Map()
 const source=(list,label)=>list.map(t=>({...t,source:label,origin:label==='guardado'?t.seen:t.first}))
 const maps=[...source(snapshots||[],'guardado'),...source(replayed||[],'reconstruido')]
 for(const z of g.fund.girosCandidates||g.fund.giros||[]){
  const t=actual.get(z.target)
  if(!t||!['max','min'].includes(z.kind)||!validDate(z.cut)||!validDate(z.origin)||!validPrice(z.value)||z.origin<z.cut||z.cut>=z.target)continue
  const eligible=[]
  for(const a of maps){
   if(a.cut!==z.cut||!validDate(a.origin)||a.origin<a.cut)continue
   const x=(a.extremes||[]).find(v=>v.kind===z.kind),u=x&&actual.get(x.target)
   if(!u||!validPrice(x.value)||a.cut>=x.target)continue
   const origin=z.origin>a.origin?z.origin:a.origin
   if(origin>=z.target||origin>=x.target)continue
   eligible.push({m15:{...x,x:u.x,actual:u.value,cut:a.cut,origin:a.origin,source:a.source},giro:{...z,x:t.x,actual:t.value},
    cut:a.cut,origin,x:(u.x+t.x)/2,value:(x.value+z.value)/2,kind:z.kind,
    source:a.source==='guardado'&&z.source==='archivo'?'guardado':'reconstruido'})
  }
  eligible.sort((a,b)=>Number(b.m15.source==='guardado')-Number(a.m15.source==='guardado')||a.origin.localeCompare(b.origin)||a.m15.target.localeCompare(b.m15.target))
  const v=eligible[0];if(!v)continue
  // Para cada abscisa se elige un único punto sin mirar el VL realizado.
  const prev=chosen.get(v.x)
  if(!prev||Number(v.source==='guardado')>Number(prev.source==='guardado')||v.source===prev.source&&v.cut<prev.cut)chosen.set(v.x,v)
 }
 return [...chosen.values()].sort((a,b)=>a.x-b.x)
}
// Hipótesis visual: atracción local (3 sesiones), igual peso por señal.
// La curva base es la mediana M15 del mismo corte; los extremos M15
// actúan como anclajes y los de GIROS desplazan la mediana hacia su VL.
// No usa VL realizados, no ajusta pesos por aciertos ni es una señal oficial.
function magnet(q,anchors){
 const index=new Map(q.map((t,j)=>[t.day,j])),a=[]
 for(const t of anchors){const j=index.get(t.target);if(j!=null&&validPrice(t.value))a.push({j,delta:t.value-q[j].mid})}
 return q.map((t,j)=>{let force=0,weight=0;for(const x of a){const w=Math.max(0,1-((j-x.j)/3)**2)**2;force+=w*x.delta;weight+=w}return {...t,base:t.mid,mid:Math.max(Number.MIN_VALUE,t.mid+force/Math.max(1,weight))}})
}
// Una trayectoria histórica debe pertenecer a un único corte, no a una
// sucesión de revisiones. Elegimos por fecha y cobertura, nunca por acierto.
function vintages(g,snapshots,replayed){
 const h=g.fullHistory.slice(-20),actual=new Map(h.map(t=>[t.day,t])),chosen=new Map()
 for(const [list,source] of [[snapshots,'guardado'],[replayed,'reconstruido']])for(const a of list||[]){
  const origin=source==='guardado'?a.seen:a.first
  if(!validDate(a.cut)||!validDate(a.first)||!validDate(origin)||origin<a.cut||origin>a.first||a.cut>=a.first||!actual.has(a.cut)||!extremes(a.q).length||a.q[0].day!==a.first)continue
  // Todos los imanes ya disponibles al comenzar la emisión, incluso cuando
  // su objetivo aún no tiene VL real. No se seleccionan por el resultado.
  const dates=new Set(a.q.map(t=>t.day)),mAnchors=extremes(a.q),gAnchors=[...new Map((g.fund.girosAll||g.fund.girosCandidates||g.fund.giros||[]).filter(t=>t.cut===a.cut&&validDate(t.origin)&&t.origin>=a.cut&&t.origin<=a.first&&t.origin<t.target&&dates.has(t.target)&&validPrice(t.value)).map(t=>[t.kind+'|'+t.target,t])).values()]
  const jointOrigin=[origin,...gAnchors.map(t=>t.origin)].sort().at(-1)
  const points=magnet(a.q,[...mAnchors,...gAnchors]).filter(t=>t.day>jointOrigin&&actual.has(t.day)).map(t=>({x:actual.get(t.day).x,target:t.day,value:t.mid,base:t.base,actual:actual.get(t.day).value,cut:a.cut,origin:jointOrigin,source}))
  if(points.length<5)continue
  const m15=mAnchors.filter(t=>t.target>jointOrigin&&actual.has(t.target)).map(t=>({...t,x:actual.get(t.target).x,actual:actual.get(t.target).value,cut:a.cut,origin,source}))
  const giros=gAnchors.filter(t=>actual.has(t.target)).map(t=>({...t,x:actual.get(t.target).x,actual:actual.get(t.target).value}))
  const prev=chosen.get(a.cut)
  if(!prev||(prev.source===source&&origin<prev.origin))chosen.set(a.cut,{cut:a.cut,origin,source,points,m15,giros,hasGiros:gAnchors.length>0})
 }
 return [...chosen.values()].sort((a,b)=>Number(b.hasGiros)-Number(a.hasGiros)||b.points.length-a.points.length||b.cut.localeCompare(a.cut))
}
function origins(history){
 // Todos los cortes observados de la ventana de 35 cierres; cubre los 20 objetivos recientes.
 const start=Math.max(60,history.length-35),out=[]
 for(let j=start;j<history.length-1;j++)out.push(j)
 return out
}
const replayCache=new Map()
function collect(g,callback,done){
 const i=coord.ids.indexOf(g.fund.isin),rows=g.fullHistory.map(t=>[t.day,t.value]),jobs=origins(rows),out=[]
 const one=j=>{const p=rows.slice(0,j+1),first=next(p.at(-1)[0]),k=JSON.stringify([i,first,p])
  let v=replayCache.get(k);if(!replayCache.has(k)){if(replayCache.size>=180)replayCache.delete(replayCache.keys().next().value);v=replay(i,p,first);replayCache.set(k,v)}
  if(v)out.push(v)}
 const tick=()=>{if(!jobs.length){done?.(out);return}
 const j=jobs.shift();try{one(j)}catch{}
 if(jobs.length%5===0)callback?.(out.slice());host.setTimeout(tick,0)}
 if(typeof host.setTimeout==='function')host.setTimeout(tick,0);else{while(jobs.length){try{one(jobs.shift())}catch{}}done?.(out)}
}
const api={extremes,read,save,replay,recent,curve,consensus,magnet,vintages,origins,collect}
if(node)module.exports=api;else host.XpMapa15History=api
})(typeof window==='undefined'?globalThis:window)
