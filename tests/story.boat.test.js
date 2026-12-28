import test from 'node:test'; import assert from 'node:assert/strict';
import { maker } from '../src/story/mill.js';
import { buildPier, buildBoat, createShore, solids, STAGES, WATER, PIER, MOOR, NAME } from '../src/story/boat.js';
const tris = g => g.attributes.position.count / 3;
/** Об'єм замкненого тіла: додатний, коли грані дивляться назовні */
const volume = f => { const m = maker(1); f(m); const p = m.done().attributes.position.array; let v = 0; for (let i = 0; i < p.length; i += 9) v += (p[i] * (p[i + 4] * p[i + 8] - p[i + 7] * p[i + 5]) - p[i + 1] * (p[i + 3] * p[i + 8] - p[i + 6] * p[i + 5]) + p[i + 2] * (p[i + 3] * p[i + 7] - p[i + 6] * p[i + 4])) / 6; return v; };

test('спільні помічники моделей ліплять тіла гранями назовні', () => {
  const c = [1, 1, 1], near = (v, w) => assert.ok(Math.abs(v - w) < 0.02 * w, `${v} ≠ ${w}`); near(volume(m => m.box(3, 1, 2, 1, 2, 3, c, 0.4)), 6); near(volume(m => m.stone(0, 0, 0, 1, 1, 1, 0.3, c, 0)), 1); near(volume(m => m.beam([0, 0, 0], [0, 2, 0], 1, 1, c, [0, 0, 1])), 2); near(volume(m => m.turn([0, 0, 0], [0, 1, 0], [[0, 0], [0, 1], [1, 1], [1, 0]], 60, c)), Math.PI);
});
test('пірс і човен: вершини справні, човен не торкається пірса, бюджет до 7000 трикутників', () => {
  for (let s = 0; s < STAGES; s++) for (const d of ['hi', 'lo']) { const p = buildPier(s, d), b = buildBoat(s, d); for (const g of [p, b]) for (const k of ['position', 'normal', 'color', 'glow']) assert.ok(g.attributes[k].array.every(Number.isFinite), `${s} ${d} ${k}`);
    if (!s) { assert.equal(tris(p) + tris(b), 0); continue; } assert.ok(tris(p) + tris(b) < (d === 'hi' ? 7000 : 1300), `${s} ${d}: ${tris(p) + tris(b)}`); assert.ok(MOOR.x + b.boundingBox.min.x > PIER.w / 2 + 0.15, 'між бортом і пірсом є вода'); assert.ok(b.boundingBox.min.y < -0.2 && MOOR.z + b.boundingBox.max.z < -3, 'кіль у воді, корма не на березі'); assert.ok(p.boundingBox.min.z >= -PIER.len - 0.1 && p.boundingBox.min.y < WATER); }
});
test('щогла з вітрилом і стіл – лише у фіналі, назва складається з наявних літер', () => {
  const h = [1, 2, 3].map(s => buildBoat(s).boundingBox.max.y); assert.ok(h[0] < 2 && h[1] < 1.6 && h[2] > 8, h.join()); assert.ok(buildPier(3).boundingBox.max.y > 0.9 && buildPier(2).boundingBox.max.y < 0.4); assert.equal(NAME, 'ПОРОЖНЯК');
});
test('createShore: стан міняється без зайвих перебудов, човен ледь погойдується', () => {
  const s = createShore({ stage: 1 }); assert.equal(s.set(1), false); assert.equal(s.set(9), true); assert.equal(s.stage, 3); for (let i = 0; i < 600; i++) { s.update(0.1, { x: 0, z: 20 }); assert.ok(Math.abs(s.boat.rotation.z) < 0.03 && Math.abs(s.boat.position.y - WATER) < 0.03); } const [hi, lo] = s.object3D.children; assert.ok(hi.visible && !lo.visible); s.update(0.1, { x: 0, z: 900 }); assert.ok(!hi.visible && lo.visible); s.set(0); assert.equal(s.object3D.visible, false); assert.deepEqual(solids(0), []); assert.equal(solids(3).length, 1); s.dispose();
});
