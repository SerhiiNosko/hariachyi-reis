// Сітки полотна, під'їздів, закруглень і дворів. Геометрія збігається з roads.ribbonHeight.
import * as THREE from 'three';
import { ROUND } from './hubs.js';
import { ASPHALT, DECK_HALF, FILLET, SHOULDER, SPUR, TOE, YARD, drop } from './roads.js';

const LATS = [-TOE, -SHOULDER, -ASPHALT, 0, ASPHALT, SHOULDER, TOE];
/** aRoad = (зміщення від осі, пікет s, тип розмітки, 0 насип | 1 міст | 2 під'їзд | 3 закруглення | 4 вузол, узимку посипаний) */
class Strip {
  constructor() { this.p = []; this.n = []; this.a = []; this.i = []; this.e = null; }
  v(x, y, z, nx, ny, nz, lat, s, mark, kind) { this.p.push(x, y, z); const l = Math.hypot(nx, ny, nz); this.n.push(nx / l, ny / l, nz / l); this.a.push(lat, s, mark, kind); return this.p.length / 3 - 1; }
  tri(a, b, c) { const p = this.p, ux = p[3 * b] - p[3 * a], uz = p[3 * b + 2] - p[3 * a + 2], vx = p[3 * c] - p[3 * a], vz = p[3 * c + 2] - p[3 * a + 2]; uz * vx - ux * vz > 0 ? this.i.push(a, b, c) : this.i.push(a, c, b); }
  geometry() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3));
    g.setAttribute('aRoad', new THREE.Float32BufferAttribute(this.a, 4)); if (this.e) g.setAttribute('aExit', new THREE.Float32BufferAttribute(this.e, 3)); g.setIndex(this.i); g.computeBoundingSphere(); return g;
  }
}
const slopeAt = [0.405, 0.2, 0.02, 0, 0.02, 0.2, 0.405];
/** Поперечник полотна: [зміщення від осі, бік, ухил, чи з'єднувати з наступним стовпчиком, внутрішня смуга]. SPLIT – де є 2 + 2: зовнішні половини розсунуто, між ними дві внутрішні смуги, у них зсув іде від лінії між попутними смугами до осі */
const COLS = LATS.map((l, j) => [l, Math.sign(l), slopeAt[j], j < 6, false]);
const SPLIT = [...COLS.slice(0, 3), [0, -1, 0, false, false], [0, 1, 0, true, false], ...COLS.slice(4), [0, -1, 0, true, true], [1, -1, 0, false, true], [1, 1, 0, true, true], [0, 1, 0, false, true]];

/** Тип осьової лінії на пікеті: 0 – 1.5 переривчаста, 1 – 1.1 суцільна, 2 – немає (перехрестя), 3 – 1.6 наближення до суцільної */
export function markAt(roads, s) {
  const { ring, noPass, L } = roads, i = Math.floor((((s % L) + L) % L) / ring.ds);
  for (const c of roads.controls) { if (c.hub) continue; const d = Math.abs(roads.wrapD(s, c.s)); if (d < (c.kind === 'light' ? 26 : c.kind === 'crosswalk' ? 4 : 19)) return 2; }
  if (roads.edgeAt(s) > 4.3) return 0;      // 2 + 2: переривчаста між попутними смугами
  if (noPass[i % ring.n]) return 1;
  for (let q = 1, m = Math.round(54 / ring.ds); q <= m; q += 3) if (noPass[(i + q) % ring.n] || noPass[(i - q + ring.n) % ring.n]) return 3;
  return 0;
}

/**
 * Полотно вузла: сітка 2,5 м, трикутники розрізано рівно там, де змінюється покриття (край асфальту, узбіччя, підошва) і де починаються плечі.
 * Зсув lat = 4,25 + відстань до краю – той самий, що й у закруглень, тож шейдер один.
 */
function buildHub(roads, h) {
  const st = new Strip(), G = 2.5, R = h.r + 2, m = Math.ceil(R / G), E = roads.hubEnd(h), cut = h.city ? [0, SHOULDER - ASPHALT, 6.35 - ASPHALT, 9.6 - ASPHALT, E] : [0, SHOULDER - ASPHALT, E], IN = 13.9, seen = new Map();
  const node = (x, z) => ({ x, z, e: h.edge(x, z), r: Math.hypot(x - h.x, z - h.z) }), mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, e: a.e + (b.e - a.e) * t, r: a.r + (b.r - a.r) * t });
  /** Частина многокутника, де f(p) ≤ 0 */
  const clip = (P, f) => { const q = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], fa = f(a), fb = f(b); if (fa <= 0) q.push(a); if (fa < 0 !== fb < 0 && fa !== 0 && fb !== 0) q.push(mix(a, b, fa / (fa - fb))); } return q; };
  const slope = e => e <= 0 ? 0 : e <= SHOULDER - ASPHALT ? 0.04 : h.city && e < 9.6 - ASPHALT ? 0 : 0.4, D = 0.5;
  const put = (p, mid) => { const key = `${Math.round(p.x * 500)},${Math.round(p.z * 500)},${mid}`; if (seen.has(key)) return seen.get(key); const e = Math.max(0, p.e), g = slope((cut[mid] + (mid ? cut[mid - 1] : 0)) / 2); let nx = 0, nz = 0; if (mid) { nx = (h.edge(p.x + D, p.z) - h.edge(p.x - D, p.z)) * g; nz = (h.edge(p.x, p.z + D) - h.edge(p.x, p.z - D)) * g; } const i = st.v(p.x, mid && h.city ? Math.min(h.y + 0.06, roads.hubTop(h, p.x, p.z, e)) : roads.hubTop(h, p.x, p.z, mid ? e : 0), p.z, nx, 1, nz, mid ? ASPHALT + e : Math.max(0, ASPHALT + p.e), 0, 2, h.city ? 4.25 : 4); seen.set(key, i); return i; };
  const inHub = h.caps.map(c => p => (p.x - c.x) * c.d[0] + (p.z - c.z) * c.d[1]), grid = []; for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) grid.push(node(h.x + i * G, h.z + j * G));
  for (let j = 0; j < 2 * m; j++) for (let i = 0; i < 2 * m; i++) {
    const k = j * (2 * m + 1) + i, a = grid[k], b = grid[k + 1], c = grid[k + 2 * m + 1], d = grid[k + 2 * m + 2]; if (Math.min(a.e, b.e, c.e, d.e) > E) continue;
    for (const T of [[a, b, d], [a, d, c]]) {
      let P = T; for (const f of inHub) { P = clip(P, f); if (P.length < 3) break; } if (P.length < 3) continue; if (h.round) { P = clip(P, p => IN - p.r); if (P.length < 3) continue; }
      for (let q = 0; q < cut.length; q++) { const S = clip(q ? clip(P, p => cut[q - 1] - p.e) : P, p => p.e - cut[q]); for (let i = 1; i + 1 < S.length; i++) st.tri(put(S[0], q), put(S[i], q), put(S[i + 1], q)); }
    }
  }
  if (h.round) {   // острівець: низька смуга для причепа (заїзд 25 см), бордюр, газон клумби горбом
    const N = 72, rings = [[14.2, 0, 0], [ROUND.apron, 0, 0], [ROUND.apron - 0.25, 0.06, 0], [ROUND.island, 0.06, 0], [ROUND.island, 0.2, 1], [8, 0, 1], [4, 0, 1], [0.01, 0, 1]].map(([r, y, g]) => { const row = []; for (let i = 0; i <= N; i++) { const a = i / N * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), up = g ? 0.2 + 0.5 * (1 - (r / ROUND.island) ** 2) : y, k = g ? r / ROUND.island ** 2 : 0; row.push(st.v(h.x + c * r, h.y + up, h.z + s * r, c * k, 1, s * k, g ? TOE : 0, 0, 2, 4)); } return row; });
    for (let q = 0; q + 1 < rings.length; q++) if (q !== 3) for (let i = 0; i < N; i++) { st.tri(rings[q][i], rings[q][i + 1], rings[q + 1][i]); st.tri(rings[q + 1][i], rings[q][i + 1], rings[q + 1][i + 1]); }
  }
  return st.geometry();
}

export function buildRoadGeometries(roads) {
  const { ring } = roads, out = [], CH = 128, dash = Math.round(roads.L / 12) * 12 / roads.L;   // цілих періодів розмітки на коло
  // межі ділянок: кожні 256 м і на краях мостів
  const cuts = new Set([ring.n]); for (let i = 0; i < ring.n; i += CH) cuts.add(i); for (const b of roads.bridges) { cuts.add(b.i0); cuts.add(b.i1); }
  const holes = roads.hubs.flatMap(h => h.i0 < 0 ? [[h.i0 + ring.n, ring.n], [0, h.i1]] : h.i1 > ring.n ? [[h.i0, ring.n], [0, h.i1 - ring.n]] : [[h.i0, h.i1]]); for (const q of holes) { cuts.add(q[0]); cuts.add(q[1]); }   // у вузлах полотно своє
  /** Найближчий з'їзд у поле з боку side: aExit = (пікет у мітках, зсув на метр углиб, 1 – є) */
  const exitAt = (s, side) => { let b = null, d = 24; for (const t of roads.exits) if (t.side === side) { const q = Math.abs(roads.wrapD(t.s, s)); if (q < d) { d = q; b = t; } } return b ? [s * dash + roads.wrapD(b.s, s) * dash, b.k, 1] : [0, 0, 0]; };
  const list = [...cuts].sort((a, b) => a - b);
  for (let q = 0; q + 1 < list.length; q++) {
    const i0 = list[q], i1 = list[q + 1]; if (holes.some(v => i0 >= v[0] && i1 <= v[1])) continue; const deck = !!roads.bridgeAt((i0 + i1) / 2 * ring.ds), st = new Strip(); let split = false; for (let i = i0; i <= i1; i++) if (roads.edgeAt(i * ring.ds) > 0) split = true; const C = split ? SPLIT : COLS, M = C.length; let SEC = 2; for (let i = i0; i < i1; i++) if (Math.abs(ring.k[i % ring.n]) > 1 / 58) SEC = 1;   // круті повороти – удвічі дрібніша сітка
    for (let i = i0; i <= i1; i += SEC) {
      const k = i % ring.n, h = ring.h[k], c = Math.cos(h), s = Math.sin(h), grade = (ring.y[(k + 1) % ring.n] - ring.y[(k + ring.n - 1) % ring.n]) / (2 * ring.ds), mark = markAt(roads, (i + SEC / 2) * ring.ds);
      const ex = deck ? null : [exitAt(i * ring.ds, -1), exitAt(i * ring.ds, 1)]; if (ex) st.e ??= [];
      const W = split ? roads.edgeAt(i * ring.ds) : 0;
      for (let j = 0; j < M; j++) {
        const [l, sg, slope, , inner] = C[j]; if (ex) st.e.push(...(inner ? [0, 0, 0] : ex[sg < 0 ? 0 : 1]));
        const lat = inner ? -sg * (W > 4.3 ? W : Math.min(W, 3.2)) * l : deck ? Math.max(-SHOULDER, Math.min(SHOULDER, l)) : l, x = inner ? sg * W * (1 - l) : lat + sg * W, m = deck ? 0 : slope * sg;
        st.v(ring.x[k] + c * x, ring.y[k] - (deck || inner ? 0 : drop(lat)), ring.z[k] - s * x, c * m + s * grade, 1, -s * m + c * grade, lat, i * ring.ds * dash, mark, deck ? 1 : 0);
      }
      if (i > i0) { const b = st.p.length / 3 - M, a = b - M; for (let j = 0; j < M; j++) { if (!C[j][3] || deck && (Math.abs(C[j][0]) === TOE || C[j + 1][0] === TOE)) continue; st.tri(a + j, a + j + 1, b + j); st.tri(b + j, a + j + 1, b + j + 1); } }
    }
    // торці полотна на мосту: узбіччя перед ним на 8 см нижче, щілину закриває вертикальна кромка
    if (deck) for (const i of [i0, i1]) { const k = i % ring.n, h = ring.h[k], c = Math.cos(h), s = Math.sin(h), e = i === i0 ? 1 : -1, W = roads.edgeAt(i * ring.ds), V = (l, y) => st.v(ring.x[k] + c * (l + Math.sign(l) * W), ring.y[k] + y, ring.z[k] - s * (l + Math.sign(l) * W), s * e, 0.6, c * e, l, i * ring.ds * dash, 2, 1); let q = null; for (const l of [-SHOULDER, -ASPHALT, ASPHALT, SHOULDER]) { const a = V(l, 0), b = V(l, -0.35); if (q) { const f = e > 0 ? [q[0], a, q[1], q[1], a, b] : [a, q[0], b, b, q[0], q[1]]; st.i.push(f[0], f[2], f[1], f[3], f[5], f[4]); } q = [a, b]; } }
    out.push(st.geometry());
  }
  // береги тротуарів, зупинок і яток: рівно та сама функція, що в roads.stripHeight
  // місця для розвороту: той самий асфальт, що й у вузлах, без колій і розмітки
  for (const q of roads.strips) if (q.kind === 'pocket') {
    const st = new Strip(), E = q.half + q.taper, o = {}; let prev = null;
    for (const d of [...[0, 1, 2, 3, 4, 5, 6].map(i => -E + i * q.taper / 7), ...Array.from({ length: 29 }, (_, i) => -q.half + i * q.half / 14), ...[1, 2, 3, 4, 5, 6, 7].map(i => q.half + i * q.taper / 7)]) {
      const s = q.s + d, w = roads.stripW(q, s), p = ASPHALT + (q.pave - ASPHALT) * w, row = [3.9, ASPHALT, ASPHALT + (p - ASPHALT) * 0.1, (ASPHALT + p) / 2, p, p + 1.2, p + 4].map(a => { roads.at(s, q.side * a, o); const m = (a > p + 1.2 ? 0.4 : 0.02) * q.side; return st.v(o.x, o.y + (a < ASPHALT ? 0.004 : roads.bermAt(q, w, a) + 0.006), o.z, Math.cos(o.h) * m, 1, -Math.sin(o.h) * m, Math.max(0, ASPHALT + a - p), 0, 2, 4); });
      if (prev) for (let i = 0; i + 1 < row.length; i++) { st.tri(prev[i], prev[i + 1], row[i]); st.tri(row[i], prev[i + 1], row[i + 1]); } prev = row;
    }
    out.push(st.geometry());
  }
  for (const q of roads.strips) if (q.kind !== 'pocket') {
    const st = new Strip(), E = q.half + roads.taper, lats = [...new Set([...(q.kind === 'gravel' ? [4.95] : []), SHOULDER, 6.35, 7.3, 8.3, Math.min(q.flat, 9.2), q.flat, TOE, q.flat + 1.7, q.flat + roads.stripEnd])].sort((a, b) => a - b), o = {}; let prev = null;
    // ряди – рівно на зламах спаду, на самих спадах – частіше
    const br = [-E, -q.half, q.half, E]; for (const [c, d0, city] of [...roads.branches.filter(f => f.side === q.side && !f.hub).map(f => [f.s, roads.fc + 1]), ...roads.hubs.map(h => [h.s, h.city ? h.half : h.half + 1, h.city])]) for (const d of city ? [d0, d0 - 0.02] : [d0, d0 + roads.taper]) for (const e of [1, -1]) { const v = roads.wrapD(c + e * d, q.s); if (Math.abs(v) < E) br.push(v); }
    br.sort((a, b) => a - b); const rows = []; for (let i = 0; i + 1 < br.length; i++) { const a = br[i], l = br[i + 1] - a, m = Math.max(1, Math.ceil(l / (l < roads.taper + 0.1 ? 0.8 : 2))); for (let k = 0; k < m; k++) rows.push(a + l * k / m); } rows.push(E);
    for (const d of rows) {
      const s = q.s + d, w = roads.stripW(q, s); if (w <= 0 && !prev) continue;
      const row = lats.map(a => { roads.at(s, q.side * a, o); const y = o.y + roads.bermAt(q, w, a) + (q.kind === 'gravel' && a <= SHOULDER ? 0.012 * Math.min(1, 3 * w) - 0.01 * (w < 0.02) : 0), m = a > q.flat ? 0.4 * q.side : 0; return st.v(o.x, y, o.z, Math.cos(o.h) * m, 1, -Math.sin(o.h) * m, q.kind === 'gravel' && w > 0.4 && a <= q.flat ? 4.7 : Math.max(a, 7.5), 0, 2, 0); });
      if (prev) for (let j = 0; j + 1 < lats.length; j++) { st.tri(prev[j], prev[j + 1], row[j]); st.tri(row[j], prev[j + 1], row[j + 1]); } prev = w > 0 ? row : null;
    }
    out.push(st.geometry());
  }
  for (const h of roads.hubs) out.push(buildHub(roads, h));
  // під'їзди й другорядні дороги із закругленнями
  for (const site of roads.branches) {
    const st = new Strip(), FC = ASPHALT + FILLET, city = roads.inStreet(site.s) ? 0.25 : 0, end = site.len + (site.end?.tail ?? 0), V = (u, b, lat, slope, kind) => { const on = b > site.len && site.end, w = on ? roads.armAt(site, b, u) : site.world(u, b), g = Math.sign(u) * slope, U = on ? [Math.cos(w.heading), -Math.sin(w.heading)] : site.U; return st.v(w.x, site.at(b) - drop(lat), w.z, U[0] * g, 1, U[1] * g, u, b, site.yard ? 2 : end * (site.hub || site.end?.tail ? 1.6 : 1), kind + city); };        // плече вузла йде далі за край карти, тож асфальт на ньому не обривається
    const hub = site.hub, from = hub ? hub.tan : FC; if (!hub) { const a = V(-ASPHALT, ASPHALT, 0, 0, 2), b = V(ASPHALT, ASPHALT, 0, 0, 2), c = V(ASPHALT, FC, 0, 0, 2), d = V(-ASPHALT, FC, 0, 0, 2); st.tri(a, b, c); st.tri(a, c, d); }
    if (site.pave) for (const sg of [-1, 1]) {      // берег тротуару вздовж міського плеча: той самий профіль, що й у смуг кільця
      const F = roads.hubFlat, Q = { flat: F }, lats = [SHOULDER, 6.35, 7.3, 8.3, 9.2, F, TOE, F + 1.7, F + roads.stripEnd], { from: b0, to: b1 } = site.pave, steps = []; let last = null; for (let b = b0; b < b1 - 0.01; b += 6) steps.push(b); for (let i = 0; i <= 10; i++) steps.push(b1 + roads.taper * i / 10);
      for (const b of steps) { const w = roads.armW(site, b), row = lats.map(a => { const p = site.world(sg * a, b), m = a > F ? 0.4 * sg : 0; return st.v(p.x, site.at(b) + roads.bermAt(Q, w, a), p.z, site.U[0] * m, 1, site.U[1] * m, Math.max(a, 7.5), 0, 2, 0); }); if (last) for (let j = 0; j + 1 < row.length; j++) { st.tri(last[j], last[j + 1], row[j]); st.tri(row[j], last[j + 1], row[j + 1]); } last = row; }
    }
    if (site.end) {      // розворотний майданчик: той самий асфальт, що й у кишенях траси
      const { b: mid, half, taper, pave } = site.end, E = half + taper; for (const sg of [-1, 1]) { let last = null;
        for (const d of [...[0, 1, 2, 3, 4, 5, 6].map(i => -E + i * taper / 7), ...Array.from({ length: 11 }, (_, i) => -half + i * half / 5), ...[1, 2, 3, 4, 5, 6, 7].map(i => half + i * taper / 7)]) {
          const v = mid + d, p = roads.armEdge(site, v), row = [3.9, ASPHALT, ASPHALT + (p - ASPHALT) * 0.1, p, p + 2, p + TOE - ASPHALT].map((a, i) => { const w = site.world(sg * a, v), m = (i > 4 ? 0.4 : 0.02) * sg; return st.v(w.x, site.at(v) - drop(Math.max(ASPHALT, Math.min(TOE, a - p + ASPHALT))) + 0.01, w.z, site.U[0] * m, 1, site.U[1] * m, Math.max(0, ASPHALT + a - p), 0, 2, 4); });
          if (last) for (let i = 0; i + 1 < row.length; i++) { st.tri(last[i], last[i + 1], row[i]); st.tri(row[i], last[i + 1], row[i + 1]); } last = row;
        } }
    }
    let prev = null; const rows = Math.ceil((end - from) / 6);
    for (let q = 0; q <= rows; q++) { const v = from + (end - from) * q / rows, row = LATS.map((l, j) => V(l, v, l, slopeAt[j], 2)); if (prev) for (let j = 0; j < 6; j++) { st.tri(prev[j], prev[j + 1], row[j]); st.tri(row[j], prev[j + 1], row[j + 1]); } prev = row; }
    if (!hub) for (const sg of [-1, 1]) {
      const K = V(sg * ASPHALT, ASPHALT, 0, 0, 3); let last = null;
      for (let q = 0; q <= 16; q++) {
        const t = Math.PI / 2 * q / 16, cs = Math.cos(t), sn = Math.sin(t), row = [0, SHOULDER - ASPHALT, TOE - ASPHALT].map((off, j) => {
          const r = FILLET - off, u = sg * (FC - cs * r), v = FC - sn * r, w = site.world(u, v), m = [0.02, 0.2, 0.405][j], nu = sg * cs * m, nb = sn * m;
          return st.v(w.x, site.y - drop(ASPHALT + off), w.z, site.U[0] * nu + site.V[0] * nb, 1, site.U[1] * nu + site.V[1] * nb, sg * (ASPHALT + off), v, 2, 3 + city);
        });
        if (last) { st.tri(K, last[0], row[0]); for (let j = 0; j < 2; j++) { st.tri(last[j], last[j + 1], row[j]); st.tri(row[j], last[j + 1], row[j + 1]); } }
        last = row;
      }
    }
    // майданчик біля бічної дороги: асфальт без розмітки, край і укіс – ті самі, що на закругленнях (зміщення 0 → 4,25 → 6,25 → 10)
    for (const [u0, u1, b0, b1] of site.lot ?? []) {
      const P = (u, b, lat, y) => { const w = site.world(u, b); return st.v(w.x, y, w.z, 0, 1, 0, lat, b, 2, 3); }, I = 3, y = site.y;
      const ring = (d, lat, drop) => [[u0 - d, b0 - d], [u1 + d, b0 - d], [u1 + d, b1 + d], [u0 - d, b1 + d]].map(([u, b]) => P(u, b, lat, y - drop));
      const a = ring(-I, 0, 0); st.tri(a[0], a[1], a[2]); st.tri(a[0], a[2], a[3]); let p = a;
      for (const [d, lat] of [[0, ASPHALT], [1.2, SHOULDER], [YARD.skirt, TOE]]) { const q = ring(d, lat, Math.max(0, d) * 0.4); for (let k = 0; k < 4; k++) { const m = (k + 1) % 4; st.tri(p[k], p[m], q[k]); st.tri(q[k], p[m], q[m]); } p = q; }
    }
    out.push(st.geometry());
  }
  return out;
}

/** Плита двору з укосом; aRoad = (u, v від воріт, номер сайта, відстань за край) */
export function buildYardGeometry(site) {
  const st = new Strip(), { u0, u1, v0, v1, skirt } = YARD, R = [];
  const P = (u, b, y, nu, nb, e) => { const w = site.world(u, b); return st.v(w.x, y, w.z, site.U[0] * nu + site.V[0] * nb, 1, site.U[1] * nu + site.V[1] * nb, u, b - SPUR, site.idx, e); };
  const y = site.y, q = [P(u0, v0, y, 0, 0, 0), P(u1, v0, y, 0, 0, 0), P(u1, v1, y, 0, 0, 0), P(u0, v1, y, 0, 0, 0)]; st.tri(q[0], q[1], q[2]); st.tri(q[0], q[2], q[3]);
  const C = [[u0, v0], [u1, v0], [u1, v1], [u0, v1]], N = [[0, -1], [1, 0], [0, 1], [-1, 0]], S = [[-1, -1], [1, -1], [1, 1], [-1, 1]];
  for (let k = 0; k < 4; k++) {
    const A = C[k], B = C[(k + 1) % 4], n = N[k], sa = S[k], sb = S[(k + 1) % 4], nu = n[0] * 0.4, nb = n[1] * 0.4;
    const a = P(...A, y, nu, nb, 0), b = P(...B, y, nu, nb, 0), c = P(B[0] + sb[0] * skirt, B[1] + sb[1] * skirt, y - skirt * 0.4, nu, nb, skirt), d = P(A[0] + sa[0] * skirt, A[1] + sa[1] * skirt, y - skirt * 0.4, nu, nb, skirt);
    st.tri(a, b, c); st.tri(a, c, d);
  }
  return st.geometry();
}
export { DECK_HALF };

/** Смуга вузла, де відстань до краю асфальту від e0 до e1: опуклі многокутники [{ x, z, e }, …] у межах тротуару */
export function hubBand(roads, h, e0, e1) {
  const G = 2.5, m = Math.ceil((h.r + 2) / G), out = [], node = (x, z) => ({ x, z, e: h.edge(x, z), w: roads.hubWalk(h, x, z) }), mix = (a, b, t) => ({ x: a.x + (b.x - a.x) * t, z: a.z + (b.z - a.z) * t, e: a.e + (b.e - a.e) * t, w: a.w + (b.w - a.w) * t });
  const clip = (P, f) => { const q = []; for (let i = 0; i < P.length; i++) { const a = P[i], b = P[(i + 1) % P.length], fa = f(a), fb = f(b); if (fa <= 0) q.push(a); if (fa < 0 !== fb < 0 && fa !== 0 && fb !== 0) q.push(mix(a, b, fa / (fa - fb))); } return q; };
  const cuts = [...h.caps.map((c, i) => p => (p.x - c.x) * c.d[0] + (p.z - c.z) * c.d[1] + (i > 1 && !h.city ? roads.taper : 0)), p => e0 - p.e, p => p.e - e1], grid = []; for (let j = -m; j <= m; j++) for (let i = -m; i <= m; i++) grid.push(node(h.x + i * G, h.z + j * G));
  for (let j = 0; j < 2 * m; j++) for (let i = 0; i < 2 * m; i++) { const k = j * (2 * m + 1) + i, a = grid[k], b = grid[k + 1], c = grid[k + 2 * m + 1], d = grid[k + 2 * m + 2]; if (Math.min(a.e, b.e, c.e, d.e) > e1 || Math.max(a.e, b.e, c.e, d.e) < e0) continue;
    for (const T of [[a, b, d], [a, d, c]]) { let P = T; for (const f of cuts) { P = clip(P, f); if (P.length < 3) break; } if (P.length > 2) out.push(P); } }
  return out;
}
