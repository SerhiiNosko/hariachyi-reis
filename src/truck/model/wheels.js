// Колеса: 12 шин і диски одними InstancedMesh. Протектор – справжні поздовжні канавки + карта висот для поперечних ламелей.
import * as THREE from 'three';
import { DIM } from '../config.js';
import { Kit, canvasTexture, rng, worn } from './kit.js';

const TREAD = [-0.125, -0.092, -0.09, -0.08, -0.078, -0.041, -0.039, -0.03, -0.028, 0.028, 0.03, 0.039, 0.041, 0.078, 0.08, 0.09, 0.092, 0.125], DEEP = new Set([-0.09, -0.08, -0.039, -0.03, 0.03, 0.039, 0.08, 0.09]);
function tyreGeometry(hi) {
  const wall = [[-0.112, 0.288], [-0.138, 0.31], [-0.156, 0.365], [-0.159, 0.415], [-0.152, 0.458], [-0.143, 0.485]], pts = [...wall], n = wall.length;
  for (const x of hi ? TREAD : [-0.125, -0.06, 0, 0.06, 0.125]) pts.push([x, Math.abs(x) === 0.125 ? 0.4985 : DEEP.has(x) && hi ? 0.485 : 0.5]);
  for (const [x, y] of [...wall].reverse()) pts.push([-x, y]);
  const g = new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[1], p[0])), hi ? 56 : 24), uv = g.attributes.uv, m = pts.length;
  // розгортка: v 0–0,3 – бокова, 0,3–0,7 – протектор
  for (let i = 0; i < uv.count; i++) { const j = i % m, x = pts[j][0]; uv.setY(i, j < n ? 0.3 * j / n : j >= m - n ? 1 - 0.3 * (m - 1 - j) / n : 0.5 + x * 1.55); }
  return g.rotateZ(-Math.PI / 2);
}
function tyreMaps() {
  const draw = bump => (c, w, h) => {
    const r = rng(21); c.fillStyle = bump ? '#808080' : '#2a2a2b'; c.fillRect(0, 0, w, h);
    const a = h * 0.3, b = h * 0.7;
    if (bump) { for (let i = 0; i < 64; i++) { const x = i * w / 64; c.fillStyle = '#d8d8d8'; c.fillRect(x, a, w / 64, b - a); c.strokeStyle = '#101010'; c.lineWidth = w / 330; for (let k = 0; k < 5; k++) { const y0 = a + (b - a) * (k + 0.06) / 5, y1 = a + (b - a) * (k + 0.94) / 5; c.beginPath(); c.moveTo(x + (k & 1 ? 6 : 0), y0); c.lineTo(x + 8 + (k & 1 ? 0 : 6), (y0 + y1) / 2); c.lineTo(x + (k & 1 ? 6 : 0), y1); c.stroke(); } } }
    else { c.fillStyle = '#343230'; c.fillRect(0, a, w, b - a); for (let i = 0; i < 1400; i++) { c.fillStyle = `rgba(${110 + r() * 40},${95 + r() * 30},70,${r() * 0.16})`; c.fillRect(r() * w, r() * h, 2 + r() * 22, 1 + r() * 4); } }
    c.fillStyle = c.strokeStyle = bump ? '#f0f0f0' : '#3a3a3b'; c.lineWidth = 2; for (const y of [0.05, 0.27, 0.73, 0.95]) { c.beginPath(); c.moveTo(0, h * y); c.lineTo(w, h * y); c.stroke(); }
    c.font = `bold ${h * 0.075}px Arial, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle';
    for (let i = 0; i < 3; i++) for (const [y, f] of [[0.16, -1], [0.84, 1]]) { c.save(); c.translate(w * (i + 0.5) / 3, h * y); c.scale(f, f); c.fillText(i & 1 ? '152/148 L   ВСІ СЕЗОНИ' : '315/80 R 22,5', 0, 0); c.restore(); }
  };
  return { map: canvasTexture(1024, 256, draw(false), { srgb: true }), bump: canvasTexture(1024, 256, draw(true)) };
}
function rimGeometry(front, hi) {
  const k = new Kit(), seg = hi ? 40 : 16, A = 0xc6cacc, D = 0x16181a, P = front ? [[0.114, 0.3], [0.121, 0.288], [0.106, 0.272], [0.03, 0.262], [0.005, 0.245], [0.02, 0.215], [0.05, 0.19], [0.055, 0.125], [0.085, 0.112], [0.1, 0.085], [0.104, 0]] : [[0.114, 0.3], [0.121, 0.288], [0.106, 0.272], [0.05, 0.264], [-0.05, 0.258], [-0.075, 0.235], [-0.06, 0.19], [-0.058, 0.135], [0.05, 0.12], [0.085, 0.1], [0.09, 0]];
  k.add('m', new THREE.LatheGeometry(P.map(p => new THREE.Vector2(p[1], p[0])), seg).rotateZ(-Math.PI / 2), A);
  const xh = front ? 0.019 : -0.066, xn = front ? 0.062 : -0.046; for (let i = 0; i < 10; i++) { const a = (i + 0.5) / 10 * Math.PI * 2, b = i / 10 * Math.PI * 2; k.cyl('m', D, 0.022, 0.014, 'x', xh, Math.sin(a) * 0.222, Math.cos(a) * 0.222, { seg: hi ? 12 : 5 }); k.cyl('m', 0xe2e4e6, 0.0165, front ? 0.034 : 0.04, 'x', xn, Math.sin(b) * 0.1675, Math.cos(b) * 0.1675, { seg: hi ? 6 : 4 }); }
  return k.geometry('m');
}

export function createWheels(mats, quality, root) {
  const hi = quality.id === 'high', list = [], maps = tyreMaps(), R = DIM.wheelR, T = DIM.tr;
  const tyre = new THREE.MeshStandardMaterial({ map: maps.map, bumpMap: maps.bump, bumpScale: hi ? 5 : 3, roughness: 0.93, metalness: 0 });
  const rim = new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.3 });
  worn(tyre, mats.U, false, quality.id === 'low'); worn(rim, mats.U, true, quality.id === 'low');
  const add = (o) => list.push({ sx: 1, steer: 0, ...o });
  for (const m of [-1, 1]) { add({ x: m * 1.03, z: -DIM.wheelbase, m, steer: 1, rim: 'front' }); add({ x: m * 1.09, z: 0, m, rim: 'rear' }); add({ x: m * 0.755, z: 0, m, rim: null }); for (const k of [-1, 0, 1]) add({ x: m * 1.04, z: T.axle + k * T.axleStep, m, tr: 1, sx: 1.2, rim: 'rear' }); }
  const mk = (g, mat, n, cast) => { const i = new THREE.InstancedMesh(g, mat, n); i.frustumCulled = false; i.castShadow = cast; i.receiveShadow = true; i.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(i); return i; };
  const tyres = mk(tyreGeometry(hi), tyre, list.length, true), front = mk(rimGeometry(true, hi), rim, 2, false), rear = mk(rimGeometry(false, hi), rim, list.filter(w => w.rim === 'rear').length, false);
  const A = new THREE.Matrix4(), B = new THREE.Matrix4(), E = new THREE.Euler(0, 0, 0, 'YXZ'), S = new THREE.Vector3(), P = new THREE.Vector3(), Q = new THREE.Quaternion();
  mats.all.tyre = tyre; mats.all.rim = rim;
  return {
    update(tractor, trailer, delta, spin, spinT) {
      let f = 0, r = 0; tractor.updateMatrix(); trailer.updateMatrix();
      for (let i = 0; i < list.length; i++) {
        const w = list[i], a = w.tr ? spinT : spin; E.set(w.m > 0 ? -a : a, (w.steer ? delta : 0) + (w.m > 0 ? 0 : Math.PI), 0); Q.setFromEuler(E);
        A.compose(P.set(w.x, R, w.z), Q, S.set(w.sx, 1, 1)); B.multiplyMatrices(w.tr ? trailer.matrix : tractor.matrix, A);
        tyres.setMatrixAt(i, B); if (w.rim === 'front') front.setMatrixAt(f++, B); else if (w.rim === 'rear') rear.setMatrixAt(r++, B);
      }
      tyres.instanceMatrix.needsUpdate = front.instanceMatrix.needsUpdate = rear.instanceMatrix.needsUpdate = true;
    },
    dispose() { for (const m of [tyres, front, rear]) { m.geometry.dispose(); m.dispose(); } maps.map.dispose(); maps.bump.dispose(); tyre.dispose(); rim.dispose(); }
  };
}
