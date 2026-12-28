// Оздоблення салону: козирок приладів, консоль, дефлектори, кнопки, важелі, стійки, двері, стеля, ремені.
// Усе складається в ті самі сітки за матеріалом, тож викликів малювання не додає.
import * as THREE from 'three';
import { stationPoint } from './shape.js';
import { WIN } from './tractor.js';
import { rings, pad, key } from './steering.js';
import { icon } from './interior.js';

const PI = Math.PI, DX0 = -0.56, C = { soft: 0x373533, hard: 0x42403d, deep: 0x131211, rubber: 0x171615, tan: 0x7a553a, textile: 0x5c564d, satin: 0xa6a9ac, belt: 0x1f1e1d, thread: 0xa8794a };
const V = (x, y, z) => new THREE.Vector3(x, y, z), sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const mat = (p, r = [0, 0, 0]) => new THREE.Matrix4().compose(V(...p), new THREE.Quaternion().setFromEuler(new THREE.Euler(...r, 'YXZ')), V(1, 1, 1));
/** Контур-суперквадрат: a×b, угору може бути вищий, ніж униз (bd). */
const loop = (a, b, z, n = 5, seg = 40, bd = b) => Array.from({ length: seg }, (_, i) => { const t = i / seg * 2 * PI, c = Math.cos(t), s = Math.sin(t), e = 2 / n; return [a * Math.sign(c) * Math.abs(c) ** e, (s > 0 ? b : bd) * Math.sign(s) * Math.abs(s) ** e, typeof z === 'function' ? z(s) : z]; });

/** Сітка рядів точок [x, y, z] з кольором за рядком і стовпцем. */
export function gridGeometry(rows, colorAt) {
  const n = rows[0].length, pos = [], col = [], idx = [], c = new THREE.Color(); rows.forEach((r, i) => r.forEach((p, j) => { pos.push(...p); c.set(colorAt(i, j)); col.push(c.r, c.g, c.b); if (i && j) { const a = (i - 1) * n + j - 1, b = a + 1, d = i * n + j - 1, e = d + 1; idx.push(a, b, d, b, e, d); } }));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Рядок стібків уздовж ламаної: нитка майже втоплена, тож нормаль – як у шкіри під нею. */
export function stitches(kit, pts, step = 0.012, col = C.thread, r = 0.0009) {
  if (kit.lite) return; const a = V(0, 0, 0), b = V(0, 0, 0), c = new THREE.CatmullRomCurve3(pts.map(p => V(...p)), false, 'catmullrom', 0.2), n = Math.max(2, Math.floor(c.getLength() / step)), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = V(0, 1, 0), up = V(0, 0, 0), one = V(1, 1, 1);
  for (let i = 0; i < n; i++) { c.getPointAt((i + 0.18) / n, a); c.getPointAt((i + 0.82) / n, b); const l = a.distanceTo(b); Q.setFromUnitVectors(Y, b.clone().sub(a).normalize()); M.compose(a.add(b).multiplyScalar(0.5), Q, one); const g = new THREE.CylinderGeometry(r, r, l, 5, 1, true), q = g.attributes.normal; up.set(0, 1, 0.35).applyQuaternion(Q.invert()).normalize(); for (let k = 0; k < q.count; k++) q.setXYZ(k, q.getX(k) * 0.35 + up.x, q.getY(k) * 0.35 + up.y, q.getZ(k) * 0.35 + up.z); kit.add('plast', g, col, { parent: M }); }
}
/** М'яка тінь під річчю, що лежить на панелі. */
export const shade = (kit, w, l, x, y, z, yaw = 0) => kit.add('shade', new THREE.PlaneGeometry(w, l).rotateX(-PI / 2), 0xffffff, { at: [x, y, z], rot: [0, yaw, 0], uv: 'keep' });

/** Дефлектор: рамка, глибокий канал, поперечні ламелі, за ними поздовжні. M – площина передку. */
function vent(kit, M, w, h) {
  const o = { parent: M }, seg = kit.lite ? 20 : 44, a = w / 2, b = h / 2;
  kit.add('satin', rings([loop(a + 0.007, b + 0.007, -0.006, 7, seg), loop(a + 0.007, b + 0.007, 0.002, 7, seg), loop(a + 0.0055, b + 0.0055, 0.0036, 7, seg), loop(a + 0.0012, b + 0.0012, 0.0036, 7, seg), loop(a, b, 0.002, 7, seg)], false), C.satin, o);
  kit.add('plast', rings([loop(a, b, 0.002, 7, seg), loop(a - 0.001, b - 0.001, -0.02, 7, seg), loop(a - 0.004, b - 0.004, -0.05, 7, seg)]), C.deep, o);
  const n = Math.round(h / 0.0135); for (let i = 1; i < n; i++) kit.rbox('plast', C.hard, w - 0.004, 0.0022, 0.021, 0.001, 0, -b + i * h / n, -0.0085, { rot: [0.32, 0, 0], ...o });
  const m = kit.lite ? 5 : 11; for (let i = 1; i < m; i++) kit.box('plast', C.rubber, 0.0016, h - 0.006, 0.014, -a + i * w / m, 0, -0.030, { rot: [0, 0.25, 0], ...o });
  pad(kit, 'plast', C.hard, 0.0075, 0.012, [[1, -0.004], [1, 0.006], [0.85, 0.0085], [0.4, 0.008]], { n: 4, seg: 20, parent: M }); kit.box('satin', C.satin, 0.009, 0.0016, 0.001, 0, 0, 0.0086, o);
}
/** Поворотна ручка з рифленням і рискою, що світиться вночі. */
function knob(kit, M, x, y, r) {
  const o = { parent: M, at: [x, y, 0] }, n = kit.lite ? 18 : 60, c = (q, z, k = 0.035) => Array.from({ length: n }, (_, i) => { const a = i / n * 2 * PI, s = q * (1 - (i & 1 ? k : 0)); return [Math.cos(a) * s, Math.sin(a) * s, z]; });
  kit.add('satin', rings([c(r * 1.16, -0.003, 0), c(r * 1.16, 0.003, 0), c(r * 1.02, 0.0045, 0)], false), C.satin, o); kit.add('plast', rings([c(r, 0), c(r * 0.98, 0.017), c(r * 0.88, 0.0195, 0), c(r * 0.8, 0.0188, 0)]), C.hard, o); kit.box('glow', 0xffffff, 0.0022, r * 0.42, 0.0008, x, y + r * 0.58, 0.0202, { parent: M });
}

/** Козирок щитка приладів: замкнений тунель навколо екрана. */
export function binnacle(kit, DX) {
  const seg = kit.lite ? 36 : 84, yc = 2.062, at = (a, bu, bd, z, tilt = 0) => loop(a, bu, s => z + tilt * s, 4.4, seg, bd).map(([x, y, q]) => [DX + x, yc + y, q]);
  const L = [at(0.0004, 0.0002, 0.0002, -4.958), at(0.262, 0.010, 0.100, -4.954), at(0.318, 0.032, 0.118, -4.936), at(0.343, 0.053, 0.125, -4.908), at(0.350, 0.066, 0.126, -4.88), at(0.338, 0.116, 0.126, -4.76), at(0.326, 0.136, 0.126, -4.64, 0.006), at(0.319, 0.138, 0.125, -4.590, 0.012), at(0.312, 0.134, 0.122, -4.578, 0.013), at(0.303, 0.127, 0.114, -4.574, 0.013)], I = [at(0.303, 0.127, 0.114, -4.574, 0.013), at(0.296, 0.121, 0.107, -4.582, 0.012), at(0.290, 0.115, 0.104, -4.63), at(0.284, 0.108, 0.102, -4.705)];
  kit.add('trim', rings(L, false), C.soft); kit.add('plast', rings(I, false), C.deep);
  const arc = L[7].filter(p => p[1] > yc + 0.02).sort((p, q) => p[0] - q[0]).map(p => [p[0], p[1] + 0.0012, p[2] - 0.014]); stitches(kit, arc, 0.011);
  pad(kit, 'gloss', 0x060607, 0.283, 0.108, [[1, -0.02], [1, 0], [0.4, 0]], { n: 5, seg: 48, at: [DX, 2.062, -4.644], rot: [-0.34, 0, 0] });
}

/** Середня консоль навколо екрана навігатора. CM – її система: екран у (0; 0,045). */
export function console_(kit, CM) {
  const o = { parent: CM };
  pad(kit, 'trim', C.soft, 0.212, 0.262, [[1.06, -0.17], [1.02, -0.05], [1, -0.022], [0.988, -0.010], [0.965, -0.003], [0.93, 0], [0.5, 0]], { n: 7, seg: 76, at: [0, -0.098, 0], ...o });
  kit.add('satin', rings([loop(0.1690, 0.1175, -0.002, 9, 64), loop(0.1690, 0.1175, 0.0075, 9, 64), loop(0.1675, 0.1160, 0.0090, 9, 64), loop(0.1640, 0.1125, 0.0090, 9, 64)], false), C.satin, { at: [0, 0.045, 0], ...o }); pad(kit, 'gloss', 0x060607, 0.1645, 0.1130, [[1, 0], [1, 0.0092], [0.99, 0.0100], [0.5, 0.0100]], { n: 9, seg: 48, at: [0, 0.045, 0], ...o });
  for (const s of [-1, 1]) vent(kit, CM.clone().multiply(mat([s * 0.094, -0.123, 0.0015])), 0.158, 0.056);
  const S = [['hazard', 'fan', 'snow', 'window', 'seat', 'heat'], ['beacon', 'work', 'diff', 'asr', 'axle', 'tent']]; pad(kit, 'gloss', 0x0b0b0c, 0.189, 0.0395, [[1, -0.002], [1, 0.0012], [0.99, 0.0018]], { n: 9, seg: 48, at: [0, -0.2155, 0], ...o });
  S.forEach((row, j) => row.forEach((s, i) => { key(kit, 0.0590, 0.0345, -0.1535 + i * 0.0614, -0.1975 - j * 0.0365, 0.0012, s, CM); if ((i * 5 + j * 3) % 4 === 0) kit.box('glow', 0xffb060, 0.010, 0.0012, 0.0006, -0.1535 + i * 0.0614, -0.1855 - j * 0.0365, 0.0045, o); }));
  for (const s of [-1, 0, 1]) knob(kit, CM.clone().multiply(mat([0, 0, 0.0006])), s * 0.118, -0.300, s ? 0.0235 : 0.019); for (const [x, s] of [[-0.059, 'up'], [0.059, 'down']]) key(kit, 0.036, 0.024, x, -0.300, 0.0004, s, CM);
}

/** Бічні дефлектори, вимикачі світла, решітка обдуву скла, декоративна нитка металу. profile(x) – переріз панелі. */
export function dashDetails(kit, profile, along) {
  for (const [x, y, z, w, yaw] of [[-1.03, 1.925, -4.391, 0.148, 0.22], [1.0, 1.925, -4.470, 0.165, -0.3], [0.62, 1.93, -4.442, 0.165, -0.12]]) vent(kit, mat([x, y, z], [-0.12, yaw, 0]), w, 0.056);
  const q = mat([-1.03, 1.825, -4.402], [-0.1, 0.2, 0]); pad(kit, 'gloss', 0x0b0b0c, 0.086, 0.030, [[1, -0.006], [1, 0.001], [0.98, 0.0018]], { n: 6, seg: 40, parent: q }); knob(kit, q.clone().multiply(mat([0, 0, 0.001])), -0.050, 0, 0.0205); key(kit, 0.034, 0.040, 0.010, 0, 0.0012, 'fog', q); key(kit, 0.034, 0.040, 0.0475, 0, 0.0012, 'beam', q);
  for (const [a, b] of [[-1.13, -0.22], [0.31, 1.13]]) kit.tube('satin', C.satin, along(a, b, 8, 0.004, 0.0035, 26), 0.0024, { n: 60, seg: 6 });
  const n = kit.lite ? 16 : 60; for (let i = 0; i < n; i++) { const x = -0.98 + 1.96 * (i + 0.5) / n, p = profile(x), z = p[1][0] + 0.055, y = p[1][1] + (p[2][1] - p[1][1]) * 0.055 / (p[2][0] - p[1][0]); if (Math.abs(x - DX0) < 0.36) continue; kit.box('plast', C.deep, 1.96 / n * 0.72, 0.0016, 0.020, x, y + 0.0006, z, { rot: [0.10, 0, 0] }); }
  for (const x of [-1.06, 1.06]) { const p = profile(x); kit.cyl('plast', C.deep, 0.034, 0.005, 'y', x, p[2][1] + 0.002, p[2][0] + 0.01, { seg: 28 }); kit.add('satin', new THREE.TorusGeometry(0.035, 0.0018, 6, kit.lite ? 16 : 36).rotateX(PI / 2), C.satin, { at: [x, p[2][1] + 0.0035, p[2][0] + 0.01] }); }
}
/** Кожух колонки й підкермові важелі; W – система керма. */
export function column(kit, W) {
  const o = { parent: W }; pad(kit, 'plast', C.hard, 0.080, 0.066, [[1.05, -0.26], [1.02, -0.10], [0.98, -0.062], [0.90, -0.050], [0.5, -0.048]], { n: 3.6, seg: 44, at: [0, -0.012, 0], ...o }); kit.box('plast', C.deep, 0.158, 0.0014, 0.17, 0, -0.004, -0.15, o);
  for (const [m, y, s] of [[-1, 0.030, 'beam'], [1, 0.030, 'gap'], [-1, -0.034, 'horn']]) {
    const c = new THREE.CatmullRomCurve3([V(m * 0.066, y, -0.080), V(m * 0.110, y * 1.25, -0.076), V(m * 0.150, y * 1.45, -0.066), V(m * 0.192, y * 1.55, -0.058)]), N = kit.lite ? 6 : 16, list = [], p = V(0, 0, 0);
    for (let i = 0; i <= N; i++) { c.getPointAt(i / N, p); const t = i / N, a = 0.0052 + 0.0062 * sm(0.45, 0.75, t) - 0.003 * sm(0.96, 1, t), b = 0.0048 + 0.0022 * sm(0.45, 0.75, t) - 0.003 * sm(0.96, 1, t); list.push(Array.from({ length: 14 }, (_, j) => { const q = j / 14 * 2 * PI * m; return [p.x, p.y + Math.cos(q) * a, p.z + Math.sin(q) * b]; })); }
    kit.add('plast', rings(list), C.hard, o); icon(kit, s, 0.013, m * 0.170, y * 1.5, -0.0535, W);
  }
}

/** Передня стійка: накладка, ущільнювачі скла, поручень. */
export function pillar(kit, m) {
  const st = u => (u < 0.7 ? { k: 'c', v: WIN.wsC + (1 - WIN.wsC) * u / 0.7, m } : null), P = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0), pt = (y, u, inset, o) => { const s = st(u); if (s) return stationPoint(y, s, o, inset); stationPoint(y, { k: 'c', v: 1, m }, a, inset); stationPoint(y, { k: 's', v: WIN.zA, m }, b, inset); return o.lerpVectors(a, b, (u - 0.7) / 0.3); };
  const rows = []; for (let i = 0; i <= 14; i++) { const y = 1.86 + (WIN.ws1 - 1.86) * i / 14, r = []; for (let j = 0; j <= 14; j++) { const u = j / 14; pt(y, u, 0.050 + 0.020 * Math.sin(u * PI) ** 0.55, P); r.push([P.x, P.y, P.z]); } rows.push(m < 0 ? r.reverse() : r); }
  kit.add('cloth', gridGeometry(rows, () => C.textile), 0xffffff);
  for (const [u, y0, y1] of [[0.0, 1.86, WIN.ws1], [1.0, WIN.sw0, WIN.sw1]]) { const p = []; for (let i = 0; i <= 8; i++) { pt(y0 + (y1 - y0) * i / 8, u, 0.047, P); p.push([P.x, P.y, P.z]); } kit.tube('plast', C.rubber, p, 0.0085, { n: 24, seg: 7 }); }
  const p = []; for (const [t, d] of [[0, 0.004], [0.035, 0.034], [0.09, 0.045], [0.5, 0.050], [0.91, 0.045], [0.965, 0.034], [1, 0.004]]) { pt(2.10 + 0.34 * t, 0.55, 0.066, P); p.push([P.x - m * d * 0.25, P.y, P.z + d]); } kit.tube('trim', C.soft, p, 0.0125, { n: 34, seg: 12, tension: 0.5 }); for (const q of [p[0], p[6]]) kit.add('plast', new THREE.SphereGeometry(0.020, 14, 10), C.hard, { at: q, scale: [1, 1.25, 0.6] }); return p;
}
/** Двері: одна вигнута карта (підвіконня, вставка, підлокітник, низ), ручка, кнопки склопідіймачів, динамік, кишеня; ремінь на задній стійці. */
export function door(kit, m) {
  const D = [[1.868, 0.000, 0], [1.870, 0.026, 0], [1.862, 0.046, 0], [1.846, 0.055, 0], [1.822, 0.050, 0], [1.806, 0.036, 0], [1.798, 0.030, 1], [1.770, 0.028, 1], [1.742, 0.030, 1], [1.728, 0.036, 2], [1.716, 0.070, 2], [1.700, 0.086, 2], [1.676, 0.088, 2], [1.654, 0.076, 2], [1.640, 0.046, 2], [1.626, 0.032, 3], [1.560, 0.028, 3], [1.500, 0.030, 3], [1.465, 0.034, 3]], K = [C.soft, C.tan, C.soft, 0x674830], x0 = 1.197;
  const n = kit.lite ? 12 : 30, rows = []; for (let i = 0; i <= n; i++) { const z = -4.64 + 1.30 * i / n, arm = sm(-4.46, -4.24, z) * sm(-3.36, -3.44, z); const r = D.map(([y, d, k]) => [m * (x0 - (k === 2 ? 0.030 + (d - 0.030) * arm : d)), y, z]); rows.push(m > 0 ? r : r.reverse()); }
  kit.add('trim', gridGeometry(rows, (i, j) => K[D[m > 0 ? j : D.length - 1 - j][2]]), 0xffffff);
  const X = d => m * (x0 - d); stitches(kit, [[X(0.052), 1.853, -4.60], [X(0.052), 1.853, -3.36]], 0.012); stitches(kit, [[X(0.0375), 1.808, -4.60], [X(0.0375), 1.808, -3.36]], 0.012);
  kit.tube('satin', C.satin, [[X(0.026), 1.768, -4.06], [X(0.056), 1.772, -4.045], [X(0.066), 1.774, -4.00], [X(0.066), 1.774, -3.92], [X(0.056), 1.772, -3.875], [X(0.026), 1.768, -3.86]], 0.0085, { n: 30, seg: 10, tension: 0.5 });
  const T = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(-PI / 2 + 0.05, 0, 0)).setPosition(X(0.060), 1.7185, -4.10); pad(kit, 'gloss', 0x0b0b0c, 0.024, 0.100, [[1, -0.02], [1, 0.0005], [0.97, 0.0015]], { n: 6, seg: 36, parent: T }); ['window', 'window', 'lock', 'mirror'].forEach((s, i) => key(kit, 0.036, 0.040, 0, 0.069 - i * 0.046, 0.0012, s, T));
  const F = new THREE.Matrix4().makeRotationY(-m * PI / 2).setPosition(X(0.030), 1.585, -4.46); kit.add('satin', new THREE.TorusGeometry(0.066, 0.0022, 6, kit.lite ? 18 : 48), C.satin, { parent: F }); kit.cyl('cloth', C.deep, 0.066, 0.006, 'z', 0, 0, 0, { seg: 36, parent: F });
  kit.rbox('plast', C.hard, 0.012, 0.115, 0.62, 0.005, X(0.090), 1.520, -3.80); kit.box('plast', C.hard, 0.06, 0.008, 0.62, X(0.060), 1.468, -3.80); for (const z of [-4.108, -3.492]) kit.box('plast', C.hard, 0.06, 0.115, 0.006, X(0.060), 1.520, z); kit.rbox('gloss', 0xc9c2a6, 0.012, 0.20, 0.13, 0.002, X(0.062), 1.565, -3.95, { rot: [0, 0, m * 0.06] }); kit.cyl('gloss', 0x6d8f9c, 0.030, 0.20, 'y', X(0.058), 1.575, -3.62, { seg: 18, r2: 0.028 }); kit.cyl('plast', 0x2b5f9e, 0.014, 0.022, 'y', X(0.058), 1.690, -3.62, { seg: 14 });
  const w = []; for (let i = 0; i <= 28; i++) { const t = i / 28 * 4, c = [[WIN.zA + 0.01, WIN.sw0], [WIN.zB - 0.01, WIN.sw0], [WIN.zB - 0.01, WIN.sw1], [WIN.zA + 0.01, WIN.sw1], [WIN.zA + 0.01, WIN.sw0]], k = Math.min(3, Math.floor(t)), f = t - k, z = c[k][0] + (c[k + 1][0] - c[k][0]) * f, y = c[k][1] + (c[k + 1][1] - c[k][1]) * f, q = stationPoint(y, { k: 's', v: z, m }, V(0, 0, 0), 0.050); if (i < 28) w.push([q.x, q.y, Math.max(q.z, WIN.zA)]); } kit.tube('plast', C.rubber, w, 0.0085, { n: 120, seg: 6, closed: true, tension: 0.05 });
  // ремінь безпеки на задній стійці
  const B = [[X(0.020), 2.70, -3.255], [X(0.032), 2.2, -3.24], [X(0.030), 1.62, -3.23]]; for (let i = 0; i < 2; i++) { const a = V(...B[i]), b = V(...B[i + 1]), d = b.clone().sub(a), l = d.length(); kit.add('cloth', new THREE.BoxGeometry(0.0022, l, 0.047), C.belt, { parent: new THREE.Matrix4().compose(a.add(b).multiplyScalar(0.5), new THREE.Quaternion().setFromUnitVectors(V(0, -1, 0), d.normalize()), V(1, 1, 1)) }); } kit.rbox('plast', C.hard, 0.020, 0.075, 0.066, 0.008, X(0.018), 2.715, -3.255, { seg: 2 }); kit.rbox('satin', C.satin, 0.006, 0.050, 0.026, 0.003, X(0.036), 1.98, -3.236);
}
/** Стеля: полиця над склом із трьома шафками, плафони, козирки, рація з витим шнуром. */
export function ceiling(kit) {
  kit.rbox('plast', C.hard, 2.2, 0.20, 0.42, 0.03, 0, 3.05, -4.46, { seg: 2 }); for (const x of [-0.7, 0, 0.7]) { pad(kit, 'plast', 0x4a4641, 0.330, 0.066, [[1, -0.008], [1, 0.004], [0.985, 0.0075], [0.95, 0.009], [0.5, 0.010]], { n: 9, seg: 44, at: [x, 3.055, -4.250] }); kit.rbox('satin', C.satin, 0.085, 0.010, 0.010, 0.003, x, 3.010, -4.238); }
  for (const x of [-0.42, 0.42]) { const q = mat([x, 2.9485, -4.36], [PI / 2, 0, 0]); pad(kit, 'plast', C.hard, 0.060, 0.034, [[1, -0.004], [1, 0.004], [0.95, 0.006]], { n: 5, seg: 32, parent: q }); for (const s of [-1, 1]) kit.cyl('gloss', 0xcfcabd, 0.018, 0.004, 'z', s * 0.027, 0, 0.0065, { seg: 22, parent: q }); }
  for (const m of [-1, 1]) { pad(kit, 'trim', 0x6e675d, 0.455, 0.064, [[1, -0.010], [1.0, 0.004], [0.985, 0.008], [0.94, 0.009], [0.5, 0.009]], { n: 9, seg: 60, at: [m * 0.52, 2.885, -4.660], rot: [0.42, 0, 0] }); stitches(kit, [[m * 0.52 - 0.43, 2.8375, -4.670], [m * 0.52 + 0.43, 2.8375, -4.670]], 0.012, 0x4c463d); }
  kit.rbox('plast', C.deep, 0.17, 0.05, 0.12, 0.008, 0.40, 2.92, -4.36); kit.rbox('gloss', 0x0a0b0c, 0.07, 0.018, 0.004, 0.001, 0.38, 2.925, -4.298); for (let i = 0; i < 3; i++) kit.cyl('plast', C.hard, 0.0075, 0.012, 'z', 0.435 + i * 0.02, 2.915, -4.296, { seg: 14 });
  pad(kit, 'plast', C.hard, 0.030, 0.046, [[0.9, -0.020], [1, -0.012], [1, 0.008], [0.93, 0.013], [0.5, 0.014]], { n: 4, seg: 28, at: [0.545, 2.905, -4.315], rot: [0, 0.25, 0] }); for (let i = 0; i < 5; i++) kit.box('plast', C.deep, 0.030, 0.0018, 0.001, 0.548, 2.892 + i * 0.006, -4.3010, { rot: [0, 0.25, 0] });
  const cord = [], N = kit.lite ? 40 : 190; for (let i = 0; i <= N; i++) { const t = i / N, a = t * 2 * PI * 19, s = 0.0075 * Math.min(1, 8 * t, 8 * (1 - t)); cord.push([0.545 - 0.115 * t + s * Math.cos(a), 2.862 - 0.085 * Math.sin(t * PI) + 0.030 * t + s * 0.35 * Math.sin(a), -4.315 + s * Math.sin(a)]); } kit.tube('plast', C.rubber, cord, 0.0019, { n: N * 2, seg: 5 });
}
