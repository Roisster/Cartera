(function(host){
'use strict'
const api=host.XpC18,fmt=(n,d=2)=>n.toFixed(d).replace('.',','),date=s=>s.slice(8)+'/'+s.slice(5,7)
const green='#53dfbc',gold='#ffc572',ink='#f2f6fa',dim='#99acbd',red='#ff998c',grey='#2b3c4b'
const css=`
:host{display:block;color-scheme:dark;min-width:0}*{box-sizing:border-box}
section{font:14px/1.36 -apple-system,BlinkMacSystemFont,"Segoe UI",sans-serif;font-variant-numeric:tabular-nums;color:#f2f6fa;background:#101b27;border:1px solid #263746;padding:15px 13px;border-radius:20px;letter-spacing:0;text-align:left;overflow:hidden}
header,.row,nav{display:flex;align-items:center;justify-content:space-between;gap:6px}
header{margin-bottom:5px}
strong{font-size:19px;letter-spacing:-.4px}small{color:#acbdcd;font-size:12px}
button,input{font:inherit;color:inherit}.tag{font-size:11px;letter-spacing:1px;color:#90b3ca;font-weight:650;text-transform:uppercase}
button{border:1px solid #344858;background:#1a2938;cursor:pointer;min-height:44px;padding:8px 11px;border-radius:11px;font-size:13px;font-weight:600;touch-action:manipulation}
button:focus-visible{outline:2px solid #ffc572}button:disabled{opacity:.42;cursor:default}
.primary{color:#052d25;border-color:#56debc;background:#56debc;flex:1}
button[aria-pressed=true]{background:#24483f;border-color:#51d8b2;color:#86f9d9}
.info{font-size:12px;color:#acc1cf;margin:6px 0}.note{font-size:12px;line-height:1.45;margin:8px 0;color:#a9bfce}
#plot{display:block;width:100%;height:auto;overflow:visible;margin:3px 0;user-select:none;-webkit-user-select:none;-webkit-touch-callout:none}
nav{margin:8px 0 0}nav button{flex:1;padding:5px 7px}.tiny button{min-height:44px;padding:3px 9px;font-size:12px}#state{font-size:12px;font-weight:600}
#actions{margin-top:11px}#actions .row+ .row{margin-top:7px}
#choose button{font-size:13px;min-height:44px;padding:6px;flex:1}
#choose,#steppers{margin-bottom:7px}
#steppers button{font-size:16px;flex:1;padding:5px}label{min-height:44px;font-size:12px;color:#c7d7e3;display:flex;align-items:center;gap:5px}
input{accent-color:#5bdbb7;width:17px;height:17px}
.split{border-top:1px solid #304150;margin:13px 0 11px}
#summary{font-size:12px;color:#adbfce}
#values{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:9px 0}
.stat{background:#192838;border-radius:12px;padding:10px 11px}
.stat b{font-size:21px;letter-spacing:-.6px}.stat .row{align-items:baseline;flex-wrap:wrap} #summary,header,#normal,#choose,#coord+label{flex-wrap:wrap}button{min-width:0;overflow-wrap:anywhere} #coord{font-size:12px} .tiny{flex-shrink:0} #steppers button{min-width:0}
.stat small{font-size:12px}.stat em{font-size:11px;display:block;margin-top:3px;font-style:normal;color:#a9bfce}
#pivot{font-size:13px;color:#dfe8ef;line-height:1.5}
#pivot b{color:#ffcb78}
#msg{font-size:12px;margin:6px 0 0;color:#86e5ce}
details{margin-top:12px;border-top:1px solid #304150;padding-top:10px;color:#afc2d2;font-size:12px}
summary{cursor:pointer;list-style-position:inside;color:#d4dfe8;font-weight:600}
details p{margin:9px 0}#detail{padding-top:7px}.fade{color:#9eb5c7}
table{width:100%;border-collapse:collapse;font-size:12px}td,th{padding:5px 0;text-align:right;border-bottom:1px solid #263746}td:first-child,th:first-child{text-align:left}
[hidden]{display:none!important}@media(max-width:350px){section{padding:11px 8px}button{padding:7px 8px}.stat{padding:7px}.stat b{font-size:18px}}
`
function mount(node,g,day,scope='nucleo'){
 if(!g?.extrema||!g.heat?.length||g.history?.length<3)return false
 const root=document.createElement('div'),el=root.attachShadow({mode:'open'})
 root.className='xp-c18'
 const id=k=>el.getElementById(k)
 const h=g.history,last=h.at(-1),key='xp.c18.v1.'+scope
 let log=[],storage=true,raw,conflict=false
 try{
  raw=localStorage.getItem(key)
  log=JSON.parse(raw||'[]')
  if(!Array.isArray(log))throw Error()
 }catch{storage=false;log=[]}
 const copy=p=>JSON.parse(JSON.stringify(p))
 const labels=api.examples(log,day,last.day)
 const base=api.propose(h,labels)
 const calc=p=>api.channel(h,p,g.x,g.forecastDays)
 const automatic=calc(base.p),map=api.heatmap(g)
 const relevant=log.filter(a=>a.day<=day&&a.latest<=last.day)
 const prior=relevant.filter(a=>['manual','auto'].includes(a.type)&&(scope==='nucleo'||a.day===day)).at(-1)
 let saved=api.restore(h,prior,day)
 let seen=log.some(a=>a.latest===last.day&&a.type==='seen'),visible=false
 let p=copy(saved||base.p),edit=false,active='B',locked=null,drag=null,range=45,undo=[],frame,model,dirty=false
 let msg=saved?(prior.day===day?'Tu corrección está aplicada.':'Se mantiene tu canal del '+date(prior.day)+'. Puedes ver la nueva propuesta con Automático.'):
 prior?.type==='manual'?'Los anclajes ya no son válidos. Se muestra el canal automático.':''
 function append(item){
  if(!storage&&(!conflict||item.type!=='seen'))return false
  try{
   const current=localStorage.getItem(key)
   if(current!==raw){
    const newer=JSON.parse(current||'[]')
    // Only merge append-only history. Never teach from a stale or disclosed proposal.
    if(!Array.isArray(newer)||newer.length<log.length||JSON.stringify(newer.slice(0,log.length))!==JSON.stringify(log)){
     conflict=true;storage=false;return false
    }
    const edits=newer.slice(log.length).filter(a=>a.type!=='issue')
    if(edits.length && item.type!=='seen'){
     conflict=true;storage=false;return false
    }
    log=newer;raw=current
    if(edits.length)conflict=true
    if(['issue','seen'].includes(item.type)&&log.some(a=>a.type===item.type&&(item.type==='seen'?a.latest===last.day:a.day===day)))return true
   }
   if(conflict&&item.type!=='seen')return false
   const next=JSON.stringify([...log,item])
   localStorage.setItem(key,next)
   raw=next;log.push(item)
   return true
  }catch{storage=false;return false}
 }
 if(!log.some(a=>a.type==='issue'&&a.day===day))append(api.snapshot(day,g,base,map))
 const scores=api.evaluate(log,g.fullHistory||h)
 function imitation(){
  const unique=new Map()
  for(const a of log)if(a.type==='manual'&&!a.seen&&a.latest<=last.day&&a.day<=day){
   if(a.example&&a.fit?.used)unique.set(a.latest,a.fit)
   else unique.delete(a.latest)
  }
  return [...unique.values()]
 }
 el.innerHTML=`<style>${css}</style><section>
 <header><strong id="title"></strong><span id="state"></span></header>
 <div class="row"><small id="close"></small><div class="row tiny"><button id="near" type="button">2 M</button><button id="far" type="button">6 M</button></div></div>
 <svg id="plot" viewBox="0 0 360 275" xmlns="http://www.w3.org/2000/svg" aria-label="Canal del índice técnico y extremos previstos"></svg>
 <div id="summary" class="row"></div>
 <div class="info" id="learned"></div>
 <div id="actions">
 <div class="row" id="normal"><button type="button" class="primary" id="edit">Corregir canal</button><button type="button" id="reset">Automático</button></div>
 <div id="editor" hidden>
 <div class="row" id="choose"><button id="A">A · Inicio</button><button id="B">B · Pendiente</button><button id="C">C · Paralela</button></div>
 <div class="row"><span id="coord"></span><label><input id="snap" type="checkbox" checked>Ajustar al cierre</label></div>
 <div class="info" id="how">Arrastra un punto o elige A, B o C y toca un cierre. La línea gris conserva la propuesta.</div>
 <div class="row" id="steppers"><button id="left" aria-label="Cierre anterior">←</button><button id="right" aria-label="Cierre siguiente">→</button><button id="down" aria-label="Bajar nivel">−</button><button id="up" aria-label="Subir nivel">+</button><button id="undo" aria-label="Deshacer">↶</button></div>
 <label style="margin:9px 0"><input id="learn" type="checkbox" checked>Aprender de esta corrección</label>
 <div class="info" id="training"></div>
 <div class="row"><button id="cancel">Cancelar</button><button id="apply" class="primary">Usar mi canal</button></div>
 </div></div>
 <div id="msg" role="status"></div>
 <div class="split"></div>
 <div id="live"></div>
 <div class="row"><button id="toggle" type="button" style="flex:1">Contrastar con el mapa</button></div>
 <p class="note" id="blind"></p>
 <div id="comparison" hidden>
 <div class="row"><span class="tag">Mapa original</span><small>+3 a +15 sesiones</small></div>
 <div id="values"></div><div id="pivot"></div></div>
 <details><summary>Bandas por fecha y resultados</summary><div id="results"></div>
 <div id="detail"></div>
 <p>A y B fijan una banda. C fija su paralela. La propuesta se calcula con cierres anteriores y ejemplos que hayas autorizado antes de ver el mapa. Un solo ejemplo por último cierre, sin contar los borradores.</p>
 <p>El mapa mantiene sus pesos de origen. Cada fecha es la mediana ponderada y cada nivel es la mediana para esa fecha. Los dos extremos pueden coincidir en la misma fecha. El solapamiento mide la masa visible media dentro del canal. Un canal más ancho puede aumentarlo. No mide la probabilidad de acierto.</p>
 <p>Las correcciones y el historial de resultados son locales. La regla de entrada y S70/VIX se mantienen.</p></details>
 </section>`
 const plot=id('plot')
 const click=(k,fn)=>{id(k).type='button';id(k).onclick=fn}
 function redraw(){
  let manual=edit?dirty||!!saved:!!saved
  model=manual?calc(p):automatic
  const r=model
  if(!r)return
  const c=r.c,clr=manual?green:gold
  const start=Math.min(h.at(-Math.min(h.length,range)).x,p.A.x-1,p.C.x-1,base.plain.A.x-1,base.plain.C.x-1)
  const hh=h.filter(a=>a.x>=start),L=hh[0].x-1,R=g.x.at(-1)+1
  const show=visible&&!edit
  const all=hh.map(t=>t.value).concat(show?[]:[p.A,p.C,p.B].map(t=>t.value))
  if(show)all.push(g.min,g.min+g.heat[0].length*g.bin,map.min.value,map.max.value)
  const span=Math.max(.001,Math.max(...all)-Math.min(...all))
  const ref=show?automatic.c:c
  const low=Math.min(Math.min(...all),Math.max(Math.min(...all)-span*.55,api.level(ref,'lo',R)))
  const high=Math.max(Math.max(...all),Math.min(Math.max(...all)+span*.55,api.level(ref,'hi',R)))
  const {lo,hi}=locked||{lo:low-(high-low)*.11,hi:high+(high-low)*.11}
  const X=x=>14+302*(x-L)/(R-L),Y=v=>245-219*(v-lo)/(hi-lo)
  frame={lo,hi,X,Y,L,R,hh}
  const tx=(x,y,t,color=dim,size=11,align='start')=>`<text x="${x}" y="${y}" fill="${color}" font-size="${size}" text-anchor="${align}">${t}</text>`
  const ln=(x,y,u,v,col,w=1,dash='')=>`<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${col}" stroke-width="${w}" stroke-dasharray="${dash}"/>`
  let s='<defs><clipPath id="window"><rect x="3" y="23" width="314" height="226"/></clipPath></defs>'
  s+=tx(5,13,'●  Cierres',ink,11)+tx(82,13,'━  '+(manual?'Mi canal':base.source),clr,11)+tx(214,13,show?'▦  Mapa original':manual?'┄  Propuesta':'Mapa oculto',dim,11)
  for(let i=0;i<5;i++){
   const v=lo+(hi-lo)*i/4,y=Y(v)
   s+=ln(6,y,316,y,grey,.8)+tx(359,y+4,fmt(v,1),dim,11.3,'end')
  }
  for(const t of [hh[0],hh[Math.floor(hh.length*.49)],last,{x:R-2,day:g.forecastDays.at(-1)}]){
   s+=tx(Math.min(305,Math.max(21,X(t.x))),267,date(t.day),dim,11.4,'middle')
  }
  s+='<g clip-path="url(#window)">'
  if(show){
   const mx=Math.max(...map.heat.flat())
   map.heat.forEach((v,j)=>v.forEach((w,k)=>{
    if(!w||!mx)return
    const a=Y(g.min+(k+1)*g.bin)
    s+=`<rect x="${X(g.x[j]-.5)}" y="${a}" width="${X(1)-X(0)}" height="${Y(lo)-Y(lo+g.bin)}" fill="#ff985a" opacity="${.12+.78*(w/mx)**.46}"/>`
   }))
  }
  s+=ln(X(0),25,X(0),245,'#91a7ba',1.2,'3 4')
  function rail(c,e,x1,x2,color,w,d=''){
   const v=x=>Y(e==='mid'?(c.hi+c.lo)/2+c.slope*x:api.level(c,e,x))
   return ln(X(x1),v(x1),X(x2),v(x2),color,w,d)
  }
  for(const side of ['lo','hi']){
   if(manual)s+=rail(automatic.c,side,Math.min(base.p.A.x,base.p.C.x),R,'#8495ab',1.3,'3 4')
   const begin=Math.min(p.A.x,p.C.x)
   s+=rail(c,side,begin,last.x,clr,2.1)+rail(c,side,last.x,R,clr,1.8,'5 3')
  }
  s+=rail(c,'mid',Math.min(p.A.x,p.C.x),R,manual?'#489c90':'#a48452',1,'3 4')
  const coords=hh.map(t=>X(t.x)+','+Y(t.value)).join(' ')
  s+=`<polyline points="${coords}" stroke="#0f1822" stroke-width="4.3" fill="none"/><polyline points="${coords}" stroke="${ink}" stroke-width="2.35" fill="none" stroke-linejoin="round"/>`
  s+=`<circle cx="${X(last.x)}" cy="${Y(last.value)}" r="4" fill="${ink}" stroke="#0e1621"/>`
  if(show){
   for(const [t,col] of [[map.max,'#ffb294'],[map.min,'#81d6fa']]){
    s+=`<circle cx="${X(t.x)}" cy="${Y(t.value)}" r="4" stroke="${col}" stroke-width="2.3" fill="#111e2a"/>`
   }
  }
  s+='</g>'
  for(const k of (edit?['A','B','C'].filter(q=>q!==active).concat(active):['A','C'])){
   const q=p[k],x=X(q.x),y=Y(q.value),sel=edit&&active===k
   if(!edit){s+=`<circle cx="${x}" cy="${y}" r="4.4" fill="#101b27" stroke="${clr}" stroke-width="2"/>`;continue}
   const d=(k==='C'?-1:1)*(p.edge==='hi'?1:-1)
   const by=Math.max(26,Math.min(239,y-20*d))
   s+=ln(x,y,x,by,clr,1.6)+`<circle cx="${x}" cy="${y}" r="${sel?6:4.5}" stroke="${clr}" stroke-width="2.2" fill="#10212a"/><circle cx="${x}" cy="${by}" r="10.6" fill="${sel?green:'#213549'}" stroke="${green}" stroke-width="1.5"/>`+tx(x,by+4,k,sel?'#0c1820':ink,12,'middle')
   frame[k]={x,y,by}
  }
  plot.innerHTML=s
  plot.style.touchAction=edit?'none':'pan-y'
  id('title').textContent=edit?'Editar canal':saved?'Mi canal':'Canal sugerido'
  id('close').textContent='Cierre '+date(last.day)+'  ·  '+fmt(last.value)+'   /   '+base.source
  id('state').textContent={above:'Sobre el techo',below:'Bajo el suelo',inside:'Dentro del canal'}[r.status]
  id('state').style.color=r.status==='inside'?green:red
  id('summary').innerHTML='<span>Pendiente <b style="color:'+clr+'">'+(c.slope>0?'+':'')+fmt(c.slope,3)+'</b></span><span>'+r.inside+' de '+r.total+' cierres dentro</span>'
  id('normal').hidden=edit;id('editor').hidden=!edit;id('reset').disabled=!saved
  id('near').setAttribute('aria-pressed',String(range===45));id('far').setAttribute('aria-pressed',String(range===126))
  for(const k of ['A','B','C'])id(k).setAttribute('aria-pressed',String(k===active))
  id('coord').textContent=active+'  ·  '+date(p[active].day)+'  ·  '+fmt(p[active].value)
  id('undo').disabled=!undo.length;id('apply').disabled=!dirty
  id('how').textContent=(p.edge==='hi'?'A y B fijan el techo. C fija el suelo.':'A y B fijan el suelo. C fija el techo.')+' Arrastra o elige un punto y toca un cierre.'
  id('msg').textContent=conflict?'El historial cambió en otra ventana. Vuelve a abrir XP-ENTRY antes de guardar.':storage?msg:'No se pudo guardar en este dispositivo. El ajuste es temporal y no se usará para aprender.'
  const pending=log.filter(a=>a.type==='manual'&&!a.seen&&a.latest===last.day&&a.day<=day).at(-1)?.example
  id('learned').textContent='C18 · '+base.used+' ejemplos previos en este dispositivo. '+(pending?'Corrección lista para el próximo cierre. ':'' )+(base.changed?'Propuesta personalizada.':'')
  id('learn').disabled=seen||!storage
  if(seen||!storage)id('learn').checked=false
  id('training').textContent=seen?'Ya viste el mapa de este cierre. Puedes guardar el canal, pero este ajuste queda fuera del aprendizaje.':'Cada nueva corrección sustituye al ejemplo anterior del mismo cierre.'
  id('live').innerHTML='<div class="row" style="margin:0 0 11px"><small>Canal a +15 sesiones</small><b>'+fmt(r.bounds.at(-1).lo)+' – '+fmt(r.bounds.at(-1).hi)+'</b></div>'
  id('toggle').hidden=edit;id('comparison').hidden=!show;id('blind').hidden=show||edit
  id('toggle').textContent=show?'Ocultar mapa':'Contrastar con el mapa'
  id('blind').textContent=seen?'Mapa ya consultado en este cierre.':'Corrige primero si quieres que C18 aprenda. Al ver el mapa se cierra el aprendizaje para este cierre.'
  id('values').innerHTML=''
  id('pivot').innerHTML=''
  if(show){
   const a=api.compare(r,map)
   id('values').innerHTML=[['max','Máximo','#ffb294',a.high,'techo'],['min','Mínimo','#81d6fa',a.low,'suelo']].map(([k,title,color,gap,band])=>{
    const t=map[k]
    return '<div class="stat"><div class="row"><small style="color:'+color+'">'+title+'</small><small>'+date(t.day)+'</small></div><b>'+fmt(t.value)+'</b><em>'+(gap>=0?'+':'')+fmt(gap)+' frente al '+band+'</em></div>'
   }).join('')
   id('pivot').innerHTML='<b>'+fmt(a.overlap*100,1)+' % del mapa dentro del canal</b><br><small>Coincidencia orientativa. Los cierres posteriores dirán si acertó cada modelo.</small>'
  }
  const eligible=scores.filter(a=>a.trained)
  const f=(t,k)=>fmt(t.reduce((sum,z)=>sum+z[k],0)/t.length,2)+' %'
  const fits=imitation()
  const im=fits.length?'<p>Distancia media a tu trazado en '+fits.length+' correcciones con ejemplos previos<br>Base '+f(fits,'plain')+' · Aprendido '+f(fits,'auto')+'</p>':'<p>Aún no hay correcciones posteriores para medir la distancia entre tu dibujo y la propuesta aprendida.</p>'
  id('results').innerHTML=im+'<p>'+scores.length+' cortes evaluables · '+eligible.length+' con ejemplos anteriores.</p>'+(eligible.length?'<p>Error medio al precio observado en esos cortes<br>Canal base '+f(eligible,'plain')+' · Aprendido '+f(eligible,'auto')+' · Media del mapa '+f(eligible,'map')+'</p>':'<p>Se comparan el eje base, el aprendido y la media del mapa al vencer cada plazo con al menos diez cierres. Se evalúa la primera emisión de cada fecha.</p>')
  const human=scores.filter(t=>Number.isFinite(t.manual))
  if(human.length)id('results').innerHTML+='<p>En '+human.length+' cortes corregidos antes de revelar el mapa, error medio frente al precio<br>Tu eje '+f(human,'manual')+' · Automático '+f(human,'auto')+' · Mapa '+f(human,'map')+'</p>'
  if(!drag)id('detail').innerHTML='<table><tr><th>Fecha</th><th>Suelo</th><th>Eje</th><th>Techo</th></tr>'+r.bounds.map(t=>'<tr><td>'+date(t.day)+'</td><td>'+fmt(t.lo)+'</td><td>'+fmt((t.lo+t.hi)/2)+'</td><td>'+fmt(t.hi)+'</td></tr>').join('')+'</table>'
 }
 function save(mode){
  const item=api.correction(day,h,base,p,mode==='manual',id('learn').checked&&storage&&!seen,seen)
  item.bounds=copy(model.bounds)
  if(!append(item))return
  msg=mode==='manual'?(item.example?'Canal guardado. Pulsa Automático para volver a ver las sugerencias.':'Canal guardado sin entrenar.'):'Automático activo. El aprendizaje anterior se conserva.'
  root.dispatchEvent(new CustomEvent('xpchannelchange',{bubbles:true,detail:copy(item)}))
 }
 function open(flag){
  edit=flag;dirty=false;drag=locked=null;p=copy(saved||base.p);undo=[];active='B';msg='';redraw()
 }
 id('learn').checked=!seen&&storage
 root.disclose=()=>{
  if(!seen)append({type:'seen',day,latest:last.day,at:new Date().toISOString()})
  seen=true;redraw()
 }
 click('toggle',()=>{
  visible=!visible;root.disclose()
 })
 click('edit',()=>open(true));click('cancel',()=>open(false))
 click('apply',()=>{if(!dirty)return;saved=copy(p);save('manual');edit=false;dirty=false;redraw()})
 click('reset',()=>{saved=null;open(false);save('auto');redraw()})
 for(const k of ['A','B','C'])click(k,()=>{active=k;msg='';redraw()})
 click('near',()=>{range=45;redraw()});click('far',()=>{range=126;redraw()})
 function change(t,v,remember){
  const q={...p,[active]:{x:t.x,day:t.day,value:v}}
  if(!api.lineOf(q)){
   msg=q.A.x>=q.B.x?'B debe quedar después de A.':'La paralela ha cruzado la otra banda.'
   id('msg').textContent=msg;return
  }
  if(remember)undo.push(copy(p))
  p=q;dirty=JSON.stringify(p)!==JSON.stringify(saved||base.p);msg=''
  redraw()
 }
 click('undo',()=>{if(undo.length){p=undo.pop();dirty=JSON.stringify(p)!==JSON.stringify(saved||base.p);msg='';redraw()}})
 for(const [k,d]of [['left',-1],['right',1]])click(k,()=>{
  const t=h[h.findIndex(q=>q.day===p[active].day)+d]
  if(t)change(t,id('snap').checked?t.value:p[active].value,true)
 })
 for(const [k,d]of [['down',-1],['up',1]])click(k,()=>{
  id('snap').checked=false;change(p[active],p[active].value+d*Math.max(.01,Math.round(last.value*.04)/100),true)
 })
 const pos=e=>new DOMPoint(e.clientX,e.clientY).matrixTransform(plot.getScreenCTM().inverse())
 function move(e){
  if(!drag||drag.id!==e.pointerId)return
  const q=pos(e),x=q.x-drag.dx,y=q.y-drag.dy
  const t=drag.frame.hh.reduce((a,b)=>Math.abs(drag.frame.X(a.x)-x)<=Math.abs(drag.frame.X(b.x)-x)?a:b)
  const val=locked.lo+(245-Math.min(245,Math.max(26,y)))/219*(locked.hi-locked.lo)
  change(t,id('snap').checked?t.value:val,false)
 }
 plot.onpointerdown=e=>{
  if(!edit||drag||e.button!==0)return
  e.preventDefault();const q=pos(e)
  const nearest=['A','B','C'].flatMap(k=>[frame[k].y,frame[k].by].map(y=>({k,y,x:frame[k].x,d:Math.hypot(frame[k].x-q.x,y-q.y)}))).sort((a,b)=>a.d-b.d)[0]
  const grabbed=nearest.d<Math.max(19,22*360/(plot.clientWidth||360))
  if(grabbed)active=nearest.k
  locked={lo:frame.lo,hi:frame.hi}
  drag={id:e.pointerId,frame,old:copy(p),dx:grabbed?q.x-nearest.x:0,dy:grabbed?q.y-frame[active].y:0}
  plot.setPointerCapture(e.pointerId)
  if(!grabbed)move(e);else redraw()
 }
 plot.onpointermove=move
 function finish(e,cancel){
  if(!drag||drag.id!==e.pointerId)return
  if(cancel)p=drag.old
  else if(JSON.stringify(p)!==JSON.stringify(drag.old))undo.push(drag.old)
  drag=locked=null;dirty=JSON.stringify(p)!==JSON.stringify(saved||base.p);redraw()
 }
 plot.onpointerup=e=>finish(e,false);plot.onpointercancel=plot.onlostpointercapture=e=>finish(e,true)
 root.isEditing=()=>edit
 root.getProjection=()=>copy({day,mode:saved?'manual':'auto',forecast:saved?calc(saved):automatic,baseline:calc(base.plain),used:base.used,map:visible?map:null})
 redraw();node.append(root);return root
}
host.XpC18View={mount}
})(window)
