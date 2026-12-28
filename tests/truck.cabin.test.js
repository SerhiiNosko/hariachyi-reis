// Салон: внутрішні накладки мають дивитися всередину кабіни (інакше розрахунок світла крізь вікна лишає їх чорними).
import test from 'node:test';
import assert from 'node:assert/strict';
import { door, pillar } from '../src/truck/model/dash.js';
import { createWindscreen } from '../src/truck/model/screen.js';
import * as THREE from 'three';

const collect = (f, m) => { const out = [], kit = new Proxy({}, { get: (_, k) => (k === 'lite' ? true : k === 'add' ? (mat, g, c) => { if (c === 0xffffff && g.attributes.color) out.push(g); } : () => {}) }); f(kit, m); return out; };
for (const [name, f] of [['двері', door], ['стійка', pillar]]) test(`салон: ${name} – нормалі всередину`, () => {
  for (const m of [-1, 1]) { const list = collect(f, m); assert.ok(list.length > 0); for (const g of list) { const n = g.attributes.normal; let s = 0; for (let i = 0; i < n.count; i++) s += n.getX(i); assert.ok(-m * s / n.count > 0.4, `бік ${m}: ${(s / n.count).toFixed(2)}`); } }
});
test('лобове скло: на низькому рівні шару пилу немає, на високому сітка всередині кабіни', () => {
  const cab = new THREE.Group(); assert.equal(createWindscreen({ cab, quality: { id: 'low' } }), null);
  const s = createWindscreen({ cab, quality: { id: 'high' } }); s.mesh.geometry.computeBoundingBox(); const b = s.mesh.geometry.boundingBox;
  assert.ok(b.min.z > -5.3 && b.max.z < -4.4 && b.min.x > -1.3 && b.max.x < 1.3 && b.min.y > 1.7 && b.max.y < 3); s.dispose();
});
