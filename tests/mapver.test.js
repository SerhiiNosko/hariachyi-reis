// Старе збереження на новій карті: місце на дорозі, час без докору.
import test from 'node:test'; import assert from 'node:assert/strict';
import { MAP, settleAt, moveTrip } from '../src/core/mapver.js'; import { loadSave, newSave } from '../src/core/save.js';
const road = { x: 100, z: 50, heading: 0, roadId: 'main', dist: 80 }, near = () => road;
test('з поля – у свою смугу, бік руху зберігається', () => { const a = settleAt(near, { x: 20, z: 50, heading: 0.3 }), b = settleAt(near, { x: 20, z: 50, heading: 3 }); assert.ok(Math.abs(a.x - 101.9) < 1e-9 && Math.abs(a.heading) < 1e-9); assert.ok(Math.abs(b.x - 98.1) < 1e-9 && Math.abs(b.heading - Math.PI) < 1e-9); });
test('у дворі лишаємо, де стояв', () => { const at = { x: 1, z: 2, heading: 1 }; assert.equal(settleAt(() => ({ ...road, roadId: 'yard:kharkiv_forge' }), at), at); });
test('очікуваний час починається наново', () => { const t = moveTrip(near, { stage: 'toForge', t: 300, par: 420, parFor: 'toForge', at: { x: 20, z: 50, heading: 0 } }); assert.equal(t.par, 300); assert.equal(t.parFor, null); assert.equal(moveTrip(near, { t: 5, at: null }).at, null); });
test('збереження без позначки – зі старої карти, нове – з теперішньої', () => { const st = s => ({ getItem: () => JSON.stringify(s) }); assert.equal(loadSave(st({ v: 1 })).map, 1); assert.equal(loadSave(st({ v: 1, map: 2 })).map, 2); assert.equal(newSave().map, MAP); });
