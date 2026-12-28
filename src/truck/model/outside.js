// Вантажівка зовні: фари й ліхтарі з глибиною, решітки з похилих ламелей, обтічники, задня стінка кабіни, борти причепа.
// Усе в тих самих сітках за матеріалом (Kit). Право будуємо, ліво – дзеркало.
import * as THREE from 'three';
import { DIM } from '../config.js';
import { LAMP, rng } from './kit.js';
import { surface, patch, onSurface, sectionAt } from './shape.js';
import { rings, pad, emblem } from './steering.js';
import { gridGeometry } from './dash.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z), UP = V(0, 1, 0), P = V(0, 0, 0), N = V(0, 0, 0), FLIP = new THREE.Matrix4().makeScale(-1, 1, 1);
const K = { black: 0x0b0c0d, slat: 0x3b4046, dark: 0x1b1d20, mid: 0x34383c, chrome: 0xeef1f4, steel: 0x8b9094, alu: 0xc9cdd0, amber: 0xff8a10, red: 0x8f100a, dot: 0xff2a18, head: 0xe6eefb };
const mir = (m, M) => (m < 0 ? (M ? FLIP.clone().multiply(M) : FLIP) : M);
/** Система на поверхні кабіни: Z – назовні, Y – угору. ahead 0…1 – наскільки повернути її просто вперед. */
function frame(y, s, off = 0, ahead = 0) { surface(y, s, off, P, N); N.y = 0; N.normalize().lerp(V(0, 0, -1), ahead).normalize(); return new THREE.Matrix4().makeBasis(V(0, 0, 0).crossVectors(UP, N), UP, N).setPosition(P); }
/** Контури-суперквадрати на поверхні кабіни: L(d, off) – відступ від краю d, виліт off. */
const outline = (sc, yc, a, b, { n = 7, seg = 64, slant = 0 } = {}) => (d, off) => Array.from({ length: seg }, (_, i) => { const t = i / seg * 2 * PI, c = Math.cos(t), q = Math.sin(t), e = 2 / n, s = sc - (a - d) * Math.sign(c) * Math.abs(c) ** e; surface(yc + (b - d) * Math.sign(q) * Math.abs(q) ** e + slant * (s - sc), s, off, P); return [P.x, P.y, P.z]; });
/** Стрічка сталого перерізу [[dy, off]…] уздовж поверхні від s0 до s1. */
function ribbon(y, prof, s0, s1, ns = 16) {
  const list = Array.from({ length: ns + 1 }, (_, i) => prof.map(([d, o]) => { surface(y + d, s0 + (s1 - s0) * i / ns, o, P); return [P.x, P.y, P.z]; })), g = rings(list, false), q = g.attributes.normal; let k = 0; prof.forEach((p, i) => { if (p[1] > prof[k][1]) k = i; });
  const mid = (ns >> 1) * prof.length + k; surface(y, s0 + (s1 - s0) * 0.5, 0, P, N); if (N.x * q.getX(mid) + N.y * q.getY(mid) + N.z * q.getZ(mid) < 0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i]; ix[i] = ix[i + 1]; ix[i + 1] = t; } for (let i = 0; i < q.count; i++) q.setXYZ(i, -q.getX(i), -q.getY(i), -q.getZ(i)); }
  return g;
}
const LOUVRE = [[-0.030, 0.010], [0.010, 0.026], [0.016, 0.028], [0.020, 0.025], [0.018, 0.018], [-0.022, 0.008]];

/** Межі отвору під фару в бампері: ці рядки й станції додано до поверхні, а клітинки між ними вирізано. */
export const HOLE = { y0: 0.717, y1: 0.973, f: 0.812, z: -4.747 };
/** Відбивач-чаша, R – радіус обідка. */
function bowl(kit, M, R, depth = 0.55) { const g = new THREE.LatheGeometry([[0.10, -1], [0.40, -0.93], [0.66, -0.70], [0.86, -0.36], [0.95, 0], [1, 0.02], [1.02, -0.1]].map(([r, z]) => new THREE.Vector2(r * R, z * R * depth)), kit.lite ? 16 : 36).rotateX(PI / 2); kit.add('chrome', g, K.chrome, { parent: M }); }
export function headlamp(kit, m) {
  const hi = !kit.lite, o = { parent: mir(m) }, sl = 0.02, L = outline(1.135, 0.845, 0.372, 0.140, { slant: sl, seg: hi ? 72 : 36 }), yy = (y, s) => y + sl * (s - 1.135);
  kit.add('dark', rings([L(-0.007, -0.012), L(-0.006, 0.005), L(0.002, 0.005)], false), K.black, o);
  kit.add('plast', rings([L(0, -0.004), L(0, 0.010), L(0.005, 0.0135), L(0.017, 0.0135), L(0.023, 0.009), L(0.025, -0.008), L(0.030, -0.078)], false), K.black, o); const deep = s => -0.074 + 0.058 * Math.max(0, Math.min(1, (s - 1.14) / 0.24)), floor = [0.700, 0.990].map(y => Array.from({ length: 15 }, (_, i) => { const s = 0.770 + 0.730 * i / 14; surface(y, s, deep(s), P); return [P.x, P.y, P.z]; })); kit.add('plast', gridGeometry(floor.map(q => q.reverse()), () => 0xffffff), 0x15171a, o);
  for (const [s, R, lens] of [[0.905, 0.087, 1], [1.075, 0.076, 0]]) {
    const M = mir(m, frame(yy(0.846, s), s, lens ? -0.014 : -0.026, lens ? 0.6 : 0.42)); bowl(kit, M, R, 0.62); kit.add('chrome', new THREE.TorusGeometry(R * 1.0, 0.0035, 6, hi ? 40 : 16), K.chrome, { parent: M });
    if (lens) { kit.cyl('plast', K.black, 0.043, 0.030, 'z', 0, 0, -0.030, { seg: 28, parent: M }); kit.add('lamp', new THREE.SphereGeometry(0.038, hi ? 24 : 12, 8, 0, PI * 2, 0, PI / 2).rotateX(PI / 2).scale(1, 1, 0.62), K.head, { at: [0, 0, -0.016], parent: M, lamp: LAMP.head }); kit.add('chrome', new THREE.TorusGeometry(0.041, 0.0028, 6, hi ? 32 : 14), K.chrome, { at: [0, 0, -0.015], parent: M }); }
    else { kit.add('lamp', new THREE.SphereGeometry(0.016, 12, 8), K.head, { at: [0, 0, -0.030], parent: M, lamp: LAMP.head }); kit.cyl('chrome', K.chrome, 0.019, 0.006, 'z', 0, 0, -0.014, { seg: 20, parent: M }); }
  }
  // денний вогонь – тонкий світловод уздовж нижнього краю; поворот – п'ять сегментів; між ними ребра
  kit.tube('lamp', 0xf4f8ff, onSurface([[0.800, 0.915], [0.800, 0.800], [0.803, 0.762], [0.822, 0.7435], [0.90, 0.7415], [1.10, 0.7455], [1.30, 0.7495], [1.462, 0.7525]], -0.004), 0.0058, { n: hi ? 60 : 24, seg: 8, tension: 0.35, lamp: LAMP.drl, ...o });
  for (let i = 0; i < 5; i++) { const s = 1.205 + i * 0.052; kit.add('lamp', patch({ s0: s, s1: s + 0.044, y0: yy(0.898, s), y1: yy(0.944, s), off: -0.010, th: 0.012, ns: 2 }), K.amber, { lamp: m < 0 ? LAMP.left : LAMP.right, ...o }); }
  for (let i = 0; i < 4; i++) kit.add('plast', patch({ s0: 1.200, s1: 1.476, y0: t => 0.776 + i * 0.030 + 0.006 * t, y1: t => 0.782 + i * 0.030 + 0.006 * t, off: -0.012 - i * 0.004, th: 0.045, ns: 6 }), K.slat, o);
  kit.add('lens', patch({ s0: 0.783, s1: 1.487, y0: t => 0.719 + 0.014 * t, y1: t => 0.957 + 0.014 * t, off: 0.005, th: 0.001, ns: 14, ny: 2 }), 0xffffff, o);
  // протитуманна фара в темній частині бампера
  const Q = mir(m, frame(0.50, 0.93, 0.0, 0.5)); pad(kit, 'plast', K.black, 0.112, 0.056, [[1, -0.02], [1, 0.014], [0.97, 0.018], [0.80, 0.018], [0.76, 0.012], [0.70, -0.004]], { n: 5, seg: 40, parent: Q }); bowl(kit, Q.clone().multiply(new THREE.Matrix4().makeTranslation(m < 0 ? 0.03 : 0.03, 0, 0.014)), 0.034, 0.5); kit.add('lamp', new THREE.SphereGeometry(0.013, 10, 6), K.head, { at: [0.03, 0, 0.004], parent: Q, lamp: LAMP.head }); for (let i = 0; i < 3; i++) kit.box('plast', K.slat, 0.052, 0.004, 0.014, -0.034, -0.018 + i * 0.018, 0.006, { parent: Q });
}

/** Решітка: рамка, похилі ламелі, знак гри. */
export function grille(kit) {
  const hi = !kit.lite, L = outline(0, 1.405, 0.905, 0.262, { n: 9, seg: hi ? 88 : 40 }); kit.add('dark', rings([L(-0.007, -0.012), L(-0.006, 0.006), L(0.002, 0.006)], false), K.black);
  kit.add('plast', rings([L(0, -0.004), L(0, 0.020), L(0.006, 0.027), L(0.026, 0.027), L(0.033, 0.021), L(0.036, 0.004)], false), K.black); kit.add('plast', patch({ s0: -0.886, s1: 0.886, y0: 1.162, y1: 1.648, off: 0.006, th: 0.012, ns: hi ? 26 : 16 }), 0x050506); kit.add('chrome', rings([L(0.0255, 0.0272), L(0.0275, 0.0290), L(0.0300, 0.0272)], false), K.chrome);
  for (let i = 0; i < 7; i++) { const y = 1.195 + i * 0.066, w = 0.866 - (i === 0 || i === 6 ? 0.008 : 0); kit.add('plast', ribbon(y, LOUVRE, -w, w, hi ? 28 : 12), K.slat); }
  const M = frame(1.405, 0, 0.026); pad(kit, 'plast', K.black, 0.150, 0.150, [[1, -0.02], [1, 0.004], [0.97, 0.008], [0.5, 0.009]], { n: 2, seg: 56, parent: M }); kit.add('chrome', new THREE.TorusGeometry(0.147, 0.004, 6, hi ? 56 : 24), K.chrome, { at: [0, 0, 0.006], parent: M });
  emblem({ lite: kit.lite, add: (k, g, c, o) => kit.add('chrome', g, K.chrome, o) }, 0.118, 0.010, { at: [0, -0.002, 0.009], parent: M });
}
/** Бампер: нижня решітка, номер на кронштейні, заглушка буксирного ока, губа. */
export function bumper(kit, plate) {
  const hi = !kit.lite, L = outline(0, 0.79, 0.690, 0.128, { n: 8, seg: hi ? 72 : 36 }); kit.add('dark', rings([L(-0.006, -0.012), L(-0.005, 0.005), L(0.002, 0.005)], false), K.black); kit.add('plast', rings([L(0, -0.004), L(0, 0.012), L(0.006, 0.017), L(0.020, 0.017), L(0.026, 0.012), L(0.028, 0.002)], false), K.black); kit.add('plast', patch({ s0: -0.676, s1: 0.676, y0: 0.678, y1: 0.902, off: 0.005, th: 0.010, ns: hi ? 22 : 14 }), 0x050506);
  for (let i = 0; i < 4; i++) kit.add('plast', ribbon(0.715 + i * 0.056, LOUVRE.map(([d, o]) => [d * 0.85, o * 0.72]), -0.658, 0.658, hi ? 24 : 10), K.slat);
  const M = frame(0.565, 0, 0.012); pad(kit, 'plast', K.black, 0.276, 0.070, [[1, -0.03], [1, 0.004], [0.985, 0.007], [0.5, 0.007]], { n: 10, seg: 40, parent: M }); plate(M); for (const x of [-0.20, 0.20]) kit.cyl('chrome', K.chrome, 0.006, 0.004, 'z', x, 0.045, 0.0085, { seg: 10, parent: M });
  const T = frame(0.60, 0.50, 0.004); pad(kit, 'dark', K.mid, 0.052, 0.040, [[1, -0.006], [1, 0.002], [0.95, 0.004], [0.5, 0.004]], { n: 5, seg: 28, parent: T });
  kit.add('dark', ribbon(0.335, [[-0.034, 0.002], [-0.024, 0.040], [-0.012, 0.050], [0.004, 0.046], [0.020, 0.016], [0.028, 0.002]], -1.36, 1.36, hi ? 40 : 16), K.dark);
}

/** Бічний обтічник за кабіною: продовжує переріз кабіни, угорі скошений, край у гумі. */
export function fairing(kit, m) {
  const hi = !kit.lite, ny = hi ? 26 : 10, nz = hi ? 8 : 3, end = y => -2.30 - 0.42 * Math.max(0, (y - 2.7) / 0.82) ** 2.2, at = (i, j, d) => { const y = 1.17 + 2.35 * i / ny, z0 = -2.875, z = z0 + (end(y) - z0) * j / nz, t = (z - z0) / 0.57; return [sectionAt(y)[0] + 0.004 - 0.035 * t * t - d, y, z]; };
  const grid = (d, inv) => gridGeometry(Array.from({ length: ny + 1 }, (_, i) => { const r = Array.from({ length: nz + 1 }, (_, j) => at(i, j, d)); return inv ? r : r.reverse(); }), () => 0xffffff), o = { parent: mir(m) };
  kit.add('paint', grid(0, false), 0x123f7a, o); kit.add('dark', grid(0.026, true), K.dark, o);
  const e = []; for (let i = 0; i <= ny; i++) { const p = at(i, nz, 0.013); e.push([p[0], p[1], p[2] + 0.004]); } for (let j = nz - 1; j >= 0; j--) { const p = at(ny, j, 0.013); e.push([p[0], p[1] + 0.004, p[2]]); } kit.tube('dark', K.black, e, 0.0165, { n: hi ? 70 : 24, seg: 8, tension: 0.2, ...o });
  kit.tube('dark', K.black, Array.from({ length: 9 }, (_, i) => { const y = 1.17 + 2.3 * i / 8; return [sectionAt(y)[0] + 0.002, y, -2.878]; }), 0.006, { n: 30, seg: 5, ...o });
  if (hi) for (const y of [1.55, 2.25, 2.95]) kit.tube('metal', K.steel, [[0.98, y, -2.80], [1.17, y, -2.47]], 0.011, { n: 2, seg: 8, ...o });
}
/** Задня стінка: ребра жорсткості, повітрозабірник, вихлоп у кожусі, робочі ліхтарі, поручні, шафа пневматики. */
export function backWall(kit) {
  const hi = !kit.lite, z = -2.795; for (const x of [-0.62, -0.31, 0, 0.31, 0.62]) kit.rbox('paint', 0x123f7a, 0.055, 1.75, 0.022, 0.01, x, 2.24, z);
  kit.rbox('dark', K.dark, 0.30, 1.62, 0.21, 0.05, 0.88, 2.26, -2.69, { seg: hi ? 3 : 1 }); for (let i = 0; i < 16; i++) kit.box('dark', K.black, 0.232, 0.014, 0.012, 0.88, 2.42 + i * 0.038, -2.583, { rot: [0.5, 0, 0] }); kit.rbox('dark', K.black, 0.34, 0.07, 0.26, 0.03, 0.88, 3.10, -2.69, { seg: 2 });
  for (let i = 0; i < 5; i++) kit.add('dark', new THREE.TorusGeometry(0.095, 0.022, 6, hi ? 22 : 10).rotateX(PI / 2), K.black, { at: [0.88, 1.20 + i * 0.048, -2.69] });
  kit.cyl('metal', K.steel, 0.058, 2.0, 'y', -0.93, 2.28, -2.66, { seg: 20 }); kit.cyl('chrome', 0xb9bfc4, 0.084, 1.35, 'y', -0.93, 2.10, -2.66, { seg: 28, open: true }); if (hi) for (let i = 0; i < 17; i++) for (const a of [-0.7, 0, 0.7]) kit.rbox('plast', K.black, 0.022, 0.045, 0.004, 0.0019, -0.93 + Math.sin(a) * 0.0835, 1.50 + i * 0.073, -2.66 + Math.cos(a) * 0.0835, { rot: [0, a, 0] });
  kit.add('chrome', new THREE.TorusGeometry(0.10, 0.052, hi ? 14 : 8, hi ? 14 : 8, 1.0).rotateY(PI / 2), 0xb9bfc4, { at: [-0.93, 3.28, -2.56] }); for (const y of [1.55, 2.65]) kit.rbox('metal', K.steel, 0.20, 0.03, 0.17, 0.008, -0.93, y, -2.70);
  for (const x of [-0.45, 0.45]) { const M = new THREE.Matrix4().makeRotationX(0.45).setPosition(x, 3.18, -2.70); pad(kit, 'dark', K.black, 0.075, 0.058, [[0.8, -0.05], [1, -0.02], [1, 0.012], [0.93, 0.016], [0.86, 0.012]], { n: 5, seg: 28, parent: M }); kit.rbox('lamp', K.head, 0.122, 0.090, 0.004, 0.001, 0, 0, 0.0115, { parent: M, lamp: LAMP.reverse }); kit.box('dark', K.dark, 0.02, 0.09, 0.05, x, 3.13, -2.76); }
  kit.tube('metal', K.alu, [[-0.70, 1.62, -2.78], [-0.70, 1.64, -2.715], [-0.70, 1.70, -2.705], [-0.70, 2.30, -2.705], [-0.70, 2.36, -2.715], [-0.70, 2.38, -2.78]], 0.015, { n: 30, seg: 8 });
  kit.rbox('dark', K.mid, 0.56, 0.20, 0.07, 0.015, -0.10, 1.76, -2.765); [[0xb3261e, -0.27], [0xd9a514, -0.10], [0x1f1f22, 0.07]].forEach(([c, x]) => { kit.cyl('plast', c, 0.030, 0.045, 'z', x, 1.735, -2.715, { seg: 16 }); kit.cyl('metal', K.steel, 0.017, 0.05, 'z', x, 1.735, -2.70, { seg: 12 }); });
}
/** Початок шлангів на кабіні й кінці на причепі (система тягача й система причепа). */
export const HOSE = { from: [[-0.27, 1.735, -2.67], [-0.10, 1.735, -2.67], [0.07, 1.735, -2.67]], to: [[-0.30, 1.56, -1.665], [-0.10, 1.56, -1.665], [0.10, 1.56, -1.665]], col: [0xb3261e, 0xd9a514, 0x1f1f22] };

/** Задній ліхтар: корпус, комори з темним розсіювачем і рядами світлодіодів, спільне скло. chambers: [[зсув, ширина, колір, лампа]…]. */
export function tailLamp(kit, x, y, z, w, h, chambers) {
  const hi = !kit.lite, M = new THREE.Matrix4().makeTranslation(x, y, z); pad(kit, 'plast', K.black, w / 2, h / 2, [[0.96, -0.07], [1, -0.05], [1, 0.010], [0.985, 0.015], [0.955, 0.015], [0.945, 0.009], [0.5, 0.009]], { n: 9, seg: 48, parent: M });
  for (const [dx, cw, col, lamp] of chambers) {
    const white = lamp === LAMP.reverse, base = white ? 0xb8bcc2 : col === K.amber ? 0xa84c06 : K.red, hh = h - 0.050; pad(kit, 'lamp', base, cw / 2 - 0.004, hh / 2, [[1, 0.008], [1, 0.012], [0.93, 0.0165], [0.5, 0.0175]], { n: 7, seg: 24, at: [dx, 0, 0], parent: M, lamp });
    const nx = Math.max(1, Math.round((cw - 0.02) / (hi ? 0.0165 : 0.04))), ny = hi ? 6 : 2; for (let i = 0; i < nx; i++) for (let j = 0; j < ny; j++) kit.box('lamp', white ? 0xf4f6ff : col, hi ? 0.0085 : 0.02, hi ? 0.0085 : 0.02, 0.003, dx + ((i + 0.5) / nx - 0.5) * (cw - 0.02), ((j + 0.5) / ny - 0.5) * (hh - 0.022), 0.0175, { parent: M, lamp });
  }
  pad(kit, 'lens', 0xffffff, w / 2 * 0.952, h / 2 * 0.90, [[1, 0.012], [0.995, 0.024], [0.96, 0.027], [0.5, 0.028]], { n: 9, seg: 40, parent: M });
}
export const TAIL = K;

/** Борт причепа зовні: чотири алюмінієві профілі з пазами, злегка пом'яті. Лицем до +Z, початок – низ середини. */
function boardFace(len, seed, lite) {
  const r = rng(seed), H = 0.14, prof = lite ? [[0, -0.007], [0.007, 0], [0.036, 0.0], [0.039, 0.003], [0.043, 0.0], [0.133, 0]] : [[0, -0.008], [0.004, -0.0015], [0.007, 0], [0.034, 0], [0.0365, 0.0032], [0.0415, 0.0032], [0.044, 0], [0.096, 0], [0.0985, 0.0032], [0.1035, 0.0032], [0.106, 0], [0.133, 0], [0.136, -0.0015]];
  const dents = Array.from({ length: 7 }, () => [(r() - 0.5) * len * 0.92, 0.06 + r() * 0.44, 0.05 + r() * 0.16, 0.04 + r() * 0.07, (0.003 + r() * 0.007) * (r() < 0.85 ? -1 : 0.5)]), n = lite ? 8 : 44, rows = [];
  for (let k = 0; k < 4; k++) for (const [y, d] of [...prof, ...(k === 3 ? [[0.140, -0.008]] : [])]) { const Y = k * H + y; rows.push(Array.from({ length: n + 1 }, (_, i) => { const x = (i / n - 0.5) * len; let q = d + 0.0012 * Math.sin(x * 5.1 + seed + k) + 0.0009 * Math.sin(x * 11.7 + k * 2.1); for (const [dx, dy, sx, sy, A] of dents) q += A * Math.exp(-(((x - dx) / sx) ** 2) - ((Y - dy) / sy) ** 2); return [x, Y, q]; })); }
  return gridGeometry(rows, () => 0xffffff);
}
/** Борт з петлями й замками. M – система борту: Z назовні. */
export function board(kit, M, len, seed, col = 0xaab3ba) {
  const hi = !kit.lite, o = { parent: M }; kit.add('metal', boardFace(len, seed, kit.lite), col, o); kit.box('metal', col, len, 0.555, 0.020, 0, 0.279, -0.020, o); kit.rbox('metal', 0xbcc4ca, len, 0.022, 0.034, 0.006, 0, 0.566, -0.014, o);
  for (const e of [-1, 1]) {
    kit.rbox('dark', K.black, 0.028, 0.572, 0.036, 0.008, e * (len / 2 - 0.006), 0.284, -0.010, o);
    // замок: корпус, важіль, палець
    const x = e * (len / 2 - 0.085); kit.rbox('dark', K.dark, 0.075, 0.185, 0.014, 0.006, x, 0.435, 0.008, o); kit.rbox('metal', K.steel, 0.030, 0.150, 0.014, 0.006, x, 0.425, 0.022, { rot: [-0.05, 0, 0], ...o }); kit.cyl('metal', K.alu, 0.009, 0.075, 'x', x, 0.500, 0.019, { seg: 10, ...o }); kit.cyl('metal', K.steel, 0.011, 0.055, 'x', x + e * 0.055, 0.500, 0.010, { seg: 10, ...o });
  }
  const n = len > 3 ? 4 : 3; for (let i = 0; i < n; i++) { const x = (i + 0.5) / n * len - len / 2; kit.rbox('dark', K.mid, 0.060, 0.120, 0.010, 0.004, x, 0.045, 0.007, o); kit.cyl('metal', K.steel, 0.0135, 0.105, 'x', x, -0.012, 0.010, { seg: hi ? 12 : 8, ...o }); if (hi) for (const y of [0.030, 0.082]) for (const d of [-0.016, 0.016]) kit.cyl('metal', K.steel, 0.0055, 0.004, 'z', x + d, y, 0.0135, { seg: 8, ...o }); }
}
/** Передній щит причепа: рифлений лист у рамі, заклепки, шафа роз'ємів. */
export function headboard(kit, F, Z0) {
  const hi = !kit.lite, z = Z0 + 0.045, H = 1.50, W = 2.46; for (const f of [-1, 1]) { const n = 12, rows = []; for (const y of [0, H]) { const r = []; for (let i = 0; i < n; i++) for (const [u, d] of [[0, 0], [0.50, 0], [0.56, 0.016], [0.94, 0.016]]) r.push([-W / 2 + W * (i + u) / n, F + y, z + f * (0.004 + d)]); r.push([W / 2, F + y, z + f * 0.004]); rows.push(f > 0 ? r : r.reverse()); } const g = gridGeometry(rows, () => 0xffffff).toNonIndexed(); g.computeVertexNormals(); kit.add('metal', g, 0xaab3ba); }
  for (const m of [-1, 1]) kit.rbox('dark', K.mid, 0.085, H + 0.05, 0.085, 0.012, m * (W / 2 + 0.005), F + H / 2, z); kit.rbox('dark', K.mid, W + 0.10, 0.075, 0.095, 0.014, 0, F + H + 0.02, z); kit.rbox('dark', K.mid, W, 0.10, 0.075, 0.012, 0, F + 0.05, z);
  if (hi) for (const m of [-1, 1]) for (let i = 0; i < 18; i++) for (const f of [-1, 1]) kit.add('metal', new THREE.SphereGeometry(0.0075, 8, 3, 0, PI * 2, 0, PI / 2).rotateX(f * PI / 2), K.steel, { at: [m * (W / 2 + 0.005), F + 0.12 + i * 0.077, z + f * 0.0425] });
  // роз'єми гальм і електрики
  kit.rbox('dark', K.dark, 0.62, 0.20, 0.05, 0.012, 0, 1.58, Z0 + 0.005); HOSE.to.forEach(([x, y], i) => { kit.cyl('plast', HOSE.col[i], 0.034, 0.045, 'z', x, y, Z0 - 0.038, { seg: 16 }); kit.cyl('metal', K.steel, 0.020, 0.05, 'z', x, y, Z0 - 0.052, { seg: 12 }); }); kit.rbox('metal', K.alu, 0.10, 0.07, 0.012, 0.004, 0.24, 1.61, Z0 - 0.026);
}
