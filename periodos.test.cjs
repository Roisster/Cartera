const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const source=fs.readFileSync(__dirname+'/index.html','utf8'),ctx={};
vm.runInNewContext(source.slice(source.indexOf('function periods95('),source.indexOf('function draw106(')),ctx);
const points=['2026-11-30','2026-12-01','2026-12-02','2026-12-04','2026-12-07'].map((f,i)=>({f,v:[12,15,8,11,17][i]}));
test('D solo incluye cierres, sin movimientos aislados o prolongaciones',()=>{
 const rows=ctx.periods95([...points,{noClose:true,v:90},{ext:true,v:72}],'D');
 assert.equal(rows.length,5);assert.equal(rows.at(-1).v,17);
 assert.ok(!source.includes('id="zoom95"')&&!source.includes('XpFlows?.markup'));
});
test('S cruza el mes y cambia el lunes, con apertura, máximo, mínimo y cierre',()=>{
 const rows=ctx.periods95(points,'S'),p=rows[0];assert.equal(rows.length,2);
 assert.deepEqual([p.open,p.high,p.low,p.v,p.count],[12,15,8,11,4]);
 assert.equal(rows[1].start,'2026-12-07');
 const svg=ctx.bars95(rows,d=>d.endsWith('04')?20:70,n=>100-n,100);
 assert.match(svg,/M20 85V92M9 88H20M20 89H31/);
});
test('M calcula extremos diarios y admite meses en curso y cierre único',()=>{
 const rows=ctx.periods95(points,'M');assert.equal(rows.length,2);const p=rows[1];
 assert.deepEqual([p.open,p.high,p.low,p.v,p.count],[15,17,8,17,4]);assert.equal(rows[0].count,1);
});
test('Inicio común exige cierres coincidentes y conserva los días siguientes',()=>{
 const env={propios:q=>q.propios};
 vm.runInNewContext(source.slice(source.indexOf('function common95('),source.indexOf('function shared95(')),env);
 const rows=['01','02','03','04'].map(f=>({f,W:100,B:100}));
 const quotes=rows.map(({f})=>({fecha:f,otros:f==='02'?{b:30}:{a:20},vl:[1],propios:['01','03'].includes(f)?[0]:[]}));
 const carts=['a','b'].map(id=>({id,fondos:[{id,part:1}]}));
 const run=marks=>env.common95(rows,carts,quotes,[1],marks);
 assert.equal(run([]).length,0);
 const m={kind:'mark',account:'b',date:'03'};
 assert.deepEqual(run([m]),rows.slice(2));
 assert.deepEqual(run([m,{...m,date:'01'}]),rows);
 assert.equal(run([{...m,date:'04'}]).length,0);
 assert.equal(rows.length,4);
});
