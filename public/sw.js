const CACHE='jarvis-mobile-v33';
const FILES=['./','./index.html','./manifest.webmanifest','./icon.svg','./avatar3d.js','./app.js','./styles.css','./income-studio.html','./agents.html','./agents.js','./department-overview.js'];

self.addEventListener('install', event => {
  event.waitUntil(
    caches.open(CACHE)
      .then(cache => cache.addAll(FILES))
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key !== CACHE).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname === '/health' || url.pathname === '/chat' || url.pathname === '/speak' || url.pathname === '/listen' || url.pathname === '/memory' || url.pathname.startsWith('/memory/')) return;
  const staticPaths = new Set(FILES.map(path => new URL(path, self.location.href).pathname));
  if (request.mode !== 'navigate' && !staticPaths.has(url.pathname)) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then(response => {
          if (response.ok) {
            const copy = response.clone();
            event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, copy)));
          }
          return response;
        })
        .catch(async () => (await caches.match(request)) || (await caches.match('./index.html')))
    );
    return;
  }

  event.respondWith(
    caches.match(request).then(cached => {
      if (cached) return cached;
      return fetch(request).then(response => {
        if (response.ok) event.waitUntil(caches.open(CACHE).then(cache => cache.put(request, response.clone())));
        return response;
      });
    })
  );
});
