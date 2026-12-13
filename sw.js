const prefix="kurs-tracker-static-";
const cacheName=prefix+"2.0.1";
const assets=["./","./index.html","./style.css","./model.js","./sections.css","./sections.js","./app.js","./site.webmanifest","./apple-touch-icon.png","./icons/brand.svg","./icons/icon-192.png","./icons/icon-512.png","./favicon.ico"];
const urls=new Set(assets.map(file=>new URL(file,self.registration.scope).href));
self.addEventListener("install",event=>{
  event.waitUntil(caches.open(cacheName).then(cache=>cache.addAll(assets.map(file=>new Request(file,{cache:"reload"})))));
});
self.addEventListener("activate",event=>{
  event.waitUntil((async()=>{
    for (const name of await caches.keys()) {
      if (name.startsWith(prefix) && name!==cacheName) await caches.delete(name);
    }
    await self.clients.claim();
  })());
});
self.addEventListener("fetch",event=>{
  if (event.request.method!=="GET" || !urls.has(event.request.url)) return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    return (await cache.match(event.request)) || fetch(event.request);
  })());
});
