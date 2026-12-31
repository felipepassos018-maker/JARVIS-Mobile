const CACHE='jarvis-mobile-v39';
const FILES=['./','./index.html','./manifest.webmanifest','./icon.svg','./avatar3d.js','./app.js','./styles.css','./experience-v3.css','./presence-captions.js','./income-studio.html','./agents.html','./agents.js','./department-overview.js'];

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

self.addEventListener("push", event => {
  event.waitUntil(self.registration.showNotification("J.A.R.V.I.S.", {
    body: "Existe uma aprovação aguardando sua decisão.",
    icon: "./icon.svg",
    badge: "./icon.svg",
    tag: "jarvis-approval",
    renotify: true,
    data: { url: new URL("./agents.html#approvals", self.registration.scope).href }
  }));
});
self.addEventListener("notificationclick", event => {
  event.notification.close();
  const target = event.notification.data?.url || new URL("./agents.html#approvals", self.registration.scope).href;
  event.waitUntil(self.clients.matchAll({ type: "window", includeUncontrolled: true }).then(async clients => {
    for (const client of clients) {
      if (client.url.startsWith(self.registration.scope) && "focus" in client) {
        if ("navigate" in client) await client.navigate(target);
        return client.focus();
      }
    }
    return self.clients.openWindow(target);
  }));
});
