const cacheName = 'meu-full-body-v5';
const files = [
  './', './index.html', './style.css?v=4', './app.js?v=4', './manifest.webmanifest',
  './napoleao.png', './favicon.png', './apple-touch-icon.png', './icon-192.png', './icon-512.png',
  './referencias.png'
];
self.addEventListener('install', event => {
  event.waitUntil(caches.open(cacheName).then(cache =>
    cache.addAll(files.map(path => new Request(path, { cache: 'reload' })))));
});
self.addEventListener('activate', event => {
  event.waitUntil(caches.keys().then(keys => Promise.all(keys
    .filter(key => key.startsWith('meu-full-body-') && key !== cacheName)
    .map(key => caches.delete(key)))));
});
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  if (event.request.method !== 'GET' || !url.href.startsWith(self.registration.scope)) return;
  event.respondWith(caches.open(cacheName).then(async cache => {
    const cached = await cache.match(event.request);
    if (cached) return cached;
    return fetch(event.request).catch(async () =>
      (event.request.mode === 'navigate' ? await cache.match('./') : null) ?? Response.error());
  }));
});
