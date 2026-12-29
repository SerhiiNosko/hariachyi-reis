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
function stall(b, deep, kind, tint, R) {
  for (const x of [-1.6, 1.6]) for (const [z, y] of [[-1, 2.75], [1, 2.3]]) b.box(x, -deep, z, 0.09, deep + y, 0.09, '#77593c', wood); const n = 6; for (let i = 0; i < n; i++) { const x = -1.9 + i * 3.8 / n, x1 = x + 3.8 / n, c = i % 2 ? '#f3efe4' : tint; b.quad([x, 2.25, 1.4], [x1, 2.25, 1.4], [x1, 2.85, -1.2], [x, 2.85, -1.2], c, { rough: 0.9 }); b.quad([x, 2.84, -1.2], [x1, 2.84, -1.2], [x1, 2.24, 1.4], [x, 2.24, 1.4], c, { rough: 0.9 }); b.quad([x, 2, 1.4], [x1, 2, 1.4], [x1, 2.25, 1.4], [x, 2.25, 1.4], c, { rough: 0.9 }); }
  b.box(0, 0.75, 0.35, 3.2, 0.07, 1.2, '#a67c4e', { ...wood, skip: '' }).box(0, -deep, 0.93, 3.2, deep + 0.75, 0.05, tint, { rough: 0.9, skip: 'b' });
  if (kind === 'toys') for (let i = 0; i < 14; i++) { const x = -1.45 + i * 0.223, q = 0.72 - (i % 3) * 0.24, c = ['#d8452f', '#3f8a52', '#e0b23a', '#3d6fa8', '#f0e8d6'][(i * 3) % 5]; b.lathe(x, 0.82, q, [[0.05, 0], [0.1, 0.09], [0, 0.2]], 5, c, { rough: 0.4 }); b.lathe(x + 0.05, 0.96, q, [[0.05, 0], [0, 0.11]], 4, '#c94433', { rough: 0.4 }); }      // розписні глиняні півники
  else if (kind === 'pots') { for (let i = 0; i < 8; i++) { const p = POTS[(R() * 3) | 0], h = 0.3 + R() * 0.24; b.lathe(-1.35 + i * 0.385, 0.82, 0.62 - (i % 2) * 0.4, p.map(([r, y]) => [r * h * 1.15, y * h]), 7, CLAY[(R() * 6) | 0], { rough: 0.45 }); } for (const [x, z, h, c] of [[-1.5, 1.75, 0.75, 0], [-0.7, 1.85, 0.55, 2], [1.2, 1.8, 0.68, 1]]) b.lathe(x, -0.1, z, POTS[0].map(([r, y]) => [r * h * 1.1, y * h + (y && 0.1)]), 9, CLAY[c], { rough: 0.6 }); }      // великі глечики – на землі перед яткою
  else for (let i = 0; i < 5; i++) { const x = -1.28 + i * 0.64; b.push(x, 0.82, 0.45, 0); b.box(0, 0, 0, 0.56, 0.24, 0.8, '#b98f5c', wood); b.box(0, 0.2, 0, 0.48, 0.1, 0.72, ['#4a2c60', '#5b356f', '#3d2652', '#8c9c3a', '#4a2c60'][i], { rough: 0.5 }); b.pop(); }
}

const SHOPS = { bank: { body: '#c4785c', trim: '#b0674d', plinth: '#46705a', roof: '#c9cdcc' }, ochre: { body: '#e3c489', trim: '#f4eedd', plinth: '#8f897d', roof: '#7a4a3c', tex: plaster }, dark: { body: '#b87258', trim: '#d9c9b4', plinth: '#8f897d', roof: '#8d9893' } };

const UP = 0.07, EDGE = 5.6;      // м: плити над землею; ближче до осі доріжка не підходить – там узбіччя
/** Поставити прикмети всіх містечок карти. ctx – той самий, що й у settlement.js; taken і garden – спільні списки: зайняті кола й дерева. base – найнижча й найвища точка землі під спорудою */
export function buildTowns(ctx, { taken, garden, base }) {
  const { roads, terrain, props, colliders, signs, atlas } = ctx, F = atlas.face, built = [], paths = built.paths = [];
  // мощення: клітини по 1 м пам'ятають, де лежать плити, – трава крізь них не росте, колеса стоять на них (так само, як у avenues.js)
  const slab = new Set(), key = (x, z) => (Math.floor(x) + 8192) * 16384 + Math.floor(z) + 8192, high = terrain.heightAt, kindAt = roads.surfaceKind;
  terrain.heightAt = (x, z) => { const y = high(x, z); return slab.has(key(x, z)) && kindAt(x, z) === 'grass' ? y + UP : y; }; roads.surfaceKind = (x, z) => { const k = kindAt(x, z); return k === 'grass' && slab.has(key(x, z)) ? 'yard' : k; };
  for (const v of roads.map.villages ?? []) for (const m of v.marks ?? []) {
    let x, z, h; const s0 = m.near && roads.nearestRing(...m.near).s, side = Math.sign(m.lat), turn = p => p.h + (side > 0 ? -1 : 1) * Math.PI / 2;
    if (m.near) { const p = roads.at(s0, m.lat, {}); x = p.x; z = p.z; h = turn(p); } else { [x, z] = m.at; h = Math.atan2(m.face[0] - x, m.face[1] - z); }
    /** Споруда w × d на місці (u уздовж фасаду, v до дороги); fn(b, deep). Займає місце колами вздовж фасаду, щоб сусідні садиби відступили */
    const put = (u, v0, w, d, fn, { gap = 3, solid = 'building', min = 8 } = {}) => {
      const c = Math.cos(h), s = Math.sin(h), X = x + c * u + s * v0, Z = z - s * u + c * v0, n = Math.max(1, Math.round(w / d)); if (onRoad(roads, X, Z, h, w, d, min)) throw new Error(`Прикмета ${m.kind} заходить на дорогу`); const { lo, hi } = base(X, Z, w, d, h);
      for (let i = 0; i < n; i++) { const q = ((i + 0.5) / n - 0.5) * w; taken.push({ x: X + c * q, z: Z - s * q, r: Math.hypot(w / n, d) / 2 + gap }); }
      const b = props.at(X, Z); b.seed = (built.length * 0.137 + 0.21) % 1; b.push(X, hi, Z, h); const out = fn(b, hi - lo + 0.6); b.pop(); b.seed = 0; if (solid) colliders.add(X, Z, w / 2, d / 2, h, solid); built.push({ kind: m.kind, town: v.name, x: X, z: Z, h, w, d }); return { X, Z, y: hi, out, at: (a, q) => [X + c * a + s * q, Z - s * a + c * q] };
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
    else if (m.kind === 'orchard') { // рівні ряди низьких слив із побіленими стовбурами; садиби сюди не заходять
      for (let d = 0, i = 0; d <= m.len; d += m.step, i++) for (let r = 0; r < m.rows; r++) { const p = roads.at(s0 + d, side * (m.lat * side + r * 7.5), {}); garden.push([p.x, p.z, SPECIES.maple, 0.29 + 0.05 * ((i * 7 + r * 3) % 4) / 3]); taken.push({ x: p.x, z: p.z, r: 3.4 }); } }
  }
  return built;
}
