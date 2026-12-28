// Поверхня кабіни: горизонтальні перерізи-«заокруглені прямокутники», що плавно змінюються з висотою.
// З тієї самої поверхні беруться лак, скло, внутрішня обшивка й усі накладки, тож нічого не розходиться.
import * as THREE from 'three';

const KEYS = [ // y, пів-ширина w, перед f, зад b, радіус переднього кута rf, опуклість лоба
  [0.30, 1.19, -4.98, -2.80, 0.30, 0.05], [0.42, 1.235, -5.08, -2.80, 0.30, 0.06], [0.70, 1.25, -5.12, -2.80, 0.30, 0.07], [1.06, 1.25, -5.12, -2.80, 0.29, 0.07], [1.12, 1.24, -5.09, -2.80, 0.28, 0.07],
  [1.50, 1.25, -5.09, -2.80, 0.28, 0.07], [1.74, 1.25, -5.07, -2.80, 0.28, 0.075], [2.30, 1.242, -4.995, -2.80, 0.29, 0.085], [2.93, 1.215, -4.885, -2.80, 0.31, 0.095],
  [3.03, 1.205, -4.83, -2.80, 0.34, 0.10], [3.22, 1.18, -4.62, -2.80, 0.40, 0.12], [3.42, 1.14, -4.30, -2.81, 0.46, 0.13], [3.58, 1.09, -3.98, -2.82, 0.48, 0.13], [3.69, 1.02, -3.70, -2.85, 0.42, 0.11], [3.75, 0.90, -3.45, -2.93, 0.30, 0.08]
];
const sec = [0, 0, 0, 0, 0];
/** Переріз на висоті y (монотонна кубічна інтерполяція). Повертає спільний масив [w, f, b, rf, bulge]. */
export function sectionAt(y, inset = 0) {
  let i = 0; while (i < KEYS.length - 2 && y > KEYS[i + 1][0]) i++;
  const a = KEYS[i], b = KEYS[i + 1], p = KEYS[Math.max(0, i - 1)], n = KEYS[Math.min(KEYS.length - 1, i + 2)], h = b[0] - a[0], t = Math.max(0, Math.min(1, (y - a[0]) / h));
  for (let k = 1; k <= 5; k++) {
    const d = (b[k] - a[k]) / h, d0 = i ? (a[k] - p[k]) / (a[0] - p[0]) : d, d1 = n !== b ? (n[k] - b[k]) / (n[0] - b[0]) : d;
    const m0 = d0 * d > 0 ? 2 * d0 * d / (d0 + d) : 0, m1 = d1 * d > 0 ? 2 * d1 * d / (d1 + d) : 0, t2 = t * t, t3 = t2 * t;
    sec[k - 1] = (2 * t3 - 3 * t2 + 1) * a[k] + (t3 - 2 * t2 + t) * h * m0 + (3 * t2 - 2 * t3) * b[k] + (t3 - t2) * h * m1;
  }
  if (inset) { sec[0] -= inset; sec[1] += inset; sec[2] -= inset; sec[3] = Math.max(0.04, sec[3] - inset * 0.6); }
  return sec;
}
const RB = 0.1, HP = Math.PI / 2;
/** Точка контуру: f – лоб (0…1), c – передній кут (0…1), s – борт (z), r – задній кут (0…1), b – задня стінка (0…1). m = −1 – лівий бік. */
export function stationPoint(y, st, out, inset = 0) {
  const [w, f, b, rf, bulge] = sectionAt(y, inset); let x, z;
  if (st.k === 'f') { x = st.v * (w - rf); z = f; } else if (st.k === 'c') { const a = st.v * HP; x = w - rf + rf * Math.sin(a); z = f + rf - rf * Math.cos(a); }
  else if (st.k === 's') { x = w; z = Math.max(f + rf, Math.min(b - RB, st.v)); } else if (st.k === 'r') { const a = st.v * HP; x = w - RB + RB * Math.cos(a); z = b - RB + RB * Math.sin(a); } else { x = (1 - st.v) * (w - RB); z = b; }
  if (st.k === 'f' || st.k === 'c') z -= bulge * (1 - (x / w) ** 2);
  return out.set(x * (st.m ?? 1), y, z);
}
/** Точка за довжиною контуру s від середини лоба (s > 0 – праворуч). */
export function arcPoint(y, s, out, inset = 0) {
  const [w, f, , rf] = sectionAt(y, inset), a = w - rf, q = Math.abs(s), c = rf * HP; ST.m = s < 0 ? -1 : 1;
  if (q <= a) { ST.k = 'f'; ST.v = q / a; } else if (q <= a + c) { ST.k = 'c'; ST.v = (q - a) / c; } else { ST.k = 's'; ST.v = f + rf + q - a - c; }
  return stationPoint(y, ST, out, inset);
}
const ST = { k: 'f', v: 0, m: 1 }, A = new THREE.Vector3(), B = new THREE.Vector3(), D = new THREE.Vector3(), T1 = new THREE.Vector3(), T2 = new THREE.Vector3();
/** Точка поверхні, зсунута назовні на off. */
export function surface(y, s, off, out, nor) {
  arcPoint(y, s + 0.004, T1); arcPoint(y, s - 0.004, A); T1.sub(A); arcPoint(y + 0.004, s, T2); arcPoint(y - 0.004, s, A); T2.sub(A); D.crossVectors(T2, T1).normalize(); if (D.dot(A.set(Math.sign(s) * 0.2, 0, Math.abs(s) < 1.3 ? -1 : 0)) < 0) D.negate();
  arcPoint(y, s, out); if (nor) nor.copy(D); return out.addScaledVector(D, off);
}

function geo(pos, nor, idx) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); if (nor) g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setIndex(idx); if (!nor) g.computeVertexNormals(); return g; }

/** Повний контур зі станцій правого боку, дзеркально продовжений ліворуч. */
export function ring(half) { const r = half.map(s => ({ ...s, m: 1 })), l = half.slice(1, -1).reverse().map(s => ({ ...s, m: -1 })); return [...r, ...l]; }

/**
 * Лофт. cls(i, j) → ключ матеріалу або null; повертає { ключ: BufferGeometry }, нормалі спільні для всієї поверхні.
 * inward – обшивка зсередини; cap – закрити верх.
 */
export function loft(rows, stations, { closed = true, inset = 0, inward = false, cap = false, cls = () => 'paint' } = {}) {
  const n = stations.length, pos = [], all = [], groups = {}, seg = closed ? n : n - 1;
  for (const y of rows) for (const s of stations) { stationPoint(y, s, A, inset); pos.push(A.x, A.y, A.z); }
  const quad = (list, a, b, c, d) => (inward ? list.push(a, b, c, b, d, c) : list.push(a, c, b, b, c, d));
  for (let j = 0; j < rows.length - 1; j++) for (let i = 0; i < seg; i++) { const i2 = (i + 1) % n, a = j * n + i, b = j * n + i2, c = a + n, d = b + n; quad(all, a, b, c, d); const k = cls(i, j); if (k) quad(groups[k] ??= [], a, b, c, d); }
  if (cap) { const c = pos.length / 3, j = (rows.length - 1) * n; A.set(0, 0, 0); for (let i = 0; i < n; i++) A.add(B.fromArray(pos, (j + i) * 3)); A.divideScalar(n); pos.push(A.x, A.y + 0.012, A.z); for (let i = 0; i < n; i++) { const t = inward ? [j + i, j + (i + 1) % n, c] : [j + i, c, j + (i + 1) % n]; all.push(...t); (groups[cls(i, rows.length - 1) ?? 'paint'] ??= []).push(...t); } }
  const full = geo(pos, null, all), nor = Array.from(full.attributes.normal.array), out = {};
  for (const [k, idx] of Object.entries(groups)) { const map = new Map(), p = [], q = [], ix = idx.map(v => { if (!map.has(v)) { map.set(v, p.length / 3); p.push(pos[v * 3], pos[v * 3 + 1], pos[v * 3 + 2]); q.push(nor[v * 3], nor[v * 3 + 1], nor[v * 3 + 2]); } return map.get(v); }); out[k] = geo(p, q, ix); }
  return out;
}

/** Накладка, що лежить на поверхні кабіни: s0…s1 уздовж контуру, y0…y1 – числа або функції від t (0…1). */
export function patch({ s0, s1, y0, y1, off = 0.01, th = 0.02, ns = 8, ny = 1 }) {
  const pos = [], nor = [], idx = [], Y0 = typeof y0 === 'function' ? y0 : () => y0, Y1 = typeof y1 === 'function' ? y1 : () => y1;
  const put = (t, v, o) => { const s = s0 + (s1 - s0) * t, a = Y0(t), y = a + (Y1(t) - a) * v; surface(y, s, o, A, B); pos.push(A.x, A.y, A.z); return B; };
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= ns; i++) { const n = put(i / ns, j / ny, off); nor.push(n.x, n.y, n.z); }
  for (let j = 0; j < ny; j++) for (let i = 0; i < ns; i++) { const a = j * (ns + 1) + i, b = a + 1, c = a + ns + 1, d = c + 1; idx.push(a, c, b, b, c, d); }
  // торці
  const rim = []; for (let i = 0; i < ns; i++) rim.push([i / ns, 0, (i + 1) / ns, 0]); for (let j = 0; j < ny; j++) rim.push([1, j / ny, 1, (j + 1) / ny]); for (let i = ns; i > 0; i--) rim.push([i / ns, 1, (i - 1) / ns, 1]); for (let j = ny; j > 0; j--) rim.push([0, j / ny, 0, (j - 1) / ny]);
  for (const [a, b, c, d] of rim) {
    const k = pos.length / 3; put(a, b, off); put(c, d, off); put(a, b, off - th); put(c, d, off - th);
    T1.fromArray(pos, k * 3 + 3).sub(A.fromArray(pos, k * 3)); T2.fromArray(pos, k * 3 + 6).sub(A); D.crossVectors(T2, T1).normalize(); for (let q = 0; q < 4; q++) nor.push(D.x, D.y, D.z); idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3);
  }
  const g = geo(pos, nor, idx);
  if (s1 < s0) { const ix = g.index.array; for (let i = 0; i < ix.length; i += 3) { const t = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = t; } const q = g.attributes.normal, m = (ns + 1) * (ny + 1); for (let i = m; i < q.count; i++) q.setXYZ(i, -q.getX(i), -q.getY(i), -q.getZ(i)); }
  return g;
}
/** Ламана по поверхні для швів і ущільнювачів. pts: [[s, y]…] */
export function onSurface(pts, off = 0) { return pts.map(([s, y]) => { surface(y, s, off, A); return [A.x, A.y, A.z]; }); }
/** Довжина контуру s для точки борту z на висоті y. */
export function sideS(z, y) { const [w, f, , rf] = sectionAt(y); return w - rf + rf * HP + (z - f - rf); }
