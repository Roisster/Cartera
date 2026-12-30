(function(host){
'use strict'
const api=host.XpC18,fmt=(n,d=2)=>n.toFixed(d).replace('.',','),date=s=>s.slice(8)+'/'+s.slice(5,7)
const green='#53dfbc',gold='#ffc572',ink='#f2f6fa',dim='#99acbd',red='#ff998c',grey='#2b3c4b'
const darkTheme=()=>host.matchMedia?.('(prefers-color-scheme: dark)')?.matches===true
const lightPalette={'#f2f6fa':'#202b33','#99acbd':'#64747c','#2b3c4b':'#d6dee1','#53dfbc':'#137e70','#ffc572':'#927118','#ff998c':'#b6473a','#77c8ff':'#276da3','#ffb772':'#d7a550','#ff985a':'#d5a255','#101b27':'#ffffff','#111e2a':'#ffffff','#0f1822':'#ffffff','#0e1621':'#ffffff','#192838':'#ffffff','#91a7ba':'#a0adb1','#489c90':'#3e8b81','#a48452':'#a38c53','#10212a':'#ffffff','#213549':'#e4ecef','#0c1820':'#ffffff','#353556':'#ece9f6','#d0cfff':'#66578f','#a7a5ef':'#8c81b0'}
function toneMarkup(value){return darkTheme()?value:value.replace(/#[0-9a-f]{6}/gi,m=>lightPalette[m.toLowerCase()]||m)}
const css=`
#cycles107{font-size:12px;color:#afc2d2}
#cycles107 summary{min-height:44px;display:list-item;padding:12px 0;overflow-wrap:anywhere}
#cycles107 summary span,#cycles107 b{color:#a7d6ff}
#cycles107 details{padding-top:0;margin-top:8px}
#cycles107 .cyLine{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin:5px 0}
#cycles107 .cyHeadline{font-size:14px;color:#e5eff9;margin-top:13px}
#cycles107 b{font-size:19px}
#cycles107 .cySpark{display:flex;align-items:end;gap:3px;height:45px;border-bottom:1px solid #35495c;background:linear-gradient(to top,transparent 29%,#577089 29%,#577089 31%,transparent 31%)}
#cycles107 .cySpark i{flex:1;border-radius:2px 2px 0 0}
#cycles107 table{width:100%;border-collapse:collapse;font-size:11px}
#cycles107 :is(th,td){text-align:right;padding:6px 1px;border-bottom:1px solid #304150}
#cycles107 :is(th,td):first-child{text-align:left}
#cycles107 p{line-height:1.5}
.cyCompact h3{margin:8px 0;font-size:21px;color:#8ce4c9}.cyCompact[data-alert=true] h3,.cyCompact[data-stale=true] h3{color:#ebce7d}.cyMetric{border:1px solid #355160;border-radius:12px;padding:12px;margin:9px 0}.cyMetric strong{font-size:27px;display:block;margin:4px 0}.cyGauge{height:10px;border-radius:8px;background:#304150;position:relative;margin:8px 0}.cyGauge i{height:100%;display:block;background:#7cc4ff;border-radius:8px}.cyGauge em{position:absolute;height:16px;left:30%;top:-3px;border-left:2px solid #d5ab56}
.fund30 #summary.channelCompact{display:block;color:inherit}.channelCompact h3{margin:3px 0 10px;font-size:21px}.channelCompact .chGauge{position:relative;height:10px;background:#304150;border-radius:8px;margin:14px 0 6px}.channelCompact .chGauge i{position:absolute;width:14px;height:14px;top:-2px;border-radius:50%;background:#83dfc8;border:2px solid #fff;transform:translateX(-50%)}.channelCompact .chGauge em{position:absolute;left:50%;top:-4px;height:18px;border-left:1px solid #8296a3}.channelCompact .chBounds{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:4px}.channelCompact .chBounds>div{min-width:0;text-align:center}.channelCompact .chBounds b{display:block;font-size:14px}.channelCompact .chPosition{display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 0}.channelCompact .chPosition strong{font-size:18px}.channelCompact .chFit{border:1px solid #355160;border-radius:10px;padding:10px;margin:14px 0 7px}.channelCompact .chFit strong{display:block;font-size:21px}
@media(prefers-color-scheme:light){.cyCompact h3{color:#137e70}.cyCompact[data-alert=true] h3,.cyCompact[data-stale=true] h3{color:#806319}.cyMetric,.channelCompact .chFit{border-color:#d6dee1}.cyGauge,.channelCompact .chGauge{background:#e2e8e8}.cyGauge i{background:#276da3}.channelCompact .chGauge i{background:#137e70}}


:host{display:block;color-scheme:light dark;min-width:0}*{box-sizing:border-box}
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
#actions{margin-top:11px}#filters{flex-wrap:wrap}#filters button,#periods button{font-size:12px;padding:4px 6px;flex:1}#periods{margin-bottom:5px}#actions .row+ .row{margin-top:7px}
#choose button{font-size:13px;min-height:44px;padding:6px;flex:1}
#choose,#steppers{margin-bottom:7px}
#steppers button{font-size:16px;flex:1;padding:5px}label{min-height:44px;font-size:12px;color:#c7d7e3;display:flex;align-items:center;gap:5px}
input{accent-color:#5bdbb7;width:17px;height:17px}
.split{border-top:1px solid #304150;margin:13px 0 11px}
#review{border-top:1px solid #304150;margin:9px 0 12px;padding:12px 0;border-bottom:1px solid #304150}
#review svg{width:100%;display:block;margin:10px 0}
#review .row{flex-wrap:wrap}
#review .readout{border-radius:12px;background:#192a3a;padding:11px 12px}
#review .readout b{font-size:16px;line-height:1.55;letter-spacing:-.3px}
#review .readout .row:first-child b{font-size:20px}
#review .note{margin:4px 0 0}
#review .split{margin:9px 0}
#review details{border:none;margin-top:0}
#review summary{color:#afc2d2}
#purchases[aria-pressed=true]{background:#193953;border-color:#68bafa;color:#96d6ff}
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

.fund30{padding:14px 10px}.fund30 #quote strong{font-size:29px;letter-spacing:-.7px}
.fund30 #modes{margin:8px 0;gap:6px;flex-wrap:wrap}.fund30 #modes button{flex:1;font-size:12px;padding:7px;min-height:44px}
.fund30 #modes button[aria-pressed=true]{border-color:#e2bf68;color:#ebce7d;background:#293440}
.fund30 #layerpanel{position:fixed;inset:auto 0 0;margin:0 auto;width:min(540px,100%);max-height:65dvh;overflow:auto;padding:8px 12px max(12px,env(safe-area-inset-bottom));border:1px solid #344858;border-radius:20px 20px 0 0;background:#101b27;color:#f2f6fa;font:inherit;box-shadow:0 -4px 24px #0003}
.fund30 #layerpanel::backdrop{background:transparent}.fund30 #layerpanel button[aria-pressed=true]{border-color:#e2bf68;color:#ebce7d;background:#293440}.fund30 #layerpanel button.primary{background:#e2bf68;color:#202b33;border-color:#e2bf68}.fund30 #layerpanel button:focus-visible{outline:2px solid #e2bf68}@media(prefers-color-scheme:light){.fund30 #layerpanel button[aria-pressed=true]{border-color:#bda05a;color:#806319;background:#f4efe2}.fund30 #layerpanel button.primary{background:#806319;color:#fff;border-color:#806319}.fund30 #layerpanel button:focus-visible{outline:2px solid #bda05a}}.fund30 #layerpanel header{margin:0 0 6px}.fund30 #layerpanel header strong{font-size:16px}.fund30 #layerpanel #doneLayers{flex:none;padding:4px 14px;min-height:44px}.fund30 #layerpanel #filters{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px;margin:0 0 5px}.fund30 #layerpanel #quickLayers{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:5px}.fund30 #layerpanel :is(#channelbutton,#actions,#normal){display:contents}.fund30 #layerpanel #quickLayers button{padding:4px 3px;min-height:44px;font-size:12px}.fund30 #chartRange .tiny button{min-width:52px}
@media(prefers-color-scheme:light){.fund30 #layerpanel{background:#fff;color:#202b33;border-color:#d6dee1}}
.fund30 #inspector{margin:8px 0;min-height:0}.fund30 #inspector:not(:empty){border-radius:11px;background:#1a2938;padding:10px}
.fund30 #inspector .row{flex-wrap:wrap}.fund30 #decisionBrain{margin:10px 0;padding:12px;background:#152733;border:1px solid #355160;border-radius:13px;font-size:12px;line-height:1.55}
.fund30 #decisionBrain b{font-size:17px;color:#ebce7d;display:block}.fund30 #decisionBrain .note{margin:4px 0}
.fund30 #planMap .xm15{padding:10px;margin:6px 0}.fund30 #analysis30 summary,.fund30 #details30 summary{min-height:44px;display:list-item;padding:8px 0}
.fund30 #mapSummary{padding:10px 0;border-top:1px solid #304150}.fund30 #mapSummary b{font-size:18px;color:#ffc572}.fund30 #mapSummary .row{flex-wrap:wrap}
.fund30 #extraAnalysis{margin-top:5px;padding-top:5px}.fund30 #extraAnalysis>summary{min-height:44px;padding:12px 0}.fund30 #decisionBrain details{margin:5px 0 0;padding-top:7px}.fund30 #comparison[hidden]+*{margin-top:0}.fund30 #plot{aspect-ratio:360/275;max-height:520px}

.fund30 .decisionGrid32{display:flex;flex-wrap:wrap;gap:12px 9px;margin-top:8px;padding:8px 0 0;border-top:1px solid #355160}.decisionGrid32>div{flex:1;min-width:72px}.decisionGrid32 small{display:block;font-size:11px;white-space:nowrap}.decisionGrid32 strong{display:block;font-size:15px;font-weight:650;letter-spacing:0}.decisionOrigin32{margin-top:7px;color:#acbdcd;font-size:11px}.fund30 #decisionBrain{padding:10px 12px}.fund30 #decisionBrain b{font-size:20px}.fund30 #analysisToolbar{display:flex;justify-content:flex-end;margin-top:5px}.fund30 #analysisNav{min-height:44px;background:transparent;border:0;text-decoration:underline;text-underline-offset:3px;padding:7px 10px;color:#acbdcd;font-size:13px;font-weight:600}.fund30 #extraAnalysis{padding:0;margin:0}.fund30 #analysisTabs{display:flex;gap:5px;flex-wrap:wrap;margin:8px 0 14px}.fund30 #analysisTabs button{flex:1;padding:6px;min-height:44px;font-size:12px}.fund30 .subhead32{font-size:14px;font-weight:650;color:#d4dfe8;margin:15px 0 8px}.fund30 .subsection32{border-top:1px solid #304150;margin-top:12px;padding-top:6px}.fund30 .signals32{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px;margin:9px 0}.fund30 .signals32>div{border:1px solid #355160;padding:8px;border-radius:8px}.fund30 .signals32 strong{display:block;font-size:14px}.fund30 .signals32 small{display:block;margin-top:3px}.fund30 #extraAnalysis[data-tab=canal] :is(#analysisMapView,#analysisCyclesView,#analysisHistoryView,#analysisSignalView),.fund30 #extraAnalysis[data-tab=mapa] :is(#analysisCanalView,#analysisCyclesView,#analysisHistoryView,#analysisSignalView),.fund30 #extraAnalysis[data-tab=ciclos] :is(#analysisCanalView,#analysisMapView,#analysisHistoryView,#analysisSignalView),.fund30 #extraAnalysis[data-tab=historial] :is(#analysisCanalView,#analysisMapView,#analysisCyclesView,#analysisSignalView),.fund30 #extraAnalysis[data-tab=senales] :is(#analysisCanalView,#analysisMapView,#analysisCyclesView,#analysisHistoryView){display:none!important}
.fund30[data-analysis=true] :is(#chartHeader,#chartRange,#modes,#periods,#recentLegend,#plot,#decisionBrain,#inspector,#mapSummary,#layerpanel,#editor,#msg,#blind,#toggle,#chartSplit){display:none!important}
.fund30 #chartSplit{display:none}.fund30 #blind{margin:8px 0}.fund30 #planMap .xm15{padding:0;border:0;background:transparent}.fund30 #planMap .sub15{display:none}.fund30 #analysisTabs button[aria-pressed=true]{border-color:#e2bf68;color:#ebce7d;background:#293440}
@media (prefers-color-scheme:light){
section{background:#fff;color:#202b33;border-color:#d6dee1}small,.info,.note,#summary{color:#64747c}button{background:#f1f4f4;color:#263238;border-color:#d6dee1}button[aria-pressed=true]{background:#e5f2ee;color:#137e70;border-color:#39968a}.primary{background:#137e70;color:#fff;border-color:#137e70}#purchases[aria-pressed=true]{background:#e8f1f8;color:#276da3;border-color:#79add3}#review .readout,.stat{background:#f1f4f4}.stat em,#review summary,label,#review .note,#pivot,#cycles107,#cycles107 p,#cycles107 .cyHeadline,#detail,#archive{color:#53646c}#cycles107 summary span,#cycles107 b{color:#276da3}.fund30 #modes button[aria-pressed=true],.fund30 #analysisTabs button[aria-pressed=true]{border-color:#bda05a;color:#806319;background:#f4efe2}.fund30 #decisionBrain{background:#f5f7f7;border-color:#d6dee1}.fund30 #decisionBrain b{color:#806319}.decisionGrid32,.fund30 .subsection32,#review,.split,details,td,th{border-color:#d6dee1}.decisionOrigin32,.fund30 #analysisNav{color:#64747c}.fund30 .subhead32{color:#263238}.fund30 #layerpanel{border-color:#d6dee1}.fund30 #inspector:not(:empty){background:#f1f4f4}.fund30 .signals32>div{border-color:#d6dee1}summary,.fund30 #planMap .xm15{color:#263238}.fund30 #planMap .xm15{background:#fff!important;border-color:#d6dee1!important}.fund30 #planMap .xm15 :is(.lab15,.out15,.hd15,.mr15,.row15,.mr15 b,.row15 span,.tip15,.warn15){color:#263238!important}.fund30 #planMap .xm15 :is(.sep15,.row15){border-color:#d6dee1!important}.fund30 #planMap .xm15 .tip15{background:#e7f2ef!important;border-color:#39968a!important}.fund30 #planMap .xm15 .warn15{background:#faefdf!important;border-color:#bc8b2f!important}#msg{color:#137e70}
}
[hidden]{display:none!important}@media(max-width:350px){section{padding:11px 8px}button{padding:7px 8px}.stat{padding:7px}.stat b{font-size:18px}}
`
const blue='#77c8ff'
function levelLine(kind,x,y,end,weight,scale=1){
 const w=weight==null ? .32 : Math.min(1,Math.max(0,weight))
 const opacity=.13+.87*Math.min(1,2*w)**1.55,blur=.78*Math.max(0,1-2*w)
 const width=(1.65+Math.max(0,w-.5)*5.5)*scale
 return '<line data-level="'+kind+'" x1="'+x+'" y1="'+y+'" x2="'+end+'" y2="'+y+'" stroke="'+(kind==='buy'?blue:green)+'" stroke-width="'+width+'" opacity="'+opacity+'"'+(blur?' style="filter:blur('+blur+'px)"':'')+'/>'
}
const joint=(x,y,v)=>'<line x1="'+x+'" y1="'+y+'" x2="'+x+'" y2="'+v+'" stroke="'+green+'" stroke-width="1.9" opacity=".9"/>'
const marker=(x,y)=>'<path d="M'+x+' '+(y-5)+'l-5 9h10Z" fill="'+blue+'" stroke="#111e2a"/>'
const stamp=d=>date(d)+'/'+d.slice(2,4)
function detailChart(f,avg){
 const [a,b]=f.pair,pm=avg&&b.pm
 const points=[a.value,b.value,...(pm?[pm]:[]),...(avg&&a.pm?[a.pm]:[])]
 const lo=Math.min(...points),hi=Math.max(...points)
 const y=v=>lo===hi?54:87-62*(v-lo)/(hi-lo)
 const text=(x,Y,label,color=dim,size=12,align='middle')=>'<text x="'+x+'" y="'+Y+'" fill="'+color+'" font-size="'+size+'" text-anchor="'+align+'" font-weight="550">'+label+'</text>'
 let s='<svg viewBox="0 0 360 121" role="img" aria-label="Precios y peso de las dos últimas compras">'
 for(const [x,t] of [[49,a],[193,b]]){
  s+=text(x,12,stamp(t.day))+'<path d="M'+x+' 19V97" stroke="#394959" stroke-dasharray="2 4"/>'
  if(t.weight!=null)s+=text(x,114,fmt(t.weight*100,1)+' %',blue,13)
  s+=levelLine('buy',x,y(t.value),268,t.weight)
 }
 if(avg&&a.pm)s+=levelLine('mean',49,y(a.pm),193,a.pmWeight,1.15)
 if(pm){
  if(a.pm)s+=joint(193,y(a.pm),y(pm))
  s+=levelLine('mean',193,y(pm),268,b.pmWeight,1.15)
  s+='<circle cx="193" cy="'+y(pm)+'" r="3.3" stroke="'+green+'" stroke-width="1.5" fill="#101b27"/>'
 }
 s+=marker(49,y(a.value))+marker(193,y(b.value))
 const tags=[a.value,b.value].filter((v,i,z)=>z.indexOf(v)===i).map(v=>({v,c:blue}))
 if(pm)tags.push({v:pm,c:green})
 tags.sort((u,v)=>v.v-u.v)
 let prior=2
 for(const [i,t] of tags.entries()){
  const pos=Math.max(prior+18,Math.min(94-(tags.length-i-1)*18,y(t.v)))
  prior=pos
  s+='<path d="M268 '+y(t.v)+' L278 '+pos+'" stroke="'+t.c+'" opacity=".65"/>'+text(282,pos+4,fmt(t.v,4),t.c,12.5,'start')
 }
 return s+'</svg>'
}
const chance=p=>p<.01?'&lt;1 %':p>.99?'&gt;99 %':fmt(100*p,1)+' %'
const signed=v=>(v>0?'+':'')+fmt(v,Math.abs(v)>0&&Math.abs(v)<.01?4:2)+' %'
function review(f,avg){
 if(f.pair.length<2)return ''
 if(f.change===undefined)return '<p class="note">Para comparar las dos últimas compras, confirma el VL aplicado y las participaciones de ambas.</p>'
 const [a,b]=f.pair,q=f.outlook,has=q&&Number.isFinite(q.median)
 const move=f.change<0?'caída':'subida',flat=f.change===0
 const euros=Math.abs(f.saving).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2})+' €'
 const units=a.units.toLocaleString('es-ES',{maximumFractionDigits:8})
 let s='<div class="row"><b>Últimas dos compras</b></div>'
 s+=detailChart(f,avg)
 s+='<div class="readout"><div class="row"><small>'+(flat?'Mismo coste':f.saving>0?'Ahorro si hubieras esperado':'Ahorro por comprar antes')+'</small><b style="color:'+(f.saving>0?red:green)+'">'+euros+'</b></div>'
 s+='<div class="note">'+units+(a.units===1?' participación del ':' participaciones del ')+date(a.day)+' al VL del '+date(b.day)+'.</div>'
 s+='<div class="split"></div><div class="row"><small>Variación real del VL</small><b>'+signed(f.change)+'</b></div>'
 if(has){
  if(!flat)s+='<div class="row"><small>Prob. de una '+move+' así o mayor</small><b style="color:'+blue+'">'+chance(q.tail)+'</b></div>'
  s+='<div class="note">XP-REC · '+stamp(q.issued)+(q.interpolated?' · Plazo interpolado':'')+'<br>Mediana prevista '+signed((q.median/a.value-1)*100)+(flat?'':' · Prob. de '+(f.change<0?'bajar':'subir')+' '+chance(q.direction))+'</div>'
 }else{
  s+='<div class="note">XP-REC · '+(q?.reason||'Sin previsión previa comparable.')+'</div>'
 }
 s+='</div><details><summary>Cómo se compara</summary>'
 s+='<p data-xp-copy="exp" style="display:none!important">Los porcentajes azules son el peso de cada compra en el total de participaciones compradas. Las compras del mismo día se agrupan. El trazo gana opacidad hasta el 50 % y luego gana grosor. El verde muestra el coste medio de la posición en cada fecha.</p>'
 s+='<p>Comparamos '+units+(a.units===1?' participación a ':' participaciones a ')+fmt(a.value,4)+' € y '+fmt(b.value,4)+' €. Diferencia teórica de coste, sin comisiones. No modifica la rentabilidad registrada.</p>'
 if(has)s+='<p>Previsión del '+stamp(q.issued)+' con cierre del '+stamp(q.origin)+', para el '+stamp(b.day)+' ('+q.days+' días laborables desde ese cierre). '+(q.interpolated?'El plazo usa la interpolación de cuantiles de XP-REC guardada al emitir. ':'')+'La mediana se compara con el VL de la primera compra.</p>'
 s+='<p>Se usa la última distribución de XP-REC disponible al finalizar el día de la primera ejecución en Madrid. El umbral es el movimiento observado hasta la segunda ejecución. Se mide la probabilidad de terminar al menos tan abajo o tan arriba, sin contar mínimos o máximos intermedios. Es una estimación experimental, no una tasa de aciertos.</p></details>'
 return s
}
function mount(node,g,day,scope='nucleo'){
 const fund=g?.fund
 if(!g?.history||g.history.length<3||(!fund&&(!g.extrema||!g.heat?.length)))return false
 const price=v=>fmt(v,fund?3:2)+(fund?' €':'')
 let purchases=!fund,average=true,levels=false,girosOn=false,curveOn=false,comparisonKind='consensus',beforeCompare=null,recentStarted=false,recentDone=false,recentMaps=[],pct=false,channelOn=false,layersOpen=false,projection='rec',selected=null,map15Cache=null,analysisOpen=false,analysisTab='senales'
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
 const drawings=fund&&host.XpCoord15?host.XpCoord15.logAt(log,last.day,Date.now()):log
 const resolved=api.resolve(h,drawings,day,!!fund||scope==='nucleo')
 const {base,prior}=resolved
 const calc=p=>api.channel(h,p,g.x,g.forecastDays)
 const automatic=calc(base.p),map=fund?fund.map:api.heatmap(g)
 let saved=resolved.saved
 let seen=log.some(a=>a.latest===last.day&&a.type==='seen'),visible=!!fund&&seen
 let p=copy(saved||base.p),edit=false,active='B',locked=null,drag=null,range=fund?22:45,undo=[],frame,model,dirty=false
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
 el.innerHTML=`<style>${css}</style><section id="cardAnalysis" class="${fund?'fund30':''}">
 <div id="quote" hidden></div>
 <header id="chartHeader"><strong id="title"></strong><span id="state"></span></header>
 <div id="chartRange" class="row"><small id="close"></small><div class="row tiny"><button id="near" type="button">2 M</button><button id="far" type="button">6 M</button><button id="all" type="button" hidden>Todo</button>${fund?'<button id="rangeCycle" type="button" aria-label="Cambiar periodo">1 M ↻</button><button id="pct">€ / %</button>':''}</div></div>
 <div class="row" id="periods" hidden><button id="week">5 D</button><button id="month">1 M</button>${fund?'':'<button id="pct">€ / %</button>'}</div>
 <div id="modes" class="row" ${fund?'':'hidden'}><button id="modeRec">XP-REC</button><button id="modeMap">Mapa 15</button><button id="modeLayers" aria-haspopup="dialog" aria-controls="layerpanel">Capas ⋮</button></div>
 <div id="recentLegend" hidden style="font-size:11px;color:inherit;margin:4px 0"></div>
 <svg id="plot" viewBox="0 0 360 275" xmlns="http://www.w3.org/2000/svg" aria-label="Canal del índice técnico y extremos previstos"></svg>
 <div id="decisionBrain" hidden aria-live="polite"></div>
 <div id="inspector" hidden aria-live="polite"></div>
 <div id="mapSummary" hidden></div>
 <${fund?'dialog':'div'} id="layerpanel" ${fund?'hidden aria-labelledby="layerTitle"':''}>
 ${fund?'<header><strong id="layerTitle">Capas</strong><button id="closeLayers" hidden aria-label="Cerrar capas">×</button><button class="primary" id="doneLayers">Listo</button></header>':''}
 <div id="filters" class="row" hidden><button id="purchases">Compras</button><button id="average">P. medio</button><button id="levels">${fund?'Máx./mín. M15':'Máx. / mín.'}</button>${fund?'<button id="girosHistory">Giros</button>':''}</div>
 ${fund?'<div id="quickLayers">':''}
 <div class="row" id="channelbutton" hidden><button id="showChannel" type="button" style="flex:1">Canal</button>${fund?'<button id="curveHistory" type="button" style="flex:1">Comparar</button>':''}<button id="historybutton" type="button" ${fund?'hidden':'style="flex:1"'}>Historial</button></div>
 ${fund?'':`<div id="basis" class="info" hidden></div>
 <div id="review" hidden></div>
 <div id="summary" class="row"></div>
 <div class="info" id="learned"></div>`}
 <div id="actions">
 <div class="row" id="normal"><button type="button" class="primary" id="edit" aria-label="Corregir canal">${fund?'Corregir':'Corregir canal'}</button><button type="button" id="reset" aria-label="Canal automático">${fund?'Auto':'Automático'}</button></div>
 </div>${fund?'</div>':''}</${fund?'dialog':'div'}>
 <div id="editor" hidden>
 <div class="row" style="margin-bottom:8px"><button id="pair" style="flex:1">Unir dos mínimos</button><button id="peaks" style="flex:1">Unir dos máximos</button></div>
 <div class="row" id="choose"><button id="A">A · Inicio</button><button id="B">B · Pendiente</button><button id="C">C · Paralela</button></div>
 <div class="row"><span id="coord"></span><label><input id="snap" type="checkbox" checked>Ajustar al cierre</label></div>
 <div class="info" id="how">Arrastra un punto o elige A, B o C y toca un cierre. La línea gris conserva la propuesta.</div>
 <div class="row" id="steppers"><button id="left" aria-label="Cierre anterior">←</button><button id="right" aria-label="Cierre siguiente">→</button><button id="down" aria-label="Bajar nivel">−</button><button id="up" aria-label="Subir nivel">+</button><button id="undo" aria-label="Deshacer">↶</button></div>
 <label style="margin:9px 0"><input id="learn" type="checkbox" checked>Aprender de esta corrección</label>
 <div class="info" id="training"></div>
 <div class="row"><button id="cancel">Cancelar</button><button id="apply" class="primary">Usar mi canal</button></div>
 </div>
 <div id="msg" role="status"></div>
 <div class="split" id="chartSplit"></div>
 ${fund?'':'<div id="live"></div>'}
 <div class="row"><button id="toggle" type="button" style="flex:1">Contrastar con el mapa</button></div>
 <p class="note" id="blind"></p>
 ${fund?'<div id="analysisToolbar"><button id="analysisNav" type="button">Análisis</button></div>':''}
 <div id="extraAnalysis" ${fund?'hidden':''}>
 ${fund?`<div id="analysisTabs" role="group" aria-label="Análisis del fondo"><button id="tabSenales" type="button">Señales</button><button id="tabCanal" type="button">Canal</button><button id="tabMapa" type="button">Mapa</button><button id="tabCiclos" type="button">Ciclos</button><button id="tabHistorial" type="button">Historial</button></div><div id="analysisSignalView"><div id="signalRows"></div></div><div id="analysisMapView">`:''}
 <div id="planMap" hidden></div>
 <div id="comparison" hidden>
 <div class="row"><span class="tag" id="mapname">Mapa original</span><small id="horizon">+3 a +15 sesiones</small></div>
 <div id="values"></div><div id="pivot"></div></div>${fund?'</div><div id="analysisCanalView"><div id="summary" class="row"></div><div class="info" id="learned"></div><div id="live"></div>':''}
 <${fund?'div':'details'} id="detailsTechnical">${fund?'<div class="subhead32">Bandas por fecha y resultados</div>':'<summary>Bandas por fecha y resultados</summary>'}<div id="results"></div>
 <div id="detail"></div>
 <p data-xp-copy="exp" style="display:none!important">A y B fijan una banda. C fija su paralela. La propuesta se calcula con cierres anteriores y ejemplos que hayas autorizado antes de ver el mapa. Un solo ejemplo por último cierre, sin contar los borradores.</p>
 <p id="method" data-xp-copy="exp" style="display:none!important">El mapa mantiene sus pesos de origen. Cada fecha es la mediana ponderada y cada nivel es la mediana para esa fecha. Los dos extremos pueden coincidir en la misma fecha. El solapamiento mide la masa visible media dentro del canal. Un canal más ancho puede aumentarlo. No mide la probabilidad de acierto.</p>
 <p data-xp-copy="exp" style="display:none!important">Las correcciones son locales. Compara tu canal con el Mapa 15 en Invertir. Tu corrección no cambia la fecha del plan ni el reparto de S70/VIX.</p></${fund?'div':'details'}>${fund?'</div><div id="analysisCyclesView">':''}
 <div id="cycles107" hidden></div>${fund?'</div><div id="analysisHistoryView"><div id="basis" class="info" hidden></div><div id="review" hidden></div>':''}
 <${fund?'div':'details'} id="records" hidden>${fund?'<div class="subhead32">Compras y avisos anteriores</div>':'<summary>Compras y avisos anteriores</summary>'}<div id="archive"></div></${fund?'div':'details'}>${fund?'</div>':''}</div>
 </section>`
 const plot=id('plot')
 const steps=fund?.basis||[]
 if(fund){
  id('quote').hidden=false
  id('all').hidden=false
  id('records').hidden=false
  id('mapname').textContent='GIROS-10 · '+(map.issued?date(map.issued):'Sin emisión')
  id('horizon').textContent='VL del fondo'
  id('method').textContent='C18 usa los cierres de este ISIN. El mapa muestra solo las celdas futuras disponibles de la última emisión de GIROS-10. El giro indicado es el aviso original. Se evalúan los ejes con cierres posteriores a la consulta.'
  plot.setAttribute('aria-label','Canal C18 del valor liquidativo en euros')
  const rows=fund.buys.slice().reverse().map(t=>'Compra · '+t.day+' · '+price(t.value))
  id('archive').textContent=[...rows,...fund.archive].join('\n')||'Sin registros anteriores.'
  id('archive').style.cssText='white-space:pre-line;line-height:2;max-height:200px;overflow:auto'
 }
 const click=(k,fn)=>{id(k).type='button';id(k).onclick=fn}
 let picking=false,first=null
 function stopPair(){picking=false;first=null}
 for(const [key,edge] of [['pair','lo'],['peaks','hi']])click(key,()=>{picking=picking===edge?false:edge;first=null;msg='';redraw()})
 function pickPair(q){
  const dist=t=>Math.hypot(frame.X(t.x)-q.x,frame.Y(t.value)-q.y)
  const t=frame.hh.reduce((a,b)=>dist(a)<=dist(b)?a:b)
  if(dist(t)>26){msg='Toca la línea de cierres.';redraw();return}
  if(!first){first=t;msg='';redraw();return}
  if(t.x===first.x){msg='Selecciona otro cierre.';redraw();return}
  const [A,B]=[first,t].sort((a,b)=>a.x-b.x)
  const slope=(B.value-A.value)/(B.x-A.x)
  const gap=u=>(picking==='hi'?-1:1)*(u.value-A.value-slope*(u.x-A.x))
  const C=h.filter(u=>u.x>=A.x).reduce((a,b)=>gap(a)>=gap(b)?a:b)
  if(gap(C)<=1e-8){msg='Sin margen para la paralela. Elige otro cierre.';redraw();return}
  undo.push(copy(p));p=copy({edge:picking,A,B,C});active='C';stopPair()
  dirty=JSON.stringify(p)!==JSON.stringify(saved||base.p)
  msg=(p.edge==='hi'?'Techo ':'Suelo ')+date(A.day)+' y '+date(B.day)+'. Ajusta la paralela con C.'
  redraw()
 }
 function dateX(day){
  const k=g.forecastDays.indexOf(day);if(k>=0)return k;
  if(!fund||day<=g.forecastDays.at(-1))return null
  let z=g.x.at(-1),d=Date.parse(g.forecastDays.at(-1)),end=Date.parse(day)
  if(!Number.isFinite(end)||end-d>90*86400000)return null
  for(d+=86400000;d<=end;d+=86400000)if(host.XpOrdenX11?.sesion(new Date(d).toISOString().slice(0,10)))z++
  return z
 }
 function analysis15(){
  if(!map15Cache)try{map15Cache=host.XpNomina?.data15?.(g)||null
   if(map15Cache&&host.XpMapa15History){const today=host.XpCortesVL?.nowMadrid?.().fecha;if(today===fund.asOf)host.XpMapa15History.save(host.localStorage,fund.isin,map15Cache.m,today)}
  }catch{}
  return map15Cache
 }
 function historicalMap(){
  const lib=host.XpMapa15History
  if(!fund||!lib)return {extrema:[],curve:[],consensus:[]}
  if((levels||curveOn)&&!recentStarted){recentStarted=true;lib.collect(g,rows=>{recentMaps=rows;if(root.isConnected&&(levels||curveOn))redraw()},rows=>{recentMaps=rows;recentDone=true;if(root.isConnected&&(levels||curveOn))redraw()})}
  let stored=[];try{stored=lib.read(host.localStorage,fund.isin)}catch{}
  return {extrema:lib.recent(g,stored,recentMaps),curve:lib.curve?.(g,stored,recentMaps)||[],consensus:lib.consensus?.(g,stored,recentMaps)||[]}
 }
 function redraw(){
  let manual=edit?dirty||!!saved:!!saved
  model=manual?calc(p):automatic
  const r=model
  if(!r)return
  const c=r.c,clr=manual?green:gold
  const start=fund&&!edit&&range<=22?h.at(-Math.min(h.length,range)).x:Math.min(h.at(-Math.min(h.length,range)).x,p.A.x-1,p.C.x-1,base.plain.A.x-1,base.plain.C.x-1)
  const compare=!!fund&&curveOn&&!edit,consensusMode=compare&&comparisonKind==='consensus',show=visible&&!edit&&!compare,showRec=show&&(!fund||projection==='rec'||projection==='both'),showMap=show&&!!fund&&(projection==='map'||projection==='both'),overlay=showRec&&showMap
  const m15=showMap||fund&&analysisOpen&&analysisTab==='mapa'?analysis15():null
  const projected=((showMap?m15:null)?.m?.q||[]).map(t=>({...t,x:dateX(t.day)})).filter(t=>t.x!=null)
  const decision=show&&fund?host.XPEnvios?.decisionFondo?.(fund.isin):null
  const kDate=decision?.signals?.kalman?.send,kX=kDate?dateX(kDate):null
  const kalmark=kX!=null&&kX>=last.x?{day:kDate,x:kX}:null
  const hh=compare?g.fullHistory.slice(-20):range===Infinity?g.fullHistory:h.filter(a=>a.x>=start),L=hh[0].x-1,R=compare?last.x+1:Math.max(g.x.at(-1),...projected.map(t=>t.x),...(kalmark?[kalmark.x]:[]))+1
  const displayChannel=!fund||edit||channelOn||!visible&&!compare
  const pastM15=fund&&(levels||compare)&&!edit?historicalMap():{extrema:[],curve:[],consensus:[]}
  const recentConsensus=consensusMode?pastM15.consensus.filter(t=>t.x>=L&&t.x<=last.x):[]
  const used=(key)=>[...new Map(recentConsensus.map(t=>t[key]).map(t=>[t.kind+'|'+t.target+'|'+t.cut,t])).values()]
  const recentM15=levels?(consensusMode?used('m15'):pastM15.extrema).filter(t=>t.x>=L&&t.x<=last.x):[],recentCurve=compare&&!consensusMode?pastM15.curve.filter(t=>t.x>=L&&t.x<=last.x):[]
  const recentGiros=fund&&girosOn&&!edit?(consensusMode?used('giro'):fund.giros||[]).filter(t=>t.x>=L&&t.x<=last.x):[]
  const recent=[...recentM15.map(t=>({...t,model:'M15'})),...recentGiros.map(t=>({...t,model:'GIROS'}))]
  if(fund){id('recentLegend').hidden=edit||!levels&&!girosOn&&!compare;id('recentLegend').textContent=[compare?(!recentDone&&host.XpMapa15History?'Calculando…':consensusMode?(recentConsensus.length?'Consenso teórico · '+(recentConsensus.every(t=>t.source==='guardado')?'guardado':'incluye reconstrucciones'):'Sin extremos comparables'):recentCurve.length?(recentCurve.every(t=>t.source==='reconstruido')?'M15 +5 reconstruida':recentCurve.some(t=>t.source==='reconstruido')?'M15 +5 · incluye reconstrucciones':'M15 +5 guardada'):'Sin previsiones comparables'):'',levels?(recentM15.length?'◇ Extremos M15':'Sin extremos M15'):'',girosOn?(recentGiros.length?'GIROS: ▼ Máx. ▲ Mín.':'Sin giros evaluables'):'',!compare&&recent.some(t=>t.source==='reconstruido')?'discontinuo: reconstruido':''].filter(Boolean).join(' · ')}
  const all=hh.map(t=>t.value).concat(show||compare&&!displayChannel?[]:[p.A,p.C,p.B].filter(t=>t.x>=L).map(t=>t.value))
  if(fund){
   const bought=fund.buys.filter(t=>!t.before&&t.x!=null&&t.x>=L)
   if(purchases&&!edit)for(const t of bought)all.push(t.value)
   if(average&&!edit)for(let j=0;j<steps.length;j++){
    if(steps[j].value&&(steps[j+1]?.x??R)>L)all.push(steps[j].value)
   }
   if(showRec){
    for(const t of map.points)all.push(t.value)
    if(map.target)all.push(map.target.value)
   }
   if(projected.length)all.push(m15.m.min,m15.m.max,...projected.map(t=>t.mid));for(const t of [...recent,...recentCurve,...recentConsensus])all.push(t.value)
  }else if(show)all.push(g.min,g.min+g.heat[0].length*g.bin,map.min.value,map.max.value)
  const span=Math.max(.001,Math.max(...all)-Math.min(...all))
  const ref=show?automatic.c:c
  const low=compare&&!displayChannel?Math.min(...all):Math.min(Math.min(...all),Math.max(Math.min(...all)-span*.55,api.level(ref,'lo',R)))
  const high=compare&&!displayChannel?Math.max(...all):Math.max(Math.max(...all),Math.min(Math.max(...all)+span*.55,api.level(ref,'hi',R)))
  const margin=Math.max(.0005,(high-low)*.11),{lo,hi}=locked||{lo:low-margin,hi:high+margin}
  const X=x=>14+(fund?289:302)*(x-L)/(R-L),Y=v=>245-219*(v-lo)/(hi-lo)
  frame={lo,hi,X,Y,L,R,hh}
  const tx=(x,y,t,color=dim,size=11,align='start')=>`<text x="${x}" y="${y}" fill="${color}" font-size="${size}" text-anchor="${align}">${t}</text>`
  const ln=(x,y,u,v,col,w=1,dash='')=>`<line x1="${x}" y1="${y}" x2="${u}" y2="${v}" stroke="${col}" stroke-width="${w}" stroke-dasharray="${dash}"/>`
  let s='<defs><clipPath id="window"><rect x="3" y="23" width="314" height="226"/></clipPath></defs>'
  s+=tx(5,13,'━ VL real',ink,11)+(compare?tx(106,13,consensusMode?'━ Consenso':'━ M15 +5',gold,11)+(displayChannel?tx(213,13,'━ Canal',clr,11):''):(displayChannel?tx(87,13,'━ '+(manual?'Mi canal':'Canal'),clr,10.5):'')+(overlay?tx(190,13,'▦ Mapa 15',gold,10.5)+tx(275,13,'▦ XP-REC',blue,10.5):tx(210,13,showMap?'▦ Mapa 15':showRec?'▦ XP-REC / GIROS':'Predicción oculta',showMap?gold:showRec?blue:dim,11)))
  for(let i=0;i<5;i++){
   const v=lo+(hi-lo)*i/4,y=Y(v)
   s+=ln(6,y,316,y,grey,.8)+tx(359,y+4,fund&&pct?fmt((v/hh[0].value-1)*100,1)+'%':fmt(v,fund?3:1),dim,11.3,'end')
  }
  for(const t of (compare?[hh[0],hh[Math.floor(hh.length*.49)],last]:[hh[0],hh[Math.floor(hh.length*.49)],last,{x:R-2,day:projected.at(-1)?.day||g.forecastDays.at(-1)}])){
   if(t!==last&&t!==hh[0]&&t.day!==(projected.at(-1)?.day||g.forecastDays.at(-1))&&X(t.x)-X(hh[0].x)<45)continue
   const x=t===last?Math.min(compare?305:253,X(t.x)):Math.min(305,Math.max(21,X(t.x)))
   s+=tx(t.day===(projected.at(-1)?.day||g.forecastDays.at(-1))?308:x,267,date(t.day),dim,11.4,'middle')
  }
  s+='<g clip-path="url(#window)">'
  if(projected.length){
   const mx=Math.max(0,...projected.flatMap(t=>t.density||[]))
   for(const t of projected){
    const step=(m15.m.max-m15.m.min)/t.density.length
    for(const [j,w] of t.density.entries())if(w>0&&mx>0){
     const u=m15.m.min+j*step
     s+='<rect data-mapa15="cell" x="'+X(t.x-.5)+'" y="'+Y(u+step)+'" width="'+(X(1)-X(0))+'" height="'+Math.max(.5,Y(u)-Y(u+step))+'" fill="#ffb772" opacity="'+((overlay?.64:.82)*Math.sqrt(w/mx))+'"/>'
    }
   }
  }
  if(showRec&&fund){
   const mx=Math.max(0,...map.points.map(t=>t.weight))
   const step=last.value*(fund.isin==='IE00B18GC888' ? .000625 : .0025)
   for(const t of map.points){
    const y=Y(t.value+step/2)
    s+='<rect data-giros="cell" x="'+X(t.x-.5)+'" y="'+y+'" width="'+(X(1)-X(0))+'" height="'+Math.max(1,Y(t.value-step/2)-y)+'" fill="'+blue+'" opacity="'+(.10+(overlay?.56:.78)*(t.weight/mx)**.46)+'"/>'
   }
  }else if(showRec&&!fund){
   const mx=Math.max(...map.heat.flat())
   map.heat.forEach((v,j)=>v.forEach((w,k)=>{
    if(!w||!mx)return
    const a=Y(g.min+(k+1)*g.bin)
    s+=`<rect x="${X(g.x[j]-.5)}" y="${a}" width="${X(1)-X(0)}" height="${Y(lo)-Y(lo+g.bin)}" fill="#ff985a" opacity="${.12+.78*(w/mx)**.46}"/>`
   }))
  }
  if(projected.length){
   const path=projected.map(t=>X(t.x)+','+Y(t.mid)).join(' ')
   s+='<polyline data-mapa15="median" points="'+path+'" stroke="#ffc572" stroke-width="2.25" stroke-dasharray="4 3" fill="none" stroke-linejoin="round"/>'
   const l=projected.reduce((a,b)=>a.mid<=b.mid?a:b),m=projected.reduce((a,b)=>a.mid>=b.mid?a:b)
   for(const [t,col] of [[l,green],[m,gold]])s+='<circle data-mapa15="extreme" cx="'+X(t.x)+'" cy="'+Y(t.mid)+'" r="4" stroke="'+col+'" stroke-width="2" fill="#101b27"/>'
  }
  if(!compare)s+=ln(X(0),25,X(0),245,'#91a7ba',1.2,'3 4')
  function rail(c,e,x1,x2,color,w,d=''){
   const v=x=>Y(e==='mid'?(c.hi+c.lo)/2+c.slope*x:api.level(c,e,x))
   return ln(X(x1),v(x1),X(x2),v(x2),color,w,d)
  }
  if(displayChannel)for(const side of ['lo','hi']){

   const begin=Math.min(p.A.x,p.C.x)
   s+=rail(c,side,begin,last.x,clr,2.1)+rail(c,side,last.x,Math.min(R,g.x.at(-1)+1),clr,1.8,'5 3')
  }
  if(displayChannel)s+=rail(c,'mid',Math.min(p.A.x,p.C.x),Math.min(R,g.x.at(-1)+1),manual?'#489c90':'#a48452',1,'3 4')
  if(fund&&!edit){
   if(purchases)for(const t of fund.buys){
    if(t.x!=null&&t.value>=lo&&t.value<=hi)s+=levelLine('buy',Math.max(6,X(t.x)),Y(t.value),303,t.weight,.8)
   }
   if(average)for(let j=0;j<steps.length;j++){
    const t=steps[j],next=steps[j+1]
    if(!t.value||next&&next.x<=L)continue
    const end=next?X(next.x):303
    s+=levelLine('mean',Math.max(6,X(t.x)),Y(t.value),end,t.weight)
    if(next?.value&&next.value!==t.value)s+=joint(end,Y(t.value),Y(next.value))
   }

  }
  const coords=hh.map(t=>X(t.x)+','+Y(t.value)).join(' ')
  s+=`<polyline points="${coords}" stroke="#0f1822" stroke-width="4.3" fill="none"/><polyline points="${coords}" stroke="${ink}" stroke-width="2.35" fill="none" stroke-linejoin="round"/>`
  s+=`<circle cx="${X(last.x)}" cy="${Y(last.value)}" r="4" fill="${ink}" stroke="#0e1621"/>`
  if(fund&&!edit&&purchases)for(const t of fund.buys){
   if(!t.before&&t.x!=null&&t.x>=L)s+=marker(X(t.x),Y(t.value))
  }
  // Una curva continua por tramo de procedencia; no se inventan precios en huecos.
  const chunks=[]
  for(let j=1;j<recentCurve.length;j++){
   const prev=recentCurve[j-1],t=recentCurve[j]
   if(t.x-prev.x!==1)continue
   const source=prev.source===t.source?t.source:'mixto',group=chunks.at(-1)
   if(group&&group.source===source&&group.points.at(-1)===prev)group.points.push(t)
   else chunks.push({source,points:[prev,t]})
  }
  for(const g of chunks){
   const pts=g.points.map(t=>X(t.x)+','+Y(t.value)).join(' ')
   s+='<polyline data-m15-curve="segment" data-source="'+g.source+'" points="'+pts+'" stroke="'+gold+'" stroke-width="2.1" stroke-dasharray="" stroke-linecap="round" stroke-linejoin="round" fill="none"/>'
  }
  const inLine=new Set(chunks.flatMap(g=>g.points))
  for(const t of recentCurve){
   const picked=selected?.day===t.target
   if(picked)s+='<g data-history-connector="M15-curve">'+ln(X(t.x),Y(t.value),X(t.x),Y(t.actual),gold,1.1,'2 2')+'</g>'
   if(picked||!inLine.has(t))s+='<circle data-m15-curve="point" data-source="'+t.source+'" cx="'+X(t.x)+'" cy="'+Y(t.value)+'" r="'+(picked?3.6:2.1)+'" fill="#101b27" stroke="'+gold+'" stroke-width="1.5"><title>M15 · +5 sesiones desde VL '+date(t.cut)+' · '+t.source+' '+date(t.origin)+' · '+price(t.value)+' · Real '+price(t.actual)+'</title></circle>'
  }
  // El consenso es el punto medio en los ejes fecha/VL de cada pareja
  // de extremos de igual tipo y corte, sin completar una trayectoria inexistente.
  if(recentConsensus.length>1)s+='<polyline data-consensus="line" points="'+recentConsensus.map(t=>X(t.x)+','+Y(t.value)).join(' ')+'" stroke="'+gold+'" stroke-width="2.1" fill="none" stroke-linecap="round" stroke-linejoin="round"/>'
  for(const t of recentConsensus){
   const picked=selected&&Math.abs(selected.x-t.x)<=.5
   if(picked){s+='<g data-consensus="pair">'+ln(X(t.m15.x),Y(t.m15.value),X(t.giro.x),Y(t.giro.value),gold,1.1,'2 2')+'</g>'}
   if(picked||recentConsensus.length===1)s+='<circle data-consensus="point" cx="'+X(t.x)+'" cy="'+Y(t.value)+'" r="3" fill="#101b27" stroke="'+gold+'" stroke-width="1.5"><title>Consenso '+(t.kind==='max'?'máximo':'mínimo')+' · '+price(t.value)+' · corte '+date(t.cut)+'</title></circle>'
  }
  for(const t of recent){
   const x=X(t.x),y=Y(t.value),actualY=Y(t.actual),col=t.kind==='max'?gold:green,dash=t.source==='reconstruido'?'2 3':''
   const shape=t.model==='M15'?'M'+x+' '+(y-4)+'l4 4 -4 4 -4 -4Z':t.kind==='max'?'M'+x+' '+(y+4)+'l4 -8h-8Z':'M'+x+' '+(y-4)+'l4 8h-8Z'
   s+='<g data-history-model="'+t.model+'" data-history-source="'+t.source+'"><title>'+t.model+' '+(t.kind==='max'?'Máx.':'Mín.')+' '+date(t.target)+' · '+t.source+' · '+price(t.value)+' · VL real '+price(t.actual)+'</title>'+(selected?.day===t.target?'<g data-history-connector="'+t.model+'">'+ln(x,y,x,actualY,col,1,dash)+'</g>':'')+'<path data-history-kind="'+t.kind+'" d="'+shape+'" fill="#101b27" stroke="'+col+'" stroke-width="1.5" stroke-dasharray="'+dash+'"/></g>'
  }
  if(showRec&&fund&&map.target){
   const t=map.target
   if(overlay){const x=X(t.x),y=Y(t.value),shape=t.kind==='max'?'M'+x+' '+(y+5)+'l5 -10h-10Z':'M'+x+' '+(y-5)+'l5 10h-10Z';s+='<path data-giros="extreme" d="'+shape+'" fill="#111e2a" stroke="'+blue+'" stroke-width="1.8"><title>XP-REC / GIROS '+(t.kind==='max'?'Máx.':'Mín.')+' '+date(t.day)+' · '+price(t.value)+'</title></path>'}
   else s+='<circle data-giros="extreme" cx="'+X(t.x)+'" cy="'+Y(t.value)+'" r="4.3" stroke="'+blue+'" stroke-width="2.3" fill="#111e2a"/>'
  }else if(showRec&&!fund){
   for(const [t,col] of [[map.max,'#ffb294'],[map.min,'#81d6fa']]){
    s+=`<circle cx="${X(t.x)}" cy="${Y(t.value)}" r="4" stroke="${col}" stroke-width="2.3" fill="#111e2a"/>`
   }
  }
  s+='</g>'
  if(kalmark){
   const x=X(kalmark.x)
   s+='<g data-signal="kalman" aria-label="Kalman: envío '+date(kalmark.day)+'">'+ln(x,25,x,229,'#a7a5ef',.85)+tx(Math.max(45,Math.min(266,x)),240,(decision.title?.startsWith('Vista previa')?'Sim. K ':'Kalman ')+date(kalmark.day),'#d0cfff',9.4,'middle')+'</g>'
  }
  if(fund&&!edit){
   const lab=(t,label,offset,col)=>{
    const xx=Math.max(51,Math.min(266,X(t.x))),yy=Math.max(40,Math.min(224,Y(t.value)+offset))
    return ln(X(t.x),Y(t.value),xx,yy,col,.8)+'<rect x="'+(xx-43)+'" y="'+(yy-13)+'" width="86" height="27" rx="6" fill="#192838" stroke="'+col+'" stroke-width=".7"/>'+tx(xx,yy-2,label+' '+date(t.day),col,9.1,'middle')+tx(xx,yy+9,price(t.value),ink,10,'middle')
   }
   if(showRec&&map.target&&!overlay){const t=map.target;s+=lab(t,t.kind==='min'?'Mín.':'Máx.',t.kind==='min'?29:-29,blue)}
   if(projected.length&&!overlay){
    const lo=projected.reduce((a,b)=>a.mid<=b.mid?a:b),hi=projected.reduce((a,b)=>a.mid>=b.mid?a:b)
    s+=lab({...lo,value:lo.mid},'Mín.',29,green)
    if(hi!==lo)s+=lab({...hi,value:hi.mid},'Máx.',-29,gold)
   }
  }
  if(displayChannel)for(const k of (edit?['A','B','C'].filter(q=>q!==active).concat(active):['A','B','C'])){
   const q=p[k],x=X(q.x),y=Y(q.value),sel=edit&&active===k
   if(!edit&&q.x<L)continue
   if(!edit){s+=`<circle cx="${x}" cy="${y}" r="4.4" fill="#101b27" stroke="${clr}" stroke-width="2"/>`;continue}
   const d=(k==='C'?-1:1)*(p.edge==='hi'?1:-1)
   const by=Math.max(26,Math.min(239,y-20*d))
   s+=ln(x,y,x,by,clr,1.6)+`<circle cx="${x}" cy="${y}" r="${sel?6:4.5}" stroke="${clr}" stroke-width="2.2" fill="#10212a"/><circle cx="${x}" cy="${by}" r="10.6" fill="${sel?green:'#213549'}" stroke="${green}" stroke-width="1.5"/>`+tx(x,by+4,k,sel?'#0c1820':ink,12,'middle')
   frame[k]={x,y,by}
  }
  if(first)s+='<circle cx="'+X(first.x)+'" cy="'+Y(first.value)+'" r="8" fill="#101b27" stroke="'+green+'" stroke-width="3"/>'
  if(fund&&selected&&!edit){const d=selected.x;if(d>=L&&d<=R)s+=ln(X(d),25,X(d),245,'#91a7ba',1.1,'3 4')}
  plot.innerHTML=toneMarkup(s)
  plot.style.touchAction=edit?'none':'pan-y'
  id('title').textContent=edit?'Editar canal':compare?(consensusMode?'Real vs. consenso':'Real vs. M15 +5'):fund?'VL y previsiones':saved?'Mi canal':'Canal sugerido'
  id('close').textContent=(compare?hh.length+' cierres · hasta ':'Cierre ')+date(last.day)+(fund?'':'  ·  '+fmt(last.value)+' / '+base.source)
  if(fund){
   const change=100*(last.value/hh[0].value-1)
   id('quote').innerHTML='<div class="row" style="margin-bottom:10px"><strong>'+price(last.value)+'</strong><small>'+(change>0?'+':'')+fmt(change)+' % · periodo</small></div>'
   id('periods').hidden=true;id('near').hidden=!edit;id('far').hidden=!edit;id('rangeCycle').hidden=edit;id('pct').hidden=edit;id('rangeCycle').textContent=(compare?(consensusMode?'Consenso':'M15 +5'):({5:'5 D',22:'1 M',45:'2 M',126:'6 M',Infinity:'Todo'}[range]||'Todo'))+' ↻';id('rangeCycle').setAttribute('aria-label',compare?'Cambiar comparación':'Cambiar periodo')
   id('modes').hidden=edit;id('layerpanel').hidden=edit||!layersOpen
   id('channelbutton').hidden=edit
   id('modeRec').setAttribute('aria-pressed',String(showRec));id('modeMap').setAttribute('aria-pressed',String(showMap));id('modeLayers').setAttribute('aria-pressed',String(layersOpen));id('showChannel').setAttribute('aria-pressed',String(displayChannel))
   for(const [k,on] of [['week',range===5],['month',range===22],['pct',pct]])id(k).setAttribute('aria-pressed',String(on))
   id('all').hidden=true;id('all').setAttribute('aria-pressed',String(range===Infinity))
   id('filters').hidden=edit;id('basis').hidden=edit
   for(const [k,on] of [['average',average],['levels',levels],['purchases',purchases],['girosHistory',girosOn],['curveHistory',curveOn]])id(k).setAttribute('aria-pressed',String(on))
   id('average').disabled=!steps.some(t=>t.value);id('purchases').disabled=!fund.buys.length
   id('review').hidden=edit||!purchases||fund.pair.length<2
   id('basis').hidden=edit||(!id('review').hidden&&fund.count===2&&!levels&&fund.change!==undefined&&fund.pm===fund.pair[1].pm)
   if(!id('review').hidden&&id('review').dataset.average!==String(average)+String(darkTheme())){
    id('review').innerHTML=toneMarkup(review(fund,average)).replace(/<details([^>]*)>/g,'<div class="subsection32">').replace(/<summary>/g,'<div class="subhead32">').replace(/<\/summary>/g,'</div>').replace(/<\/details>/g,'</div>')
    id('review').dataset.average=String(average)+String(darkTheme())
   }
   const vals=hh.map(t=>t.value)
   id('basis').textContent=[average&&fund.pm?'PM '+price(fund.pm):'',purchases&&fund.count?'▲ '+fund.count+(fund.count===1?' compra':' compras'):'',''].filter(Boolean).join(' · ')
  }
  id('state').hidden=compare&&!displayChannel;id('state').textContent={above:'Sobre el techo',below:'Bajo el suelo',inside:'Dentro del canal'}[r.status]
  id('state').style.color=r.status==='inside'?green:red
  id('state').hidden=!!fund&&!displayChannel
  id('summary').innerHTML='<span>Pendiente <b style="color:'+clr+'">'+(c.slope>0?'+':'')+fmt(c.slope,3)+'</b></span><span>'+r.inside+' de '+r.total+' cierres dentro</span>'
  id('normal').hidden=edit;id('editor').hidden=!edit;id('reset').disabled=!saved
  if(fund){
   const bottom=api.level(c,'lo',last.x),top=api.level(c,'hi',last.x),middle=(bottom+top)/2
   const z=(last.value-bottom)/(top-bottom),pos=Math.max(0,Math.min(1,z))
   const trend=c.slope>0?'Canal alcista':c.slope<0?'Canal bajista':'Canal lateral'
   const loc=z>1?'Sobre el techo':z<0?'Bajo el suelo':z>=.75?'Cerca del techo':z<=.25?'Cerca del suelo':'Dentro del canal'
   const bound=(name,value)=>'<div><small>'+name+'</small><b>'+price(value)+'</b></div>'
   id('summary').className='channelCompact';id('summary').hidden=edit
   id('summary').innerHTML='<small>'+(manual?'MI CANAL':'CANAL AUTOMÁTICO')+' · '+date(last.day)+'</small><h3>'+trend+'</h3><div class="chPosition"><b>'+loc+'</b><strong>'+price(last.value)+'</strong></div><div class="chGauge" role="img" aria-label="'+loc+'"><em></em><i style="left:'+(pos*100)+'%"></i></div><div class="chBounds">'+bound('Suelo',bottom)+bound('Eje',middle)+bound('Techo',top)+'</div><div class="chFit"><small>Ajuste histórico · cierres dentro</small><strong>'+fmt(r.total?r.inside/r.total*100:0,1)+' %</strong><small>'+r.inside+' de '+r.total+' cierres</small></div>'
   id('learned').hidden=edit;id('live').hidden=true
   id('detailsTechnical').hidden=true
  }
  id('near').setAttribute('aria-pressed',String(range===45));id('far').setAttribute('aria-pressed',String(range===126))
  for(const k of ['A','B','C'])id(k).setAttribute('aria-pressed',String(k===active))
  id('coord').textContent=active+'  ·  '+date(p[active].day)+'  ·  '+price(p[active].value)
  id('undo').disabled=!undo.length;id('apply').disabled=!dirty
  id('how').textContent=p.edge==='hi'?'A/B · techo | C · suelo':'A/B · suelo | C · techo'
  id('pair').textContent=picking==='lo'?'Cancelar selección':'Unir dos mínimos'
  id('peaks').textContent=picking==='hi'?'Cancelar selección':'Unir dos máximos'
  id('pair').setAttribute('aria-pressed',String(picking==='lo'))
  id('peaks').setAttribute('aria-pressed',String(picking==='hi'))
  id('choose').hidden=id('steppers').hidden=!!picking
  id('apply').disabled=!!picking||!dirty
  if(picking){
   id('coord').textContent=first?'1 · '+date(first.day)+' · '+price(first.value):(picking==='lo'?'Elige el primer mínimo':'Elige el primer máximo')
   id('how').textContent=picking==='hi'?(first?'Segundo máximo':'Selecciona dos máximos'):first?'Segundo mínimo':'Selecciona dos mínimos'
  }
  id('msg').textContent=conflict?'El historial cambió en otra ventana. Vuelve a abrir la gráfica antes de guardar.':storage?msg:'No se pudo guardar en este dispositivo. El ajuste es temporal y queda fuera de la comparación.'
  if(fund)id('msg').hidden=!edit&&!layersOpen&&!conflict&&storage
  const pending=log.filter(a=>a.type==='manual'&&!a.seen&&a.latest===last.day&&a.day<=day).at(-1)?.example
  id('learned').textContent=fund?'Aprendizaje: '+base.used+' ejemplos · '+(scores.some(a=>a.trained)?scores.filter(a=>a.trained).length+' evaluaciones':'Validación pendiente'):(fund&&saved&&storage?'Tu canal se evalúa en paralelo. ':'')+'C18 · '+base.used+' ejemplos previos en este dispositivo. '+(pending?'Corrección lista para el próximo cierre. ':'' )+(base.changed?'Propuesta personalizada.':'')
  id('learn').disabled=seen||!storage
  if(seen||!storage)id('learn').checked=false
  id('training').textContent=seen?'Ajuste sin aprendizaje · Mapa consultado':''
  id('live').innerHTML='<div class="row" style="margin:0 0 11px"><small>Canal a +15 sesiones</small><b>'+fmt(r.bounds.at(-1).lo,fund?3:2)+' – '+price(r.bounds.at(-1).hi)+'</b></div>'
  id('toggle').hidden=edit||!!fund;id('comparison').hidden=!showRec;id('blind').hidden=show||edit
  id('toggle').textContent=show?'Ocultar mapa':'Contrastar con el mapa'
  id('blind').textContent=seen?'Mapa ya consultado en este cierre.':'Corrige antes de revelar para entrenar C18.'
  id('values').innerHTML=''
  id('pivot').innerHTML=''
  if(fund){
   const t=map.target
   const ready=!!host.XpNomina?.data15&&g.fullHistory?.length>=61
   id('modeMap').disabled=!ready;id('modeRec').disabled=!(map.points.length||t);id('toggle').hidden=true
   if(!ready&&!map.points.length&&!t)id('blind').textContent='Sin mapa ni aviso de giro vigentes para este cierre.'
   const extra=id('planMap')
   extra.hidden=!(showMap||analysisOpen&&analysisTab==='mapa')||!m15
   const ms=id('mapSummary');ms.hidden=true
   if((showMap||analysisOpen&&analysisTab==='mapa')&&m15){
    const e=m15.effective,d=m15.result?.detail,v=projected.find(z=>z.day===e.vl),lo=projected.reduce((a,b)=>!a||b.mid<a.mid?b:a,null),hi=projected.reduce((a,b)=>!a||b.mid>a.mid?b:a,null)
    ms.innerHTML='<small style="color:#ffc572">MAPA 15 · SIMULACIÓN</small><div class="row"><b>'+date(e.send)+' → '+date(e.vl)+'</b><b>'+ (v?price(v.mid):'—')+'</b></div><small>Envío simulado · VL estimado</small>'+(d?'<div class="row"><small>'+fmt(d.prob*100,1)+' % escenarios más bajos</small><small>'+fmt(d.gain*100,2)+' % ahorro medio</small></div>':'')+(lo&&hi?'<small>Mín. mediana '+date(lo.day)+' · '+price(lo.mid)+' | Máx. '+date(hi.day)+' · '+price(hi.mid)+'</small>':'')
    if(extra.dataset.cut!==m15.m.cut){extra.dataset.cut=m15.m.cut;extra.innerHTML=host.XpMapa15View.compact(m15)}
   }else if(projection==='map'&&!edit)ms.textContent='Mapa 15 no disponible para los cierres y calendario actuales.'
   id('comparison').hidden=!showRec||(!map.points.length&&!t)
   if(showRec){
    let inside=0,total=0
    for(const z of map.points){
     total+=z.weight
     if(z.value>=api.level(c,'lo',z.x)&&z.value<=api.level(c,'hi',z.x))inside+=z.weight
    }
    id('pivot').textContent=total?fmt(inside/total*100,1)+' % del peso visible dentro del canal.':'Sin celdas archivadas para este aviso.'
    if(t){
     const isMax=t.kind==='max',gap=t.value-api.level(c,isMax?'hi':'lo',t.x)
     id('values').innerHTML='<div class="stat" style="grid-column:1/-1"><small>'+(isMax?'Máximo':'Mínimo')+' estimado · '+date(t.day)+'</small><div><b>'+price(t.value)+'</b></div><em>'+(gap>=0?'+':'')+price(gap)+' frente al '+(isMax?'techo':'suelo')+'</em></div>'
    }else id('values').textContent='Sin aviso activo.'
   }
  }else if(show){
   const a=api.compare(r,map)
   id('values').innerHTML=[['max','Máximo','#ffb294',a.high,'techo'],['min','Mínimo','#81d6fa',a.low,'suelo']].map(([k,title,color,gap,band])=>{
    const t=map[k]
    return '<div class="stat"><div class="row"><small style="color:'+color+'">'+title+'</small><small>'+date(t.day)+'</small></div><b>'+fmt(t.value)+'</b><em>'+(gap>=0?'+':'')+fmt(gap)+' frente al '+band+'</em></div>'
   }).join('')
   id('pivot').innerHTML='<b>'+fmt(a.overlap*100,1)+' % del mapa dentro del canal</b><br><small data-xp-copy="exp" style="display:none!important">Coincidencia orientativa. Los cierres posteriores dirán si acertó cada modelo.</small>'
  }
  if(showRec&&(!fund||map.target?.kind==='min'))host.XPEnvios?.enGrafica(id('values'),fund?.isin,fund?map.target.day:map.min.day)
  const eligible=scores.filter(a=>a.trained)
  const f=(t,k)=>fmt(t.reduce((sum,z)=>sum+z[k],0)/t.length,2)+' %'
  const fits=imitation()
  const im=fits.length?'<p>Distancia media a tu trazado en '+fits.length+' correcciones con ejemplos previos<br>Base '+f(fits,'plain')+' · Aprendido '+f(fits,'auto')+'</p>':'<p>Aún no hay correcciones posteriores para medir la distancia entre tu dibujo y la propuesta aprendida.</p>'
  id('results').innerHTML=im+'<p>'+scores.length+' cortes evaluables · '+eligible.length+' con ejemplos anteriores.</p>'+(eligible.length?'<p>Error medio al precio observado en esos cortes<br>Canal base '+f(eligible,'plain')+' · Aprendido '+f(eligible,'auto')+(fund?'':' · Media del mapa '+f(eligible,'map'))+'</p>':fund?'<p>La comparación de ejes requiere que venza el plazo y se conozcan al menos diez cierres posteriores.</p>':'<p data-xp-copy="exp" style="display:none!important">Se comparan el eje base, el aprendido y la media del mapa al vencer cada plazo con al menos diez cierres. Se evalúa la primera emisión de cada fecha.</p>')
  const human=scores.filter(t=>Number.isFinite(t.manual))
  if(human.length)id('results').innerHTML+='<p>En '+human.length+' cortes corregidos antes de revelar el mapa, error medio frente al precio<br>Tu eje '+f(human,'manual')+' · Automático '+f(human,'auto')+(fund?'':' · Mapa '+f(human,'map'))+'</p>'
  if(fund){
   const ins=id('inspector');ins.hidden=edit||!selected
   if(selected&&!edit){
    const a=hh.find(t=>t.day===selected.day),q=projected.find(t=>t.day===selected.day),b=r.bounds.find(t=>t.day===selected.day),target=showRec&&map.target?.day===selected.day?map.target:null
    ins.innerHTML='<div class="row"><b>'+date(selected.day)+'</b><small>'+ (a?'VL '+price(a.value):overlay&&(q||target)?'Previsiones':q?'Mediana '+price(q.mid):target?(target.kind==='min'?'Mín. ':'Máx. ')+price(target.value):'Sin VL confirmado')+'</small></div>'+(b&&displayChannel?'<small>Suelo '+fmt(b.lo,3)+' · Eje '+fmt((b.lo+b.hi)/2,3)+' · Techo '+fmt(b.hi,3)+' €</small>':'')
    if(overlay&&q)ins.innerHTML+='<div class="row"><small>Mapa 15 · mediana</small><b>'+price(q.mid)+'</b></div>'
    if(overlay&&target)ins.innerHTML+='<div class="row"><small>XP-REC · '+(target.kind==='min'?'Mín.':'Máx.')+'</small><b>'+price(target.value)+'</b></div>'
    for(const t of recentConsensus.filter(t=>Math.abs(t.x-selected.x)<=.5))ins.innerHTML+='<div class="row"><small>Consenso teórico '+(t.kind==='max'?'máximo':'mínimo')+'</small><b>'+price(t.value)+'</b></div><small>Corte '+date(t.cut)+' · '+t.source+'<br>M15 '+date(t.m15.target)+' · '+price(t.m15.value)+'<br>GIROS '+date(t.giro.target)+' · '+price(t.giro.value)+'</small>'
    for(const t of recentCurve.filter(t=>t.target===selected.day))ins.innerHTML+='<div class="row"><small>M15 · +5 desde VL '+date(t.cut)+' · '+t.source+' '+date(t.origin)+'</small><b>'+price(t.value)+'</b></div><small>Real '+price(t.actual)+' · Error '+fmt((t.value/t.actual-1)*100,2)+' %</small>'
    for(const t of recent.filter(t=>t.target===selected.day))ins.innerHTML+='<div class="row"><small>'+t.model+' '+(t.kind==='max'?'Máx.':'Mín.')+' · '+t.source+' '+date(t.origin)+'</small><b>'+price(t.value)+'</b></div><small>Real '+price(t.actual)+' · Error '+fmt((t.value/t.actual-1)*100,2)+' %</small>'
   }
  }
  if(fund){
   id('cardAnalysis').dataset.analysis=String(analysisOpen&&!edit)
   id('analysisToolbar').hidden=edit;id('analysisNav').textContent=analysisOpen?'Volver a la gráfica':'Análisis';id('extraAnalysis').hidden=!analysisOpen||edit;id('extraAnalysis').dataset.tab=analysisTab
   for(const [k,v] of [['tabSenales','senales'],['tabCanal','canal'],['tabMapa','mapa'],['tabCiclos','ciclos'],['tabHistorial','historial']])id(k).setAttribute('aria-pressed',String(analysisTab===v))
   const source=host.XPEnvios?.decisionFondo?.(fund.isin),sig=source?.signals
   const content=id('signalRows');content.replaceChildren()
   if(source){const a=document.createElement('div');a.className='subhead32';a.textContent=source.title+' · '+source.state;content.append(a)}
   const grid=document.createElement('div');grid.className='signals32';for(const [label,v] of [['Kalman',sig?.kalman],['E5',sig?.e5]])if(v){const c=document.createElement('div'),name=document.createElement('small'),value=document.createElement('strong'),exec=document.createElement('small');name.textContent=label+' · envío';value.textContent=date(v.send);exec.textContent='Ejecución '+date(v.vl);c.append(name,value,exec);grid.append(c)}
   if(sig?.kalman||sig?.e5)content.append(grid);else {const a=document.createElement('small');a.textContent='Sin señales disponibles.';content.append(a)}
  }
  if(!drag)id('detail').innerHTML='<table><tr><th>Fecha</th><th>Suelo</th><th>Eje</th><th>Techo</th></tr>'+r.bounds.map(t=>'<tr><td>'+date(t.day)+'</td><td>'+fmt(t.lo,fund?3:2)+'</td><td>'+fmt((t.lo+t.hi)/2,fund?3:2)+'</td><td>'+fmt(t.hi,fund?3:2)+'</td></tr>').join('')+'</table>'
 }
 function save(mode){
  const item=api.correction(day,h,base,p,mode==='manual',id('learn').checked&&storage&&!seen,seen)
  item.bounds=copy(model.bounds)
  if(!append(item))return false
  map15Cache=null;id('planMap').dataset.cut='';msg=mode==='manual'?(item.example?'Canal guardado.':'Canal guardado sin entrenar.'):'Automático activo. El aprendizaje anterior se conserva.'
  root.dispatchEvent(new CustomEvent('xpchannelchange',{bubbles:true,composed:true,detail:{...copy(item),isin:fund?.isin}}))
  return true
 }
 function open(flag){
  stopPair()
  if(flag&&(range===Infinity||range<=22))range=126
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
 click('edit',()=>{if(fund)hideLayers();open(true)});click('cancel',()=>open(false))
 click('apply',()=>{if(!dirty)return;if(save('manual')){saved=copy(p);edit=false;dirty=false}redraw()})
 click('reset',()=>{
  if(fund)hideLayers();const old=saved
  saved=null;open(false)
  if(!save('auto')){saved=old;p=copy(saved||base.p)}
  redraw()
 })
 for(const k of ['A','B','C'])click(k,()=>{active=k;msg='';redraw()})
 if(fund){
  function toggleProjection(kind){
   const comparing=curveOn
   leaveCompare()
   let rec=!comparing&&visible&&(projection==='rec'||projection==='both'),m15=!comparing&&visible&&(projection==='map'||projection==='both')
   if(kind==='rec')rec=!rec
   else if(m15)m15=false
   else m15=!!analysis15()
   projection=rec&&m15?'both':rec?'rec':m15?'map':'none'
   visible=rec||m15;selected=null
   if(visible)root.disclose();else redraw()
  }
  click('modeRec',()=>toggleProjection('rec'))
  click('modeMap',()=>toggleProjection('map'))
  click('modeLayers',()=>{if(layersOpen){hideLayers();redraw();return}layersOpen=true;redraw();const dlg=id('layerpanel');if(typeof dlg.showModal==='function'&&!dlg.open)dlg.showModal()})
  click('doneLayers',()=>{hideLayers();redraw()})
  click('closeLayers',()=>{hideLayers();redraw()})
  id('layerpanel').oncancel=e=>{e.preventDefault();hideLayers();redraw()}
  id('layerpanel').onclick=e=>{if(e.target===id('layerpanel')&&typeof e.clientX==='number'){const b=id('layerpanel').getBoundingClientRect();if(e.clientX<b.left||e.clientX>b.right||e.clientY<b.top||e.clientY>b.bottom){hideLayers();redraw()}}}
  click('rangeCycle',()=>{if(curveOn){comparisonKind=comparisonKind==='consensus'?'median':'consensus';selected=null;redraw();return}const ranges=[5,22,45,126,Infinity];range=ranges[(ranges.indexOf(range)+1)%ranges.length];selected=null;redraw()})
  click('showChannel',()=>{channelOn=!channelOn;redraw()})
  click('historybutton',()=>{hideLayers();analysisOpen=true;analysisTab='historial';redraw()})
  click('analysisNav',()=>{analysisOpen=!analysisOpen;if(analysisOpen&&!seen){visible=true;root.disclose()}else redraw()})
  for(const [k,v] of [['tabSenales','senales'],['tabCanal','canal'],['tabMapa','mapa'],['tabCiclos','ciclos'],['tabHistorial','historial']])click(k,()=>{analysisTab=v;if(v==='mapa'&&!visible){visible=true;root.disclose()}else redraw()})
  click('week',()=>{range=5;redraw()})
  click('month',()=>{range=22;redraw()})
  click('pct',()=>{pct=!pct;redraw()})
  click('all',()=>{range=Infinity;redraw()})
  click('average',()=>{average=!average;redraw()})
  click('purchases',()=>{purchases=!purchases;redraw()})
  click('levels',()=>{levels=!levels;redraw()});click('girosHistory',()=>{girosOn=!girosOn;redraw()})
  click('curveHistory',()=>{if(curveOn)leaveCompare();else{beforeCompare={channelOn,purchases,average,levels,girosOn};curveOn=true;comparisonKind='consensus';channelOn=purchases=average=levels=girosOn=false;selected=null}hideLayers();redraw()})

 }
 click('near',()=>{range=45;redraw()});click('far',()=>{range=126;redraw()})
 function leaveCompare(){if(curveOn&&beforeCompare){({channelOn,purchases,average,levels,girosOn}=beforeCompare);beforeCompare=null}curveOn=false;selected=null}
 function hideLayers(){layersOpen=false;const dlg=id('layerpanel');if(dlg?.open&&typeof dlg.close==='function')dlg.close();if(dlg)dlg.hidden=true}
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
  id('snap').checked=false;change(p[active],p[active].value+d*(fund ? .001 : Math.max(.01,Math.round(last.value*.04)/100)),true)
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
  if(!edit&&fund&&e.button===0){const q=pos(e),baseDays=g.forecastDays.map((day,x)=>({day,x})),mapDays=(projection==='map'||projection==='both')&&visible?(analysis15()?.m?.q||[]).map(t=>({x:dateX(t.day),day:t.day})).filter(t=>t.x!=null):[],future=[...new Map([...baseDays,...mapDays].map(t=>[t.day,t])).values()];const choices=[...frame.hh,...(curveOn?[]:future)];const near=choices.reduce((a,b)=>Math.abs(frame.X(a.x)-q.x)<=Math.abs(frame.X(b.x)-q.x)?a:b);selected=selected?.day===near.day?null:near;redraw();return}
  if(!edit||drag||e.button!==0)return
  e.preventDefault();const q=pos(e)
  if(picking){pickPair(q);return}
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
 if(fund){
  const onSeen=e=>{
   if(!root.isConnected){host.removeEventListener('xp15seen',onSeen);return}
   if(e.detail?.isin===fund.isin&&e.detail.latest===last.day&&!seen){
    const value=localStorage.getItem(key)
    const updated=JSON.parse(value||'[]')
    if(updated.length===log.length+1&&JSON.stringify(updated.slice(0,-1))===JSON.stringify(log)&&
      updated.at(-1)?.type==='seen'&&updated.at(-1).latest===last.day){log=updated;raw=value}
    seen=true;redraw()
   }
  }
  host.addEventListener('xp15seen',onSeen)
 }
 const color=host.matchMedia?.('(prefers-color-scheme: dark)');if(color?.addEventListener){const changeTheme=()=>{if(!root.isConnected){color.removeEventListener('change',changeTheme);return}redraw()};color.addEventListener('change',changeTheme)}
 root.isEditing=()=>edit
 root.getProjection=()=>copy({day,mode:saved?'manual':'auto',forecast:saved?calc(saved):automatic,baseline:calc(base.plain),used:base.used,map:visible?map:null})
 redraw()
 if(fund)try{host.XpCiclos107?.render(el,g,true)}catch(err){console.warn('XP-CICLOS no disponible',err)}
 node.append(root);if(fund)host.XPEnvios?.enDecision?.(id('decisionBrain'),fund.isin,()=>{if(!edit)redraw()});return root
}
host.XpC18View={mount}
})(window)
