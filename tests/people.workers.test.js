// Дорожні робітники: межі трикутників, руки тримають знаряддя, лопата торкається землі, скільки викликів малювання
import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { createWorkers, armsOf, handAt, wear, JOBS } from '../src/people/workers.js'; import { passerGeometry, NEAR_MAX, FAR_MAX } from '../src/people/passers.js';
test('фігура робітника трохи багатша за перехожого (їх двоє на всю гру), здалеку – та сама межа; каска людського зросту', () => {
  const [a, b] = passerGeometry('worker'); assert.ok(a.index.count / 3 <= NEAR_MAX + 120, `${a.index.count / 3}`); assert.ok(b.index.count / 3 <= FAR_MAX, `${b.index.count / 3}`);
  for (const g of [a, b]) { g.computeBoundingBox(); assert.ok(g.boundingBox.max.y > 1.74 && g.boundingBox.max.y < 1.82); assert.ok(g.attributes.position.array.every(Number.isFinite)); }
});
test('смуги жилета світлі, сам жилет яскравий; вбрання стале для того самого look', () => { for (let l = 0; l < 1; l += 0.05) { assert.deepEqual(wear(l), wear(l)); const t = wear(l).tone; assert.equal(t.length, 8); assert.notEqual(t[0], t[4]); assert.notEqual(t[0], t[5]); } });
test('лопату тримають обидві руки, лезо весь час на землі перед робітником; прапорець – у правій руці', () => {
  const root = new THREE.Group(), w = createWorkers({ root, quality: { id: 'medium', shadows: true }, max: 2 }), M = new THREE.Matrix4(), q = new THREE.Vector3(), near = (m, h) => { q.copy(h).applyMatrix4(M.copy(m).invert()); return Math.hypot(q.x, q.z); };
  for (let t = 0; t < 6; t += 0.2) {
    w.begin(0, 0); w.add({ x: 0, y: 0, z: 0, job: 'shovel', t, look: 0, id: 1 }); w.add({ x: 0, y: 0, z: 0, job: 'flag', t, look: 0, id: 2 }); w.end(); const [s, f] = ['shovel', 'flag'].map(k => { const m = new THREE.Matrix4(); w.meshes.find(q => q.name === 'worker_' + k).getMatrixAt(0, m); return m; }), arms = armsOf('shovel', t);
    for (const side of [-1, 1]) { assert.ok(near(s, handAt(arms, side)) < 0.01, `рука ${side} на держаку`); assert.ok(q.y > 0.3 && q.y < 1.62, `рука ${side} у межах держака: ${q.y}`); } const e = s.elements; assert.ok(Math.abs(e[13] - 0.02) < 1e-3 && e[14] < -0.45 && e[14] > -1.5 && Math.abs(e[12]) < 0.6, `лезо: ${e[12]}, ${e[14]}`);
    assert.ok(near(f, handAt(armsOf('flag', t), 1)) < 0.01);
  }
  assert.ok(w.meshes.filter(m => m.visible).length <= 4); w.begin(0, 0); w.add({ x: 0, y: 0, z: 0, job: 'stand' }); w.end(); assert.equal(w.meshes.filter(m => m.visible).length, 1); assert.equal(JOBS.length, 3); w.dispose(); assert.equal(root.children.length, 0);
});
