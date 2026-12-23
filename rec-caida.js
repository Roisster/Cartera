/* XP-REC · profundidad de la caída del patrimonio (modelo D1). Solo informa: no genera órdenes ni entra en S70.
   La volatilidad sale de los cierres propios y se reajusta con cada uno. La forma de las caídas (Z) es la del Núcleo 80/10/10, 04/2003–12/2021.
   v2: el tiempo se mide en días laborables. Antes contaba cierres, y un hueco de una semana valía lo mismo que un día.
   NO VALIDADO: no superó el criterio sellado de X14. Corregir los cuantiles con sus propios fallos empeoraba y no se aplica. */
(function(host){
'use strict';
const VERSION='REC-CAIDA-D1-v2',UMBRAL=5,LAMBDA=.94,SIGMA0=.009715,MIN_CIERRES=12,TOLERANCIA=3,COBERTURA=.8;
const Z=[{dias:21,plazo:'1 mes',p50:.43383,p90:1.78385},{dias:63,plazo:'3 meses',p50:.46724,p90:1.88864}];
// Número de orden de un día laborable. Desde el lunes 05/01/1970 cada semana ocupa cinco posiciones.
const indice=f=>{const d=Date.parse(f)/864e5-4;return d-2*Math.floor(d/7)};
const pct=x=>100*(1-Math.exp(-x));
// Varianza por día laborable tras cada cierre. Un hueco de k días reparte su variación entre k y olvida lo anterior como k días.
function varianzas(points,s0=SIGMA0){
 let v=s0**2;const out=[v];
 for(let i=1;i<points.length;i++){const k=indice(points[i].f)-indice(points[i-1].f),w=LAMBDA**k,r=Math.log(points[i].value/points[i-1].value);v=w*v+(1-w)*r*r/k;out.push(v)}
 return out;
}
// Cierres entre los días laborables a y b después de t. null si el plazo no ha terminado o faltan demasiados días.
function ventana(points,t,a,b){
 const g=points.map(p=>indice(p.f)),e=g.findIndex(x=>x>=g[t]+a),z=g.findIndex(x=>x>=g[t]+b);
 if(e<0||z<0||g[e]-g[t]-a>TOLERANCIA||g[z]-g[t]-b>TOLERANCIA||(z-e+1)/(g[z]-g[e]+1)<COBERTURA)return null;
 return points.slice(e,z+1);
}
// Rehace cada estimación pasada solo con los cierres que había entonces y la compara con lo que pasó después.
function comprobar(points,vs,z){
 let n=0,p50=0,p90=0;
 for(let t=MIN_CIERRES;t<points.length;t++){
  const w=ventana(points,t,1,z.dias);if(!w)continue;
  const caida=Math.max(0,-Math.log(Math.min(...w.map(p=>p.value))/points[t].value)),s=Math.sqrt(vs[t]*z.dias);
  n++;if(caida>z.p50*s)p50++;if(caida>z.p90*s)p90++;
 }
 return {n,superaP50:n?p50/n:null,superaP90:n?p90/n:null};
}
function estimar(points){
 const n=points.length-1;
 if(n<0||points.some((p,i)=>!Number.isFinite(p.value)||p.value<=0||(i>0&&!(indice(p.f)>indice(points[i-1].f)))))return null;
 const max=points.reduce((m,p)=>Math.max(m,p.value),0),dd=(points[n].value/max-1)*100,vs=varianzas(points);
 const base={version:VERSION,umbral:UMBRAL,dd,detectada:dd<=-UMBRAL+1e-9,cierres:n,minimo:MIN_CIERRES,pesoPropio:1-LAMBDA**(indice(points[n].f)-indice(points[0].f)),horizontes:[]};
 if(n<MIN_CIERRES)return base;
 base.volAnual=100*Math.sqrt(vs[n]*261);
 // mediana y p90: caída adicional desde el último cierre, en %. desdeMax: la misma, medida desde el máximo previo.
 base.horizontes=Z.map(z=>{const s=Math.sqrt(vs[n]*z.dias),a=pct(z.p50*s),b=pct(z.p90*s),d=x=>100*(1-(1+dd/100)*(1-x/100));
  return {dias:z.dias,plazo:z.plazo,mediana:a,p90:b,medianaDesdeMax:d(a),p90DesdeMax:d(b),comprobado:comprobar(points,vs,z)}});
 return base;
}
const api=Object.freeze({VERSION,UMBRAL,MIN_CIERRES,LAMBDA,indice,varianzas,ventana,estimar});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else host.XpRecCaida=api;
})(typeof globalThis!=='undefined'?globalThis:this);
