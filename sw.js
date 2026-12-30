const SCOPE = self.registration.scope;
const CACHE_PREFIX = `visual-timer:${SCOPE}:`;
// Increment the version when a precached file changes.
const CACHE = `${CACHE_PREFIX}v3`;
const INDEX = new URL('index.html', SCOPE).href;
const FILES = ['./', './index.html', './timer.js', './app.js',
  './manifest.webmanifest', './icon-192.png', './icon-512.png'];

self.addEventListener('install', event => {
  event.waitUntil(caches.open(CACHE)
    .then(cache => cache.addAll(FILES.map(file => new Request(new URL(file, SCOPE), { cache: 'reload' }))))
    .then(() => self.skipWaiting()));
});

self.addEventListener('activate', event => {
  // Older installs used an origin-wide cache. Check its contents before removing it.
  async function cleanUp() {
    const keys = await caches.keys();
    await Promise.all(keys
      .filter(key => key.startsWith(CACHE_PREFIX) && key !== CACHE)
      .map(key => caches.delete(key)));
    if (keys.includes('visual-timer-v1')) {
      const legacy = await caches.open('visual-timer-v1');
      const requests = await legacy.keys();
      const files = new Set(FILES.map(file => new URL(file, SCOPE).href));
      if (requests.length === files.size && requests.every(request => files.has(request.url))) {
        await caches.delete('visual-timer-v1');
      }
    }
    await self.clients.claim();
  }
  event.waitUntil(cleanUp());
});

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET' || !request.url.startsWith(SCOPE)) return;

  async function respond() {
    const cache = await caches.open(CACHE);
    if (request.mode === 'navigate') {
      const url = new URL(request.url);
      url.search = '';
      if (url.href === SCOPE || url.href === INDEX) {
        const page = await cache.match(INDEX);
        if (page) return page;
      }
    }
    return (await cache.match(request)) || fetch(request);
  }
  event.respondWith(respond());
});
