// One-time retirement worker for the old GitHub Pages root PWA.
// The canonical application and service worker now live under ./public/.
self.addEventListener("install", event => event.waitUntil(self.skipWaiting()));
self.addEventListener("activate", event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith("jarvis-mobile-")).map(name => caches.delete(name)));
    await self.clients.claim();
    await self.registration.unregister();
  })());
});
