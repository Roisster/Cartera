const test=require('node:test'),a=require('node:assert/strict'),Q=require('../cuarentena.js'),{cargar,cartera}=require('./app-simulada.cjs');
const base='2026-12-07',start='2026-12-23',gap='2026-12-28',end='2026-12-29',today='2026-12-30';
const quotes=[{fecha:base,vl:[10,10,10,10]},{fecha:start,vl:[10,10,10,10]},{fecha:gap,vl:[null,null,10,10]},{fecha:end,vl:[11,10,10,10]}];
const old=[100,100,100,100],newU=[100,100,110,100],units=d=>d>=gap?newU:old;
const buy={date:gap,units:[0,0,10,0],value:100};
const near=(x,y)=>a.ok(Math.abs(x-y)<1e-10,`${x} != ${y}`);
test('Puente 23–29: neutraliza solo aportes reales, sin rellenar VL y publicado como estimación',()=>{
 const copy=JSON.stringify(quotes);const b=Q.nucleoSeries(quotes,units,today,base,(a,b)=>a===start?[buy]:[]);
 a.equal(b.rows.at(-1).date,end);a.equal(b.estimated,true);near(b.rows.at(-1).value,1+100/(4000+100/6));
 a.equal(JSON.stringify(quotes),copy);a.equal(b.rows.length,3);a.match(b.note,/estimada/);
 const res=Q.calculate({closes:[{date:base,value:1600},{date:start,value:1610},{date:end,value:1620}],benchmark:b,today});
 a.equal(res.date,end);a.equal(res.estimated,true);a.equal(res.partial,true);a.equal(Q.monitor(res).label,'Comparación estimada');a.equal(Q.verdict(res,'rock').action,'wait');
});
test('Sin movimiento, el hueco no congela la comparación; discrepancia transitoria sin saldo real se reconcilia con los extremos',()=>{
 const b=Q.nucleoSeries(quotes,()=>old,today,base,()=>[]);near(b.rows.at(-1).value,1.025);a.equal(b.note,'');
 const c=Q.nucleoSeries(quotes,d=>d===gap?newU:old,today,base,()=>[]);near(c.rows.at(-1).value,1.025);a.equal(c.estimated,false);
});
test('No inventa flujos: si falta justificante, no cuadran unidades o hay traspaso no documentado, conserva último cierre válido',()=>{
 for(const flows of [()=>[],()=>null,()=>[{...buy,units:[0,0,9,0]}],()=>[null]]){const b=Q.nucleoSeries(quotes,units,today,base,flows);a.equal(b.rows.at(-1).date,start);a.match(b.note,/pendiente de conciliar/)}
});
test('Entrada en el cierre final se verifica, pero no se contabiliza como rentabilidad anterior',()=>{
 const lastBuy={date:end,units:[10,0,0,0],value:110};const b=Q.nucleoSeries(quotes,d=>d===end?[110,100,110,100]:units(d),today,base,(a,b)=>a===start?[buy,lastBuy]:[]);near(b.rows.at(-1).value,1+100/(4000+100/6));
});
test('App completa: documentos parciales, compra manual conciliada, Shadow explica bloqueo',async()=>{
 const data=cartera({vl:{[base]:[10,10,10,10],[start]:[10,10,10,10],[gap]:[10,10,10,10],[end]:[11,10,10,10]},mov:[{id:'p1',fecha:gap,tipo:'compra',d:[[2,10]],eur:100,ts:5}]});
 data.vl[gap].propios=[2,3];const app=await cargar({datos:data,hoy:'2026-12-30T16:00:00Z'});
 const prev=app.datos();const result=app.t("XpQuarantine.nucleoSeries(VLD,unEn,hoyM(),XpQuarantine.BASE,quarantineCoreFlows)");
 a.equal(result.rows.at(-1).date,end);a.equal(result.estimated,true);near(result.rows.at(-1).value,1+100/(4000+100/6));
 a.deepEqual(app.datos(),prev);
 app.t('NOW.pend=100');a.throws(()=>app.t('shadowS10Inputs().readSeed([])'),/Pendiente de conciliar órdenes o traspasos/);
});
test('Dos movimientos compensados de unidades en un día intermedio no ocultan un flujo de caja',()=>{
 const sale={date:gap,units:[0,0,-10,0],value:-95};const b=Q.nucleoSeries(quotes,()=>old,today,base,(a,b)=>a===start?[buy,sale]:[]);
 near(b.rows.at(-1).value,1+(100-5)/(4000+5/6));a.equal(b.estimated,true);
});
test('Orden de aportación liquidada del plan: diario real y unidades coinciden en el puente',async()=>{
 const plan={mes:'2027-01',fecha:start,guardado:'2026-12-22',creado:Date.parse('2026-12-22T07:00:00Z'),valores:[1000,1000,1000,1000],partInicio:old,aportacion:100,ipca:100,sinTraspasos:true,x9:{regla:'X09-A-MES-v1',vix:20,col:.3,miedo:false,mesVix:'2026-11'},hechos:{ap2:'L:2026-12-28'},mov:{ap2:[{i:2,s:1,f:gap,eur:100,u:10,vl:10,vlConfirmado:true,manual:true,ts:Date.parse('2026-12-28T10:00:00Z')}]},recomendacionR75:{version:'R75',calculo:'R80',compras:[{id:'ap2',a:2,centimos:10000}],cajaCentimos:0,vl:[0,1,2,3].map(()=>({fecha:start,vl:10})),ipca:{mes:'2026-11',estado:'definitivo',nivel:100}}};
 const data=cartera({vl:{[base]:[10,10,10,10],[start]:[10,10,10,10],[gap]:[10,10,10,10],[end]:[11,10,10,10]},meses:{'2027-01':plan}});data.vl[gap].propios=[2,3];
 const app=await cargar({datos:data,hoy:'2026-12-30T16:00:00Z'});const x=app.t("XpQuarantine.nucleoSeries(VLD,unEn,hoyM(),XpQuarantine.BASE,quarantineCoreFlows)");
 a.equal(x.rows.at(-1).date,end);a.equal(x.estimated,true);near(x.rows.at(-1).value,1+100/(4000+100/6));
});
test('Los resultados con corte anterior al puente no heredan su estimación; un flujo no conciliado sigue bloqueado',()=>{
 const b=Q.nucleoSeries(quotes,units,today,base,(a,b)=>a===start?[buy]:[]);
 const args={closes:[{date:base,value:1600},{date:start,value:1610}],today};
 const r=Q.calculate({...args,benchmark:b});const control=Q.calculate({...args,benchmark:{rows:b.rows.slice(0,2),note:'',estimated:false}});
 a.equal(r.date,start);a.equal(r.estimated,false);a.equal(r.partial,false);a.equal(r.note,'');a.equal(r.delta,control.delta);a.equal(r.ref,control.ref);
 const unresolved=Q.nucleoSeries(quotes,units,today,base,()=>[]);const blocked=Q.calculate({...args,benchmark:unresolved});a.equal(blocked.partial,true);a.match(blocked.note,/pendiente de conciliar/);
});
