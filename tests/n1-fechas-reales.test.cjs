// N1: si el plan se registra tarde, el diario admite las fechas verdaderas de envío y ejecución, también en la copia y en las gráficas. Datos ficticios.
const test=require('node:test'),assert=require('node:assert/strict');
const {cargar,cartera,registra,toca}=require('./app-simulada.cjs');
const q=[10,10,10,10],mes='2027-01',J=x=>JSON.parse(JSON.stringify(x));
function base(){const h=cartera({vl:{'2026-12-07':q,'2026-12-18':q,'2026-12-28':q,'2026-12-29':q,'2026-12-30':q}});h.s70meses['2026-12'].fecha='2026-12-07';delete h.vl['2026-12-04'];return h}
const plan=a=>a.datos().s70meses[mes];
async function tarde(){const a=await cargar({datos:base(),hoy:'2027-01-04T09:00:00Z'});await registra(a,600,101);assert.equal(plan(a).fecha,'2026-12-30');return a}
test('N1 · plan registrado el 04/01: se apuntan el envío del 28/12 y la ejecución del 29/12',async()=>{
 const a=await tarde();await toca(a,mes,'ap0','env');
 assert.equal((await toca(a,mes,'ap0','envf',{ef:'2026-12-28',eh:'08:30'})).aviso,'');
 assert.equal(plan(a).hechos.ap0,'E:2026-12-28');assert.equal(plan(a).xpEnvios.ap0,Date.parse('2026-12-28T07:30:00Z'));
 await toca(a,mes,'ap0','liq',{eur:'600',n:'60',f:'2026-12-29'});
 assert.equal(plan(a).hechos.ap0,'L:2026-12-29');assert.equal(plan(a).mov.ap0[0].f,'2026-12-29');
 // Ese día las participaciones y lo invertido suben a la vez, sin escalón falso.
 assert.deepEqual(J(a.t('serieEuros().map(p=>[p.f,p.W,p.B])')),[['2026-12-07',4000,4000],['2026-12-18',4000,4000],['2026-12-28',4000,4000],['2026-12-29',4600,4600],['2026-12-30',4600,4600]]);
 assert.deepEqual(J(a.t('(()=>{const t=tramo99(inicio99(),VL.at(-1));return[t.gR,t.rR,t.okR]})()')),[0,0,true],'comprar no es ganar');
 assert.deepEqual(J(a.t('serieSha().map(p=>p.real)')),[4000,4000,4000,4000,4600],'la Sombra recibe la aportación en la fecha del plan');
 // La copia entra en otro móvil.
 const b=await cargar({hoy:'2027-01-04T09:00:00Z'});await b.importa(a.t('exportar()'));
 assert.equal(plan(b)?.hechos.ap0,'L:2026-12-29',b.$('dMsg').textContent);assert.equal(b.t('NOW.inv'),4600);
});
test('N1 · siguen fuera las fechas futuras, imposibles, anteriores al plan previo o al envío',async()=>{
 const a=await tarde();await toca(a,mes,'ap0','env');
 for(const ef of ['2027-01-05','2026-12-32','2026-02-30','','2026-12-06','2026-11-30']){assert.notEqual((await toca(a,mes,'ap0','envf',{ef,eh:''})).aviso,'','«'+ef+'»');assert.equal(plan(a).hechos.ap0,'E:2027-01-04')}
 await toca(a,mes,'ap0','envf',{ef:'2026-12-28',eh:''});
 for(const f of ['2026-12-27','2027-01-05','2026-12-32','']){assert.notEqual((await toca(a,mes,'ap0','liq',{eur:'600',n:'60',f})).aviso,'','«'+f+'»');assert.equal(plan(a).hechos.ap0,'E:2026-12-28')}
});
