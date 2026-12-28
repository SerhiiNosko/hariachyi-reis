// Просте керування: поворотник із гри не збиває реле, чутливість керма змінює лише швидкість повороту, а не граничний кут.
import test from 'node:test'; import assert from 'node:assert/strict';
import { createSignal } from '../src/truck/signal.js'; import { createSim, placeSim, stepSim, STEP } from '../src/truck/physics.js';

const env = { heightAt: () => 0, surfaceAt: () => 'asphalt', wetness: 0, colliders: [], nColliders: 0 };
function drive({ k, v = 15, steer = 1, dir = 1, sec = 6 }) {
  const s = createSim(); if (k !== undefined) s.steerK = k; placeSim(s, 0, 0, 0, env); s.dir = dir; s.v = v; const d = [], pos = [];
  for (let t = 0; t < sec; t += STEP) { if (dir > 0) s.v = v; stepSim(s, { throttle: dir > 0 ? 0.35 : 0, brake: dir < 0 ? 0.3 : 0, steer, handbrake: false }, env); d.push(Math.abs(s.delta)); pos.push(s.rx, s.rz); }
  const top = Math.max(...d); return { d, pos, top, t90: d.findIndex(x => x > 0.9 * top) * STEP };
}
test('повторний виклик з тим самим боком не збиває такт реле', () => {
  const a = createSignal(), b = createSignal(), A = [], B = []; a.set(1); b.set(1);
  for (let i = 0; i < 300; i++) { b.set(1); A.push(a.step(1 / 60)); B.push(b.step(1 / 60)); }
  assert.deepEqual(A, B); assert.deepEqual([...new Set(A)].sort(), [0, 2]); const on = A.filter((x, i) => x && !A[i - 1]).length; assert.equal(on, 7);
});
test('−1 лівий, 1 правий, 0 вимикає; клавіша працює поверх виклику', () => {
  const s = createSignal(); assert.equal(s.step(0.01), 0); s.set(-1); assert.equal(s.step(0.01), 1); s.set(1); assert.equal(s.step(0.01), 2); s.set(0); assert.equal(s.step(0.01), 0);
  s.set(1); s.toggle(1); assert.equal(s.step(0.01), 0); s.toggle(-1); assert.equal(s.step(0.01), 1); s.toggle(1); assert.equal(s.step(0.01), 2);
});
test('м\'яке кермо повільніше, різке швидше, граничний кут той самий', () => {
  for (const v of [5, 15, 24]) { const a = drive({ k: 0.7, v }), b = drive({ k: 1, v }), c = drive({ k: 1.35, v }); assert.ok(a.t90 > b.t90 * 1.15 && c.t90 < b.t90 * 0.9, `${v} м/с: ${a.t90.toFixed(2)} ${b.t90.toFixed(2)} ${c.t90.toFixed(2)} с`); assert.ok(Math.abs(a.top / b.top - 1) < 0.005 && Math.abs(c.top / b.top - 1) < 0.005, `${v} м/с: ${a.top} ${b.top} ${c.top}`); }
});
test('помічник заднього ходу від чутливості не залежить', () => { const a = drive({ k: 0.7, v: -1.5, dir: -1, steer: 0.6 }), b = drive({ v: -1.5, dir: -1, steer: 0.6 }); assert.deepEqual(a.pos, b.pos); });
