// Регіон «Схід»: Слобожанщина й Подніпров'я. Самі дані, рушій спільний (layout.js). Кільце проходить сайти в порядку таблиці; `via` – точки перегону до наступного сайта, `road` – назва цієї дороги.
// Додати місто = додати рядок у sites (точка й напрямок примикання, side: 1 – праворуч, −1 – ліворуч) і за потреби збільшити half.
// `near` – точка біля осі дороги: сам об'єкт стає на найближчий пікет кільця. Між сусідніми примиканнями – ≥ 180 м уздовж дороги.
import KYIV from './kyiv.js';
import { trace } from '../axis.js';
import { fbm, noise2 } from '../noise.js';
import { LOPAN, SQUARE, VIA, osm } from './kharkiv.js';
const N = (uk, en, de) => ({ uk, en, de }), MILL = [-1546, -2469];   // пагорб із вітряком: на нього ж дивиться сюжет (src/story/logic.js, HILL)
export default {
  id: 'east',
  half: 3840,                                             // півсторона карти, м (кратна 320)
  sites: [
    { id: 'dnipro_metal', kind: 'metalbase', at: [0, 1950], dir: [1, 0], town: [-722, 550], road: 'М-29', city: N('Дніпро', 'Dnipro', 'Dnipro'), name: N('Дніпровська металобаза', 'Dnipro metal depot', 'Metalllager Dnipro'),
      via: trace({ from: [180, 1950], to: [2113, -1281.3], pts: [[400, 1950, 34], [440, 1610, 360], [961, 1563, 244], [946, 803, 497], [1222, 494, 497], [1524, 428, 764], [1816, 471, 310], [2012, 278, 210], [2286, 350, 204], [2386, 163, 339], [2578, -30, 439], [2830, 5, 34], [2884, -275, 461], [2585, -562, 295], [2626, -818, 295], [2444, -1138, 402], [2171.4, -1125, 34]] }) },
    { id: 'kharkiv_forge', kind: 'forge', at: [2050, -1450], dir: [-0.35, -0.937], town: [-520, 800], ends: [true, false], old: [[-290, 300, 1], [395, 640, 1]], road: 'М-03', city: N('Харків', 'Kharkiv', 'Charkiw'), name: N('Харківська кузня', 'Kharkiv forge', 'Schmiede Charkiw'),
      via: [...VIA.slice(0, -4), ...trace({ from: VIA.at(-5), to: [-2068, -1079.1], pts: [[141.4, -1698.5, 300], [-250, -1700, 852], [-600, -1915, 861], [-1040, -1985, 34], [-1040, -2570, 501], [-1720, -2600, 767], [-2200, -2360, 705], [-2412, -1890, 415], [-2150, -1580, 411], [-2142, -1345], [-2072.5, -1123.9, 430]] })] },
    { id: 'poltava_agro', kind: 'customer', at: [-2050, -900], dir: [0.1, 0.995], town: [-575, 370], road: 'Н-31', city: N('Полтава', 'Poltava', 'Poltawa'), name: N('Полтавський завод сільгосптехніки', 'Poltava farm machinery plant', 'Landmaschinenwerk Poltawa'),
      via: trace({ from: [-2032, -720.9], to: [-180, 1950], pts: [[-2026, -662, 34], [-2323, -637, 398], [-2447, -309, 360], [-2624, -157, 356], [-2669, 246, 257], [-2950, 220, 34], [-3035, 520, 353], [-2681, 716, 390], [-2436, 708, 386], [-2235, 535, 289], [-2034, 553, 289], [-1825, 701, 329], [-1620, 630, 396], [-1388, 607, 398], [-1182, 808, 215], [-1166, 1372, 398], [-947, 1569, 307], [-888, 1947, 259], [-560, 1880], [-420, 1882, 295], [-290, 1950, 295]] }) },
    // near замість at – двір на вже наявному перегоні: форми кільця не змінює, місто те саме, що й у сусіднього сайта
    { id: 'poltava_profile', kind: 'plant', op: 'profile', near: [-2077.4, -1113], city: N('Полтава', 'Poltava', 'Poltawa'), name: N('Цех гнутих профілів', 'Roll-forming shop', 'Profilierwerk') },
    { id: 'khpi_kmit', kind: 'university', near: [2189, -1845], city: N('Харків', 'Kharkiv', 'Charkiw'), name: N('НТУ «ХПІ», кафедра обробки тиском', 'NTU “KhPI”, Metal Forming Department', 'NTU „ChPI“, Lehrstuhl für Umformtechnik') },
    { id: 'kharkiv_wire', kind: 'plant', op: 'draw', near: [2116.74, -1272.11], city: N('Харків', 'Kharkiv', 'Charkiw'), name: N('Волочильна дільниця', 'Wire-drawing shop', 'Drahtzieherei') },
    // власний цех гравця: двір є завжди, рейси туди – після купівлі. Стоїть після kharkiv_forge: сюжет бере першу кузню таблиці
    { id: 'own_shop', kind: 'forge', near: [2354.3, -2168.6], city: N('Харків', 'Kharkiv', 'Charkiw'), name: N('Власний цех', 'Your own shop', 'Eigene Werkhalle') },
    { id: 'dnipro_rolling', kind: 'plant', op: 'roll', near: [232, 1949.96], city: N('Дніпро', 'Dnipro', 'Dnipro'), name: N('Прокатний цех', 'Rolling mill', 'Walzwerk') }
  ],
  // вузли, де траса повертає: at – вузол осі (via), kind X – перехрестя на чотири дороги, T – на три, round – коло; light – зі світлофором. Бічні плечі рушій будує сам (hubs.js); arms – які з них є і як звуться.
  // ends – плечі, далі яких автопоїздові не можна (розворот, а за ним 'gate' – габаритні ворота, 'ban' – знак 3.3). Відкривається виїзд – прибрати тут одне слово
  junctions: [
    { id: 'x_dnipro', kind: 'X', at: [400, 1950], light: true, ends: { ahead: 'ban', back: 'ban' }, to: { ahead: N('Павлоград', 'Pavlohrad', 'Pawlohrad'), back: N('Запоріжжя', 'Zaporizhzhia', 'Saporischschja') } },
    { id: 'x_berestyn', kind: 'X', at: [2830, 5], ends: { ahead: 'ban', back: 'gate' }, to: { ahead: N('Лозова', 'Lozova', 'Losowa'), back: N('Сахновщина', 'Sakhnovshchyna', 'Sachnowschtschyna') } },
    { id: 'x_kharkiv', kind: 'X', at: [2171.4, -1125], light: true, ends: { ahead: 'ban', back: 'ban' }, to: { ahead: N('Мерефа', 'Merefa', 'Merefa'), back: N('Зміїв', 'Zmiiv', 'Smijiw') } },
    { id: 'x_valky', kind: 'X', at: [-1040, -1985], light: true, ends: { ahead: 'gate', back: 'gate' }, to: { ahead: N('Коломак', 'Kolomak', 'Kolomak'), back: N('Нова Водолага', 'Nova Vodolaha', 'Nowa Wodolaha') } },
    { id: 'kolo_poltava', kind: 'round', at: [-2142, -1345], ends: { right: KYIV.trial ? 'ban' : null, left: 'ban' },      // поки Київ закрито, праворуч – знак 3.3 і місце для розвороту
      to: { right: N('Київ', 'Kyiv', 'Kyjiw'), left: N('Суми', 'Sumy', 'Sumy') } },
    { id: 'x_poltava', kind: 'X', at: [-2026, -662], light: true, ends: { back: 'gate' }, to: { ahead: N('Кременчук', 'Kremenchuk', 'Krementschuk'), back: N('Карлівка', 'Karlivka', 'Karliwka') } },
    { id: 'x_tsarychanka', kind: 'X', at: [-2950, 220], ends: { ahead: 'gate', back: 'gate' }, to: { ahead: N('Китайгород', 'Kytaihorod', 'Kytajhorod'), back: N('Магдалинівка', 'Mahdalynivka', 'Mahdalyniwka') } },
    { id: 'kolo_dnipro', kind: 'round', at: [-560, 1880], arms: { right: 'dnipro_south', left: 'dnipro_port' }, ends: { right: 'ban', left: 'gate' }, to: { right: N('Кривий Ріг', 'Kryvyi Rih', 'Krywyj Rih'), left: N('Порт', 'Port', 'Hafen') } }
  ],
  // виїзди до інших регіонів (src/core/exits.js): at – плече вузла або бічна дорога, near – двір, біля міста якого виїзд
  exits: [{ id: 'to_kremenchuk', at: 'x_poltava:ahead', to: 'kremenchuk', near: 'poltava_agro', label: N('Виїзд на Кременчук', 'Road to Kremenchuk', 'Straße nach Krementschuk'), go: N('Їхати до Кременчука', 'Drive to Kremenchuk', 'Nach Krementschuk fahren') },
    { id: 'to_kyiv', at: 'kolo_poltava:right', to: 'kyiv', near: 'poltava_profile', label: N('Виїзд на Київ', 'Road to Kyiv', 'Straße nach Kyjiw'), go: N('Їхати до Києва', 'Drive to Kyiv', 'Nach Kyjiw fahren') }],
  // містечка, крізь які йде траса: порядок і сусідство справжні, відстані стиснуто. marks – прикмети, за якими містечко впізнають (towns.js), джерела – docs/review/world_towns.md
  villages: [
    { near: [1496.9, 442.1], half: 230, fair: [177, 1], name: N('Самар', 'Samar', 'Samar'), marks: [
      { kind: 'shops', near: [1401, 455], lat: 20, list: [{ look: 'pink', w: 17, sign: 'ТКАНИНИ' }, { look: 'mint', w: 13, sign: 'АПТЕКА' }, { look: 'lilac', w: 18 }] },
      { kind: 'bell', at: [1553, 512], face: [1552, 440] }] },
    { near: [2808.4, 0.3], half: 235, fair: [172, 1], name: N('Берестин', 'Berestyn', 'Berestyn'), marks: [
      { kind: 'tower', at: [2877.2, 31.5], face: [2830, 8] }, { kind: 'uprava', near: [2841.2, -58.2], lat: 32.5 },
      { kind: 'shops', near: [2663, 1.9], lat: 20, list: [{ look: 'bank', w: 19, sign: 'КВІТИ' }, { look: 'ochre', w: 15, sign: 'ПЕКАРНЯ' }, { look: 'dark', w: 17, sign: 'КНИГАРНЯ' }] }] },
    { near: [-1036.6, -1999.6], half: 260, fair: [-208, 1], name: N('Валки', 'Valky', 'Walky'), church: true, cafe: true, marks: [
      { kind: 'bazar', near: [-1040, -2060.1], lat: -21, gap: 5, signs: ['ХЛІБ', null, 'ПОСУД', null, 'НАСІННЯ'] },
      { kind: 'stalls', near: [-1040, -2042], lat: 14.6, list: [['pots', '#b5452f', 'ГЛЕЧИКИ'], ['plums', '#3f7d58', 'СЛИВИ'], ['toys', '#c08a2c', 'СВИЩИКИ'], ['plums', '#3a6d9c', null]] },
      { kind: 'orchard', near: [-1040.1, -2098], lat: 17, len: 112, step: 8, rows: 3 }] },
    { near: [-2033.4, -2439.8], half: 235, fair: [172, 1], name: N('Чутове', 'Chutove', 'Tschutowe'), marks: [{ kind: 'paddock', near: [-1926, -2497], lat: 34, w: 64, d: 30, stable: 6 }] },
    { near: [-2945.2, 229.3], half: 250, fair: [182, 1], name: N('Царичанка', 'Tsarychanka', 'Zarytschanka'), marks: [
      { kind: 'station', near: [-2861, 221], lat: -27 }, { kind: 'church', at: [-2992, 184], face: [-2945, 224] }] },
    { near: [-1768.5, 663.6], half: 250, fair: [182, 1], name: N('Петриківка', 'Petrykivka', 'Petrykiwka'), marks: [
      { kind: 'mural', near: [-1950, 611], lat: 12.8, n: 20 }, { kind: 'khata', near: [-1811, 661], lat: -22 }] }
  ],
  // другорядні дороги: arms – боки (1 – праворуч, −1 – ліворуч), light – перехрестя зі світлофором, walk – перехід
  sides: [
    { id: 'samar', near: [1516.8, 441], arms: [-1], end: { kind: 'gate', b: 170 } },
    { id: 'pereshchepyne', near: [2323.5, 258.5], arms: [1], end: 'ban', to: N('Перещепине', 'Pereshchepyne', 'Pereschtschepyne') },
    { id: 'farm', near: [2611.8, -791.1], arms: [1], end: 'yard' },
    { id: 'kharkiv_rymarska', near: osm([-1096, 46]), arms: [1, -1], len: 120, light: true, walk: true, noTrucks: true },   // Сумська × Римарська і Скрипника
    { id: 'liubotyn', near: [-129.5, -1707.3], arms: [1], end: 'ban', to: N('Люботин', 'Liubotyn', 'Ljubotyn') },
    { id: 'korchma', near: [-1141.8, -2397.7], arms: [1], len: 50, lot: [[-46, -12, 20, 34], [-14, -4, 22, 31]] },                                                               // стоянка корчми
    { id: 'chutove', near: [-2033.4, -2439.8], arms: [1, -1], end: { kind: 'gate', b: 170 } },
    { id: 'elevator', near: [-2314.3, -2104.3], arms: [1], end: 'yard' },
    { id: 'halushka', near: [-2335, -1887.9], arms: [1], len: 74, lot: [[-58, -13, 22, 62], [-16, -4, 27, 37]], park: { b: 25.2, u: -54.4, step: 2.75, n: 13, cars: [1, 2, 5, 8, 9, 12] } },                                                                      // під'їзд до закладу «Галушка-Драйв»
    { id: 'kobeliaky', near: [-2450.1, -325.1], arms: [1], end: 'ban', to: N('Кобеляки', 'Kobeliaky', 'Kobeljaky') },
    { id: 'petrykivka', near: [-1768.5, 663.6], arms: [1, -1], end: { kind: 'gate', b: 170 } },
    { id: 'quarry', near: [-1363.6, 661.4], arms: [-1], end: 'yard' }
  ],
  // ── природа. relief – пагорби до того, як у них врізано річки й дороги, м ──
  relief: (x, z) => 3 + 15 * noise2(x / 1500 + 3.1, z / 1500 - 1.7, 1) + 7.5 * noise2(x / 620, z / 620, 2) + 1.4 * fbm(x / 170, z / 170, 2, 3),
  // Дніпро тече вздовж x: level – рівень води, deck – верх мосту над водою, z(x) – вісь, half(x) – півширина, banks – ширина заплави на північ і на південь
  river: { level: -11, deck: 11.5, z: x => 1140 + 75 * Math.sin((x + 300) / 900) + 30 * Math.sin(x / 370 + 1.2), half: x => 122 + 16 * noise2(x / 420, 3.3, 41), banks: [500, 210] },
  // породи й трави регіону; ліс саджає plants.js. Для Заходу й Півдня заплановано: spruce, beech, cypress, crimean_pine, feather_grass
  nature: { trees: ['poplar', 'oak', 'acacia', 'birch', 'shrub', 'willow', 'pine', 'maple'] },
  // малі річки (level – рівень води біля витоку, далі спадає до Дніпра), пагорби, бори, відкриті краєвиди ──
  streams: [
    { id: 'oril', name: N('Оріль', 'Oril', 'Oril'), w: 10, level: -5, pts: [[3950, 640], [3450, 640], [2950, 665], [2540, 630], [2285, 525], [2149, 314], [2080, 145], [1960, 40], [1770, 10], [1560, 60], [1300, 40], [1000, 60], [700, 200], [480, 480], [320, 800], [270, 1130]] },
    { id: 'lopan', name: N('Лопань', 'Lopan', 'Lopan'), w: 14, level: -2, mouth: -6, pts: [[430, -3950], [470, -3450], [560, -3150], ...LOPAN, [10, -1270], [0, -1050], [60, -780], [70, -540], [130, -310], [300, -90], [520, 60], [700, 200]] },
    // ставки, які дорога обходить: перед Берестином і за Полтавою
    { id: 'stavok_berestyn', pond: true, name: N('Ставок', 'Pond', 'Teich'), w: 27, level: -4.6, pts: [[2465.4, 216.7], [2505.8, 182.3], [2545.6, 144.1]] },
    { id: 'stavok_poltava', pond: true, name: N('Ставок', 'Pond', 'Teich'), w: 27, level: 7.2, pts: [[-2244.4, -493.9], [-2284.2, -461.3], [-2308.2, -415.8]] },
    { id: 'vorskla', name: N('Ворскла', 'Vorskla', 'Worskla'), w: 13, level: -5, pts: [[-3950, -2150], [-3500, -2040], [-3050, -1900], [-2700, -1820], [-2420, -1760], [-2100, -1700], [-1800, -1640], [-1500, -1560], [-1250, -1460], [-1100, -1280], [-1110, -1040], [-1060, -750], [-950, -500], [-960, -250], [-880, 0], [-790, 280], [-740, 560], [-710, 830], [-690, 1030]] },
    // ставок на Мжі за Валками, видно зі спуску; rim – рельєф міняється лише біля берега, траса лишається, де була
    { id: 'stavok_valky', pond: true, rim: 18, name: N('Мжа', 'Mzha', 'Mscha'), w: 52, level: -8.3, pts: [[-972.6, -2228.9], [-1009.7, -2330.6], [-1048.7, -2431.7]] }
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
  open: [{ near: [-1559, -2560], half: 330 }, { near: [-2405, -1756], half: 280 }, { near: [-2520, 716], half: 330 }, { near: [2230, 325], half: 170 }, { near: [-1086.5, -2301.3], half: 85, side: 1 }],
  // діброви: еліпси a × b, повернуті на turn; kinds – частки порід
  woods: [{ id: 'lisopark', at: [2330, -2560], a: 430, b: 300, turn: 0, kinds: { oak: 0.7, birch: 0.1, acacia: 0.1, shrub: 0.1 }, density: 0.8 },
    // сквери біля обох кіл: коло стоїть у місті, а не в полі
    ...[[-2088, -1313], [-2174, -1291], [-2102, -1394], [-514, 1923], [-598, 1930], [-610, 1842]].map(at => ({ id: 'skver', screen: true, at, a: 19, b: 19, turn: 0, kinds: { birch: 0.45, oak: 0.35, shrub: 0.2 }, density: 0.7 })),
    // гай усередині вигину М-29 і гайки, за якими ховаються кінці бічних доріг
    { id: 'hai_m29', at: [2706.7, -602.1], a: 95, b: 58, turn: 1.2, kinds: { oak: 0.5, acacia: 0.25, birch: 0.15, shrub: 0.1 }, density: 0.8 },
    ...[[370, 2152], [604, 1946], [2787, 205], [3033, 30], [2252, -937], [1967, -1121], [-1030, -1780], [-1241, -2020], [-2345, -1314], [-1939, -1376], [-1823, -685], [-2006, -459], [-2886, 25], [-3154, 205], [-541, 2084], [-579, 1676]].map(at => ({ id: 'hai', screen: true, at, a: 46, b: 46, turn: 0, kinds: { acacia: 0.4, oak: 0.3, poplar: 0.1, shrub: 0.2 }, density: 0.75 }))],
  // місця для розвороту: асфальт ширший з обох боків, знак 5.29; разом із двома колами – не рідше ніж 4,5 км
  turnouts: [{ id: 'rozv_m29_dnipro', near: [1145, 583.1] }, { id: 'rozv_m29_kharkiv', near: [2520.6, -987.6] }, { id: 'rozv_kharkiv_n', near: [2386.6, -2507.1] }, { id: 'rozv_m03_kharkiv', near: [-415.4, -1803] }, { id: 'rozv_m03_chutove', near: [-1601.6, -2590.5] }, { id: 'rozv_n31', near: [-2448, 687.6] }],
  slabs: { near: [2621.4, -573.3], half: 130 },               // бетонка: плити зі швами
  crops: [{ at: [2480, -640], crop: 'sunflower' }, { at: [2700, -800], crop: 'sunflower' }, { at: [2500, -970], crop: 'sunflower' }, { at: [2330, -780], crop: 'sunflower' }],
  // обмеження: town – місто (50, тротуари), знак «місто» лише там, де ends; без town – просто знак швидкості
  zones: [
    { from: [2344, -2060], to: [2208, -2769], limit: 70 },
    { from: [2203.8, -2766.3], to: [78, -1692], limit: 50, town: true, ends: [false, true], name: N('Харків', 'Kharkiv', 'Charkiw') }
  ],
  bends: [{ r: 215, limit: 70, pad: 55, join: 90 }, { r: 70, limit: 30, pad: 32, join: 60 }],
  // місце під другий крок (docs/review/lanes_plan.md): 2 + 2 смуги на Сумській (вона справді чотирисмугова) і смуга повороту на Римарську. half – півширина полотна з узбіччям, flat – рівний профіль на стільки метрів в обидва боки
  reserve: [
    // стели на в'їздах, праворуч за ходом: не ближче 12 м до осі
    { id: 'stela_dnipro_w', near: [-728.5, 1892], lat: 18, r: 10 }, { id: 'stela_dnipro_e', near: [444.4, 1775.7], lat: -18, r: 10 }, { id: 'stela_kharkiv_s', near: [2384, -1090.1], lat: 18, r: 10 },
    { id: 'stela_kharkiv_w', near: [59, -1696], lat: -18, r: 10 }, { id: 'stela_poltava_n', near: [-2151.4, -1495.9], lat: 18, r: 10 }, { id: 'stela_poltava_s', near: [-2194.8, -627.8], lat: -18, r: 10 }
  ],
  // М-03 поза містечками й мостами – 28 м вільного коридору, розширення почнеться за 80–120 м від табличок
  wide: [{ id: 'm03_valky', from: [-20.8, -1699.2], to: [-763.4, -1940.9], half: 17 }, { id: 'm03_chutove', from: [-1112.4, -2349.9], to: [-1804, -2550.4], half: 17 }, { id: 'm03_kolomak', from: [-2222.2, -2267.5], to: [-2293.5, -1765.3], half: 14 }, { id: 'm03_poltava', from: [-2246, -1693.8], to: [-2149.6, -1485], half: 14 },
    { id: 'sumska', from: osm([-957, -575]), to: osm([-1165, 335]), half: 14 }],
  // ── місця для впізнаваних споруд: at – точка на карті, face – куди дивиться фасад; near + lat – на узбіччі. r – радіус рівного майданчика, w – півдовжина вздовж фасаду, якщо він видовжений; town у сайта – межі міста від примикання, м; old – стара забудова вздовж вулиці, крім ділянок [від, до, бік] ──
  places: [
    { id: 'shevchenko_island', at: [668, 1208], face: [930, 1200], r: 34 },
    { id: 'samar_cathedral', at: [1560, 590], face: [1562, 440], r: 30 },
    // at – центр майдану Свободи, дорога обходить його по дузі; square: круг майдану, газон, ліхтарі й прапор – розміри з моделі користувача (dp_square.py); pad – рівне плато [у глиб, радіус, півдовжина]
    { id: 'derzhprom', at: SQUARE.at, face: SQUARE.face, r: 0, pad: [66, 212, 70], mark: [0, 160], square: { r: 138, half: 168, front: 20, back: 236, lawn: 40, lamps: { n: 19, arc: 110, r: 128, h: 9 }, flag: { y: 150, h: 30 }, beacons: [[32.7, 183.8, 107.8], [29.9, 181, 92.5], [35.5, 186.6, 92.5], [32.7, 183.8, 75.8]] } },
    // at – вісь головного фасаду на терасі сайта khpi_kmit (roads.CAMPUS); рельєф під нею робить сама тераса
    { id: 'khpi_main', at: [2283.228, -1671.536], face: [1916.269, -2601.773], r: 56, mid: 20, campus: true },
    { id: 'ozerianska_church', at: [147.3, -1789.4], face: [118.1, -1687.5], r: 31 },
    { id: 'blahovishchenskyi_sobor', at: [430, -1764.7], face: [360.8, -1836.9], r: 38 },
    { id: 'poltava_halushka', at: [-2374.6, -1843.5], face: [-2328.8, -1851.4], r: 29, lit: true },                    // заклад швидкого обслуговування «Галушка-Драйв», вигаданий
    // own – споруду ставить не landmarks/<id>.js, а сам світ: вітряк із сюжету, world.setMill(stage); view – без дерев на стільки метрів дороги в обидва боки, щоб його було видно
    { id: 'mill', at: MILL, face: [-1544.3, -2591.9], r: 13, own: true, view: 330 },
    { id: 'poltava_monastery', at: [-1600, -1215], face: [-2160, -1430], r: 55 },
    { id: 'bila_altanka', at: [-1665, -1270], face: [-2160, -1430], r: 14 },
    { id: 'kytaihorod', at: [-2525, 796], face: [-2535.9, 709.5], r: 40 },
    // стели на в'їздах: праворуч за ходом, лицем до того, хто під'їжджає (за 70 м); bare – без кільця дерев навколо, view – без дерев уздовж стількох метрів дороги, viewR – і довкола споруди
    { id: 'kharkiv_stele', at: [2391.5, -1106.4], face: [2444.8, -1055.5], r: 7, bare: true, view: 75, viewR: 12 }, { id: 'kharkiv_stele', at: [59, -1675.7], face: [2.2, -1695], r: 7, bare: true, view: 75, viewR: 12 },
    { id: 'poltava_panel', at: [-2170.1, -1492.5], face: [-2169.5, -1563.4], r: 6, bare: true, view: 75, viewR: 12 }, { id: 'poltava_panel', at: [-2187.7, -611.3], face: [-2256.5, -595], r: 6, bare: true, view: 75, viewR: 12 },
    { id: 'berestyn_stele', at: [2552, 55.7], face: [2483.8, 74.8], r: 6, bare: true, view: 75, viewR: 12 }, { id: 'berestyn_stele', at: [2805.9, -250.4], face: [2796.9, -320.7], r: 6, bare: true, view: 75, viewR: 12 },
    { id: 'tsarychanka_stele', at: [-2706.7, 112], face: [-2657.9, 62.3], r: 6, bare: true, view: 75, viewR: 12 }, { id: 'tsarychanka_stele', at: [-2919.8, 494.2], face: [-2899.1, 561.6], r: 6, bare: true, view: 75, viewR: 12 },
    { id: 'petrykivka_arch', at: [-1781.4, 699.6], face: [-1768.5, 663.6], r: 5, bare: true },
    { id: 'cossack_cross', at: [1883, 447.4], face: [1862.1, 410.9], r: 0, bare: true, view: 110, viewR: 24 },
    // центр Харкова (centre.js): «градусник» упритул до фасаду (wall), альтанка – у сквері навпроти оперного театру
    { id: 'kharkiv_thermometer', at: osm([-1193.44, 563.6]), face: osm([-1212.25, 560.59]), r: 0, bare: true, lit: true, wall: true }, { id: 'dzerkalnyi_strumin', at: osm([-1039.8, -18.8]), face: [1582.7, -1761.8], r: 28, mid: 14, view: 55, viewR: 26 },
    { id: 'dnipro_circus', at: [1046, 1433], face: [947.5, 1406], r: 37, view: 190, viewR: 44, meadow: 150 },                                                              // набережна біля мосту
    { id: 'grain_elevator', at: [-2820, -1620], face: [-2314, -1811], r: 42, bare: true }, { id: 'grain_elevator', at: [-1460, 1820], face: [-1066, 1459], r: 42, bare: true },
    // межа областей і корчма на М-03
    { id: 'poltava_region_stele', at: [-1393.8, -2594.5], face: [-1334.9, -2547.2], r: 11, bare: true, view: 90, viewR: 14 },
    { id: 'korchma', at: [-1127.6, -2445.3], face: [-1161.6, -2419], r: 15, bare: true, lit: true, view: 70, viewR: 18 },
    { id: 'stop_petrykivka', near: [-2508, 704.9], lat: 9.6, r: 0 }, { id: 'stop_petrykivka', near: [-1458.4, 630.5], lat: -9.6, r: 0 }, { id: 'stop_petrykivka', near: [-828, 1847], lat: 9.6, r: 0 },
    { id: 'stop_mosaic', near: [112.5, -1683.3], lat: -9.6, r: 0, town: true }      // західний в'їзд до Харкова: за стелою, щоб її не затуляти
  ],
  // придорожній реквізит: near – біля якої точки осі, знак lat – бік; точний пікет світ добирає сам, щоб не заважали примикання й відбійники
  wayside: [
    { id: 'stall_melons', near: [2405, 145.2], lat: -8.9 }, { id: 'stall_melons', near: [2611.2, -611.9], lat: 8.9 }, { id: 'stall_melons', near: [7.2, -1699], lat: 8.9 }, { id: 'stall_melons', near: [-1092.2, -2313.1], lat: 8.9 }, { id: 'stall_melons', near: [-2624.9, 710.7], lat: -8.9 }, { id: 'stall_melons', near: [-1197.8, 814.5], lat: 8.9 },
    { id: 'stork_pole', near: [1207.5, 533.2], lat: 13.5 }, { id: 'stork_pole', near: [2487.1, 72.5], lat: 14 }, { id: 'stork_pole', near: [-637.3, -1910], lat: 18 }, { id: 'stork_pole', near: [-1089.5, -2307.7], lat: 13.5 }, { id: 'stork_pole', near: [-1887.2, -2516.2], lat: 15 }, { id: 'stork_pole', near: [-2630.6, -66.4], lat: -14 }, { id: 'stork_pole', near: [-1319.8, 685.5], lat: 15 }, { id: 'stork_pole', near: [-1033.2, 1491.5], lat: 13.5 },
    { id: 'well_crane', near: [1083.7, 648.9], lat: 19 }, { id: 'well_crane', near: [-1308, -2534], lat: 18 }, { id: 'well_crane', near: [-2335, -1887.9], lat: 21 }, { id: 'well_crane', near: [-2315.1, 604.7], lat: 20 }, { id: 'well_crane', near: [-925.5, 1700], lat: 19 }
  ],
  // спальні райони за першим рядом: rows – відступи рядів від осі, floors – поверхів у довгих будинках і вежах
  // front – що стоїть перед ними ближче до дороги: [вид, біля якої точки осі, відступ (знак – бік), довжина]
  quarters: [{ from: [150.5, -1674.4], to: [-215, -1705], side: 0, rows: [84, 142, 200, 262], floors: [9, 16],
    front: [['panel', [-186.5, -1718.1], -44, 60], ['panel', [-112.6, -1705.6], -42, 51], ['panel', [-60.8, -1700.8], -42, 42], ['garages', [-17.8, -1699.2], -31, 34], ['workshop', [17.2, -1698.9], -30]] }],      // західний в'їзд до Харкова: місто видно ще з траси
  // міські вулиці з рядами будинків (src/world/avenues.js): side 0 – обабіч, 1 – праворуч, −1 – ліворуч
  avenues: [
    { from: [-2131.8, -1312.6], to: [-2030.2, -703.6], side: 0, floors: [2, 3], look: 'classic', trees: ['maple', 15], shops: 0.8, cafe: true, wires: true },      // Полтава
    { from: [-518, 1880.6], to: [355, 1950], side: -1, floors: [4, 5], look: 'grand', trees: ['acacia', 17], shops: 0.7, tram: true, wires: true },                 // Дніпро, бульвар із трамваєм
    { from: [-518, 1880.6], to: [-20, 1950], side: 1, floors: [4, 5], look: 'grand', trees: ['acacia', 17], shops: 0.7 }
  ],
  walks: [{ near: [1381.2, 459.2] }, { near: [-1045.6, -2164.8] }, { near: [-2060.4, -1005.6] }]
};
