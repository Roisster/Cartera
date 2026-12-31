const {test}=require('node:test');
const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const src=fs.readFileSync(path.join(__dirname,'../xp-graham.js'),'utf8');
const {calculate,evaluate}=require('../xp-graham.js');
const fixture=(v=[4000,1000,1000,1500],B=7500)=>({v,W:v.reduce((a,b)=>a+b,0),B,un:[100,100,100,100],f:'2026-12-30',falta:false,tras:0,tran:0,pend:0,sinEj:0});
function render(n,preview,priv=false){
 const shadow={}, nodes={};
 const value=()=>({hidden:false,innerHTML:'',textContent:'',style:{},append(){},querySelector(){return value()},setAttribute(){}});
 const summary=value(); summary.closest=()=>({...value(),scrollIntoView(){}}); summary.insertBefore=()=>{};
 nodes.sRes=summary; nodes.cS70={...value(),firstElementChild:value()}; nodes.pSteps=value();
 const root={innerHTML:'',getElementById(id){return shadow[id]??=value()}};
 const element=()=>({...value(),lastElementChild:value(),attachShadow:()=>root});
 const document={body:{classList:{contains:()=>priv}},getElementById:k=>nodes[k]??null,createElement:element};
 const app={NOW:n,SM:[{ipca:100}],NL:['World','Emergentes','Small Cap','Bonos'],fd:x=>x,
  referenciasS70:()=>({mixto:false,precios:n.v.map((v,i)=>({vl:n.un[i]?v/n.un[i]:0,fecha:n.f}))})};
 const window={mp91:()=>app,XPEntryPreview101:preview,addEventListener(){}};
 vm.runInNewContext(src,{document,window,MutationObserver:class{observe(){}},queueMicrotask,Intl});
 return{shadow,root};
}
const text=(r,k)=>r.shadow[k]?.textContent.replace(/\u00a0/g,' ');
const html=(r,k)=>r.shadow[k]?.innerHTML.replace(/\u00a0/g,' ');
test('UI44 muestra el patrimonio y la diferencia frente al suelo con cifras calculadas',()=>{
 const n=fixture(),r=render(n); const c=calculate(n,35,5);
 assert.equal(c.floor,5250);assert.equal(c.margin,75);assert.equal(c.value,5325);assert.equal(c.limit,36.25);
 assert.equal(text(r,'limit'),'36,25 %');
 assert.match(text(r,'floor'),/5\.250,00 €.*2\.250,00 €/);
 assert.match(text(r,'meaning'),/−?5 %.*suelo de seguridad/);
 assert.match(html(r,'table'),/5\.325,00 €.*\+75,00 € respecto al suelo/);
 assert.match(html(r,'table'),/5\.025,00 €.*−225,00 € respecto al suelo/);
 assert.match(text(r,'need'),/900,00 € solo a bonos/);
 assert.match(text(r,'need'),/quedarían 95 €.*subiría 70 €.*aumenta 25 €/);
 assert.match(html(r,'flat'),/5\.400,00 €.*\+150,00 €/);
 assert.match(text(r,'other'),/37,50 %/);
 assert.match(r.root.innerHTML,/Simulación, no garantía/);
});
test('UI44 mantiene la comparación dinámica antes y después del plan',()=>{
 const n=fixture(),p={kind:'preview',amounts:[400,50,50,500],resto:0,x9:{col:1-(n.B+1000)*.7/(n.W+1000),vix:18},confirmed:true};
 const z=evaluate({NOW:n,SM:[{ipca:100}]},p); assert.ok(z.after);
 const r=render(n,p);assert.match(html(r,'table'),/Tras el plan/);
 assert.equal((html(r,'table').match(/role="cell"/g)||[]).length,6);
 assert.match(text(r,'spec'),/6\.000,00 €.*caída límite|5\.950,00 €.*caída límite/);
 assert.match(text(r,'flow'),/35 % en bolsa y del 5 % en bonos cambiaría/);
 assert.match(text(r,'plan'),/500,00 € a bolsa y 500,00 € a bonos/);
});
test('UI44 conserva errores por órdenes en tránsito, y no produce falsa seguridad sin bolsa',()=>{
 const n=fixture();n.tras=100;const r=render(n);assert.equal(r.shadow.data.hidden,true);assert.match(text(r,'missing'),/pendientes o en tránsito/);
 const only=render(fixture([0,0,0,7500]));assert.equal(text(only,'limit'),'Sin bolsa');assert.match(text(only,'meaning'),/No hay exposición/);
 const below=render(fixture([4000,1000,1000,1500],12000));assert.equal(text(below,'limit'),'Sin margen');assert.match(text(below,'meaning'),/por debajo del suelo/);
});
