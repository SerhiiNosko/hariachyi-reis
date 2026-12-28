// Легковики: седан (car) і універсал підвищеної прохідності (car2). Власний дизайн, без марок.
// Числа – криві вздовж машини: [відстань від носа, значення]. Ряди перерізу q: 0–1 днище, 2–3 поріг, 5 найширше місце, 7 поясна лінія, 9 низ скла, 10–12 бокове скло й стійка, 12–15 дах (капот, лобове скло).
import * as THREE from 'three';
import { createShell, stations, spread, rowsOf, cut, Skin, poly, smax, curve, caster, clamp, lerp, smooth } from './shell.js';
import { Soup, MAT, GLASS } from './soup.js';
import { features } from './features.js';
import { style as S, projector, plate, seat, person, steering, archWell } from './parts.js';

const SEDAN = {
  L: 4.4, zf: 0.87, zr: 3.5, R: 0.318, Ra: 0.372, yw: 0.335, track: 0.775, t0: 0.13, t1: 4.29, cowl: 1.25, head: 2.0, back: 3.3, deck: 3.95,
  H: [[0.13, 0.765], [0.35, 0.835], [0.7, 0.9], [1.0, 0.948], [1.25, 0.982, 1], [1.6, 1.205], [2.0, 1.39], [2.2, 1.43], [2.5, 1.45], [2.9, 1.436], [3.3, 1.372], [3.62, 1.232], [3.95, 1.085, 1], [4.15, 1.082], [4.29, 1.062]],
  drop: [[0.13, 0.045], [0.6, 0.05], [1.25, 0.05], [1.6, 0.032], [2.0, 0.036], [2.5, 0.055], [3.3, 0.052], [3.7, 0.045], [3.95, 0.05], [4.29, 0.045]],
  belt: [[0.13, 0.7], [0.4, 0.772], [0.8, 0.852], [1.25, 0.914], [1.6, 0.935], [2.4, 0.958], [3.3, 0.988], [3.95, 1.01], [4.29, 0.99]],
  xb: [[0.13, 0.66], [0.4, 0.725], [0.8, 0.768], [1.25, 0.778], [2.4, 0.788], [3.3, 0.772], [3.95, 0.75], [4.29, 0.70]],
  xr: [[0.13, 0.6], [0.4, 0.655], [0.8, 0.695], [1.25, 0.704], [1.6, 0.665], [2.0, 0.612], [2.5, 0.6], [2.9, 0.593], [3.3, 0.585], [3.62, 0.62], [3.95, 0.675], [4.29, 0.635]],
  W: [[0.13, 0.81], [0.43, 0.855], [0.9, 0.892], [1.5, 0.893], [2.5, 0.9], [3.4, 0.898], [3.9, 0.872], [4.29, 0.80]],
  crease: [[0.13, 0.6], [0.45, 0.69], [0.9, 0.77], [1.4, 0.792], [2.4, 0.815], [3.4, 0.846], [4.0, 0.868], [4.29, 0.862]],
  sill: [[0.13, 0.19], [0.8, 0.185], [3.5, 0.2], [4.29, 0.25]],
  bow: [[0.13, 0.26], [0.6, 0.24], [1.25, 0.21], [2.0, 0.1], [2.5, 0], [3.3, -0.07], [3.95, -0.13], [4.29, -0.26]],
  bulge: 0.016,
  front: { y: 0.46, x: 0.55, n: 2.5, plan: x => 0.105 * Math.abs(x / 0.85) ** 2.3, lean: y => 0.3 * Math.max(0, y - 0.55) ** 1.5 + 0.9 * Math.max(0, 0.34 - y) ** 2 },
  rear: { y: 0.6, x: 0.55, n: 2.7, plan: x => 0.1 * Math.abs(x / 0.85) ** 2.4, lean: y => 0.28 * Math.max(0, y - 0.72) + 1.1 * Math.max(0, 0.42 - y) ** 2 },
  dlo: [[1.66, 0.972, 0.02], [2.1, 1.318, 0.07], [2.52, 1.36, 0.3], [2.95, 1.343, 0.3], [3.2, 1.272, 0.1], [3.47, 1.062, 0.03], [3.42, 1.022, 0.02], [2.4, 0.984, 0]],
  pillars: [[2.415, 2.445, 0.034], [3.19, 3.13, 0.012]],
  doors: [[[1.4, 0.262, 0.05], [1.385, 0.6, 0.2], [1.45, 0.93, 0.1], [1.6, 1.0, 0.05], [2.06, 1.349, 0.09], [2.45, 1.388, 0.02], [2.425, 0.9, 0], [2.42, 0.262, 0.05]], [[2.2, 0.262, 0], [2.2, 1.386, 0], [2.95, 1.376, 0.2], [3.25, 1.3, 0.1], [3.5, 1.075, 0.06], [3.47, 0.86, 0.12], [3.24, 0.72, 0.25], [3.07, 0.48, 0.2], [3.05, 0.262, 0.05]]],
  handles: [[2.27, 0.862], [3.27, 0.885]], hoodX: 0.915, lidY: 0.68, bumperF: 0.6,
  headlamp: [[0.44, 0.638, 0.01], [0.6, 0.612, 0.05], [0.8, 0.62, 0.05], [1.0, 0.665, 0.02], [1.0, 0.79, 0.02], [0.78, 0.772, 0.08], [0.6, 0.738, 0.05], [0.44, 0.692, 0.01]], headTail: [0.6, 0.42],
  grille: [[-0.42, 0.575, 0], [0.4, 0.575, 0.04], [0.43, 0.64, 0.02], [0.43, 0.69, 0.03], [0.36, 0.708, 0.04], [-0.36, 0.708, 0]], intake: [[-0.5, 0.27, 0], [0.5, 0.27, 0.05], [0.44, 0.42, 0.05], [-0.44, 0.42, 0]], fog: [[0.6, 0.3, 0.03], [0.74, 0.31, 0.05], [0.77, 0.4, 0.05], [0.62, 0.4, 0.03]],
  tail: [[0.46, 0.8, 0.015], [0.7, 0.775, 0.05], [1.0, 0.76, 0.02], [1.0, 0.95, 0.02], [0.7, 0.955, 0.05], [0.46, 0.93, 0.02]], tailEnd: 4.0, plateR: 0.79, plateF: 0.485, wagon: false
};
const WAGON = {
  ...SEDAN, L: 4.2, zf: 0.84, zr: 3.38, R: 0.336, Ra: 0.398, yw: 0.352, t0: 0.12, t1: 4.1, cowl: 1.12, head: 1.82, back: 3.72, deck: 4.02,
  H: [[0.12, 0.83], [0.35, 0.905], [0.7, 0.98], [0.95, 1.02], [1.12, 1.045, 1], [1.45, 1.28], [1.82, 1.468], [2.05, 1.507], [2.4, 1.52], [2.9, 1.512], [3.4, 1.482], [3.72, 1.45, 1], [3.9, 1.3], [4.02, 1.19, 1], [4.06, 1.165], [4.1, 1.13]],
  drop: [[0.12, 0.05], [0.6, 0.055], [1.12, 0.055], [1.45, 0.032], [1.82, 0.036], [2.4, 0.055], [3.4, 0.055], [3.72, 0.055], [3.9, 0.04], [4.02, 0.045], [4.1, 0.045]],
  belt: [[0.12, 0.765], [0.4, 0.84], [0.8, 0.925], [1.12, 0.975], [1.5, 0.995], [2.3, 1.015], [3.2, 1.045], [3.72, 1.065], [4.02, 1.075], [4.1, 1.05]],
  xb: [[0.12, 0.67], [0.4, 0.74], [0.8, 0.785], [1.12, 0.792], [2.4, 0.8], [3.3, 0.785], [3.8, 0.768], [4.1, 0.74]], xr: [[0.12, 0.61], [0.4, 0.672], [0.8, 0.712], [1.12, 0.72], [1.45, 0.685], [1.82, 0.635], [2.4, 0.628], [3.2, 0.612], [3.72, 0.585], [3.9, 0.64], [4.02, 0.685], [4.1, 0.672]],
  W: [[0.12, 0.82], [0.42, 0.862], [0.86, 0.896], [1.5, 0.893], [2.4, 0.9], [3.3, 0.9], [3.75, 0.88], [4.1, 0.82]], crease: [[0.12, 0.64], [0.45, 0.74], [0.9, 0.83], [1.4, 0.855], [2.4, 0.875], [3.3, 0.905], [3.9, 0.93], [4.1, 0.93]], sill: [[0.12, 0.225], [0.8, 0.225], [3.4, 0.235], [4.1, 0.28]],
  bow: [[0.12, 0.29], [0.6, 0.26], [1.12, 0.21], [1.82, 0.1], [2.4, 0], [3.4, -0.02], [3.72, -0.05], [4.02, -0.09], [4.1, -0.17]],
  front: { y: 0.5, x: 0.55, n: 2.7, plan: x => 0.11 * Math.abs(x / 0.85) ** 2.3, lean: y => 0.3 * Math.max(0, y - 0.58) ** 1.5 + 0.9 * Math.max(0, 0.38 - y) ** 2 }, rear: { y: 0.7, x: 0.58, n: 2.9, plan: x => 0.075 * Math.abs(x / 0.85) ** 2.4, lean: y => 0.16 * Math.max(0, y - 0.8) + 1.1 * Math.max(0, 0.46 - y) ** 2 },
  dlo: [[1.5, 1.03, 0.02], [1.92, 1.392, 0.07], [2.4, 1.432, 0.3], [3.1, 1.42, 0.3], [3.62, 1.375, 0.06], [3.78, 1.135, 0.05], [3.72, 1.098, 0.03], [2.3, 1.042, 0]], pillars: [[2.27, 2.3, 0.034], [3.16, 3.1, 0.03]],
  doors: [[[1.41, 0.3, 0.05], [1.38, 0.65, 0.2], [1.35, 0.98, 0.1], [1.44, 1.05, 0.05], [1.88, 1.425, 0.09], [2.3, 1.46, 0.02], [2.28, 0.95, 0], [2.275, 0.3, 0.05]], [[2.05, 0.3, 0], [2.05, 1.46, 0], [3.05, 1.452, 0.09], [3.18, 1.12, 0.1], [3.2, 0.86, 0.15], [3.03, 0.7, 0.2], [2.93, 0.5, 0.2], [2.91, 0.3, 0.05]]],
  handles: [[2.13, 0.925], [3.02, 0.945]], hoodX: 0.92, lidY: 0.72, bumperF: 0.655,
  headlamp: [[0.46, 0.7, 0.01], [0.62, 0.672, 0.04], [0.82, 0.68, 0.05], [1.0, 0.71, 0.02], [1.0, 0.845, 0.02], [0.8, 0.835, 0.06], [0.6, 0.8, 0.04], [0.46, 0.765, 0.02]], headTail: [0.54, 0.3], grille: [[-0.45, 0.6, 0], [0.4, 0.6, 0.05], [0.45, 0.7, 0.03], [0.43, 0.768, 0.03], [-0.43, 0.768, 0]], intake: [[-0.56, 0.3, 0], [0.56, 0.3, 0.05], [0.5, 0.42, 0.05], [-0.5, 0.42, 0]], fog: [[0.64, 0.36, 0.03], [0.77, 0.37, 0.05], [0.79, 0.47, 0.05], [0.66, 0.47, 0.03]],
  tail: [[0.5, 0.9, 0.02], [0.62, 0.862, 0.05], [1.0, 0.85, 0.02], [1.0, 1.09, 0.02], [0.76, 1.085, 0.05], [0.66, 1.0, 0.06], [0.5, 0.985, 0.02]], tailEnd: 3.86, plateR: 0.86, plateF: 0.52, wagon: true, cladding: 0.1
};

export const CARS = { car: SEDAN, car2: WAGON };
export const wheelsOf = c => [[c.zf, 1], [c.zr, 0]].flatMap(([z, front]) => [1, -1].map(m => ({ x: m * c.track, y: c.R, z: z - c.L / 2, m, front, r: c.R, type: 'car' })));

export function shellOf(c, smoothAll = false) {
  const f = {}; for (const k of ['H', 'drop', 'belt', 'xb', 'xr', 'W', 'crease', 'sill', 'bow']) f[k] = curve(c[k]);
  const g0 = (c.head - c.cowl) * 0.5;
  const keys = t => {
    const W = f.W(t), H = f.H(t), dr = f.drop(t), yb = f.belt(t), xb = f.xb(t), xr = f.xr(t), yc = f.crease(t), ys = f.sill(t), yr = H - dr, h = clamp((yr - yb) / 0.4, 0, 1), q = c.bulge * h, roof = k => H - dr * k ** 2.2;
    const hood = u => yb + (yr - yb) * u;   // доки боку скла немає (капот, багажник), ряди 9–12 просто лежать на поверхні
    return [[0, ys - 0.01], [0.45, ys - 0.01], [W - 0.13, ys - 0.005], [W - 0.05, ys + 0.012], [W - 0.02, ys + 0.11], [W, lerp(ys + 0.11, yc, 0.55)], [W - 0.007, yc - 0.045], [W - 0.013, yc], [lerp(W - 0.013, xb + 0.02, 0.5) + 0.012, lerp(yc, yb, 0.55)], [xb + 0.02, yb - 0.016], [xb, yb],
      [lerp(xb, xr, 0.42) + q, hood(lerp(0.55, 0.42, h))], [lerp(xb, xr, 0.86) + q * 0.7, hood(lerp(0.88, 0.86, h))], [xr, yr], [xr * 0.87, roof(0.87)], [xr * 0.5, roof(0.5)], [0, H]];
  };
  // розвальцьовка арок, підтягнутий низ дверей
  const flare = (z, y, q, x) => { if (q < 2.5 || q > 9 || x < 0.6) return 0; let d = 0; for (const zw of [c.zf, c.zr]) { const r = Math.hypot(z - zw, y - c.yw) - c.Ra; if (r < 0.1) d += 0.011 * (1 - smooth(0, 0.1, Math.max(0, r))); } const m = smooth(c.zf + 0.45, c.zf + 0.75, z) * (1 - smooth(c.zr - 0.75, c.zr - 0.45, z)); return d - m * 0.014 * Math.exp(-(((y - 0.42) / 0.075) ** 2)); };
  const sh = createShell({ L: c.L, keys, sharp: smoothAll ? [] : [7, 10], bow: f.bow, wr: 0.9, t0: c.t0, t1: c.t1, front: c.front, rear: c.rear, flare }); sh.f = f; return sh;
}

const LOD = {
  near: { nf: 7, nr: 6, step: 0.17, rows: [0, 0, 1, 1, 2, 2, 1, 1, 1, 1, 2, 1, 1, 1, 1, 2], tol: 0.0014, ang: 0.075 }, hi: { nf: 6, nr: 5, step: 0.2, rows: [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], tol: 0.0075, ang: 0.28 }, lo: { nf: 2, nr: 2, step: 9 }
};
export const countRows = R => { const o = [0]; let skip = 0; R.forEach((n, j) => { if (n === 0) { skip++; return; } for (let i = 1; i < n; i++) o.push(j + i / n); o.push(j + 1); }); return o; };

/** kit – оформлення поверх того самого седана (police.js): skin – латки в лаку, flat – розгортка борту для lo, trim – навісне */
export function buildCar(kind, detail, kit = null) {
  const c = CARS[kind], sh = shellOf(c, detail !== 'near'), f = sh.f, near = detail === 'near', lod = LOD[detail], s = new Soup(c.L); if (detail === 'lo') return lowCar(c, sh, s, kit);
  const st = stations(sh.S, lod.nf, spread([c.t0, c.zf - c.Ra + 0.02, c.zf, near ? [c.cowl] : c.cowl, c.head, 2.4, 2.9, c.wagon && near ? [c.back] : c.back, near ? [c.deck] : c.deck, c.t1], lod.step), lod.nr), { V, T } = sh.grid(st, countRows(lod.rows)), ray = caster(V.map(v => [...v]), T), K = new Skin(V, T);
  const { fine, take, rest, on, back, side, pane, bars, strip } = features({ s, K, ray, f, L: c.L, near }), box = (z, y, zw) => Math.hypot(z - zw, y - c.yw);

  // ── що вирізати ──
  let r;
  // арки
  for (const zw of [c.zf, c.zr]) { K.take(v => (v[6] > 9.5 ? 1 : Math.max(box(v[2], v[1], zw) - c.Ra, 0.58 - v[0])), null, { snap: 0.2, round: 2, chord: near ? 0.045 : 0.07 }); K.hole(v => v[0] > 0.6 && Math.abs(box(v[2], v[1], zw) - c.Ra) < 0.02, E => archWell(s, V, E, zw, c.yw, c.Ra, 0.56, near)); }
  // днище й темний низ
  K.take(v => Math.max(v[6] - 2.4, v[1] - f.sill(clamp(v[2], c.t0, c.t1)) - 0.035), rest(S('under')), { snap: 0 });
  if (c.cladding) { const lim = v => Math.min(...[c.zf, c.zr].map(z => box(v[2], v[1], z) - c.Ra - 0.055), v[1] - f.sill(clamp(v[2], c.t0, c.t1)) - c.cladding - 0.03); K.take(v => (v[6] > 7 ? 1 : lim(v)), rest(S('plastic')), { round: 1, chord: 0.05 }); }
  // бокове скло: шибки, чорні стійки, ущільнювач
  const dlo = poly(c.dlo, 0.02, near ? 5 : 3); r = K.take(v => (v[6] < 9.7 || v[6] > 13.6 ? 1 : dlo(v[2], v[1])), null, { round: 1, chord: 0.06 }); if (near) s.wall('rest', V, r.edge, v => [v[0] - 0.012, v[1], v[2]], S('rubber'));
  let g = cut(V, r.in, v => dlo(v[2], v[1]) + 0.014); K.put(g.out, rest(S('gloss'))); g = g.in;
  for (const [z0, z1, w] of c.pillars) { const m = v => v[2] - lerp(z0, z1, (v[1] - 0.96) / 0.4), A = cut(V, g, v => m(v) + w), B = cut(V, A.out, v => m(v) - w); K.put(B.in, rest(S('gloss'))); g = [...A.in, ...B.out]; }
  K.put(g, T => s.mesh('glass', V, T, v => (v[2] > c.pillars[0][0] ? GLASS.dark : GLASS.tint)));
  // лобове й заднє скло з чорною облямівкою
  // жабо перед лобовим склом
  K.take(v => (v[6] < 11 ? 1 : Math.max(c.cowl - 0.065 - v[7], v[7] - c.cowl - 0.014, v[0] - f.xr(c.cowl) + 0.01)), rest(S('plastic', { k: 0.7 })));
  pane(c.cowl + 0.016, c.head - 0.012, 0.036, GLASS.tint, 0.1); pane(c.back + (c.wagon ? 0.035 : 0.03), c.deck - 0.02, c.wagon ? 0.05 : 0.045, GLASS.dark, 0.09);
  // фари: глибокий корпус під прозорою кришкою
  const hl = poly(c.headlamp, 0.02), ends = v => v[2] - (c.headTail[0] - (0.8 - v[1]) * c.headTail[1]); take(v => (v[2] > 0.8 ? 1 : smax(hl(v[0], v[1]), ends(v), 0.03)), { fine, depth: 0.075, dir: [-0.25, 0, 0.97], wall: S('gloss'), floor: v => S('bowlDark', { k: 0.6 + 2.4 * smooth(0.62, 0.42, v[0]) }), cover: near ? GLASS.clear : null });
  const hy = (c.headlamp[1][1] + c.headlamp[6][1]) / 2 + 0.004;
  projector(s, 0.575, hy + 0.008, on(0.575, hy, 0.034), 0.041, 1.25, near); projector(s, 0.69, hy + 0.02, on(0.69, hy + 0.012, 0.036), 0.045, 1.25, near);
  { const n = near ? 9 : 4, y0 = x => lerp(c.headlamp[1][1], c.headlamp[2][1], clamp((x - 0.6) / 0.2, -1, 1)) + 0.016, L = i => 0.47 + i / n * 0.325; for (let i = 0; i < n; i++) { const a = L(i), b = L(i + 1), za = on(a, y0(a) + 0.01, 0.022), zb = on(b, y0(b) + 0.01, 0.022), amber = i > n * 0.72; s.quad('rest', [[b, y0(b), zb], [a, y0(a), za], [a, y0(a) + 0.013, za], [b, y0(b) + 0.013, zb]], S(amber ? 'amber' : 'lens', { lamp: amber ? 4 : 1 })); } }
  // решітка й нижній повітрозабірник
  bars(c.grille, 0.05, near ? (c.wagon ? 5 : 3) : 2, 0.012, S(c.wagon ? 'gloss' : 'satin')); bars(c.intake, 0.06, near ? 4 : 2, 0.014, S('plastic'));
  { const G = poly(c.fog, 0.03), m = c.fog.reduce((a, p) => [a[0] + p[0] / 4, a[1] + p[1] / 4], [0, 0]); if (near) { take(v => (v[2] > 0.6 ? 1 : G(v[0], v[1])), { fine, depth: 0.04, wall: S('plastic'), floor: S('plastic') }); projector(s, m[0] - 0.01, m[1], on(m[0] - 0.01, m[1], 0.015), 0.034, 0, near); } else strip(m[1] - 0.03, m[1] + 0.03, m[0] - 0.06, m[0] + 0.06, S('gloss'), -0.006, -1, 2); }
  // ліхтарі: червоний ковпак, під ним – світлові смуги
  const tl = poly(c.tail, 0.02), te = v => c.tailEnd + (v[1] - 0.85) * -0.25 - v[2];
  take(v => (v[2] < c.L - 1 ? 1 : smax(tl(v[0], v[1]), te(v), 0.03)), { fine, depth: 0.05, dir: [-0.3, 0, -0.95], wall: S('redDark'), floor: near ? S('redDark', { k: 1.6 }) : S('redCap'), cover: near ? GLASS.red : null });
  { const [x0, , y0, y1] = tl.box, xe = 0.79, n = near ? 8 : 4, band = (ya, yb, a, b, lamp, m, o) => { for (let i = 0; i < n; i++) { const p = lerp(a, b, i / n), q = lerp(a, b, (i + 1) / n), ym = (ya + yb) / 2, zp = back(p, ym, o), zq = back(q, ym, o); s.quad('rest', [[p, ya, zp], [q, ya, zq], [q, yb, zq], [p, yb, zp]], S(m, { lamp })); } }, h = y1 - y0;
    const o = near ? 0.02 : 0.004; band(y0 + h * 0.62, y0 + h * 0.8, x0 + 0.03, xe, 2, 'red', o); band(y0 + h * 0.2, y0 + h * 0.34, x0 + 0.03, xe - 0.02, 2, 'red', o); band(y0 + h * 0.4, y0 + h * 0.56, 0.645, xe, 4, 'amber', o); band(y0 + h * 0.4, y0 + h * 0.56, x0 + 0.03, 0.62, 0, 'lens', o); }
  // корма: ніша під номер, темний низ бампера з відбивачами
  { const b = poly([[-0.33, c.plateR - 0.085, 0], [0.33, c.plateR - 0.085, 0.03], [0.31, c.plateR + 0.085, 0.03], [-0.33, c.plateR + 0.085, 0]]); take(v => (v[2] < c.L - 0.6 ? 1 : b(v[0], v[1])), { fine, depth: 0.03, dir: [0, 0, -1], wall: S('gloss'), floor: S('plastic') });
    const d = poly([[-0.62, 0.1, 0], [0.6, 0.1, 0], [0.62, c.sill[3][1] + 0.12, 0.05], [0.5, c.sill[3][1] + 0.17, 0.05], [-0.5, c.sill[3][1] + 0.17, 0]]); K.take(v => (v[2] < c.L - 0.6 ? 1 : d(v[0], v[1])), rest(S('plastic')), { fine });
  }
  // ── зазори ──
  const region = fn => K.seam(fn, { snap: 0.2 });
  const D = c.doors.map(d => poly(d, 0.03, near ? 5 : 3)); D.forEach((d, i) => region(v => { if (v[6] < 2.6 || v[6] > 13.4) return 0.3; const q = d(v[2], v[1]); return i ? Math.max(q, -D[0](v[2], v[1])) : q; }));   // другі двері – без перших, тож стик один
  region(v => (v[6] < 9.5 || v[7] > 1.6 ? 0.3 : smax(Math.max(c.t0 + 0.035 - v[7], v[7] - c.cowl + 0.03), v[0] - c.hoodX * f.xb(clamp(v[7], c.t0, c.cowl)), 0.03)));
  region(v => (v[2] > 1 || v[6] > 9 ? 0.3 : Math.max(v[1] - c.bumperF - 0.06 * (v[2] - 0.5), v[2] - c.zf + 0.1)));
  region(v => (v[2] < 3 || v[6] < 3 ? 0.3 : Math.max(v[1] - c.lidY, c.zr + 0.1 - v[2])));
  const lidT = c.wagon ? c.back - 0.02 : c.deck + 0.02, lidX = c.wagon ? 0.72 : 0.625; region(v => (v[7] < lidT - 0.25 ? 0.3 : Math.max(c.lidY - v[1], smax(lidT - v[7], v[0] - (c.wagon ? lerp(0.74, f.xr(clamp(v[7], c.back, c.t1)) - 0.012, smooth(1.0, 1.2, v[1])) : lidX), 0.05))));
  { const y = c.sill[3][1] + 0.215, n = near ? 4 : 2; for (let i = 0; i < n; i++) { const a = 0.6 + 0.15 * i / n, b = 0.6 + 0.15 * (i + 1) / n; s.quad('rest', [[a, y, back(a, y, -0.009)], [b, y, back(b, y, -0.009)], [b, y + 0.032, back(b, y + 0.032, -0.009)], [a, y + 0.032, back(a, y + 0.032, -0.009)]], S('red')); } }
  // решта – лак: затінення знизу й біля арок, пил
  const shade = v => { const [x, y, z, nx, ny] = v, arch = Math.min(box(z, y, c.zf), box(z, y, c.zr)) - c.Ra; const k = (0.42 + 0.58 * smooth(0.16, 0.5, y + ny * 0.25)) * (0.8 + 0.2 * smooth(0, 0.06, arch + (y > 0.85 ? 1 : 0))), beh = Math.exp(-(((z - c.zf - 0.62) / 0.35) ** 2)) + Math.exp(-(((z - c.zr - 0.6) / 0.3) ** 2)); return { col: [1, 1, 1], k, seam: K.gap(v), dust: clamp(smooth(0.62, 0.2, y) * (0.4 + 0.6 * beh) + 0.05, 0, 1) }; };
  kit?.skin(K, { s, shade }); K.finish(kit && !near ? 0.0085 : lod.tol, lod.ang, T => s.mesh('paint', V, T, shade), shade, near ? 0.05 : 0.14);

  // ── навісне ──
  for (const [z, y] of c.handles) { const p = side(z, y), x = p.p[0]; s.geo('rest', new THREE.SphereGeometry(1, near ? 9 : 5, 3, 0, Math.PI), S('gloss', { k: 1.6 }), { at: [x - 0.016, y - 0.004, z], scale: [0.082, 0.026, 0.02], rot: [0, Math.PI / 2, 0] }); s.box('paint', { col: [1, 1, 1], k: 0.95, seam: 0.3, dust: 0 }, 0.02, 0.026, 0.2, x + 0.018, y + 0.006, z + 0.012, { r: kit && !near ? 0 : 0.009 }); }
  { // дзеркало: корпус-крапля, чорна ніжка, повторювач повороту
    const z = c.dlo[0][0] + 0.1, y = c.dlo[0][1] + 0.05, p = side(z, y - 0.075), x = p.p[0] + 0.15; s.geo('paint', new THREE.SphereGeometry(1, near ? 12 : 6, near ? 7 : 4), (a, b) => ({ col: [1, 1, 1], k: a.y < y - 0.03 ? 0.5 : 1, seam: 0.3, dust: 0 }), { at: [x, y, z], scale: [0.105, 0.068, 0.062], rot: [0, -0.16, 0] });
    s.quad('rest', [[x - 0.09, y - 0.052, z + 0.052], [x + 0.085, y - 0.045, z + 0.06], [x + 0.085, y + 0.047, z + 0.06], [x - 0.09, y + 0.052, z + 0.052]], S('gloss')); s.box('rest', S('plastic'), 0.12, 0.022, 0.05, x - 0.1, y - 0.062, z + 0.005, { rot: [0, 0, 0.2] }); if (near) s.quad('rest', [[x + 0.1, y - 0.012, z - 0.038], [x + 0.02, y - 0.012, z - 0.066], [x + 0.02, y + 0.002, z - 0.066], [x + 0.1, y + 0.002, z - 0.038]], S('amber', { lamp: 4 }));
  }
  plate(s, c.plateF, on(0, c.plateF, -0.006), -1, near, { n: near ? 4 : 2 }); { const z = back(0, c.plateR, 0.018), z1 = back(0, c.plateR + 0.05, 0), z0 = back(0, c.plateR - 0.05, 0); plate(s, c.plateR, z, 1, near, { n: near ? 4 : 2, tilt: Math.atan2(z1 - z0, 0.1) }); }
  if (near) {
    for (const [x0, x1, y] of [[-0.52, 0.06, 0.012], [0.02, 0.6, 0.014]]) { const t = c.cowl + 0.02, P = (x, u) => { const q = ray.y(Math.abs(x), t + u + f.bow(t) * (x / 0.9) ** 2); return [x, (q?.p[1] ?? f.H(t)) + y, t + u + f.bow(t) * (x / 0.9) ** 2]; }; s.tube('rest', S('plastic'), [P(x0, 0.0), P(lerp(x0, x1, 0.4), 0.012), P(x1, 0.03)], 0.0065, { mirror: false, n: 8, seg: 4 }); s.tube('rest', S('plastic'), [P(lerp(x0, x1, 0.02), -0.04), P(lerp(x0, x1, 0.5), 0.012)], 0.008, { mirror: false, n: 3, seg: 4 }); }
    s.cyl('rest', S('satin'), 0.03, 0.12, 'z', 0.5, f.sill(4) + 0.03, c.L - 0.13, { mirror: false, seg: 14, open: true }); s.cyl('rest', S('well'), 0.028, 0.02, 'z', 0.5, f.sill(4) + 0.03, c.L - 0.15, { mirror: false, seg: 12 });
    s.geo('paint', new THREE.ConeGeometry(0.032, 0.085, 8), { col: [1, 1, 1], k: 0.9, seam: 0.3, dust: 0 }, { mirror: false, at: [0, f.H(c.back - 0.12) + 0.03, c.back - 0.1], scale: [0.55, 1, 1.9], rot: [0.5, 0, 0] });
    s.box('rest', S('red', { lamp: 2 }), 0.26, 0.014, 0.012, 0, f.H(c.back + 0.06) - 0.03, c.back + 0.07, { mirror: false });
    if (c.wagon) s.tube('rest', S('satin'), [[0.575, 1.475, 1.95], [0.59, 1.52, 2.05], [0.592, 1.528, 2.6], [0.58, 1.52, 3.2], [0.565, 1.46, 3.45]], 0.013, { n: 14, seg: 6 });
  }
  // гальмівні супорти, осі
  for (const z of [c.zf, c.zr]) { s.box('rest', S('iron'), 0.05, 0.13, 0.07, c.track + 0.005, c.R + 0.02, z + 0.12); if (near) s.cyl('rest', S('under'), 0.03, c.track * 2, 'x', 0, c.R, z, { mirror: false, seg: 6 }); }
  // ── салон ──
  const y = 0.52 + (c.wagon ? 0.09 : 0), z = c.head + 0.42; for (const x of [-0.37, 0.37]) seat(s, x, z, y, near); if (near) { s.box('rest', S('seat'), 1.24, 0.14, 0.5, 0, y, z + 0.6, { mirror: false, r: 0.05 }); s.box('rest', S('seat'), 1.24, 0.56, 0.13, 0, y + 0.3, z + 0.86, { mirror: false, r: 0.05, rot: [-0.3, 0, 0] }); for (const x of [-0.36, 0.36]) s.box('rest', S('seat'), 0.24, 0.14, 0.09, x, y + 0.62, z + 0.93, { mirror: false, r: 0.03 }); }
  s.box('rest', S('dash'), 1.36, 0.2, 0.46, 0, f.belt(1.7) - 0.085, c.cowl + 0.52, { mirror: false, r: near ? 0.06 : 0 }); person(s, -0.37, y + 0.06, z - 0.02, near, { wheel: [-0.37, y + 0.36, z - 0.44] }); steering(s, -0.37, y + 0.37, z - 0.45, near);
  if (!c.wagon) s.box('rest', S('dash'), 1.3, 0.02, 0.45, 0, f.belt(3.7) - 0.03, c.back + 0.42, { mirror: false });
  kit?.trim(s, detail); return s;
}

/** Тінь: той самий силует без вирізів і колеса-диски, бо сонце світить крізь отвори */
export function carShadow(kind, extra = null) {
  const c = CARS[kind], sh = shellOf(c), s = new Soup(c.L), { V, T } = sh.grid(stations(sh.S, 3, spread([c.t0, c.zf, c.cowl, c.head, 2.4, c.back, c.deck, c.t1], 0.4), 2), [0, 2, 3, 5, 7, 10, 13, 14.5, 16]); s.mesh('paint', V, T, { col: [1, 1, 1] }, { shift: v => [-0.03 * v[3], -0.02 * v[4], -0.03 * v[5]] });
  for (const w of wheelsOf(c)) s.cyl('paint', { col: [1, 1, 1] }, c.R, 0.2, 'x', w.x, w.y, w.z + c.L / 2, { mirror: false, seg: 12 }); extra?.(s); return s.geometry('paint');
}

/** Рівень low: та сама поверхня й ті самі вирізи арок і шибок, далі сильно спрощено; лампи – плоскі латки на поверхні */
function lowCar(c, sh, s, kit) {
  const f = sh.f, st = stations(sh.S, 4, spread([c.t0, c.zf, c.cowl, c.head, 2.45, c.back, (c.back + c.deck) / 2, c.deck, c.t1], 0.3), 3), { V, T } = sh.grid(st, [0, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 16], true), ray = caster(V.map(v => [...v]), T), K = new Skin(V, T), { on, back, rest, lamps, dark } = features({ s, K, ray, f, L: c.L, near: false }), box = (z, y, zw) => Math.hypot(z - zw, y - c.yw);
  for (const zw of [c.zf, c.zr]) { K.take(v => (v[6] > 9.5 ? 1 : Math.max(box(v[2], v[1], zw) - c.Ra, 0.58 - v[0])), null, { snap: 0.3 }); }
  dark(0.6, 0.17, [[0.4, 0.5], [c.zf - 0.1, c.yw + c.Ra + 0.02], [c.zr + 0.15, c.yw + c.Ra + 0.04], [c.L - 0.35, 0.5]]);
  K.take(v => Math.max(v[6] - 2.4, v[1] - f.sill(clamp(v[2], c.t0, c.t1)) - 0.035), rest(S('under')), { snap: 0.3 }); const dlo = poly(c.dlo, 0, 0); K.take(v => (v[6] < 9.7 || v[6] > 13.6 ? 1 : dlo(v[2], v[1])), rest(S('gloss')), { snap: 0.3 });
  for (const [t0, t1] of [[c.cowl - 0.05, c.head - 0.01], [c.back + 0.03, c.deck - 0.02]]) K.take(v => (v[6] < 11.5 ? 1 : Math.max(t0 - v[7], v[7] - t1, v[0] - f.xr(v[7]) + 0.04)), rest(S('gloss')), { snap: 0.1 });
  const hl = poly(c.headlamp, 0, 0), tl = poly(c.tail, 0, 0);
  lamps(v => (v[2] > 0.8 ? 1 : Math.max(hl(v[0], v[1]), v[2] - c.headTail[0] + (0.8 - v[1]) * c.headTail[1])), v => v[0] - 0.74, S('lens', { lamp: 1 }), S('amber', { lamp: 4 }));
  lamps(v => (v[2] < c.L - 1 ? 1 : Math.max(tl(v[0], v[1]), c.tailEnd + (v[1] - 0.85) * -0.25 - v[2])), v => v[0] - 0.71, S('red', { lamp: 2 }), S('amber', { lamp: 4 }));
  K.finish(0.035, 0.6, T => s.mesh('paint', V, T, (v, m) => ({ col: [1, 1, 1], k: 0.55 + 0.45 * smooth(0.16, 0.5, v[1]), seam: 0.3, dust: smooth(0.6, 0.2, v[1]) * 0.5, ...kit?.flat(v, m) })));
  const flat = (w, y0, y1, dir, m, o = 0.03) => { const z = y => (dir < 0 ? on(0, y, -o) : back(0, y, -o)), q = [[-w, y0, z(y0)], [w, y0, z(y0)], [w, y1, z(y1)], [-w, y1, z(y1)]]; return [dir < 0 ? [q[1], q[0], q[3], q[2]] : q, m]; };
  for (const [q, m] of [flat(c.grille[2][0], c.grille[0][1] + 0.01, c.grille[4][1] - 0.01, -1, 'well', 0.02), flat(0.45, c.intake[0][1], c.intake[2][1] - 0.02, -1, 'well', 0.02), flat(0.6, 0.2, c.sill[3][1] + 0.15, 1, 'plastic')]) s.quad('rest', q, S(m), { mirror: false }); plate(s, c.plateF, on(0, c.plateF, -0.03), -1, false); plate(s, c.plateR, back(0, c.plateR, -0.004), 1, false, { tilt: Math.atan2(back(0, c.plateR + 0.05, 0) - back(0, c.plateR - 0.05, 0), 0.1) });
{ const y = c.dlo[0][1] + 0.06, z = c.dlo[0][0] + 0.1, q = (d, o) => [[0.87, y - 0.06, z + o], [1.05, y - 0.05, z + 0.11 + o], [1.05, y + 0.06, z + 0.11 + o], [0.87, y + 0.07, z + o]].slice()[d > 0 ? 'slice' : 'reverse'](); s.quad('paint', q(-1, 0), { col: [1, 1, 1], k: 0.8, seam: 0.3, dust: 0 }); s.quad('rest', q(1, 0.01), S('plastic')); } kit?.trim(s, 'lo'); return s;
}
