// Зимові віхи й щити: де стоять і чи не заважають.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createKnock } from '../src/world/knock.js';
import { createLayout } from '../src/world/layout.js';
import { placeWinter } from '../src/world/winter.js';
const { roads: R, terrain: T, land } = createLayout('east'), W = placeWinter({ roads: R, terrain: T, land });

test('віхи – край узбіччя, поза мостами, примиканнями й забудовою', () => {
  assert.ok(W.poles.length > 200, W.poles.length);
  for (const p of W.poles) { const q = R.nearestRing(p.x, p.z, 60); assert.ok(q.dist > 6.4 && q.dist < 7.6, q.dist); assert.ok(land.settled(p.x, p.z) <= 0.2); assert.ok(!R.bridgeAt(q.s)); assert.ok(Math.abs(p.y - T.heightAt(p.x, p.z)) < 0.01); for (const f of R.branches) { const { u, b } = R.local(f, p.x, p.z); assert.ok(!(b > 0 && b < f.len && Math.abs(u) < 7), 'на бічній дорозі'); } }
});
test('щити – рядами в полі, далі 25 м від осі й не в дворах', () => { assert.ok(W.shields.length > 80, W.shields.length); for (const p of W.shields) { assert.ok((R.nearestRing(p.x, p.z, 90)?.dist ?? 99) > 25); assert.ok(R.rivers.shore(p.x, p.z) >= 30); assert.ok(!R.inYard?.(p.x, p.z)); } });
test('улітку віх немає: фура крізь порожнє місце нічого не валить', () => {
  const K = createKnock(T), seen = []; let on = false; K.on(e => seen.push(e.kind)); const p = W.poles[3], b = { x: p.x, z: p.z, heading: p.h, hw: 1.25, hl: 3, speed: 10 }; let k = 0; K.add({ kind: 'post', ...p, H: 1.8, r: 0.05, when: () => on }, [{ set: v => { k = v; }, reset: () => { k = 0; } }]);
  K.update(1 / 60, b); assert.equal(seen.length, 0); on = true; for (let i = 0; i < 150; i++) K.update(1 / 60, b); assert.deepEqual(seen, ['post']); assert.equal(k, 1); K.reset(); assert.equal(k, 0);
});
