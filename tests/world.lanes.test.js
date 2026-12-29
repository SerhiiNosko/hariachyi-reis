import test from 'node:test';
import assert from 'node:assert/strict';
import { MEDIAN, TAPER, createLanes, planLanes } from '../src/world/lanes.js';
const L = 5000, sAt = x => x, plan = (list, blocks) => planLanes(list, { L, sAt, blocks }), near = (a, b, e = 1e-9) => assert.ok(Math.abs(a - b) < e, `${a} ≠ ${b}`);

test('без смуг дорога така сама, до байта, і нових об\'єктів немає', () => {
  for (const lane of [createLanes([], L), createLanes(undefined, L), createLanes(plan([{ near: [1000], near2: [2000] }]), L)]) for (const dir of [1, -1]) { const o = {}, r = lane(3000, dir, o); assert.equal(r, o); assert.deepEqual(o, { lat: 1.875 * dir, inner: null, rest: 0, k: 0, edge: 0 }); }
  assert.deepEqual(plan(undefined), []); assert.deepEqual(plan([]), []);
});
test('повна ширина: числа поперечника з lanes_plan.md', () => {
  const lane = createLanes(plan([{ near: [1000], near2: [2000] }]), L), o = {};
  for (const dir of [1, -1]) { lane(1500, dir, o); near(o.lat, 6.225 * dir); near(o.inner, 2.475 * dir); near(o.edge, 4.35); assert.equal(o.k, 1); near(o.rest, 500 - TAPER); }
  lane(1300, 1, o); near(o.rest, 700 - TAPER); lane(1300, -1, o); near(o.rest, 300 - TAPER); assert.equal(MEDIAN, 1.2);
  const wide = createLanes(plan([{ near: [1000], near2: [2000], median: 5 }]), L); wide(1500, 1, o); near(o.inner, 4.375); near(o.lat, 8.125); near(o.edge, 6.25);
});
test('переходи: плавні, лівої смуги ще немає, кінці збігаються з 1 + 1', () => {
  const lane = createLanes(plan([{ near: [1000], near2: [2000] }]), L), o = {}; let was = 1.875, step = 0;
  for (let s = 990; s <= 2010; s += 0.5) { lane(s, 1, o); step = Math.max(step, Math.abs(o.lat - was)); was = o.lat; assert.equal(o.inner !== null, o.k === 1, `s ${s}`); assert.ok(o.rest >= 0); if (o.inner === null) assert.equal(o.rest, 0); }
  assert.ok(step < 0.5 * 1.5 * 4.35 / TAPER + 1e-9, `стрибок ${step}`); near(was, 1.875);
});
test('відрізок через нуль кільця', () => {
  const lane = createLanes(plan([{ near: [4600], near2: [400] }]), L), o = {}; for (const s of [4900, 0, 100, 5000, -100]) { lane(s, 1, o); assert.equal(o.k, 1, `s ${s}`); } lane(4900, 1, o); near(o.rest, 380); lane(100, -1, o); near(o.rest, 380); lane(500, 1, o); assert.equal(o.k, 0);
});
test('помилки карти: вузол, перекриття, короткий, навпаки', () => {
  const q = { near: [1000], near2: [2000] };
  for (const s of [1500, 990, 2010]) assert.throws(() => plan([q], [{ id: 'x', s, half: 20 }]), /заходить/); assert.doesNotThrow(() => plan([q], [{ id: 'x', s: 970, half: 20 }, { id: 'y', s: 2030, half: 20 }]));
  assert.throws(() => plan([q, { near: [1900], near2: [2600] }]), /перекривається/); assert.throws(() => plan([{ near: [1900], near2: [2600] }, q]), /перекривається/); assert.throws(() => plan([q, { near: [1200], near2: [1700] }]), /перекривається/);
  assert.throws(() => plan([{ near: [1000], near2: [1300] }]), /закороткий/); assert.throws(() => plan([{ near: [2000], near2: [1000] }]), /переставлено/); assert.throws(() => plan([{ ...q, median: -1 }]), /median/);
});
