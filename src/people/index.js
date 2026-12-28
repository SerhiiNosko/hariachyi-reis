// Натуральні люди: одна обтягнута сітка на людину, кістки й спокійна поза – як у REST цехового worker.js (метри, y вгору, обличчям до −Z).
// Дані (data.js) створює dev/human: тіло Blender Studio CC0, одяг, поза й карти – свої. Рівні: high – карти 1024, medium – 512, low – кольори вершин.
import * as THREE from 'three';
import { unzlibSync } from 'three/addons/libs/fflate.module.js';
import { PEOPLE } from './data.js';

export const REST = [['hips', null, 0, 0.94, 0], ['spine', 'hips', 0, 1.08, 0], ['chest', 'spine', 0, 1.26, 0], ['head', 'chest', 0, 1.55, 0.005],
  ['shL', 'chest', -0.195, 1.44, 0], ['elL', 'shL', -0.215, 1.15, 0], ['haL', 'elL', -0.215, 0.89, 0], ['shR', 'chest', 0.195, 1.44, 0], ['elR', 'shR', 0.215, 1.15, 0], ['haR', 'elR', 0.215, 0.89, 0],
  ['hiL', 'hips', -0.095, 0.92, 0], ['knL', 'hiL', -0.1, 0.5, 0], ['anL', 'knL', -0.1, 0.09, 0.01], ['hiR', 'hips', 0.095, 0.92, 0], ['knR', 'hiR', 0.1, 0.5, 0], ['anR', 'knR', 0.1, 0.09, 0.01],
  ['ears', 'head', 0, 1.722, -0.02]];                                    // ears – навушники на касці: rotation.x −2,05 – підняті
export const LEVEL = { high: 0, medium: 1, low: 2 };
const bytes = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < a.length; i++) a[i] = b.charCodeAt(i); return a; };

/** Розпакувати рівень high: номери трикутників, точки й розгортка (прогноз паралелограмом), нормалі, ваги, кольори вершин, списки грубіших рівнів */
function unpack(D) {
  const { n, low, t, lo, hi } = D.meta, raw = unzlibSync(bytes(D.geo)); let o = 0; const u8 = len => raw.subarray(o, o += len), u16 = len => { const a = new Uint16Array(len); for (let i = 0; i < len; i++) a[i] = raw[o + i] | raw[o + len + i] << 8; o += len * 2; return a; }, zig = v => v >>> 1 ^ -(v & 1);
  const I = u16(t[0]); for (let i = 0, m = 0; i < I.length; i++) { const v = m - I[i]; if (v === m) m++; I[i] = v; }
  const R = [0, 1, 2, 3, 4].map(() => u16(n)), X = R.map(() => new Int32Array(n)), opp = new Map(); let seen = -1;
  for (let i = 0; i < I.length; i += 3) {
    const a = I[i], b = I[i + 1], c = I[i + 2];
    for (let k = 0; k < 3; k++) { const v = I[i + k]; if (v <= seen) continue; seen = v; const q = k === 2 ? opp.get(b * 65536 + a) : undefined; for (let j = 0; j < 5; j++) { const x = X[j]; x[v] = zig(R[j][v]) + (q !== undefined ? x[a] + x[b] - x[q] : k === 2 ? x[b] : k === 1 ? x[a] : v ? x[v - 1] : 0); } }
    opp.set(a * 65536 + b, c); opp.set(b * 65536 + c, a); opp.set(c * 65536 + a, b);
  }
  const bone = [0, 1, 2, 3].map(() => u8(n)), w = [0, 1, 2].map(() => u8(n)), run = len => { const a = u16(len); let p = 0; for (let i = 0; i < len; i++) a[i] = p += zig(a[i]); return a; }, own = run(low), rgb = [0, 1, 2].map(() => run(low)), index = [I, ...t.slice(1).map(run)];
  const P = new Float32Array(n * 3), N = new Float32Array(n * 3), weld = new Map(), of = new Uint16Array(n); for (let i = 0; i < n; i++) { for (let k = 0; k < 3; k++) P[i * 3 + k] = lo[k] + X[k][i] / 16383 * (hi[k] - lo[k]); const key = (X[0][i] * 16384 + X[1][i]) * 16384 + X[2][i]; if (!weld.has(key)) weld.set(key, i); of[i] = weld.get(key); }
  for (let i = 0; i < I.length; i += 3) {                                 // нормалі – спільні для точок, розрізаних розгорткою
    const a = I[i] * 3, b = I[i + 1] * 3, c = I[i + 2] * 3, ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2], n3 = [uy * vz - uz * vy, uz * vx - ux * vz, ux * vy - uy * vx]; for (let k = 0; k < 3; k++) { const v = of[I[i + k]] * 3; N[v] += n3[0]; N[v + 1] += n3[1]; N[v + 2] += n3[2]; }
  }
  return { n, P, N, of, U: X[3], V: X[4], bone, w, own, rgb, index };
}
/** Масиви одного рівня: лише ті вершини, які він використовує. Чиста функція (tests/people.data.test.js) */
export function decode(D, level) {
  const d = unpack(D), last = level === d.index.length - 1, src = d.index[level], map = new Int32Array(d.n).fill(-1), used = last ? [...d.own] : [], index = last ? src : new Uint16Array(src.length); if (!last) for (let i = 0; i < src.length; i++) { const v = src[i]; if (map[v] < 0) { map[v] = used.length; used.push(v); } index[i] = map[v]; }
  const n = used.length, position = new Float32Array(n * 3), normal = new Int8Array(n * 4), uv = new Uint16Array(n * 2), skinIndex = new Uint8Array(n * 4), skinWeight = new Uint8Array(n * 4), color = last ? new Float32Array(n * 3) : null;
  used.forEach((v, i) => {
    const m = d.of[v] * 3, l = 127 / (Math.hypot(d.N[m], d.N[m + 1], d.N[m + 2]) || 1); for (let k = 0; k < 3; k++) { position[i * 3 + k] = d.P[v * 3 + k]; normal[i * 4 + k] = Math.round(d.N[m + k] * l); } uv[i * 2] = Math.round(d.U[v] / 4095 * 65535); uv[i * 2 + 1] = Math.round(d.V[v] / 4095 * 65535);
    let r = 255; for (let k = 3; k > 0; k--) { const x = Math.round(d.w[k - 1][v] / 63 * 255); skinWeight[i * 4 + k] = x; r -= x; } skinWeight[i * 4] = r; for (let k = 0; k < 4; k++) skinIndex[i * 4 + k] = d.bone[k][v];
    if (last) for (let k = 0; k < 3; k++) { const c = d.rgb[k][i] / 255; color[i * 3 + k] = c < 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4; }
  });
  return { position, normal, uv, skinIndex, skinWeight, color, index, solid: D.meta.solid[level], bones: D.meta.bones };
}

const cache = new Map();
function geometry(kind, level) {
  const d = decode(PEOPLE[kind], level), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d.position, 3)); g.setAttribute('normal', new THREE.BufferAttribute(d.normal, 4, true));
  g.setAttribute('skinIndex', new THREE.BufferAttribute(d.skinIndex, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(d.skinWeight, 4, true)); if (d.color) g.setAttribute('color', new THREE.BufferAttribute(d.color, 3)); else g.setAttribute('uv', new THREE.BufferAttribute(d.uv, 2, true));
  g.setIndex(new THREE.BufferAttribute(d.index, 1)); g.userData = { solid: d.solid, all: d.index.length }; g.computeBoundingSphere(); return g;
}
/** Карта: полотно з рівним кольором, доки картинка розпаковується, тоді – справжня. draw(ctx, img, size) малює її */
function canvasMap(src, size, fill, srgb, draw) {
  const cv = document.createElement('canvas'); cv.width = cv.height = size; const x = cv.getContext('2d', { willReadFrequently: !!draw }); x.fillStyle = fill; x.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(cv); t.anisotropy = 8; if (srgb) t.colorSpace = THREE.SRGBColorSpace; const img = new Image(); let live = true;
  t.userData.ready = new Promise(ok => { img.onload = () => { if (live) { draw ? draw(x, img, size) : x.drawImage(img, 0, 0, size, size); t.needsUpdate = true; } ok(); }; img.onerror = () => ok(); }); img.src = 'data:image/webp;base64,' + src; t.addEventListener('dispose', () => { live = false; }); return t;
}
/** Нормалі лежать двома сірими картинками одна під одною (x, y) – так стискання не псує напрямку */
function drawNormal(x, img, N) {
  const cv = document.createElement('canvas'); cv.width = N; cv.height = N * 2; const c = cv.getContext('2d', { willReadFrequently: true }); c.drawImage(img, 0, 0, N, N * 2); const s = c.getImageData(0, 0, N, N * 2).data, im = x.createImageData(N, N), d = im.data, half = N * N * 4;
  for (let i = 0; i < half; i += 4) { const a = s[i] / 127.5 - 1, b = s[half + i] / 127.5 - 1; d[i] = s[i]; d[i + 1] = s[half + i]; d[i + 2] = 127.5 + 127.5 * Math.sqrt(Math.max(0, 1 - a * a - b * b)); d[i + 3] = 255; } x.putImageData(im, 0, 0);
}
function assets(kind, level, light) {
  const key = `${kind}/${level}/${light}`; let a = cache.get(key); if (a) { a.users++; return a; } const D = PEOPLE[kind], N = level ? D.size / 2 : D.size;
  const material = level === 2 ? new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }) : new THREE.MeshStandardMaterial({ map: canvasMap(D.color, N, '#6b6660', true), normalMap: canvasMap(D.normal, N, '#8080ff', false, drawNormal), roughnessMap: canvasMap(D.rough, D.size / 4, '#cccccc', false), roughness: 1, metalness: 0 });
  material.color.setScalar(light); a = { geometry: geometry(kind, level), material, users: 1, views: [], drop() { if (--a.users) return; cache.delete(key); a.geometry.dispose(); a.views.forEach(v => v.dispose()); for (const k of ['map', 'normalMap', 'roughnessMap']) material[k]?.dispose(); material.dispose(); } }; cache.set(key, a); return a;
}
export const KINDS = Object.keys(PEOPLE);

/** kind: 'tech' – технолог, 'driver' – водій, 'lab' – лаборант. light – підсвітити карту (водієві в темній кабіні 1,8). Повертає { mesh, bones, ready, setExtra(on), dispose() }; mesh додати до свого вузла */
export function createPerson({ kind = 'tech', quality = 'medium', light = 1 } = {}) {
  const level = LEVEL[quality?.id ?? quality] ?? 1, a = assets(kind, level, light), g = a.geometry, own = new THREE.BufferGeometry(); for (const k in g.attributes) own.setAttribute(k, g.attributes[k]); own.setIndex(g.index); own.boundingSphere = g.boundingSphere; a.views.push(own);   // своє вікно малювання (фартух), спільні дані
  const list = REST.map(([n]) => { const b = new THREE.Bone(); b.name = n; return b; }), bones = Object.fromEntries(list.map(b => [b.name, b])), at = Object.fromEntries(REST.map(r => [r[0], r.slice(2)]));
  for (const [n, p] of REST) { const q = p ? at[p] : [0, 0, 0]; bones[n].position.set(at[n][0] - q[0], at[n][1] - q[1], at[n][2] - q[2]); if (p) bones[p].add(bones[n]); }
  const mesh = new THREE.SkinnedMesh(own, a.material); mesh.add(bones.hips); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(list)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; mesh.name = 'людина ' + kind; let dead = false; const setExtra = on => own.setDrawRange(0, on ? g.userData.all : g.userData.solid);
  return {
    mesh, bones, eye: PEOPLE[kind].meta.eye, ready: Promise.all(['map', 'normalMap', 'roughnessMap'].map(k => a.material[k]?.userData.ready)),
    /** Знімна частина: у технолога – фартух, у водія – рукави й рукавиці (руки на кермі вже має hands.js). Зайвих викликів немає */
    setExtra, setApron: setExtra, setArms: setExtra,
    dispose() { if (dead) return; dead = true; mesh.removeFromParent(); mesh.skeleton.dispose(); a.drop(); }
  };
}

const DOWN = new THREE.Vector3(0, -1, 0), A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(), Q = new THREE.Quaternion(), QI = new THREE.Quaternion();
/** Рука тягнеться долонею до точки p (координати mesh); лікоть – у бік pole. side: 'L' | 'R' */
export function reach(person, side, p, pole = [side === 'L' ? -0.6 : 0.6, -1, 0.1]) {
  const { bones: b, mesh } = person, sh = b['sh' + side], el = b['el' + side], ha = b['ha' + side], L1 = el.position.length(), L2 = ha.position.length() + 0.07; mesh.updateWorldMatrix(true, true);
  sh.parent.worldToLocal(mesh.localToWorld(A.fromArray(p))).sub(sh.position); let d = A.length(); A.divideScalar(d); d = Math.min(d, L1 + L2 - 1e-3); const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
  B.fromArray(pole); B.addScaledVector(A, -A.dot(B)).normalize().multiplyScalar(h).addScaledVector(A, a); C.copy(A).multiplyScalar(d).sub(B).normalize(); sh.quaternion.setFromUnitVectors(C.set(0, 0, 0).copy(el.position).normalize(), B.clone().normalize());
  C.copy(A).multiplyScalar(d).sub(B).normalize().applyQuaternion(QI.copy(sh.quaternion).invert()); el.quaternion.copy(Q.setFromUnitVectors(DOWN, C)); ha.quaternion.identity();
}
// Хват: центр отвору в кулаці відносно зап'ястка й вісь цього отвору (уперед, з боку великого пальця) – для правої руки, у спокійній позі
const HOLE = new THREE.Vector3(-0.020, -0.104, -0.010), AXIS = new THREE.Vector3(-0.376, 0.240, -0.895).normalize(), FRONT = new THREE.Vector3(0, 0, -1), V = () => new THREE.Vector3();
const g1 = V(), g2 = V(), g3 = V(), S0 = V(), W0 = V(), E0 = V(), U = V(), G = V(), H = V(), m1 = new THREE.Matrix4(), m2 = new THREE.Matrix4(), qh = new THREE.Quaternion(), qs = new THREE.Quaternion(), qe = new THREE.Quaternion();
/** Поворот, що веде пару (вісь a, бік b) у пару (вісь c, бік d) */
const frame = (out, a, b, c, d) => { const base = (m, x, y) => { g1.copy(x).normalize(); g2.copy(y).addScaledVector(g1, -g1.dot(y)).normalize(); g3.crossVectors(g1, g2); return m.makeBasis(g1, g2, g3); }; base(m1, a, b); base(m2, c, d); return out.setFromRotationMatrix(m2.multiply(m1.transpose())); };
/** Рука тримає стрижень (важіль кліщів): point – точка хвату, dir – напрям стрижня вперед, обидва в системі кістки chest; w – частка 0…1 від поточної пози.
 *  Лікоть відведений назовні, кулак на стрижні, решту скручування ділять лікоть і зап'ясток. bones – кістки людини, side: 'L' | 'R', roll – наскільки долоні повернуті одна до одної (0 – угору) */
export function grip(bones, side, point, dir, w = 1, pole = [0.85, -0.75, 0.35], roll = 0.6) {
  if (w < 0.001) return; const m = side === 'L' ? -1 : 1, sh = bones['sh' + side], el = bones['el' + side], ha = bones['ha' + side], L1 = el.position.length(), L2 = ha.position.length(), hole = C.copy(HOLE).setX(HOLE.x * m), axis = B.copy(AXIS).setX(AXIS.x * m);
  S0.copy(sh.position); G.copy(point).sub(S0).normalize();
  for (let i = 0; i < 4; i++) {
    A.copy(G).addScaledVector(dir, -dir.dot(G)).normalize().multiplyScalar(1 - roll).addScaledVector(DOWN, roll); frame(qh, axis, DOWN, dir, A); W0.copy(hole).applyQuaternion(qh).negate().add(point); U.copy(W0).sub(S0); let d = U.length(); U.divideScalar(d); d = Math.min(d, (L1 + L2) * 0.995); const a = (L1 * L1 - L2 * L2 + d * d) / (2 * d), h = Math.sqrt(Math.max(0, L1 * L1 - a * a));
    E0.set(pole[0] * m, pole[1], pole[2]); E0.addScaledVector(U, -U.dot(E0)).normalize().multiplyScalar(h).addScaledVector(U, a); W0.copy(U).multiplyScalar(d); G.copy(W0).sub(E0).normalize();
  }
  U.copy(E0).normalize(); frame(qs, A.copy(el.position), FRONT, U, G);                                 // плече: передпліччя згинається вперед у власній площині
  const c = U.dot(G); H.copy(G).addScaledVector(U, -c).normalize().multiplyScalar(c).addScaledVector(U, -Math.sqrt(Math.max(0, 1 - c * c)));   // «перед» передпліччя без скручування
  g3.copy(FRONT).applyQuaternion(qh); g3.addScaledVector(G, -G.dot(g3)).normalize(); const t = Math.atan2(A.crossVectors(H, g3).dot(G), H.dot(g3)); H.applyAxisAngle(G, t * 0.6); frame(qe, DOWN, FRONT, G, H);
  QI.copy(qs).invert(); Q.copy(qe).invert().multiply(qh); qe.premultiply(QI); sh.quaternion.slerp(qs, w); el.quaternion.slerp(qe, w); ha.quaternion.slerp(Q, w); return t;
}
/** Посадити за кермо: стегна вперед, гомілки вниз, спина трохи назад. Мітку mesh поставити так, щоб плечі (y = 1,44) стали на місце плечей у кабіні */
export function sit(person, { lean = 0.06, spread = 0.10, knee = 1.25 } = {}) {
  const b = person.bones; b.spine.rotation.x = lean; b.chest.rotation.x = -lean * 0.4; b.head.rotation.x = -lean * 0.6; for (const [s, m] of [['L', -1], ['R', 1]]) { b['hi' + s].rotation.set(1.42, 0, m * spread); b['kn' + s].rotation.x = -knee; b['an' + s].rotation.x = 0.1; }
}
