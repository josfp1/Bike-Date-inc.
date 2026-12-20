/* Bike Date inc. · service worker mínimo (hace la app instalable; no guarda nada en caché) */
self.addEventListener('install',()=>self.skipWaiting());
self.addEventListener('activate',e=>e.waitUntil(self.clients.claim()));
self.addEventListener('fetch',e=>{});
