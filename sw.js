const C='mongez-v4';const A=['./','index.html','app.js','style.css','pdf.worker.min.js','manifest.webmanifest','icon-192.png','icon-512.png','logo.svg'];
// OCR engine and language models (~8 MB) are NOT precached; they are cached lazily
// by the fetch handler below the first time the OCR tool is used, then work offline.
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(A)));self.skipWaiting()});
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{if(e.request.method!=='GET')return;e.respondWith(caches.open(C).then(c=>c.match(e.request).then(r=>{const n=fetch(e.request).then(x=>{if(x.ok)c.put(e.request,x.clone());return x}).catch(()=>r);return r||n})))});
