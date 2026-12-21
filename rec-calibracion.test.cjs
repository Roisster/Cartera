const assert=require('node:assert/strict');
const {test}=require('node:test');
const X=require('./rec-calibracion.js');
const date=i=>new Date(Date.UTC(2027,0,1)+i*86400000).toISOString().slice(0,10);
const storage=()=>{const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),entries:()=>[...m.values()]};};
const forecast=(i,offset=0)=>({version:'REC-KM-5-v1',block:'',last:{f:date(i+offset)},open:{start:date(i),target:100},dates:[date(i+6+offset),date(i+9+offset),date(i+15+offset)],points:[{f:date(i+offset),value:94}]});
const closed=(i,hit)=>({...forecast(i),last:{f:date(i+hit)},open:null,dates:[null,null,null],points:[{f:date(i),value:94},{f:date(i+hit),value:100}]});
function sample(s,j,offset=4){
 const i=j*35;
 X.track(forecast(i),s,date(i)); X.track(forecast(i,1),s,date(i+1));
 return X.track(closed(i,9+offset),s,date(i+9+offset));
}
test('missing data, incomplete interval, invalid day or unavailable storage do not write',()=>{
 const s=storage(),f=forecast(0);
 assert.equal(X.track({...f,dates:[null,date(9),null]},s,date(0)).episodiosRegistrados,0);
 assert.equal(X.track({...f,block:'pending'},s,date(0)).episodiosRegistrados,0);
 assert.equal(X.track(f,s,'2027-02-31').episodiosRegistrados,0);
 assert.deepEqual(s.entries(),[]);
 assert.equal(X.track(f,{getItem:()=>null,setItem:()=>{throw Error('quota')}},date(0)),null);
});
test('one immutable forecast per episode; retroactive outcome rejected',()=>{
 const s=storage();
 const f=forecast(0);
 X.track(f,s,date(3));
 X.track(forecast(0,1),s,date(4));
 X.track(closed(0,2),s,date(5));
 const snap=JSON.parse(s.entries()[0]);
 assert.deepEqual(snap.records[0].base,f.dates);
 assert.equal(snap.records.length,1);
 assert.equal(snap.records[0].invalid,'recuperación no posterior a la emisión');
 assert.equal(X.report(s).episodiosResueltos,0);
});
test('original bias needs 12 unique outcomes; fixed candidate tested only on later episodes',()=>{
 const s=storage();
 for(let j=0;j<11;j++)sample(s,j);
 assert.equal(X.report(s).calibracion,null);
 const fit=sample(s,11);
 assert.equal(fit.calibracion.shift,4);
 assert.equal(fit.calibracion.trainingEpisodes.length,12);
 assert.equal(fit.episodiosComparados,0);
 for(let j=12;j<23;j++)sample(s,j);
 assert.equal(X.report(s).evaluacion,'pendiente');
 const test=sample(s,23);
 assert.equal(test.episodiosComparados,12);
 assert.equal(test.original.errorMedioDias,4);
 assert.equal(test.candidato.errorMedioDias,0);
 assert.equal(test.evaluacion,'revisión manual');
 assert(!('promote' in X));
 sample(s,24,-5);
 assert.equal(X.report(s).candidato.errorMedioDias,0);
});
test('opposing errors do not train a correction; cap bounds shifts',()=>{
 const s=storage(); for(let j=0;j<12;j++)sample(s,j,j%2?-4:4);
 assert.equal(X.report(s).calibracion,null);
 const t=storage();for(let j=0;j<12;j++)sample(t,j,12);
 assert.equal(X.report(t).calibracion.shift,7);
});
test('better date alone cannot pass if interval coverage worsens',()=>{
 const s=storage(); for(let j=0;j<12;j++)sample(s,j,6);
 for(let j=12;j<24;j++)sample(s,j,j<19?2:6);
 const r=X.report(s);
 assert.equal(r.episodiosComparados,12);
 assert(r.original.errorMedioDias-r.candidato.errorMedioDias>=1);
 assert(r.candidato.cobertura<r.original.cobertura);
 assert.equal(r.evaluacion,'no supera el criterio');
});
