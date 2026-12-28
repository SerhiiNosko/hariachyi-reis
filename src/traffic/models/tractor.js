// Колісний трактор із причепом-зерновозом: вузький капот, скляна кабіна з маячком, великі задні колеса, двовісний причіп із зерном.
// Форми прості, тож замість різаної оболонки тут аркуші точок (sheet), плоскі грані (face) і бруски (bar). z – від носа, як і в решті моделей.
import { Soup, GLASS } from './soup.js';
import { style as S, projector, plate, seat, person, steering, UV } from './parts.js';
import { clamp, lerp, smooth } from './shell.js';

const L = 10.4, ZF = 0.98, ZR = 3.5, RF = 0.52, RR = 0.85, TA = 6.6, TB = 9.25, RT = 0.46, RV = 0.94;   // осі трактора й причепа, радіуси коліс, радіус крила
const Z0 = 5.68, Z1 = 10.33, XB = 1.25, FLOOR = 1.06, MID = 1.8, TOP = 2.28;                              // кузов причепа: перед, зад, півширина, низ, верх основного й нарощеного борту
export const tractorWheels = [[ZF, RF, 0.86, 'farm', 1, 1.1], [ZR, RR, 1.0, 'farm', 0, 1], [TA, RT, 1.03, 'heavy', 0, 0.95], [TB, RT, 1.03, 'heavy', 0, 0.95]].flatMap(([z, r, x, type, front, w]) => [1, -1].map(m => ({ x: m * x, y: r, z: z - L / 2, m, front, r, type, w })));

const sub = (a, b) => a.map((v, i) => v - b[i]), dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2], cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], unit = a => { const l = Math.hypot(...a) || 1; return a.map(v => v / l); };
const table = q => z => { let i = 1; while (i < q.length - 1 && z > q[i][0]) i++; const [a, b] = [q[i - 1], q[i]]; return lerp(a[1], b[1], clamp((z - a[0]) / (b[0] - a[0]), 0, 1)); };
/** Аркуш P[i][j] із плавними нормалями: i – від носа назад, j – знизу вгору й до осі (тоді нормаль дивиться назовні). axis – останній стовпчик лежить на осі симетрії */
function sheet(P, axis = false) {
  const n = P.length, m = P[0].length, V = [], T = []; for (let i = 0; i < n; i++) for (let j = 0; j < m; j++) { const N = cross(sub(P[i][Math.min(j + 1, m - 1)], P[i][Math.max(j - 1, 0)]), sub(P[Math.min(i + 1, n - 1)][j], P[Math.max(i - 1, 0)][j])); if (axis && j === m - 1) N[0] = 0; V.push([...P[i][j], ...unit(N)]); }
  for (let i = 0; i < n - 1; i++) for (let j = 0; j < m - 1; j++) { const a = i * m + j; T.push([a, a + 1, a + m + 1], [a, a + m + 1, a + m]); } return { V, T };
}
/** Плоский опуклий багатокутник; n – куди дивиться (або нормаль кожної вершини – тоді відблиск, як на гнутому склі) */
function face(s, to, pts, st, n, o = {}) { const N = Array.isArray(n[0]) ? n : pts.map(() => n), V = pts.map((p, i) => [...p, ...unit(N[i])]), T = []; if (dot(cross(sub(pts[1], pts[0]), sub(pts[2], pts[0])), N[0]) < 0) V.reverse(); for (let i = 2; i < V.length; i++) T.push([0, i - 1, i]); s.mesh(to, V, T, st, o); }
/** Брусок від a до b: w – розмір уздовж ref, d – упоперек */
function bar(s, to, st, a, b, w, d, { ref = [1, 0, 0], mirror = true, caps = true } = {}) {
  const t = unit(sub(b, a)), e = unit(sub(ref, t.map(v => v * dot(ref, t)))), f = cross(t, e), P = (q, i, k) => q.map((c, n) => c + e[n] * w / 2 * i + f[n] * d / 2 * k), F = [[1, -1], [1, 1], [-1, 1], [-1, -1]];
  F.forEach((p, i) => { const q = F[(i + 1) % 4]; s.quad(to, [P(a, ...p), P(a, ...q), P(b, ...q), P(b, ...p)], st, { mirror }); }); if (caps) { s.quad(to, F.map(p => P(b, ...p)), st, { mirror }); s.quad(to, F.map(p => P(a, ...p)).reverse(), st, { mirror }); }
}

const hoodW = table([[0.2, 0.3], [0.25, 0.342], [0.36, 0.366], [0.7, 0.38], [1.4, 0.4], [2.12, 0.42]]), hoodH = table([[0.2, 1.4], [0.25, 1.465], [0.36, 1.515], [0.7, 1.56], [1.4, 1.63], [2.12, 1.69]]), HB = 0.97;
const cabX = y => 0.79 - Math.max(0, y - 1.2) * 0.045, arcAt = (a, r, zc, yc) => [zc - r * Math.cos(a), yc + r * Math.sin(a)];   // a: 0 – спереду, π/2 – угорі
/** Профіль борту: [виступ, висота]. Горизонтальні зиги надають жорсткості й дають тінь */
const ribs = (y0, y1, n, lip, near) => { const p = [[-0.03, y0], [0, y0 + 0.01], [0, y0 + lip]]; for (let i = 0; i < n; i++) { const a = lerp(y0 + lip, y1 - lip, (i + 0.5) / n), h = near ? 0.045 : 0.06; p.push([-0.028, p.at(-1)[1] + 0.016], [-0.028, a - h - 0.016], [-0.006, a - h], [-0.006, a + h]); } p.push([-0.028, p.at(-1)[1] + 0.016], [-0.028, y1 - lip - 0.016], [0, y1 - lip], [0, y1], [-0.075, y1]); return p; };

export function buildTractor(kind, detail) {
  const near = detail === 'near', lo = detail === 'lo', s = new Soup(L), M = { mirror: false }, r = v => (near ? v : 0), one = [1, 1, 1];
  const lack = v => ({ col: one, k: 0.62 + 0.38 * smooth(0.7, 1.3, v[1]), seam: 0.3, dust: clamp(0.1 + 0.6 * smooth(1.6, 0.7, v[1]) + (v[4] > 0.8 ? 0.12 : 0), 0, 1) }), cart = v => ({ col: one, k: 0.86, seam: 0.3, dust: clamp(0.28 + 0.6 * smooth(1.7, 1.0, v[1]), 0, 1) });
  // ── капот, решітка, фари ──
  const zs = near ? [0.2, 0.22, 0.25, 0.3, 0.36, 0.5, 0.7, 1.05, 1.4, 1.8, 2.12] : lo ? [0.2, 0.4, 2.12] : [0.2, 0.25, 0.36, 0.7, 2.12], na = near ? 5 : lo ? 0 : 2;
  const ring = z => { const w = hoodW(z), h = hoodH(z), q = 0.11, p = [[w - 0.012, HB, z], [w, lerp(HB, h, 0.35), z]]; if (lo) p.push([w, h - 0.1, z], [w - 0.1, h, z]); else for (let i = 0; i <= na; i++) { const a = i / na * Math.PI / 2; p.push([w - q + Math.cos(a) * q, h - q + Math.sin(a) * q, z]); } p.push([0, h + 0.022, z]); return p; };
  { const { V, T } = sheet(zs.map(ring), true); s.mesh('paint', V, T, lack); const f = ring(zs[0]); for (let j = 0; j < f.length - 1; j++) if (f[j + 1][1] - f[j][1] > 1e-4) face(s, 'rest', j === f.length - 2 ? [f[j], f[j + 1], [0, f[j][1], zs[0]]] : [f[j], f[j + 1], [0, f[j + 1][1], zs[0]], [0, f[j][1], zs[0]]], S('plastic'), [0, 0, -1]); }
  if (lo) {
    face(s, 'rest', [[0.05, 1.16, 0.19], [0.27, 1.16, 0.19], [0.27, 1.32, 0.19], [0.05, 1.32, 0.19]], S('lens', { lamp: 1 }), [0, 0, -1]);
  } else {
    const z = 0.196; s.decal([[0.255, HB + 0.02, z], [-0.255, HB + 0.02, z], [-0.255, 1.2, z], [0.255, 1.2, z]], UV.mesh, S('white', { col: [0.5, 0.5, 0.5], rough: 0.6 })); if (near) for (let i = 0; i < 4; i++) s.box('rest', S('plastic', { k: 1.7 }), 0.53, 0.012, 0.018, 0, 1.02 + i * 0.05, z - 0.006, M);
    s.box('rest', S('gloss'), 0.2, 0.13, 0.03, 0.17, 1.285, z - 0.002, { r: r(0.012) }); projector(s, 0.2, 1.285, z - 0.021, 0.05, 1.25, near, { bowl: 'bowl' }); face(s, 'rest', [[0.08, 1.245, z - 0.021], [0.138, 1.245, z - 0.021], [0.138, 1.325, z - 0.021], [0.08, 1.325, z - 0.021]], S('lens', { lamp: 1 }), [0, 0, -1]);
    // бік капота: жалюзі мотора й світла смуга
    const strip = (z0, z1, y0, y1, o, st, n) => { const P = Array.from({ length: n + 1 }, (_, i) => { const z = lerp(z0, z1, i / n), x = hoodW(z) + o; return [[x, y0, z], [x, y1, z]]; }), q = sheet(P); s.mesh('rest', q.V, q.T, st); };
    strip(0.5, 1.62, 1.0, 1.3, 0.004, S('well'), near ? 5 : 2); if (near) for (let i = 0; i < 7; i++) strip(0.52, 1.6, 1.02 + i * 0.04, 1.036 + i * 0.04, 0.014, S('plastic', { k: 1.5 }), 3); strip(0.36, 2.08, 1.395, 1.44, 0.004, S('white', { k: 0.85 }), near ? 5 : 2);
  }
  // ── рама, мотор, вантажі, передній міст ──
  if (lo) s.box('rest', S('frame'), 0.6, 0.42, 3.9, 0, 0.76, 1.95, M); else { s.box('rest', S('frame'), 0.46, 0.44, 1.95, 0, 0.77, 1.2, M); s.box('rest', S('frame'), 0.62, 0.52, 1.8, 0, 0.8, 3.0, M); }
  if (near) for (let i = -3; i <= 3; i++) s.box('rest', S('frame', { k: 1.6 }), 0.076, 0.36, 0.25, i * 0.086, 0.74, 0.126, { ...M, r: 0.02 }); else if (!lo) s.box('rest', S('frame', { k: 1.5 }), 0.6, 0.36, 0.25, 0, 0.74, 0.126, M);
  if (!lo) {
    s.cyl('rest', S('iron'), 0.075, 1.5, 'x', 0, RF, ZF, { ...M, seg: near ? 10 : 5, open: true }); s.box('rest', S('iron'), 0.34, 0.22, 0.26, 0, RF, ZF, { ...M, r: r(0.05) }); s.cyl('rest', S('iron'), 0.13, 1.5, 'x', 0, RR, ZR, { ...M, seg: near ? 10 : 5, open: true });
    s.box('rest', S('plastic'), 0.24, 0.46, 0.62, 0.55, 0.78, 1.98, { r: r(0.06) });                      // баки
    for (const y of near ? [0.42, 0.7, 0.98] : [0.42, 0.7]) s.box('rest', S('galv', { k: 0.7 }), 0.32, 0.03, 0.26, 0.86, y, 2.44); if (near) for (const z of [2.3, 2.58]) s.box('rest', S('frame'), 0.02, 0.62, 0.03, 0.72, 0.7, z);
  }
  // ── крила ──
  const wing = (zc, yc, R, a0, a1, n, prof, to, st) => { const q = sheet(Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return prof.map(([x, d]) => { const [z, y] = arcAt(a, R + d, zc, yc); return [x, y, z]; }); })); s.mesh(to, q.V, q.T, st); };
  { const n = near ? 14 : lo ? 3 : 6, a0 = 0.02, a1 = 2.62; wing(ZR, RR, RV, a0, a1, n, near ? [[1.232, -0.075], [1.24, -0.02], [1.225, 0.006], [1.19, 0.014], [0.74, 0.014]] : lo ? [[1.236, 0], [0.74, 0.012]] : [[1.236, -0.06], [1.22, 0.012], [0.74, 0.012]], 'paint', lack);
    if (lo) face(s, 'rest', [0.02, 0.9, 1.75, 2.62].map(a => arcAt(a, RV, ZR, RR)).map(([z, y]) => [0.745, y, z]), S('well'), [1, 0, 0]); else for (let i = 0; i < n; i++) { const [za, ya] = arcAt(lerp(a0, a1, i / n), RV + 0.012, ZR, RR), [zb, yb] = arcAt(lerp(a0, a1, (i + 1) / n), RV + 0.012, ZR, RR); face(s, 'rest', [[0.745, 0.62, za], [0.745, ya, za], [0.745, yb, zb], [0.745, 0.62, zb]], S('well'), [1, 0, 0]); if (!near) face(s, 'rest', [[1.22, ya - 0.01, za], [0.74, ya - 0.01, za], [0.74, yb - 0.01, zb], [1.22, yb - 0.01, zb]], S('well'), [0, RR - (ya + yb) / 2, ZR - (za + zb) / 2]); } }
  if (!lo) { wing(ZF, RF, 0.6, 0.55, 2.7, near ? 9 : 4, near ? [[1.03, -0.03], [1.035, 0], [0.99, 0.012], [0.7, 0.012]] : [[1.03, 0], [0.7, 0]], 'rest', S('plastic')); bar(s, 'rest', S('frame'), [0.6, RF + 0.1, ZF + 0.02], [0.74, RF + 0.6, ZF + 0.02], 0.03, 0.05, { ref: [0, 0, 1], caps: false }); }
  // ── кабіна ──
  const Y0 = 1.2, Y1 = 2.56, side = (z, y, o = 0) => [cabX(y) + o, y, z], zA = y => 2.13 + (y - 1.15) * 0.065, zC = y => 3.8 - Math.max(0, y - 1.8) * 0.06, nS = [1, 0.045, 0], ink = S('gloss', { rough: 0.3 });
  const door = [side(zA(Y0) + 0.05, Y0), side(2.6, Y0), side(2.9, 1.72), side(2.9, Y1), side(zA(Y1) + 0.05, Y1)], quarter = [side(2.98, 1.86), side(zC(1.86) - 0.04, 1.86), side(zC(Y1) - 0.04, Y1), side(2.98, Y1)], front = y => [cabX(y) - 0.03, y, zA(y) - 0.02], rear = y => [cabX(y) - 0.03, y, zC(y) + 0.02], pane = lo ? ['rest', S('gloss')] : ['glass', GLASS.tint];
  const bent = (p, q) => p.map(v => [q[0] * clamp(Math.abs(v[0]) / 0.79, 0, 1) + (q[0] ? 0 : 1), q[1], q[2]]);
  face(s, pane[0], door, pane[1], door.map(v => [1, 0.05, (v[2] - 2.95) * 0.12])); face(s, pane[0], quarter, pane[1], quarter.map(v => [1, 0.05, (v[2] - 2.95) * 0.12])); { const q = [[0, Y0, zA(Y0) - 0.02], front(Y0), front(Y1), [0, Y1, zA(Y1) - 0.02]]; face(s, pane[0], q, pane[1], bent(q, [0.2, 0.06, -1]).map((v, i) => (i === 0 || i === 3 ? [0, 0.06, -1] : v))); }
  { const q = [[0, 1.84, zC(1.84) + 0.02], rear(1.84), rear(Y1), [0, Y1, zC(Y1) + 0.02]]; face(s, pane[0], q, pane[1], bent(q, [0.14, 0.06, 1]).map((v, i) => (i === 0 || i === 3 ? [0, 0.06, 1] : v))); }
  const P1 = (z, y) => [cabX(y) - 0.025, y, z]; if (!lo) face(s, 'rest', [[0, 0.98, 2.1], [0.77, 0.98, 2.1], [0.77, Y0 + 0.01, 2.1], [0, Y0 + 0.01, 2.1]], S('plastic'), [0, 0, -1]); face(s, 'rest', [[0, 0.95, 3.83], [0.76, 0.95, 3.83], [0.76, 1.86, 3.83], [0, 1.86, 3.83]], S('plastic'), [0, 0, 1]);
  face(s, 'rest', [side(2.1, 0.98, -0.004), side(2.66, 0.98, -0.004), side(2.66, Y0 + 0.02, -0.004), side(2.1, Y0 + 0.02, -0.004)], S('plastic'), [1, 0, 0]); face(s, 'rest', [side(2.6, Y0, -0.004), side(3.82, 1.4, -0.004), side(3.82, 1.88, -0.004), side(2.9, 1.88, -0.004), side(2.9, 1.7, -0.004)], S('plastic'), [1, 0, 0]);
  if (!lo) {
    const w = near ? 0.055 : 0.06; bar(s, 'rest', ink, P1(zA(1.1), 1.1), P1(zA(2.6), 2.6), w, 0.07, { caps: false }); bar(s, 'rest', ink, P1(2.94, 1.6), P1(2.94, 2.6), w, 0.085, { caps: false }); bar(s, 'rest', ink, P1(zC(1.6) + 0.0, 1.6), P1(zC(2.6), 2.6), w, 0.09, { caps: false }); bar(s, 'rest', ink, P1(2.12, Y0), P1(2.62, Y0), w, 0.05, { caps: false }); bar(s, 'rest', ink, P1(2.6, Y0), P1(2.92, 1.74), w, 0.05, { caps: false });
    if (near) { bar(s, 'rest', S('satin'), side(2.79, 1.72, 0.03), side(2.79, 1.92, 0.03), 0.02, 0.03); bar(s, 'rest', S('plastic'), side(2.26, 1.4, 0.05), side(2.3, 2.1, 0.05), 0.022, 0.022); s.tube('rest', S('plastic'), [[0.1, 1.74, 2.13], [0.3, 1.98, 2.14], [0.44, 2.3, 2.16]], 0.008, { ...M, n: 6, seg: 4 }); bar(s, 'rest', S('rubber'), [0.24, 1.86, 2.13], [0.5, 2.34, 2.165], 0.012, 0.02, M); }
    face(s, 'rest', [[0, 1.05, 2.1], [0.77, 1.05, 2.1], [0.77, 1.05, 3.82], [0, 1.05, 3.82]], S('under'), [0, 1, 0]); s.box('rest', S('dash'), 0.5, 0.5, 0.3, 0, 1.5, 2.34, { ...M, r: r(0.07) }); s.box('rest', S('dash'), 0.2, 0.42, 0.9, 0.62, 1.35, 3.3);
    seat(s, 0, 3.08, 1.42, near, { w: 0.5 }); person(s, 0, 1.46, 3.06, near, { coat: 'coat', wheel: [0, 1.78, 2.64] }); steering(s, 0, 1.78, 2.62, near, 0.2, -0.7);
  }
  // дах із заокругленими краями, стеля, робочі фари
  { const R = lo ? [[1.95, 0.2], [2.15, 1], [3.96, 0.7]] : near ? [[1.93, 0], [1.96, 0.45], [2.04, 0.8], [2.2, 1], [3.0, 1.05], [3.72, 1], [3.88, 0.8], [3.96, 0.45], [3.99, 0]] : [[1.94, 0], [2.0, 0.6], [2.2, 1], [3.72, 1], [3.92, 0.6], [3.98, 0]];
    const prof = (z, k) => { const w = 0.8 + 0.035 * Math.min(1, k), h = 2.6 + 0.2 * k; return (lo ? [[w, 2.56], [w - 0.06, h], [0, h + 0.02 * k]] : [[w - 0.02, 2.56], [w, 2.6], [w, lerp(2.6, h, 0.45)], [w - 0.035, lerp(2.6, h, 0.78)], [w - 0.12, lerp(2.6, h, 0.96)], [w - 0.3, h], [0, h + 0.015 * k]]).map(([x, y], j) => [x, y + j * 0.0004, z]); };
    const q = sheet(R.map(([z, k]) => prof(z, k)), true); s.mesh('paint', q.V, q.T, v => ({ col: one, k: 0.96, seam: 0.3, dust: 0.16 })); for (const [i, n] of [[0, -1], [R.length - 1, 1]]) { const p = prof(...R[i]); face(s, 'paint', [p[0], [0, p[0][1], p[0][2]], [0, p.at(-1)[1], p[0][2]], [p[0][0], p.at(-1)[1], p[0][2]]], { col: one, k: 0.9, seam: 0.3, dust: 0.16 }, [0, 0, n]); }
    if (!lo) face(s, 'rest', [[0, 2.562, 1.96], [0.79, 2.562, 1.96], [0.79, 2.562, 3.96], [0, 2.562, 3.96]], S('dash'), [0, -1, 0]); }
  if (!lo) for (const [z, n] of near ? [[1.945, -1], [3.975, 1]] : [[1.945, -1]]) { s.box('rest', S('plastic'), 0.17, 0.09, 0.05, 0.56, 2.635, z, { r: r(0.012) }); face(s, 'rest', [[0.49, 2.6, z + n * 0.026], [0.63, 2.6, z + n * 0.026], [0.63, 2.67, z + n * 0.026], [0.49, 2.67, z + n * 0.026]], S('lens'), [0, 0, n]); }
  // маячок: основа, бурштиновий ковпак (lamp 7 – спалахує, коли трактор їде)
  if (!lo) s.cyl('rest', S('plastic'), 0.09, 0.06, 'y', -0.46, 2.83, 3.5, { ...M, seg: near ? 14 : 8, open: true }); { const g = lo ? 4 : near ? 14 : 8; s.cyl('rest', S('dome', { lamp: 7 }), 0.068, near ? 0.11 : 0.14, 'y', -0.46, near ? 2.915 : lo ? 2.9 : 2.93, 3.5, { ...M, r2: 0.078, seg: g, open: near }); if (near) s.cyl('rest', S('dome', { lamp: 7, k: 1.1 }), 0.03, 0.03, 'y', -0.46, 2.985, 3.5, { ...M, r2: 0.068, seg: g }); }
  // вихлоп праворуч, дзеркала, передні покажчики, повітрозабірник
  s.cyl('rest', S('iron', { k: 0.8 }), lo ? 0.055 : 0.068, lo ? 1.3 : 0.72, 'y', 0.56, lo ? 1.95 : 1.66, 2.02, { ...M, seg: near ? 12 : lo ? 3 : 6, open: lo }); if (!lo) { s.cyl('rest', S('galv', { k: 0.7 }), 0.036, 0.62, 'y', 0.56, 2.32, 2.02, { ...M, seg: near ? 10 : 5, open: true }); if (near) { s.tube('rest', S('galv', { k: 0.7 }), [[0.56, 2.6, 2.02], [0.565, 2.68, 2.025], [0.6, 2.75, 2.05]], 0.037, { ...M, n: 5, seg: 9 }); s.cyl('rest', S('plastic'), 0.08, 0.1, 'y', -0.36, 1.86, 1.72, { ...M, seg: 12 }); s.cyl('rest', S('plastic'), 0.04, 0.2, 'y', -0.36, 1.74, 1.72, { ...M, seg: 8, open: true }); } }
  if (lo) face(s, 'rest', [[1.03, 1.96, 2.2], [1.23, 1.96, 2.2], [1.23, 2.3, 2.2], [1.03, 2.3, 2.2]], S('plastic'), [0, 0, 1]);
  else { bar(s, 'rest', S('plastic'), [0.76, 2.36, 2.2], [1.12, 2.34, 2.16], 0.024, 0.024, { ref: [0, 1, 0], caps: false }); s.box('rest', S('plastic'), 0.19, 0.33, 0.07, 1.13, 2.13, 2.15, { r: r(0.03) }); face(s, 'rest', [[1.05, 1.99, 2.187], [1.21, 1.99, 2.187], [1.21, 2.27, 2.187], [1.05, 2.27, 2.187]], S('chrome', { k: 0.8 }), [0, 0, 1]); }
  { const [z, y] = arcAt(0.95, RV + 0.02, ZR, RR); if (!lo) s.box('rest', S('amber', { lamp: 4 }), 0.12, 0.07, 0.05, 1.12, y + 0.045, z, { r: r(0.012) }); if (!lo) { const [zr, yr] = arcAt(2.45, RV + 0.02, ZR, RR); s.box('rest', S('red', { lamp: 6 }), 0.14, 0.08, 0.04, 1.08, yr + 0.04, zr + 0.02, { r: r(0.012) }); } }

  // ── зчіпка й дишло ──
  if (lo) s.box('rest', S('frame'), 0.14, 0.12, 1.9, 0, 0.72, 4.85, M); else s.box('rest', S('iron'), 0.16, 0.12, 0.62, 0, 0.62, 4.15, M); if (!lo) bar(s, 'rest', S('frame', { k: 1.4 }), [0.04, 0.64, 4.42], [0.4, 0.88, 5.95], 0.075, 0.1, { caps: false });
  if (near) { for (const x of [-0.12, 0.12]) s.tube('rest', S('rubber'), [[x, 1.25, 3.84], [x * 1.3, 0.98, 4.3], [x, 0.86, 4.9], [x * 1.6, 1.05, 5.72]], 0.013, { ...M, n: 12, seg: 5 }); bar(s, 'rest', S('iron'), [0.3, 0.62, 3.8], [0.4, 0.58, 4.32], 0.03, 0.07); s.cyl('rest', S('galv', { k: 0.7 }), 0.025, 0.5, 'y', 0.16, 0.62, 4.95, { ...M, seg: 8 }); }
  // ── причіп: рама, осі, кузов із зигами, стояки, зерно ──
  if (!lo) {
    s.box('rest', S('frame'), 0.11, 0.17, Z1 - Z0 - 0.1, 0.42, 0.95, (Z0 + Z1) / 2); for (const z of near ? [5.8, 6.9, 7.9, 8.8, 10.15] : [5.8, 10.15]) s.box('rest', S('frame'), 2.3, 0.07, 0.08, 0, 1.03, z, M); for (const z of [TA, TB]) { s.cyl('rest', S('iron'), 0.065, 1.95, 'x', 0, RT, z, { ...M, seg: near ? 8 : 5, open: true }); s.box('rest', S('iron'), 0.09, near ? 0.05 : 0.3, 0.95, 0.42, near ? 0.63 : 0.72, z); if (near) { s.box('rest', S('iron'), 0.08, 0.04, 0.66, 0.42, 0.585, z); for (const d of [-0.44, 0.44]) s.box('rest', S('frame'), 0.06, 0.24, 0.06, 0.42, 0.76, z + d); } } s.cyl('rest', S('iron'), 0.42, 0.06, 'y', 0, 0.84, TA, { ...M, seg: near ? 16 : 7 });
  }
  if (!lo) face(s, 'rest', [[0, FLOOR, Z0], [XB - 0.03, FLOOR, Z0], [XB - 0.03, FLOOR, Z1], [0, FLOOR, Z1]], S('under'), [0, -1, 0]);
  const box = (prof, X, za, zb, to, st) => { for (let j = 0; j < prof.length - 1; j++) { const [o, y] = prof[j], [p, q] = prof[j + 1], n = [q - y, o - p], dir = (x, z) => [n[0] * x, n[1], n[0] * z]; face(s, to, [[X + o, y, za], [X + p, q, za], [X + p, q, zb], [X + o, y, zb]], st, dir(1, 0)); face(s, to, [[0, y, zb + o], [X, y, zb + o], [X, q, zb + p], [0, q, zb + p]], st, dir(0, 1)); face(s, to, [[0, y, za - o], [X, y, za - o], [X, q, za - p], [0, q, za - p]], st, dir(0, -1)); } };
  const flatP = (y0, y1) => [[0, y0], [0, y1]], upper = v => S('grey', { k: 0.8 + 0.25 * smooth(MID, TOP, v[1]), rough: 0.62 });
  box(lo ? flatP(FLOOR, MID) : near ? ribs(FLOOR, MID, 3, 0.07, true) : ribs(FLOOR, MID, 1, 0.1, false), XB, Z0, Z1, 'paint', cart); box(lo ? flatP(MID, TOP) : ribs(MID + 0.012, TOP, near ? 2 : 1, 0.05, near), XB - (lo ? 0 : 0.02), Z0 + 0.02, Z1 - 0.02, 'rest', upper);
  { const x = XB - 0.09, za = Z0 + 0.09, zb = Z1 - 0.09, y = 1.95, st = S('grey', { k: 0.45, rough: 0.8 }); if (!lo) { face(s, 'rest', [[x, y, za], [x, TOP, za], [x, TOP, zb], [x, y, zb]], st, [-1, 0, 0]); face(s, 'rest', [[0, y, za], [x, y, za], [x, TOP, za], [0, TOP, za]], st, [0, 0, 1]); face(s, 'rest', [[0, y, zb], [x, y, zb], [x, TOP, zb], [0, TOP, zb]], st, [0, 0, -1]); }
    // зерно: насип із двома горбами – так сипле комбайн
    const heap = (u, v) => (lo ? TOP - 0.01 : 2.05) + (lo ? 0.2 : 0.4) * (1 - Math.abs(u) ** 1.9) * (0.74 + 0.26 * Math.cos((v - 0.5) * 4 * Math.PI + Math.PI)) * smooth(0, 0.16, v) * smooth(1, 0.84, v) + (near ? 0.012 * Math.sin(u * 17 + v * 41) * Math.sin(v * 63 - u * 9) : 0), nx = near ? 12 : lo ? 2 : 6, nz = near ? 24 : lo ? 3 : 7, hx = lo ? XB : x, ha = lo ? Z0 : za, hb = lo ? Z1 : zb;
    const q = sheet(Array.from({ length: nz + 1 }, (_, i) => Array.from({ length: nx + 1 }, (_, j) => { const u = 1 - 2 * j / nx, v = i / nz; return [u * hx, heap(u, v), lerp(ha, hb, v)]; }))); s.mesh('rest', q.V, q.T, v => S('grain', { k: 0.86 + 0.14 * Math.sin(v[0] * 23 + v[2] * 31) * Math.sin(v[2] * 13 - v[0] * 7) + 0.1 * smooth(2.05, 2.45, v[1]) }), M); }
  if (!lo) {
    const zp = near ? [Z0 + 0.035, 6.86, 8.0, 9.14, Z1 - 0.035] : [Z0 + 0.035, 8.0, Z1 - 0.035]; for (const z of zp) { s.box('paint', { col: one, k: 0.8, seam: 0.3, dust: 0 }, 0.05, MID - FLOOR + 0.03, 0.07, XB - 0.016, (MID + FLOOR) / 2, z); s.box('rest', S('grey', { k: 0.75, rough: 0.6 }), 0.045, TOP - MID, 0.05, XB - 0.028, (MID + TOP) / 2 + 0.005, z); if (near) { s.box('rest', S('galv'), 0.02, 0.09, 0.035, XB + 0.014, MID - 0.02, z, { r: 0.008 }); s.box('rest', S('iron'), 0.025, 0.05, 0.09, XB + 0.004, FLOOR + 0.005, z); } }
    if (near) for (const x of [0, 0.62]) { s.box('paint', { col: one, k: 0.8, seam: 0.3, dust: 0 }, 0.07, MID - FLOOR + 0.02, 0.04, x, (MID + FLOOR) / 2, Z1 - 0.002, x ? {} : M); s.box('rest', S('galv'), 0.035, 0.09, 0.02, x, MID - 0.02, Z1 + 0.022, x ? {} : M); }
    for (const z of near ? [6.2, 7.45, 8.6, 9.85] : [6.2, 9.85]) face(s, 'rest', [[XB + 0.004, FLOOR + 0.02, z], [XB + 0.004, FLOOR + 0.06, z], [XB + 0.004, FLOOR + 0.06, z + 0.1], [XB + 0.004, FLOOR + 0.02, z + 0.1]], S('amber', { lamp: 5 }), [1, 0, 0]);
    for (const z of [TA + 0.62, TB + 0.62]) s.box('rest', S('rubber'), 0.32, 0.34, 0.012, 1.02, 0.6, z);
  }
  // корма: брус із ліхтарями, номер, трикутник тихохідного транспорту
  const zb = Z1 - 0.02; if (lo) face(s, 'rest', [[-1.17, 0.82, zb], [1.17, 0.82, zb], [1.17, FLOOR, zb], [-1.17, FLOOR, zb]], S('frame'), [0, 0, 1], M); else s.box('rest', S('frame'), 2.34, 0.17, 0.07, 0, 0.9, zb, M); const lampBox = (x0, x1, m, lamp) => (lo ? face(s, 'rest', [[x0, 0.83, zb + 0.05], [x1, 0.83, zb + 0.05], [x1, 0.98, zb + 0.05], [x0, 0.98, zb + 0.05]], S(m, { lamp }), [0, 0, 1]) : s.box('rest', S(m, { lamp }), x1 - x0 - 0.006, 0.13, 0.045, (x0 + x1) / 2, 0.905, zb + 0.055, { r: r(0.012) }));
  if (!lo) s.box('rest', S('plastic'), 0.42, 0.165, 0.03, 0.93, 0.905, zb + 0.045, { r: r(0.01) }); lampBox(0.98, 1.12, 'amber', 4); lampBox(0.83, 0.98, 'red', 2); if (!lo) lampBox(0.74, 0.83, 'lens', 0); plate(s, 0.9, zb + 0.036, 1, near);
  const tri = (R, z, st) => { const p = [90, 210, 330].flatMap(a => [-1, 1].map(q => { const b = (a + q * (lo ? 0 : 13)) * Math.PI / 180, k = lo ? 1 : 0.93; return [Math.cos(b) * R * k, 1.4 + Math.sin(b) * R * k, z]; })); face(s, 'rest', lo ? [p[0], p[2], p[4]] : p, st, [0, 0, 1], M); };
  if (!lo) s.box('rest', S('galv', { k: 0.6 }), 0.05, 0.5, 0.02, 0, 1.4, Z1 + 0.012, M); tri(0.27, Z1 + (lo ? 0.012 : 0.03), S('red', { lamp: 6 })); tri(0.185, Z1 + (lo ? 0.018 : 0.034), S('signal')); if (!lo) for (const y of [0.76]) { const t = [[1.0, y, zb + 0.04], [1.13, y, zb + 0.04], [1.065, y + 0.05, zb + 0.04]]; face(s, 'rest', t, S('red', { lamp: 6 }), [0, 0, 1]); }
  return s;
}

/** Замкнений силует для карти тіней */
export function tractorShadow() {
  const s = new Soup(L), st = { col: [1, 1, 1] }, M = { mirror: false }, B = (w, h, l, y, z) => s.box('paint', st, w, h, l, 0, y, z, M); B(0.74, 0.62, 1.9, 1.3, 1.16); B(0.5, 0.5, 3.6, 0.78, 2.0); B(1.52, 1.6, 1.68, 1.86, 2.96); B(2.4, 0.06, 1.0, 1.72, 3.5); B(0.12, 0.12, 1.8, 0.75, 5.1); B(2.42, 1.2, Z1 - Z0 - 0.06, 1.68, (Z0 + Z1) / 2);
  for (const w of tractorWheels) if (w.m > 0) s.cyl('paint', st, w.r, w.r > 0.7 ? 0.42 : 0.26, 'x', w.x, w.y, w.z + L / 2, { seg: 12 }); return s.geometry('paint');
}
