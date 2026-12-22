const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict'),X=require('./movimientos.js');
const src=fs.readFileSync(__dirname+'/index.html','utf8');
const grab=(a,b)=>{const i=src.indexOf(a),j=src.indexOf(b,i);assert(i>=0&&j>i,'No está en index.html: '+a);return src.slice(i,j)};
const nodes={homeRecovery142:{hidden:true},homeRecoveryBody142:{innerHTML:''}};
const ctx={Date,Math,Number,esc:String,fd:String,fp:n=>n.toFixed(2)+' %',e2:n=>n.toFixed(2)+' €',$:id=>nodes[id]};
vm.createContext(ctx);vm.runInContext(grab('function homeSwings146(', 'function homeEconomic132('),ctx);
const r=[-3,-4,-5,-3,-2,-6,-2].map((v,i)=>({f:'2026-01-0'+(i+1),v,W:100+v,B:100}));
// Extremos confirmados por un giro del cierre: ni el primer día ni el último tramo abierto cuentan.
const {swings,absolute}=ctx.homeSwings146(r);
assert.deepEqual(Array.from(swings,p=>[p.kind,p.q.f,p.raw,p.confirmed,p.retest,p.retestDays]),[
 ['low','2026-01-03',-5,'2026-01-04','2026-01-06',3],
 ['high','2026-01-05',-2,'2026-01-06','2026-01-07',2],
 ['low','2026-01-06',-6,'2026-01-07',undefined,1]]);
assert.deepEqual(Array.from(swings,p=>[p.end,p.duration]),[['2026-01-06',3],[undefined,2],[undefined,1]]);
assert.equal(swings[0].recovery,undefined); // sin máximo previo confirmado
assert.deepEqual({...swings[2].recovery},{target:-2,date:'2026-01-07',days:1});
assert.equal(absolute.high.f,'2026-01-05');assert.equal(absolute.low.f,'2026-01-06');
assert.equal(ctx.homeSwings146([...r,{f:'2026-01-08',v:50,W:150,B:100,estimated:true},{f:'2026-01-09',v:60,W:160,B:100,noClose:true},{f:'2026-01-10',v:-1,W:99,B:100}]).swings.length,3); // ni estimados ni días sin cierre
// Guías de la gráfica: importe real del extremo vigente y días del extremo ya rebasado.
const xf=f=>40*(Number(f.slice(-2))-1),draw=q=>ctx.homeExtrema131(q,false,xf,x=>100-10*x,300,10,160);
const guide=(q,date)=>draw(q).split('<g ').find(g=>g.includes('data-date="'+date+'"'))||'';
const low=guide(r,'2026-01-06'),high=guide(r,'2026-01-05'),old=guide(r,'2026-01-03');
assert(low.includes('data-home-extreme="low"')&&low.includes('data-level-state="current"')&&low.includes('>-6.00 €</text>'));
assert(high.includes('data-home-extreme="high"')&&high.includes('data-level-state="current"')&&high.includes('>-2.00 €</text>'));
assert(old.includes('data-home-extreme="low"')&&old.includes('data-level-state="previous"')&&old.includes('>3 días</text>'));
assert.equal(ctx.homeExtrema131(r,true,xf,x=>100-10*x,300,10,160),'');
// Registro de recuperación de Inicio.
ctx.renderHomeRecovery142(r,false);const body=nodes.homeRecoveryBody142.innerHTML;
assert.equal(nodes.homeRecovery142.hidden,false);assert.equal(body.match(/data-recovery-card/g).length,3);
assert.match(body,/Recuperación medio: 2 d · 1 episodio/);assert.match(body,/Retorno medio: 3 d · 1 episodio/);
assert.match(body,/Recuperación al máximo previo: media 1 d · 1 episodio/);assert.doesNotMatch(body,/NaN|undefined/);
const c={id:'urban',nombre:'Urbanitae',tipo:'Crowdfunding inmobiliario',fondos:[{id:'p',coste:500,alt:{inicio:'2026-01-01',estado:'cerrado',cobros:[{fecha:'2026-01-03',tipo:'interes',importe:7.19},{fecha:'2026-01-04',tipo:'capital',importe:100},{fecha:'2026-01-06',tipo:'salida',importe:380}]}}]};
const a=X.sources({carts:[c],summary:[{id:'urban',I:500,V:0,R:487.19}],sn:[],sm:[],quotes:[],today:'2026-01-10',docs:{}});
const h=X.compute(a,[],'2026-01-10');
assert.deepEqual(h.series.map(q=>[q.f,q.W,q.B]),[['2026-01-01',500,500],['2026-01-03',507.19,500],['2026-01-04',507.19,500],['2026-01-06',487.19,500]]);
console.log('PASS: máximos negativos, recuperación y retorno a mínimo con fechas; interés, devolución parcial y liquidación con pérdida en la fecha efectiva');
