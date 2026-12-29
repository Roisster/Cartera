const assert=require('node:assert/strict');
const S=require('../xp-shadow-s10.js');
const approx=(a,b)=>assert(Math.abs(a-b)<0.00001);
let q=S.preplan({values:[48000,18000,7000,27000],cents:[60000,0,0,0],w:.8});
assert(q.pairs.length>0);
assert(q.pairs.every(p=>p.i!==0));
assert(q.pairs.every(p=>p.cents>=100&&p.i!==p.j));
const w=[.64,.08,.08,.2],post=[48600,18000,7000,27000],total=100600;
const delta=post.map((p,i)=>p-total*w[i]);
const sent=[0,0,0,0],received=[0,0,0,0];
for(const p of q.pairs){sent[p.i]+=p.cents/100;received[p.j]+=p.cents/100;}
sent.forEach((v,i)=>assert(v<=Math.max(0,delta[i])+1e-7));
received.forEach((v,i)=>assert(v<=Math.max(0,-delta[i])+1e-7));
assert.equal(S.preplan({values:[640,80,80,200],cents:[6400,800,800,2000],w:.8}).pairs.length,0);
assert.equal(S.preplan({values:[48000,18000,7000,27000],cents:[60000,0,0,0],w:.8,miedo:true}).pairs.length,0);
// Artificial post-purchase price swing makes World overweight despite receiving cash.
// Official post-review can redirect other assets but never sell the new World buy.
const days=Array.from({length:25},(_,i)=>'2027-01-'+String(i+1).padStart(2,'0'));
const st=S.init({units:[9000,200,200,600],base:10000,w:.8});
let r={first:days[0],limit:'2027-02-01',marks:[1,1,1,1],amount:0,ip:1,vix:20,ops:Array.from({length:4},()=>days)};
let a=S.allocate(st,r);
let ps=S.schedule(st,r,8,a,[0,1,2,3].map(i=>({i,via:'N'})));
assert(ps.pairs.some(x=>x.i===0));
ps=S.schedule(st,{...r,excludeSources:[0]},8,a,[0,1,2,3].map(i=>({i,via:'N'})));
assert(!ps.pairs.some(x=>x.i===0));
console.log('PASS previsión conjunta y prohibición de traspasar desde compras de la misma nómina');
;(async()=>{
 const {cargar,cartera}=require('./app-simulada.cjs');
 const data=cartera({vl:{'2026-12-23':[10,10,10,10]}});
 Object.assign(data.s70meses['2026-12'],{partInicio:[4800,1800,700,2700],valores:[48000,18000,7000,27000],base:100000});
 const app=await cargar({datos:data,hoy:'2026-12-28T07:00:00Z'});
 app.t("X9.media=()=>({completo:true,v:20,mes:'2026-11',filas:[],total:21,n:21,conflictos:[],faltan:[]})");
 for(const [id,value] of [['pA','600'],['pMes75',app.t('mesIPCA75(sig())')],['pI','100'],['pEstado75','definitivo']]){app.$(id).value=value;await app.$(id).emite('input')}
 app.$('pConcilia75').checked=true;await app.$('pConcilia75').emite('input');
 const r=JSON.parse(app.t('JSON.stringify(candidato75(datos75()))'));
 assert(r.previo&&r.previo.pairs.length);
 assert(r.previo.pairs.every(p=>!r.compras.some(c=>c.a===p.i&&c.centimos>0)));
 assert(app.$('pSteps').innerHTML.includes('Traspasos previstos'));
 assert(!app.datos().s70meses['2027-01']);
 await app.$('pG').click();await app.espera();
 assert(app.datos().s70meses['2027-01']);
 assert(app.t('previoDelPlan(SM.at(-1),SM.length-1).pairs.length')>0);
 assert(app.$('xpSelectivoReal').innerHTML.includes('Traspasos previstos'));
 assert(!app.datos().s70meses['2027-01'].xpSelectivo);
 console.log('PASS vista del planificador real antes del registro, sin modificar datos');
})().catch(err=>{console.error(err);process.exit(1)});
