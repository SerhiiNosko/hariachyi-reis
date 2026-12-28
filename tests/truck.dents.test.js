import test from 'node:test';
import assert from 'node:assert/strict';
import { createDents, createField, depthOf, KMH5, KMH25, MAX } from '../src/truck/dents.js';
import { obbHit, contactPatch } from '../src/truck/collide.js';
import { createSim, placeSim, stepSim } from '../src/truck/physics.js';
import { TRACTOR_BOX } from '../src/truck/config.js';

const env = (list = []) => ({ heightAt: () => 0, surfaceAt: () => 'asphalt', wetness: 0, colliders: list, nColliders: list.length });
const front = (speed, x = 0.9, half = 0.2, kind = 'building') => ({ part: 0, kind, target: null, speed, half, local: { x, z: -5.1, dx: 0, dz: 1 } });
/** Розігнати автопоїзд на перешкоду й повернути першу подію */
function crash(c, v, heading = 0) {
  const s = createSim(), e = env([c]); placeSim(s, 0, 0, heading, e); s.v = v;
  for (let i = 0; i < 600; i++) { s.nEvents = 0; stepSim(s, { throttle: 0.4, brake: 0, steer: 0 }, e); if (s.nEvents) return { s, e: s.events[0] }; }
  return null;
}
const wall = (x, z, hw, hl, kind = 'building', heading = 0) => ({ x, z, hw, hl, heading, kind, speed: 0 });

test('дотик: подряпина, до 25 км/год: вм\'ятина й тріснута фара, понад 25: зминання, бампер, скло й пара', () => {
  assert.equal(depthOf(KMH5 - 0.01), 0); assert.ok(depthOf(KMH25 - 0.01) < 0.151 && depthOf(3) > 0.03); assert.ok(depthOf(14) <= 0.36 && depthOf(10) > 0.2);
  const d = createDents(); let r = d.hit(front(1)); assert.equal(r.level, 1); assert.deepEqual(d.lamp, [0, 0]); assert.equal(d.list[0].d, 0);
  d.clear(); r = d.hit(front(5)); assert.equal(r.level, 2); assert.deepEqual(d.lamp, [0, 1]); assert.equal(d.glass, 0); assert.equal(d.hang, 0); assert.ok(r.broke.includes('lampR'));
  d.clear(); r = d.hit(front(12)); assert.equal(r.level, 3); assert.deepEqual(d.lamp, [0, 2]); assert.equal(d.hang, 1); assert.equal(d.steam, 1); assert.ok(d.glass > 0.5);
});
test('легке авто мне вантажівку менше, ніж стіна', () => { const a = createDents(), b = createDents(); a.hit(front(8, 0.5, 0.5, 'car')); b.hit(front(8, 0.5, 0.5)); assert.ok(a.list[0].d < b.list[0].d); });
test('repair прибирає все, збереження повертає ту саму картину', () => {
  const d = createDents(); d.hit(front(12)); d.hit({ part: 1, kind: 'tree', target: null, speed: 4, half: 0.3, local: { x: 1.275, z: 6, dx: -1, dz: 0 } });
  const a = d.toArray(); assert.ok(a.length <= 6 + 7 * MAX && a.every(Number.isFinite)); const q = createDents(); assert.ok(q.fromArray(JSON.parse(JSON.stringify(a)))); assert.deepEqual(q.toArray(), a);
  const o = {}, p = {}; createField(d.list, 0).at(0.9, 0.8, -4.95, o); createField(q.list, 0).at(0.9, 0.8, -4.95, p); assert.ok(Math.abs(o.z - p.z) < 2e-3 && o.z > 0.1);
  d.clear(); assert.deepEqual(d.toArray(), []); assert.equal(createField(d.list, 0).list.length, 0);
});
test('зіпсоване збереження не ламає гру', () => { const d = createDents(); for (const a of [null, 'x', [1], [0, 0, NaN, 0, 0, 0], [1, 2, 3, 4, 5, 6, 7]]) { assert.equal(d.fromArray(a), false); assert.deepEqual(d.toArray(), []); } });
test('повторні дотики в те саме місце не множать записів і не вимагають роботи', () => {
  const d = createDents(); d.hit(front(1)); const v = d.version; for (let i = 0; i < 20; i++) assert.equal(d.hit(front(1, 0.9 + i * 0.004)).changed, false); assert.equal(d.list.length, 1); assert.equal(d.version, v);
  for (let i = 0; i < 30; i++) d.hit({ part: 1, kind: 'building', target: null, speed: 1 + (i % 7), half: 0.1, local: { x: 1.275, z: -1 + i * 0.42, dx: -1, dz: 0 } }); assert.ok(d.list.length <= MAX);
});
test('зсув: до кузова, не глибший за удар, далеко від удару – нуль, тканина не вивертається', () => {
  const d = createDents(); d.hit(front(13, 0.95, 0.3)); const f = createField(d.list, 0), o = {}, D = d.list[0].d;
  for (let x = -1.25; x <= 1.25; x += 0.05) for (let y = 0.2; y < 3.6; y += 0.1) { let last = -Infinity; for (let z = -5.1; z < 0; z += 0.02) { f.at(x, y, z, o); assert.ok(o.z >= 0 && o.z <= D + 1e-9 && Math.abs(o.x) < 1e-9); assert.ok(z + o.z > last, `шари перетнулися ${x} ${y} ${z}`); last = z + o.z; } }
  f.at(0.95, 0.8, -2.5, o); assert.equal(o.z, 0); f.at(-1.2, 0.8, -4.9, o); assert.equal(o.z, 0); f.at(1.49, 2.3, -4.79, o); assert.equal(o.z, 0);
});
test('фізика: удар передом у стіну – уся ширина, у стовп – вузько, напрям назад', () => {
  let r = crash(wall(0, -14, 6, 1), 8); assert.ok(r); assert.equal(r.e.part, 0); assert.ok(r.e.half > 1.1); assert.ok(Math.abs(r.e.local.x) < 0.05 && r.e.local.dz > 0.99); assert.ok(Math.abs(r.e.local.z + TRACTOR_BOX.c + TRACTOR_BOX.hl) < 1e-6);
  r = crash(wall(0.9, -14, 0.15, 0.15, 'barrier'), 8); assert.ok(r.e.half < 0.2 && Math.abs(r.e.local.x - 0.9) < 0.1, JSON.stringify(r.e.local));
  // точка у світі збігається з місцевою
  const { s, e } = r, sn = Math.sin(0), cs = 1; assert.ok(Math.abs(e.x - (cs * e.local.x)) < 0.05); assert.ok(e.nz > 0.99);
});
test('під кутом до стіни торкається ріг', () => { const r = crash(wall(0, -14, 9, 1), 8, 0.5); assert.ok(r); assert.ok(r.e.half < 0.1); assert.ok(Math.abs(Math.abs(r.e.local.x) - 1.25) < 0.05, String(r.e.local.x)); });
test('ділянка дотику збоку: авто вздовж борту', () => {
  const box = { x: 0, z: 0, heading: 0, hw: 1.25, hl: 3 }, c = { x: 2.1, z: 0.5, heading: 0, hw: 0.9, hl: 2.2 }, h = {}, p = {}; assert.ok(obbHit(box, c, h)); contactPatch(box, c, h, p);
  assert.ok(Math.abs(p.r - 1.25) < 1e-9 && p.nr < -0.99); assert.ok(p.half > 2 && Math.abs(p.f + 0.5) < 0.01);
});
