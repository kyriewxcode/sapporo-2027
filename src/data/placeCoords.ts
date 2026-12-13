import type { AreaTag, TimelineItem, WishlistItem } from '../types/trip';

export interface PlaceGeoInfo {
  lat: number;
  lng: number;
  stationHint: string;
}

export interface RegionPreset {
  id: 'all' | 'sapporo' | 'otaru' | 'jozankei' | 'noboribetsu' | 'cts' | 'far';
  label: string;
  shortHint: string;
  center: [number, number];
  zoom: number;
}

export interface GeoHub {
  id: string;
  name: string;
  sublabel: string;
  lat: number;
  lng: number;
  kind: 'core' | 'airport' | 'region';
  minZoom?: number;
  maxZoom?: number;
}

export const REGION_PRESETS: RegionPreset[] = [
  {
    id: 'all',
    label: '道央全览',
    shortHint: '札幌 · 小樽 · 定山溪 · 登别 · 新千岁',
    center: [42.96, 141.32],
    zoom: 9,
  },
  {
    id: 'sapporo',
    label: '札幌市区',
    shortHint: '札幌站 · 大通 · 薄野 · 圆山',
    center: [43.0605, 141.346],
    zoom: 14,
  },
  {
    id: 'otaru',
    label: '小樽',
    shortHint: 'JR 札幌出发约 35 分钟',
    center: [43.1948, 141.001],
    zoom: 14,
  },
  {
    id: 'jozankei',
    label: '定山溪',
    shortHint: '札幌站巴士约 60 分钟',
    center: [42.971, 141.168],
    zoom: 13,
  },
  {
    id: 'noboribetsu',
    label: '登别',
    shortHint: 'JR 特急+巴士约 90 分钟',
    center: [42.497, 141.151],
    zoom: 15,
  },
  {
    id: 'cts',
    label: '新千岁',
    shortHint: 'JR 快速 Airport 37 分钟',
    center: [42.7875, 141.681],
    zoom: 15,
  },
  {
    id: 'far',
    label: '全岛远郊',
    shortHint: '旭山 · 美瑛 · 富良野 · 洞爷 · 二世古 · 函馆',
    center: [42.82, 141.45],
    zoom: 7,
  },
];

export const HOKKAIDO_GEO_HUBS: GeoHub[] = [
  {
    id: 'hub-sapporo-sta',
    name: 'JR 札幌站',
    sublabel: '全岛交通中枢',
    lat: 43.0686,
    lng: 141.3508,
    kind: 'core',
  },
  {
    id: 'hub-odori',
    name: '大通公园',
    sublabel: '三条地铁交汇',
    lat: 43.0605,
    lng: 141.3536,
    kind: 'core',
    minZoom: 13,
  },
  {
    id: 'hub-susukino',
    name: '薄野 Susukino',
    sublabel: '夜宵与圣代商圈',
    lat: 43.0554,
    lng: 141.3534,
    kind: 'core',
    minZoom: 13,
  },
  {
    id: 'hub-maruyama',
    name: '圆山 / 神宫区',
    sublabel: '东西线 3 站即达',
    lat: 43.0554,
    lng: 141.3186,
    kind: 'core',
    minZoom: 12,
  },
  {
    id: 'hub-cts',
    name: '新千岁机场 CTS',
    sublabel: 'JR 37 分直达札幌',
    lat: 42.7752,
    lng: 141.6923,
    kind: 'airport',
  },
  {
    id: 'hub-otaru',
    name: '小樽',
    sublabel: 'JR 约 35 分',
    lat: 43.1977,
    lng: 140.9937,
    kind: 'region',
    maxZoom: 12,
  },
  {
    id: 'hub-jozankei',
    name: '定山溪温泉',
    sublabel: '巴士约 60 分',
    lat: 42.9675,
    lng: 141.1645,
    kind: 'region',
    maxZoom: 12,
  },
  {
    id: 'hub-noboribetsu',
    name: '登别温泉',
    sublabel: 'JR+巴士约 90 分',
    lat: 42.4955,
    lng: 141.1455,
    kind: 'region',
    maxZoom: 12,
  },
  {
    id: 'hub-hakodate',
    name: '函馆',
    sublabel: 'JR 特急北斗约 3h50m',
    lat: 41.7737,
    lng: 140.7264,
    kind: 'region',
    maxZoom: 11,
  },
];

export const AREA_FALLBACK_COORDS: Record<AreaTag, PlaceGeoInfo> = {
  札幌: { lat: 43.062, lng: 141.354, stationHint: '札幌市区参考位置' },
  小樽: { lat: 43.196, lng: 141.001, stationHint: '小樽市区参考位置' },
  定山溪: { lat: 42.967, lng: 141.164, stationHint: '定山溪温泉街参考位置' },
  登别: { lat: 42.497, lng: 141.149, stationHint: '登别温泉参考位置' },
  新千岁: { lat: 42.7875, lng: 141.6813, stationHint: '新千岁机场' },
  近郊: { lat: 42.95, lng: 141.35, stationHint: '北海道近郊' },
  其他: { lat: 43.0686, lng: 141.3508, stationHint: '札幌枢纽参考' },
};

/**
 * Verified GPS coordinates for all 111 curated wishlist spots in Hokkaido.
 */
export const CURATED_PLACE_COORDS: Record<string, PlaceGeoInfo> = {
  // 札幌核心美食 & 体验
  'w-garaku': { lat: 43.0581, lng: 141.3555, stationHint: '大通站步行 3 分' },
  'w-jingu': { lat: 43.0542, lng: 141.3077, stationHint: '圆山公园站步行 15 分' },
  'w-moiwa': { lat: 43.0342, lng: 141.3264, stationHint: '市电「缆车入口」接驳车' },
  'w-daruma': { lat: 43.0544, lng: 141.3531, stationHint: '薄野站步行 3 分' },
  'w-parfait': { lat: 43.0558, lng: 141.3551, stationHint: '丰水薄野站步行 2 分' },
  'w-odori': { lat: 43.0609, lng: 141.3564, stationHint: '大通站直达' },
  'w-nijo': { lat: 43.0587, lng: 141.3587, stationHint: '大通 / 丰水薄野步行 5 分' },
  'w-beer-museum': { lat: 43.0715, lng: 141.3693, stationHint: '札幌站巴士约 10 分' },
  'w-hill-buddha': { lat: 42.9211, lng: 141.3627, stationHint: '真驹内站换巴士 25 分' },
  'w-moerenuma': { lat: 43.1235, lng: 141.4281, stationHint: '环状通东站换巴士 25 分' },
  'w-fushimi-inari': { lat: 43.0402, lng: 141.3261, stationHint: '圆山公园站巴士 10 分' },
  'w-hokudai': { lat: 43.0725, lng: 141.3446, stationHint: '札幌站北口步行 7 分' },
  'w-akarenga': { lat: 43.064, lng: 141.3479, stationHint: '札幌站南口步行 8 分' },
  'w-clock-tower': { lat: 43.0626, lng: 141.3536, stationHint: '大通站步行 5 分' },
  'w-okurayama': { lat: 43.0504, lng: 141.287, stationHint: '圆山公园站巴士 15 分' },
  'w-sapporo-tram': { lat: 43.0554, lng: 141.3534, stationHint: '薄野电停出发环线' },
  'w-shiroi-koibito': { lat: 43.0886, lng: 141.2707, stationHint: '东西线宫之泽站步行 7 分' },
  'w-hanamaru': { lat: 43.0684, lng: 141.3516, stationHint: 'JR 札幌站 Stella Place 6F' },
  'w-saimi': { lat: 43.0398, lng: 141.3849, stationHint: '东丰线美园站步行 5 分' },
  'w-okushiba': { lat: 43.0663, lng: 141.353, stationHint: 'JR 札幌站南口步行 3 分' },
  'w-kani-honke': { lat: 43.0652, lng: 141.3514, stationHint: 'JR 札幌站南口步行 5 分' },
  'w-morihiko': { lat: 43.0545, lng: 141.3186, stationHint: '东西线圆山公园站步行 4 分' },
  'w-rokkatei-main': { lat: 43.0667, lng: 141.3463, stationHint: 'JR 札幌站南口步行 4 分' },
  'w-butadon-ippin': { lat: 43.0681, lng: 141.3519, stationHint: 'JR 札幌站 Stella Place 6F' },
  'w-tanukikoji': { lat: 43.0574, lng: 141.3526, stationHint: '大通 / 薄野步行 4 分' },
  'w-sapporo-art-park': { lat: 42.9317, lng: 141.3435, stationHint: '真驹内站换巴士 15 分' },
  'w-nakajima-park': { lat: 43.0457, lng: 141.3547, stationHint: '南北线中岛公园站步行 3 分' },
  'w-maruyama-forest': { lat: 43.0518, lng: 141.3143, stationHint: '圆山公园站步行 5 分' },
  'w-sapporo-factory': { lat: 43.0649, lng: 141.3638, stationHint: '巴士中心前站步行 3 分' },
  'w-jr-tower-t38': { lat: 43.0686, lng: 141.3507, stationHint: 'JR 札幌站直连 38F' },
  'w-sapporo-teine': { lat: 43.0764, lng: 141.1965, stationHint: 'JR 手稻站巴士 16 分' },
  'w-baristart': { lat: 43.0596, lng: 141.3516, stationHint: '大通站步行 3 分' },
  'w-satou-parfait': { lat: 43.0595, lng: 141.355, stationHint: '大通站步行 3 分' },
  'w-ramen-yokocho': { lat: 43.0549, lng: 141.3546, stationHint: '薄野站步行 2 分' },
  'w-sandria': { lat: 43.0493, lng: 141.3452, stationHint: '薄野 / 中岛公园步行 10 分' },
  'w-kinotoya-bake': { lat: 43.0616, lng: 141.3517, stationHint: '大通站直连 BISSE 1F' },
  'w-donguri': { lat: 43.0604, lng: 141.3555, stationHint: '大通站 24 号口直连' },
  'w-izakaya-hachikyo': { lat: 43.0566, lng: 141.3534, stationHint: '薄野站步行 2 分' },
  'w-nikka-bar': { lat: 43.0559, lng: 141.3536, stationHint: '薄野站步行 1 分' },
  'w-samurai-curry': { lat: 43.0562, lng: 141.3519, stationHint: '薄野 / 狸小路步行 4 分' },
  'w-curb-market': { lat: 43.0706, lng: 141.3204, stationHint: '二十四轩站步行 7 分' },
  'w-aoao-sapporo': { lat: 43.0576, lng: 141.3535, stationHint: '大通 / 狸小路 3 丁目 moyuk 4–6F' },
  'w-takino-suzuran': { lat: 42.9135, lng: 141.387, stationHint: '真驹内站换巴士 30 分' },
  'w-hitsujigaoka': { lat: 42.999, lng: 141.3944, stationHint: '东丰线福住站换巴士 10 分' },
  'w-asahiyama-memorial': { lat: 43.0384, lng: 141.3134, stationHint: '圆山公园站巴士 15 分' },
  'w-maruyama-zoo': { lat: 43.0507, lng: 141.305, stationHint: '圆山公园站步行 15 分' },
  'w-bankei-ski': { lat: 43.0306, lng: 141.2781, stationHint: '圆山公园站巴士 13 分' },
  'w-maruyama-walk': { lat: 43.0568, lng: 141.3344, stationHint: '西 18 丁目站步行 4 分' },
  'w-pokemon-daimaru': { lat: 43.0679, lng: 141.3496, stationHint: 'JR 札幌站大丸百货 8F' },
  'w-smooch-coffee': { lat: 43.0457, lng: 141.3567, stationHint: '南北线中岛公园站步行 3 分' },
  'w-utari-robata': { lat: 43.0538, lng: 141.3519, stationHint: '薄野站步行 3 分' },
  'w-ishida-coffee': { lat: 43.0797, lng: 141.3474, stationHint: '南北线北 18 条站步行 3 分' },
  'w-mermaid-coffee': { lat: 43.0578, lng: 141.3574, stationHint: '大通站 / 狸小路 1 丁目' },
  'w-kitakaro-main': { lat: 43.062, lng: 141.3487, stationHint: '大通站步行 5 分' },
  'w-snow-cheese': { lat: 43.0676, lng: 141.3493, stationHint: 'JR 札幌站大丸百货 B1' },
  'w-sumiya-yakiniku': { lat: 43.0495, lng: 141.3557, stationHint: '中岛公园站步行 3 分' },
  'w-yozora-jingisukan': { lat: 43.0556, lng: 141.3526, stationHint: '薄野十字路口大楼 10F' },
  'w-shingen-ramen': { lat: 43.0523, lng: 141.3476, stationHint: '市电东本愿寺前站步行 3 分' },
  'w-uni-yoichiya': { lat: 43.054, lng: 141.3496, stationHint: '薄野站步行 4 分' },
  'w-kushidori': { lat: 43.0557, lng: 141.3544, stationHint: '薄野站步行 2 分' },
  'w-milk-mura': { lat: 43.0554, lng: 141.3541, stationHint: '薄野站步行 2 分 · 6F' },
  'w-saera-sando': { lat: 43.0605, lng: 141.3551, stationHint: '大通站 19 号口直连 B3F' },
  'w-soup-curry-king': { lat: 43.0581, lng: 141.3536, stationHint: '大通站 / 狸小路步行 3 分' },
  'w-yoshidaya-wagyu': { lat: 43.0566, lng: 141.351, stationHint: '狸小路 5 丁目步行即达' },
  'w-maruyama-milk': { lat: 43.0556, lng: 141.3218, stationHint: '圆山公园站步行 4 分' },

  // 小樽
  'w-otaru-canal': { lat: 43.1984, lng: 141.0018, stationHint: 'JR 小樽站步行 9 分' },
  'w-asari': { lat: 43.1774, lng: 141.0631, stationHint: 'JR 函馆本线（小樽前 2 站）' },
  'w-tenguyama': { lat: 43.1801, lng: 140.9765, stationHint: 'JR 小樽站巴士 17 分' },
  'w-sankaku-letao': { lat: 43.1976, lng: 140.9927, stationHint: 'JR 小樽站左转步行 1 分' },
  'w-letao-main': { lat: 43.1904, lng: 141.0079, stationHint: 'JR 南小樽站步行 6 分' },
  'w-kitaichi-hall': { lat: 43.1924, lng: 141.0056, stationHint: '堺町通中段步行可达' },
  'w-otaru-musicbox': { lat: 43.19, lng: 141.008, stationHint: 'JR 南小樽站步行 5 分' },
  'w-otaru-temiya': { lat: 43.1972, lng: 140.999, stationHint: 'JR 小樽站步行 7 分' },
  'w-otaru-sushi': { lat: 43.1945, lng: 140.9994, stationHint: '小樽运河步行 5 分' },
  'w-otaru-aquarium': { lat: 43.2371, lng: 141.0124, stationHint: 'JR 小樽站巴士 25 分' },
  'w-shukutsu-panorama': { lat: 43.2389, lng: 141.016, stationHint: '小樽水族馆旁步行 8 分' },
  'w-otaru-art-base': { lat: 43.1967, lng: 141.002, stationHint: '小樽运河旁步行 2 分' },
  'w-amatou': { lat: 43.1965, lng: 140.9964, stationHint: 'JR 小樽站步行 5 分' },
  'w-otaru-beer': { lat: 43.2007, lng: 141.0013, stationHint: '小樽运河沿岸步行 3 分' },
  'w-zenibako': { lat: 43.1434, lng: 141.1599, stationHint: 'JR 函馆本线普通车直达（札幌约 28 分）' },
  'w-funamizaka': { lat: 43.1988, lng: 140.992, stationHint: 'JR 小樽站步行 5 分' },
  'w-otaru-naruto': { lat: 43.2003, lng: 140.995, stationHint: 'JR 小樽站步行 7 分' },
  'w-otaru-cruise': { lat: 43.1999, lng: 141.0018, stationHint: '小樽运河中央桥登船口' },
  'w-otaru-suitengu': { lat: 43.1927, lng: 141.0041, stationHint: '堺町通步行上坡 8 分' },
  'w-uni-yoichiya-otaru': { lat: 43.1952, lng: 141.0042, stationHint: '小樽运河浅草桥步行 3 分' },

  // 定山溪
  'w-jozankei': { lat: 42.9669, lng: 141.1635, stationHint: '札幌站巴士约 60–75 分' },
  'w-jozankei-bridge': { lat: 42.9647, lng: 141.1605, stationHint: '定山溪温泉街步行 10 分' },
  'w-kokusai-ski': { lat: 43.0736, lng: 141.0977, stationHint: '札幌 / 定山溪直达雪场巴士' },
  'w-jozankei-mori': { lat: 42.9693, lng: 141.1665, stationHint: '真驹内站免费接驳巴士' },
  'w-koganeyu': { lat: 42.9762, lng: 141.213, stationHint: '札幌站巴士约 50 分' },

  // 登别
  'w-noboribetsu': { lat: 42.4981, lng: 141.1489, stationHint: 'JR 登别站换巴士 15 分' },
  'w-noboribetsu-bear': { lat: 42.4963, lng: 141.1536, stationHint: '登别温泉街缆车 7 分' },

  // 新千岁
  'w-cts-ramen': { lat: 42.7875, lng: 141.6813, stationHint: '新千岁国内线 3F' },
  'w-cts-omiyage': { lat: 42.787, lng: 141.6805, stationHint: '新千岁国内线 2F' },
  'w-cts-onsen': { lat: 42.788, lng: 141.6818, stationHint: '新千岁国内线 4F' },
  'w-cts-biei-corn': { lat: 42.7872, lng: 141.6808, stationHint: '新千岁国内线 2F' },
  'w-cts-calbee-plus': { lat: 42.7877, lng: 141.681, stationHint: '新千岁国内线 2F / 3F' },
  'w-cts-doraemon': { lat: 42.7882, lng: 141.6815, stationHint: '新千岁国内线 3F 微笑之路' },

  // 近郊 & 远郊
  'w-yoichi-nikka': { lat: 43.1856, lng: 140.7923, stationHint: '小樽转 JR 25 分 · 余市站步行 3 分' },
  'w-shikotsu': { lat: 42.7695, lng: 141.4046, stationHint: '新千岁 / 千岁站巴士约 50 分' },
  'w-toya': { lat: 42.5647, lng: 140.824, stationHint: '札幌 JR 特急 + 巴士约 2.2 小时' },
  'w-niseko-yotei': { lat: 42.8594, lng: 140.7039, stationHint: '札幌 / 新千岁直达巴士约 2.5 小时' },
  'w-asahiyama-zoo': { lat: 43.7685, lng: 142.4796, stationHint: '札幌 JR 特急 + 巴士约 2.5 小时' },
  'w-biei-bluepond': { lat: 43.4935, lng: 142.614, stationHint: '冬季建议报札幌出发一日团' },
  'w-furano-ningle': { lat: 43.3228, lng: 142.3579, stationHint: '冬季建议报札幌出发一日团' },
  'w-mitsui-outlet': { lat: 42.9708, lng: 141.4714, stationHint: '札幌站直达巴士约 50 分' },
  'w-usuzan-showashinzan': { lat: 42.539, lng: 140.8603, stationHint: '洞爷湖温泉巴士 15 分 / 道央一日团' },
  'w-rusutsu-nye': { lat: 42.7502, lng: 140.8994, stationHint: '札幌站直达滑雪巴士约 2 小时' },
  'w-hakodate-kanemori': { lat: 41.7662, lng: 140.7168, stationHint: 'JR 函馆站市电十字街步行 5 分' },
  'w-hakodate-mt': { lat: 41.759, lng: 140.7042, stationHint: '市电十字街步行 10 分换缆车' },
  'w-hakodate-morning': { lat: 41.7729, lng: 140.7257, stationHint: 'JR 函馆站南口步行 2 分' },
};

export function resolveWishlistCoords(wish: WishlistItem): PlaceGeoInfo {
  if (typeof wish.lat === 'number' && typeof wish.lng === 'number') {
    return {
      lat: wish.lat,
      lng: wish.lng,
      stationHint: CURATED_PLACE_COORDS[wish.id]?.stationHint || wish.area,
    };
  }
  return CURATED_PLACE_COORDS[wish.id] || AREA_FALLBACK_COORDS[wish.area] || AREA_FALLBACK_COORDS['札幌'];
}

export function resolveTimelineItemCoords(
  item: TimelineItem,
  wishlist: WishlistItem[],
): PlaceGeoInfo | null {
  if (typeof item.lat === 'number' && typeof item.lng === 'number') {
    return {
      lat: item.lat,
      lng: item.lng,
      stationHint:
        (item.wishlistOriginId && CURATED_PLACE_COORDS[item.wishlistOriginId]?.stationHint) ||
        item.location ||
        item.area ||
        '',
    };
  }

  // Flights outside Hokkaido (CAN <-> HKG) should not distort the Hokkaido map
  if (item.kind === 'flight' && item.flight) {
    if (item.flight.arrCode === 'CTS' || item.flight.depCode === 'CTS') {
      return {
        lat: 42.7752,
        lng: 141.6923,
        stationHint: '新千岁机场 国际航站楼',
      };
    }
    return null;
  }

  if (item.wishlistOriginId) {
    const curated = CURATED_PLACE_COORDS[item.wishlistOriginId];
    if (curated) return curated;
    const match = wishlist.find((w) => w.id === item.wishlistOriginId);
    if (match) return resolveWishlistCoords(match);
  }

  // Match by exact title against curated wishlist
  const byTitle = wishlist.find((w) => w.title === item.title);
  if (byTitle) return resolveWishlistCoords(byTitle);

  if (item.area && item.area !== '其他') {
    return AREA_FALLBACK_COORDS[item.area];
  }

  return null;
}

export function haversineKm(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const sinLat = Math.sin(dLat / 2);
  const sinLng = Math.sin(dLng / 2);
  const h =
    sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLng * sinLng;
  return 2 * R * Math.asin(Math.sqrt(h));
}

export interface DistanceEstimate {
  km: number;
  distanceText: string;
  modeText: string;
  isLongHop: boolean;
}

export function estimateTransitBetween(
  a: { lat: number; lng: number },
  b: { lat: number; lng: number },
): DistanceEstimate {
  const km = haversineKm(a, b);
  const distanceText = km < 1 ? `${Math.max(50, Math.round(km * 1000))} m` : `${km.toFixed(1)} km`;

  if (km < 0.12) {
    return { km, distanceText: '同区域', modeText: '步行 1–2 分', isLongHop: false };
  }
  if (km <= 1.3) {
    const mins = Math.max(3, Math.round((km / 3.6) * 60)); // winter snow walking speed ~3.6 km/h
    return { km, distanceText, modeText: `雪地步行约 ${mins} 分`, isLongHop: false };
  }
  if (km <= 6) {
    const mins = Math.max(8, Math.round(km * 4 + 6));
    return { km, distanceText, modeText: `地铁/打车约 ${mins} 分`, isLongHop: false };
  }
  if (km <= 45) {
    const mins = Math.max(22, Math.round(km * 1.45 + 10));
    return { km, distanceText, modeText: `JR/巴士约 ${mins} 分`, isLongHop: km > 20 };
  }
  const hours = (km * 1.35) / 55;
  const hText = hours >= 1 ? `${hours.toFixed(1)} 小时` : `${Math.round(hours * 60)} 分`;
  return { km, distanceText, modeText: `跨城移动约 ${hText}`, isLongHop: true };
}

export const DAY_ROUTE_COLORS: Record<string, string> = {
  '2026-12-30': '#2B5972', // Glacier Steel
  '2026-12-31': '#B4342B', // Signal Vermilion (New Year's Eve)
  '2027-01-01': '#2B5C4D', // Subalpine Pine (New Year's Day)
  '2027-01-02': '#7C5A34', // Warm Cedar
  '2027-01-03': '#4B5563', // Slate Return
  '2027-01-04': '#6B7280', // Dawn Grey
};
