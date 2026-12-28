/* Registro histórico local. Las entradas documentan dinero ya contabilizado. */
(function(host){
'use strict';
const cents=n=>Math.round(Number(n)*100),valid=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
// Cierre común de seguimiento patrimonial, no cambia históricos ni estrategia.
const COMMON_BASE='2026-12-07';
const confirmedRecord=q=>!!q&&valid(q.fecha)&&!q.estimated&&!q.estimate&&!q.estimado&&!q.provisional&&!q.noClose&&!q.duplicateConflict&&q.conciliado!==false&&q.reconciled!==false;
const ownIndex=(q,i)=>Array.isArray(q?.propios)?q.propios.map(Number).includes(i):Array.isArray(q?.repetido)?!q.repetido.map(Number).includes(i):true;
const coreClose=q=>confirmedRecord(q)&&Array.isArray(q.vl)&&q.vl.length===4&&q.vl.every((v,i)=>Number.isFinite(+v)&&+v>0&&ownIndex(q,i));
const assetClose=(q,id)=>confirmedRecord(q)&&Number.isFinite(+q.otros?.[id])&&+q.otros[id]>0;
// Participaciones de un fondo en cada fecha. Una compra nueva no cambia las que había antes.
// partHist registra unidades documentadas. Los importes y los VL no prueban cuántas se compraron.
const r6=n=>Math.round(n*1e6)/1e6,cambios=x=>(Array.isArray(x.partHist)?x.partHist:[]).filter(h=>valid(h?.fecha)&&h.part!=null&&h.anterior!=null&&Number.isFinite(+h.part)&&Number.isFinite(+h.anterior));
const compras=x=>(Array.isArray(x.aportes)?x.aportes:[]).filter(b=>valid(b?.fecha));
function unidadesDe(x,quotes,saldo=false){
 const now=Number(x.part)||0,H=cambios(x);
 const dates=[...new Set(compras(x).filter(b=>+b.importe>0).map(b=>b.fecha))].sort();
 const sinUnidades=dates.slice(1).filter(d=>!H.some(h=>h.fecha===d&&h.part!==h.anterior)).at(-1);
 const u=d=>{
  if(saldo&&now===1&&!H.length)return 1;
  if(d<dates[0]&&!H.length)return 0;
  if(d<sinUnidades)return null;
  return Math.max(0,r6(H.reduce((n,h)=>h.fecha>d?n-(h.part-h.anterior):n,now)));
 };
 u.sabe=d=>u(d)!=null;
 return u;
}
// Lo invertido en el fondo hasta esa fecha.
function costeEn(x,d){
 const A=compras(x);if(A.length)return A.reduce((n,b)=>b.fecha<=d?n+Number(b.importe):n,0);
 return cambios(x).reduce((n,h)=>h.fecha>d?n-((+h.coste||0)-(+h.costeAnterior||0)):n,Number(x.coste)||0);
}
const types={in:'Aportación',out:'Retirada',move:'Traspaso interno',mark:'Saldo de cierre'};
function check(ok,msg){if(!ok)throw Error(msg)}
function amount(s){
 s=String(s).trim().replace(/\s|€/g,'');
 // El punto solo separa miles si delante hay un número de verdad: «0.500» no son 500 €.
 if(/^[1-9]\d{0,2}(\.\d{3})+(,\d{1,2})?$/.test(s))s=s.replaceAll('.','');
 check(!/[.,]\d{3,}$/.test(s),'El importe tiene más de dos decimales. Escríbelo en euros y céntimos, por ejemplo 1.234,56. No se ha guardado nada.');
 check(/^\d+(?:[.,]\d{1,2})?$/.test(s),'Usa un importe en euros con hasta dos decimales.');
 return cents(s.replace(',','.'));
}
function validate(r,today){
 check(r&&valid(r.date)&&r.date<=today,'Revisa la fecha. Debe ser válida y no futura.');
 check(Object.hasOwn(types,r.kind)&&typeof r.account==='string'&&r.account,'Selecciona una cartera.');
 check(Number.isSafeInteger(r.money)&&r.money>=(r.kind==='mark'?0:1)&&r.money<=1e13,'Revisa el importe.');
 check(r.kind!=='move'||typeof r.to==='string'&&r.to&&r.account!==r.to,'Elige dos carteras diferentes.');
 check(r.balance==null||Number.isSafeInteger(r.balance)&&r.balance>=0&&r.balance<=1e13,'Saldo no válido.');
}
const live=docs=>Object.entries(docs).filter(([,r])=>r&&!r.deleted).map(([id,r])=>({...r,id})).sort((a,b)=>a.date.localeCompare(b.date)||(a.ts||0)-(b.ts||0));
function compute(accounts,rows,today){
 const names=new Map(accounts.map(x=>[x.id,x.name])),manual=new Map(),values=new Map(),warnings=[],dates=new Set(),seen=new Set();
 const key=(a,d)=>JSON.stringify([a,d]);
 function post(id,d,n){
  check(names.has(id),'Una cartera del registro ya no está disponible. Revisa sus movimientos.');
  if(!manual.has(id))manual.set(id,new Map());
  const m=manual.get(id);m.set(d,(m.get(d)||0)+n);
 }
 for(const r of rows){
  validate(r,today);check(names.has(r.account),'Revisa la cartera del registro.');
  const sig=JSON.stringify([r.date,r.kind,r.account,r.to||'',r.money]);
  check(!seen.has(sig),'Ya existe ese movimiento. Agrupa los importes idénticos del mismo día.');seen.add(sig);
  dates.add(r.date);
  if(r.kind!=='mark')post(r.account,r.date,r.kind==='in'?r.money:-r.money);
  if(r.kind==='move')post(r.to,r.date,r.money);
  if(r.kind==='mark'||r.balance!=null){
   const k=key(r.account,r.date);check(!values.has(k),'Solo se admite un cierre por cartera y fecha.');
   const acc=accounts.find(a=>a.id===r.account);values.set(k,(r.kind==='mark'?r.money:r.balance)+(r.excludesCash&&acc?.cashAt?acc.cashAt(r.date):0));
  }
 }
 const plans=accounts.map(a=>{
  const flows=manual.get(a.id)||new Map();
  if(!manual.has(a.id))for(const [d,n] of a.flows)if(valid(d)&&d<=today)flows.set(d,(flows.get(d)||0)+n);
  const first=[...flows.keys()].sort()[0];
  if(first)for(const d of [...flows.keys(),...a.marks.keys()])if(valid(d)&&d>=first&&d<=today)dates.add(d);
  const net=[...flows.values()].reduce((s,n)=>s+n,0);
  if(manual.has(a.id)&&net!==a.cost)warnings.push({id:a.id,name:a.name,net,cost:a.cost});
  return {...a,flows,first,net:0,value:0,priced:false};
 });
 const series=[];let provisional=false,previous=0;
 for(const f of [...dates].sort()){
  let W=0,B=0,estimated=false,observed=true,used=false,hasMark=false;const byAccount={};
  for(const a of plans){
   const custom=values.get(key(a.id,f));
   if(!a.first||f<a.first){check(custom==null,'Registra antes la primera aportación a '+a.name+'.');continue}
   const diff=a.flows.get(f)||0,mark=custom??a.marks.get(f);
   a.net+=diff;
   if(mark!=null){
    check(Number.isSafeInteger(mark)&&mark>=0,'Saldo no válido en '+a.name);
    // El libro guarda efectivo en céntimos. Para sumar varias valoraciones se conservan
    // sus fracciones hasta el redondeo del patrimonio completo.
    a.fraccion=custom==null&&a.precise?.has(f)?a.precise.get(f)*100-mark:0;
    hasMark=true;a.value=mark;a.priced=true;a.lastClose=f;used=true;
   }else{
    a.value+=diff;if(diff){a.priced=false;used=true}
    if(a.value!==0&&!a.constant)observed=false;
   }
   check(a.value>=0,'Revisa el saldo de '+a.name+' antes de la retirada o del traspaso.');
   if(a.value&&!a.priced&&!a.constant)estimated=true;
   byAccount[a.id]={W:a.value/100,B:a.net/100,noClose:mark==null,lastClose:a.lastClose||null,estimated:!!(a.value&&mark==null&&!a.constant)};
   B+=a.net;W+=a.value+(a.fraccion||0);
  }
  if(!used)continue;
  W=Math.round(W);
  if(!series.length)check(B>0&&W>0,'Empieza por una aportación externa con saldo positivo.');
  if(B!==previous&&!observed)provisional=true;
  const prev=series.at(-1),delta=B-previous;
  if(prev&&prev.W>0&&W-delta<0)throw Error('Revisa el cierre y el movimiento del '+f+'.');
  series.push({f,byAccount,noClose:!hasMark,W:W/100,B:B/100,estimated,provisional:provisional||estimated,ledger:true});
  previous=B;
 }
 return {series,warnings,provisional,plans};
}
// The account's dated cash balances are internal, never additional contributions.
function cashAt(c,docs,d){
 if(!rawMode(c,docs))return c.liquidez?.fecha&&d<c.liquidez.fecha?0:cents(c.liquidez?.importe||0);
 const points=[];
 if(valid(c.liquidez?.fecha)&&Number.isFinite(+c.liquidez.importe))points.push([c.liquidez.fecha,cents(c.liquidez.importe),0]);
 for(const r of live(docs||{}).filter(r=>r.account===c.id&&r.kind==='in')){
  const m=r.detalleInicial||{},a=m.ajusteLiquidez;
  if(Number.isSafeInteger(m.liquidezIndicadaCentimos)&&m.liquidezIndicadaCentimos>=0)points.push([r.date,m.liquidezIndicadaCentimos,1]);
  if(valid(a?.fecha)&&Number.isSafeInteger(a.saldoFinalCentimos)&&a.saldoFinalCentimos>=0)points.push([a.fecha,a.saldoFinalCentimos,2]);
 }
 if(Array.isArray(c.liquidez?.historial))for(const x of c.liquidez.historial)if(valid(x.fecha)&&Number.isSafeInteger(x.centimos)&&x.centimos>=0)points.push([x.fecha,x.centimos,3]);
 // Explicit historical records take precedence over a legacy snapshot with uncertain date.
 const verified=points.filter(p=>p[2]>0);const use=verified.length?verified:points;
 const p=use.filter(p=>p[0]<=d).sort((a,b)=>a[0].localeCompare(b[0])||a[2]-b[2]).at(-1);
 return p?p[1]:!use.length?cents(c.liquidez?.importe||0):0;
}
const rawMode=(c,docs)=>c.tipo==='Roboadvisor'&&(c.liquidez?.valorSinEfectivo===true||live(docs||{}).some(r=>r.account===c.id&&Number.isSafeInteger(r.detalleInicial?.ajusteLiquidez?.saldoFinalCentimos)));
function sources({carts,summary,sn,sm,quotes,today,docs={}}){
 const accounts=[];
 if(sn.length){
  const marks=new Map(sn.map(p=>[p.f,cents(p.W)])),flows=[];
  const buys=sm[0]?.comprasIniciales||[];
  if(buys.length&&buys.every(x=>valid(x.fechaEjecucion)&&x.fechaEjecucion<=sn[0].f&&Number(x.eurReal)>0)){
   for(const b of buys)flows.push([b.fechaEjecucion,cents(b.eurReal)+cents(b.comision||0)]);
  }else flows.push([sn[0].f,cents(sn[0].B)]);
  for(let i=1;i<sn.length;i++)if(cents(sn[i].B)!==cents(sn[i-1].B))flows.push([sn[i].f,cents(sn[i].B)-cents(sn[i-1].B)]);
  accounts.push({id:'s70',name:'Núcleo S70',cost:cents(summary.find(x=>x.id==='s70')?.I??sn.at(-1).B),marks,precise:new Map(sn.map(p=>[p.f,p.W])),flows});
 }
 for(const c of carts){
  const assets=c.fondos||[],cash=cents(c.liquidez?.importe||0),cashDate=c.liquidez?.fecha;
  const marks=new Map(),precise=new Map(),flows=[],prices=new Map(),constant=assets.length>0&&assets.every(x=>x.alt);
  const funded=new Set(),dates=new Set(quotes.map(q=>q.fecha));
  if(cash&&valid(cashDate))dates.add(cashDate);
  for(const x of assets){
   if(x.alt&&valid(x.alt.inicio))dates.add(x.alt.inicio);
   if(x.alt)for(const r of x.alt.cobros||[])if(valid(r.fecha)&&r.fecha>=x.alt.inicio)dates.add(r.fecha);
   for(const b of x.aportes||[])if(valid(b.fecha))dates.add(b.fecha);
   if(!x.alt)for(const h of cambios(x))dates.add(h.fecha);
  }
  const lookup=new Map(quotes.map(q=>[q.fecha,q])),units=new Map(assets.map(x=>[x.id,unidadesDe(x,quotes,c.tipo==='Roboadvisor')]));
  for(const d of [...dates].sort()){
   if(d>today)continue;
   let changed=false,complete=true,sum=0;
   for(const x of assets){
    const price=lookup.get(d)?.otros?.[x.id],buys=(x.aportes||[]).filter(b=>valid(b.fecha));
    if(price>0){prices.set(x.id,price);changed=true}
    if(!funded.has(x.id)){
     const start=x.alt?.inicio||buys.map(b=>b.fecha).sort()[0];
     if(start?d>=start:prices.has(x.id)){
      funded.add(x.id);
      if(buys.length)for(const b of buys)flows.push([b.fecha,cents(b.importe)]);
      else{
       flows.push([d,cents(costeEn(x,d))]);
       if(!x.alt)for(const h of cambios(x))if(h.fecha>d)flows.push([h.fecha,cents((+h.coste||0)-(+h.costeAnterior||0))]);
      }
     }
    }
    if(x.alt){
     if(d>=x.alt.inicio){
      const cb=(x.alt.cobros||[]).filter(r=>valid(r.fecha)&&r.fecha>=x.alt.inicio&&r.fecha<=d&&['capital','interes','renta','salida'].includes(r.tipo)&&Number.isFinite(+r.importe)&&+r.importe>=0);
      const cap=cb.filter(r=>r.tipo==='capital').reduce((n,r)=>n+Number(r.importe),0);
      const vivo=cb.some(r=>r.tipo==='salida')?0:Math.max(0,Number(x.coste||0)-cap);
      sum+=vivo+cb.reduce((n,r)=>n+Number(r.importe),0);
      if(d===x.alt.inicio||cb.some(r=>r.fecha===d))changed=true;
     }
     continue;
    }
    // Un fondo cuenta desde que entra: antes no puede dejar sin cierre a los demás de su cartera.
    if(!funded.has(x.id))continue;
    if(!prices.has(x.id)){complete=false;continue}
    const u=units.get(x.id)(d);
    if(u==null){complete=false;continue}
    if(cambios(x).some(h=>h.fecha===d)&&u===0)changed=true;
    sum+=u*prices.get(x.id);
   }
   if(changed&&complete&&assets.some(x=>funded.has(x.id))){
    const cash=cashAt(c,docs,d);marks.set(d,cents(sum)+cash);
    if(c.tipo!=='Roboadvisor')precise.set(d,sum+cash/100);
   }
  }
  // Same exact dated roboadvisor closes used by Cartera and Cuarentena.
  if(c.tipo==='Roboadvisor'){
   for(const d of marks.keys())if(d>=COMMON_BASE)marks.delete(d);
   for(const r of external(c,quotes,docs,today,true).closes)if(r.date>=COMMON_BASE&&r.confirmed)marks.set(r.date,r.money);
  }
  const row=summary.find(x=>x.id===c.id),cost=c.tipo==='Roboadvisor'&&assets.length&&!rawMode(c,docs)?cash+assets.reduce((n,x)=>n+cents(costeEn(x,today)),0):cents(row?.I||0);
  if(cash)flows.push([cashDate||marks.keys().next().value||today,cash]);
  if(!flows.length&&cost)flows.push([today,cost]);
  // Dated actual receipts are already in marks; never assign cumulative receipts to today.
  accounts.push({id:c.id,name:c.nombre,cost,flows,marks,precise,constant,cashAt:d=>cashAt(c,docs,d)});
 }
 return accounts;
}
const markup=`<details id="flowBook"><summary>Movimientos históricos <span id="flowCount"></span></summary>
<p>Registra dinero que ya figura en tu cartera. Completa todos los ingresos de cada cartera que edites. Los datos se usan en Evolución y se incluyen en la copia local.</p>
<div id="flowEditor">
<label>Movimiento<select id="flowKind">${Object.entries(types).map(([k,v])=>'<option value="'+k+'">'+v+'</option>').join('')}</select></label>
<label>Fecha<input id="flowDate" type="date"></label>
<label id="flowAccountLabel"><span id="flowWhat">Cartera</span><select id="flowAccount"></select></label>
<label id="flowDest" hidden>Destino<select id="flowTo"></select></label>
<label><span id="flowLabel">Importe (€)</span><input id="flowMoney" type="text" inputmode="decimal" placeholder="0,00"></label>
<label id="flowEnd">Saldo al cierre de esa cartera (€) · opcional<input id="flowBalance" type="text" inputmode="decimal" placeholder="Después del movimiento"></label>
</div>
<p id="flowHelp"></p><div id="flowPreview" aria-live="polite"></div>
<div class="flowBtns"><button type="button" id="flowSave">Guardar movimiento</button><button type="button" id="flowCancel" hidden>Cancelar</button></div>
<p id="flowStatus" role="status"></p><div id="flowRows"></div></details><p id="flowNotice" hidden></p>`;
function mount({$,esc,fd,e2,today,read,accounts,save,redraw}){
 let editing='',expected='',pending=null,busy=false;
 const msg=t=>$('flowStatus').textContent=t;
 const euros=n=>e2(n/100);
 const fields=['flowAccount','flowTo','flowKind','flowDate','flowMoney','flowBalance'];
 function draft(){
  const kind=$('flowKind').value;
  return {date:$('flowDate').value,kind,account:$('flowAccount').value,to:kind==='move'?$('flowTo').value:'',money:amount($('flowMoney').value),balance:kind==='mark'||!$('flowBalance').value.trim()?null:amount($('flowBalance').value)};
 }
 function preview(){
  const k=$('flowKind').value;
  $('flowDest').hidden=k!=='move';$('flowEnd').hidden=k==='mark';
  $('flowWhat').textContent=k==='move'?'Origen':'Cartera';
  $('flowLabel').textContent=k==='mark'?'Saldo total (€)':'Importe (€)';
  $('flowHelp').textContent=k==='move'?'El traspaso no cambia el capital total. El saldo opcional corresponde al origen.':k==='mark'?'Incluye el efectivo. Este cierre solo se usa en la gráfica.':'Si falta el cierre, se estima el saldo con la última valoración y el movimiento.';
  const box=$('flowPreview');box.textContent='';pending=null;$('flowSave').disabled=true;
  if(!$('flowMoney').value||!$('flowDate').value)return;
  try{
   const docs=read(),r=draft(),acc=accounts();
   const trial=compute(acc,[...live(docs).filter(x=>x.id!==editing),r],today());
   const q=trial.series.find(p=>p.f===r.date);
   check(q,'Revisa la fecha y la cartera.');
   const diff=trial.warnings.find(x=>x.id===r.account);
   box.textContent='Vista previa · '+fd(r.date)+' · Aportado neto '+e2(q.B)+' · Patrimonio '+e2(q.W)+(q.estimated?' (estimado)':'')+(diff?' · '+diff.name+' pendiente de conciliar '+euros(diff.cost-diff.net):'');
   pending={r,raw:JSON.stringify(docs)};$('flowSave').disabled=busy;
  }catch(err){box.textContent=err.message}
 }
 function reset(){
  editing='';expected='';$('flowMoney').value=$('flowBalance').value=$('flowDate').value='';
  $('flowSave').textContent='Guardar movimiento';$('flowCancel').hidden=true;preview();
 }
 function refresh(){
  const acc=accounts(),docs=read(),rows=live(docs),names=new Map(acc.map(x=>[x.id,x.name]));
  const options=acc.map(a=>'<option value="'+esc(a.id)+'">'+esc(a.name)+'</option>').join('');
  for(const id of ['flowAccount','flowTo']){
   const select=$(id),v=select.value;
   if(select._options!==options){select.innerHTML=options;select._options=options;if(names.has(v))select.value=v}
  }
  $('flowDate').max=today();$('flowCount').textContent=rows.length?' · '+rows.length:'';
  $('flowRows').innerHTML=rows.slice().reverse().map((r,i)=>`<div class="flowRow"><div><strong>${esc(types[r.kind]||'Revisar')} · ${esc(euros(r.money))}</strong><small>${esc(fd(r.date))} · ${esc(names.get(r.account)||'Sin cartera')}${r.kind==='move'?' → '+esc(names.get(r.to)||'Sin destino'):''}${r.balance!=null?' · Cierre '+esc(euros(r.balance)):''}</small></div><div><button type="button" data-edit="${i}">Editar</button><button type="button" data-del="${i}">Eliminar</button></div></div>`).join('');
  $('flowRows')._rows=rows.reverse();
  if(!acc.length)msg('Añade una cartera para registrar su historia.');
  else if($('flowStatus').textContent.startsWith('Añade una cartera'))msg('');
  preview();
 }
 async function commit(id,row,raw){
  check(!busy,'Guardando…');busy=true;$('flowSave').disabled=true;
  try{
   await save(id,{...row,ts:Date.now()},raw);
   reset();refresh();redraw();msg(row.deleted?'Movimiento eliminado.':'Guardado. Consulta «Todo» para ver el recorrido completo.');
  }finally{busy=false;preview()}
 }
 for(const id of fields)$(id).oninput=$(id).onchange=()=>{msg('');preview()};
 $('flowSave').onclick=async()=>{
  try{
   check(pending,'Revisa el movimiento.');
   check(!editing||expected===pending.raw,'Los datos han cambiado. Abre otra vez el movimiento.');
   const id=editing||'m'+crypto.randomUUID().replaceAll('-','');
   await commit(id,pending.r,pending.raw);
  }catch(err){msg(err.message)}
 };
 $('flowCancel').onclick=()=>{reset();msg('')};
 $('flowRows').onclick=async e=>{
  const b=e.target.closest('button');if(!b||busy)return;
  try{
   const r=$('flowRows')._rows[Number(b.dataset.edit??b.dataset.del)],docs=read();
   check(r&&docs[r.id]?.ts===r.ts,'Vuelve a abrir la lista.');
   if(b.dataset.del!=null){
    if(!host.confirm('¿Eliminar este movimiento del '+fd(r.date)+' del histórico? Las posiciones no cambiarán.'))return;
    const rest=live(docs).filter(x=>x.id!==r.id);
    if(rest.length)compute(accounts(),rest,today());
    await commit(r.id,{deleted:true},JSON.stringify(docs));return;
   }
   editing=r.id;expected=JSON.stringify(docs);
   $('flowAccount').value=r.account;$('flowTo').value=r.to||'';$('flowDate').value=r.date;$('flowKind').value=r.kind;
   $('flowMoney').value=String(r.money/100).replace('.',',');$('flowBalance').value=r.balance==null?'':String(r.balance/100).replace('.',',');
   $('flowSave').textContent='Guardar cambios';$('flowCancel').hidden=false;msg('');preview();$('flowDate').focus();
  }catch(err){msg(err.message)}
 };
 refresh();return {refresh};
}
// fechada: cada cierre con las participaciones de su día (gráficas). Sin ella, con las de hoy (valor actual de la cartera).
function external(c,quotes,docs,today,fechada=false){
 const entries=live(docs).filter(r=>r.account===c.id||r.to===c.id);
 const cash=cents(c.liquidez?.importe||0),assets=c.fondos||[],last=new Map(),prices=new Map(),units=new Map(assets.map(a=>[a.id,fechada?unidadesDe(a,quotes,true):Object.assign(()=>a.part,{sabe:d=>!(a.aportes||[]).some(b=>b.fecha>d)})]));
 for(const q of [...quotes].sort((a,b)=>a.fecha.localeCompare(b.fecha))){
  if(q.fecha>today)continue;
  let changed=false;
  for(const a of assets)if(q.otros?.[a.id]>0){prices.set(a.id,q.otros[a.id]);changed=true}
  if(changed&&prices.size===assets.length){
   const sum=assets.reduce((s,a)=>s+units.get(a.id)(q.fecha)*prices.get(a.id),0);
   // A registered exact dated market value is a close, not an estimate.
   // Legacy denotes storage format only; never equate it with estimated.
   const exact=assets.length>0&&assets.every(a=>assetClose(q,a.id)&&Number.isFinite(+a.part)&&+a.part>0&&(+a.part===1||(units.get(a.id).sabe(q.fecha)&&!entries.some(r=>r.kind!=='mark'&&r.date>q.fecha))));
   if(q.fecha>=COMMON_BASE&&!exact)continue;
   const cash=cashAt(c,docs,q.fecha);
   last.set(q.fecha,{date:q.fecha,money:cents(sum)+cash,raw:cents(sum),cash,legacy:true,confirmed:exact,source:exact?'vl':'arrastre'});
  }
 }
 const payments=[];
 for(const r of entries){
  if(r.kind!=='mark')payments.push({...r,money:r.kind==='in'||r.to===c.id?r.money:-r.money});
  if(r.account===c.id&&(r.kind==='mark'||r.balance!=null)){
   const raw=r.kind==='mark'?r.money:r.balance,money=raw+(r.excludesCash?cashAt(c,docs,r.date):0),old=last.get(r.date);
   // The manual close has priority; conflicting independent representations are not silently certified.
   const conflict=!!(old?.confirmed&&old.money!==money)||!!(old&&!old.legacy&&old.money!==money);
   last.set(r.date,{...r,raw:r.excludesCash?raw:null,money,confirmed:!conflict,conflict,source:'movimientos'});
  }
 }
 const closes=[...last.values()].sort((a,b)=>a.date.localeCompare(b.date));
 const net=payments.reduce((n,r)=>n+r.money,0),end=closes.at(-1);
 const pending=payments.filter(r=>!end||r.date>end.date);
 return {payments,closes,net,end,pending,value:(end?.money||0)+pending.reduce((n,r)=>n+r.money,0)};
}
// UI only: a deposit is not a gain. Use dated capital and confirmed closes.
function profitPoints({payments,closes}){
 return closes.filter(p=>p.confirmed&&payments.some(r=>r.date<=p.date)).map(p=>({date:p.date,value:(p.money-payments.reduce((n,r)=>n+(r.date<=p.date?r.money:0),0))/100}));
}
function profitGraph(points,fd,e2,esc){
 if(!points.length)return '<p class="small">Sin cierres confirmados con aportaciones.</p>';
 const nums=points.map(p=>p.value),min=Math.min(0,...nums),max=Math.max(0,...nums),pad=Math.max(1,(max-min)*.12),lo=min-pad,hi=max+pad;
 const start=Date.parse(points[0].date),span=Date.parse(points.at(-1).date)-start,X=d=>span?12+277*(Date.parse(d)-start)/span:150,Y=n=>12+128*(hi-n)/(hi-lo),zero=Y(0);
 const sign=v=>v>0?'+'+e2(v):e2(v),col=v=>v>=0?'var(--ok)':'var(--bad)';let svg='';
 for(const v of [...new Set([min,0,max])])svg+='<path d="M12 '+Y(v)+'H289" stroke="var(--line)" '+(v===0?'stroke-dasharray="4 3"':'')+'/><text x="338" y="'+(Y(v)+4)+'" text-anchor="end">'+esc(sign(v))+'</text>';
 for(let i=1;i<points.length;i++){
  const a=points[i-1],b=points[i],x=X(a.date),xx=X(b.date),y=Y(a.value),yy=Y(b.value);
  const area=(x,y,xx,yy,n)=>'<path d="M'+x+' '+zero+'L'+x+' '+y+'L'+xx+' '+yy+'L'+xx+' '+zero+'Z" fill="'+col(n)+'" opacity=".20"/>';
  if(a.value*b.value<0){const m=x+(xx-x)*(-a.value)/(b.value-a.value);svg+=area(x,y,m,zero,a.value)+area(m,zero,xx,yy,b.value)}else svg+=area(x,y,xx,yy,a.value||b.value);
 }
 svg+='<path d="'+points.map((p,i)=>(i?'L':'M')+X(p.date)+' '+Y(p.value)).join('')+'" stroke="var(--ink)" stroke-width="2.3" fill="none" stroke-linejoin="round"/>';
 for(const p of points)svg+='<circle cx="'+X(p.date)+'" cy="'+Y(p.value)+'" r="'+(p===points.at(-1)?3.7:1.5)+'" fill="'+(p===points.at(-1)?col(p.value):'var(--ink)')+'"><title>'+esc(fd(p.date)+' · '+sign(p.value))+'</title></circle>';
 svg+='<text x="12" y="163">'+esc(fd(points[0].date))+'</text>'+(span?'<text x="338" y="163" text-anchor="end">'+esc(fd(points.at(-1).date))+'</text>':'');
 return '<svg viewBox="0 0 342 170" class="rProfitGraph" role="img" aria-label="Beneficio en euros frente al capital aportado">'+svg+'</svg>';
}
function accountGraph(c,data,fd,e2,esc){
 const {end,net,payments,value}=data;
 if(!end)return '<div class="rGraph"><h3>Beneficio</h3><p class="small">La gráfica aparecerá con el primer cierre.</p></div>';
 const pnl=value-net,known=payments.length>0,sign=v=>(v>0?'+':'')+e2(v),cls=pnl>=0?'ok':'bad';
 return '<div class="rGraph"><span class="small">Valor actual · '+esc(fd(end.date))+'</span><div class="big">'+esc(e2(value/100))+'</div>'+(known?'<div class="rKpi"><span>'+esc(e2(net/100))+' aportados</span><strong class="'+cls+'">'+esc(sign(pnl/100))+(net>0?' · '+esc((pnl/net*100).toLocaleString('es-ES',{maximumFractionDigits:2}))+' %':'')+'</strong></div>':'')+'<h3>Beneficio</h3>'+profitGraph(profitPoints(data),fd,e2,esc)+'</div>';
}
// Update the dated cash record, not deposits or units. Preserve the existing schema.
function cashUpdate(c,date,money,today,docs){
 check(valid(date)&&date<=today,'Revisa la fecha.');check(Number.isSafeInteger(money)&&money>=0&&money<=1e13,'Revisa el importe.');
 const prev=c.liquidez||{},history=(prev.historial||[]).slice();
 // A legacy account stores one cash snapshot; don't rewrite its past.
 if(!rawMode(c,docs)){check(!prev.fecha||date>=prev.fecha,'Usa una fecha igual o posterior al saldo anterior.');return {...c,liquidez:{...prev,importe:money/100,fecha:date}}}
 // Preserve the previous dated snapshot if it was the only source.
 if(valid(prev.fecha)&&Number.isFinite(+prev.importe)&&!history.length&&!live(docs).some(r=>r.account===c.id&&(r.detalleInicial?.ajusteLiquidez||Number.isSafeInteger(r.detalleInicial?.liquidezIndicadaCentimos))))history.push({fecha:prev.fecha,centimos:cents(prev.importe)});
 const list=history.filter(h=>h.fecha!==date).concat({fecha:date,centimos:money}).sort((a,b)=>a.fecha.localeCompare(b.fecha));
 const n={...c,liquidez:{...prev,historial:list}};
 n.liquidez.importe=cashAt(n,docs,today)/100;n.liquidez.fecha=[prev.fecha,date,...list.map(h=>h.fecha)].filter(valid).sort().at(-1);return n;
}
function panel({box,c,quotes,read,save,accounts,today,fd,e2,esc,refresh,saveCash}){
 const docs=read(),raw=JSON.stringify(docs),data=external(c,quotes,docs,today());
 if(box.dataset.key===JSON.stringify([c.id,raw,data.closes,c.nombre,c.liquidez]))return;
 box.dataset.key=JSON.stringify([c.id,raw,data.closes,c.nombre,c.liquidez]);
 box.innerHTML='<h2>'+esc(c.nombre)+'</h2>'+accountGraph(c,data,fd,e2,esc);
 if(rawMode(c,docs)&&data.end){const cash=cashAt(c,docs,data.end.date);box.insertAdjacentHTML('beforeend','<div class="rKpi"><span>Fondos <b>'+esc(e2((data.end.money-cash)/100))+'</b></span><span>Efectivo <b>'+esc(e2(cash/100))+'</b></span></div>');}
 function section(kind,title,list){
  const closing=kind==='mark',rawInput=closing&&rawMode(c,docs),part=document.createElement('article');
  box.append(part);if(part.dataset)part.dataset.rKind=kind;
  part.innerHTML='<h3>'+title+'</h3><div class="big">'+(closing?(data.end?e2(data.end.money/100):'—'):data.payments.length?e2(data.net/100):'—')+'</div>'+

   '<form class="frm"><div class="rFields"><label>Fecha<input type="date" required max="'+today()+'"></label><label>'+ (closing?(rawInput?'Valor de fondos (sin efectivo)':'Saldo total (con efectivo)'):'Importe (€)') +'<input inputmode="decimal" required placeholder="0,00"></label></div><button type="submit">'+(closing?'Guardar cierre':'Guardar aportación')+'</button> <button type="button" class="sec" hidden>Cancelar</button></form><p role="status" class="small"></p><div class="rRows"></div>';
  const [date,money,submit,cancel]=part.querySelector('form').elements,form=date.form,status=part.querySelector('[role=status]'),rows=part.lastElementChild;
  let editing=null,busy=false;
  const label=submit.textContent;
  function reset(){editing=null;form.reset();cancel.hidden=true;submit.textContent=label;status.textContent=''}
  cancel.onclick=reset;
  for(const r of list.slice().reverse()){
   const line=document.createElement('div');line.className='rLine';rows.append(line);
   line.innerHTML='<span>'+esc(fd(r.date))+(r.legacy?(r.confirmed?' · cierre VL':' · anterior'):(!closing&&r.kind!=='in'?' · '+types[r.kind]:''))+'</span><b>'+esc(e2(r.money/100))+'</b>';
   if(!r.legacy&&r.kind!==kind)continue;
   const b=document.createElement('button');b.type='button';b.className='sec';b.textContent=r.legacy?'Revisar':'Editar';line.append(b);
   b.onclick=()=>{editing=r;date.value=r.date;money.value=((rawInput?(r.raw??r.money-cashAt(c,docs,r.date)):r.money)/100).toFixed(2).replace('.',',');cancel.hidden=false;submit.textContent='Guardar cambio';money.focus()};
  }
  if(closing&&list.some(r=>r.legacy&&!r.confirmed))part.insertAdjacentHTML('beforeend','<p class="small">Los registros antiguos sin VL completo del mismo día no son cierres confirmados.</p>');
  form.onsubmit=async ev=>{
   ev.preventDefault();if(busy)return;
   try{
    check(box.isConnected&&(part.parentNode===box||box.contains(part)),'Abre otra vez la cartera.');
    const row={account:c.id,kind,date:date.value,money:amount(money.value),ts:Date.now()};
    if(rawInput)row.excludesCash=true;
    validate(row,today());
    const same=closing&&list.find(r=>r.date===row.date);
    if(same&&same!==editing){
     check(!editing,'Ya hay un cierre para esa fecha.');
     check(same.legacy||same.kind==='mark','Edita el saldo asociado al movimiento en Inicio.');
     if(!confirm('¿Sustituir el cierre de '+fd(row.date)+' de '+e2(same.money/100)+' por '+e2((row.money+(row.excludesCash?cashAt(c,docs,row.date):0))/100)+'?'))return;
    }
    const original=editing||same;
    if(original?.detalleInicial)row.detalleInicial=original.detalleInicial;
    if(original){row.revisiones=[...(original.revisiones||[]),{date:original.date,money:original.money,raw:original.raw??null,excludesCash:!!original.excludesCash,ts:original.ts||null}];}
    if(original?.balance!=null&&kind==='in'){
     check(original.date===row.date,'Cambia la fecha y el saldo asociados en Inicio.');row.balance=original.balance;
    }
    const id=original?.id||'m'+crypto.randomUUID().replaceAll('-','');
    compute(accounts(),live({...docs,[id]:row}),today());
    busy=true;submit.disabled=true;
    await save(id,row,raw);refresh();
    const result=box.querySelector('.rSaved');if(result)result.textContent='Guardado.';else box.querySelectorAll('[role=status]')[closing?1:0].textContent='Guardado.';
   }catch(e){status.textContent=e.message}
   finally{busy=false;submit.disabled=false}
  };
 }
 section('in','Aportaciones',data.payments);
 section('mark','Cierres',data.closes);
 // Native sheet preserves the existing edit and submit handlers.
 if(typeof box.querySelector!=='function')return;
 const sections=[...box.querySelectorAll('article[data-r-kind]')];
 const cash=document.createElement('article');cash.dataset.rKind='cash';cash.innerHTML='<h3>Efectivo</h3><div class="big">'+esc(e2(cashAt(c,docs,today())/100))+'</div><form class="frm"><div class="rFields"><label>Fecha<input type="date" required max="'+today()+'"></label><label>Saldo (€)<input inputmode="decimal" required placeholder="0,00"></label></div><button type="submit">Guardar efectivo</button></form><p class="small" role="status"></p>';
 const cashForm=cash.querySelector('form');cashForm.elements[0].value=today();cashForm.elements[1].value=String(cashAt(c,docs,today())/100).replace('.',',');
 cashForm.onsubmit=async ev=>{ev.preventDefault();const msg=cash.querySelector('[role=status]');try{check(typeof saveCash==='function','No disponible.');check(box.isConnected&&box.contains(cash),'Reabre la cartera.');const next=cashUpdate(c,cashForm.elements[0].value,amount(cashForm.elements[1].value),today(),docs);cashForm.elements[2].disabled=true;await saveCash(c,next,raw);refresh();const status=box.querySelector('.rSaved');if(status)status.textContent='Guardado.'; }catch(e){msg.textContent=e.message}finally{cashForm.elements[2].disabled=false}};
 sections.push(cash);
 const dlg=document.createElement('dialog');dlg.className='rSheet';dlg.innerHTML='<div class="rSheetHead"><h2>Registrar movimiento</h2><button class="sec" type="button" aria-label="Cerrar">×</button></div><div class="rTabs" role="group" aria-label="Tipo de registro"><button type="button" data-kind="in">Aportación</button><button type="button" data-kind="mark">Cierre</button><button type="button" data-kind="cash">Efectivo</button></div><div class="rSheetBody"></div>';
 const body=dlg.querySelector('.rSheetBody');sections.forEach(p=>body.append(p));box.append(dlg);
 function select(k){sections.forEach(p=>p.hidden=p.dataset.rKind!==k);dlg.querySelectorAll('[data-kind]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.kind===k)))}
 dlg.querySelector('.rSheetHead button').onclick=()=>dlg.close();dlg.querySelectorAll('[data-kind]').forEach(b=>b.onclick=()=>select(b.dataset.kind));
 const controls=document.createElement('div');controls.className='rRegister';controls.innerHTML='<span>Aportaciones <b>'+esc(e2(data.net/100))+'</b></span><button type="button">+ Registrar</button><p class="small rSaved" role="status"></p>';box.append(controls);controls.querySelector('button').onclick=()=>{select('in');dlg.showModal()};
}

const api={COMMON_BASE,ownIndex,unidadesDe,costeEn,confirmedRecord,coreClose,assetClose,accountGraph,profitGraph,profitPoints,cashUpdate,external,panel,amount,validate,live,compute,sources,markup,mount,cashAt,rawMode};
host.XpFlows=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
