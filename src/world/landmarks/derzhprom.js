// Держпром за моделлю користувача: 52 об'єми, 6 мостів, кожне вікно – з data/derzhprom.js. Тут лише побудова: стіни з прорізами, дахи з парапетами, вхід, щогла.
// Кадр моделі M (x – праворуч від глядача на майдані, y – у глиб, z – угору) → місцевий кадр споруди: X = −x, Y = z, Z = y; початок – центр майдану Свободи, фасад дивиться в −Z.
import { Facade, K, inset, wall } from '../facade.js';
import D from './data/derzhprom.js';

export const INFO = { id: 'derzhprom', name: { uk: 'Держпром (Будинок Державної промисловості)', en: 'Derzhprom (State Industry Building)', de: 'Derschprom (Haus der staatlichen Industrie)' }, footprint: [294, 118], height: 108 };
const PLASTER = [0.5, 0.488, 0.46], ROOF = '#6e6d69', FRAME = '#3a3936', RED = '#b2221e', WHITE = '#ecece8', DEEP = -2.2;
const pairs = a => { const r = []; for (let i = 0; i < a.length; i += 2) r.push([a[i], a[i + 1]]); return r; };
const vols = [...D.vol, ...D.bridge].map(([name, z0, z1, levels, xy, rows, tall], i) => {
  const poly = pairs(xy), xs = poly.map(p => p[0]), ys = poly.map(p => p[1]); return { name, z0, z1, levels, fh: (z1 - z0) / levels, poly, rows, tall, seed: i + 1, bridge: name[0] === 'B', bb: [Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys)] };
});
export const inside = (x, y, q) => { let c = false; for (let i = 0, n = q.length; i < n; i++) { const [ax, ay] = q[i], [bx, by] = q[(i + 1) % n]; if ((ay > y) !== (by > y) && x < (bx - ax) * (y - ay) / (by - ay) + ax) c = !c; } return c; };
const taken = (x, y, z, me) => vols.some(v => v !== me && z > v.z0 && z < v.z1 && x > v.bb[0] && x < v.bb[2] && y > v.bb[1] && y < v.bb[3] && inside(x, y, v.poly));
const edge = (v, i) => { const a = v.poly[i], b = v.poly[(i + 1) % v.poly.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), t = [(b[0] - a[0]) / L, (b[1] - a[1]) / L]; return { a, b, L, t, n: [t[1], -t[0]] }; };
const W = D.win, GAP = W.pitch - W.w, grid = L => { const nb = Math.floor((L - 2.4 + GAP) / W.pitch); return { nb, s0: (L - (nb * W.pitch - GAP)) / 2 }; };
/** Ряди вікон стіни: [поверх від, до, маска] */
const rowsOf = (v, i) => { const r = []; for (let q = 0; q < v.rows.length; q += 4) if (v.rows[q] === i) r.push(v.rows.slice(q + 1, q + 4)); return r; };
/** Усі вікна моделі: { vol, edge, s, z, w, h, k } – для побудови й для звірки зі spec */
export function windows() {
  const out = []; for (const v of vols) for (let i = 0; i < v.poly.length; i++) { const { L } = edge(v, i), { nb, s0 } = grid(L), sill = v.bridge ? (v.fh - W.h) / 2 : W.sill, f0 = Math.round(v.z0 / v.fh);
    for (const [a, b, m] of rowsOf(v, i)) for (let f = a; f <= b; f++) for (let k = 0; k < nb; k++) if (m < 0 || m >> k & 1) out.push({ v, edge: i, s: s0 + k * W.pitch, z: v.z0 + f * v.fh + sill, w: W.w, h: W.h, i: k, fl: f + f0, k: [W.cols, 2, W.transom * 200] });
    for (const [e, s, z, w, h] of v.tall) if (e === i) out.push({ v, edge: i, s, z, w, h, i: 60, fl: 0, tall: true, k: [2, Math.round(h / 1.3), 0], sill: false }); }
  return out;
}
/** Головний вхід за доповненням v4: замість типових вікон – портал, хол, щілини пілонів (розміри – оцінки автора моделі) */
function entrance(list) {
  const LZ = 1.2, top = LZ + 3.4, door = (s, w, c = 2) => ({ s, z: LZ, w, h: 3.4, k: [c, 2, 140], sill: false, deep: 0.45 }), front = n => { const v = vols.find(q => q.name === n), r = []; v.poly.forEach((_, i) => { const e = edge(v, i); if (e.n[1] <= -0.95 && e.L > 2.5) r.push({ v, i, L: e.L, y: (e.a[1] + e.b[1]) / 2, x: (e.a[0] + e.b[0]) / 2 }); }); return r; };
  const drop = (v, i) => { for (let q = list.length - 1; q >= 0; q--) if (list[q].v === v && list[q].edge === i) list.splice(q, 1); }; let id = 80; const add = (f, h) => list.push({ v: f.v, edge: f.i, i: id++, fl: 0, ...h });
  { const [f] = front('C12'), ws = [1.9, 2.8, 1.9], g = (f.L - 6.6) / 4; drop(f.v, f.i); let s = g; for (const w of ws) { add(f, door(s, w)); add(f, { s, z: top + 0.5, w, h: 1.9, k: [w < 2.5 ? 2 : 3, 1, 0] }); s += w + g; } }
  { const [f] = front('C11'); add(f, door(0.1, 2.7)); } { const [f] = front('C16'); add(f, door(f.L - 2.8, 2.7)); }
  for (const f of front('C13')) if (f.y > 171) { drop(f.v, f.i); const s0 = (f.L - 7.7) / 2; for (let q = 0; q < 4; q++) { add(f, { s: s0 + q * 2, z: 10.1, w: 1.7, h: 3.3, k: [2, 2, 110] }); add(f, { s: s0 + q * 2, z: 15.5, w: 1.7, h: 8.6, k: [2, 6, 0] }); } } else { drop(f.v, f.i); add(f, { s: f.x < 0 ? 0.1 : f.L - 2.8, z: 6.3, w: 2.7, h: 16.7, k: [2, 7, 0], sill: false }); }
  for (const f of front('C14')) if (f.y < 170) { drop(f.v, f.i); add(f, door((f.L - 1.7) / 2, 1.7, 1)); add(f, { s: (f.L - 2.1) / 2, z: 5.1, w: 2.1, h: 22.6, k: [1, 9, 0], sill: false }); }
  return list;
}
const area = q => Math.abs(q.reduce((s, p, i) => { const b = q[(i + 1) % q.length]; return s + p[0] * b[1] - b[0] * p[1]; }, 0)) / 2, L2 = p => [-p[0], p[1]];

/** Дрібні надбудови дахів за v4: 2 × 2 × 2,5 м біля кінців найдовшої стіни 6–7-поверхових крил */
function roofRooms() {
  const out = []; for (const v of vols) {
    if (v.bridge || v.levels < 6 || v.levels > 7 || area(v.poly) < 150) continue; let i = 0, best = 0; v.poly.forEach((_, q) => { const { L } = edge(v, q); if (L > best) { best = L; i = q; } }); const { a, L, t, n } = edge(v, i);
    for (const s of [2.4, L - 2.4]) { const c = [a[0] + t[0] * s - n[0] * 2.2, a[1] + t[1] * s - n[1] * 2.2], q = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([p, r]) => [c[0] + p * t[0] - r * n[0], c[1] + p * t[1] - r * n[1]]); if (q.every(p => inside(...p, v.poly)) && !q.some(p => taken(...p, v.z1 + 0.5, v))) out.push({ c, a: Math.atan2(t[1], t[0]), z: v.z1 }); }
  } return out;
}

export function build(detail = 'hi') {
  const F = new Facade(), hi = detail === 'hi', all = hi ? entrance(windows()) : null, byWall = new Map(); if (hi) for (const w of all) { const k = w.v.name + ':' + w.edge; byWall.has(k) ? byWall.get(k).push(w) : byWall.set(k, [w]); }
  for (const v of vols) {
    const cap = area(v.poly) >= 40 && !v.bridge, lift = D.parapet.depth, roofY = cap ? v.z1 - lift : v.z1, low = v.z0 > 0 ? v.z0 : DEEP;
    for (let i = 0; i < v.poly.length; i++) {
      const e = edge(v, i), a = L2(e.a), b = L2(e.b); if (e.L < 0.05) continue;
      // стіни, цілком закриті сусідніми об'ємами, не будуємо: знизу до першого відкритого поверху
      let y0 = low; const hidden = z => [0.04, 0.25, 0.5, 0.75, 0.96].every(q => taken(e.a[0] + e.t[0] * e.L * q + e.n[0] * 0.3, e.a[1] + e.t[1] * e.L * q + e.n[1] * 0.3, z, v)); let f = 0; while (f < v.levels && hidden(v.z0 + (f + 0.5) * v.fh) && hidden(v.z0 + (f + 0.98) * v.fh)) f++; if (f === v.levels) continue; if (f) y0 = v.z0 + f * v.fh - 0.3;
      if (hi) { wall(F, a, b, y0, v.z1, (byWall.get(v.name + ':' + i) ?? []).filter(w => w.z > y0).map(w => ({ ...w, col: FRAME })), { col: PLASTER, seed: v.seed * 4 + (i & 3) }); continue; }
      const at = (s, z) => [a[0] + (b[0] - a[0]) * s / e.L, z, a[1] + (b[1] - a[1]) * s / e.L], N = [-(b[1] - a[1]) / e.L, 0, (b[0] - a[0]) / e.L], { nb, s0 } = grid(e.L), sill = v.bridge ? (v.fh - W.h) / 2 : W.sill, seed = v.seed * 4 + (i & 3), put = (z0, z1, k, g) => { if (z1 - z0 > 0.01) F.quad([at(0, z0), at(e.L, z0), at(e.L, z1), at(0, z1)], [[0, z0, v.z1 - z0, 0], [e.L, z0, v.z1 - z0, 0], [e.L, z1, v.z1 - z1, 0], [0, z1, v.z1 - z1, 0]], PLASTER, [k], { n: N, seed, g }); };
      let z = y0; for (const [p, q, m] of rowsOf(v, i)) { const zb = Math.max(y0, v.z0 + p * v.fh), zt = v.z0 + (q + 1) * v.fh; if (zt <= y0) continue; let k0 = 0, k1 = nb; if (m >= 0) { while (!(m >> k0 & 1)) k0++; k1 = 32 - Math.clz32(m); } put(z, zb, K.plaster); put(zb, zt, K.wall, [s0 + k0 * W.pitch, k1 - k0 + 0.5, v.fh, sill]); z = zt; } put(z, v.z1, K.plaster);
      for (const [q, s, zz, w, h] of v.tall) if (q === i && zz > y0) { const o = 0.03, P = (u, y) => { const r = at(u, y); return [r[0] + N[0] * o, y, r[2] + N[2] * o]; }; F.quad([P(s, zz), P(s + w, zz), P(s + w, zz + h), P(s, zz + h)], [[0, 0, w, h], [w, 0, w, h], [w, h, w, h], [0, h, w, h]], FRAME, [K.window, 2, Math.round(h / 1.3), 0], { n: N, seed, g: [60, 0, 0.1, 0] }); }
    }
    const P = v.poly.map(L2); if (cap && hi) { const q = inset(v.poly, D.parapet.inset).map(L2), n = P.length; for (let i = 0; i < n; i++) { const j = (i + 1) % n, y = v.z1, f = [[0, y, 0.2, 0], [1, y, 0.2, 0], [1, y, 0.2, 0], [0, y, 0.2, 0]]; F.quad([[P[i][0], y, P[i][1]], [P[j][0], y, P[j][1]], [q[j][0], y, q[j][1]], [q[i][0], y, q[i][1]]], f, '#a9adae', [K.paint], { n: [0, 1, 0] }); F.quad([[q[j][0], roofY, q[j][1]], [q[i][0], roofY, q[i][1]], [q[i][0], y, q[i][1]], [q[j][0], y, q[j][1]]], f, PLASTER, [K.stone]); } F.flat(q, roofY, ROOF, [K.roof]); } else F.flat(P, v.z1, ROOF, [K.roof]);
    if (v.bridge) F.flat(P, v.z0, PLASTER, [K.stone], false);
  }
  for (const r of roofRooms()) F.box(-r.c[0], r.z - 0.6, r.c[1], 2, 3.1, 2, PLASTER, [K.plaster], { a: r.a, top: ROOF, topK: [K.roof] });
  // щогла: цоколь, червоно-біла ґратка з майданчиком, антена
  const M = D.mast, [mx, my] = M.center, cx = -mx, r = M.shaft / 2, cap = M.cap.map(L2); for (let i = 0; i < 4; i++) wall(F, cap[i], cap[(i + 1) % 4], M.cap_z[0] - 0.7, M.cap_z[1], [], { col: PLASTER, seed: 250 }); F.flat(cap, M.cap_z[1], ROOF, [K.roof]);
  const C = [[-r, -r], [r, -r], [r, r], [-r, r]].map(([a, b]) => [cx + a, my + b]); M.segments.forEach(([za, zb], k) => {
    const col = k % 2 ? WHITE : RED; if (!hi) { for (const [x, z] of C) F.bar([x, za, z], [x, zb, z], 0.1, col); for (let i = 0; i < 4; i++) { const p = C[i], q = C[(i + 1) % 4]; F.bar([p[0], za, p[1]], [q[0], zb, q[1]], 0.06, col); } return; }
    for (const [x, z] of C) F.bar([x, za, z], [x, zb, z], 0.09, col); const n = 4, dz = (zb - za) / n; for (let j = 0; j <= n; j++) for (let i = 0; i < 4; i++) { const p = C[i], q = C[(i + 1) % 4], z = za + j * dz; F.bar([p[0], z, p[1]], [q[0], z, q[1]], 0.05, col); if (j < n) { F.bar([p[0], z, p[1]], [q[0], z + dz, q[1]], 0.04, col); F.bar([q[0], z, q[1]], [p[0], z + dz, p[1]], 0.04, col); } }
  });
  F.box(cx, 92, my, 5.5, 0.4, 5.5, WHITE, [K.paint], { skip: '' }); F.bar([cx, M.antenna[0], my], [cx, M.antenna[1], my], M.antenna[2] / 2, '#c9cccd');
  if (hi) { for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { F.bar([cx + a * 2.7, 92.4, my + b * 2.7], [cx + a * 2.7, 93.5, my + b * 2.7], 0.04, RED); F.bar([cx + a * 2.7, 93.5, my + b * 2.7], [cx - b * 2.7, 93.5, my + a * 2.7], 0.04, RED); }
    // сходи входу: один марш від пілона до пілона, 8 підступенків по 15 см
    const xa = -14.2, xb = 11.9; for (let k = 1; k <= 8; k++) { const y0 = 163.6 - 0.45 * (8 - k + 1); F.box((xa + xb) / 2, k > 1 ? 0.15 * (k - 1) : DEEP, (y0 + 169.4) / 2, xb - xa, k > 1 ? 0.15 : 0.15 - DEEP, 169.4 - y0, '#a7a59f', [K.stone]); }
  } else F.box(-1.15, DEEP, 166.4, 26.1, 1.2 - DEEP, 6, '#a7a59f', [K.stone]);
  return F.geometry();
}

/** Перешкоди: по прямокутнику на об'єм (місцеві координати), проїзди під мостами лишаються вільними */
export function solids() {
  const out = []; for (const v of vols) { if (v.bridge || v.z0 > 0) continue; let best = null; for (let i = 0; i < v.poly.length; i++) { const { t, L } = edge(v, i); if (L < 0.5) continue; const u = v.poly.map(p => p[0] * t[0] + p[1] * t[1]), w = v.poly.map(p => -p[0] * t[1] + p[1] * t[0]), a = [Math.min(...u), Math.max(...u), Math.min(...w), Math.max(...w)], S = (a[1] - a[0]) * (a[3] - a[2]); if (!best || S < best.S) best = { S, a, t }; }
    const { a, t } = best, u = (a[0] + a[1]) / 2, w = (a[2] + a[3]) / 2; out.push({ x: -(u * t[0] - w * t[1]), z: u * t[1] + w * t[0], hw: (a[1] - a[0]) / 2, hl: (a[3] - a[2]) / 2, a: Math.atan2(t[1], t[0]) }); } return out;
}
