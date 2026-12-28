// Каскадні тіні: сітка текселів не пливе за камерою, а три карти разом покривають усе, що видно.
import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { createCascades, findSun } from '../src/render/cascades.js';

function stage(el = 0.7, az = 1.1) {
  const scene = new THREE.Scene(), world = new THREE.Group(), sun = new THREE.DirectionalLight(); world.name = 'world'; scene.add(world); world.add(sun, sun.target); sun.castShadow = true;
  const dir = new THREE.Vector3(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az)), cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.1, 6000), c = createCascades(2048);
  const shot = (x, y, z, yaw = 0) => { sun.target.position.set(x, 0, z); sun.position.copy(sun.target.position).addScaledVector(dir, 260); cam.position.set(x, y, z); cam.rotation.set(-0.05, yaw, 0, 'YXZ'); cam.updateMatrixWorld(); assert.ok(c.fit(scene, cam)); scene.updateMatrixWorld(true); const L = scene.userData.cascades.lights; for (const l of L) if (l.shadow.needsUpdate) { l.shadow.updateMatrices(l); l.shadow.needsUpdate = false; } return L; };
  return { scene, cam, shot };
}
const uv = (l, p) => { const v = new THREE.Vector4(p.x, p.y, p.z, 1).applyMatrix4(l.shadow.matrix); return [v.x / v.w, v.y / v.w, v.z / v.w]; };

test('каскади: точка землі лишається на тому самому місці текселя, поки камера їде', () => {
  const s = stage(), p = new THREE.Vector3(1010, 2, -1990), seen = [[], [], []];
  for (let i = 0; i < 40; i++) s.shot(1003 + i * 0.137, 3 + Math.sin(i) * 0.2, -1980 - i * 0.31, i * 0.004).forEach((l, k) => { const [u, v] = uv(l, p); seen[k].push([u * 2048, v * 2048]); });
  for (const a of seen) for (const q of a) for (const e of [0, 1]) { const d = q[e] - a[0][e], off = Math.abs(d - Math.round(d)); assert.ok(off < 0.02, `зсув сітки ${off.toFixed(3)} текселя`); }
});
test('каскади: усе видиме до 300 м потрапляє в якусь карту, ближнє – у найдрібнішу', () => {
  const s = stage(0.35); const L = s.shot(-500, 3, 700, 0.8);
  for (const d of [2, 8, 20, 40, 80, 150, 300]) for (const x of [-0.95, 0, 0.95]) for (const y of [-0.95, 0, 0.6]) {
    const f = new THREE.Vector3(x, y, 0.5).unproject(s.cam).sub(s.cam.position).normalize(), p = s.cam.position.clone().addScaledVector(f, d / Math.max(0.3, -new THREE.Vector3(0, 0, -1).applyQuaternion(s.cam.quaternion).dot(f) * -1));
    const k = L.findIndex(l => { const [u, v, z] = uv(l, p); return Math.max(Math.abs(u - 0.5), Math.abs(v - 0.5)) < 0.5 && z > 0 && z < 1; }); assert.ok(k >= 0, `${d} м – поза картами`); if (d <= 20) assert.equal(k, 0, `${d} м – карта ${k}`);
  }
});
test('каскади: у цеху своє світло – туди не втручаємося', () => {
  const s = new THREE.Scene(), l = new THREE.DirectionalLight(); l.castShadow = true; s.add(l); assert.equal(findSun(s), null); assert.equal(createCascades(1024).fit(s, new THREE.PerspectiveCamera()), false); assert.equal(s.children.length, 1);
});
