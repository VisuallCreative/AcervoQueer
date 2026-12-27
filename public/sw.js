importScripts("https://cdn.pushalert.co/sw-92322.js");

const STATIC_CACHE = 'acervo-static-v25';
const POSTER_CACHE = 'acervo-posters-v1';
const MAX_POSTERS = 120;

const BYPASS_HOST_SUBSTRINGS = [
  'firestore.googleapis.com',
  'identitytoolkit.googleapis.com',
  'securetoken.googleapis.com',
  'firebaseinstallations.googleapis.com',
  'firebase.googleapis.com',
  'firebaseapp.com',
  'web.app',
  'apis.google.com',
  'gstatic.com',
  'googleusercontent.com',
  'drive.google.com',
  'youtube.googleapis.com',
  'accounts.google.com',
  'pushalert.co',
];

self.addEventListener('install', () => {
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key !== STATIC_CACHE && key !== POSTER_CACHE)
            .map((key) => caches.delete(key))
        )
      )
      .then(() => self.clients.claim())
  );
});

async function trimCache(cacheName, maxEntries) {
  const cache = await caches.open(cacheName);
  const keys = await cache.keys();
  if (keys.length <= maxEntries) return;
  const excess = keys.length - maxEntries;
  await Promise.all(keys.slice(0, excess).map((req) => cache.delete(req)));
}

function shouldBypass(url) {
  if (url.protocol !== 'https:' && url.protocol !== 'http:') return true;
  if (
    url.pathname.startsWith('/__/') ||
    url.pathname.startsWith('/api/') ||
    url.pathname.startsWith('/.well-known/') ||
    url.pathname === '/sw.js' ||
    url.pathname === '/drive-folders-cache.json' ||
    url.pathname === '/robots.txt' ||
    url.pathname === '/sitemap.xml' ||
    url.pathname === '/manifest.webmanifest'
  ) {
    return true;
  }
  return BYPASS_HOST_SUBSTRINGS.some((host) => url.hostname.includes(host));
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;

  let url;
  try {
    url = new URL(request.url);
  } catch {
    return;
  }

  if (shouldBypass(url)) return;

  const isSameOrigin = url.origin === self.location.origin;

  // 1) Navegação HTML: Network-first (sempre traz o deploy mais novo), com fallback em cache
  if (request.mode === 'navigate' && isSameOrigin) {
    event.respondWith(
      fetch(request)
        .then((response) => {
          if (response && response.ok) {
            const copy = response.clone();
            caches.open(STATIC_CACHE).then((cache) => cache.put('/', copy)).catch(() => {});
          }
          return response;
        })
        .catch(() => caches.match('/'))
    );
    return;
  }

  // 2) Fontes Google: Cache-first (rápido e imutável)
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const fresh = await fetch(request);
        if (fresh && (fresh.ok || fresh.type === 'opaque')) {
          cache.put(request, fresh.clone()).catch(() => {});
        }
        return fresh;
      })
    );
    return;
  }

  // 3) Assets estáticos do próprio site: Stale-While-Revalidate
  const isStaticAsset =
    isSameOrigin &&
    (url.pathname.startsWith('/assets/') ||
      /\.(js|css|svg|png|jpg|jpeg|webp|woff2?|ico)$/i.test(url.pathname));

  if (isStaticAsset) {
    event.respondWith(
      caches.open(STATIC_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((fresh) => {
            if (fresh && fresh.ok) {
              cache.put(request, fresh.clone()).catch(() => {});
            }
            return fresh;
          })
          .catch(() => cached);
        return cached || networkPromise;
      })
    );
    return;
  }

  // 4) Capas/posters externos: Stale-While-Revalidate com limite de entradas
  if (request.destination === 'image') {
    event.respondWith(
      caches.open(POSTER_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request)
          .then((fresh) => {
            if (fresh && (fresh.ok || fresh.type === 'opaque')) {
              cache
                .put(request, fresh.clone())
                .then(() => trimCache(POSTER_CACHE, MAX_POSTERS))
                .catch(() => {});
            }
            return fresh;
          })
          .catch(() => cached);
        return cached || networkPromise;
      })
    );
  }
});
