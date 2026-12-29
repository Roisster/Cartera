// Predicción a cinco sesiones (29/12/2026; Maestro, p. 307). Los VL desde el 23/12/2026 son inventados.
const test=require('node:test'),assert=require('node:assert/strict'),fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const X=require('../xp-neural.js'),{cargar,cartera}=require('./app-simulada.cjs');
const g={window:{}};vm.runInNewContext(fs.readFileSync(path.join(__dirname,'..','xp-neural-model.js'),'utf8'),g);const M=JSON.parse(JSON.stringify(g.window.XPNeuralModel));
const F=[0,1,2,3],copiar=x=>JSON.parse(JSON.stringify(x)),almacen=(v={})=>({v:{...v},getItem(k){return this.v[k]??null},setItem(k,x){this.v[k]=String(x)},removeItem(k){delete this.v[k]}});
const dias=(f,a,n)=>{const r=[];for(let t=Date.parse(a);r.length<n;t+=864e5){const d=new Date(t).toISOString().slice(0,10);if(!X.noClose(f,d,{}))r.push(d)}return r};
const S=F.map(f=>dias(f,'2026-06-01',260).map((d,i)=>[d,[12,13,430,98][f]*Math.exp(.0003*i+.008*Math.sin(i*(1.1+f/7)+f))])),hasta=(hoy,s=S)=>s.map(p=>p.filter(q=>q[0]<hoy));
const abre=(st,hoy,s=S)=>{const h=hasta(hoy,s),m=X.learn(st,M,h,hoy);F.forEach(f=>X.issue(st,m,X.forecast(m,h[f],f,hoy),hoy,Date.parse(hoy)));return m};
const ver=(st,f,hoy,s=S)=>X.sessions(M,st,f,hasta(hoy,s)[f],hoy);

test('las cinco sesiones son salidas propias de la red, desde el mismo origen y posteriores a la emisión',()=>{
 const st=almacen(),hoy='2027-01-12';abre(st,hoy);
 for(const f of F){const e=ver(st,f,hoy).at(-1),q=X.forecast(M,hasta(hoy)[f],f,hoy),r=Object.values(JSON.parse(st.v[X.STORE])).find(r=>r.fund===f),cinco=e.path.filter(p=>p.future);
  assert.equal(e.kind,'live');assert.equal(cinco.length,5);assert.ok(cinco.every(p=>p.date>hoy&&p.real===null&&p.lo<p.mid&&p.mid<p.hi));assert.equal(new Set(cinco.map(p=>p.date)).size,5);
  // Cada valor es el del horizonte correspondiente, sin interpolar: precio = VL × exp(salida × volatilidad × raíz de h).
  for(const p of e.path){assert.deepEqual([p.lo,p.mid,p.hi],r.points[p.h-1]);q.pred[p.h-1].forEach((v,k)=>assert.ok(Math.abs(q.base*Math.exp(v*q.scale*Math.sqrt(p.h))/[p.lo,p.mid,p.hi][k]-1)<1e-7))}
  const esperado=dias(f,e.origin,16).slice(1);assert.deepEqual(e.path.map(p=>p.date),esperado.slice(0,e.path.length));
 }
});
test('la emisión, sus fechas y su versión no cambian al publicarse VL; solo se añade el real',()=>{
 const st=almacen(),hoy='2027-01-12';abre(st,hoy);const antes=copiar(F.map(f=>ver(st,f,hoy).at(-1)));let m;
 for(const d of dias(3,'2027-01-13',45))m=abre(st,d);assert.ok(m.learning.version>0);const fin='2027-03-20';assert.ok(Object.keys(JSON.parse(st.v[X.ARCHIVE]).e).length>0);
 for(const f of F){const e=ver(st,f,fin).find(q=>q.issued===hoy),a=antes[f],real=new Map(S[f]);assert.equal(e.version,a.version);assert.equal(e.path.length,a.path.length);
  e.path.forEach((p,i)=>{const z=a.path[i];assert.equal(p.date,z.date);assert.equal(p.expected,z.expected);for(const k of ['lo','mid','hi'])assert.ok(Math.abs(p[k]/z[k]-1)<2e-6);if(p.future)assert.equal(p.real,real.get(p.date))})}
});
test('hasta el 28/12 son reconstrucciones marcadas, sin datos posteriores y sin guardar; después, solo emisiones reales',()=>{
 const st=almacen(),hoy='2027-01-04';abre(st,'2026-12-30');const guardado=JSON.stringify(st.v),L=ver(st,0,hoy);assert.equal(JSON.stringify(st.v),guardado);
 const re=L.filter(e=>e.kind==='replay');assert.equal(re[0].issued,'2026-12-07');assert.ok(re.every(e=>e.issued<'2026-12-29'&&e.origin<e.issued&&e.version===0));assert.deepEqual(L.filter(e=>e.kind==='live').map(e=>e.issued),['2026-12-30']);
 // Cambiar todos los VL desde el 15/12 no altera lo reconstruido hasta ese día.
 const otra=S.map(p=>p.map(q=>q[0]>='2026-12-15'?[q[0],q[1]*1.3]:q)),R=ver(st,0,hoy,otra),previsto=e=>JSON.stringify(e.path.map(p=>[p.h,p.lo,p.mid,p.hi]));
 for(const e of re)assert.equal(previsto(e)===previsto(R.find(q=>q.issued===e.issued)),e.issued<='2026-12-15',e.issued);
});
test('si falta un VL, los reales siguientes esperan; una emisión anulada se enseña sin comparar',()=>{
 const st=almacen(),hoy='2027-01-12',fin='2027-01-22';abre(st,hoy);const falta='2027-01-14',sin=S.map(p=>p.filter(q=>q[0]!==falta));
 const e=ver(st,0,fin,sin).at(-1);assert.equal(e.missing,falta);assert.ok(e.path.filter(p=>p.date>=falta).every(p=>p.real===null));
 // El VL llega tarde: se une a su fecha y la predicción es la misma.
 const t=ver(st,0,fin).at(-1),real=new Map(S[0]);assert.equal(t.missing,null);t.path.forEach((p,i)=>{assert.equal(p.real,real.get(p.date));assert.deepEqual([p.lo,p.mid,p.hi,p.expected],[e.path[i].lo,e.path[i].mid,e.path[i].hi,e.path[i].expected])});
 const mal=S.map(p=>p.map(q=>q[0]==='2027-01-05'?[q[0],q[1]*1.01]:q)),v=ver(st,0,fin,mal).at(-1);assert.equal(v.void,'input');assert.ok(v.path.every(p=>p.real===null&&p.mid>0));
});
test('la pestaña enseña la gráfica, la semana y si es reconstrucción o emisión real',async()=>{
 const vl=Object.fromEntries(S[3].filter(q=>q[0]>='2026-08-03'&&q[0]<'2027-01-12').map(([d])=>[d,F.map(f=>new Map(S[f]).get(d)??[12,13,430,98][f])])),datos=cartera({vl}),a=await cargar({datos,hoy:'2027-01-12T17:00:00Z'});await a.completa();
 const nodo=a.$('xpNeuralPage');assert.match(nodo.innerHTML,/Próximas 5 sesiones/);assert.match(nodo.innerHTML,/Q10<\/th><th scope="col">Q50<\/th><th scope="col">Q90/);assert.match(nodo.innerHTML,/Emisión real del 12\/01 · red 02 · v0/);assert.equal((/xn-five[\s\S]*?<\/table>/.exec(nodo.innerHTML)[0].match(/scope="row"/g)||[]).length,5);
 const pulsa=k=>nodo.onclick({target:{closest:s=>s==='[data-xn-pick]'?{dataset:{xnPick:k}}:null}}),antes=JSON.stringify(a.datos()),k=/data-xn-pick="(2026-12-0[^"]+)"/;
 for(let i=0;i<8&&!k.test(nodo.innerHTML);i++)pulsa(/class="xn-action" aria-label="Semana anterior" data-xn-pick="([^"]+)"/.exec(nodo.innerHTML)[1]);
 pulsa(k.exec(nodo.innerHTML)[1]);assert.match(nodo.innerHTML,/Semana del 07\/12/);assert.match(nodo.innerHTML,/Reconstrucción: lo que esta red, entrenada hasta el 07\/12, habría previsto el 0\d\/12\. No se emitió ese día/);assert.equal(JSON.stringify(a.datos()),antes);
});
