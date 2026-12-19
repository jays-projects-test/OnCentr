// Network-only service worker: installable shell without storing images or private pages.
self.addEventListener("install",()=>self.skipWaiting());
self.addEventListener("activate",event=>event.waitUntil(self.clients.claim()));
self.addEventListener("fetch",event=>{if(event.request.method==="GET"&&new URL(event.request.url).origin===self.location.origin)event.respondWith(fetch(event.request))});
