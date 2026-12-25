// Fallos menores de los módulos sueltos: sin conexión, IPCA, calendario, importes, código sin uso y caducidad de la serie de crédito.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),{test}=require('node:test'),assert=require('node:assert/strict');
const raiz=process.env.INDEX?path.dirname(path.resolve(process.env.INDEX)):path.join(__dirname,'..'),lee=f=>fs.readFileSync(path.join(raiz,f),'utf8'),html=lee('index.html');
const modulos=(...fs_)=>{const g={console,URL,Date,Intl,AbortController,setTimeout,clearTimeout};g.window=g;vm.createContext(g);for(const f of fs_)vm.runInContext(lee(f),g,{filename:f});return g};
test('Sin conexión: un error temporal del servidor no sustituye la copia que funcionaba',async()=>{
 const caja=new Map(),L={},resp=(status,b)=>({ok:status<400,status,b,clone(){return this}}),clave=q=>String(q.url||q).split('?')[0];
 const cache={put:async(q,r)=>{caja.set(clave(q),r)},addAll:async()=>{}};let red;
 const g={URL,Response:{error:()=>resp(599,'error')},Promise,location:{origin:'https://x.test'},fetch:()=>red(),caches:{open:async()=>cache,match:async q=>caja.get(clave(q)),keys:async()=>[]},
  self:{addEventListener:(t,f)=>L[t]=f,registration:{scope:'https://x.test/'},skipWaiting(){},clients:{claim(){}}}};vm.createContext(g);vm.runInContext(lee('sw.js'),g);
 const pide=async()=>{let p;L.fetch({request:{url:'https://x.test/movimientos.js?v=1',method:'GET',mode:'cors'},respondWith:x=>p=x});const r=await p;await new Promise(r=>setTimeout(r,5));return r};
 red=async()=>resp(200,'buena');assert.equal((await pide()).b,'buena');
 red=async()=>resp(503,'caída');assert.equal((await pide()).b,'buena','se sirve la copia guardada');
 red=async()=>{throw Error('sin red')};assert.equal((await pide()).b,'buena','y la copia sigue intacta');
});
test('IPCA: si Eurostat responde sin el dato, se usa el dato oficial ya contrastado',async()=>{
 const {XpIpca:X}=modulos('ipca-oficial.js');
 const vacia=async()=>({ok:true,json:async()=>({id:['freq','geo','coicop18','unit','time'],size:[1,1,1,1,0],dimension:{},value:{}})});
 const r=await X.consultar('2026-11',vacia);assert.equal(r.nivel,105.09);assert.equal(r.archivado,true);
 await assert.rejects(X.consultar('2027-03',vacia),'sin dato contrastado se dice: no se deduce');
});
test('Calendario: marzo de 2029 cierra el jueves 29, porque el viernes 30 es Viernes Santo',()=>{
 require(path.join(raiz,'calendario-orden.js'));require(path.join(raiz,'proyeccion.js'));const E=require(path.join(raiz,'escenarios.js'));
 assert.equal(E.due('2029-02-28',1),'2029-03-29');assert.equal(E.due('2029-01-31',1),'2029-02-28','los demás meses no cambian');
});
test('Importes: 0.500 no son 500 y tres decimales se rechazan con su motivo',()=>{
 const {XpFlows:F}=modulos('movimientos.js');
 for(const t of ['0.500','12,345','2000.555'])assert.throws(()=>F.amount(t),/decimales/,t);
 assert.equal(F.amount('2.000'),200000);assert.equal(F.amount('2.000,50'),200050);assert.equal(F.amount('0,50'),50);assert.equal(F.amount('1234.5'),123450);
});
test('Código sin uso: fuera zoom.js y los bloques ocultos antiguos',()=>{
 assert(!fs.existsSync(path.join(raiz,'zoom.js')));
 for(const id of ['board85','noticias','pyC','dRestaurar'])assert(!html.includes('id="'+id+'"')&&!html.includes("id='"+id+"'"),id);
 // Todo módulo suelto lo carga la app, en la misma versión que guarda para usarla sin conexión.
 const carga=[...html.matchAll(/<script src="\.\/([\w-]+\.js\?v=\d+)"/g),...html.matchAll(/new Worker\('\.\/([\w-]+\.js\?v=\d+)'\)/g)].map(x=>x[1]),sw=lee('sw.js');
 for(const f of fs.readdirSync(raiz).filter(f=>/^[\w-]+\.js$/.test(f)&&f!=='sw.js'))assert(carga.some(x=>x.startsWith(f+'?')),f+' no lo usa la app');
 for(const x of carga)assert(sw.includes('./'+x),x+' no está en la copia sin conexión');
});
test('Crédito: la serie BAA10Y llega al 18/12/2026 y dice cuándo caduca',()=>{
 const {XPC:X}=modulos('xpc.js');assert.equal(X.ultimaFecha(),'2026-12-18');assert.equal(X.caduca(),'2027-01-18');
});
