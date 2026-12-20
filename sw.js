// Cache only the bundled public installation screenshots; all other requests stay network-only.
const GUIDE_CACHE = "oncentr-install-guide-v2";
const GUIDE_URLS = new Set([
  "./install-guide/01-share.webp?v=2",
  "./install-guide/02-view-more.webp?v=2",
  "./install-guide/03-home-screen.webp?v=2",
  "./install-guide/04-add.webp?v=2"
].map(path => new URL(path, self.registration.scope).href));

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    try {
      const cache = await caches.open(GUIDE_CACHE);
      await cache.addAll([...GUIDE_URLS]);
    } catch (_) {
      // The app still installs if the optional guide cannot be prefetched.
    }
    await self.skipWaiting();
  })());
});
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    try {
      const keys = await caches.keys();
      await Promise.all(keys.filter(key => key.startsWith("oncentr-install-guide-") && key !== GUIDE_CACHE).map(key => caches.delete(key)));
    } catch (_) {}
    await self.clients.claim();
  })());
});

async function guideImage(request) {
  let cache;
  try {
    cache = await caches.open(GUIDE_CACHE);
    const cached = await cache.match(request);
    if (cached) return cached;
  } catch (_) {}
  const response = await fetch(request);
  if (cache && response.ok && (response.headers.get("Content-Type") || "").startsWith("image/")) {
    try { await cache.put(request, response.clone()); } catch (_) {}
  }
  return response;
}
self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET" || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith(GUIDE_URLS.has(request.url) ? guideImage(request) : fetch(request));
});
