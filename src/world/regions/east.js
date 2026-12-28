// Регіон «Схід»: Слобожанщина й Подніпров'я. Самі дані, рушій спільний (layout.js). Кільце проходить сайти в порядку таблиці; `via` – точки перегону до наступного сайта, `road` – назва цієї дороги.
// Додати місто = додати рядок у sites (точка й напрямок примикання, side: 1 – праворуч, −1 – ліворуч) і за потреби збільшити half.
// `near` – точка біля осі дороги: сам об'єкт стає на найближчий пікет кільця. Між сусідніми примиканнями – ≥ 180 м уздовж дороги.
import { fbm, noise2 } from '../noise.js';
import { LOPAN, SQUARE, VIA, osm } from './kharkiv.js';
const N = (uk, en, de) => ({ uk, en, de }), MILL = [-1546, -2469];   // пагорб із вітряком: на нього ж дивиться сюжет (src/story/logic.js, HILL)
export default {
  id: 'east',
  half: 3840,                                             // півсторона карти, м (кратна 320)
  sites: [
    { id: 'dnipro_metal', kind: 'metalbase', at: [0, 1950], dir: [1, 0], road: 'М-29', city: N('Дніпро', 'Dnipro', 'Dnipro'), name: N('Дніпровська металобаза', 'Dnipro metal depot', 'Metalllager Dnipro'),
      via: [[420, 1950], [640, 1900], [800, 1780], [880, 1620], [905, 1460], [920, 1300], [935, 1150], [950, 1000], [965, 850], [1000, 690], [1100, 540], [1280, 455], [1480, 440], [1690, 435], [1910, 410], [2140, 360], [2370, 280], [2570, 160], [2710, -20], [2780, -230], [2770, -450], [2680, -650], [2530, -810], [2370, -940], [2245, -1050], [2175, -1160]] },
    { id: 'kharkiv_forge', kind: 'forge', at: [2050, -1450], dir: [-0.35, -0.937], town: [-520, 800], ends: [true, false], old: [[-290, 300, 1], [395, 640, 1]], road: 'М-03', city: N('Харків', 'Kharkiv', 'Charkiw'), name: N('Харківська кузня', 'Kharkiv forge', 'Schmiede Charkiw'),
      via: [...VIA, [-60, -1690], [-180, -1700], [-330, -1720], [-500, -1770], [-670, -1870], [-820, -2020], [-960, -2190], [-1110, -2350], [-1290, -2480], [-1490, -2555], [-1710, -2580], [-1930, -2535], [-2130, -2430], [-2290, -2260], [-2390, -2060], [-2425, -1845], [-2385, -1635], [-2285, -1465], [-2170, -1330], [-2105, -1200]] },
    { id: 'poltava_agro', kind: 'customer', at: [-2050, -900], dir: [0.1, 0.995], town: [-480, 520], road: 'Н-31', city: N('Полтава', 'Poltava', 'Poltawa'), name: N('Полтавський завод сільгосптехніки', 'Poltava farm machinery plant', 'Landmaschinenwerk Poltawa'),
      via: [[-2010, -540], [-2030, -390], [-2110, -240], [-2260, -120], [-2450, -40], [-2640, 40], [-2810, 160], [-2915, 320], [-2915, 505], [-2805, 650], [-2625, 712], [-2420, 715], [-2210, 690], [-1995, 665], [-1780, 650], [-1570, 640], [-1400, 660], [-1290, 710], [-1205, 820], [-1190, 920], [-1180, 1030], [-1165, 1160], [-1150, 1290], [-1135, 1420], [-1110, 1560], [-1040, 1700], [-910, 1790], [-750, 1820], [-570, 1840], [-390, 1905]] },
    // near замість at – двір на вже наявному перегоні: форми кільця не змінює, місто те саме, що й у сусіднього сайта
    { id: 'poltava_profile', kind: 'plant', op: 'profile', near: [-2073.35, -1138.86], city: N('Полтава', 'Poltava', 'Poltawa'), name: N('Цех гнутих профілів', 'Roll-forming shop', 'Profilierwerk') },
    { id: 'khpi_kmit', kind: 'university', near: [2189, -1845], city: N('Харків', 'Kharkiv', 'Charkiw'), name: N('НТУ «ХПІ», кафедра обробки тиском', 'NTU “KhPI”, Metal Forming Department', 'NTU „ChPI“, Lehrstuhl für Umformtechnik') },
    { id: 'kharkiv_wire', kind: 'plant', op: 'draw', near: [2116.74, -1272.11], city: N('Харків', 'Kharkiv', 'Charkiw'), name: N('Волочильна дільниця', 'Wire-drawing shop', 'Drahtzieherei') },
    { id: 'dnipro_rolling', kind: 'plant', op: 'roll', near: [232, 1949.96], city: N('Дніпро', 'Dnipro', 'Dnipro'), name: N('Прокатний цех', 'Rolling mill', 'Walzwerk') }
  ],
  // містечка, крізь які йде траса: порядок і сусідство справжні, відстані стиснуто
  villages: [
    { near: [1503, 441], half: 230, name: N('Самар', 'Samar', 'Samar') },
    { near: [2710, -48], half: 235, name: N('Берестин', 'Berestyn', 'Berestyn') },
    { near: [-939, -2162], half: 260, name: N('Валки', 'Valky', 'Walky'), church: true, cafe: true },
    { near: [-2171, -2379], half: 250, name: N('Чутове', 'Chutove', 'Tschutowe') },
    { near: [-2899, 330], half: 250, name: N('Царичанка', 'Tsarychanka', 'Zarytschanka') },
    { near: [-1754, 649], half: 250, name: N('Петриківка', 'Petrykivka', 'Petrykiwka') }
  ],
  // другорядні дороги: arms – боки (1 – праворуч, −1 – ліворуч), light – перехрестя зі світлофором, walk – перехід
  sides: [
    { id: 'dnipro_east', near: [420, 1950], arms: [1, -1], len: 150, light: true, walk: true },
    { id: 'kharkiv_south', near: [2191, -1136], arms: [1, -1], len: 150, light: true, walk: true },
    { id: 'samar', near: [1523, 440], arms: [-1], len: 150 },
    { id: 'pereshchepyne', near: [2361, 275], arms: [1], len: 170, to: N('Перещепине', 'Pereshchepyne', 'Pereschtschepyne') },
    { id: 'berestyn', near: [2745, -136], arms: [1, -1], len: 150 },
    { id: 'farm', near: [2555, -780], arms: [1], len: 130 },
    { id: 'kharkiv_rymarska', near: osm([-1096, 46]), arms: [1, -1], len: 120, light: true, walk: true },   // Сумська × Римарська і Скрипника
    { id: 'liubotyn', near: [-26, -1693], arms: [1], len: 170, to: N('Люботин', 'Liubotyn', 'Ljubotyn') },
    { id: 'valky', near: [-945, -2169], arms: [1, -1], len: 170, light: true, walk: true },
    { id: 'chutove', near: [-2171, -2379], arms: [1, -1], len: 150 },
    { id: 'elevator', near: [-2370, -2083], arms: [1], len: 130 },
    { id: 'halushka', near: [-2271, -1455], arms: [1], len: 74, lot: [[-58, -13, 22, 62], [-16, -4, 27, 37]], park: { b: 25.2, u: -54.4, step: 2.75, n: 13, cars: [1, 2, 5, 8, 9, 12] } },                                                                      // під'їзд до закладу «Галушка-Драйв»
    { id: 'kobeliaky', near: [-2280, -119], arms: [1], len: 170, to: N('Кобеляки', 'Kobeliaky', 'Kobeljaky') },
    { id: 'tsarychanka', near: [-2899, 330], arms: [1, -1], len: 150 },
    { id: 'petrykivka', near: [-1754, 649], arms: [1, -1], len: 150 },
    { id: 'quarry', near: [-1389, 671], arms: [-1], len: 130 },
    { id: 'dnipro_port', near: [-700, 1828], arms: [-1], len: 140 }
  ],
  // ── природа. relief – пагорби до того, як у них врізано річки й дороги, м ──
  relief: (x, z) => 3 + 15 * noise2(x / 1500 + 3.1, z / 1500 - 1.7, 1) + 7.5 * noise2(x / 620, z / 620, 2) + 1.4 * fbm(x / 170, z / 170, 2, 3),
  // Дніпро тече вздовж x: level – рівень води, deck – верх мосту над водою, z(x) – вісь, half(x) – півширина, banks – ширина заплави на північ і на південь
  river: { level: -11, deck: 11.5, z: x => 1140 + 75 * Math.sin((x + 300) / 900) + 30 * Math.sin(x / 370 + 1.2), half: x => 122 + 16 * noise2(x / 420, 3.3, 41), banks: [500, 210] },
  // породи й трави регіону; ліс саджає plants.js. Для Заходу й Півдня заплановано: spruce, beech, cypress, crimean_pine, feather_grass
  nature: { trees: ['poplar', 'oak', 'acacia', 'birch', 'shrub', 'willow', 'pine'] },
  // малі річки (level – рівень води біля витоку, далі спадає до Дніпра), пагорби, бори, відкриті краєвиди ──
  streams: [
    { id: 'oril', name: N('Оріль', 'Oril', 'Oril'), w: 10, level: -5, pts: [[3950, 640], [3450, 640], [2950, 665], [2560, 630], [2345, 515], [2230, 335], [2140, 150], [1980, 30], [1770, 10], [1560, 60], [1300, 40], [1000, 60], [700, 200], [480, 480], [320, 800], [270, 1130]] },
    { id: 'lopan', name: N('Лопань', 'Lopan', 'Lopan'), w: 14, level: -2, mouth: -6, pts: [[430, -3950], [470, -3450], [560, -3150], ...LOPAN, [10, -1270], [0, -1050], [60, -780], [70, -540], [130, -310], [300, -90], [520, 60], [700, 200]] },
    { id: 'vorskla', name: N('Ворскла', 'Vorskla', 'Worskla'), w: 13, level: -5, pts: [[-3950, -2150], [-3500, -2040], [-3050, -1900], [-2700, -1820], [-2420, -1760], [-2100, -1700], [-1800, -1640], [-1500, -1560], [-1250, -1460], [-1100, -1280], [-1110, -1040], [-1060, -750], [-950, -500], [-960, -250], [-880, 0], [-790, 280], [-740, 560], [-710, 830], [-690, 1030]] }
  ],
  island: { x: 640, a: 150, b: 46, top: 7 },              // Монастирський острів: середина за x, півосі, висота над водою
  // rise – скільки додати, a/b – півосі, edge – частка півосі, на якій спадає схил (менша – крутіша круча)
  hills: [
    { id: 'kalytva', at: [-2520, 900], a: 255, b: 88, rise: 58, edge: 0.95 },
    { id: 'poltava', at: [-1530, -1185], a: 230, b: 215, rise: 55, edge: 0.42, clay: true },
    { id: 'kholodna', at: [143, -1834], a: 260, b: 210, rise: 9, edge: 1 },
    { id: 'mill', at: MILL, a: 72, b: 72, rise: 8, edge: 0.74 }
  ],
  pines: [{ near: [1012, 690], half: 200, depth: 170 }, { near: [-566, -1811], half: 170, depth: 190 }],
  open: [{ near: [-1559, -2560], half: 330 }, { near: [-2405, -1756], half: 280 }, { near: [-2520, 716], half: 330 }, { near: [2230, 325], half: 170 }],
  // діброви: еліпси a × b, повернуті на turn; kinds – частки порід
  woods: [{ id: 'lisopark', at: [2330, -2560], a: 430, b: 300, turn: 0, kinds: { oak: 0.7, birch: 0.1, acacia: 0.1, shrub: 0.1 }, density: 0.8 }],
  slabs: { near: [2000, 392], half: 150 },               // бетонка: плити зі швами
  crops: [{ at: [2480, -640], crop: 'sunflower' }, { at: [2700, -800], crop: 'sunflower' }, { at: [2500, -970], crop: 'sunflower' }, { at: [2330, -780], crop: 'sunflower' }],
  // обмеження: town – місто (50, тротуари), знак «місто» лише там, де ends; без town – просто знак швидкості
  zones: [
    { from: [2344, -2060], to: [2208, -2769], limit: 70 },
    { from: [2203.8, -2766.3], to: [78, -1692], limit: 50, town: true, ends: [false, true], name: N('Харків', 'Kharkiv', 'Charkiw') }
  ],
  bends: [{ r: 215, limit: 70, pad: 55, join: 90 }, { r: 70, limit: 30, pad: 32, join: 60 }],
  // місце під другий крок (docs/review/lanes_plan.md): коло перед Полтавою, 2 + 2 смуги на Сумській (вона справді чотирисмугова) і смуга повороту на Римарську. half – півширина полотна з узбіччям, flat – рівний профіль на стільки метрів в обидва боки
  reserve: [
    { id: 'kolo_poltava', near: [-2162, -1306], r: 36, flat: 48 },
    // стели на в'їздах, праворуч за ходом: не ближче 12 м до осі
    { id: 'stela_dnipro_w', near: [-555, 1851], lat: 18, r: 10 }, { id: 'stela_dnipro_e', near: [542, 1919], lat: -18, r: 10 }, { id: 'stela_kharkiv_s', near: [2321, -984], lat: 18, r: 10 },
    { id: 'stela_kharkiv_w', near: [59, -1696], lat: -18, r: 10 }, { id: 'stela_poltava_n', near: [-2198, -1359], lat: 18, r: 10 }, { id: 'stela_poltava_s', near: [-2051, -362], lat: -18, r: 10 }
  ],
  // М-03 поза містечками й мостами – 28 м вільного коридору, розширення почнеться за 80–120 м від табличок
  wide: [{ id: 'm03_valky', from: [-89, -1696], to: [-775, -1965], half: 17 }, { id: 'm03_chutove', from: [-1126, -2362], to: [-1961, -2524], half: 17 }, { id: 'm03_kolomak', from: [-2325, -2189], to: [-2413, -1783], half: 14 }, { id: 'm03_poltava', from: [-2404, -1722], to: [-2215, -1375], half: 14 },
    { id: 'sumska', from: osm([-957, -575]), to: osm([-1165, 335]), half: 14 }],
  // ── місця для впізнаваних споруд: at – точка на карті, face – куди дивиться фасад; near + lat – на узбіччі. r – радіус рівного майданчика, w – півдовжина вздовж фасаду, якщо він видовжений; town у сайта – межі міста від примикання, м; old – стара забудова вздовж вулиці, крім ділянок [від, до, бік] ──
  places: [
    { id: 'shevchenko_island', at: [668, 1208], face: [930, 1200], r: 34 },
    { id: 'samar_cathedral', at: [1560, 590], face: [1555, 440], r: 30 },
    // at – центр майдану Свободи, дорога обходить його по дузі; square: круг майдану, газон, ліхтарі й прапор – розміри з моделі користувача (dp_square.py); pad – рівне плато [у глиб, радіус, півдовжина]
    { id: 'derzhprom', at: SQUARE.at, face: SQUARE.face, r: 0, pad: [66, 212, 70], mark: [0, 160], square: { r: 138, half: 168, front: 20, back: 236, lawn: 40, lamps: { n: 19, arc: 110, r: 128, h: 9 }, flag: { y: 150, h: 30 }, beacons: [[32.7, 183.8, 107.8], [29.9, 181, 92.5], [35.5, 186.6, 92.5], [32.7, 183.8, 75.8]] } },
    // at – вісь головного фасаду на терасі сайта khpi_kmit (roads.CAMPUS); рельєф під нею робить сама тераса
    { id: 'khpi_main', at: [2283.228, -1671.536], face: [1916.269, -2601.773], r: 56, mid: 20, campus: true },
    { id: 'ozerianska_church', at: [147.3, -1789.4], face: [118.1, -1687.5], r: 31 },
    { id: 'blahovishchenskyi_sobor', at: [430, -1764.7], face: [360.8, -1836.9], r: 38 },
    { id: 'poltava_halushka', at: [-2286.8, -1397.6], face: [-2249.3, -1425], r: 29, lit: true },                    // заклад швидкого обслуговування «Галушка-Драйв», вигаданий
    // own – споруду ставить не landmarks/<id>.js, а сам світ: вітряк із сюжету, world.setMill(stage); view – без дерев на стільки метрів дороги в обидва боки, щоб його було видно
    { id: 'mill', at: MILL, face: [-1559, -2560], r: 13, own: true, view: 330 },
    { id: 'poltava_monastery', at: [-1600, -1215], face: [-2230, -1400], r: 55 },
    { id: 'bila_altanka', at: [-1665, -1270], face: [-2230, -1420], r: 14 },
    { id: 'kytaihorod', at: [-2525, 796], face: [-2520, 714], r: 40 },
    // стели на в'їздах: праворуч за ходом, лицем до того, хто під'їжджає (за 70 м); bare – без кільця дерев навколо, view – без дерев уздовж стількох метрів дороги, viewR – і довкола споруди
    { id: 'kharkiv_stele', at: [2334, -997.9], face: [2374.2, -938], r: 7, bare: true, view: 75, viewR: 12 }, { id: 'kharkiv_stele', at: [59.3, -1676.6], face: [-10.2, -1693.9], r: 7, bare: true, view: 75, viewR: 12 },
    { id: 'poltava_panel', at: [-2214, -1348.1], face: [-2241.1, -1415.1], r: 6, bare: true, view: 75, viewR: 12 }, { id: 'poltava_panel', at: [-2032.6, -355.2], face: [-2081.8, -300], r: 6, bare: true, view: 75, viewR: 12 },
    { id: 'berestyn_stele', at: [2551.6, 180], face: [2484.1, 207.7], r: 6, bare: true, view: 75, viewR: 12 }, { id: 'berestyn_stele', at: [2754.8, -312.9], face: [2768.1, -382.8], r: 6, bare: true, view: 75, viewR: 12 },
    { id: 'tsarychanka_stele', at: [-2736.7, 89.2], face: [-2667.9, 64.8], r: 6, bare: true, view: 75, viewR: 12 }, { id: 'tsarychanka_stele', at: [-2822.5, 587], face: [-2781.9, 644], r: 6, bare: true, view: 75, viewR: 12 },
    { id: 'petrykivka_arch', at: [-1764, 685.9], face: [-1754.2, 645.3], r: 5, bare: true },
    { id: 'cossack_cross', at: [1988.5, 434.5], face: [1980.3, 393.3], r: 0, bare: true, view: 110, viewR: 24 },
    // центр Харкова (centre.js): «градусник» упритул до фасаду (wall), альтанка – у сквері навпроти оперного театру
    { id: 'kharkiv_thermometer', at: osm([-1193.44, 563.6]), face: osm([-1212.25, 560.59]), r: 0, bare: true, lit: true, wall: true }, { id: 'dzerkalnyi_strumin', at: osm([-1039.8, -18.8]), face: [1582.7, -1761.8], r: 28, mid: 14, view: 55, viewR: 26 },
    { id: 'dnipro_circus', at: [1013, 1424], face: [914, 1389], r: 37, view: 190, viewR: 44, meadow: 150 },                                                              // набережна біля мосту
    { id: 'grain_elevator', at: [-2820, -1620], face: [-2400, -1720], r: 42, bare: true }, { id: 'grain_elevator', at: [-1460, 1820], face: [-1080, 1620], r: 42, bare: true },
    { id: 'stela_region', near: [-1277, -2462], lat: 20, r: 0, label: 'ПОЛТАВСЬКА ОБЛАСТЬ' },
    { id: 'stop_petrykivka', near: [-2300, 703], lat: 9.6, r: 0 }, { id: 'stop_petrykivka', near: [-1640, 641], lat: -9.6, r: 0 }, { id: 'stop_petrykivka', near: [-540, 1855], lat: 9.6, r: 0 }
  ],
  // придорожній реквізит: near – біля якої точки осі, знак lat – бік; точний пікет світ добирає сам, щоб не заважали примикання й відбійники
  wayside: [
    { id: 'stall_melons', near: [2540, 175], lat: -8.9 }, { id: 'stall_melons', near: [2420, -899], lat: 8.9 }, { id: 'stall_melons', near: [-822, -2025], lat: 8.9 }, { id: 'stall_melons', near: [-2300, -2240], lat: 8.9 }, { id: 'stall_melons', near: [-2760, 672], lat: -8.9 }, { id: 'stall_melons', near: [-1190, 930], lat: 8.9 },
    { id: 'stork_pole', near: [1560, 437], lat: 13.5 }, { id: 'stork_pole', near: [2678, 9], lat: 14 }, { id: 'stork_pole', near: [-844, -2052], lat: 13.5 }, { id: 'stork_pole', near: [-1029, -2262], lat: 13.5 }, { id: 'stork_pole', near: [-2085, -2447], lat: 15 }, { id: 'stork_pole', near: [-2701, 86], lat: -14 }, { id: 'stork_pole', near: [-1272, 742], lat: 15 }, { id: 'stork_pole', near: [-1110, 1540], lat: 13.5 },
    { id: 'well_crane', near: [1300, 455], lat: 19 }, { id: 'well_crane', near: [-1218, -2425], lat: 18 }, { id: 'well_crane', near: [-2343, -1569], lat: 21 }, { id: 'well_crane', near: [-2250, 698], lat: 20 }, { id: 'well_crane', near: [-900, 1795], lat: 19 }
  ],
  walks: [{ near: [1395, 442] }, { near: [-870, -2084] }, { near: [-2030, -690] }]
};
