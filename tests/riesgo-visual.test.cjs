const test=require('node:test'),a=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const s=fs.readFileSync(require('node:path').join(__dirname,'../index.html'),'utf8');
const clip=(from,to)=>s.slice(s.indexOf(from),s.indexOf(to,s.indexOf(from)));
const node=()=>({textContent:'',innerHTML:'',hidden:false,style:{},clientWidth:320,clientHeight:280,firstChild:{textContent:''},setAttribute(){},addEventListener(){},getBoundingClientRect(){return{left:0}}});
const elems=()=>{const nodes=new Map();return k=>{if(!nodes.has(k))nodes.set(k,node());return nodes.get(k)}};
test('Diseño B: Núcleo e histórico, 12 días orientativos y comparación por escala propia',()=>{
 const $=elems(),R={n:12,vol:.125,beta:.64,alfa:-.0607,sharpe:2.78},H={vol:.096,beta:.72,alfa:.0029,sharpe:.71};
 const ctx=vm.createContext({$,NOW:{v:[100,100,100,100],obj:[.25,.25,.25,.25]},FR:{desde:'2003-05-01',hasta:'2026-11-30',n:283},indReal:()=>R,stFR:()=>H,pc:x=>x.toFixed(2)+' %',fp:x=>(x>=0?'+':'')+x.toFixed(2)+' %',esc:String});
 vm.runInContext(clip('function escalaRiesgo71(','// ── 08/12/2026 · Shadow'),ctx);
 vm.runInContext('renderInd()',ctx);
 a.equal($('indH1').textContent,'Núcleo');a.equal($('indDays').textContent,'12 / 60 días');a.equal($('indFill').style.width,'20%');a.equal($('indCaution').textContent,'Datos orientativos');
 const h=$('indT').innerHTML;a.match(h,/Hist\. 9\.60 %/);a.match(h,/Núcleo 12\.50 %/);a.match(h,/Núcleo -6\.07 %/);a.match(h,/riskZero/);a.doesNotMatch(h,/Tú|Cuánto|Lo que gana|Ratio de Sharpe/);
 R.n=0;vm.runInContext('renderInd()',ctx);a.match($('indT').innerHTML,/Núcleo —/);a.equal($('indCaution').textContent,'Sin datos suficientes');
 R.n=65;vm.runInContext('renderInd()',ctx);a.equal($('indDays').textContent,'65 días');a.equal($('indFill').style.width,'100%');
});
test('Frontera: mismos resultados históricos, comparación a igual riesgo y todos los puntos',()=>{
 const $=elems(),FR99=JSON.parse(s.split('const FR99=')[1].split('\n')[0].replace(/;\s*$/,''));
 const calc=vm.runInNewContext(clip('function frontera75(','let FR99K=')+'\nfrontera75');
 const R=FR99.r,n=R.length,m=[0,1,2,3].map(i=>R.reduce((a,x)=>a+x[i],0)/n),mu=m.map(x=>12*x),C=m.map((a,i)=>m.map((b,j)=>R.reduce((v,r)=>v+(r[i]-a)*(r[j]-b),0)/(n-1)*12)),RF_H=.0117,libre=calc(mu,C,0,RF_H),cinco=calc(mu,C,.05,RF_H);
 const val=[1819.92,508.48,587.95,1375.25],sum=val.reduce((s,x)=>s+x,0),w=val.map(x=>x/sum);
 const ctx=vm.createContext({$,FR99,FR99K:'ok',FR99I:{tuyos:[],faltan:[]},RF_H,FR:{frontera:libre.curva,mu,cov:C,libre,cinco,n},N:['World','EM','Small','Bond'],NOW:{v:val,obj:[.644,.0805,.0805,.195]},fro99(){},renderInd(){},vistaNucleoUI:()=>({pesos:w}),fm:s=>s,console});
 vm.runInContext(clip('function drawFro(){','// RSK.R'),ctx);vm.runInContext('drawFro()',ctx);
 a.equal($('froCompare').hidden,false);a.equal($('froActual').textContent,'7,97 %');a.equal($('froMax').textContent,'8,07 %');a.equal($('froVol').textContent,'Volatilidad 9,59 %');a.match($('froNota').textContent,/Histórico, no previsión/);
 a.match($('gFro').innerHTML,/Núcleo/);a.match($('gFro').innerHTML,/var\(--risk-nuc\)/);a.match($('gFro').innerHTML,/froHit/);
});
test('Indicadores y frontera son tarjetas independientes, sin desplegable contenedor',()=>{
 const segment=s.slice(s.indexOf('// 3 · Carteras · Núcleo S70:'),s.indexOf('const otra=id',s.indexOf('// 3 · Carteras · Núcleo S70:')));
 a.match(segment,/const risk=H\('Indicadores de riesgo'\);\s*if\(risk\)s70\.append\(risk\)/);
 a.doesNotMatch(segment,/fold91\(/);
 a.match(s,/ev=document\.getElementById\('cInd'\)/);
 a.match(s,/ev\.after\(fr\)/);
});
