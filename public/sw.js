// TwoNook lightweight static-asset Service Worker (v2)
// - Bump cache name to purge any stale HTML or poisoned /assets/* responses from v1.
// - Only cache valid non-HTML hashed /assets/* & static icons.
// - Never cache HTML navigations (avoids serving stale index.html pointing to deleted chunks).
const CACHE_NAME = 'twonook-static-v2';

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(['/icon.svg', '/manifest.webmanifest']).catch(() => {}))
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;
  if (url.pathname.startsWith('/api/') || url.pathname.startsWith('/ws/')) return;

  // Hashed Vite assets & static icons: Cache-First, strictly refusing SPA HTML fallbacks
  if (
    url.pathname.startsWith('/assets/') ||
    url.pathname === '/icon.svg' ||
    url.pathname === '/manifest.webmanifest'
  ) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) {
          const cachedType = (cached.headers.get('content-type') || '').toLowerCase();
          if (!cachedType.includes('text/html')) return cached;
          caches.open(CACHE_NAME).then((c) => c.delete(req)).catch(() => {});
        }
        return fetch(req).then((res) => {
          const ct = (res.headers.get('content-type') || '').toLowerCase();
          if (res && res.status === 200 && ct.includes('text/html')) {
            // Stale hashed asset fell back to SPA index.html; never return or cache HTML as JS/CSS.
            return new Response('Stale asset', { status: 404, headers: { 'Cache-Control': 'no-store' } });
          }
          if (res && res.status === 200) {
            const copy = res.clone();
            caches.open(CACHE_NAME).then((c) => c.put(req, copy)).catch(() => {});
          }
          return res;
        });
      })
    );
  }
});
