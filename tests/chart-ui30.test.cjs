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
 r.modeRec.onclick();a.equal(r.plot.innerHTML.includes('data-mapa15="median"'),false);a.ok(r.plot.innerHTML.includes('data-giros="cell"'))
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
