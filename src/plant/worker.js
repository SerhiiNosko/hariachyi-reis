// Технолог: одна обтягнута сітка (SkinnedMesh) з плавними згинами, каска й окуляри, хода за пройденим шляхом, руки – обернена кінематика.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { Batch, box, cyl, cylC, tube } from './build.js';

const JACKET = 0x2d4a63, PANTS = 0x263746, REFLECT = 0xc9d2cf, LEATHER = 0x5a4230, GLOVE = 0xa9793f, SKIN = 0xc58c69, BOOT = 0x1d1a18, HAIR = 0x3b2a1d;
const B = { hips: 0, spine: 1, chest: 2, head: 3, shL: 4, elL: 5, haL: 6, shR: 7, elR: 8, haR: 9, hiL: 10, knL: 11, anL: 12, hiR: 13, knR: 14, anR: 15 };
export const REST = [['hips', null, 0, 0.94, 0], ['spine', 'hips', 0, 1.08, 0], ['chest', 'spine', 0, 1.26, 0], ['head', 'chest', 0, 1.55, 0.005],
  ['shL', 'chest', -0.195, 1.44, 0], ['elL', 'shL', -0.215, 1.15, 0], ['haL', 'elL', -0.215, 0.89, 0], ['shR', 'chest', 0.195, 1.44, 0], ['elR', 'shR', 0.215, 1.15, 0], ['haR', 'elR', 0.215, 0.89, 0],
  ['hiL', 'hips', -0.095, 0.92, 0], ['knL', 'hiL', -0.1, 0.5, 0], ['anL', 'knL', -0.1, 0.09, 0.01], ['hiR', 'hips', 0.095, 0.92, 0], ['knR', 'hiR', 0.1, 0.5, 0], ['anR', 'knR', 0.1, 0.09, 0.01]];
const L1 = 0.29, L2 = 0.26, T1 = 0.42, T2 = 0.41;
export const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

const _c = new THREE.Color();
export function paint(g, color, w) {                                  // колір і ваги кісток для кожної вершини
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
export function sleeve(rings, seg = 20, folds = 0) {
  const pos = [], idx = [];
  rings.forEach(([y, rx, rz, cx = 0, cz = 0], r) => { for (let i = 0; i < seg; i++) { const a = i / seg * 6.28318, f = 1 + folds * (Math.sin(a * 3 + r * 2.1) * 0.6 + Math.sin(a * 5 - r * 3.3) * 0.4); pos.push(cx + Math.cos(a) * rx * f, y, cz + Math.sin(a) * rz * f); } });
  for (let r = 0; r < rings.length - 1; r++) for (let i = 0; i < seg; i++) { const a = r * seg + i, b = r * seg + (i + 1) % seg, c = a + seg, d = b + seg; idx.push(a, b, c, b, d, c); }
  for (const [r, s] of [[0, 1], [rings.length - 1, -1]]) { const [y, , , cx = 0, cz = 0] = rings[r], k = pos.length / 3; pos.push(cx, y, cz); for (let i = 0; i < seg; i++) { const a = r * seg + i, b = r * seg + (i + 1) % seg; s > 0 ? idx.push(k, b, a) : idx.push(k, a, b); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx);
  if (rings[0][0] < rings[rings.length - 1][0]) { const x = g.index.array; for (let i = 0; i < x.length; i += 3) { const t = x[i]; x[i] = x[i + 1]; x[i + 1] = t; } }
  g.computeVertexNormals(); return g;
}
export const dense = (rings, k = 3) => { const out = []; for (let i = 0; i < rings.length - 1; i++) for (let j = 0; j < k; j++) out.push(rings[i].map((v, q) => v + (rings[i + 1][q] - v) * j / k)); out.push(rings[rings.length - 1]); return out; };
export const blob = (rx, ry, rz, x, y, z, seg = 16) => { const g = new THREE.SphereGeometry(1, seg, seg * 0.7 | 0); g.scale(rx, ry, rz); g.translate(x, y, z); return g; };
export const chunk = (w, h, d, r, x, y, z, rx = 0) => { const g = new RoundedBoxGeometry(w, h, d, Math.max(w, h, d) < 0.07 ? 1 : 3, r); g.rotateX(rx); g.translate(x, y, z); return g; };

function bodyGeometry() {
  const parts = [], add = (g, c, w) => parts.push(paint(g, c, w));
  const wTorso = (x, y) => { const a = smooth(0.98, 1.1, y), b = smooth(1.14, 1.32, y); return [['hips', 1 - a], ['spine', a * (1 - b)], ['chest', a * b]]; };
  // куртка: дві світловідбивні смуги, комір
  add(sleeve(dense([[0.86, 0.176, 0.128], [0.96, 0.178, 0.132], [1.05, 0.168, 0.124], [1.14, 0.172, 0.127], [1.26, 0.19, 0.135], [1.37, 0.198, 0.132], [1.44, 0.172, 0.112], [1.49, 0.108, 0.088], [1.53, 0.078, 0.078]], 4), 28, 0.012),
    (x, y) => ((y > 1.115 && y < 1.165) || (y > 0.9 && y < 0.94) ? REFLECT : JACKET), wTorso);
  add(sleeve([[1.49, 0.088, 0.086, 0, 0.004], [1.545, 0.076, 0.08, 0, 0.004], [1.55, 0.066, 0.07, 0, 0.004]], 20), 0x243c50, 'chest');
  add(sleeve(dense([[1.5, 0.058, 0.06, 0, 0.006], [1.6, 0.054, 0.058, 0, 0.004]], 2), 16), SKIN, () => [['chest', 0.4], ['head', 0.6]]);
  // шкіряний фартух
  { const pos = [], idx = [], nx = 14, ny = 16; for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) { const y = 1.36 - j / ny * 0.84, w = y > 1.12 ? 0.62 + (1.36 - y) * 1.6 : 1.12, a = -Math.PI / 2 + (i / nx - 0.5) * 2 * w, fl = Math.max(0, 0.95 - y); pos.push(Math.cos(a) * (0.198 + fl * 0.02), y, Math.sin(a) * (0.15 + fl * 0.03) + 0.006 * Math.sin(i * 1.7) * fl * 3); }
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) { const a = j * (nx + 1) + i; idx.push(a, a + 1, a + nx + 1, a + 1, a + nx + 2, a + nx + 1); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals();
    add(g, (x, y) => (y > 1.335 || y < 0.545 || Math.abs(y - 1.02) < 0.012 ? 0x3f2b1c : LEATHER), (x, y, z) => { if (y > 0.98) return wTorso(x, y); const k = smooth(0.95, 0.6, y) * 0.62, r = smooth(-0.07, 0.07, x); return [['hips', 1 - k], ['hiR', k * r], ['hiL', k * (1 - r)]]; }); }
  add(new THREE.TorusGeometry(0.1, 0.008, 6, 18, 2.2).rotateZ(0.47).scale(1.05, 1, 1).translate(0, 1.36, -0.12), 0x5a3a22, 'chest');
  for (const s of [-1, 1]) {
    const S = s < 0 ? 'L' : 'R', X = s * 0.205;
    // рукав: ваги плавно переходять у лікті
    add(sleeve(dense([[1.48, 0.046, 0.056, s * 0.158], [1.445, 0.06, 0.068, s * 0.182], [1.38, 0.061, 0.067, s * 0.2], [1.25, 0.056, 0.06, s * 0.212], [1.15, 0.052, 0.056, s * 0.215], [1.05, 0.05, 0.052, s * 0.215], [0.95, 0.046, 0.048, s * 0.215]], 4), 18, 0.02),
      (x, y) => (y > 1.29 && y < 1.33 ? REFLECT : JACKET), (x, y) => { const c = 1 - smooth(1.4, 1.49, y), e = smooth(1.21, 1.09, y); return [['chest', 1 - c], ['sh' + S, c * (1 - e)], ['el' + S, c * e]]; });
    // краги й рукавиця, пальці зігнуті
    add(sleeve(dense([[1.03, 0.064, 0.066, s * 0.215], [0.96, 0.052, 0.054, s * 0.215], [0.9, 0.038, 0.044, s * 0.215]], 3), 18, 0.02), GLOVE, (x, y) => { const h = smooth(0.95, 0.88, y); return [['el' + S, 1 - h], ['ha' + S, h]]; });
    add(chunk(0.04, 0.1, 0.09, 0.018, s * 0.215, 0.85, 0), GLOVE, 'ha' + S);
    for (let f = 0; f < 4; f++) { const z = -0.034 + f * 0.0225; add(chunk(0.023, 0.05, 0.021, 0.01, s * 0.207, 0.79, z), GLOVE, 'ha' + S); add(chunk(0.045, 0.022, 0.021, 0.01, s * 0.185, 0.768, z), GLOVE, 'ha' + S); }
    add(chunk(0.024, 0.062, 0.026, 0.011, s * 0.19, 0.835, -0.05, 0.5), GLOVE, 'ha' + S);
    // штанина й черевик
    add(sleeve(dense([[0.95, 0.092, 0.115, s * 0.082], [0.86, 0.095, 0.11, s * 0.092], [0.7, 0.083, 0.092, s * 0.098], [0.5, 0.068, 0.074, s * 0.1], [0.35, 0.068, 0.078, s * 0.1, 0.008], [0.16, 0.064, 0.07, s * 0.1, 0.008]], 5), 18, 0.028),
      (x, y) => (y > 0.3 && y < 0.35 ? REFLECT : PANTS), (x, y) => { const h = smooth(0.98, 0.86, y), k = smooth(0.58, 0.42, y); return [['hips', 1 - h], ['hi' + S, h * (1 - k)], ['kn' + S, h * k]]; });
    add(sleeve([[0.2, 0.052, 0.06, s * 0.1, 0.012], [0.08, 0.05, 0.062, s * 0.1, 0.012]], 14), BOOT, (x, y) => { const k = smooth(0.17, 0.1, y); return [['kn' + S, 1 - k], ['an' + S, k]]; });
    add(chunk(0.1, 0.1, 0.17, 0.045, s * 0.1, 0.07, 0.0), BOOT, 'an' + S); add(chunk(0.104, 0.075, 0.16, 0.036, s * 0.1, 0.055, -0.1), BOOT, 'an' + S); add(chunk(0.106, 0.026, 0.272, 0.012, s * 0.1, 0.015, -0.047), 0x151210, 'an' + S);
  }
  // голова
  add(blob(0.078, 0.1, 0.092, 0, 1.675, -0.002, 22), SKIN, 'head'); add(blob(0.058, 0.055, 0.066, 0, 1.61, -0.022, 16), SKIN, 'head'); add(blob(0.013, 0.02, 0.018, 0, 1.655, -0.097, 10), 0xc08261, 'head');
  for (const s of [-1, 1]) { add(blob(0.012, 0.026, 0.017, s * 0.079, 1.662, 0.006, 10), 0xb87c5c, 'head'); add(chunk(0.032, 0.007, 0.01, 0.003, s * 0.03, 1.706, -0.086), HAIR, 'head'); }
  add(chunk(0.052, 0.013, 0.014, 0.005, 0, 1.632, -0.09), HAIR, 'head'); add(chunk(0.036, 0.007, 0.008, 0.003, 0, 1.612, -0.087), 0x9b5a48, 'head'); add(blob(0.081, 0.075, 0.088, 0, 1.69, 0.014, 18), HAIR, 'head');
  return mergeGeometries(parts, false);
}

export function createWorker(scene, kit) {
  const root = new THREE.Group(); scene.add(root);
  const bones = REST.map(([n]) => { const b = new THREE.Bone(); b.name = n; return b; }), by = Object.fromEntries(REST.map(([n], i) => [n, bones[i]])), rp = Object.fromEntries(REST.map(r => [r[0], r.slice(2)]));
  for (const [n, p] of REST) { const a = rp[n], q = p ? rp[p] : [0, 0, 0]; by[n].position.set(a[0] - q[0], a[1] - q[1], a[2] - q[2]); if (p) by[p].add(by[n]); }
  const cloth = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, side: THREE.DoubleSide });
  const mesh = new THREE.SkinnedMesh(bodyGeometry(), cloth); mesh.add(by.hips); mesh.bind(new THREE.Skeleton(bones)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; root.add(mesh);
  // каска, ремінець, окуляри (жорстко на голові)
  const hb = new Batch(kit), at = (y, z = 0) => [0, y - 1.55, z - 0.005];
  const dome = new THREE.SphereGeometry(0.112, 28, 14, 0, 6.2832, 0, 1.62); dome.scale(0.95, 0.98, 1.16); hb.add(dome, 'glossy', 0xcac7ba, at(1.712, 0.006));
  const brim = new THREE.CylinderGeometry(0.122, 0.126, 0.007, 32); brim.scale(0.93, 1, 1.24); hb.add(brim, 'glossy', 0xcac7ba, at(1.708, -0.012));
  for (const [x0, r] of [[0, 0.008], [-0.042, 0.005], [0.042, 0.005]]) { const k = Math.sqrt(1 - (x0 / 0.1064) ** 2) * 0.995, pts = []; for (let i = 0; i <= 10; i++) { const a = (0.14 + 0.72 * i / 10) * Math.PI; pts.push([x0, 0.1098 * k * Math.sin(a), 0.13 * k * Math.cos(a)]); } hb.add(tube(pts, r, 26, 8), 'glossy', 0xcac7ba, at(1.712, 0.006)); }
  for (const s of [-1, 1]) { hb.add(cyl(0.008, 0.024, 8), 'matte', 0x222222, [s * 0.083, 1.69 - 1.55, 0.004]); }
  const gl = new THREE.TorusGeometry(0.03, 0.0075, 8, 20); for (const s of [-1, 1]) hb.add(gl.clone(), 'glossy', 0x23282b, [s * 0.034, 1.676 - 1.55, -0.094], [0, s * 0.22, 0], [1.05, 0.82, 1]); gl.dispose();
  const strap = new THREE.TorusGeometry(0.086, 0.007, 6, 30, 4.3); strap.rotateX(Math.PI / 2); strap.rotateY(1.35 + Math.PI); hb.add(strap, 'matte', 0x23282b, at(1.678, 0.004), null, [1, 1.6, 1.06]);
  hb.build(by.head);
  const lens = new THREE.Mesh(new THREE.SphereGeometry(0.03, 16, 8, 0, 6.2832, 0, 0.9), new THREE.MeshStandardMaterial({ color: 0x8c6a2a, metalness: 0.95, roughness: 0.06, envMapIntensity: 2 })); lens.geometry.rotateX(-Math.PI / 2);
  for (const s of [-1, 1]) { const m = lens.clone(); m.position.set(s * 0.034, 1.676 - 1.55, -0.081); m.rotation.y = -s * 0.22; m.scale.set(1.05, 0.82, 0.9); by.head.add(m); }

  // навушники на касці: біля молота й преса опущені, деінде підняті назад
  const ears = new THREE.Group(), eb = new Batch(kit); for (const s of [-1, 1]) { eb.add(cylC(0.037, 0.03, 24, 0.009), 'glossy', 0xc22a1c, [s * 0.104, -0.062, 0.002], [0, 0, Math.PI / 2]); eb.add(cylC(0.034, 0.014, 24, 0.004), 'matte', 0x17191a, [s * 0.087, -0.062, 0.002], [0, 0, Math.PI / 2]); eb.add(tube([[s * 0.108, 0, 0], [s * 0.121, -0.03, 0.001], [s * 0.119, -0.058, 0.002]], 0.0045, 10, 6), 'steel', 0x9aa0a5); eb.add(cylC(0.012, 0.012, 12, 0.003), 'matte', 0x17191a, [s * 0.106, 0, 0], [0, 0, Math.PI / 2]); } eb.build(ears); ears.position.set(0, 1.722 - 1.55, 0.004); by.head.add(ears); let earT = 0, earK = 0;

  // кліщі в руках: дві половини обертаються навколо заклепки й обіймають заготовку; моделі дає setModels
  const tongs = new THREE.Group(), jaw = [new THREE.Group(), new THREE.Group()]; tongs.visible = false; for (const j of jaw) { j.position.z = -0.36; tongs.add(j); } let grip = 0.022, gripNow = 0.03, gloves = false;
  const tip = new THREE.Object3D(); tip.position.set(0, 0, -0.505); tongs.add(tip); by.chest.add(tongs); tongs.position.set(0.02, -0.2, -0.57); tongs.rotation.x = -0.12;          // кінці важелів – перед фартухом
  const turn = r => (r * 0.92 - 0.0255) / 0.146;                // кут половини, за якого губка торкається круга радіуса r

  const st = { x: 0, z: 0, heading: 0, speed: 0, phase: 0, carry: 0, carryT: 0, reach: 0, reachT: 0, t: 0, lookY: 0, lean: 0, leanT: 0 };
  const tL = new THREE.Vector3(-0.25, -0.25, -0.35), tR = new THREE.Vector3(0.25, -0.25, -0.35), cL = new THREE.Vector3(), cR = new THREE.Vector3();
  const D = new THREE.Vector3(), DOWN = new THREE.Vector3(0, -1, 0), q0 = new THREE.Quaternion(), qx = new THREE.Quaternion(), XA = new THREE.Vector3(1, 0, 0), wantQ = new THREE.Quaternion(), wp = new THREE.Vector3();
  function arm(S, target, w, swing) {
    const sh = by['sh' + S], el = by['el' + S], ha = by['ha' + S];
    sh.quaternion.setFromAxisAngle(XA, swing); el.rotation.set(0.22 + Math.max(0, swing) * 0.5, 0, 0); ha.rotation.set(0, 0, 0);
    if (w < 0.001) return;
    D.copy(target).sub(sh.position); const d = Math.min(L1 + L2 + 0.06, Math.max(0.12, D.length())), l2 = L2 + 0.07; D.normalize();
    const flex = Math.PI - Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + l2 * l2 - d * d) / (2 * L1 * l2)))), al = Math.acos(Math.max(-1, Math.min(1, (L1 * L1 + d * d - l2 * l2) / (2 * L1 * d))));
    q0.setFromUnitVectors(DOWN, D); wantQ.copy(q0).multiply(qx.setFromAxisAngle(XA, -al)); sh.quaternion.slerp(wantQ, w); el.rotation.x += (flex - el.rotation.x) * w;
  }
  const aimAt = new THREE.Vector3(), HB = new THREE.Vector3(0.03, -0.19, -0.26), FWD = new THREE.Vector3(0, 0, -1), tq = new THREE.Quaternion(), restQ = tongs.quaternion.clone(), restP = tongs.position.clone(); let aimOn = false, aimR = 0;
  /** Долоні – у крагах, які лежать на важелях (arm() тягнеться до цілі долонею, зап'ясток за 7 см до неї) */
  function wrists() { for (const [v, s] of [[cL, -1], [cR, 1]]) v.set(s * (0.047 + 0.62 * gripNow), 0, 0.265).applyQuaternion(tongs.quaternion).add(tongs.position); } wrists();
  function aimTongs() {                                       // губки – точно на заготовці, руки – на важелях
    by.chest.updateWorldMatrix(true, false); const l = by.chest.worldToLocal(wp.copy(aimAt)); D.copy(l).sub(HB).normalize(); l.addScaledVector(D, -aimR * 0.4); tq.setFromUnitVectors(FWD, D); tongs.quaternion.copy(tq); tongs.position.copy(l).addScaledVector(D, -0.505);
    wrists();
  }
  return {
    root, state: st, tongs, tip, bones: by,
    /** Навести кліщі на точку світу (центр заготовки) або null – тримати перед собою */
    aim(v, radius = 0) { if (v) { aimAt.copy(v); aimR = grip = radius; aimOn = true; } else if (aimOn) { aimOn = false; tongs.quaternion.copy(restQ); tongs.position.copy(restP); wrists(); } },
    /** Радіус заготовки в губках, м: кліщі розкриваються під нього */
    setGrip(r) { grip = r; },
    /** Моделі кліщів і краг з набору молота: { geo, mat } */
    setModels(M) {
      const add = (o, g, x, sx) => { const m = new THREE.Mesh(g, M.mat); m.castShadow = g !== M.geo.glove; m.receiveShadow = true; m.position.set(x, 0, 0.6); if (sx) m.scale.x = sx; else m.position.set(0, 0, 0); o.add(m); return m; };
      add(jaw[0], M.geo.tongL, 0, 0).scale.y = add(jaw[1], M.geo.tongR, 0, 0).scale.y = 0.62; /* вузькі губки не закривають бочку */ add(jaw[0], M.geo.glove, 0.0495, 1); add(jaw[1], M.geo.glove, -0.0495, -1); gloves = true;
    },
    setCarry(on) { st.carryT = on ? 1 : 0; },
    setEars(on) { earT = on ? 1 : 0; },
    /** Куди тягнуться руки, у системі грудей: [x, y, z] або null */
    reach(l, r, lean = 0) { if (l) tL.set(...l); if (r) tR.set(...r); st.reachT = l || r ? 1 : 0; st.leanT = l || r ? lean : 0; },
    headPosition: out => by.head.getWorldPosition(out),
    tipWorld: out => tip.getWorldPosition(out),
    place(x, z, h) { st.x = x; st.z = z; st.heading = h; },
    update(dt, speed) {
      st.t += dt; const e = 1 - Math.exp(-9 * dt); st.speed += (speed - st.speed) * e; st.carry += (st.carryT - st.carry) * e; st.reach += (st.reachT - st.reach) * (1 - Math.exp(-6 * dt)); st.lean += (st.leanT - st.lean) * e;
      earK += (earT - earK) * (1 - Math.exp(-7 * dt)); ears.rotation.x = -2.05 * (1 - earK);
      const v = st.speed, run = smooth(2.2, 3.6, v), stride = 1.42 + 0.75 * run, k = Math.min(1, v / 1.2); st.phase += v * dt / stride * 6.28318;
      const A = (0.42 + 0.2 * run) * k, breathe = Math.sin(st.t * 1.7) * 0.012;
      let top = 0;
      for (const [S, o] of [['L', 0], ['R', Math.PI]]) {
        const p = st.phase + o, hip = A * Math.sin(p) + 0.05 * k, sw = Math.max(0, Math.cos(p)), flex = 0.04 + (0.1 + (0.85 + 0.45 * run) * sw ** 1.4) * k;
        by['hi' + S].rotation.set(hip, 0, S === 'L' ? -0.03 : 0.03); by['kn' + S].rotation.x = -flex; by['an' + S].rotation.x = (flex - hip) * (0.9 - 0.45 * sw * k);
        top = Math.max(top, T1 * Math.cos(hip) + T2 * Math.cos(hip - flex));
      }
      by.hips.position.y = top + 0.09 + 0.02; by.hips.rotation.set(0, -0.07 * k * Math.sin(st.phase), 0.02 * k * Math.sin(st.phase));
      by.spine.rotation.set(-0.03 - 0.1 * run - 0.05 * st.carry - st.lean * 0.5, 0.05 * k * Math.sin(st.phase), 0); by.chest.rotation.set(-0.02 - st.lean * 0.5 + breathe, 0.07 * k * Math.sin(st.phase), 0);
      by.head.rotation.set(0.04 + 0.1 * run - st.lean * 0.2 - 0.22 * Math.max(st.carry, st.reach) , st.lookY + 0.06 * Math.sin(st.t * 0.6) * (1 - k), 0);
      root.position.set(st.x, 0, st.z); root.rotation.y = st.heading; if (aimOn) aimTongs();
      const sL = -(0.35 + 0.3 * run) * k * Math.sin(st.phase), w = Math.max(st.carry, st.reach);
      arm('L', st.reach > st.carry ? tL : cL, w, sL); arm('R', st.reach > st.carry ? tR : cR, w, -sL);
      tongs.visible = st.carryT > 0 && st.carry > 0.35; gripNow += (turn(grip) - gripNow) * Math.min(1, dt * 14); jaw[0].rotation.y = gripNow; jaw[1].rotation.y = -gripNow;
      const hand = gloves && tongs.visible ? 0.001 : 1; by.haL.scale.setScalar(hand); by.haR.scale.setScalar(hand);          // на важелях лежать змодельовані краги, свої кисті ховаємо
    },
    dispose() { scene.remove(root); mesh.geometry.dispose(); cloth.dispose(); mesh.skeleton.dispose(); lens.geometry.dispose(); lens.material.dispose(); for (const j of jaw) j.clear(); root.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }
  };
}
