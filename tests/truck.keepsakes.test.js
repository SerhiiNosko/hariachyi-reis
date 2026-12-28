import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { createKeepsakes } from '../src/truck/model/keepsakes.js';
const M = Object.fromEntries(['plast', 'gloss', 'cloth', 'trim', 'shade'].map(k => [k, new THREE.MeshBasicMaterial()])), HANDLE = [[-1.10, 2.10, -4.70], [-1.09, 2.12, -4.66], [-1.08, 2.27, -4.60], [-1.07, 2.42, -4.54], [-1.08, 2.44, -4.56]];
for (const lite of [false, true]) test(`речі в кабіні вмикаються незалежно, стаканчик зникає лише з чашкою (${lite ? 'low, medium' : 'high'})`, () => {
  const group = new THREE.Group(), k = createKeepsakes({ group, M, lite, handle: HANDLE }), see = () => Object.fromEntries(group.children.map(c => [c.name, c.visible])); let tris = 0; group.traverse(o => { if (o.isMesh) { tris += o.geometry.index.count / 3; for (const v of o.geometry.attributes.position.array) if (!Number.isFinite(v)) assert.fail(o.name); } });
  assert.ok(tris < (lite ? 12000 : 45000), `${tris} трикутників`); assert.deepEqual(see(), { cup: true, mug: false, cord: false, drawing: false });
  k.set({ cord: true }); assert.deepEqual(see(), { cup: true, mug: false, cord: true, drawing: false }); k.set({ mug: true, drawing: true }); assert.deepEqual(see(), { cup: false, mug: true, cord: true, drawing: true }); k.set({ mug: false, cord: false, drawing: false }); k.set(); assert.deepEqual(see(), { cup: true, mug: false, cord: false, drawing: false });
});
test('кінці шнурка відхиляються від сили й заспокоюються; розміри за сценарієм', () => {
  const group = new THREE.Group(), k = createKeepsakes({ group, M, lite: false, handle: HANDLE }); k.set({ cord: true, mug: true, drawing: true }); const [, mug, cord, drawing] = group.children, swing = cord.children.at(-1);
  for (let i = 0; i < 240; i++) k.update(1 / 60, 2.5, 0); assert.ok(swing.rotation.z > 0.15 && swing.rotation.z < 0.4, `лівий поворот – кінці праворуч: ${swing.rotation.z}`); for (let i = 0; i < 400; i++) k.update(1 / 60, 0, 0); assert.ok(Math.abs(swing.rotation.z) < 0.01);
  const size = o => new THREE.Box3().setFromObject(o).getSize(new THREE.Vector3()), s = size(swing), r = size(drawing), m = size(mug); assert.ok(s.y > 0.08 && s.y < 0.125, `кінці ${s.y}`); assert.ok(r.x > 0.39 && r.x < 0.46, `креслення ${r.x}`); assert.ok(m.y > 0.075 && m.y < 0.09, `чашка ${m.y}`);
});
