// Центр Харкова: суцільний фронт будинків уздовж справжніх вулиць, бічні вулиці, мощені тротуари й площі, сад Шевченка за кованою огорожею.
// planCentre – чистий план (його перевіряють тести), buildCentre – геометрія. Де що стоїть, каже regions/kharkiv_blocks.js у метрах OSM; пікети s рахуємо тут, під час побудови,
// тому вісь за містом можна переробляти: будинки не зрушать. Стіни й вікна – той самий матеріал і ті самі клітини, що й у city.js, плити – у спільних сітках props: нових викликів майже немає.
import * as THREE from 'three';
import { K, WIN } from './facade.js';
import { clamp, hash2, lerp, smoothstep } from './noise.js';
import { osm } from './regions/kharkiv.js';
import { FENCES, FRONTS, LANES, PARKS, PLATES, SQUARES, STREETS, WEST } from './regions/kharkiv_blocks.js';
import { worldMat } from './shared.js';
import { T } from './surfaces.js';

export const MIN = 11;                                     // ближче до осі фасадів немає ніде, м
const EDGE = 8.55, KERB = 6.35, SLAB = 0.1, STEP = 8;      // край міського тротуару й бордюр – як у roads.strips; плити врівень із ним
const TURN = 52 * Math.PI / 180;                           // поворот центру на карті (kharkiv.js)

/** Чи перетинаються два повернуті прямокутники { x, z, h, w, d }; m – запас, від'ємний прощає дотик */
export function overlap(a, b, m = 0) {
  const dx = b.x - a.x, dz = b.z - a.z; if (dx * dx + dz * dz > ((Math.hypot(a.w, a.d) + Math.hypot(b.w, b.d)) / 2 + m) ** 2) return false;
  for (const [p, q] of [[a, b], [b, a]]) for (const e of [0, 1]) { const t = p.h + e * Math.PI / 2, nx = Math.cos(t), nz = -Math.sin(t), c = q.h - t, R = (e ? p.d : p.w) / 2 + Math.abs(Math.cos(c)) * q.w / 2 + Math.abs(Math.sin(c)) * q.d / 2; if (Math.abs(dx * nx + dz * nz) >= R + m) return false; }
  return true;
}
/** Точка будинку: u – уздовж фасаду, q – назовні від осі прямокутника (фасад на +d/2) */
export const spot = (r, u, q) => [r.x + Math.cos(r.h) * u + Math.sin(r.h) * q, r.z - Math.sin(r.h) * u + Math.cos(r.h) * q];

export function planCentre({ roads, land }) {
  const S = p => roads.nearestRing(...osm(p)).s, P = (s, lat) => { const o = roads.at(s, lat, {}); return [o.x, o.z]; }, span = q => { const s = S([q[0], q[1]]); return { s, len: roads.wrapD(S([q[2], q[3]]), s), side: q[4] }; }, R = (a, b, c = 0) => hash2(a, b, 1201 + c);
  const houses = [], bridges = [], yards = [], places = (roads.map.places ?? []).filter(p => p.at && !p.square && !p.campus && p.r > 0).map(p => { const dx = p.at[0] - p.face[0], dz = p.at[1] - p.face[1], l = Math.hypot(dx, dz), m = p.mid ?? 0; return { x: p.at[0] + dx / l * m, z: p.at[1] + dz / l * m, r: p.r + (p.w ?? 0) + 1 }; });
  // бічні вулиці: справжні – з даних, Римарська й Скрипника – гілки роз'їзду, які вже є в дорозі
  const streets = STREETS.map(q => { const a = osm([q[0], q[1]]), b = osm([q[2], q[3]]), len = Math.hypot(b[0] - a[0], b[1] - a[1]); return { a, len, tx: (b[0] - a[0]) / len, tz: (b[1] - a[1]) / len, half: q[4] / 2, road: q[5] / 2 }; });
  for (const f of roads.branches) { const a = f.world(0, 0), b = f.world(0, f.len); if (f.light && Math.hypot(a.x - osm([-1096, 46])[0], a.z - osm([-1096, 46])[1]) < 60) streets.push({ a: [a.x, a.z], len: f.len + 14, tx: (b.x - a.x) / f.len, tz: (b.z - a.z) / f.len, half: 11, road: 4.25, f }); }
  for (const t of streets) { const n = roads.nearestRing(...t.a); t.s = n.s; const e = { ...roads.nearestRing(t.a[0] + t.tx * 30, t.a[1] + t.tz * 30) }; t.side = Math.sign(e.lat); t.at = (b, u) => [t.a[0] + t.tx * b - t.tz * u, t.a[1] + t.tz * b + t.tx * u]; const m = t.at((t.len + 8) / 2, 0); t.rect = { x: m[0], z: m[1], h: Math.atan2(-t.tz, t.tx), w: t.len - 8, d: t.half * 2 - 2 }; }
  const parks = PARKS.map(q => ({ ...span(q), from: q[5], to: q[6], step: q[7] })), inPark = (x, z) => { const n = roads.nearestRing(x, z, 140); return !!n && parks.some(p => p.to - p.from > 25 && p.side === Math.sign(n.lat) && Math.abs(n.lat) > p.from - 4 && Math.abs(n.lat) < p.to + 3 && roads.wrapD(n.s, p.s) > -3 && roads.wrapD(n.s, p.s) < p.len + 3); };
  /** Чи вільне місце під прямокутник: дорога, гілки, двори, вода, споруди, інші будинки. mates – сусіди того самого фронту, з ними дотик дозволено */
  function free(r, min, mates = 0, street = null) {
    for (let i = 0; i < houses.length - mates; i++) if (overlap(r, houses[i], -0.12)) return false;
    for (const t of streets) if (t !== street && overlap(r, t.rect)) return false;
    const nu = Math.ceil(r.w / 4), nq = Math.ceil(r.d / 5);
    for (let i = 0; i <= nu; i++) for (let j = 0; j <= nq; j++) {
      const [x, z] = spot(r, (i / nu - 0.5) * r.w, (j / nq - 0.5) * r.d), n = roads.nearestRing(x, z, 60); if (n && n.dist < min) return false; if (roads.rivers.shore(x, z) < 6 || roads.plazaAt(x, z, 5) || roads.campusAt(x, z, 9) || (min < 40 && inPark(x, z))) return false;
      for (const p of places) if ((p.x - x) ** 2 + (p.z - z) ** 2 < p.r * p.r) return false; for (const p of roads.reserve) if ((p.x - x) ** 2 + (p.z - z) ** 2 < (p.r + 1) ** 2) return false;
      for (const f of roads.branches) { const { u, b } = roads.local(f, x, z); if (b > -6 && b < f.len + 8 && Math.abs(u) < 10.4) return false; if (f.yard && u > -80 && u < 40 && b > 76 && b < 176) return false; if (f.lot && roads.lotEdge(f, u, b) < 4) return false; }
    }
    return true;
  }
  const put = (r, o) => { const h = { ...r, ...o, id: houses.length }; houses.push(h); return h; };

  // ── за Лопанню – справжні контури: перший ряд ставимо раніше за все, бо він має точне місце, решту – після фронтів ──
  const west = row => WEST.forEach(([x, y, g, w, d, fl, front], i) => { if ((front ? 1 : 3) !== row) return; const [X, Z] = osm([x, y]), r = { x: X, z: Z, h: g * Math.PI / 180 - TURN, w, d }; if (free(r, MIN)) put(r, { row, real: true, fl: clamp(fl, 2, 4), style: R(i, 3) < 0.72 ? 1 : 0, tone: (R(i, 5) * 97) | 0, seed: 5000 + i, l: true, r: true }); });
  west(1);

  // ── перший ряд: ділимо фронт на будинки 18–45 м, кожні 2–3 – проїзд; уздовж кривої йдемо хордами ──
  let last = { fl: 0, tone: -1, style: -1 };
  FRONTS.forEach((q, n) => {
    const z = span(q), { side } = z, lat = q[5], [f0, f1, o] = [q[6], q[7], q[8]], big = o === 's';
    // край фронту – там, де справді вільно: бічна вулиця не завжди під прямим кутом
    const probe = d => { const a = roads.at(z.s + d, side * (lat + 6.8), {}); return free({ x: a.x, z: a.z, h: a.h - side * Math.PI / 2, w: 5, d: 15 }, MIN); }; let c0 = 0, c1 = z.len; while (c0 < 30 && !probe(c0 + 2.6)) c0 += 1; while (c1 > z.len - 30 && !probe(c1 - 2.6)) c1 -= 1; const s = z.s + c0, len = c1 - c0, at = d => P(s + d, side * lat);
    let L = 0; for (let d = 0, a = at(0); d < len; d += 2) { const b = at(Math.min(len, d + 2)); L += Math.hypot(b[0] - a[0], b[1] - a[1]); a = b; }
    const parts = []; for (let sum = 0, run = 0, k = 0; k < 60; k++) { const gap = run >= 2 + (R(n, k, 1) < 0.5 ? 1 : 0) && L - sum > 26 ? 4.4 + 1.4 * R(n, k, 2) : 0, w = (big ? 27 : 19) + (big ? 15 : 13) * R(n, k, 3); if (sum + gap + w > L - 17) { parts.push([gap, L - sum - gap]); break; } if (gap) run = 0; run++; parts.push([gap, w]); sum += gap + w; }
    // останній міг вийти задовгим – ділимо навпіл
    { const e = parts.at(-1); if (e[1] > 44) { const w = e[1] / 2; e[1] = w; parts.push([0, w]); } }
    let d = 0; const next = (from, w) => { const a = at(from); let e = from + w; for (let i = 0; i < 6; i++) { const b = at(e); e += w - Math.hypot(b[0] - a[0], b[1] - a[1]); } return e; }; let prev = null;
    parts.forEach(([gap, w], k) => {
      const g0 = d; if (gap) d = next(d, gap); const e = next(d, w), a = at(d), b = at(e), depth = 12.5 + 2.5 * R(n, k, 4), mid = roads.at(s + (d + e) / 2, 0, {}), h = mid.h - side * Math.PI / 2; d = e;
      const c = Math.atan2((b[1] - a[1]) * side, (a[0] - b[0]) * side), H = Math.abs(Math.atan2(Math.sin(c - h), Math.cos(c - h))) < 1 ? c : c + Math.PI, r = { h: H, w, d: depth, x: (a[0] + b[0]) / 2 - Math.sin(H) * depth / 2, z: (a[1] + b[1]) / 2 - Math.cos(H) * depth / 2 };
      // на випуклій дузі хорда підходить до осі ближче, ніж край: відсуваємо
      let near = 99; for (let i = 0; i <= 8; i++) { const p = spot(r, (i / 8 - 0.5) * w, depth / 2); near = Math.min(near, roads.nearestRing(...p).dist); } if (near < lat - 0.3) { const m = lat - 0.3 - near; r.x -= Math.sin(H) * m; r.z -= Math.cos(H) * m; }
      if (!free(r, Math.max(MIN, lat - 0.7), prev ? 1 : 0)) { prev = null; return; }
      let fl = f0 + Math.floor(R(n, k, 5) * (f1 - f0 + 1)), tone = (R(n, k, 6) * 97) | 0, style = o === 'b' ? (R(n, k, 7) < 0.6 ? 1 : 0) : big ? (R(n, k, 7) < 0.7 ? 3 : R(n, k, 7) < 0.85 ? 0 : 2) : [0, 0, 0, 1, 0, 3, 1, 2][(R(n, k, 7) * 8) | 0]; if (fl === last.fl) fl = fl === f1 ? Math.max(f0, fl - 1) : fl + 1; if (tone % 7 === last.tone % 7) tone += 3; if (style === last.style && style) style = 0;
      if (o === 'g' && k === parts.length - 1) { fl = 5; style = 0; }                    // стіна під «градусник» (16 м) має бути вища за нього
      const tower = (o === 't0' && !k) || (o === 't1' && k === parts.length - 1) ? 1 : 0;   // «початок» фронту – з боку меншого s: праворуч від осі це +u, ліворуч −u
      const m = put(r, { row: 1, front: n, fl, tone, style: tower ? 0 : style, seed: 100 * n + k, l: true, r: true, tower: tower && (k ? -side : side), bay: !tower && !big && style < 2 && R(n, k, 8) < 0.2 }); last = m;
      if (prev) { if (!gap) { side > 0 ? (prev.l = false, m.r = false) : (prev.r = false, m.l = false); } else { /* впритул – глухі стіни, інакше – проїзд */ const p = at(g0), t = at(next(g0, gap)), y = { x: (p[0] + t[0]) / 2, z: (p[1] + t[1]) / 2, h: H, w: gap, d: Math.min(prev.d, depth) }; yards.push(y); if (R(n, k, 9) < 0.55) bridges.push({ ...y, d: y.d - 1.2, x: y.x - Math.sin(H) * y.d / 2, z: y.z - Math.cos(H) * y.d / 2, of: prev }); } }
      prev = m;
    });
  });

  west(3);

  // ── бічні вулиці: по два-три будинки вглиб із кожного боку, у кінці – будинок упоперек, щоб не видно було поля ──
  streets.forEach((t, n) => {
    for (const e of [-1, 1]) { let b = 26, last = null; for (let k = 0; k < 18 && b < Math.min(t.len, 118) - 14; k++) { const w = 17 + 9 * R(n, k * 2 + (e + 1) / 2, 11), d = 12, h = Math.atan2(t.tz * e, -t.tx * e), p = t.at(b + w / 2, e * (t.half + d / 2)), r = { x: p[0], z: p[1], h, w, d }; if (!free(r, MIN + 2, last ? 1 : 0, t)) { b += 3; last = null; continue; } const fl = 3 + ((R(n, k * 2 + (e + 1) / 2, 12) * 3) | 0); last = put(r, { row: 2, fl: last?.fl === fl ? 7 - fl : fl, style: R(n, k, 13 + e) < 0.3 ? 1 : 0, tone: (R(n, k, 15 + e) * 97) | 0, seed: 3000 + n * 40 + k * 2 + (e + 1) / 2, l: true, r: true }); b += w + (R(n, k, 17 + e) < 0.3 ? 5 : 0); } }
    for (const [w, b] of [[22, 9], [10, 9], [10, 18], [2, 9], [2, 24], [2, 40]]) { const p = t.at(t.len + b, 0), r = { x: p[0], z: p[1], h: Math.atan2(-t.tx, -t.tz), w: t.half * 2 + w, d: 13 }; if (!free(r, 24, 0, t)) continue; put(r, { row: 2, fl: 4, style: 0, tone: (R(n, 5, 19) * 97) | 0, seed: 4100 + n, l: true, r: true }); break; }
  });

  // ── другий і третій ряди та задній край скверів: прості коробки, що закривають обрій (на low їх немає) ──
  const back = (s, len, side, lat, n) => { for (let d = 2, k = 0; d < len - 10; k++) { const w = 22 + 20 * R(n, k, 21), o = roads.at(s + d + w / 2, side * (lat + 6 * R(n, k, 22)), {}), r = { x: o.x, z: o.z, h: o.h - side * Math.PI / 2, w, d: 13 }; d += w + 3 + 9 * R(n, k, 23); if (free(r, 24)) put(r, { row: 3, fl: 3 + ((R(n, k, 24) * 3) | 0), style: R(n, k, 25) < 0.25 ? 1 : 0, tone: (R(n, k, 26) * 97) | 0, seed: 7000 + n * 40 + k, l: true, r: true }); } };
  FRONTS.forEach((q, n) => { const { s, len, side } = span(q); for (const e of [0, 1]) back(s - 6, len + 12, side, q[5] + 40 + e * 34, n * 2 + e); });
  parks.forEach((p, n) => { if (p.to - p.from > 60 && p.len > 90) back(p.s, p.len, p.side, p.to + 12, 80 + n); });

  // поруч (через проїзд чи за рогом) двох стін схожого кольору не буває
  const hue = h => h.style === 1 ? 10 + h.tone % 3 : GROUP[h.tone % 7]; houses.forEach((h, i) => { if (h.row === 3) return; const by = new Set(houses.filter((q, j) => j !== i && (j < i || q.real) && overlap(h, q, 9)).map(hue)); for (let k = 0; k < 7 && by.has(hue(h)); k++) h.tone++; });

  // ── дерева: рядами вздовж площ і щільно в садах ──
  const trees = []; parks.forEach((p, n) => { const rows = Math.max(1, Math.floor((p.to - p.from) / p.step) + 1); for (let i = 0; i < rows; i++) for (let d = 3, k = 0; d < p.len; d += p.step, k++) { const j = rows > 1 ? 0.7 : 0.12, s = p.s + d + (R(n * 40 + i, k, 31) - 0.5 + (i % 2) * 0.5) * p.step * j, lat = p.from + i * p.step + (R(n * 40 + i, k, 32) - 0.5) * p.step * j, [x, z] = P(s, p.side * Math.max(p.from, lat)); if (roads.nearestRing(x, z).dist < Math.min(p.from, lat) - 3 || roads.plazaAt(x, z, 1) || roads.rivers.shore(x, z) < 5) continue; if (streets.some(t => overlap({ x, z, h: 0, w: 1, d: 1 }, { ...t.rect, d: t.rect.d + 2 }))) continue; trees.push([x, z, [1, 1, 1, 2, 3][(R(n * 40 + i, k, 33) * 5) | 0], (rows > 1 ? 0.62 : 0.5) + 0.3 * R(n * 40 + i, k, 34), rows > 1]); } });
  const clear = trees.filter(([x, z], i) => !trees.some(([a, b], j) => j < i && (a - x) ** 2 + (b - z) ** 2 < 25) && !houses.some(h => overlap({ x, z, h: h.h, w: 3, d: 3 }, h)) && !places.some(p => (p.x - x) ** 2 + (p.z - z) ** 2 < (p.r - 2) ** 2) && !land.inView(x, z));
  const first = houses.filter(h => h.row === 1);
  return { houses, first, bridges, yards, streets, parks, trees: clear, span, P };
}

// ───────── геометрія ─────────
const TONE = ['#e2cfa4', '#dcd8ce', '#d9b9a0', '#c2cfbd', '#eadfbe', '#c48f79', '#aebfca'], GROUP = [0, 1, 2, 3, 0, 5, 4], BRICK = ['#a5705c', '#b08e70', '#8d6554'], TIN = ['#7e8a86', '#8a5a48', '#6f7f77', '#94938c', '#6b4a40'], STONE = '#a8a298', TRIM = '#ece7db', IRON = '#34373a', AWN = ['#8c3b32', '#3f6650', '#b58a3c', '#4a5f7d', '#7a6a5a'];
const paving = { tex: T.paving, rough: 0.92, scale: 2.2 }, tar = { tex: T.plaster, rough: 0.96, scale: 6 }, conc = { tex: T.concrete, rough: 0.95, scale: 3 };

/** Будинок: r – рядок плану, y0 – підлога першого поверху, lo – найнижча земля під стінами, ground(x, z) – рівень тротуару */
export function house(F, r, y0, lo, ground, keep) {
  const { h, w, d, fl, style, tone, row } = r, c = Math.cos(h), s = Math.sin(h), R = k => hash2(r.seed, k, 53), sd = Math.floor(R(1) * 250), T3 = (u, y, q) => [r.x + c * u + s * q, y0 + y, r.z - s * u + c * q], N = (u, q) => [c * u + s * q, 0, -s * u + c * q];
  const brick = style === 1, wide = style === 2, grand = style === 3, col = (brick ? BRICK : TONE)[tone % (brick ? 3 : 7)], g1 = grand ? 4.4 : 4.1, fh = wide ? 3.3 : grand ? 3.7 : 3.5, H = g1 + (fl - 1) * fh, trim = wide ? col : TRIM, W = w / 2, D = d / 2, tin = TIN[(tone >> 2) % 5];
  const up = wide ? [2.3, 2.95, 1.8, 0.95] : grand ? [1.5, 3.2, 2.15, 0.8] : [1.3, 2.65 + 0.55 * R(3), 2.05, 0.85], B = (u, y, q, bw, bh, bd, cl, k, o = {}) => { const p = T3(u, y, q); F.box(p[0], p[1], p[2], bw, bh, bd, cl, [k], { a: h, seed: sd, ...o }); };
  const band = (u0, q0, u1, q1, a, b, z0, k, cl, g) => { const L = Math.hypot(u1 - u0, q1 - q0); F.quad([T3(u0, a, q0), T3(u1, a, q1), T3(u1, b, q1), T3(u0, b, q0)], [[0, z0, 99, 0], [L, z0, 99, 0], [L, z0 + b - a, 99, 0], [0, z0 + b - a, 99, 0]], cl, k, { n: N(-(q1 - q0) / L, (u1 - u0) / L), seed: sd, g }); };
  const grid = (L, [ww, pt, hh, sill], f) => { const m = Math.max(0, Math.floor((L - 1.2) / pt)); return [[Math.round(ww * WIN), Math.round(pt * WIN), Math.round(hh * WIN)], [(L - m * pt + pt - ww) / 2, m + 0.5, f, 0], m, sill]; }, low = lo - y0 - 0.6, KW = brick ? K.brickwall : K.wall, KP = brick ? K.brick : K.plaster;
  /** Стіна з рядами вікон; відлік висоти – від підвіконня (sill у шейдері 0), інакше патьоки під вікнами йшли б рівною смугою. kind: 2 – вітрини, 1 – звичайна, 0 – глухий брандмауер; base вище першого поверху – еркер */
  const side = (u0, q0, u1, q1, kind, top = H, base = low, gr = up) => { const L = Math.hypot(u1 - u0, q1 - q0); if (!kind) { band(u0, q0, u1, q1, base, top, base, [KP], col); return; } const b = grid(L, gr, fh); if (base > g1) { band(u0, q0, u1, q1, g1, top, fh - b[3], [KW, ...b[0]], col, b[1]); return; } const a = grid(L, kind > 1 ? [2.2, 3.1, 2.7, 0.62] : [1.3, 3.2, 1.8, 1.2], g1); if (base < 0) band(u0, q0, u1, q1, base, 0, -1, [K.stone], STONE); band(u0, q0, u1, q1, 0, g1, -a[3], [K.wall, ...a[0]], kind > 1 && !wide ? '#b9b1a2' : col, a[1]); band(u0, q0, u1, q1, g1, top, fh - b[3], [KW, ...b[0]], col, b[1]); };
  const shop = row === 1 && !(r.real && fl < 3);
  side(-W, D, W, D, shop ? 2 : 1); side(W, D, W, -D, r.r ? 1 : 0); side(W, -D, -W, -D, row === 3 ? 0 : 1); side(-W, -D, -W, D, r.l ? 1 : 0);
  // дах: двосхилий уздовж вулиці, вальма – лише там, де немає сусіда; конструктивізм – плаский із парапетом
  if (wide) B(0, H, 0, w, 0.95, d, col, K.plaster, { top: '#8b8780', topK: [K.roof] });
  else {
    const e = row === 3 ? 0.4 : 0.6, eh = row === 3 ? 0.3 : grand ? 0.75 : 0.5; B(0, H, 0, w, eh, d + 2 * e, trim, K.stone, { skip: 't' }); const y = H + eh, ri = 2.3 + 1.1 * R(5), i = D + e, hl = r.l ? Math.min(W * 0.45, D) : 0, hr = r.r ? Math.min(W * 0.45, D) : 0, sl = Math.hypot(i, ri), P4 = L => [[0, 0, 99, 0], [L, 0, 99, 0], [L, sl, 99, 0], [0, sl, 99, 0]], A = T3(-W + hl, y + ri, 0), Z = T3(W - hr, y + ri, 0);
    F.quad([T3(-W, y, i), T3(W, y, i), Z, A], P4(w), tin, [K.seam], { seed: sd }); F.quad([T3(W, y, -i), T3(-W, y, -i), A, Z], P4(w), tin, [K.seam], { seed: sd }); F.quad([T3(W, y, i), T3(W, y, -i), Z, Z], P4(d), hr ? tin : col, [hr ? K.seam : KP], { seed: sd }); F.quad([T3(-W, y, -i), T3(-W, y, i), A, A], P4(d), hl ? tin : col, [hl ? K.seam : KP], { seed: sd });
    const nc = row === 2 ? 1 : w > 30 ? 3 : 2; if (row < 3) for (let k = 0; k < nc; k++) { const u = ((k + 0.5) / nc - 0.5) * w * 0.86 + 2 * (R(k + 10) - 0.5); B(u, y + 0.5, -D * 0.42, 0.7, ri + 0.6, 1.2, '#a5705a', K.brick); if (row === 1 && R(k + 14) > 0.45) B(u + 2.6, y + 0.45, D * 0.6, 1.4, 1.35, 2, trim, K.plaster, { top: tin, topK: [K.seam], skip: 'bn' }); }
    // сталінка: кам'яний парапет над карнизом
    if (grand && row === 1) for (const u of [-w * 0.36, 0, w * 0.36]) B(u, y - 0.02, i - 0.35, w * 0.2, 0.95, 0.4, trim, K.stone);
  }
  if (row === 3) return;
  B(0, g1 - 0.16, D, w, 0.3, 0.3, trim, K.stone, { skip: 'new' });
  if (row === 1 && !wide) { // тяги між поверхами, лопатки; у цегляних – світлі надвіконні смуги
    for (let f = 1; f < fl; f++) if (brick || (f === fl - 1 && fl > 3)) B(0, g1 + f * fh - (brick ? 0.42 : 0.1), D, w, 0.2, 0.14, trim, K.stone, { skip: 'nbew' });
    const m = grid(w, up, fh)[2], n = grand ? 4 : 3; if (!brick) for (let k = 0; k <= n; k++) { const j = Math.round(m * k / n), u = clamp(-W + (w - m * up[1]) / 2 + j * up[1], -W + 0.35, W - 0.35); B(u, g1 + 0.14, D, 0.62, H - g1 - 0.14, 0.24, trim, K.stone, { skip: 'btn' }); }
    if (R(7) < 0.3 && w > 22 && !r.tower) { const u = (R(8) - 0.5) * w * 0.3; B(u, H + 0.45, D + 0.2, 5.2, 1.9, 0.9, col, KP, { top: trim, topK: [K.stone] }); B(u, H + 2.35, D + 0.2, 3.2, 0.8, 0.9, col, KP, { top: trim, topK: [K.stone] }); } // аттик
  }
  const m = Math.floor((w - 1.2) / up[1]), cell = n => -W + (w - m * up[1]) / 2 + (n + 0.5) * up[1], bayU = r.bay ? cell(Math.round((R(9) < 0.5 ? 0.28 : 0.72) * (m - 1))) : 99, hid = u => keep !== null && Math.abs(u - keep) < 3.4;
  if (row === 1 || R(6) < 0.4) for (let k = 0; k < (row === 1 ? 6 : 2); k++) { if (R(k + 20) > 0.6 || m < 3) continue; const u = cell(Math.floor(R(k + 30) * m)), f = Math.floor(R(k + 40) * (fl - 1)), y = g1 + f * fh + 0.02; if (Math.abs(u - bayU) < 3 || (r.tower && u * r.tower > W - 5) || hid(u)) continue; const st = grand || R(k + 50) < 0.3; B(u, y, D + 0.48, 2.2, 0.16, 0.96, TRIM, K.stone, { skip: 'n' }); B(u, y + 0.16, D + 0.47, 2.2, 0.84, 0.94, st ? TRIM : '#4b5052', st ? K.stone : K.paint, { skip: 'btn' }); }
  if (r.bay) { const q = D + 0.95, t = H - 0.2; side(bayU - 1.7, q, bayU + 1.7, q, 1, t, 9, [1.6, 2.2, up[2], up[3]]); side(bayU + 1.7, q, bayU + 1.7, D, 0, t, g1 + 0.1); side(bayU - 1.7, D, bayU - 1.7, q, 0, t, g1 + 0.1); B(bayU, g1 - 0.25, D + 0.5, 3.6, 0.42, 1.1, trim, K.stone, { skip: 'n' }); B(bayU, t, D + 0.5, 3.7, 0.4, 1.2, trim, K.stone, { skip: 'nb', top: tin, topK: [K.seam] }); }
  // наріжна вежка: восьмигранник від другого поверху, вище карниза – під гострим дахом; низ майже плаский, щоб не накривав табличок з назвами вулиць
  if (r.tower) { const uc = r.tower * (W - 1.5), qc = D - 1.5, rr = 2.7, top = H + 2.9, p = k => { const a = (k + 0.5) * Math.PI / 4; return [uc + rr * Math.sin(a), qc + rr * Math.cos(a)]; }; for (let k = 0; k < 8; k++) { const a = p(k - 1), b = p(k), L = Math.hypot(b[0] - a[0], b[1] - a[1]), g = grid(L, [1.05, L - 1.25, 2.05, 0.85], fh); band(a[0], a[1], b[0], b[1], g1 - 0.1, H, fh - 0.1 - g[3], [KW, ...g[0]], col, g[1]); band(a[0], a[1], b[0], b[1], H, top, 0, [KP], col); F.quad([T3(b[0], g1 - 0.1, b[1]), T3(a[0], g1 - 0.1, a[1]), T3(uc, g1 - 0.35, qc), T3(uc, g1 - 0.35, qc)], [[0, 0, 99, 0], [1, 0, 99, 0], [1, 1, 99, 0], [0, 1, 99, 0]], trim, [K.stone], { seed: sd }); const O = q => [uc + (q[0] - uc) * 1.16, qc + (q[1] - qc) * 1.16], A = O(a), Z = O(b); F.quad([T3(A[0], top, A[1]), T3(Z[0], top, Z[1]), T3(uc, top + 5.2, qc), T3(uc, top + 5.2, qc)], [[0, 0, 99, 0], [L, 0, 99, 0], [L, 5.6, 99, 0], [0, 5.6, 99, 0]], tin, [K.seam], { seed: sd }); F.quad([T3(a[0], top, a[1]), T3(b[0], top, b[1]), T3(Z[0], top, Z[1]), T3(A[0], top, A[1])], [[0, 0, 99, 0], [1, 0, 99, 0], [1, 1, 99, 0], [0, 1, 99, 0]], trim, [K.stone], { seed: sd }); } B(uc, top + 5, qc, 0.09, 1.6, 0.09, IRON, K.paint); }
  // двері зі сходинками там, де тротуар нижче порога, і навіси над вітринами
  const door = (u, wd) => { const p = T3(u, 0, D + 0.7), g = y0 - ground(p[0], p[2]); B(u, 0, D + 0.05, wd, 2.75, 0.14, '#5b4634', K.paint, { skip: 'nb' }); if (g > 0.12) { B(u, -g - 0.1, D + 0.6, wd + 0.7, g + 0.1, 1.2, STONE, K.stone, { skip: 'nb' }); if (g > 0.35) B(u, -g - 0.1, D + 1.05, wd + 0.7, g / 2 + 0.1, 0.9, STONE, K.stone, { skip: 'nb' }); } };
  const pt = shop ? 3.1 : 3.2, gn = Math.floor((w - 1.2) / pt), us = [...new Set((w > 30 ? [0.19, 0.81, 0.5] : [0.19, 0.81]).map(k => Math.round(k * (gn - 1))))].map(n => (n + 0.5 - gn / 2) * pt);   // двері – на місці вікна, а не впоперек простінка
  for (const u of us) if (!hid(u)) { door(u, 1.7); B(u, 2.85, D + 0.55, 2.4, 0.13, 1.1, TRIM, K.stone, { skip: 'new' }); }
  if (shop) for (let k = 0, n = Math.floor((w - 1.2) / 3.1); k < n; k++) { const u = -W + (w - n * 3.1) / 2 + (k + 0.5) * 3.1; if (us.some(v => Math.abs(v - u) < 2.5) || R(k + 60) > 0.55 || hid(u)) continue; const cl = AWN[Math.floor(R(61 + (k >> 2)) * 5)], a = T3(u - 1.35, 3.5, D + 0.03), b = T3(u + 1.35, 3.5, D + 0.03), e = T3(u + 1.35, 2.95, D + 1.15), f = T3(u - 1.35, 2.95, D + 1.15), U = [[0, 0, 99, 0], [2.7, 0, 99, 0], [2.7, 1.2, 99, 0], [0, 1.2, 99, 0]]; F.quad([f, e, b, a], U, cl, [K.paint], { seed: sd }); F.quad([b, e, f, a], U, cl, [K.paint], { seed: sd }); const v = q => [q[0], q[1] - 0.22, q[2]]; F.quad([v(f), v(e), e, f], U, cl, [K.paint], { seed: sd }); }
}

/** Матеріал кованої огорожі: прути й горизонталі малює шейдер, прольоти – один меш на весь сад */
const ironMaterial = () => worldMat({ color: '#2b2e31', roughness: 0.6, metalness: 0.3, transparent: true, depthWrite: false, side: THREE.DoubleSide }, {
  vPars: 'varying vec2 vQ;', vBegin: 'vQ=uv;', fPars: 'varying vec2 vQ;', fSnow: 'sk=0.;',
  fColor: '{float ax=max(fwidth(vQ.x),1e-4),ay=max(fwidth(vQ.y),1e-4),x=abs(fract(vQ.x/.15)-.5)*.15,a=clamp((.011-x)/ax+.5,0.,1.)*min(1.,.022/ax*1.4);a=mix(a,.15,smoothstep(.05,.11,ax))*step(vQ.y,1.5+.1*step(.5,fract(vQ.x/.3)));for(int i=0;i<3;i++){float y=i==0?.1:i==1?1.12:1.4;a=max(a,clamp((.02-abs(vQ.y-y))/ay+.5,0.,1.)*min(1.,.04/ay));}diffuseColor.a*=a;}'
});

/** Поставити центр. taken і garden – спільні списки settlement.js: зайняті кола й дерева. Повертає план, plates – написи для labels.js і iron() – меш огорожі */
export function buildCentre(ctx, { taken, garden }) {
  const { roads, terrain, props, colliders, city, low } = ctx, plan = planCentre(ctx), { span } = plan, inf = { d: 0, y: 0 }, C2 = 2, wet = (x, z) => roads.rivers.shore(x, z) < 3;
  // тераса «Дзеркального струменя»: рівний майданчик, на який від тротуару піднімаються плити
  const spring = (roads.map.places ?? []).find(p => p.id === 'dzerkalnyi_strumin'), tr = spring && (() => { const [x, z] = spring.at, h = Math.atan2(x - spring.face[0], z - spring.face[1]), c = Math.cos(h), s = Math.sin(h), to = (u, v) => [x + c * u + s * v, z - s * u + c * v]; let y = -99; for (let u = -16; u <= 17; u += 3) for (let v = -14; v <= 41; v += 5) y = Math.max(y, terrain.gridHeight(...to(u, v)) + 0.15); const road = roads.nearestRing(x, z); return { x, z, c, s, to, y: Math.max(y, road.y + 0.15), v0: 13.2 - Math.abs(road.lat) }; })();
  const slab = (x, z) => { roads.influence(x, z, inf); const g = terrain.gridHeight(x, z); return Math.max(g + 0.12, lerp(inf.y + SLAB - 0.012, g + 0.14, smoothstep(8, 36, inf.d))); };
  /** Рівень плит: біля дороги – урівень із тротуаром, далі сходить на рельєф */
  const level = (x, z) => { const y = slab(x, z); if (!tr) return y; const dx = x - tr.x, dz = z - tr.z, u = tr.c * dx - tr.s * dz, v = tr.s * dx + tr.c * dz; return Math.abs(u) < 17.5 && v > tr.v0 && v < 42 ? lerp(y, tr.y, smoothstep(tr.v0, -13, v)) : y; };
  // ── плити: клітини по 2 м пам'ятають, де вони є, щоб колеса стояли на них, а трава крізь них не росла ──
  const paved = new Set(), inner = new Set(), nodes = new Map(), key = (i, j) => (i + 4096) * 8192 + j + 4096, node = (i, j) => { const k = key(i, j); let y = nodes.get(k); if (y === undefined) nodes.set(k, y = level(i * C2, j * C2)); return y; }, kind = roads.surfaceKind, high = terrain.heightAt;
  const dry = (x, z) => { const k = kind(x, z), n = roads.nearestRing(x, z, 14); return k === 'grass' || (k === 'shoulder' && !!n && n.dist > KERB && roads.walkAt(n.s, n.lat)); }, mark = (x, z) => { const i = Math.floor(x / C2), j = Math.floor(z / C2), k = key(i, j); if (paved.has(k)) return; paved.add(k); for (const [a, b] of [[0, 0], [1, 0], [0, 1], [1, 1]]) if (!dry((i + a) * C2, (j + b) * C2)) return; inner.add(k); }, on = (x, z) => { const k = key(Math.floor(x / C2), Math.floor(z / C2)); return inner.has(k) || (paved.has(k) && dry(x, z)); };   // inner – клітини цілком на плитах, у крайових питаємо точку
  const quad = (P, o, col, dy = 0) => { const V = P.map(([x, z]) => [x, level(x, z) + dy, z]), [a, b, , d] = V, up = (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]) > 0, q = props.at(a[0], a[2]); up ? q.quad(V[0], V[1], V[2], V[3], col, o) : q.quad(V[1], V[0], V[3], V[2], col, o); const n = Math.ceil(Math.hypot(b[0] - a[0], b[2] - a[2])), m = Math.ceil(Math.hypot(d[0] - a[0], d[2] - a[2])); for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const f = i / n, g = j / m, w = k => lerp(lerp(V[0][k], V[1][k], f), lerp(V[3][k], V[2][k], f), g); mark(w(0), w(2)); } };
  /** Вертикальний край плит (бордюр, підпірна стінка), лицем до точки to */
  const face = (a, b, down, to, col = '#a8a298') => { const p = [a[0], level(...a), a[1]], r = [b[0], level(...b), b[1]], lo = v => [v[0], v[1] - down, v[2]], out = (b[1] - a[1]) * (to[0] - a[0]) - (b[0] - a[0]) * (to[1] - a[1]) < 0, [u, v] = out ? [p, r] : [r, p]; props.at(a[0], a[1]).quad(lo(u), lo(v), v, u, col, conc); };
  const STONES = '#b3a99c', ASPH = '#5f6064', ref = roads.nearestRing(...osm([-1174, 367])).s, rel = s => roads.wrapD(s, ref), lanes = LANES.map(q => ({ ...span(q), a: q[5], b: q[6] })), walk = side => roads.strips.filter(q => q.kind === 'walk' && q.side === side);
  for (const side of [1, -1]) {
    const I = [...FRONTS.map(q => ({ ...span(q), lat: q[5] + 0.8 })), ...SQUARES.map(q => ({ ...span(q), lat: q[5] }))].filter(q => q.side === side).map(q => ({ a: rel(q.s), b: rel(q.s) + q.len, lat: q.lat })).sort((p, q) => p.a - q.a), B = [], W = walk(side), full = d => W.some(q => roads.stripW(q, ref + d) >= 1);
    for (const q of I) { const p = B.at(-1); if (p && q.a > p.b + 0.5 && q.a - p.b < 60) B.push({ a: p.b, b: q.a, lat: Math.max(Math.min(p.lat, 34), Math.min(q.lat, 34)) }); B.push(q); }
    const mouths = plan.streets.filter(t => t.f && t.side === side).map(t => ({ d: rel(t.s) }));
    for (const q of B) {
      const cut = new Set([q.a, q.b]); for (let d = Math.ceil(q.a / STEP) * STEP; d < q.b; d += STEP) cut.add(d); for (const t of mouths) for (const g of [-28.3, 28.3]) if (t.d + g > q.a && t.d + g < q.b) cut.add(t.d + g); const D = [...cut].sort((a, b) => a - b);
      for (let i = 0; i + 1 < D.length; i++) {
        const d0 = D[i], d1 = D[i + 1], mid = (d0 + d1) / 2; if (d1 - d0 < 0.05 || mouths.some(t => Math.abs(mid - t.d) < 28.3) || roads.bridgeAt(ref + d0 - 3) || roads.bridgeAt(ref + d1 + 3)) continue;
        const own = !(full(d0) && full(d1)) || mouths.some(t => Math.min(Math.abs(d0 - t.d), Math.abs(d1 - t.d)) < 33), L = [own ? KERB : EDGE - 0.05], ln = lanes.filter(t => t.side === side && roads.wrapD(ref + mid, t.s) > 0 && roads.wrapD(ref + mid, t.s) < t.len); for (const t of ln) L.push(t.a, t.b); L.push(q.lat); const at = (d, l) => plan.P(ref + d, side * l);
        for (let k = 0; k + 1 < L.length; k++) { const l0 = L[k], l1 = L[k + 1], n = Math.max(1, Math.ceil((l1 - l0) / 9)); if (l1 <= l0) continue; const isTar = ln.some(t => l1 <= t.b + 0.01 && (l0 >= t.a - 0.01 || Math.min(roads.wrapD(ref + mid, t.s), t.len - roads.wrapD(ref + mid, t.s)) < 7));
          for (let j = 0; j < n; j++) { const a = l0 + (l1 - l0) * j / n, b = l0 + (l1 - l0) * (j + 1) / n, P = [at(d0, a), at(d1, a), at(d1, b), at(d0, b)]; if (P.some(([x, z], i) => roads.nearestRing(x, z).dist < (i < 2 ? a : b) - 1.5 || wet(x, z) || roads.plazaAt(x, z, 1))) continue; quad(P, isTar ? tar : paving, isTar ? ASPH : STONES); } }
        if (own) face(at(d0, KERB), at(d1, KERB), 0.35, at(d0, 0), '#d2cfc7'); face(at(d0, q.lat), at(d1, q.lat), 1, at(d0, q.lat + 5));
      }
    }
  }
  // роги Римарської й Скрипника: віяло плит навколо закруглення, далі тротуари вздовж гілки
  for (const t of plan.streets) {
    const w = t.half + 0.7;
    if (t.f) for (const e of [-1, 1]) {
      const W = (u, b) => { const p = t.f.world(e * u, b); return [p.x, p.z]; }, FC = roads.fc, lat = 16.6, arc = Array.from({ length: 9 }, (_, i) => { const a = Math.PI / 2 * i / 8; return W(FC - 12.9 * Math.sin(a), FC - 12.9 * Math.cos(a)); }), rim = [W(28.4, KERB), ...arc, W(KERB, 28)]; rim[1] = W(FC, KERB); 
      const A = W(w, lat); for (let i = 1; i + 2 < rim.length; i++) quad([rim[i], rim[i + 1], A, A], paving, STONES); quad([W(28.4, KERB), W(FC, KERB), W(FC, lat), W(28.4, lat)], paving, STONES); quad([W(w, lat), W(FC, lat), W(FC, KERB), W(FC, KERB)], paving, STONES); quad([W(w, lat), W(w, FC), W(KERB, FC), W(KERB, FC)], paving, STONES);
      for (let i = 0; i + 2 < rim.length; i++) face(rim[i], rim[i + 1], 0.35, W(0, 0), '#d2cfc7');
      for (let b = FC; b < t.f.len; b += STEP) { const n = Math.min(t.f.len, b + STEP); quad([W(KERB, b), W(KERB, n), W(w, n), W(w, b)], paving, STONES); face(W(KERB, b), W(KERB, n), 0.35, W(0, b), '#d2cfc7'); face(W(w, b), W(w, n), 1, W(w + 5, b)); }
    }
    else { const n0 = roads.nearestRing(...t.at(20, 0)), front = FRONTS.map(q => ({ ...span(q), lat: q[5] + 0.8 })).filter(q => q.side === t.side && Math.min(Math.abs(roads.wrapD(q.s, n0.s)), Math.abs(roads.wrapD(q.s + q.len, n0.s))) < 45).map(q => Math.min(34, q.lat)); const b0 = Math.max(13.5, ...front) - 0.3, end = t.len + 2, reach = u => { let a = 5, b = 30; for (let i = 0; i < 12; i++) { const m = (a + b) / 2; roads.nearestRing(...t.at(m, u)).dist < EDGE - 0.05 ? a = m : b = m; } return a; };
      // асфальт лежить на 2,5 см вище плит: в усті вулиці під ним – смуга тротуару або площа
      for (let b = null, n; b === null || b < end; b = n) { const r = t.road, p = b === null ? [t.at(reach(-r), -r), t.at(reach(r), r)] : [t.at(b, -r), t.at(b, r)]; n = b === null ? 14.5 : Math.min(end, b + STEP); quad([p[0], p[1], t.at(n, r), t.at(n, -r)], tar, ASPH, 0.025); }
      for (let b = b0; b < end; b += STEP) { const n = Math.min(end, b + STEP); for (const [u0, u1] of [[-w, -t.road], [t.road, w]]) { const P = [t.at(b, u0), t.at(n, u0), t.at(n, u1), t.at(b, u1)]; if (!P.some(p => wet(...p) || roads.nearestRing(...p).dist < 9)) quad(P, paving, STONES, -0.012); } for (const u of [-w, w]) face(t.at(b, u), t.at(n, u), 1, t.at(b, u * 2)); } }
  }
  for (const y of plan.yards) quad([spot(y, -y.w / 2 - 0.4, 0), spot(y, y.w / 2 + 0.4, 0), spot(y, y.w / 2 + 0.4, -y.d - 9), spot(y, -y.w / 2 - 0.4, -y.d - 9)], paving, '#a39a8e');
  if (tr) { for (let u = -17; u < 17; u += 8.5) for (let v = tr.v0; v < 41; v += 6) quad([tr.to(u, v), tr.to(u + 8.5, v), tr.to(u + 8.5, Math.min(41, v + 6)), tr.to(u, Math.min(41, v + 6))], paving, '#bdb4a6'); for (let v = tr.v0; v < 41; v += 6) for (const u of [-17, 17]) face(tr.to(u, v), tr.to(u, Math.min(41, v + 6)), 2.2, tr.to(u * 2, v)); for (let u = -17; u < 17; u += 8.5) face(tr.to(u, 41), tr.to(u + 8.5, 41), 2.2, tr.to(u, 50)); }
  terrain.heightAt = (x, z) => { const y = high(x, z), i = Math.floor(x / C2), j = Math.floor(z / C2); if (!on(x, z)) return y; const f = x / C2 - i, g = z / C2 - j; return Math.max(y, lerp(lerp(node(i, j), node(i + 1, j), f), lerp(node(i, j + 1), node(i + 1, j + 1), f), g)); };
  roads.surfaceKind = (x, z) => { const k = kind(x, z); return k === 'grass' && on(x, z) ? 'yard' : k; };

  // ── будинки ──
  const wallAt = (roads.map.places ?? []).filter(p => p.wall), floor = new Map(), list = low ? plan.houses.filter(h => h.row < 3) : plan.houses;
  for (const r of list) {
    let y0 = -1e9, lo = 1e9; for (const u of [-0.5, -0.25, 0, 0.25, 0.5]) { const p = spot(r, u * r.w, r.d / 2 + 0.8), y = r.row < 3 ? level(...p) : terrain.gridHeight(...p); y0 = Math.max(y0, y); lo = Math.min(lo, y, terrain.gridHeight(...p)); for (const q of [0, -0.5]) lo = Math.min(lo, terrain.gridHeight(...spot(r, u * r.w, q * r.d))); } y0 += 0.12; floor.set(r, y0);
    let keep = null; if (r.row === 1) for (const p of wallAt) { const dx = p.at[0] - r.x, dz = p.at[1] - r.z, u = Math.cos(r.h) * dx - Math.sin(r.h) * dz, q = Math.sin(r.h) * dx + Math.cos(r.h) * dz; if (Math.abs(u) < r.w / 2 && q > 0 && q < r.d / 2 + 3) keep = u; }
    house(city.cell(r.x, r.z), r, y0, lo, level, keep); colliders.add(r.x, r.z, r.w / 2, r.d / 2, r.h, 'building'); for (let n = Math.max(1, Math.round(r.w / r.d)), k = 0; k < n; k++) { const [x, z] = spot(r, ((k + 0.5) / n - 0.5) * r.w, 0); taken.push({ x, z, r: Math.hypot(r.w / n, r.d) / 2 }); }
  }
  // арки: корпус над проїздом, на поверх нижчий від сусіда
  for (const b of plan.bridges) { const F = city.cell(b.x, b.z), y0 = floor.get(b.of), col = TONE[(b.of.tone + 2) % 7], H = 4.1 + Math.max(1, b.of.fl - 2) * 3.5, p = [b.x, b.z], c = Math.cos(b.h), s = Math.sin(b.h), T3 = (u, y, q) => [b.x + c * u + s * q, y0 + y, b.z - s * u + c * q], W = b.w / 2 + 0.25, D = b.d / 2; for (const e of [1, -1]) F.quad([T3(-W * e, 4.3, D * e), T3(W * e, 4.3, D * e), T3(W * e, H, D * e), T3(-W * e, H, D * e)], [[0, 2.75, 99, 0], [2 * W, 2.75, 99, 0], [2 * W, H - 1.55, 99, 0], [0, H - 1.55, 99, 0]], col, [K.wall, 83, 160, 131], { seed: 7, g: [(2 * W - 1.3) / 2, 1.5, 3.5, 0] }); F.quad([T3(-W, 4.3, -D), T3(W, 4.3, -D), T3(W, 4.3, D), T3(-W, 4.3, D)], [[0, 0, 99, 0], [1, 0, 99, 0], [1, 1, 99, 0], [0, 1, 99, 0]], TRIM, [K.plaster], { n: [0, -1, 0] }); F.box(p[0], y0 + H, p[1], 2 * W, 0.4, b.d + 0.7, TRIM, [K.stone], { a: b.h, skip: 'ew', top: '#7e8a86', topK: [K.seam] }); }
  // ── огорожа саду: цоколь, стовпчики, ковані прольоти ──
  const v = [], uv = [], ix = []; let run = 0;
  for (const q of FENCES) { const f = span(q), side = q[4], n = Math.round(f.len / 5); for (let i = 0; i < n; i++) { const a = plan.P(f.s + f.len * i / n, side * q[5]), b = plan.P(f.s + f.len * (i + 1) / n, side * q[5]), ya = level(...a), yb = level(...b), L = Math.hypot(b[0] - a[0], b[1] - a[1]), h = Math.atan2(-(b[1] - a[1]), b[0] - a[0]), B = props.at(a[0], a[1]); B.beam([a[0], (ya) + 0.16, a[1]], [b[0], yb + 0.16, b[1]], 0.36, 0.5, '#a9a398', conc); B.push(a[0], ya, a[1], h).box(0, -0.2, 0, 0.42, 2.25, 0.42, '#b8b1a4', conc).box(0, 2.05, 0, 0.54, 0.14, 0.54, '#cfc8ba', conc).pop(); const k = v.length / 3; v.push(a[0], ya + 0.38, a[1], b[0], yb + 0.38, b[1], b[0], yb + 2.03, b[1], a[0], ya + 2.03, a[1]); uv.push(run, 0, run + L, 0, run + L, 1.65, run, 1.65); ix.push(k, k + 1, k + 2, k, k + 2, k + 3); run += L; colliders.add((a[0] + b[0]) / 2, (a[1] + b[1]) / 2, L / 2, 0.25, h, 'barrier'); } }
  const iron = () => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, ironMaterial()); m.name = 'fence'; m.matrixAutoUpdate = false; m.receiveShadow = true; return m; };
  // ── дерева й місця, де далі нічого не ставити ──
  plan.trees.forEach(([x, z, sp, sc, wood], i) => { if (!low || !wood || i % 2) garden.push([x, z, sp, sc]); taken.push({ x, z, r: 4 }); });
  { const seen = new Set(); for (const k of paved) { const i = Math.floor(k / 8192) - 4096, j = k % 8192 - 4096, q = key(i >> 2, j >> 2); if (!seen.has(q)) { seen.add(q); taken.push({ x: ((i >> 2) * 4 + 2) * C2, z: ((j >> 2) * 4 + 2) * C2, r: 5 }); } } }

  // ── таблички з назвами вулиць на рогах (labels.js: один виклик на всі написи світу) ──
  const plates = []; for (const [x, y, text, wall] of PLATES) { const [X, Z] = osm([x, y]); let best = null, bd = 20; for (const r of plan.houses) if (r.row === 1) for (const e of [-1, 1]) { const p = spot(r, e * r.w / 2, wall === 'f' ? r.d / 2 : r.d / 2 - 2.5), d = Math.hypot(p[0] - X, p[1] - Z); if (d < bd) { bd = d; best = [r, e]; } } if (!best) continue;
    const [r, e] = best, w = 0.24 * text.length * 0.62 + 0.3, y0 = floor.get(r) + 3.62, f = wall === 'f', p = f ? spot(r, e * (r.w / 2 - w / 2 - 0.35), r.d / 2 + 0.03) : spot(r, e * (r.w / 2 + 0.03), r.d / 2 - w / 2 - 0.4), h = f ? r.h : r.h + e * Math.PI / 2, n = [Math.sin(h) * 0.035, Math.cos(h) * 0.035]; city.cell(...p).box(p[0], y0 - 0.19, p[1], w, 0.38, 0.05, '#24508c', [K.paint], { a: h, skip: 'nb' }); plates.push({ l: { text, x: 0, y: 0, z: 0, w: w - 0.2, h: 0.24, color: '#ffffff' }, x: p[0] + n[0], y: y0, z: p[1] + n[1], h: h + Math.PI }); }
  return { plan, floor, paved, plates, iron: v.length ? iron : null, level };
}
