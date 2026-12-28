// Повільні учасники руху: зернозбиральний комбайн, що переїздить дорогою без жатки, і старий кутастий седан. Обидва – власний узагальнений дизайн, без марок.
// Комбайн складено з плавних аркушів (sheet), лофтів (tower – по висоті, loaf – уздовж спини) і щитків (panel); седан – різана оболонка, як у car.js. z – від носа.
import * as THREE from 'three';
import { createShell, stations, spread, cut, Skin, poly, curve, caster, clamp, lerp, smooth, smax } from './shell.js';
import { Soup, GLASS } from './soup.js';
import { features } from './features.js';
import { countRows } from './car.js';
import { style as S, plate, seat, person, steering, archWell, UV } from './parts.js';

// ── спільне ──
const HP = Math.PI / 2, M = { mirror: false }, ONE = [1, 1, 1];
const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const range = (n, f) => Array.from({ length: n }, (_, i) => f(i)), steps = (a, b, n) => range(n + 1, i => lerp(a, b, i / n));
/** Трикутники сітки n × m */
const weave = (n, m) => { const T = []; for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j; T.push([a, a + 1, a + m + 1], [a, a + m + 1, a + m]); } return T; };
/** Віддзеркалити аркуш на лівий борт */
const left = ({ V, T }) => ({ V: V.map(v => [-v[0], v[1], v[2], -v[3], v[4], v[5]]), T: T.map(([a, b, c]) => [a, c, b]) });
/** Аркуш P[i][j] із плавними нормалями: i – від носа назад, j – знизу вгору (тоді нормаль дивиться назовні) */
function sheet(P) {
  const n = P.length, m = P[0].length, V = [], N = (i, j) => cross(sub(P[i][Math.min(j + 1, m - 1)], P[i][Math.max(j - 1, 0)]), sub(P[Math.min(i + 1, n - 1)][j], P[Math.max(i - 1, 0)][j]));
  for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { let q = N(i, j); if (Math.hypot(...q) < 1e-9) q = N(clamp(i, 1, n - 2), clamp(j, 1, m - 2)); V.push([...P[i][j], ...unit(q)]); }   // у кутку загнутого краю точки збігаються: нормаль – від сусіда
  return { V, T: weave(n, m) };
}
/** Плоский опуклий багатокутник; n – куди дивиться (або нормаль кожної вершини – тоді відблиск, як на гнутому склі) */
function face(s, to, pts, st, n, o = {}) { const N = Array.isArray(n[0]) ? n : pts.map(() => n), V = pts.map((p, i) => [...p, ...unit(N[i])]), T = []; if (pts.reduce((q, p, i) => q + dot(cross(sub(p, pts[0]), sub(pts[(i + 1) % pts.length], pts[0])), N[0]), 0) < 0) V.reverse(); for (let i = 2; i < V.length; i++) T.push([0, i - 1, i]); s.mesh(to, V, T, st, o); }
/** Брусок від a до b: w – розмір уздовж ref, d – упоперек */
function bar(s, to, st, a, b, w, d, { ref = [1, 0, 0], mirror = true, caps = true } = {}) {
  const t = unit(sub(b, a)), e = unit(sub(ref, t.map(v => v * dot(ref, t)))), f = cross(t, e), P = (q, i, k) => q.map((c, n) => c + e[n] * w / 2 * i + f[n] * d / 2 * k), F = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
  F.forEach((p, i) => { const q = F[(i + 1) % 4]; s.quad(to, [P(a, ...p), P(a, ...q), P(b, ...q), P(b, ...p)], st, { mirror }); }); if (caps) { s.quad(to, F.map(p => P(b, ...p)), st, { mirror }); s.quad(to, F.map(p => P(a, ...p)).reverse(), st, { mirror }); }
}

/** Прямий круглий прут від a до b */
function rod(s, to, st, a, b, r, seg, { mirror = false } = {}) {
  const t = unit(sub(b, a)), e = unit(cross(t, Math.abs(t[1]) < 0.9 ? [0, 1, 0] : [1, 0, 0])), f = cross(t, e), V = [], T = []; for (let i = 0; i <= seg; i++) { const q = i / seg * Math.PI * 2, n = e.map((v, k) => v * Math.cos(q) + f[k] * Math.sin(q)); for (const p of [a, b]) V.push([...p.map((v, k) => v + n[k] * r), ...n]); }
  for (let i = 0; i < seg; i++) { const k = i * 2; T.push([k, k + 2, k + 3], [k, k + 3, k + 1]); } s.mesh(to, V, T, st, { mirror });
}

// ═══ Комбайн ═══
const L = 8.2, ZF = 2.05, RF = 0.9, ZR = 5.9, RR = 0.58, XS = 1.49;   // довжина, осі, радіуси коліс, півширина по щитках
const TZ0 = 2.46, TZ1 = 4.9, DZ1 = 6.32, DY = 2.87, AX = -1.3, AY = 3.075, AR = 0.165;   // бункер: перед і зад; моторний відсік: зад і верх; вивантажувальний шнек: x, y, радіус
/** steer – частка повороту керма: керовані задні колеса відхиляються у протилежний бік. front – передня вісь (потрібно тестам і запасному шляху без steer) */
export const combineWheels = [[ZF, RF, 1.205, 1, 0, 1.19], [ZR, RR, 1.205, 0, -1, 1.34]].flatMap(([z, r, x, front, steer, w]) => [1, -1].map(m => ({ x: m * x, y: r, z: z - L / 2, m, front, steer, r, type: 'farm', w })));

/** Півкільце плану на висоті y: від середини переду правим бортом до середини заду. Точка: [x, y, z, nx, nz] */
const ring = ([y, hx, z0, z1, r], n) => (n ? [[0, y, z0, 0, -1], ...range(n + 1, i => { const a = i / n * HP; return [hx - r + Math.sin(a) * r, y, z0 + r - Math.cos(a) * r, Math.sin(a), -Math.cos(a)]; }), ...range(n + 1, i => { const a = i / n * HP; return [hx - r + Math.cos(a) * r, y, z1 - r + Math.sin(a) * r, Math.cos(a), Math.sin(a)]; }), [0, y, z1, 0, 1]] : [[0, y, z0], [hx, y, z0], [hx, y, z1], [0, y, z1]]);
/** Лофт по висоті: levels – [y, півширина, z переду, z заду, радіус кута]. side: 0 – обидва борти, ±1 – один. top, bottom – кришки: стиль і нормаль */
function tower(s, to, st, levels, n, { side = 0, top = null, bottom = null, inward = false } = {}) {
  const R = levels.map(l => ring(l, n)), put = q => { const g = side < 0 ? left(q) : q; s.mesh(to, g.V, inward ? g.T.map(([a, b, c]) => [a, c, b]) : g.T, st, { mirror: !side }); };
  if (n) { const m = levels.length, V = []; for (let i = 0; i < R[0].length; i++) for (let j = 0; j < m; j++) { const p = R[j][i], a = R[Math.max(0, j - 1)][i], b = R[Math.min(m - 1, j + 1)][i], dy = b[1] - a[1], N = unit([p[3] * dy, -((b[0] - a[0]) * p[3] + (b[2] - a[2]) * p[4]), p[4] * dy]); V.push([p[0], p[1], p[2], ...(inward ? N.map(v => -v) : N)]); } put({ V, T: weave(R[0].length, m) }); }
  else for (let j = 0; j < levels.length - 1; j++) for (let i = 0; i < 3; i++) { const p = [R[j][i], R[j][i + 1], R[j + 1][i + 1], R[j + 1][i]], N = unit(cross(sub(p[3], p[0]), sub(p[1], p[0]))); put({ V: p.map(q => [...q, ...(inward ? N.map(v => -v) : N)]), T: [[0, 2, 1], [0, 3, 2]] }); }
  for (const [c, l, y] of [[top, R.at(-1), 1], [bottom, R[0], -1]]) if (c) { const p = l.map(q => [side < 0 ? -q[0] : q[0], q[1], q[2]]); face(s, c.to ?? to, p, c.st ?? st, [0, y, 0], { mirror: !side }); }
}
/** Спина: path – [z, y]… згори назад і вниз, base – нижній край борту навпроти кожної точки; hx(z, y) – півширина, r – радіус краю */
function loaf(s, to, st, path, base, hx, r, n) {
  const m = path.length, N = path.map((p, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(m - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [-(b[1] - a[1]) / l, (b[0] - a[0]) / l]; }), V = [];   // [nz, ny]
  path.forEach(([z, y], i) => { const [nz, ny] = N[i], [bz, by] = base[i]; V.push([hx(bz, by), by, bz, 1, 0, 0]); for (let k = 0; k <= n; k++) { const a = n ? k / n * HP : HP / 2, o = r * (1 - Math.sin(a)), zz = z - nz * o, yy = y - ny * o; V.push([hx(zz, yy) - r * (1 - Math.cos(a)), yy, zz, Math.cos(a), ny * Math.sin(a), nz * Math.sin(a)]); } V.push([0, y, z, 0, ny, nz]); });
  s.mesh(to, V, weave(m, n + 3), st);
}
/** Щиток борту: at(u, v) → [x, y, z], us, vs – лінії сітки. Край загнуто всередину на depth, ребро скошене на e */
function panel(s, to, st, at, us, vs, { depth = 0.06, e = 0.012, o } = {}) {
  const U = [us[0], ...us, us.at(-1)], W = [vs[0], ...vs, vs.at(-1)], rim = (i, n) => (i === 0 || i === n - 1 ? depth : i === 1 || i === n - 2 ? e : 0);
  const q = sheet(U.map((u, i) => W.map((v, j) => { const p = at(u, v); return [p[0] - Math.max(rim(i, U.length), rim(j, W.length)), p[1], p[2]]; }))); s.mesh(to, q.V, q.T, st, o);
}
/** Призма: опуклий бічний профіль [z, y]…, півширина X, фаска r */
function slab(s, to, st, P, X, r, { caps = true } = {}) {
  const n = P.length, c = P.reduce((a, p) => [a[0] + p[0] / n, a[1] + p[1] / n], [0, 0]), E = P.map((p, i) => { const q = P[(i + 1) % n], d = [q[0] - p[0], q[1] - p[1]], l = Math.hypot(...d); let u = [d[1] / l, -d[0] / l]; if (u[0] * (p[0] - c[0]) + u[1] * (p[1] - c[1]) < 0) u = u.map(v => -v); return u; });
  const I = P.map((p, i) => { const a = E[(i + n - 1) % n], b = E[i], k = r / Math.max(0.3, 1 + a[0] * b[0] + a[1] * b[1]); return [p[0] - (a[0] + b[0]) * k, p[1] - (a[1] + b[1]) * k]; });
  P.forEach((p, i) => { const j = (i + 1) % n, q = P[j], [nz, ny] = E[i]; face(s, to, [[0, p[1], p[0]], [X - r, p[1], p[0]], [X - r, q[1], q[0]], [0, q[1], q[0]]], st, [0, ny, nz]); if (r) face(s, to, [[X - r, p[1], p[0]], [X - r, q[1], q[0]], [X, I[j][1], I[j][0]], [X, I[i][1], I[i][0]]], st, [1, ny, nz]); });
  if (caps) face(s, to, (r ? I : P).map(([z, y]) => [X, y, z]), st, [1, 0, 0]);
}

const hoodPath = [[6.28, 2.87], [6.8, 2.82], [7.2, 2.755], [7.42, 2.68], [7.57, 2.55], [7.65, 2.38], [7.72, 2.16], [7.85, 1.76], [7.96, 1.42]], hoodBase = [[6.28, 1.24], [6.8, 1.27], [7.1, 1.28], [7.3, 1.28], [7.45, 1.29], [7.58, 1.29], [7.7, 1.3], [7.84, 1.3], [7.94, 1.3]];
const hoodX = z => 1.3 - 0.13 * smooth(6.3, 8.1, z);
/** Передній край щитка обходить колесо, нижній край заднього щитка – теж */
const frontEdge = y => Math.max(2.5, y < 1.9 ? ZF + Math.sqrt(Math.max(0, 1.02 ** 2 - (y - RF) ** 2)) : 0), rearLow = z => Math.max(1.07, Math.abs(z - ZR) < 0.71 ? RR + Math.sqrt(0.71 ** 2 - (z - ZR) ** 2) : 0);

export function buildCombine(kind, detail) {
  const near = detail === 'near', lo = detail === 'lo', s = new Soup(L), r = v => (near ? v : 0), dirt = (y, z) => clamp(0.12 + 0.62 * smooth(1.9, 0.9, y) + 0.2 * smooth(7.2, 8.1, z) * smooth(2.4, 1.4, y), 0, 1);
  const lack = v => ({ col: ONE, k: 0.55 + 0.45 * smooth(0.6, 1.5, v[1]), seam: 0.3, dust: dirt(v[1], v[2]) }), dull = k => v => ({ ...lack(v), k: k * (0.6 + 0.4 * smooth(0.6, 1.5, v[1])), dust: clamp(dirt(v[1], v[2]) + 0.2, 0, 1) });
  // ── ходова: темне осердя, мости, бортові редуктори ──
  if (lo) { slab(s, 'rest', S('frame'), [[1.5, 0.85], [1.5, 1.86], [6.6, 1.86], [6.6, 0.95]], 0.84, 0); }
  else {
    slab(s, 'rest', S('frame'), [[1.5, 1.0], [1.5, 1.86], [6.9, 2.2], [6.9, 1.2], [5.2, 0.98], [4.5, 0.74], [1.9, 0.78]], 0.84, r(0.03)); s.cyl('rest', S('iron'), 0.15, 2.1, 'x', 0, RF, ZF, { ...M, seg: near ? 12 : 6, open: true }); s.box('rest', S('iron'), 0.2, 0.56, 0.46, 0.8, RF + 0.08, ZF + 0.03, { r: r(0.06) });
    slab(s, 'rest', S('iron'), [[5.78, 0.5], [5.78, 0.78], [6.02, 0.78], [6.02, 0.5]], 1.02, r(0.03)); s.box('rest', S('iron'), 0.3, 0.42, 0.2, 0, 0.92, ZR, M); if (near) for (const z of [5.74, 6.06]) s.cyl('rest', S('galv', { k: 0.6 }), 0.022, 1.7, 'x', 0, 0.62, z + 0.02, { ...M, seg: 6, open: true });
    // паси й шківи видно в щілині під щитками
    if (near) for (const [z, y, q] of [[3.4, 1.0, 0.18], [4.85, 1.08, 0.16]]) s.cyl('rest', S('iron', { k: 1.4 }), q, 0.05, 'x', 0.98, y, z, { seg: 11 });
    s.box('rest', S('plastic'), 0.42, 0.34, 0.9, 1.12, 0.92, 4.05, { r: r(0.07) }); if (near) s.cyl('rest', S('plastic', { k: 1.6 }), 0.05, 0.05, 'y', 1.2, 1.11, 3.72, { seg: 10 });   // бак
  }
  // ── похила камера: рама під жатку, ланцюг, гідроциліндри ──
  slab(s, 'paint', dull(0.86), [[0.14, 0.6], [0.14, 1.3], [1.9, 1.82], [1.9, 1.02]], 0.6, r(0.03));
  if (lo) face(s, 'rest', [[0, 0.66, 0.05], [0.66, 0.66, 0.05], [0.66, 1.28, 0.05], [0, 1.28, 0.05]], S('well'), [0, 0, -1]);
  else {
    const z = 0.1, F = S('frame', { k: 1.7 }); s.box('rest', F, 1.5, 0.13, 0.14, 0, 1.31, z, { ...M, r: r(0.02) }); s.box('rest', F, 1.5, 0.12, 0.14, 0, 0.56, z, { ...M, r: r(0.02) }); s.box('rest', F, 0.13, 0.66, 0.14, 0.685, 0.935, z, { r: r(0.02) }); face(s, 'rest', [[0, 0.6, 0.12], [0.63, 0.6, 0.12], [0.63, 1.26, 0.12], [0, 1.26, 0.12]], S('well'), [0, 0, -1]);
    if (near) { for (let i = 0; i < 3; i++) s.box('rest', S('iron'), 1.16, 0.04, 0.02, 0, 0.74 + i * 0.18, 0.108, M); for (const z0 of [0.55, 1.05]) face(s, 'paint', [[0.603, 0.78 + (z0 - 0.14) * 0.23, z0], [0.603, 0.78 + (z0 - 0.02) * 0.23, z0 + 0.12], [0.603, 1.26 + (z0 - 0.02) * 0.285, z0 + 0.12], [0.603, 1.26 + (z0 - 0.14) * 0.285, z0]], dull(0.6), [1, 0, 0]); }
    bar(s, 'rest', S('frame', { k: 1.4 }), [0.42, 0.78, 1.75], [0.42, 0.72, 1.12], 0.11, 0.11); bar(s, 'rest', S('chrome'), [0.42, 0.72, 1.12], [0.42, 0.67, 0.62], 0.055, 0.055);
  }

  // ── кабіна: пояс, скло, стійки, людина, дах ──
  const cx = y => 0.8 + 0.075 * (y - 1.86) / 1.6, zA = y => 0.99 - 0.19 * (y - 1.98) / 1.46, bend = 0.12, Y0 = 1.98, Y1 = 3.44, ZC = 2.3, pane = lo ? ['rest', S('gloss')] : ['glass', GLASS.tint], ink = S('gloss', { rough: 0.3 });
  tower(s, 'paint', lack, near ? [[1.72, 0.79, 0.99, 2.34, 0.14], [1.78, 0.82, 0.95, 2.35, 0.15], [1.95, 0.825, 0.94, 2.35, 0.15], [1.985, 0.8, 0.97, 2.34, 0.14]] : lo ? [[1.76, 0.82, 0.96, 2.34, 0.1], [1.98, 0.82, 0.96, 2.34, 0.1]] : [[1.74, 0.82, 0.95, 2.35, 0.15], [1.985, 0.82, 0.95, 2.35, 0.15]], near ? 5 : lo ? 0 : 2, { bottom: lo ? null : { to: 'rest', st: S('under') } });
  { const nx = near ? 6 : lo ? 1 : 3, P = range(nx + 1, i => steps(Y0, Y1, near ? 3 : 1).map(y => { const x = i / nx * cx(y); return [x, y, zA(y) + bend * (x / cx(y)) ** 2]; })), q = sheet(P); s.mesh(pane[0], q.V, q.T, pane[1]);
    const side = [[cx(Y0), Y0, zA(Y0) + bend], [cx(Y0), Y0, ZC], [cx(Y1), Y1, ZC], [cx(Y1), Y1, zA(Y1) + bend]]; face(s, pane[0], side, pane[1], side.map(p => [1, 0.05, (p[2] - 1.7) * 0.14])); }
  face(s, 'rest', [[0, Y0, ZC + 0.02], [cx(Y0), Y0, ZC + 0.02], [cx(Y1), Y1, ZC + 0.02], [0, Y1, ZC + 0.02]], S('dash'), [0, 0, -1]);
  if (!lo) {
    const A = (y, o = 0) => [cx(y) - 0.012, y, zA(y) + bend + o], C = (z, y) => [cx(y) - 0.012, y, z]; bar(s, 'rest', ink, A(Y0 - 0.02), A(Y1 + 0.02), 0.07, 0.075, { caps: false }); bar(s, 'rest', ink, C(ZC - 0.02, Y0 - 0.02), C(ZC - 0.02, Y1 + 0.02), 0.07, 0.12, { caps: false }); bar(s, 'rest', ink, C(1.02, Y0 + 0.01), C(ZC, Y0 + 0.01), 0.06, 0.06, { caps: false }); bar(s, 'rest', ink, C(0.94, Y1 - 0.01), C(ZC, Y1 - 0.01), 0.06, 0.06, { caps: false });
    if (near) { bar(s, 'rest', S('plastic'), [cx(2.3) + 0.03, 2.3, 1.12], [cx(2.9) + 0.03, 2.95, 1.1], 0.022, 0.022); s.box('rest', S('satin'), 0.02, 0.05, 0.16, cx(2.25) + 0.015, 2.25, 2.12); s.tube('rest', S('plastic'), [[0.05, 2.02, 0.95], [0.02, 2.5, 0.88], [-0.05, 2.98, 0.82]], 0.011, { ...M, n: 6, seg: 4 }); rod(s, 'rest', S('rubber'), [-0.02, 2.3, 0.915], [-0.05, 3.1, 0.81], 0.012, 4); }
    face(s, 'rest', [[0, 1.99, 1.0], [0.79, 1.99, 1.08], [0.79, 1.99, 2.3], [0, 1.99, 2.3]], S('under'), [0, 1, 0]);
    seat(s, -0.02, 1.78, 2.42, near, { w: 0.54 }); person(s, -0.02, 2.46, 1.76, near, { coat: 'coat', wheel: [-0.02, 2.78, 1.34] }); steering(s, -0.02, 2.76, 1.31, false, 0.19, -0.6); s.box('rest', S('dash'), 0.12, 0.72, 0.14, -0.02, 2.36, 1.24, { ...M, r: r(0.04), rot: [-0.18, 0, 0] }); s.box('rest', S('dash'), 0.2, 0.12, 0.66, 0.42, 2.66, 1.66, { ...M, r: r(0.04) }); if (near) { s.box('rest', S('gloss'), 0.2, 0.15, 0.03, 0.56, 2.86, 1.3, { ...M, r: 0.01, rot: [0, 0.35, 0] }); s.box('rest', S('dash'), 0.34, 0.5, 0.36, 0.5, 2.26, 1.95, { ...M, r: 0.04 }); }
  }
  tower(s, 'paint', v => ({ col: ONE, k: 0.97, seam: 0.3, dust: 0.2 }), near ? [[3.42, 0.9, 0.7, 2.42, 0.16], [3.455, 0.965, 0.585, 2.45, 0.2], [3.52, 0.985, 0.55, 2.455, 0.22], [3.6, 0.975, 0.56, 2.45, 0.22], [3.665, 0.93, 0.62, 2.41, 0.2], [3.7, 0.84, 0.74, 2.32, 0.18], [3.715, 0.6, 1.0, 2.1, 0.15]] : lo ? [[3.42, 0.95, 0.62, 2.43, 0.1], [3.6, 0.97, 0.56, 2.43, 0.1], [3.7, 0.82, 0.76, 2.3, 0.1]] : [[3.42, 0.92, 0.66, 2.43, 0.17], [3.5, 0.985, 0.55, 2.455, 0.22], [3.62, 0.965, 0.57, 2.44, 0.21], [3.705, 0.82, 0.76, 2.3, 0.17]], near ? 5 : lo ? 0 : 2, { top: {}, bottom: lo ? null : { to: 'rest', st: S('dash') } });
  if (!lo) for (const x of [0.28, 0.66]) { const z = 0.545 + (x > 0.5 ? 0.006 : 0); s.box('rest', S('plastic'), 0.21, 0.105, 0.05, x, 3.53, z, { r: r(0.014) }); face(s, 'rest', [[x - 0.085, 3.49, z - 0.027], [x + 0.085, 3.49, z - 0.027], [x + 0.085, 3.57, z - 0.027], [x - 0.085, 3.57, z - 0.027]], S('lens', { k: 0.8 }), [0, 0, -1]); }
  // маячок ліворуч ззаду на даху: його видно й над бункером. lamp 7 – яскравість дає дробова частина aId
  { const x = -0.6, z = 2.12, g = lo ? 4 : near ? 14 : 8; if (!lo) s.cyl('rest', S('plastic'), 0.095, 0.05, 'y', x, 3.72, z, { ...M, seg: g, open: true }); s.cyl('rest', S('dome', { lamp: 7 }), 0.074, near ? 0.14 : lo ? 0.24 : 0.17, 'y', x, near ? 3.815 : lo ? 3.8 : 3.83, z, { ...M, r2: 0.084, seg: g, open: near }); if (near) s.cyl('rest', S('dome', { lamp: 7, k: 1.1 }), 0.03, 0.035, 'y', x, 3.9025, z, { ...M, r2: 0.074, seg: g }); }
  // передні фари й покажчики – під лобовим склом
  if (lo) { face(s, 'rest', [[0.4, 1.8, 0.945], [0.62, 1.8, 0.945], [0.62, 1.94, 0.945], [0.4, 1.94, 0.945]], S('lens', { lamp: 1 }), [0, 0, -1]); face(s, 'rest', [[0.62, 1.8, 0.945], [0.76, 1.8, 0.945], [0.76, 1.94, 0.945], [0.62, 1.94, 0.945]], S('amber', { lamp: 4 }), [0, 0, -1]); }
  else { s.box('rest', S('gloss'), 0.44, 0.15, 0.08, 0.545, 1.865, 0.95, { r: r(0.02) }); const Q = (x0, x1, st) => face(s, 'rest', [[x0, 1.815, 0.907], [x1, 1.815, 0.907], [x1, 1.915, 0.907], [x0, 1.915, 0.907]], st, [0, 0, -1]); Q(0.35, 0.48, S('lens', { k: 0.8, lamp: 1.25 })); Q(0.49, 0.62, S('lens', { lamp: 1 })); Q(0.64, 0.74, S('amber', { lamp: 4 })); }
  // ── помости над передніми колесами, поручні, драбина ліворуч, дзеркала ──
  if (lo) face(s, 'rest', [[0.82, 1.88, 1.0], [1.44, 1.88, 1.0], [1.44, 1.88, 2.5], [0.82, 1.88, 2.5]], S('galv', { k: 0.7 }), [0, 1, 0]); else s.box('rest', S('galv', { k: 0.62 }), 0.64, 0.055, 1.5, 1.13, 1.875, 1.74, { r: r(0.012) });
  if (!lo) {
    const G = S('galv', { k: 0.8 }), rail = (pts, q = 0.019, o = M) => s.tube('rest', G, pts, q, { n: near ? pts.length * 3 : pts.length - 1, seg: near ? 7 : 3, tension: 0.15, ...o });
    rail([[1.4, 1.9, 1.05], [1.41, 2.82, 1.07], [1.41, 2.9, 1.16], [1.41, 2.9, 2.3], [1.41, 2.82, 2.4], [1.4, 1.9, 2.42]], 0.019, {}); const pole = (a, b) => rod(s, 'rest', G, a, b, 0.015, near ? 6 : 3, { mirror: true }); pole([1.41, 2.42, 1.07], [1.41, 2.42, 2.4]); pole([1.4, 1.9, 1.74], [1.41, 2.9, 1.74]);
    for (const x of [-0.9, -1.4]) { bar(s, 'rest', G, [x, 0.52, 0.86], [x, 1.88, 1.0], 0.03, 0.06, M); if (near) rail([[x, 1.3, 0.92], [x, 2.0, 0.9], [x, 2.7, 0.99], [x, 2.78, 1.07]], 0.016); } for (const y of [0.56, 0.86, 1.16, 1.46, 1.72]) s.box('rest', S('galv', { k: 0.7 }), 0.5, 0.03, 0.17, -1.15, y, 0.86 + (y - 0.52) * 0.103, M);
    bar(s, 'rest', S('plastic'), [0.95, 3.46, 0.72], [1.49, 3.36, 0.6], 0.032, 0.032, { ref: [0, 1, 0], caps: false }); bar(s, 'rest', S('plastic'), [1.49, 3.38, 0.6], [1.49, 2.8, 0.6], 0.028, 0.028); s.box('rest', S('plastic'), 0.24, 0.42, 0.08, 1.49, 3.02, 0.6, { r: r(0.035) }); face(s, 'rest', [[1.39, 2.835, 0.643], [1.59, 2.835, 0.643], [1.59, 3.205, 0.643], [1.39, 3.205, 0.643]], S('chrome', { k: 0.8 }), [0, 0, 1]);
  } else face(s, 'rest', [[1.37, 2.81, 0.62], [1.61, 2.81, 0.62], [1.61, 3.23, 0.62], [1.37, 3.23, 0.62]], S('plastic'), [0, 0, 1]);

  // ── бункер: праворуч на всю ширину, ліворуч – полиця під шнек; угорі розкриті борти ──
  const nc = near ? 4 : lo ? 0 : 2, inX = side => (side > 0 ? 1.45 : 1.1), tank = v => ({ ...lack(v), seam: near ? Math.abs(v[2] - 3.68) + (Math.abs(v[0]) > 1.4 ? 0 : 0.3) : 0.3 }); for (const side of [1, -1]) {
    const T = (l, to, st, o) => tower(s, to, st, l, nc, { side, ...o }), xs = inX(side), y0 = side > 0 ? 3.04 : 2.86;
    T([[1.9, 1.42, TZ0, TZ1, 0.07], ...(near ? [[2.32, 1.45, TZ0, TZ1, 0.07]] : []), [y0 - 0.03, 1.45, TZ0, TZ1, 0.07], ...(lo ? [] : [[y0, 1.425, TZ0 + 0.02, TZ1 - 0.02, 0.07]])], 'paint', tank, { top: side < 0 || lo ? { st: { col: ONE, k: 0.8, seam: 0.3, dust: 0.5 } } : null }); if (side < 0) T([[2.86, xs, TZ0 + 0.02, TZ1 - 0.02, 0.07], [3.04, xs, TZ0 + 0.02, TZ1 - 0.02, 0.07]], 'paint', lack);
    const xt = xs - (side > 0 ? 0.045 : 0.01), W = S('grey', { k: 1.05, rough: 0.6 }), D = S('grey', { k: 0.45, rough: 0.8 }), open = [[3.04, xt, TZ0 + 0.03, TZ1 - 0.03, 0.06], [3.5, xt + 0.05, TZ0 - 0.02, TZ1 + 0.03, 0.06]]; T(open, 'rest', W);
    if (!lo) { T(open.map(([y, x, a, b, q]) => [y, x - 0.03, a + 0.03, b - 0.03, q]), 'rest', D, { inward: true }); const o = ring(open[1], nc), i = ring([3.5, xt + 0.02, TZ0 + 0.01, TZ1, 0.06], nc), q = side < 0 ? p => [-p[0], p[1], p[2]] : p => p.slice(0, 3); for (let k = 0; k < o.length - 1; k++) face(s, 'rest', [o[k], o[k + 1], i[k + 1], i[k]].map(q), W, [0, 1, 0], M); if (near) for (const z of [3.05, 3.68, 4.3]) bar(s, 'rest', S('grey', { k: 0.8 }), [side * (xt + 0.012), 3.05, z], [side * (xt + 0.06), 3.49, z], 0.05, 0.03, { ref: [0, 0, 1], mirror: false }); }
  }
  { // залишок зерна в бункері
    const nx = near ? 10 : lo ? 1 : 5, nz = near ? 12 : lo ? 1 : 5, y = (u, v) => (lo ? 3.44 : 3.12 + 0.22 * Math.max(0, 1 - Math.hypot((u - 0.5) * 2, (v - 0.5) * 2) ** 1.4) + (near ? 0.01 * Math.sin(u * 40 + v * 17) * Math.sin(v * 53) : 0)), q = sheet(range(nz + 1, i => range(nx + 1, j => { const u = j / nx, v = i / nz; return [lerp(1.42, -1.09, u), y(u, v), lerp(TZ0 + 0.02, TZ1 - 0.02, v)]; }))); s.mesh('rest', q.V, q.T, v => S('grain', { k: 0.88 + 0.12 * Math.sin(v[0] * 23 + v[2] * 31) }), M);
  }
  // ── моторний відсік: заокруглений верх, жалюзі, сітка радіатора, вихлоп, повітрозабірник ──
  const EZ = TZ1 - 0.12;
  tower(s, 'paint', v => ({ ...lack(v), k: 0.95, dust: 0.26, seam: near ? Math.abs(v[2] - 5.0) + 0.3 : 0.3 }), near ? [[1.95, 1.43, EZ, DZ1, 0.07], [2.7, 1.435, EZ, DZ1, 0.07], [2.79, 1.42, EZ, DZ1 - 0.01, 0.07], [2.845, 1.38, EZ, DZ1 - 0.02, 0.07], [DY, 1.31, EZ, DZ1 - 0.03, 0.07]] : lo ? [[2.0, 1.43, EZ, DZ1, 0], [DY, 1.4, EZ, DZ1, 0]] : [[1.95, 1.43, EZ, DZ1, 0.07], [2.76, 1.43, EZ, DZ1, 0.07], [DY, 1.33, EZ, DZ1 - 0.03, 0.07]], nc, { top: {} });
  if (!lo) {
    { // обертовий сітчастий барабан радіатора праворуч – упізнавана деталь комбайна
      const y = 2.36, z = 5.6, q = 0.43, g = near ? 24 : 10, x = 1.52, u = UV.mesh, um = (u[0] + u[2]) / 2, vm = (u[1] + u[3]) / 2, uh = (u[2] - u[0]) * 0.48, C = i => { const a = i / g * Math.PI * 2; return [Math.cos(a), Math.sin(a)]; }; s.cyl('rest', S('plastic', { k: 1.4 }), q, 0.12, 'x', 1.47, y, z, { ...M, seg: g, open: true }); if (near) s.geo('rest', new THREE.TorusGeometry(q, 0.022, 5, g).rotateY(HP), S('plastic', { k: 1.8 }), { ...M, at: [x, y, z] });
      for (let i = 0; i < g; i += 2) { const c = [[0, 0], C(i + 2), C(i + 1), C(i)]; s.quad('rest', c.map(p => [x + 0.01, y + p[1] * q, z + p[0] * q]), S('white', { col: [0.75, 0.75, 0.75], rough: 0.6 }), { ...M, n: [1, 0, 0], uv: c.map(p => [um + p[0] * uh, vm + p[1] * uh]) }); } if (near) { s.box('rest', S('plastic', { k: 1.8 }), 0.03, 0.06, q * 1.9, x + 0.03, y, z, { ...M, r: 0.012 }); s.cyl('rest', S('plastic', { k: 1.8 }), 0.07, 0.06, 'x', x + 0.03, y, z, { ...M, seg: 12 }); }
    }
    { const st = S('white', { col: [0.6, 0.6, 0.6], rough: 0.7 }), x = -1.438; s.decal([[x, 2.36, 5.08], [x, 2.36, 6.12], [x, 2.7, 6.12], [x, 2.7, 5.08]], UV.mesh, st, { n: [-1, 0, 0] }); if (near) for (const y of [2.34, 2.72]) s.box('rest', S('plastic', { k: 1.6 }), 0.02, 0.03, 1.1, -1.44, y, 5.6, M); }
    s.cyl('rest', S('iron', { k: 0.9 }), 0.085, 0.5, 'y', 0.62, DY + 0.24, 5.2, { ...M, seg: near ? 14 : 6 }); s.tube('rest', S('galv', { k: 0.6 }), [[0.62, DY + 0.45, 5.2], [0.62, DY + 0.66, 5.2], [0.62, DY + 0.76, 5.26], [0.62, DY + 0.79, 5.36]], 0.048, { ...M, n: near ? 8 : 3, seg: near ? 10 : 5 });
    s.cyl('rest', S('plastic'), 0.07, 0.3, 'y', -0.35, DY + 0.14, 5.3, { ...M, seg: near ? 12 : 6, open: true }); s.cyl('rest', S('plastic', { k: 1.4 }), 0.15, 0.14, 'y', -0.35, DY + 0.34, 5.3, { ...M, r2: 0.13, seg: near ? 16 : 7 });
    const G = S('galv', { k: 0.8 }), t = { ...M, n: near ? 14 : 4, seg: near ? 7 : 3, tension: 0.1 }; s.tube('rest', G, [[1.26, DY - 0.03, 5.0], [1.27, DY + 0.5, 5.02], [1.27, DY + 0.52, 6.2], [1.22, DY + 0.52, 6.26], [-0.5, DY + 0.52, 6.26], [-0.52, DY - 0.03, 6.26]], 0.018, t); for (const [x, z] of [[1.27, 5.64], [1.25, 6.23], [0.4, 6.26]]) bar(s, 'rest', G, [x, DY - 0.03, z], [x, DY + 0.51, z], 0.028, 0.028, { ...M, caps: false }); if (near) s.tube('rest', G, [[1.265, DY + 0.26, 5.0], [1.265, DY + 0.26, 6.2], [1.2, DY + 0.26, 6.26], [-0.51, DY + 0.26, 6.26]], 0.013, t);
  }
  // ── бічні щитки: опуклий профіль, підштамповка, край обходить колеса ──
  const crown = y => XS - 0.05 * smooth(1.6, 2.35, y) - 0.03 * smooth(1.35, 1.0, y) - (lo ? 0 : 0.02 * smooth(1.52, 1.56, y) * smooth(1.86, 1.82, y)), TOP = 2.26;
  // v – висота, м: вище 1,36 рядки рівні, тож підштамповка йде прямо, а не повторює арку
  const vs = near ? [1.07, 1.085, 1.2, 1.36, 1.515, 1.565, 1.69, 1.815, 1.865, 2.0, 2.12, 2.245, TOP] : lo ? [1.07, TOP] : [1.07, 1.36, 1.51, 1.565, 1.815, 1.87, TOP];
  const A = (u, y) => [crown(y), y, lerp(frontEdge(y), 4.52, u)], B = (u, v) => { const z = lerp(4.56, DZ1, u), y = v < 1.36 ? lerp(rearLow(z), 1.36, (v - 1.07) / 0.29) : v; return [crown(y), y, z]; };
  if (lo) { for (const [P, n] of [[A, 1], [B, 2]]) for (let i = 0; i < n; i++) s.quad('paint', [P((i + 1) / n, 1.07), P(i / n, 1.07), P(i / n, TOP), P((i + 1) / n, TOP)], [1.07, 1.07, 2.2, 2.2].map(y => lack([0, y, 3])), { n: [1, 0, 0] }); }
  else { panel(s, 'paint', lack, A, near ? [0, 0.01, 0.99, 1] : [0, 1], vs); panel(s, 'paint', lack, B, near ? [0, 0.01, 0.35, 0.44, 0.54, 0.66, 0.78, 0.89, 0.99, 1] : [0, 0.3, 0.45, 0.6, 0.75, 1], vs); }
  if (!lo) {   // світла смуга, ручки, котафоти, щілина над щитками
    for (const [z0, z1, n] of [[2.58, 4.48, 1], [4.6, 5.12, 1], [6.08, 6.28, 1]]) for (let i = 0; i < n; i++) { const y = 2.02, h = 0.045; face(s, 'rest', [[crown(y - h) + 0.007, y - h, z0], [crown(y - h) + 0.007, y - h, z1], [crown(y + h) + 0.007, y + h, z1], [crown(y + h) + 0.007, y + h, z0]], S('ivory'), [1, 0.08, 0]); }
    if (near) for (const z of [2.9, 4.3, 4.76]) { s.box('rest', S('gloss'), 0.012, 0.07, 0.16, crown(1.7) + 0.004, 1.7, z); s.box('rest', S('plastic', { k: 1.6 }), 0.02, 0.022, 0.13, crown(1.7) + 0.018, 1.705, z, { r: 0.008 }); }
    for (const z of [3.2, 4.4, 4.7]) face(s, 'rest', [[crown(1.16) + 0.004, 1.13, z], [crown(1.16) + 0.004, 1.13, z + 0.1], [crown(1.19) + 0.004, 1.18, z + 0.1], [crown(1.19) + 0.004, 1.18, z]], S('amber', { lamp: 5 }), [1, 0, 0]);
  }
  // ── соломотряс: похила спина, під нею подрібнювач із розкидачем ──
  if (lo) slab(s, 'paint', lack, [[6.28, 1.24], ...[0, 3, 5, 8].map(i => hoodPath[i]), [7.94, 1.3]], 1.22, 0);
  else {
    loaf(s, 'paint', lack, hoodPath, hoodBase, hoodX, 0.11, near ? 4 : 2); const st = S('white', { col: [0.6, 0.6, 0.6], rough: 0.7 });   // ґратка на кормі, світла смуга
    const q = [[0.7, 7.668, 2.33], [-0.42, 7.668, 2.33], [-0.42, 7.752, 2.06], [0.7, 7.752, 2.06]].map(([x, z, y]) => [x, y, z + 0.012]); s.decal([q[2], q[3], q[0], q[1]], [UV.mesh[0], UV.mesh[1], UV.mesh[2], lerp(UV.mesh[1], UV.mesh[3], 0.5)], st);
    for (const [a, b] of [[0, 1], [2, 3]]) bar(s, 'rest', S('plastic', { k: 1.6 }), q[a], q[b], 0.03, 0.035, { ref: [0, 1, 0], mirror: false, caps: false }); for (const [a, b] of [[1, 2], [3, 0]]) bar(s, 'rest', S('plastic', { k: 1.6 }), q[a], q[b], 0.035, 0.03, { mirror: false });
    face(s, 'rest', [[hoodX(6.36) + 0.005, 1.975, 6.36], [hoodX(7.3) + 0.005, 1.975, 7.3], [hoodX(7.3) + 0.005, 2.065, 7.3], [hoodX(6.36) + 0.005, 2.065, 6.36]], S('ivory'), [1, 0, 0]);
  }
  face(s, 'rest', [[0, 1.27, 6.3], [1.25, 1.27, 6.3], [1.16, 1.3, 7.96], [0, 1.3, 7.96]], S('under'), [0, -1, 0]); if (!lo) face(s, 'rest', [[0, 1.0, DZ1 - 0.02], [1.42, 1.22, DZ1 - 0.02], [1.42, 2.24, DZ1 - 0.02], [0, 2.24, DZ1 - 0.02]], S('frame'), [0, 0, 1]);
  slab(s, 'rest', S('iron', { k: 0.9 }), [[7.0, 1.3], [7.94, 1.3], [8.08, 1.04], [7.9, 0.93], [7.1, 0.97]], 1.02, r(0.025)); if (near) for (let i = -5; i <= 5; i++) s.box('rest', S('iron', { k: 1.5 }), 0.012, 0.2, 0.22, i * 0.18 + 0.02, 1.08, 8.0, { ...M, rot: [0.5, i * 0.07, 0] }); if (!lo) s.box('rest', S('rubber'), 1.9, 0.26, 0.015, 0, 0.84, 7.96, { ...M, rot: [0.12, 0, 0] });
  // ── вивантажувальний шнек, складений назад уздовж лівого борту ──
  { const P = { col: ONE, k: 0.95, seam: 0.3, dust: 0.22 }, g = near ? 16 : lo ? 5 : 9, z0 = 3.0, z1 = 7.42; s.geo('paint', new THREE.CylinderGeometry(AR, AR, z1 - z0, g, near ? 6 : 1, true).rotateX(HP), P, { ...M, at: [AX, AY, (z0 + z1) / 2] });
    if (lo) { s.geo('rest', new THREE.CircleGeometry(AR, 5), S('rubber'), { ...M, at: [AX, AY, z1] }); s.geo('paint', new THREE.CircleGeometry(AR, 5).rotateY(Math.PI), P, { ...M, at: [AX, AY, z0] }); }
    else {
      const e = near ? 8 : 4; s.tube('paint', P, [[AX, 2.8, 2.72], [AX, 2.93, 2.73], [AX, 3.04, 2.82], [AX, AY, z0 + 0.06]], AR * 0.91, { ...M, n: e, seg: g, tension: 0.5 }); s.tube('rest', S('rubber', { k: 1.4 }), [[AX, AY, z1 - 0.02], [AX, AY - 0.005, 7.56], [AX, AY - 0.07, 7.74], [AX, AY - 0.24, 7.86]], AR * 1.03, { ...M, n: e, seg: g, tension: 0.5 }); s.geo('rest', new THREE.CircleGeometry(AR, g), S('well'), { ...M, at: [AX, AY - 0.225, 7.85], rot: [0.95, 0, 0] });
      for (const z of near ? [z0 + 0.03, 5.15, z1 - 0.03] : [5.15]) s.cyl('rest', S('galv', { k: 0.8 }), AR + 0.025, 0.04, 'z', AX, AY, z, { ...M, seg: g }); s.box('rest', S('frame', { k: 1.5 }), 0.22, 0.16, 0.08, AX + 0.01, 2.9, 6.05, M); for (const z of [7.1, 7.24]) if (near) s.cyl('rest', S(z < 7.2 ? 'white' : 'red', { lamp: z < 7.2 ? 0 : 6 }), AR + 0.004, 0.13, 'z', AX, AY, z, { ...M, seg: g, open: true });
    } }
  // ── корма: траверса з ліхтарями, номер, щитки габариту, трикутник тихохідного транспорту, драбина ──
  const zb = 8.09, lamp = (x0, x1, m, l) => (lo ? face(s, 'rest', [[x0, 1.29, zb + 0.05], [x1, 1.29, zb + 0.05], [x1, 1.45, zb + 0.05], [x0, 1.45, zb + 0.05]], S(m, { lamp: l }), [0, 0, 1]) : s.box('rest', S(m, { lamp: l }), x1 - x0 - 0.008, 0.14, 0.045, (x0 + x1) / 2, 1.37, zb + 0.055, { r: r(0.012) }));
  if (lo) face(s, 'rest', [[0, 1.3, zb], [1.2, 1.3, zb], [1.2, 1.44, zb], [0, 1.44, zb]], S('frame'), [0, 0, 1]); else { s.box('rest', S('frame', { k: 1.3 }), 2.44, 0.11, 0.07, 0, 1.37, zb, { ...M, r: r(0.015) }); s.box('rest', S('plastic'), 0.46, 0.175, 0.03, 0.985, 1.37, zb + 0.04, { r: r(0.01) }); }
  lamp(1.05, 1.2, 'amber', 4); lamp(0.88, 1.05, 'red', 2); if (!lo) lamp(0.78, 0.88, 'lens', 0); plate(s, 1.37, zb + 0.037, 1, near);
  { const x0 = 1.17, x1 = 1.45, y0 = 1.52, y1 = 1.94, z = 8.02, Q = (p, st, o = 0.013) => face(s, 'rest', p.map(([u, v]) => [lerp(x0, x1, u), lerp(y0, y1, v), z + o]), st, [0, 0, 1]);   // біло-червоний габаритний щиток
    if (!lo) { s.box('rest', S('galv', { k: 0.6 }), x1 - x0 + 0.02, y1 - y0 + 0.02, 0.016, (x0 + x1) / 2, (y0 + y1) / 2, z); for (const y of [1.6, 1.86]) bar(s, 'rest', S('frame', { k: 1.4 }), [1.0, y, 7.86], [1.24, y, z - 0.01], 0.03, 0.03, { ref: [0, 1, 0], caps: false }); }
    Q([[0, 0], [1, 0], [1, 1], [0, 1]], S('white')); for (const p of lo ? [[[0, 0.25], [1, 0.6], [1, 0.95], [0, 0.6]]] : [[[0, 0], [0.45, 0], [1, 0.3], [1, 0.52], [0, 0]], [[0, 0.22], [1, 0.74], [1, 0.96], [0, 0.44]], [[0, 0.66], [0.65, 1], [0.22, 1], [0, 0.88]]]) Q(p, S('red', { k: 1.3, lamp: 6 }), 0.017); }
  const tri = (R, z, st) => { const p = [90, 210, 330].flatMap(a => (lo ? [0] : [-13, 13]).map(q => { const b = (a + q) * Math.PI / 180, k = lo ? 1 : 0.93; return [Math.cos(b) * R * k, 1.71 + Math.sin(b) * R * k, z]; })); face(s, 'rest', p, st, [0, 0, 1], M); };
  if (!lo) s.box('rest', S('galv', { k: 0.6 }), 0.06, 0.5, 0.02, 0, 1.65, zb - 0.01, M); tri(0.27, zb + 0.012, S('red', { lamp: 6 })); tri(0.185, zb + (lo ? 0.02 : 0.016), S('signal'));
  if (!lo) { const G = S('galv', { k: 0.8 }), P = hoodPath.slice(1), o = i => { const a = P[Math.max(0, i - 1)], b = P[Math.min(P.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [P[i][0] - (b[1] - a[1]) / l * 0.08, P[i][1] + (b[0] - a[0]) / l * 0.08]; }, Q = P.map((_, i) => o(i)); for (const x of [-0.98, -0.6]) s.tube('rest', G, Q.map(([z, y]) => [x, y, z]), 0.017, { ...M, n: near ? 14 : 5, seg: near ? 6 : 3 });
    for (let i = 0; i < 6; i++) { const k = 0.5 + i * 1.05, j = Math.floor(k), t = k - j, [z, y] = [lerp(Q[j][0], Q[j + 1]?.[0] ?? Q[j][0], t), lerp(Q[j][1], Q[j + 1]?.[1] ?? Q[j][1], t)]; s.box('rest', S('galv', { k: 0.7 }), 0.38, 0.025, 0.045, -0.79, y, z, M); } }
  return s;
}

/** Замкнений силует комбайна для карти тіней */
export function combineShadow() {
  const s = new Soup(L), st = { col: ONE }, T = (l, side) => tower(s, 'paint', st, l, 0, { side, top: {}, bottom: {} });
  slab(s, 'paint', st, [[0.14, 0.6], [0.14, 1.3], [1.9, 1.82], [1.9, 1.02]], 0.62, 0); slab(s, 'paint', st, [[1.5, 0.85], [1.5, 1.86], [6.4, 1.86], [6.4, 0.95]], 0.84, 0); T([[1.76, 0.8, 1.0, 2.34], [3.44, 0.85, 0.86, 2.34]]); T([[3.42, 0.95, 0.6, 2.42], [3.68, 0.86, 0.68, 2.36]]); T([[1.9, 1.42, TZ0, TZ1], [3.48, 1.43, TZ0, TZ1]], 1); T([[1.9, 1.42, TZ0, TZ1], [2.85, 1.42, TZ0, TZ1]], -1); T([[2.8, 1.1, TZ0, TZ1], [3.48, 1.1, TZ0, TZ1]], -1); T([[1.95, 1.4, TZ1, DZ1], [2.84, 1.36, TZ1, DZ1]]); T([[1.1, 1.44, 3.0, 6.28], [2.24, 1.42, 2.55, 6.28]]);
  slab(s, 'paint', st, [[6.2, 1.25], ...[0, 2, 4, 5, 7].map(i => [hoodPath[i][0], hoodPath[i][1] - 0.03]), [7.95, 1.25]], 1.18, 0); s.cyl('paint', st, 0.15, 4.9, 'z', AX, AY, 5.25, { ...M, seg: 8 }); T([[0.95, 1.0, 7.0, 7.95], [1.3, 1.0, 7.0, 8.0]]); s.box('paint', st, 0.62, 0.05, 1.46, 1.13, 1.87, 1.74);
  for (const w of combineWheels) if (w.m > 0) s.cyl('paint', st, w.r, w.r > 0.7 ? 0.52 : 0.36, 'x', w.x, w.y, w.z + L / 2, { seg: 14 }); return s.geometry('paint');
}

// ═══ Старий седан ═══
// Ряди перерізу q – як у car.js: 0–1 днище, 2–3 поріг, 6–7 бічне ребро, 10 поясна лінія, 11–12 бокове скло, 13 край даху (капота), 16 вісь
const OLD = {
  L: 4.1, zf: 0.73, zr: 3.1, R: 0.295, Ra: 0.342, yw: 0.305, track: 0.69, t0: 0.14, t1: 3.96, cowl: 1.2, head: 1.74, back: 3.0, deck: 3.38,
  H: [[0.14, 0.812], [0.4, 0.848], [0.8, 0.88], [1.2, 0.905, 1], [1.74, 1.384, 1], [1.95, 1.42], [2.35, 1.44], [2.75, 1.434], [3.0, 1.402, 1], [3.38, 0.965, 1], [3.7, 0.958], [3.96, 0.94]],
  drop: [[0.14, 0.022], [1.2, 0.024], [1.74, 0.034], [2.35, 0.046], [3.0, 0.042], [3.38, 0.022], [3.96, 0.022]],
  belt: [[0.14, 0.752], [0.5, 0.79], [1.2, 0.846], [2.35, 0.868], [3.38, 0.89], [3.96, 0.872]], crease: [[0.14, 0.66], [1.2, 0.69], [3.0, 0.712], [3.96, 0.715]], sill: [[0.14, 0.27], [0.6, 0.225], [3.3, 0.225], [3.96, 0.3]],
  xb: [[0.14, 0.715], [0.5, 0.742], [1.2, 0.752], [2.35, 0.756], [3.3, 0.75], [3.96, 0.722]], xr: [[0.14, 0.68], [0.5, 0.708], [1.2, 0.716], [1.45, 0.656], [1.74, 0.598], [2.35, 0.582], [3.0, 0.585], [3.2, 0.645], [3.38, 0.7], [3.96, 0.682]], W: [[0.14, 0.77], [0.5, 0.8], [1.2, 0.81], [3.0, 0.81], [3.96, 0.775]],
  bow: [[0.14, 0.03], [0.7, 0.06], [1.2, 0.11], [1.74, 0.07], [2.35, 0], [3.0, -0.05], [3.38, -0.08], [3.7, -0.04], [3.96, -0.02]],
  front: { y: 0.52, x: 0.6, n: 7, plan: x => 0.07 + 0.012 * Math.abs(x / 0.75) ** 3, lean: y => 0.35 * Math.max(0, 0.4 - y) }, rear: { y: 0.55, x: 0.6, n: 7, plan: x => 0.065 + 0.012 * Math.abs(x / 0.75) ** 3, lean: y => 0.3 * Math.max(0, 0.42 - y) },
  glassF: [[1.45, 0.9, 0.02], [1.8, 1.332, 0.04], [2.26, 1.348, 0.03], [2.26, 0.9, 0.02]], glassR: [[2.355, 0.9, 0.02], [2.355, 1.348, 0.03], [2.86, 1.336, 0.05], [2.965, 1.29, 0.05], [3.08, 0.905, 0.03]], vent: [1.655, 2.84],
  doors: [[[1.345, 0.262, 0.03], [1.33, 0.6, 0.15], [1.365, 0.87, 0.05], [1.78, 1.376, 0.06], [2.308, 1.388, 0.02], [2.308, 0.262, 0.03]], [[2.1, 0.262, 0], [2.1, 1.388, 0], [2.88, 1.374, 0.06], [3.01, 1.31, 0.07], [3.125, 0.89, 0.05], [3.09, 0.76, 0.08], [2.86, 0.66, 0.15], [2.72, 0.46, 0.12], [2.705, 0.262, 0.03]]],
  handles: [[2.19, 0.775], [2.98, 0.79]], fascia: [[-0.665, 0.545, 0.03], [0.665, 0.545, 0.03], [0.665, 0.755, 0.03], [-0.665, 0.755, 0.03]], lamp: [0.5, 0.65, 0.083], tail: [[0.535, 0.545, 0.015], [0.695, 0.545, 0.015], [0.695, 0.8, 0.015], [0.535, 0.8, 0.015]], plateR: 0.665, plateF: 0.335, bumper: 0.455
};
export const oldCarWheels = [[OLD.zf, 1], [OLD.zr, 0]].flatMap(([z, front]) => [1, -1].map(m => ({ x: m * OLD.track, y: OLD.R, z: z - OLD.L / 2, m, front, r: OLD.R, type: 'steel' })));

function oldShell(soft = false) {
  const c = OLD, f = {}; for (const k of ['H', 'drop', 'belt', 'xb', 'xr', 'W', 'crease', 'sill', 'bow']) f[k] = curve(c[k]);
  const keys = t => { const W = f.W(t), H = f.H(t), dr = f.drop(t), yb = f.belt(t), xb = f.xb(t), xr = f.xr(t), yc = f.crease(t), ys = f.sill(t), yr = H - dr, h = clamp((yr - yb) / 0.4, 0, 1), q = 0.01 * h, roof = k => H - dr * k ** 3;
    return [[0, ys - 0.01], [0.45, ys - 0.01], [W - 0.12, ys - 0.005], [W - 0.04, ys + 0.014], [W - 0.016, ys + 0.08], [W - 0.004, lerp(ys + 0.08, yc, 0.55)], [W, yc - 0.035], [W, yc], [W - 0.016, lerp(yc, yb, 0.4)], [xb + 0.014, yb - 0.018], [xb, yb], [lerp(xb, xr, 0.45) + q, lerp(yb, yr, lerp(0.6, 0.45, h))], [lerp(xb, xr, 0.92) + q * 0.6, lerp(yb, yr, lerp(0.92, 0.93, h))], [xr, yr], [xr * 0.93, roof(0.93)], [xr * 0.5, roof(0.5)], [0, H]]; };
  const flare = (z, y, q, x) => { if (q < 2.5 || q > 9 || x < 0.6) return 0; let d = 0; for (const zw of [c.zf, c.zr]) { const r = Math.hypot(z - zw, y - c.yw) - c.Ra; if (r < 0.06) d += 0.009 * (1 - smooth(0, 0.06, Math.max(0, r))); } return d; };
  const sh = createShell({ L: c.L, keys, sharp: soft ? [] : [7, 10], bow: f.bow, wr: 0.9, t0: c.t0, t1: c.t1, front: c.front, rear: c.rear, flare }); sh.f = f; return sh;
}
const OLOD = { near: { nf: 7, nr: 7, step: 0.17, rows: [0, 0, 1, 1, 2, 2, 1, 1, 1, 1, 2, 1, 1, 1, 1, 2], tol: 0.0013, ang: 0.075 }, hi: { nf: 5, nr: 5, step: 0.22, rows: [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], tol: 0.0075, ang: 0.28 } };
/** Хромований бампер: профіль [виступ, висота] уздовж дуги в плані. dir −1 – передній */
function bumper(s, z0, y, dir, near, lo) {
  const path = near ? [[0, 0], [0.4, 0.004], [0.62, 0.014], [0.71, 0.034], [0.772, 0.074], [0.806, 0.13], [0.818, 0.2], [0.82, 0.4]] : lo ? [[0, 0], [0.7, 0.02], [0.82, 0.14], [0.82, 0.34]] : [[0, 0], [0.6, 0.012], [0.74, 0.05], [0.81, 0.14], [0.82, 0.4]], prof = near ? [[-0.02, -0.052], [0.012, -0.056], [0.03, -0.044], [0.036, -0.02], [0.036, 0.02], [0.03, 0.044], [0.012, 0.056], [-0.02, 0.052]] : lo ? [[0.02, -0.055], [0.02, 0.055]] : [[-0.02, -0.054], [0.028, -0.046], [0.036, 0], [0.028, 0.046], [-0.02, 0.054]];
  const N = path.map((_, i) => { const a = path[Math.max(0, i - 1)], b = path[Math.min(path.length - 1, i + 1)], l = Math.hypot(b[0] - a[0], b[1] - a[1]); return [(b[1] - a[1]) / l, -(b[0] - a[0]) / l]; });
  const put = (P, st) => { const q = P.map(p => path.map(([x, z], i) => { const nz = N[i][1], nx = N[i][0]; return [x + nx * p[0], y + p[1], z + nz * p[0]]; })), G = path.map((_, i) => q.map(r => r[i])), W = G.map(r => r.map(([x, v, z]) => [x, v, dir < 0 ? z0 + z : z0 - z])); const g = sheet(dir < 0 ? W : W.reverse()); for (let k = 0; k < g.V.length; k++) if (g.V[k][0] < 1e-9) { g.V[k][3] = 0; const l = Math.hypot(g.V[k][4], g.V[k][5]) || 1; g.V[k][4] /= l; g.V[k][5] /= l; } s.mesh('rest', g.V, g.T, st); };
  put(prof, S('chrome', { k: 0.92 })); if (!lo) put(near ? [[0.034, -0.014], [0.043, -0.01], [0.043, 0.01], [0.034, 0.014]] : [[0.043, -0.013], [0.043, 0.013]], S('rubber'));
  if (!lo) { const zc = z0 + dir * 0.022; s.box('rest', S('chrome', { k: 0.9 }), 0.045, 0.15, 0.06, 0.34, y + 0.005, zc, { r: near ? 0.016 : 0 }); if (near) s.box('rest', S('rubber'), 0.026, 0.11, 0.02, 0.34, y + 0.005, zc + dir * 0.026, { r: 0.006 }); }
}
/** Знос і затінення лаку: дах, капот і багажник трохи припорошені – фарба вицвіла, а не блищить як нова */
const oldPaint = gap => v => { const c = OLD, [x, y, z, , ny] = v, a = Math.min(Math.hypot(z - c.zf, y - c.yw), Math.hypot(z - c.zr, y - c.yw)) - c.Ra, beh = Math.exp(-(((z - c.zf - 0.55) / 0.3) ** 2)) + Math.exp(-(((z - c.zr - 0.55) / 0.3) ** 2)); return { col: ONE, k: (0.45 + 0.55 * smooth(0.18, 0.5, y + ny * 0.25)) * (0.82 + 0.18 * smooth(0, 0.06, a + (y > 0.8 || x < 0.5 ? 1 : 0))), seam: gap ? gap(v) : 0.3, dust: clamp(smooth(0.6, 0.22, y) * (0.42 + 0.6 * beh) + 0.07 + 0.2 * smooth(0.5, 0.95, ny), 0, 1) }; };

export function buildOldCar(kind, detail) {
  const c = OLD, near = detail === 'near', s = new Soup(c.L), sh = oldShell(!near), f = sh.f; if (detail === 'lo') return lowOld(c, sh, s);
  const lod = OLOD[detail], { V, T } = sh.grid(stations(sh.S, lod.nf, spread([c.t0, c.zf, near ? [c.cowl] : c.cowl, c.head, 2.35, near ? [c.back] : c.back, near ? [c.deck] : c.deck, c.t1], lod.step), lod.nr), countRows(lod.rows)), ray = caster(V.map(v => [...v]), T), K = new Skin(V, T);
  const F = features({ s, K, ray, f, L: c.L, near }), { fine, take, rest, on, back, side, window, bars, strip } = F, box = (v, zw) => Math.hypot(v[2] - zw, v[1] - c.yw), sill = v => f.sill(clamp(v[2], c.t0, c.t1)), fr = v => v[2] < 0.35, rr = v => v[2] > c.L - 0.35;
  // арки, днище
  for (const zw of [c.zf, c.zr]) { K.take(v => (v[6] > 9.5 ? 1 : Math.max(box(v, zw) - c.Ra, 0.55 - v[0])), null, { snap: 0.2, round: 2, chord: near ? 0.045 : 0.07 }); K.hole(v => v[0] > 0.57 && Math.abs(box(v, zw) - c.Ra) < 0.02, E => archWell(s, V, E, zw, c.yw, c.Ra, 0.5, near)); }
  K.take(v => Math.max(v[6] - 2.4, v[1] - sill(v) - 0.03), rest(S('under')), { snap: 0, fine: 0.2 });
  // бокове скло: окремі шибки в хромованих рамках, кватирки, середня стійка кольору кузова
  for (const [P, zs, w, z1] of [[c.glassF, c.vent[0], 0.1, 1.165], [c.glassR, c.vent[1], 0, 1.332]]) {
    const d = poly(P, 0.02, near ? 4 : 2); window(v => (v[6] < 9.7 || v[6] > 13.6 ? 1 : d(v[2], v[1])), GLASS.tint, { rim: 0.012, split: [[v => v[2] - zs - w * (v[1] - 1.1), 0.008]], wallDir: [-0.012, 0, 0], round: near ? 2 : 1, chord: near ? 0.035 : 0.06, fine: near ? 0.085 : 0.17, snap: 0.12 });
    // кант – окремий прут по поверхні: край шибки рівний за будь-якої сітки
    const A = d.line, E = A.flatMap((p, i) => { const q = A[(i + 1) % A.length], n = Math.max(1, Math.round(Math.hypot(q[0] - p[0], q[1] - p[1]) / (near ? 0.13 : 0.3))); return range(n, k => [lerp(p[0], q[0], k / n), lerp(p[1], q[1], k / n)]); }).map(([z, y]) => [side(z, y).p[0] + 0.002, y, z]), C = S('chrome', { k: 0.85 }), h = near ? 0.0075 : 0.01, V = [], T = [], m = E.length, mid = E.reduce((q, p) => [q[0] + p[1] / m, q[1] + p[2] / m], [0, 0]);
    E.forEach((p, i) => { const a = E[(i + m - 1) % m], b = E[(i + 1) % m]; let e = unit([0, b[2] - a[2], a[1] - b[1]]); if (e[1] * (p[1] - mid[0]) + e[2] * (p[2] - mid[1]) < 0) e = e.map(v => -v); for (const [o, x, n] of near ? [[1, -0.002, [0.5, 0.86]], [0.45, 0.006, [0.95, 0.3]], [-0.45, 0.006, [0.95, -0.3]], [-1, -0.004, [0.5, -0.86]]] : [[1, 0.004, [1, 0.2]], [-1, 0.004, [1, -0.2]]]) V.push([p[0] + x, p[1] + e[1] * h * o, p[2] + e[2] * h * o, n[0], e[1] * n[1], e[2] * n[1]]); });
    const k = near ? 4 : 2; for (let i = 0; i < m; i++) for (let j = 0; j < k - 1; j++) { const a = i * k + j, b = (i + 1) % m * k + j, q = cross(sub(V[b], V[a]), sub(V[a + 1], V[a])), f = q[0] * V[a][3] + q[1] * V[a][4] + q[2] * V[a][5] > 0; T.push(...(f ? [[a, b, a + 1], [b, b + 1, a + 1]] : [[a, a + 1, b], [b, a + 1, b + 1]])); } s.mesh('rest', V, T, C);
    const z0 = P[0][1] + 0.01, at = y => [side(zs + w * (y - 1.1), y).p[0] + 0.003, y, zs + w * (y - 1.1)]; if (near) bar(s, 'rest', C, at(z0), at(z1), 0.013, 0.012, { ref: [0, 0, 1], caps: false });
  }
  // лобове й заднє скло: хромований кант, гумовий ущільнювач
  K.take(v => (v[6] < 11 ? 1 : Math.max(c.cowl - 0.06 - v[7], v[7] - c.cowl - 0.012, v[0] - 0.56)), rest(S('plastic', { k: 0.7 })));
  for (const [t0, t1, edge] of [[c.cowl + 0.018, c.head - 0.012, 0.034], [c.back + 0.03, c.deck - 0.03, 0.05]]) {
    const P = v => smax(smax((t0 - v[7]) * 1.12, (v[7] - t1) * 1.12, 0.05), v[0] - f.xr(v[7]) + edge, 0.05), q = K.take(v => (v[6] < 11.5 || v[7] < t0 - 0.2 || v[7] > t1 + 0.2 ? 1 : P(v)), null, { fine: near ? 0.12 : 0.2 }); let g = q.in; for (const [w, m] of near ? [[0.01, 'chrome'], [0.026, 'rubber']] : [[0.02, 'rubber']]) { const a = cut(V, g, v => P(v) + w); K.put(a.out, rest(S(m, { k: 0.9 }))); g = a.in; } K.put(g, T => s.mesh('glass', V, T, GLASS.tint));
  }
  /** Утоплена ніша в хромованій рамці */
  const framed = (fn, where, w, depth, dir, floor) => { const g = v => (where(v) ? fn(v[0], v[1]) : 1), q = K.take(g, null, { fine }), a = cut(V, q.in, v => g(v) + w), sf = [0, 0, dir * depth]; K.put(a.out, rest(S('chrome', { k: 0.9 }))); K.put(a.in, (T, E) => { s.mesh('rest', V, T, floor, { shift: () => sf }); s.wall('rest', V, E, v => [v[0], v[1], v[2] + sf[2]], S('gloss')); }); };
  { // передок: темна решітка з тонкими планками, круглі фари, покажчики по краях
    framed(poly(c.fascia, 0.03, near ? 4 : 2), fr, 0.012, 0.035, 1, S('well')); const z = on(0, 0.65, 0), n = near ? 7 : 4, [lx, ly, lr] = c.lamp, y0 = 0.572, y1 = 0.728;
    for (let i = 0; i < n; i++) { const y = lerp(y0, y1, i / (n - 1)); if (near) s.box('rest', S('satin'), 0.77, 0.009, 0.022, 0, y, z + 0.018, M); else s.quad('rest', [[0.385, y - 0.007, z + 0.012], [-0.385, y - 0.007, z + 0.012], [-0.385, y + 0.007, z + 0.012], [0.385, y + 0.007, z + 0.012]], S('satin'), M); } if (near) for (const x of [0, 0.19]) s.box('rest', S('plastic', { k: 1.6 }), 0.012, 0.17, 0.012, x, 0.65, z + 0.024, x ? {} : M);
    face(s, 'rest', [[0.395, 0.562, z + 0.014], [0.598, 0.562, z + 0.014], [0.598, 0.738, z + 0.014], [0.395, 0.738, z + 0.014]], S('satin', { k: 0.55 }), [0, 0, -1]);
    const seg = near ? 20 : 9, La = (pts, st) => s.geo('rest', new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), st, { at: [lx, ly, z], rot: [-HP, 0, 0] });   // вісь Y токарного тіла дивиться вперед
    if (near) La([[lr, -0.014], [lr, 0.006], [lr * 0.95, 0.013], [lr * 0.86, 0.007]], S('chrome')); else La([[lr, -0.014], [lr, 0.008], [lr * 0.86, 0.004]], S('chrome')); La([[lr * 0.87, 0.004], [lr * 0.6, 0.019]], S('lens', { k: 0.6, rough: 0.07, lamp: 1.25 })); La(near ? [[lr * 0.6, 0.019], [lr * 0.32, 0.026], [0.0005, 0.029]] : [[lr * 0.6, 0.019], [0.0005, 0.028]], S('lens', { k: 0.85, rough: 0.07, lamp: 1 }));
    s.box('rest', S('amber', { lamp: 4 }), 0.044, 0.15, 0.03, 0.625, 0.65, z + 0.012, { r: near ? 0.008 : 0 });
  }
  { // корма: стоячі ліхтарі, номер у ніші, хромована накладка на кришці, замок
    const tl = poly(c.tail, 0.015, near ? 3 : 0); framed((x, y) => tl(x, y), rr, 0.01, 0.012, -1, S('redDark')); const o = near ? -0.006 : 0.002, B = (y0, y1, m, lamp) => strip(y0, y1, 0.55, 0.68, S(m, { lamp }), o, 1, near ? 3 : 2); B(0.722, 0.786, 'amber', 4); B(0.622, 0.717, 'red', 2); B(0.56, 0.617, 'lens', 0); if (near) for (const y of [0.648, 0.67, 0.692]) strip(y - 0.002, y + 0.002, 0.55, 0.68, S('redDark'), -0.008, 1, 1);
    const p = poly([[-0.32, c.plateR - 0.078, 0.01], [0.32, c.plateR - 0.078, 0.01], [0.32, c.plateR + 0.078, 0.01], [-0.32, c.plateR + 0.078, 0.01]], 0, near ? 3 : 0); take(v => (rr(v) ? p(v[0], v[1]) : 1), { fine, depth: 0.02, dir: [0, 0, -1], wall: S('gloss'), floor: S('plastic') });
    strip(0.765, 0.785, 0.0, 0.5, S('chrome', { k: 0.85 }), -0.008, 1, near ? 4 : 2); if (near) { const z = back(0, 0.835, 0); s.cyl('rest', S('chrome'), 0.016, 0.014, 'z', 0, 0.835, z + 0.006, { ...M, seg: 12 }); for (const x of [0.12]) s.box('rest', S('chrome', { k: 0.8 }), 0.06, 0.022, 0.03, x, c.plateR + 0.07, back(x, c.plateR + 0.07, -0.006)); }
  }
  // зазори: двері, капот, кришка багажника, лючок бака
  const seam = fn => K.seam(fn, { snap: 0.2 }), D = c.doors.map(d => poly(d, 0.03, near ? 5 : 3)); D.forEach((d, i) => seam(v => { if (v[6] < 2.6 || v[6] > 13.4) return 0.3; const q = d(v[2], v[1]); return i ? Math.max(q, -D[0](v[2], v[1])) : q; }));
  seam(v => (v[6] < 9.5 || v[7] > 1.5 ? 0.3 : smax(Math.max(c.t0 + 0.012 - v[7], v[7] - c.cowl + 0.045), v[0] - 0.955 * f.xr(clamp(v[7], c.t0, c.cowl)), 0.03))); seam(v => (v[7] < c.deck - 0.2 ? 0.3 : Math.max(0.525 - v[1], smax(c.deck + 0.022 - v[7], v[0] - (rr(v) && v[1] < 0.84 ? 0.52 : lerp(0.52, 0.67, smooth(0.83, 0.92, v[1]))), 0.03))));
  const shade = oldPaint(v => K.gap(v)); K.finish(lod.tol, lod.ang, T => s.mesh('paint', V, T, shade), shade, near ? 0.05 : 0.14);

  // ── навісне: бампери, молдинг, водостоки, ручки, дзеркала, двірники, антена, вихлоп ──
  bumper(s, 0.038, c.bumper, -1, near); bumper(s, c.L - 0.038, c.bumper, 1, near);
  { const y = z => f.crease(clamp(z, c.t0, c.t1)) + 0.012, Z = [[0.2, 1.325], [1.35, 2.302], [2.315, 3.09], [3.11, 3.9]]; for (const [a, b] of Z) { const n = near ? 5 : 2, P = steps(a, b, n).map(z => [[z, side(z, y(z) - 0.011).p[0]], [z, side(z, y(z) + 0.011).p[0]]]), o = near ? 0.009 : 0.013, q = sheet(P.map(([p, t], i) => { const u = y(p[0]); return near ? [[p[1] - 0.004, u - 0.011, p[0]], [p[1] + o, u - 0.007, p[0]], [t[1] + o, u + 0.007, p[0]], [t[1] - 0.004, u + 0.011, p[0]]] : [[p[1] + o, u - 0.012, p[0]], [t[1] + o, u + 0.012, p[0]]]; })); s.mesh('rest', q.V, q.T, S('chrome', { k: 0.88 })); } }
  { const o = [0, 0, 0], P = (near ? [1.3, 1.45, 1.6, 1.74, 1.95, 2.35, 2.75, 2.95, 3.06, 3.2, 3.33] : [1.3, 1.74, 2.0, 2.75, 3.02, 3.33]).map(t => { sh.point({ t }, 12.86, o); return [o[0] + 0.007, o[1] + 0.004, o[2]]; }); s.tube('rest', S('chrome', { k: 0.8 }), P, near ? 0.0075 : 0.009, { n: near ? 24 : 6, seg: near ? 5 : 3 }); }
  for (const [z, y] of c.handles) { const x = side(z, y).p[0]; if (near) { s.box('rest', S('gloss', { k: 1.4 }), 0.008, 0.04, 0.12, x, y, z); s.box('rest', S('chrome'), 0.018, 0.02, 0.15, x + 0.022, y + 0.004, z, { r: 0.007 }); for (const d of [-0.062, 0.062]) s.box('rest', S('chrome', { k: 0.8 }), 0.026, 0.026, 0.02, x + 0.011, y + 0.002, z + d); } else s.box('rest', S('chrome', { k: 0.9 }), 0.03, 0.024, 0.15, x + 0.013, y, z); }
  { const z = 1.56, y = 0.985, x = side(z, 0.885).p[0] + 0.095; s.box('rest', S('chrome', { k: 0.92 }), 0.15, 0.095, 0.045, x, y, z, { r: near ? 0.02 : 0 }); face(s, 'rest', [[x - 0.062, y - 0.036, z + 0.0245], [x + 0.062, y - 0.036, z + 0.0245], [x + 0.062, y + 0.036, z + 0.0245], [x - 0.062, y + 0.036, z + 0.0245]], S('bowlDark', { k: 1.6, rough: 0.05 }), [0, 0, 1]); bar(s, 'rest', S('chrome', { k: 0.8 }), [x - 0.1, 0.88, z - 0.02], [x - 0.025, y - 0.03, z - 0.005], 0.018, 0.018, { ref: [0, 0, 1], caps: false }); }
  plate(s, c.plateF, 0.022, -1, near, { n: near ? 4 : 2, tilt: 0 }); { const z = back(0, c.plateR, 0.012); plate(s, c.plateR, z, 1, near, { n: near ? 4 : 2 }); }
  s.box('rest', S('red', { lamp: 6 }), 0.09, 0.035, 0.012, 0.62, 0.365, back(0.62, 0.365, -0.004)); for (const z of [c.zr + 0.4]) s.box('rest', S('rubber'), 0.2, 0.24, 0.012, 0.69, 0.26, z);
  if (near) {
    const Q = (x, u) => { const t = c.cowl + 0.02 + u, b = f.bow(t) * (x / 0.9) ** 2; return [x, (ray.y(Math.abs(x), t + b)?.p[1] ?? f.H(t)) + 0.012, t + b]; }; for (const [x0, x1] of [[-0.42, 0.06], [0.1, 0.56]]) { rod(s, 'rest', S('satin', { k: 0.8 }), Q(x0, -0.03), Q(lerp(x0, x1, 0.55), 0.015), 0.0065, 4); s.tube('rest', S('rubber'), [Q(x0 + 0.03, 0.005), Q(lerp(x0, x1, 0.5), 0.02), Q(x1, 0.045)], 0.0065, { ...M, n: 6, seg: 4 }); }
    { const y = ray.y(0.66, 1.0)?.p[1] ?? 0.88; s.cyl('rest', S('chrome', { k: 0.8 }), 0.014, 0.025, 'y', -0.66, y + 0.008, 1.0, { ...M, seg: 8 }); rod(s, 'rest', S('satin'), [-0.66, y, 1.0], [-0.67, y + 0.52, 1.13], 0.0035, 4); }
    s.cyl('rest', S('iron', { k: 1.2 }), 0.021, 0.4, 'z', -0.44, 0.235, c.L - 0.24, { ...M, seg: 10, open: true }); s.cyl('rest', S('well'), 0.019, 0.02, 'z', -0.44, 0.235, c.L - 0.06, { ...M, seg: 8 });
  } else s.cyl('rest', S('iron', { k: 1.2 }), 0.024, 0.3, 'z', -0.44, 0.235, c.L - 0.2, { ...M, seg: 5 });
  for (const z of [c.zf, c.zr]) { if (near) s.box('rest', S('iron'), 0.05, 0.12, 0.07, c.track - 0.1, c.R, z + 0.1); s.cyl('rest', S('under'), 0.03, c.track * 2 - 0.1, 'x', 0, c.R, z, { ...M, seg: 5, open: true }); }
  // ── салон: дивани без підголівників, тонке кермо, літній водій у кашкеті, капелюх на полиці ──
  const y = 0.47, z = 2.12; for (const x of [-0.34, 0.34]) seat(s, x, z, y, near, { w: 0.52, mat: 'curtain', head: false }); s.box('rest', S('curtain', { k: 0.8 }), 1.16, near ? 0.14 : 0.1, 0.48, 0, y, z + 0.62, { ...M, r: near ? 0.05 : 0 }); s.box('rest', S('curtain', { k: 0.8 }), 1.16, 0.5, 0.13, 0, y + 0.27, z + 0.86, { ...M, r: near ? 0.05 : 0, rot: [-0.26, 0, 0] });
  s.box('rest', S('dash'), 1.3, 0.16, 0.36, 0, 0.82, c.cowl + 0.4, { ...M, r: near ? 0.04 : 0 }); s.box('rest', S('dash'), 1.2, 0.02, 0.36, 0, 0.9, 3.2, M); person(s, -0.34, 0.49, z - 0.02, near, { coat: 'grey', wheel: [-0.34, 0.87, z - 0.42] }); steering(s, -0.34, 0.88, z - 0.43, near, 0.19, -0.5);
  { const a = near ? 10 : 6, st = S('seatLight', { k: 0.8 }), hy = 0.49 + 0.79; s.geo('rest', new THREE.SphereGeometry(1, a, near ? 5 : 3, 0, Math.PI * 2, 0, 1.6), st, { ...M, at: [-0.34, hy, z + 0.075], scale: [0.105, 0.052, 0.125] }); if (near) { s.geo('rest', new THREE.CylinderGeometry(0.07, 0.075, 0.012, 10), st, { ...M, at: [-0.34, hy - 0.002, z - 0.035], scale: [1, 1, 0.7] }); const T = S('grain', { k: 1.2 }); s.cyl('rest', T, 0.15, 0.012, 'y', 0.26, 0.918, 3.2, { ...M, seg: 16 }); s.cyl('rest', T, 0.085, 0.08, 'y', 0.26, 0.96, 3.2, { ...M, r2: 0.075, seg: 14 }); s.cyl('rest', S('coat'), 0.088, 0.02, 'y', 0.26, 0.935, 3.2, { ...M, seg: 14, open: true }); } }
  return s;
}

/** Рівень low: плоскі грані за тими самими кривими – кутастому кузову це личить. Арки прорізано в боковині, шибки й лампи – латки на 12 мм перед лаком */
function lowOld(c, sh, s) {
  const f = sh.f, p = [0, 0, 0], P = (t, q, d = 0) => { sh.point({ t }, q, p); return [p[0] + d, p[1], p[2]]; }, paint = oldPaint(null), F = (to, pts, st, n, o) => face(s, to, pts, st, n, o), up = [0, 1, 0], zF = 0.085, zB = c.L - 0.08, dark = S('gloss');
  const arch = z => [[z - 0.342, 0.235], [z - 0.25, 0.535], [z - 0.11, 0.632], [z + 0.11, 0.632], [z + 0.25, 0.535], [z + 0.342, 0.235]], C = [[0.14, 0.27], ...arch(c.zf), ...arch(c.zr), [3.96, 0.3], [3.96, f.crease(3.96)], [c.zr, f.crease(c.zr)], [1.2, f.crease(1.2)], [0.5, f.crease(0.5)], [0.14, f.crease(0.14)]];
  s.mesh('paint', C.map(([z, y]) => [f.W(z) - 0.012 * smooth(0.6, 0.25, y), y, z, ...unit([1, -0.06, 0])]), THREE.ShapeUtils.triangulateShape(C.map(q => new THREE.Vector2(-q[0], q[1])), []), paint);
  for (const z of [c.zf, c.zr]) F('rest', [[0.6, 0.2, z - 0.4], [0.6, 0.2, z + 0.4], [0.6, 0.66, z + 0.4], [0.6, 0.66, z - 0.4]], S('well'), [1, 0, 0]);
  { const T = [0.14, 0.5, 1.2, 3.0, 3.38, 3.96]; for (let i = 0; i < 5; i++) F('paint', [P(T[i], 7), P(T[i + 1], 7), P(T[i + 1], 10), P(T[i], 10)], paint, [0.93, 0.36, 0]); }
  for (const [a, b] of [[0.14, 0.5], [0.5, 1.2], [3.38, 3.96]]) { F('paint', [P(a, 10), P(b, 10), P(b, 13), P(a, 13)], paint, [0.75, 0.66, 0]); F('paint', [P(a, 13), P(b, 13), P(b, 16), P(a, 16)], paint, up); }
  for (const [z, t, n] of [[zF, 0.14, -1], [zB, 3.96, 1]]) { const y0 = f.sill(t), yc = f.crease(t), yt = f.H(t) - 0.03; F('paint', [[0, y0, z], [0.72, y0, z], [0.72, yt - 0.04, z], [0, yt, z]], paint, [0, 0, n]); F('paint', [[0.72, y0, z], [f.W(t) - 0.012, y0, P(t, 7)[2]], P(t, 7), [0.72, yc, z]], paint, [0.75, 0, n * 0.66]); F('paint', [[0.72, yc, z], P(t, 7), P(t, 10), [0.72, yt - 0.04, z]], paint, [0.75, 0.2, n * 0.6]); F('paint', [[0.72, yt - 0.04, z], P(t, 10), P(t, 13)], paint, [0.5, 0.7, n * 0.5]); F('paint', [[0, yt, z], [0.72, yt - 0.04, z], P(t, 13), P(t, 16)], paint, [0, 0.75, n * 0.66]); }
  // дах, стійки, шибки
  F('paint', [P(1.2, 10), P(3.0, 10), P(3.38, 10), P(3.38, 13), P(3.0, 13), P(2.35, 13), P(1.74, 13), P(1.2, 13)], paint, [0.93, 0.36, 0]); for (const [a, b] of [[1.74, 2.35], [2.35, 3.0]]) { F('paint', [P(a, 13), P(b, 13), P(b, 15), P(a, 15)], paint, [0.12, 1, 0]); F('paint', [P(a, 15), P(b, 15), P(b, 16), P(a, 16)], paint, up); }
  for (const [a, b, n] of [[1.2, 1.74, -1], [3.38, 3.0, 1]]) { F('paint', [P(a, 13), P(b, 13), P(b, 15), P(b, 16), P(a, 16)], paint, [0, 0.7, n * 0.7]); const g = (t, q, k) => { const v = P(t, q); return [v[0] * k, v[1] + 0.012, v[2] + n * 0.012]; }; F('rest', [g(lerp(a, b, 0.05), 13, 0.92), g(lerp(a, b, 0.94), 13, 0.92), g(lerp(a, b, 0.94), 15, 1), g(lerp(a, b, 0.94), 16, 1), g(lerp(a, b, 0.05), 16, 1)], dark, [0, 0.7, n * 0.7]); }
  const xg = (z, y) => { const a = P(z, 10), b = P(clamp(z, 1.74, 3.0), 13); return lerp(a[0], b[0], clamp((y - a[1]) / (b[1] - a[1]), 0, 1)) + 0.014; }; for (const G of [c.glassF, c.glassR]) F('rest', G.map(([z, y]) => [xg(z, y), y, z]), dark, [0.93, 0.36, 0]);
  // передок і корма
  const flat = (x0, x1, y0, y1, st, dir, o) => { const z = dir < 0 ? zF - 0.012 : zB + 0.012; F('rest', [[x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z]], st, [0, 0, dir], o); };
  flat(0, 0.67, 0.545, 0.755, S('plastic'), -1); F('rest', range(8, i => { const a = (i + 0.5) / 8 * Math.PI * 2; return [c.lamp[0] + Math.cos(a) * 0.085, c.lamp[1] + Math.sin(a) * 0.085, zF - 0.024]; }), S('lens', { k: 0.85, lamp: 1 }), [0, 0, -1]); for (const y of [0.6, 0.65, 0.7]) F('rest', [[0, y - 0.01, zF - 0.022], [0.385, y - 0.01, zF - 0.022], [0.385, y + 0.01, zF - 0.022], [0, y + 0.01, zF - 0.022]], S('satin', { k: 0.8 }), [0, 0, -1]); F('rest', [[0.605, 0.57, zF - 0.022], [0.65, 0.57, zF - 0.022], [0.65, 0.73, zF - 0.022], [0.605, 0.73, zF - 0.022]], S('amber', { lamp: 4 }), [0, 0, -1]);
  flat(0.545, 0.69, 0.715, 0.79, S('amber', { lamp: 4 }), 1); flat(0.545, 0.69, 0.612, 0.715, S('red', { lamp: 2 }), 1); flat(0.545, 0.69, 0.55, 0.612, S('lens'), 1); bumper(s, 0.03, c.bumper, -1, false, true); bumper(s, c.L - 0.03, c.bumper, 1, false, true); plate(s, c.plateF, 0.05, -1, false); plate(s, c.plateR, zB + 0.004, 1, false);
  F('rest', [[0.73, 0.94, 1.58], [0.9, 0.94, 1.58], [0.9, 1.035, 1.58], [0.73, 1.035, 1.58]], S('grey', { k: 0.7 }), [0, 0, 1]); F('rest', [[0.9, 0.94, 1.57], [0.73, 0.94, 1.57], [0.73, 1.035, 1.57], [0.9, 1.035, 1.57]], S('satin'), [0, 0, -1]); return s;
}

/** Замкнений силует седана для карти тіней */
export function oldCarShadow() {
  const c = OLD, sh = oldShell(true), s = new Soup(c.L), { V, T } = sh.grid(stations(sh.S, 3, spread([c.t0, c.zf, c.cowl, c.head, 2.35, c.back, c.deck, c.t1], 0.5), 3), [0, 2, 3, 5, 7, 10, 13, 14, 16]); s.mesh('paint', V, T, { col: ONE }, { shift: v => [-0.03 * v[3], -0.02 * v[4], -0.03 * v[5]] });
  for (const w of oldCarWheels) s.cyl('paint', { col: ONE }, c.R, 0.15, 'x', w.x, w.y, w.z + c.L / 2, { ...M, seg: 12 }); return s.geometry('paint');
}

/** Колесо старого седана: вузька висока шина, штампований диск з отворами, хромований ковпак. Вісь X, зовнішній бік +X. near ≈ 800 трикутників, hi ≈ 230, lo – 26 */
export function buildSteelWheel(detail) {
  const s = new Soup(0), near = detail === 'near', lo = detail === 'lo', r = OLD.R, w = 0.0825, rim = 0.178, seg = near ? 26 : 13, h = r - rim, L = (pts, st) => s.geo('rest', new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[1], w * p[0])), seg).rotateZ(-HP), st, M);
  if (lo) { const P = (i, q, n = 8) => { const a = (i + 0.5) / n * Math.PI * 2; return [Math.sin(a) * q, Math.cos(a) * q]; }; for (let i = 0; i < 8; i++) { const p = P(i, r), q = P(i + 1, r), n = [[0, ...q], [0, ...q], [0, ...p], [0, ...p]].map(unit); s.quad('rest', [[w, ...q], [-w, ...q], [-w, ...p], [w, ...p]], S('tyre', { k: 1.2 }), { ...M, n }); } face(s, 'rest', range(8, i => [w, ...P(i, r)]), S('tyre'), [1, 0, 0], M); face(s, 'rest', range(6, i => [w + 0.004, ...P(i, rim, 6)]), S('white', { k: 0.62 }), [1, 0, 0], M); return s.geometry('rest'); }
  const T = near ? [[0.78, rim], [0.98, rim + h * 0.3], [1, rim + h * 0.7], [0.84, r - 0.006], [0.42, r], [0.36, r - 0.01], [-0.36, r - 0.01], [-0.42, r], [-0.84, r - 0.006], [-1, rim + h * 0.5]] : [[0.8, rim], [1, rim + h * 0.5], [0.84, r - 0.004], [-0.84, r - 0.004], [-1, rim + h * 0.5]]; L([...T].reverse(), p => S('tyre', { k: Math.hypot(p.y, p.z) > r - 0.007 ? 1.25 : 1 }));
  L((near ? [[0.8, rim], [0.86, rim - 0.008], [0.62, rim - 0.018], [0.5, rim - 0.034], [0.62, 0.1], [0.56, 0.075]] : [[0.8, rim], [0.86, rim - 0.01], [0.5, rim - 0.034], [0.6, 0.07]]), (p, n) => S('satin', { k: 0.42 + 0.3 * clamp(n.x, 0, 1), rough: 0.45, metal: 0.5 })); L(near ? [[0.56, 0.086], [0.8, 0.08], [0.98, 0.06], [1.08, 0.03], [1.1, 0.0005]] : [[0.56, 0.086], [0.92, 0.07], [1.1, 0.0005]], S('chrome'));
  if (near) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; s.geo('rest', new THREE.CircleGeometry(0.0125, 7).rotateY(HP), S('well'), { ...M, at: [w * 0.585 + 0.002, Math.sin(a) * 0.121, Math.cos(a) * 0.121] }); }
  return s.geometry('rest');
}
