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
  customNote?: string;
}

export interface FullTripPlanDaySpec {
  themeTitle: string;
  holidayTip: string;
  stops: StarterRouteStopSpec[];
}

export interface FullTripPlan {
  id: 'plan-a' | 'plan-b' | 'plan-c' | 'plan-d';
  code: string;
  badge: string;
  title: string;
  subtitle: string;
  hotelMoves: string;
  feasibility: string;
  budget1Room: string;
  budget2Rooms: string;
  hotelSummary: string;
  bookingFocus: string;
  accent: string;
  days: Record<string, FullTripPlanDaySpec>;
}

export interface StarterRouteTemplate {
  id: string;
  badge: string;
  title: string;
  summary: string;
  stops: StarterRouteStopSpec[];
}

/**
 * Curated, geographically sequential, New Year holiday-safe Xiaohongshu route presets per day.
 */
export const DAY_ROUTE_PRESETS: Record<string, StarterRouteTemplate[]> = {
  '2026-12-30': [
    {
      id: 'd1-xhs-firstlove',
      badge: '小红书热推',
      title: '红砖雪灯 +《First Love》炉端烧 + AOAO 夜场',
      summary: '落地进城轻装出发：红砖厅舍雪灯 → 提前电话约ウタリ炉端烧（或免约奥芝）→ 开至 22:00 的 AOAO 企鹅馆',
      stops: [
        { wishId: 'w-akarenga', time: '17:15', endTime: '18:00' },
        { wishId: 'w-utari-robata', time: '18:30', endTime: '20:15' },
        { wishId: 'w-aoao-sapporo', time: '20:30', endTime: '21:45' },
      ],
    },
    {
      id: 'd1-xhs-aoao',
      badge: '暴雪暖游',
      title: '甘虾汤咖喱 + AOAO 都市夜场水族馆',
      summary: '不惧冬季降雪与晚点弹性：奥芝商店热汤咖喱 → 大通雪灯散步 → 开到 22:00 的 AOAO 企鹅馆',
      stops: [
        { wishId: 'w-okushiba', time: '17:30', endTime: '19:00' },
        { wishId: 'w-odori', time: '19:15', endTime: '20:00' },
        { wishId: 'w-aoao-sapporo', time: '20:15', endTime: '21:45' },
      ],
    },
    {
      id: 'd1-xhs-yakiniku',
      badge: '接地气扫街',
      title: '美人鱼咖啡 + 狸小路扫货 + 炭や爆汁烧肉',
      summary: '狸小路有顶棚不怕风雪：先买热拿铁与防滑鞋套，晚上直奔中岛公园旁高性价比盐烤烧肉',
      stops: [
        { wishId: 'w-mermaid-coffee', time: '17:15', endTime: '18:00' },
        { wishId: 'w-tanukikoji', time: '18:10', endTime: '19:30' },
        { wishId: 'w-sumiya-yakiniku', time: '20:00', endTime: '21:30' },
      ],
    },
  ],
  '2026-12-31': [
    {
      id: 'd2-xhs-zenibako-tenguyama',
      badge: '小红书顶流',
      title: '钱函 + 朝里 + 船见坂 + 天狗山《情书》J 人卡点线',
      summary: 'JR 普通车坐右侧看海：钱函雪滩 → 朝里 → 三角市场/船见坂 → 天狗山 16:00 蓝调 → 夜空烤肉 + 23:00 钟楼跨年',
      stops: [
        { wishId: 'w-zenibako', time: '09:00', endTime: '10:00' },
        { wishId: 'w-asari', time: '10:20', endTime: '10:55' },
        { wishId: 'w-sankaku-letao', time: '11:20', endTime: '12:40' },
        { wishId: 'w-funamizaka', time: '12:50', endTime: '13:30' },
        { wishId: 'w-tenguyama', time: '14:40', endTime: '16:50' },
        { wishId: 'w-yozora-jingisukan', time: '19:00', endTime: '20:45' },
        { wishId: 'w-clock-tower', time: '23:00', endTime: '00:30' },
      ],
    },
    {
      id: 'd2-xhs-otaru-cruise',
      badge: '慢逛浪漫',
      title: '小樽煤油灯 + 水天宫 + 运河岸边煤气灯线',
      summary: '南小樽由南向北不走回头路：LeTAO → 北一煤油灯 → 水天宫 → 世壱屋/若鸡时代 → 浅草桥岸边煤气灯（游船 31 停航）→ 钟楼跨年',
      stops: [
        { wishId: 'w-letao-main', time: '10:30', endTime: '11:30' },
        { wishId: 'w-kitaichi-hall', time: '11:45', endTime: '12:45' },
        { wishId: 'w-otaru-suitengu', time: '13:10', endTime: '13:50' },
        { wishId: 'w-otaru-naruto', time: '14:10', endTime: '15:15' },
        { wishId: 'w-otaru-canal', time: '15:45', endTime: '16:45' },
        { wishId: 'w-kushidori', time: '19:00', endTime: '21:00' },
        { wishId: 'w-clock-tower', time: '23:00', endTime: '00:30' },
      ],
    },
    {
      id: 'd2-xhs-rusutsu-fireworks',
      badge: '须住度假村',
      title: '留寿都粉雪 + 20:30 千发跨年烟火（含过夜/包车）',
      summary: '注意回札幌末班巴士约 17:00，公交无法看完 20:30 花火返城！仅适合当晚入住留寿都或包车往返',
      stops: [
        { wishId: 'w-rusutsu-nye', time: '10:30', endTime: '21:00' },
      ],
    },
  ],
  '2027-01-01': [
    {
      id: 'd3-xhs-nye-zero-miss',
      badge: '元旦零踩雷',
      title: '神宫初诣 + 雪中北极熊 + 羊之丘 + 旭山免费蓝调',
      summary: '100% 避开元旦闭店潮：北海道神宫初诣 → 元旦照常开的圆山动物园与羊之丘 → 免费旭山纪念公园替代休运藻岩山 → 24h 山冈家',
      stops: [
        { wishId: 'w-jingu', time: '09:30', endTime: '11:00' },
        { wishId: 'w-maruyama-zoo', time: '11:15', endTime: '13:00' },
        { wishId: 'w-hitsujigaoka', time: '14:00', endTime: '15:15' },
        { wishId: 'w-asahiyama-memorial', time: '16:00', endTime: '17:00' },
        { wishId: 'w-shingen-ramen', time: '18:30', endTime: '20:00' },
      ],
    },
    {
      id: 'd3-xhs-snowtube-onsen',
      badge: '玩雪泡汤',
      title: '泷野 200 米免费雪圈 + 二见吊桥 + 定山溪/丰平峡雪汤',
      summary: '12:15 离园建议打车 30 分直切定山溪（无直达公交、省 1.5h 绕真驹内）：趁 16:10 日落前先拍二见吊桥，再泡元旦无休雪见汤',
      stops: [
        { wishId: 'w-takino-suzuran', time: '09:30', endTime: '12:15' },
        { wishId: 'w-jozankei-bridge', time: '14:00', endTime: '14:30' },
        { wishId: 'w-jozankei', time: '14:35', endTime: '17:00' },
        { wishId: 'w-ramen-yokocho', time: '19:00', endTime: '20:15' },
      ],
    },
    {
      id: 'd3-xhs-outlet-koganeyu',
      badge: '元旦血拼',
      title: '三井奥莱元旦首日买买买 + 小金汤秘境硫磺汤',
      summary: '全室内恒温不怕暴雪：上午冲元旦照常开（9:30–20:00）的三井奥莱北广岛，下午去百年小金汤泡白浊硫磺雪汤',
      stops: [
        { wishId: 'w-mitsui-outlet', time: '10:00', endTime: '14:00' },
        { wishId: 'w-koganeyu', time: '15:30', endTime: '18:00' },
        { wishId: 'w-kushidori', time: '19:30', endTime: '21:00' },
      ],
    },
  ],
  '2027-01-02': [
    {
      id: 'd4-xhs-coffee-hatsunuri',
      badge: '小红书爆款',
      title: 'Smooch 暴雪咖啡 + 北菓楼 + 初卖提前取花丸号 + 藻岩山',
      summary: '1/2 商场全面复活！先去 Stellar Place 6F 提前取根室花丸号（初卖日等位 2–3h），穿插北菓楼与初卖，傍晚登 1/2 复开的藻岩山（佐藤圣代常休至 1/2 改核 PaL）',
      stops: [
        { wishId: 'w-smooch-coffee', time: '09:30', endTime: '10:30' },
        { wishId: 'w-kitakaro-main', time: '11:00', endTime: '12:00' },
        { wishId: 'w-tanukikoji', time: '12:15', endTime: '14:30' },
        { wishId: 'w-hanamaru', time: '14:30', endTime: '16:30' },
        { wishId: 'w-moiwa', time: '17:15', endTime: '19:15' },
        { wishId: 'w-parfait', time: '20:00', endTime: '21:15' },
      ],
    },
    {
      id: 'd4-xhs-asahiyama-biei',
      badge: '童话雪景团',
      title: '旭山企鹅散步 + 美瑛圣诞树 + 精灵露台一日游',
      summary: '精准卡 1/2 旭山动物园新年首日开园！跟札幌出发一日大巴团把企鹅巡游、孤独圣诞树与雪夜原木屋一次集齐',
      stops: [
        { wishId: 'w-asahiyama-zoo', time: '10:30', endTime: '12:45' },
        { wishId: 'w-biei-bluepond', time: '14:00', endTime: '15:30' },
        { wishId: 'w-furano-ningle', time: '16:15', endTime: '17:15' },
        { wishId: 'w-soup-curry-king', time: '20:00', endTime: '21:15' },
      ],
    },
    {
      id: 'd4-xhs-volcano-lake',
      badge: '道央大景',
      title: '登别地狱谷 + 有珠山缆车 + 洞爷湖黄金一日游',
      summary: '小红书道央王牌包车/拼车线：白雪硫磺火山口 → 昭和新山 & 有珠山高空缆车 → 洞爷湖远望羊蹄山 → 回札幌吃和牛汉堡排',
      stops: [
        { wishId: 'w-noboribetsu', time: '10:00', endTime: '11:30' },
        { wishId: 'w-usuzan-showashinzan', time: '13:00', endTime: '14:45' },
        { wishId: 'w-toya', time: '15:00', endTime: '16:15' },
        { wishId: 'w-yoshidaya-wagyu', time: '19:30', endTime: '20:45' },
      ],
    },
    {
      id: 'd4-xhs-ski-maruyama',
      badge: '粉雪+夜景',
      title: '盘溪早班轻滑 + 世壱屋海胆 + 丸井今井初卖 + 藻岩山',
      summary: '08:30 早班出发距市区 20 分钟轻滑粉雪 → 12:45 稳赶 TableCheck 网订世壱屋午市（14:00 截单）→ 下午北菓楼 + 丸井今井 B1 圆山牛乳 → 1/2 复开藻岩山',
      stops: [
        { wishId: 'w-bankei-ski', time: '08:30', endTime: '11:30' },
        { wishId: 'w-uni-yoichiya', time: '12:45', endTime: '13:45' },
        { wishId: 'w-kitakaro-main', time: '14:15', endTime: '15:15' },
        { wishId: 'w-maruyama-milk', time: '15:30', endTime: '16:30' },
        { wishId: 'w-moiwa', time: '17:15', endTime: '19:00' },
      ],
    },
  ],
  '2027-01-03': [
    {
      id: 'd5-xhs-daimaru-cts',
      badge: '扫货满分',
      title: '大丸 1/3 初卖抢 SNOW CHEESE + 新千岁吃逛收官',
      summary: '09:00 排大丸 B1 初卖抢 SNOW CHEESE & BLUE POND + 8F 宝可梦 → 六花亭冰夹心 → 13:30 抵新千岁冲 Calbee+ 现炸薯条与一幻拉面（16:00 回国际线办退税）',
      stops: [
        { wishId: 'w-snow-cheese', time: '09:00', endTime: '10:15' },
        { wishId: 'w-pokemon-daimaru', time: '10:20', endTime: '11:10' },
        { wishId: 'w-rokkatei-main', time: '11:20', endTime: '12:20' },
        { wishId: 'w-cts-calbee-plus', time: '13:45', endTime: '14:30' },
        { wishId: 'w-cts-ramen', time: '14:40', endTime: '15:30' },
        { wishId: 'w-cts-omiyage', time: '15:30', endTime: '16:10' },
      ],
    },
    {
      id: 'd5-xhs-market-onsen',
      badge: '松弛躺平',
      title: '二条市场海鲜 + 六花亭本店 + 新千岁 4F 露天温泉',
      summary: '不赶抢货的松弛返程：二条市场海鲜丼 → 六花亭 2F 冰夹心（避开年末休的 Saera）→ 13:30 抵机场先泡 4F 露天雪风汤再逛微笑之路（16:15 回国际线退税）',
      stops: [
        { wishId: 'w-nijo', time: '09:00', endTime: '10:15' },
        { wishId: 'w-rokkatei-main', time: '10:45', endTime: '11:45' },
        { wishId: 'w-cts-onsen', time: '13:30', endTime: '14:50' },
        { wishId: 'w-cts-doraemon', time: '15:00', endTime: '15:40' },
        { wishId: 'w-cts-omiyage', time: '15:40', endTime: '16:15' },
      ],
    },
  ],
};

export const DAY_STARTER_ROUTES: Record<string, StarterRouteTemplate> = Object.fromEntries(
  Object.entries(DAY_ROUTE_PRESETS).map(([dayId, presets]) => [dayId, presets[0]]),
);

/**
 * 4 real-time verified full 5-day / 4-night Hokkaido New Year plans synced from Feishu Wiki (audited 2026.12.13).
 */
export const FULL_TRIP_PLANS: FullTripPlan[] = [
  {
    id: 'plan-a',
    code: '方案 A',
    badge: '道央稳妥 ⭐ 首选',
    title: '道央 0 换酒店 · 全能出片版',
    subtitle: '雪地不搬行李 · 钱函小樽无折返 + 美瑛雪原 + 定山溪雪汤 + 1/2 初卖全兼顾',
    hotelMoves: '0 换房（札幌连住 4 晚）',
    feasibility: '★★★★★ 9.5/10 最稳首选',
    budget1Room: '¥4,500–6,900',
    budget2Rooms: '¥6,400–8,600',
    hotelSummary: '札幌王子（带露天温泉，1间约 ¥630 / 2间 ¥1,230）或 札幌华盛顿广场（JR 站步行 5 分，1间 ¥715 / 2间 ¥1,420）',
    bookingFocus: '锁 4 晚札幌可退房 + TableCheck 约 12.31 世壱屋小樽店 + 订 1.1 美瑛中文团 & 1.2 河童 Liner 巴士',
    accent: '#2B5C4D',
    days: {
      '2026-12-30': {
        themeTitle: '方案 A · 落地札幌初遇：汤咖喱 / 炉端烧 + AOAO 企鹅夜场',
        holidayTip: 'CX580 冬季准点率 44% 须留弹性；GARAKU 12/30 仅午市（15:00 LO），奥芝商店临行前核对官网年末营业（兜底 Soup Curry KING / SAMURAI）；AOAO 21:00 最终入馆。',
        stops: [
          {
            wishId: 'w-okushiba',
            time: '18:00',
            endTime: '19:30',
            customNote: '免预约首选（临行前核对奥芝官网 12/30 晚营业，备选 Soup Curry KING / SAMURAI；若电话约到ウタリ炉端烧可直接替换）',
          },
          {
            wishId: 'w-aoao-sapporo',
            time: '20:00',
            endTime: '21:30',
            customNote: '12/30 开至 22:00（21:00 最后入馆，若航班延误超 1h 当弹性项）；顺逛狸小路 24h MEGA 唐吉诃德囤防滑冰爪与暖贴',
          },
          {
            wishId: 'w-parfait',
            time: '21:40',
            endTime: '22:30',
            customNote: '薄野餐后圣代收尾（出发前查当日 IG；牛奶村年末年始多休勿盲跑）',
          },
        ],
      },
      '2026-12-31': {
        themeTitle: '方案 A · 大晦日零折返：钱函雪滩 → 船见坂 → 世壱屋小樽店 → 北一 → 打车上天狗山 → 钟楼跨年',
        holidayTip: '按地理严格顺路拉直零折返：钱函 → 小樽站出站 5 分先拍船见坂 → 经运河吃 11:00 世壱屋小樽运河店 → 同街向南走 4 分喝北一煤油灯 → 14:20 门外直接打车 10 分直上天狗山（16:45 抢下山）→ 返札幌跨年！',
        stops: [
          {
            wishId: 'w-zenibako',
            time: '08:30',
            endTime: '09:35',
            customNote: '乘 JR 普通车（每小时 2–3 班，坐右侧看海）拍钱函纯白雪滩（钱函/朝里二选一省等车时间；白熊咖啡冬季 11:00 才开）',
          },
          {
            wishId: 'w-funamizaka',
            time: '10:15',
            endTime: '10:45',
            customNote: 'JR 小樽站出站步行 5 分顺路先拍《情书》直通大海雪坡（趁早人少顺光，避免吃完再回小樽站折返！）',
          },
          {
            wishId: 'w-uni-yoichiya-otaru',
            time: '11:00',
            endTime: '12:20',
            customNote: '由船见坂下坡经小樽运河步行 10 分直达！官网实锤 12/31 营业，TableCheck 提前锁 11:00 第一波座（备选三角市场滝波食堂）',
          },
          {
            wishId: 'w-kitaichi-hall',
            time: '12:30',
            endTime: '14:15',
            customNote: '与世壱屋在同一条堺町通、向南步行仅 4 分钟！12/31 营业 9:00–17:00（仅饮品），14:20 门外直接打车 10 分（约 1,500 円）赴天狗山零折返',
          },
          {
            wishId: 'w-tenguyama',
            time: '14:35',
            endTime: '16:50',
            customNote: '12/31 官网实锤 9:00–17:00（末班上 16:48 / 下 17:00），16:00 登顶拍 16:25 蓝调，16:45 抢排下山接 9 路巴士回站',
          },
          {
            wishId: 'w-yozora-jingisukan',
            time: '19:00',
            endTime: '20:45',
            customNote: '跨年晚餐须提前在 Tabelog 锁位（实查可订：ラムグチカズヤ2nd / 二代目辰よし / 居酒屋炎）',
          },
          {
            wishId: 'w-clock-tower',
            time: '23:00',
            endTime: '00:30',
            customNote: '官网实锤 12/31 23:00–01:00 免费特别开馆迎新年！地铁不通宵，住札幌站/大通步行回房',
          },
        ],
      },
      '2027-01-01': {
        themeTitle: '方案 A · 元旦：美瑛纯白雪原 & 精灵露台一日团（可与 D4 互换含旭山企鹅）',
        holidayTip: '元旦市区 90% 独立店休业，跟 GetYourGuide 中文一日团（约 ¥320–420/人）零踩雷；想看 1/2 首开的旭山动物园企鹅可把本团与 D4 互换；回城晚餐务必提前在 Tabelog 锁座或吃 24h 山冈家。',
        stops: [
          {
            wishId: 'w-biei-bluepond',
            time: '08:30',
            endTime: '15:30',
            customNote: '札幌站集合一日团：孤独圣诞树 → 白须瀑布蓝河 → 白金青池冬季点灯（避开 1/1 休园的旭山动物园）',
          },
          {
            wishId: 'w-furano-ningle',
            time: '16:00',
            endTime: '17:15',
            customNote: '黄昏蓝调时刻看 15 座原木森林小屋暖灯亮起，拍完乘团车返札幌',
          },
          {
            wishId: 'w-shingen-ramen',
            time: '19:30',
            endTime: '20:45',
            customNote: '元旦晚餐推荐 Tabelog 提前订「ジンギスカーン / 札幌 鮨 よこ田」，未约到保底冲狸小路 4 丁目 24h 山冈家',
          },
        ],
      },
      '2027-01-02': {
        themeTitle: '方案 A · 初卖日从北到南零折返：定山溪雪汤 → JR 站根室花丸 → 北菓楼 → 狸小路初卖 → 藻岩山',
        holidayTip: '按地理从北到南一笔拉直：定山溪巴士终点就是 JR 札幌站，下车立刻去 Stellar Place 6F 取根室花丸号并就地逛初卖，随后一路向南走北菓楼 → 三越/丸井今井/狸小路 → 薄野乘市电直上 1/2 复开的藻岩山缆车，彻底告别南北来回折返！',
        stops: [
          {
            wishId: 'w-jozankei',
            time: '08:30',
            endTime: '11:45',
            customNote: '河童 Liner 巴士 60 分直达（j-bus 预约，满座可换普通定铁巴士）：选「汤之花 定山渓殿(1,180円免约)」或「丰平峡温泉」',
          },
          {
            wishId: 'w-jozankei-bridge',
            time: '11:45',
            endTime: '12:25',
            customNote: '午间顺光拍朱红二见吊桥与白雪峡谷，乘 12:40 巴士直达终点 JR 札幌站',
          },
          {
            wishId: 'w-hanamaru',
            time: '13:50',
            endTime: '15:35',
            customNote: '定山溪巴士下车即 JR 札幌站！立刻冲 Stellar Place 6F 取号，等位期间逛 Stellar Place 初卖，叫号后吃厚切扇贝与蟹脚汤（0 折返）',
          },
          {
            wishId: 'w-kitakaro-main',
            time: '15:45',
            endTime: '16:35',
            customNote: '从札幌站向南步行 6 分即达！1/2 复开的安藤忠雄百年图书馆，吃甜品买开拓米果',
          },
          {
            wishId: 'w-tanukikoji',
            time: '16:45',
            endTime: '18:05',
            customNote: '继续向南走 5 分逛丸井今井（B1 圆山牛乳 1/2 照常开，至 18:00）· 三越 · 狸小路，随后薄野乘市电赴藻岩山',
          },
          {
            wishId: 'w-moiwa',
            time: '18:30',
            endTime: '20:30',
            customNote: '1/2 正式复开（11:00–22:00）登藻岩山看日本新三大雪夜全景（下山后可选 Tabelog 订トトリ/リリー烤肉或 PaL 圣代）',
          },
        ],
      },
      '2027-01-03': {
        themeTitle: '方案 A · 归程日：大丸 09:30 分头抢货 + 六花亭 2F 首开 + 新千岁收官',
        holidayTip: '大丸 1/3 09:30 首开，建议两人分头各排 SNOW CHEESE & BLUE POND；六花亭 2F 茶室 1/3 正式开年营业！2026.11 免税新制须托运前过 KIOSK/VJW 核验实物，叠加香港 55 分转机，16:00 前务必回国际航站楼！',
        stops: [
          {
            wishId: 'w-snow-cheese',
            time: '09:00',
            endTime: '10:20',
            customNote: '09:00 到大丸 B1（09:30 开门），强烈建议两人分头各排 SNOW CHEESE 与 BLUE POND（奶酪饼干不可免税）',
          },
          {
            wishId: 'w-pokemon-daimaru',
            time: '10:25',
            endTime: '11:00',
            customNote: '顺上大丸 8F 逛阿罗拉六尾宝可梦中心（参拜党可改 09:00 先赴北海道神宫）',
          },
          {
            wishId: 'w-rokkatei-main',
            time: '11:10',
            endTime: '12:15',
            customNote: '1/3 正式开年营业！2F 落地窗茶室吃现做朗姆葡萄冰淇淋夹心 + 免费续杯热咖啡',
          },
          {
            wishId: 'w-cts-calbee-plus',
            time: '13:45',
            endTime: '14:25',
            customNote: '13:00 搭 JR 快速抵机场，先冲国内线 2F 买 Calbee+ 现炸扇贝酱油薯条与札幌农学校苹果派',
          },
          {
            wishId: 'w-cts-ramen',
            time: '14:30',
            endTime: '15:15',
            customNote: '3F 拉面道场一幻甘虾味噌拉面（或食堂街 LAVI 汤咖喱）收官',
          },
          {
            wishId: 'w-cts-omiyage',
            time: '15:20',
            endTime: '15:55',
            customNote: '国内线 2F 补齐六花亭/Royce 装大箱，16:00 前回国际航站楼过 2026.11 新制退税核验再托运直挂',
          },
        ],
      },
    },
  },
  {
    id: 'plan-b',
    code: '方案 B',
    badge: '登别住雪汤',
    title: '道央 + 登别露天硫磺雪汤住一晚',
    subtitle: '换 1 次房升级真·一泊二食雪见温泉 · 10:30/11:45 直通巴士抵机场 4h 逛买',
    hotelMoves: '换 1 房（札幌 3 晚 + 登别 1 晚）',
    feasibility: '★★★★★ 9.0/10 温泉升级',
    budget1Room: '¥5,800–8,500',
    budget2Rooms: '¥7,800–10,500',
    hotelSummary: '札幌 3 晚同方案 A + 1.2 登别住「登别雅亭」(1间 ¥1,285 / 2间 ¥2,510) 或「登别格兰」(1间 ¥2,045) — 比洞爷湖乃之风省 ¥3,500+',
    bookingFocus: '先查 1.2 登别房态 + 立刻预约 1.3 道南机场直通巴士（真实班次 10:30 或 11:45，始发前 2h 截止）+ Eki-net 锁 1.2 特急北斗',
    accent: '#7C5A34',
    days: {
      '2026-12-30': {
        themeTitle: '方案 B · 落地札幌：汤咖喱 / 炉端烧 + AOAO 企鹅夜场',
        holidayTip: 'D1–D3 与方案 A 一致：落地吃奥芝商店（临行核营业，兜底 KING / SAMURAI）→ 开至 22:00 的 AOAO 企鹅馆 & 狸小路囤冰爪。',
        stops: [
          {
            wishId: 'w-okushiba',
            time: '18:00',
            endTime: '19:30',
            customNote: '免预约甘虾汤咖喱开局（兜底 Soup Curry KING / SAMURAI；进阶电话约ウタリ炉端烧）',
          },
          {
            wishId: 'w-aoao-sapporo',
            time: '20:00',
            endTime: '21:30',
            customNote: '狸小路 moyuk 4–6F 夜游企鹅馆（21:00 最后入馆），顺逛 24h 唐吉诃德囤防滑冰爪',
          },
          {
            wishId: 'w-parfait',
            time: '21:40',
            endTime: '22:30',
            customNote: '薄野餐后圣代收尾',
          },
        ],
      },
      '2026-12-31': {
        themeTitle: '方案 B · 大晦日零折返：钱函雪滩 → 船见坂 → 世壱屋小樽店 → 北一 → 打车上天狗山 → 钟楼跨年',
        holidayTip: '按地理严格顺路拉直：钱函 → 出站 5 分先拍船见坂 → 经运河吃 11:00 世壱屋小樽店 → 同街向南走 4 分喝北一煤油灯 → 14:20 门外直接打车 10 分直上天狗山（16:45 抢下山）；23:00 时计台免费跨年。',
        stops: [
          {
            wishId: 'w-zenibako',
            time: '08:30',
            endTime: '09:35',
            customNote: 'JR 普通车右侧看海拍钱函雪滩（钱函/朝里二选一，省等车时间）',
          },
          {
            wishId: 'w-funamizaka',
            time: '10:15',
            endTime: '10:45',
            customNote: 'JR 小樽站出站步行 5 分先拍船见坂雪坡，不走回头路',
          },
          {
            wishId: 'w-uni-yoichiya-otaru',
            time: '11:00',
            endTime: '12:20',
            customNote: '下坡经运河直达！TableCheck 网订世壱屋小樽运河店（12/31 营业；备选三角市场滝波食堂）',
          },
          {
            wishId: 'w-kitaichi-hall',
            time: '12:30',
            endTime: '14:15',
            customNote: '同街向南步行 4 分喝 167 盏煤油灯奶茶，14:20 门外直接打车 10 分赴天狗山缆车站',
          },
          {
            wishId: 'w-tenguyama',
            time: '14:35',
            endTime: '16:50',
            customNote: '12/31 末班下山 17:00，16:00 登顶拍蓝调，16:45 抢排下山接 9 路巴士',
          },
          {
            wishId: 'w-yozora-jingisukan',
            time: '19:00',
            endTime: '20:45',
            customNote: 'Tabelog 提前锁 12/31 跨年晚餐（ラムグチカズヤ2nd / 居酒屋炎）',
          },
          {
            wishId: 'w-clock-tower',
            time: '23:00',
            endTime: '00:30',
            customNote: '札幌时计台 23:00–01:00 免费特别开馆迎新年',
          },
        ],
      },
      '2027-01-01': {
        themeTitle: '方案 B · 元旦：美瑛纯白雪原 & 精灵露台一日团',
        holidayTip: '元旦避开市区闭店潮，跟中文一日团看孤独圣诞树、白须瀑布、青池点灯与精灵露台；返城晚餐务必提前在 Tabelog 订座或走 24h 山冈家。',
        stops: [
          {
            wishId: 'w-biei-bluepond',
            time: '08:30',
            endTime: '15:30',
            customNote: '美瑛孤独圣诞树 + 白须瀑布 + 白金青池冬季点灯一日团',
          },
          {
            wishId: 'w-furano-ningle',
            time: '16:00',
            endTime: '17:15',
            customNote: '富良野森林精灵露台黄昏亮灯',
          },
          {
            wishId: 'w-shingen-ramen',
            time: '19:30',
            endTime: '20:45',
            customNote: '提前订 1/1 晚「ジンギスカーン / 鮨よこ田」，未约到保底狸小路 24h 山冈家',
          },
        ],
      },
      '2027-01-02': {
        themeTitle: '方案 B · 温泉升级日：上午北菓楼 & 1/2 初卖 → 下午登别地狱谷 & 硫磺雪汤一泊二食',
        holidayTip: '已移除闭园的登别熊牧场（冬季 16:30 闭园/15:50 末班入园赶不上）！10:00 寄箱扫货，13:30 乘 JR 特急北斗赴登别，趁 16:15 日落前专心拍雪中地狱谷硫磺烟 → 18:00 泡汤享一泊二食！',
        stops: [
          {
            wishId: 'w-kitakaro-main',
            time: '10:00',
            endTime: '10:55',
            customNote: '退房寄箱后先逛 1/2 复开的安藤忠雄北菓楼本馆，抢梦不思议大泡芙',
          },
          {
            wishId: 'w-tanukikoji',
            time: '11:05',
            endTime: '12:45',
            customNote: '丸井今井（B1 吃 1/2 照常开的圆山牛乳白芭菲）· 三越 · Stellar Place 初卖扫货，13:00 取箱乘 13:30 特急北斗',
          },
          {
            wishId: 'w-noboribetsu',
            time: '15:25',
            endTime: '16:45',
            customNote: '入住登别雅亭/格兰后立刻步行 5–10 分拍日落前雪中地狱谷硫磺白烟（熊牧场冬季 15:50 停入已略过）；18:00 享一泊二食与乳白露天雪汤',
          },
        ],
      },
      '2027-01-03': {
        themeTitle: '方案 B · 机场终极收官：清晨雪汤 → 10:30 直通巴士 11:45 抵新千岁（4h 深度逛买）',
        holidayTip: '已按道南巴士官网修正真实时刻：选 10:30 班（约 11:45 抵机场）或 11:45 班（约 13:00 抵，完全预约制、始发前 2h 截止）！11:45 抵机场排美瑛选果玉米面包机会最大（无整理券随时截队，买到即惊喜）；16:00 前回国际线办 2026.11 新制退税核验！',
        stops: [
          {
            wishId: 'w-cts-biei-corn',
            time: '11:55',
            endTime: '13:30',
            customNote: '乘 10:30 道南直通巴士约 11:45 抵机场！直冲国内线 2F 排美瑛选果玉米面包（无整理券随时截队）+ SNOW CHEESE + 札幌农学校苹果派',
          },
          {
            wishId: 'w-cts-calbee-plus',
            time: '13:40',
            endTime: '14:20',
            customNote: '现炸热乎版薯条三兄弟（扇贝酱油味）+ 牛乳长崎蛋糕',
          },
          {
            wishId: 'w-cts-ramen',
            time: '14:25',
            endTime: '15:10',
            customNote: '3F 拉面道场一幻拉面或 LAVI 汤咖喱',
          },
          {
            wishId: 'w-cts-doraemon',
            time: '15:15',
            endTime: '15:55',
            customNote: '3F 微笑之路逛哆啦A梦 / 机场限定 Pokémon / Royce 巧克力工坊，16:00 前回国际线办退税核验与托运',
          },
        ],
      },
    },
  },
  {
    id: 'plan-c',
    code: '方案 C',
    badge: '函馆+小樽双夜景',
    title: '函馆百万夜景跨年 + 小樽复航游船版',
    subtitle: '换 2 次房（须先确认北斗双程有票！）· 函馆山夜景 + 1/2 补回小樽复航暖炉游船',
    hotelMoves: '换 2 房（札幌 1+2 晚 + 函馆 1 晚）',
    feasibility: '★★★★☆ 7.5/10 抢票前置',
    budget1Room: '¥5,600–9,200',
    budget2Rooms: '¥6,900–11,000',
    hotelSummary: '札幌同酒店 1+2 晚（确认跨晚寄大箱）+ 12.31 函馆住「格兰蒂亚站前」(1间 ¥485 / 2间 ¥770) 或「La Vista 函馆湾」(1间 ¥2,400 含封神海鲜早)',
    bookingFocus: '前置生死线：今天先上 Eki-net 查 12.31 & 1.1 JR 特急北斗连续 2 座（全车指定席极易满），买到票再锁函馆房与 1.2 世壱屋小樽店！',
    accent: '#B4342B',
    days: {
      '2026-12-30': {
        themeTitle: '方案 C · 落地札幌：整理 1 晚轻装过夜包 + 汤咖喱 + AOAO 夜场',
        holidayTip: '入住时务必向前台确认次日大箱跨晚寄存，12/31 只背轻装过夜包乘特急北斗去函馆！CX580 若延误超 1h，AOAO（21:00 最终入馆）作弹性项。',
        stops: [
          {
            wishId: 'w-okushiba',
            time: '18:00',
            endTime: '19:30',
            customNote: '奥芝商店 / Soup Curry KING（或提前在 Tabelog 订仅 12/30 营业的和牛寿喜烧「ごすけ」）',
          },
          {
            wishId: 'w-aoao-sapporo',
            time: '20:00',
            endTime: '21:30',
            customNote: '顺逛开至 22:00 的 AOAO 企鹅馆，并在狸小路 24h 唐吉诃德买好防滑冰爪',
          },
        ],
      },
      '2026-12-31': {
        themeTitle: '方案 C · 大晦日南下函馆：红砖仓库 & 八幡坂 → 函馆山百万夜景 → 温泉跨年',
        holidayTip: '08:30 档 JR 特急北斗全车指定席（约 3h45m，选前行左侧靠海座）须提前在 Eki-net 抢到票！金森仓库物贩 17:00 闭店；函馆山缆车 12/31 官网实锤 17:30 末班上 / 19:00 末班下，务必 16:00 前登顶！',
        stops: [
          {
            wishId: 'w-hakodate-kanemori',
            time: '12:30',
            endTime: '15:30',
            customNote: '12:20 抵函馆，午餐养和轩盐拉面/幸运小丑汉堡 → 漫步金森红砖仓库（17:00 闭店）、八幡坂雪坡与元町教堂群',
          },
          {
            wishId: 'w-hakodate-mt',
            time: '16:00',
            endTime: '18:15',
            customNote: '市电十字街步行至缆车站（往返 1,800円，17:30 末班上/19:00 末班下）；下山赴 Tabelog 预约晚餐「すし蔵 / いか太郎」+ 酒店顶楼温泉跨年',
          },
        ],
      },
      '2027-01-01': {
        themeTitle: '方案 C · 元旦：函馆封神海鲜早 → 特急北斗返札幌 → 旭山免费蓝调夜景',
        holidayTip: '放弃 1/1–1/6 全休的村上海胆，吃 La Vista 海鲜自助早或朝市元旦营业食堂；10:30 档特急北斗（右侧靠海）返札幌；旭山纪念公园 1/1 巴士为日祝减班，建议圆山站直接打车 10 分上去省等车。',
        stops: [
          {
            wishId: 'w-hakodate-morning',
            time: '07:30',
            endTime: '09:30',
            customNote: '住 La Vista 享封神海鲜早（或逛函馆朝市元旦营业的 30–40 家食堂），乘 10:30 档 JR 特急北斗返札幌',
          },
          {
            wishId: 'w-asahiyama-memorial',
            time: '16:00',
            endTime: '17:15',
            customNote: '14:30 返抵札幌取箱入住后，圆山站打车 10 分直奔 24h 免费旭山纪念公园拍 16:25 蓝调全景（1/1 公园部分洗手间冬闭）',
          },
          {
            wishId: 'w-shingen-ramen',
            time: '18:30',
            endTime: '20:00',
            customNote: '元旦晚餐提前在 Tabelog 锁「ジンギスカーン / 鮨よこ田」，保底狸小路 4 丁目 24h 山冈家',
          },
        ],
      },
      '2027-01-02': {
        themeTitle: '方案 C · 补回小樽零折返：钱函 → 船见坂 → 世壱屋(最终营业日) → 北一 → 1/2 复航运河暖炉游船',
        holidayTip: '顺路零折返！钱函 → 出小樽站 5 分先拍船见坂 → 下坡吃 11:00 世壱屋小樽运河店（1/2 搬迁前最后营业日！）→ 同街向南 4 分北一煤油灯 → 慢步回运河乘 1/2 复航的 16:00 暖炉游船！',
        stops: [
          {
            wishId: 'w-zenibako',
            time: '08:30',
            endTime: '09:35',
            customNote: 'JR 普通车坐右侧看海，钱函出站拍纯白海滩雪景',
          },
          {
            wishId: 'w-funamizaka',
            time: '10:15',
            endTime: '10:45',
            customNote: 'JR 小樽站出站步行 5 分先拍《情书》斜坡机位船见坂',
          },
          {
            wishId: 'w-uni-yoichiya-otaru',
            time: '11:00',
            endTime: '12:20',
            customNote: '下坡经运河直达！TableCheck 网订世壱屋小樽运河店（1/3 起搬迁休，1/2 正好赶上！）或备选三角市场滝波食堂',
          },
          {
            wishId: 'w-kitaichi-hall',
            time: '12:35',
            endTime: '14:45',
            customNote: '同街向南走 4 分逛北一煤油灯咖啡、LeTAO 与上坡 8 分的水天宫，随后慢步回运河中央桥',
          },
          {
            wishId: 'w-otaru-cruise',
            time: '16:00',
            endTime: '16:45',
            customNote: '1/2 正式复航！电暖船舱水上赏日落煤气灯蓝调（须提前官网订票；如更想俯瞰海港也可替换为 14:35 打车上天狗山）',
          },
          {
            wishId: 'w-tanukikoji',
            time: '18:00',
            endTime: '19:45',
            customNote: '17:15 乘 JR 返札幌逛 Stellar Place 初卖至 20:00，晚间 Tabelog 订トトリ本店 / 炭火焼リリー',
          },
        ],
      },
      '2027-01-03': {
        themeTitle: '方案 C · 归程日：大丸 09:30 分头抢货 / 神宫初诣 + 新千岁收官',
        holidayTip: '大丸 1/3 09:30 开门（建议两人分头各排 SNOW CHEESE & BLUE POND），13:15 搭 JR 抵机场，16:00 前回国际线先过 2026.11 新制退税核验再托运安检！',
        stops: [
          {
            wishId: 'w-snow-cheese',
            time: '09:00',
            endTime: '10:20',
            customNote: '大丸 1/3 09:30 开门，两人分头排 SNOW CHEESE & BLUE POND + 8F 宝可梦中心',
          },
          {
            wishId: 'w-jingu',
            time: '10:45',
            endTime: '12:00',
            customNote: '圆山雪林参拜北海道神宫求新年御守与判官饼',
          },
          {
            wishId: 'w-cts-calbee-plus',
            time: '13:50',
            endTime: '14:30',
            customNote: '新千岁国内线 2F 吃 Calbee+ 现炸薯条 + 札幌农学校苹果派',
          },
          {
            wishId: 'w-cts-ramen',
            time: '14:35',
            endTime: '15:20',
            customNote: '3F 一幻拉面或 LAVI 汤咖喱收官',
          },
          {
            wishId: 'w-cts-omiyage',
            time: '15:25',
            endTime: '15:55',
            customNote: '2F 打包伴手礼，16:00 前回国际线过退税核验与值机直挂',
          },
        ],
      },
    },
  },
  {
    id: 'plan-d',
    code: '方案 D',
    badge: '小红书松弛 🆕',
    title: '小红书松弛治愈 · 玩雪泡汤不赶团',
    subtitle: '0 换房 · 零早起大巴团 · 泷野免费雪圈 + 盘溪早班轻滑 + 藻岩山复开 + 机场露天汤',
    hotelMoves: '0 换房（札幌连住 4 晚）',
    feasibility: '★★★★★ 9.5/10 元旦零闭店',
    budget1Room: '¥4,100–6,300',
    budget2Rooms: '¥6,000–8,000',
    hotelSummary: '同方案 A 札幌站连住 4 晚（札幌王子 ¥630起 / 华盛顿广场 ¥715起），省去跨城特急与早起大巴团费用，4 套方案中性价比最高',
    bookingFocus: '锁 4 晚札幌可退房 + TableCheck 订 12.31 世壱屋小樽店 & 1.2 世壱屋札幌南二条店 + Tabelog 锁 12.31 & 1.1 晚餐',
    accent: '#2B5972',
    days: {
      '2026-12-30': {
        themeTitle: '方案 D · 雪夜初遇：红砖雪灯 → 汤咖喱 / ウタリ炉端烧 → AOAO 企鹅夜场',
        holidayTip: 'CX580 冬季准点率 44% 须留弹性；以红砖雪灯 + 奥芝商店（兜底 KING / SAMURAI）+ 开至 22:00 的 AOAO 企鹅馆为主轴，顺逛 24h 唐吉诃德囤冰爪。',
        stops: [
          {
            wishId: 'w-akarenga',
            time: '17:15',
            endTime: '17:55',
            customNote: '旧北海道厅红砖前庭拍雪夜暖黄亮灯',
          },
          {
            wishId: 'w-okushiba',
            time: '18:10',
            endTime: '19:40',
            customNote: '免预约奥芝甘虾汤咖喱（临行核营业，兜底 Soup Curry KING / SAMURAI；若电话约到ウタリ可直接替换）',
          },
          {
            wishId: 'w-aoao-sapporo',
            time: '20:00',
            endTime: '21:30',
            customNote: '狸小路 moyuk 4–6F 看北跳岩企鹅夜场（21:00 最后入馆），顺逛 24h 唐吉诃德囤冰爪',
          },
        ],
      },
      '2026-12-31': {
        themeTitle: '方案 D · 大晦日慢逛小樽：北一煤油灯 + 水天宫 + 炸鸡 + 运河岸边煤气灯 + 钟楼跨年',
        holidayTip: '从南小樽站由南向北零折返！小樽运河游船 12/31–1/1 官网停航，改为浅草桥岸边煤气灯与手宫线厚雪铁轨漫步；23:00 札幌时计台官网实锤免费跨年。',
        stops: [
          {
            wishId: 'w-letao-main',
            time: '10:00',
            endTime: '11:00',
            customNote: '乘 JR 至南小樽站，先上 LeTAO 3F 免费展望塔俯瞰雪顶童话十字路口（早起可先在钱函站拍雪滩）',
          },
          {
            wishId: 'w-kitaichi-hall',
            time: '11:15',
            endTime: '12:15',
            customNote: '12/31 营业 9:00–17:00（仅饮品），北一硝子三号馆 167 盏手工煤油灯喝热奶茶',
          },
          {
            wishId: 'w-otaru-suitengu',
            time: '12:30',
            endTime: '13:10',
            customNote: '堺町通步行上坡 8 分，避开人潮拍高台鸟居与小樽港海景',
          },
          {
            wishId: 'w-otaru-naruto',
            time: '13:30',
            endTime: '14:45',
            customNote: '若鸡时代本店啃滚烫爆汁半身炸鸡（12/31 约 18:30 提早闭店；也可换 TableCheck 网订的世壱屋海胆）',
          },
          {
            wishId: 'w-otaru-temiya',
            time: '15:00',
            endTime: '15:40',
            customNote: '旧手宫线厚雪铁轨散步拍照',
          },
          {
            wishId: 'w-otaru-canal',
            time: '15:45',
            endTime: '16:45',
            customNote: '浅草桥岸边等 16:00 煤气灯亮起拍蓝调石仓倒影（避开停航游船）',
          },
          {
            wishId: 'w-kushidori',
            time: '19:00',
            endTime: '21:00',
            customNote: '返札幌吃 Tabelog 预约晚餐（ラムグチカズヤ2nd / 居酒屋炎 / 串鸟）',
          },
          {
            wishId: 'w-clock-tower',
            time: '23:00',
            endTime: '00:30',
            customNote: '札幌时计台 23:00–01:00 官网实锤免费开馆迎新年',
          },
        ],
      },
      '2027-01-01': {
        themeTitle: '方案 D · 元旦 100% 实锤开放：泷野雪圈 → 趁日落前拍二见吊桥 → 定山溪/丰平峡雪汤',
        holidayTip: '已修正中转与日落顺序！泷野→定山溪无直达公交（元旦 12 路巴士部分班次 ◇ 停运），12:15 离园强烈建议打车 30–35 分直切定山溪（省 1.5h 绕真驹内），趁 16:10 日落前先拍二见吊桥再泡汤，17:30 前搭车返城！',
        stops: [
          {
            wishId: 'w-takino-suzuran',
            time: '09:30',
            endTime: '12:15',
            customNote: '真驹内站换中央巴士 30 分：1/1 免费入园畅玩 200 米雪圈 + 冰瀑（怕冷可换 1/1 9:30 开门的三井奥莱北广岛）；12:15 离园打车 30 分直切定山溪',
          },
          {
            wishId: 'w-jozankei-bridge',
            time: '14:00',
            endTime: '14:30',
            customNote: '趁 16:10 日落前有光先拍朱红二见吊桥与白雪峡谷！（原先 16:45 天已全黑）',
          },
          {
            wishId: 'w-jozankei',
            time: '14:35',
            endTime: '17:00',
            customNote: '泡元旦无休的定山溪汤之花 / 丰平峡温泉（10:00–22:30）或汤元小金汤；17:30 前乘定铁巴士回市区（核对元旦 ◇ 运休班次）',
          },
          {
            wishId: 'w-shingen-ramen',
            time: '19:00',
            endTime: '20:30',
            customNote: '返城吃 Tabelog 预约晚餐或狸小路 4 丁目 24h 山冈家保底',
          },
        ],
      },
      '2027-01-02': {
        themeTitle: '方案 D · 盘溪早班轻滑（或暴雪咖啡）+ 世壱屋海胆 + 丸井今井初卖 + 藻岩山夜景',
        holidayTip: '已将盘溪滑雪提前至 08:30 出发，确保 12:45 稳赶世壱屋午市（约 14:00 截单）！不滑雪则 10:00 慢逛北菓楼 + 中岛公园；下午丸井今井 B1 吃 1/2 照常开的圆山牛乳白芭菲 + 1/2 复开的藻岩山百万雪夜！',
        stops: [
          {
            wishId: 'w-bankei-ski',
            time: '08:30',
            endTime: '11:30',
            customNote: '08:30 早班出发（圆山站巴士 13 分直达）轻滑 2h 稳赶午市；不滑雪换 10:00 北菓楼本馆 + 中岛公园雪林（Smooch 咖啡当天查 IG）',
          },
          {
            wishId: 'w-uni-yoichiya',
            time: '12:45',
            endTime: '13:45',
            customNote: 'TableCheck 网订「世壱屋 札幌南二条店」（1/2 正常营业，约 14:00 截单），吃无明矾海胆拼金枪鱼大腹',
          },
          {
            wishId: 'w-kitakaro-main',
            time: '14:15',
            endTime: '15:15',
            customNote: '逛安藤忠雄改造的北菓楼札幌本馆（1/2 复开）',
          },
          {
            wishId: 'w-maruyama-milk',
            time: '15:25',
            endTime: '16:30',
            customNote: '逛丸井今井 1/2 初卖，直奔 B1 专柜吃照常营业的「圆山牛乳白芭菲」与狸小路中古店',
          },
          {
            wishId: 'w-moiwa',
            time: '17:00',
            endTime: '19:00',
            customNote: '1/2 正式复开（11:00–22:00）！登藻岩山俯瞰日本新三大雪夜全景，晚间可接根室花丸或トトリ烤肉',
          },
        ],
      },
      '2027-01-03': {
        themeTitle: '方案 D · 松弛收官：二条市场早市 + 六花亭 2F 首开 + 新千岁 4F 露天温泉',
        holidayTip: '六花亭 2F 茶室 1/3 正式开年营业（避开年末年始多休的 Saera）！13:15 抵机场先泡 4F 天然露天汤（1/3 归省高峰如遇限流先逛 2F/3F），16:00 前务必回国际线过 2026.11 新制退税核验！',
        stops: [
          {
            wishId: 'w-nijo',
            time: '09:00',
            endTime: '10:15',
            customNote: '二条市场吃海鲜丼配蟹脚味噌汤（想抢伴手礼也可 09:00 两人分头去大丸 B1 排 SNOW CHEESE & BLUE POND）',
          },
          {
            wishId: 'w-rokkatei-main',
            time: '10:45',
            endTime: '11:50',
            customNote: '1/3 正式开年营业！六花亭札幌本店 2F 茶室吃现做朗姆葡萄冰淇淋夹心 + 免费续杯热咖啡',
          },
          {
            wishId: 'w-cts-onsen',
            time: '13:15',
            endTime: '14:35',
            customNote: '早抵新千岁先寄箱，泡国内线 4F 万叶之汤露天雪风池（仅现场排队，如遇 1/3 限流先逛 2F/3F）',
          },
          {
            wishId: 'w-cts-calbee-plus',
            time: '14:40',
            endTime: '15:15',
            customNote: '国内线 2F 买 Calbee+ 现炸薯条、札幌农学校苹果派与 3F 一幻拉面',
          },
          {
            wishId: 'w-cts-omiyage',
            time: '15:20',
            endTime: '15:55',
            customNote: '补齐伴手礼装大箱，16:00 前回国际线先过 2026.11 新制退税核验再托运安检',
          },
        ],
      },
    },
  },
];
