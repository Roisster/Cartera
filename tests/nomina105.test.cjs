const {test}=require('node:test'),a=require('node:assert/strict')
const {payday,calendar,decide,nav}=require('../xp-nomina.js'),{sesion}=require('../calendario-orden.js')
const cal=calendar('2026-12',sesion),h=Array.from({length:4},()=>Array(61).fill(100))
h[0][60]=108
const cash=[31075,10000,5000,0]
test('Calendario de cobro independiente de festivos y año',()=>{
 a.equal(payday('2027-02'),'2027-02-26')
 a.equal(payday('2027-03'),'2027-03-26')
 a.equal(calendar('2027-03',sesion).first,'2027-03-30')
 a.equal(cal.first,'2026-12-28')
 a.equal(cal.limit,'2027-01-28')
})
test('C22 ajusta los dos iShares y respeta céntimos, filtros y fechas',()=>{
 for(const t of [1,2,3]){
  const original=JSON.stringify([h,cash])
  const p=decide(cal.days,t,h,cash,false)
  a.deepEqual(p.lines.map(x=>x.send),[cal.days[3-t],cal.days[3-t],cal.days[2]])
  a.deepEqual(p.lines.map(x=>x.c),cash.slice(0,3))
  a.equal(JSON.stringify([h,cash]),original)
  for(const [x,c,f] of [[h,cash,true],[h,[100,100,100,0],false],[h,[500,500,500,1],false],[[],cash,false],[h.map(r=>r.map(()=>1)),cash,false]]){
   a.ok(decide(cal.days,t,x,c,f).lines.every(z=>z.send===cal.first))
  }
 }
 a.throws(()=>decide(cal.days,4,h,cash,false))
 a.throws(()=>decide(cal.days,1,h,[-1,0,0,0],false))
})
test('VL por fondo, cierres y calendario agotado',()=>{
 const open=(i,d)=>d!=='2026-12-29'&&sesion(d)
 a.equal(nav(0,cal.first,2,open),'2026-12-31')
 a.equal(nav(2,cal.first,2,open),'2026-12-30')
 a.equal(nav(3,cal.first,2,open),'2026-12-28')
 a.equal(nav(3,cal.first,2,()=>null),null)
})
test('La vista de nómina muestra las iniciales reales de lunes a domingo y la fecha de cobro correcta',()=>{
 const fs=require('node:fs'),vm=require('node:vm');
 const source=fs.readFileSync(require.resolve('../xp-nomina.js'),'utf8');
 const blank=()=>({dataset:{},innerHTML:'',value:'',toggleAttribute(){},removeAttribute(){},querySelector(){return null},querySelectorAll(){return []}});
 const ids={pay105:blank(),pz94:blank(),pz94R:blank(),nom105:blank(),pz94A:blank()};
 let today='2027-01-15';const context={console,setTimeout(){},clearTimeout(){},setInterval(){},localStorage:{getItem(){return null}},document:{getElementById:id=>ids[id]||null,addEventListener(){}},addEventListener(){},XpCortesVL:{nowMadrid:()=>({fecha:today,min:540})},XpOrdenX11:{sesion}};
 vm.runInNewContext(source,context);
 for(let y=2025;y<=2027;y++)for(let m=1;m<=12;m++){
  const mon=`${y}-${String(m).padStart(2,'0')}`;today=mon+'-15';context.XpNomina.render115();const h=ids.pay105.innerHTML;
  const cells=[...h.matchAll(/<span class="([^"]*)"><small>([^<]+)<\/small><b>(\d+)<\/b><\/span>/g)];a.equal(cells.length,7,mon);
  for(const [,cl,letter,day] of cells){const d=`${mon}-${day}`,full=new Date(d+'T12:00Z').toLocaleDateString('es-ES',{weekday:'long',timeZone:'UTC'}),expected=full==='miércoles'?'X':full[0].toUpperCase();a.equal(letter,expected,d);if(d===payday(mon))a.equal(cl,'pay',d);else if(['sábado','domingo'].includes(full)&&day!=='28')a.equal(cl,'off',d)}
  if(mon==='2027-01'){a.deepEqual(cells.map(x=>x[2]),['S','D','L','M','X','J','V']);a.match(h,/jueves, 28 de enero/i);a.equal(cells[5][1],'pay')}
 }
})
