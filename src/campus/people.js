// Викладачі: одна обтягнута сітка на людину (кістяк – з цехового worker.js), різні вік, зріст, статура, одяг. Вигадані постаті, портретної схожості немає.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { REST } from '../plant/worker.js';
import { createPerson as createHuman } from '../people/index.js';
import { Batch, cyl } from './kit.js';

const B = Object.fromEntries(REST.map(([n], i) => [n, i]));
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const _c = new THREE.Color();
function paint(g, color, w) {                                  // колір і ваги кісток для кожної вершини
  const n = g.attributes.position.count, col = new Float32Array(n * 3), si = new Uint16Array(n * 4), sw = new Float32Array(n * 4), P = g.attributes.position;
  for (let i = 0; i < n; i++) {
    const x = P.getX(i), y = P.getY(i), z = P.getZ(i);
    _c.set(typeof color === 'function' ? color(x, y, z) : color); col.set([_c.r, _c.g, _c.b], i * 3);
    const ws = typeof w === 'function' ? w(x, y, z) : [[w, 1]]; ws.slice(0, 4).forEach(([b, k], j) => { si[i * 4 + j] = B[b]; sw[i * 4 + j] = k; });
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4));
  g.deleteAttribute('uv'); return g.index ? g.toNonIndexed() : g;
}
/** Труба зі змінним еліптичним перерізом; rings: [y, rx, rz, cx, cz]; складки – невелике збурення */
function sleeve(rings, seg = 20, folds = 0) {
  const pos = [], idx = [];
  rings.forEach(([y, rx, rz, cx = 0, cz = 0], r) => { for (let i = 0; i < seg; i++) { const a = i / seg * 6.28318, f = 1 + folds * (Math.sin(a * 3 + r * 2.1) * 0.6 + Math.sin(a * 5 - r * 3.3) * 0.4); pos.push(cx + Math.cos(a) * rx * f, y, cz + Math.sin(a) * rz * f); } });
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < seg; i++) { const a = r * seg + i, b = r * seg + (i + 1) % seg, c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); }
  for (const [r, s] of [[0, 1], [rings.length - 1, -1]]) { const [y, , , cx = 0, cz = 0] = rings[r], k = pos.length / 3; pos.push(cx, y, cz); for (let i = 0; i < seg; i++) { const a = r * seg + i, b = r * seg + (i + 1) % seg; s > 0 ? idx.push(k, b, a) : idx.push(k, a, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  if (rings[0][0] < rings[rings.length - 1][0]) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) { const t = x[i]; x[i] = x[i + 1]; x[i + 1] = t; } }
  g.computeVertexNormals(); return g;
}
const dense = (rings, k = 3) => { const out = []; for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < k; j++) out.push(rings[i].map((v, q) => v + (rings[i + 1][q] - v) * j / k)); out.push(rings[rings.length - 1]); return out; };
const blob = (rx, ry, rz, x, y, z, seg = 16) => { const g = new THREE.SphereGeometry(1, seg, seg * 0.7 | 0); g.scale(rx, ry, rz); g.translate(x, y, z); return g; };
const chunk = (w, h, d, r, x, y, z, rx = 0) => { const g = new RoundedBoxGeometry(w, h, d, Math.max(w, h, d) < 0.07 ? 1 : 3, r); g.rotateX(rx); g.translate(x, y, z); return g; };

/** top: blazer | shirt (закочені рукави) | cardigan; body – готова людина з src/people замість зібраної тут */
export const LOOKS = [
  { id: 'forging', h: 1.8, sh: 1.05, belly: 0.035, skin: 0xc99373, hair: 'short', hairC: 0xa7a39c, beard: 0xb3aea6, top: 'blazer', topC: 0x6a5742, shirt: 0xe8e4d8, tie: 0x6f2b2b, pants: 0x3d3933, shoe: 0x2a1b13, stoop: 0.05 },
  { id: 'rolling', h: 1.69, sh: 0.9, belly: 0, skin: 0xd2a283, hair: 'bob', hairC: 0x4a2f22, top: 'cardigan', topC: 0x2c5560, shirt: 0xf0ece2, pants: 0x2b2e38, shoe: 0x1c1a1c, glasses: 0x5a2f2a, lips: 0xa8544c, stoop: 0 },
  { id: 'lab', h: 1.74, body: 'lab', stoop: 0.03 },
  { id: 'sheet', h: 1.86, sh: 1.02, belly: -0.006, skin: 0xb98060, hair: 'top', hairC: 0x1f1815, top: 'shirt', topC: 0x9fb8cc, shirt: 0x9fb8cc, pants: 0x7a6b52, shoe: 0x4a2f1e, stubble: 0x8c6450, stoop: 0 },
  { id: 'profile', h: 1.64, sh: 0.92, belly: 0.012, skin: 0xcf9f82, hair: 'bun', hairC: 0xb9b4ad, top: 'blazer', topC: 0x6d3b45, shirt: 0xefe9dc, pants: 0x34343a, shoe: 0x231a1a, lips: 0xa2524c, stoop: 0.02 }
];
const TORSO = [[0.8, 0.186, 0.138], [0.86, 0.184, 0.137], [0.96, 0.176, 0.13], [1.05, 0.165, 0.122], [1.14, 0.17, 0.126], [1.26, 0.188, 0.133], [1.37, 0.197, 0.13], [1.44, 0.172, 0.11], [1.49, 0.106, 0.087], [1.525, 0.078, 0.079]];

function geometry(K) {
  const parts = [], add = (g, c, w) => parts.push(paint(g, c, w)), dark = (c, k) => new THREE.Color(c).multiplyScalar(k).getHex();
  const rings = TORSO.map(([y, a, b]) => { const f = 1 + (K.sh - 1) * smooth(1.05, 1.35, y), m = K.belly * Math.exp(-(((y - 1.05) / 0.14) ** 2)); return [y, a * f + m * 0.5, b + m, 0, -m * 0.45]; });
  const at = y => { let i = 1; while (i < rings.length - 1 && rings[i][0] < y) i++; const a = rings[i - 1], b = rings[i], t = Math.min(1, Math.max(0, (y - a[0]) / (b[0] - a[0]))); return a.map((v, k) => v + (b[k] - v) * t); };
  const wT = (x, y) => { if (y < 0.82) { const k = smooth(0.84, 0.55, y) * 0.62, r = smooth(-0.07, 0.07, x); return [['hips', 1 - k], ['hiR', k * r], ['hiL', k * (1 - r)]]; } const a = smooth(0.98, 1.1, y), b = smooth(1.14, 1.32, y); return [['hips', 1 - a], ['spine', a * (1 - b)], ['chest', a * b]]; };
  const cloth = (c, k = 0.07) => (x, y, z) => new THREE.Color(c).multiplyScalar(1 + k * (Math.sin(x * 61 + y * 37) * Math.sin(z * 53 - y * 71))).getHex();
  /** Клапоть поверх торса: кут від середини грудей, відступ назовні */
  const patch = (y0, y1, a0, a1, off, c, nx = 6, ny = 16) => { const pos = [], idx = []; for (let j = 0; j <= ny; j++) { const y = y0 + (y1 - y0) * j / ny, [, rx, rz, , cz] = at(y), l = a0(j / ny), r = a1(j / ny); for (let i = 0; i <= nx; i++) { const f = l + (r - l) * i / nx; pos.push(Math.sin(f) * (rx + off), y, cz - Math.cos(f) * (rz + off)); } } for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i, d = a + nx + 1; idx.push(a, d, a + 1, a + 1, d, d + 1); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); add(g, c, wT); };
  const jacket = K.top !== 'shirt'; const top = cloth(K.topC), low = cloth(K.pants, 0.05); add(sleeve(dense(rings, 4), 32, 0.01), (x, y, z) => (!jacket && y < 0.955 ? low : top)(x, y, z), wT);
  // комір сорочки
  add(sleeve([[1.485, 0.086, 0.086, 0, 0.004], [1.535, 0.07, 0.075, 0, 0.002], [1.552, 0.062, 0.067, 0, 0.002]], 22), K.shirt, 'chest'); for (const s of [-1, 1]) add(chunk(0.05, 0.034, 0.008, 0.003, s * 0.03, 1.502, -0.083, 0.35).rotateY(s * -0.12), K.shirt, 'chest');
  if (jacket) {
    const vee = u => 0.52 * (1 - u) ** 0.9 + 0.012, yb = K.top === 'cardigan' ? 1.18 : 1.13, cT = dark(K.topC, 0.82); patch(1.497, yb, u => -vee(u), vee, 0.004, K.shirt); if (K.tie) { patch(1.488, 1.15, u => -(0.1 + 0.1 * u), u => 0.1 + 0.1 * u, 0.008, K.tie, 4); add(chunk(0.034, 0.03, 0.02, 0.008, 0, 1.488, -0.093), K.tie, 'chest'); }
    if (K.top !== 'cardigan') for (const s of [-1, 1]) patch(1.49, yb, u => s * vee(u), u => s * (vee(u) + 0.3 * Math.sin(Math.PI * Math.min(1, 0.18 + u * 0.82)) + 0.02), 0.009, cT, 5);
    else for (const s of [-1, 1]) patch(1.49, 0.81, u => s * (u < 0.46 ? vee(u / 0.46) : 0.012), u => s * ((u < 0.46 ? vee(u / 0.46) : 0.012) + 0.085), 0.006, cT, 3, 24);
    patch(yb, 0.81, () => 0.004, () => 0.03, 0.006, dark(K.topC, 0.55), 1); for (let i = 0; i < 2; i++) { const y = yb - 0.02 - i * 0.13, [, , rz, , cz] = at(y); add(blob(0.009, 0.009, 0.005, 0.028, y, cz - rz - 0.007, 8), dark(K.topC, 0.4), wT); }
    for (const s of [-1, 1]) patch(0.93, 0.905, () => s * 0.55, () => s * 1.1, 0.008, cT, 4, 2); if (K.top === 'blazer') patch(1.33, 1.305, () => -0.75, () => -0.42, 0.007, 0xd9d5c8, 3, 2);
  } else { patch(1.49, 0.95, () => -0.045, () => 0.045, 0.005, dark(K.topC, 0.86), 2); for (let i = 0; i < 5; i++) { const y = 1.44 - i * 0.1, [, , rz, , cz] = at(y); add(blob(0.006, 0.006, 0.004, 0, y, cz - rz - 0.006, 6), 0xeef0ee, wT); } add(sleeve([[0.94, 0.182, 0.137], [0.985, 0.178, 0.135]], 28), 0x3a2618, 'hips'); add(chunk(0.042, 0.034, 0.012, 0.004, 0, 0.962, -0.139), 0xb9a36a, 'hips'); }
  add(sleeve(dense([[1.5, 0.056, 0.059, 0, 0.008], [1.6, 0.052, 0.057, 0, 0.006]], 2), 18), K.skin, () => [['chest', 0.4], ['head', 0.6]]);
  const W = K.sh; for (const s of [-1, 1]) {
    const S = s < 0 ? 'L' : 'R', roll = K.top === 'shirt', X = s * 0.215 * (1 + (W - 1) * 0.6), k = X / (s * 0.215);
    add(sleeve(dense([[1.48, 0.046, 0.056, s * 0.158 * k], [1.445, 0.06, 0.067, s * 0.182 * k], [1.38, 0.06, 0.065, s * 0.2 * k], [1.25, 0.054, 0.057, s * 0.212 * k], [1.15, 0.05, 0.053, X], ...(roll ? [[1.1, 0.052, 0.054, X], [1.095, 0.044, 0.046, X]] : [[1.05, 0.047, 0.049, X], [0.93, 0.041, 0.043, X], [0.915, 0.036, 0.038, X]])], 4), 20, 0.018), cloth(K.topC), (x, y) => { const c = 1 - smooth(1.4, 1.49, y), e = smooth(1.21, 1.09, y); return [['chest', 1 - c], ['sh' + S, c * (1 - e)], ['el' + S, c * e]]; });
    if (!roll) add(sleeve([[0.922, 0.036, 0.038, X], [0.9, 0.034, 0.036, X]], 16), K.shirt, 'el' + S);
    // передпліччя, кисть і пальці
    add(sleeve(dense([[roll ? 1.12 : 0.95, roll ? 0.043 : 0.031, roll ? 0.045 : 0.034, X], [1.02, 0.04, 0.042, X], [0.93, 0.03, 0.034, X], [0.885, 0.024, 0.031, X]].filter((r, i) => roll || i !== 1), 3), 16), K.skin, (x, y) => { const h = smooth(0.94, 0.88, y); return [['el' + S, 1 - h], ['ha' + S, h]]; });
    add(chunk(0.028, 0.095, 0.078, 0.013, X, 0.842, 0), K.skin, 'ha' + S); for (let f = 0; f < 4; f++) { const z = -0.029 + f * 0.0195, l = [0.04, 0.046, 0.043, 0.034][f]; add(chunk(0.017, l, 0.0165, 0.008, X - s * 0.004, 0.792 - l * 0.32, z), K.skin, 'ha' + S); add(chunk(0.017, l * 0.8, 0.016, 0.007, X - s * 0.014, 0.792 - l * 1.02, z).translate(0, 0, 0), K.skin, 'ha' + S); } add(chunk(0.02, 0.058, 0.021, 0.009, X - s * 0.016, 0.838, -0.044, 0.45), K.skin, 'ha' + S);
    add(sleeve(dense([[0.95, 0.076, 0.098, s * 0.078], [0.86, 0.08, 0.098, s * 0.087], [0.78, 0.082, 0.095, s * 0.094], [0.7, 0.079, 0.088, s * 0.098], [0.5, 0.064, 0.07, s * 0.1], [0.3, 0.06, 0.07, s * 0.1, 0.008], [0.075, 0.062, 0.074, s * 0.1, 0.006]], 5), 18, 0.02), cloth(K.pants, 0.05), (x, y) => { const h = smooth(0.98, 0.86, y), n = smooth(0.58, 0.42, y); return [['hips', 1 - h], ['hi' + S, h * (1 - n)], ['kn' + S, h * n]]; });
    add(chunk(0.086, 0.075, 0.13, 0.034, s * 0.1, 0.055, 0.012), K.shoe, 'an' + S); add(chunk(0.088, 0.056, 0.16, 0.027, s * 0.1, 0.045, -0.09), K.shoe, 'an' + S); add(chunk(0.092, 0.018, 0.262, 0.007, s * 0.1, 0.011, -0.04), 0x15110f, 'an' + S);
  }
  // голова
  const H = (g, c) => add(g, c, 'head'), sk = K.skin, skD = dark(sk, 0.86), jaw = K.stubble ?? sk;
  H(blob(0.077, 0.1, 0.091, 0, 1.69, 0, 26), sk); H(blob(0.057, 0.056, 0.064, 0, 1.613, -0.022, 20), jaw); H(blob(0.022, 0.015, 0.017, 0, 1.573, -0.068, 12), jaw); for (const s of [-1, 1]) H(blob(0.025, 0.022, 0.02, s * 0.038, 1.65, -0.063, 12), new THREE.Color(sk).lerp(new THREE.Color(0xc9705c), 0.12).getHex());
  H(blob(0.0095, 0.026, 0.013, 0, 1.672, -0.0925, 10), sk); H(blob(0.0135, 0.011, 0.014, 0, 1.651, -0.1, 12), skD); for (const s of [-1, 1]) H(blob(0.007, 0.007, 0.009, s * 0.0125, 1.648, -0.094, 8), skD);
  for (const s of [-1, 1]) { H(blob(0.0125, 0.0085, 0.0095, s * 0.0295, 1.692, -0.0802, 14), 0xefece6); H(blob(0.0058, 0.0062, 0.004, s * 0.0288, 1.6915, -0.0885, 10), 0x2a211b); H(blob(0.0152, 0.0052, 0.0105, s * 0.0295, 1.7005, -0.0808, 12), skD); H(blob(0.014, 0.004, 0.009, s * 0.0295, 1.6825, -0.0798, 10), skD); H(chunk(0.033, 0.0075, 0.011, 0.0034, s * 0.031, 1.7145, -0.0835).rotateZ(0), dark(K.hairC, 0.8)); H(blob(0.011, 0.026, 0.017, s * 0.079, 1.678, 0.008, 12), skD); }
  H(chunk(0.04, 0.0065, 0.011, 0.003, 0, 1.6245, -0.087), K.lips ?? 0xa3614f); H(chunk(0.034, 0.0085, 0.011, 0.004, 0, 1.6155, -0.086), K.lips ?? 0xb06f5c); H(chunk(0.036, 0.0018, 0.012, 0.0008, 0, 1.6203, -0.0872), 0x5a2f28);
  const hc = K.hairC, hair = (g) => H(g, cloth(hc, 0.16));
  if (K.hair === 'short') { hair(blob(0.0815, 0.079, 0.0885, 0, 1.7, 0.013, 22)); for (const s of [-1, 1]) hair(blob(0.012, 0.028, 0.024, s * 0.0725, 1.687, -0.018, 10)); hair(blob(0.056, 0.018, 0.03, 0.008, 1.772, -0.045, 14)); }
  if (K.hair === 'top') { hair(blob(0.0808, 0.074, 0.0872, 0, 1.704, 0.014, 22)); hair(blob(0.062, 0.03, 0.05, 0, 1.778, -0.022, 16)); hair(blob(0.05, 0.02, 0.022, 0.006, 1.774, -0.064, 14)); }
  if (K.hair === 'bob') { hair(blob(0.0875, 0.083, 0.094, 0, 1.703, 0.013, 24)); hair(blob(0.074, 0.075, 0.044, 0, 1.633, 0.053, 18)); for (const s of [-1, 1]) { hair(blob(0.021, 0.082, 0.046, s * 0.0745, 1.645, 0.006, 14)); hair(blob(0.054, 0.024, 0.036, s * 0.02, 1.758, -0.049, 14)); } }
  if (K.hair === 'bun') { hair(blob(0.0815, 0.08, 0.089, 0, 1.702, 0.012, 22)); hair(blob(0.036, 0.034, 0.03, 0, 1.722, 0.108, 16)); for (const s of [-1, 1]) hair(blob(0.052, 0.021, 0.038, s * 0.02, 1.76, -0.046, 14)); }
  if (K.beard) { const c = cloth(K.beard, 0.14); H(blob(0.06, 0.036, 0.053, 0, 1.592, -0.027, 20), c); H(blob(0.03, 0.024, 0.02, 0, 1.578, -0.071, 14), c); for (const s of [-1, 1]) { H(blob(0.011, 0.034, 0.024, s * 0.0655, 1.632, -0.012, 10), c); H(blob(0.019, 0.0055, 0.008, s * 0.0155, 1.6335, -0.0925, 10), c); } }
  return mergeGeometries(parts, false);
}

const L1 = 0.29, L2 = 0.26, T1 = 0.42, T2 = 0.41;
/** Те саме, що дає createPerson із src/people: { mesh, bones, dispose } */
function build(K) {
  const bones = REST.map(([n]) => { const b = new THREE.Bone(); b.name = n; return b; }), by = Object.fromEntries(REST.map(([n], i) => [n, bones[i]])), rp = Object.fromEntries(REST.map(r => [r[0], r.slice(2)]));
  for (const [n, p] of REST) { const a = rp[n], q = p ? rp[p] : [0, 0, 0]; by[n].position.set(a[0] - q[0], a[1] - q[1], a[2] - q[2]); if (p) by[p].add(by[n]); }
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }), mesh = new THREE.SkinnedMesh(geometry(K), mat); mesh.add(by.hips); mesh.bind(new THREE.Skeleton(bones)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
  return { mesh, bones: by, dispose() { mesh.geometry.dispose(); mat.dispose(); mesh.skeleton.dispose(); } };
}
export function createPerson(parent, kit, look, { stick = false, quality } = {}) {
  const K = LOOKS[look] ?? LOOKS[0], root = new THREE.Group(); root.scale.setScalar(K.h / 1.79); parent.add(root);
  const { mesh, bones: by, dispose: drop } = K.body ? createHuman({ kind: K.body, quality }) : build(K); root.add(mesh);
  const extra = []; if (K.glasses) { const b = new Batch(kit), t = new THREE.TorusGeometry(0.0195, 0.0019, 6, 22); for (const s of [-1, 1]) { b.add(t.clone(), 'glossy', K.glasses, [s * 0.0295, 1.69 - 1.55, -0.1005], [0, s * 0.14, 0], [1.08, 0.86, 1]); b.add(cyl(0.0014, 0.1, 6), 'glossy', K.glasses, [s * 0.064, 1.695 - 1.55, -0.048], [Math.PI / 2, 0, s * 0.27]); } b.add(cyl(0.0016, 0.018, 6), 'glossy', K.glasses, [0, 1.694 - 1.55, -0.1035], [0, 0, Math.PI / 2]); t.dispose(); extra.push(...b.build(by.head, { cast: false })); }
  if (stick) { const b = new Batch(kit); b.add(cyl(0.0055, 0.85, 8, 0.003).translate(0, -0.42, 0), 'wood', 0xb98a52, [0, -0.05, 0]); b.add(new THREE.SphereGeometry(0.008, 10, 8), 'glossy', 0xb3180f, [0, -0.9, 0]); extra.push(...b.build(by.haL)); }
  const st = { x: 0, z: 0, y: 0, h: 0, v: 0, phase: 0, t: Math.random() * 9, talk: 0, pt: 0, yaw: 0, pit: 0, go: null, gest: 0 }, target = new THREE.Vector3(), eye = new THREE.Vector3(); let pointing = false, watching = false;
  const D = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), q0 = new THREE.Quaternion(), qx = new THREE.Quaternion(), XA = new THREE.Vector3(1, 0, 0), want = new THREE.Quaternion(), tl = new THREE.Vector3(), tr = new THREE.Vector3(), v = new THREE.Vector3();
  function arm(S, tg, w, swing) {
    const sh = by['sh' + S], el = by['el' + S]; sh.quaternion.setFromAxisAngle(XA, swing); el.rotation.set(0.16 + Math.max(0, swing) * 0.5, 0, 0); by['ha' + S].rotation.set(0, 0, 0); if (w < 0.001) return;
    D.copy(tg).sub(sh.position); const d = Math.min(L1 + L2 + 0.05, Math.max(0.14, D.length())), l2 = L2 + 0.07; D.normalize(); const flex = Math.PI - Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + l2 * l2 - d * d) / (2 * L1 * l2)))), al = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - l2 * l2) / (2 * L1 * d))));
    q0.setFromUnitVectors(DOWN, D); want.copy(q0).multiply(qx.setFromAxisAngle(XA, -al)); sh.quaternion.slerp(want, w); el.rotation.x += (flex - el.rotation.x) * w;
  }
  const norm = a => { a = (a + Math.PI) % (2 * Math.PI); return (a < 0 ? a + 2 * Math.PI : a) - Math.PI; };
  const me = {
    root, bones: by, look: K, state: st,
    place(x, y, z, h) { Object.assign(st, { x, y, z, h, go: null, v: 0 }); },
    /** Перейти в точку й повернутися на кут h */
    walk(x, z, h) { st.go = Math.hypot(x - st.x, z - st.z) > 0.08 ? { x, z, h } : null; if (!st.go) st.want = h; },
    /** Показати на точку світу; null – опустити руку */
    point(p) { pointing = !!p; if (p) target.copy(p); }, watch(p) { watching = !!p; if (p) eye.copy(p); }, talk(s) { st.talk = s; },
    headAt: out => by.head.getWorldPosition(out),
    update(dt) {
      st.t += dt; st.talk = Math.max(0, st.talk - dt); let sp = 0;
      if (st.go) { const dx = st.go.x - st.x, dz = st.go.z - st.z, d = Math.hypot(dx, dz); if (d < 0.05) { st.want = st.go.h; st.go = null; } else { sp = Math.min(1.05, 0.25 + d * 1.6); st.h += norm(Math.atan2(-dx, -dz) - st.h) * (1 - Math.exp(-7 * dt)); st.x += dx / d * sp * dt; st.z += dz / d * sp * dt; } }
      else if (st.want != null) { const e = norm(st.want - st.h); st.h += e * (1 - Math.exp(-5 * dt)); if (Math.abs(e) > 0.25) sp = 0.28; }
      const e6 = 1 - Math.exp(-6 * dt); st.v += (sp - st.v) * (1 - Math.exp(-9 * dt)); st.phase += st.v * dt / 1.25 * 6.2832; const k = Math.min(1, st.v / 0.9), A = 0.4 * k; let top = 0;
      const shift = Math.sin(st.t * 0.37) * (1 - k);                                               // перенесення ваги з ноги на ногу
      for (const [S, o, s] of [['L', 0, -1], ['R', Math.PI, 1]]) { const p = st.phase + o, sw = Math.max(0, Math.cos(p)), hip = A * Math.sin(p) + 0.03 * k + 0.05 * Math.max(0, s * shift), flex = 0.04 + (0.08 + 0.8 * sw ** 1.4) * k + 0.13 * Math.max(0, s * shift); by['hi' + S].rotation.set(hip, 0, s * 0.045 - shift * 0.018); by['kn' + S].rotation.x = -flex; by['an' + S].rotation.set((flex - hip) * (0.92 - 0.4 * sw * k), 0, shift * 0.018); top = Math.max(top, T1 * Math.cos(hip) + T2 * Math.cos(hip - flex)); }
      by.hips.position.y = top + 0.11; by.hips.position.x = -shift * 0.018; by.hips.rotation.set(0, -0.06 * k * Math.sin(st.phase), 0.02 * shift);
      st.pt += ((pointing && !st.go ? 1 : 0) - st.pt) * (1 - Math.exp(-4.5 * dt)); st.gest += ((st.talk > 0 && !st.go ? 1 : 0) - st.gest) * (1 - Math.exp(-4 * dt)); const br = Math.sin(st.t * 1.6) * 0.012;
      root.position.set(st.x, st.y, st.z); root.rotation.y = st.h; by.spine.rotation.set(-0.02 - K.stoop * 0.5, 0.05 * k * Math.sin(st.phase), -0.015 * shift); by.chest.rotation.set(-0.02 - K.stoop * 0.5 + br, 0.05 * k * Math.sin(st.phase) + 0.05 * st.gest * Math.sin(st.t * 0.9), 0); by.chest.updateWorldMatrix(true, false);
      // голова стежить за співрозмовником, а коли показує – зрідка глядить на схему
      let yaw = 0.05 * Math.sin(st.t * 0.5), pit = 0; const glance = st.pt > 0.5 && Math.sin(st.t * 0.75) > 0.45, focus = glance ? target : watching ? eye : null; if (focus) { by.chest.worldToLocal(v.copy(focus)); v.y -= by.head.position.y + 0.12; yaw = Math.max(-1.05, Math.min(1.05, Math.atan2(-v.x, -v.z))); pit = Math.max(-0.4, Math.min(0.4, Math.atan2(v.y, Math.hypot(v.x, v.z)))); }
      st.yaw += (yaw - st.yaw) * e6; st.pit += (pit - st.pit) * e6; const nod = st.gest * (0.035 * Math.sin(st.t * 2.3) + 0.02 * Math.sin(st.t * 5.1)); by.head.rotation.set(st.pit + nod + K.stoop, st.yaw, 0.03 * Math.sin(st.t * 0.63) * st.gest);
      const swing = -0.32 * k * Math.sin(st.phase); by.chest.worldToLocal(tl.copy(target)); D.copy(tl).sub(by.shL.position); tl.copy(by.shL.position).addScaledVector(D.normalize(), 0.56); arm('L', tl, st.pt, swing + 0.03);
      const g = st.gest, a = st.t * 1.25; tr.set(0.2 + 0.05 * Math.sin(a) + 0.03 * Math.sin(a * 2.3), -0.24 + 0.055 * Math.sin(a * 1.7 + 1), -0.3 - 0.04 * Math.sin(a * 0.9)); arm('R', tr, g * 0.95, -swing + 0.03); by.haR.rotation.set(0, -0.6 * g, 0.5 * g * Math.sin(a * 1.7)); 
    },
    dispose() { parent.remove(root); drop(); extra.forEach(m => m.geometry.dispose()); }
  };
  return me;
}
