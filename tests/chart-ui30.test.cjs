const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path')
const read=f=>fs.readFileSync(path.join(__dirname,'..',f),'utf8')
class E{
 constructor(){this.refs={};this.style={};this.dataset={};this.children=[];this.hidden=false;this.checked=false;this.textContent=''}
 set innerHTML(v){this.html=v;if(v.includes('id="plot"'))for(const m of v.matchAll(/id="([a-zA-Z0-9]+)"/g))this.refs[m[1]]=new E()}
 get innerHTML(){return this.html||''}getElementById(k){return this.refs[k]}attachShadow(){return this.shadowRoot=new E()}
 append(...v){this.children.push(...v)}replaceChildren(...v){this.children=v}setAttribute(k,v){this[k]=v}dispatchEvent(){}getScreenCTM(){return{inverse:()=>({})}}setPointerCapture(){}
}
function setup(){
 const memory={},document={createElement:()=>new E()},localStorage={getItem:k=>memory[k]??null,setItem:(k,v)=>memory[k]=v}
 const ctx={document,localStorage,console,Intl,Date,JSON,CustomEvent,addEventListener(){},removeEventListener(){},DOMPoint:class{constructor(x,y){this.x=x;this.y=y}matrixTransform(){return this}}}
 ctx.window=ctx;vm.createContext(ctx)
 for(const f of ['calendario-orden.js','xp-channel-visual.js','xp-entry-geometry.js','xp-entry-c18.js','xp-coordinador15.js','xp-mapa15-view.js','xp-nomina.js','xp-entry-c18-view.js']){
  // xp-nomina's UI timer and DOM listeners are irrelevant; actual analyze is used explicitly.
  if(f==='xp-nomina.js')continue; vm.runInContext(read(f),ctx,{filename:f})
 }
 let rows=[];for(let t=Date.parse('2026-06-01');rows.length<126;t+=864e5){let d=new Date(t).toISOString().slice(0,10);if(ctx.XpOrdenX11.sesion(d))rows.push([d,12+rows.length*.002+Math.sin(rows.length/5)*.24])}
 const last=rows.at(-1)[0],next=d=>{let t=Date.parse(d);do{t+=864e5}while(!ctx.XpOrdenX11.sesion(new Date(t).toISOString().slice(0,10)));return new Date(t).toISOString().slice(0,10)}
 const days=[];for(let j=0;j<20;j++)days.push(next(days.at(-1)||last))
 const d=days[0],isin=ctx.XpCoord15.ids[0],v=rows.map(t=>t[1]),issue={vl:last,em:d,on:true,T:days[3],z:-1,P:12.0}
 const g=ctx.XpC18.fundGeometry(rows.map(t=>t[0]),{v,today:d,executions:[],costHistory:[],signs:[issue]},isin,next,ctx.XpOrdenX11.sesion,issue,[[days[3],12.0,1],[days[4],12.1,.4]])
 const a15=ctx.XpCoord15.analyze({i:0,rows,days:days.slice(0,16),limit:days[15],t:2,nav:(i,send)=>next(next(send)),open:(_,d)=>ctx.XpOrdenX11.sesion(d),asOf:Date.now()})
 a.ok(a15?.m?.q?.length===15)
 ctx.XpNomina={data15:()=>a15};let calls=0;ctx.XPEnvios={enGrafica(){},decisionFondo:()=>ctx.signal31,enDecision:(dest,i)=>{a.equal(i,isin);dest.textContent='Plan oficial de prueba';dest.hidden=false;calls++}}
 const n=new E(),r=ctx.XpC18View.mount(n,g,last,'fund.'+isin).shadowRoot.refs
 return{r,g,a15,memory,calls,ctx}
}
test('UI30 · una sola gráfica, vista experimental separada y editor C18 conservado',()=>{
 const {r,g,a15,memory,calls}=setup();a.equal(calls,1);a.equal(r.decisionBrain.textContent,'Plan oficial de prueba')
 a.equal(r.plot.innerHTML.includes('data-giros="cell"'),false)
 a.equal(r.plot.innerHTML.includes('data-mapa15="cell"'),false)
 a.equal(r.layerpanel.hidden,true)
 r.modeMap.onclick();a.equal(r.plot.innerHTML.includes('data-mapa15="median"'),true)
 a.equal(r.plot.innerHTML.includes('data-giros="cell"'),false);a.equal(r.planMap.innerHTML.includes('class="heat15"'),false)
 a.ok(r.mapSummary.innerHTML.includes('SIMULACIÓN'))
 a.ok(r.mapSummary.innerHTML.includes(a15.effective.send.slice(8)+'/'+a15.effective.send.slice(5,7)))
 const log=JSON.parse(memory['xp.c18.v1.fund.'+g.fund.isin]);a.equal(log.filter(t=>t.type==='seen').length,1)
 r.modeRec.onclick();a.equal(r.plot.innerHTML.includes('data-mapa15="median"'),true);a.ok(r.plot.innerHTML.includes('data-giros="cell"'));r.modeMap.onclick();a.equal(r.plot.innerHTML.includes('data-mapa15="median"'),false)
 r.modeLayers.onclick();a.equal(r.layerpanel.hidden,false);r.showChannel.onclick();a.equal(r.showChannel['aria-pressed'],'true')
 r.edit.onclick();a.equal(r.editor.hidden,false);a.equal(r.modes.hidden,true);r.cancel.onclick();a.equal(r.editor.hidden,true);a.equal(r.modes.hidden,false)
 a.equal(JSON.parse(memory['xp.c18.v1.fund.'+g.fund.isin]).filter(t=>t.type==='seen').length,1)
})
test('UI30 · resumen de decisión nunca convierte un ensayo en orden ni ofrece duplicados',()=>{
 const s=read('xp-envios.js'),start=s.indexOf('function decisionFondo('),end=s.indexOf('function enDecision(',start)
 const ctx={fondos:[{isin:'world'}],context:{kind:'observe'},plan115:null,clock:{fecha:'2026-12-30',min:420},valida:d=>/^\d{4}-\d\d-\d\d$/.test(d||''),ddmm:d=>d.slice(8)+'/'+d.slice(5,7)}
 vm.createContext(ctx);vm.runInContext(s.slice(start,end)+';this.get=decisionFondo',ctx)
 a.equal(ctx.get('world').state,'Sin aportación pendiente')
 const row={i:0,fecha:'2027-01-05',state:'future',target:'2027-01-08',price:'2027-01-07',corte:540,origin:'Kalman'}
 ctx.plan115={rows:[row],preview:true};ctx.context={kind:'preview',amounts:[100]}
 a.equal(ctx.get('world').state,'Simulación de envío');a.match(ctx.get('world').title,/Vista previa/)
 ctx.context={kind:'pending',amounts:[100]};ctx.plan115.preview=false
 a.equal(ctx.get('world').state,'Esperar hasta 05/01');a.equal(ctx.get('world').price,row.price)
 ctx.context.sent=[0];a.equal(ctx.get('world').state,'Orden registrada')
 ctx.context.blocked=true;a.equal(ctx.get('world').state,'Revisar órdenes pendientes')
 ctx.context={kind:'pending',amounts:[100]};ctx.clock={fecha:'2027-01-05',min:541};a.equal(ctx.get('world').state,'Corte pasado · revisar')
})

test('UI30a · fechas de respaldo no se muestran como señales oficiales de Brain',()=>{
 const s=read('xp-envios.js'),start=s.indexOf('function decisionFondo('),end=s.indexOf('function enDecision(',start)
 const ctx={fondos:[{isin:'world'}],context:{kind:'pending',amounts:[100]},plan115:null,clock:{fecha:'2026-12-30',min:420},valida:d=>/^\d{4}-\d\d-\d\d$/.test(d||''),ddmm:d=>d.slice(8)+'/'+d.slice(5,7)}
 vm.createContext(ctx);vm.runInContext(s.slice(start,end)+';this.get=decisionFondo',ctx)
 const row={i:0,fecha:'2026-12-30',state:'today',target:'2027-01-05',price:'2027-01-04',corte:540,origin:'Nómina'}
 ctx.plan115={incomplete:true,rows:[row],message:'Faltan cierres o calendario. Se muestra la primera fecha disponible, sin señal de espera.'}
 a.equal(ctx.get('world').title,'Plan provisional · arquitectura')
 a.equal(ctx.get('world').state,'Fecha provisional · hoy')
 a.equal(ctx.get('world').send,row.fecha);a.equal(ctx.get('world').price,row.price)
 row.fecha='2027-01-05';row.state='future';a.equal(ctx.get('world').state,'Fecha provisional · 05/01')
 ctx.plan115.waiting=true;a.equal(ctx.get('world').state,'Calculando señal…');ctx.plan115.waiting=false
 ctx.context.sent=[0];a.equal(ctx.get('world').state,'Orden registrada')
 ctx.context.blocked=true;a.equal(ctx.get('world').state,'Revisar órdenes pendientes')
 ctx.context={kind:'preview',amounts:[100]};a.equal(ctx.get('world').state,'Simulación de envío');a.match(ctx.get('world').title,/Vista previa/)
 ctx.context.kind='pending';ctx.plan115.incomplete=false;a.equal(ctx.get('world').state,'Esperar hasta 05/01')
})

test('UI31 · Kalman aparece como fecha de envío real sin inventar VL; detalles plegados',()=>{
 const {r,g,ctx}=setup(),send=g.forecastDays[4]
 ctx.signal31={title:'XP-BRAIN · plan oficial',signals:{kalman:{send,vl:g.forecastDays[7]}}}
 a.equal(r.plot.innerHTML.includes('data-signal="kalman"'),false)
 r.modeRec.onclick()
 a.ok(r.plot.innerHTML.includes('data-signal="kalman"'));a.ok(r.plot.innerHTML.includes('Kalman '+send.slice(8)+'/'+send.slice(5,7)))
 a.equal(r.periods.hidden,true)
 r.modeMap.onclick();a.ok(r.plot.innerHTML.includes('data-signal="kalman"'));a.equal(r.mapSummary.hidden,true)
 ctx.signal31={title:'Vista previa · arquitectura',signals:{kalman:{send,vl:g.forecastDays[7]}}}
 r.modeRec.onclick();a.ok(r.plot.innerHTML.includes('Sim. K '))
 ctx.signal31={title:'Plan provisional · arquitectura'}
 r.modeMap.onclick();a.equal(r.plot.innerHTML.includes('data-signal="kalman"'),false)
})

test('UI31b · tema claro, Kalman continuo y navegación separada sin desplegables',()=>{
 const {r,g,ctx}=setup(),send=g.forecastDays[4];ctx.signal31={title:'XP-BRAIN · plan oficial',state:'Enviar hoy',signals:{kalman:{send,vl:g.forecastDays[7]}}};
 a.equal(r.extraAnalysis.hidden,true);a.equal(r.cardAnalysis.dataset.analysis,'false');r.modeMap.onclick();
 const k=r.plot.innerHTML.match(/<g data-signal="kalman"[\s\S]*?<\/g>/)[0];a.match(k,/stroke="#8c81b0" stroke-width="0.85" stroke-dasharray=""/);a.match(r.plot.innerHTML,/stroke="#202b33"/);
 r.analysisNav.onclick();a.equal(r.cardAnalysis.dataset.analysis,'true');a.equal(r.extraAnalysis.hidden,false);a.equal(r.extraAnalysis.dataset.tab,'senales');r.tabCanal.onclick();a.equal(r.extraAnalysis.dataset.tab,'canal');r.tabMapa.onclick();a.equal(r.extraAnalysis.dataset.tab,'mapa');r.tabHistorial.onclick();a.equal(r.extraAnalysis.dataset.tab,'historial');r.analysisNav.onclick();a.equal(r.extraAnalysis.hidden,true);a.equal(r.cardAnalysis.dataset.analysis,'false');
 r.modeLayers.onclick();r.historybutton.onclick();a.equal(r.extraAnalysis.dataset.tab,'historial');a.equal(r.extraAnalysis.hidden,false);
 ctx.matchMedia=()=>({matches:true});r.analysisNav.onclick();a.match(r.plot.innerHTML,/stroke="#f2f6fa"/);a.match(r.plot.innerHTML,/stroke="#a7a5ef"/);
})

test('UI31b · la decisión mantiene fechas y estados en una sola tarjeta sin desplegables',()=>{
 const s=read('xp-envios.js'),start=s.indexOf('function enDecision('),end=s.indexOf('Object.assign(api,{refresh,reset,enGrafica',start)
 let q={title:'XP-BRAIN · plan oficial',state:'Enviar hoy',send:'2026-12-30',cut:540,price:'2027-01-04',target:'2027-01-05',origin:'XP-BRAIN · ajuste de Kalman',signals:{kalman:{send:'2027-01-06',vl:'2027-01-11'}}}
 const ctx={document:{createElement:t=>Object.assign(new E(),{tag:t})},enlaces:new Map(),decisionFondo:()=>q,valida:d=>/^\d{4}-\d\d-\d\d$/.test(d||''),ddmm:d=>d.slice(8)+'/'+d.slice(5,7),hora:n=>String(Math.floor(n/60)).padStart(2,'0')+':00'};vm.createContext(ctx);vm.runInContext(s.slice(start,end)+';this.render=enDecision',ctx)
 const dest=new E();ctx.render(dest,'world');a.equal(dest.children[1].textContent,'Enviar hoy');a.deepEqual(dest.children[2].children.map(c=>c.children.map(x=>x.textContent)),[['Hora límite','09:00'],['VL estimado','04/01'],['Ejecución','05/01']]);a.equal(dest.children[3].textContent,'ajuste de Kalman');a.ok(!dest.children.some(c=>c.tag==='details'))
 q={title:'Plan provisional · arquitectura',state:'Fecha provisional · hoy',send:'2026-12-30',cut:540,price:'2027-01-04',target:'2027-01-05',note:'Faltan datos'};ctx.enlaces.get(dest)();a.equal(dest.children[1].textContent,'Fecha provisional · hoy');a.equal(dest.children.at(-1).textContent,'Faltan datos');q={title:'XP-BRAIN · plan oficial',state:'Orden registrada'};ctx.enlaces.get(dest)();a.equal(dest.children.length,2);a.equal(dest.children[1].textContent,'Orden registrada')
})

test('UI32 · periodo único cíclico y capas en modal sin alterar Brain',()=>{
 const {r}=setup()
 r.layerpanel.showModal=()=>{r.layerpanel.open=true}
 r.layerpanel.close=()=>{r.layerpanel.open=false}
 const plan=r.decisionBrain.textContent
 a.equal(r.rangeCycle.textContent,'1 M ↻')
 for(const label of ['2 M ↻','6 M ↻','Todo ↻','5 D ↻','1 M ↻']){
  r.rangeCycle.onclick();a.equal(r.rangeCycle.textContent,label)
  for(const k of ['near','far','all','periods'])a.equal(r[k].hidden,true)
 }
 r.modeLayers.onclick();a.equal(r.layerpanel.hidden,false);a.equal(r.layerpanel.open,true);a.equal(r.periods.hidden,true)
 r.levels.onclick();a.equal(r.levels['aria-pressed'],'true')
 r.doneLayers.onclick();a.equal(r.layerpanel.hidden,true);a.equal(r.layerpanel.open,false)
 r.modeLayers.onclick();a.equal(r.levels['aria-pressed'],'true');r.layerpanel.oncancel({preventDefault(){}})
 a.equal(r.layerpanel.hidden,true);a.equal(r.decisionBrain.textContent,plan)
 r.modeLayers.onclick();r.historybutton.onclick();a.equal(r.layerpanel.hidden,true);a.equal(r.extraAnalysis.dataset.tab,'historial')
})

test('UI33 · hoja inferior compacta, gráfico sin oscurecer y controles conservados',()=>{
 const {r}=setup()
 const src=read('xp-entry-c18-view.js')
 a.match(src,/\.fund30 #layerpanel\{position:fixed;inset:auto 0 0/)
 a.match(src,/#layerpanel::backdrop\{background:transparent\}/)
 a.match(src,/#quickLayers\{display:grid;grid-template-columns:repeat\(4/)
 r.layerpanel.showModal=()=>{r.layerpanel.open=true};r.layerpanel.close=()=>{r.layerpanel.open=false}
 r.modeLayers.onclick();a.equal(r.layerpanel.open,true);a.equal(r.periods.hidden,true)
 r.showChannel.onclick();r.levels.onclick();a.equal(r.showChannel['aria-pressed'],'true')
 r.doneLayers.onclick();a.equal(r.layerpanel.open,false);a.equal(r.levels['aria-pressed'],'true')
})

test('UI33 · resumen Mapa 15 muestra el resultado económico real, sin tablas ni órdenes',()=>{
 const {ctx}=setup()
 const first={send:'2026-12-30',vl:'2026-12-31'},alternative={send:'2027-01-05',vl:'2027-01-06'}
 const x={m:{q:[{day:first.vl,mid:443.2418},{day:alternative.vl,mid:442.5809}]},result:{first,wait:false,reason:'weak',detail:{a:0,b:1,send:alternative.send,vl:alternative.vl,prob:.536,gain:.0014,cost:.0057}},effective:first,storage:true,manual:true,shadow:{choice:first},changes:false}
 const original=JSON.stringify(x),render=ctx.XpMapa15View.compact
 const html=render(x);a.match(html,/No compensa esperar/);a.match(html,/53,6 %/);a.match(html,/0,14 %/);a.match(html,/Probabilidad insuficiente/);a.match(html,/Coincide con Mapa 15/);a.match(html,/443,242 €/);a.match(html,/442,581 €/);a.doesNotMatch(html,/VL y bandas por sesión|Anclajes A|Coste de subidas/)
 a.equal(JSON.stringify(x),original)
 x.result.wait=true;x.result.reason='ok';x.result.detail.prob=.6;x.effective=alternative;x.changes=true
 a.match(render(x),/Compensa esperar/);a.match(render(x),/Envío 05\/01 → VL 06\/01/);a.match(render(x),/Propone otra fecha/)
 x.block='vix';x.effective=first;a.match(render(x),/Envío inicial por regla/);a.match(render(x),/prioridad del VIX/)
 x.block='';x.result.wait=false;x.result.detail=null;x.result.reason='calendar';a.match(render(x),/Sin señal de espera/);a.doesNotMatch(render(x),/class="metrics15"/)
})

test('UI33 · canal resume dirección y posición sin tabla de sesiones',()=>{
 const {r,g}=setup();r.analysisNav.onclick();r.tabCanal.onclick()
 a.match(r.summary.innerHTML,/Canal (alcista|bajista|lateral)/)
 a.match(r.summary.innerHTML,/Suelo/);a.match(r.summary.innerHTML,/Techo/)
 a.match(r.summary.innerHTML,/Ajuste histórico · cierres dentro/)
 a.equal(r.detailsTechnical.hidden,true);a.equal(r.live.hidden,true)
 a.doesNotMatch(r.summary.innerHTML,/NaN|Infinity|<table/)
 a.match(r.learned.textContent,/Aprendizaje:/)
})
test('UI33 · Ciclos conserva valores reales y distingue avisos de datos obsoletos',()=>{
 const ctx={};ctx.window=ctx;vm.createContext(ctx);vm.runInContext(read('xp-ciclos.js'),ctx)
 const history=[];for(let t=Date.parse('2025-01-02'),i=0;i<320;t+=864e5){const dt=new Date(t);if([0,6].includes(dt.getUTCDay()))continue;history.push({day:dt.toISOString().slice(0,10),value:400+i*.1+Math.sin(i/9)*3});i++}
 const dest=new E(),el={getElementById:()=>dest},g={fund:{isin:'IE00B42W4L06',asOf:history.at(-1).day},fullHistory:history}
 ctx.XpCiclos107.render(el,g);const old=dest.innerHTML
 const prob=old.match(/<b>(\d+,\d %)\s*<\/b>/)[1],level=old.match(/<b>(\d+,\d{3} €)<\/b>/)[1]
 ctx.XpCiclos107.render(el,g,true)
 a.ok(dest.innerHTML.includes(prob));a.ok(dest.innerHTML.includes(level));a.match(dest.innerHTML,/próximas 5 sesiones/)
 a.doesNotMatch(dest.innerHTML,/Resultados y límites|Últimos avisos|<table/)
 g.fund.asOf=new Date(Date.parse(g.fund.asOf)+14*864e5).toISOString().slice(0,10)
 ctx.XpCiclos107.render(el,g,true);a.match(dest.innerHTML,/Sin datos recientes/)
})

test('UI33 · histórico M15 y GIROS son capas independientes y comparan VL real',()=>{
 const {r,g,ctx}=setup(),t=g.fullHistory.at(-4),v=t.value*1.01
 g.fund.giros=[{kind:'max',target:t.day,x:t.x,actual:t.value,value:v,origin:g.fullHistory.at(-5).day,source:'archivo'}]
 ctx.XpMapa15History={collect(g,each,done){done([])},read(){return []},recent(){return [{...g.fund.giros[0],source:'reconstruido'}]}}
 r.modeMap.onclick();a.doesNotMatch(r.plot.innerHTML,/data-history-model/)
 r.levels.onclick();a.match(r.plot.innerHTML,/data-history-model="M15" data-history-source="reconstruido"/)
 a.doesNotMatch(r.plot.innerHTML,/data-history-model="GIROS"/)
 r.girosHistory.onclick();a.match(r.plot.innerHTML,/data-history-model="GIROS" data-history-source="archivo"/)
 r.modeRec.onclick();a.match(r.plot.innerHTML,/data-history-model="M15"/);a.match(r.plot.innerHTML,/data-history-model="GIROS"/)
 r.levels.onclick();a.doesNotMatch(r.plot.innerHTML,/data-history-model="M15"/)
})

test('UI34 · Capas usa dorado y GIROS señala dirección inequívoca',()=>{
 const {r,g}=setup(),t=g.fullHistory.at(-4),u=g.fullHistory.at(-5)
 g.fund.giros=[
 {kind:'max',target:t.day,x:t.x,actual:t.value,value:t.value*1.01,origin:g.fullHistory.at(-6).day,source:'archivo'},
 {kind:'min',target:u.day,x:u.x,actual:u.value,value:u.value*.99,origin:g.fullHistory.at(-6).day,source:'reconstruido'}]
 r.girosHistory.onclick()
 a.match(r.recentLegend.textContent,/▼ Máx. ▲ Mín./)
 a.doesNotMatch(r.plot.innerHTML,/data-history-connector/)
 a.match(r.plot.innerHTML,/data-history-kind="max" d="[^"]+l4 -8h-8Z"/)
 a.match(r.plot.innerHTML,/data-history-kind="min" d="[^"]+l4 8h-8Z"/)
 const src=fs.readFileSync(require('node:path').join(__dirname,'../xp-entry-c18-view.js'),'utf8')
 a.match(src,/#layerpanel button\[aria-pressed=true\]\{border-color:#bda05a;color:#806319;background:#f4efe2\}/)
 a.match(src,/#layerpanel button.primary\{background:#806319;color:#fff/)
})

test('UI35 · mediana histórica a cinco sesiones sin conectar huecos ni ocultar GIROS',()=>{
 const {r,g,ctx}=setup(),h=g.fullHistory.slice(-6),p=h.map((t,j)=>({x:t.x,target:t.day,value:t.value*1.01,actual:t.value,cut:g.fullHistory.at(-12).day,origin:g.fullHistory.at(-11).day,source:j<2?'guardado':'reconstruido'}))
 g.fund.giros=[{...p[0],kind:'max',source:'archivo'}]
 ctx.XpMapa15History={collect(g,each,done){done([])},read(){return []},recent(){return []},curve(){return [p[0],p[1],p[3],p[4]]}}
 r.modeMap.onclick();r.girosHistory.onclick();r.levels.onclick();a.doesNotMatch(r.plot.innerHTML,/data-m15-curve/)
 r.curveHistory.onclick();a.equal(r.title.textContent,'Real vs. consenso');r.rangeCycle.onclick();a.match(r.recentLegend.textContent,/M15 \+5/)
 a.doesNotMatch(r.plot.innerHTML,/data-mapa15=|data-history-model=/)
 a.equal(r.rangeCycle.hidden,false);a.equal(r.rangeCycle.textContent,'M15 +5 ↻');a.equal(r.title.textContent,'Real vs. M15 +5');a.equal(r.state.hidden,true)
 a.equal((r.plot.innerHTML.match(/data-m15-curve="segment"/g)||[]).length,2)
 a.match(r.plot.innerHTML,/data-m15-curve="segment" data-source="guardado"/)
 a.match(r.plot.innerHTML,/data-m15-curve="segment" data-source="reconstruido"/)
 a.match(r.plot.innerHTML,/data-m15-curve="segment" data-source="reconstruido"[^>]+stroke-dasharray=""/)
 a.match(r.recentLegend.textContent,/incluye reconstrucciones/)
 r.girosHistory.onclick();a.match(r.plot.innerHTML,/data-history-model="GIROS"/)
 a.doesNotMatch(r.plot.innerHTML,/data-history-connector=/)
 a.equal((r.plot.innerHTML.match(/data-m15-curve="point"/g)||[]).length,0)
 const x=Number(r.plot.innerHTML.match(/data-m15-curve="segment" data-source="guardado" points="([-0-9.]+),/)[1])
 r.plot.onpointerdown({button:0,clientX:x,clientY:100})
 a.match(r.plot.innerHTML,/data-history-connector="M15-curve"/)
 a.match(r.inspector.innerHTML,/M15 · \+5 desde VL/)
 r.modeMap.onclick();a.doesNotMatch(r.plot.innerHTML,/data-m15-curve/);a.match(r.plot.innerHTML,/data-history-model="GIROS"/);a.match(r.plot.innerHTML,/data-mapa15="median"/)
 a.equal(r.rangeCycle.hidden,false)

})

test('UI37 · comparar por defecto dibuja consenso, fuentes exactas activables y mediana separada',()=>{
 const {r,g,ctx}=setup(),h=g.fullHistory.slice(-6),m=(k,v,kind)=>({x:h[k].x,target:h[k].day,value:v,actual:h[k].value,kind,cut:g.fullHistory.at(-12).day,origin:g.fullHistory.at(-11).day,source:'reconstruido'})
 const pair=(a,b)=>({m15:a,giro:b,x:(a.x+b.x)/2,value:(a.value+b.value)/2,kind:a.kind,cut:a.cut,source:'reconstruido'})
 const p=[pair(m(0,12.4,'max'),m(2,12.7,'max')),pair(m(3,11.9,'min'),m(5,12.1,'min'))]
 ctx.XpMapa15History={collect(g,each,done){done([])},read(){return []},recent(){return []},curve(){return []},consensus(){return p}}
 r.modeMap.onclick();r.curveHistory.onclick()
 a.match(r.plot.innerHTML,/data-consensus="line"/);a.doesNotMatch(r.plot.innerHTML,/data-m15-curve|data-history-model|data-mapa15=/)
 a.equal(r.title.textContent,'Real vs. consenso')
 r.levels.onclick();r.girosHistory.onclick()
 a.equal((r.plot.innerHTML.match(/data-history-model="M15"/g)||[]).length,2)
 a.equal((r.plot.innerHTML.match(/data-history-model="GIROS"/g)||[]).length,2)
 const x=Number(r.plot.innerHTML.match(/data-consensus="line" points="([-0-9.]+),/)[1])
 r.plot.onpointerdown({button:0,clientX:x,clientY:100})
 a.match(r.inspector.innerHTML,/Consenso teórico máximo/);a.match(r.plot.innerHTML,/data-consensus="pair"/)
 r.rangeCycle.onclick();a.doesNotMatch(r.plot.innerHTML,/data-consensus="line"/);a.equal(r.title.textContent,'Real vs. M15 +5')
})

test('UI38 · dos mapas independientes sobre mismos ejes, colores y lectura separados',()=>{
 const {r,g}=setup(),plan=r.decisionBrain.textContent
 r.modeRec.onclick();a.match(r.plot.innerHTML,/data-giros="cell"/);a.doesNotMatch(r.plot.innerHTML,/data-mapa15="cell"/)
 r.modeMap.onclick();const both=r.plot.innerHTML
 a.equal(r.modeRec['aria-pressed'],'true');a.equal(r.modeMap['aria-pressed'],'true')
 a.match(both,/data-mapa15="cell"[^>]+fill="#d7a550"/)
 a.match(both,/data-giros="cell"[^>]+fill="#276da3"/)
 a.ok(both.indexOf('data-mapa15="median"')>both.indexOf('data-giros="cell"'))
 a.doesNotMatch(both,/NaN|Infinity|undefined/)
 const x=Number(both.match(/data-giros="extreme" d="M([-0-9.]+) /)[1])
 r.plot.onpointerdown({button:0,clientX:x,clientY:100})
 a.match(r.inspector.innerHTML,/Mapa 15 · mediana/);a.match(r.inspector.innerHTML,/XP-REC · Mín./)
 r.modeRec.onclick();a.match(r.plot.innerHTML,/data-mapa15="cell"/);a.doesNotMatch(r.plot.innerHTML,/data-giros="cell"/)
 r.modeMap.onclick();a.doesNotMatch(r.plot.innerHTML,/data-mapa15="cell"|data-giros="cell"/)
 a.equal(r.decisionBrain.textContent,plan)
})
