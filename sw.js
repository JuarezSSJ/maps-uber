const CACHE = 'app-v3';
const SHELL = [
  './',
  'index.html',
  'manifest.webmanifest',
  'icon-192-v2.png',
  'icon-512-v2.png'
];

self.addEventListener('install', e => {
  e.waitUntil(
    caches.open(CACHE).then(c => c.addAll(SHELL))
  );
  self.skipWaiting();
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(ks => Promise.all(
        ks.filter(k => k !== CACHE && k !== 'shared')
          .map(k => caches.delete(k))
      ))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', e => {
  const r = e.request;
  const u = new URL(r.url);

  // Share target (POST)
  if (r.method === 'POST' && u.pathname.endsWith('/share-target')) {
    e.respondWith((async () => {
      const f = (await r.formData()).get('image');
      if (f) {
        const c = await caches.open('shared');
        await c.put(
          new URL('shared-image', self.registration.scope).href,
          new Response(f)
        );
      }
      return Response.redirect(
        new URL('./?shared=1', self.registration.scope).href,
        303
      );
    })());
    return;
  }

  if (r.method !== 'GET') return;

  const same = u.origin === location.origin;
  const allowed = same ||
    u.hostname === 'cdn.jsdelivr.net' ||
    u.hostname === 'tessdata.projectnaptha.com';
  if (!allowed) return;

  const save = res => {
    if (res.ok) {
      const cp = res.clone();
      caches.open(CACHE).then(c => c.put(r, cp));
    }
    return res;
  };

  e.respondWith(
    same
      ? fetch(r).then(save).catch(() =>
          caches.open(CACHE).then(c => c.match(r, { ignoreSearch: true }))
        )
      : caches.match(r).then(h => h || fetch(r).then(save))
  );
});
