// Великі машини: міжміський автобус і сідловий тягач із напівпричепом. Оболонка – прямі боки, круглий край даху, похилий передок.
import * as THREE from 'three';
import { createShell, stations, spread, cut, Skin, poly, smax, caster, curve, clamp, lerp, smooth } from './shell.js';
import { Soup, GLASS } from './soup.js';
import { features } from './features.js';
import { countRows } from './car.js';
import { style as S, projector, plate, seat, person, steering, archWell } from './parts.js';

const PAINT = { col: [1, 1, 1], k: 0.95, seam: 0.3, dust: 0 };
const BUS = { L: 12, t0: 0.24, t1: 11.86, W: [[0.24, 1.17], [0.7, 1.235], [1.4, 1.25], [11.2, 1.25], [11.86, 1.21]], H: [[0.24, 2.98], [1.2, 3.03], [11.86, 3.03]], sill: [[0.24, 0.33], [2, 0.3], [10, 0.3], [11.86, 0.4]], yb: 1.62, yt: 2.66, r: 0.24, bow: [[0.24, 0.26], [1.2, 0.1], [2.2, 0], [11, 0], [11.86, 0]], rake: y => 0.115 * Math.max(0, y - 1.05) ** 1.7, rakeEnd: 2.6, front: { y: 1.5, x: 0.85, n: 5, plan: x => 0.13 * Math.abs(x / 1.2) ** 3 }, rear: { y: 1.7, x: 0.9, n: 6, plan: x => 0.04 * Math.abs(x / 1.2) ** 4, lean: y => 0.03 * Math.max(0, y - 1.4) + 0.5 * Math.max(0, 0.55 - y) ** 2 } };
const CAB = { L: 2.34, t0: 0.14, t1: 2.31, W: [[0.14, 1.19], [0.5, 1.235], [0.9, 1.245], [2.31, 1.245]], H: [[0.14, 3.46], [0.7, 3.62], [1.5, 3.66], [2.31, 3.66]], sill: [[0.14, 0.32], [2.31, 0.36]], yb: 1.72, yt: 2.62, r: 0.3, bow: [[0.14, 0.17], [0.7, 0.08], [1.3, 0], [2.31, 0]], rake: y => 0.05 * Math.max(0, y - 1.3) + 0.42 * Math.max(0, y - 2.6) ** 1.6, rakeEnd: 1.95, front: { y: 1.5, x: 0.9, n: 6, plan: x => 0.07 * Math.abs(x / 1.2) ** 3 }, rear: { y: 1.8, x: 0.95, n: 9, plan: () => 0, lean: () => 0 } };
const ROWS = 14;

function boxShell(c) {
  const f = {}; for (const k of ['W', 'H', 'sill', 'bow']) f[k] = curve(c[k]); const h = 0.707;
  const keys = t => { const W = f.W(t), H = f.H(t), y = f.sill(t), r = c.r, u = W - 0.05; return [[0, y], [0.6, y], [W - 0.1, y], [W - 0.03, y + 0.025], [W, y + 0.12], [W, lerp(y, c.yb, 0.55)], [W, c.yb - 0.12], [W, c.yb], [W - 0.008, lerp(c.yb, c.yt, 0.5)], [W - 0.024, c.yt], [u, H - r], [u - r * (1 - h), H - r * (1 - h)], [u - r, H], [(u - r) * 0.5, H + 0.022], [0, H + 0.03]]; };
  const sh = createShell({ L: c.L, keys, sharp: [], bow: f.bow, wr: 1.25, t0: c.t0, t1: c.t1, front: { ...c.front, lean: c.rake }, rear: c.rear, rake: (t, y) => (t < c.rakeEnd ? c.rake(y) * (1 - smooth(c.t0, c.rakeEnd, t)) : 0) }); sh.f = f; return sh;
}
const LOD = {
  near: { nf: 8, nr: 5, step: 0.3, rows: [0, 1, 1, 1, 1, 2, 1, 1, 3, 2, 2, 2, 1, 1], tol: 0.0014, ang: 0.075 }, hi: { nf: 6, nr: 4, step: 0.4, rows: [0, 1, 1, 1, 1, 1, 1, 1, 2, 1, 2, 2, 1, 1], tol: 0.01, ang: 0.32 }, lo: { nf: 4, nr: 2, step: 0.7, rows: [0, 1, 0, 1, 1, 0, 1, 1, 1, 1, 1, 1, 0, 1], tol: 0.05, ang: 0.8 }
};
const wheel = (z, L, front, x = 1.075) => [1, -1].map(m => ({ x: m * x, y: 0.5, z: z - L / 2, m, front, r: 0.5, type: 'heavy' }));
export const BUS_Z = [2.72, 8.85], TRUCK_Z = [1.36, 4.55, 10.55, 11.86], busWheels = BUS_Z.flatMap((z, i) => wheel(z, 12, i ? 0 : 1)), truckWheels = TRUCK_Z.flatMap((z, i) => wheel(z, 13, i ? 0 : 1));

/** Оболонка, її сітка й спільні прийоми */
function start(c, detail, L = c.L) {
  const near = detail === 'near', lo = detail === 'lo', lod = LOD[detail], s = new Soup(L), sh = boxShell(c), f = sh.f, { V, T } = sh.grid(stations(sh.S, lod.nf, spread(c.L > 5 ? [c.t0, 1.2, 2.2, 5, 8.8, 11, c.t1] : [c.t0, 0.7, 1.36, 1.95, c.t1], lod.step), lod.nr), countRows(lod.rows), lo), ray = caster(V.map(v => [...v]), T), K = new Skin(V, T);
  const F = features({ s, K, ray, f, L: c.L, near, glassFine: near ? 0.2 : 0 }), yw = 0.52, Ra = 0.6, R = 0.5, arches = zs => { for (const zw of zs) { const box = v => Math.hypot(v[2] - zw, v[1] - yw); K.take(v => (v[6] > 8 ? 1 : Math.max(box(v) - Ra, 0.8 - v[0])), null, { snap: lo ? 0.3 : 0.15, round: lo ? 0 : 2, chord: near ? 0.07 : 0.12, fine: near ? 0.2 : 0 }); if (!lo) K.hole(v => v[0] > 0.8 && Math.abs(box(v) - Ra) < 0.03, E => archWell(s, V, E, zw, yw, Ra, 0.72, near, { lip: 0.03 })); } if (lo) F.dark(0.9, 0.36, [[c.t0 + 0.3, yw + Ra + 0.1], [c.t1 - 0.2, yw + Ra + 0.1]]); };
  const seam = fn => K.seam(fn, { snap: 0.15 }), sideP = (P, r = 0.03) => { const d = poly(P, r, near ? 4 : 2); return v => (v[0] < 0.9 || v[6] < 2.5 || v[6] > 11 ? 0.3 : d(v[2], v[1])); }, faceP = (P, r = 0.03, zm = 1.4) => { const d = poly(P, r, near ? 5 : 3); return v => (v[2] > zm || v[6] > 13.6 && v[1] > 3 ? 1 : d(v[0], v[1])); }, backP = (P, r = 0.03, zm = c.L - 0.6) => { const d = poly(P, r, near ? 4 : 2); return v => (v[2] < zm ? 1 : d(v[0], v[1])); };
  const arch = (y, z, zs) => Math.min(...zs.map(q => Math.hypot(z - q, y - yw))) - Ra, shade = (zs, dirt = 1) => v => { const [, y, z, , ny] = v, a = arch(y, z, zs), beh = zs.reduce((m, q) => m + Math.exp(-(((z - q - 0.9) / 0.5) ** 2)), 0); return { col: [1, 1, 1], k: (0.5 + 0.5 * smooth(0.25, 0.75, y + ny * 0.2)) * (0.93 + 0.07 * smooth(0, 0.09, a + (y > 1.3 ? 1 : 0))), seam: lo ? 0.3 : K.gap(v), dust: clamp((smooth(1.25, 0.35, y) * (0.45 + 0.55 * beh) + (z > c.L - 0.3 ? 0.35 * smooth(2.2, 0.7, y) : 0)) * dirt + 0.04, 0, 1) }; };
  return { ...F, s, sh, f, V, K, ray, near, lo, lod, arches, seam, sideP, faceP, backP, shade };
}
/** Плоска лампа далекого рівня на поверхні оболонки */
const patch = ({ s, on, back }, x0, x1, y0, y1, m, lamp, dir, o = -0.012, mirror = true) => { const at = (x, y) => [x, y, dir < 0 ? on(x, y, o) : back(x, y, o)], q = [at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)]; s.quad('rest', dir < 0 ? [q[1], q[0], q[3], q[2]] : q, S(m, { lamp }), { mirror }); };
/** Двірник на лобовому склі: вісь у (x0, y0), кінець у (x1, y1) */
const wiper = ({ s, on }, x0, y0, x1, y1) => { const P = (u, o) => { const x = lerp(x0, x1, u), y = lerp(y0, y1, u); return [x, y, on(x, y, 0) - o]; }; s.tube('rest', S('plastic'), [P(0, 0.05), P(0.5, 0.045), P(1, 0.03)], 0.011, { mirror: false, n: 4, seg: 4 }); s.tube('rest', S('rubber'), [P(0.35, 0.022), P(0.7, 0.02), P(1.12, 0.02)], 0.011, { mirror: false, n: 4, seg: 4 }); };

export function buildBus(kind, detail) {
  const c = BUS, X = start(c, detail), { s, f, V, K, near, lo, lod, take, rest, on, back, side, window, bars, strip, arches, seam, sideP, faceP, backP, shade, fine } = X, sill = v => f.sill(clamp(v[2], c.t0, c.t1));
  arches(BUS_Z); K.take(v => (v[6] > 4 ? 1 : v[1] - sill(v) - 0.02), rest(S('under')), { snap: lo ? 0.3 : 0 });
  // лобове скло на всю ширину з чорним козирком-табло, бічна стрічка вікон, двері-скло
  const wind = [[-1, 1.12, 0], [1.02, 1.12, 0.1], [1.13, 1.7, 0.4], [1.1, 2.82, 0.14], [-1, 2.82, 0]], wide = c.L - 0.42, belt = c.yb + 0.03, top = 2.72, strp = [[1.62, belt, 0.06], [1.5, top, 0.1], [wide, top, 0.16], [wide, belt, 0.1]], door = [[0.72, 1.42, 0.06], [0.86, 2.62, 0.08], [1.43, 2.62, 0.05], [1.5, 1.42, 0.05]];
  if (lo) { K.take(faceP(wind, 0, 1.3), rest(S('gloss')), { snap: 0.3 }); K.take(sideP(strp.map(p => [p[0], p[1], 0])), rest(S('gloss')), { snap: 0.3 }); }
  else {
    window(faceP(wind, 0.05, 1.3), v => (v[1] > 2.52 ? { col: [0.004, 0.005, 0.006], a: 0.93 } : GLASS.tint), { rim: 0.045, wallDir: [0, 0, 0.012] });
    const zs = near ? [2.95, 4.35, 5.75, 7.15, 8.55, 9.95] : [2.95, 5.75, 8.55]; window(sideP(strp), GLASS.dark, { rim: 0.03, split: zs.map(z => [v => v[2] - z, 0.03]), rubber: false }); window(sideP(door), GLASS.tint, { rim: 0.03, wallDir: [-0.012, 0, 0] });
  }
  if (!lo) for (const [z, w, m] of [[10.3, 0.3, 'grey'], [10.78, 0.09, 'gloss']]) K.band(v => v[2] - z - (v[1] - 0.95) * 0.34, w, 1.5, rest(S(m, { rough: 0.3 })));   // смуги забарвлення
  // передок: фари, нижня решітка, протитуманки
  const lamp = [[0.66, 0.62, 0.03], [0.95, 0.6, 0.05], [1.3, 0.66, 0], [1.3, 0.98, 0], [0.98, 0.93, 0.1], [0.7, 0.78, 0.04]];
  if (!lo) {
    take(faceP(lamp, 0.03, 0.72), { fine, depth: 0.09, dir: [-0.15, 0, 0.98], wall: S('gloss'), floor: v => S('bowlDark', { k: 0.7 + 1.6 * smooth(0.95, 0.7, v[0]) }), cover: near ? GLASS.clear : null }); projector(s, 0.86, 0.72, on(0.86, 0.72, 0.05), 0.062, 1.25, near); projector(s, 1.02, 0.77, on(1.02, 0.77, 0.05), 0.058, 1.25, near); strip(0.625, 0.64, 0.72, 1.08, S('lens', { lamp: 1 }), -0.02, -1); strip(0.87, 0.895, 0.93, 1.1, S('amber', { lamp: 4 }), -0.02, -1);
    bars([[-0.5, 0.62, 0], [0.5, 0.62, 0.05], [0.56, 0.86, 0.05], [-0.56, 0.86, 0]], 0.05, near ? 4 : 2, 0.018, S('satin'), { zMax: 0.9 }); if (near) { take(faceP([[0.78, 0.42, 0.03], [1.0, 0.43, 0.03], [1.0, 0.53, 0.03], [0.78, 0.53, 0.03]], 0, 0.8), { fine, depth: 0.04, wall: S('plastic'), floor: S('plastic') }); projector(s, 0.89, 0.475, on(0.89, 0.475, 0.015), 0.042, 0, near); }
    // корма: ліхтарі, решітка двигуна, вікно
    take(backP([[1.06, 0.92, 0.03], [1.3, 0.92, 0], [1.3, 1.62, 0], [1.06, 1.62, 0.03]]), near ? { fine, snap: 0.04, depth: 0.03, dir: [0, 0, -1], wall: S('redDark'), floor: S('redDark', { k: 1.6 }), cover: GLASS.red } : { fine: 0.3, depth: 0.004, dir: [0, 0, -1], wall: null, floor: S('redCap') }); const o = near ? 0.014 : 0.002; for (const [a, b, m, l] of [[1.47, 1.6, 'red', 2], [1.29, 1.44, 'amber', 4], [1.13, 1.26, 'lens', 0], [0.95, 1.1, 'red', 2]]) strip(a, b, 1.085, 1.17, S(m, { lamp: l }), o, 1, 2);
    window(backP([[-1, 2.0, 0], [1.02, 2.0, 0.12], [0.98, 2.72, 0.14], [-1, 2.72, 0]]), GLASS.dark, { rim: 0.04, wallDir: [0, 0, -0.012], ...(near ? {} : { fine: 0.45 }) });
    take(backP([[-0.8, 1.0, 0], [0.8, 1.0, 0.04], [0.8, 1.38, 0.04], [-0.8, 1.38, 0]]), { fine: near ? 0.3 : 0.45, snap: 0.25, depth: 0.03, dir: [0, 0, -1], wall: S('plastic'), floor: S('well') }); for (let i = 0; i < (near ? 7 : 4); i++) { const y = 1.03 + 0.32 * (i + 0.5) / (near ? 7 : 4), z = back(0.4, y, 0.004); s.quad('rest', [[-0.78, y - 0.016, z + 0.004], [0.78, y - 0.016, z + 0.004], [0.78, y + 0.012, z - 0.022], [-0.78, y + 0.012, z - 0.022]], S('plastic', { k: 1.6 }), { mirror: false }); }
    // зазори: люки багажника, двері, бампери, капот двигуна
    const hatch = [[3.42, 4.98], [4.98, 6.56], [6.56, 8.14]]; seam(sideP([[3.42, 0.4, 0.04], [3.42, 1.34, 0.04], [8.14, 1.34, 0.04], [8.14, 0.4, 0.04]])); for (const z of [4.98, 6.56]) seam(v => (v[0] < 0.9 || v[1] < 0.4 || v[1] > 1.34 ? 0.3 : v[2] < 3.5 || v[2] > 8.1 ? 0.3 : v[2] - z)); seam(sideP([[9.6, 0.5, 0.04], [9.6, 1.4, 0.04], [11.35, 1.4, 0.04], [11.35, 0.5, 0.04]]));
    seam(sideP([[0.66, 0.5, 0.05], [0.62, 1.3, 0], [0.78, 2.7, 0.06], [1.5, 2.7, 0.06], [1.57, 1.3, 0], [1.57, 0.5, 0.05]])); seam(v => (v[2] > 1.5 || v[6] < 2.5 ? 0.3 : v[2] > 0.6 && v[0] > 1.1 ? 0.3 : v[1] - 1.04)); seam(v => (v[2] < c.L - 0.9 ? 0.3 : v[1] - 0.8)); seam(backP([[-1.02, 0.8, 0], [1.03, 0.8, 0], [1.03, 1.9, 0.05], [-1.02, 1.9, 0]]));
    for (const [a, b] of hatch) { const z = (a + b) / 2, x = side(z, 1.24).p[0]; s.box('rest', S('gloss', { k: 1.8 }), 0.014, 0.045, 0.16, x, 1.25, z); }
  }
  K.finish(lod.tol, lod.ang, T => s.mesh('paint', V, T, shade(BUS_Z)), lo ? null : shade(BUS_Z), near ? 0.05 : 0.14);
  // дах: кондиціонер, люк
  s.box('paint', { ...PAINT, k: 0.9 }, 1.9, 0.17, 2.7, 0, 3.115, 6.3, { mirror: false, r: near ? 0.06 : 0 }); if (!lo) { s.box('rest', S('plastic'), 1.5, 0.02, 0.9, 0, 3.193, 6.3, { mirror: false }); s.box('paint', PAINT, 0.8, 0.07, 0.8, 0, 3.075, 3.2, { mirror: false, r: near ? 0.025 : 0 }); }
  { const N = { n: lo ? 1 : near ? 4 : 2 }; plate(s, 0.5, on(0, 0.5, -0.006), -1, near && !lo, N); plate(s, 0.62, back(0, 0.62, -0.004), 1, near && !lo, N); }
  // дзеркала-«вуха» на верхніх дугах
  { const z = 0.12, x = 1.36; s.box('rest', S('plastic'), 0.2, 0.42, 0.12, x, 2.3, z, { r: near ? 0.045 : 0 }); if (!lo) { s.quad('rest', [[x - 0.085, 2.11, z + 0.064], [x + 0.085, 2.11, z + 0.064], [x + 0.085, 2.49, z + 0.064], [x - 0.085, 2.49, z + 0.064]], S('chrome', { k: 0.8 })); s.tube('rest', S('plastic'), [[1.1, 2.86, 0.55], [1.26, 2.8, 0.2], [x, 2.62, z], [x, 2.48, z]], 0.028, { n: near ? 8 : 4, seg: near ? 6 : 4 }); } }
  if (lo) { patch(X, 0.75, 1.1, 0.64, 0.8, 'lens', 1, -1); patch(X, 0.9, 1.1, 0.83, 0.92, 'amber', 4, -1); patch(X, 1.02, 1.17, 1.46, 1.7, 'red', 2, 1); patch(X, 1.02, 1.17, 1.2, 1.44, 'amber', 4, 1); patch(X, 1.02, 1.17, 0.95, 1.18, 'red', 2, 1); patch(X, -0.95, 0.95, 2.0, 2.7, 'gloss', 0, 1, -0.05, false); patch(X, -0.8, 0.8, 1.0, 1.38, 'well', 0, 1, -0.05, false); patch(X, -0.5, 0.5, 0.62, 0.86, 'well', 0, -1, -0.05, false); return s; }
  // контурні вогні, бокові маркери, відбивачі
  for (const x of [0.5, 0.95]) s.box('rest', S('lens', { lamp: 1 }), 0.09, 0.028, 0.03, x, 2.92, on(x, 2.92, -0.004)); for (const x of [0.6, 1.0]) s.box('rest', S('red', { lamp: 6 }), 0.09, 0.03, 0.02, x, 2.86, back(x, 2.86, -0.004)); for (const z of [1.9, 3.38, 5.6, 7.9, 9.65, 11.2]) { const x = side(z, 1.0).p[0]; s.box('rest', S('amber', { lamp: 5 }), 0.018, 0.035, 0.1, x + 0.003, 1.0, z); }
  s.quad('rest', [[0.95, 0.68, back(0.95, 0.68, -0.006)], [1.1, 0.68, back(1.1, 0.68, -0.008)], [1.1, 0.73, back(1.1, 0.73, -0.008)], [0.95, 0.73, back(0.95, 0.73, -0.006)]], S('red')); s.box('rest', S('red', { lamp: 2 }), 0.4, 0.03, 0.02, 0, 2.86, back(0, 2.86, -0.004), { mirror: false }); for (const z of [BUS_Z[0] + 0.68, BUS_Z[1] + 0.68]) s.box('rest', S('rubber'), 0.34, 0.38, 0.014, 1.04, 0.34, z);
  if (near) { wiper(X, -0.95, 1.2, -0.1, 1.42); wiper(X, 0.05, 1.2, 0.9, 1.42); s.cyl('rest', S('galv'), 0.055, 0.2, 'z', -0.75, 0.36, c.L - 0.12, { mirror: false, seg: 12, open: true }); for (const z of BUS_Z) s.cyl('rest', S('under'), 0.09, 2.1, 'x', 0, 0.5, z, { mirror: false, seg: 8 }); s.box('rest', S('iron'), 0.12, 0.26, 0.16, 0.95, 0.55, BUS_Z[0] + 0.1); }
  // ── салон: підлога, крісла рядами, шторки, пасажири, водій ──
  s.box('rest', S('dash'), 2.36, 0.05, 9.7, 0, 1.3, 6.6, { mirror: false }); s.box('rest', S('dash'), 2.2, 0.34, 0.45, 0, 1.12, 0.78, { mirror: false, r: near ? 0.08 : 0 }); s.box('rest', S('dash'), 2.3, 0.05, 1.6, 0, 0.72, 1.3, { mirror: false }); s.box('rest', S('dash'), 2.36, 0.6, 0.04, 0, 1.0, 1.95, { mirror: false });
  const rowsN = near ? 11 : 5, pit = near ? 0.82 : 1.8; for (let i = 0; i < rowsN; i++) { const z = 2.6 + i * pit; for (const x of [-0.8, 0.8]) { s.box('rest', S(i % 2 ? 'seat' : 'coat', { k: 0.8 }), 0.86, 0.82, 0.12, x * 0.94, 1.98, z, { mirror: false, rot: [-0.12, 0, 0] }); if (near) s.box('rest', S('seatLight'), 0.74, 0.16, 0.125, x * 0.94, 2.32, z + 0.045, { mirror: false, rot: [-0.12, 0, 0] }); } }
  if (near) { for (const [i, x, coat] of [[0, -1.0, 'shirt'], [1, 1.0, 'coat'], [3, 1.02, 'shirt'], [5, -1.0, 'coat'], [6, 0.98, 'shirt'], [9, 1.0, 'coat']]) person(s, x, 1.58, 2.42 + i * pit, false, { coat }); for (const z of [2.95, 4.35, 5.75, 7.15, 8.55, 9.95]) { const w = 0.17; for (const q of [-1, 1]) { const Q = [[1.17, belt + 0.02, z + q * 0.03], [1.17, belt + 0.02, z + q * (0.03 + w)], [1.14, top - 0.04, z + q * (0.03 + w * 1.3)], [1.14, top - 0.04, z + q * 0.03]]; s.quad('rest', q > 0 ? Q.reverse() : Q, S('curtain'), { n: [1, 0, 0] }); } } }
  person(s, -0.72, 1.12, 1.45, near, { wheel: [-0.72, 1.45, 1.0] }); seat(s, -0.72, 1.5, 1.05, near); steering(s, -0.72, 1.45, 0.98, near, 0.23, -0.95); return s;
}

/** Штора напівпричепа: легкі хвилі дає сама нормаль, фартух унизу з пряжками ременів */
function trailer(s, near, lo, z0, z1) {
  const y0 = 1.12, y1 = 3.68, W = 1.245, H = y1 - y0, zm = (z0 + z1) / 2, L = z1 - z0, white = S('white', { rough: 0.5 }), n = lo ? 1 : near ? 32 : 10, wave = i => (lo ? 0 : Math.sin(i * 1.7) * 0.11 + Math.sin(i * 0.53 + 1) * 0.06);
  const e = lo ? 0 : 0.12, Z = i => lerp(z0 + e, z1 - e, i / n), band = (a, b, part, st) => { for (let i = 0; i < n; i++) s.quad(part, [[W, a, Z(i + 1)], [W, a, Z(i)], [W, b, Z(i)], [W, b, Z(i + 1)]], [[a, i + 1], [a, i], [b, i], [b, i + 1]].map(([y, q]) => { const o = st(y); return { ...o, k: (o.k ?? 1) * (1 - Math.abs(wave(q)) * 0.6) }; }), { n: [[1, 0, wave(i + 1)], [1, 0, wave(i)], [1, 0, wave(i)], [1, 0, wave(i + 1)]] }); };
  band(y0 + 0.24, y0 + 1.02, 'paint', y => ({ col: [1, 1, 1], k: 0.92, seam: 0.3, dust: 0.5 * smooth(2.0, 1.3, y) })); band(y0 + 1.02, y1 - 0.1, 'rest', () => white); s.quad('rest', [[W, y0 + (lo ? 0 : 0.16), z1 - 0.12], [W, y0 + (lo ? 0 : 0.16), z0 + 0.12], [W, y0 + 0.24, z0 + 0.12], [W, y0 + 0.24, z1 - 0.12]], S('white', { k: 0.6, rough: 0.6 }));
  // каркас: рейки, стійки, дах, передня стінка
  const alu = S('galv', { k: 1.1 }); if (!lo) s.box('rest', alu, 0.05, 0.16, L, W - 0.02, y0 + 0.08, zm); if (!lo) s.box('rest', alu, 0.05, 0.1, L, W - 0.02, y1 - 0.05, zm); if (!lo) for (const z of [z0 + 0.06, z1 - 0.06]) s.box('rest', alu, 0.05, H, 0.12, W - 0.02, y0 + H / 2, z);
  s.quad('rest', [[-W, y1, z1], [W, y1, z1], [W, y1, z0], [-W, y1, z0]], white, { mirror: false }); s.quad('rest', [[W, y0, z0], [-W, y0, z0], [-W, y1, z0], [W, y1, z0]], S('white', { k: 0.8 }), { mirror: false }); if (!lo) s.quad('rest', [[-W, y0, z0], [W, y0, z0], [W, y0, z1], [-W, y0, z1]], S('under'), { mirror: false });
  // задні двері: дві стулки, чотири штанги замків, петлі, відбивна стрічка
  for (const m of [0, 1]) s.quad('rest', m ? [[0.006, y0 + 0.04, z1 + 0.004], [W - 0.06, y0 + 0.04, z1 + 0.004], [W - 0.06, y1 - 0.06, z1 + 0.004], [0.006, y1 - 0.06, z1 + 0.004]] : [[-W, y0, z1], [W, y0, z1], [W, y1, z1], [-W, y1, z1]], m ? S('white', { k: 0.9 }) : S('frame'), { mirror: !!m });
  if (lo) return;
  for (const x of [0.28, 0.86]) { s.cyl('rest', alu, 0.017, H - 0.1, 'y', x, y0 + H / 2, z1 + 0.04, { seg: near ? 8 : 4, open: true }); if (near) for (const y of [y0 + 0.12, y0 + 0.95, y1 - 0.9, y1 - 0.12]) s.box('rest', alu, 0.075, 0.05, 0.04, x, y, z1 + 0.026); s.box('rest', alu, 0.36, 0.035, 0.022, x + (x < 0.5 ? 0.13 : -0.13), y0 + 0.62, z1 + 0.062); }
  if (near) for (const y of [1.35, 2.0, 2.7, 3.4]) s.box('rest', alu, 0.12, 0.06, 0.035, W - 0.05, y, z1 + 0.012);
  const tape = (x0, x1, ya, yb) => s.quad('rest', [[x0, ya, z1 + 0.008], [x1, ya, z1 + 0.008], [x1, yb, z1 + 0.008], [x0, yb, z1 + 0.008]], S('red', { k: 1.6 })); tape(0.06, W - 0.09, y0 + 0.06, y0 + 0.11); tape(0.06, W - 0.09, y1 - 0.14, y1 - 0.09); tape(W - 0.13, W - 0.08, y0 + 0.11, y1 - 0.14);
  if (near) for (let i = 0; i < 9; i++) { const z = lerp(z0 + 0.45, z1 - 0.45, i / 8); s.quad('rest', [[W + 0.006, y0 + 0.1, z + 0.023], [W + 0.006, y0 + 0.1, z - 0.023], [W + 0.006, y0 + 0.62, z - 0.023], [W + 0.006, y0 + 0.62, z + 0.023]], S('rubber', { k: 2 })); s.box('rest', S('chrome', { k: 0.8 }), 0.02, 0.07, 0.06, W + 0.01, y0 + 0.2, z); }
  const nm = near ? 5 : 3; for (let i = 0; i < nm; i++) { const z = lerp(z0 + 0.5, z1 - 0.5, i / (nm - 1)); s.box('rest', S('amber', { lamp: 5 }), 0.02, 0.035, 0.1, W + 0.006, y0 + 0.05, z); }
}

export function buildTruck(kind, detail) {
  const c = CAB, L = 13, X = start(c, detail, L), { s, f, V, K, near, lo, lod, take, rest, on, back, side, window, bars, strip, arches, seam, sideP, faceP, shade, fine } = X, sill = v => f.sill(clamp(v[2], c.t0, c.t1));
  arches([TRUCK_Z[0]]); K.take(v => (v[6] > 4 ? 1 : v[1] - sill(v) - 0.02), rest(S('under')), { snap: lo ? 0.3 : 0 });
  const wind = [[-1, 1.78, 0], [1.1, 1.78, 0.06], [1.12, 2.2, 0.2], [1.06, 2.66, 0.1], [-1, 2.66, 0]], win = [[0.5, 1.84, 0.05], [0.56, 2.56, 0.08], [1.44, 2.6, 0.08], [1.46, 1.74, 0.05], [0.95, 1.7, 0.15]];
  if (lo) { K.take(faceP(wind, 0, 0.7), rest(S('gloss')), { snap: 0.3, fine: 0.7 }); K.take(sideP(win.map(p => [p[0], p[1], 0])), rest(S('gloss')), { snap: 0.3 }); K.take(faceP([[-1, 0.98, 0], [0.98, 0.98, 0], [0.92, 1.6, 0], [-1, 1.6, 0]], 0, 0.7), rest(S('well')), { snap: 0.3 }); }
  else {
    window(faceP(wind, 0.05, 0.75), GLASS.tint, { rim: 0.045, wallDir: [0, 0, 0.012], ...(near ? {} : { fine: 0.5 }) }); window(sideP(win), GLASS.tint, { rim: 0.028, rubber: false });
    // чорна маска під склом, решітка, фари в бампері
    bars([[-0.94, 0.98, 0], [0.94, 0.98, 0.06], [0.9, 1.56, 0.08], [-0.9, 1.56, 0]], 0.07, near ? 6 : 4, 0.045, S('plastic', { k: 1.7 }), { zMax: 0.8, floor: S('well') });
    take(faceP([[0.68, 0.56, 0.03], [1.3, 0.58, 0], [1.3, 0.92, 0], [1.02, 0.88, 0.08], [0.74, 0.8, 0.06]], 0.03, 0.62), { fine, depth: 0.09, dir: [-0.12, 0, 0.98], wall: S('gloss'), floor: v => S('bowlDark', { k: 0.7 + 1.6 * smooth(0.95, 0.7, v[0]) }), cover: near ? GLASS.clear : null }); projector(s, 0.84, 0.68, on(0.84, 0.68, 0.05), 0.066, 1.25, near); projector(s, 1.0, 0.72, on(1.0, 0.72, 0.05), 0.058, 1.25, near); strip(0.585, 0.602, 0.74, 1.12, S('lens', { lamp: 1 }), -0.02, -1); strip(0.82, 0.845, 0.95, 1.13, S('amber', { lamp: 4 }), -0.02, -1);
    bars([[-0.5, 0.62, 0], [0.5, 0.62, 0.04], [0.54, 0.82, 0.04], [-0.54, 0.82, 0]], 0.06, near ? 3 : 2, 0.02, S('plastic'), { zMax: 0.6 });
    // сходинки під дверима
    for (const y of [0.42, 0.72]) take(sideP([[0.32, y, 0.03], [0.32, y + 0.2, 0.03], [0.7 - (y > 0.6 ? 0.0 : 0.02), y + 0.2, 0.03], [0.7 - (y > 0.6 ? 0.06 : 0.0), y, 0.03]]), { depth: 0.16, dir: [-1, 0, 0], wall: S('plastic'), floor: S('well'), fine: near ? 0.15 : 0 });
    seam(sideP([[0.3, 1.02, 0.04], [0.36, 2.7, 0.08], [1.55, 2.72, 0.06], [1.62, 1.6, 0.1], [1.62, 1.2, 0.08], [0.75, 1.02, 0.12]])); seam(v => (v[2] > 0.72 || v[6] < 2.5 ? 0.3 : v[1] - 0.95)); seam(v => (v[2] > 0.9 || v[1] > 1.78 || v[1] < 0.95 ? 0.3 : v[0] > 1.06 ? 0.3 : v[1] - 1.66));
  }
  K.finish(lo ? 0.11 : lod.tol, lo ? 1.25 : lod.ang, T => s.mesh('paint', V, T, shade([TRUCK_Z[0]], 0.8)), lo ? null : shade([TRUCK_Z[0]], 0.8), near ? 0.05 : 0.14);
  if (!lo) {
    { const x = side(1.42, 1.5).p[0]; s.box('rest', S('gloss', { k: 1.6 }), 0.012, 0.08, 0.2, x, 1.47, 1.42); s.box('paint', PAINT, 0.022, 0.032, 0.2, x + 0.02, 1.485, 1.42, { r: near ? 0.009 : 0 }); }
    s.box('rest', S('gloss', { k: 1.4 }), 2.0, 0.17, 0.025, 0, 2.74, on(0.6, 2.72, 0) - 0.075, { mirror: false, rot: [-0.45, 0, 0] });   // козирок
    for (const x of [0.35, 0.95]) s.box('rest', S('lens', { lamp: 1 }), 0.1, 0.03, 0.04, x, 2.98, on(x, 2.98, -0.008));
    if (near) { wiper(X, -0.95, 1.8, -0.2, 1.98); wiper(X, 0.0, 1.8, 0.75, 1.98); s.cyl('rest', S('plastic'), 0.04, 0.02, 'z', 0, 1.62, on(0, 1.62, -0.01), { mirror: false, seg: 10 }); }
  }
  // дзеркала: головне й ширококутне в одному корпусі
  { const z = 0.36, x = 1.4; if (lo) for (const d of [-1, 1]) s.quad('rest', [[x - d * 0.11, 1.89, z + d * 0.06], [x + d * 0.11, 1.89, z + d * 0.06], [x + d * 0.11, 2.51, z + d * 0.06], [x - d * 0.11, 2.51, z + d * 0.06]], S('plastic')); else { s.box('rest', S('plastic'), 0.22, 0.62, 0.13, x, 2.2, z, { r: near ? 0.05 : 0 }); for (const [a, b] of [[1.93, 2.15], [2.18, 2.47]]) s.quad('rest', [[x - 0.09, a, z + 0.068], [x + 0.09, a, z + 0.068], [x + 0.09, b, z + 0.068], [x - 0.09, b, z + 0.068]], S('chrome', { k: 0.8 })); if (near) for (const y of [2.0, 2.42]) s.box('rest', S('plastic'), 0.18, 0.04, 0.06, x - 0.17, y, z + 0.02); } }
  plate(s, 0.5, on(0, 0.5, -0.006), -1, near, { n: lo ? 1 : near ? 4 : 2 });
  // ── рама, бак, крила ведучого мосту, сідло ──
  const M = { mirror: false }; if (!lo) {
    s.box('rest', S('frame'), 0.09, 0.26, 3.6, 0.42, 0.86, 3.9); s.box('rest', S('frame'), 0.9, 0.09, 0.8, 0, 1.03, 4.5, M); if (near) for (const z of [2.55, 3.3, 5.6]) s.box('rest', S('frame'), 0.8, 0.12, 0.1, 0, 0.86, z, M);
    const tank = (z, l, x) => { s.geo('rest', near ? new THREE.CapsuleGeometry(0.31, 0.12, 3, 14).rotateX(Math.PI / 2) : new THREE.SphereGeometry(0.31, 8, 5), S('galv', { k: 1.15 }), { at: [x, 0.72, z], scale: [0.95, 1, l / (near ? 0.74 : 0.62)] }); if (near) for (const q of [-0.3, 0.3]) s.cyl('rest', S('frame'), 0.317, 0.04, 'z', x, 0.72, z + q * l, { seg: 14, open: true }); }; tank(3.05, 1.35, 0.9);
    s.box('paint', { ...PAINT, k: 0.85, dust: 0.4 }, 0.03, 0.62, 0.62, 1.2, 0.78, 2.72); s.box('paint', { ...PAINT, k: 0.9 }, 0.03, 2.0, 0.42, 1.2, 2.2, 2.52);   // обтічники
    const fen = (z, a0, a1, r = 0.585) => { const n = near ? 9 : 5; for (let i = 0; i < n; i++) { const a = lerp(a0, a1, i / n), b = lerp(a0, a1, (i + 1) / n), p = (q, x) => [x, 0.5 + Math.sin(q) * r, z + Math.cos(q) * r]; s.quad('rest', [p(a, 0.9), p(a, 1.24), p(b, 1.24), p(b, 0.9)], S('plastic'), { n: [[0, Math.sin(a), Math.cos(a)], [0, Math.sin(a), Math.cos(a)], [0, Math.sin(b), Math.cos(b)], [0, Math.sin(b), Math.cos(b)]] }); s.quad('rest', [p(a, 1.24), [1.24, 0.5 + Math.sin(a) * (r - 0.035), z + Math.cos(a) * (r - 0.035)], [1.24, 0.5 + Math.sin(b) * (r - 0.035), z + Math.cos(b) * (r - 0.035)], p(b, 1.24)], S('plastic'), { n: [1, 0, 0] }); } }; fen(TRUCK_Z[1], 0.1, Math.PI - 0.1); s.box('rest', S('rubber'), 0.34, 0.5, 0.014, 1.07, 0.42, TRUCK_Z[1] + 0.63);
    if (near) { for (const [x, m] of [[-0.12, 'red'], [0, 'rubber'], [0.12, 'rubber']]) s.tube('rest', S(m), [[x, 1.75, 2.36], [x * 1.6, 1.42, 2.6], [x * 1.4, 1.6, 2.86], [x, 1.9, 2.97]], 0.014, { ...M, n: 8, seg: 4 }); s.cyl('rest', S('galv'), 0.06, 0.7, 'y', -0.75, 2.4, 2.42, { ...M, seg: 8, open: true }); }
  }
  // ── напівпричіп ──
  const z0 = 2.98, z1 = 12.93; trailer(s, near, lo, z0, z1);
  if (!lo) {
    s.box('rest', S('frame'), 0.1, 0.34, 8.6, 0.45, 0.95, 8.5); if (near) for (let i = 0; i < 4; i++) s.box('rest', S('frame'), 2.3, 0.1, 0.07, 0, 1.06, 5.6 + i * 2, M);
    for (const y of [0.62, 0.92]) s.box('rest', S('galv', { k: 0.9 }), 0.035, 0.13, 3.3, 1.2, y, 7.95); if (near) for (const z of [6.5, 7.95, 9.4]) s.box('rest', S('frame'), 0.05, 0.6, 0.06, 1.17, 0.83, z);   // бічний захист
    s.box('rest', S('galv', { k: 0.7 }), 0.1, 0.72, 0.1, 0.8, 0.7, 5.75); s.box('rest', S('galv', { k: 0.7 }), 0.24, 0.03, 0.24, 0.8, 0.34, 5.75);
    for (const z of [TRUCK_Z[2], TRUCK_Z[3]]) { if (near) s.cyl('rest', S('under'), 0.08, 2.0, 'x', 0, 0.5, z, { ...M, seg: 6 }); s.box('rest', S('plastic'), 0.34, 0.025, 0.9, 1.07, 1.06, z, { r: 0 }); } s.box('rest', S('rubber'), 0.36, 0.5, 0.014, 1.06, 0.42, 12.52);
  } else { s.quad('rest', [[0.5, 0.7, 12.6], [0.5, 0.7, 2.4], [0.5, 1.1, 2.4], [0.5, 1.1, 12.6]], S('frame')); s.quad('rest', [[1.2, 0.55, 9.6], [1.2, 0.55, 6.3], [1.2, 0.98, 6.3], [1.2, 0.98, 9.6]], S('galv', { k: 0.6 })); }
  // задня балка з ліхтарями, протипідкатний брус, номер
  const zb = z1 - 0.02; s.box('rest', S('frame'), 2.44, 0.16, 0.08, 0, 0.98, zb, M); if (!lo) { s.box('rest', S('galv'), 2.3, 0.12, 0.07, 0, 0.5, zb - 0.06, M); for (const x of [0.55]) s.box('rest', S('frame'), 0.08, 0.42, 0.07, x, 0.74, zb - 0.06); }
  { const y = lo ? 0.98 : 0.79, q = (x0, x1, m, lamp) => (near ? s.box('rest', S(m, { lamp }), x1 - x0 - 0.008, 0.115, 0.02, (x0 + x1) / 2, y, zb + 0.055) : s.quad('rest', [[x0, y - 0.058, zb + 0.05], [x1, y - 0.058, zb + 0.05], [x1, y + 0.058, zb + 0.05], [x0, y + 0.058, zb + 0.05]], S(m, { lamp }))); if (!lo) s.box('rest', S('gloss'), 0.5, 0.15, 0.06, 0.93, y, zb + 0.012); q(1.05, 1.16, 'amber', 4); q(0.86, 1.05, 'red', 2); if (!lo) { q(0.78, 0.86, 'lens', 0); q(0.7, 0.78, 'red', 6); for (const x of [1.18]) s.box('rest', S('red', { lamp: 6 }), 0.05, 0.05, 0.03, x, 3.6, z1 + 0.02); } plate(s, lo ? 0.98 : 0.79, zb + (lo ? 0.045 : 0.012), 1, near); }
  if (lo) { patch(X, 0.78, 1.12, 0.6, 0.76, 'lens', 1, -1); patch(X, 0.92, 1.12, 0.78, 0.86, 'amber', 4, -1); return s; }
  // ── кабіна всередині ──
  s.box('rest', S('dash'), 2.2, 0.3, 0.5, 0, 1.66, 0.66, { ...M, r: near ? 0.08 : 0 }); s.box('rest', S('dash'), 2.3, 0.05, 1.8, 0, 1.12, 1.35, M); s.box('rest', S('dash'), 2.3, 1.7, 0.04, 0, 2.0, 1.95, M); if (near) s.box('rest', S('curtain', { k: 0.7 }), 2.2, 0.9, 0.03, 0, 2.2, 1.9, M);
  for (const x of [-0.66, 0.66]) seat(s, x, 1.42, 1.5, near); person(s, -0.66, 1.56, 1.4, near, { wheel: [-0.66, 1.86, 0.98] }); steering(s, -0.66, 1.84, 0.95, near, 0.22, -0.85); return s;
}

/** Тіні: силуети без вирізів і салону */
const hull = (s, c) => { const sh = boxShell(c), { V, T } = sh.grid(stations(sh.S, 3, spread([c.t0, c.L > 5 ? 2.6 : 1.2, c.t1], 3), 2), [0, 2, 4, 7, 9, 10, 11, 12, 14]); s.mesh('paint', V, T, { col: [1, 1, 1] }, { shift: v => [-0.03 * v[3], -0.02 * v[4], -0.03 * v[5]] }); }, disks = (s, W, L) => { for (const w of W) s.cyl('paint', { col: [1, 1, 1] }, w.r, 0.28, 'x', w.x, w.y, w.z + L / 2, { mirror: false, seg: 12 }); return s.geometry('paint'); };
export const busShadow = () => { const s = new Soup(12); hull(s, BUS); return disks(s, busWheels, 12); };
export const truckShadow = () => { const s = new Soup(13), P = { col: [1, 1, 1] }, M = { mirror: false }; hull(s, CAB); s.box('paint', P, 2.44, 2.5, 9.9, 0, 2.4, 7.95, M); s.box('paint', P, 1.1, 0.4, 10.4, 0, 0.92, 7.5, M); s.box('paint', P, 0.04, 0.5, 3.3, 1.18, 0.77, 7.95); s.box('paint', P, 0.5, 0.55, 1.3, 0.9, 0.72, 3.05); return disks(s, truckWheels, 13); };
