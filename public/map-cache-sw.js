/* eslint-disable no-restricted-globals */
// Dedicated Map Tile Cache Service Worker for 北国纪行 (sapporo-2027)
// ONLY caches map tile image requests; never intercepts /api/trip or app bundles.

const TILE_CACHE_NAME = 'sapporo-map-tiles-v1';
const MAX_CACHED_TILES = 1600;

const ALLOWED_TILE_HOSTS = new Set([
  'mt0.google.com',
  'mt1.google.com',
  'mt2.google.com',
  'mt3.google.com',
  'tile.openstreetmap.org',
  'a.tile.openstreetmap.org',
  'b.tile.openstreetmap.org',
  'c.tile.openstreetmap.org',
  'server.arcgisonline.com',
  'services.arcgisonline.com',
  'cyberjapandata.gsi.go.jp',
]);

function isTileRequest(url) {
  try {
    const parsed = new URL(url);
    if (!ALLOWED_TILE_HOSTS.has(parsed.hostname)) return false;
    return true;
  } catch {
    return false;
  }
}

self.addEventListener('install', (event) => {
  event.waitUntil(self.skipWaiting());
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter((key) => key.startsWith('sapporo-map-tiles-') && key !== TILE_CACHE_NAME)
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

async function trimCacheIfNeeded(cache) {
  try {
    const keys = await cache.keys();
    if (keys.length <= MAX_CACHED_TILES) return;
    const excess = keys.length - MAX_CACHED_TILES;
    await Promise.all(keys.slice(0, excess).map((req) => cache.delete(req)));
  } catch {
    // ignore quota/trim errors
  }
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  if (!isTileRequest(request.url)) return;

  event.respondWith(
    (async () => {
      const cache = await caches.open(TILE_CACHE_NAME);
      const cached = await cache.match(request.url);
      if (cached) {
        return cached;
      }

      try {
        const networkResponse = await fetch(request);
        // Cache successful CORS or opaque tile responses
        if (networkResponse && (networkResponse.ok || networkResponse.type === 'opaque')) {
          cache.put(request.url, networkResponse.clone()).then(() => {
            if (Math.random() < 0.05) trimCacheIfNeeded(cache);
          });
        }
        return networkResponse;
      } catch (err) {
        // Offline fallback: return cached if somehow matched, otherwise fail cleanly
        const fallback = await cache.match(request.url);
        if (fallback) return fallback;
        throw err;
      }
    })(),
  );
});
