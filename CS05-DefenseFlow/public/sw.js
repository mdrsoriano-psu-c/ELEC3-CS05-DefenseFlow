const CACHE='defenseflow-offline-v1.4';
const OFFLINE=['/offline.html','/style.css','/theme.js','/icons/icon-192.png','/icons/icon-512.png','/icons/maskable-512.png'];
self.addEventListener('install',event=>event.waitUntil(caches.open(CACHE).then(cache=>cache.addAll(OFFLINE)).then(()=>self.skipWaiting())));
self.addEventListener('activate',event=>event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k.startsWith('defenseflow-offline-')&&k!==CACHE).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
// Never cache authenticated API responses, HTML from a session, or mutations.
self.addEventListener('fetch',event=>{const r=event.request;const url=new URL(r.url);if(r.method!=='GET'||url.origin!==self.location.origin||url.pathname.startsWith('/api/'))return;if(r.mode==='navigate'){event.respondWith(fetch(r).catch(()=>caches.match('/offline.html')));return;}if(OFFLINE.includes(url.pathname))event.respondWith(fetch(r).catch(()=>caches.match(url.pathname)));});
