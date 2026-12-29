// Дорожні робітники: та сама проста фігура, що й перехожі (passers.js), у помаранчевому жилеті з білими смугами й касці, з лопатою або червоним прапорцем.
// Усі робітники – один виклик малювання (другий, якщо частина людей далеко), лопати – ще один, прапорці – ще один. Осі як у грі: y – угору, −z – уперед.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createPassers, pack } from './passers.js';

export const JOBS = ['shovel', 'flag', 'stand'];
const VESTS = [0xe8601a, 0xd9e021].map(pack), JACKETS = [0x2c3a4d, 0x3a3f45, 0x4a4f3c].map(pack), TROUSERS = [0x2b3038, 0x39404a, 0x3c3a33].map(pack), SKINS = [0xd3a486, 0xc99a7c, 0xb98768].map(pack), LIGHT = pack(0xe9e8df), GLOVE = pack(0x8a6a3c), HAIR = pack(0x2a1d15);
/** Вбрання: жилет помаранчевий, у кожного четвертого – жовтий; каска й смуги білі */
export function wear(look) {
  const h = k => { const v = Math.sin((look + 0.021) * 91.7 * k) * 43758.5453; return v - Math.floor(v); }, pick = (a, k) => a[Math.floor(h(k) * a.length) % a.length], legs = pick(TROUSERS, 2);
  return { kind: 0, tone: [VESTS[h(1) < 0.75 ? 0 : 1], legs, pick(SKINS, 3), HAIR, LIGHT, pick(JACKETS, 4), legs, GLOVE] };
}
/** Руки за роботою: [плече, лікоть лівої, плече, лікоть правої, поворот лівої, правої до середини]; t – секунди */
export function armsOf(job, t = 0) {
  if (job === 'shovel') { const s = Math.sin(t * 2.1) * 0.13; return [0.64 + s, 0.12, -0.2 + s, 2.1, 0.48, -0.72]; }
  if (job === 'flag') return [0.04, 0.18, 0.95 + Math.sin(t * 1.9) * 0.05, 1.05, 0, 0.12];
  return [0.03, 0.2, 0.05, 0.22, 0, 0];
}
/** Де кисть: side −1 – ліва, 1 – права. Ті самі кути й довжини, що в шейдері passers.js */
export function handAt(arms, side, out = new THREE.Vector3()) {
  const i = side < 0 ? 0 : 2, a = arms[i], b = a + arms[i + 1], q = arms[side < 0 ? 4 : 5], z = -0.29 * Math.sin(a) - 0.33 * Math.sin(b), dx = 0.045 * side;
  return out.set(0.2 * side + dx * Math.cos(q) - z * Math.sin(q), 1.4 - 0.29 * Math.cos(a) - 0.33 * Math.cos(b), dx * Math.sin(q) + z * Math.cos(q));
}

const paint = (g, hex) => { const c = new THREE.Color(hex), n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); g.deleteAttribute('uv'); return g; };
/** Лопата: лезо внизу (y = 0), держак угору; «уперед» леза – місцеве −z */
const shovel = () => mergeGeometries([paint(new THREE.CylinderGeometry(0.015, 0.017, 1.36, 5).translate(0, 0.94, 0), 0x9a7748), paint(new THREE.BoxGeometry(0.23, 0.3, 0.014).translate(0, 0.14, 0), 0x6f7479), paint(new THREE.BoxGeometry(0.14, 0.03, 0.03).translate(0, 1.62, 0), 0x3a3a3a)]);
/** Прапорець: рука тримає держак за низ, полотнище – убік */
function flag() {
  const cloth = new THREE.PlaneGeometry(0.42, 0.32, 4, 1).translate(0.22, 0.5, 0), p = cloth.attributes.position; for (let i = 0; i < p.count; i++) { p.setZ(i, Math.sin(p.getX(i) * 13) * 0.025); p.setY(i, p.getY(i) - p.getX(i) * 0.14); } cloth.computeVertexNormals();
  return mergeGeometries([paint(new THREE.CylinderGeometry(0.009, 0.011, 0.78, 5).translate(0, 0.28, 0), 0xb59a6a), paint(cloth, 0xc8201c)]);
}

/**
 * max – скільки робітників щонайбільше. Кожен кадр: begin(x, z) → add(…) на людину → end(); x, z – камера або тягач.
 * add({ x, y, z, h, job, t, look, id }): y – земля, h – куди дивиться (як heading: 0 – до −z), job – 'shovel', 'flag' або 'stand', t – секунди, look 0…1 – вбрання
 */
export function createWorkers({ root, quality, max = 2 }) {
  const men = createPassers({ root, quality, max, figures: ['worker'], wear }), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, side: THREE.DoubleSide }), tools = {};
  for (const [job, g] of [['shovel', shovel()], ['flag', flag()]]) { const m = tools[job] = new THREE.InstancedMesh(g, mat, max); m.name = 'worker_' + job; m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = quality.shadows; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(m); }
  const M = new THREE.Matrix4(), T = new THREE.Matrix4(), L = new THREE.Vector3(), R = new THREE.Vector3(), U = new THREE.Vector3(), X = new THREE.Vector3(), Z = new THREE.Vector3(), REST = [0, 0.1];
  return {
    meshes: [...men.meshes, ...Object.values(tools)],
    begin(x, z) { men.begin(x, z, false); for (const m of Object.values(tools)) m.count = 0; },
    add({ x, y, z, h = 0, job = 'stand', t = 0, look = 0, id = 0 }) {
      const arms = armsOf(job, t + look * 7), tool = tools[job]; M.makeRotationY(h).setPosition(x, y, z); men.add(M, id, look, REST, REST, 0, arms); if (!tool || tool.count >= max) return;
      handAt(arms, 1, R);
      if (job === 'shovel') { handAt(arms, -1, L); U.subVectors(R, L).normalize(); X.set(1, 0, 0).addScaledVector(U, -U.x).normalize(); Z.crossVectors(X, U); const k = (L.y - 0.02) / U.y; T.makeBasis(X, U, Z).setPosition(L.x - U.x * k, 0.02, L.z - U.z * k); }
      else T.makeRotationZ(Math.sin((t + look * 7) * 2.6) * 0.42).setPosition(R);
      tool.setMatrixAt(tool.count++, T.premultiply(M));
    },
    end() { men.end(); for (const m of Object.values(tools)) { m.visible = m.count > 0; if (m.visible) m.instanceMatrix.needsUpdate = true; } },
    dispose() { men.dispose(); for (const m of Object.values(tools)) { m.removeFromParent(); m.geometry.dispose(); m.dispose(); } mat.dispose(); }
  };
}
