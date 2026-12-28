// Вантаж на платформі відповідає накладній: прутків стільки, скільки вони важать.
import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { createCargo } from '../src/truck/model/cargo.js'; import { barLoad, hexagon, lashings } from '../src/truck/model/bars.js'; import { DIM, MASS } from '../src/truck/config.js';
import { ORDERS } from '../src/core/orders.js'; import { advance } from '../src/core/trip.js';

const T = DIM.tr, bars = [...ORDERS.map(o => advance({ stage: 'toMetal' }, o)).filter(c => c.kind === 'bars'), { massKg: 9700 }, { massKg: 24000, d: 36 }, { massKg: 24000, d: 90 }, { massKg: 3000, d: 30 }, { massKg: 6000, d: 60 }].map(c => ({ kind: 'bars', ...c }));
/** Маса намальованого: рахуємо самі циліндри на сцені, а не те, що обіцяє розкладка. */
function drawn(cargo, id) {
  const parent = new THREE.Group(), c = createCargo({ wood: { map: null }, all: {} }, { id }, parent); c.set(cargo); let kg = 0, n = 0; const box = new THREE.Box3();
  parent.traverse(o => { if (!o.isInstancedMesh) return; const p = o.geometry.parameters; n += o.count; kg += o.count * Math.PI * p.radiusTop ** 2 * p.height * 7850; o.computeBoundingBox(); box.union(o.boundingBox); });
  const all = new THREE.Box3().setFromObject(parent); c.dispose(); return { kg, n, box, all, left: parent.children.length };
}

test('маса намальованих прутків відрізняється від накладної не більше ніж на 5 %', () => {
  for (const id of ['high', 'medium', 'low']) for (const c of bars) { const q = drawn(c, id); assert.ok(Math.abs(q.kg / c.massKg - 1) <= 0.05, `${id} ${c.massKg} кг ⌀${c.d}: намальовано ${Math.round(q.kg)}`); assert.equal(q.left, 0); }
  assert.equal(drawn({ kind: 'bars', massKg: 9700 }, 'high').n, 167);
});
test('прутки лежать у кузові, на прокладках і не протикають один одного', () => {
  for (const c of bars) {
    const { box, all } = drawn(c, 'high'), F = T.floorY; assert.ok(box.min.y > F + 0.1 && box.max.y < F + 1, `висота ${box.max.y - F}`); assert.ok(box.min.z > -T.front + 0.08 && box.min.z < -T.front + 0.38, 'не далі 30 см від передньої стінки'); assert.ok(box.max.z < T.rear); assert.ok(Math.max(-all.min.x, all.max.x) < 1.23);
    const l = barLoad(c), p = l.bundles.filter(b => b.z === l.bundles[0].z).flatMap(b => b.bars); let gap = Infinity; for (let i = 0; i < p.length; i++) for (let j = 0; j < i; j++) gap = Math.min(gap, Math.hypot(p[i][0] - p[j][0], p[i][1] - p[j][1])); assert.ok(gap > l.d / 1000 - 1e-6, `відстань ${gap}`);
  }
});
test('пучок шестикутний, ременів стільки, скільки треба на килимках', () => {
  for (let n = 1; n < 90; n++) { const h = hexagon(n); assert.equal(h.length, n); } const rows = new Map(); for (const [, y] of hexagon(37)) rows.set(y, (rows.get(y) ?? 0) + 1); assert.deepEqual([...rows.values()], [4, 5, 6, 7, 6, 5, 4]);
  assert.deepEqual([9700, 13300, 19800].map(lashings), [4, 6, 9]); assert.equal(barLoad({ massKg: 9700 }).bundles.length, 6); assert.equal(barLoad({ massKg: 9700 }).straps.length, 4);
});
test('повний вантаж не перевантажує ведучу вісь: 11,5 т', () => { assert.ok(MASS.driveAxleEmpty + MASS.driveAxleShare * MASS.maxCargo <= 11500); for (const c of bars) assert.ok(c.massKg <= MASS.maxCargo); });
