// Motor Patrimonial R104 · funciona sin conexión. Siempre intenta la versión nueva; si no hay red, usa la guardada.
// No guarda tus datos (esos están en el almacenamiento de la app, no en esta caché).
const C='motor-xperity-robo-v66';
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(['./','./index.html','./movimientos.js?v=10','./nucleo-datos.js?v=1','./aporte-satelite.js?v=1','./cuarentena.js?v=8','./urbanitae-pagos.js?v=1','./recuperacion.js?v=3','./rec-calibracion.js?v=1','./calendario-orden.js?v=2','./ipca-oficial.js?v=1','./xpc.js?v=2','./espera2.js?v=1','./proyeccion.js?v=11','./escenarios.js?v=1','./manifest.webmanifest','./icon-180.png','./icon-192.png'])));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x.startsWith('motor-')).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 // Actualizar siempre exige respuesta de red. Una copia offline no acredita una revisión.
 if(u.pathname===new URL('./consenso-eur.json',self.registration.scope).pathname)return;
 e.respondWith(fetch(e.request).then(r=>{if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp))}return r}).catch(()=>caches.match(e.request,{ignoreSearch:true}).then(r=>r||(e.request.mode==='navigate'?caches.match('./index.html'):Response.error()))))});
