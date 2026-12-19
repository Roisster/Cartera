const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/index.html','utf8'),ctx={};
vm.runInNewContext(source.slice(source.indexOf('function periods95('),source.indexOf('function draw106(')),ctx);
const points=['2026-11-30','2026-12-01','2026-12-02','2026-12-04','2026-12-07'].map((f,i)=>({f,v:[12,15,8,11,17][i]}));
test('D solo incluye cierres, sin movimientos aislados o prolongaciones',()=>{
 const rows=ctx.periods95([...points,{noClose:true,v:90},{ext:true,v:72}],'D');
 assert.equal(rows.length,5);assert.equal(rows.at(-1).v,17);
 assert.ok(!source.includes('id="zoom95"')&&!source.includes('XpFlows?.markup'));
});
test('S cruza el mes y cambia el lunes, con apertura, máximo, mínimo y cierre',()=>{
 const rows=ctx.periods95(points,'S'),p=rows[0];assert.equal(rows.length,2);
 assert.deepEqual([p.open,p.high,p.low,p.v,p.count],[12,15,8,11,4]);
 assert.equal(rows[1].start,'2026-12-07');
 ctx.calendar95('S',Date.parse(points[0].f),Date.parse(points[4].f),0,120).layout(rows);
 const svg=ctx.bars95(rows,n=>100-n);assert.match(svg,/M50 85V92M5 88H50M50 89H95/);
});
test('M calcula extremos diarios y admite meses en curso y cierre único',()=>{
 const rows=ctx.periods95(points,'M');assert.equal(rows.length,2);const p=rows[1];
 assert.deepEqual([p.open,p.high,p.low,p.v,p.count],[15,17,8,17,4]);assert.equal(rows[0].count,1);
});
test('Inicio común exige cierres coincidentes y conserva los días siguientes',()=>{
 const env={propios:q=>q.propios};
 vm.runInNewContext(source.slice(source.indexOf('function common95('),source.indexOf('function shared95(')),env);
 const rows=['01','02','03','04'].map(f=>({f,W:100,B:100}));
 const quotes=rows.map(({f})=>({fecha:f,otros:f==='02'?{b:30}:{a:20},vl:[1],propios:['01','03'].includes(f)?[0]:[]}));
 const carts=['a','b'].map(id=>({id,fondos:[{id,part:1}]}));
 const run=marks=>env.common95(rows,carts,quotes,[1],marks);
 assert.equal(run([]).length,0);
 const m={kind:'mark',account:'b',date:'03'};
 assert.deepEqual(run([m]),rows.slice(2));
 assert.deepEqual(run([m,{...m,date:'01'}]),rows);
 assert.equal(run([{...m,date:'04'}]).length,0);
 assert.equal(rows.length,4);
});
test('S empieza el martes común y elimina la distancia del fin de semana',()=>{
 const rows=ctx.periods95(['08','11','12','14','18'].map(f=>({f:'2026-12-'+f,v:+f})),'S');
 ctx.calendar95('S',Date.parse('2026-12-08'),Date.parse('2026-12-18'),0,180).layout(rows);
 assert.equal(rows[0].v,11);
 assert.deepEqual(rows.map(p=>[p.left,p.center,p.right]).flat().join(','),'0,40,80,80,130,180');
});
test('M ajusta diciembre al primer cierre común y asigna igual ancho a enero y febrero',()=>{
 const rows=ctx.periods95(['2026-12-08','2026-12-18','2027-01-29','2027-02-26'].map(f=>({f,v:100})),'M');
 ctx.calendar95('M',Date.parse('2026-12-08'),Date.parse('2027-02-28'),0,300).layout(rows);
 assert.equal(rows[0].left,0);assert.equal(rows[0].right,rows[1].left);
 assert.ok(Math.abs((rows[1].right-rows[1].left)-(rows[2].right-rows[2].left))<.001);
 ctx.calendar95('M',Date.parse('2026-12-08'),Date.parse('2026-12-18'),0,300).layout(rows);
 assert.equal(rows[0].center,150);
});
test('1S y Mes solo línea, Todo D/S/M, resto D/S/M incluso tras cambios',()=>{
 const env={};vm.runInNewContext(source.slice(source.indexOf('function frequency95('),source.indexOf('function ranges95(')),env);
 const buttons=['D','S','M'].map(unit=>({dataset:{unit},setAttribute(k,v){this[k]=v}}));
 const bar={querySelectorAll:()=>buttons};
 for(const [range,choices] of [['1s','D'],['1m','D'],['todo','DSM'],['3m','DSM'],['1a','DSM'],['3a','DSM'],['5a','DSM'],['10a','DSM']]){
  for(const u of 'DSM'){
   const v=env.frequency95(range,u,bar);
   assert.equal(v,choices.includes(u)?u:'D');
   assert.equal(bar.hidden,choices.length===1);
   assert.equal(buttons.filter(b=>!b.hidden&&!b.disabled).map(b=>b.dataset.unit).join(''),choices);
   assert.deepEqual(buttons.filter(b=>b['aria-pressed']==='true').map(b=>b.dataset.unit),[v]);
  }
 }
});
test('La proyección usa un fondo suave y una línea continua sin bordes',()=>{
 const layer=source.slice(source.indexOf("const upper=path(curve,'hi')"),source.indexOf('// Aportaciones: línea vertical'));
 assert.match(layer,/fill-opacity:\.075;stroke:none/);
 assert.match(layer,/stroke:var\(--xpBlue\);stroke-width:1\.25/);
 assert.doesNotMatch(layer,/dasharray/);
});
test('Soporte desde la punta de la barra y teórico desde la fecha',()=>{
 for(const unit of ['S','M']){
  const rows=ctx.periods95(points,unit);
  ctx.calendar95(unit,Date.parse(points[0].f),Date.parse(points.at(-1).f),10,310).layout(rows);
  const level={tipo:'min',a:'2026-12-02',v:8};
  assert.equal(ctx.supportStart95(level,rows,()=>37),rows.find(p=>p.low===8).center);
  assert.equal(ctx.supportStart95({...level,teo:true},rows,()=>37),37);
 }
});
test('Carga a medio ancho seguida de expansión de la tarjeta y rotación',()=>{
 let resize,frame;const widths=[],svg={clientWidth:420,clientHeight:280};
 const env={ResizeObserver:class{constructor(cb){resize=cb}observe(n){assert.equal(n,svg)}},requestAnimationFrame:f=>frame=f};
 vm.runInNewContext(source.slice(source.indexOf('function watchPlot95('),source.indexOf('function renderTot95(')),env);
 env.watchPlot95(svg,()=>widths.push(svg.clientWidth));
 for(const w of [420,840,840,0,840,320]){svg.clientWidth=w;resize();resize();frame()}
 assert.deepEqual(widths,[420,840,840,320]);
});
test('Velas mantienen extremos, apertura, cierre y doji',()=>{
 const rows=ctx.periods95(points,'S');
 ctx.calendar95('S',Date.parse(points[0].f),Date.parse(points[4].f),0,120).layout(rows);
 const svg=ctx.bars95(rows,n=>100-n,true);
 assert.match(svg,/M50 85V92/);assert.match(svg,/y="88" width="32" height="1"/);
 assert.match(svg,/stroke-width="1.5"/);assert.doesNotMatch(svg,/data-ohlc|NaN/);
});
const nav95={};
vm.runInNewContext(source.slice(source.indexOf('function pages95('),source.indexOf('function drawTot95(')),nav95);
test('Semana de lunes a viernes sin el viernes anterior, con ida y vuelta',()=>{
 const data=['2026-12-11','2026-12-12','2026-12-14','2026-12-18','2026-12-19'].map(f=>({f}));
 const a=nav95.pages95(data,'1s');
 assert.equal(a.start,'2026-12-14');assert.equal(a.end,'2026-12-18');assert.equal(a.rows.length,2);
 const b=nav95.pages95(data,'1s',a.prev);
 assert.equal(b.rows[0].f,'2026-12-11');assert.equal(b.next,a.start);assert.equal(b.prev,undefined);
});
test('Navegación por mes y año con huecos y febrero bisiesto',()=>{
 const data=[{f:'2024-02-29'},{f:'2025-01-03',noClose:true},{f:'2026-12-01'}];
 for(const key of ['1m','1a']){
  const a=nav95.pages95(data,key),b=nav95.pages95(data,key,a.prev);
  assert.equal(b.end,key==='1m'?'2024-02-29':'2024-12-31');assert.equal(b.next,a.start);
  assert.equal(a.next,undefined);assert.equal(b.rows.length,1);
 }
});
test('D une viernes y lunes con el mismo paso que jueves y viernes',()=>{
 const dates=['2026-12-10','2026-12-11','2026-12-12','2026-12-13','2026-12-14','2026-12-15'];
 const rows=ctx.periods95(dates.map((f,v)=>({f,v})),'D');
 const axis=ctx.tradingAxis95(Date.parse(dates[0]),Date.parse(dates.at(-1)),10,310);
 assert.deepEqual(Array.from(rows,r=>axis(Date.parse(r.f))),[10,110,210,310]);
 assert.equal(axis((Date.parse(dates[1])+Date.parse(dates[4]))/2),160);
});
test('La escala diaria es uniforme al cambiar la hora y al cruzar el año',()=>{
 for(const [a,b] of [['2026-03-27','2026-03-30'],['2026-10-23','2026-10-26'],['2027-12-31','2028-01-03']])
  assert.equal(ctx.session95(Date.parse(b))-ctx.session95(Date.parse(a)),1);
});
test('Línea S y M usa el último cierre disponible, también en períodos parciales',()=>{
 const data=points.concat({f:'2026-12-08',v:99,noClose:true},{f:'2026-12-09',v:88,ext:true});
 for(const [unit,expected] of [['S',[['2026-12-04',11],['2026-12-07',17]]],['M',[['2026-11-30',12],['2026-12-07',17]]]]){
  assert.deepEqual(Array.from(ctx.periods95(data,unit),p=>[p.f,p.v]),expected);
 }
});
