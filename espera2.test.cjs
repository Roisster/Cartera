const test=require('node:test'),assert=require('node:assert/strict'),E=require('./espera2.js');
const MX=E.D.MX,VL=E.D.vl;
// Serie de VL con un cierre el día 27 de cada mes desde 12/2026; x = nivel de la cesta como fracción del máximo (null = sin cierre).
const serie=xs=>xs.map((x,i)=>x==null?null:{f:E.sm('2026-12',i)+'-27',vl:VL.map(v=>v*x*MX/E.D.L[9])}).filter(Boolean);
const rev=(xs,hoy='2030-01-01')=>E.revisar('2026-11',hoy,serie(xs)).slice(0,xs.length);
const cont=xs=>rev(xs).map(r=>r.cont).join(''),acc=xs=>rev(xs).map(r=>r.accion[0]||'-').join('');
test('Con tres señales seguidas vende en la tercera, no antes',()=>{assert.equal(cont([.84,.83,.82,.81]),'1230');assert.equal(acc([.84,.83,.82,.81]),'--S-')});
test('Si la señal cesa, el contador vuelve a 0 y la protección no se desarma',()=>{assert.equal(cont([.84,.83,.87,.84,.83,.82]),'120123');assert.equal(acc([.84,.83,.87,.84,.83,.82]),'-----S')});
test('Revisión N/D (sin cierre en los 7 días anteriores al 28): contador a 0, sin salida',()=>{
 const r=rev([.84,.83,null,.82]);assert.deepEqual(r.map(x=>x.ok),[true,true,false,true]);assert.equal(r.map(x=>x.cont).join(''),'1201')});
test('Vuelve cuando la cesta supera su media; solo se rearma en una revisión posterior con caída < 10 %',()=>{
 const xs=[.84,.83,.82,.95,.84,.95,.80];const r=rev(xs);assert.equal(r.map(x=>x.accion[0]||'-').join(''),'--SR---');assert.equal(r[3].armado,false);assert.equal(r[4].cont,0);assert.equal(r[5].armado,true)});
test('El día 28 cierra la revisión y no se usan VL del 28 en adelante',()=>{
 const S=[...serie([.84]),{f:'2026-12-28',vl:VL.map(v=>v*.5)}];
 assert.equal(E.revisar('2026-11','2026-12-27',S).length,0);const r=E.revisar('2026-11','2026-12-28',S);assert.equal(r.length,1);assert.equal(r[0].f,'2026-12-27');assert.ok(Math.abs(r[0].caida-.16)<1e-5)});
test('VIX: media del mes anterior a la revisión; sin 10 datos es N/D',()=>{
 assert.equal(E.vixMes('2026-11').f,'FRED');const z=n=>Array.from({length:n},(_,i)=>({f:'2027-01-'+String(i+1).padStart(2,'0'),v:31}));
 assert.equal(E.vixMes('2027-01',z(9),'2027-02-01'),null);assert.equal(E.vixMes('2027-01',z(10),'2027-02-01').v,31);assert.equal(E.vixMes('2027-01',z(20),'2027-01-31'),null)});
test('Cuota: VIX > 30 o caída ≥ 20 % llevan todo a bolsa solo con colchón ≥ 10 %',()=>{
 const h=[1600,200,200,500];for(const q of[E.cuota(600,h,2500,.05,31),E.cuota(600,h,2500,.20,15)]){assert.equal(q.x[3],0);assert.ok(Math.abs(q.x[0]-480)<1e-9)}
 assert.equal(E.cuota(600,h,2500,.05,30).miedo,false);const q=E.cuota(600,h,3500,.30,40);assert.ok(q.col<.10&&!q.miedo&&!q.contra);assert.equal(q.x[3],600);
 assert.ok(Math.abs(E.cuota(600,h,2500,.1,20).x.reduce((a,b)=>a+b)-600)<1e-9)});
