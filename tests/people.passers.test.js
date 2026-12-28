// Прості перехожі: межі трикутників, цілісність оболонок, вигляд за числом look
import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three'; import { statSync } from 'node:fs';
import { createPassers, passerGeometry, dress, FIGURES, NEAR_MAX, FAR_MAX } from '../src/people/passers.js';
import { gait } from '../src/traffic/people.js';

test('фігури вкладаються в межі: до 600 трикутників зблизька, до 150 здалеку, до 60 КБ', () => {
  assert.ok(FIGURES.length >= 4 && FIGURES.length <= 5); assert.ok(statSync(new URL('../src/people/passers.js', import.meta.url)).size < 60 * 1024);
  for (const f of FIGURES) { const [a, b] = passerGeometry(f).map(g => g.index.count / 3); assert.ok(a <= NEAR_MAX, `${f}: ${a}`); assert.ok(b <= FAR_MAX, `${f} здалеку: ${b}`); }
});
test('поверхні дивляться назовні, без порожніх чисел; зріст людський', () => {
  for (const f of FIGURES) for (const g of passerGeometry(f)) {
    const p = g.attributes.position, i = g.index, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); let v = 0;
    for (let k = 0; k < i.count; k += 3) { A.fromBufferAttribute(p, i.getX(k)); B.fromBufferAttribute(p, i.getX(k + 1)); C.fromBufferAttribute(p, i.getX(k + 2)); v += A.dot(B.cross(C)) / 6; }
    assert.ok(v > 0.04 && v < 0.2, `${f}: об'єм ${v}`); for (const k of ['position', 'normal', 'aTone', 'aJoint']) assert.ok(g.attributes[k].array.every(Number.isFinite), `${f}.${k}`);
    g.computeBoundingBox(); assert.ok(g.boundingBox.min.y > -0.001 && g.boundingBox.max.y > 1.72 && g.boundingBox.max.y < 1.8);
  }
});
test('вигляд сталий для того самого look; у сніг – лише зимовий одяг і рукавички', () => {
  const seen = [new Set(), new Set()];
  for (let l = 0; l < 1; l += 0.007) for (const snow of [false, true]) { const d = dress(l, snow); assert.deepEqual(d, dress(l, snow)); assert.equal(d.tone.length, 8); assert.ok(d.tone.every(c => Number.isInteger(c) && c >= 0 && c < 2 ** 24)); assert.equal(d.kind >= 3, snow); if (snow) assert.notEqual(d.tone[7], d.tone[2]); seen[+snow].add(d.kind); }
  assert.equal(seen[0].size, 3); assert.equal(seen[1].size, 2);
});
test('набір: кожна людина рівно в одній фігурі, порожні фігури не малюються, рівень – за відстанню', () => {
  const root = new THREE.Group(), set = createPassers({ root, quality: { id: 'medium', shadows: true }, max: 40 }), M = new THREE.Matrix4();
  for (const snow of [false, true]) {
    set.begin(0, 0, snow); for (let i = 0; i < 30; i++) set.add(M.makeTranslation(0, 0, i * 3), i, i / 30, gait(i, 1), gait(i + Math.PI, 1), 1); set.end();
    assert.equal(set.meshes.reduce((a, m) => a + m.count, 0), 30); assert.ok(set.meshes.every(m => m.visible === m.count > 0)); assert.ok(set.meshes.filter(m => m.visible).length <= 6);
    assert.equal(set.meshes.filter((m, i) => i % 2 === 0).reduce((a, m) => a + m.count, 0), 9);   // 0…24 м – зблизька, далі 26 м – здалеку
  }
  set.dispose(); assert.equal(root.children.length, 0);
});
