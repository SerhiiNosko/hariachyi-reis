// Суцільнометалевий фургон: короткий ніс, похиле лобове скло, високий дах. Переріз – той самий, що в легковика (shellOf), тож ряди q ті самі.
import * as THREE from 'three';
import { stations, spread, cut, Skin, poly, smax, caster, clamp, lerp, smooth } from './shell.js';
import { Soup, GLASS } from './soup.js';
import { features } from './features.js';
import { shellOf, countRows } from './car.js';
import { style as S, projector, plate, seat, person, steering, archWell } from './parts.js';

export const VAN = {
  L: 6, zf: 1.02, zr: 4.66, R: 0.345, Ra: 0.415, yw: 0.362, track: 0.868, t0: 0.16, t1: 5.9, cowl: 1.06, head: 1.94, back: 9, deck: 9,
  H: [[0.16, 1.03], [0.35, 1.12], [0.7, 1.225], [1.06, 1.31, 1], [1.45, 1.79], [1.94, 2.33], [2.15, 2.46], [2.45, 2.55], [3.0, 2.592], [3.8, 2.6], [5.2, 2.595], [5.7, 2.575], [5.9, 2.555]],
  drop: [[0.16, 0.06], [0.7, 0.07], [1.06, 0.07], [1.5, 0.05], [1.94, 0.08], [2.45, 0.15], [3.0, 0.17], [5.9, 0.16]], belt: [[0.16, 0.95], [0.5, 1.06], [1.06, 1.24], [1.5, 1.3], [2.6, 1.34], [5.9, 1.34]],
  xb: [[0.16, 0.8], [0.5, 0.865], [1.06, 0.925], [1.6, 0.955], [2.6, 0.968], [5.6, 0.966], [5.9, 0.95]], xr: [[0.16, 0.7], [0.5, 0.77], [1.06, 0.83], [1.5, 0.81], [1.94, 0.78], [2.45, 0.78], [3.0, 0.79], [5.6, 0.79], [5.9, 0.78]],
  W: [[0.16, 0.9], [0.5, 0.955], [1.0, 0.99], [1.6, 0.995], [2.6, 1.0], [5.5, 1.0], [5.9, 0.978]], crease: [[0.16, 0.8], [0.5, 0.88], [1.06, 1.0], [1.6, 1.05], [2.6, 1.08], [5.9, 1.08]], sill: [[0.16, 0.24], [1.0, 0.235], [4.6, 0.26], [5.9, 0.33]],
  bow: [[0.16, 0.3], [0.6, 0.28], [1.06, 0.26], [1.94, 0.12], [2.5, 0.02], [3.0, 0], [5.9, 0]], bulge: 0.02,
  front: { y: 0.6, x: 0.62, n: 2.7, plan: x => 0.13 * Math.abs(x / 0.95) ** 2.4, lean: y => 0.34 * Math.max(0, y - 0.62) ** 1.4 + 0.8 * Math.max(0, 0.42 - y) ** 2 }, rear: { y: 1.3, x: 0.75, n: 5, plan: x => 0.03 * Math.abs(x / 0.95) ** 4, lean: y => 0.02 * Math.max(0, y - 1.2) + 0.5 * Math.max(0, 0.5 - y) ** 2 },
  dlo: [[1.37, 1.375, 0.04], [2.03, 2.07, 0.09], [2.6, 2.105, 0.08], [2.64, 1.41, 0.05]], doorF: [[1.485, 0.36, 0.04], [1.47, 0.62, 0.2], [1.27, 0.86, 0.12], [1.24, 1.24, 0.1], [2.0, 2.16, 0.1], [2.76, 2.2, 0.06], [2.76, 0.36, 0.05]], slide: [[2.76, 0.36, 0.05], [2.76, 2.2, 0.06], [4.02, 2.2, 0.1], [4.02, 0.9, 0.1], [3.98, 0.36, 0.05]],
  headlamp: [[0.53, 0.8, 0.02], [0.7, 0.76, 0.05], [1.05, 0.79, 0.02], [1.05, 1.12, 0.02], [0.8, 1.06, 0.1], [0.56, 0.93, 0.03]], grille: [[-0.5, 0.72, 0], [0.47, 0.72, 0.05], [0.49, 0.9, 0.04], [0.42, 0.955, 0.04], [-0.42, 0.955, 0]], intake: [[-0.58, 0.31, 0], [0.58, 0.31, 0.05], [0.54, 0.46, 0.05], [-0.54, 0.46, 0]], tail: [[0.845, 0.92, 0.02], [1.05, 0.92, 0], [1.05, 1.52, 0], [0.845, 1.52, 0.02]], plateF: 0.55, plateR: 0.86
};
export const vanWheels = [[VAN.zf, 1], [VAN.zr, 0]].flatMap(([z, front]) => [1, -1].map(m => ({ x: m * VAN.track, y: VAN.R, z: z - VAN.L / 2, m, front, r: VAN.R, type: 'car' })));

const LOD = {
  near: { nf: 7, step: 0.2, nr: 5, rows: [0, 0, 1, 1, 2, 2, 1, 1, 1, 1, 2, 2, 2, 2, 1, 2], tol: 0.0014, ang: 0.075 },
  hi: { nf: 6, step: 0.24, nr: 4, rows: [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 2, 1, 1, 1, 1, 1], tol: 0.009, ang: 0.3 },
  lo: { nf: 4, step: 0.35, nr: 2, rows: [0, 0, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1, 1], tol: 0.05, ang: 0.8 }
};

export function buildVan(kind, detail) {
  const c = VAN, near = detail === 'near', lo = detail === 'lo', lod = LOD[detail], s = new Soup(c.L), sh = shellOf(c, !near), f = sh.f;
  const { V, T } = sh.grid(stations(sh.S, lod.nf, spread([c.t0, c.zf - c.Ra, c.zf, near ? [c.cowl] : c.cowl, c.head, 2.45, 3, c.zr, c.t1], lod.step), lod.nr), countRows(lod.rows), lo), ray = caster(V.map(v => [...v]), T), K = new Skin(V, T);
  const { fine, take, rest, on, back, side, pane, window, bars, strip, lamps, dark } = features({ s, K, ray, f, L: c.L, near, glassFine: near ? 0.11 : 0 }), box = (v, zw) => Math.hypot(v[2] - zw, v[1] - c.yw), sill = v => f.sill(clamp(v[2], c.t0, c.t1)), arch = v => Math.min(box(v, c.zf), box(v, c.zr)) - c.Ra;
  // арки, днище
  for (const zw of [c.zf, c.zr]) { K.take(v => (v[6] > 9.5 ? 1 : Math.max(box(v, zw) - c.Ra, 0.62 - v[0])), null, { snap: lo ? 0.3 : 0.2, round: lo ? 0 : 2, chord: near ? 0.045 : 0.08 }); if (!lo) K.hole(v => v[0] > 0.65 && Math.abs(box(v, zw) - c.Ra) < 0.02, E => archWell(s, V, E, zw, c.yw, c.Ra, 0.6, near)); }
  if (lo) dark(0.7, 0.2, [[0.45, 0.6], [c.zf, c.yw + c.Ra + 0.06], [c.zr + 0.2, c.yw + c.Ra + 0.06], [c.L - 0.3, 0.6]]); else K.take(v => Math.max(v[6] - 2.4, v[1] - sill(v) - 0.035), rest(S('under')), { snap: 0 });
  // скло
  if (lo) { const d = poly(c.dlo, 0, 0); K.take(v => (v[6] < 9.4 || v[6] > 13.6 ? 1 : d(v[2], v[1])), rest(S('gloss')), { snap: 0.3 }); K.take(v => (v[6] < 11.5 ? 1 : Math.max(c.cowl - 0.04 - v[7], v[7] - c.head, v[0] - f.xr(v[7]) + 0.05)), rest(S('gloss')), { snap: 0.3 }); }
  else {
    const d = poly(c.dlo, 0.03, near ? 5 : 3); window(v => (v[6] < 9.3 || v[6] > 13.6 || v[2] < 1.2 ? 1 : d(v[2], v[1])), GLASS.tint, { rim: 0.016, split: [[v => v[2] - 1.66, 0.016]], wallDir: [-0.012, 0, 0] });
    K.take(v => (v[6] < 11 ? 1 : Math.max(c.cowl - 0.08 - v[7], v[7] - c.cowl - 0.014, v[0] - f.xr(c.cowl) + 0.01)), rest(S('plastic', { k: 0.7 }))); pane(c.cowl + 0.016, c.head - 0.01, 0.045, GLASS.tint, 0.12);
  }
  // передок
  const hl = poly(c.headlamp, 0.02, lo ? 0 : 5), lampT = v => smax(hl(v[0], v[1]), v[2] - 0.78, lo ? 0.001 : 0.04);
  if (lo) lamps(v => (v[2] > 1 ? 1 : lampT(v)), v => v[0] - 0.84, S('lens', { lamp: 1 }), S('amber', { lamp: 4 }));
  else {
    take(v => (v[2] > 1 ? 1 : lampT(v)), { fine, depth: 0.09, dir: [-0.25, 0, 0.97], wall: S('gloss'), floor: v => S('bowlDark', { k: 0.7 + 2 * smooth(0.75, 0.5, v[0]) }), cover: near ? GLASS.clear : null });
    projector(s, 0.72, 0.885, on(0.72, 0.885, 0.045), 0.062, 1.25, near); projector(s, 0.86, 0.95, on(0.86, 0.95, 0.045), 0.05, 1.25, near); strip(0.795, 0.812, 0.58, 0.9, S('lens', { lamp: 1 }), -0.024, -1); strip(0.985, 1.01, 0.8, 0.88, S('amber', { lamp: 4 }), -0.02, -1);
    bars(c.grille, 0.06, near ? 4 : 3, 0.02, S('plastic', { k: 1.5 }), { zMax: 0.6 }); bars(c.intake, 0.05, near ? 3 : 1, 0.014, S('plastic'), { zMax: 0.6 }); if (near) { const g = poly([[0.64, 0.34, 0.03], [0.83, 0.35, 0.03], [0.83, 0.46, 0.03], [0.64, 0.46, 0.03]]), fog = v => (v[2] > 0.7 ? 1 : g(v[0], v[1])); take(fog, { fine, depth: 0.03, wall: S('gloss'), floor: S('well') }); projector(s, 0.735, 0.4, on(0.735, 0.4, 0.008), 0.045, 0, near); }
  }
  // корма: дві стулки, ліхтарі на стійках, поріг-бампер
  const tl = poly(c.tail, 0.02, lo ? 0 : 5); const tailF = v => (v[2] < 5.5 ? 1 : Math.max(tl(v[0], v[1]), 5.81 - v[2])); if (lo) lamps(tailF, v => v[1] - 1.18, S('amber', { lamp: 4 }), S('red', { lamp: 2 })); else if (!near) K.take(tailF, rest(S('redCap')), { snap: 0.08 }); if (near) take(tailF, { fine, snap: 0.08, depth: 0.035, dir: [-0.7, 0, -0.7], wall: S('redDark'), floor: S('redDark', { k: 1.6 }), cover: near ? GLASS.red : null });
  if (!lo) { const o = near ? 0.016 : 0.004; strip(1.33, 1.5, 0.865, 0.925, S('red', { lamp: 2 }), o, 1, 2); strip(1.17, 1.3, 0.865, 0.925, S('amber', { lamp: 4 }), o, 1, 2); strip(1.07, 1.14, 0.865, 0.925, S('lens'), o, 1, 2); strip(0.94, 1.04, 0.865, 0.925, S('red', { lamp: 2 }), o, 1, 2); }
  // чорний низ: бампери, пороги, накладка на боці
  K.take(v => (v[6] > 8 ? 1 : Math.min(v[1] - sill(v) - 0.085, v[2] < 0.62 ? v[1] - 0.62 + 0.12 * Math.max(0, v[2] - 0.35) : 1, v[2] > 5.08 ? v[1] - 0.62 : 1)), rest(S('plastic')), { round: lo ? 0 : 1, chord: 0.06 });
  if (!lo) K.take(v => (v[6] > 8 || v[6] < 2.6 ? 1 : Math.max(Math.abs(v[1] - 0.735) - 0.05, 1.52 - v[2], v[2] - 4.16)), rest(S('plastic')), { snap: 0.1 });
  if (!lo) K.take(v => (v[6] > 11 ? 1 : arch(v) - 0.035), rest(S('plastic')), { round: 1, chord: 0.06 });
  if (!lo) { const w = poly([[0.1, 1.5, 0.05], [0.72, 1.5, 0.05], [0.7, 2.18, 0.05], [0.1, 2.18, 0.05]], 0, near ? 4 : 2); window(v => (v[2] < 5.6 ? 1 : w(v[0], v[1])), GLASS.dark, { rim: 0.022, wallDir: [0, 0, -0.01], ...(near ? {} : { fine: 0.3 }) }); }
  // зазори: двері кабіни, зсувні двері, капот, стулки, лючок
  if (!lo) {
    const DF = poly(c.doorF, 0.03, near ? 5 : 3), DS = poly(c.slide, 0.03, near ? 5 : 3), seam = fn => K.seam(fn, { snap: 0.2 }); seam(v => (v[6] < 2.6 || v[6] > 13.4 || v[2] < 1.1 ? 0.3 : DF(v[2], v[1]))); seam(v => (v[6] < 2.6 || v[6] > 13.4 ? 0.3 : DS(v[2], v[1])));
    seam(v => (v[6] < 9.5 || v[7] > 1.4 ? 0.3 : smax(Math.max(c.t0 + 0.05 - v[7], v[7] - c.cowl + 0.03), v[0] - 0.93 * f.xb(clamp(v[7], c.t0, c.cowl)), 0.04)));
    seam(v => (v[2] < 5.3 ? 0.3 : Math.max(5.93 - v[2], v[0] - 0.828, v[1] - 2.42, 0.64 - v[1]))); seam(v => (v[2] < 5.5 ? 0.3 : v[1] < 0.64 || v[1] > 2.42 ? 0.3 : Math.max(5.93 - v[2], 0.0025 - v[0])));
    if (near) { const q = poly([[4.1, 1.0, 0.03], [4.28, 1.0, 0.03], [4.28, 1.2, 0.03], [4.1, 1.2, 0.03]]); seam(v => (v[6] < 5 || v[6] > 10 ? 0.3 : q(v[2], v[1]))); }
  }
  const shade = v => { const [, y, z, , ny] = v, a = arch(v), beh = Math.exp(-(((z - c.zf - 0.65) / 0.35) ** 2)) + Math.exp(-(((z - c.zr - 0.65) / 0.35) ** 2)); return { col: [1, 1, 1], k: (0.5 + 0.5 * smooth(0.2, 0.6, y + ny * 0.25)) * (0.82 + 0.18 * smooth(0, 0.07, a + (y > 1 ? 1 : 0))), seam: lo ? 0.3 : K.gap(v), dust: clamp(smooth(1.0, 0.3, y) * (0.45 + 0.6 * beh) + (z > 5.8 ? 0.28 * smooth(1.6, 0.6, y) : 0) + 0.05, 0, 1) }; };
  K.finish(lod.tol, lod.ang, T => s.mesh('paint', V, T, shade), lo ? null : shade, near ? 0.05 : 0.14);

  // ── навісне ──
  const P = { col: [1, 1, 1], k: 0.95, seam: 0.3, dust: 0 };
  { // дзеркала: великий чорний корпус на двох ніжках
    const z = 1.4, y = 1.52, x = side(1.5, 1.4).p[0] + 0.17; if (lo) for (const d of [-1, 1]) s.quad('rest', [[x - d * 0.1, y - 0.18, z + d * 0.05], [x + d * 0.1, y - 0.18, z + d * 0.05], [x + d * 0.1, y + 0.18, z + d * 0.05], [x - d * 0.1, y + 0.18, z + d * 0.05]], S('plastic')); else { s.box('rest', S('plastic'), 0.2, 0.36, 0.11, x, y, z, { r: near ? 0.04 : 0 }); s.quad('rest', [[x - 0.085, y - 0.155, z + 0.058], [x + 0.085, y - 0.155, z + 0.058], [x + 0.085, y + 0.155, z + 0.058], [x - 0.085, y + 0.155, z + 0.058]], S('chrome', { k: 0.8 })); for (const h of [-0.1, 0.09]) s.box('rest', S('plastic'), 0.12, 0.028, 0.05, x - 0.12, y + h, z + 0.02); s.quad('rest', [[x + 0.101, y - 0.07, z - 0.02], [x + 0.03, y - 0.07, z - 0.0565], [x + 0.03, y - 0.05, z - 0.0565], [x + 0.101, y - 0.05, z - 0.02]], S('amber', { lamp: 4 })); }
  }
  if (lo) {
    const F = (x0, x1, y0, y1, m, lamp, dir) => { const at = (x, y) => [x, y, dir < 0 ? on(x, y, -0.03) : back(x, y, -0.02)], q = [at(x0, y0), at(x1, y0), at(x1, y1), at(x0, y1)]; s.quad('rest', dir < 0 ? [q[1], q[0], q[3], q[2]] : q, S(m, { lamp })); };
    F(0, 0.46, 0.72, 0.93, 'well', 0, -1); F(0.1, 0.72, 1.55, 2.2, 'gloss', 0, 1);
    plate(s, c.plateF, on(0, c.plateF, -0.02), -1, false); plate(s, c.plateR, back(0.4, c.plateR, -0.006), 1, false, { x: -0.4 }); return s;
  }
  for (const [z, y] of [[2.6, 1.13], [2.93, 1.13]]) { const x = side(z, y).p[0]; if (near) s.box('rest', S('gloss', { k: 1.6 }), 0.012, 0.07, 0.2, x, y - 0.012, z); s.box('rest', S('plastic'), 0.022, 0.03, 0.19, x + 0.02, y + 0.006, z, { r: near ? 0.009 : 0 }); }
  { const x = side(4.8, 1.2).p[0]; s.box('rest', S('well'), 0.014, 0.034, 1.62, x - 0.001, 1.2, 4.86); }   // рейка зсувних дверей
  plate(s, c.plateF, on(0, c.plateF, -0.004), -1, near, { n: near ? 4 : 2 }); plate(s, c.plateR, back(0.4, c.plateR, -0.004), 1, near, { x: -0.4, n: near ? 4 : 2 });
  { const zb = back(0.4, 1.7, 0);
    s.box('rest', S('plastic'), 0.035, 0.24, 0.03, 0.06, 1.18, zb + 0.012, { mirror: false, r: near ? 0.012 : 0 }); if (near) for (const y of [0.82, 1.5, 2.2]) s.box('rest', S('gloss', { k: 1.5 }), 0.07, 0.05, 0.02, 0.832, y, back(0.8, y, -0.004)); s.box('rest', S('red', { lamp: 2 }), 0.3, 0.025, 0.03, 0, 2.47, back(0, 2.47, 0.002), { mirror: false });
    s.box('rest', S('plastic'), 1.72, 0.05, 0.13, 0, 0.6, c.L - 0.08, { mirror: false, r: near ? 0.015 : 0 }); for (let i = 0; i < 2; i++) s.quad('rest', [[0.62, 0.44, back(0.62, 0.44, -0.006)], [0.78, 0.44, back(0.78, 0.44, -0.006)], [0.78, 0.48, back(0.78, 0.48, -0.006)], [0.62, 0.48, back(0.62, 0.48, -0.006)]], S('red')); }
  for (const z of [c.zf + 0.47, c.zr + 0.47]) s.box('rest', S('rubber'), 0.24, 0.3, 0.012, 0.86, 0.32, z);   // бризковики
  if (near) {
    for (const [x0, x1] of [[-0.62, 0.0], [0.0, 0.62]]) { const t = c.cowl + 0.03, Q = (x, u) => { const q = ray.y(Math.abs(x), t + u + f.bow(t) * (x / 0.9) ** 2); return [x, (q?.p[1] ?? f.H(t)) + 0.014, t + u + f.bow(t) * (x / 0.9) ** 2]; }; s.tube('rest', S('plastic'), [Q(x0, 0), Q(lerp(x0, x1, 0.5), 0.012), Q(x1, 0.03)], 0.008, { mirror: false, n: 6, seg: 4 }); s.tube('rest', S('plastic'), [Q(x0 + 0.03, -0.05), Q(lerp(x0, x1, 0.5), 0.01)], 0.009, { mirror: false, n: 3, seg: 4 }); }
    s.cyl('rest', S('galv'), 0.032, 0.5, 'z', -0.55, 0.27, c.L - 0.3, { mirror: false, seg: 10, open: true }); s.tube('rest', S('plastic'), [[0.3, 2.5, 2.25], [0.31, 2.72, 2.36]], 0.006, { mirror: false, n: 2, seg: 4 });
  }
  for (const z of [c.zf, c.zr]) { if (near) s.box('rest', S('iron'), 0.05, 0.14, 0.08, c.track, c.R + 0.02, z + 0.13); if (near) s.cyl('rest', S('under'), 0.04, c.track * 2, 'x', 0, c.R, z, { mirror: false, seg: 6 }); }
  // ── кабіна: панель, крісла, водій, глуха перегородка ──
  s.box('rest', S('dash'), 1.7, 0.3, 0.6, 0, 1.13, 1.55, { mirror: false, r: near ? 0.08 : 0 }); { const Y = [0.62, 1.1, 1.5, 1.9, 2.2, 2.4], X = y => side(2.9, y).p[0] - 0.05; for (let i = 0; i < Y.length - 1; i++) s.quad('rest', [[X(Y[i]), Y[i], 2.86], [0, Y[i], 2.86], [0, Y[i + 1], 2.86], [X(Y[i + 1]), Y[i + 1], 2.86]], S('dash')); } s.box('rest', S('under'), 1.8, 0.04, 1.9, 0, 0.62, 1.95, { mirror: false });
  for (const x of [-0.52, 0.2, 0.62]) seat(s, x, 2.36, 0.98, near && x !== 0.2, { w: x < 0 ? 0.52 : 0.44 }); person(s, -0.52, 1.04, 2.34, near, { wheel: [-0.52, 1.36, 1.96] }); steering(s, -0.52, 1.36, 1.95, near, 0.2, -0.75); return s;
}

/** Тінь: силует без вирізів */
export function vanShadow() {
  const c = VAN, sh = shellOf(c), s = new Soup(c.L), { V, T } = sh.grid(stations(sh.S, 3, spread([c.t0, c.zf, c.cowl, c.head, 2.45, 3, c.t1], 0.6), 2), [0, 2, 3, 5, 7, 10, 12, 13, 14, 16]); s.mesh('paint', V, T, { col: [1, 1, 1] }, { shift: v => [-0.03 * v[3], -0.02 * v[4], -0.03 * v[5]] });
  for (const w of vanWheels) s.cyl('paint', { col: [1, 1, 1] }, w.r, 0.2, 'x', w.x, w.y, w.z + c.L / 2, { mirror: false, seg: 12 }); return s.geometry('paint');
}
