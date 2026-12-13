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
      title: '泷野 200 米免费雪圈 + 丰平峡雪见露天汤',
      summary: '小红书元旦超爽动线：上午国营公园滑免费 200 米雪圈看冰瀑，下午直奔元旦照常营业的定山溪/丰平峡泡雪见汤',
      stops: [
        { wishId: 'w-takino-suzuran', time: '09:30', endTime: '12:30' },
        { wishId: 'w-jozankei', time: '14:00', endTime: '16:30' },
        { wishId: 'w-jozankei-bridge', time: '16:45', endTime: '17:30' },
        { wishId: 'w-ramen-yokocho', time: '19:30', endTime: '20:45' },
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
      title: 'Smooch 暴雪咖啡 + 安藤忠雄北菓楼 + 初卖福袋吃货线',
      summary: '1/2 商场与名店全面复活！中岛公园 4000 赞雪景咖啡 → 北菓楼抢梦不思议泡芙 → 1/2 初卖福袋 → 根室花丸 → 藻岩山/夜圣代',
      stops: [
        { wishId: 'w-smooch-coffee', time: '09:30', endTime: '10:30' },
        { wishId: 'w-kitakaro-main', time: '11:00', endTime: '12:15' },
        { wishId: 'w-tanukikoji', time: '12:30', endTime: '14:30' },
        { wishId: 'w-hanamaru', time: '15:00', endTime: '16:30' },
        { wishId: 'w-moiwa', time: '17:15', endTime: '19:15' },
        { wishId: 'w-satou-parfait', time: '20:00', endTime: '21:15' },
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
      title: '盘溪半日滑雪 + 世壱屋海胆 + 丸井今井初卖 + 藻岩山',
      summary: '上午距市区 20 分钟轻滑粉雪 → 午市 TableCheck 网订世壱屋海胆 → 下午北菓楼本馆 + 丸井今井 B1 圆山牛乳 → 1/2 复开的藻岩山百万雪夜',
      stops: [
        { wishId: 'w-bankei-ski', time: '09:15', endTime: '12:00' },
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
