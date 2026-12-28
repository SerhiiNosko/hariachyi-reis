// Кінокамера не ховається за деревами, будинками й огорожею. Дорога – пряма на північ (−Z), перешкоди – справжня сітка гри.
import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { createCameras } from '../src/truck/cameras.js'; import { createColliders } from '../src/world/colliders.js';

function film(plant, { seconds = 60, v = 16, ground = () => 0 } = {}) {
  const col = createColliders(); plant(col); const near = [];
  const world = { heightAt: ground, collidersNear: col.near, nearestRoad: (x, z, o = {}) => Object.assign(o, { x: 0, z, heading: 0, lateral: x, dist: Math.abs(x), limitKmh: 60 }) };
  const cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.3, 2000), cams = createCameras({ truck: { cab: new THREE.Object3D(), chassis: new THREE.Object3D() }, world }); cams.set('cine');
  const pose = { psi: 0, psiT: 0, delta: 0, leanT: 0 }, st = { x: 1.9, y: 0, z: 0, speed: v, gear: 9 }, seen = []; const dt = 1 / 30;
  for (let t = 0; t < seconds; t += dt) {
    st.z = -v * t; cams.update(cam, dt, pose, st); const c = cam.position, n = col.near(c.x, c.z, 12, near); let crown = false, hid = 0;
    for (let i = 0; i < n; i++) if (near[i].kind === 'tree' && Math.hypot(near[i].x - c.x, near[i].z - c.z) < 4 && c.y > 3) crown = true;
    const m = col.near((c.x + st.x) / 2, (c.z + st.z) / 2, 60, near);
    for (let i = 0; i < m; i++) { const b = near[i], dx = st.x - c.x, dz = st.z - c.z, k = Math.min(1, Math.max(0, ((b.x - c.x) * dx + (b.z - c.z) * dz) / (dx * dx + dz * dz))), h = c.y + (1.8 - c.y) * k; if (Math.hypot(c.x + dx * k - b.x, c.z + dz * k - b.z) < (b.kind === 'tree' ? (h > 3 ? 3 : 0.4) : 1.5)) hid = 1; }
    seen.push({ x: c.x, y: c.y, z: c.z, crown, hid, ok: [c.x, c.y, c.z, cam.fov].every(Number.isFinite), gap: Math.hypot(c.x - st.x, c.z - st.z) });
  }
  return seen;
}
const share = (a, k) => a.filter(q => q[k]).length / a.length;

test('кіно: посадка впритул до узбіччя з обох боків – камера не в кроні й тягач видно', () => {
  const a = film(c => { for (let z = 40; z > -1200; z -= 7) for (const x of [-13, 13.5]) c.add(x, z, 0.3, 0.3, 0, 'tree'); });
  assert.ok(a.every(q => q.ok)); assert.equal(share(a, 'crown'), 0); assert.ok(share(a, 'hid') < 0.05, `закрито ${share(a, 'hid')}`);
});
test('кіно: будинки праворуч – камера бере вільний бік і не стоїть у стіні', () => {
  const a = film(c => { for (let z = 40; z > -1200; z -= 16) c.add(13, z, 4, 7, 0, 'building'); });
  assert.ok(share(a, 'hid') < 0.05, `закрито ${share(a, 'hid')}`); assert.ok(a.every(q => q.x < 9.5));
});
test('кіно: немає де стати – кадр однаково є, камера не миготить і не на шляху тягача', () => {
  const a = film(c => { for (let z = 60; z > -1200; z -= 4) for (const x of [-15, -12, -9, 9, 12, 15]) c.add(x, z, 0.3, 0.3, 0, 'tree'); });
  assert.ok(a.every(q => q.ok && q.gap > 3)); let cuts = 0; for (let i = 1; i < a.length; i++) if (Math.hypot(a[i].x - a[i - 1].x, a[i].z - a[i - 1].z) > 5) cuts++; assert.ok(cuts <= 60 / 1.5, `змін плану ${cuts}`);
});
test('кіно: без перешкод плани чергуються, на місці камера теж працює', () => {
  const a = film(() => {}); assert.ok(new Set(a.map(q => Math.round(q.y))).size >= 2); assert.ok(film(() => {}, { v: 0, seconds: 25 }).every(q => q.ok));
});
/** Їзда за камерою ззаду: v(t) – швидкість. Повертає відстань до тягача й кут огляду щокадру */
function follow(v, { seconds = 12, dt = 1 / 60, mode = 'chase' } = {}) {
  const world = { heightAt: () => 0 }, cam = new THREE.PerspectiveCamera(50, 16 / 9, 0.3, 2000), cams = createCameras({ truck: { cab: new THREE.Object3D(), chassis: new THREE.Object3D() }, world }); cams.set(mode);
  const pose = { psi: 0, psiT: 0, delta: 0, leanT: 0 }, st = { x: 0, y: 0, z: 0, speed: v(0), gear: 9 }, out = []; for (let t = 0; t < seconds; t += dt) { st.speed = v(t); st.z -= st.speed * dt; cams.update(cam, dt, pose, st); out.push({ gap: cam.position.z - st.z, fov: cam.fov }); } return out;
}
test('камера ззаду: на розгоні відстає, на гальмуванні наздоганяє, не більше 0,8 м, без ривків', () => {
  const calm = v => 20.6 + v * 0.12, up = follow(t => 5 + 1.4 * Math.min(6, t)), down = follow(t => 24 - 3 * Math.min(6, t)), lag = up[300].gap - calm(5 + 1.4 * 5), near = down[240].gap - calm(24 - 12);
  assert.ok(lag > 0.35 && lag < 0.8, `розгін ${lag}`); assert.ok(near < -0.6 && near > -0.81, `гальмування ${near}`); assert.ok(Math.abs(up.at(-1).gap - calm(13.4)) < 0.05, 'на рівній швидкості вертається');
  for (const a of [up, down]) for (let i = 1; i < a.length; i++) assert.ok(Math.abs(a[i].gap - a[i - 1].gap) < 0.03, `стрибок ${a[i].gap - a[i - 1].gap}`);
});
test('кут огляду росте зі швидкістю: ззаду 50 → 62°, у кабіні +3°; від частоти кадрів не залежить', () => {
  assert.ok(Math.abs(follow(() => 0).at(-1).fov - 50) < 0.1); assert.ok(Math.abs(follow(() => 25).at(-1).fov - 62) < 0.2); assert.equal(Math.round(follow(() => 25, { mode: 'cabin' }).at(-1).fov - follow(() => 0, { mode: 'cabin' }).at(-1).fov), 3);
  const a = follow(t => 2 * t, { seconds: 6 }).at(-1), b = follow(t => 2 * t, { seconds: 6, dt: 1 / 144 }).at(-1); assert.ok(Math.abs(a.fov - b.fov) < 0.15 && Math.abs(a.gap - b.gap) < 0.05);
});
