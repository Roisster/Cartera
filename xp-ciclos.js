/* xPerity · XP-CICLOS Transiciones 02. Observación local, sin órdenes ni escritura.
   Ajuste 2004–14. El veto experimental de 03 no se aplica a los avisos. */
(function(host){
'use strict'
const funds={"IE000ZYRH0Q7":{"models":[[-4.486792924327374,[0.7455023440381762,3.775456107228907,0.05493481312696874,0.32156008035069045,0.11301950539899616,0.9324052104935268,0.5760817930591925],[0.24282441961543097,1.0060401667425614,0.27968245079941334,0.4882731252682927,0.027456188358300552,0.36211786914789745,0.4301002603942559],[-0.8559845960213823,0.4417957926369218,-0.26520965658145296,-0.18175556317430291,0.8686871224047275,0.48796109131488846,-0.307472306277014]],[-5.737209796457932,[3.8000885765562007,6.2909137605128205,0.018502051995140618,0.05221992680884842,0.17866802549848276,0.9344360068032679,0.656437293723042],[2.212060836683784,1.2142206796662471,0.46975422456183924,0.9285260239708587,0.10674707918439319,0.3317361306171017,0.5262052874163299],[-1.4764203091204464,-0.6361246845385393,0.42732121446164534,0.1959165100448051,-0.34653754971200706,-0.18969182438794685,0.19971811614290036]]],"tests":[[57,37,10,11,2],[8,3,1,2,1]],"e":0.05,"start":"2025-08-21"},"IE000QAZP7L2":{"models":[[-2.738641626313839,[0.8168921054690718,3.145358426579872,0.1881548600477499,0.8776995021447415,0.14927153275342714,0.9492170929371385,1.0345719472576],[0.22230857747527105,0.9432216720150001,0.3649905609317712,0.5630432480315878,0.03678657496157518,0.31378640751620124,0.5440574165042005],[-1.1980587748382685,0.5549355714939282,0.04951058242975571,-0.15679744066690074,0.14810587001071832,-0.0021781278767526247,-0.06661753676474119]],[-4.526413010502571,[2.766475053487426,4.888590758463636,-0.006557942897214892,-0.05302877358950931,0.2283416232865044,0.9163744016383731,0.8384026952975625],[2.604563826331496,1.3511031033130698,0.6524920447631953,1.2827335216450575,0.12985457120679128,0.3298288903284026,0.7535886988098658],[-1.9688840371192509,-0.36589299496199185,0.0931149378172941,0.4780207261732299,-0.10321426428305151,-0.23213857390820594,0.07994233133271025]]],"tests":[[92,57,8,8,2],[5,5,4,4,1]],"e":0.05,"start":"2025-08-21"},"IE00B42W4L06":{"models":[[-3.4830630609891795,[0.7468774573275464,3.5869027001206453,0.08587754297054401,0.4309453140447601,0.1296926864396889,0.9176521521078673,0.6725439931627151],[0.24364209215072485,0.9834038577212013,0.3120086156293243,0.5274359243517802,0.032087177308287904,0.3417135421041269,0.4533788892041296],[-0.8643426355829432,0.1875512267486235,-0.1774144821529726,0.2171314213538587,0.35611941281705495,0.24246881439613335,-0.5056080028975083]],[-4.3325360265573485,[3.3051736995706222,4.930287335026415,-0.0032615882510065287,-0.06307650779901988,0.22441771999368823,0.9374860509847199,0.8174379356733553],[2.8648510617271703,1.5163678674394758,0.6029344439171076,1.2596315071563633,0.11384302288587757,0.3266765146546007,0.6787073663763923],[-1.7175751560544512,-0.5887339760380589,0.6507413991864791,0.26649765521861557,-0.04820770527107194,0.0769731595215931,-0.14182159621635093]]],"tests":[[30,21,6,10,2],[6,4,2,2,2]],"e":0.05,"start":"2025-01-02"},"IE00B18GC888":{"models":[[-4.214907949526369,[0.7952195612576831,4.070549603670694,0.1364172715724773,0.616926585720353,0.13495751828336308,0.9424710994835866,0.7782574040710398],[0.24497825306704604,1.1343146745113932,0.3285247627823133,0.6263849298555628,0.05969042637082491,0.3312515716908955,0.5479280357071694],[-1.2362699840529867,0.2768913454499108,-0.12108052777579785,-0.22268608766176046,0.25145356288666504,-0.18397821907225484,0.0380336440923231]],[-3.454404439105061,[2.1132692719151165,3.947445642031877,-0.0009281012450478125,-0.08362129169370845,0.18612578413694503,0.9123863166254563,0.7072505078562952],[2.3152880558710915,1.1815572861549295,0.6455998605183513,1.4913092789175137,0.11619305808991309,0.33946297323709906,0.8605803316419142],[-1.8120018910971205,-0.6294910035821482,0.3345742019678817,0.6436452580018983,0.00470419457620416,0.1865863125040828,0.23888478946070124]]],"tests":[[19,11,5,6,3],[0,0,1,1,1]],"e":0.0125,"start":"2025-01-02"}}
const f=(x,n=1)=>x.toFixed(n).replace('.',',')
const day=d=>d.slice(8)+'/'+d.slice(5,7)+'/'+d.slice(0,4)
function sd(a){
 const m=a.reduce((s,x)=>s+x,0)/a.length
 return Math.sqrt(a.reduce((s,x)=>s+(x-m)**2,0)/(a.length-1))
}
function dateOk(d){
 return typeof d==='string' && /^\d{4}-\d{2}-\d{2}$/.test(d) && Number.isFinite(Date.parse(d)) && new Date(d).toISOString().slice(0,10)===d
}
function run(h,m,start){
 const v=[],r=[],out=[]
 let ref=null,age=0,prev=-1,distPrev=null,active=null
 for(let i=0;i<h.length;i++){
  const {day:d,value:x}=h[i]
  if(!dateOk(d)||!Number.isFinite(x)||x<=0||(i&&d<=h[i-1].day))return []
  if(i)r.push(Math.log(x)-Math.log(v[i-1]))
  v.push(x)
  const high=Math.max(...v.slice(-63)),e=m.e
  if(ref===null&&x<=high*(1-e))ref=high
  else if(ref!==null&&x>=ref*(1-e/2))ref=null
  const s=+(ref!==null)
  if(s!==prev){age=0;distPrev=null;active=null}
  age++;prev=s
  if(i<63||d<start)continue
  const dist=s?(1-x/ref-e/2)/e:(x/high-1+e)/e
  const vol=sd(r.slice(-21)),shock=sd(r.slice(-5))/(1e-8+vol)
  const features=[dist,Math.log1p(age),(Math.log(x)-Math.log(v[i-5]))/e,(Math.log(x)-Math.log(v[i-21]))/e,vol/e,shock,(x/Math.min(...v.slice(-21))-1)/e]
  const [b,u,t,w]=m.models[s]
  const z=features.reduce((a,y,j)=>a+w[j]*Math.max(-4,Math.min(4,(y-u[j])/t[j])),b)
  const p=1/(1+Math.exp(-z))
  const raw=p>=.30, muted=raw&&!s&&distPrev!==null&&dist>distPrev
  const alert=raw&&!muted
  if(active&&i-active.i>=5)active=null
  if(alert)active={i,d}
  out.push({d,s,p,alert,muted,raw,level:s?ref*(1-e/2):high*(1-e),active:active?.d||null,left:active?5-i+active.i:0})
  distPrev=dist
 }
 return out
}
function render(el,g,compact=false){
 const m=funds[g.fund?.isin],h=g.fullHistory,now=g.fund?.asOf
 if(!m||!Array.isArray(h)||!dateOk(now))return
 const target=el.getElementById('cycles107')
 if(!target)return
 const v=h.filter(x=>x.day>=m.start)
 const records=v[0]?.day===m.start&&v.at(-1).day<=now?run(v,m,'2026-02-01'):[]
 const q=records.at(-1)
 if(!q){
  target.textContent='XP-CICLOS · Faltan cierres confirmados para calcular el estado.'
  target.hidden=false
  return
 }
 const stale=(Date.parse(now)-Date.parse(q.d))>7*86400000
 const what=q.s?'Recuperación parcial':'Entrada en caída'
 const status=stale?'Sin datos recientes':q.alert?(q.s?'Posible recuperación':'Aviso de caída'):q.active?'Aviso en seguimiento':q.s?'En caída':'Sin aviso de caída'
 const explanation=q.s?'El fondo ya está en caída. Se estima la posibilidad de recuperar la mitad del umbral desde el máximo de referencia.':'Se estima la posibilidad de caer un '+f(m.e*100,m.e<.05?2:0)+' % desde el máximo móvil de 63 cierres. El nivel cambia con ese máximo.'
 const follow=q.active?'Último aviso del '+day(q.active)+' · '+q.left+' de 5 cierres pendientes.':'Sin aviso vigente al cierre.'
 if(compact){
  const validStatus=stale?'Sin datos recientes':q.muted&&!q.active?'Aviso filtrado':status
  const p=Math.max(0,Math.min(100,q.p*100)),pct=f(m.e*100,m.e<.05?2:0)
  const event=q.s?'Prob. de recuperación parcial':'Prob. de caída del '+pct+' %'
  const level=q.s?'Nivel de recuperación':'Nivel de caída'
  target.innerHTML=`<div class="cyCompact" data-stale="${stale}" data-alert="${!stale&&!!q.active}">
   <div class="cyLine"><small>XP-CICLOS · EXPERIMENTAL</small><small>Cierre ${day(q.d)}</small></div>
   <h3>${validStatus}</h3>
   <div class="cyMetric"><small>${event} · próximas 5 sesiones</small><strong>${f(p)} %</strong>
    <div class="cyGauge" role="img" aria-label="Probabilidad ${f(p)}%, umbral de aviso 30%"><i style="width:${p}%"></i><em></em></div><small>Aviso ≥30 %</small></div>
   <div class="cyMetric"><small>${level}${!q.s?' · desde máximo de 63 cierres':''}</small><strong>${f(q.level,3)} €</strong></div>
   ${!stale&&q.active?'<small>Aviso del '+day(q.active)+' · '+q.left+' sesiones pendientes</small>':''}
   </div>`
  target.hidden=false;return
 }
 const hist=records.slice(-20)
 const bars=hist.map(a=>'<i style="height:'+Math.max(3,Math.round(a.p*100))+'%;background:'+(a.alert?'#8dc5ff':a.muted?'#929caa':'#52728d')+'"></i>').join('')
 const result=m.tests.map(([a,b,c,n,three],i)=>'<tr><td>'+(i?'2026':'2015–21')+'</td><td>'+a+' → '+b+'</td><td>'+c+' de '+n+'</td><td>'+three+'</td></tr>').join('')
 const recent=records.filter(a=>a.alert).slice(-3).reverse().map(a=>'<div class="cyLine"><span>'+day(a.d)+'</span><span>'+(a.s?'Recuperación':'Caída')+' · '+f(100*a.p)+' %</span></div>').join('')
 target.innerHTML=`<details class="cyBox">
 <summary><span>XP-CICLOS</span> · ${status}</summary>
 <div class="cyLine"><span>Experimental</span><span>Cierre ${day(q.d)}</span></div>
 ${stale?'<p>Cierre histórico · Actualizar precios</p>':''}
 <div class="cyLine cyHeadline"><span>${what} en 5 cierres</span><b>${f(q.p*100)} %</b></div>
 <div class="cySpark" aria-hidden="true">${bars}</div>
 <div class="cyLine"><span>Últimos ${hist.length} cierres</span><span>Umbral de aviso 30 %</span></div>
 <div class="cyLine"><span>${q.s?"Nivel de recuperación":"Umbral de caída · "+f(m.e*100,m.e<.05?2:0)+" % · 63 cierres"}</span><b>${f(q.level,3)} €</b></div>
 <p>${q.muted?'Se omitió el aviso de ese cierre porque el precio se alejó del umbral. ':''}${follow}</p>
 <div class="cyLine"><span style="color:#8dc5ff">● Avisos</span><span style="color:#929caa">● Filtrados</span></div>
 <details><summary>Últimos avisos calculados</summary>${recent||'<p>Sin avisos en esta serie.</p>'}<p data-xp-copy="exp" style="display:none!important">Reconstrucción con los precios de esta ficha. Puede cambiar al corregir un cierre.</p></details>
 <details><summary>Resultados y límites</summary>
 <table><thead><tr><th>Periodo</th><th>Falsos</th><th>Caídas<br>detectadas</th><th>≥ 3<br>cierres</th></tr></thead><tbody>${result}</tbody></table>
 <p data-xp-copy="exp" style="display:none!important">Este fondo · Falsos avisos diarios antes y después del filtro. Las caídas detectadas mantuvieron su primera fecha de aviso. La última columna cuenta casos con tres o más cierres de margen.</p>
 <p data-xp-copy="exp" style="display:none!important">Se probaron series históricas sustitutivas y, de febrero a noviembre de 2026, las clases actuales. En conjunto se redujeron las repeticiones sin eliminar primeras falsas alarmas. El filtro adicional de volatilidad no eliminó falsas alarmas iniciales en 2026 y quedó fuera.</p>
 <p>Recuperaciones anticipadas en 2026: 1/7 · Sin plazos de ejecución.</p></details>
 <p data-xp-copy="exp" style="display:none!important">XP-ENTRY consulta los avisos de caída para orientar fechas. S70/VIX conserva el reparto.</p></details>`
 target.hidden=false
}
function entrada(i,rows){
 const m=funds[['IE000ZYRH0Q7','IE000QAZP7L2','IE00B42W4L06'][i]]
 if(!m)return null
 const h=rows.filter(q=>q[0]>=m.start).map(([day,value])=>({day,value}))
 if(h[0]?.day!==m.start)return null
 const a=run(h,m,'2026-02-01').at(-1)
 return a?(!a.s&&!!a.active):null
}
host.XpCiclos107=Object.freeze({render,entrada})
})(window)
