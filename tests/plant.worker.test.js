// Технолог біля печі: заготовка їде туди й назад, а кліщі не впираються в тулуб, і кулаки не сходять з важелів.
import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { createWorker } from '../src/plant/worker.js';

test('заготовку подають у піч і виймають: важелі перед тулубом, кулаки на важелях', () => {
  const scene = new THREE.Scene(), w = createWorker(scene, null, 'low'), dt = 1 / 60, at = new THREE.Vector3(), v = new THREE.Vector3(), HOLE = [0.020, -0.104, -0.010];
  const sx = -0.42, sz = 2.36, look = Math.atan2(-(-0.02 - sx), -(0.6 - sz)); w.place(sx, sz, look); w.setGrip(0.0225); w.setCarry(true); for (let i = 0; i < 60; i++) w.update(dt, 0);
  const ease = t => t * t * (3 - 2 * t); let near = Infinity, off = 0, path = 0, x0 = w.root.position.z;
  const run = (T, z, settle = 0) => { for (let i = 0; i <= T * 60; i++) {
    w.aim(at.set(0, 0.97, z(Math.min(1, i / T / 60))), 0.0225); w.update(dt, 0); scene.updateMatrixWorld(true); path = Math.max(path, Math.abs(w.root.position.z - x0));
    near = Math.min(near, -v.set(0, 0, 0.33).applyQuaternion(w.tongs.quaternion).add(w.tongs.position).z);                      // кінець важелів у системі грудей
    if (i > settle * 60) for (const [S, m] of [['L', -1], ['R', 1]]) { const hand = w.bones['ha' + S].localToWorld(new THREE.Vector3(-m * HOLE[0], HOLE[1], HOLE[2])); w.tongs.worldToLocal(hand); off = Math.max(off, Math.hypot(Math.abs(hand.x) - (0.047 + 0.62 * w.tongs.children[0].rotation.y), hand.y)); }
  } };
  run(1.15, u => 1.35 - 0.85 * ease(u)); run(0.45, () => 0.5); run(1.05, u => 0.5 + 0.85 * ease(u));
  assert.ok(near > 0.17, `кінець важелів за ${(near * 1000).toFixed(0)} мм від осі тулуба`); assert.ok(off < 0.005, `кулак сходить з важеля на ${(off * 1000).toFixed(0)} мм`); assert.ok(path > 0.5, 'технолог підходить сам');
  w.aim(null); for (let i = 0; i < 120; i++) w.update(dt, 0); assert.ok(Math.hypot(w.root.position.x - sx, w.root.position.z - sz) < 0.01, 'повертається на місце'); w.dispose(); assert.equal(scene.children.length, 0);
});
test('біля молота стоїть на місці: до заготовки 1,1 м', () => {
  const scene = new THREE.Scene(), w = createWorker(scene, null, 'low'); w.place(-0.42, 1.36, Math.atan2(-0.408, 1.015)); w.setCarry(true); for (let i = 0; i < 90; i++) { w.aim(new THREE.Vector3(0, 0.83, 0.35), 0.0225); w.update(1 / 60, 0); }
  assert.ok(Math.hypot(w.root.position.x + 0.42, w.root.position.z - 1.36) < 0.02); w.dispose();
});
