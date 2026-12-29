// TwoNook lightweight static-asset + Web Push Service Worker (v6)
// - Cache-First with bounded pruning + timeout/retry for hashed /assets/* (refusing SPA HTML fallbacks).
// - Stale-While-Revalidate for unhashed icons & manifest so PWA metadata stays fresh.
// - NEVER intercepts HTML navigations (avoids iOS Safari standalone PWA cached-HTML boot deadlocks), /api/*, or /ws/*.
const CACHE_NAME = 'twonook-static-v6';
const MAX_ASSET_ENTRIES = 72;
const ASSET_FETCH_TIMEOUT_MS = 10000;

async function fetchAssetWithRetry(req) {
  const attempt = async (retry) => {
    const controller = typeof AbortController === 'function' ? new AbortController() : null;
    const timer = controller ? setTimeout(() => controller.abort(), ASSET_FETCH_TIMEOUT_MS) : null;
    try {
      const init = retry ? { cache: 'reload' } : undefined;
      return await fetch(
        controller ? new Request(req, { ...(init || {}), signal: controller.signal }) : req
      );
    } finally {
      if (timer !== null) clearTimeout(timer);
    }
  };
  try {
    const res = await attempt(false);
    if (res && res.status >= 500 && res.status < 600) {
      return await attempt(true);
    }
    return res;
  } catch {
    return await attempt(true);
  }
}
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
  if (req.mode === 'navigate') return;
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
        return fetchAssetWithRetry(req).then((res) => {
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

// Gentle opt-in Web Push notification delivery (zero KPI, partner-only events)
self.addEventListener('push', (event) => {
  let payload = {
    title: 'TwoNook · 两个人的安静角落',
    body: '对方在窗台留了新的温柔回应',
    url: '/',
    tag: 'twonook-gentle',
    badge: 1,
  };
  if (event.data) {
    try {
      const parsed = event.data.json();
      if (parsed && typeof parsed === 'object') {
        payload = {
          title: typeof parsed.title === 'string' && parsed.title ? parsed.title : payload.title,
          body: typeof parsed.body === 'string' && parsed.body ? parsed.body : payload.body,
          url: typeof parsed.url === 'string' && parsed.url.startsWith('/') ? parsed.url : '/',
          tag: typeof parsed.tag === 'string' && parsed.tag ? parsed.tag : payload.tag,
          badge: typeof parsed.badge === 'number' ? parsed.badge : 1,
        };
      }
    } catch {
      try {
        const text = event.data.text();
        if (text) payload.body = text;
      } catch {
        // ignore
      }
    }
  }

  event.waitUntil(
    Promise.all([
      self.registration.showNotification(payload.title, {
        body: payload.body,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        tag: payload.tag,
        renotify: true,
        data: { url: payload.url },
      }),
      (async () => {
        try {
          if (self.navigator && typeof self.navigator.setAppBadge === 'function') {
            await self.navigator.setAppBadge(payload.badge || 1);
          }
        } catch {
          // ignore unsupported badge API
        }
      })(),
    ])
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const targetUrl =
    (event.notification.data && typeof event.notification.data.url === 'string'
      ? event.notification.data.url
      : '/') || '/';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        try {
          const clientPath = new URL(client.url).pathname;
          if (clientPath === targetUrl && 'focus' in client) {
            return client.focus();
          }
        } catch {
          // ignore
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetUrl);
      }
      return undefined;
    })
  );
});
