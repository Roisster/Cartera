// Motor Patrimonial v120-S10 · funciona sin conexión. Siempre intenta la versión nueva; si no hay red, usa la guardada.
// No guarda tus datos (esos están en el almacenamiento de la app, no en esta caché).
const C='motor-xperity-robo-v120-s10-ui10';
// Al cambiar de versión se renuevan las dos entradas HTML aunque la caché HTTP conserve la anterior.
const pagina=ruta=>new Request(new URL(ruta,self.registration.scope),{cache:'reload'});
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll([pagina('./'),pagina('./index.html'),'./xp-kalman115.js?v=120s10','./xp-filtro115.js?v=115','./xp-brain118.js?v=118','./xp-precio119p.js?v=119p','./xp-revision118.js?v=120s10','./xp-selector120.js?v=120s10','./xp-plan115.js?v=120s10','./xp-envios.js?v=120s10ui1','./xp-analogos115-0.bin?v=115','./xp-analogos115-1.bin?v=115','./xp-graham.js?v=115.2','./xp-precios.js?v=3','./xp-exposicion.js?v=1','./movimientos.js?v=14','./nucleo-datos.js?v=6','./aporte-satelite.js?v=2','./cuarentena.js?v=11','./urbanitae-pagos.js?v=2','./recuperacion.js?v=3','./rec-calibracion.js?v=2','./rec-caida.js?v=2','./rec-fondos.js?v=3','./calendario-orden.js?v=5','./rec-aportacion.js?v=4','./canal-candidato.js?v=1','./xp-channel-visual.js?v=2','./xp-channel-cache.js?v=1','./xp-core-index.js?v=1','./xp-entry-bank.js?v=1','./xp-entry.js?v=3','./xp-entry-geometry.js?v=1','./xp-entry-c12.js?v=1','./xp-entry-c18.js?v=112','./xp-ciclos.js?v=3','./xp-entry-c18-view.js?v=117','./xp-nomina.css?v=115','./xp-coordinador15.js?v=112','./xp-mapa15-view.js?v=112','./xp-nomina.js?v=122s10','./xp-entry-ui.js?v=5','./xp-channel-worker.js?v=2','./ipca-oficial.js?v=2','./xpc.js?v=4','./espera2.js?v=1','./proyeccion.js?v=14','./escenarios.js?v=7','./manifest.webmanifest','./icon-180.png','./icon-192.png'])));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x!==C&&x.startsWith('motor-')).map(x=>caches.delete(x)))).then(()=>self.clients.claim()))});
self.addEventListener('fetch',e=>{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
 // Actualizar siempre exige respuesta de red. Una copia offline no acredita una revisión.
 if(u.pathname===new URL('./consenso-eur.json',self.registration.scope).pathname)return;
 e.respondWith(fetch(e.request,e.request.mode==='navigate'?{cache:'no-cache'}:undefined).then(r=>{if(r.ok){const cp=r.clone();caches.open(C).then(c=>c.put(e.request,cp));return r}
  // Un error del servidor no sustituye la copia guardada que funcionaba.
  return copia(e.request).then(g=>g||r)}).catch(()=>copia(e.request).then(r=>r||Response.error())))});
const copia=q=>caches.match(q).then(r=>r||(q.mode==='navigate'?caches.match('./index.html'):undefined));
