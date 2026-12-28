// Ями: влучає саме те колесо, один раз на яму, сила росте зі швидкістю, до 40 км/год вантаж цілий.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createHoles, strength, stressOf } from '../src/truck/holes.js';
import { DIM } from '../src/truck/config.js';

// пряма дорога в −Z: s = −z, lat = x; автопоїзд їде прямо, вісь тягача зміщена на x
const net = holes => ({ length: 10000, holes, at: (s, o) => { o.x = 0; o.z = -s; o.heading = 0; return o; }, project: (x, z, o) => { if (Math.abs(x) > 12) return null; o.s = ((-z % 10000) + 10000) % 10000; o.lat = x; return o; } });
const drive = (H, x, v, dt = 1 / 60, from = 80, to = 140) => { const hits = []; for (let s = from; s < to; s += v * dt) hits.push(...H.step({ rx: x, rz: -s, psi: 0, hx: x, hz: -s - DIM.hitch, psiT: 0 }, v).map(q => ({ ...q }))); return hits; };

test('яма під правими колесами: б’ють лише праві, по одному разу на вісь, спершу передня', () => {
  const x = 2, hits = drive(createHoles(net([{ s: 110, lat: x + DIM.trackFront / 2, r: 0.35, depth: 0.06 }])), x, 14);
  assert.deepEqual(hits.map(h => h.part), ['front', 'rear', 'trailer', 'trailer', 'trailer']); assert.ok(hits.every(h => h.side === 1));
});
test('яма між колесами або за межами колії не б’є', () => { for (const lat of [2, 4.4, -0.4]) assert.equal(drive(createHoles(net([{ s: 110, lat, r: 0.4, depth: 0.08 }])), 2, 14).length, 0, `lat ${lat}`); });
test('на 90 км/год і рідкому кадрі яма не проскакує', () => assert.equal(drive(createHoles(net([{ s: 110, lat: 1, r: 0.25, depth: 0.05 }])), 0, 25, 1 / 20).filter(h => h.part === 'front').length, 1));
test('сила росте зі швидкістю й глибиною; до 40 км/год вантажу не шкодить', () => {
  assert.ok(strength(0.06, 0.4, 20) > strength(0.06, 0.4, 8) * 1.5); assert.ok(strength(0.08, 0.4, 10) > strength(0.03, 0.4, 10)); assert.equal(stressOf(1, 30 / 3.6), 0); assert.equal(stressOf(1, 40 / 3.6), 0); const q = stressOf(1, 80 / 3.6); assert.ok(q > 0 && q <= 0.007);
});
test('без ям, поза дорогою й після перенесення машини тихо', () => {
  assert.deepEqual(drive(createHoles({ length: 1 }), 0, 14), []); const H = createHoles(net([{ s: 110, lat: 1, r: 0.4, depth: 0.06 }])), p = s => ({ rx: 0, rz: -s, psi: 0, hx: 0, hz: -s - DIM.hitch, psiT: 0 }); H.step(p(20), 0); assert.equal(H.step(p(300), 0).length, 0); assert.equal(H.step({ ...p(110), rx: 200 }, 10).length, 0);
});
