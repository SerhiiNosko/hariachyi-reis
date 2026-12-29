// Кінокамера не ховається за деревами, будинками й огорожею. Дорога – пряма на північ (−Z), перешкоди – справжня сітка гри.
import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { createCameras, CAMERA_MODES } from '../src/truck/cameras.js'; import { createColliders } from '../src/world/colliders.js';
import { sillZ } from '../src/truck/model/cowl.js';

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

// ── бампер і спереду ──
/** Стоїмо: тягач у (0, 0) носом на північ, причіп повернутий на k. at(x, y, z) – точка екрана (−1…1) для точки в системі тягача від задньої осі */
function stand(mode, { k = 0, plant = () => {}, ground = () => 0, seconds = 4, aspect = 16 / 9, cams = null, col = createColliders(), heading = 0 } = {}) {
  plant(col); const world = { heightAt: ground, collidersNear: col.near }, chassis = new THREE.Object3D(), cam = new THREE.PerspectiveCamera(50, aspect, 0.08, 2000); chassis.rotation.y = heading; chassis.updateMatrixWorld();
  cams ??= createCameras({ truck: { cab: chassis, chassis }, world }); cams.set(mode); const C = 2.075, pose = { psi: heading, psiT: heading + k, delta: 0, leanT: 0 }, st = { x: -Math.sin(heading) * C, y: 0, z: -Math.cos(heading) * C, speed: 0, gear: 1 };
  const step = (s = seconds) => { for (let t = 0; t < s; t += 1 / 30) cams.update(cam, 1 / 30, pose, st); cam.updateMatrixWorld(); return cam.position.clone(); };
  const at = (x, y, z) => { const p = new THREE.Vector3(x, y, z).applyMatrix4(chassis.matrixWorld), q = p.clone().applyMatrix4(cam.matrixWorldInverse.copy(cam.matrixWorld).invert()); p.project(cam); return { x: p.x, y: p.y, ahead: q.z < 0 }; };
  const world3 = (x, y, z) => new THREE.Vector3(x, y, z).applyMatrix4(chassis.matrixWorld);
  return { cam, cams, col, step, at, world: world3, spot: step() };
}
const inFrame = q => q.ahead && Math.abs(q.x) < 1 && Math.abs(q.y) < 1;

test('кнопка «Камера»: ззаду, кабіна, над передком, спереду, кіно – і знову ззаду; удар кадру не ламає', () => {
  assert.deepEqual(CAMERA_MODES, ['chase', 'cabin', 'hood', 'front', 'cine']); const { cams, cam } = stand('chase'), seen = [];
  for (let i = 0; i < 6; i++) { seen.push(cams.mode); cams.kick(0, -1, 1); if (cams.mode !== 'cine') { stand(cams.mode, { cams }); } cams.next(); } assert.deepEqual(seen, [...CAMERA_MODES, 'chase']);
  for (const m of ['hood', 'front']) { const w = stand(m); const was = w.spot; w.cams.kick(0, -1, 1); const now = w.step(0.1); assert.ok(now.toArray().every(Number.isFinite)); const d = now.distanceTo(was); assert.ok(d > 0.01 && d < 0.2, `${m}: поштовх ${d}`); }
});
test('над передком: строго посередині й прямо, панель унизу кадру симетрична, дорогу видно, боків кабіни немає', () => {
  for (const heading of [0, 1, -2.5]) for (const k of [0, 0.6]) {
    const w = stand('hood', { heading, k }), far = w.at(0, w.spot.y, -2000), top = 0.5 - far.y / 2; assert.ok(Math.abs(far.x) < 1e-3, `прямо: ${far.x}`); assert.ok(top > 0.38 && top < 0.5, `горизонт на ${top}`);
    let edge = -9; for (let x = 0; x <= 0.5; x += 0.1) { const l = w.at(-x, 1.766, sillZ(x) - 0.03), r = w.at(x, 1.766, sillZ(x) - 0.03); assert.ok(Math.abs(l.x + r.x) < 1e-3 && Math.abs(l.y - r.y) < 1e-3); edge = Math.max(edge, r.y); }
    const share = (edge + 1) / 2; assert.ok(share > 0.1 && share < 0.2, `панель ${share}`); assert.ok(inFrame(w.at(0, 0, -9.5)) && w.at(0, 0, -9.5).y > edge, 'дорогу видно вже за 5 м від бампера');
    // дзеркала, стійки й козирок: ближче за площину відсікання або поза кадром навіть на екрані 21:9
    const e = new THREE.PerspectiveCamera(58, 21 / 9, w.cam.near, 100); e.position.copy(w.cam.position); e.quaternion.copy(w.cam.quaternion); e.updateMatrixWorld(); e.updateProjectionMatrix();
    for (const [x, y, z] of [[1.36, 2.31, -4.86], [1.36, 2.7, -4.86], [1.19, 2.3, -4.75], [0, 2.89, -5.2], [0.9, 2.89, -5.1]]) for (const m of [-1, 1]) { const q = w.world(m * x, y, z), d = q.clone().applyMatrix4(e.matrixWorldInverse).z; q.project(e); assert.ok(-d < w.cam.near || Math.abs(q.x) > 1 || Math.abs(q.y) > 1, `видно ${m * x} ${y} ${z}`); }
  }
  // колишня бічна камера в старому збереженні – це тепер вона ж
  const w = stand('chase'); w.cams.set('bumper'); assert.equal(w.cams.mode, 'hood');
});
test('спереду: кабіна й хвіст причепа в кадрі, хоч як складено автопоїзд', () => {
  for (const heading of [0, 2]) for (const deg of [-70, -45, -20, 0, 20, 45, 70]) {
    const k = deg / 57.3, w = stand('front', { k, heading }); for (const x of [-1.3, 1.3]) for (const y of [0.3, 3.6]) assert.ok(inFrame(w.at(x, y, -4.8)), `${deg}°: кабіна ${x} ${y}`);
    for (const e of [-1.27, 1.27]) assert.ok(inFrame(w.at(e * Math.cos(k) + 12 * Math.sin(k), 1.5, -0.6 - e * Math.sin(k) + 12 * Math.cos(k))), `${deg}°: хвіст ${e}`);
  }
});
const inside = (b, p, pad) => { const c = Math.cos(b.heading), s = Math.sin(b.heading), dx = p.x - b.x, dz = p.z - b.z; return Math.abs(dx * c - dz * s) < b.hw + pad && Math.abs(dx * s + dz * c) < b.hl + pad; };
test('спереду: у стіну, стовп і машину камера не заходить, тягач однаково видно', () => {
  const walls = { 'стіна попереду': [0, -8.5, 6, 1.5, 0, 'building'], 'стіна ліворуч': [-4.2, -5, 2.4, 12, 0, 'building'], 'стовп': [-1.9, -8.2, 0.2, 0.2, 0, 'barrier'], 'машина ліворуч': [-2.7, -6.5, 0.9, 2.2, 0, 'car'], 'фура ліворуч': [-3.0, -9, 1.25, 6, 0, 'car'] };
  for (const [name, b] of Object.entries(walls)) for (const mode of ['front']) { const w = stand(mode, { plant: c => c.add(...b) }), box = { x: b[0], z: b[1], hw: b[2], hl: b[3], heading: 0 }; assert.ok(!inside(box, w.spot, 0.05) || w.spot.y > 3, `${name}, ${mode}: ${w.spot.toArray().map(v => v.toFixed(2))}`); assert.ok(!(Math.abs(w.spot.x) < 1.25 && w.spot.z > -5.1), `${name}, ${mode}: у кабіні`); }
});
test('спереду: ліворуч закрито – переходить праворуч одним кадром, звільнилося – вертається за кілька секунд', () => {
  const w = stand('front'); assert.ok(w.spot.x < -1.5); const m = { x: -2.7, z: -6.5, hw: 0.9, hl: 2.2, heading: 0, kind: 'car', r: 2.4, active: true }; w.col.movers.push(m); const p = w.step(2); assert.ok(p.x > 1.5, `праворуч: ${p.x}`); m.active = false; assert.ok(w.step(2).x > 1.5); assert.ok(w.step(2).x < -1.5);
  // зустрічна у своїй смузі камери не зачіпає: тягач на 1,9 м праворуч від осі, вона на 1,9 м ліворуч
  const f = stand('front'), was = f.spot; f.col.movers.push({ x: -3.8, z: -9, hw: 1.25, hl: 6, heading: 0, kind: 'car', r: 7, active: true }); assert.ok(f.step(1).distanceTo(was) < 0.01);
});
test('спереду: під землю не заходить', () => { const w = stand('front', { ground: (x, z) => z < -7 ? 1.4 : 0 }); assert.ok(w.spot.y > 1.85, `${w.spot.y}`); });
