// TwoNook lightweight static-asset Service Worker (v3)
// - Cache-First with bounded pruning for hashed /assets/* (refusing SPA HTML fallbacks).
// - Stale-While-Revalidate for unhashed icons & manifest so PWA metadata stays fresh.
// - Never cache HTML navigations, /api/*, or /ws/*.
const CACHE_NAME = 'twonook-static-v3';
const MAX_ASSET_ENTRIES = 72;
const STATIC_META_PATHS = new Set([
  '/icon.svg',
  '/icon-192.png',
  '/icon-512.png',
  '/apple-touch-icon.png',
  '/manifest.webmanifest',
]);

async function pruneAssetCache(cache) {
  try {
    const keys = await cache.keys();
    const assetKeys = keys.filter((req) => new URL(req.url).pathname.startsWith('/assets/'));
    if (assetKeys.length <= MAX_ASSET_ENTRIES) return;
    const excess = assetKeys.slice(0, assetKeys.length - MAX_ASSET_ENTRIES);
    await Promise.all(excess.map((req) => cache.delete(req)));
  } catch {
    // Ignore storage quota / eviction errors
  }
}

self.addEventListener('install', (event) => {
  self.skipWaiting();
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) =>
        cache
          .addAll(['/icon.svg', '/icon-192.png', '/apple-touch-icon.png', '/manifest.webmanifest'])
          .catch(() => {})
      )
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

  // Unhashed icons & manifest: Stale-While-Revalidate so icon/metadata updates propagate cleanly
  if (STATIC_META_PATHS.has(url.pathname)) {
    event.respondWith(
      caches.open(CACHE_NAME).then((cache) =>
        cache.match(req).then((cached) => {
          const refresh = fetch(req)
            .then((res) => {
              const ct = (res.headers.get('content-type') || '').toLowerCase();
              if (res && res.status === 200 && !ct.includes('text/html')) {
                void cache.put(req, res.clone()).catch(() => {});
              }
              return res;
            })
            .catch(() => cached || Response.error());
          return cached || refresh;
        })
      )
    );
    return;
  }

  // Hashed Vite assets: Cache-First with strict HTML rejection + bounded cache pruning
  if (url.pathname.startsWith('/assets/')) {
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
            caches
              .open(CACHE_NAME)
              .then((c) => c.put(req, copy).then(() => pruneAssetCache(c)))
              .catch(() => {});
          }
          return res;
        });
      })
    );
  }
});
