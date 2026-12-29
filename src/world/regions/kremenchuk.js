// Кременчук і Світловодськ: кільце, Дніпро й «море». Вісь – kremenchuk.ring.js, її рахує dev/kremenchuk/gen.mjs; поля – як у east.js.
// Північ угорі (−z), Дніпро тече зі заходу на схід, як і насправді. «Море» – та сама велика річка, що на заході ширшає.
// Кільце: в'їзд із Полтави (схід) – Кременчук – міст – Крюків – берегом до Світловодська – сосновий ліс – другий міст – в'їзд.
import { BOATS, MECHA, TO_BOATS, TO_MECHA } from './kremenchuk.ring.js';
import { fbm, noise2, smoothstep } from '../noise.js';
const N = (uk, en, de) => ({ uk, en, de });
/** Низький берег у Світловодську: двір човнової майстерні за кілька метрів над водою, пірс видно від дока */
/** Пагорб під дорогою перед Світловодськом: звідси відкривається «море» */
const VIEW = 12, CX = 1100, CZ = 1250, CR = 240, bay = (x, z, r) => Math.exp(-((x - BOATS.at[0]) ** 2 + (z - BOATS.at[1]) ** 2) / (2 * r * r));
/** Рельєф за висотами Copernicus (dev/kremenchuk/heights.mjs). Над водою: Кременчук 5–11 м, Крюків 2–7, дорога до Світловодська до 35, пагорби за містом до 60 */
export const relief = (x, z) => {
  const west = smoothstep(-500, -2300, x), south = smoothstep(200, 700, z), up = smoothstep(1500, 2900, z);
  const calm = 3.2 * noise2(x / 1500 + 5.3, z / 1500 + 2.2, 1) + 2.2 * noise2(x / 620, z / 620, 2) + fbm(x / 170, z / 170, 2, 3);
  return -0.5 - 2.5 * south * (1 - west) + calm * (1 + 1.3 * west * south) + (13 + 30 * west) * up + 6 * west * south + VIEW * Math.exp(-((x + CX) ** 2 + (z - CZ) ** 2) / (2 * CR * CR)) - 12 * bay(x, z, 420);
};
export default {
  id: 'kremenchuk', half: 3840,
  sites: [
    { id: 'kremenchuk_mecha', kind: 'plant', op: 'line', ...MECHA, town: [-480, 1480], road: 'М-22', city: N('Кременчук', 'Kremenchuk', 'Krementschuk'), name: N('Цех мехатроніки', 'Mechatronics shop', 'Mechatronik-Werkstatt'),
      via: TO_BOATS },
    { id: 'svitlovodsk_boats', kind: 'customer', look: 'boats', lone: true, ...BOATS, town: [-420, 420], road: 'Р-10', city: N('Світловодськ', 'Svitlovodsk', 'Switlowodsk'), name: N('Човнова майстерня', 'Boat workshop', 'Bootswerkstatt'),
      via: TO_MECHA }
  ],
  villages: [{ near: [-20, 1060], half: 200, fair: [11, 1], name: N('Крюків', 'Kriukiv', 'Krjukiw') }, { near: [-790, 1220], half: 180, fair: [7, 1], name: N('Білецьківка', 'Biletskivka', 'Bilezkiwka') }],
  sides: [{ id: 'poltava_gate', near: [2230, -1010], arms: [1], len: 420, to: N('Полтава', 'Poltava', 'Poltawa') }, { id: 'odesa_gate', near: [400, 2300], arms: [1], len: 170 }],
  // виїзди (src/core/exits.js): at – бічна дорога зі sides, near – двір, біля міста якого виїзд
  exits: [{ id: 'to_east', at: 'poltava_gate', to: 'east', near: 'kremenchuk_mecha', label: N('Виїзд на Полтаву', 'Road to Poltava', 'Straße nach Poltawa'), go: N('Їхати до Полтави', 'Drive to Poltava', 'Nach Poltawa fahren') }],
  // вузли, де траса повертає; at – вузли осі з gen.mjs
  junctions: [{ id: 'avenue_round', kind: 'round', at: [360, -900], ends: { right: 'ban', left: 'ban' } }, { id: 'kriukiv_turn', kind: 'X', at: [440, 740], light: true, ends: { ahead: 'ban', back: 'ban' } }, { id: 'pine_turn', kind: 'T', at: [-2420, 2330], arms: ['ahead'], ends: { ahead: 'gate' } }, { id: 'gate_turn', kind: 'T', at: [2300, -1660], arms: ['ahead'], ends: { ahead: 'gate' } }],
  relief,
  river: { level: -8, deck: 11.5, z: x => 110 + 45 * Math.sin((x + 300) / 900) + 400 * smoothstep(-700, -2300, x), half: x => 125 + 14 * noise2(x / 420, 5.1, 41) + 900 * smoothstep(-400, -2000, x), banks: [420, 390] },
  // рівне місце під пірс (docs/review/story/kremenchuk.md, розділ 5): at – край води, dir – від берега до води, вода −8 м; числа рахує dev/kremenchuk/shore.mjs. Від дока щоглу видно між ліхтарем і рогом майстерні
  pier: { at: [-1877, 1456.5], dir: [-0.382, -0.924] },
  reserve: [{ near: [-1684.6, 1554.6], lat: 139.9, r: 22 }, { near: [-1726.7, 1568.1], lat: 143.2, r: 26 }, { near: [-1782.7, 1583.1], lat: 144.8, r: 28 }, { near: [-1841.7, 1592.2], lat: 140.9, r: 32 }],   // без верб між двором і пірсом
  // прикмети (src/world/landmarks/<id>.js, моделі – dev/landmarks3d): вокзал і колесо видно з мосту, церкву – за поворотом у Крюкові, стели – праворуч за ходом на в'їздах. Поля – як у regions/east.js
  places: [
    { id: 'kremenchuk_station', at: [480, -45], face: [400, 110], r: 17, w: 23, view: 40, viewR: 60 },
    { id: 'ferris_wheel', at: [215, -85], face: [345, -230], r: 13, w: 3, view: 40, viewR: 34 },
    { id: 'kriukiv_church', at: [92, 738], face: [230, 765], r: 20, view: 90, viewR: 30 },
    { id: 'kremenchuk_stele', at: [2253.6, -1226.9], face: [2206, -1170.1], r: 6, bare: true, view: 75, viewR: 12 }, { id: 'kremenchuk_stele', at: [-503.7, 876.5], face: [-569.1, 847.9], r: 6, bare: true, view: 75, viewR: 12 }
  ],
  // тролейбус проспектом: від цеху мехатроніки до в'їзду на міст (src/world/trolley.js)
  trolley: [{ from: [925, -1450], to: [334, -257] }],
  // забудова міських вулиць (src/world/avenues.js): двори, коло, зупинки, воду й види на прикмети вона обходить сама. За Кременчуком – виїзд до річки, у Світловодську далі сосновий парк
  avenues: [
    { from: [1430, -1671], to: [323, -316], side: 0, floors: [5, 9], look: 'panel', lat: 21, trees: ['maple', 14], shops: 0.6, behind: [9, 16] },
    { from: [-1222, 1350], to: [-1521, 1500], side: 1, floors: [3, 5], look: 'plain', lat: 20, trees: ['maple', 14], shops: 0.4 },
    { from: [-1222, 1350], to: [-1578, 1519], side: -1, floors: [3, 5], look: 'plain', lat: 20, trees: ['maple', 14], shops: 0.4 }
  ],
  // у межах міст ріллі немає, лише трава: соняхи починаються за знаком кінця міста. at – середини клітин поля до 650 м від вулиці
  crops: [[-1822, 1519], [-2081, 1760], [-1644, 1905], [-1562, 1278], [-1385, 1664], [-1207, 2049], [-1126, 1423], [-948, 1809], [-363, -937], [-186, -551], [-445, -311], [-104, -1178], [-8, -166], [73, -792], [155, -1418], [251, -407], [333, -1033], [414, -1659], [510, -647], [592, -1274], [673, -1900], [769, -888], [688, -262], [851, -1514], [947, -503], [932, -2140], [1028, -1129], [1110, -1755], [1206, -743], [1287, -1370], [1369, -1996], [1465, -984], [1546, -1610], [1724, -1225]].map(at => ({ at, crop: 'meadow' })),
  nature: { trees: ['pine', 'oak', 'birch', 'shrub', 'willow', 'poplar'] },
  // перший масив – парк посеред Світловодська, обабіч вулиці; решта – ліс за містом
  pines: [{ near: [-2010, 1650], half: 230, depth: 200 }, ...[[-2440, 2050], [-2330, 2310], [-1660, 2490], [-1090, 2330], [-500, 2430], [690, 2170]].map(near => ({ near, half: 300, depth: 215 }))]
};
