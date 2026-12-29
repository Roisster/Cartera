/* Visual-only XP-NEURAL Shadow. Real frozen weights and activations, isolated journal. */
(function(host){
'use strict';
let selected=0,chosen=null; // «chosen»: emisión que se revisa; null es la última
// Evaluación final 2025–26 (1.287 orígenes) frente a la subida típica: error de esta y ventaja de la red con su intervalo del 95 %. Maestro p. 302.
const FINAL=[[1.4775,-.0024,-.0188,.0149],[2.9626,.0257,-.0278,.0792],[1.4262,-.0323,-.0840,.0063],[.4459,.0086,-.0005,.0183]];
const signed=x=>{const v=Math.round(x*100)/100||0;return (v>0?'+':'')+v.toLocaleString('es-ES',{minimumFractionDigits:2,maximumFractionDigits:2}).replace('-','−')};
// Ancho real de la tarjeta: los textos de los gráficos se ven a su tamaño, sin encoger en el móvil.
let WIDE=340;
const measure=root=>{const w=root.clientWidth>120?root.clientWidth-34:(host.innerWidth||390)-70;WIDE=Math.round(Math.max(230,Math.min(720,w)))};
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
 const W=WIDE,step=27,bottom=34+step*(N-1),height=bottom+24,X=[62,62+(W-108)/3,62+2*(W-108)/3,W-46],Y=[pos(F,44,bottom-10),pos(H,38,bottom-4),[height*.36,height*.68],pos(N,34,bottom)],col=['Selección','Memoria','Atención','Salida'];
 let s='<svg class="xn-brain" viewBox="0 0 '+W+' '+height+'" role="img" aria-label="Actividad interna real de XP-NEURAL">';
 col.forEach((c,j)=>s+='<text x="'+X[j]+'" y="17" text-anchor="middle" class="xn-label">'+c+'</text>');
 function links(mat,a,b,color,threshold=.07,dash=false){let max=Math.max(1e-12,...mat.flat());for(let i=0;i<mat.length;i++)for(let j=0;j<mat[i].length;j++){let v=mat[i][j]/max;if(v<=threshold)continue;s+='<line x1="'+X[a]+'" y1="'+Y[a][i]+'" x2="'+X[b]+'" y2="'+Y[b][j]+'" stroke="'+color+'" stroke-width="'+(.25+2*v).toFixed(2)+'" opacity="'+(.07+.6*v).toFixed(2)+'" '+(dash?'stroke-dasharray="3 4"':'')+'/>'}}
 links(D,1,3,'var(--xn-blue)',.6,true);links(A,0,1,'var(--xn-teal)');links(B,1,2,'var(--xn-teal)');links(E,2,3,'var(--xn-gold)');
 const node=(a,i,r,c,opacity,label)=>'<circle cx="'+X[a]+'" cy="'+Y[a][i]+'" r="'+Math.min(12,r).toFixed(2)+'" fill="'+c+'" opacity="'+opacity.toFixed(2)+'" stroke="var(--xn-muted)" stroke-width=".55" pointer-events="none"/><circle class="xn-hit" cx="'+X[a]+'" cy="'+Y[a][i]+'" r="13" data-node="'+esc(label)+'" tabindex="0" role="button" aria-label="'+esc(label)+'"><title>'+esc(label)+'</title></circle>';
 const short=['1s','5s','15s','30s','60s','Vol20','Vol60','Máx60'];
 for(let i=0;i<F;i++){s+=node(0,i,3+20*v[i],'var(--xn-teal)',.45+Math.min(.55,3*v[i]),model.features[i]+' · '+pct(v[i]*100));s+='<text x="46" y="'+(Y[0][i]+4)+'" text-anchor="end" class="xn-small">'+short[i]+'</text>'}
 for(let i=0;i<H;i++)s+=node(1,i,3+5*Math.abs(h[i]),h[i]>=0?'var(--xn-teal)':'var(--xn-gold)',.48+.5*Math.abs(h[i]),'Memoria '+(i+1)+' · '+h[i].toFixed(3));
 for(let i=0;i<C;i++)s+=node(2,i,8+10*sum(ctx.slice(i*H,(i+1)*H).map(Math.abs))/H,'var(--xn-teal)',.95,'Atención '+(i+1)+' · máximo peso '+pct(Math.max(...f.att.map(r=>r[i]))*100));
 for(let i=0;i<N;i++){const a=f.pred[i][1];s+=node(3,i,3+Math.min(3,Math.abs(a)*4),a>=0?'var(--xn-gold)':'var(--xn-teal)',.92,'Horizonte +'+(i+1)+' · '+money(f.points[i][1]));s+='<text x="'+(X[3]+17)+'" y="'+(Y[3][i]+4)+'" class="xn-small">+'+(i+1)+'</text>'}
 return s+'</svg>';
}
const swatch=(c,dash)=>'<svg class="xn-swatch" viewBox="0 0 22 8" aria-hidden="true"><path d="M1 4H21" stroke="'+c+'" stroke-width="2.6" fill="none"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/></svg>';
const legend=a=>'<div class="xn-legend">'+a.map(([t,c,d])=>'<span>'+swatch(c,d)+esc(t)+'</span>').join('')+'</div>';
const REAL=['Real','var(--xn-ink)'],NET='var(--xn-gold)',FROZEN='var(--xn-teal)',TYPICAL='var(--xn-blue)';
// Marco común de los dos gráficos: escala de precios a la derecha y textos a tamaño real.
function frame(min,max,label){
 const W=WIDE,right=W-52,Y=v=>14+(max-v)*172/(max-min);let s='<svg viewBox="0 0 '+W+' 214" role="img" aria-label="'+esc(label)+'">';
 for(let j=0;j<4;j++){const v=min+(max-min)*j/3,y=Y(v);s+='<path d="M6 '+y.toFixed(1)+'H'+right+'" stroke="var(--xn-border)" fill="none"/><text x="'+(right+5)+'" y="'+(y+4).toFixed(1)+'" class="xn-small">'+esc(v.toLocaleString('es-ES',{maximumFractionDigits:max>=100?0:2}))+'</text>'}
 return {s,Y,right}
}
const bounds=(a,b)=>{const lo=Math.min(...a),hi=Math.max(...a),pad=Math.max((hi-lo)*.08,b*.001);return [lo-pad,hi+pad]};
function graph(f,points,frozen,drift){
 const past=f.recent.map(q=>q[1]),n=past.length,[min,max]=bounds(past.concat(points.flat(),frozen,drift),f.base),{s:head,Y,right}=frame(min,max,'Valores liquidativos conocidos y pronóstico para quince cierres: red, versión congelada y subida típica');
 const X=i=>6+i*(right-6)/(n+points.length-1),fmt=x=>x.toFixed(2),path=(arr,start)=>arr.map((v,i)=>(i?'L':'M')+fmt(X(start+i))+' '+fmt(Y(v))).join(' '),at=a=>path([f.base,...a],n-1);
 const lower=[f.base,...points.map(q=>q[0])],upper=[f.base,...points.map(q=>q[2])],line=(d,c,w,dash)=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'"'+(dash?' stroke-dasharray="'+dash+'"':'')+'/>';
 const poly=upper.map((v,i)=>fmt(X(n-1+i))+','+fmt(Y(v))).concat(lower.map((v,i)=>fmt(X(n-1+i))+','+fmt(Y(v))).reverse()).join(' ');
 let s=head+'<polygon points="'+poly+'" fill="var(--xn-gold)" opacity=".18"/>'+line('M'+fmt(X(n-1))+' 10V190','var(--xn-muted)',1,'3 4')+
  line(path(past,0),'var(--xn-ink)',2.4)+line(at(points.map(q=>q[1])),NET,3)+line(at(frozen),FROZEN,1.8,'6 4')+line(at(drift),TYPICAL,2,'2 4');
 s+='<text x="6" y="207" class="xn-small">'+esc(dd(f.recent[0][0]))+'</text><text x="'+fmt(X(n-1))+'" y="207" text-anchor="middle" class="xn-small">'+esc(dd(f.origin))+'</text><text x="'+right+'" y="207" text-anchor="end" class="xn-small">+15 cierres</text>';
 return s+'</svg>'+legend([['VL conocido','var(--xn-ink)'],['Red, con banda del 80 %',NET],['Congelada',FROZEN,'6 4'],['Subida típica 2004–14',TYPICAL,'2 4']]);
}
// Mismo pronóstico en cifras, a 5, 10 y 15 cierres.
function compare(base,points,frozen,drift){
 const row=(n,a)=>'<tr><th scope="row">'+n+'</th>'+[4,9,14].map(h=>'<td>'+signed(100*(a(h)/base-1))+' %</td>').join('')+'</tr>';
 return '<table class="xn-table"><thead><tr><th scope="col">Cambio previsto</th><th scope="col">+5</th><th scope="col">+10</th><th scope="col">+15</th></tr></thead><tbody>'+row('Red que aprende',h=>points[h][1])+row('Red congelada',h=>frozen[h])+row('Subida típica',h=>drift[h])+row('Sin cambio',()=>base)+'</tbody></table>';
}
const DIAS=['dom','lun','mar','mié','jue','vie','sáb'],dia=d=>DIAS[new Date(d).getUTCDay()]+' '+dd(d);
const monday=d=>{const t=new Date(d);t.setUTCDate(t.getUTCDate()-(t.getUTCDay()+6)%7);return t.toISOString().slice(0,10)};
// Trayectoria de una emisión: VL conocido, salidas de la red, su banda y el VL real según se publica.
function sessionGraph(e,past){
 const p=e.path,n=past.length,real=p.filter(q=>q.real!=null),[min,max]=bounds(past.map(q=>q[1]).concat(p.flatMap(q=>[q.lo,q.hi]),real.map(q=>q.real)),e.base),{s:head,Y,right}=frame(min,max,'Predicción a cinco sesiones emitida el '+dd(e.issued)+': trayectoria, banda del 80 % y VL real');
 const X=i=>8+i*(right-16)/(n+p.length-1),fmt=x=>x.toFixed(2),o=n-1,line=a=>a.map(([i,v],k)=>(k?'L':'M')+fmt(X(i))+' '+fmt(Y(v))).join(' ');
 const edge=k=>[[o,e.base],...p.map((q,i)=>[o+1+i,q[k]])],poly=[...edge('hi'),...edge('lo').reverse()].map(([i,v])=>fmt(X(i))+','+fmt(Y(v))).join(' ');
 // El real solo se une al último VL conocido si no falta ningún cierre entre medias.
 const known=p[0]?.real!=null?[[o,e.base]]:[];p.forEach((q,i)=>{if(q.real!=null)known.push([o+1+i,q.real])});
 let s=head+'<polygon points="'+poly+'" fill="var(--xn-gold)" opacity=".18"/><path d="M'+fmt(X(o))+' 10V190" stroke="var(--xn-muted)" stroke-dasharray="3 4" fill="none"/><path d="'+line(past.map((q,i)=>[i,q[1]]))+'" fill="none" stroke="var(--xn-ink)" stroke-width="2.2"/>'+
  '<path d="'+line(edge('mid'))+'" fill="none" stroke="'+NET+'" stroke-width="2.8"'+(e.kind==='replay'?' stroke-dasharray="5 3"':'')+'/>'+(known.length>1?'<path d="'+line(known)+'" fill="none" stroke="var(--xn-ink)" stroke-width="2.2"/>':'');
 p.forEach((q,i)=>{const x=fmt(X(o+1+i));s+='<circle cx="'+x+'" cy="'+fmt(Y(q.mid))+'" r="3.6" fill="'+(q.future?NET:'var(--card,#fff)')+'" stroke="'+NET+'" stroke-width="1.5"><title>'+esc(dia(q.date)+' · previsto '+money(q.mid)+' · de '+money(q.lo)+' a '+money(q.hi))+'</title></circle>';if(q.real!=null)s+='<circle cx="'+x+'" cy="'+fmt(Y(q.real))+'" r="3.6" fill="var(--xn-ink)"><title>'+esc(dia(q.date)+' · real '+money(q.real))+'</title></circle>'});
 s+='<text x="8" y="207" class="xn-small">'+dd(past[0][0])+'</text><text x="'+fmt(X(o))+'" y="207" text-anchor="middle" class="xn-small">'+dd(e.origin)+'</text><text x="'+fmt(X(n+p.length-1))+'" y="207" text-anchor="end" class="xn-small">'+dd(p.at(-1).date)+'</text>';
 return s+'</svg>'+legend([['VL real','var(--xn-ink)'],['Previsto (Q50), con banda de Q10 a Q90',NET,e.kind==='replay'?'5 3':'']])
}
function sessionPanel(list,series){
 if(!list.length)return '<p class="xn-warning">Aún no hay predicciones.</p>';
 const e=list.find(q=>q.issued+q.origin===chosen)||list.at(-1),week=monday(e.issued),weeks=[...new Set(list.map(q=>monday(q.issued)))],w=weeks.indexOf(week),five=e.path.filter(q=>q.future),same=e.path.filter(q=>!q.future);
 const go=(i,t,label)=>{const q=weeks[i]&&list.find(z=>monday(z.issued)===weeks[i]);return '<button type="button" class="xn-action" aria-label="'+label+'"'+(q?' data-xn-pick="'+q.issued+q.origin+'"':' disabled')+'>'+t+'</button>'};
 let h='<div class="xn-week">'+go(w-1,'‹','Semana anterior')+'<b>Semana del '+dd(week)+'</b>'+go(w+1,'›','Semana siguiente')+'</div><div class="xn-days">'+list.filter(q=>monday(q.issued)===week).map(q=>'<button type="button" data-xn-pick="'+q.issued+q.origin+'" aria-pressed="'+(q===e)+'">'+dia(q.issued)+(list.filter(z=>z.issued===q.issued).length>1?'<br>VL '+dd(q.origin):'')+'</button>').join('')+'</div>';
 h+='<p class="xn-kind xn-'+e.kind+'">'+(e.kind==='live'?'Emisión real del '+dd(e.issued)+' · modelo v'+e.version+' · no se modifica':'Reconstrucción: lo que la red original habría previsto el '+dd(e.issued)+'. No se emitió ese día')+'</p>';
 if(e.void)h+='<div class="xn-warning">Emisión anulada: después cambió algún VL con el que se calculó. Se enseña como se emitió, sin compararla.</div>';
 if(e.missing)h+='<div class="xn-warning">Falta el VL del '+dd(e.missing)+': los cierres siguientes no se comparan hasta tenerlo.</div>';
 h+=sessionGraph(e,series.filter(q=>q[0]<=e.origin).slice(-10).map(q=>q[0]===e.origin?[q[0],e.base]:q));
 h+='<table class="xn-table xn-five"><thead><tr><th scope="col">Sesión</th><th scope="col">Q10</th><th scope="col">Q50</th><th scope="col">Q90</th><th scope="col">Real</th></tr></thead><tbody>'+five.map(q=>'<tr><th scope="row">'+dia(q.date)+(q.date!==q.expected?' *':'')+'</th><td>'+num(q.lo)+'</td><td>'+num(q.mid)+'</td><td>'+num(q.hi)+'</td><td>'+(q.real==null?'—':num(q.real)+(q.real>=q.lo&&q.real<=q.hi?'':'<br>fuera'))+'</td></tr>').join('')+'</tbody></table>';
 if(five.some(q=>q.date!==q.expected))h+='<small>* El cierre llegó otro día del previsto al emitir: '+five.filter(q=>q.date!==q.expected).map(q=>dd(q.expected)+' → '+dd(q.date)).join(', ')+'.</small>';
 h+='<small>Las cinco salen a la vez de la red, desde el VL del '+dd(e.origin)+'.'+(same.length?' El punto hueco ('+same.map(q=>dd(q.date)).join(', ')+') es del día de la emisión o anterior: no cuenta como pronóstico.':'')+'</small>';
 return h
}
const num=v=>Number(v).toLocaleString('es-ES',{minimumFractionDigits:v<100?3:2,maximumFractionDigits:v<100?3:2});
function dailyGraph(rows){
 if(!rows.length)return '<p class="xn-warning">Sin cierres desde el 07/12</p>';
 const numbers=rows.flatMap(r=>[r.actual,r.pred,r.drift]).filter(Number.isFinite),[min,max]=bounds(numbers,Math.max(...numbers)),{s:head,Y,right}=frame(min,max,'VL real y VL previsto desde el 7 de diciembre de 2026');
 const X=i=>6+(right-6)*i/Math.max(1,rows.length-1),fmt=x=>x.toFixed(2);
 function path(filter,val){let d='',active=false;rows.forEach((r,i)=>{if(!filter(r)||!Number.isFinite(val(r))){active=false;return}d+=(active?'L':'M')+fmt(X(i))+' '+fmt(Y(val(r)))+' ';active=true});return d}
 let svg=head+'<path d="'+path(()=>true,r=>r.actual)+'" fill="none" stroke="var(--xn-ink)" stroke-width="2.3" stroke-linecap="round"/>'+
 '<path d="'+path(()=>true,r=>r.drift)+'" fill="none" stroke="var(--xn-blue)" stroke-width="1.8" stroke-dasharray="2 4"/>'+
 '<path d="'+path(r=>r.kind==='replay',r=>r.pred)+'" fill="none" stroke="var(--xn-gold)" stroke-width="2" stroke-dasharray="5 3"/>'+
 '<path d="'+path(r=>r.kind==='live',r=>r.pred)+'" fill="none" stroke="var(--xn-gold)" stroke-width="2.6"/>';
 rows.forEach((r,i)=>{if(Number.isFinite(r.pred))svg+='<circle cx="'+fmt(X(i))+'" cy="'+fmt(Y(r.pred))+'" r="2.4" fill="var(--xn-gold)"><title>'+esc(dd(r.date)+' · a +'+r.h+' cierres · previsto '+money(r.pred)+' · real '+money(r.actual))+'</title></circle>';if(i===0||i===rows.length-1||i===Math.floor(rows.length/2))svg+='<text x="'+fmt(X(i))+'" y="207" text-anchor="'+(i===0?'start':i===rows.length-1?'end':'middle')+'" class="xn-small">'+dd(r.date)+'</text>'});
 const live=rows.filter(r=>r.kind==='live'&&r.h),hs=[...new Set(live.map(r=>r.h))].sort((a,b)=>a-b);
 return svg+'</svg>'+legend([REAL,['Reconstruido (a +2)',NET,'5 3'],['Emitido'+(hs.length?' (a '+hs.map(h=>'+'+h).join(', ')+')':''),NET],['Subida típica',TYPICAL,'2 4']])+(live.length?'<small>Último emitido: '+dd(live.at(-1).date)+', a +'+live.at(-1).h+' cierres, desde el VL previo a su emisión.</small>':'');
}
function heat(model,f){
 const a=f.att.flat(),max=Math.max(...a),sz=WIDE/model.T,wd=(sz-1).toFixed(2);let s='<svg viewBox="0 0 '+WIDE+' 190" role="img" aria-label="Estados de doce neuronas por veinticuatro sesiones y atención de dos cabezas">';
 for(let i=0;i<model.H;i++)for(let t=0;t<model.T;t++){const v=f.mem[t][i];s+='<rect x="'+(t*sz)+'" y="'+(i*11)+'" width="'+wd+'" height="10" rx="1" fill="'+(v>=0?'var(--xn-teal)':'var(--xn-gold)')+'" opacity="'+(.08+.92*Math.abs(v))+'"><title>Memoria '+(i+1)+' · '+f.dates[t]+' · '+v.toFixed(3)+'</title></rect>'}
 for(let i=0;i<model.C;i++)for(let t=0;t<model.T;t++){const v=f.att[t][i];s+='<rect x="'+t*sz+'" y="'+(140+i*13)+'" width="'+wd+'" height="12" rx="1" fill="var(--xn-teal)" opacity="'+(.08+.92*v/max)+'"><title>Atención '+(i+1)+' · '+f.dates[t]+' · '+pct(v*100)+'</title></rect>'}
 return s+'<text x="0" y="183" class="xn-small">−23 cierres</text><text x="'+WIDE+'" y="183" text-anchor="end" class="xn-small">Último VL</text></svg>';
}
function mount(root,provide){
 if(!root||!host.XPNeuralModel||!host.XPNeural)return;let base=host.XPNeuralModel,X=host.XPNeural,inp=provide();
 if(!inp?.series||!inp.today){if(!root.innerHTML.trim()){root.classList.add('xpneural');root.innerHTML='<div class="xn-warning" role="status">Falta cargar el histórico de VL. Neural no calcula, aprende ni guarda nada hasta tenerlo completo.</div>'}return}
 measure(root);const store=host.localStorage,model=X.learn(store,base,inp.series,inp.today);
 const fs=inp.series.map((s,i)=>X.forecast(model,s,i,inp.today));const recs=fs.map(f=>X.issue(store,model,f,inp.today)); // Issue all four; selection never influences registration.
 const f=fs[selected],r=recs[selected],score=X.summary(store,base,selected,inp.series[selected],inp.today),L=model.learning;
 const audit=model.audit.find(x=>x.period==='real'&&x.fund===model.funds[selected]);
 let html='<div class="xn-head"><div><div class="xn-kicker">TFT · EXPERIMENTAL</div><h2>XP-NEURAL</h2></div><b class="xn-state">'+(f&&r?'Activo':f?'Sin registro':'Sin datos')+'</b></div><div class="xn-funds">'+model.funds.map((n,i)=>'<button type="button" data-xn-fund="'+i+'" aria-pressed="'+(i===selected)+'">'+esc(n)+'</button>').join('')+'</div>';
 // Avisos: ninguna emisión deja de contar en silencio.
 const warn=t=>html+='<div class="xn-warning" role="status">'+t+'</div>',closed=X.readClosed(store)[selected]||[];
 if(score.missing)warn('Falta el VL del '+dd(score.missing)+'. Los cierres siguientes no puntúan ni enseñan hasta tenerlo. Añádelo en Precios o confirma que el fondo no publicó. <button type="button" class="xn-action" data-xn-closed="'+score.missing+'">Ese día no hubo VL</button>');
 // Un VL corregido puede afectar a muchas emisiones: las que solo lo usaron como entrada van en un aviso.
 const input=score.void.filter(v=>v.why==='input').map(v=>v.issued).sort(),other=score.void.filter(v=>v.why!=='input');
 if(input.length)warn((input.length===1?'Emisión del '+dd(input[0])+' anulada':input.length+' emisiones anuladas, del '+dd(input[0])+' al '+dd(input.at(-1)))+': después cambió algún VL con el que se calcul'+(input.length===1?'ó. Se conserva, pero no puntúa ni enseña.':'aron. Se conservan, pero no puntúan ni enseñan.'));
 for(const v of other.slice(-3))warn('Emisión del '+dd(v.issued)+' anulada: '+(v.now?'el VL del '+dd(v.origin)+' pasó de '+money(v.base)+' a '+money(v.now):'ya no está el VL del '+dd(v.origin))+'. Se conserva, pero no puntúa ni enseña.');
 if(other.length>3)warn('Hay '+(other.length-3)+' emisiones anuladas más por el mismo motivo.');
 if(L.fixed&&score.void.some(v=>v.issued<L.fixed))warn('Lo que las emisiones anuladas enseñaran hasta el '+dd(L.fixed)+' ya es definitivo y no se rehace.');
 if(score.altered)warn(score.altered+(score.altered===1?' emisión no coincide':' emisiones no coinciden')+' con su huella. Se conserva sin puntuar ni enseñar.');
 if(L.late.length)warn('VL corregido cuando su aprendizaje ya era definitivo: '+L.late.map(dd).join(', ')+'. Esos pasos no se rehacen.');
 if(L.reset)warn('El aprendizaje guardado no coincide con su huella. Se parte de la versión congelada.');
 if(!L.ok||f&&!r&&!score.altered)warn('No se ha podido guardar el registro. Revisa el espacio del navegador. Tu cartera no depende de él.');
 if(f){
  // Solo cuenta como cambio una diferencia real, no el redondeo con que se guarda.
  const changed=!!r&&r.points.some((q,h)=>q.some((v,k)=>Math.abs(v/f.points[h][k]-1)>1e-7)),shown=changed||!r?f.points:r.points,z=X.frozen(base,f),d=X.drift(selected,f.base,f.scale);
  html+='<div class="xn-origin"><div><small>Último VL · '+dd(f.origin)+'</small><strong>'+money(f.base)+'</strong></div><div><small>Emisión</small><b>'+(r?dd(r.issued)+' · v'+r.version:'—')+'</b></div></div>'+
  (changed?'<div class="xn-warning">Vista recalculada · emisión original conservada</div>':'')+
  '<div class="xn-panel"><h3>Próximas 5 sesiones</h3>'+sessionPanel(X.sessions(base,store,selected,inp.series[selected],inp.today),inp.series[selected])+'</div>'+
  '<div class="xn-panel"><h3>Pronóstico · 15 cierres</h3>'+graph(f,shown,z,d)+compare(f.base,shown,z,d)+(L.version?'':'<small>La red aún no ha aprendido nada: coincide con la congelada.</small>')+'</div>'+
  '<div class="xn-panel"><h3>Cerebro</h3>'+brain(model,f)+'<div class="xn-nodeinfo" aria-live="polite">Activaciones reales · toca una neurona</div><div class="xn-heat"><div><small>Memoria · atención</small>'+heat(model,f)+'</div><div><small>Selección de variables</small>'+
  f.vs.at(-1).map((v,i)=>({v,label:model.features[i]})).sort((a,b)=>b.v-a.v).slice(0,4).map(q=>'<div class="xn-vrow"><span>'+esc(q.label)+'</span><b>'+pct(q.v*100)+'</b><i style="width:'+Math.min(100,q.v*100)+'%"></i></div>').join('')+'</div></div></div>';
 }else html+='<div class="xn-warning">Histórico insuficiente o desactualizado</div>';
 const daily=X.daily(base,store,selected,inp.series[selected],inp.today);
 html+='<div class="xn-panel"><h3>VL previsto frente al real</h3><small>Desde 07/12/2026</small>'+dailyGraph(daily)+'<small>La línea prevista parece ir detrás porque cada punto parte del VL de dos cierres antes y le suma un cambio pequeño. No es un adelanto del mercado. La gráfica de cinco sesiones enseña cada predicción entera desde su salida.</small></div>';
 const ds=L.delta||[],mx=Math.max(...ds,1e-12);
 html+='<div class="xn-panel"><h3>Aprendizaje diario · v'+L.version+'</h3><div class="xn-kpis"><div><small>Cierre aprendido</small><strong>'+(L.last?dd(L.last):'—')+'</strong></div><div><small>Resultados usados</small><strong>'+L.samples+'</strong></div><div><small>Δ pesos</small><strong>'+L.lastDelta.toFixed(3).replace('.',',')+'</strong></div></div><div class="xn-learning" aria-label="Cambios del último cierre por horizonte de salida">'+ds.map((v,i)=>'<div><i style="height:'+(v?Math.max(3,100*v/mx):0)+'%"></i><small>'+(i+1)+'</small></div>').join('')+'</div><small>Cambio del último cierre, por horizonte. En días laborables +1 queda vacío: su cierre es el del día de la emisión o anterior y no vale como pronóstico.</small></div>';
 const errors=(a)=>'<table class="xn-table"><tbody>'+a.map(([n,v])=>'<tr><th scope="row">'+n+'</th><td>'+pct(v)+'</td></tr>').join('')+'</tbody></table>';
 html+='<div class="xn-panel"><h3>Seguimiento real</h3><div class="xn-kpis"><div><small>Emisiones</small><strong>'+score.count+'</strong></div><div><small>Resultados</small><strong>'+score.n+'</strong></div><div><small>Dentro de banda</small><strong>'+pct(score.coverage==null?null:score.coverage*100)+'</strong></div></div><small>Error medio, menos es mejor</small>'+errors([['Red que aprende',score.mae],['Red congelada',score.frozen],['Subida típica 2004–14',score.drift],['Sin cambio',score.baseline]])+(closed.length?'<small>Días confirmados sin VL: '+closed.map(d=>dd(d)+' <button type="button" class="xn-action" data-xn-open="'+esc(d)+'" aria-label="Deshacer el '+dd(d)+'">Deshacer</button>').join(' ')+'</small>':'')+'</div>';
 if(audit){const [typical,gain,lo,hi]=FINAL[selected],verdict=(a,b)=>a>0?'gana la red':b<0?'pierde la red':'no demuestra diferencia';
  html+='<div class="xn-panel"><h3>Evaluación final · 2025–26</h3><small>Red congelada. La validación fue 2015–2017.</small>'+errors([['Red congelada',audit.mae],['Subida típica 2004–14',typical],['Sin cambio',audit.benchmark]])+
  '<small>Ventaja frente a la subida típica: '+signed(gain)+' puntos, intervalo del 95 % de '+signed(lo)+' a '+signed(hi)+': '+verdict(lo,hi)+'. Frente a no cambiar: '+signed(audit.gain)+', de '+signed(audit.ci95[0])+' a '+signed(audit.ci95[1])+': '+verdict(...audit.ci95)+'. Dentro de banda: '+pct(audit.coverage*100)+'.</small><small>Dirección a 1–5 sesiones, cuatro fondos: acierto equilibrado entre subidas y bajadas del 49,5 % en 2018–2021 y del 49,4 % en 2025–2026; el azar da un 50 %. Al entrenarla para no decir casi siempre «sube», deja de hacerlo, pero en 2025–2026 sigue en el azar. Por eso se conserva la red (Maestro, p. 307).</small></div>'}
 root.innerHTML=html;root.classList.add('xpneural');
 root.onclick=e=>{const b=e.target.closest('[data-xn-fund]');if(b){selected=+b.dataset.xnFund;chosen=null;mount(root,provide);return}
  const pick=e.target.closest('[data-xn-pick]');if(pick){chosen=pick.dataset.xnPick;mount(root,provide);return}
  const no=e.target.closest('[data-xn-closed]'),yes=e.target.closest('[data-xn-open]');if(no||yes){X.setClosed(store,selected,no?no.dataset.xnClosed:yes.dataset.xnOpen,!!no);mount(root,provide);return}
  const node=e.target.closest('[data-node]');if(node)root.querySelector('.xn-nodeinfo').textContent=node.dataset.node};
 root.onkeydown=e=>{if((e.key==='Enter'||e.key===' ')&&e.target.dataset.node){e.preventDefault();root.querySelector('.xn-nodeinfo').textContent=e.target.dataset.node}};
}
host.XPNeuralUI={mount};
})(window);
