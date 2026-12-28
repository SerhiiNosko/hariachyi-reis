// Головний корпус НТУ «ХПІ» за моделлю користувача: стіни, прорізи, декор, щипці, дах і вхід. Числа – data/khpi_main.js, геометрія – кодом; лише зовнішня оболонка.
// Кадр моделі M: x – схід, y – північ, z – угору, початок – вісь головного входу. Місцеві координати гри: X = −x, Y = z + 0,9, Z = y (фасад дивиться в −Z).
import { Facade, K, wall } from '../facade.js';
import D from './data/khpi_main.js';

export const INFO = { id: 'khpi_main', name: { uk: 'Головний аудиторний корпус НТУ «ХПІ»', en: 'Main Academic Building of NTU "KhPI"', de: 'Hauptlehrgebäude der NTU „ChPI“' }, footprint: [97.2, 48], height: 25 };

const { eave: EAVE, ground: GR } = D.levels, UP = -GR, T = Object.entries(D.types), COL = { brick: '#aa6542', red: '#b96350', white: '#e6e2d8', cream: '#cbb68d', plinth: '#b9b6ae', zinc: '#8d9498', stone: '#a9a18c', orn: '#b9a884', roof: '#8b9cac', frame: '#b5a893', door: '#8f2f1c', canopy: '#7a5a40', dark: '#12181d', metal: '#3a3d40', yard: '#77746d' };
const BR = [[COL.brick, K.brick], [COL.red, K.brickpaint]], WHITE = [COL.white, K.stone], CREAM = [COL.cream, K.stone], ZINC = [COL.zinc, K.paint], STONE = [COL.stone, K.stone], ROOF = [COL.roof, K.seam];
const L3 = (x, y, z) => [-x, z + UP, y], lerp = (a, b, t) => a + (b - a) * t;
/** Розібрані стіни: ділянки за матеріалом і прорізи { u, w, z0, z1, rise, type, door, blind } */
export const WALLS = D.walls.map(([id, [x0, y0, x1, y1], mats, ...st]) => { const L = Math.hypot(x1 - x0, y1 - y0), seg = []; for (let i = 0; i < mats.length; i += 3) seg.push({ a: Math.max(0, mats[i]), b: Math.min(L, mats[i + 1]), m: mats[i + 2] }); return { id, out: id.startsWith('out'), i: +id.at(-1), p: [x0, y0], d: [(x1 - x0) / L, (y1 - y0) / L], L, seg, ops: st.map(q => { const r = []; for (let k = 0; k < q.length; k += 3) { const [name, [w, z0, z1, rise, door]] = T[q[k + 1]]; r.push({ u: q[k], w, z0, z1, rise, type: name, door: !!door, blind: !!q[k + 2] }); } return r; }) }; });

/** Точки дуги зліва направо: [u, z, кут] */
const arc = (uc, hw, zs, rise, n) => { const R = (hw * hw + rise * rise) / (2 * rise), am = rise > hw ? Math.PI - Math.asin(hw / R) : Math.asin(Math.min(1, hw / R)); return Array.from({ length: n + 1 }, (_, i) => { const t = -am + 2 * am * i / n; return [uc + R * Math.sin(t), zs + rise - R + R * Math.cos(t), t]; }); };
/** Відкриті частини відрізка [a, b] поза вирізами */
const free = (a, b, cuts) => { let r = [[a, b]]; for (const [p, q] of cuts) r = r.flatMap(([x, y]) => [[x, Math.min(y, p)], [Math.max(x, q), y]].filter(([s, t]) => t - s > 0.04)); return r; };

/** Рисувальник у площині стіни: u – уздовж, w – углиб (від'ємне – назовні), z – відмітка моделі */
class Face {
  constructor(F, w, seed) { this.F = F; this.w = w; this.seed = seed; }
  P(u, w, z) { const { p, d } = this.w; return L3(p[0] + d[0] * u - d[1] * w, p[1] + d[1] * u + d[0] * w, z); }
  /** Багатокутник [[u, w, z]…] проти годинникової, якщо дивитися з боку нормалі */
  poly(q, uv, [c, k]) { this.F.poly(q.map(p => this.P(...p)), uv, c, [k], { seed: this.seed }); return this; }
  /** skip: d низ, u верх, a початок, b кінець, o лице */
  box(u0, u1, w0, w1, z0, z1, m, skip = '') {
    const uv = [[u0, z0], [u1, z0], [u1, z1], [u0, z1]], sd = [[0, z0], [w1 - w0, z0], [w1 - w0, z1], [0, z1]], hz = [[u0, 0], [u1, 0], [u1, w1 - w0], [u0, w1 - w0]];
    if (!skip.includes('o')) this.poly([[u0, w0, z0], [u1, w0, z0], [u1, w0, z1], [u0, w0, z1]], uv, m); if (!skip.includes('d')) this.poly([[u0, w1, z0], [u1, w1, z0], [u1, w0, z0], [u0, w0, z0]], hz, m); if (!skip.includes('u')) this.poly([[u0, w0, z1], [u1, w0, z1], [u1, w1, z1], [u0, w1, z1]], hz, m);
    if (!skip.includes('a')) this.poly([[u0, w1, z0], [u0, w0, z0], [u0, w0, z1], [u0, w1, z1]], sd, m); if (!skip.includes('b')) this.poly([[u1, w0, z0], [u1, w1, z0], [u1, w1, z1], [u1, w0, z1]], sd, m); return this;
  }
  /** Призма з опуклого контуру [[u, z]…]; edges – малювати бічні грані */
  prism(q, w0, w1, m, edges = true) { this.poly(q.map(([u, z]) => [u, w0, z]), q, m); if (edges) for (let i = 0; i < q.length; i++) { const [a, b] = [q[i], q[(i + 1) % q.length]], l = Math.hypot(b[0] - a[0], b[1] - a[1]); this.poly([[a[0], w0, a[1]], [a[0], w1, a[1]], [b[0], w1, b[1]], [b[0], w0, b[1]]], [[0, 0], [0, w1 - w0], [l, w1 - w0], [l, 0]], m); } return this; }
  /** Дугова смуга між відступами o0 і o1 від контуру прорізу, виступ pr */
  band(uc, hw, zs, rise, o0, o1, pr, m, n = 8) {
    const A = arc(uc, hw + o0, zs, rise + o0, n), B = arc(uc, hw + o1, zs, rise + o1, n); for (let i = 0; i < n; i++) { const [a, b, c, d] = [A[i], A[i + 1], B[i + 1], B[i]]; this.poly([[a[0], -pr, a[1]], [b[0], -pr, b[1]], [c[0], -pr, c[1]], [d[0], -pr, d[1]]], [a, b, c, d], m); this.poly([[d[0], -pr, d[1]], [c[0], -pr, c[1]], [c[0], 0, c[1]], [d[0], 0, d[1]]], [d, c, c, d], m); this.poly([[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], -pr, b[1]], [a[0], -pr, a[1]]], [a, b, b, a], m); }
    for (const [p, q] of [[B[0], A[0]], [A[n], B[n]]]) this.poly([[p[0], 0, p[1]], [q[0], 0, q[1]], [q[0], -pr, q[1]], [p[0], -pr, p[1]]], [p, q, q, p], m); return this;
  }
  ring(uc, zc, r0, r1, pr, m, n = 20) { const p = (r, i) => [uc + r * Math.cos(i / n * 6.28319), zc + r * Math.sin(i / n * 6.28319)]; for (let i = 0; i < n; i++) { const [a, b, c, d] = [p(r0, i), p(r1, i), p(r1, i + 1), p(r0, i + 1)]; this.poly([a, b, c, d].map(q => [q[0], -pr, q[1]]), [a, b, c, d], m); this.poly([[b[0], -pr, b[1]], [b[0], 0, b[1]], [c[0], 0, c[1]], [c[0], -pr, c[1]]], [b, b, c, c], m); this.poly([[a[0], 0, a[1]], [a[0], -pr, a[1]], [d[0], -pr, d[1]], [d[0], 0, d[1]]], [a, a, d, d], m); } return this; }
  disc(uc, zc, r, w, m, n = 20) { const q = Array.from({ length: n }, (_, i) => [uc + r * Math.cos(i / n * 6.28319), zc + r * Math.sin(i / n * 6.28319)]); return this.poly(q.map(([u, z]) => [u, w, z]), q, m); }
  /** Смуга вздовж схилів щипця, від лінії схилу −d0 до −d1 */
  rake(uc, hw, zs, za, d0, d1, w0, w1, m) { this.prism([[uc - hw, zs - d1], [uc, za - d1], [uc, za - d0], [uc - hw, zs - d0]], w0, w1, m); this.prism([[uc, za - d1], [uc + hw, zs - d1], [uc + hw, zs - d0], [uc, za - d0]], w0, w1, m); return this; }
  gable(uc, hw, zs, za, m, trim, thick, td = 0.12, tooth = true) {
    this.prism([[uc - hw, EAVE], [uc + hw, EAVE], [uc + hw, zs], [uc, za], [uc - hw, zs]], 0, thick, m); this.poly([[uc + hw, thick, EAVE], [uc - hw, thick, EAVE], [uc - hw, thick, zs], [uc, thick, za], [uc + hw, thick, zs]], [[0, EAVE], [2 * hw, EAVE], [2 * hw, zs], [hw, za], [0, zs]], m); const k = (za - zs) / hw;
    this.rake(uc, hw + 0.25, zs - 0.25 * k + 0.22, za + 0.22, 0, 0.1, -0.42, thick + 0.1, ZINC).rake(uc, hw + 0.18, zs - 0.18 * k + 0.12, za + 0.12, 0, 0.24, -0.34, 0, m).rake(uc, hw + 0.1, zs - 0.1 * k - td, za - td, 0, 0.3, -0.24, 0, trim).rake(uc, hw, zs - td - 0.3, za - td - 0.3, 0, 0.16, -0.15, 0, m);
    if (td > 0.3) this.rake(uc, hw + 0.14, zs - 0.14 * k - 0.24, za - 0.24, 0, td - 0.24, -0.28, 0, m).rake(uc, hw + 0.17, zs - 0.17 * k - td * 0.55, za - td * 0.55, 0, 0.12, -0.33, 0, m);
    if (tooth) { const n = Math.max(3, Math.round(hw / (hw > 5 ? 0.8 : 0.52))); for (const sg of [-1, 1]) for (let i = 0; i < n; i++) { const c = uc + sg * (hw - (i + 0.5) * hw / n), zt = za - td - 0.4 - k * Math.abs(c - uc); this.box(c - 0.13, c + 0.13, -0.15, 0, zt - 0.62 - (i % 2 ? 0 : 0.22), zt, m, 'u'); } } return this;
  }
  /** Колонка біля вікна: база, тіло з пояском, капітель */
  column(u, z0, z1, m) { const r = 0.085, w = -0.115, n = 6; for (let i = 0; i < n; i++) { const [a, b] = [i, i + 1].map(t => t / n * Math.PI), q = (t, z) => [u - r * Math.cos(t), w - r * Math.sin(t), z]; this.poly([q(a, z0 + 0.16), q(b, z0 + 0.16), q(b, z1 - 0.16), q(a, z1 - 0.16)], [[i * 0.05, z0], [i * 0.05 + 0.05, z0], [i * 0.05 + 0.05, z1], [i * 0.05, z1]], m); } const zm = (z0 + z1) / 2; this.box(u - 0.13, u + 0.13, -0.24, 0, z1 - 0.16, z1, m).box(u - 0.12, u + 0.12, -0.23, 0, z0 + 0.02, z0 + 0.16, m, 'd').box(u - 0.09, u + 0.09, -0.17, 0, z0 - 0.14, z0 + 0.02, m, 'u').box(u - 0.112, u + 0.112, -0.227, 0, zm - 0.07, zm + 0.07, m); }
}

// ── дах: вальмові й двосхилі частини, що врізаються одна в одну; верхню поверхню вибирає глибина ──
const [XS, XI, XC] = [48.6, 34.6, 5.73], [YP, Y1, Y2, Y3] = [-5.75, 15.8, 33.3, 42.27], OV = D.over;
const HIPS = [['W', -XS, YP, -XI, Y3], ['E', XI, YP, XS, Y3], ['S', -XS, 0, XS, Y1], ['N', -XS, Y2, XS, Y3], ['C', -XC, 0.7, XC, Y3 - 0.6], ['CN', -5.6, 35.2, 5.6, Y3 - 0.6], ['EG', 41.6, 15.2, 48.6, 21.4], ['WG', -48.6, 15.2, -41.6, 21.4]].map(([n, x0, y0, x1, y1]) => {
  const two = { EG: [0.55, 18.6, 'y'], WG: [0.55, 18.6, 'y'], CN: [0.6, 21.75 - 0.6 * 5.6, 'x'], C: [(D.ridge.C - EAVE) / (XC + OV), EAVE, 'x'] }[n];
  if (two) { const [k, z, ax] = two; if (n === 'C') { x0 -= OV; x1 += OV; } const Q = ax === 'x' ? [[k, 0, z - k * x0], [-k, 0, z + k * x1]] : [[0, k, z - k * y0], [0, -k, z + k * y1]]; if (n === 'CN') { x0 -= 0.1; x1 += 0.1; } return { box: [x0, y0, x1, y1], Q }; }
  const k = (D.ridge[n] - EAVE) / (Math.min(x1 - x0, y1 - y0) / 2 + OV); x0 -= OV; y0 -= OV; x1 += OV; y1 += OV; return { box: [x0, y0, x1, y1], Q: [[k, 0, EAVE - k * x0], [0, k, EAVE - k * y0], [-k, 0, EAVE + k * x1], [0, -k, EAVE + k * y1]] };
});
const roofZ = (x, y) => Math.max(-1, ...HIPS.filter(({ box: b }) => x >= b[0] && x <= b[2] && y >= b[1] && y <= b[3]).map(({ Q }) => Math.min(...Q.map(([a, b, c]) => a * x + b * y + c))));
/** Відсікти опуклий многокутник: a·x + b·y + c ≥ 0 */
const clip = (P, a, b, c) => { const r = [], f = p => a * p[0] + b * p[1] + c; P.forEach((p, i) => { const q = P[(i + 1) % P.length], u = f(p), v = f(q); if (u >= 0) r.push(p); if (u * v < 0) { const t = u / (u - v); r.push([lerp(p[0], q[0], t), lerp(p[1], q[1], t)]); } }); return r.length > 2 ? r : []; };
/** Відняти прямокутник: до чотирьох опуклих частин */
const minus = (P, [x0, y0, x1, y1]) => { const out = [clip(P, -1, 0, x0), clip(P, 1, 0, -x1)], m = clip(clip(P, 1, 0, -x0), -1, 0, x1); if (m.length) out.push(clip(m, 0, -1, y0), clip(m, 0, 1, -y1)); return out.filter(q => q.length); };
const CUTS = [[-11.75, -1, 11.75, 0.45], [-11.75, Y3 - 0.45, 11.75, Y3 + 1], ...[-1, 1].flatMap(s => [[Math.min(s * XS, s * XS - s * 0.45) - (s < 0 ? 0.55 : 0), 9.1, Math.max(s * XS, s * XS - s * 0.45) + (s > 0 ? 0.55 : 0), 27.6], ...[YP, Y3].map(y => [s * 41.65 - 3.3, y - (y < 0 ? 1 : 0.45), s * 41.65 + 3.3, y + (y < 0 ? 0.45 : 1)])])];
function roof(F, hi) {
  for (const { box: [x0, y0, x1, y1], Q } of HIPS) for (const [a, b, c] of Q) {
    let P = [[x0, y0], [x1, y0], [x1, y1], [x0, y1]]; for (const [a2, b2, c2] of Q) if (a2 !== a || b2 !== b) P = P.length ? clip(P, a2 - a, b2 - b, c2 - c) : P; if (!P.length) continue;
    let parts = [P]; for (const r of CUTS) parts = parts.flatMap(q => minus(q, r)); const s = Math.hypot(1, a, b); for (const q of parts) F.poly(q.map(([x, y]) => L3(x, y, a * x + b * y + c)), q.map(([x, y]) => (a ? [y, x * s] : [x, y * s])), ROOF[0], [ROOF[1]], { seed: 9 });
  }
  const bx = (x0, y0, z0, x1, y1, z1, [c, k], skip) => F.box(-(x0 + x1) / 2, z0 + UP, (y0 + y1) / 2, x1 - x0, z1 - z0, y1 - y0, c, [k], { skip });
  { const x = 5.6, z = 21.75 - 0.6 * x; F.poly([L3(-x, 35.2, z - 1.2), L3(x, 35.2, z - 1.2), L3(x, 35.2, z), L3(0, 35.2, 21.75), L3(-x, 35.2, z)], [[0, 0], [11, 0], [11, 2], [5, 4], [0, 2]], ...[ROOF[0], [ROOF[1]]]); for (const s of [-1, 1]) bx(s * x - 0.05, 35.2, 17.2, s * x + 0.05, Y3 - 0.6, z, BR[0], 'bt'); }
  if (!hi) return;
  for (const x of [-29.4, -25.6, -20.6, -17.2, -4.6, 17.8, 20.1, 23.3, 29.5]) { const [a, b] = Math.abs(Math.abs(x) - 29.45) < 0.1 ? [0.9, 0.6] : [0.36, 0.31]; bx(x - a, 10.8 - b, roofZ(x, 10.8) - 0.6, x + a, 10.8 + b, 20.75, BR[0]); bx(x - a - 0.08, 10.8 - b - 0.08, 20.75, x + a + 0.08, 10.8 + b + 0.08, 20.93, BR[0], ''); }
  // слухові вікна
  for (const [x, y, ax, sg] of [[-22.7, 2.3, 1, -1], [19.4, 4, 1, -1], [14.9, 13.2, 1, 1], [-22.9, 34.9, 1, -1], [22.8, 34.9, 1, -1], [-3.6, 27, 0, -1], [3.6, 27, 0, 1], [-46.6, 32, 0, -1], [-46.6, 0.5, 0, -1], [46.6, 0.5, 0, 1], [46.6, 32, 0, 1], [-36.6, 20, 0, 1], [36.6, 27, 0, -1]]) {
    const z = roofZ(x, y), zt = z + 0.95, r = (a0, a1, b0, b1, z0, z1, m, s) => { const X = ax ? [x + a0, x + a1] : [x + sg * b0, x + sg * b1], Y = ax ? [y + sg * b0, y + sg * b1] : [y + a0, y + a1]; bx(Math.min(...X), Math.min(...Y), z0, Math.max(...X), Math.max(...Y), z1, m, s); }; r(-0.8, 0.8, -1.7, 0.6, z - 0.6, zt, [COL.frame, K.paint]); r(-0.6, 0.6, 0.6, 0.62, z + 0.05, zt - 0.15, [COL.dark, K.paint], ''); r(-0.95, 0.95, -1.9, 0.85, zt, zt + 0.08, ROOF, '');
  }
}

export function build(detail = 'hi') {
  const F = new Facade(), hi = detail === 'hi';
  WALLS.forEach((w, wi) => {
    const f = new Face(F, w, wi * 9), ii = w.out ? w.i : -1, plan = u => { const p = f.P(u, 0, 0); return [p[0], p[2]]; };
    w.seg.forEach((g, gi) => {
      const M = BR[g.m], tr = g.m ? WHITE : CREAM, first = gi === 0, last = gi === w.seg.length - 1, inside = o => o.u - o.w / 2 >= g.a - 1e-6 && o.u + o.w / 2 <= g.b + 1e-6, ops = w.ops.map(q => q.filter(inside)), seed = wi * 9 + gi;
      f.seed = seed; const holes = ops.flatMap((q, s) => q.map((o, i) => { const h = o.z1 - o.z0, st = h - o.rise, t = o.rise < o.w * 0.35 ? 0.62 * st : st - 0.02; return { s: o.u - g.a - o.w / 2, z: Math.max(o.z0, 0), w: o.w, h: o.z1 - Math.max(o.z0, 0), rise: o.rise, blind: o.blind, door: o.door, deep: o.blind ? 0.14 : o.door ? 0.32 : 0.2, sill: o.blind || o.door ? false : COL.zinc, reveal: g.m ? COL.white : COL.brick, revealK: g.m ? K.stone : K.brick, kind: K.arch, k: [Math.round(o.rise * 200), Math.round(t / h * 200), h > 2.4 ? Math.round(t / h * 80) : 0], i, fl: s, col: COL.frame, flush: !hi && !o.blind }; }));
      if (!hi) for (const h of holes) { h.flush = true; h.deep = 0; h.sill = false; if (h.door) { h.door = false; h.col = COL.door; h.kind = K.paint; } }      // здалеку: скло й двері врівень зі стіною
      wall(F, plan(g.a), plan(g.b), 0, EAVE, hi ? holes : holes.filter(h => !h.blind), { col: M[0], kind: [M[1]], seed, dy: UP, arc: 8 }); f.box(g.a, g.b, 0, 0.3, GR - 1.4, 0, [COL.plinth, K.stone], 'duab');
      // ── спрощений вигляд здалеку ──
      if (!hi) { if (w.out) f.box(g.a, g.b, -0.3, 0, 16.25, 17.1, tr, 'ab').box(g.a, g.b, -0.12, 0, 5.05, 5.4, M, 'ab').box(g.a, g.b, -0.12, 0, 11.3, 11.7, tr, 'ab'); return; }
      const cL = first && w.out && ii !== 2 && ii !== 3, cR = last && w.out && ii !== 1 && ii !== 2, band = (p, z0, z1, m, cuts = []) => { for (const [x, y] of free(g.a - (cL ? p : 0), g.b + (cR ? p : 0), cuts)) f.box(x, y, -p, 0, z0, z1, m); };
      const teeth = (pitch, sz, p, z0, z1, m, cuts = []) => { const n = Math.max(1, Math.round((g.b - g.a) / pitch)); for (let q = 0; q < n; q++) { const c = g.a + (q + 0.5) * (g.b - g.a) / n; if (!cuts.some(([x, y]) => c > x && c < y)) f.box(c - sz / 2, c + sz / 2, -p, 0, z0, z1, m, 'u'); } };
      if (!w.out) { band(0.08, 11.2, 11.5, M); band(0.16, 16.75, 17.05, M); band(0.28, 17.05, 17.35, M); teeth(0.55, 0.24, 0.16, 16.35, 16.75, M); for (const o of ops[1]) f.band(o.u, o.w / 2, o.z1 - o.rise, o.rise, 0.06, 0.32, 0.08, M, 6); doors(f, ops[0]); return; }
      const doorCut = ops[0].filter(o => o.door).map(o => [o.u - o.w / 2 - 0.25, o.u + o.w / 2 + 0.25]), mid = ii === 2 || ii === 6 ? w.L / 2 : 0;
      band(0.07, -0.12, 0.02, [COL.plinth, K.stone], doorCut);
      for (let q = 0; q < 9; q++) { const za = 0.1 + q * 0.53, zb = za + 0.46; band(0.05, za, zb, M, ops[0].filter(o => o.z0 < zb && o.z1 + 0.36 > za && !o.blind).map(o => [o.u - o.w / 2 - 0.02, o.u + o.w / 2 + 0.02])); }      // рустовані ряди
      for (const o of ops[0]) { const h = o.w / 2, zs = o.z1 - o.rise; if (!o.door) { f.band(o.u, h, zs, o.rise, 0, 0.34, 0.09, M, 6); if (g.m && !o.blind) for (const x of [o.u - h - 0.14, o.u + h]) f.box(x, x + 0.14, -0.07, 0, o.z0, zs, WHITE); } else if (o.type === 'door_S') { f.band(o.u, h, zs, o.rise, 0, 0.22, 0.08, WHITE); for (const x of [o.u - h - 0.2, o.u + h]) f.box(x, x + 0.2, -0.08, 0, 0, zs, WHITE); } }
      // міжповерхові тяги й зубчастий фриз
      for (const [z, fr] of [[5.35, 0], [11.66, 1]]) { band(0.08, z - 0.45, z, M); band(0.14, z - 0.2, z - 0.12, M); band(0.2, z - 0.12, z, M); const rb = z < 6 ? (g.m ? WHITE : [COL.orn, K.stone]) : g.m ? (ii === 5 ? WHITE : null) : CREAM; if (rb) band(0.11, z - 0.38, z - 0.2, rb); band(0.23, z, z + 0.05, ZINC); if (fr) teeth(0.3, 0.16, 0.05, 10.62, 11.18, M, mid ? [[mid - 5.3, mid + 5.3]] : []); }
      // бровки й колонки вікон 2-го та 3-го поверхів
      for (const [q, s] of [[ops[1], 1], [ops[2], 2]]) for (const o of q) {
        const h = o.w / 2, zs = o.z1 - o.rise, tri = o.type.startsWith('tri'), a = o.u - h, b = o.u + h;
        if (tri && ii === 2) { f.band(o.u, h, zs, o.rise, 0, 0.06, 0.03, WHITE, 10).band(o.u, h, zs, o.rise, 0.06, 0.26, 0.08, M, 10).band(o.u, h, zs, o.rise, 0.26, 0.44, 0.14, M, 10); for (const x of [a - 0.06, b]) f.box(x, x + 0.06, -0.03, 0, o.z0, zs, WHITE); for (const x of [a - 0.34, b + 0.02]) f.box(x, x + 0.32, -0.17, 0, o.z0 - 0.02, o.z0 + 0.34, WHITE); continue; }
        if (tri) { f.band(o.u, h, zs, o.rise, 0, 0.15, 0.09, WHITE, 10).band(o.u, h, zs, o.rise, 0.15, 0.36, 0.06, M, 10); for (const x of [a - 0.15, b]) f.box(x, x + 0.15, -0.09, 0, o.z0, zs, WHITE); f.box(a - 0.25, b + 0.25, -0.16, 0, o.z0 - 0.16, o.z0, WHITE); continue; }
        if (o.rise > 0.4) { f.band(o.u, h, zs, o.rise, 0.05, 0.3, 0.09, M, 10); continue; }
        f.band(o.u, h, zs, o.rise, 0.05, 0.34, 0.1, M, 6); for (const x of [a - 0.56, b + 0.34]) f.box(x, x + 0.22, -0.1, 0, zs - 0.55, zs + 0.02, M); if (s === 1 || ii !== 6 || Math.abs(o.u - mid) < 11.6) for (const u of [a - 0.17, b + 0.17]) f.column(u, o.z0, zs - 0.05, tr);
      }
      // карниз із кронштейнами, аттик, щипці
      const wing = { 0: [6.95], 4: [7.05], 6: [48.6 - 41.65, 48.6 + 41.65] }[ii] ?? [], side = { 5: [24.05, 14.97, 33.22], 7: [23.97, 14.8, 33.05] }[ii], cuts = [...(mid ? [[mid - 5.3, mid + 5.3]] : []), ...wing.map(c => [c - 3.25, c + 3.25]), ...(side ? [[side[0] - 3.1, side[0] + 3.1]] : [])];
      const cornice = (x0, x1, dz, eL, eR, flash = true) => { if (x1 - x0 < 0.3) return; const e = (p, z0, z1, m) => f.box(x0 - (eL ? p : 0), x1 + (eR ? p : 0), -p, 0, z0 + dz, z1 + dz, m); e(0.06, 16.02, 16.25, M); const n = Math.max(1, Math.round((x1 - x0) / 0.48)); for (let t = 0; t < n; t++) { const c = x0 + (t + 0.5) * (x1 - x0) / n; f.box(c - 0.125, c + 0.125, -0.27, 0, 16.25 + dz, 16.7 + dz, tr, 'u'); } e(0.31, 16.7, 16.9, M); e(0.38, 16.9, 17.12, M); if (flash) e(0.42, 17.12, 17.3, ZINC); };
      const attic = (x0, x1, zt, saw) => { if (ii === 6) f.box(x0 + 0.3, x1 - 0.3, -0.06, 0, 17.72, 18.18, WHITE); f.box(x0, x1, -0.02, 0.42, 17.1, zt, M, 'd').box(x0 - 0.06, x1 + 0.06, -0.14, 0.48, zt, zt + 0.07, ZINC); f.poly([[x1, 0.42, 17.1], [x0, 0.42, 17.1], [x0, 0.42, zt], [x1, 0.42, zt]], [[0, 17], [x1 - x0, 17], [x1 - x0, zt], [0, zt]], M); if (ii === 6) return; const n = Math.round((x1 - x0) / 0.3); for (let t = 0; t < n; t++) { const c = x0 + (t + 0.5) * (x1 - x0) / n; f.box(c - 0.075, c + 0.075, -0.09, 0, saw ? 16.45 : 17.75, saw ? 16.85 : 18.05, M, 'u'); } if (saw) f.box(x0, x1, -0.12, 0, 16.85, 17.02, M); };
      const ends = (x0, x1) => [cL && x0 < 0.01, cR && x1 > w.L - 0.01];
      if (mid && (ii === 6 || g.m)) { const R0 = mid - 11.6, R1 = mid + 11.6; for (const [x, y] of free(R0, R1, cuts)) { cornice(x, y, 0.4, false, false, false); attic(x, y, 18.6, false); } for (const [x, y] of [[R0, R0 + 0.55], [R1 - 0.55, R1]]) f.box(x, y, -0.1, 0, 5.42, 16.42, M); if (ii === 6) for (const [x, y] of free(0, w.L, [...cuts, [R0, R1]])) cornice(x, y, 0, ...ends(x, y)); }
      else if (side) { for (const [x, y] of free(0, w.L, [...cuts, [side[1], side[2]]])) cornice(x, y, 0, ...ends(x, y)); for (const [x, y] of free(side[1], side[2], cuts)) attic(x, y, 17.97, true); }
      else for (const [x, y] of free(g.a, g.b, cuts)) cornice(x, y, 0, ...ends(x, y));
      doors(f, ops[0]);
    });
    gables(f, w, ii, hi);
    if (hi && w.out) for (const u of { 0: [0.3, 13.7], 2: [0.15, 5.7, 23, 46.2, 63.5, 69.05], 4: [0.3, 13.7], 5: [0.3, 14.97, 33.2, 47.7], 6: [0.3, 13.6, 37, 60.2, 83.6, 96.9], 7: [0.3, 14.8, 33.05, 47.7] }[ii] ?? []) { F.bar(f.P(u, -0.27, -0.7), f.P(u, -0.27, 16.3), 0.06, COL.zinc); F.bar(f.P(u, -0.27, 16.3), f.P(u, -0.5, 17.15), 0.06, COL.zinc); }     // водостоки
  });
  roof(F, hi); if (hi) entrance(F); else F.box(0, 0, -2, 11.6, 0.6, 3.8, COL.stone, [K.stone]);
  for (const y of D.yards) F.flat(y.map(([a, b]) => [-a, b]), 0.04, COL.yard, [K.stone]);
  return F.geometry();
}

/** Щипці: головний із великою аркою (південь і північ), чотири на крилах, два бічні */
function gables(f, w, ii, hi) {
  if (ii === 2 || ii === 6) {
    const c = w.L / 2, S = ii === 2, M = BR[1], [ap, sh] = S ? [22.85, 19.95] : [22.15, 19.25], [hs, sp, tp] = S ? [4.15, 15, 18.75] : [4.4, 14.7, 18.72]; f.seed = 77; f.gable(c, 5.3, sh, ap, M, WHITE, 0.62, S ? 0.95 : 0.45, hi);
    if (S) { const q = [[c - 5, EAVE], [c + 5, EAVE], [c + 5, 21.2], [c, 23.95], [c - 5, 21.2]]; f.prism(q, 1.2, 1.6, M); f.poly(q.map(([u, z]) => [2 * c - u, 1.6, z]), q, BR[0]); f.rake(c, 5.2, 21.3, 24.16, 0, 0.1, 1.05, 1.75, ZINC); }
    if (!hi) return; f.box(c - 5.3, c + 5.3, 0, 0.1, 16.9, 17.5, M, 'duab'); for (const s of [-1, 1]) { const x = c + s * 5.3 - (s < 0 ? 0 : 0.62); f.box(x, x + 0.62, -0.17, 0, 5.42, sh - 0.1, M); }
    f.band(c, hs, sp, tp - sp, -0.42, 0, 0.17, M, 26).band(c, hs, sp, tp - sp, -0.6, -0.42, 0.09, M, 26);
    for (const s of [-1, 1]) { const [x0, x1] = [c + s * hs, c + s * (hs - 0.42)].sort((a, b) => a - b), [y0, y1] = [c + s * (hs - 0.42), c + s * (hs - 0.6)].sort((a, b) => a - b); for (const [a, b] of [[5.95, 11], [11.7, sp]]) f.box(x0, x1, -0.17, 0, a, b, M).box(y0, y1, -0.09, 0, a, b, M); const [p, q] = [Math.min(x0, y0), Math.max(x1, y1)]; f.box(p - 0.08, q + 0.08, -0.26, 0, 5.4, 5.72, WHITE).box(p - 0.02, q + 0.02, -0.21, 0, 5.72, 5.95, WHITE); }
    const zm = S ? 17.25 : 17; if (S) { f.band(c, 1.3, zm, 1.3, -0.22, 0, 0.1, M, 18); for (const s of [-1, 1]) { const [a, b] = [c + s * 1.3, c + s * 1.08].sort((p, q) => p - q); f.box(a, b, -0.1, 0, 14.55, zm, M); } }
    // білі ліпні вставки обабіч медальйона: зовнішній край – по великій арці, низ увігнутий
    const R = (hs * hs + (tp - sp) ** 2) / (2 * (tp - sp)), zc = tp - R, ri = R - 0.66, zb = 15.95, xm = Math.sqrt(ri * ri - (zb - zc) ** 2), n = 9; for (const s of [-1, 1]) {
      for (let i = 0; i < n; i++) { const at = j => { const t = j / n, x = lerp(1.42, xm, t); return [c + s * x, zb + 0.16 * Math.sin(Math.PI * t), Math.max(zb, zc + Math.sqrt(Math.max(0, ri * ri - x * x)))]; }, [p, q] = [at(i), at(i + 1)].sort((a, b) => a[0] - b[0]), P = [[p[0], p[1]], [q[0], q[1]], [q[0], Math.max(q[2], q[1] + 0.004)], [p[0], Math.max(p[2], p[1] + 0.004)]]; f.prism(P, -0.07, 0, WHITE); }
      for (const [u, z] of [[1.7, 16.45], [1.72, 16.95], [1.74, 17.35], [2.02, 16.75], [2.04, 17.15], [2.35, 16.9], [2.36, 16.5], [2.64, 16.62], [2.7, 16.25], [2.05, 16.36]]) { f.disc(c + s * u, z, 0.15, -0.076, ['#a9a498', K.stone], 8); for (let k = 0; k < 3; k++) { const t = 2.0944 * k + 0.5, x = c + s * u + 0.08 * Math.cos(t), y = z + 0.08 * Math.sin(t); f.box(x - 0.05, x + 0.05, -0.115, -0.06, y - 0.05, y + 0.05, WHITE); } } }
    if (S) f.ring(c, zm, 0.62, 0.82, 0.1, M).ring(c, zm, 0.4, 0.48, 0.05, M); else { f.ring(c, zm, 0.52, 0.85, 0.13, WHITE).disc(c, zm, 0.53, -0.02, [COL.dark, K.paint]).box(c - 0.03, c + 0.03, -0.07, 0, zm - 0.52, zm + 0.52, WHITE).box(c - 0.52, c + 0.52, -0.07, 0, zm - 0.03, zm + 0.03, WHITE); }
    for (let q = 0; q < 4; q++) { const u = c - 3.8 + q * 2.53; f.box(u - 0.17, u + 0.17, -0.32, 0, 10.95, 11.18, WHITE).box(u - 0.12, u + 0.12, -0.27, 0, 10.55, 10.95, WHITE); } for (let q = 0; q < 3; q++) for (let v = 0; v < 5; v++) for (let z = 0; z < 2; z++) if ((v + z) % 2 === 0) { const u = c - 2.53 + q * 2.53 - 0.7 + v * 0.35; f.box(u - 0.13, u + 0.13, -0.07, 0, 10.5 + z * 0.26, 10.74 + z * 0.26, M); }
  }
  for (const c of { 0: [6.95], 4: [7.05], 6: [48.6 - 41.65, 48.6 + 41.65] }[ii] ?? []) { const M = BR[ii === 6 ? 1 : 0]; f.gable(c, 3.25, 18.2, 19.55, M, M, 0.55, 0.12, false); if (!hi) continue; f.box(c - 3.25, c + 3.25, -0.06, 0, 16.3, 16.55, M).ring(c, 15.95, 0.42, 0.64, 0.1, M).disc(c, 15.95, 0.43, -0.02, [COL.dark, K.paint]); for (let q = -3; q <= 3; q++) f.box(c + q * 0.42 - 0.09, c + q * 0.42 + 0.09, -0.08, 0, 17, 17.95 - 0.2 * Math.abs(q), M, 'd'); }
  const sc = { 5: 24.05, 7: 23.97 }[ii]; if (sc) { const M = BR[ii === 7 ? 0 : 1]; f.gable(sc, 3.1, 18.9, 21, M, M, 0.55, 0.12, hi); if (hi) f.ring(sc, 16.9, 0.55, 0.83, 0.11, M).disc(sc, 16.9, 0.56, -0.02, [COL.dark, K.paint]); }
}

/** Двері: коробка, дві стулки з фільонками, скло у верхній половині й фрамуга */
function doors(f, ops) {
  for (const o of ops) if (o.door) {
    const a = o.u - o.w / 2, b = o.u + o.w / 2, z0 = Math.max(o.z0, 0), z1 = o.z1 - o.rise, ztr = z0 + 2.45, D1 = [o.type === 'door_S' ? COL.door : '#8a5527', K.paint], w = 0.3, glass = (x0, x1, p, q) => f.F.quad([f.P(x0, w - 0.02, p), f.P(x1, w - 0.02, p), f.P(x1, w - 0.02, q), f.P(x0, w - 0.02, q)], [[0, 0, x1 - x0, q - p], [x1 - x0, 0, x1 - x0, q - p], [x1 - x0, q - p, x1 - x0, q - p], [0, q - p, x1 - x0, q - p]], D1[0], [K.window, 1, 1, 0], { seed: 40, g: [o.u, 0, 0.3, 0] });
    f.box(a, b, w, w + 0.1, z0, o.z1, D1, 'duab'); for (let q = 0; q < 2; q++) { const x0 = a + 0.09 + (o.w - 0.18) * q / 2 + 0.01, x1 = a + 0.09 + (o.w - 0.18) * (q + 1) / 2 - 0.01; f.box(x0, x1, w - 0.05, w, z0 + 0.12, z0 + 0.95, D1); if (o.type !== 'gate') { glass(x0 + 0.05, x1 - 0.05, z0 + 1.05, ztr - 0.12); } const h = q ? x0 + 0.07 : x1 - 0.07; f.F.bar(f.P(h, w - 0.09, z0 + 1), f.P(h, w - 0.09, z0 + 1.3), 0.02, COL.metal); }
    if (o.type !== 'gate') { const y0 = ztr + 0.09, W = o.w, h = o.z1 - y0; f.F.quad([f.P(a, w - 0.03, y0), f.P(b, w - 0.03, y0), f.P(b, w - 0.03, o.z1), f.P(a, w - 0.03, o.z1)], [[0, 0, W, h], [W, 0, W, h], [W, h, W, h], [0, h, W, h]], D1[0], [K.arch, Math.round(o.rise * 200), 0, 0], { seed: 41, g: [o.u, 0, 0.3, 0] }); }      // фрамуга під аркою
    f.box(a, b, w - 0.06, w, ztr, ztr + 0.09, D1, 'ab').box(a, b, 0, w, z0 - 0.05, z0 + 0.02, STONE, 'dab');
  }
}
/** Головний вхід: шість сходинок із парапетами, три дугові навіси */
function entrance(F) {
  const bx = (x0, y0, z0, x1, y1, z1, [c, k], skip = 'b') => F.box(-(x0 + x1) / 2, z0 + UP, (y0 + y1) / 2, x1 - x0, z1 - z0, y1 - y0, c, [k], { skip }); for (let k = 0; k < 6; k++) bx(-5.3, -2.2 - (5 - k) * 0.34, GR + 0.15 * k - (k ? 0 : 0.6), 5.3, -0.06, GR + 0.15 * (k + 1), STONE); for (const s of [-1, 1]) bx(Math.min(s * 5.3, s * 5.85), -3.9, GR - 0.6, Math.max(s * 5.3, s * 5.85), -0.06, 0.55, STONE);
  const f = new Face(F, WALLS.find(w => w.id === 'out2'), 60), C = [COL.canopy, K.paint]; for (const c of [32.02, 34.6, 37.18]) { const A = arc(c, 1.27, 4.1, 0.75, 12); for (let i = 0; i < 12; i++) { const [p, q] = [A[i], A[i + 1]]; f.poly([[p[0], -1.5, p[1]], [q[0], -1.5, q[1]], [q[0], -0.05, q[1]], [p[0], -0.05, p[1]]], [[0, 0], [0.3, 0], [0.3, 1.4], [0, 1.4]], C); f.poly([[p[0], -0.05, p[1] - 0.03], [q[0], -0.05, q[1] - 0.03], [q[0], -1.5, q[1] - 0.03], [p[0], -1.5, p[1] - 0.03]], [[0, 0], [0.3, 0], [0.3, 1.4], [0, 1.4]], C); for (const w of [-1.5, -0.12]) F.bar(f.P(p[0], w, p[1]), f.P(q[0], w, q[1]), 0.03, COL.metal); } for (const x of [c - 1.27, c + 1.27]) { F.bar(f.P(x, -1.5, 4.1), f.P(x, -0.08, 4.1), 0.028, COL.metal); F.bar(f.P(x, -1.4, 4.08), f.P(x, -0.08, 3.2), 0.022, COL.metal); } }
}

/** Перешкоди: крила навколо двох внутрішніх дворів, сходи входу */
export function solids() {
  const r = (x0, y0, x1, y1) => ({ x: -(x0 + x1) / 2, z: (y0 + y1) / 2, hw: (x1 - x0) / 2, hl: (y1 - y0) / 2, a: 0 }); return [r(-XS, YP, -XI, Y3), r(XI, YP, XS, Y3), r(-XI, 0, XI, Y1), r(-XI, Y2, XI, Y3), r(-XC, Y1, XC, Y2), r(-5.85, -3.9, 5.85, 0)];
}
