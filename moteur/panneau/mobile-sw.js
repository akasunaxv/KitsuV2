// Cache only the public static viewer, never account data or API responses.
const CACHE='kitsuv2-mobile-shell-v1';
self.addEventListener('install',e=>e.waitUntil(caches.open(CACHE).then(c=>c.addAll(['./mobile.html','./mobile.webmanifest'])).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('kitsuv2-mobile-shell-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{
 if(e.request.method!=='GET')return;
 const url=new URL(e.request.url),scope=new URL(self.registration.scope);
 if(url.origin!==scope.origin||!['mobile.html','mobile.webmanifest'].some(name=>url.pathname===new URL(name,scope).pathname))return;
 e.respondWith(fetch(e.request).catch(()=>caches.match(e.request)));
});