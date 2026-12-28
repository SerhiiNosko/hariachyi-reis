// Сітки полотна, під'їздів, закруглень і дворів. Геометрія збігається з roads.ribbonHeight.
import * as THREE from 'three';
import { ASPHALT, DECK_HALF, FILLET, SHOULDER, SPUR, TOE, YARD, drop } from './roads.js';

const LATS = [-TOE, -SHOULDER, -ASPHALT, 0, ASPHALT, SHOULDER, TOE];
/** aRoad = (зміщення від осі, пікет s, тип розмітки, 0 насип | 1 міст | 2 під'їзд | 3 закруглення) */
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

/** Тип осьової лінії на пікеті: 0 – 1.5 переривчаста, 1 – 1.1 суцільна, 2 – немає (перехрестя), 3 – 1.6 наближення до суцільної */
export function markAt(roads, s) {
  const { ring, noPass, L } = roads, i = Math.floor((((s % L) + L) % L) / ring.ds);
  for (const c of roads.controls) { const d = Math.abs(roads.wrapD(s, c.s)); if (d < (c.kind === 'light' ? 26 : c.kind === 'crosswalk' ? 4 : 19)) return 2; }
  if (noPass[i % ring.n]) return 1;
  for (let q = 1, m = Math.round(54 / ring.ds); q <= m; q += 3) if (noPass[(i + q) % ring.n] || noPass[(i - q + ring.n) % ring.n]) return 3;
  return 0;
}

export function buildRoadGeometries(roads) {
  const { ring } = roads, out = [], CH = 128, dash = Math.round(roads.L / 12) * 12 / roads.L;   // цілих періодів розмітки на коло
  // межі ділянок: кожні 256 м і на краях мостів
  const cuts = new Set([ring.n]); for (let i = 0; i < ring.n; i += CH) cuts.add(i); for (const b of roads.bridges) { cuts.add(b.i0); cuts.add(b.i1); }
  /** Найближчий з'їзд у поле з боку side: aExit = (пікет у мітках, зсув на метр углиб, 1 – є) */
  const exitAt = (s, side) => { let b = null, d = 24; for (const t of roads.exits) if (t.side === side) { const q = Math.abs(roads.wrapD(t.s, s)); if (q < d) { d = q; b = t; } } return b ? [s * dash + roads.wrapD(b.s, s) * dash, b.k, 1] : [0, 0, 0]; };
  const list = [...cuts].sort((a, b) => a - b);
  for (let q = 0; q + 1 < list.length; q++) {
    const i0 = list[q], i1 = list[q + 1], deck = !!roads.bridgeAt((i0 + i1) / 2 * ring.ds), st = new Strip(); let SEC = 2; for (let i = i0; i < i1; i++) if (Math.abs(ring.k[i % ring.n]) > 1 / 58) SEC = 1;   // круті повороти – удвічі дрібніша сітка
    for (let i = i0; i <= i1; i += SEC) {
      const k = i % ring.n, h = ring.h[k], c = Math.cos(h), s = Math.sin(h), grade = (ring.y[(k + 1) % ring.n] - ring.y[(k + ring.n - 1) % ring.n]) / (2 * ring.ds), mark = markAt(roads, (i + SEC / 2) * ring.ds);
      const ex = deck ? null : [exitAt(i * ring.ds, -1), exitAt(i * ring.ds, 1)]; if (ex) st.e ??= [];
      for (let j = 0; j < 7; j++) {
        if (ex) st.e.push(...ex[j < 3 ? 0 : 1]);
        const lat = deck ? Math.max(-SHOULDER, Math.min(SHOULDER, LATS[j])) : LATS[j], m = deck ? 0 : slopeAt[j] * Math.sign(lat);
        st.v(ring.x[k] + c * lat, ring.y[k] - (deck ? 0 : drop(lat)), ring.z[k] - s * lat, c * m + s * grade, 1, -s * m + c * grade, lat, i * ring.ds * dash, mark, deck ? 1 : 0);
      }
      if (i > i0) { const b = st.p.length / 3 - 7, a = b - 7; for (let j = deck ? 1 : 0; j < (deck ? 5 : 6); j++) { st.tri(a + j, a + j + 1, b + j); st.tri(b + j, a + j + 1, b + j + 1); } }
    }
    // торці полотна на мосту: узбіччя перед ним на 8 см нижче, щілину закриває вертикальна кромка
    if (deck) for (const i of [i0, i1]) { const k = i % ring.n, h = ring.h[k], c = Math.cos(h), s = Math.sin(h), e = i === i0 ? 1 : -1, V = (l, y) => st.v(ring.x[k] + c * l, ring.y[k] + y, ring.z[k] - s * l, s * e, 0.6, c * e, l, i * ring.ds * dash, 2, 1); let q = null; for (const l of [-SHOULDER, -ASPHALT, ASPHALT, SHOULDER]) { const a = V(l, 0), b = V(l, -0.35); if (q) { const f = e > 0 ? [q[0], a, q[1], q[1], a, b] : [a, q[0], b, b, q[0], q[1]]; st.i.push(f[0], f[2], f[1], f[3], f[5], f[4]); } q = [a, b]; } }
    out.push(st.geometry());
  }
  // береги тротуарів, зупинок і яток: рівно та сама функція, що в roads.stripHeight
  for (const q of roads.strips) {
    const st = new Strip(), E = q.half + roads.taper, lats = [...new Set([...(q.kind === 'gravel' ? [4.95] : []), SHOULDER, 6.35, 7.3, 8.3, Math.min(q.flat, 9.2), q.flat, TOE, q.flat + 1.7, q.flat + roads.stripEnd])].sort((a, b) => a - b), o = {}; let prev = null;
    // ряди – рівно на зламах спаду, на самих спадах – частіше
    const br = [-E, -q.half, q.half, E]; for (const f of roads.branches) if (f.side === q.side) for (const d of [roads.fc + 1, roads.fc + 1 + roads.taper]) for (const e of [1, -1]) { const v = roads.wrapD(f.s + e * d, q.s); if (Math.abs(v) < E) br.push(v); }
    br.sort((a, b) => a - b); const rows = []; for (let i = 0; i + 1 < br.length; i++) { const a = br[i], l = br[i + 1] - a, m = Math.max(1, Math.ceil(l / (l < roads.taper + 0.1 ? 0.8 : 2))); for (let k = 0; k < m; k++) rows.push(a + l * k / m); } rows.push(E);
    for (const d of rows) {
      const s = q.s + d, w = roads.stripW(q, s); if (w <= 0 && !prev) continue;
      const row = lats.map(a => { roads.at(s, q.side * a, o); const y = o.y + roads.bermAt(q, w, a) + (q.kind === 'gravel' && a <= SHOULDER ? 0.012 * Math.min(1, 3 * w) - 0.01 * (w < 0.02) : 0), m = a > q.flat ? 0.4 * q.side : 0; return st.v(o.x, y, o.z, Math.cos(o.h) * m, 1, -Math.sin(o.h) * m, q.kind === 'gravel' && w > 0.4 && a <= q.flat ? 4.7 : Math.max(a, 7.5), 0, 2, 0); });
      if (prev) for (let j = 0; j + 1 < lats.length; j++) { st.tri(prev[j], prev[j + 1], row[j]); st.tri(row[j], prev[j + 1], row[j + 1]); } prev = w > 0 ? row : null;
    }
    out.push(st.geometry());
  }
  // під'їзди й другорядні дороги із закругленнями
  for (const site of roads.branches) {
    const st = new Strip(), FC = ASPHALT + FILLET, city = roads.inStreet(site.s) ? 0.25 : 0, V = (u, b, lat, slope, kind) => { const w = site.world(u, b), g = Math.sign(u) * slope; return st.v(w.x, site.at(b) - drop(lat), w.z, site.U[0] * g, 1, site.U[1] * g, u, b, site.yard ? 2 : site.len, kind + city); };
    const a = V(-ASPHALT, ASPHALT, 0, 0, 2), b = V(ASPHALT, ASPHALT, 0, 0, 2), c = V(ASPHALT, FC, 0, 0, 2), d = V(-ASPHALT, FC, 0, 0, 2); st.tri(a, b, c); st.tri(a, c, d);
    let prev = null; const rows = Math.ceil((site.len - FC) / 6);
    for (let q = 0; q <= rows; q++) { const v = FC + (site.len - FC) * q / rows, row = LATS.map((l, j) => V(l, v, l, slopeAt[j], 2)); if (prev) for (let j = 0; j < 6; j++) { st.tri(prev[j], prev[j + 1], row[j]); st.tri(row[j], prev[j + 1], row[j + 1]); } prev = row; }
    for (const sg of [-1, 1]) {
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
