// Життя на Сумській: вивіски над дверима, дерева в решітках, лавки, урни, афішні тумби, столики кав'ярень, велосипеди й тролейбусні дроти.
// planLife – чистий план (його перевіряють тести), buildStreetLife – геометрія. Працює лише там, де є центр Харкова (ctx.centre).
// Нових викликів малювання майже немає: речі лягають у спільні сітки props, написи – в атлас labels.js, дроти – у wires. Дрібне (лавки, урни, решітки) і літнє (столики, велосипеди) – дві окремі сітки: з них малюємо лише проміжок біля гравця, а літнє взимку зникає.
import * as THREE from 'three';
import { Builder } from './build.js';
import { overlap, spot } from './centre.js';
import { hash2 } from './noise.js';
import { LANES } from './regions/kharkiv_blocks.js';
import { U } from './shared.js';
import { T } from './surfaces.js';

const START = [2084.5, -2223.7], LENGTH = 1850;   // точка на осі, звідки вулиця жива, і довжина ділянки, м. На місцевості, а не пікетом: пікети зсуваються, коли міняється траса поза містом
/** Пікети, між якими вулиця жива */
export const rangeOf = roads => { const s = roads.nearestRing(...START).s; return [s, (s + LENGTH) % roads.L]; };
export const ROAD = 6.4;                 // м від осі: далі від неї починається моє; ближче їдуть і паркуються
export const FEET = [6.95, 8.15];        // тут ходять перехожі (traffic/crowd.js): жодних речей на землі
const VIEW = 38;                         // м перед знаком, де дерев немає
const ROW = 9.05, POLE = 7.4;            // ряд дерев і лавок; стовпи – в один ряд із ліхтарями
export const WIRE = { lat: 3.3, gap: 0.3, y: 6.2 };   // контактні дроти: від осі, півкроку між двома, висота над дорогою. Не над смугою: там на 5,3–5,7 м їде камера «ззаду», і дріт перекреслював би кадр

/** Вивіски: назва, коротке слово на консолі, значок (cup, ring, cross) і чи є столики. Усі назви загальні, марок немає */
export const SHOPS = [
  ['Кав’ярня', 'КАВА', 'cup', 1], ['Книгарня', 'КНИГИ'], ['Аптека', '', 'cross'], ['Квіти', 'КВІТИ'], ['Пекарня', 'ХЛІБ', 'ring', 1], ['Перукарня', 'СТРИЖКА'], ['Взуття', 'ВЗУТТЯ'], ['Іграшки', 'ІГРАШКИ'], ['Варенична', 'ВАРЕНИКИ', '', 1], ['Годинники', 'ЧАС'],
  ['Оптика', 'ОПТИКА'], ['Канцтовари', 'ПАПІР'], ['Морозиво', 'МОРОЗИВО', '', 1], ['Ательє', 'АТЕЛЬЄ'], ['Тканини', 'ТКАНИНИ'], ['Чай і кава', 'ЧАЙ', 'cup', 1], ['Подарунки', 'ДАРУНКИ'], ['Ноти й струни', 'НОТИ'], ['Солодощі', 'ЦУКЕРКИ'], ['Велосипеди', 'ВЕЛО'],
  ['Старі книги', 'КНИГИ'], ['Посуд', 'ПОСУД'], ['Ремонт взуття', 'РЕМОНТ'], ['Капелюхи', 'КАПЕЛЮХИ'], ['Друкарня', 'ДРУК'], ['Фотографія', 'ФОТО'], ['Ковані дрібниці', 'КОВКА']
];   // остання – одна на всю вулицю
/** Тло вивіски, літери, світіння тла вночі. Темне тло – світяться літери, світле – саме тло */
const BOARD = [['#1f4a3a', '#fff3d6', 0], ['#6e1f24', '#ffeecb', 0], ['#1d2f4d', '#ffffff', 0], ['#26272a', '#ffe2a8', 0], ['#f3ead6', '#5a2a1c', 0.55], ['#f5f3ec', '#1c4a3c', 0.55], ['#c98a24', '#231a10', 0.4], ['#3d2a20', '#ffe9c4', 0]];
/** Афіші: тло, літери, заголовок, два головні рядки, дрібний рядок і малюнок із прямокутників [x, y, ширина, висота, колір] у метрах від середини. Без дат, адрес і справжніх закладів */
export const POSTERS = [
  ['#7d1f17', '#fff3dc', 'ЛЕКЦІЯ', ['Що таке', 'поковка'], 'вхід вільний', [[0, -0.09, 0.4, 0.05, '#2a1512'], [0, 0, 0.26, 0.13, '#ff9a2e'], [0, 0.13, 0.17, 0.12, '#c9c2b4'], [0, 0.22, 0.06, 0.08, '#8f8b82']]],
  ['#12406e', '#ffffff', 'КОНЦЕРТ', ['Духовий', 'оркестр'], 'у саду', [[-0.1, -0.1, 0.09, 0.07, '#ffd23c'], [0.1, -0.06, 0.09, 0.07, '#ffd23c'], [-0.065, 0.05, 0.02, 0.26, '#ffd23c'], [0.135, 0.09, 0.02, 0.26, '#ffd23c'], [0.035, 0.2, 0.22, 0.05, '#ffd23c']]],
  ['#e8e3d3', '#3a3222', 'ВИСТАВКА', ['Ковані', 'ворота'], 'працює щодня', [...[-0.18, -0.09, 0, 0.09, 0.18].map((x, i) => [x, 0.02 - Math.abs(i - 2) * 0.02, 0.022, 0.34 - Math.abs(i - 2) * 0.04, '#2d3032']), [0, 0.1, 0.42, 0.022, '#2d3032'], [0, -0.09, 0.42, 0.022, '#2d3032']]],
  ['#2f6b4a', '#ffffff', 'ТЕАТР', ['Наталка', 'Полтавка'], 'опера', [[-0.16, 0.03, 0.12, 0.32, '#a83232'], [0.16, 0.03, 0.12, 0.32, '#a83232'], [0, 0.19, 0.44, 0.07, '#c43c3c'], [0, -0.13, 0.44, 0.03, '#d9b36a']]],
  ['#f0b323', '#23201a', 'МАЙСТЕРНЯ', ['Викуй', 'свій цвях'], 'для всіх', [[0, 0.18, 0.16, 0.05, '#3d4346'], [0, 0.04, 0.05, 0.26, '#3d4346'], [0, -0.12, 0.025, 0.08, '#3d4346']]],
  ['#4a2f57', '#ffe7f2', 'КІНО', ['Просто', 'неба'], 'вхід вільний', [[0, 0.05, 0.42, 0.26, '#f5f3ec'], [0, 0.05, 0.36, 0.2, '#7fb0d6'], [0.08, 0.09, 0.07, 0.07, '#ffd23c'], [0, -0.03, 0.36, 0.05, '#3f6b55']]]
];
const iron = { rough: 0.55, metal: 0.3 }, zinc = { rough: 0.42, metal: 0.75 }, wood = { tex: T.wood, rough: 0.8, scale: 1.2 }, conc = { tex: T.concrete, rough: 0.95, scale: 3 }, plain = { rough: 0.7 }, cloth = { rough: 0.95 }, IRON = '#2d3032', GALV = '#8c9295';

/** Двері крамниць на фасаді: u – уздовж стіни від її середини. Ті самі числа, що й у centre.js (house): крок вітрин 3,1 м, двері на 19, 81 і 50 % */
export function doorsOf(r) { if (r.row !== 1 || (r.real && r.fl < 3)) return []; const n = Math.floor((r.w - 1.2) / 3.1); return [...new Set((r.w > 30 ? [0.19, 0.81, 0.5] : [0.19, 0.81]).map(k => Math.round(k * (n - 1))))].map(i => (i + 0.5 - n / 2) * 3.1); }

/** Де що стоїть. plan – planCentre; pools – ліхтарі { s, lat }; garden – уже посаджені дерева [x, z]; marks – знаки [x, z, nx, nz], де n дивиться на водія; plates – таблички вулиць { x, z } */
export function planLife({ roads, land, plan, pools = [], garden = [], marks = [], plates = [], low = false }) {
  const [S0, S1] = rangeOf(roads), near = (a, b) => roads.wrapD(a, b), R = (a, b, c = 0) => hash2(a, b, 2300 + c), inside = s => near(s, S0) >= 0 && near(S1, s) >= 0;
  const at = (s, lat) => { const p = roads.at(s, lat, {}); return { x: p.x, y: p.y, z: p.z, h: p.h }; }, zone = p => { const n = roads.nearestRing(p[0], p[1], 60); return !!n && inside(n.s); };
  const lamps = pools.filter(p => p.s !== undefined && inside(p.s)).map(p => ({ s: p.s, side: Math.sign(p.lat) })).sort((a, b) => a.s - b.s), old = garden.filter(zone), posts = marks.filter(zone), walls = (roads.map.places ?? []).filter(p => p.wall), lanes = LANES.map(q => ({ ...plan.span(q), a: q[5], b: q[6] }));
  const houses = plan.houses.filter(h => zone([h.x, h.z])), used = [];
  /** Чи вільно тут для речі радіусом r. tree – дерево: далі від ліхтарів, знаків і видів на пам'ятки */
  function clear(s, side, lat, r, tree = false) {
    if (!inside(s) || roads.bridgeAt(s)) return null; const p = at(s, side * lat), n = roads.nearestRing(p.x, p.z, 60); if (!n || n.dist < lat - 0.6) return null;
    if (roads.branches.some(f => Math.abs(near(s, f.s)) < 33) || roads.plazaAt(p.x, p.z, 2) || roads.campusAt(p.x, p.z, 2) || roads.rivers.shore(p.x, p.z) < 6) return null;
    if (roads.controls.some(c => c.kind !== 'junction' && Math.abs(near(s, c.s)) < (c.half ?? 0) + (tree ? 14 : 8))) return null;
    if (lanes.some(q => q.side === side && near(s, q.s) > -4 && near(s, q.s) < q.len + 4 && lat + r > q.a - 0.4 && lat - r < q.b + 0.4)) return null;
    for (const t of plan.streets) { const dx = p.x - t.a[0], dz = p.z - t.a[1], b = dx * t.tx + dz * t.tz, u = -dx * t.tz + dz * t.tx; if (b > -12 && b < t.len && Math.abs(u) < t.road + r + (tree ? 2.6 : 1.4)) return null; }
    const box = { x: p.x, z: p.z, h: p.h, w: 2 * r, d: 2 * r }; if (houses.some(h => overlap(box, h, tree ? 1.6 : 0.9))) return null;
    if (lamps.some(l => l.side === side && Math.abs(near(s, l.s)) < (tree ? 3.2 : r + 0.6))) return null; if (posts.some(q => Math.hypot(q[0] - p.x, q[1] - p.z) < r + (tree ? 2.4 : 1))) return null;
    if (old.some(q => Math.hypot(q[0] - p.x, q[1] - p.z) < (tree ? 6.5 : r + 0.9)) || used.some(q => Math.hypot(q.x - p.x, q.z - p.z) < r + q.r + 0.5)) return null;
    if (tree && posts.some(q => { const dx = p.x - q[0], dz = p.z - q[1], a = dx * q[2] + dz * q[3]; return a > -1 && a < VIEW && Math.abs(dx * q[3] - dz * q[2]) < 3.4; })) return null;      // дерево не затуляє знака тому, хто під'їжджає
    if (tree && (land.inView(p.x, p.z) || walls.some(q => Math.hypot(q.at[0] - p.x, q.at[1] - p.z) < 24))) return null; return { ...p, s, side, lat };
  }
  const take = (p, r) => { if (p) used.push({ x: p.x, z: p.z, r }); return p; };

  // ── вивіски: над дверима, поруч – консоль, яку видно вздовж вулиці ──
  const signs = [], recent = []; const front = plan.first.filter(h => houses.includes(h)).map(h => { const n = roads.nearestRing(...spot(h, 0, h.d / 2)); return { h, s: n.s, lat: n.lat }; }).sort((a, b) => near(a.s, S0) - near(b.s, S0));
  for (const { h } of front) doorsOf(h).forEach((u, k) => {
    const p = spot(h, u, h.d / 2); if (R(h.seed, k, 1) < 0.16 || walls.some(q => Math.hypot(q.at[0] - p[0], q.at[1] - p[1]) < 5.5)) return;      // без вивіски – під'їзд
    const rare = SHOPS.length - 1; let i = signs.length === 47 ? rare : Math.floor(R(h.seed, k, 2) * rare); while (recent.includes(i)) i = (i + 1) % rare; recent.push(i); if (recent.length > 14) recent.shift();
    const [text, word, icon = '', cafe = 0] = SHOPS[i], grand = h.style === 3, lh = grand ? 0.42 : 0.33, w = lh * (text.length * 0.6 + 0.2), wide = Math.max(2.4, w + 0.5);
    if (plates.some(q => Math.hypot(q.x - p[0], q.z - p[1]) < wide / 2 + 1.5)) return; signs.push({ house: h, u, i, text, word, icon, cafe, lh, w, wide, bh: grand ? 0.62 : 0.43, y: grand ? 3.86 : 3.72, board: icon === 'cross' ? 5 : Math.floor(R(h.seed, k, 3) * BOARD.length), e: R(h.seed, k, 4) < 0.5 ? -1 : 1, seed: h.seed * 4 + k });
  });

  // ── тролейбус: Сумською від майдану Конституції на північ ──
  const poles = [], spans = [], lines = [], Y = WIRE.y, pole = (s, side, lat = POLE) => { const p = clear(s, side, lat, 0.3); if (!p || posts.some(t => { const dx = p.x - t[0], dz = p.z - t[1], a = dx * t[2] + dz * t[3]; return a > 0.3 && a < 15 && Math.abs(dx * t[3] - dz * t[2]) < 1; })) return null;   // опора не затуляє знака тому, хто під'їжджає
    const o = { ...p, H: 8.2 }; poles.push(o); take(o, 0.3); return { x: p.x, y: p.y + 7.4, z: p.z, kind: 'pole' }; };
  const wallAt = (s, side) => { for (const h of plan.first) { if (Math.hypot(h.x - at(s, 0).x, h.z - at(s, 0).z) > 60) continue; let lat = 15; for (let i = 0; i < 3; i++) { const p = at(s, side * lat), q = Math.sin(h.h) * (p.x - h.x) + Math.cos(h.h) * (p.z - h.z); lat += q - h.d / 2; } const p = at(s, side * lat), u = Math.cos(h.h) * (p.x - h.x) - Math.sin(h.h) * (p.z - h.z); if (lat > 11 && lat < 18.5 && Math.abs(u) < h.w / 2 - 0.6) return { x: p.x, z: p.z, house: h, kind: 'wall' }; } return null; };
  const lampAt = (s, side) => { const l = lamps.find(q => q.side === side && Math.abs(near(s, q.s)) < 0.5); if (!l) return null; const p = at(l.s, side * POLE); return { x: p.x, y: p.y + 7.4, z: p.z, kind: 'lamp' }; }, hold = (s, side) => lampAt(s, side) ?? wallAt(s, side) ?? pole(s, side);
  const north = plan.streets.find(t => !t.f && t.side < 0 && t.half === 14 && t.road === 4.5), south = plan.streets.find(t => t.side < 0 && t.half === 12.5), back = plan.streets.find(t => t.side < 0 && t.half === 10.5 && near(south?.s ?? 0, t.s) > 60 && near(south?.s ?? 0, t.s) < 220);
  if (north && south && back) {
    const a = north.s + 24, b = south.s - 12, stops = []; for (const l of lamps) if (near(l.s, a) > 0 && near(b, l.s) > 0) stops.push(l.s);
    // де ліхтарі далі ніж за 50 м один від одного (перехрестя), додаємо опору посередині
    for (let i = 0; i <= stops.length; i++) { const p = stops[i - 1] ?? a, q = stops[i] ?? b, gap = near(q, p), n = Math.ceil(gap / 46); for (let k = 1; k < n; k++) stops.splice(i++, 0, p + gap * k / n); }
    const rows = []; for (const s0 of stops) for (const d of [0, 4, -4, 8, -8, 12, -12]) { const s = s0 + d, m = poles.length, k = used.length, A = hold(s, 1), B = A && hold(s, -1); if (A && B) { rows.push({ s, A, B }); break; } poles.length = m; used.length = k; }
    const wire = (s, lat, y = 0) => { const p = at(s, lat); return [p.x, p.y + Y + y, p.z]; }, single = s => near(s, back.s) > -8;     // на майдані Конституції – кільце: туди головною, назад другою проїзною частиною
    for (const r of rows) { const one = single(r.s), L = one ? [WIRE.lat] : [WIRE.lat, -WIRE.lat]; spans.push({ ends: [r.A, r.B], mids: L.flatMap(l => [l + WIRE.gap, l - WIRE.gap]).map(l => wire(r.s, l, 0.3)) }); r.one = one; }
    const street = (t, u, bb, y = 0) => { const p = t.at(bb, u), g = roads.nearestRing(...t.at(0, 0)); return [p[0], at(g.s, 0).y + Y + y, p[1]]; }, arc = (P, Q, C, n = 5) => Array.from({ length: n + 1 }, (_, i) => { const f = i / n, g = 1 - f; return [0, 1, 2].map(k => g * g * P[k] + 2 * f * g * C[k] + f * f * Q[k]); });
    for (const g of [WIRE.gap, -WIRE.gap]) {
      const down = WIRE.lat + g, up = -WIRE.lat + g, N = [30, Math.min(62, north.len - 8)];
      const inN = arc(street(north, -down, N[0]), wire(a, down), wire(north.s + 4, down)), outN = arc(wire(a, up), street(north, -up, N[0]), wire(north.s + 7, up));
      lines.push([street(north, -down, N[1]), ...inN, ...rows.map(r => wire(r.s, down)), ...arc(wire(b, down), wire(south.s - 14, -16 + g), wire(south.s + 10, -7 + g), 7), ...[0.33, 0.67].map(f => wire(south.s - 14 + near(back.s + 12, south.s - 14) * f, -16 + g)), ...arc(wire(back.s + 12, -16 + g), wire(back.s - 14, up), wire(back.s - 1, -13 + g), 6), ...rows.filter(r => !r.one).reverse().map(r => wire(r.s, up)), ...outN, street(north, -up, N[1])]);
    }
    // опори в бічній вулиці й на кільці
    for (const q of [31, 60]) { const E = [-1, 1].map(e => { const p = north.at(q, e * (north.road + 1.3)), y = at(north.s, 0).y; poles.push({ x: p[0], y: null, z: p[1], h: 0, H: 8.2, s: north.s, side: -1, lat: q }); return { x: p[0], y: y + 7.3, z: p[1], kind: 'pole' }; }); spans.push({ ends: E, mids: [WIRE.lat, -WIRE.lat].flatMap(l => [l + WIRE.gap, l - WIRE.gap]).sort((x, y) => x - y).map(u => street(north, u, q, 0.3)) }); }
    for (const f of [0.1, 0.5, 0.9]) { const s = south.s - 16 + near(back.s + 14, south.s - 16) * f; for (const d of [0, 5, -5, 9]) { const m = poles.length, k = used.length, A = pole(s + d, -1, 10.6), B = A && pole(s + d, -1, 20.7); if (A && B) { spans.push({ ends: [A, B], mids: [-16 + WIRE.gap, -16 - WIRE.gap].map(l => wire(s + d, l, 0.3)) }); break; } poles.length = m; used.length = k; } }
  }

  // ── ряд уздовж вулиці: дерево – лавка – дерево – урна, стійка чи нічого ──
  const facade = (s, side) => { let best = 99, bd = 24; for (const f of front) if (Math.sign(f.lat) === side) { const d = Math.abs(near(s, f.s)); if (d < bd) { bd = d; best = Math.abs(f.lat); } } return best; };
  const trees = [], benches = [], bins = [], racks = [], columns = [];      // порода одна: рядова посадка, та й кожна зайва порода в кадрі – ще два виклики
  // тумби – на рогах площ: спершу вони, решта поступається
  for (const [s, side] of [[266, -1], [520, 1], [762, 1], [972, -1], [1242, 1], [1472, -1], [1660, -1]]) for (const d of [0, 5, -5, 10, -10, 15]) { const p = clear(S0 + s + d, side, ROW + 0.55, 0.95); if (p) { columns.push(take(p, 0.95)); break; } }
  for (const side of [1, -1]) for (let s = S0 + 4, k = 0; s < S0 + LENGTH; s += 7.5, k++) {
    const j = k % 4, d = (R(k, side + 1, 5) - 0.5) * 1.6;
    if (j % 2 === 0) { const slim = !!plan.first.length && facade(s, side) < 14.5; if ((low || slim) && j) continue; if (R(k, side + 1, 10) < 0.22) continue; const p = clear(s + d, side, ROW, 0.65, true) ?? clear(s + d + 2.6, side, ROW, 0.65, true) ?? clear(s + d - 2.6, side, ROW, 0.65, true); if (p) trees.push(Object.assign(take(p, 0.65), { sp: 2, sc: (slim ? 0.5 : 0.56) + 0.1 * R(k, side + 1, 7) })); }
    else if (j === 1) { if (low && k % 8 !== 1) continue; const p = clear(s, side, ROW, 1.05); if (!p) continue; benches.push(Object.assign(take(p, 1.05), { flip: R(k, side + 1, 8) < 0.3 })); const q = clear(s + 1.9, side, ROW, 0.24); if (q) bins.push(take(q, 0.24)); }
    else if (k % 40 === 7 && !low) { const p = clear(s, side, ROW, 1.1); if (p) racks.push(Object.assign(take(p, 1.1), { n: 2 + Math.floor(R(k, side + 1, 9) * 2) })); }
  }

  // ── столики: біля дверей, між фасадом і рядом дерев ──
  const tables = []; let terraces = 0;
  for (const g of signs) if (g.cafe && !(low && terraces % 2 && ++terraces)) {
    const h = g.house, room = roads.nearestRing(...spot(h, g.u, h.d / 2)).dist, big = room > 14.8, q = h.d / 2 + (big ? 2.75 : 2), r = big ? 1.35 : 0.9, step = big ? 3 : 2.2, dir = g.u > 0 ? -1 : 1, n = low ? 2 : 4; let m = 0;
    for (let i = 0; i < n + 1 && m < n; i++) { const u = g.u + dir * (2.4 + i * step); if (Math.abs(u) > h.w / 2 - 1 || doorsOf(h).some(v => Math.abs(v - u) < r + 0.9)) continue; const [x, z] = spot(h, u, q), c = roads.nearestRing(x, z, 60); if (!c || c.dist < ROW + r - 0.5 || old.some(o => Math.hypot(o[0] - x, o[1] - z) < r + 0.8) || used.some(o => Math.hypot(o.x - x, o.z - z) < o.r + r + 0.3) || lanes.some(l => l.side === Math.sign(c.lat) && near(c.s, l.s) > 0 && near(c.s, l.s) < l.len && c.dist + r > l.a && c.dist - r < l.b)) continue; tables.push({ x, z, h: h.h, big, seed: g.seed, k: i, col: g.board }); used.push({ x, z, r }); m++; }
    if (m) terraces++;
  }
  return { signs, trees, benches, bins, racks, columns, tables, poles, spans, lines, lamps };
}

// ───────── геометрія ─────────
/** Лавка: рейки на чавунних боковинах, сидять обличчям до +z */
export function bench(b, low) {
  for (const x of [-0.72, 0.72]) { for (const z of [-0.17, 0.17]) b.box(x, -0.08, z, 0.05, 0.5, 0.05, IRON, { ...iron, skip: 'tb' }); b.box(x, 0.38, 0, 0.05, 0.05, 0.42, IRON, { ...iron, skip: 't' }).beam([x, 0.4, -0.2], [x, 0.84, -0.28], 0.045, 0.045, IRON, { ...iron, skip: 'ns' }); }
  for (const z of low ? [0] : [-0.14, 0, 0.14]) b.box(0, 0.43, z, 1.8, 0.04, low ? 0.4 : 0.115, '#9a6a3c', { ...wood, skip: '' }); for (const y of low ? [0.66] : [0.58, 0.76]) b.box(0, y, -0.25, 1.8, low ? 0.28 : 0.12, 0.035, '#9a6a3c', { ...wood, skip: '' });
}
/** Велосипед уздовж x: два колеса, рама, кермо, сідло */
function bike(b, col) {
  const thin = { rough: 0.4, metal: 0.3, skip: '' }, tube = (p, q, r = 0.016) => b.beam(p, q, r * 2, r * 2, col, thin);
  for (const x of [-0.52, 0.52]) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, c = (i + 1) / 12 * Math.PI * 2; b.beam([x + Math.cos(a) * 0.33, 0.34 + Math.sin(a) * 0.33, 0], [x + Math.cos(c) * 0.33, 0.34 + Math.sin(c) * 0.33, 0], 0.032, 0.032, '#1b1c1e', { rough: 0.8, skip: 'ns' }); }
  tube([-0.52, 0.34, 0], [-0.08, 0.32, 0]); tube([-0.52, 0.34, 0], [-0.2, 0.76, 0]); tube([-0.08, 0.32, 0], [-0.24, 0.88, 0]); tube([-0.08, 0.32, 0], [0.36, 0.76, 0], 0.02); tube([-0.2, 0.76, 0], [0.34, 0.82, 0], 0.02); tube([0.52, 0.34, 0], [0.32, 0.98, 0]);
  b.box(-0.26, 0.88, 0, 0.26, 0.06, 0.13, '#2a2320', plain).box(0.32, 0.97, 0, 0.05, 0.035, 0.54, '#25272a', { ...thin });
}
/** Столик із парасолею (big) або без неї та стільці */
export function table(b, t, low) {
  const [bg] = BOARD[t.col], shade = ['#f4ead2', '#b5452f', '#3f6b55', '#d9a441'][Math.floor(hash2(t.seed, 3, 78) * 4)], seg = low ? 6 : 8; b.cyl(0, 0, 0, 0.03, 0.72, 5, IRON, { ...iron, open: true }).cyl(0, 0, 0, 0.24, 0.03, seg, IRON, iron).cyl(0, 0.71, 0, 0.38, 0.03, seg + 2, '#d9c3a0', wood);
  if (t.big) { b.cyl(0, 0.74, 0, 0.024, 1.7, 5, '#e8e4da', { ...plain, open: true }); b.lathe(0, 0, 0, [[1.32, 2.12], [1.34, 2.3], [0.04, 2.72], [0, 2.74]], 8, shade, cloth); b.lathe(0, 0, 0, [[0.03, 2.6], [1.3, 2.13]], 8, '#8f8877', cloth); }
  const n = low ? 2 : 3; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + 0.5 + hash2(t.seed, t.k * 5 + i, 77) * 0.7; b.push(Math.sin(a) * 0.74, 0, Math.cos(a) * 0.74, a); b.box(0, 0.42, 0, 0.42, 0.045, 0.4, bg === '#26272a' ? '#7a4a2c' : '#8a5a34', { ...wood, skip: '' }).box(0, 0.47, 0.19, 0.4, 0.4, 0.03, '#8a5a34', { ...wood, skip: 'b' }); for (const x of [-0.17, 0.17]) for (const z of low ? [0] : [-0.15, 0.15]) b.box(x, 0, z, 0.026, 0.42, 0.026, IRON, { ...iron, skip: 'tb' }); b.pop(); }
}

/** Вивіска над дверима й консоль поруч. g – рядок planLife().signs, y0 – підлога будинку, text – напис в атлас, light – світло вітрин на тротуарі */
export function shopSign(g, y0, { props, low, text, light }) {
  const r = g.house, [bg, fg, glow] = BOARD[g.board], D = r.d / 2, p = spot(r, g.u, D), b = props.at(p[0], p[1]), f = spot(r, g.u, D + 0.165);
  b.push(p[0], y0, p[1], r.h); b.box(0, g.y - g.bh / 2, 0.08, g.wide, g.bh, 0.14, bg, { ...plain, emit: -glow, skip: 'nb' });
  // консоль – між козирком дверей і маркізою: ±1,47 м від дверей
  const x = g.e * 1.47; b.box(x, 3.38, 0.55, 0.04, 0.04, 1.1, IRON, { ...iron, skip: 'n' }); let blade = false;
  if (g.icon === 'cross') for (const [w, h] of [[0.78, 0.26], [0.26, 0.78]]) b.box(x, 2.94 - h / 2, 0.66, 0.1, h, w, '#1f9a55', { ...plain, emit: -1.6, skip: '' });
  else if (g.icon === 'cup') { b.cyl(x, 2.62, 0.66, 0.17, 0.4, low ? 8 : 12, '#f4efe4', { ...plain, r1: 0.27, emit: -0.45 }).cyl(x, 2.58, 0.66, 0.36, 0.04, low ? 8 : 12, '#f4efe4', { ...plain, emit: -0.45 }).cyl(x, 3.0, 0.66, 0.235, 0.03, 10, '#4a2a18', plain); b.rod([x, 3.02, 0.66], [x, 3.38, 0.66], 0.012, 4, IRON, iron); b.beam([x, 2.72, 0.9], [x, 2.9, 1.04], 0.05, 0.05, '#f4efe4', plain); }
  else if (g.icon === 'ring') { const n = low ? 8 : 12; for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, c = (i + 1) / n * Math.PI * 2; b.beam([x, 2.95 + Math.cos(a) * 0.27, 0.66 + Math.sin(a) * 0.27], [x, 2.95 + Math.cos(c) * 0.27, 0.66 + Math.sin(c) * 0.27], 0.16, 0.16, i % 3 ? '#c98a45' : '#d79c58', { rough: 0.7, emit: -0.35, skip: 'ns' }); } }
  else if (g.word) { b.box(x, 2.56, 0.7, 0.09, 0.76, 1.08, bg, { ...plain, emit: -glow, skip: '' }); blade = true; }
  b.pop(); text(g.text, g.w, g.lh, fg, f[0], y0 + g.y, f[1], r.h, !glow);
  if (blade) for (const e of [-1, 1]) { const q = spot(r, g.u + x + e * 0.055, D + 0.7), w = Math.min(0.98, 0.32 * (g.word.length * 0.62 + 0.2)); text(g.word, w, w / (g.word.length * 0.62 + 0.2), fg, q[0], y0 + 2.94, q[1], r.h + e * Math.PI / 2, !glow); }
  const q = spot(r, g.u, D + 1.4); light.push({ x: q[0], z: q[1], h: 2.7, pow: 0.95 });
}
/** Решітка навколо стовбура: лежить по землі, тож кожен кут бере свою висоту */
export function grate(b, t, ground, low) {
  const c = Math.cos(t.h), s = Math.sin(t.h), y0 = ground(t.x, t.z), G = 0.66, P = (u, v, dy) => [u, ground(t.x + c * u + s * v, t.z - s * u + c * v) - y0 + dy, v], flat = (u0, v0, u1, v1, dy, col, o) => b.quad(P(u0, v1, dy), P(u1, v1, dy), P(u1, v0, dy), P(u0, v0, dy), col, o);
  flat(-G, -G, G, G, 0.018, '#33291f', { rough: 0.95 }); if (low) return; for (const e of [-1, 1]) { flat(-G - 0.06, e * G - 0.06, G + 0.06, e * G + 0.06, 0.03, '#5a5f62', iron); flat(e * G - 0.06, -G, e * G + 0.06, G, 0.03, '#5a5f62', iron); } for (const u of [-0.48, -0.33, 0.33, 0.48]) flat(u - 0.045, -G, u + 0.045, G, 0.026, '#494e51', iron); for (const v of [-0.48, -0.33, 0.33, 0.48]) flat(-0.28, v - 0.045, 0.28, v + 0.045, 0.026, '#494e51', iron);
}
export const bin = (b, low) => b.lathe(0, -0.05, 0, [[0.17, 0], [0.24, 0.74], [0.2, 0.74], [0, 0.5]], low ? 6 : 8, '#3b4144', iron);
/** Афішна тумба: шестигранник із трьома афішами по колу двічі, дашок і кулька */
export function column(t, n, { props, low, text, ground, colliders }) {
  const y = ground(t.x, t.z), b = props.at(t.x, t.z), R = 0.76, a0 = t.h, ap = R * Math.cos(Math.PI / 6); b.push(t.x, y, t.z, a0); const hex = (r0, r1, y0, y1, col, o) => b.lathe(0, 0, 0, [[r0, y0], [r1, y1]], 6, col, o);
  hex(0.86, 0.86, -0.2, 0.32, '#8f8b82', conc); b.lathe(0, 0, 0, [[0.86, 0.32], [R, 0.4]], 6, '#8f8b82', conc); hex(R, R, 0.4, 2.75, '#2c4a3e', plain); b.lathe(0, 0, 0, [[R, 2.75], [0.95, 2.86], [0.95, 2.98], [0.5, 3.24], [0.12, 3.5], [0.12, 3.6], [0, 3.72]], 6, '#24332d', { rough: 0.5, metal: 0.2 });
  for (let i = 0; i < 6; i++) { const [bg, fg, head, rows, foot, art] = POSTERS[(n * 2 + i) % POSTERS.length], a = (i + 0.5) * Math.PI / 3 + Math.PI / 2, W = 0.66; b.push(Math.sin(a) * (ap + 0.012), 0, Math.cos(a) * (ap + 0.012), a); b.quad([-W / 2, 0.72, 0], [W / 2, 0.72, 0], [W / 2, 2.42, 0], [-W / 2, 2.42, 0], bg, { rough: 0.6, emit: -0.12 }); b.quad([-W / 2, 1.98, 0.004], [W / 2, 1.98, 0.004], [W / 2, 2.0, 0.004], [-W / 2, 2.0, 0.004], fg, plain); if (!low) for (const [x, v, w, h, col] of art) b.quad([x - w / 2, 1.13 + v - h / 2, 0.006], [x + w / 2, 1.13 + v - h / 2, 0.006], [x + w / 2, 1.13 + v + h / 2, 0.006], [x - w / 2, 1.13 + v + h / 2, 0.006], col, { rough: 0.6 }); b.pop();
    if (low && i % 2) continue; const A = a0 + a, px = t.x + Math.sin(A) * (ap + 0.03), pz = t.z + Math.cos(A) * (ap + 0.03); for (const [q, h, v] of [[head, 0.125, 2.2], [rows[0], 0.14, 1.83], [rows[1], 0.14, 1.64], [foot, 0.075, 0.82]]) { const w = Math.min(0.58, h * (q.length * 0.62 + 0.15)); text(q, w, w / (q.length * 0.62 + 0.15), fg, px, y + v, pz, A); } }
  b.pop(); colliders.add(t.x, t.z, 0.8, 0.8, t.h, 'barrier');
}

/** Смуга дрібних речей однією сіткою. items – { x, z, s, draw(b) }: лягають у сітку по черзі вздовж вулиці, тож речі біля гравця – суцільний проміжок індексів, і малюємо лише його. far – м навколо гравця в кадрі, dark – у карті тіней; on() – чи малювати взагалі */
export function strip(items, { name, far, dark, on = () => true }) {
  const b = new Builder(), bits = []; for (const t of [...items].sort((p, q) => p.s - q.s)) { const from = b.idx.length; b.push(t.x, t.y, t.z, t.a); t.draw(b); b.pop(); bits.push([t.x, t.z, from, b.idx.length]); }
  if (b.empty) return null; const g = b.geometry(), range = R => { let a = -1, e = 0; if (on()) for (const [x, z, i, j] of bits) if (Math.hypot(x - U.uFocus.value.x, z - U.uFocus.value.z) < R) { if (a < 0) a = i; e = j; } g.setDrawRange(Math.max(0, a), a < 0 ? 0 : e - a); };
  return { g, range, mesh(material) { const m = new THREE.Mesh(g, material); m.name = name; m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.onBeforeRender = () => range(far); m.onBeforeShadow = () => range(dark); return m; } };
}

/** Оживити вулицю. taken і garden – спільні списки settlement.js. Написи додає до ctx.centre.plates, світло вітрин на тротуарі – у ctx.centre.light, сітки дрібних речей – функції (material) → Mesh у ctx.centre.meshes */
export function buildStreetLife(ctx, { taken = [], garden = [] } = {}) {
  const { centre, roads, terrain, land, props, colliders, wires, signs, pools, low } = ctx; if (!centre) return null;
  const marks = []; for (let i = 0; i + 11 < (signs?.p?.length ?? 0); i += 12) marks.push([(signs.p[i] + signs.p[i + 6]) / 2, (signs.p[i + 2] + signs.p[i + 8]) / 2, signs.n[i], signs.n[i + 2]]);
  const [S0] = rangeOf(roads), L = planLife({ roads, land, plan: centre.plan, pools, garden, marks, plates: centre.plates, low }), ground = (x, z) => terrain.heightAt(x, z), text = (t, w, h, color, x, y, z, a, lit = false) => centre.plates.push({ l: { text: t, x: 0, y: 0, z: 0, w, h, color }, x, y, z, h: a + Math.PI, lit }); centre.light = []; const small = [], summer = [], put = (list, t, a, draw) => { const y = ground(t.x, t.z); if (low && list === small) { const b = props.at(t.x, t.z); b.push(t.x, y, t.z, a); draw(b); b.pop(); } else list.push({ x: t.x, y, z: t.z, s: roads.wrapD(roads.nearestRing(t.x, t.z).s, S0), a, draw }); };      // на low дрібного мало: воно йде у спільні сітки, щоб не було зайвого виклику

  for (const g of L.signs) {
    const y0 = centre.floor.get(g.house); if (y0 !== undefined) shopSign(g, y0, { props, low, text, light: centre.light });
  }

  for (const t of L.trees) {
    garden.push([t.x, t.z, t.sp, t.sc, ROAD]); taken.push({ x: t.x, z: t.z, r: 2 }); put(small, t, t.h, b => grate(b, t, ground, low));
  }
  for (const t of L.benches) put(small, t, t.h + (t.side * (t.flip ? -1 : 1) > 0 ? 1 : -1) * Math.PI / 2, b => bench(b, low));
  for (const t of L.bins) put(small, t, 0, b => bin(b, low));
  for (const t of L.racks) put(small, t, t.h + Math.PI / 2, b => { for (let i = 0; i <= t.n; i++) { const z = (i - t.n / 2) * 0.72; b.rod([-0.36, -0.1, z], [-0.36, 0.78, z], 0.024, 5, GALV, zinc).rod([0.36, -0.1, z], [0.36, 0.78, z], 0.024, 5, GALV, zinc).rod([-0.38, 0.78, z], [0.38, 0.78, z], 0.024, 5, GALV, zinc); } });

  L.columns.forEach((t, n) => column(t, n, { props, low, text, ground, colliders }));

  // ── тролейбусні дроти ──
  for (const t of L.poles) { const y = ground(t.x, t.z); props.at(t.x, t.z).lathe(t.x, y - 0.4, t.z, [[0.15, 0], [0.15, 1.2], [0.105, 1.3], [0.075, t.H + 0.4], [0, t.H + 0.5]], low ? 5 : 7, GALV, zinc); colliders.add(t.x, t.z, 0.15, 0.15, 0, 'barrier'); }
  for (const { ends, mids } of L.spans) {
    const E = ends.map(e => { if (e.kind !== 'wall') return [e.x, e.y, e.z]; const r = e.house, wide = r.style === 2, g1 = r.style === 3 ? 4.4 : 4.1, fh = wide ? 3.3 : r.style === 3 ? 3.7 : 3.5, y = (centre.floor.get(r) ?? ground(e.x, e.z)) + g1 + fh + 0.25; props.at(e.x, e.z).push(e.x, y - 0.14, e.z, r.h).box(0, 0, 0.04, 0.28, 0.28, 0.1, IRON, { ...iron, skip: 'n' }).pop(); return [e.x + Math.sin(r.h) * 0.1, y, e.z + Math.cos(r.h) * 0.1]; });
    const P = [E[0], ...mids, E[1]]; for (let i = 0; i + 1 < P.length; i++) wires?.span(P[i], P[i + 1], 0, 1); if (!low) for (const m of mids) { wires?.span(m, [m[0], m[1] - 0.3, m[2]], 0, 1); props.at(m[0], m[2]).box(m[0], m[1] - 0.26, m[2], 0.07, 0.14, 0.07, '#6b3a2a', { rough: 0.4, skip: 'tb' }); }
  }
  for (const p of L.lines) for (let i = 0; i + 1 < p.length; i++) { const d = Math.hypot(p[i + 1][0] - p[i][0], p[i + 1][2] - p[i][2]); wires?.span(p[i], p[i + 1], Math.min(0.14, d * 0.0035), d > 20 && !low ? 4 : 1); }

  // ── літнє: столики й велосипеди; поки лежить сніг, їх немає ──
  for (const t of L.tables) put(summer, t, t.h, b => table(b, t, low));
  L.racks.forEach((t, k) => put(summer, t, t.h + Math.PI / 2, b => { for (let i = 0; i < t.n; i++) { if (hash2(k, i, 91) < 0.18) continue; b.push(0.08 * (i % 2 ? 1 : -1), 0, (i - t.n / 2 + 0.36) * 0.72, i % 2 ? Math.PI : 0); bike(b, ['#b8392e', '#2f6596', '#3f6b55', '#d9a441', '#e8e4da'][(k * 3 + i) % 5]); b.pop(); } }));
  centre.strips = [strip(small, { name: 'street', far: 250, dark: 90 }), strip(summer, { name: 'summer', far: low ? 220 : 340, dark: 90, on: () => U.uSnow.value < 0.01 })].filter(Boolean);
  centre.meshes = centre.strips.map(q => material => { const m = q.mesh(material); props.list.push(m); return m; });      // props.list: разом із рештою вимикаються, коли вулиця далі за видимість
  return ctx.life = L;
}
