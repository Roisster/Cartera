/* Visual-only XP-NEURAL Shadow. Real frozen weights and activations, isolated journal. */
(function(host){
'use strict';
let selected=0;
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const money=v=>Number(v).toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:4})+' €';
const pct=v=>v==null?'—':Number(v).toLocaleString('es-ES',{maximumFractionDigits:2})+' %';
const dd=d=>d.slice(8,10)+'/'+d.slice(5,7);
const pos=(n,a,b)=>Array.from({length:n},(_,i)=>a+(b-a)*i/(n-1));
const sum=a=>a.reduce((s,v)=>s+v,0);
function brain(model,f){
 const {F,H,C,N,weights:p}=model,x=f.X.at(-1),v=f.vs.at(-1),h=f.mem.at(-1),ctx=Array.from({length:C},(_,j)=>Array.from({length:H},(_,k)=>sum(f.mem.map((r,t)=>r[k]*f.att[t][j])))).flat();
 const u=h.concat(ctx).map((w,j)=>w*f.gate[j]);
 const A=Array.from({length:F},(_,j)=>Array.from({length:H},(_,k)=>Math.abs(x[j]*v[j]*F)*sum(Array.from({length:4},(_,q)=>Math.abs(p.l[j][q*H+k])))));
 const B=Array.from({length:H},(_,j)=>Array.from({length:C},(_,k)=>sum(f.mem.map(r=>Math.abs(r[j]*p.a[j][k])))/f.mem.length));
 const E=Array.from({length:C},(_,j)=>Array.from({length:N},(_,k)=>sum(Array.from({length:H},(_,i)=>Math.abs(u[H+j*H+i]*p.o[H+j*H+i][3*k])))));
 const D=Array.from({length:H},(_,j)=>Array.from({length:N},(_,k)=>Math.abs(u[j]*p.o[j][3*k])));
 const X=[38,149,260,371],Y=[pos(F,42,255),pos(H,39,259),[92,205],pos(N,34,264)],col=['Selección','Memoria','Atención','Salida'];
 let s='<svg class="xn-brain" viewBox="0 0 420 300" role="img" aria-label="Actividad interna real de XP-NEURAL">';
 col.forEach((c,j)=>s+='<text x="'+X[j]+'" y="17" text-anchor="middle" class="xn-label">'+c+'</text>');
 function links(mat,a,b,color,threshold=.07,dash=false){let max=Math.max(1e-12,...mat.flat());for(let i=0;i<mat.length;i++)for(let j=0;j<mat[i].length;j++){let v=mat[i][j]/max;if(v<=threshold)continue;s+='<line x1="'+X[a]+'" y1="'+Y[a][i]+'" x2="'+X[b]+'" y2="'+Y[b][j]+'" stroke="'+color+'" stroke-width="'+(.25+2*v).toFixed(2)+'" opacity="'+(.07+.6*v).toFixed(2)+'" '+(dash?'stroke-dasharray="3 4"':'')+'/>'}}
 links(D,1,3,'var(--xn-blue)',.6,true);links(A,0,1,'var(--xn-teal)');links(B,1,2,'var(--xn-teal)');links(E,2,3,'var(--xn-gold)');
 const node=(a,i,r,c,opacity,label)=>'<circle cx="'+X[a]+'" cy="'+Y[a][i]+'" r="'+r.toFixed(2)+'" fill="'+c+'" opacity="'+opacity.toFixed(2)+'" stroke="var(--xn-muted)" stroke-width=".55" data-node="'+esc(label)+'" tabindex="0" role="button" aria-label="'+esc(label)+'"><title>'+esc(label)+'</title></circle>';
 const short=['1s','5s','15s','30s','60s','Vol20','Vol60','Máx60'];
 for(let i=0;i<F;i++){s+=node(0,i,3+20*v[i],'var(--xn-teal)',.45+Math.min(.55,3*v[i]),model.features[i]+' · '+pct(v[i]*100));s+='<text x="24" y="'+(Y[0][i]+3)+'" text-anchor="end" class="xn-small">'+short[i]+'</text>'}
 for(let i=0;i<H;i++)s+=node(1,i,3+5*Math.abs(h[i]),h[i]>=0?'var(--xn-teal)':'var(--xn-gold)',.48+.5*Math.abs(h[i]),'Memoria '+(i+1)+' · '+h[i].toFixed(3));
 for(let i=0;i<C;i++)s+=node(2,i,8+10*sum(ctx.slice(i*H,(i+1)*H).map(Math.abs))/H,'var(--xn-teal)',.95,'Atención '+(i+1)+' · máximo peso '+pct(Math.max(...f.att.map(r=>r[i]))*100));
 for(let i=0;i<N;i++){const a=f.pred[i][1];s+=node(3,i,3+Math.min(3,Math.abs(a)*4),a>=0?'var(--xn-gold)':'var(--xn-teal)',.92,'Horizonte +'+(i+1)+' · '+money(f.points[i][1]));if(i===0||i===4||i===9||i===14)s+='<text x="385" y="'+(Y[3][i]+3)+'" class="xn-small">+'+(i+1)+'</text>'}
 return s+'</svg>';
}
function graph(f,points=f.points){
 const past=f.recent.map(q=>q[1]),n=past.length,all=past.concat(points.flat()),lo=Math.min(...all),hi=Math.max(...all),pad=Math.max((hi-lo)*.08,f.base*.001),min=lo-pad,max=hi+pad;
 const X=i=>7+i*345/(n+points.length-1),Y=v=>14+(max-v)*162/(max-min),fmt=x=>x.toFixed(2);
 const path=(arr,start)=>arr.map((v,i)=>(i?'L':'M')+fmt(X(start+i))+' '+fmt(Y(v))).join(' ');
 const lower=[f.base,...points.map(q=>q[0])],upper=[f.base,...points.map(q=>q[2])],mid=[f.base,...points.map(q=>q[1])];
 let s='<svg viewBox="0 0 420 208" role="img" aria-label="Valores liquidativos conocidos y pronóstico probabilístico para quince cierres">';
 for(let j=0;j<4;j++){let v=min+(max-min)*j/3,y=Y(v);s+='<path d="M7 '+y+'H353" stroke="var(--xn-border)" fill="none"/><text x="359" y="'+(y+3)+'" class="xn-small">'+esc(v.toLocaleString('es-ES',{maximumFractionDigits:2}))+'</text>'}
 const poly=upper.map((v,i)=>fmt(X(n-1+i))+','+fmt(Y(v))).concat(lower.map((v,i)=>fmt(X(n-1+i))+','+fmt(Y(v))).reverse()).join(' ');
 s+='<polygon points="'+poly+'" fill="var(--xn-gold)" opacity=".18"/><path d="'+path(upper,n-1)+'" stroke="var(--xn-gold)" stroke-dasharray="3 4" fill="none" opacity=".65"/><path d="'+path(lower,n-1)+'" stroke="var(--xn-gold)" stroke-dasharray="3 4" fill="none" opacity=".65"/>';
 s+='<path d="'+path(past,0)+'" fill="none" stroke="var(--xn-ink)" stroke-width="2.4" stroke-linecap="round"/><path d="'+path(mid,n-1)+'" fill="none" stroke="var(--xn-gold)" stroke-width="2.5"/><path d="M'+X(n-1)+' 10V180" stroke="var(--xn-muted)" stroke-dasharray="3 4"/>';
 s+='<text x="7" y="199" class="xn-small">'+esc(dd(f.recent[0][0]))+'</text><text x="'+X(n-1)+'" y="199" text-anchor="middle" class="xn-small">'+esc(dd(f.origin))+'</text><text x="352" y="199" text-anchor="end" class="xn-small">+15 cierres</text>';
 return s+'</svg>';
}
function dailyGraph(rows){
 if(!rows.length)return '<p class="xn-warning">Sin cierres desde el 07/12</p>';
 const numbers=rows.flatMap(r=>[r.actual,r.pred]).filter(Number.isFinite),min0=Math.min(...numbers),max0=Math.max(...numbers),extra=Math.max((max0-min0)*.10,max0*.001),min=min0-extra,max=max0+extra;
 const X=i=>7+345*i/Math.max(1,rows.length-1),Y=v=>14+(max-v)*162/(max-min),fmt=x=>x.toFixed(2);
 let svg='<svg viewBox="0 0 420 208" role="img" aria-label="VL real y VL previsto diariamente desde 7 diciembre de 2026">';
 for(let j=0;j<4;j++){let v=min+(max-min)*j/3,y=Y(v);svg+='<path d="M7 '+y+'H353" stroke="var(--xn-border)" fill="none"/><text x="359" y="'+(y+3)+'" class="xn-small">'+esc(v.toLocaleString('es-ES',{maximumFractionDigits:2}))+'</text>'}
 function path(filter,val){let d='',active=false;rows.forEach((r,i)=>{if(!filter(r)||!Number.isFinite(val(r))){active=false;return}d+=(active?'L':'M')+fmt(X(i))+' '+fmt(Y(val(r)))+' ';active=true});return d}
 svg+='<path d="'+path(()=>true,r=>r.actual)+'" fill="none" stroke="var(--xn-ink)" stroke-width="2.3" stroke-linecap="round"/>'+
 '<path d="'+path(r=>r.kind==='replay',r=>r.pred)+'" fill="none" stroke="var(--xn-gold)" stroke-width="2" stroke-dasharray="4 3"/>'+
 '<path d="'+path(r=>r.kind==='live',r=>r.pred)+'" fill="none" stroke="var(--xn-gold)" stroke-width="2.3"/>';
 rows.forEach((r,i)=>{if(Number.isFinite(r.pred))svg+='<circle cx="'+X(i)+'" cy="'+Y(r.pred)+'" r="2" fill="var(--xn-gold)"><title>'+esc(r.date+' · '+money(r.pred)+' · real '+money(r.actual))+'</title></circle>';if(i===0||i===rows.length-1||i===Math.floor(rows.length/2))svg+='<text x="'+X(i)+'" y="199" text-anchor="'+(i===0?'start':i===rows.length-1?'end':'middle')+'" class="xn-small">'+dd(r.date)+'</text>'});
 return svg+'</svg><div class="xn-legend"><span>━ Real</span><span>┄ Reconstruido</span><span>━ Emitido</span></div>';
}
function heat(model,f){
 const x=f.mem.flat(),a=f.att.flat(),max=Math.max(...a),sz=10;let s='<svg viewBox="0 0 250 155" role="img" aria-label="Estados de doce neuronas por veinticuatro sesiones y atención de dos cabezas">';
 for(let i=0;i<model.H;i++)for(let t=0;t<model.T;t++){const v=f.mem[t][i];s+='<rect x="'+(t*sz)+'" y="'+(i*9)+'" width="9" height="8" rx="1" fill="'+(v>=0?'var(--xn-teal)':'var(--xn-gold)')+'" opacity="'+(.08+.92*Math.abs(v))+'"><title>Memoria '+(i+1)+' · '+f.dates[t]+' · '+v.toFixed(3)+'</title></rect>'}
 for(let i=0;i<model.C;i++)for(let t=0;t<model.T;t++){const v=f.att[t][i];s+='<rect x="'+t*sz+'" y="'+(116+i*9)+'" width="9" height="8" rx="1" fill="var(--xn-teal)" opacity="'+(.08+.92*v/max)+'"><title>Atención '+(i+1)+' · '+f.dates[t]+' · '+pct(v*100)+'</title></rect>'}
 return s+'<text x="0" y="149" class="xn-small">−23</text><text x="240" y="149" text-anchor="end" class="xn-small">Último VL</text></svg>';
}
function mount(root,provide){
 if(!root||!host.XPNeuralModel||!host.XPNeural)return;let base=host.XPNeuralModel,X=host.XPNeural,inp=provide();if(!inp?.series||!inp.today)return;
 const model=X.learn(host.localStorage,base,inp.series,inp.today);
 const fs=inp.series.map((s,i)=>X.forecast(model,s,i,inp.today));const recs=fs.map(f=>X.issue(host.localStorage,model,f,inp.today)); // Issue all four; selection never influences registration.
 const f=fs[selected],r=recs[selected],score=X.summary(host.localStorage,model,selected,inp.series[selected],inp.today);
 const audit=model.audit.find(x=>x.period==='real'&&x.fund===model.funds[selected]);
 let html='<div class="xn-head"><div><div class="xn-kicker">TFT · EXPERIMENTAL</div><h2>XP-NEURAL</h2></div><b class="xn-state">'+(f&&r?'Activo':f?'Sin registro':'Sin datos')+'</b></div><div class="xn-funds">'+model.funds.map((n,i)=>'<button type="button" data-xn-fund="'+i+'" aria-pressed="'+(i===selected)+'">'+esc(n)+'</button>').join('')+'</div>';
 if(f){
  const changed=r&&JSON.stringify(r.points)!==JSON.stringify(f.points);
  html+='<div class="xn-origin"><div><small>Último VL · '+dd(f.origin)+'</small><strong>'+money(f.base)+'</strong></div><div><small>Emisión</small><b>'+(r?dd(r.issued)+' · v'+(r.version||0):'—')+'</b></div></div>'+
  (changed?'<div class="xn-warning">Vista recalculada · emisión original conservada</div>':'')+
  '<div class="xn-panel"><h3>Pronóstico · 15 cierres</h3>'+graph(f,changed?f.points:(r?.points||f.points))+'<div class="xn-legend"><span>━ VL conocido</span> <span>━ Central · banda 80 %</span></div></div>'+
  '<div class="xn-panel"><h3>Cerebro</h3>'+brain(model,f)+'<div class="xn-nodeinfo" aria-live="polite">Activaciones reales · toca una neurona</div><div class="xn-heat"><div><small>Memoria · atención</small>'+heat(model,f)+'</div><div><small>Selección de variables</small>'+
  f.vs.at(-1).map((v,i)=>({v,label:model.features[i]})).sort((a,b)=>b.v-a.v).slice(0,4).map(q=>'<div class="xn-vrow"><span>'+esc(q.label)+'</span><b>'+pct(q.v*100)+'</b><i style="width:'+Math.min(100,q.v*100)+'%"></i></div>').join('')+'</div></div></div>';
 }else html+='<div class="xn-warning">Histórico insuficiente o desactualizado</div>';
 const daily=X.daily(base,host.localStorage,selected,inp.series[selected],inp.today);
 html+='<div class="xn-panel"><h3>VL previsto frente al real</h3><small>Desde 07/12/2026</small>'+dailyGraph(daily)+'</div>';
 const L=model.learning,ds=L.delta||[],mx=Math.max(...ds,1e-12);
 html+='<div class="xn-panel"><h3>Aprendizaje diario · v'+L.version+'</h3><div class="xn-kpis"><div><small>Cierre aprendido</small><strong>'+(L.last?dd(L.last):'—')+'</strong></div><div><small>Resultados usados</small><strong>'+L.samples+'</strong></div><div><small>Δ pesos</small><strong>'+L.lastDelta.toFixed(3)+'</strong></div></div><div class="xn-learning" aria-label="Cambios por horizonte de salida">'+ds.map((v,i)=>'<div><i style="height:'+(v?Math.max(3,100*v/mx):0)+'%"></i><small>'+(i+1)+'</small></div>').join('')+'</div><small>'+(L.ok?'Ajuste de las conexiones de salida':'Registro de aprendizaje no disponible')+'</small></div>';
 html+='<div class="xn-panel"><h3>Seguimiento real</h3><div class="xn-kpis"><div><small>Resultados</small><strong>'+score.n+'</strong></div><div><small>Error red</small><strong>'+pct(score.mae)+'</strong></div><div><small>Dentro banda</small><strong>'+pct(score.coverage==null?null:score.coverage*100)+'</strong></div></div><small>Referencia sin cambio · '+pct(score.baseline)+'</small></div>';
 if(audit)html+='<div class="xn-panel"><h3>Validación · 2025–26</h3><div class="xn-kpis"><div><small>Error red</small><strong>'+pct(audit.mae)+'</strong></div><div><small>Sin cambio</small><strong>'+pct(audit.benchmark)+'</strong></div><div><small>Dentro banda</small><strong>'+pct(audit.coverage*100)+'</strong></div></div></div>';
 root.innerHTML=html;root.classList.add('xpneural');
 root.onclick=e=>{const b=e.target.closest('[data-xn-fund]');if(b){selected=+b.dataset.xnFund;mount(root,provide);return}const node=e.target.closest('[data-node]');if(node)root.querySelector('.xn-nodeinfo').textContent=node.dataset.node};
 root.onkeydown=e=>{if((e.key==='Enter'||e.key===' ')&&e.target.dataset.node){e.preventDefault();root.querySelector('.xn-nodeinfo').textContent=e.target.dataset.node}};
}
host.XPNeuralUI={mount};
})(window);
