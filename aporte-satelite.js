/* xPerity: comparación económica, no patrimonio total ni pronóstico. */
(function(host){
'use strict';
const valid=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
function alternatives(accounts,carts,rows,today){return accounts.map(a=>{
 const c=carts.find(c=>c.id===a.id),assets=c?.fondos||[];if(!assets.some(x=>x.alt))return a;
 if(!assets.every(x=>x.alt))throw Error('Falta separar los fondos y proyectos de '+c.nombre+' para calcular su resultado histórico.');
 if(rows.some(r=>r.account===c.id||r.to===c.id))throw Error('Conciliación pendiente: '+c.nombre+' tiene cobros y movimientos manuales. Revisa que no estén duplicados.');
 const dates=new Set(),flows=[],marks=new Map(),cash=Number(c.liquidez?.importe)||0,cashDate=c.liquidez?.fecha;
 if(cash&&!valid(cashDate))throw Error('Falta la fecha del efectivo de '+c.nombre+'.');
 if(cash){dates.add(cashDate);flows.push([cashDate,Math.round(cash*100)])}
 for(const x of assets){
  if(!valid(x.alt.inicio)||!Number.isFinite(Number(x.coste))||!(Number(x.coste)>=0))throw Error('Falta la fecha o el coste del proyecto '+x.nombre+'.');
  if(x.alt.estado==='cerrado'&&!(x.alt.cobros||[]).some(r=>r.tipo==='salida'&&r.fecha<=today)&&(x.alt.cobros||[]).filter(r=>r.tipo==='capital'&&r.fecha<=today).reduce((s,r)=>s+Number(r.importe),0)<Number(x.coste)-.005)throw Error('Falta una liquidación fechada para '+x.nombre+'.');
  dates.add(x.alt.inicio);flows.push([x.alt.inicio,Math.round(Number(x.coste)*100)]);
  for(const r of x.alt.cobros||[]){if(!valid(r.fecha)||r.fecha<x.alt.inicio||!['capital','interes','renta','salida'].includes(r.tipo)||!Number.isFinite(Number(r.importe))||!(Number(r.importe)>=0))throw Error('Revisa los cobros de '+x.nombre+'.');dates.add(r.fecha)}
 }
 for(const d of [...dates].filter(d=>d<=today).sort()){
  let value=cashDate&&cashDate<=d?cash:0;
  for(const x of assets){if(d<x.alt.inicio)continue;
   const cb=(x.alt.cobros||[]).filter(r=>r.fecha>=x.alt.inicio&&r.fecha<=d),paid=cb.reduce((s,r)=>s+Number(r.importe),0),principal=cb.filter(r=>r.tipo==='capital').reduce((s,r)=>s+Number(r.importe),0);
   if(principal>Number(x.coste)+.005)throw Error('Las devoluciones superan el capital de '+x.nombre+'.');
   value+=(cb.some(r=>r.tipo==='salida')?0:Math.max(0,Number(x.coste)-principal))+paid;
  }marks.set(d,Math.round(value*100));
 }
 return {...a,flows,marks,constant:true};
})}
function history({accounts,carts,rows,today,flows}){
 const normalized=alternatives(accounts,carts,rows,today),book=flows.compute(normalized,rows,today);
 const pending=book.warnings.length>0,warning=pending?'Resultado provisional. Conciliación pendiente: '+book.warnings.map(x=>x.name+' (aportado neto '+(x.net/100).toFixed(2)+' €, capital guardado '+(x.cost/100).toFixed(2)+' €)').join('; ')+'. Revisa sus aportaciones y retiradas.':'';
 const blocked=book.warnings.some(w=>!rows.some(r=>{const a=r.detalleInicial?.ajusteLiquidez;return r.account===w.id&&valid(a?.fecha)&&a.fecha<=today&&Number.isSafeInteger(a.variacionCentimos)&&a.variacionCentimos===w.cost-w.net}));
 const unknown=normalized.filter(a=>{const c=carts.find(c=>c.id===a.id);return c&&a.cost&&!rows.some(r=>r.kind!=='mark'&&(r.account===a.id||r.to===a.id))&&!((c.fondos||[]).length&&(c.fondos||[]).every(x=>valid(x.alt?.inicio)||(x.aportes||[]).some(b=>valid(b.fecha))))&&!(valid(c.liquidez?.fecha)&&!(c.fondos||[]).length)});
 if(unknown.some(a=>!a.marks.size))return {series:[],warning:'Falta una valoración inicial de '+unknown.filter(a=>!a.marks.size).map(a=>a.name).join(', ')+'.'};
 const common=unknown.map(a=>[...a.marks.keys()].sort()[0]).filter(Boolean).sort().at(-1);
 const names=new Map(accounts.map(a=>[a.id,a.name])),series=[];
 for(const q of book.series){if(common&&q.f<common)continue;const core=q.byAccount.s70;if(!core||core.noClose||!(core.W>0))continue;
  const entries=Object.entries(q.byAccount).filter(([id])=>id!=='s70');if(entries.some(([,a])=>!a.lastClose&&a.B!==0))continue;
  const externalPnl=entries.reduce((s,[,a])=>s+a.W-a.B,0);
  series.push({f:q.f,W:core.W,B:core.B,blocked,externalPnl:blocked?null:Math.round(externalPnl*100)/100,combined:blocked?core.W:Math.round((core.W+externalPnl)*100)/100,estimated:pending||entries.some(([,a])=>a.estimated),closes:[['s70',core],...entries].map(([id,a])=>({name:names.get(id)||id,date:a.lastClose}))});
 }
 return {series,blocked,provisional:pending,reconstructed:accounts.some(a=>a.flows.length&&!rows.some(r=>r.kind!=='mark'&&(r.account===a.id||r.to===a.id))),warning:warning||(series.length?'':'Falta un cierre del Núcleo y una valoración inicial de las otras carteras.')};
}
function chart(rows,width,height,fmt,fd){
 const P=rows.filter(q=>Number.isFinite(q.W)&&Number.isFinite(q.combined)),points=[];if(!P.length)return {svg:'',points};
 const L=10,R=78,T=18,B=28,xr=Math.max(L+1,width-R),yb=height-B;
 const min=Math.min(...P.flatMap(q=>[q.W,q.combined])),max=Math.max(...P.flatMap(q=>[q.W,q.combined])),pad=Math.max((max-min)*.16,Math.abs(max)*.003,1),lo=min-pad,hi=max+pad;
 const t0=Date.parse(P[0].f),span=Math.max(864e5,Date.parse(P.at(-1).f)-t0),X=f=>L+(xr-L)*(Date.parse(f)-t0)/span,Y=v=>T+(yb-T)*(hi-v)/(hi-lo),pt=(x,y)=>x.toFixed(2)+' '+y.toFixed(2);
 for(const q of P)points.push({...q,x:X(q.f),y:Y(q.W),cy:Y(q.combined)});let svg='';
 for(let k=0;k<=4;k++){const v=lo+(hi-lo)*k/4,y=Y(v);svg+='<path d="M'+L+' '+y+'H'+xr+'" stroke="currentColor" opacity=".1"/><text x="'+(xr+6)+'" y="'+(y+4)+'" fill="currentColor" opacity=".6" font-size="10">'+fmt(v)+' €</text>'}
 function area(a,b){const positive=(a.externalPnl+b.externalPnl)>=0;return '<path data-satellite-area="'+(positive?'positive':'negative')+'" d="M'+pt(a.x,a.y)+'L'+pt(b.x,b.y)+'L'+pt(b.x,b.cy)+'L'+pt(a.x,a.cy)+'Z" fill="'+(positive?'#21966a':'#d24c40')+'" opacity=".24"/>'}
 for(let i=1;i<points.length;i++){const a=points[i-1],b=points[i];if(a.externalPnl*b.externalPnl<0){const t=a.externalPnl/(a.externalPnl-b.externalPnl),m={x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t,externalPnl:0};m.cy=m.y;svg+=area(a,m)+area(m,b)}else svg+=area(a,b)}
 const usable=!P.some(q=>q.blocked);
 const path=k=>points.map((q,i)=>(i?'L':'M')+pt(q.x,q[k])).join('');
 svg+='<path data-satellite-line="core" d="'+path('y')+'" fill="none" stroke="var(--xpBlue,#4f8fe8)" stroke-width="2.3"/>'+(usable?'<path data-satellite-line="combined" d="'+path('cy')+'" fill="none" stroke="var(--ink,#202428)" stroke-width="2.3"/>':'');
 const z=points.at(-1);svg+='<circle cx="'+z.x+'" cy="'+z.y+'" r="3" fill="var(--xpBlue,#4f8fe8)"/><circle cx="'+z.x+'" cy="'+z.cy+'" r="'+(usable?3:0)+'" fill="var(--ink,#202428)"/>';
 svg+='<text x="'+L+'" y="'+(height-4)+'" font-size="11" fill="currentColor">'+fd(P[0].f)+'</text><text x="'+xr+'" y="'+(height-4)+'" text-anchor="end" font-size="11" fill="currentColor">'+fd(P.at(-1).f)+'</text><rect data-satellite-hit="true" x="0" y="0" width="'+width+'" height="'+height+'" fill="transparent" style="touch-action:pan-y"/>';
 return {svg,points};
}
const api={alternatives,history,chart};if(typeof module!=='undefined'&&module.exports)module.exports=api;if(host)host.XpSatellite=api;
})(typeof window==='undefined'?null:window);
