export type CacheableBasemap = 'google-zh' | 'google-hybrid' | 'osm' | 'arcgis-topo';

export const TILE_CACHE_NAME = 'sapporo-map-tiles-v1';

const TILE_URL_BUILDERS: Record<CacheableBasemap, (z: number, x: number, y: number) => string> = {
  'google-zh': (z, x, y) =>
    `https://mt${(x + y) & 3}.google.com/vt/lyrs=m&hl=zh-CN&x=${x}&y=${y}&z=${z}`,
  'google-hybrid': (z, x, y) =>
    `https://mt${(x + y) & 3}.google.com/vt/lyrs=y&hl=zh-CN&x=${x}&y=${y}&z=${z}`,
  osm: (z, x, y) => `https://tile.openstreetmap.org/${z}/${x}/${y}.png`,
  'arcgis-topo': (z, x, y) =>
    `https://server.arcgisonline.com/ArcGIS/rest/services/World_Topo_Map/MapServer/tile/${z}/${y}/${x}`,
};

let swRegistrationPromise: Promise<ServiceWorkerRegistration | null> | null = null;

export function registerMapTileServiceWorker(): Promise<ServiceWorkerRegistration | null> {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) {
    return Promise.resolve(null);
  }
  if (!swRegistrationPromise) {
    const swUrl = new URL('./map-cache-sw.js', window.location.href).href;
    swRegistrationPromise = navigator.serviceWorker
      .register(swUrl)
      .catch(() => null);
  }
  return swRegistrationPromise;
}

function latLngToTile(lat: number, lng: number, zoom: number): { x: number; y: number } {
  const n = 2 ** zoom;
  const x = Math.floor(((lng + 180) / 360) * n);
  const latRad = (lat * Math.PI) / 180;
  const y = Math.floor(
    ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n,
  );
  return { x, y };
}

interface TileBox {
  minLat: number;
  maxLat: number;
  minLng: number;
  maxLng: number;
  zooms: number[];
}

// Light set: immediate warm-up of 道央全览 + 札幌核心 + 小樽核心 (~30 tiles)
const LIGHT_HOKKAIDO_BOXES: TileBox[] = [
  // Central Hokkaido overview (Sapporo - Otaru - Jozankei - CTS)
  { minLat: 42.65, maxLat: 43.25, minLng: 140.92, maxLng: 141.75, zooms: [9, 10] },
  // Central Sapporo (Sapporo Sta / Odori / Susukino / Maruyama)
  { minLat: 43.03, maxLat: 43.08, minLng: 141.3, maxLng: 141.38, zooms: [13] },
  // Central Otaru (Canal / Sakaimachi / Station)
  { minLat: 43.18, maxLat: 43.21, minLng: 140.98, maxLng: 141.02, zooms: [13] },
];

// Full set: all 6 Hokkaido travel regions down to street detail z=14 (~105 tiles, ~1.8 MB)
const FULL_HOKKAIDO_BOXES: TileBox[] = [
  // Central Hokkaido overview
  { minLat: 42.45, maxLat: 43.3, minLng: 140.85, maxLng: 141.8, zooms: [9, 10] },
  // Sapporo greater area + detailed downtown walking grid
  { minLat: 43.01, maxLat: 43.1, minLng: 141.27, maxLng: 141.4, zooms: [12, 13] },
  { minLat: 43.04, maxLat: 43.076, minLng: 141.305, maxLng: 141.368, zooms: [14] },
  // Otaru canal & Sakaimachi
  { minLat: 43.175, maxLat: 43.215, minLng: 140.975, maxLng: 141.03, zooms: [13, 14] },
  // Jozankei onsen valley
  { minLat: 42.955, maxLat: 42.985, minLng: 141.15, maxLng: 141.22, zooms: [13] },
  // Noboribetsu Jigokudani
  { minLat: 42.485, maxLat: 42.51, minLng: 141.135, maxLng: 141.165, zooms: [13, 14] },
  // New Chitose Airport CTS
  { minLat: 42.765, maxLat: 42.8, minLng: 141.665, maxLng: 141.705, zooms: [13, 14] },
];

export function buildHokkaidoTileUrls(
  basemap: CacheableBasemap,
  mode: 'light' | 'full',
): string[] {
  const boxes = mode === 'full' ? FULL_HOKKAIDO_BOXES : LIGHT_HOKKAIDO_BOXES;
  const builder = TILE_URL_BUILDERS[basemap];
  const seen = new Set<string>();

  for (const box of boxes) {
    for (const z of box.zooms) {
      const topLeft = latLngToTile(box.maxLat, box.minLng, z);
      const bottomRight = latLngToTile(box.minLat, box.maxLng, z);
      for (let x = topLeft.x; x <= bottomRight.x; x++) {
        for (let y = topLeft.y; y <= bottomRight.y; y++) {
          seen.add(builder(z, x, y));
        }
      }
    }
  }

  return Array.from(seen);
}

export async function getCachedTileCount(): Promise<number> {
  if (typeof window === 'undefined' || !('caches' in window)) return 0;
  try {
    const cache = await caches.open(TILE_CACHE_NAME);
    const keys = await cache.keys();
    return keys.length;
  } catch {
    return 0;
  }
}

export interface PrecacheProgress {
  done: number;
  total: number;
  cached: number;
}

export async function precacheHokkaidoTiles(
  basemap: CacheableBasemap,
  mode: 'light' | 'full',
  onProgress?: (p: PrecacheProgress) => void,
  signal?: AbortSignal,
): Promise<PrecacheProgress> {
  const urls = buildHokkaidoTileUrls(basemap, mode);
  const total = urls.length;
  if (typeof window === 'undefined' || !('caches' in window)) {
    return { done: 0, total, cached: 0 };
  }

  const cache = await caches.open(TILE_CACHE_NAME);
  let done = 0;
  let cached = 0;
  let cursor = 0;

  // Polite concurrency (3 parallel) to stay fast without overwhelming tile servers
  const concurrency = mode === 'full' ? 4 : 2;

  const worker = async () => {
    while (cursor < urls.length) {
      if (signal?.aborted) return;
      const url = urls[cursor++];
      try {
        const hit = await cache.match(url);
        if (hit) {
          cached += 1;
        } else {
          const res = await fetch(url, { mode: 'cors', signal });
          if (res.ok) {
            await cache.put(url, res.clone());
            cached += 1;
          }
        }
      } catch {
        // Fallback to no-cors opaque caching if CORS isn't sent
        try {
          if (!signal?.aborted) {
            const opaqueRes = await fetch(url, { mode: 'no-cors', signal });
            if (opaqueRes.type === 'opaque') {
              await cache.put(url, opaqueRes.clone());
              cached += 1;
            }
          }
        } catch {
          // skip failed tile cleanly
        }
      } finally {
        done += 1;
        onProgress?.({ done, total, cached });
      }
    }
  };

  await Promise.all(Array.from({ length: concurrency }, () => worker()));
  return { done, total, cached };
}
