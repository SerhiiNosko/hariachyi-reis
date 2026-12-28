// Руки водія. Рукавиця – одне суцільне тіло: поле відстаней (кістки пальців, долоня, шви) перетворюємо на сітку один раз під час завантаження.
// Пальці самі згинаються, доки не торкнуться обода, тож хват точний за будь-якої товщини керма. Розкрита кисть – ті самі вершини, повернуті в суглобах (morph).
// Система кисті: початок на осі обода, X – від центра керма назовні, Y – уздовж обода (великий палець), Z – до водія.
import * as THREE from 'three';
import { rng } from './kit.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
const sm = (a, b, v) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t); };
const smin = (a, b, k) => { const h = Math.max(k - Math.abs(a - b), 0) / k; return Math.min(a, b) - h * h * k * 0.25; };

const PHI = 0.42, BETA = 0.62;                      // де долоня торкається обода й наскільки кисть лежить навскіс
/** Відстань від осі обода (коло радіуса RIM, центр керма в x = −RIM). */
export const rimDistance = (x, y, z, RIM) => { const q = Math.hypot(x + RIM, y) - RIM; return Math.hypot(q, z); };

/** Кістки кисті: суглоби в хваті й кути згину, за якими її можна розкрити. */
export function handPose(RIM, R) {
  const n = V(Math.cos(PHI), 0, Math.sin(PHI)), t = V(Math.sin(PHI), 0, -Math.cos(PHI)), y = V(0, 1, 0);
  const h = y.clone().multiplyScalar(Math.sin(BETA)).addScaledVector(t, Math.cos(BETA)), k = y.clone().multiplyScalar(Math.cos(BETA)).addScaledVector(t, -Math.sin(BETA));
  const C = n.clone().multiplyScalar(R + 0.0135), at = (a, b, c) => C.clone().addScaledVector(h, a).addScaledVector(k, b).addScaledVector(n, c);
  const wrist = at(-0.070, -0.002, 0.004), axis = h.clone().cross(n).negate().normalize();     // навколо axis палець згинається до долоні
  const dir = a => h.clone().multiplyScalar(Math.cos(a)).addScaledVector(n, -Math.sin(a)), q = V(0, 0, 0);
  const touch = (A, a, L, r) => { let m = 9; const d = dir(a); for (let i = 2; i <= 10; i++) { q.copy(A).addScaledVector(d, L * i / 10); m = Math.min(m, rimDistance(q.x, q.y, q.z, RIM) - R - r); } return m; };
  const F = [[0.011, 0.0315, 0.043, 0.027, 0.021, 0.0106], [0.015, 0.0105, 0.047, 0.030, 0.022, 0.0108], [0.012, -0.0110, 0.043, 0.028, 0.022, 0.0103], [0.004, -0.0310, 0.034, 0.021, 0.020, 0.0092]].map(([a, b, l1, l2, l3, r]) => {
    const p = [at(a, b, 0)], ang = [], L = [l1, l2, l3], lim = [1.5, 1.85, 1.2]; let a0 = 0.1;
    for (let i = 0; i < 3; i++) { let g = a0; const rr = r * (1 - 0.07 * i) - 0.0006; while (g < a0 + lim[i] && touch(p[i], g + 0.01, L[i], rr) > 0) g += 0.01; ang.push(g); p.push(p[i].clone().addScaledVector(dir(g), L[i])); a0 = g; }
    return { p, ang, r, base: at(-0.052, b * 0.52, 0) };
  });
  const on = (phi, yy, off) => V(Math.cos(phi) * (R + off), yy, Math.sin(phi) * (R + off));
  const thumb = { p: [at(-0.050, 0.021, -0.006), on(1.36, 0.020, 0.0170), on(1.62, 0.053, 0.0135), on(1.78, 0.079, 0.0112)], r: [0.0165, 0.0142, 0.0124, 0.0106] };
  for (const p of thumb.p.slice(1)) p.x -= p.y * p.y / (2 * RIM);          // обід заокруглюється – палець за ним
  return { n, h, k, axis, wrist, F, thumb, C, cuff: V(0.10, -0.86, 0.50).normalize() };
}

/** Поле відстаней рукавиці в хваті. Повертає функцію d(x,y,z); у ній же – шви, складки й відбиток обода. */
export function gloveField(P, RIM, R) {
  const caps = [], cap = (a, b, r0, r1) => { const d = b.clone().sub(a), l2 = d.lengthSq(); caps.push({ x: a.x, y: a.y, z: a.z, dx: d.x, dy: d.y, dz: d.z, i: 1 / l2, L: Math.sqrt(l2), r0, dr: r1 - r0 }); return caps.length - 1; };
  const { n, h, k, wrist: W, cuff } = P; let S = 0;
  const D = (i, x, y, z) => { const c = caps[i], a = x - c.x, b = y - c.y, e = z - c.z, t = (a * c.dx + b * c.dy + e * c.dz) * c.i, u = t < 0 ? 0 : t > 1 ? 1 : t; S = t * c.L; return Math.hypot(a - c.dx * u, b - c.dy * u, e - c.dz * u) - c.r0 - c.dr * u; };
  const meta = P.F.map(f => cap(f.base, f.p[0], 0.0125, f.r + 0.0022)), ph = P.F.map(f => [0, 1, 2].map(i => cap(f.p[i], f.p[i + 1].clone().lerp(f.p[i], i === 2 ? 0.2 : 0), f.r * (1.05 - 0.05 * i), f.r * (0.99 - 0.055 * i))));
  const T = P.thumb, th = [0, 1, 2].map(i => cap(T.p[i], T.p[i + 1], T.r[i], T.r[i + 1])), heel = cap(P.C.clone().addScaledVector(h, -0.052).addScaledVector(k, -0.020), P.C.clone().addScaledVector(h, -0.016).addScaledVector(k, -0.030), 0.0165, 0.0125);
  const end = W.clone().addScaledVector(cuff, 0.006), wr = [-1, 1].map(s => cap(W.clone().addScaledVector(k, s * 0.0075).addScaledVector(h, 0.012), end.clone().addScaledVector(k, s * 0.0075), 0.0228, 0.0232));
  const hash = (a, b, c) => { let q = Math.imul(a, 374761393) ^ Math.imul(b, 668265263) ^ Math.imul(c, 2147483647); q = Math.imul(q ^ (q >>> 13), 1274126177); return ((q ^ (q >>> 16)) >>> 0) / 4294967296; };
  const noise = (x, y, z) => { const a = Math.floor(x), b = Math.floor(y), c = Math.floor(z); let u = x - a, v = y - b, w = z - c; u *= u * (3 - 2 * u); v *= v * (3 - 2 * v); w *= w * (3 - 2 * w); const L = (p, q, t) => p + (q - p) * t; return L(L(L(hash(a, b, c), hash(a + 1, b, c), u), L(hash(a, b + 1, c), hash(a + 1, b + 1, c), u), v), L(L(hash(a, b, c + 1), hash(a + 1, b, c + 1), u), L(hash(a, b + 1, c + 1), hash(a + 1, b + 1, c + 1), u), v), w); };
  const g = q => Math.exp(-q * q), info = { finger: -1, seam: 0, cuff: 0, thumb: 0, patch: 0, back: 0, T: 0, H: 0 };
  function field(x, y, z, detail = true) {
    let palm = D(meta[0], x, y, z); for (let i = 1; i < 4; i++) palm = smin(palm, D(meta[i], x, y, z), 0.011); palm = smin(palm, D(heel, x, y, z), 0.016);
    let wa = D(wr[0], x, y, z); const ws = S; wa = smin(wa, D(wr[1], x, y, z), 0.012);
    const t0 = D(th[0], x, y, z), t1 = D(th[1], x, y, z), s1 = S, t2 = D(th[2], x, y, z), s2 = S, thumb = smin(smin(t0, t1, 0.008), t2, 0.004);
    let fin = 9, second = 9, fi = 0, fs = 0, fb = 0;
    for (let i = 0; i < 4; i++) { const a = D(ph[i][0], x, y, z), sa = S, b = D(ph[i][1], x, y, z), sb = S, c = D(ph[i][2], x, y, z), sc = S, d = smin(smin(a, b, 0.0035), c, 0.0035); if (d < fin) { second = fin; fin = d; fi = i; fb = a < b ? (a < c ? 0 : 2) : b < c ? 1 : 2; fs = [sa, sb, sc][fb]; } else if (d < second) second = d; }
    const body = smin(smin(palm, wa, 0.014), thumb, 0.012), fingers = smin(fin, second, 0.0012); let d = smin(body, fingers, 0.007);
    if (detail && d < 0.006) {
      let q = 0, seam = 0; const onF = sm(0.003, -0.002, fin - body), onT = sm(0.002, -0.004, thumb - Math.min(palm, wa));
      if (onF > 0) {                               // складки на суглобах і шов уздовж пальця
        const c = caps[ph[fi][fb]], lj = fb === 0 ? Math.abs(fs - c.L) : fb === 2 ? Math.abs(fs) : Math.min(Math.abs(fs), Math.abs(fs - c.L)), u = Math.max(0, Math.min(1, fs / c.L)), vx = x - c.x - c.dx * u, vy = y - c.y - c.dy * u, vz = z - c.z - c.dz * u, vk = vx * k.x + vy * k.y + vz * k.z, vn = Math.hypot(vx, vy, vz);
        q += onF * 0.00030 * Math.cos(lj * 2 * PI / 0.0046) * g(lj / 0.0055); const o = (Math.abs(vk) / vn - 0.86) * vn, w = g(o / 0.0009) * onF; q -= 0.0006 * w; seam = Math.max(seam, w); }
      if (onT > 0) { const lj = Math.min(Math.abs(s1), Math.abs(s2)); q += onT * 0.00026 * Math.cos((lj + 0.0012 * noise(x * 120, y * 120, z * 120)) * 2 * PI / 0.0058) * g(lj / 0.0065); }
      const jt = g((thumb - Math.min(palm, wa) + 0.0015) / 0.0013), jf = g((fin - body) / 0.0012); q += 0.0006 * jt + 0.0004 * jf; seam = Math.max(seam, jt * 0.8, jf * 0.6);
      const rx = x - P.C.x, ry = y - P.C.y, rz = z - P.C.z, H = rx * h.x + ry * h.y + rz * h.z, K = rx * k.x + ry * k.y + rz * k.z, N = rx * n.x + ry * n.y + rz * n.z;
      if (N > 0.004 && onT < 0.5) for (const m of [0.021, 0, -0.021]) { const w = g((K - m * (1 + H * 4)) / 0.0011) * sm(-0.040, -0.030, H) * sm(0.004, -0.006, H); q -= 0.0008 * w; seam = Math.max(seam, w); }   // три рубчики на тильному боці
      const TT = thumb - Math.min(palm, wa), pz = sm(-0.050, -0.046, H) * (1 - onF), pw = (g((TT + 0.0085) / 0.0010) + g((TT - 0.0085) / 0.0010)) * pz; info.patch = sm(-0.0092, -0.0078, TT) * sm(0.0092, 0.0078, TT) * pz; info.T = TT; info.H = H; q -= 0.0005 * pw + 0.0003 * info.patch; seam = Math.max(seam, pw * 0.7);
      const cu = sm(-0.004, 0.004, ws - 0.004) * sm(0.004, -0.002, wa - Math.min(palm, thumb)); q += cu * (0.0007 * Math.sin(ws * 2 * PI / 0.0052) * sm(0.030, 0.024, ws)); info.cuff = cu * sm(0.003, 0.006, ws);
      const bk = sm(0.0005, 0.0030, N) * sm(0.0085, 0.0110, TT) * sm(0.0015, 0.0040, fin - body), be = g((TT - 0.0095) / 0.0013) * sm(0, 0.003, N) * sm(0.002, 0.005, fin - body); const hem = sm(-0.043, -0.046, H) * (1 - onF); info.back = Math.max(bk, hem); q -= hem * 0.0006 * Math.sin(H * 2 * PI / 0.0045) + 0.0006 * g((H + 0.0435) / 0.0012) * (1 - onF) * (N > -0.02 ? 1 : 0); q += 0.0005 * be - 0.0004 * bk; seam = Math.max(seam, be * 0.9);   // тильний бік – темна тканина, решта – шкіра
      q -= (0.0006 - 0.0002 * bk) * (noise(x * 60, y * 60, z * 60) - 0.5) + 0.0003 * (noise(x * 210 + 7, y * 210, z * 210) - 0.5);
      d += q; info.seam = seam; info.finger = onF > 0.5 ? fi : -1; info.thumb = onT;
    }
    const rim = R + 0.0003 - rimDistance(x, y, z, RIM); return -smin(-d, -rim, 0.0025);      // шкіра сплющується об обід, а не проходить крізь нього
  }
  field.info = info; field.bones = { ph, th, caps, body: [...meta, heel, ...wr], D: (i, x, y, z) => { const d = D(i, x, y, z); return [d, S]; } }; return field;
}

/** Сітка нульового рівня поля (surface nets): спершу грубі блоки, далі лише ті, де проходить поверхня. */
export function netMesh(f, lo, hi, step) {
  const B = 4, n = [0, 1, 2].map(i => Math.ceil((hi[i] - lo[i]) / step / B) * B + 1), [nx, ny, nz] = n, val = new Float32Array(nx * ny * nz).fill(1), id = (i, j, l) => (l * ny + j) * nx + i, X = i => lo[0] + i * step, Y = j => lo[1] + j * step, Z = l => lo[2] + l * step, reach = step * B * 0.9 + 0.003;
  const done = new Uint8Array(val.length), blocks = [];
  for (let l = 0; l < nz - 1; l += B) for (let j = 0; j < ny - 1; j += B) for (let i = 0; i < nx - 1; i += B) { const c = f(X(i + B / 2), Y(j + B / 2), Z(l + B / 2), false); if (Math.abs(c) < reach) blocks.push([i, j, l]); else if (c < 0) for (let a = 0; a < B; a++) for (let b = 0; b < B; b++) for (let e = 0; e < B; e++) if (!done[id(i + a, j + b, l + e)]) val[id(i + a, j + b, l + e)] = -1; }
  for (const [i, j, l] of blocks) for (let c = 0; c <= B; c++) for (let b = 0; b <= B; b++) for (let a = 0; a <= B; a++) { const q = id(i + a, j + b, l + c); if (!done[q]) { done[q] = 1; val[q] = f(X(i + a), Y(j + b), Z(l + c)); } }
  const cell = new Int32Array(val.length).fill(-1), pos = [], idx = [], corner = [0, 1, nx, nx + 1, nx * ny, nx * ny + 1, nx * ny + nx, nx * ny + nx + 1], E = [[0, 1], [2, 3], [4, 5], [6, 7], [0, 2], [1, 3], [4, 6], [5, 7], [0, 4], [1, 5], [2, 6], [3, 7]];
  for (const [bi, bj, bl] of blocks) for (let l = bl; l < bl + B; l++) for (let j = bj; j < bj + B; j++) for (let i = bi; i < bi + B; i++) {
    const o = id(i, j, l); let s = 0; for (let c = 0; c < 8; c++) if (val[o + corner[c]] < 0) s |= 1 << c; if (s === 0 || s === 255) continue;
    let x = 0, y = 0, z = 0, m = 0; for (const [a, b] of E) { const va = val[o + corner[a]], vb = val[o + corner[b]]; if (va < 0 === vb < 0) continue; const t = va / (va - vb); x += (a & 1) + ((b & 1) - (a & 1)) * t; y += (a >> 1 & 1) + ((b >> 1 & 1) - (a >> 1 & 1)) * t; z += (a >> 2) + ((b >> 2) - (a >> 2)) * t; m++; }
    cell[o] = pos.length / 3; pos.push(X(i) + x / m * step, Y(j) + y / m * step, Z(l) + z / m * step);
  }
  const quad = (a, b, c, d, flip) => { if (a < 0 || b < 0 || c < 0 || d < 0) return; flip ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); };
  for (const [bi, bj, bl] of blocks) for (let l = bl; l < bl + B; l++) for (let j = bj; j < bj + B; j++) for (let i = bi; i < bi + B; i++) {
    const o = id(i, j, l), v = val[o] < 0; if (j && l && v !== val[o + 1] < 0) quad(cell[o - nx - nx * ny], cell[o - nx * ny], cell[o - nx], cell[o], !v); if (i && l && v !== val[o + nx] < 0) quad(cell[o - 1 - nx * ny], cell[o - 1], cell[o - nx * ny], cell[o], !v); if (i && j && v !== val[o + nx * ny] < 0) quad(cell[o - 1 - nx], cell[o - nx], cell[o - 1], cell[o], !v);
  }
  return { pos, idx };
}

const COL = { hide: new THREE.Color(0x565a5d), dark: new THREE.Color(0x3d4247), knit: new THREE.Color(0x24272b), thread: new THREE.Color(0xc79a58) };
/** Геометрія правої рукавиці: хват + три цілі morph, що розкривають пальці. */
export function gloveGeometry(RIM, R, step, stitched = true) {
  const P = handPose(RIM, R), f = gloveField(P, RIM, R), e = 0.0007, { pos, idx } = netMesh(f, [-0.062, -0.150, -0.078], [0.092, 0.112, 0.150], step), N = pos.length / 3, nor = new Float32Array(N * 3), col = new Float32Array(N * 3), c = new THREE.Color();
  const grad = (x, y, z, q) => { const a = f(x + e, y - e, z - e), b = f(x - e, y - e, z + e), d = f(x - e, y + e, z - e), g = f(x + e, y + e, z + e); q.set(a - b - d + g, -a - b + d + g, -a + b - d + g).normalize(); return q; }, q = V(0, 0, 0);
  for (let i = 0; i < N; i++) {
    let x = pos[i * 3], y = pos[i * 3 + 1], z = pos[i * 3 + 2]; grad(x, y, z, q); const d = Math.max(-step, Math.min(step, f(x, y, z))); x = pos[i * 3] -= q.x * d; y = pos[i * 3 + 1] -= q.y * d; z = pos[i * 3 + 2] -= q.z * d; grad(x, y, z, q); nor.set([q.x, q.y, q.z], i * 3);
    f(x, y, z); const { seam, cuff, finger, thumb, patch, back } = f.info, rel = (x - P.C.x) * P.n.x + (z - P.C.z) * P.n.z, inner = finger >= 0 || thumb > 0.5 ? 0 : sm(-0.002, -0.006, rel);
    const ao = Math.min(1, 0.32 + 0.4 * Math.max(0, f(x + q.x * 0.005, y + q.y * 0.005, z + q.z * 0.005, false)) / 0.005 + 0.4 * Math.max(0, f(x + q.x * 0.014, y + q.y * 0.014, z + q.z * 0.014, false)) / 0.014);
    const w = 0.88 + 0.24 * (Math.sin(x * 90 + y * 47) * Math.sin(z * 71 - y * 33) * 0.5 + 0.5); c.copy(COL.hide).lerp(COL.dark, Math.max(inner * 0.8, patch)).multiplyScalar(w * (1 - 0.45 * seam)).lerp(COL.knit, Math.max(cuff * 0.9, back)).multiplyScalar(ao); col.set([c.r, c.g, c.b], i * 3);
  }
  const G = { pos, nor: Array.from(nor), col: Array.from(col), idx };
  if (stitched) threads(G, P, f, grad);
  return { geo: morphed(G, P, f), P, field: f };
}
/** Нитка вздовж рубчиків: дрібні стібки, посаджені на поверхню. */
function threads(G, P, f, grad) {
  const q = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0), put = p => { for (let i = 0; i < 6; i++) { grad(p.x, p.y, p.z, q); p.addScaledVector(q, -f(p.x, p.y, p.z)); } grad(p.x, p.y, p.z, q); return p.addScaledVector(q, 0.0001); };
  const line = (fn, L) => { const n = Math.round(L / 0.0046); for (let i = 0; i < n; i++) { put(fn((i + 0.2) / n, a)); put(fn((i + 0.8) / n, b)); const d = b.clone().sub(a), l = d.length(); if (l > 0.007) continue; d.normalize(); const s = d.clone().cross(q).normalize(), o = G.pos.length / 3; for (const e of [a, b]) for (const [u, v] of [[-1, 0], [0, 1], [1, 0]]) { G.pos.push(e.x + s.x * u * 0.0006 + q.x * v * 0.0006, e.y + s.y * u * 0.0006 + q.y * v * 0.0006, e.z + s.z * u * 0.0006 + q.z * v * 0.0006); G.nor.push(q.x * 0.7 + s.x * u * 0.6, q.y * 0.7 + s.y * u * 0.6, q.z * 0.7 + s.z * u * 0.6); G.col.push(COL.thread.r, COL.thread.g, COL.thread.b); } G.idx.push(o, o + 3, o + 1, o + 1, o + 3, o + 4, o + 1, o + 4, o + 2, o + 2, o + 4, o + 5); } };
  // край накладки між великим і вказівним пальцями: стібки йдуть лінією сталої відстані
  const T = p => { f(p.x, p.y, p.z); return f.info.T; }, gT = V(0, 0, 0), edge = (val, H, o) => { o.copy(P.C).addScaledVector(P.h, H).addScaledVector(P.k, 0.030).addScaledVector(P.n, val > 0 ? 0.012 : 0.002); for (let i = 0; i < 14; i++) { put(o); const c = T(o), e = 0.0006; gT.set(T(b1.set(o.x + e, o.y, o.z)) - c, T(b1.set(o.x, o.y + e, o.z)) - c, T(b1.set(o.x, o.y, o.z + e)) - c).divideScalar(e); o.addScaledVector(gT, -Math.max(-0.004, Math.min(0.004, (c - val) / Math.max(0.2, gT.lengthSq())))); f(o.x, o.y, o.z); o.addScaledVector(P.h, (H - f.info.H) * 0.5); } return o; }, b1 = V(0, 0, 0);
  line((t, o) => edge(0.0072, -0.042 + 0.046 * t, o), 0.05); line((t, o) => edge(-0.0072, -0.040 + 0.066 * t, o), 0.07);
  for (const m of [0.021, 0, -0.021]) for (const s of [-1, 1]) line((t, o) => { const H = -0.034 + 0.034 * t; return o.copy(P.C).addScaledVector(P.h, H).addScaledVector(P.k, m * (1 + H * 4) + s * 0.0021).addScaledVector(P.n, 0.016); }, 0.036);
}
/** Розкрити кисть на частку o: кожна вершина їде за своєю фалангою. */
function morphed(G, P, f) {
  const N = G.pos.length / 3, geo = new THREE.BufferGeometry(), { ph, th, body, caps, D } = f.bones, bind = [], Q = new THREE.Quaternion(), p = V(0, 0, 0), a = V(0, 0, 0), b = V(0, 0, 0), T = P.thumb.p;
  const chains = [...ph, th].map(c => ({ c, L: c.map(q => caps[q].L) }));
  for (let i = 0; i < N; i++) {
    const x = G.pos[i * 3], y = G.pos[i * 3 + 1], z = G.pos[i * 3 + 2]; let best = 9, who = 0, along = 0, own = 9;
    chains.forEach(({ c, L }, j) => { let from = 0; for (let s = 0; s < 3; s++) { const [d, S] = D(c[s], x, y, z); if (d < best) { best = d; who = j; along = from + Math.max(s ? 0 : -1, Math.min(L[s], S)); } from += L[s]; } });
    for (const b of body) own = Math.min(own, D(b, x, y, z)[0]); const L = chains[who].L, near = sm(0.003, -0.003, best - own), j0 = who === 4 ? 0.010 : 0.002; bind.push([who, sm(j0 - 0.008, j0 + 0.008, along) * near, sm(L[0] - 0.006, L[0] + 0.006, along) * near, sm(L[0] + L[1] - 0.006, L[0] + L[1] + 0.006, along) * near]);
  }
  // великий палець відходить від обода до водія й назовні
  const ta = V(0.92, 0, -0.38).normalize();
  const target = o => { const dp = new Float32Array(N * 3), dn = new Float32Array(N * 3), joints = [0, 1, 2, 3].map(j => { const F = P.F[j], A = F.ang, open = [0.12 - j * 0.02, 0.32, 0.45], w = [open[0] - A[0], open[1] - (A[1] - A[0]) + 0, open[2] - (A[2] - A[1])].map(v => Math.min(0, v) * o); return { c: F.p, ax: P.axis, w }; }); joints.push({ c: T, ax: ta, w: [0.34 * o, 0.20 * o, 0.08 * o] });
    for (let i = 0; i < N; i++) { const [who, w0, w1, w2] = bind[i], J = joints[who], W = [w0, w1, w2]; p.fromArray(G.pos, i * 3); a.fromArray(G.nor, i * 3);
      for (let s = 2; s >= 0; s--) if (W[s] > 0) { Q.setFromAxisAngle(J.ax, J.w[s] * W[s]); p.sub(J.c[s]).applyQuaternion(Q).add(J.c[s]); a.applyQuaternion(Q); }
      dp.set([p.x - G.pos[i * 3], p.y - G.pos[i * 3 + 1], p.z - G.pos[i * 3 + 2]], i * 3); dn.set([a.x - G.nor[i * 3], a.y - G.nor[i * 3 + 1], a.z - G.nor[i * 3 + 2]], i * 3); }
    return [dp, dn]; };
  geo.setAttribute('position', new THREE.Float32BufferAttribute(G.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(G.nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(G.col, 3)); geo.setIndex(G.idx);
  const M = [1 / 3, 2 / 3, 1].map(target); geo.morphTargetsRelative = true; geo.morphAttributes.position = M.map(m => new THREE.BufferAttribute(m[0], 3)); geo.morphAttributes.normal = M.map(m => new THREE.BufferAttribute(m[1], 3)); return geo;
}
/** Ліва рука – дзеркало правої (y → −y у системі кисті). */
export function mirrored(g) {
  const o = g.clone(), flip = a => { for (let i = 0; i < a.count; i++) a.setY(i, -a.getY(i)); }; flip(o.attributes.position); flip(o.attributes.normal); for (const k of ['position', 'normal']) o.morphAttributes[k].forEach(flip);
  const x = o.index; for (let i = 0; i < x.count; i += 3) { const a = x.getX(i); x.setX(i, x.getX(i + 1)); x.setX(i + 1, a); } return o;
}
/** Вага цілей morph для розкриття o = 0…1. */
export function openWeights(o, w) { const s = o * 3; w[0] = Math.max(0, 1 - Math.abs(s - 1)); w[1] = Math.max(0, 1 - Math.abs(s - 2)); w[2] = Math.max(0, s - 2); return w; }

/** Рукав куртки вздовж +Y (лікоть у нулі): складки, світловідбивна стрічка, манжет із підгином. */
export function sleeveGeometry(len, r0, r1, seg, cuff) {
  const r = rng(cuff ? 4 : 9), folds = [], C1 = new THREE.Color(0x26344c), C2 = new THREE.Color(0x1b263a), GR = new THREE.Color(0x72787a), YL = new THREE.Color(0x858d1c), IN = new THREE.Color(0x0b0e14), KN = new THREE.Color(0x24262a), pos = [], col = [], idx = [], c = new THREE.Color();
  for (let i = 0; i < 17; i++) { const near = i < 7 ? r() * 0.32 : i < 14 ? 0.50 + r() * 0.30 : 0.3 + r() * 0.3; folds.push([near * len, r() * 2 * PI, 0.006 + r() * 0.007, (r() - 0.5) * 0.9, (i < 14 ? 0.0036 : 0.002) * (0.6 + r() * 0.7), 0.8 + r()]); }
  const B0 = len - 0.110, B1 = len - 0.062, CF = len - 0.052, rows = [], row = (y, off, k, amp = 1) => rows.push([y, off, k, amp]);
  if (!cuff) for (let i = 0; i <= seg; i++) row(len * i / seg, 0, C1);
  else { const nB = Math.round(seg * B0 / len); for (let i = 0; i <= nB; i++) row(B0 * i / nB, 0, C1); for (const [a, b, k] of [[B0 + 0.0008, B0 + 0.010, YL], [B0 + 0.010, B1 - 0.010, GR], [B1 - 0.010, B1 - 0.0008, YL]]) for (let i = 0; i <= 3; i++) row(a + (b - a) * i / 3, 0.0009, k, 0.6); row(B1, -0.0002, C2, 0.6); row(CF - 0.002, -0.0012, C2, 0.6);
    for (const [d, o, k] of [[0, 0.0012, C1], [0.003, 0.0022, C1], [0.0050, 0.0024, C1], [0.0056, 0.0016, C2], [0.0064, 0.0024, C1], [0.020, 0.0026, C1], [0.036, 0.0024, C1], [0.0492, 0.0024, C1], [0.0498, 0.0016, C2], [0.0506, 0.0024, C1], [0.0560, 0.0022, C1], [0.0578, 0.0010, C1], [0.0584, -0.0006, C2], [0.0570, -0.0024, IN], [0.0490, -0.0036, IN], ...Array.from({ length: 13 }, (_, i) => [0.0490 + i * 0.0018, -0.0052 - i * 0.00012 + (i & 1 ? 0.0004 : -0.0004), KN]), [0.0716, -0.0072, IN], [0.060, -0.0085, IN]]) row(CF + d, o, k, 0.35); }
  const cols = Math.round(seg * 1.1); rows.unshift(...[1, 0.8, 0.5, 0.25].map(q => [-r0 * Math.sin(q * PI / 2) * 0.9, 0, C1, 0, Math.cos(q * PI / 2)]));
  rows.forEach(([y, off, k, amp, sh]) => { const t = Math.max(0, Math.min(1, y / len)), rr = r0 + (r1 - r0) * t ** 1.15; for (let i = 0; i < cols; i++) { const a = i / cols * 2 * PI; let d = 0; for (const [fy, fa, w, tilt, A, sp] of folds) { const u = (y - fy - tilt * Math.sin(a - fa) * 0.03) / w; if (u < -3 || u > 4) continue; const win = (0.5 + 0.5 * Math.cos(a - fa)) ** (1 + 2 * sp), v = u - 1.35; d += A * win * (Math.exp(-u * u) - 0.75 * Math.exp(-v * v)); }
    d *= amp; const R = (rr + off + d) * (sh ?? 1), flat = cuff ? 1 - 0.13 * t : 1; pos.push(Math.cos(a) * R, y, Math.sin(a) * R * flat); c.copy(k).multiplyScalar(Math.max(0.45, Math.min(1.25, 1 + d * 95))); col.push(c.r, c.g, c.b); } });
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < cols; i++) { const a = j * cols + i, b = j * cols + (i + 1) % cols; idx.push(a, a + cols, b, b, a + cols, b + cols); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}

/** Розклад перехоплення: t = 0…1 → [розкриття пальців, відхід від обода, шлях уздовж обода]. Спершу пальці, тоді рух. */
export const regrip = t => [sm(0, 0.30, t) * (1 - sm(0.70, 1, t)), sm(0.12, 0.42, t) * (1 - sm(0.58, 0.88, t)), sm(0.20, 0.80, t)];
export const LIFT = [0.030, 0.050];                                // назовні й до водія
const BASE = 0.50, FREE = 0.36, REACH = 0.80;

export function createHands({ group, wheel, mats, quality, RIM, R, DX }) {
  const id = quality.id, step = id === 'high' ? 0.0025 : id === 'medium' ? 0.0032 : 0.0046, seg = id === 'high' ? 52 : id === 'medium' ? 30 : 18, { geo, P } = gloveGeometry(RIM, R, step, id === 'high'), hands = [], LU = 0.31, LF = 0.265;
  const fg = sleeveGeometry(LF, 0.058, 0.0375, seg, true), ug = sleeveGeometry(LU, 0.070, 0.060, Math.round(seg * 0.6), false), UP = V(0, 1, 0);
  for (const m of [-1, 1]) {
    const hand = new THREE.Mesh(m > 0 ? geo : mirrored(geo), mats.glove), fore = new THREE.Mesh(fg, mats.cloth), upper = new THREE.Mesh(ug, mats.cloth); for (const o of [hand, fore, upper]) { o.matrixAutoUpdate = false; o.receiveShadow = true; o.castShadow = id === 'high' && o !== upper; o.frustumCulled = false; group.add(o); }
    const wrist = P.wrist.clone(), kx = P.k.clone(); if (m < 0) { wrist.y *= -1; kx.y *= -1; } const base = m > 0 ? BASE : PI - BASE; hands.push({ m, hand, fore, upper, wrist, kx, base, a: base, free: 0, from: base, to: 0, shoulder: V(DX + m * 0.215, 2.16, -3.56) });
  }
  const mt = new THREE.Matrix4(), w = V(0, 0, 0), d = V(0, 0, 0), e = V(0, 0, 0), s = V(0, 0, 0), x = V(0, 0, 0), z = V(0, 0, 0);
  const place = (node, from, to, ref) => { d.copy(to).sub(from).normalize(); x.copy(ref).addScaledVector(d, -ref.dot(d)).normalize(); z.crossVectors(x, d); node.matrix.makeBasis(x, d, z).setPosition(from); node.matrixWorldNeedsUpdate = true; };
  return {
    hands,
    update(dt, turn, dTurn) {
      wheel.updateMatrix();
      for (let i = 0; i < 2; i++) {
        const h = hands[i]; let open = 0, lift = 0;
        const rate = Math.min(1, Math.abs(dTurn) / Math.max(dt, 1e-3) / 6); if (h.free > 0) { h.free = Math.max(0, h.free - dt / (FREE - 0.16 * rate)); const [o, l, q] = regrip(1 - h.free); open = o; lift = l; h.a = h.from + (h.base + h.to - h.from) * q; }
        else { h.a += dTurn; const k = h.a - h.base; if (Math.abs(k) > 0.62 && hands[1 - i].free <= 0) { h.free = 1; h.from = h.a; h.to = -Math.sign(k) * 0.42; } else if (Math.abs(turn) < 0.12 && Math.abs(k) > 0.08) h.a -= k * Math.min(1, dt * 1.5); if (Math.abs(k) > REACH) { h.a = h.base + Math.sign(k) * REACH; open = 0.12; } }   // далі обід ковзає в долоні: руки не схрещуються
        const c = Math.cos(h.a), q = Math.sin(h.a), D = RIM + LIFT[0] * lift; mt.set(c, -q, 0, c * D, q, c, 0, q * D, 0, 0, 1, LIFT[1] * lift, 0, 0, 0, 1); h.hand.matrix.multiplyMatrices(wheel.matrix, mt); h.hand.matrixWorldNeedsUpdate = true; openWeights(open, h.hand.morphTargetInfluences);
        // лікоть донизу й назовні; якщо не дістає – плече подається вперед, рукав не тягнеться
        w.copy(h.wrist).applyMatrix4(h.hand.matrix); s.copy(h.shoulder); d.copy(w).sub(s); let L = d.length(); d.divideScalar(L); if (L > LU + LF - 0.01) { s.addScaledVector(d, L - LU - LF + 0.01); L = LU + LF - 0.01; }
        const a = (LU * LU - LF * LF + L * L) / (2 * L), b = Math.sqrt(Math.max(0, LU * LU - a * a)); e.set(h.m * 0.62, -1, 0.1); e.addScaledVector(d, -e.dot(d)).normalize().multiplyScalar(b).addScaledVector(d, a).add(s);
        z.copy(h.kx).transformDirection(h.hand.matrix); const ref = V(z.x, z.y, z.z); place(h.fore, e, w, ref); place(h.upper, s, e, UP);
      }
    },
    dispose() { fg.dispose(); ug.dispose(); for (const h of hands) h.hand.geometry.dispose(); }
  };
}
