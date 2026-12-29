// Carga el código principal de index.html en Node con una pantalla simulada, para probar la app entera sin navegador.
// Uso: const app=await cargar({datos,hoy}); app.t('expresión dentro de la app'); await app.carga('texto de otro bloque'). Los datos son siempre inventados.
// await app.completa() ejecuta después, en su orden, todos los <script> que siguen al código principal y lanza «load», como al abrir la app.
// INDEX=/ruta/index.html permite pasar la misma prueba a otra versión de la app.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const raiz=process.env.INDEX?path.dirname(path.resolve(process.env.INDEX)):path.join(__dirname,'..');
function elemento(tag='div',id=''){
 const L={},base={tagName:tag.toUpperCase(),id,value:'',textContent:'',innerHTML:'',hidden:false,disabled:false,checked:false,open:false,className:'',files:[],hijos:[],dataset:{},options:[],
  style:{setProperty(){}},classList:{add(){},remove(){},toggle(){},contains:()=>false},clientWidth:0,clientHeight:0,
  addEventListener:(t,f)=>(L[t]??=[]).push(f),removeEventListener(){},setAttribute(){},removeAttribute(){},getAttribute:()=>null,hasAttribute:()=>false,
  querySelector:s=>/^\[data-/.test(s)?null:elemento(),querySelectorAll:()=>[],closest:()=>null,contains:()=>false,append(...x){base.hijos.push(...x)},appendChild(x){base.hijos.push(x);return x},prepend(){},before(){},after(){},remove(){},replaceChildren(){base.hijos=[]},insertBefore(){},
  focus(){},toggleAttribute(){},matches:()=>false,blur(){},click(){return el.emite('click')},scrollIntoView(){},getBoundingClientRect:()=>({left:0,top:0,width:0,height:0}),insertAdjacentHTML(){},attachShadow(){return elemento()},cloneNode:()=>elemento(tag),
  // Lanza un evento y espera a que terminen sus manejadores. «datos»: propiedades del evento.
  async emite(t,datos={}){const e={target:el,currentTarget:el,preventDefault(){},stopPropagation(){},...datos};for(const f of L[t]||[])await f(e);if(t==='click'&&base.onclick)await base.onclick(e)}};
 const nietos={};
 const el=new Proxy(base,{get(o,k){if(k in o||typeof k==='symbol')return o[k];if(['tBodies','tFoot','tHead'].includes(k))return nietos[k]??=k==='tBodies'?[elemento('tbody')]:elemento(k);
   if(['firstChild','lastChild','firstElementChild','parentElement','parentNode','previousElementSibling','nextElementSibling'].includes(k))return nietos[k]??=elemento();return undefined},set(o,k,v){o[k]=v;return true}});
 return el}
const textos=new Map(),leido=f=>{if(!textos.has(f))textos.set(f,fs.readFileSync(f,'utf8'));return textos.get(f)},compilados=new Map();
// «almacen»: lo que ya había en el almacenamiento del navegador (las claves de otra apertura).
async function cargar({datos={},hoy='2026-12-22T09:00:00Z',XpIpca,almacen={}}={}){
 const html=leido(process.env.INDEX||path.join(raiz,'index.html')),ids={},guardado={...almacen};
 const $=id=>ids[id]??=elemento('div',id);
 $('copiaRecuperacion').textContent='{}';
 const T0=Date.parse(hoy),R0=Date.now();class Fecha extends Date{constructor(...a){if(a.length)super(...a);else super(Fecha.now())}static now(){return T0+Date.now()-R0}}
 const LSK='motorPatrimonial.personal.R89';if(Object.keys(datos).length)guardado[LSK]=JSON.stringify(datos);
 let aparte=false;const vivos=new Set(); // esperas del código principal sin cumplir; las de los bloques posteriores corren aparte, porque algunas se repiten sin fin
 const eventos=new EventTarget();
 const g={console:{...console,error(){}},setTimeout:(f,ms)=>{if(ms>300)return 0;if(aparte)return setTimeout(()=>{aparte=true;try{f()}finally{aparte=false}},ms).unref();const t=setTimeout(()=>{vivos.delete(t);f()},ms);vivos.add(t);return t},clearTimeout:t=>{vivos.delete(t);clearTimeout(t)},queueMicrotask,setInterval:()=>0,structuredClone,URL,URLSearchParams,AbortController,Blob:class{},File:class{},Intl,Date:Fecha,performance:{now:()=>0},
  localStorage:{getItem:k=>guardado[k]??null,setItem:(k,v)=>{guardado[k]=String(v)},removeItem:k=>{delete guardado[k]},key:i=>Object.keys(guardado)[i]??null,get length(){return Object.keys(guardado).length}},
  navigator:{},location:{hash:'',search:'',origin:'',href:''},history:{replaceState(){}},matchMedia:()=>({matches:false,addEventListener(){}}),requestAnimationFrame:()=>0,fetch:async()=>{throw Error('sin red')},addEventListener:eventos.addEventListener.bind(eventos),removeEventListener:eventos.removeEventListener.bind(eventos),dispatchEvent:eventos.dispatchEvent.bind(eventos),confirm:()=>true,scrollTo(){},innerWidth:390,
  CustomEvent,Event,MutationObserver:class{observe(){}},ResizeObserver:class{observe(){}},getComputedStyle:()=>({getPropertyValue:()=>''})};
 g.document={getElementById:$,createElement:t=>elemento(t),createTextNode:t=>({textContent:t}),createElementNS:(n,t)=>elemento(t),querySelector:()=>elemento(),querySelectorAll:()=>[],addEventListener(){},removeEventListener(){},body:elemento('body'),documentElement:elemento('html'),head:elemento('head')};
 g.window=g;g.self=g;g.top=g;g.globalThis=g;vm.createContext(g);
 // Módulos que index.html carga antes del código principal, en su orden.
 const corte=html.indexOf('\n<script>\n',html.indexOf('id="copiaRecuperacion"'));
 const mods=[...html.slice(0,corte).matchAll(/<script src="\.\/([\w-]+\.js)\?v=\d+"><\/script>/g)].map(x=>x[1]);
 for(const m of mods)vm.runInContext(fs.readFileSync(path.join(raiz,m),'utf8'),g,{filename:m});
 if(XpIpca)g.XpIpca=XpIpca;
 const ini=corte+'\n<script>\n'.length,fin=html.indexOf('</script>',ini);
 // El código principal vive dentro de una función: la prueba entra por aquí.
 const ancla='const $=id=>document.getElementById(id);\nconst esc=',src=html.slice(ini,fin);if(src.split(ancla).length!==2)throw Error('Ha cambiado el inicio del código principal');
 vm.runInContext(src.replace(ancla,()=>'globalThis.__t=s=>eval(s);\n'+ancla),g,{filename:'index.html'});
 // Espera a que la app termine lo que dejó pendiente, sin depender de lo rápido que vaya el equipo.
 const espera=async(ms=5)=>{do{await new Promise(r=>setTimeout(r,ms))}while(vivos.size)};await espera();
 // Ejecuta además otro bloque <script> de index.html, el que contiene «texto» (por ejemplo, el del análisis o el del informe de mercado).
 const carga=async texto=>{const b=[...html.matchAll(/<script(?![^>]*(?:src=|json))[^>]*>([\s\S]*?)<\/script>/g)].filter(x=>x[1].includes(texto));if(b.length!==1)throw Error('No hay un único bloque con: '+texto);vm.runInContext(b[0][1],g,{filename:'index.html'});await espera()};
 // La pantalla simulada no puede dibujar algunos bloques: el fallo se guarda en «fallos» y se sigue, como hace el navegador.
 const completa=async()=>{const fallos=[];
  for(const m of html.slice(fin+9).matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/g)){if(/json/.test(m[1]))continue;const src=/src="\.\/([\w-]+\.js)/.exec(m[1])?.[1],k=src||'bloque '+(fin+9+m.index);
   try{if(!compilados.has(k))compilados.set(k,new vm.Script(src?leido(path.join(raiz,src)):m[2],{filename:src||'index.html'}));aparte=true;compilados.get(k).runInContext(g)}catch(e){fallos.push(k+': '+e.message)}finally{aparte=false}
   await new Promise(r=>setImmediate(r))}
  g.dispatchEvent(new Event('load'));await new Promise(r=>setTimeout(r,5));return fallos};
 return{$,espera,carga,completa,g,t:s=>g.__t(s),datos:()=>JSON.parse(guardado[LSK]||'{}'),async importa(x){const t=JSON.stringify(x);g.__txt=t;for(let i=0;i<2;i++){await g.__t("importarTexto(__txt,'la copia')");await espera()}},
  async escribe(id,texto){const el=$(id);el.value='';for(const c of texto){el.value+=c;await el.emite('input',{inputType:'insertText',data:c})}}}}
// Cartera inventada: 100 participaciones de cada fondo a 10 € el día del plan (4.000 € aportados) y los VL que se pidan.
function cartera({vl={},meses={},mov=[],creado=1,extra={}}={}){const f=(d,v)=>({fecha:d,vl:v,propios:[0,1,2,3],otros:{},ts:1});
 return{s70:{config:{soloAportacionHasta:'2030-12'},...(mov.length?{participaciones:{lista:mov}}:{})},
  s70meses:{'2026-12':{mes:'2026-12',fecha:'2026-12-04',valores:[1000,1000,1000,1000],partInicio:[100,100,100,100],base:4000,ipca:100,aportacion:0,sinTraspasos:true,hechos:{},creado},...meses},
  vl:Object.fromEntries(Object.entries({'2026-12-04':[10,10,10,10],...vl}).map(([d,v])=>[d,f(d,v)])),carteras:{},proyecciones:{},movimientos:{},...extra}}
// Rellena el planificador de Invertir y pulsa «Registrar».
async function registra(app,euros,ipca){const pon=async(id,v)=>{app.$(id).value=String(v);await app.$(id).emite('input')};
 await pon('pA',euros);await pon('pMes75',app.t('mesIPCA75(sig())'));await pon('pI',ipca);await pon('pEstado75','definitivo');app.$('pConcilia75').checked=true;await app.$('pConcilia75').emite('input');
 await app.$('pG').click();await app.espera()}
// Pulsa un botón de «Órdenes» con lo escrito en sus casillas. Devuelve el aviso y el botón, para poder pulsarlo otra vez.
async function toca(app,mes,id,accion,campos={},boton=null){const say=elemento('span'),lee=s=>/data-q="(\w+)"/.exec(s)?.[1];
 const box={querySelector:s=>{const k=lee(s);return k?Object.hasOwn(campos,k)?{value:campos[k],checked:campos[k]===true}:null:say},querySelectorAll:()=>[]};
 const b=boton||elemento('button');Object.assign(b.dataset,{s:id,a:accion,m:mes});b.closest=s=>/button/.test(s)?b:box;b.disabled=false;
 await app.$('sSteps').emite('click',{target:b});await app.espera();return{aviso:say.textContent,boton:b}}
module.exports={cargar,registra,cartera,elemento,toca};
