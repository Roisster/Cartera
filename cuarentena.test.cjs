const assert=require('node:assert/strict');
const flows=require('./movimientos.js'),q=require('./cuarentena.js');
const base=q.BASE,year='2027-12-07',end=q.END,mid='2027-03-01';
const near=(x,v)=>assert(Math.abs(x-v)<1e-8,x+' != '+v);
function sample(a,b,d=year,today=d){
 const closes=[{date:base,value:1000},{date:d,value:1000+a*10}];
 return q.calculate({today,closes,benchmark:{rows:[{date:base,value:100},{date:d,value:100+b}]}});
}
for(const [a,b,pass] of [[6,5,true],[5.99999,5,false],[-1,-5,false],[0,-3,false],[.01,-1,true],[1,0,true],[2,4,false],[4,4,false],[-100,-1,false]]){
 const m=q.monitor(sample(a,b));assert.equal(m.pass,pass);near(m.annualPP,a-b);
}
assert.equal(q.monitor(sample(50,0,'2027-12-06')).annualPP,null);
assert.equal(q.monitor(sample(4,2,mid)).pass,null);
assert.equal(q.monitor(sample(2,1.1,mid)).label,'Por encima');
assert.equal(q.monitor(sample(1,2,mid)).label,'Por debajo');
assert.equal(q.monitor(sample(2,1,mid,year)).pass,null);
assert.equal(q.review(sample(9,1,end),end),null);
for(const [a,b] of [[6,5],[6.2,5],[-2,-5],[0,-4],[20,18]]){
 const r=sample(a,b,end,'2028-01-02'),m=q.monitor(r);
 const expected=100*((1+a/100)**(365/389)-(1+b/100)**(365/389));
 near(m.annualPP,expected);assert.equal(m.pass,a>0&&expected>=1);
 assert.equal(q.review(r,'2028-01-02').tone,m.pass?'pos':'neg');
}
assert.equal(q.review(sample(5,2,year,'2028-01-01'),'2028-01-01').tone,'neutral');
for(const name of ['Rock','Revolut']){
 const fee=name==='Rock'?75:63; // Synthetic charges in cents, never a fee schedule.
 const c={nombre:name,id:name,tipo:'Roboadvisor',fondos:[{id:'a',part:1}],liquidez:{valorSinEfectivo:true,historial:[{fecha:base,centimos:1000},{fecha:year,centimos:1000-fee}]}};
 const quotes=[base,year].map(fecha=>({fecha,vl:[1,1,1,1],otros:{a:990}}));
 const run=(docs={},prices=quotes)=>q.view({carts:[c],quotes:prices,docs,today:year,flows,unitsAt:()=>[1,0,0,0]}).find(x=>x.label===name).calc;
 function marks(raw=false){return Object.fromEntries([base,year].map(date=>[date,{date,account:name,kind:'mark',money:raw?99000:100000-(date===base?0:fee),excludesCash:raw}]))}
 for(const r of [run(),run(marks()),run(marks(true)),run(marks(),quotes.map(x=>({...x,otros:{}})))]){
  near(r.eur,-fee/100);near(r.actual,-fee/1000);assert.equal(r.series.length,2);
 }
 const conflict=marks();conflict[year].money--;assert.equal(q.monitor(run(conflict)).pass,null);
 const changed=quotes.map(x=>x.fecha===year?{...x,otros:{a:989}}:x);
 near(run({},changed).eur,-1-fee/100);
}
const rows=[base,mid,year].map(date=>({date,value:100}));
for(const flow of [500,-500]){
 const closes=[1000,990+flow,(990+flow)*1.03].map((value,i)=>({date:rows[i].date,value}));
 const r=q.calculate({closes,flows:[{date:mid,value:flow}],benchmark:{rows},today:year});
 near(r.actual,1.97);near(r.eur,(990+flow)*1.03-1000-flow);
 const m=q.monitor(r);assert.equal(m.pass,true);assert.equal(m.up,1);assert.equal(m.down,1);assert.equal(m.maxDown.date,mid);assert.equal(m.maxUp.date,year);
 assert.equal(q.calculate({closes,flows:[{date:mid,value:flow}],benchmark:{rows},today:year,commonDates:new Set([base,year])}).state,'missing');
}
assert.equal(q.monitor({state:'missing'}).pass,null);
console.log('OK · CAGR, umbral, flujos, cargos, saldos, extremos y revisión');
