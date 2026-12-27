const prefix="kurs-tracker-static-";
const version="2.6.4";
const cacheName=prefix+version;
const assets=["tools-menu.css","tools-menu.js","./","./index.html","./style.css","./model.js","./sections.css","./sections.js","./app.js","./site.webmanifest","./apple-touch-icon.png","./icons/brand.svg","./icons/icon-32.png","./icons/icon-48.png","./icons/icon-96.png","./icons/icon-192.png","./icons/icon-512.png","./favicon.ico"];
const urls=new Set(assets.map(file=>new URL(file,self.registration.scope).href));
self.addEventListener("install",event=>{
  event.waitUntil((async()=>{
    const cache=await caches.open(cacheName);
    await cache.addAll(assets.map(file=>new Request(file,{cache:"reload"})));
    // Activate only after the entire offline app is available. Leave open forms intact.
    await self.skipWaiting();
  })());
});
self.addEventListener("message",event=>{
  if(event.data==="get-version") event.source?.postMessage({type:"kurs-version",version});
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
  if (event.request.method!=="GET") return;
  const url=new URL(event.request.url);
  const requested=url.searchParams.get("v");
  if(requested===version || (event.request.mode==="navigate" && ["2.3.1","2.4.0","2.4.1","2.5.0","2.6.0"].includes(requested))) url.searchParams.delete("v");
  if(!urls.has(url.href)) return;
  event.respondWith((async()=>{
    const cache=await caches.open(cacheName);
    return (await cache.match(url.href)) || fetch(event.request);
  })());
});
