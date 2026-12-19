/* Vista R110. Solo lectura: no modifica los registros de cartera ni genera órdenes. */
(function(host){
'use strict';
const START='2026-12-20', END='2027-12-31', BASE='2026-12-20', APPROVAL='2026-12-20';
const SPECS=[
 {id:'robeco',label:'Robeco',subtitle:'Gestión activa · renta variable emergente',benchmark:'MSCI Emerging Markets · iShares S',weights:[0,1,0,0,0],proxy:false},
 {id:'rock',label:'Rock',subtitle:'Roboadvisor · cartera diversificada',benchmark:'78 % World · 22 % bonos globales EUR H',weights:[.78,0,0,.22,0],proxy:true},
 {id:'revolut',label:'Revolut',subtitle:'Roboadvisor · renta variable global',benchmark:'99 % World · 1 % liquidez (proxy)',weights:[.99,0,0,0,.01],proxy:true}
];
const ok=n=>typeof n==='number'&&Number.isFinite(n),date=d=>typeof d==='string'&&/^\d{4}-\d{2}-\d{2}$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const d0=s=>Date.parse(s),days=(a,b)=>(d0(b)-d0(a))/864e5,quarter=s=>s.slice(0,4)+'-'+Math.floor((Number(s.slice(5,7))-1)/3);
function getSpec(c){
 const assets=c?.fondos||[],s=String(c?.nombre||'')+' '+String(c?.id||'');
 if(assets.some(f=>String(f.isin||'').toUpperCase()==='LU0329355670')||/\brobeco\b/i.test(s))return SPECS[0];
 if(/\brock\b/i.test(s))return SPECS[1];if(/\brevolut\b/i.test(s))return SPECS[2];return null;
}
function drawdown(P,k){let top=1,dd=0;for(const p of P){top=Math.max(top,p[k]);dd=Math.min(dd,p[k]/top-1)}return dd*100}
function calculate({weights,closes,flows=[],prices,today,frozenBase=null}){
 const result={state:'pending',series:[],note:'La comparación se inicia con el último cierre común verificable a 20/12/2026.'};
 if(!date(today)||today<START)return result;
 const upper=today<END?today:END, qmap=new Map(), cmap=new Map(), estimates=new Set();
 for(const x of prices||[])if(date(x.date)&&x.date<=upper&&Array.isArray(x.v)&&x.v.length===4&&weights.slice(0,4).every((w,i)=>w===0||ok(x.v[i])&&x.v[i]>0))qmap.set(x.date,[...x.v,1]);
 for(const x of closes||[])if(date(x.date)&&x.date<=upper&&(!x.legacy||x.exactQuote)&&ok(x.value)&&x.value>=0){cmap.set(x.date,x.value);if(x.legacy)estimates.add(x.date);else estimates.delete(x.date)}
 const common=[...cmap.keys()].filter(f=>qmap.has(f)).sort();
 const base=(date(frozenBase)?(common.includes(frozenBase)&&cmap.get(frozenBase)>0?frozenBase:null):null)||(!frozenBase?(common.filter(f=>f<=BASE&&cmap.get(f)>0).at(-1)||common.find(f=>f>BASE&&cmap.get(f)>0)):null);
 if(!base)return {...result,state:'missing',note:'Falta un cierre real de la inversión y VL del comparador en la misma fecha.'};
 const v0=cmap.get(base),basePrices=qmap.get(base),actualFlows=flows.filter(f=>date(f.date)&&f.date>base&&f.date<=upper);
 if(actualFlows.some(f=>!ok(f.value)))return {...result,state:'missing',base,note:'Hay movimientos sin importe conciliado.'};
 // El protocolo usa flujos fin de día. No se asigna un precio a un movimiento sin cierre común.
 const all=common.filter(f=>f>=base),max=all.at(-1),flowMap=new Map();
 for(const f of actualFlows){if(f.date>max)continue;if(!cmap.has(f.date)||!qmap.has(f.date))return {...result,state:'missing',base,note:'Hay movimientos sin cierre común: completa los registros antes de comparar.'};flowMap.set(f.date,(flowMap.get(f.date)||0)+f.value)}
 let units=weights.map((w,i)=>w?v0*w/basePrices[i]:0),a=1,b=1,oldA=v0,oldB=v0,prev=base;
 const P=[{date:base,a,b,va:v0,vb:v0}];
 for(const f of all.slice(1)){
  const px=qmap.get(f),raw=units.reduce((s,u,i)=>s+(u?u*px[i]:0),0),flow=flowMap.get(f)||0,va=cmap.get(f),vb=raw+flow;
  if(oldA<=0||oldB<=0||raw<=0||va-flow<0||vb<0)return {...result,state:'missing',base,note:'Saldo o movimiento incompatible con el cálculo. Revisa los cierres.'};
  a*=((va-flow)/oldA);b*=raw/oldB;
  // Movimiento: se reparte según la composición de referencia vigente. Rebalanceo en el primer cierre común del trimestre.
  if(quarter(prev)!==quarter(f))units=weights.map((w,i)=>w&&vb>0?w*vb/px[i]:0);
  else units=units.map(u=>u*vb/raw);
  P.push({date:f,a,b,va,vb});oldA=va;oldB=vb;prev=f;
 }
 if(P.length<2)return {...result,state:'base',base,v0,note:'Base disponible'+(estimates.has(base)?' (valoración reconstruida pendiente de confirmar)':'')+'. Falta un segundo cierre común.'};
 const z=P.at(-1),elapsed=days(base,z.date),late=base>BASE,unmatched=actualFlows.some(f=>f.date>z.date);
 const stale=days(z.date,upper)>7;
 return {state:today>END?'review':'observing',base,date:z.date,series:P,v0,actual:(z.a-1)*100,ref:(z.b-1)*100,
  delta:(z.a-z.b)*100,eur:z.va-z.vb,actualDD:drawdown(P,'a'),refDD:drawdown(P,'b'),elapsed,
  partial:late||unmatched||stale||P.some(p=>estimates.has(p.date)),note:[P.some(p=>estimates.has(p.date))?'Incluye valoraciones reconstruidas de VL comunes; confirma los cierres de cuenta antes de decidir.':'',late?'Base posterior al 20/12/2026; tramo inicial sin medir.':'',unmatched?'Hay movimientos posteriores al corte.':'',stale?'Último cierre común desactualizado.':''].filter(Boolean).join(' ')};
}
function view({carts,quotes,docs,today,flows,bases={}}){
 const found=new Map();for(const c of carts||[]){const spec=getSpec(c);if(!spec)continue;if(found.has(spec.id))found.set(spec.id,null);else found.set(spec.id,c)}
 const price=(quotes||[]).map(q=>({date:q.fecha,v:q.vl})).filter(q=>Array.isArray(q.v)&&q.v.length===4);
 return SPECS.map(spec=>{
  const c=found.get(spec.id);if(!c)return {...spec,c:null,calc:{state:'missing',note:found.has(spec.id)?'Hay más de una cartera con esta identificación.':'Cartera no identificada en los datos locales.'}};
  let data,latest,calc;
  try{
   if(spec.id==='robeco'){
    const asset=(c.fondos||[]).find(x=>String(x.isin||'').toUpperCase()==='LU0329355670')||((c.fondos||[]).length===1?c.fondos[0]:null);
    if(!asset||!(Number(asset.part)>0))throw Error('Faltan las participaciones de Robeco.');
    const closes=(quotes||[]).filter(q=>ok(q.otros?.[asset.id])&&q.otros[asset.id]>0&&q.fecha<=today).map(q=>({date:q.fecha,value:q.otros[asset.id]*Number(asset.part)})).sort((a,b)=>a.date.localeCompare(b.date));
    latest=closes.at(-1);
    const raw=flows.live(docs).filter(r=>r.account===c.id||r.to===c.id).filter(r=>r.kind!=='mark');
    // Históricos por VL x unidades actuales. Si hay cambios de unidades durante el periodo, se necesitan cierres reales.
    const buy=(asset.aportes||[]).some(a=>a.fecha>=START&&a.fecha<=today);
    if(buy||raw.some(r=>r.date>=START&&r.date<=today))calc={state:'missing',note:'Hay cambios de capital en Robeco; se necesitan saldos históricos reconciliados.'};
    else {calc=calculate({weights:spec.weights,closes,prices:price,today,frozenBase:bases[spec.id]});if(calc.base&&((asset.aportes||[]).some(a=>a.fecha>calc.base&&a.fecha<=today)||raw.some(r=>r.date>calc.base&&r.date<=today)))calc={state:'missing',base:calc.base,note:'Hay cambios de capital en Robeco desde la base; se necesitan saldos históricos reconciliados.'}}
   }else{
    data=flows.external(c,quotes,docs,today);
    latest=data.end?{date:data.end.date,value:data.end.money/100,legacy:!!data.end.legacy}:null;
    calc=calculate({weights:spec.weights,closes:data.closes.map(r=>({date:r.date,value:r.money/100,legacy:!!r.legacy,exactQuote:!!r.legacy&&(c.fondos||[]).length>0&&(c.fondos||[]).every(f=>quotes.some(q=>q.fecha===r.date&&ok(q.otros?.[f.id])&&q.otros[f.id]>0))})),flows:data.payments.map(r=>({date:r.date,value:r.money/100})),prices:price,today,frozenBase:bases[spec.id]});
   }
  }catch(e){calc={state:'missing',note:'No se pudieron conciliar los datos de esta cartera.'}}
  return {...spec,c,latest,calc};
 });
}
const api={START,END,BASE,APPROVAL,SPECS,getSpec,calculate,view};host.XpQuarantine=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
