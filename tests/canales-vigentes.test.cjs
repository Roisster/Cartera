const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const src=fs.readFileSync(require('node:path').join(__dirname,'..','index.html'),'utf8');
let i=src.indexOf('function canalesVigentes180('),j=src.indexOf('\nfunction render(){',i);assert(i>=0&&j>i);
const ctx={Date,Number};vm.createContext(ctx);vm.runInContext(src.slice(i,j),ctx);
const n=s=>Date.parse(s)/86400000;
function g(id,daily,first,confirm,last){return Object.freeze({id,daily,first:n(first),confirm:n(confirm),last:n(last)})}
const groups=Object.freeze([
g('S antiguo',false,'2026-10-02','2026-10-09','2026-10-23'),
g('S vigente',false,'2026-10-16','2026-11-06','2026-11-13'),
g('S futuro',false,'2026-11-06','2026-11-27','2026-12-04'),
g('D antiguo',true,'2026-11-02','2026-11-04','2026-11-10'),
g('D vigente',true,'2026-11-10','2026-11-12','2026-11-17'),
g('D futuro',true,'2026-11-12','2026-11-20','2026-11-23')
]);
const pick=(groups,date)=>Array.from(ctx.canalesVigentes180(groups,date),x=>x.id);
assert.deepEqual(pick(groups,'2026-11-16'),['S vigente','D vigente']); // lunes sin nueva semana
assert.deepEqual(pick(groups,'2026-11-10'),['S vigente','D antiguo']);
assert.deepEqual(pick(groups,'2026-11-11'),['S vigente']); // ruptura/expiración: no se muestra ya
assert.deepEqual(pick(groups,'2026-11-19'),['S vigente']); // no mostrar futuro
assert.deepEqual(pick(groups,'2026-11-20'),['D futuro']); // nuevo viernes: semanal caducado
assert.deepEqual(pick(groups,'2026-11-27'),['S futuro']);
assert.deepEqual(pick(groups,'2026-10-09'),['S antiguo']);
assert.deepEqual(pick(groups,'2026-12-07'),['S futuro']); // aún no hay nuevo cierre semanal
assert.deepEqual(pick(groups,'2026-12-11'),[]);
assert.deepEqual(pick(groups,'sin fecha'),[]);
assert.equal(groups.length,6);
assert.match(src,/a\.visualTimeline\?\.\[channelCut\]/); // v91 visual: archived filter remains reproducible; new timeline selected at the exact cut
// The historic trace remains covered below. In the live fund view only C18 may mount.
const setup=src.slice(src.indexOf('function setup(q){'),src.indexOf('function canalesVigentes180('))
assert.match(setup,/fundDisplay104\(\);return true/)
assert.doesNotMatch(setup,/engine\.weekly|prepararCanales191/)
console.log('PASS: solo canales vigentes; cierre diario y semanal, sin anticipación, historial intacto.');
// The same archived exact-fund series used by R180. For every session, compare the
// display filter on the complete trace to the independent prefix-only engine.
const ei=src.indexOf('function giros177(input){'),ej=src.indexOf('const slot=document.createElement',ei);
assert(ei>=0&&ej>ei);vm.runInContext(src.slice(ei,ej)+'\nthis.engine=engine;',ctx);
const engine=ctx.engine;
function trace(dates,prices,daily){const draw=[];draw.events=[];engine.weekly(dates,prices,n(dates.at(-1)),draw,daily);return Array.from(draw,l=>({daily,first:l.first,confirm:l.start,last:l.last,k:l.ch.k,m:l.ch.m,d:l.ch.d,z:l.ch.z,base:l.base}))}
let checks=0,summary=[];
for(const [fund,set] of engine.sets.entries()){
 const prices=Array.from(set[0],x=>x[1]),dates=Array.from(set[0],x=>x[0]);const all=[...trace(dates,prices,true),...trace(dates,prices,false)];
 let before=all.length,active=0;
 for(let i=14;i<dates.length;i++){
  const t=dates.slice(0,i+1),p=prices.slice(0,i+1);
  const a=Array.from(ctx.canalesVigentes180(all,dates[i]),g=>[g.daily,g.first,g.confirm,g.k,g.m,g.d,g.z,g.base]);
  const b=Array.from(ctx.canalesVigentes180([...trace(t,p,true),...trace(t,p,false)],dates[i]),g=>[g.daily,g.first,g.confirm,g.k,g.m,g.d,g.z,g.base]);
  assert.deepEqual(a,b,'Canales distintos al recalcular solo los cierres disponibles '+fund+' '+dates[i]);assert(a.length<=2);checks++;
  if(i===dates.length-1)active=a.length;
 }
 summary.push({fund,archived:before,active});
}
assert(checks>1000);
console.log('PASS',checks,'contrastes temporales, cuatro fondos:',JSON.stringify(summary));
