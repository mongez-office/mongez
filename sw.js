const C='mongez-v12';
const A=['./','index.html','app.js','style.css','pdf.worker.min.js','manifest.webmanifest','icon-192.png','icon-512.png',
  'fonts/cairo_regular.ttf','fonts/cairo_semibold.ttf','fonts/cairo_bold.ttf'];
// OCR engine and language models (~8 MB) are NOT precached; they are cached lazily
// by the fetch handler the first time the OCR tool is used, then work offline.
self.addEventListener('install',e=>{e.waitUntil(caches.open(C).then(c=>c.addAll(A)).catch(()=>{}));self.skipWaiting()});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(ks=>Promise.all(ks.filter(k=>k!==C).map(k=>caches.delete(k)))).then(()=>self.clients.claim()))});
// Network first for the app shell so a new version shows up immediately; cache first for everything else.
self.addEventListener('fetch',e=>{
  if(e.request.method!=='GET')return;
  const u=new URL(e.request.url);
  const shell=e.request.mode==='navigate'||/\.(html|js|css|json)$/.test(u.pathname)&&!u.pathname.includes('/ocr/');
  e.respondWith(caches.open(C).then(async c=>{
    if(shell){
      try{const r=await fetch(e.request);if(r&&r.ok)c.put(e.request,r.clone());return r}
      catch{const m=await c.match(e.request);if(m)return m;throw new Error('offline')}
    }
    const hit=await c.match(e.request);if(hit)return hit;
    const n=await fetch(e.request);if(n&&n.ok)c.put(e.request,n.clone());return n;
  }));
});
