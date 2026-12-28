// Збирач геометрії машини: три набори – paint (лак, колір дає instanceColor), rest (усе інше) і glass (скло й ковпаки фар).
import * as THREE from 'three';

const lin = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
export const rgb = hex => [lin((hex >> 16 & 255) / 255), lin((hex >> 8 & 255) / 255), lin((hex & 255) / 255)];
/** Матеріали: колір, шорсткість, металевість */
export const MAT = {
  tyre: { col: rgb(0x2a2928), rough: 0.92, metal: 0 }, plastic: { col: rgb(0x1a1b1c), rough: 0.72, metal: 0 }, gloss: { col: rgb(0x08090a), rough: 0.12, metal: 0 }, rubber: { col: rgb(0x111213), rough: 0.8, metal: 0 },
  chrome: { col: rgb(0xd4d7da), rough: 0.14, metal: 1 }, satin: { col: rgb(0xb4b8bc), rough: 0.34, metal: 1 }, alloy: { col: rgb(0xc3c6c9), rough: 0.3, metal: 0.9 }, alloyDark: { col: rgb(0x3a3d41), rough: 0.42, metal: 0.8 }, disc: { col: rgb(0x8c8a86), rough: 0.36, metal: 0.9 }, iron: { col: rgb(0x3a3633), rough: 0.7, metal: 0.4 },
  well: { col: rgb(0x0a0a0b), rough: 1, metal: 0 }, under: { col: rgb(0x121212), rough: 1, metal: 0 }, seat: { col: rgb(0x2e3033), rough: 0.97, metal: 0 }, seatLight: { col: rgb(0x585b5e), rough: 0.97, metal: 0 }, dash: { col: rgb(0x1b1c1e), rough: 0.97, metal: 0 }, skin: { col: rgb(0x9c7257), rough: 0.75, metal: 0 }, hair: { col: rgb(0x231a14), rough: 0.9, metal: 0 }, shirt: { col: rgb(0x39495a), rough: 0.9, metal: 0 }, coat: { col: rgb(0x5a3a34), rough: 0.9, metal: 0 },
  bowl: { col: rgb(0x9da1a5), rough: 0.2, metal: 0.95 }, bowlDark: { col: rgb(0x26282b), rough: 0.3, metal: 0.6 }, lens: { col: rgb(0xdfe4e8), rough: 0.12, metal: 0 }, bulb: { col: rgb(0x4a5156), rough: 0.03, metal: 0.25 }, red: { col: rgb(0x8f0f12), rough: 0.16, metal: 0 }, redCap: { col: rgb(0x7d0f12), rough: 0.14, metal: 0 }, redDark: { col: rgb(0x3c0507), rough: 0.25, metal: 0.2 }, amber: { col: rgb(0xb5591a), rough: 0.2, metal: 0 }, white: { col: rgb(0xe6e6e2), rough: 0.35, metal: 0 }, grey: { col: rgb(0x7b7f83), rough: 0.5, metal: 0.2 },
  galv: { col: rgb(0x8d9296), rough: 0.45, metal: 0.7 }, frame: { col: rgb(0x202225), rough: 0.7, metal: 0.2 }, plate: { col: [1, 1, 1], rough: 0.4, metal: 0 }, curtain: { col: rgb(0x8a7f70), rough: 0.95, metal: 0 },
  grain: { col: rgb(0xa98c55), rough: 0.9, metal: 0 }, dome: { col: rgb(0x6e3809), rough: 0.35, metal: 0 }, signal: { col: rgb(0xe8490f), rough: 0.5, metal: 0 }, ivory: { col: rgb(0xc9c1a8), rough: 0.5, metal: 0 }
};
/** Скло: колір і непрозорість */
export const GLASS = { tint: { col: [0.006, 0.009, 0.009], a: 0.5 }, dark: { col: [0.004, 0.005, 0.006], a: 0.74 }, clear: { col: [0.02, 0.02, 0.02], a: 0.05 }, red: { col: [0.34, 0.006, 0.008], a: 0.6 }, amber: { col: [0.5, 0.16, 0.01], a: 0.5 }, smoke: { col: [0.02, 0.02, 0.02], a: 0.25 } };

class Part {
  constructor() { this.pos = []; this.nor = []; this.col = []; this.lamp = []; this.rm = []; this.uv = []; this.surf = []; this.idx = []; this.n = 0; }
  v(x, y, z, nx, ny, nz, st, flip) {
    this.pos.push(x, y, z); this.nor.push(nx, ny, nz); const c = st.col, k = st.k ?? 1; this.col.push(c[0] * k, c[1] * k, c[2] * k, st.a ?? 1); const l = st.lamp ?? 0; this.lamp.push(flip && (l === 3 || l === 4) ? 7 - l : l);
    this.rm.push(st.rough ?? 0.5, st.metal ?? 0); this.uv.push(0.98, 0.02); this.surf.push(0.3, 0); return this.n++;
  }
}
export class Soup {
  /** L – довжина: z рахується від носа, у геометрії нуль посередині машини */
  constructor(L) { this.half = L / 2; this.paint = new Part(); this.rest = new Part(); this.glass = new Part(); }
  /** Трикутники оболонки. st – стиль або функція(вершина, бік: 1 – правий, −1 – лівий) → стиль; у стилі paint: k – затінення, seam – відстань до зазору, dust – пил; uv – точка атласу (лак із написом) */
  mesh(to, V, T, st, { mirror = true, flip = false, shift = null } = {}) {
    const P = this[to]; for (const m of mirror ? [1, -1] : [1]) {
      const map = new Map(), at = i => { let j = map.get(i); if (j === undefined) { const v = V[i], s = typeof st === 'function' ? st(v, m) : st, f = flip ? -1 : 1, d = shift ? shift(v) : null; j = P.v(m * (v[0] + (d ? d[0] : 0)), v[1] + (d ? d[1] : 0), v[2] + (d ? d[2] : 0) - this.half, m * v[3] * f, v[4] * f, v[5] * f, s, m < 0); if (s.seam !== undefined) { P.surf[j * 2] = s.seam; P.surf[j * 2 + 1] = s.dust; } if (s.uv) { P.uv[j * 2] = s.uv[0]; P.uv[j * 2 + 1] = s.uv[1]; P.mapped = true; } map.set(i, j); } return j; };
      for (const [a, b, c] of T) (m > 0) !== flip ? P.idx.push(at(a), at(b), at(c)) : P.idx.push(at(a), at(c), at(b));
    } return this;
  }
  /** Чотирикутник за точками проти годинникової; нормаль спільна або своя в кожної вершини */
  quad(to, p, st, { n = null, mirror = true, uv = null } = {}) {
    const P = this[to]; for (const m of mirror ? [1, -1] : [1]) {
      let N = n; if (!N) { const u = [0, 1, 2].map(i => p[1][i] - p[0][i]), v = [0, 1, 2].map(i => p[3][i] - p[0][i]), w = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(...w) || 1; N = w.map(x => x / l); }
      const k = p.map((q, i) => { const e = Array.isArray(N[0]) ? N[i] : N, j = P.v(m * q[0], q[1], q[2] - this.half, m * e[0], e[1], e[2], Array.isArray(st) ? st[i] : st, m < 0); if (uv) { P.uv[j * 2] = uv[i][0]; P.uv[j * 2 + 1] = uv[i][1]; } return j; });
      m > 0 ? P.idx.push(k[0], k[1], k[2], k[0], k[2], k[3]) : P.idx.push(k[0], k[2], k[1], k[0], k[3], k[2]);
    } return this;
  }
  /** Готова геометрія three. at – центр (z від носа), rot – кути, scale */
  geo(to, g, st, { at = [0, 0, 0], rot = null, scale = null, mirror = true, order = 'YXZ' } = {}) {
    const M = new THREE.Matrix4().compose(new THREE.Vector3(...at), new THREE.Quaternion().setFromEuler(new THREE.Euler(...(rot ?? [0, 0, 0]), order)), new THREE.Vector3(...(scale ?? [1, 1, 1]))), N = new THREE.Matrix3().getNormalMatrix(M), p = g.attributes.position, q = g.attributes.normal, a = new THREE.Vector3(), b = new THREE.Vector3(), P = this[to];
    const ix = g.index ? g.index.array : Array.from({ length: p.count }, (_, i) => i);
    for (const m of mirror ? [1, -1] : [1]) {
      const base = P.n; for (let i = 0; i < p.count; i++) { a.fromBufferAttribute(p, i).applyMatrix4(M); b.fromBufferAttribute(q, i).applyMatrix3(N).normalize(); P.v(m * a.x, a.y, a.z - this.half, m * b.x, b.y, b.z, typeof st === 'function' ? st(a, b) : st, m < 0); }
      for (let i = 0; i < ix.length; i += 3) m > 0 ? P.idx.push(base + ix[i], base + ix[i + 1], base + ix[i + 2]) : P.idx.push(base + ix[i], base + ix[i + 2], base + ix[i + 1]);
    } g.dispose(); return this;
  }
  box(to, st, w, h, l, x, y, z, o = {}) { return this.geo(to, o.r ? bevelBox(w, h, l, o.r) : new THREE.BoxGeometry(w, h, l), st, { ...o, at: [x, y, z] }); }
  cyl(to, st, r, len, axis, x, y, z, o = {}) { const g = new THREE.CylinderGeometry(r, o.r2 ?? r, len, o.seg ?? 12, 1, !!o.open); if (axis === 'x') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2); return this.geo(to, g, st, { ...o, at: [x, y, z] }); }
  tube(to, st, pts, r, o = {}) { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), !!o.closed, 'catmullrom', o.tension ?? 0.3); return this.geo(to, new THREE.TubeGeometry(c, o.n ?? pts.length * 2, r, o.seg ?? 5, !!o.closed), st, o); }
  /** Стрічка вздовж краю отвору: від кривої вглиб. edge – пари вершин, to(v) – друга точка */
  wall(part, V, edge, far, st, { mirror = true, out = false } = {}) {
    for (const [i, j] of edge) { const a = V[i], b = V[j], c = far(b), d = far(a), p = [a, b, c, d].map(q => [q[0], q[1], q[2]]); this.quad(part, out ? [p[1], p[0], p[3], p[2]] : p, st, { mirror }); } return this;
  }
  /** Спинка атласу: прямокутник з розгорткою uv [u0, v0, u1, v1] */
  decal(p, uv, st, o = {}) { return this.quad('rest', p, st, { mirror: false, ...o, uv: [[uv[0], uv[1]], [uv[2], uv[1]], [uv[2], uv[3]], [uv[0], uv[3]]] }); }
  /**
   * Зшити лак: де довге ребро лежить уздовж кількох коротких, його трикутник ділиться в тих самих точках. Інакше після удару краї розходяться й у щілину видно нутро.
   */
  seal(to = 'paint') {
    const P = this[to], S = { pos: 3, nor: 3, col: 4, lamp: 1, rm: 2, uv: 2, surf: 2 }, key = i => [0, 1, 2].map(k => Math.round(P.pos[i * 3 + k] * 1e4)).join(), id = new Map(), W = [], at = i => (W[i] ??= (id.has(key(i)) ? id.get(key(i)) : (id.set(key(i), i), i))), X = (i, k) => P.pos[i * 3 + k];
    // трикутники-голки (нижчі за 1,5 мм) ховають довге ребро від зшивання: без них шов видно
    const len = (a, b) => Math.hypot(X(a, 0) - X(b, 0), X(a, 1) - X(b, 1), X(a, 2) - X(b, 2)), keep = []; for (let i = 0; i < P.idx.length; i += 3) { const [a, b, c] = P.idx.slice(i, i + 3), l = [len(a, b), len(b, c), len(c, a)], h = (l[0] + l[1] + l[2]) / 2, area = Math.sqrt(Math.max(0, h * (h - l[0]) * (h - l[1]) * (h - l[2]))); if (2 * area > 0.0015 * Math.max(...l)) keep.push(a, b, c); } P.idx = keep;
    for (let pass = 0; pass < 8; pass++) {
      const E = new Map(), edge = (a, b) => (at(a) < at(b) ? at(a) + '_' + at(b) : at(b) + '_' + at(a)); for (let i = 0; i < P.idx.length; i += 3) for (let k = 0; k < 3; k++) { const e = edge(P.idx[i + k], P.idx[i + (k + 1) % 3]); E.set(e, (E.get(e) ?? 0) + 1); }
      const rim = new Set(); for (const [e, n] of E) if (n === 1) for (const v of e.split('_')) rim.add(+v); let cut = 0;
      for (let i = 0, end = P.idx.length; i < end; i += 3) for (let k = 0; k < 3; k++) {
        const a = P.idx[i + k], b = P.idx[i + (k + 1) % 3], c = P.idx[i + (k + 2) % 3]; if (at(a) === at(b) || E.get(edge(a, b)) !== 1) continue; const d = [0, 1, 2].map(q => X(b, q) - X(a, q)), L = d[0] ** 2 + d[1] ** 2 + d[2] ** 2; if (L < 4e-4) continue; let hit = -1, best = 1;
        for (const v of rim) { if (v === at(a) || v === at(b) || v === at(c)) continue; const r = [0, 1, 2].map(q => X(v, q) - X(a, q)), t = (r[0] * d[0] + r[1] * d[1] + r[2] * d[2]) / L; if (t > 0.02 && t < best && t < 0.98 && Math.hypot(r[0] - t * d[0], r[1] - t * d[1], r[2] - t * d[2]) < Math.min(0.012, 0.002 + 0.04 * Math.sqrt(L))) { hit = v; best = t; } }
        if (hit < 0) continue; const j = P.n++; for (const [n, w] of Object.entries(S)) for (let q = 0; q < w; q++) P[n].push(n === 'pos' ? X(hit, q) : P[n][a * w + q] + (P[n][b * w + q] - P[n][a * w + q]) * best); W[j] = hit;
        P.idx[i] = a; P.idx[i + 1] = j; P.idx[i + 2] = c; P.idx.push(j, b, c); cut++; break;
      }
      if (!cut) break;
    } return this;
  }
  geometry(to) {
    const P = this[to]; if (!P.idx.length) return null; const g = new THREE.BufferGeometry(), A = (n, a, k) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)); A('position', P.pos, 3); A('normal', P.nor, 3); A('color', P.col, 4); A('lamp', P.lamp, 1);
    if (to === 'paint') { A('surf', P.surf, 2); if (P.mapped) A('uv', P.uv, 2); } else { A('rm', P.rm, 2); A('uv', P.uv, 2); } g.setIndex(P.n > 65535 ? new THREE.Uint32BufferAttribute(P.idx, 1) : new THREE.Uint16BufferAttribute(P.idx, 1)); return g;
  }
  get tris() { return (this.paint.idx.length + this.rest.idx.length + this.glass.idx.length) / 3; }
}

/** Коробка з фаскою r: плоскі грані, зрізані ребра з плавними нормалями (44 трикутники) */
export function bevelBox(w, h, l, r) {
  const X = w / 2, Y = h / 2, Z = l / 2, pos = [], nor = [], idx = []; r = Math.min(r, X * 0.98, Y * 0.98, Z * 0.98); const put = (p, n) => { pos.push(...p); nor.push(...n); return pos.length / 3 - 1; }, c = {};
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) c[[sx, sy, sz]] = [put([sx * X, sy * (Y - r), sz * (Z - r)], [sx, 0, 0]), put([sx * (X - r), sy * Y, sz * (Z - r)], [0, sy, 0]), put([sx * (X - r), sy * (Y - r), sz * Z], [0, 0, sz])];
  const f = (a, b, d, e) => { const P = i => [pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2]], A = P(a), B = P(b), D = P(d), u = B.map((v, i) => v - A[i]), v = D.map((q, i) => q - A[i]), n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], g = e === undefined ? [a, b, d] : [a, b, d, e], m = [0, 0, 0]; for (const i of g) for (let k = 0; k < 3; k++) m[k] += pos[i * 3 + k]; const ok = n[0] * m[0] + n[1] * m[1] + n[2] * m[2] > 0; ok ? idx.push(a, b, d) : idx.push(a, d, b); if (e !== undefined) ok ? idx.push(a, d, e) : idx.push(a, e, d); };
  for (const s of [-1, 1]) { f(c[[s, -1, -1]][0], c[[s, 1, -1]][0], c[[s, 1, 1]][0], c[[s, -1, 1]][0]); f(c[[-1, s, -1]][1], c[[1, s, -1]][1], c[[1, s, 1]][1], c[[-1, s, 1]][1]); f(c[[-1, -1, s]][2], c[[1, -1, s]][2], c[[1, 1, s]][2], c[[-1, 1, s]][2]); }
  for (const a of [-1, 1]) for (const b of [-1, 1]) { f(c[[-1, a, b]][1], c[[1, a, b]][1], c[[1, a, b]][2], c[[-1, a, b]][2]); f(c[[a, -1, b]][0], c[[a, 1, b]][0], c[[a, 1, b]][2], c[[a, -1, b]][2]); f(c[[a, b, -1]][0], c[[a, b, 1]][0], c[[a, b, 1]][1], c[[a, b, -1]][1]); for (const d of [-1, 1]) f(...c[[a, b, d]]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); return g;
}
