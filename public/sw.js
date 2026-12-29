const CACHE_NAME = 'pokequiz-v4';
// Images des Pokémon : gardées d'une version à l'autre, elles ne changent pas
const MEDIA_CACHE = 'pokequiz-media-v1';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(async (c) => {
        const html = await (await fetch('./', { cache: 'no-cache' })).text();
        const assets = [...new Set(html.match(/\.\/assets\/[^"']+/g) || [])];
        await c.addAll(['./', './logo.png', './manifest.json', ...assets]);
      })
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k.startsWith('pokequiz-') && k !== CACHE_NAME && k !== MEDIA_CACHE).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

function keep(event, name, key, response) {
  const copy = response.clone();
  event.waitUntil(caches.open(name).then((c) => c.put(key, copy)).catch(() => {}));
  return response;
}

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Image déjà vue : affichée tout de suite, même sans connexion
  if (url.hostname === 'raw.githubusercontent.com' && req.destination === 'image') {
    event.respondWith(
      caches.match(req.url).then((hit) =>
        hit || fetch(req.url, { mode: 'cors', credentials: 'omit' })
          .then((r) => (r.ok ? keep(event, MEDIA_CACHE, req.url, r) : r)))
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  // Application : réseau d'abord (toujours la dernière version), copie locale sinon
  event.respondWith(
    fetch(req)
      .then((r) => (r.ok && r.status === 200 ? keep(event, CACHE_NAME, req, r) : r))
      .catch(() => caches.match(req, { ignoreSearch: true })
        .then((hit) => hit || (req.mode === 'navigate' ? caches.match('./') : null))
        .then((hit) => hit || Response.error()))
  );
});
