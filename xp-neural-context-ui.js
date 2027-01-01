/* Pantalla de NEURAL-CONTEXT dentro de la pestaña NEURAL. Solo consulta la fuente pública de cierres. */
(function(host){
'use strict';
let sel=0,datos=null,pide=null,hora=0;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const nd=v=>v==null||!Number.isFinite(v),eur=v=>nd(v)?'N/D':v.toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:v<50?3:2})+' €';
const pct=(v,s)=>nd(v)?'N/D':(s&&v>0?'+':'')+v.toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' %';
const dd=d=>d?d.slice(8,10)+'/'+d.slice(5,7):'N/D',ddy=d=>dd(d)+'/'+d.slice(0,4);
const cuando=t=>new Date(t).toLocaleString('es-ES',{timeZone:'Europe/Madrid',day:'2-digit',month:'2-digit',hour:'2-digit',minute:'2-digit'});
/** real: [[fecha,vl]]; rec: puntos reconstruidos por índice; fut: sesiones posteriores al corte. */
function grafica(real,rec,fut,titulo,alt=[]){
 const n=real.length,N=n+fut.length,todo=real.map(q=>q[1]).concat(rec.flatMap(q=>q?[q[1]]:[]),fut.flatMap(q=>q.vl||[]),alt.flatMap(q=>q?[q[1]]:[]));
 let lo=Math.min(...todo),hi=Math.max(...todo);const p=Math.max((hi-lo)*.08,hi*.001);lo-=p;hi+=p;
 const X=i=>7+i*345/Math.max(1,N-1),Y=v=>14+(hi-v)*162/(hi-lo),t=v=>v.toFixed(2),linea=a=>{let d='',on=false;for(const q of a){if(!q){on=false;continue}d+=(on?'L':'M')+t(X(q[0]))+' '+t(Y(q[1]));on=true}return d};
 let s='<svg viewBox="0 0 420 208" role="img" aria-label="'+esc(titulo)+'">';
 for(let j=0;j<4;j++){const v=lo+(hi-lo)*j/3;s+='<path d="M7 '+t(Y(v))+'H353" stroke="var(--xn-border)" fill="none"/><text x="359" y="'+t(Y(v)+3)+'" class="xn-small">'+v.toLocaleString('es-ES',{maximumFractionDigits:2})+'</text>'}
 if(fut.length){const c=[n-1,real[n-1][1]],k=j=>[c,...fut.map((q,i)=>q.vl?[n+i,q.vl[j]]:null)],a=k(2).filter(Boolean),b=k(0).filter(Boolean).reverse();
  s+='<polygon class="'+(alt.length?'xnc-base-band':'xnc-banda')+'" points="'+a.concat(b).map(q=>t(X(q[0]))+','+t(Y(q[1]))).join(' ')+'"/><path class="'+(alt.length?'xnc-base-prev':'xnc-prev')+'" d="'+linea(k(1))+'"/><path d="M'+t(X(n-1))+' 10V180" stroke="var(--xn-muted)" stroke-dasharray="2 4"/>';
  fut.forEach((q,i)=>{if(q.vl)s+='<circle class="'+(alt.length?'xnc-base-dot':'xnc-punto')+'" cx="'+t(X(n+i))+'" cy="'+t(Y(q.vl[1]))+'" r="3"><title>'+esc(dd(q.fecha)+' · '+eur(q.vl[1]))+'</title></circle>'})}
 if(alt.length)s+='<path class="xnc-vol-curve" d="'+linea(alt)+'"/>';
 if(rec.length)s+='<path class="xnc-rec" d="'+linea(rec.map(q=>q&&[q[0],q[1]]))+'"/>';
 s+='<path class="xnc-real" d="'+linea(real.map((q,i)=>[i,q[1]]))+'"/><text x="7" y="199" class="xn-small">'+dd(real[0][0])+'</text>';
 if(fut.length){const f=fut.at(-1).fecha;s+='<text x="'+t(X(n-1))+'" y="199" text-anchor="middle" class="xn-small">'+dd(real[n-1][0])+'</text><text x="352" y="199" text-anchor="end" class="xn-small">'+dd(f)+'</text>'}
 else s+='<text x="352" y="199" text-anchor="end" class="xn-small">'+dd(real[n-1][0])+'</text>';
 return s+'</svg>';
}
const DATOS=['Cambio de 1 sesión','Cambio de 5 sesiones','Cambio de 15 sesiones','Cambio de 30 sesiones','Cambio de 60 sesiones','Volatilidad 20 sesiones','Volatilidad 60 sesiones','Distancia al máximo de 60'],CORTO=['1 s','5 s','15 s','30 s','60 s','Vol 20','Vol 60','Máx 60'],TRAMOS=['Última sesión','Media de 4 sesiones','Media de 12 sesiones','Media de 24 sesiones'];
/** Todas las neuronas de la red (72 + 72) en un solo dibujo; se trazan los enlaces por los que más señal pasa. */
function cerebro(a,e){
 const n=a.uno.length,fil=n/2,y=(i,t)=>34+(i+.5)*262/t,U=i=>[126+30*(i%2),y(i/2|0,fil)],V=i=>[236+30*(i%2),y(i/2|0,fil)],E=i=>[50,y(i,8)],S=h=>[362,y(h,5)],t=v=>v.toFixed(1);
 let s='<svg class="xn-brain" viewBox="0 0 420 304" role="img" aria-label="Actividad interna de NEURAL-CONTEXT">';
 [['Datos',50],['Capa 1',141],['Capa 2',251],['Sesiones',362]].forEach(q=>s+='<text x="'+q[1]+'" y="17" text-anchor="middle" class="xn-label">'+q[0]+'</text>');
 const traza=(L,cuantos,color)=>{L.sort((p,q)=>q[2]-p[2]);const m=L[0]?.[2]||1;L.slice(0,cuantos).reverse().forEach(([p,q,v])=>s+='<path d="M'+t(p[0])+' '+t(p[1])+'L'+t(q[0])+' '+t(q[1])+'" fill="none" stroke="var(--xn-'+color+')" stroke-width="'+(.3+1.5*v/m).toFixed(2)+'" opacity="'+(.08+.55*v/m).toFixed(2)+'"/>')};
 traza(a.aSalida.filter(q=>!q[0]).map(q=>[U(q[1]),S(q[2]),q[3]]),40,'blue');
 traza(a.entradaUno.flatMap((r,i)=>r.map((v,k)=>[E(i),U(k),v])),130,'teal');
 traza(a.unoDos.map(q=>[U(q[0]),V(q[1]),q[2]]),130,'teal');
 traza(a.aSalida.filter(q=>q[0]).map(q=>[V(q[1]),S(q[2]),q[3]]),90,'gold');
 const nodo=(p,r,v,txt)=>s+='<circle cx="'+t(p[0])+'" cy="'+t(p[1])+'" r="'+r.toFixed(1)+'" fill="var(--xn-'+(v>=0?'teal':'gold')+')" opacity="'+(.3+.7*Math.min(1,Math.abs(v))).toFixed(2)+'" data-nodo="'+esc(txt)+'"><title>'+esc(txt)+'</title></circle>',num=v=>v.toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2});
 const mx=Math.max(...a.datos);a.datos.forEach((v,i)=>{nodo(E(i),4+7*v/mx,1,DATOS[i]+' · '+pct(v)+' de la señal');s+='<text x="33" y="'+t(E(i)[1]+3)+'" text-anchor="end" class="xn-small">'+CORTO[i]+'</text>'});
 a.uno.forEach((v,i)=>nodo(U(i),2+2.4*Math.abs(v),v,'Capa 1, neurona '+(i+1)+' · '+num(v)));a.dos.forEach((v,i)=>nodo(V(i),2+2.4*Math.abs(v),v,'Capa 2, neurona '+(i+1)+' · '+num(v)));
 a.salida.forEach((v,h)=>{nodo(S(h),7,v>=0?1:-1,'Sesión '+(h+1)+' · centro '+num(v)+' veces la volatilidad');s+='<text x="375" y="'+t(S(h)[1]+3)+'" class="xn-small">'+(e?.[h]?dd(e[h]):'+'+(h+1))+'</text>'});
 return s+'</svg>';
}
const barras=(v,n)=>v.map((x,i)=>[x,n[i]]).sort((p,q)=>q[0]-p[0]).slice(0,4).map(q=>'<div class="xn-vrow"><span>'+q[1]+'</span><b>'+pct(q[0])+'</b><i style="width:'+Math.min(100,q[0]).toFixed(1)+'%"></i></div>').join('');
const kpis=(r,n)=>'<div class="xn-kpis"><div><small>'+n+'</small><strong>'+r.n+'</strong></div><div><small>Error de la red</small><strong>'+pct(r.error)+'</strong></div><div><small>Error de repetir el VL</small><strong>'+pct(r.repetir)+'</strong></div></div><small>Dentro de la banda del 80 %: '+pct(r.dentro)+'</small>';
function pinta(root,provide){
 const X=host.XPNeuralContext,M=host.XPNeuralContextModel,inp=provide();if(!X||!M||!inp?.today)return;
 const F=X.FONDOS,hoy=inp.today,ahora=Date.now(),edad=datos?(ahora-Date.parse(datos.generated))/36e5:NaN;
 // El mismo control que usa la app para sus precios: fuente, clase, divisa, fechas, rango y saltos. Solo entran las filas que acepta.
 let informe=null;if(datos)try{informe=host.XpPrecios110.parse(datos,hoy,d=>host.XpOrdenX11?.sesionVix(d)===true)}catch(_){informe=[]}
 const L=F.map((q,i)=>{const o=informe?.find(x=>x.id===q.isin),bien=o?.ok===true&&o.rows.length>0,u=X.une(inp.series[i],bien?Object.fromEntries(o.rows):null,hoy);let falta=null;
  if(!datos)falta=pide?'Consultando cierres oficiales…':'Sin conexión con los cierres oficiales';
  else if(!bien)falta='Cierre oficial no válido o no disponible';
  else if(!(edad>=-1&&edad<=24))falta='Cierres oficiales atrasados';
  else if(u.conflicto)falta='El VL del '+dd(u.conflicto)+' no coincide con la fuente oficial';
  // Los cuatro fondos se emiten siempre; el que se está mirando no influye.
  return {...u,...(falta?{falta}:X.emite(host.localStorage,M,u.serie,i,ahora,hoy))}});
 const V=host.XPNeuralContextVol,VM=host.XPNeuralContextVolModel;
 const vinfo=informe?.find(x=>x.id==='VIX'),vol=V&&VM?V.merge(VM.vixSeed,vinfo?.ok&&edad>=-1&&edad<=24?vinfo.rows:[],hoy):null;
 const extras=vol&&!vol.falta&&vinfo?.ok&&edad>=-1&&edad<=24?L.map((q,i)=>V.emit(host.localStorage,VM,X,M,q.emision,q.serie,vol.rows,i,ahora)):[];
 const q=L[sel],s=q.serie,e=q.emision,filas=e?X.compara(e,s,{modelo:M,ahora}):[],sirve=x=>x.estado==='pendiente'||x.estado==='comparada',fut=filas.map(x=>sirve(x)?x:{...x,vl:null}),ult=s.at(-1);
 const vr=extras[sel]?.record,volRows=vol?.rows||[],nf=vr?fut.map((x,i)=>x.vl&&vr.sessions[i].valid?[Math.min(30,s.length)+i,vr.sessions[i].center]:null):[];
 const altFuture=nf.some(Boolean)?[[Math.min(30,s.length)-1,ult[1]],...nf]:[];
 let h='<div class="xn-head"><div><div class="xn-kicker">SHADOW · NO VALIDADA</div><h2>NEURAL-CONTEXT</h2></div><b class="xn-state">'+(e?'Guardada local':'N/D')+'</b></div>'+
 '<div class="xn-funds">'+F.map((x,i)=>'<button type="button" data-xnc="'+i+'" aria-pressed="'+(i===sel)+'">'+esc(x.n)+'</button>').join('')+'</div>'+
 '<div class="xn-origin"><div><small>Último VL · '+(ult?ddy(ult[0]):'N/D')+'</small><strong>'+eur(ult?.[1])+'</strong></div><div><small>Hora de guardado</small><b>'+(e?cuando(e.emitida):'N/D')+'</b></div></div>';
 if(q.falta)h+='<div class="xn-warning">'+esc(q.falta)+'</div>';
 h+='<div class="xn-panel"><h3>Próximas 5 sesiones</h3>'+(ult?grafica(s.slice(-30),[],fut,'VL real y previsión a cinco sesiones',altFuture):'')+'<div class="xnc-leyenda"><span class="r">VL real</span>'+(e?'<span class="'+(altFuture.length?'c':'p')+'">NEURAL base · banda 80 %</span>':'')+(altFuture.length?'<span class="v">Curva VIX</span>':'')+'</div>';
 if(vr&&altFuture.length)h+='<div class="xn-vol-kpi"><div><small>VIX · '+dd(vr.vixDate)+'</small><strong>'+vr.vix.toLocaleString('es-ES',{maximumFractionDigits:2})+'</strong></div><div><small>Volatilidad diaria estimada</small><strong>'+pct(vr.rms)+'</strong></div></div><small>Curva intermedia de NEURAL · el VIX ajusta la amplitud, no la dirección. Sin ventaja demostrada.</small>';
 else if(V&&VM)h+='<small>Curva VIX · '+esc(vol?.falta||extras[sel]?.falta||'VIX oficial no disponible')+'</small>';
 if(e){h+='<table class="xnc-tabla"><thead><tr><th>Fecha</th><th>Previsión</th><th>Frente al último</th><th>VL real</th><th>Error</th></tr></thead><tbody>'+filas.map(x=>{
   const duda=x.fecha&&F[sel].cal.dudosos.includes(x.fecha);
   return '<tr><td>'+dd(x.fecha)+(duda?' ?':'')+'</td>'+(sirve(x)?'<td>'+eur(x.vl[1])+'<small>'+eur(x.vl[0])+' a '+eur(x.vl[2])+'</small></td><td>'+pct(100*(x.vl[1]/e.base-1),true)+'</td>':'<td>N/D<small>'+(x.estado==='anulada'?'Anulada':'Fuera de plazo')+'</small></td><td>N/D</td>')+'<td>'+(x.estado==='pendiente'?'Pendiente':eur(x.conocido))+'</td><td>'+pct(x.error)+'</td></tr>'}).join('')+'</tbody></table><small>Fechas previstas sin confirmar por la gestora'+(filas.some(x=>F[sel].cal.dudosos.includes(x.fecha))?' · ? puede no haber VL':'')+'</small>'}
 h+='</div>';
 const act=X.actividad(M.red,s,sel);
 h+='<div class="xn-panel"><h3>Cerebro</h3>'+(act?cerebro(act,e?.sesiones.map(x=>x.fecha))+'<div class="xnc-leyenda xnc-signo"><span class="s">Activación positiva</span><span class="n">Negativa</span></div><div class="xn-nodeinfo" aria-live="polite">Toca una neurona</div><div class="xn-heat"><div><small>Datos con más señal</small>'+barras(act.datos,DATOS)+'</div><div><small>Periodo con más señal</small>'+barras(act.tramos,TRAMOS)+'</div></div>':'<p class="xn-warning">N/D · historial insuficiente</p>')+'</div>';
 const seg=X.seguimiento(host.localStorage,M,s,sel,ahora);
 h+='<div class="xn-panel"><h3>Seguimiento local, no sellado</h3>'+kpis(X.resume(seg.filas),'Sesiones comparadas')+(seg.ilegible?'<div class="xn-warning">Cuaderno local ilegible</div>':'')+(seg.descartadas?'<div class="xn-warning">Previsiones descartadas por incoherentes: '+seg.descartadas+'</div>':'')+(seg.sinCorte?'<div class="xn-warning">Previsiones en N/D por faltar el VL de su corte: '+seg.sinCorte+'</div>':'')+'</div>';
 const rec=X.reconstruye(M.red,s,sel),rv=V&&VM&&volRows.length?V.reconstruction(VM,X,M,s,volRows,sel):[],altRec=rv.map((x,i)=>x.point?[i,x.point.center]:null);
 h+='<div class="xn-panel xnc-aparte"><h3>Reconstrucción, no es una previsión</h3><small>Calculada hoy con los VL de 5 sesiones antes</small>'+(rec.some(x=>x.vl)?grafica(rec.map(x=>[x.fecha,x.real]),rec.map((x,i)=>x.vl?[i,x.vl[1]]:null),[],'VL real y reconstrucción a cinco sesiones',altRec.some(Boolean)?altRec:[])+'<div class="xnc-leyenda"><span class="r">VL real</span><span class="c">NEURAL base</span>'+ (altRec.some(Boolean)?'<span class="v">Curva VIX reconstruida</span>':'')+'</div>'+kpis(X.resume(rec.map(x=>x.vl?x:{...x,real:null})),'Sesiones'):'<p class="xn-warning">N/D · historial insuficiente</p>')+'</div>'+
 '<div class="xn-panel"><small>Sin ventaja demostrada frente a métodos sencillos. Guardada solo en este dispositivo, sin sello externo. El registro sellado sigue sin activar.</small></div>';
 if(altRec.some(Boolean)){const pares=rv.map((x,i)=>[x,rec[i]]).filter(([x,b])=>x.point&&b?.vl);
 if(pares.length){const mean=a=>a.reduce((x,y)=>x+y,0)/a.length;
 const err=mean(pares.map(([x])=>100*Math.abs(x.point.center/x.actual-1))),old=mean(pares.map(([,b])=>b.error));
 h+='<div class="xn-panel"><small>Comparación reconstruida · '+pares.length+' sesiones comunes</small><div class="xn-vol-kpi"><div><small>Error NEURAL base</small><strong>'+pct(old)+'</strong></div><div><small>Error curva VIX</small><strong>'+pct(err)+'</strong></div></div></div>'}}
 root.innerHTML=h;root.classList.add('xpneural');
 root.onclick=ev=>{const b=ev.target.closest('[data-xnc]');if(b){sel=+b.dataset.xnc;pinta(root,provide);return}const n=ev.target.closest('[data-nodo]');if(n)root.querySelector('.xn-nodeinfo').textContent=n.dataset.nodo};
}
function mount(root,provide){
 if(!root)return;
 if(!pide&&Date.now()-hora>6e5&&host.XpPrecios110?.download){hora=Date.now();
  pide=host.XpPrecios110.download(new AbortController().signal).then(d=>{if(d?.schema===110&&d.series)datos=d}).catch(()=>{hora-=54e4}).then(()=>{pide=null;try{pinta(root,provide)}catch(e){console.error('NEURAL-CONTEXT',e)}})}
 pinta(root,provide);
}
host.XPNeuralContextUI={mount};
})(window);
