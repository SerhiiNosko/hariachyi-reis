// Київ: кільце з двома мостами, набережна під кручею, Лавра над нею (docs/review/regions/kyiv.md). Вісь – kyiv.ring.js, її рахує dev/kyiv/gen.mjs.
// Карту повернуто на чверть: x – на південь, униз за течією, z – на захід, до правого берега. Відстані й порядок мостів стиснуто.
import { YARD, VIA } from './kyiv.ring.js';
import { fbm, noise2, smoothstep } from '../noise.js';
export const riverZ = x => 230 + 125 * Math.sin((x + 560) / 560), riverHalf = x => 235 + 14 * noise2(x / 420, 7.1, 41);
const N = (uk, en, de) => ({ uk, en, de }), LEVEL = -8, zc = riverZ, hw = riverHalf;
/** Де стоять прикмети. Міст – дві однакові половини назустріч: [x, середина моста за z]; центр половини – за 165 м від середини, у воді */
const LAVRA = [740, 915], CAPE = 58, halves = (id, x, c) => [1, -1].map(k => ({ id, at: [x, c + k * 165], face: [x + k * 100, c + k * 165], r: 0 }));
const SIGN = { id: 'kyiv_sign', at: [1012.1, -1979.4], face: [910.2, -2100.7], r: 15, bare: true, view: 200, viewR: 28 };
const relief = (x, z) => { const h = hills(x, z), f = smoothstep(145, 60, Math.hypot(x - LAVRA[0], z - LAVRA[1])); return h + (CAPE - h) * f; };   // мис над набережною, верх рівний
/** Круча правого берега: набережна тераса ≈ 110 м, далі вгору. Біля обох мостів – рівнина, як насправді */
const hills = (x, z) => {
  const d = z - zc(x) - hw(x), hill = smoothstep(1150, 700, x) * smoothstep(-900, -450, x), calm = 1.6 * noise2(x / 900 + 3.1, z / 900 + 7.7, 1) + fbm(x / 170, z / 170, 2, 3);
  return -3 + calm * (d > 0 ? 1.4 : 1) + hill * (78 + 12 * noise2(x / 380, z / 380, 5)) * smoothstep(115, 330, d) + (1 - hill) * 10 * smoothstep(300, 1500, d);
};
export default {
  id: 'kyiv', half: 3840,
  sites: [{ id: 'kyiv_bridge', kind: 'customer', look: 'bridge', lone: true, ...YARD, town: [-500, 500], road: 'М-03', city: N('Київ', 'Kyiv', 'Kyjiw'), name: N('Мостова майстерня', 'Bridge workshop', 'Brückenbauwerkstatt'), via: VIA }],
  sides: [{ id: 'm03', near: [250, -2130], arms: [-1], len: 420, to: N('Полтава', 'Poltava', 'Poltawa') }],
  exits: [{ id: 'to_east', at: 'm03', to: 'east', near: 'kyiv_bridge', through: [1430, 182], label: N('Виїзд на Полтаву', 'Road to Poltava', 'Straße nach Poltawa'), go: N('Їхати до Полтави', 'Drive to Poltava', 'Nach Poltawa fahren') }], villages: [], relief,
  junctions: [{ id: 'left_round', kind: 'round', at: [1518, -905] }],
  river: { level: LEVEL, deck: 11.5, arch: false, z: zc, half: hw, banks: [420, 60] },
  places: [...halves('kyiv_paton', 930, 288), ...halves('kyiv_metro', 50, 361), { id: 'kyiv_lavra', at: LAVRA, face: [960, 590], r: 54, view: 60, viewR: 105 },
    { id: 'kyiv_south', at: [1444.5, 182], face: [1544.5, 182], r: 0, wide: [4.35, 0] }, { id: 'kyiv_park', at: [-420, 261], face: [-320, 261], r: 0 },
    { id: 'kyiv_quay', at: [767.6, 589.9], face: [773.1, 613.2], r: 23, view: 70, viewR: 26 }, { id: 'kyiv_quay', at: [-195.1, 567.3], face: [-197.7, 591.2], r: 23, view: 70, viewR: 26 }, SIGN],
  // місто за знаком: Бориспільське шосе, коло, проспект до самого мосту
  zones: [{ from: [1000, -1860], to: [1431, -100], limit: 50, town: true, ends: [true, false], name: N('Київ', 'Kyiv', 'Kyjiw') }, { from: [1431, -90], to: [1429, 460], limit: 70 }],
  // 2 + 2 смуги (src/world/lanes.js): від в'їзду до кола й далі через Південний міст. Діятимуть, коли їх під'єднають дорога й потік; тоді kyiv_south відсунути на 4,35 м
  lanes: [{ near: [296.6, -2129.2], near2: [1549.3, -976.6] }, { near: [1584.7, -867.3], near2: [1419.1, 574.1] }],
  // лівобережні висотки по дорозі до мосту: до кола й після нього
  avenues: [
    { from: [1208, -1453], to: [1529, -1022], side: 0, floors: [9, 16], look: 'panel', lat: 24, trees: ['maple', 14], shops: 0.5, behind: [12, 16] },
    { from: [1596, -813], to: [1500, -345], side: 0, floors: [9, 16], look: 'panel', lat: 24, trees: ['maple', 14], shops: 0.5, behind: [12, 16] },
    // правий берег, під'їзд до майстерні: невисокі будинки старого міста
    { from: [-850, 757], to: [-1010, 1000], side: 0, floors: [3, 4], look: 'classic', trees: ['maple', 14], shops: 0.7, cafe: true }
  ],
  // сосновий ліс перед містом, обабіч в'їзду; перед знаком «КИЇВ» і за ним – галявина з боку знака. Знак ліворуч, на зовнішньому боці вигину: за 150–250 м він майже просто перед водієм
  pines: [[[300, -2130], 260, 210], [[560, -2220], 180, 210], [[720, -2214], 90, 90], [[1020, -1680], 160, 70]].map(([near, half, depth]) => ({ near, half, depth })),
  open: [{ near: [933.1, -2074.3], half: 150, side: -1 }],
  nature: { trees: ['pine', 'oak', 'birch', 'shrub', 'willow', 'poplar'] }
};
