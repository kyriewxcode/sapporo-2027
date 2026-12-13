import type { AreaTag, WishlistCategory } from '../types/trip';

export interface SceneVisual {
  src: string;
  alt: string;
  position?: string;
  caption?: string;
}

export const HERO_ALPINE: SceneVisual = {
  src: './images/hero-alpine-peak.webp',
  alt: '羊蹄山蓝调雪峰与北海道冬日冷杉雪原',
  position: 'center 42%',
};

export const HERO_SCENE: SceneVisual = {
  src: './images/hero-kussharo-real.webp',
  alt: '北海道屈斜路湖暮色冰湖与雪原孤桦实景',
  position: 'center 46%',
};

export const SCENES: Record<string, SceneVisual> = {
  // 6 Full-Screen Day Hero Apertures
  alpinePeak: HERO_ALPINE,
  heroOtaru: {
    src: './images/hero-otaru-real.webp',
    alt: '小樽雪灯之路运河石仓与雪夜暖灯实景',
    position: 'center 48%',
  },
  heroShrine: {
    src: './images/hero-shrine-real.webp',
    alt: '北海道神宫深雪古林极简黑白鸟居实景',
    position: 'center 44%',
  },
  heroMoerenuma: {
    src: './images/hero-moerenuma-real.webp',
    alt: '札幌莫埃来沼公园野口勇玻璃金字塔月夜雪景实景',
    position: 'center 46%',
  },
  heroOnsen: {
    src: './images/scene-alpine-onsen.webp',
    alt: '玄武岩石造雪见露天温泉与北海道雾雪群峰',
    position: 'center 46%',
  },
  heroKussharo: HERO_SCENE,

  // 44 Real Curated Gallery Plates (1:1 unique real photographs, zero duplicates)
  soupCurry: {
    src: './images/places/soup-curry.webp',
    alt: '札幌冬日热腾腾的北海道汤咖喱与烤时蔬实拍',
    position: 'center 52%',
  },
  hokkaidoJingu: {
    src: './images/places/hokkaido-jingu.webp',
    alt: '厚雪覆盖的北海道神宫雪林鸟居实拍',
    position: 'center 46%',
  },
  otaruCanal: {
    src: './images/places/otaru-canal.webp',
    alt: '小樽运河冬夜蓝调石造仓库倒影实拍',
    position: 'center 48%',
  },
  asariTrain: {
    src: './images/places/asari-train.webp',
    alt: '覆满暴雪粉雪的 JR 北海道冬日列车实拍',
    position: 'center 48%',
  },
  tenguyama: {
    src: './images/places/tenguyama.webp',
    alt: '小樽天狗山俯瞰蓝调雪港夜景实拍',
    position: 'center 52%',
  },
  moiwaNight: {
    src: './images/places/moiwa-night.webp',
    alt: '藻岩山顶俯瞰札幌雪夜灯火全景实拍',
    position: 'center 50%',
  },
  darumaJingisukan: {
    src: './images/places/daruma-jingisukan.webp',
    alt: '札幌铸铁锅炭烤成吉思汗小羊肉与豆芽实拍',
    position: 'center 52%',
  },
  parfait: {
    src: './images/places/parfait.webp',
    alt: '札幌冬夜甜品店的草莓手作圣代实拍',
    position: 'center 52%',
  },
  jozankeiOnsen: {
    src: './images/places/jozankei-onsen.webp',
    alt: '厚雪与冰凌环绕的日式雪见露天白汤实拍',
    position: 'center 50%',
  },
  noboribetsu: {
    src: './images/places/noboribetsu.webp',
    alt: '白雪与硫磺蒸汽交织的登别地狱谷火山地貌实拍',
    position: 'center 52%',
  },
  odoriIllumination: {
    src: './images/places/odori-illumination.webp',
    alt: '大通公园白色灯树节与亮灯札幌电视塔实拍',
    position: 'center 46%',
  },
  nijoKaisendon: {
    src: './images/places/nijo-kaisendon.webp',
    alt: '北海道现切厚脂三文鱼与饱满鲑鱼籽海鲜丼实拍',
    position: 'center 52%',
  },
  sankakuKaisendon: {
    src: './images/places/sankaku-kaisendon.webp',
    alt: '小樽三角市场滝波食堂海胆甜虾三文鱼籽海鲜丼实拍',
    position: 'center 52%',
  },
  beerMuseum: {
    src: './images/places/beer-museum.webp',
    alt: '札幌啤酒博物馆明治时期红砖建筑群实拍',
    position: 'center 46%',
  },
  ichigenRamen: {
    src: './images/places/ichigen-ramen.webp',
    alt: '一幻拉面招牌红碗浓厚甘虾味噌拉面实拍',
    position: 'center 52%',
  },
  hokkaidoSoftserve: {
    src: './images/places/hokkaido-softserve.webp',
    alt: '北海道浓郁牛乳手作霜淇淋实拍',
    position: 'center 45%',
  },
  hillBuddha: {
    src: './images/places/hill-buddha.webp',
    alt: '安藤忠雄设计头大佛殿清水混凝土水庭与雪丘实拍',
    position: 'center 48%',
  },
  moerenuma: {
    src: './images/places/moerenuma.webp',
    alt: '野口勇设计莫埃来沼公园雪原玻璃金字塔实拍',
    position: 'center 48%',
  },
  fushimiInari: {
    src: './images/places/fushimi-inari.webp',
    alt: '札幌伏见稻荷神社厚雪中绵延的朱红千本鸟居实拍',
    position: 'center 46%',
  },
  hokudaiSnow: {
    src: './images/places/hokudai-snow.webp',
    alt: '北海道大学札幌校区雾凇覆雪林荫道实拍',
    position: 'center 46%',
  },
  akarengaSnow: {
    src: './images/places/akarenga-snow.webp',
    alt: '雪夜亮灯的旧北海道厅红砖厅舍实拍',
    position: 'center 44%',
  },
  clockTower: {
    src: './images/places/clock-tower.webp',
    alt: '冬雪掩映的百年木构札幌市钟楼实拍',
    position: 'center 44%',
  },
  okurayamaSnow: {
    src: './images/places/okurayama-snow.webp',
    alt: '白雪覆盖的札幌大仓山冬奥跳台雪道实拍',
    position: 'center 48%',
  },
  sapporoTram: {
    src: './images/places/sapporo-tram.webp',
    alt: '黄昏灯火下穿行雪街的札幌路面电车实拍',
    position: 'center 52%',
  },
  shiroiKoibito: {
    src: './images/places/shiroi-koibito.webp',
    alt: '白色恋人公园欧式马赛克喷泉大厅实拍',
    position: 'center 48%',
  },
  kaitenSushi: {
    src: './images/places/kaiten-sushi.webp',
    alt: '炙烤厚切三文鱼握寿司黑陶盘实拍',
    position: 'center 52%',
  },
  sapporoMisoRamen: {
    src: './images/places/sapporo-miso-ramen.webp',
    alt: '札幌名店浓郁油封味噌叉烧拉面实拍',
    position: 'center 52%',
  },
  okushibaCurry: {
    src: './images/places/okushiba-curry.webp',
    alt: '北海道甘虾浓汤炖鸡腿与时蔬汤咖喱实拍',
    position: 'center 52%',
  },
  kaniKaiseki: {
    src: './images/places/kani-kaiseki.webp',
    alt: '北海道雪蟹与帝王蟹精致怀石料理实拍',
    position: 'center 50%',
  },
  morihikoCoffee: {
    src: './images/places/morihiko-coffee.webp',
    alt: '日式木造老宅咖啡馆手冲深烘咖啡实拍',
    position: 'center 50%',
  },
  rokkateiCafe: {
    src: './images/places/rokkatei-cafe.webp',
    alt: '六花亭咖啡室经典花瓷盘现烤松饼实拍',
    position: 'center 52%',
  },
  butadonObihiro: {
    src: './images/places/butadon-obihiro.webp',
    alt: '炭火秘酱炙烤北海道带广十胜豚丼实拍',
    position: 'center 52%',
  },
  susukinoNight: {
    src: './images/places/susukino-night.webp',
    alt: '札幌薄野与大通核心商圈璀璨冬夜实拍',
    position: 'center 50%',
  },
  letaoMarchen: {
    src: './images/places/letao-marchen.webp',
    alt: '冬日积雪中的小樽童话十字路口与 LeTAO 钟楼实拍',
    position: 'center 46%',
  },
  kitaichiSakaimachi: {
    src: './images/places/kitaichi-sakaimachi.webp',
    alt: '覆雪石造商屋林立的小樽堺町通冬景实拍',
    position: 'center 48%',
  },
  otaruMusicbox: {
    src: './images/places/otaru-musicbox.webp',
    alt: '冬雪中的小樽八音盒堂百年红砖本馆实拍',
    position: 'center 46%',
  },
  otaruTemiya: {
    src: './images/places/otaru-temiya.webp',
    alt: '小樽旧手宫线铁道冬夜雪灯步道实拍',
    position: 'center 52%',
  },
  otaruSushi: {
    src: './images/places/otaru-sushi.webp',
    alt: '日式木质寿司台现捏刺身握寿司拼盘实拍',
    position: 'center 52%',
  },
  yoichiNikka: {
    src: './images/places/yoichi-nikka.webp',
    alt: '余市 Nikka 威士忌蒸馏所苏格兰风石造拱门与红顶酒窖实拍',
    position: 'center 46%',
  },
  jozankeiBridge: {
    src: './images/places/jozankei-bridge.webp',
    alt: '定山溪冬雪深谷与朱红二见吊桥实拍',
    position: 'center 48%',
  },
  shikotsuIce: {
    src: './images/places/shikotsu-ice.webp',
    alt: '支笏湖极寒蓝冰冰瀑与冰洞冬日奇观实拍',
    position: 'center 48%',
  },
  lakeToya: {
    src: './images/places/lake-toya.webp',
    alt: '北海道洞爷湖火山口与中岛辽阔全景实拍',
    position: 'center 50%',
  },
  nisekoYotei: {
    src: './images/places/niseko-yotei.webp',
    alt: '二世古粉雪山脊远眺羊蹄山雪峰实拍',
    position: 'center 46%',
  },
  ctsRotenburo: {
    src: './images/places/cts-rotenburo.webp',
    alt: '雪檐木构环抱的日式露天风吕温泉实拍',
    position: 'center 50%',
  },
  sapporoArtPark: {
    src: './images/places/sapporo-art-park.webp',
    alt: '札幌冬日大地雕塑公园与积雪石墙暮色实拍',
    position: 'center 50%',
  },
  nakajimaPark: {
    src: './images/places/nakajima-park.webp',
    alt: '札幌中岛公园冬夜雪灯笼森林步道实拍',
    position: 'center 52%',
  },
  maruyamaForest: {
    src: './images/places/maruyama-forest.webp',
    alt: '圆山原始冷杉厚雪森林冬景实拍',
    position: 'center 46%',
  },
  sapporoFactory: {
    src: './images/places/sapporo-factory.webp',
    alt: '札幌工厂挑高玻璃中庭与冬日巨型圣诞树实拍',
    position: 'center 46%',
  },
  jrTowerT38: {
    src: './images/places/jr-tower-t38.webp',
    alt: 'JR Tower T38 展望室俯瞰札幌雪夜棋盘街景实拍',
    position: 'center 50%',
  },
  teineSki: {
    src: './images/places/teine-ski.webp',
    alt: '札幌手稻冬奥滑雪场木屋雪道实拍',
    position: 'center 48%',
  },
  kokusaiSki: {
    src: './images/places/kokusai-ski.webp',
    alt: '札幌国际滑雪场开阔粉雪山坡实拍',
    position: 'center 46%',
  },
  baristartLatte: {
    src: './images/places/baristart-latte.webp',
    alt: '北海道牧场鲜奶拉花拿铁与原木吧台实拍',
    position: 'center 50%',
  },
  satouParfait: {
    src: './images/places/satou-parfait.webp',
    alt: '札幌冬夜甜品屋经典手工鲜果奶油圣代实拍',
    position: 'center 50%',
  },
  ramenYokocho: {
    src: './images/places/ramen-yokocho.webp',
    alt: '薄野元祖札幌拉面横丁雪夜暖灯招牌实拍',
    position: 'center 48%',
  },
  sandriaSando: {
    src: './images/places/sandria-sando.webp',
    alt: '日式厚切鲜奶油水果与鸡蛋三明治实拍',
    position: 'center 50%',
  },
  kinotoyaTart: {
    src: './images/places/kinotoya-tart.webp',
    alt: '金黄现烤北海道流心芝士挞阵列实拍',
    position: 'center 50%',
  },
  donguriBakery: {
    src: './images/places/donguri-bakery.webp',
    alt: '札幌人气烘焙房刚出炉的日式菠萝包与面点实拍',
    position: 'center 50%',
  },
  hachikyoIkura: {
    src: './images/places/hachikyo-ikura.webp',
    alt: '薄野渔师居酒屋满溢晶莹鲑鱼籽盖饭实拍',
    position: 'center 52%',
  },
  nikkaBar: {
    src: './images/places/nikka-bar.webp',
    alt: '北海道冬夜暖光复古威士忌鸡尾酒清吧实拍',
    position: 'center 48%',
  },
  samuraiCurry: {
    src: './images/places/samurai-curry.webp',
    alt: '札幌路地里咖喱 SAMURAI 烤时蔬与浓郁汤咖喱实拍',
    position: 'center 52%',
  },
  curbMarket: {
    src: './images/places/curb-market.webp',
    alt: '札幌中央批发市场场外市场冬日海鲜街景实拍',
    position: 'center 48%',
  },
  otaruAquarium: {
    src: './images/places/otaru-aquarium.webp',
    alt: '小樽水族馆面向日本海悬崖的海洋动物表演实拍',
    position: 'center 48%',
  },
  shukutsuCape: {
    src: './images/places/shukutsu-cape.webp',
    alt: '小樽祝津与积丹半岛湛蓝海岸绝壁实拍',
    position: 'center 48%',
  },
  otaruArtBase: {
    src: './images/places/otaru-art-base.webp',
    alt: '小樽艺术村百年历史石造建筑立面实拍',
    position: 'center 46%',
  },
  amatouPudding: {
    src: './images/places/amatou-pudding.webp',
    alt: '昭和复古洋菓子店经典焦糖布丁圣代实拍',
    position: 'center 52%',
  },
  otaruBeerHall: {
    src: './images/places/otaru-beer-hall.webp',
    alt: '小樽运河畔百年石造仓库群与啤酒广场实拍',
    position: 'center 48%',
  },
  tsurugaRyokan: {
    src: './images/places/tsuruga-ryokan.webp',
    alt: '窗外白雪皑皑的日式温泉旅馆和室茶座实拍',
    position: 'center 50%',
  },
  koganeyuOnsen: {
    src: './images/places/koganeyu-onsen.webp',
    alt: '北海道雪湖天鹅相伴的秘境露天雪见温泉实拍',
    position: 'center 50%',
  },
  noboribetsuBear: {
    src: './images/places/noboribetsu-bear.webp',
    alt: '漫步北海道冬日白雪中的棕熊实拍',
    position: 'center 44%',
  },
  asahiyamaZoo: {
    src: './images/places/asahiyama-zoo.webp',
    alt: '旭山动物园雪地冬日极地动物实拍',
    position: 'center 48%',
  },
  bieiSnowTree: {
    src: './images/places/biei-snow-tree.webp',
    alt: '美瑛纯白雪丘与极简霜雪孤树实拍',
    position: 'center 44%',
  },
  ningleTerrace: {
    src: './images/places/ningle-terrace.webp',
    alt: '富良野雪林间错落的森林精灵原木小屋实拍',
    position: 'center 50%',
  },
};

export const DAY_SCENES: Record<string, SceneVisual & { poeticTag: string }> = {
  '2026-12-30': {
    ...SCENES.alpinePeak,
    poeticTag: '南国启程 · 羊蹄雪峰与初见粉雪',
  },
  '2026-12-31': {
    ...SCENES.heroOtaru,
    poeticTag: '大晦日 · 小樽运河石仓雪灯',
  },
  '2027-01-01': {
    ...SCENES.heroShrine,
    poeticTag: '二〇二七元旦 · 北海道神宫雪林初诣',
  },
  '2027-01-02': {
    ...SCENES.heroMoerenuma,
    poeticTag: '新年次日 · 莫埃来沼建筑雪夜与札幌漫游',
  },
  '2027-01-03': {
    ...SCENES.heroOnsen,
    poeticTag: '归程之前 · 玄武雪见温泉与新千岁收官',
  },
  '2027-01-04': {
    ...SCENES.heroKussharo,
    poeticTag: '夜航归穗 · 珍藏北国冰湖雪境',
  },
};

const WISH_SCENE_OVERRIDES: Record<string, keyof typeof SCENES> = {
  'w-garaku': 'soupCurry',
  'w-jingu': 'hokkaidoJingu',
  'w-otaru-canal': 'otaruCanal',
  'w-asari': 'asariTrain',
  'w-tenguyama': 'tenguyama',
  'w-moiwa': 'moiwaNight',
  'w-daruma': 'darumaJingisukan',
  'w-parfait': 'parfait',
  'w-jozankei': 'jozankeiOnsen',
  'w-noboribetsu': 'noboribetsu',
  'w-odori': 'odoriIllumination',
  'w-nijo': 'nijoKaisendon',
  'w-sankaku-letao': 'sankakuKaisendon',
  'w-beer-museum': 'beerMuseum',
  'w-cts-ramen': 'ichigenRamen',
  'w-cts-omiyage': 'hokkaidoSoftserve',
  'w-hill-buddha': 'hillBuddha',
  'w-moerenuma': 'moerenuma',
  'w-fushimi-inari': 'fushimiInari',
  'w-hokudai': 'hokudaiSnow',
  'w-akarenga': 'akarengaSnow',
  'w-clock-tower': 'clockTower',
  'w-okurayama': 'okurayamaSnow',
  'w-sapporo-tram': 'sapporoTram',
  'w-shiroi-koibito': 'shiroiKoibito',
  'w-hanamaru': 'kaitenSushi',
  'w-saimi': 'sapporoMisoRamen',
  'w-okushiba': 'okushibaCurry',
  'w-kani-honke': 'kaniKaiseki',
  'w-morihiko': 'morihikoCoffee',
  'w-rokkatei-main': 'rokkateiCafe',
  'w-butadon-ippin': 'butadonObihiro',
  'w-tanukikoji': 'susukinoNight',
  'w-letao-main': 'letaoMarchen',
  'w-kitaichi-hall': 'kitaichiSakaimachi',
  'w-otaru-musicbox': 'otaruMusicbox',
  'w-otaru-temiya': 'otaruTemiya',
  'w-otaru-sushi': 'otaruSushi',
  'w-yoichi-nikka': 'yoichiNikka',
  'w-jozankei-bridge': 'jozankeiBridge',
  'w-shikotsu': 'shikotsuIce',
  'w-toya': 'lakeToya',
  'w-niseko-yotei': 'nisekoYotei',
  'w-cts-onsen': 'ctsRotenburo',
  'w-sapporo-art-park': 'sapporoArtPark',
  'w-nakajima-park': 'nakajimaPark',
  'w-maruyama-forest': 'maruyamaForest',
  'w-sapporo-factory': 'sapporoFactory',
  'w-jr-tower-t38': 'jrTowerT38',
  'w-sapporo-teine': 'teineSki',
  'w-kokusai-ski': 'kokusaiSki',
  'w-baristart': 'baristartLatte',
  'w-satou-parfait': 'satouParfait',
  'w-ramen-yokocho': 'ramenYokocho',
  'w-sandria': 'sandriaSando',
  'w-kinotoya-bake': 'kinotoyaTart',
  'w-donguri': 'donguriBakery',
  'w-izakaya-hachikyo': 'hachikyoIkura',
  'w-nikka-bar': 'nikkaBar',
  'w-samurai-curry': 'samuraiCurry',
  'w-curb-market': 'curbMarket',
  'w-otaru-aquarium': 'otaruAquarium',
  'w-shukutsu-panorama': 'shukutsuCape',
  'w-otaru-art-base': 'otaruArtBase',
  'w-amatou': 'amatouPudding',
  'w-otaru-beer': 'otaruBeerHall',
  'w-jozankei-mori': 'tsurugaRyokan',
  'w-koganeyu': 'koganeyuOnsen',
  'w-noboribetsu-bear': 'noboribetsuBear',
  'w-asahiyama-zoo': 'asahiyamaZoo',
  'w-biei-bluepond': 'bieiSnowTree',
  'w-furano-ningle': 'ningleTerrace',
  // 小红书高赞攻略新增 35 项候选场景映射
  'w-aoao-sapporo': 'otaruAquarium',
  'w-takino-suzuran': 'sapporoArtPark',
  'w-hitsujigaoka': 'bieiSnowTree',
  'w-asahiyama-memorial': 'moiwaNight',
  'w-maruyama-zoo': 'asahiyamaZoo',
  'w-bankei-ski': 'teineSki',
  'w-maruyama-walk': 'maruyamaForest',
  'w-pokemon-daimaru': 'susukinoNight',
  'w-smooch-coffee': 'morihikoCoffee',
  'w-utari-robata': 'hachikyoIkura',
  'w-ishida-coffee': 'baristartLatte',
  'w-mermaid-coffee': 'baristartLatte',
  'w-kitakaro-main': 'rokkateiCafe',
  'w-snow-cheese': 'kinotoyaTart',
  'w-sumiya-yakiniku': 'darumaJingisukan',
  'w-yozora-jingisukan': 'darumaJingisukan',
  'w-shingen-ramen': 'sapporoMisoRamen',
  'w-uni-yoichiya': 'sankakuKaisendon',
  'w-uni-yoichiya-otaru': 'sankakuKaisendon',
  'w-kushidori': 'nikkaBar',
  'w-milk-mura': 'satouParfait',
  'w-saera-sando': 'sandriaSando',
  'w-soup-curry-king': 'samuraiCurry',
  'w-yoshidaya-wagyu': 'butadonObihiro',
  'w-maruyama-milk': 'hokkaidoSoftserve',
  'w-zenibako': 'asariTrain',
  'w-funamizaka': 'shukutsuCape',
  'w-otaru-naruto': 'otaruBeerHall',
  'w-otaru-cruise': 'otaruCanal',
  'w-otaru-suitengu': 'tenguyama',
  'w-cts-biei-corn': 'donguriBakery',
  'w-cts-calbee-plus': 'hokkaidoSoftserve',
  'w-cts-doraemon': 'shiroiKoibito',
  'w-mitsui-outlet': 'sapporoFactory',
  'w-usuzan-showashinzan': 'lakeToya',
  'w-rusutsu-nye': 'nisekoYotei',
  // 函馆方案 C 专属 3 处场景映射
  'w-hakodate-kanemori': 'akarengaSnow',
  'w-hakodate-mt': 'tenguyama',
  'w-hakodate-morning': 'nijoKaisendon',
};

export function getWishlistScene(
  wishId: string,
  area: AreaTag,
  category: WishlistCategory,
): SceneVisual {
  const override = WISH_SCENE_OVERRIDES[wishId];
  if (override && SCENES[override]) {
    return SCENES[override];
  }
  if (category === '温泉' || area === '定山溪') return SCENES.jozankeiOnsen;
  if (area === '登别') return SCENES.noboribetsu;
  if (category === '美食') return SCENES.soupCurry;
  if (category === '伴手礼') return SCENES.rokkateiCafe;
  if (area === '小樽') return SCENES.otaruCanal;
  if (area === '近郊') return SCENES.nisekoYotei;
  if (area === '新千岁') return SCENES.hokkaidoSoftserve;
  if (category === '体验') return SCENES.hokkaidoJingu;
  return SCENES.moerenuma;
}

export function getSceneAvifSrc(webpSrc: string): string | undefined {
  if (!webpSrc.endsWith('.webp')) return undefined;
  return webpSrc.slice(0, -5) + '.avif';
}

export function getSceneThumbAvifSrc(webpSrc: string): string | undefined {
  if (!webpSrc.endsWith('.webp')) return undefined;
  const stem = webpSrc.slice(0, -5);
  if (stem.includes('/images/places/')) {
    return `${stem}-320w.avif`;
  }
  return `${stem}.avif`;
}

const AVIF_PROBE_DATA_URI =
  'data:image/avif;base64,AAAAIGZ0eXBhdmlmAAAAAGF2aWZtaWYxbWlhZk1BMUIAAAD5bWV0YQAAAAAAAAAvaGRscgAAAAAAAAAAcGljdAAAAAAAAAAAAAAAAFBpY3R1cmVIYW5kbGVyAAAAAA5waXRtAAAAAAABAAAAHmlsb2MAAAAARAAAAQABAAAAAQAAASEAAAAVAAAAKGlpbmYAAAAAAAEAAAAaaW5mZQIAAAAAAQAAYXYwMUNvbG9yAAAAAGppcHJwAAAAS2lwY28AAAAUaXNwZQAAAAAAAAACAAAAAgAAABBwaXhpAAAAAAMICAgAAAAMYXYxQ4EADAAAAAATY29scm5jbHgAAgACAAIAAAAAF2lwbWEAAAAAAAAAAQABBAECgwQAAAAdbWRhdAoFGAA2wCAyDByAAABYAABAA1LteA==';

let avifSupportPromise: Promise<boolean> | null = null;
let heroPreloadStarted = false;

function detectAvifSupport(): Promise<boolean> {
  if (typeof window === 'undefined') return Promise.resolve(false);
  if (!avifSupportPromise) {
    avifSupportPromise = new Promise<boolean>((resolve) => {
      const probe = new Image();
      probe.onload = () => resolve(probe.naturalWidth === 2 && probe.naturalHeight === 2);
      probe.onerror = () => resolve(false);
      probe.src = AVIF_PROBE_DATA_URI;
    });
  }
  return avifSupportPromise;
}

export function preloadDayHeroScenes(activeWebpSrc: string): void {
  if (typeof window === 'undefined' || heroPreloadStarted) return;
  heroPreloadStarted = true;

  const uniqueSources = Array.from(
    new Set(Object.values(DAY_SCENES).map((scene) => scene.src)),
  ).filter((src) => src !== activeWebpSrc);

  const runSequential = async () => {
    const useAvif = await detectAvifSupport();
    for (const webpSrc of uniqueSources) {
      const target = useAvif ? getSceneAvifSrc(webpSrc) || webpSrc : webpSrc;
      await new Promise<void>((resolve) => {
        const img = new Image();
        img.decoding = 'async';
        img.onload = () => resolve();
        img.onerror = () => resolve();
        img.src = target;
      });
    }
  };

  const w = window as Window & {
    requestIdleCallback?: (cb: () => void, opts?: { timeout: number }) => number;
  };
  if (typeof w.requestIdleCallback === 'function') {
    w.requestIdleCallback(() => void runSequential(), { timeout: 2500 });
  } else {
    window.setTimeout(() => void runSequential(), 1500);
  }
}
