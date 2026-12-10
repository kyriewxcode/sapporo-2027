import type { TimelineItem, WishlistItem } from '../types/trip';
import {
  estimateTransitBetween,
  haversineKm,
  resolveTimelineItemCoords,
} from '../data/placeCoords';

export interface RouteStopCoord {
  id: string;
  title: string;
  lat: number;
  lng: number;
}

export interface RouteLegGeometry {
  fromId: string;
  toId: string;
  mode: 'foot' | 'driving';
  coordinates: [number, number][]; // [lat, lng] pairs for Leaflet
  distanceMeters: number;
  durationSeconds: number;
  isRoadExact: boolean;
  midpoint: [number, number];
  label: string;
}

export interface ComputedDayRoute {
  legs: RouteLegGeometry[];
  totalDistanceKm: number;
  totalDurationMinutes: number;
  isRoadExact: boolean;
}

const LEG_MEMORY_CACHE = new Map<string, RouteLegGeometry>();

function makeLegKey(a: RouteStopCoord, b: RouteStopCoord, mode: 'foot' | 'driving'): string {
  return `${mode}:${a.lat.toFixed(4)},${a.lng.toFixed(4)}->${b.lat.toFixed(4)},${b.lng.toFixed(4)}`;
}

function formatLegLabel(
  mode: 'foot' | 'driving',
  distanceMeters: number,
  durationSeconds: number,
): string {
  const km = distanceMeters / 1000;
  const distText = km < 1 ? `${Math.max(50, Math.round(distanceMeters))}m` : `${km.toFixed(1)}km`;
  const mins = Math.max(2, Math.round(durationSeconds / 60));
  const timeText = mins >= 60 ? `${Math.floor(mins / 60)}h${mins % 60 ? `${mins % 60}m` : ''}` : `${mins}分`;
  return mode === 'foot' ? `步行 ${timeText} · ${distText}` : `车程 ${timeText} · ${distText}`;
}

export function buildFallbackLeg(a: RouteStopCoord, b: RouteStopCoord): RouteLegGeometry {
  const est = estimateTransitBetween(a, b);
  const mode: 'foot' | 'driving' = est.km <= 1.5 ? 'foot' : 'driving';
  const distanceMeters = Math.round(est.km * 1000 * 1.18);
  const durationSeconds =
    mode === 'foot'
      ? Math.max(120, Math.round((distanceMeters / 1000 / 3.8) * 3600))
      : Math.max(240, Math.round((distanceMeters / 1000 / 34) * 3600 + 300));

  return {
    fromId: a.id,
    toId: b.id,
    mode,
    coordinates: [
      [a.lat, a.lng],
      [b.lat, b.lng],
    ],
    distanceMeters,
    durationSeconds,
    isRoadExact: false,
    midpoint: [(a.lat + b.lat) / 2, (a.lng + b.lng) / 2],
    label: formatLegLabel(mode, distanceMeters, durationSeconds),
  };
}

async function fetchSingleOsrmLeg(
  a: RouteStopCoord,
  b: RouteStopCoord,
  signal?: AbortSignal,
): Promise<RouteLegGeometry> {
  const straightKm = haversineKm(a, b);
  if (straightKm < 0.08) {
    return buildFallbackLeg(a, b);
  }

  const mode: 'foot' | 'driving' = straightKm <= 1.6 ? 'foot' : 'driving';
  const key = makeLegKey(a, b, mode);
  const cached = LEG_MEMORY_CACHE.get(key);
  if (cached) {
    return { ...cached, fromId: a.id, toId: b.id };
  }

  const profile = mode === 'foot' ? 'foot' : 'driving';
  const url = `https://router.project-osrm.org/route/v1/${profile}/${a.lng.toFixed(5)},${a.lat.toFixed(5)};${b.lng.toFixed(5)},${b.lat.toFixed(5)}?overview=full&geometries=geojson`;

  try {
    const controller = new AbortController();
    const timeout = window.setTimeout(() => controller.abort(), 5500);
    const onExternalAbort = () => controller.abort();
    signal?.addEventListener('abort', onExternalAbort, { once: true });

    const res = await fetch(url, { signal: controller.signal });
    window.clearTimeout(timeout);
    signal?.removeEventListener('abort', onExternalAbort);

    if (!res.ok) return buildFallbackLeg(a, b);
    const json = (await res.json()) as {
      routes?: {
        distance: number;
        duration: number;
        geometry: { coordinates: [number, number][] };
      }[];
    };
    const route = json.routes?.[0];
    if (!route || !route.geometry?.coordinates?.length) {
      return buildFallbackLeg(a, b);
    }

    const coordinates: [number, number][] = route.geometry.coordinates.map(([lng, lat]) => [
      lat,
      lng,
    ]);
    const midIdx = Math.floor(coordinates.length / 2);
    const midpoint = coordinates[midIdx] || [(a.lat + b.lat) / 2, (a.lng + b.lng) / 2];

    // Public OSRM demo uses car speeds even on /foot, so compute realistic Hokkaido winter
    // walking/driving durations from OSRM's exact road distance.
    const adjustedDuration =
      mode === 'foot'
        ? Math.max(120, Math.round((route.distance / 1000 / 3.8) * 3600))
        : Math.max(Math.round(route.duration * 1.25), Math.round((route.distance / 1000 / 35) * 3600 + 240));

    const leg: RouteLegGeometry = {
      fromId: a.id,
      toId: b.id,
      mode,
      coordinates,
      distanceMeters: route.distance,
      durationSeconds: adjustedDuration,
      isRoadExact: true,
      midpoint,
      label: formatLegLabel(mode, route.distance, adjustedDuration),
    };

    LEG_MEMORY_CACHE.set(key, leg);
    return leg;
  } catch {
    return buildFallbackLeg(a, b);
  }
}

export async function fetchRoadRoute(
  stops: RouteStopCoord[],
  signal?: AbortSignal,
): Promise<ComputedDayRoute> {
  if (stops.length < 2) {
    return { legs: [], totalDistanceKm: 0, totalDurationMinutes: 0, isRoadExact: false };
  }

  const pairs: [RouteStopCoord, RouteStopCoord][] = [];
  for (let i = 0; i < stops.length - 1; i++) {
    pairs.push([stops[i], stops[i + 1]]);
  }

  const legs = await Promise.all(pairs.map(([a, b]) => fetchSingleOsrmLeg(a, b, signal)));
  const totalDistanceKm = legs.reduce((acc, l) => acc + l.distanceMeters, 0) / 1000;
  const totalDurationMinutes = Math.round(
    legs.reduce((acc, l) => acc + l.durationSeconds, 0) / 60,
  );
  const isRoadExact = legs.some((l) => l.isRoadExact);

  return { legs, totalDistanceKm, totalDurationMinutes, isRoadExact };
}

export function buildDayGoogleMapsDirUrl(stops: RouteStopCoord[]): string | null {
  if (stops.length < 2) return null;
  const first = stops[0];
  const last = stops[stops.length - 1];
  const middle = stops.slice(1, -1);

  const params = new URLSearchParams({
    api: '1',
    origin: `${first.lat.toFixed(5)},${first.lng.toFixed(5)}`,
    destination: `${last.lat.toFixed(5)},${last.lng.toFixed(5)}`,
    travelmode: 'transit',
  });
  if (middle.length > 0) {
    params.set(
      'waypoints',
      middle.map((s) => `${s.lat.toFixed(5)},${s.lng.toFixed(5)}`).join('|'),
    );
  }
  return `https://www.google.com/maps/dir/?${params.toString()}`;
}

/**
 * Optimize a day's non-flight stops to minimize total travel distance (nearest-neighbor + 2-opt),
 * keeping arrival flights at the front and departure flights at the end.
 */
export function optimizeDayItemsOrder(
  items: TimelineItem[],
  wishlist: WishlistItem[],
): { items: TimelineItem[]; savedKm: number; changed: boolean } {
  const leadingFlights: TimelineItem[] = [];
  const trailingFlights: TimelineItem[] = [];
  const middle: TimelineItem[] = [];

  let seenNonFlight = false;
  for (const item of items) {
    if (item.kind === 'flight' && !seenNonFlight) {
      leadingFlights.push(item);
    } else if (item.kind === 'flight' && seenNonFlight) {
      trailingFlights.push(item);
    } else {
      seenNonFlight = true;
      middle.push(item);
    }
  }

  const geocoded = middle
    .map((item) => ({ item, coords: resolveTimelineItemCoords(item, wishlist) }))
    .filter(
      (entry): entry is { item: TimelineItem; coords: NonNullable<typeof entry.coords> } =>
        Boolean(entry.coords),
    );
  const ungeocoded = middle.filter((item) => !resolveTimelineItemCoords(item, wishlist));

  if (geocoded.length < 3) {
    return { items, savedKm: 0, changed: false };
  }

  const totalDist = (arr: typeof geocoded) => {
    let sum = 0;
    for (let i = 0; i < arr.length - 1; i++) {
      sum += haversineKm(arr[i].coords, arr[i + 1].coords);
    }
    return sum;
  };

  const originalKm = totalDist(geocoded);

  // Anchor start: if there's a leading flight (CTS), start near CTS; otherwise keep first stop or Sapporo Sta
  const startAnchor =
    leadingFlights.length > 0
      ? resolveTimelineItemCoords(leadingFlights[leadingFlights.length - 1], wishlist)
      : null;

  const remaining = [...geocoded];
  const ordered: typeof geocoded = [];

  if (startAnchor) {
    // Pick stop nearest to arrival anchor
    remaining.sort(
      (a, b) => haversineKm(startAnchor, a.coords) - haversineKm(startAnchor, b.coords),
    );
    ordered.push(remaining.shift()!);
  } else {
    // Keep the user's chosen first stop as starting point
    ordered.push(remaining.shift()!);
  }

  while (remaining.length > 0) {
    const last = ordered[ordered.length - 1];
    let bestIdx = 0;
    let bestD = Infinity;
    for (let i = 0; i < remaining.length; i++) {
      const d = haversineKm(last.coords, remaining[i].coords);
      if (d < bestD) {
        bestD = d;
        bestIdx = i;
      }
    }
    ordered.push(remaining.splice(bestIdx, 1)[0]);
  }

  // 2-opt local refinement (preserving index 0 start)
  let improved = true;
  while (improved) {
    improved = false;
    for (let i = 1; i < ordered.length - 1; i++) {
      for (let j = i + 1; j < ordered.length; j++) {
        const candidate = [
          ...ordered.slice(0, i),
          ...ordered.slice(i, j + 1).reverse(),
          ...ordered.slice(j + 1),
        ];
        if (totalDist(candidate) + 0.05 < totalDist(ordered)) {
          ordered.splice(0, ordered.length, ...candidate);
          improved = true;
        }
      }
    }
  }

  const optimizedKm = totalDist(ordered);
  const savedKm = Math.max(0, originalKm - optimizedKm);
  const changed = ordered.some((entry, idx) => entry.item.id !== geocoded[idx].item.id);

  if (!changed || savedKm < 0.08) {
    return { items, savedKm: 0, changed: false };
  }

  // Preserve original time slots across the reordered stops so schedule times stay chronological
  const originalTimes = geocoded.map((g) => ({
    time: g.item.time,
    endTime: g.item.endTime,
  }));
  const reorderedMiddle = ordered.map((entry, idx) => ({
    ...entry.item,
    time: originalTimes[idx]?.time || entry.item.time,
    endTime: originalTimes[idx]?.endTime,
  }));

  return {
    items: [...leadingFlights, ...reorderedMiddle, ...ungeocoded, ...trailingFlights],
    savedKm,
    changed: true,
  };
}

export interface StarterRouteStopSpec {
  wishId: string;
  time: string;
  endTime?: string;
}

export interface StarterRouteTemplate {
  title: string;
  summary: string;
  stops: StarterRouteStopSpec[];
}

/**
 * Curated, geographically sequential, New Year holiday-safe starter routes per day.
 */
export const DAY_STARTER_ROUTES: Record<string, StarterRouteTemplate> = {
  '2026-12-30': {
    title: '首晚札幌站暖胃与雪灯轻游',
    summary: '新千岁进城后不折腾，步行串起汤咖喱、大通灯树节与深夜圣代',
    stops: [
      { wishId: 'w-okushiba', time: '17:30', endTime: '19:00' },
      { wishId: 'w-odori', time: '19:20', endTime: '20:30' },
      { wishId: 'w-parfait', time: '21:00', endTime: '22:00' },
    ],
  },
  '2026-12-31': {
    title: '大晦日 · 小樽海边雪站到运河一线',
    summary: '朝里站 → 三角市场 → 小樽运河 → 北一硝子 → LeTAO，从北向南不走回头路',
    stops: [
      { wishId: 'w-asari', time: '09:30', endTime: '10:30' },
      { wishId: 'w-sankaku-letao', time: '11:15', endTime: '12:45' },
      { wishId: 'w-otaru-canal', time: '13:30', endTime: '15:00' },
      { wishId: 'w-kitaichi-hall', time: '15:15', endTime: '16:15' },
      { wishId: 'w-letao-main', time: '16:30', endTime: '17:30' },
    ],
  },
  '2027-01-01': {
    title: '元旦 · 北海道神宫初诣与藻岩山夜景',
    summary: '避开元旦商场休业：圆山神宫初诣 → 古民家咖啡 → 藻岩山雪夜 → 薄野烤肉',
    stops: [
      { wishId: 'w-jingu', time: '10:00', endTime: '11:45' },
      { wishId: 'w-morihiko', time: '12:15', endTime: '13:30' },
      { wishId: 'w-moiwa', time: '16:00', endTime: '18:00' },
      { wishId: 'w-daruma', time: '19:00', endTime: '20:30' },
    ],
  },
  '2027-01-02': {
    title: '初卖日 · 定山溪雪见温泉 + 札幌美食',
    summary: '上午去定山溪泡露天雪见温泉与雪谷吊桥，下午回札幌站逛初卖吃回转寿司',
    stops: [
      { wishId: 'w-jozankei', time: '10:00', endTime: '12:30' },
      { wishId: 'w-jozankei-bridge', time: '12:45', endTime: '13:45' },
      { wishId: 'w-tanukikoji', time: '16:00', endTime: '18:00' },
      { wishId: 'w-hanamaru', time: '18:30', endTime: '20:00' },
    ],
  },
  '2027-01-03': {
    title: '归程日 · 二条市场晨间海鲜与新千岁收官',
    summary: '退房后逛二条市场，下午提前进新千岁吃拉面道场、买齐伴手礼衔接 19:05 航班',
    stops: [
      { wishId: 'w-nijo', time: '09:30', endTime: '11:00' },
      { wishId: 'w-cts-ramen', time: '15:00', endTime: '16:00' },
      { wishId: 'w-cts-omiyage', time: '16:00', endTime: '17:00' },
    ],
  },
};
