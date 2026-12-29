const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const read=f=>fs.readFileSync(require('node:path').join(__dirname,'..',f),'utf8');

test('Actualizar: un solo estado, sin textos de reconciliación extensos',()=>{
 const ctx={document:{createElement:()=>({className:'',textContent:''}),addEventListener(){}},Date,globalThis:null,module:{exports:{}}};
 ctx.globalThis=ctx;vm.runInNewContext(read('xp-precios.js'),ctx);
 const api=ctx.module.exports;
 const cases=[
  [{added:2,ok:true},0,'Actualizado · 2 precios nuevos','success'],
  [{added:0,ok:true},0,'Sin precios nuevos','success'],
  [{added:0,ok:true,conflict:13},0,'Revisar datos · registros conservados','warning'],
  [{added:0,ok:true,skipped:1},0,'Revisar datos · registros conservados','warning'],
  [{added:0,ok:false},0,'Actualización incompleta','warning'],
  [{added:0,ok:true},25,'Datos del servidor atrasados','warning']
 ];
 for(const [report,age,text,state] of cases){
  const root={replaceChildren(...nodes){this.nodes=nodes}};
  api.show(root,[report],new Date(Date.now()-age*3600000).toISOString());
  a.equal(root.nodes.length,1);a.equal(root.nodes[0].textContent,text);a.equal(root.nodes[0].className,'state110 '+state);
 }
 const html=read('index.html'),sw=read('sw.js');
 for(const url of ['./xp-precios.js?v=4','./xp-envios.js?v=120s10ui25'])a.ok(html.includes(url)&&sw.includes(url),url);
});
test('Avisos: Inicio no muestra duplicado; Invertir conserva plan, bloqueo, fechas y simulador',()=>{
 const ids=new Map(),node=()=>({hidden:false,innerHTML:'',value:'',open:false,textContent:'',style:{setProperty(k,v,p){this[k]=v;this.priority=p}},classList:{contains:()=>false},before(){},addEventListener(){},setAttribute(){},showModal(){this.open=true},close(){this.open=false}});
 const id=k=>{if(!ids.has(k))ids.set(k,node());return ids.get(k)};
 const document={getElementById:id,createElement:node,head:{append(){}},body:{classList:{contains:()=>false},append(n){if(n.id)ids.set(n.id,n)}},addEventListener(){}};
 const clock={fecha:'2027-01-28',min:510};
 const F={funds:[0,1,2,3].map((i)=>({isin:String(i),ejecucion:i<2?3:i===2?2:1,corte:i<2?540:i===2?960:720,provisional:i<2})),nowMadrid:()=>clock,phaseAt:()=> 'antes',estimarEjecucion:()=>({vigencia:'2027-01-28',ejecucion:'2027-02-02'}),paraObjetivo:()=>({fecha:'2027-01-28'})};
 let plan={rows:[],message:'Hay órdenes por conciliar. Revisa su estado antes de enviar otra.'};
 const host={document,XpCortesVL:F,XpEntry101:{},XPPlan115:{plan:()=>plan},XpNomina:{refresh(){}},addEventListener(){}};
 const realm={window:host,document,Intl,Date,TextEncoder,MutationObserver:class{observe(){}},setTimeout(){}};
 vm.runInNewContext(read('xp-envios.js'),realm);
 a.equal(id('aviso114inicio').style.display,'none');a.equal(id('aviso114inicio').style.priority,'important');
 const cal={first:'2027-01-28',limit:'2027-02-28'};
 host.XPEnvios.refresh(cal,{blocked:true},{},clock);host.XPEnvios.abrir('plan');
 a.match(id('av114list').innerHTML,/órdenes por conciliar/);
 a.doesNotMatch(id('av114list').innerHTML,/<details>|Cómo decide|¿Qué precio/);
 a.equal(id('av114download').hidden,true);
 plan={rows:[{i:0,fecha:'2027-01-28',target:'2027-02-02',price:'2027-01-29',state:'today',via:'K',origin:'Kalman',corte:540,plazo:3,provisional:true}],stored:true};
 host.XPEnvios.refresh(cal,{kind:'pending'},{},clock);
 a.match(id('aviso114plan').innerHTML,/Ver fechas/);
 a.match(id('av114list').innerHTML,/09:00/);a.match(id('av114list').innerHTML,/VL estimado · 29\/01/);
 a.equal(id('av114download').hidden,false);
 id('av114demo').onclick();
 a.equal(id('av114picker').hidden,false);a.equal(id('av114download').hidden,true);
 a.doesNotMatch(id('av114list').innerHTML,/<details>|¿Qué precio/);
});
