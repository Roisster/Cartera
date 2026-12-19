/* Registro histórico local. Las entradas documentan dinero ya contabilizado. */
(function(host){
'use strict';
const cents=n=>Math.round(Number(n)*100),valid=d=>typeof d==='string'&&/^\d{4}-\d\d-\d\d$/.test(d)&&Number.isFinite(Date.parse(d))&&new Date(d).toISOString().slice(0,10)===d;
const types={in:'Aportación',out:'Retirada',move:'Traspaso interno',mark:'Saldo de cierre'};
function check(ok,msg){if(!ok)throw Error(msg)}
function amount(s){
 s=String(s).trim().replace(/\s|€/g,'');
 if(/^\d{1,3}(\.\d{3})+(,\d{1,2})?$/.test(s))s=s.replaceAll('.','');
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
   values.set(k,r.kind==='mark'?r.money:r.balance);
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
  let W=0,B=0,estimated=false,observed=true,used=false;
  for(const a of plans){
   const custom=values.get(key(a.id,f));
   if(!a.first||f<a.first){check(custom==null,'Registra antes la primera aportación a '+a.name+'.');continue}
   const diff=a.flows.get(f)||0,mark=custom??a.marks.get(f);
   a.net+=diff;
   if(mark!=null){
    check(Number.isSafeInteger(mark)&&mark>=0,'Saldo no válido en '+a.name);
    a.value=mark;a.priced=true;used=true;
   }else{
    a.value+=diff;if(diff){a.priced=false;used=true}
    if(a.value!==0&&!a.constant)observed=false;
   }
   check(a.value>=0,'Revisa el saldo de '+a.name+' antes de la retirada o del traspaso.');
   if(a.value&&!a.priced&&!a.constant)estimated=true;
   B+=a.net;W+=a.value;
  }
  if(!used)continue;
  if(!series.length)check(B>0&&W>0,'Empieza por una aportación externa con saldo positivo.');
  if(B!==previous&&!observed)provisional=true;
  const prev=series.at(-1),delta=B-previous;
  if(prev&&prev.W>0&&W-delta<0)throw Error('Revisa el cierre y el movimiento del '+f+'.');
  series.push({f,W:W/100,B:B/100,estimated,provisional:provisional||estimated,ledger:true});
  previous=B;
 }
 return {series,warnings,provisional,plans};
}
function sources({carts,summary,sn,sm,quotes,today}){
 const accounts=[];
 if(sn.length){
  const marks=new Map(sn.map(p=>[p.f,cents(p.W)])),flows=[];
  const buys=sm[0]?.comprasIniciales||[];
  if(buys.length&&buys.every(x=>valid(x.fechaEjecucion)&&x.fechaEjecucion<=sn[0].f&&Number(x.eurReal)>0)){
   for(const b of buys)flows.push([b.fechaEjecucion,cents(b.eurReal)]);
  }else flows.push([sn[0].f,cents(sn[0].B)]);
  for(let i=1;i<sn.length;i++)if(cents(sn[i].B)!==cents(sn[i-1].B))flows.push([sn[i].f,cents(sn[i].B)-cents(sn[i-1].B)]);
  accounts.push({id:'s70',name:'Núcleo S70',cost:cents(summary.find(x=>x.id==='s70')?.I??sn.at(-1).B),marks,flows});
 }
 for(const c of carts){
  const assets=c.fondos||[],cash=cents(c.liquidez?.importe||0),cashDate=c.liquidez?.fecha;
  const marks=new Map(),flows=[],prices=new Map(),constant=assets.length>0&&assets.every(x=>x.alt);
  const funded=new Set(),dates=new Set(quotes.map(q=>q.fecha));
  if(cash&&valid(cashDate))dates.add(cashDate);
  for(const x of assets){
   if(x.alt&&valid(x.alt.inicio))dates.add(x.alt.inicio);
   for(const b of x.aportes||[])if(valid(b.fecha))dates.add(b.fecha);
  }
  const lookup=new Map(quotes.map(q=>[q.fecha,q]));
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
      else flows.push([d,cents(x.coste||0)]);
     }
    }
    if(x.alt){if(d>=x.alt.inicio){sum+=Number(x.coste)||0;if(d===x.alt.inicio)changed=true}continue}
    if(!prices.has(x.id)){complete=false;continue}
    sum+=Number(x.part)*prices.get(x.id);
   }
   if(changed&&complete)marks.set(d,cents(sum)+(cashDate&&d<cashDate?0:cash));
  }
  const row=summary.find(x=>x.id===c.id),cost=cents(row?.I||0);
  if(cash)flows.push([cashDate||marks.keys().next().value||today,cash]);
  if(!flows.length&&cost)flows.push([today,cost]);
  if(row&&assets.some(x=>x.alt)&&cents(row.V+(row.R||0))!==[...marks.values()].at(-1))marks.set(today,cents(row.V+(row.R||0)));
  accounts.push({id:c.id,name:c.nombre,cost,flows,marks,constant});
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
const api={amount,validate,live,compute,sources,markup,mount};
host.XpFlows=api;if(typeof module!=='undefined')module.exports=api;
})(typeof window==='undefined'?globalThis:window);
