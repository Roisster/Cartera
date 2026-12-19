// node --test proyeccion.test.cjs · sin cuentas, red ni datos personales
const t=require('node:test'),a=require('node:assert/strict'),xp=require('./proyeccion.js'),cat=require('./consenso-eur.json');
const date='2026-12-19',copy=x=>JSON.parse(JSON.stringify(x));
const p={cash:0,w:[1,0,0,0],alts:[],fees:0,hold:'prueba',total:100};
const history=Array.from({length:64},(_,i)=>[Math.sin(i)*.08,.04,.05,-.005]);
const near=(x,y)=>a.ok(Math.abs(x-y)<1e-10,x+' vs '+y);
t('medianas EUR, escenarios derivados, trayectoria común y vencimientos',()=>{
 const curve=xp.consensus(cat),s=xp.make(p,cat,date,{},history);
 a.equal(curve[1].source,5);a.equal(curve[3].source,5);near(curve[5].em,7.4);near(curve[10].em,6.4);
 for(const h of [1,3,5,10])near(xp.annual(s,h),h===10?5.15:6.4);
 a.equal(s.points.length,121);a.equal(s.points[120].d,'2036-12-19');
 a.equal(xp.step('2028-02-29',12),'2029-02-28');a.equal(xp.step('2027-01-31',1),'2027-02-28');
 a.deepEqual(s,xp.make(p,cat,date,{},history));
 a.ok(s.points.every(q=>q.hi>=q.lo&&q.lo>0));
});
t('sin USD, fechas posteriores, fuentes duplicadas, cobertura incoherente o tasas imposibles',()=>{
 for(const bad of [c=>c.currency='USD',c=>c.verified='2027-03-11',c=>c.equities[0].asOf='2027-01-01',c=>c.equities.pop(),c=>c.equities[0].world='5',c=>c.equities[0].basis='hedged',c=>c.equities[0].url='http://example.org/',c=>c.equities[0].manager=c.equities[1].manager,c=>c.bonds.high=-5]){
  const b=copy(cat);bad(b);a.throws(()=>xp.validate(b,date));
 }
 a.equal(xp.parseRate('4,2'),4.2);a.equal(xp.parseRate('0'),0);a.equal(xp.parseRate('  '),null);
 for(const x of ['-100','NaN','5 7','21qq','2000'])a.throws(()=>xp.parseRate(x));
});
t('revisión de 6 a 4 sin reescribir lo ya publicado, incluso el mismo día',()=>{
 const rates=x=>({1:x,3:x,5:x,10:x});
 const first=xp.make(p,cat,date,rates(6),history),before=JSON.stringify(first);
 const second=xp.make(p,cat,'2027-12-19',rates(4),history,first);
 near(second.points[0].v,1.06);near(second.points[12].v,1.06*1.04);
 a.deepEqual(xp.past([first,second],1),first.points.slice(0,12));
 const third=xp.make(p,cat,second.date,rates(3),history,second);
 near(third.points[0].v,1.06);a.equal(JSON.stringify(first),before);
 a.throws(()=>xp.make(p,cat,'2026-12-01',{},history,first));
 a.throws(()=>xp.make(p,cat,'2037-01-01',{},history,first));
});
t('efectivo, gastos, préstamo y cambio a bonos al vencimiento',()=>{
 const x={...p,w:[0,0,0,0],cash:1},s=xp.make(x,cat,date,{},history);
 near(s.points[120].hi,1);near(s.points[120].lo,1);
 near(xp.make({...p,fees:1},cat,date,{},history).points[12].v,1.064*.99);
 const y=xp.make({...x,cash:0,alts:[{rate:8,weight:1,end:date}]},cat,date,{},history);
 near(y.points[12].v,1.031);a.throws(()=>xp.make({...x,cash:1.02},cat,date,{},history));
});
