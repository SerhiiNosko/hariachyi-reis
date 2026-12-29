// Граф доріг: кільце з трьох перегонів, під'їзди й двори сайтів. Чистий модуль: без THREE і DOM.
// Міста, сайти, перегони й села – таблиця в regions/*.js; тут немає нічого, прив'язаного до конкретного міста.
import { clamp, lerp, smoothstep } from './noise.js';
import { createRivers } from './river.js';
import { CT, FX, FY, ST, TRACK, createFields } from './fields.js';
import { layHoles } from './holes.js';
import { ROUND, createHubs, sideEnd } from './hubs.js';
import { createLanes, planLanes } from './lanes.js';
import EAST from './regions/east.js';

export const LANE = 3.75;                 // ширина смуги, м
export const LANE_C = LANE / 2;           // вісь смуги від осі дороги
export const ASPHALT = 4.25;              // півширина покриття (смуга + укріплена крайка)
export const SHOULDER = 6.25;             // край узбіччя
export const TOE = 10;                    // підошва насипу
export const DECK_HALF = 7.4;             // півширина мостового полотна з тротуарами
export const SPUR = 90;                   // від осі кільця до воріт двору
export const FILLET = 15;                 // радіус закруглення кромок на примиканні
export const YARD = { u0: -66, u1: 26, v0: SPUR, v1: SPUR + 72, skirt: 4 };   // двір у місцевих координатах сайта
/** Тераса університету за двором: сходи парку від low до top, далі рівно; axis – вісь споруди (u), front – її фасад (b), path – півширина доріжки, side – край асфальту */
export const CAMPUS = { u0: -88, u1: 40, b0: YARD.v1, b1: 254, low: 164.9, top: 181, front: 196, axis: -24, path: 4.6, side: 56, lift: 3.3 };
export const campusRise = b => CAMPUS.lift * clamp((b - CAMPUS.low) / (CAMPUS.top - CAMPUS.low), 0, 1);
const campusEdge = (u, b) => Math.max(CAMPUS.u0 - u, u - CAMPUS.u1, CAMPUS.b0 - b, b - CAMPUS.b1);
/** Асфальт і плити тераси; решта – газон */
export const campusPaved = (u, b) => { const x = Math.abs(u - CAMPUS.axis); return b < CAMPUS.top - 0.1 ? x < CAMPUS.path + 0.7 : x < CAMPUS.side && b < CAMPUS.b1 - 4; };
const FC = ASPHALT + FILLET;              // центр закруглення: 19.25

/** На скільки поверхня нижча за вісь дороги на відстані lat від осі */
export function drop(lat) {
  const a = Math.abs(lat);
  return a <= ASPHALT ? 0 : a <= SHOULDER ? (a - ASPHALT) * 0.04 : 0.08 + (a - SHOULDER) * (1.52 / (TOE - SHOULDER));
}

const tangent = (cx, cz, fx, fz) => { const l = Math.hypot(fx, fz); return [-180, -60, 60, 180].map(d => [cx + fx / l * d, cz + fz / l * d]); };
/** Контрольні точки B-сплайна: чотири на одній прямій біля кожного сайта (рівне примикання), далі – точки перегону */
const controlOf = map => map.sites.filter(d => d.at).flatMap(d => [...tangent(...d.at, ...d.dir), ...d.via]);
const mod = (a, n) => ((a % n) + n) % n;

function sampleRing(CONTROL) {
  const n = CONTROL.length, K = 96, raw = [];
  for (let i = 0; i < n; i++) for (let k = 0; k < K; k++) {
    const t = k / K, w = [(1 - t) ** 3 / 6, (3 * t ** 3 - 6 * t * t + 4) / 6, (-3 * t ** 3 + 3 * t * t + 3 * t + 1) / 6, t ** 3 / 6];
    let x = 0, z = 0;
    for (let j = 0; j < 4; j++) { const p = CONTROL[(i + j) % n]; x += w[j] * p[0]; z += w[j] * p[1]; }
    raw.push([x, z]);
  }
  const cum = [0];
  for (let i = 1; i <= raw.length; i++) { const a = raw[i - 1], b = raw[i % raw.length]; cum.push(cum[i - 1] + Math.hypot(b[0] - a[0], b[1] - a[1])); }
  const L = cum.at(-1), N = Math.round(L / 8) * 4, ds = L / N;         // N кратне 4 – зручно для сітки полотна
  const x = new Float64Array(N), z = new Float64Array(N);
  for (let i = 0, j = 0; i < N; i++) {
    const s = i * ds; while (cum[j + 1] < s) j++;
    const t = (s - cum[j]) / (cum[j + 1] - cum[j]), a = raw[j], b = raw[(j + 1) % raw.length];
    x[i] = lerp(a[0], b[0], t); z[i] = lerp(a[1], b[1], t);
  }
  const h = new Float64Array(N + 1), k = new Float64Array(N);
  for (let i = 0; i <= N; i++) {
    const a = mod(i - 1, N), b = (i + 1) % N, v = Math.atan2(-(x[b] - x[a]), -(z[b] - z[a]));
    h[i] = i ? h[i - 1] + mod(v - h[i - 1] + Math.PI, 2 * Math.PI) - Math.PI : v;    // без стрибків 2π
  }
  for (let i = 0; i < N; i++) k[i] = (h[i + 1] - h[i]) / ds;
  return { n: N, ds, L, x, z, h, k, y: new Float64Array(N) };
}

/** Поздовжній профіль: згладжений рельєф, закріплені рівні ділянки (примикання, мости), ухил ≤ maxGrade */
function profile(ring, base, pins, maxGrade = 0.046) {
  const { n, ds, x, z } = ring; let y = new Float64Array(n), t = new Float64Array(n);
  for (let i = 0; i < n; i++) y[i] = base(x[i], z[i]);
  const blur = r => { for (let p = 0; p < 3; p++) { let s = 0; for (let j = -r; j <= r; j++) s += y[mod(j, n)]; for (let i = 0; i < n; i++) { t[i] = s / (2 * r + 1); s += y[(i + r + 1) % n] - y[mod(i - r, n)]; } [y, t] = [t, y]; } };
  blur(Math.round(40 / ds));
  // конуси досяжності від закріплених ділянок, далі – півсума двох обвідних із нахилом ≤ g
  const g = maxGrade * ds, lo = new Float64Array(n).fill(-1e9), hi = new Float64Array(n).fill(1e9);
  // рівні сусідніх ділянок зводимо так, щоб між ними вистачало довжини на ухил: інакше на краю площадки лишилася б сходинка. Мости (y задано) не рухаються
  const T = pins.map(p => ({ ...p, s: mod(p.s, n * ds), v: p.y ?? y[mod(Math.round(p.s / ds), n)] })).sort((a, b) => a.s - b.s);
  for (let q = 0; q < 400; q++) { let moved = 0; for (let i = 0; i < T.length; i++) { const a = T[i], b = T[(i + 1) % T.length], gap = Math.max(0, mod(b.s - a.s, n * ds) - a.half - b.half), e = Math.abs(b.v - a.v) - 0.92 * maxGrade * gap; if (e < 1e-3 || a.y !== undefined && b.y !== undefined) continue; const k = a.y !== undefined ? 0 : b.y !== undefined ? 1 : 0.5, u = Math.sign(b.v - a.v) * e; a.v += u * k; b.v -= u * (1 - k); moved += e; } if (moved < 1e-3) break; }
  for (const p of T) { const c = Math.round(p.s / ds), R = Math.round(p.half / ds), v = p.v; for (let j = -R; j <= R; j++) { const i = mod(c + j, n); lo[i] = hi[i] = v; } }
  const sweep = (a, sign) => { for (let q = 0; q < 2 * n; q++) { const i = q % n, k = (i + 1) % n; a[k] = sign > 0 ? Math.min(a[k], a[i] + g) : Math.max(a[k], a[i] - g); } for (let q = 2 * n; q > 0; q--) { const i = q % n, k = mod(i - 1, n); a[k] = sign > 0 ? Math.min(a[k], a[i] + g) : Math.max(a[k], a[i] - g); } };
  sweep(lo, -1); sweep(hi, 1);
  for (let i = 0; i < n; i++) y[i] = Math.min(hi[i], Math.max(lo[i], y[i]));
  const up = Float64Array.from(y), dn = Float64Array.from(y); sweep(up, 1); sweep(dn, -1);
  for (let i = 0; i < n; i++) y[i] = (up[i] + dn[i]) / 2;
  blur(Math.round(13 / ds)); ring.y.set(y);
}

/** Ламана з довжиною вздовж: будується з відрізків і дуг, крок ≤ 1,5 м */
class Poly {
  constructor(x, z) { this.p = [x, z]; this.c = [0]; }
  to(x, z) {
    const p = this.p, n = p.length, x0 = p[n - 2], z0 = p[n - 1], d = Math.hypot(x - x0, z - z0), m = Math.max(1, Math.ceil(d / 1.5));
    for (let i = 1; i <= m; i++) { p.push(lerp(x0, x, i / m), lerp(z0, z, i / m)); this.c.push(this.c.at(-1) + d / m); }
    return this;
  }
  arc(cx, cz, a0, a1, R) { const m = Math.ceil(Math.abs(a1 - a0) * R / 1.2); for (let i = 1; i <= m; i++) { const a = lerp(a0, a1, i / m); this.to(cx + Math.cos(a) * R, cz + Math.sin(a) * R); } return this; }
  get length() { return this.c.at(-1); }
  nearest(x, z) {
    let bd = 1e18, bt = 0; const { p, c } = this;
    for (let i = 0; i + 1 < c.length; i++) {
      const ax = p[2 * i], az = p[2 * i + 1], dx = p[2 * i + 2] - ax, dz = p[2 * i + 3] - az, t = clamp(((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1), 0, 1);
      const d = (ax + dx * t - x) ** 2 + (az + dz * t - z) ** 2; if (d < bd) { bd = d; bt = lerp(c[i], c[i + 1], t); }
    }
    return { t: bt, d: Math.sqrt(bd) };
  }
  at(t) { const { p, c } = this; t = clamp(t, 0, this.length); let i = 0; while (i + 2 < c.length && c[i + 1] < t) i++; const f = (t - c[i]) / (c[i + 1] - c[i] || 1); return [lerp(p[2 * i], p[2 * i + 2], f), lerp(p[2 * i + 1], p[2 * i + 3], f)]; }
  /** Точки між t0 і t1 разом із кінцями */
  slice(t0, t1) { const out = [this.at(t0)]; for (let i = 0; i < this.c.length; i++) if (this.c[i] > t0 + 1e-6 && this.c[i] < t1 - 1e-6) out.push([this.p[2 * i], this.p[2 * i + 1]]); out.push(this.at(t1)); return out; }
}

// Рух двором – проти годинникової: ворота → праворуч угору → ліворуч уздовж фасаду (док) → назад до воріт.
// Місцеві координати сайта: u – праворуч за в'їздом, b – углиб від осі кільця.
const H = Math.PI / 2, B = SPUR;
const YARD_PATH = (() => {
  const p = new Poly(LANE_C, FC).to(LANE_C, B + 31).arc(LANE_C - 13, B + 31, 0, H, 13).to(-37, B + 44).arc(-37, B + 31, H, 2 * H, 13).to(-50, B + 29).arc(-37, B + 29, 2 * H, 3 * H, 13);
  p.tLoopEnd = p.length;
  p.to(-13.875, B + 16).arc(-13.875, B + 4, H, 0, 12).to(-LANE_C, B).to(-LANE_C, FC);
  p.tDock = p.nearest(-24, B + 44).t; p.tSpawn = p.nearest(LANE_C, B + 24).t; p.tJoin = p.nearest(LANE_C, B + 29).t;
  return p;
})();
const LOOP_LINK = new Poly(-37, B + 16).to(LANE_C - 13, B + 16).arc(LANE_C - 13, B + 29, -H, 0, 13);        // ще одне коло двором
const TURN = {                                            // з'єднання смуг на примиканні для сайта праворуч (F – за зростанням s, B – назустріч); ліворуч – навпаки
  outF: new Poly(-LANE_C, FC).arc(-FC, FC, 0, -H, FC - LANE_C), outB: new Poly(-LANE_C, FC).arc(FC, FC, Math.PI, 3 * H, FC + LANE_C),
  inF: new Poly(FC, LANE_C).arc(FC, FC, -H, -2 * H, FC - LANE_C), inB: new Poly(-FC, -LANE_C).arc(-FC, FC, -H, 0, FC + LANE_C)
};

export function createRoads(base = () => 0, map = EAST, rivers = createRivers(map)) {
  const { deck: DECK, streams: STREAMS, mainShore, shore, streamAt } = rivers;
  const ring = sampleRing(controlOf(map)), { n, ds, L } = ring;

  const wrapD = (a, b) => { const d = mod(a - b, L); return d > L / 2 ? d - L : d; };    // a − b по кільцю, −L/2…L/2
  // ── швидкий пошук найближчої точки кільця ──
  const CELL = 50, G0 = -map.half, GN = Math.ceil(2 * map.half / CELL), head = new Int32Array(GN * GN).fill(-1), next = new Int32Array(n).fill(-1), STEP = 4;
  for (let i = 0; i < n; i += STEP) { const c = ((ring.z[i] - G0) / CELL | 0) * GN + ((ring.x[i] - G0) / CELL | 0); next[i] = head[c]; head[c] = i; }
  // ── 2 + 2 смуги: полотно розсунуто від осі на edgeOf(s) м у кожен бік ──
  // Уся решта світу рахує відступи так, наче дорога скрізь 1 + 1: at(s, lat) ставить річ на edgeOf(s) далі, а nearestRing на стільки ж зменшує dist і lat (усе між половинами – 0).
  // Справжні відступи від осі: hit.off, axisAt, network (at, project, lane) і nearestRoad.
  let spans = [], lane = createLanes(spans, L); const LN = {}, edgeOf = s => (spans.length ? lane(s, 1, LN).edge : 0);
  const hit = { s: 0, lat: 0, dist: 0, off: 0, x: 0, z: 0, h: 0, y: 0 };
  function nearestRing(x, z, maxD = 1e9) {
    const gx = clamp(Math.floor((x - G0) / CELL), 0, GN - 1), gz = clamp(Math.floor((z - G0) / CELL), 0, GN - 1);
    let bd = maxD < 1e8 ? (maxD + 8) ** 2 : 1e18, bi = -1;
    for (let r = 0; r < GN; r++) {
      if (r > 1 && ((r - 1) * CELL) ** 2 > bd) break;
      const i0 = Math.max(0, gx - r), i1 = Math.min(GN - 1, gx + r);
      for (let j = Math.max(0, gz - r); j <= Math.min(GN - 1, gz + r); j++) {
        const edge = j === gz - r || j === gz + r;
        for (let i = i0; i <= i1; i++) {
          if (!edge && i !== gx - r && i !== gx + r) continue;
          for (let k = head[j * GN + i]; k >= 0; k = next[k]) { const d = (ring.x[k] - x) ** 2 + (ring.z[k] - z) ** 2; if (d < bd) { bd = d; bi = k; } }
        }
      }
    }
    if (bi < 0) return null;
    let best = 1e18, bs = 0, bx = 0, bz = 0;
    for (let q = -STEP; q < STEP; q++) {
      const a = mod(bi + q, n), b = (a + 1) % n, dx = ring.x[b] - ring.x[a], dz = ring.z[b] - ring.z[a];
      const t = clamp(((x - ring.x[a]) * dx + (z - ring.z[a]) * dz) / (dx * dx + dz * dz), 0, 1), px = ring.x[a] + dx * t, pz = ring.z[a] + dz * t, d = (px - x) ** 2 + (pz - z) ** 2;
      if (d < best) { best = d; bs = a + t; bx = px; bz = pz; }
    }
    const i = Math.floor(bs) % n, t = bs - Math.floor(bs), h = lerp(ring.h[i], ring.h[i + 1], t);
    hit.s = bs * ds; hit.x = bx; hit.z = bz; hit.h = h; hit.dist = Math.sqrt(best); hit.y = lerp(ring.y[i], ring.y[(i + 1) % n], t);
    const sg = Math.sign((x - bx) * Math.cos(h) - (z - bz) * Math.sin(h)); hit.off = sg * hit.dist; if (spans.length) hit.dist = Math.max(0, hit.dist - edgeOf(hit.s)); hit.lat = sg * hit.dist;
    return hit;
  }

  // ── сайти й другорядні дороги: усі – «гілки», що примикають до кільця під прямим кутом ──
  // Місцеві координати гілки: u – праворуч за рухом від кільця, b – відстань від осі кільця.
  const frame = (s, side) => {
    const c = at(s, 0, {}), hs = c.h - H * side, V = [-Math.sin(hs), -Math.cos(hs)], U = [Math.cos(hs), -Math.sin(hs)], o = { x: c.x, z: c.z };
    return { s, side, heading: hs, o, U, V, y: 0, world: (u, b) => ({ x: o.x + U[0] * u + V[0] * b, z: o.z + U[1] * u + V[1] * b }) };
  };
  const sites = map.sites.map((d, idx) => {
    const f = frame(nearestRing(...(d.at ?? d.near)).s, d.side ?? 1), W = f.world, hs = f.heading, campus = d.kind === 'university';
    return Object.assign(f, { id: d.id, city: d.city, name: d.name, kind: d.kind, op: d.op, idx, leg: d.road, len: SPUR, yard: true, campus, main: !!d.at,
      spawn: { ...W(LANE_C, B + 24), heading: hs }, dock: { ...W(-24, B + 44), heading: hs + H, w: 4.5, l: 20 }, door: { ...(campus ? W(CAMPUS.axis, CAMPUS.front - 5.2) : W(-24, B + 53.5)), heading: hs } });
  });
  // ── міська площа: рівне мощення обабіч дороги. Місцеві координати: mx – уздовж фасаду (праворуч від глядача), my – у глиб споруди ──
  const plazas = (map.places ?? []).filter(p => p.square).map(p => { const dx = p.at[0] - p.face[0], dz = p.at[1] - p.face[1], l = Math.hypot(dx, dz), vx = dx / l, vz = dz / l, r = nearestRing(...p.at); return { id: p.id, x: p.at[0], z: p.at[1], ux: -vz, uz: vx, vx, vz, s: r.s, y: 0, ...p.square, hw: p.square.half, world(u, v) { return { x: this.x + this.ux * u + this.vx * v, z: this.z + this.uz * u + this.vz * v }; } }; });
  const pm = { u: 0, v: 0 }, plazaLocal = (p, x, z) => { const dx = x - p.x, dz = z - p.z; pm.u = dx * p.ux + dz * p.uz; pm.v = dx * p.vx + dz * p.vz; return pm; };
  /** Відстань до краю площі: < 0 – на мощенні. Площа = коло сквера ∪ прямокутник перед спорудою й під нею */
  const plazaEdge = (p, x, z) => { const { u, v } = plazaLocal(p, x, z); return Math.min(Math.max(Math.abs(u) - p.hw, v - p.back, p.front - v), Math.hypot(u, v) - p.r); };
  // місце під майбутнє: кола й перехрестя (reserve) і ширше полотно (wide: half – півширина разом з узбіччям). Нічого, крім дороги, тут не стоїть
  const reserve = (map.reserve ?? []).map(q => { const s = nearestRing(...q.near).s, r = at(s, q.lat ?? 0, {}); return { ...q, x: r.x, z: r.z, s }; }), wide = (map.wide ?? []).map(q => { const a = nearestRing(...q.from).s, l = mod(nearestRing(...q.to).s - a, L); return { ...q, s: mod(a + l / 2, L), len: l / 2 }; });
  /** На скільки метрів відсунути стовпи й посадки там, де полотно колись стане ширшим; на краях – плавно */
  const widen = s => { let v = 0; for (const q of wide) v = Math.max(v, (q.half - 8) * smoothstep(0, 80, q.len + 80 - Math.abs(wrapD(s, q.s)))); return v; };
  const reserved = (x, z, m = 0) => { for (const q of reserve) if ((q.x - x) ** 2 + (q.z - z) ** 2 < (q.r + m) ** 2) return true; if (wide.length) { const p = nearestRing(x, z, 30); if (p) for (const q of wide) if (Math.abs(wrapD(p.s, q.s)) < q.len && p.dist < q.half + m) return true; } return false; };
  /** Площа, на мощенні якої лежить точка (m – запас: від'ємний – усередину) */
  // дорога може йти площею як завгодно: half – півдовжина ділянки дороги на мощенні, s – її середина
  for (const p of plazas) { let a = 0, b = 0; const on = d => { const i = mod(Math.round((p.s + d) / ds), n); return plazaEdge(p, ring.x[i], ring.z[i]) < 8.55; }; while (a > -400 && on(a - 2)) a -= 2; while (b < 400 && on(b + 2)) b += 2; p.s = mod(p.s + (a + b) / 2, L); p.half = (b - a) / 2; }
  function plazaAt(x, z, m = 0) { for (let i = 0; i < plazas.length; i++) if (plazaEdge(plazas[i], x, z) < m) return plazas[i]; return null; }
  /** Тераса університету, на якій лежить точка (m – запас: від'ємний – усередину) */
  function campusAt(x, z, m = 0) { for (let i = 0; i < sites.length; i++) { const f = sites[i]; if (!f.campus) continue; const dx = x - f.o.x, dz = z - f.o.z; if (campusEdge(dx * f.U[0] + dz * f.U[1], dx * f.V[0] + dz * f.V[1]) < m) return f; } return null; }
  // вузли: перехрестя, де повертає сама траса, і кола; їхні бічні плечі – такі самі гілки, лише рахуються від центра вузла
  const hubs = createHubs(map.junctions ?? [], { ring: { ...ring, L }, at, nearestRing, wrapD });
  for (const h of hubs) reserve.push({ id: h.id, x: h.x, z: h.z, s: h.s, r: h.round ? 38 : 36, lat: 0 });
  const armOf = (h, a) => { const V = a.d, U = [-V[1], V[0]], o = { x: h.x, z: h.z }; return { s: h.s, side: h.round ? (a.key === 'right' ? 1 : -1) : h.turn, heading: a.heading, o, U, V, y: 0, world: (u, b) => ({ x: o.x + U[0] * u + V[0] * b, z: o.z + U[1] * u + V[1] * b }), id: a.id, key: a.key, len: a.len, end: a.end, light: !!h.light, lot: null, park: null, hub: h }; };
  const hubAt = s => { for (let i = 0; i < hubs.length; i++) if (Math.abs(wrapD(s, hubs[i].s)) <= hubs[i].half) return hubs[i]; return null; };
  /** Чи є ближче d м до пікета s гілка (side – лише з цього боку); вузол рахується від свого краю */
  /** Місця для розвороту (docs/review/turns.md): half – півдовжина повної ширини, taper – плавний кінець, pave – край асфальту від осі, м; однакові з обох боків, тож служать обом напрямкам */
  const pockets = (map.turnouts ?? []).map(q => ({ id: q.id, s: nearestRing(...q.near).s, half: 35, taper: 14, pave: 12.8 }));
  const pocketAt = s => { for (let i = 0; i < pockets.length; i++) if (Math.abs(wrapD(s, pockets[i].s)) < pockets[i].half + pockets[i].taper) return pockets[i]; return null; };
  /** Край асфальту кишені від осі на пікеті s, м */
  const pocketW = (q, s) => ASPHALT + (q.pave - ASPHALT) * clamp((q.half + q.taper - Math.abs(wrapD(s, q.s))) / q.taper, 0, 1);
  // плечі з розворотом (hubs.js, TURN)
  /** Край асфальту плеча від осі на глибині b, м */
  const armEdge = (f, b) => (f.end ? ASPHALT + (f.end.pave - ASPHALT) * clamp((f.end.half + f.end.taper - Math.abs(b - f.end.b)) / f.end.taper, 0, 1) : ASPHALT);
  /** Точка за прямою плеча: b далі рахується дугою, u – від її осі; поза дугою – null */
  const bent = { u: 0, b: 0 }, onBend = (f, u, b) => { const e = f.end; if (!e || b <= f.len) return null; const c = e.side * e.bend, du = u - c, dv = b - f.len, a = Math.atan2(dv, -e.side * du) * e.bend; if (a > e.tail + 0.01 || a < 0) return null; bent.u = e.side * (e.bend - Math.hypot(du, dv)); bent.b = f.len + a; return bent; };
  /** Точка осі плеча за d м від початку: пряма, а де є поворот – і він */
  const armAt = (f, d, u = 0, out = {}) => { const e = f.end, over = e ? Math.min(d - f.len, e.tail) : 0; if (over <= 0) { const w = f.world(u, d); out.x = w.x; out.z = w.z; out.heading = f.heading; return out; } const a = over / e.bend, r = e.bend - e.side * u, w = f.world(e.side * (e.bend - r * Math.cos(a)), f.len + r * Math.sin(a)); out.x = w.x; out.z = w.z; out.heading = f.heading - e.side * a; return out; };
  /** Відстань до краю асфальту там, де плече ширше за звичайну дорогу або повертає; < 0 – на ньому, далеко – 1e9 */
  const turnGap = (x, z) => { let g = 1e9; for (let i = 0; i < sides.length; i++) { const f = sides[i], e = f.end; if (!e) continue; const dx = x - f.o.x, dz = z - f.o.z, u = dx * f.U[0] + dz * f.U[1], b = dx * f.V[0] + dz * f.V[1], b0 = e.b - e.half - e.taper; if (b < b0 - 45 || b > f.len + e.tail + 45 || Math.abs(u) > 80) continue; const p = b > f.len && onBend(f, u, b); g = Math.min(g, p ? Math.abs(p.u) - ASPHALT : b > f.len ? (() => { const q = armAt(f, f.len + e.tail, 0, endPt); return Math.hypot(x - q.x, z - q.z) - ASPHALT; })() : Math.hypot(Math.max(0, Math.abs(u) - armEdge(f, b)), Math.max(0, b0 - b)) || Math.abs(u) - armEdge(f, b)); } return g; }, endPt = {};
  const nearBranch = (s, d, side = 0) => pockets.some(q => Math.abs(wrapD(s, q.s)) < q.half + q.taper + Math.min(d, 20) - 6) || branches.some(f => (!side || f.side === side || f.hub) && Math.abs(wrapD(s, f.s)) < d + (f.hub ? f.hub.half - 20 : 0));
  const crossings = map.sides.map(d => ({ ...d, s: nearestRing(...d.near).s }));
  const sides = crossings.flatMap(d => d.arms.map(k => Object.assign(frame(d.s, k), { id: d.id, ...(d.end ? (e => ({ end: e, len: e.len }))(sideEnd(d.end)) : { len: d.len }), noTrucks: !!d.noTrucks, light: d.light, lot: d.lot ?? null, park: d.park ?? null, crossing: d })));
  for (const h of hubs) for (const a of h.arms) sides.push(armOf(h, a));
  const branches = [...sites, ...sides];
  /** Відстань до майданчика біля бічної дороги (lot – прямокутники [u0, u1, b0, b1] в її координатах): < 0 – на ньому, 1e9 – немає */
  const lotEdge = (f, u, b) => { let e = 1e9; if (f.lot) for (let i = 0; i < f.lot.length; i++) { const q = f.lot[i]; e = Math.min(e, Math.max(q[0] - u, u - q[1], q[2] - b, b - q[3])); } return e; };
  // мости – там, де кільце проходить над водою
  const bridges = [], X = i => ring.x[mod(i, n)], Z = i => ring.z[mod(i, n)], big = i => mainShore(X(i), Z(i)) < 24, small = i => streamAt(X(i), Z(i)).d < 7;
  const span = (wet, info) => { for (let i = 0; i < n; i++) if (wet(i) && !wet(i - 1)) { let j = i; while (wet(j)) j++; const i0 = Math.floor(i / 4) * 4, i1 = Math.ceil(j / 4) * 4; bridges.push({ s: (i0 + i1) / 2 * ds, half: (i1 - i0) / 2 * ds, i0, i1, ...info((i + j) >> 1) }); } };
  span(big, () => ({ y: DECK, big: true, name: map.river.name ?? { uk: 'Дніпро', en: 'Dnipro', de: 'Dnipro' } })); span(i => !big(i) && small(i), i => { const q = streamAt(X(i), Z(i)); return { y: q.y + 4.4, level: q.y, big: false, name: STREAMS[q.id].name }; });
  bridges.sort((a, b) => a.s - b.s);
  const bridgeAt = s => { for (let i = 0; i < bridges.length; i++) if (Math.abs(wrapD(s, bridges[i].s)) < bridges[i].half) return bridges[i]; return null; };
  profile(ring, base, [...branches.filter(f => !f.hub).map(s => ({ s: s.s, half: 76 })), ...hubs.map(h => ({ s: h.s, half: h.half + 44 })), ...bridges.map(b => ({ s: b.s, half: b.half + (b.big ? 44 : 24), y: b.y })), ...plazas.map(p => ({ s: p.s, half: p.half + 26 })), ...(map.reserve ?? []).filter(q => q.flat).map(q => ({ s: nearestRing(...q.near).s, half: q.flat }))], map.grade);
  for (const h of hubs) { h.y = ring.y[Math.round(h.s / ds) % n]; for (let i = h.i0; i <= h.i1; i++) ring.y[mod(i, n)] = h.y; }      // вузол рівний увесь
  for (const p of plazas) p.y = ring.y[Math.round(p.s / ds) % n];
  for (const f of branches) {
    f.y = ring.y[Math.round(f.s / ds) % n]; f.r = f.len + (f.campus ? 215 : f.yard ? 110 : f.lot ? 60 : f.end ? f.end.tail + 25 : 25);
    if (f.yard) { f.at = () => f.y; continue; }
    // другорядна дорога: перші 40 м – на рівні кільця, далі плавно виходить на рельєф
    const e = f.world(0, f.len), flat = f.hub ? f.hub.tan + 2 : 40, k = f.end ? 0.035 : 0.05, y1 = f.lot ? f.y : clamp(base(e.x, e.z), f.y - (f.len - flat) * k, f.y + (f.len - flat) * k); f.y1 = y1; f.at = b => lerp(f.y, y1, smoothstep(flat, f.len, b));
  }
  const loc = { u: 0, b: 0 };
  const local = (f, x, z) => { const dx = x - f.o.x, dz = z - f.o.z; loc.u = dx * f.U[0] + dz * f.U[1]; loc.b = dx * f.V[0] + dz * f.V[1]; return loc; };
  const inYard = (u, b, m = 0) => u >= YARD.u0 - m && u <= YARD.u1 + m && b >= YARD.v0 - m && b <= YARD.v1 + m;

  // ── зони обмежень ──
  const zones = [];
  for (const s of sites) { if (!s.main) continue; const [a, b] = map.sites[s.idx].town ?? [-520, 520]; zones.push({ s: mod(s.s + (a + b) / 2, L), half: (b - a) / 2, limit: 50, kind: 'town', name: s.city, site: s, ends: map.sites[s.idx].ends ?? [true, true] }); }
  for (const v of map.villages) zones.push({ s: nearestRing(...v.near).s, half: v.half, limit: 50, kind: 'town', village: true, name: v.name, church: v.church, cafe: v.cafe, fair: v.fair });
  // ділянки між двома точками осі: town – центр міста (знаки «місто» лише там, де ends), інакше просто інше обмеження
  for (const z of map.zones ?? []) { const a = nearestRing(...z.from).s, l = mod(nearestRing(...z.to).s - a, L); zones.push({ s: mod(a + l / 2, L), half: l / 2, limit: z.limit, kind: z.town ? 'town' : 'speed', centre: !!z.town, name: z.name, ends: z.ends ?? [true, true] }); }
  const urban = s => zones.some(z => z.kind === 'town' && Math.abs(wrapD(s, z.s)) < z.half);
  for (const { r, limit, pad, join } of map.bends ?? [{ r: 215, limit: 70, pad: 55, join: 90 }]) { // криві, крутіші за радіус r: обмеження limit, знаки за pad м до кривої; криві ближче ніж join м – одна зона
    const sharp = new Uint8Array(n), first = zones.length; for (let i = 0; i < n; i++) if (Math.abs(ring.k[i]) > 1 / r && !hubAt(i * ds)) sharp[i] = 1;
    for (let i = 0; i < n; i++) if (sharp[i] && !sharp[mod(i - 1, n)]) {
      let j = i, gap = 0, end = i, turn = 0; while (gap * ds < join && j < i + n) { const q = j % n; if (sharp[q]) { end = j; gap = 0; } else gap++; j++; }
      for (let q = i; q <= end; q++) turn += ring.k[q % n] * ds;
      const s0 = i * ds, s1 = end * ds, prev = zones.length > first ? zones.at(-1) : null;
      if (prev && s0 < prev.s + prev.half - (pad - 55)) continue;
      const mid = mod((s0 + s1) / 2, L), town = urban(mid); if (town && limit >= 50) continue;   // у місті й так 50
      zones.push({ s: mid, half: (s1 - s0) / 2 + pad, limit, pad, kind: 'bend', turn, town });
    }
  }
  for (const h of hubs) zones.push({ s: h.s, half: h.round ? 55 : h.arcHalf + 30, limit: 30, kind: 'hub', hub: h, town: urban(h.s) });
  const inZone = (z, s) => Math.abs(wrapD(s, z.s)) <= z.half;
  const limitAt = s => { let v = 90; for (let i = 0; i < zones.length; i++) { const z = zones[i]; if (z.limit < v && inZone(z, s)) v = z.limit; } return v; };
  const legAt = s => { let best = sites[0], bd = 1e9; for (const t of sites) { if (!t.main) continue; const d = mod(s - t.s, L); if (d < bd) { bd = d; best = t; } } return best.leg; };
  for (const t of sites) if (!t.main) t.leg = legAt(t.s);   // двір посеред перегону стоїть на тій самій трасі

  // ── регулювання: світлофори, переходи, примикання ──
  const controls = [];
  for (const c of crossings) controls.push(c.light ? { id: c.id, s: c.s, kind: 'light', half: 26 } : { id: c.id, s: c.s, kind: 'junction', half: 20 });
  for (const h of hubs) controls.push({ id: h.id, s: h.s, kind: h.light ? 'light' : 'junction', half: h.round ? 40 : Math.round(h.arcHalf + 9), hub: true });
  for (const s of sites) controls.push({ id: 'gate:' + s.id, s: s.s, kind: 'junction', half: 20 });
  map.walks.forEach((w, i) => controls.push({ id: 'walk:' + i, s: nearestRing(...w.near).s, kind: 'crosswalk', half: 4 }));
  controls.sort((a, b) => a.s - b.s);
  spans = planLanes(map.lanes, { L, sAt: (x, z) => nearestRing(x, z).s, blocks: [...controls, ...branches.map(f => ({ id: f.id, s: f.s, half: 20 })), ...pockets.map(q => ({ id: q.id, s: q.s, half: 60 }))] }); lane = createLanes(spans, L);
  const long = spans.map(q => ({ s: mod((q.s0 + q.s1) / 2, L), half: (q.s1 - q.s0) / 2 }));
  /** Обгін заборонено: криві, перевали з малою видимістю, мости, перехрестя, переходи, села */
  const noPass = (() => {
    const f = new Uint8Array(n), mark = (s, half) => { for (let q = -Math.ceil(half / ds); q <= Math.ceil(half / ds); q++) f[mod(Math.round(s / ds) + q, n)] = 1; }, D = Math.round(170 / ds);
    for (let i = 0; i < n; i++) {
      if (Math.abs(ring.k[i]) > 1 / 300) f[i] = 1;
      const y0 = ring.y[i] + 1.2, y1 = ring.y[(i + D) % n] + 1.2; let blind = false; for (let q = 8; q < D; q += 8) if (ring.y[(i + q) % n] > lerp(y0, y1, q / D)) { blind = true; break; }
      if (blind) for (let q = 0; q <= D; q += 1) f[(i + q) % n] = 1;
    }
    for (const q of long) mark(q.s, q.half); for (const b of bridges) mark(b.s, b.half + 12); for (const c of controls) mark(c.s, c.hub ? c.half + 40 : c.kind === 'junction' ? 60 : 80);
    // короткі розриви (< 90 м) між заборонами – теж суцільна
    let last = -1; for (let i = 0; i < 2 * n; i++) if (f[i % n]) { if (last >= 0 && i - last > 1 && (i - last) * ds < 90) for (let q = last; q < i; q++) f[q % n] = 1; last = i; }
    return f;
  })();
  const network = {
    length: L, controls,
    at(s, out = {}) { at(s, 0, out); out.heading = out.h; out.limitKmh = limitAt(s); out.village = zones.some(z => z.kind === 'town' && inZone(z, s)); out.noPass = !!noPass[Math.floor(mod(s, L) / ds) % n]; const w = hubAt(s); const e = edgeOf(s); out.right = w ? w.width(s, 1) : ASPHALT + e; out.left = w ? w.width(s, -1) : ASPHALT + e; return out; },
    project(x, z, out = {}) { const r = nearestRing(x, z, 26); if (!r || r.dist > 12 && !(r.dist < 25 && hubAt(r.s)?.round)) return null; out.s = r.s; out.lat = r.off; return out; },
    /** Середини смуг на пікеті s у напрямку dir: src/world/lanes.js */
    lane: (s, dir, out) => lane(s, dir, out), lanes: spans
  };

  // ── узбічні смуги: міські тротуари, майданчики зупинок і яток. pave – край мощення, flat – край рівного берега, далі пологий укіс ──
  /** Найближчий до s пікет, де на узбіччі side нічого не заважає: ні примикань, ні мостів, ні відбійників, ні переходів */
  const wayside = [], strips = [];
  /** Для потоку й автопілота: вузли з плечима. x, z – де сходяться осі плечей (на X і T лежить збоку від траси), s – середина дуги. at(d) – точка плеча за d м від центра (плечі траси – сама вісь із дугою; ближче за її середину не буває), stop – де чекають, м від центра уздовж плеча; line – пікет середини намальованої стоп-лінії на трасі (ширина 0,4 м; на бічному плечі – null, там лінія за stop від центра) */
  network.junctions = hubs.map(h => ({ id: h.id, kind: h.kind, s: h.s, half: h.half, x: h.x, z: h.z, y: h.y, light: h.light ? h.id : null, r: h.round ? ROUND.rc : null, turn: h.turn, ...(h.round ? ROUND : {}),
    arms: h.legs.map((t, i) => { const f = sides.find(q => q.hub === h && q.id === t.id), ringS = d => i ? h.mid + h.arcHalf + (d - t.reach) : h.mid - h.arcHalf - (d - t.reach); return { id: t.id ?? `${h.id}:${t.ring}`, a: Math.atan2(-t.d[0], -t.d[1]), ring: t.ring ?? null, main: h.round ? false : !!t.ring, stop: t.stop, line: f ? null : mod(ringS(t.stop), L), len: f ? f.len + (f.end?.tail ?? 0) : 400, ...(f?.end ? { turn: { b: f.end.b, half: f.end.half, taper: f.end.taper, pave: f.end.pave } } : {}), limitKmh: f ? 50 : limitAt(ringS(h.half + 40)),
      at(d, out = {}) { if (f) { armAt(f, d, 0, out); out.y = f.at(d); return out; } at(ringS(Math.max(d, t.reach - h.arcHalf)), 0, out); out.heading = i ? out.h : out.h + Math.PI; return out; } }; }) }));
  function clearAt(s, side, town = false) {
    for (let k = 0; k < 60; k++) {
      const t = mod(s + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 12, L);
      if (nearBranch(t, 46) || controls.some(c => Math.abs(wrapD(t, c.s)) < c.half + 14) || bridges.some(b => Math.abs(wrapD(t, b.s)) < b.half + (b.big ? 80 : 48)) || wayside.some(w => w.side === side && Math.abs(wrapD(t, w.s)) < 26) || plazas.some(p => Math.abs(wrapD(t, p.s)) < p.half + 16)) continue;
      if (zones.some(z => (z.kind === 'bend' ? Math.abs(wrapD(t, z.s)) < z.half - 24 : !town && !z.village && Math.abs(wrapD(t, z.s)) < z.half + 30))) continue; return t;
    }
    return null;
  }
  for (const z of zones) if (z.kind === 'town' && !z.centre) for (const side of [1, -1]) { const s = clearAt(mod(z.s + side * 74, L), side, true); if (s !== null) wayside.push({ id: 'stop_mosaic', s, side, lat: 9.6 }); }
  for (const p of [...(map.places ?? []), ...(map.wayside ?? [])]) if (p.near) { const side = Math.sign(p.lat), s = clearAt(nearestRing(...p.near).s, side, p.town); if (s !== null) wayside.push({ ...p, s, side, lat: Math.abs(p.lat), place: (map.places ?? []).includes(p) }); }
  network.stops = wayside.filter(w => w.id.startsWith('stop_')).map(w => ({ s: w.s, side: w.side }));   // автобуси стають на узбіччі: центр 4,95 м, бік 6,2 м від осі
  network.towns = zones.filter(z => z.kind === 'town').map(z => ({ s: z.s, half: z.half, village: !!z.village, name: z.name }));   // у містах (village: false) – тротуари й машини на узбіччі
  network.bridges = bridges.map(b => ({ s: b.s, half: b.half }));
  network.holes = layHoles({ L, wrapD, zones, bridges: [...bridges, ...long], controls, branches: branches.map(f => f.hub ? { s: f.s, half: f.hub.half } : f), stops: network.stops, slabs: map.slabs && { s: nearestRing(...map.slabs.near).s, half: map.slabs.half } });   // ями: { s, lat, r, depth } за зростанням s
  /** Осі бічних доріг і дворів для карти: points = [x, z, …], w – ширина, м */
  network.sides = branches.flatMap(f => { const line = (w, ...q) => ({ points: q.flatMap(([u, b]) => { const p = f.world(u, b); return [p.x, p.z]; }), w }); const axis = line(2 * ASPHALT, [0, 0], [0, f.len]); if (f.end?.tail) axis.points.push(...[0.34, 0.67, 1].flatMap(k => { const p = armAt(f, f.len + k * f.end.tail); return [p.x, p.z]; })); return [axis, ...(f.yard ? [line(YARD.v1 - YARD.v0, [YARD.u0, (YARD.v0 + YARD.v1) / 2], [YARD.u1, (YARD.v0 + YARD.v1) / 2])] : [])]; });
  // розворотні майданчики на бічних дорогах, форма – як у junctions[].arms[] із turn: s – де дорога відходить від траси, side – бік, at(d) – точка на осі за d метрів від траси, heading – від неї
  network.sideTurns = sides.filter(f => !f.hub && f.end).map(f => { const { b, half, taper, pave, tail } = f.end; return { id: `${f.id}:${f.side}`, side: f.side, s: f.s, len: f.len + tail, turn: { b, half, taper, pave }, at(d, out = {}) { armAt(f, d, 0, out); out.y = f.at(d); return out; } }; });
  network.park = sides.flatMap(f => (f.park?.cars ?? []).map(i => ({ ...f.world(f.park.u + i * f.park.step, f.park.b), heading: f.heading + (i % 3 ? Math.PI : 0) })));   // машини на стоянках закладів: { x, z, heading }
  for (const z of zones) if (z.kind === 'town' && !z.village) for (const side of [1, -1]) strips.push({ s: z.s, side, half: z.half - 6, pave: 8.55, flat: 9.6, kind: 'walk' });
  for (const w of wayside) if (w.id.startsWith('stop_')) strips.push({ s: w.s, side: w.side, half: 5, pave: 11.2, flat: 11.6, kind: 'stop' }); else if (w.id === 'stall_melons') strips.push({ s: w.s, side: w.side, half: 9, pave: 0, flat: 10.8, kind: 'gravel' });
  for (const q of pockets) for (const side of [1, -1]) strips.push({ s: q.s, side, half: q.half, taper: q.taper, pave: q.pave, flat: q.pave + 1.2, kind: 'pocket' });
  network.turnouts = pockets.flatMap(q => [1, -1].map(side => ({ id: q.id, s: q.s, side, right: q.pave, left: q.pave, before: 32, after: 9.5 })));   // side – чия кишеня праворуч: 1 – хто їде за зростанням s
  const TAPER = 8, BERM = 0.06, PAVE = 0.1, FALL = 0.4, END = 3.4, WALK = 8.55, SKIRT = 3;
  /** Частка смуги на пікеті: 1 – повна, 0 – немає; спадає за 8 м до кінців і до закруглень примикань */
  function stripW(q, s) { if (q.kind === 'pocket') return clamp((q.half + q.taper - Math.abs(wrapD(s, q.s))) / q.taper, 0, 1); let w = clamp((q.half + TAPER - Math.abs(wrapD(s, q.s))) / TAPER, 0, 1); if (w > 0) for (let i = 0; i < branches.length; i++) if (branches[i].side === q.side && !branches[i].hub) w = Math.min(w, clamp((Math.abs(wrapD(s, branches[i].s)) - FC - 1) / TAPER, 0, 1)); if (w > 0) for (let i = 0; i < hubs.length; i++) { const d = Math.abs(wrapD(s, hubs[i].s)) - hubs[i].half; w = Math.min(w, hubs[i].city ? (d > -0.01 ? 1 : 0) : clamp((d - 1) / TAPER, 0, 1)); } return w; }
  /** Висота берега смуги відносно осі дороги (без мощення) */
  const bermAt = (q, w, a) => { if (q.kind === 'pocket') { const p = ASPHALT + (q.pave - ASPHALT) * w; return a <= p ? Math.min(0.012, (a - ASPHALT) * 0.06) - (a - ASPHALT) * 0.01 : 0.012 - (p - ASPHALT) * 0.01 - Math.min(a - p, 1.2) * 0.04 - Math.max(0, a - p - 1.2) * 0.4; } const y = a <= SHOULDER ? -drop(a) : a <= 6.35 ? lerp(-0.08, BERM, (a - SHOULDER) / 0.1) : a <= q.flat ? BERM : BERM - (a - q.flat) * FALL; return lerp(-drop(a), y, w); };
  /** Міські вулиці: асфальт до бордюру, край 4,15–6,25 м – для стоянки. Смуга руху від цього не ширша. Перехрестя в місті – такі самі, без ґрунтового узбіччя (hub.city) */
  const streets = zones.filter(z => z.kind === 'town' && !z.village).map(z => ({ s: z.s, half: z.half - 6 })), inStreet = s => streets.some(z => Math.abs(wrapD(s, z.s)) < z.half); for (const h of hubs) h.city = inStreet(h.s);
  /** Тротуар уздовж бічного плеча міського вузла: від вузла (pave.from) до pave.to, далі за TAPER м сходить у траву. armW – частка на глибині b */
  for (const f of branches) if (f.hub?.city) f.pave = { from: f.hub.tan, to: (f.end ? f.end.b - f.end.half - f.end.taper : f.len) - TAPER - 4 }; const armW = (f, b) => f.pave && b >= f.pave.from ? clamp((f.pave.to + TAPER - b) / TAPER, 0, 1) : 0;
  function stripHeight(s, lat) {
    const a = Math.abs(lat), side = Math.sign(lat); let y = -Infinity; if (a <= ASPHALT) return y;
    for (let i = 0; i < strips.length; i++) { const q = strips[i]; if (q.side !== side || a > q.flat + END || (a <= SHOULDER && q.kind !== 'pocket') || Math.abs(wrapD(s, q.s)) > q.half + (q.taper ?? TAPER)) continue; const w = stripW(q, s); if (q.kind === 'pocket') { if (w > 0 && a <= ASPHALT + (q.pave - ASPHALT) * w + 4) y = Math.max(y, bermAt(q, w, a)); continue; } if (w > 0) y = Math.max(y, w >= 1 && a >= 6.35 && a <= q.pave ? PAVE : bermAt(q, w, a)); }
    return y;
  }
  /** Чи вкрите узбіччя тут мощенням або щебенем (трава не росте) */
  function walkAt(s, lat) {
    const a = Math.abs(lat); if (a < 6.2 || a > 11.3) return false;
    for (let i = 0; i < strips.length; i++) { const q = strips[i]; if (q.kind !== 'pocket' && q.side === Math.sign(lat) && a <= (q.pave || q.flat - 0.5) && Math.abs(wrapD(s, q.s)) <= q.half && stripW(q, s) >= 1) return true; }
    return false;
  }

  // ── з'їзди в поле: де польова дорога вздовж межі виходить до траси. s – пікет на підошві насипу, k – зсув уздовж дороги на метр углиб ──
  const fields = createFields(map), exits = [];
  for (const side of [1, -1]) { const f = {}, p = {}; let last = null, ed = 0; for (let s = 0; s < L; s += 2) {
    at(s, side * TOE, p); fields.field(p.x, p.z, f); const e = f.edge - TRACK, id = f.i * 4096 + f.j, hitS = last === id && e * ed < 0 && fields.tracked(f.i, f.j) ? s - 2 * e / (e - ed) : -1; last = id; ed = e; if (hitS < 0) continue;
    const alongX = Math.min(f.my, FY - f.my) < Math.min(f.mx, FX - f.mx), dx = alongX ? CT : -ST, dz = alongX ? ST : CT, c = Math.cos(p.h), q = Math.sin(p.h), n = side * (dx * c - dz * q), k = (-dx * q - dz * c) / n; if (!(Math.abs(k) < 1.2)) continue;
    const near = (t, m) => Math.abs(wrapD(t.s, hitS)) < (t.half ?? 0) + m;
    if (nearBranch(hitS, 60) || bridges.some(t => near(t, 90)) || controls.some(t => near(t, 30)) || plazas.some(t => near(t, 60)) || wayside.some(t => t.side === side && near(t, 24)) || zones.some(z => z.kind !== 'bend' ? near(z, 120) : near(z, 10) && (z.turn > 0 ? 1 : -1) === side) || exits.some(t => t.side === side && near(t, 12)) || shore(p.x, p.z) < 25) continue;
    if ([10, 16, 22].some(b => { const e = at(hitS + k * (b - TOE), side * b, {}); fields.field(e.x, e.z, f); return Math.abs(f.edge - TRACK) > 1.4; })) continue;   // межа поля тут звертає: дороги вздовж неї не буде
    exits.push({ s: hitS, side, k });
  } }
  /** Чи накочено тут польовий з'їзд (трава не росте): уздовж від узбіччя до поля */
  const exitCells = new Map(); for (const t of exits) for (let b = 5; b < 34; b += 1) { const o = at(t.s + t.k * (b - TOE), t.side * b, {}), key = Math.floor(o.x / 16) * 8192 + Math.floor(o.z / 16); for (const i of [0, 1, -1]) for (const j of [0, 1, -1]) { const q = key + i * 8192 + j; (exitCells.get(q) ?? exitCells.set(q, []).get(q)).push(o.x, o.z); } }
  function onExit(x, z, r = 1.5) { const a = exitCells.get(Math.floor(x / 16) * 8192 + Math.floor(z / 16)); if (a) for (let i = 0; i < a.length; i += 2) if ((a[i] - x) ** 2 + (a[i + 1] - z) ** 2 < r * r) return true; return false; }

  // ── видима поверхня дорожніх споруд (точно така, як у сітці полотна) ──
  /** Верх вузла; e – відстань до краю асфальту. На колі – низька смуга для причепа й клумба за бордюром */
  /** Тротуар довкола міського вузла – той самий профіль, що й уздовж вулиць. На бічне плече він переходить повним (branches[].pave); де плече без тротуару, частка w спадає за 8 м до кінця вузла */
  const HUB_FLAT = 9.6, hubWalk = (h, x, z) => { let w = 1; if (h.city) return w; for (let i = 2; i < h.legs.length; i++) { const d = h.legs[i].d, f = (x - h.x) * d[0] + (z - h.z) * d[1], l = Math.abs(-(x - h.x) * d[1] + (z - h.z) * d[0]); if (l < 14 && f > 0) w = Math.min(w, clamp((h.tan - f) / TAPER, 0, 1)); } return w; }, hubEnd = h => (h.city ? HUB_FLAT + END : TOE) - ASPHALT;
  function hubTop(h, x, z, e) { if (e > 0) { const a = ASPHALT + e; if (!h.city || a <= SHOULDER) return h.y - drop(a); const w = hubWalk(h, x, z); return h.y + (w >= 1 && a >= 6.35 && a <= WALK ? PAVE : bermAt({ flat: HUB_FLAT }, w, a)); } if (!h.round) return h.y; const r = Math.hypot(x - h.x, z - h.z); return h.y + (r < ROUND.island ? 0.2 + 0.5 * (1 - (r / ROUND.island) ** 2) : 0.06 * clamp((ROUND.apron - r) / 0.25, 0, 1)); }
  function ribbonHeight(x, z) {
    let y = -Infinity; const r = nearestRing(x, z, 18), br = r && bridgeAt(r.s);
    for (let i = 0; i < hubs.length; i++) if (hubs[i].inside(x, z)) { const e = hubs[i].edge(x, z, r); if (e <= hubEnd(hubs[i])) y = hubTop(hubs[i], x, z, e); }
    if (r && !br) y = Math.max(y, r.y + stripHeight(r.s, r.lat));
    if (r && r.dist <= TOE) { if (!br) y = Math.max(y, r.y - drop(r.dist)); else if (r.dist <= DECK_HALF) y = r.y + (r.dist > SHOULDER ? 0.14 : 0); }
    if (!r || r.dist >= WALK) for (let i = 0; i < plazas.length; i++) { const e = plazaEdge(plazas[i], x, z); if (e < SKIRT) y = Math.max(y, plazas[i].y + PAVE - Math.max(0, e) * FALL); }
    for (let i = 0; i < branches.length; i++) {
      const f = branches[i], dx = x - f.o.x, dz = z - f.o.z; if (dx * dx + dz * dz > f.r * f.r) continue;
      const { u, b } = local(f, x, z), au = Math.abs(u);
      if (b >= 0 && b <= f.len && au <= TOE) y = Math.max(y, f.at(b) - drop(au));
      if (f.end) { const t = onBend(f, u, b), w = armEdge(f, b); if (t && Math.abs(t.u) <= TOE) y = Math.max(y, f.y1 - drop(Math.abs(t.u))); else if (w > ASPHALT && au > ASPHALT && au - w <= TOE - ASPHALT) y = Math.max(y, f.at(b) - drop(Math.max(ASPHALT, au - w + ASPHALT))); }
      if (f.pave && au > SHOULDER && au <= HUB_FLAT + END) { const w = armW(f, b); if (w > 0) y = Math.max(y, f.at(b) + (w >= 1 && au >= 6.35 && au <= WALK ? PAVE : bermAt({ flat: HUB_FLAT }, w, au))); }
      if (!f.hub && au >= ASPHALT && au <= FC && b >= ASPHALT && b <= FC) { const t = FILLET - Math.hypot(au - FC, b - FC); if (t <= TOE - ASPHALT) y = Math.max(y, f.y - drop(ASPHALT + Math.max(0, t))); }
      if (f.yard) { const du = Math.max(YARD.u0 - u, u - YARD.u1, 0), db = Math.max(YARD.v0 - b, b - YARD.v1, 0), t = Math.max(du, db); if (t <= YARD.skirt) y = Math.max(y, f.y - t * 0.4); }
      if (f.lot) { const e = lotEdge(f, u, b); if (e <= YARD.skirt) y = Math.max(y, f.y - Math.max(0, e) * 0.4); }
      if (f.campus) { const e = campusEdge(u, b); if (e <= SKIRT) y = Math.max(y, f.y + campusRise(b) - Math.max(0, e) * FALL); }
    }
    return y;
  }
  /** Серпантин (map.folds): між сусідніми витками схил рівномірний. Витки – місцеві мінімуми відстані до осі, вага 1/d дає пряму лінію від одного до другого. Шукаємо до 140 м (influence питає до 130), дальні згасають */
  function between(x, z) {
    let ws = 0, ys = 0; const c = fold, D = i => (ring.x[i] - x) ** 2 + (ring.z[i] - z) ** 2, gx = Math.floor((x - G0) / CELL), gz = Math.floor((z - G0) / CELL); c.length = 0;
    for (let j = Math.max(0, gz - 3); j <= Math.min(GN - 1, gz + 3); j++) for (let i = Math.max(0, gx - 3); i <= Math.min(GN - 1, gx + 3); i++) for (let k = head[j * GN + i]; k >= 0; k = next[k]) { const d = D(k); if (d < 19600 && d <= D(mod(k - STEP, n)) && d < D((k + STEP) % n)) c.push(k); }
    for (let q = 0; q < c.length; q++) { let i = c[q]; for (const e of [1, -1]) while (D(mod(i + e, n)) < D(i)) i = mod(i + e, n); const d = Math.sqrt(D(i)), w = Math.min(1, (140 - d) / 40) / (Math.max(0, d - TOE) + 0.5); ws += w; ys += w * ring.y[i]; }
    return ys / ws;
  }
  const fold = [];
  /** Куди тягнути рельєф: висота споруд і відстань від їхнього краю */
  /** Відстань до краю асфальту найближчого вузла (< 0 – на ньому), далі 60 м – 1e9 */
  const hubGap = (x, z) => { let e = 1e9; if (pockets.length) { const r = nearestRing(x, z, 45), q = r && pocketAt(r.s); if (q) e = r.dist - pocketW(q, r.s); } e = Math.min(e, turnGap(x, z)); for (let i = 0; i < hubs.length; i++) if (hubs[i].near(x, z, 45)) e = Math.min(e, hubs[i].edge(x, z)); return e; };
  function influence(x, z, out) {
    let wsum = 0, ysum = 0, dmin = 1e9;
    const add = (d, y) => { const w = 1 / (d + 0.5) ** 3; wsum += w; ysum += w * y; if (d < dmin) dmin = d; };
    const r = nearestRing(x, z, 130); if (r && !bridgeAt(r.s)) add(Math.max(0, r.dist - TOE), map.folds ? between(x, z) : r.y);
    for (let i = 0; i < hubs.length; i++) { const h = hubs[i]; if (h.near(x, z, 60)) { const e = h.edge(x, z); if (e < 60) add(Math.max(0, e - (TOE - ASPHALT)) + h.beyond(x, z), h.y); } }
    for (let i = 0; i < branches.length; i++) {
      const f = branches[i], { u, b } = local(f, x, z); if (Math.abs(u) > 260 || b < -130 || b > f.len + 290) continue;
      add(Math.hypot(Math.max(0, Math.abs(u) - TOE - armEdge(f, b) + ASPHALT), Math.max(0, -b, b - f.len)), f.at(clamp(b, 0, f.len)));
      if (f.end) { const t = onBend(f, u, b); if (t) add(Math.max(0, Math.abs(t.u) - TOE), f.y1); }
      if (f.yard) add(Math.hypot(Math.max(YARD.u0 - 8 - u, u - YARD.u1 - 8, 0), Math.max(YARD.v0 - 4 - b, b - YARD.v1 - (f.campus ? 0 : 30), 0)), f.y);
      if (f.lot) add(Math.max(0, lotEdge(f, u, b)), f.y);
      if (f.campus) add(Math.hypot(Math.max(CAMPUS.u0 - u, u - CAMPUS.u1, 0), Math.max(CAMPUS.b0 - b, b - CAMPUS.b1, 0)), f.y + campusRise(b));
    }
    out.d = dmin; out.y = wsum ? ysum / wsum : 0; return out;
  }
  function surfaceKind(x, z) {
    for (let i = 0; i < hubs.length; i++) { const h = hubs[i]; if (!h.inside(x, z)) continue; if (h.round && (x - h.x) ** 2 + (z - h.z) ** 2 < ROUND.island ** 2) return 'grass'; const e = h.edge(x, z); if (e <= 0) return 'asphalt'; if (e <= SHOULDER - ASPHALT) return 'shoulder'; if (h.city && e <= WALK - ASPHALT && hubWalk(h, x, z) >= 1) return 'yard'; }
    for (let i = 0; i < branches.length; i++) {
      const f = branches[i], dx = x - f.o.x, dz = z - f.o.z; if (dx * dx + dz * dz > f.r * f.r) continue;
      const { u, b } = local(f, x, z), au = Math.abs(u); if (b < 0) continue;
      if (f.yard && inYard(u, b)) return 'yard'; if (f.lot && lotEdge(f, u, b) <= 0) return 'asphalt'; if (f.campus && campusEdge(u, b) < 0) return campusPaved(u, b) ? 'yard' : 'grass';
      if (b <= f.len && au <= ASPHALT) return 'asphalt'; if (f.end) { const t = onBend(f, u, b), e = t ? Math.abs(t.u) - ASPHALT : b <= f.len && armEdge(f, b) > ASPHALT ? au - armEdge(f, b) : 9; if (e <= 0) return 'asphalt'; if (e <= (t ? 2 : 1.2)) return 'shoulder'; }
      if (b <= f.len && b > FC && au <= SHOULDER) return 'shoulder'; if (au <= WALK && armW(f, b) >= 1) return 'yard';
      if (!f.hub && au <= FC && b >= ASPHALT && b <= FC) { const t = FILLET - Math.hypot(au - FC, b - FC); if (t <= 0) return 'asphalt'; if (t <= SHOULDER - ASPHALT) return 'shoulder'; }
    }
    if (pockets.length) { const r = nearestRing(x, z, 15), q = r && r.dist > ASPHALT && pocketAt(r.s); if (q) { const e = r.dist - pocketW(q, r.s); if (e <= 0) return 'asphalt'; if (e <= 1.2) return 'shoulder'; } }
    const r = nearestRing(x, z, 12), p = !r || r.dist > WALK ? plazaAt(x, z) : null; if (p) { const { u, v } = plazaLocal(p, x, z); const d = Math.hypot(u, v); return d > 12.8 && d < p.lawn - 0.5 && Math.min(Math.abs(u), Math.abs(v)) > 1.9 ? 'grass' : 'yard'; }
    return !r ? 'grass' : r.dist <= ASPHALT ? 'asphalt' : r.dist <= SHOULDER || walkAt(r.s, r.lat) ? 'shoulder' : 'grass';
  }

  function nearestRoad(x, z, out = {}) {
    for (let i = 0; i < hubs.length; i++) { const h = hubs[i]; if (!h.round) continue; const dx = x - h.x, dz = z - h.z, r = Math.hypot(dx, dz); if (r > ROUND.edge + 1) continue;     // на колі їдуть проти годинникової стрілки
      const c = r < 1 ? 1 : dx / r, q = r < 1 ? 0 : dz / r; out.x = h.x + c * ROUND.rc; out.z = h.z + q * ROUND.rc; out.heading = Math.atan2(-q, c); out.lateral = r - ROUND.rc; out.dist = Math.abs(out.lateral); out.limitKmh = 30; out.roadId = 'round:' + h.id; out.s = nearestRing(x, z).s; return out; }
    for (let i = 0; i < branches.length; i++) {
      const f = branches[i], { u, b } = local(f, x, z);
      if (f.yard && inYard(u, b)) {             // у дворі – найближча точка смуги руху двором
        const q = YARD_PATH.nearest(u, b), p = YARD_PATH.at(q.t), w = f.world(...p), e = f.world(...YARD_PATH.at(q.t + 0.8)), a = f.world(...YARD_PATH.at(q.t - 0.8)), h = Math.atan2(-(e.x - a.x), -(e.z - a.z));
        out.x = w.x; out.z = w.z; out.heading = h; out.dist = q.d; out.lateral = Math.sign((x - w.x) * Math.cos(h) - (z - w.z) * Math.sin(h)) * q.d; out.limitKmh = 20; out.roadId = 'yard:' + f.id; return out;
      }
      if (f.end && b > f.len && Math.abs(u) < 60) { const t = onBend(f, u, b); if (t && Math.abs(t.u) < 40) { const lat = t.u; armAt(f, t.b, 0, out); out.lateral = lat; out.dist = Math.abs(lat); out.limitKmh = 50; out.roadId = 'side:' + f.id; return out; } }
      if (b > (f.hub ? f.hub.tan : FC) && b <= f.len && Math.abs(u) < 40) { const w = f.world(0, b); out.x = w.x; out.z = w.z; out.heading = f.heading; out.lateral = u; out.dist = Math.abs(u); out.limitKmh = f.yard ? 30 : 50; out.roadId = (f.yard ? 'spur:' : 'side:') + f.id; return out; }
    }
    const r = nearestRing(x, z);
    out.x = r.x; out.z = r.z; out.heading = r.h; out.lateral = r.off; out.dist = Math.abs(r.off); out.limitKmh = limitAt(r.s); out.roadId = legAt(r.s); out.s = r.s; return out;
  }

  // ── маршрут правою смугою ──
  function resolve(q) {
    if (typeof q === 'string') { const st = sites.find(s => s.id === q); if (!st) throw new Error('Невідомий сайт: ' + q); return { st, t: YARD_PATH.tDock }; }
    for (const st of sites) { const { u, b } = local(st, q.x, q.z); if (inYard(u, b, 6) || (b > FC && b <= SPUR + 6 && Math.abs(u) < 30)) return { st, t: YARD_PATH.nearest(u, b).t }; }
    return { s: nearestRing(q.x, q.z).s };
  }
  const lanePoint = (s, l0) => { const lat = l0 + Math.sign(l0) * edgeOf(s), f = mod(s, L) / ds, i = Math.floor(f) % n, j = (i + 1) % n, t = f - Math.floor(f), h = lerp(ring.h[i], ring.h[i + 1], t); return [lerp(ring.x[i], ring.x[j], t) + Math.cos(h) * lat, lerp(ring.z[i], ring.z[j], t) - Math.sin(h) * lat]; };
  function assemble(a, b, dir) {
    const pts = [], put = (st, list) => { for (const [u, v] of list) { const w = st.world(u, v); pts.push([w.x, w.z]); } }, full = p => p.slice(0, p.length);
    let s0 = a.s, s1 = b.s;
    if (a.st) { put(a.st, YARD_PATH.slice(a.t, YARD_PATH.length)); put(a.st, full(dir * a.st.side > 0 ? TURN.outF : TURN.outB)); s0 = a.st.s + dir * FC; }
    if (b.st) s1 = b.st.s - dir * FC;
    let d = mod((s1 - s0) * dir, L); if (d > L - 2 * FC - 1) d = 0;
    // крізь коло – не віссю, а своїм півколом: точки осі від початку в'їзної дуги до кінця виїзної замінює шлях кола
    const passed = new Set();
    for (let q = 0, m = Math.max(1, Math.ceil(d / 2)); q <= m; q++) {
      const s = s0 + dir * d * q / m, h = hubAt(s), a = h?.round ? h.legs[0].d : null; if (a) { const b = h.legs[1].d, w = dir > 0 ? h.path([-a[0], -a[1]], b) : h.path([-b[0], -b[1]], a), p = lanePoint(s, dir * LANE_C); if ((p[0] - h.x) ** 2 + (p[1] - h.z) ** 2 < w.from ** 2 + LANE_C ** 2) { if (!passed.has(h)) { passed.add(h); pts.push(...w); } continue; } }
      pts.push(lanePoint(s, dir * LANE_C));
    }
    if (b.st) { put(b.st, full(dir * b.st.side > 0 ? TURN.inF : TURN.inB)); put(b.st, YARD_PATH.slice(0, b.t)); }
    return pts;
  }
  const lengthOf = pts => { let l = 0; for (let i = 1; i < pts.length; i++) l += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return l; };
  function route(from, to, step = 5) {
    const a = resolve(from), b = resolve(to); let pts;
    if (a.st && a.st === b.st) {
      const put = l => l.map(([u, v]) => { const w = a.st.world(u, v); return [w.x, w.z]; });
      if (b.t >= a.t) pts = put(YARD_PATH.slice(a.t, b.t));
      else if (a.t <= YARD_PATH.tLoopEnd) pts = put([...YARD_PATH.slice(a.t, YARD_PATH.tLoopEnd), ...LOOP_LINK.slice(0, LOOP_LINK.length), ...(b.t > YARD_PATH.tJoin ? YARD_PATH.slice(YARD_PATH.tJoin, b.t) : [YARD_PATH.at(b.t)])]);
      else { const [u, v] = YARD_PATH.at(a.t); pts = put([[u, v], ...YARD_PATH.slice(Math.min(b.t, YARD_PATH.nearest(LANE_C, v).t), b.t)]); }
    } else { const f = assemble(a, b, 1), r = assemble(a, b, -1); pts = lengthOf(f) <= lengthOf(r) ? f : r; }
    // рівномірний крок
    const total = lengthOf(pts), m = Math.max(1, Math.ceil(total / step)), out = new Float32Array((m + 1) * 2); let i = 1, acc = 0, seg = Math.hypot(pts[1][0] - pts[0][0], pts[1][1] - pts[0][1]);
    for (let q = 0; q <= m; q++) {
      const t = total * q / m; while (acc + seg < t - 1e-9 && i + 1 < pts.length) { acc += seg; i++; seg = Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); }
      const f = seg ? clamp((t - acc) / seg, 0, 1) : 0; out[2 * q] = lerp(pts[i - 1][0], pts[i][0], f); out[2 * q + 1] = lerp(pts[i - 1][1], pts[i][1], f);
    }
    return { points: out, length: total };
  }

  /** Точка кільця на s зі зміщенням lat; пише в out */
  function at(s, lat, out) { return axisAt(s, lat && spans.length ? lat + Math.sign(lat) * edgeOf(s) : lat, out); }
  /** Те саме, але lat – справжня відстань від осі, хоч яка тут ширина */
  function axisAt(s, lat, out) {
    const f = mod(s, L) / ds, i = Math.floor(f) % n, j = (i + 1) % n, t = f - Math.floor(f), h = lerp(ring.h[i], ring.h[i + 1], t);
    out.x = lerp(ring.x[i], ring.x[j], t) + Math.cos(h) * lat; out.z = lerp(ring.z[i], ring.z[j], t) - Math.sin(h) * lat; out.y = lerp(ring.y[i], ring.y[j], t); out.h = h; out.k = ring.k[i]; return out;
  }
  /** Те саме, що surfaceKind, але в місті край дороги – асфальт: на кільці, на перехрестях і бічних вулицях */
  const groundKind = (x, z) => { const k = surfaceKind(x, z); if (k !== 'shoulder') return k; const r = nearestRing(x, z, 14); if (r && inStreet(r.s) && (r.dist <= SHOULDER || !walkAt(r.s, r.lat))) return 'asphalt'; if (hubs.some(h => h.city && h.near(x, z, 8) && h.edge(x, z) <= 2.1)) return 'asphalt'; return branches.some(f => { if (!inStreet(f.s)) return false; const { u, b } = local(f, x, z); return Math.abs(u) <= SHOULDER && b > SHOULDER && b < f.len; }) ? 'asphalt' : k; };
  return { ring, hubs, hubAt, hubTop, hubGap, turnGap, armEdge, armAt, onBend, hubWalk, hubEnd, armW, hubFlat: HUB_FLAT, pockets, pocketAt, pocketW, nearBranch, sites, sides, lotEdge, branches, crossings, controls, network, noPass, zones, bridges, bridgeAt, spans, edgeAt: edgeOf, axisAt, plazas, plazaAt, plazaLocal, campusAt, reserve, wide, reserved, widen, plazaSkirt: SKIRT, plazaFall: FALL, walkEdge: WALK, paveY: PAVE, L, at, nearestRing, nearestRoad, route, ribbonHeight, walkAt, strips, stripW, bermAt, stripEnd: END, taper: TAPER, wayside, influence, surfaceKind: groundKind, streets, inStreet, asphalt: ASPHALT, limitAt, legAt, local, inYard, wrapD, yardPath: YARD_PATH, fc: FC, map, base, rivers, fields, exits, onExit };
}
