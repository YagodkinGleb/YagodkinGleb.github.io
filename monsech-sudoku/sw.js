const cacheName = 'sudoku-offline-v2';
const appFiles = [
  './index.html', './style.css?v=2', './app.js', './puzzle.js', './mons-crew.webp',
  './app.webmanifest', './icon-180.png', './icon-192.png', './icon-512.png',
];
const appUrl = new URL('./', self.location);
const indexUrl = new URL('./index.html', appUrl);

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(cacheName);
    await cache.addAll(appFiles);
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    const names = await caches.keys();
    await Promise.all(names.filter(name => name.startsWith('sudoku-offline-') && name !== cacheName)
      .map(name => caches.delete(name)));
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== appUrl.origin) return;
  if (request.mode === 'navigate') {
    if (url.pathname !== appUrl.pathname && url.pathname !== indexUrl.pathname) return;
    event.respondWith(caches.match(indexUrl, { cacheName }).then(response => response ?? fetch(request)));
    return;
  }
  event.respondWith(caches.match(request, { cacheName }).then(response => response ?? fetch(request)));
});
