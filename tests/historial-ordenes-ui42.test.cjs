const test=require('node:test'),a=require('node:assert/strict'),{cargar,cartera,registra,toca}=require('./app-simulada.cjs');
const mes='2027-01',day='2026-12-30',J=x=>JSON.parse(JSON.stringify(x));
function view(app){return J(app.t('ordenesVista()'))}
async function base(){const app=await cargar({datos:cartera({vl:{'2026-12-07':[10,10,10,10],'2026-12-18':[10,10,10,10]}}),hoy:'2026-12-30T09:00:00Z'});await registra(app,4000,101);return app}
async function buy(app,r){const id=r.l.id,eur=r.l.importe;await toca(app,mes,id,'env');const result=await toca(app,mes,id,'liq',{eur:String(eur),n:String(eur/10),f:day,vl:'10'});a.equal(result.aviso,'');}
function fragments(app){const html=app.$('sSteps').innerHTML,idx=html.indexOf('id="historialOrdenes"');return {html,front:idx<0?html:html.slice(0,idx),archive:idx<0?'':html.slice(idx)}}
test('Una orden ejecutada sale de pendientes; al terminar se conserva el historial y el nuevo plan queda disponible',async()=>{
 const app=await base(),first=view(app);a.ok(first.active.length>=2);a.equal(first.history.length,0);a.equal(app.$('sPlanT').textContent,'Órdenes pendientes');const [one,...other]=first.active;
 await buy(app,one);let v=view(app),f=fragments(app);a.equal(v.active.length,other.length);a.equal(v.history.length,1);a.ok(!f.front.includes('data-s="'+one.l.id+'"'));a.ok(f.archive.includes('data-s="'+one.l.id+'"'));a.match(f.archive,/Deshacer registro/);
 for(const row of other)await buy(app,row);v=view(app);f=fragments(app);a.equal(v.active.length,0);a.equal(v.history.length,first.active.length);a.equal(v.complete,true);a.equal(v.net,400000);a.equal(v.requested,400000);a.equal(app.$('sPlanT').textContent,'Compras completadas');a.equal(app.$('sNota').textContent,'');a.equal(app.$('pU').hidden,true);a.match(f.front,/órdenes ejecutadas/);a.doesNotMatch(f.front,/data-s=/);a.doesNotMatch(f.archive,/id="historialOrdenes" open/);a.match(f.archive,/Corregir fecha de ejecución o confirmar VL/);
 const inv=app.t('NOW.inv'),saved=app.datos();app.t('renderInversion()');a.deepEqual(app.datos(),saved);const reload=await cargar({datos:saved,hoy:'2026-12-30T09:20:00Z'});a.equal(view(reload).history.length,first.active.length);a.equal(reload.t('NOW.inv'),inv);
 await toca(reload,mes,one.l.id,'liqf',{f:day,vl:'10'});a.equal(reload.t('NOW.inv'),inv);const click=await toca(reload,mes,one.l.id,'undo');a.equal(view(reload).active.length,0);await toca(reload,mes,one.l.id,'undo',{},click.boton);a.equal(view(reload).active.length,1);a.equal(view(reload).complete,false);a.match(reload.$('sPlanT').textContent,/pendientes/);a.match(fragments(reload).front,/Marcar comprada/);a.equal(reload.datos().s70meses[mes].hechos[one.l.id],'E:'+day);a.equal(reload.t('NOW.inv'),inv-one.l.importe);
});
test('Una ejecución marcada sin participaciones permanece pendiente, no se archiva',async()=>{
 const app=await base(),v=view(app),id=v.active[0].l.id;app.t(`SM.at(-1).hechos[${JSON.stringify(id)}]='L:${day}';renderInversion()`);const r=view(app);a.equal(r.active.some(x=>x.l.id===id),true);a.equal(r.history.some(x=>x.l.id===id),false);a.match(fragments(app).front,/Guardar participaciones/);
});
test('Los planes anteriores se conservan; no se deshacen compras que ya forman parte del saldo inicial posterior',async()=>{
 const app=await base(),v=view(app);for(const row of v.active)await buy(app,row);const id=v.active[0].l.id,data=app.datos();data.vl['2027-01-28']={fecha:'2027-01-28',vl:[10,10,10,10],propios:[0,1,2,3],otros:{},ts:1};
 const newer=await cargar({datos:data,hoy:'2027-01-29T09:00:00Z'});await registra(newer,1000,102);a.equal(newer.t('SM.at(-1).mes'),'2027-02');const saved=newer.datos();const f=fragments(newer);a.match(f.archive,/Plan posterior registrado/);a.match(f.archive,/Corregir fecha de ejecución o confirmar VL/);
 const undo=await toca(newer,mes,id,'undo');a.match(undo.aviso,/No se puede deshacer/);a.deepEqual(newer.datos(),saved);
 const cross=await toca(newer,mes,id,'liqf',{f:'2027-01-29',vl:'10'});a.match(cross.aviso,/cruza el corte/);a.deepEqual(newer.datos(),saved);
 const correction=await toca(newer,mes,id,'liqf',{f:day,vl:'10'});a.equal(correction.aviso,'');a.equal(newer.datos().s70meses[mes].hechos[id],'L:'+day);
});
