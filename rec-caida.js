/* XP-REC · profundidad de la caída (X14-CAÍDA, modelo D1). Solo informa: no genera órdenes ni entra en S70.
   La volatilidad sale de los cierres propios y se reajusta con cada uno. La forma de las caídas (Z) es la del Núcleo 80/10/10, 04/2003–12/2021.
   NO VALIDADO: no superó el criterio sellado. Corregir los cuantiles con sus propios fallos se probó y empeoraba, por eso no se aplica. */
(function(host){
'use strict';
const VERSION='REC-CAIDA-D1-v1',UMBRAL=5,LAMBDA=.94,SIGMA0=.010088,MIN_CIERRES=12;
const Z=[{cierres:21,plazo:'1 mes',p50:.42302,p90:1.78203},{cierres:63,plazo:'3 meses',p50:.46984,p90:1.90011}];
const pct=x=>100*(1-Math.exp(-x));
// Varianza EWMA tras cada cierre. Parte de la histórica del Núcleo, cuyo peso se reduce un 6 % con cada cierre propio.
function varianzas(points){
 let v=SIGMA0**2;const out=[v];
 for(let i=1;i<points.length;i++){const r=Math.log(points[i].value/points[i-1].value);v=LAMBDA*v+(1-LAMBDA)*r*r;out.push(v)}
 return out;
}
// Rehace cada estimación pasada solo con los cierres que había entonces y la compara con lo que pasó después.
function comprobar(points,vs,z){
 let n=0,p50=0,p90=0;
 for(let t=MIN_CIERRES;t+z.cierres<points.length;t++){
  let min=Infinity;for(let j=t+1;j<=t+z.cierres;j++)min=Math.min(min,points[j].value);
  const caida=Math.max(0,-Math.log(min/points[t].value)),s=Math.sqrt(vs[t]*z.cierres);
  n++;if(caida>z.p50*s)p50++;if(caida>z.p90*s)p90++;
 }
 return {n,superaP50:n?p50/n:null,superaP90:n?p90/n:null};
}
function estimar(points){
 const n=points.length-1;
 if(n<0||points.some(p=>!Number.isFinite(p.value)||p.value<=0))return null;
 const max=points.reduce((m,p)=>Math.max(m,p.value),0),dd=(points[n].value/max-1)*100,vs=varianzas(points);
 const base={version:VERSION,umbral:UMBRAL,dd,detectada:dd<=-UMBRAL+1e-9,cierres:n,minimo:MIN_CIERRES,pesoPropio:1-LAMBDA**n,horizontes:[]};
 if(n<MIN_CIERRES)return base;
 base.volAnual=100*Math.sqrt(vs[n]*252);
 // mediana y p90: caída adicional desde el último cierre, en %. desdeMax: la misma, medida desde el máximo previo.
 base.horizontes=Z.map(z=>{const s=Math.sqrt(vs[n]*z.cierres),a=pct(z.p50*s),b=pct(z.p90*s),d=x=>100*(1-(1+dd/100)*(1-x/100));
  return {cierres:z.cierres,plazo:z.plazo,mediana:a,p90:b,medianaDesdeMax:d(a),p90DesdeMax:d(b),comprobado:comprobar(points,vs,z)}});
 return base;
}
const api=Object.freeze({VERSION,UMBRAL,MIN_CIERRES,estimar});
if(typeof module!=='undefined'&&module.exports)module.exports=api;else host.XpRecCaida=api;
})(typeof globalThis!=='undefined'?globalThis:this);
