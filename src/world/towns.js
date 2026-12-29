// Прикмети містечок: те, за чим упізнаєш місце з кабіни. Що й де стоїть, каже поле marks села в regions/*.js, джерело до кожної прикмети – docs/review/world_towns.md.
// Прикмета стає на місце однакових садиб: займає taken раніше за них. Уся геометрія йде в спільні сітки props, тож нових викликів малювання немає.
//
// Рядок marks: { kind, near: [x, z] біля осі, lat: від осі до середини споруди, м (плюс – праворуч за курсом осі) } або { kind, at: [x, z], face: [x, z] } далі від дороги.
import { SPECIES } from './plants.js';
import { gable, onRoad, wall, walls } from './settlement.js';
import { T } from './surfaces.js';

const conc = { tex: T.concrete, rough: 0.95, scale: 3 }, wood = { tex: T.wood, rough: 0.85, scale: 1.2 }, brick = { tex: T.brick, rough: 0.93, scale: 2 }, plaster = { tex: T.plaster, rough: 0.92, scale: 3 }, seam = { tex: T.seam, rough: 0.6, scale: 2.2 }, dark = { rough: 0.12, skip: '' };
const GLASS = { tex: T.glassgrid, rough: 0.35 };

/** Вікно на стіні z: світла лиштва й скло у дві шибки; x – середина, y – низ */
function windowAt(b, x, y, z, w, h, trim, n = 0.5, m = 0.5) { if (trim) wall(b, [x - w / 2 - 0.22, z + 0.03], [x + w / 2 + 0.22, z + 0.03], y - 0.22, y + h + 0.3, trim, { rough: 0.9 }); wall(b, [x - w / 2, z + 0.06], [x + w / 2, z + 0.06], y, y + h, '#ffffff', GLASS, n, m); }
/** Вальмовий дах над w × d: чотири схили, коник уздовж x */
function hip(b, w, d, y, h, ov, col) { const x = w / 2 + ov, z = d / 2 + ov, r = Math.max(0.2, x - z); for (const s of [1, -1]) { b.quad([-x * s, y, z * s], [x * s, y, z * s], [r * s, y + h, 0], [-r * s, y + h, 0], col, seam); b.tri([x * s, y, z * s], [x * s, y, -z * s], [r * s, y + h, 0], col, seam); } }
/** Плаский багатокутник, обернений до +z: віяло від першої точки */
const fan = (b, pts, z, col, o) => { for (let i = 1; i + 1 < pts.length; i++) b.tri([...pts[0], z], [...pts[i], z], [...pts[i + 1], z], col, o); };

/** Цегляна водонапірна вежа: стовбур, ширший бак із двома світлими поясами, вузькі вікна, блакитні двері */
function tower(b, deep) {
  const RED = '#c67f63', LIGHT = '#c3bfb4';
  const N = 16; b.lathe(0, -deep, 0, [[4.35, 0], [4.35, deep + 2.6], [4.12, deep + 2.7], [4.12, deep + 13.1]], N, RED, brick).lathe(0, 13.1, 0, [[4.12, 0], [4.9, 0.85], [4.9, 1.35]], N, LIGHT, conc).lathe(0, 14.45, 0, [[4.84, 0], [4.84, 3.3]], N, RED, brick).lathe(0, 17.75, 0, [[4.9, 0], [4.9, 0.32]], N, LIGHT, conc).lathe(0, 18.07, 0, [[4.84, 0], [4.84, 4.3], [5.1, 4.6]], N, RED, brick).lathe(0, 22.6, 0, [[4.9, 0], [5.45, 0.2], [5.45, 0.4], [0, 1.5]], N, '#5f5a54', { rough: 0.8 });
  const pane = (y, z, w, h) => { wall(b, [-w / 2 - 0.2, z], [w / 2 + 0.2, z], y - 0.15, y + h + 0.15, '#a8a296', conc); wall(b, [-w / 2, z + 0.04], [w / 2, z + 0.04], y, y + h, '#2b2d2c', dark); };
  for (let i = 0; i < 4; i++) { b.push(0, 0, 0, i * Math.PI / 2); pane(6.6, 4.18, 0.85, 3.1); pane(11, 4.18, 0.85, 1.5); pane(20.9, 4.9, 0.8, 0.8); b.pop(); }
  b.box(0, 0, 4.3, 1.9, 2.5, 0.2, '#a8a296', conc).box(0, 0, 4.42, 1.4, 2.2, 0.06, '#3f86b5', { ...wood, skip: 'bn' });
}

/** Земська управа початку XX ст.: червоні крила, жовті гранчасті еркери під лускатими куполами, фронтон між двома пілонами. Без напису */
function uprava(b, deep) {
  const RED = '#a93a2e', CREAM = '#ead9a4', WHITE = '#f2eee2', GREY = '#8f897d', W = 42, D = 13, z = D / 2, H = 9.6;
  b.box(0, -deep, 0, W + 0.3, deep + 1.3, D + 0.3, GREY, conc); walls(b, -W / 2, -z, W / 2, z, 1.3, H, RED, plaster, 3, 3);
  for (const [y, h, e, c] of [[5.2, 0.36, 0.24, WHITE], [H - 0.5, 0.5, 0.3, CREAM], [H, 0.35, 0.8, WHITE]]) b.box(0, y, 0, W + e, h, D + e, c, { ...plaster, skip: '' }); hip(b, W, D, H + 0.35, 1.7, 0.2, '#7f8a86');
  // крила: по три вікна на поверсі, вгорі – стовпчики огорожі даху
  for (const s of [1, -1]) { for (let i = 0; i < 3; i++) { const x = s * (13.7 + i * 2.75); windowAt(b, x, 2.1, z, 1.45, 2.3, WHITE); windowAt(b, x, 6.2, z, 1.45, 2.2, WHITE); b.box(x + s * 1.35, H + 0.35, z + 0.1, 0.5, 0.9, 0.5, CREAM, plaster); } b.push(s * W / 2, 0, 0, s * Math.PI / 2); for (const x of [-3.6, 0, 3.6]) { windowAt(b, x, 2.1, 0, 1.4, 2.3, WHITE); windowAt(b, x, 6.2, 0, 1.4, 2.2, WHITE); } b.pop(); }
  // еркери
  for (const s of [1, -1]) {
    b.push(s * 9.6, 0, z + 0.2, Math.PI / 8); b.lathe(0, 0, 0, [[2.95, 0], [2.95, 1.3]], 8, GREY, conc).lathe(0, 1.3, 0, [[2.8, 0], [2.8, 3.7]], 8, CREAM, plaster).lathe(0, 5, 0, [[2.98, 0], [2.98, 0.9]], 8, RED, plaster).lathe(0, 5.9, 0, [[2.8, 0], [2.8, 4.9]], 8, CREAM, plaster).lathe(0, 10.8, 0, [[2.8, 0], [3.25, 0.3], [3.25, 0.65], [2.5, 0.7]], 8, WHITE, plaster).lathe(0, 11.5, 0, [[2.5, 0], [2.35, 1], [1.75, 1.95], [0.8, 2.6], [0, 3.3]], 8, '#c2c8c9', { tex: T.slate, rough: 0.6, scale: 1 }); b.pop();
    for (const a of [0, 1, -1]) { b.push(s * 9.6, 0, z + 0.2, a * Math.PI / 4); windowAt(b, 0, 2.1, 2.6, 1.05, 2.3, WHITE); windowAt(b, 0, 6.3, 2.6, 1.05, 2.4, WHITE); b.pop(); }
  }
  // середина: фронтон, пілони, високе вікно в чотири частини, двері зі сходами
  const f = z + 1.1; b.box(0, -deep, z + 0.4, 13.2, deep + 10, 1.4, RED, { ...plaster, skip: 'bn' }); fan(b, [[-6.6, 10], [6.6, 10], [5.2, 11.6], [3.6, 12.4], [2.9, 14.2], [0, 15.9], [-2.9, 14.2], [-3.6, 12.4], [-5.2, 11.6]], f, RED, plaster);
  fan(b, [[6.6, 10], [-6.6, 10], [-5.2, 11.6], [-3.6, 12.4], [-2.9, 14.2], [0, 15.9], [2.9, 14.2], [3.6, 12.4], [5.2, 11.6]].map(([x, y]) => [x, y]), z - 0.3, '#8b3a30', plaster);
  for (const s of [1, -1]) { b.beam([s * 6.7, 10, f - 0.5], [s * 4.2, 12.3, f - 0.5], 1.5, 0.35, CREAM, plaster).beam([s * 3.2, 14.1, f - 0.5], [0, 16.1, f - 0.5], 1.5, 0.35, CREAM, plaster); b.box(s * 3.9, 0, f + 0.05, 1.3, 14.4, 1.2, CREAM, plaster).lathe(s * 3.9, 14.4, f + 0.05, [[0.72, 0], [0.72, 0.9], [0, 1.3]], 8, GREY, conc); }
  b.box(0, 15.7, f - 0.5, 1.5, 0.7, 1.3, CREAM, plaster).lathe(0, 16.4, f - 0.5, [[0.95, 0], [0, 1.5]], 4, CREAM, plaster);
  b.box(0, 5.6, f, 6.4, 4.6, 0.12, CREAM, { ...plaster, skip: 'bn' }); for (const x of [-2.1, -0.7, 0.7, 2.1]) windowAt(b, x, 6, f + 0.12, 0.95, 3.2, null, 0.25, 0.75); for (const x of [-1.4, 0, 1.4]) b.box(x, 5.9, f + 0.2, 0.3, 3.5, 0.2, WHITE, { ...plaster, skip: 'bn' });
  b.box(0, 12, f, 1.9, 2, 0.1, WHITE, { ...plaster, skip: 'bn' }).box(0, 12.1, f + 0.08, 1.1, 1.5, 0.06, '#23282b', dark); for (const s of [1, -1]) for (const [x, y, r] of [[1.75, 12.5, 0.5], [2.15, 11.6, 0.55], [1.2, 11.2, 0.45]]) fan(b, [[s * x - r, y], [s * x, y - r], [s * x + r, y], [s * x, y + r]], f + 0.05, WHITE, { rough: 0.9 });      // ліпні гілки обабіч слухового вікна
  b.box(0, 0.9, f, 5.6, 4.5, 0.16, GREY, { ...conc, skip: 'bn' }).box(0, 1.1, f + 0.12, 3.7, 3.6, 0.1, '#5d3420', wood).box(0, 3.4, f + 0.2, 3.3, 1, 0.04, '#23282b', dark); for (let i = 0; i < 5; i++) b.box(0, -deep, f + 1.5 - i * 0.3, 4.6, deep + 0.22 * (i + 1), 1.6, '#a9a498', { ...conc, skip: 'bn' }); for (const s of [1, -1]) b.box(s * 2.7, -deep, f + 1.4, 0.8, deep + 1.7, 2, GREY, conc);
}

/** Одноповерхова цегляна крамниця початку XX ст.: лиштви, карниз зубцями, аттик із півколом, світлий дах */
function oldShop(b, deep, w, d, { body, trim, plinth, roof, tex = brick }) {
  const z = d / 2, H = 4.7, flat = tex === brick ? brick : { rough: 0.92 }; b.box(0, -deep, 0, w + 0.2, deep + 0.9, d + 0.2, plinth, conc); walls(b, -w / 2, -z, w / 2, z, 0.9, H, body, tex, tex === brick ? 2 : 3, tex === brick ? 2 : 3); b.box(0, H - 0.7, 0, w + 0.18, 0.18, d + 0.18, trim, { ...tex, skip: '' }).box(0, H, 0, w + 0.5, 0.34, d + 0.5, trim, { ...tex, skip: '' }); hip(b, w, d, H + 0.34, 1.5, 0.15, roof);
  const n = Math.max(4, Math.round(w / 2.9)), door = n >> 1, X = i => (i + 0.5) / n * (w - 1.4) - (w - 1.4) / 2; for (let i = 0; i < n; i++) { if (i === door) continue; windowAt(b, X(i), 1.55, z, 1.25, 2, null); b.box(X(i), 3.62, z + 0.06, 1.75, 0.26, 0.14, trim, { ...tex, skip: 'n' }).box(X(i), 1.33, z + 0.06, 1.6, 0.16, 0.16, trim, { ...conc, skip: 'n' }); }
  for (let i = 0; i <= n; i += i < n / 2 ? door : n - door) b.box(-w / 2 + 0.35 + i / n * (w - 0.7), 0.9, z + 0.06, 0.55, H - 0.9, 0.12, trim, { ...tex, skip: 'bn' });
  const dx = X(door); b.box(dx, 0.35, z + 0.05, 1.35, 2.85, 0.1, '#5b3a26', wood).box(dx, 0, z + 0.7, 2.2, 0.32, 1.3, '#a5a29a', conc).box(dx, 3.3, z + 0.75, 2.8, 0.1, 1.5, '#4d5558', { ...seam, skip: '' });
  b.box(dx, H + 0.3, z - 0.1, 5, 0.7, 0.35, body, flat); fan(b, [[dx + 1.7, H + 1], [dx + 1.5, H + 1.75], [dx + 0.85, H + 2.3], [dx, H + 2.5], [dx - 0.85, H + 2.3], [dx - 1.5, H + 1.75], [dx - 1.7, H + 1]], z + 0.08, body, flat); fan(b, [[dx - 1.7, H + 1], [dx - 1.5, H + 1.75], [dx - 0.85, H + 2.3], [dx, H + 2.5], [dx + 0.85, H + 2.3], [dx + 1.5, H + 1.75], [dx + 1.7, H + 1]], z - 0.28, body, flat);
  for (const e of [-1, 1]) b.box(e * (w / 2 - 0.4), H + 0.3, z - 0.3, 0.8, 1.15, 0.8, trim, tex).box(e * (w / 2 - 0.4), H + 1.45, z - 0.3, 1, 0.14, 1, '#d8d6cf', { ...conc, skip: '' }); return dx;
}

/** Торговий ряд старої базарної площі: довгий низький дім під спільним піддашшям на стовпах */
function tradeRow(b, deep, w, d) {
  const z = d / 2, H = 3.7, V = 2.7, TIN = '#9aa49e'; b.box(0, -deep, 0, w + 0.2, deep + 0.5, d + 0.2, '#8f8a80', conc); walls(b, -w / 2, -z, w / 2, z, 0.5, H, '#f1ece0', plaster, 3, 3); hip(b, w, d, H, 2.5, 0.35, TIN); for (const x of [-w * 0.28, w * 0.05, w * 0.33]) b.box(x, H + 1.2, -0.9, 0.7, 2.2, 0.7, '#c58f78', brick);
  b.quad([-w / 2 - 0.2, 2.95, z + V], [w / 2 + 0.2, 2.95, z + V], [w / 2 + 0.2, H + 0.15, z], [-w / 2 - 0.2, H + 0.15, z], TIN, seam); b.quad([-w / 2 - 0.2, H + 0.08, z], [w / 2 + 0.2, H + 0.08, z], [w / 2 + 0.2, 2.88, z + V], [-w / 2 - 0.2, 2.88, z + V], '#b89a72', wood); b.box(0, -deep, z + V / 2, w, deep + 0.32, V, '#b0aca2', { ...conc, skip: 'bn' });
  const n = 5, L = w / n, DOOR = ['#3f6f8f', '#7a4a30', '#4d7a55', '#8a3f35', '#3f6f8f']; for (let i = 0; i <= n * 2; i++) b.box(-w / 2 + 0.15 + i * (w - 0.3) / (n * 2), 0.3, z + V - 0.2, 0.2, 2.6, 0.2, '#6b4a30', wood); b.box(0, 2.72, z + V - 0.2, w, 0.2, 0.22, '#6b4a30', { ...wood, skip: '' });
  for (let i = 0; i < n; i++) { const x = -w / 2 + (i + 0.5) * L; b.box(x - 1.5, 0.5, z + 0.04, 1.3, 2.3, 0.1, DOOR[i], wood); windowAt(b, x + 1.1, 1.2, z, 1.8, 1.5, '#ffffff', 0.75, 0.5); for (const e of [-1, 1]) b.box(x + 1.1 + e * 1.4, 1.1, z + 0.05, 0.5, 1.7, 0.06, DOOR[i], { ...wood, skip: 'bn' }); }
}

/** Кам'яниця базарної площі: високий поверх на підвальному, парапет зі стовпчиками */
function stoneHouse(b, deep, w, d) {
  const z = d / 2, H = 6.7, C = '#efe3c2', W = '#fbf8f0'; b.box(0, -deep, 0, w + 0.2, deep + 1.9, d + 0.2, '#d9d0b8', plaster); walls(b, -w / 2, -z, w / 2, z, 1.9, H, C, plaster, 3, 3); b.box(0, 1.9, 0, w + 0.4, 0.22, d + 0.4, W, { ...plaster, skip: '' }).box(0, H, 0, w + 0.9, 0.4, d + 0.9, W, { ...plaster, skip: '' }); hip(b, w - 1, d - 1, H + 0.4, 1.6, 0, '#77847c');
  b.box(0, 1.9, z + 0.06, 1.5, 3, 0.12, '#5d3a24', wood).box(0, 4.9, z + 0.1, 2.1, 0.3, 0.3, W, { ...plaster, skip: 'n' }); for (let i = 0; i < 5; i++) b.box(0, -deep, z + 1.55 - i * 0.32, 2.6, deep + 0.38 * (i + 1), 1.3 - i * 0.02, '#b0aa9c', { ...conc, skip: 'bn' });
  for (let i = 0; i < 7; i++) { if (i === 3) continue; const x = (i - 3) * (w - 2) / 7; windowAt(b, x, 2.8, z, 1.15, 2.5, W); wall(b, [x - 0.5, z + 0.14], [x + 0.5, z + 0.14], 0.55, 1.3, '#ffffff', GLASS, 0.5, 0.25); } b.push(w / 2, 0, 0, Math.PI / 2); for (const x of [-3, 0, 3]) windowAt(b, x, 2.8, 0, 1.15, 2.5, W); b.pop(); b.push(-w / 2, 0, 0, -Math.PI / 2); for (const x of [-3, 0, 3]) windowAt(b, x, 2.8, 0, 1.15, 2.5, W); b.pop();
  b.box(0, H + 0.4, z + 0.15, w + 0.3, 0.75, 0.3, C, plaster); for (let i = 0; i <= 6; i++) { const x = (i / 6 - 0.5) * w; b.box(x, H + 0.4, z + 0.15, 0.7, 1.35, 0.6, W, plaster); if (i % 2 === 0) b.lathe(x, H + 1.75, z + 0.15, [[0.12, 0], [0.32, 0.28], [0.26, 0.55], [0, 0.7]], 8, W, plaster); }
}

const CLAY = ['#b9693f', '#c98a5a', '#5a463a', '#6f8a52', '#e6dcc4', '#a4532f'];
/** Глечик, макітра чи миска: профіль у частках висоти */
const POTS = [[[0.2, 0], [0.4, 0.38], [0.17, 0.74], [0.24, 1]], [[0.2, 0], [0.46, 0.55], [0.42, 0.7]], [[0.24, 0], [0.33, 0.3], [0.29, 0.8], [0.35, 0.86]]];
/** Ятка на базарі 3,4 × 2,2 м: смугасте полотно, прилавок і крам – глечики, свищики або сливи */
export function stall(b, deep, kind, tint, R) {
  for (const x of [-1.6, 1.6]) for (const [z, y] of [[-1, 2.75], [1, 2.3]]) b.box(x, -deep, z, 0.09, deep + y, 0.09, '#77593c', wood); const n = 6; for (let i = 0; i < n; i++) { const x = -1.9 + i * 3.8 / n, x1 = x + 3.8 / n, c = i % 2 ? '#f3efe4' : tint; b.quad([x, 2.25, 1.4], [x1, 2.25, 1.4], [x1, 2.85, -1.2], [x, 2.85, -1.2], c, { rough: 0.9 }); b.quad([x, 2.84, -1.2], [x1, 2.84, -1.2], [x1, 2.24, 1.4], [x, 2.24, 1.4], c, { rough: 0.9 }); b.quad([x, 2, 1.4], [x1, 2, 1.4], [x1, 2.25, 1.4], [x, 2.25, 1.4], c, { rough: 0.9 }); }
  b.box(0, 0.75, 0.35, 3.2, 0.07, 1.2, '#a67c4e', { ...wood, skip: '' }).box(0, -deep, 0.93, 3.2, deep + 0.75, 0.05, tint, { rough: 0.9, skip: 'b' });
  if (kind === 'toys') for (let i = 0; i < 14; i++) { const x = -1.45 + i * 0.223, q = 0.72 - (i % 3) * 0.24, c = ['#d8452f', '#3f8a52', '#e0b23a', '#3d6fa8', '#f0e8d6'][(i * 3) % 5]; b.lathe(x, 0.82, q, [[0.05, 0], [0.1, 0.09], [0, 0.2]], 5, c, { rough: 0.4 }); b.lathe(x + 0.05, 0.96, q, [[0.05, 0], [0, 0.11]], 4, '#c94433', { rough: 0.4 }); }      // розписні глиняні півники
  else if (kind === 'pots') { for (let i = 0; i < 8; i++) { const p = POTS[(R() * 3) | 0], h = 0.3 + R() * 0.24; b.lathe(-1.35 + i * 0.385, 0.82, 0.62 - (i % 2) * 0.4, p.map(([r, y]) => [r * h * 1.15, y * h]), 7, CLAY[(R() * 6) | 0], { rough: 0.45 }); } for (const [x, z, h, c] of [[-1.5, 1.75, 0.75, 0], [-0.7, 1.85, 0.55, 2], [1.2, 1.8, 0.68, 1]]) b.lathe(x, -0.1, z, POTS[0].map(([r, y]) => [r * h * 1.1, y * h + (y && 0.1)]), 9, CLAY[c], { rough: 0.6 }); }      // великі глечики – на землі перед яткою
  else if (kind === 'plums') for (let i = 0; i < 5; i++) { const x = -1.28 + i * 0.64; b.push(x, 0.82, 0.45, 0); b.box(0, 0, 0, 0.56, 0.24, 0.8, '#b98f5c', wood); b.box(0, 0.2, 0, 0.48, 0.1, 0.72, ['#4a2c60', '#5b356f', '#3d2652', '#8c9c3a', '#4a2c60'][i], { rough: 0.5 }); b.pop(); }
}

/** Обійми ярусу: чотири похилі площини від квадрата w0 на висоті y до квадрата w1 вище на h */
const skirt = (b, w0, w1, y, h, col, o) => { const p = w0 / 2, q = w1 / 2; for (let i = 0; i < 4; i++) { b.push(0, 0, 0, i * Math.PI / 2); b.quad([-p, y, p], [p, y, p], [q, y + h, q], [-q, y + h, q], col, o); b.pop(); } };
/** Хрест на бані: стояк і дві перекладини */
const cross = (b, x, y, z, k, col) => { b.box(x, y, z, 0.12 * k, 1.9 * k, 0.12 * k, col, GOLD).box(x, y + 1.15 * k, z, 0.95 * k, 0.12 * k, 0.1 * k, col, GOLD).box(x, y + 0.6 * k, z, 0.55 * k, 0.1 * k, 0.1 * k, col, GOLD); };
const GOLD = { rough: 0.25, metal: 1, skip: '' };

/** Дерев'яна дзвіниця: три яруси білої шалівки з блакитними кутами, темна баня. Висота – на око, у текстах гри її не вказуємо */
function bell(b, deep) {
  const WHITE = '#eceff1', BLUE = '#6a93bd', ROOF = '#625e5c', plank = { tex: T.ribbed, rough: 0.8, scale: 2.4 }, tin = { ...seam, rough: 0.5 };
  b.box(0, -deep, 0, 9.4, deep + 0.6, 9.4, '#a29c92', conc);
  for (const [w, y, h] of [[8.8, 0.6, 7.6], [6, 9.5, 4.9], [4.7, 15.4, 4.3]]) { const q = w / 2; walls(b, -q, -q, q, q, y, y + h, WHITE, plank, 3, 3); for (const i of [0, 1, 2, 3]) { b.push(0, 0, 0, i * Math.PI / 2); b.box(q - 0.12, y, q - 0.12, 0.42, h, 0.42, BLUE, { rough: 0.8, skip: 'tbnw' }).box(0, y + h - 0.35, q + 0.04, w + 0.3, 0.35, 0.2, BLUE, { rough: 0.8, skip: 'bn' }); if (y > 5) windowAt(b, 0, y + 1, q, w * 0.24, h * 0.52, BLUE, 0.5, 0.75); b.pop(); } }
  skirt(b, 10, 5.9, 8.1, 1.5, ROOF, tin); skirt(b, 7, 4.6, 14.3, 1.2, ROOF, tin); b.lathe(0, 19.6, 0, [[3, 0], [2.95, 0.35], [2.5, 1.5], [1.4, 2.4], [0.35, 2.9], [0.3, 3.7], [0, 3.9]], 12, ROOF, tin); cross(b, 0, 23.3, 0, 1.1, '#e0b13c');
  b.box(0, 0.6, 4.45, 2.6, 3.9, 0.14, BLUE, { rough: 0.8, skip: 'bn' }).box(0, 0.6, 4.55, 1.9, 3.3, 0.1, '#7a3b2a', { ...wood, skip: 'bn' }); for (let i = 0; i < 3; i++) b.box(0, -deep, 5.4 - i * 0.35, 3.6, deep + 0.2 * (i + 1), 1.4, '#b0aa9c', { ...conc, skip: 'bn' });
}

/** П'ятибанний храм: білі стіни, блакитні бані й дахи, півкруглі щипці з чотирьох боків */
function church5(b, deep) {
  const W = '#f4f7f8', B = '#3f8fd2', pl = { tex: T.plaster, rough: 0.88, scale: 4 }, bl = { tex: T.seam, rough: 0.45, scale: 2 }, q = 6.6, H = 9.4, N = 7;
  b.box(0, -deep, 0, 20.4, deep + 0.9, 20.4, '#a5a39c', conc); walls(b, -9.6, -9.6, 9.6, 9.6, 0.9, 7.6, W, pl, 3, 3); skirt(b, 20, 11, 7.6, 2.2, B, bl);
  for (let i = 0; i < 4; i++) { b.push(0, 0, 0, i * Math.PI / 2); const arc = Array.from({ length: N + 1 }, (_, k) => [4.4 * Math.cos(Math.PI * k / N), H + 4.4 * Math.sin(Math.PI * k / N)]);
    b.box(0, 0.9, 5.2, 8.8, H - 0.9, 9.6, W, { ...pl, skip: 'bnt' }); fan(b, arc, 10, W, pl); for (let k = 0; k < N; k++) b.quad([...arc[k], 10.2], [...arc[k], 3.2], [...arc[k + 1], 3.2], [...arc[k + 1], 10.2], B, bl);
    windowAt(b, 0, 7.6, 10, 1.3, 3.4, '#c4dcef', 0.25, 0.75); for (const e of [-1, 1]) { windowAt(b, e * 2.9, 2.4, 10, 0.95, 3.4, '#c4dcef', 0.25, 0.75); windowAt(b, e * 7.2, 2.4, 9.6, 0.95, 3.2, '#c4dcef', 0.25, 0.75); } b.pop(); }
  const dome = (x, z, y, r, h) => { const n = r > 2 ? 12 : 8; b.lathe(x, y, z, [[r, 0], [r, h], [r * 1.12, h + 0.15]], n, W, pl).lathe(x, y + h + 0.15, z, [[r * 1.12, 0], [r * 1.3, r * 0.55], [r * 1.12, r * 1.15], [r * 0.45, r * 1.75], [r * 0.2, r * 2.1]], n, B, bl); return y + h + 0.15 + r * 2.1; };
  b.lathe(0, 9.6, 0, [[5.2, 0], [3.5, 3.2]], 8, B, bl); let y = dome(0, 0, 12.4, 3, 3.6); y = dome(0, 0, y - 0.2, 0.95, 1.5); cross(b, 0, y - 0.1, 0, 1.2, '#e0b13c'); for (const x of [-1, 1]) for (const z of [-1, 1]) cross(b, x * q, dome(x * q, z * q, 8.4, 1.25, 2.6) - 0.1, z * q, 0.85, '#e0b13c');
  b.box(0, 0.9, 10.6, 4.4, 4, 1.4, W, { ...pl, skip: 'bn' }); b.quad([-2.6, 4.7, 11.6], [2.6, 4.7, 11.6], [0.01, 6.4, 10], [-0.01, 6.4, 10], B, bl); b.box(0, 0.9, 11.32, 1.9, 3, 0.08, '#3d5e86', wood); for (let i = 0; i < 4; i++) b.box(0, -deep, 12.6 - i * 0.35, 4.6, deep + 0.22 * (i + 1), 1.6, '#b5b1a7', { ...conc, skip: 'bn' });
}

/** Автостанція: довга блакитна зала під зеленим дахом і вищий кубик над входом із навісом */
function station(b, deep) {
  const C = '#8fc4dd', G = '#3f8a55', z = 4.2; b.box(0, -deep, 0, 30.3, deep + 0.35, 8.7, '#8f8a82', conc); walls(b, -15, -z, 15, z, 0.35, 3.7, C, plaster, 3, 3); gable(b, 30, 8.4, 3.7, 1.9, 0.5, G, { tex: T.ribbed, scale: 2, rough: 0.8 }, C, plaster);
  b.box(3.5, 0.35, 2.6, 9, 6, 7.4, C, plaster).box(3.5, 6.35, 2.6, 9.4, 0.3, 7.8, '#e9eef0', { ...conc, skip: '' }); b.box(3.5, 0.35, 6.32, 6.4, 2.9, 0.08, '#d9e4e8', { rough: 0.7, skip: 'bn' }); wall(b, [0.8, 6.38], [6.2, 6.38], 0.55, 3, '#ffffff', GLASS, 2, 1);
  b.box(3.5, 3.45, 7.9, 9.6, 0.22, 3.4, '#e9eef0', { ...conc, skip: '' }); for (const x of [-0.8, 7.8]) b.box(x, -deep, 9.2, 0.3, deep + 3.45, 0.3, '#e9eef0', conc); for (const x of [-12.6, -9.4, -6.2, -3, 10.2, 13]) windowAt(b, x, 1.35, z, 1.9, 1.5, '#f4f6f6', 1, 0.5);
}

/** Стайня: довга низька, білені стіни, червоний дах, широка брама, на щипці – підкова */
function stable(b, deep) {
  const z = 4; b.box(0, -deep, 0, 24.2, deep + 0.4, 8.2, '#8f8a82', conc); walls(b, -12, -z, 12, z, 0.4, 3.2, '#f1ede2', plaster, 3, 3); gable(b, 24, 8, 3.2, 2.7, 0.5, '#a4473a', seam, '#8a5a3a', wood); for (let i = 0; i < 6; i++) { const x = -10 + i * 4; if (i === 3) continue; windowAt(b, x, 1.7, z, 1.1, 0.8, '#7a4a30', 0.5, 0.25); }
  b.box(2, 0.4, z + 0.05, 3, 2.7, 0.1, '#7a4a30', { ...wood, skip: 'bn' }); for (const e of [-1, 1]) b.beam([2 - 1.4 * e, 0.6, z + 0.13], [2 + 1.4 * e, 2.9, z + 0.13], 0.16, 0.05, '#f1ede2', { rough: 0.9 });
  const w = -0.2; b.push(w, 0, 0, 0); b.box(2.2, 4.15, z + 0.1, 3, 2, 0.4, '#f1ede2', { ...plaster, skip: 'n' }); for (let i = 0; i < 8; i++) { const A = k => { const a = -0.75 + k / 8 * (Math.PI + 1.5); return [2.2 + 0.62 * Math.cos(a), 5.12 + 0.72 * Math.sin(a), z + 0.34]; }; b.beam(A(i), A(i + 1), 0.24, 0.1, '#8d6b2f', { rough: 0.35, metal: 0.8 }); } b.pop();
}

/** Біла хата з півкруглим фронтоном: розпис лягає наліпками з атласу вивісок (place.sign) */
function khata(b, deep) {
  const W = '#f6f3ea', z = 4.4, w = 22; b.box(0, -deep, 0, w + 0.2, deep + 0.4, 9, '#8b8f94', conc); walls(b, -w / 2, -z, w / 2, z, 0.4, 3.7, W, plaster, 3, 3); hip(b, w, 8.8, 3.7, 2, 0.5, '#aab0b2'); b.box(0, 0.4, z + 0.3, 6.6, 3.6, 0.9, W, { ...plaster, skip: 'bnt' }); { const N = 8, E = (k, q) => [q * Math.cos(Math.PI * k / N), 3.95 + 2.35 * q / 3.6 * Math.sin(Math.PI * k / N)]; fan(b, Array.from({ length: N + 1 }, (_, k) => E(k, 3.85)), z + 0.75, W, plaster);
    for (let k = 0; k < N; k++) { const p = E(k, 3.85), q = E(k + 1, 3.85), u = E(k, 3.55), v = E(k + 1, 3.55); b.quad([...p, z + 0.95], [...p, z - 1.6], [...q, z - 1.6], [...q, z + 0.95], '#aab0b2', seam); b.quad([...u, z + 0.95], [...p, z + 0.95], [...q, z + 0.95], [...v, z + 0.95], '#5f93bd', { rough: 0.8 }); } }
  for (const x of [-9, -5.4, 5.4, 9]) windowAt(b, x, 1.35, z, 1.45, 1.65, '#3f79a8', 0.5, 0.5); for (const e of [1, -1]) { b.push(0, 0, 0, e * Math.PI / 2); for (const x of [-2, 2]) windowAt(b, x, 1.35, w / 2, 1.45, 1.65, '#3f79a8', 0.5, 0.5); b.pop(); } b.box(0, -deep, z + 1.2, 3.2, deep + 0.3, 1.5, '#b5b1a7', { ...conc, skip: 'bn' });
}

const SHOPS = { bank: { body: '#c4785c', trim: '#b0674d', plinth: '#46705a', roof: '#c9cdcc' }, ochre: { body: '#e3c489', trim: '#f4eedd', plinth: '#8f897d', roof: '#7a4a3c', tex: plaster }, dark: { body: '#b87258', trim: '#d9c9b4', plinth: '#8f897d', roof: '#8d9893' }, mint: { body: '#9fd0b2', trim: '#f4f6f0', plinth: '#7f8a84', roof: '#8d9893', tex: plaster }, pink: { body: '#e6b5a8', trim: '#f6efe6', plinth: '#9a6a60', roof: '#a9adab', tex: plaster }, lilac: { body: '#c9c3dc', trim: '#f5f4f8', plinth: '#8b8a94', roof: '#4a78b0', tex: plaster } };

const UP = 0.07, EDGE = 5.6;      // м: плити над землею; ближче до осі доріжка не підходить – там узбіччя
/** Поставити прикмети всіх містечок карти. ctx – той самий, що й у settlement.js; taken і garden – спільні списки: зайняті кола й дерева. base – найнижча й найвища точка землі під спорудою */
export function buildTowns(ctx, { taken, garden, base }) {
  const { roads, terrain, props, colliders, signs, atlas } = ctx, F = atlas.face, built = [], paths = built.paths = [];
  // мощення: клітини по 1 м пам'ятають, де лежать плити, – трава крізь них не росте, колеса стоять на них (так само, як у avenues.js)
  const slab = new Set(), key = (x, z) => (Math.floor(x) + 8192) * 16384 + Math.floor(z) + 8192, high = terrain.heightAt, kindAt = roads.surfaceKind;
  terrain.heightAt = (x, z) => { const y = high(x, z); return slab.has(key(x, z)) && kindAt(x, z) === 'grass' ? y + UP : y; }; roads.surfaceKind = (x, z) => { const k = kindAt(x, z); return k === 'grass' && slab.has(key(x, z)) ? 'yard' : k; };
  for (const v of roads.map.villages ?? []) for (const m of v.marks ?? []) try {
    let x, z, h; const s0 = m.near && roads.nearestRing(...m.near).s, side = Math.sign(m.lat), turn = p => p.h + (side > 0 ? -1 : 1) * Math.PI / 2;
    if (m.near) { const p = roads.at(s0, m.lat, {}); x = p.x; z = p.z; h = turn(p); } else { [x, z] = m.at; h = Math.atan2(m.face[0] - x, m.face[1] - z); }
    /** Споруда w × d на місці (u уздовж фасаду, v до дороги); fn(b, deep). Займає місце колами вздовж фасаду, щоб сусідні садиби відступили */
    const put = (u, v0, w, d, fn, { gap = 3, solid = 'building', min = 8, kind = m.kind } = {}) => {
      const c = Math.cos(h), s = Math.sin(h), X = x + c * u + s * v0, Z = z - s * u + c * v0, n = Math.max(1, Math.round(w / d)); if (onRoad(roads, X, Z, h, w, d, min)) throw new Error(`Прикмета ${m.kind} заходить на дорогу`); const { lo, hi } = base(X, Z, w, d, h);
      for (let i = 0; i < n; i++) { const q = ((i + 0.5) / n - 0.5) * w; taken.push({ x: X + c * q, z: Z - s * q, r: Math.hypot(w / n, d) / 2 + gap }); }
      const b = props.at(X, Z); b.seed = (built.length * 0.137 + 0.21) % 1; b.push(X, hi, Z, h); const out = fn(b, hi - lo + 0.6); b.pop(); b.seed = 0; if (solid) colliders.add(X, Z, w / 2, d / 2, h, solid); built.push({ kind, town: v.name, x: X, z: Z, h, w, d }); return { X, Z, y: hi, out, at: (a, q) => [X + c * a + s * q, Z - s * a + c * q] };
    };
    /** Плити [u0, u1] × [v0, v1] у координатах прикмети: u уздовж фасаду, v до дороги; v1 = null – до самого узбіччя. Лягають по землі, з похилим краєм до дороги */
    const pave = (u0, u1, v0, v1 = null) => {
      const c = Math.cos(h), s = Math.sin(h), W = (u, v) => [x + c * u + s * v, z - s * u + c * v], edge = u => { let v = v0; while (v < v0 + 40) { const [X, Z] = W(u, v + 0.2), q = roads.nearestRing(X, Z, 60); if (q && q.dist < EDGE) break; v += 0.2; } return v; }, N = Math.max(1, Math.round((u1 - u0) / 6));
      for (let i = 0; i < N; i++) { const a0 = u0 + (u1 - u0) * i / N, a1 = u0 + (u1 - u0) * (i + 1) / N, e0 = v1 ?? edge(a0), e1 = v1 ?? edge(a1), M = Math.max(1, Math.round((e0 - v0) / 4)), P = (u, v) => { const [X, Z] = W(u, v); return [X, high(X, Z) + UP, Z]; }, b = props.at(...W((a0 + a1) / 2, v0));
        for (let j = 0; j < M; j++) { const f = k => [v0 + (e0 - v0) * k / M, v0 + (e1 - v0) * k / M], [p0, p1] = f(j), [q0, q1] = f(j + 1); b.quad(P(a0, q0), P(a1, q1), P(a1, p1), P(a0, p0), '#b3a99c', { tex: T.paving, rough: 0.92, scale: 2.2 }); }
        if (v1 !== null) { const lo = u => { const [X, Z] = W(u, v1 + 0.35); return [X, high(X, Z) - 0.06, Z]; }; b.quad(lo(a0), lo(a1), P(a1, e1), P(a0, e0), '#bdb6aa', conc); }      // похилий край: взимку на нього лягає сніг, а не темна риска
        for (let u = a0 + 0.25; u < a1; u += 0.5) for (let v = v0 + 0.25, e = Math.min(e0, e1); v < e; v += 0.5) slab.add(key(...W(u, v))); }
      paths.push({ kind: m.kind, town: v.name, a: W(u0, v0), b: W(u1, v1 ?? edge(u1)) });
    };
    const sign = (q, text, bg, fg, a, y, z1, w) => { const [X, Z] = q.at(a, z1); signs.add(F.label(text, bg, fg), X, q.y + y, Z, h, w); };
    if (m.kind === 'tower') put(0, 0, 9, 9, tower, { gap: 14 });
    else if (m.kind === 'uprava') { const q = put(0, 0, 42.4, 14, uprava, { gap: 15, min: 12 }      /* майданчик довкола: управу видно здалеку */); for (const e of [-1, 1]) for (const [a, v, k] of [[16.5, 10.5, 0.36], [27, 5, 0.6], [28.5, -5, 0.66]]) { const [X, Z] = q.at(e * a, v); if (!onRoad(roads, X, Z, h, 3, 3, 10)) garden.push([X, Z, SPECIES.maple, k]); } pave(-9, 9, 9.6, 13.6); pave(-3, 3, 13.6); }
    else if (m.kind === 'shops') { let u = -m.list.reduce((a, q) => a + q.w + 5, -5) / 2; for (const t of m.list) { const q = put(u + t.w / 2, 0, t.w, 9, (b, deep) => oldShop(b, deep, t.w, 9, SHOPS[t.look]), { min: 12 }); if (t.sign) sign(q, t.sign, t.bg ?? '#2f4a3c', '#fff6e0', q.out, 4.35, 4.68, 0.5 * t.sign.length + 0.9); u += t.w + 5; } pave(5 - u, u - 5, 4.6, 7.9); pave(-1.3, 1.3, 7.9); }
    else if (m.kind === 'bazar') { const q = put(-m.gap / 2 - 9.5, 0, 34, 9, (b, deep) => tradeRow(b, deep, 34, 9), { min: 10 }); m.signs.forEach((t, i) => t && sign(q, t, ['#7a3426', '#2f5a48', '#35506f', '#7a3426', '#2f5a48'][i], '#fff6e0', -17 + (i + 0.5) * 6.8, 2.95, 7.12, 0.46 * t.length + 0.8)); put(m.gap / 2 + 17, -1, 19, 12, (b, deep) => stoneHouse(b, deep, 19, 12), { min: 12 }); const E = m.gap / 2 + 27; pave(-E, E, 7.1, 9.6); pave(m.gap / 2 + 5, E, 4.9, 7.1); pave(0.5, 3.5, 9.6); }
    else if (m.kind === 'stalls') { let seed = 7; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, L = m.list.length * 4.6; for (let i = 0; i < 40; i++) R();
      m.list.forEach(([kind, tint, text], i) => { const q = put((i + 0.5) * 4.6 - L / 2, 0, 3.4, 2.2, (b2, deep) => stall(b2, deep, kind, tint, R), { gap: 1.5, min: 10 }); if (text) sign(q, text, '#fbf5e6', '#5a2f22', 0, 2.62, 1.32, 0.3 * text.length + 0.5); }); pave(-L / 2 - 0.8, L / 2 + 0.8, -2.2, 3.4); pave(-1.5, 1.5, 3.4); }
    else if (m.kind === 'bell') { put(0, 0, 9.6, 9.6, bell, { gap: 5 }); }
    else if (m.kind === 'church') { put(0, 0, 21, 21, church5, { gap: 12 }); pave(-2.4, 2.4, 13.4); }
    else if (m.kind === 'station') { const q = put(0, 0, 30.4, 12, station, { gap: 5, min: 12 }); sign(q, 'АВТОСТАНЦІЯ', '#2f6f9f', '#ffffff', 3.5, 5.1, 6.35, 7.4); pave(-15, 15, 6.4, 10.4); pave(5.6, 10.6, 10.4); }
    else if (m.kind === 'khata') { const q = put(0, 0, 22.2, 9, khata, { gap: 6, min: 12 }), add = (f, a, y, z1, w, g) => { const [X, Z] = q.at(a, z1); signs.add(f, X, q.y + y, Z, h, w, g); }, f = F.mural(0), band = { ...f, v0: f.v0 + 0.24 * (f.v1 - f.v0), v1: f.v1 - 0.2 * (f.v1 - f.v0) }; add(F.bouquet(), 0, 4.45, 5.18, 4.6, 2.2); add(F.flowerDoor(), 0, 1.68, 5.18, 1.5, 2.75); for (const e of [-1, 1]) add(band, e * 7.2, 3.36, 4.43, 7, 0.5);
      for (const e of [-1, 1]) for (let i = 0; i < 4; i++) { const [X, Z] = q.at(e * (3.2 + i * 2), 6.6); garden.push([X, Z, SPECIES.shrub, 0.2 + 0.05 * (i % 2)]); } pave(-1.7, 1.7, 5.6); }
    else if (m.kind === 'mural') { // розписаний паркан уздовж траси: прольоти по 6 м, малюнок з'єднується на стовпчиках
      for (let i = 0; i < m.n; i++) { const p = roads.at(s0 + (i + 0.5) * 6, m.lat, {}), H = turn(p), Y = Math.min(...[-3, 0, 3].map(k => high(p.x + Math.cos(H) * k, p.z - Math.sin(H) * k))) + 0.12, b = props.at(p.x, p.z); if (onRoad(roads, p.x, p.z, H, 6, 0.4, 10)) throw new Error('Розписаний паркан заходить на дорогу');
        b.push(p.x, Y, p.z, H); b.box(0, -0.5, 0, 6.02, 2.35, 0.14, '#f3efe4', plaster).box(0, 1.85, 0, 6.1, 0.1, 0.3, '#b8b3a6', conc).box(-3, -0.6, 0, 0.36, 2.75, 0.36, '#e9e3d3', plaster); if (i === m.n - 1) b.box(3, -0.6, 0, 0.36, 2.75, 0.36, '#e9e3d3', plaster); b.pop();
        signs.add(F.mural(i % 2), p.x + Math.sin(H) * 0.075, Y + 0.96, p.z + Math.cos(H) * 0.075, H, 5.64, 1.6); colliders.add(p.x, p.z, 3, 0.2, H, 'building'); taken.push({ x: p.x, z: p.z, r: 5 }); if (i % 2) { const g = roads.at(s0 + (i + 0.5) * 6, m.lat + side * (7 + (i * 5) % 6), {}); garden.push([g.x, g.z, SPECIES.maple, 0.34 + 0.03 * ((i * 3) % 5)]); } built.push({ kind: 'mural', town: v.name, x: p.x, z: p.z, h: H, w: 6, d: 0.4 }); } }
    else if (m.kind === 'paddock') { // загін для коней: біла огорожа w × d, за нею стайня. Коней ставить src/fauna за ctx.towns
      const c = Math.cos(h), s = Math.sin(h), W = (u, q) => [x + c * u + s * q, z - s * u + c * q], w = m.w / 2, d = m.d / 2, RAIL = '#f4f2ea', o = { rough: 0.85, skip: 'b' };
      for (const [A, B] of [[[-w, d], [w, d]], [[w, d], [w, -d]], [[w, -d], [-w, -d]], [[-w, -d], [-w, d]]]) { const L = Math.hypot(B[0] - A[0], B[1] - A[1]), n = Math.round(L / 5), at = k => { const [X, Z] = W(A[0] + (B[0] - A[0]) * k / n, A[1] + (B[1] - A[1]) * k / n); return [X, high(X, Z), Z]; };
        for (let k = 0; k < n; k++) { const p = at(k), q = at(k + 1), b = props.at(p[0], p[2]); b.box(p[0], p[1] - 0.3, p[2], 0.16, 1.75, 0.16, RAIL, o); for (const y of [0.55, 1.2]) b.beam([p[0], p[1] + y, p[2]], [q[0], q[1] + y, q[2]], 0.07, 0.15, RAIL, { rough: 0.85, skip: 'nsb' }); }
        const [X, Z] = W((A[0] + B[0]) / 2, (A[1] + B[1]) / 2); if (onRoad(roads, X, Z, h + (A[0] === B[0] ? Math.PI / 2 : 0), L, 0.4, 10)) throw new Error('Загін заходить на дорогу'); colliders.add(X, Z, L / 2, 0.15, h + (A[0] === B[0] ? Math.PI / 2 : 0), 'barrier'); }
      for (let u = -w + 8; u < w; u += 16) for (let q = -d + 8; q < d; q += 16) { const [X, Z] = W(u, q); taken.push({ x: X, z: Z, r: 13 }); } built.push({ kind: 'paddock', town: v.name, x, z, h, w: m.w, d: m.d }); put(m.stable, -d - 7, 24.4, 8.4, stable, { gap: 4, kind: 'stable' }); }
    else if (m.kind === 'orchard') { // рівні ряди низьких слив із побіленими стовбурами; садиби сюди не заходять
      for (let d = 0, i = 0; d <= m.len; d += m.step, i++) for (let r = 0; r < m.rows; r++) { const p = roads.at(s0 + d, side * (m.lat * side + r * 7.5), {}); garden.push([p.x, p.z, SPECIES.maple, 0.29 + 0.05 * ((i * 7 + r * 3) % 4) / 3]); taken.push({ x: p.x, z: p.z, r: 3.4 }); } }
  } catch (e) { if (!v.guest) throw e; console.warn(`Містечко «${v.name.uk}», прикмету «${m.kind}» пропущено: ${e.message}`); }
  return built;
}
