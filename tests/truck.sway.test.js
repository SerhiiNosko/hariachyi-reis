// Поштовх від зустрічної фури: крен близько 0,6°, за 1,2 с кузов заспокоюється, результат не залежить від частоти кадрів.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createSway } from '../src/truck/sway.js';

const DEG = 180 / Math.PI, run = (side, k, dt, T = 1.2) => { const s = createSway(); s.push(side, k); let top = 0, at = 0; for (let t = 0; t < T - 1e-9; t += dt) { s.step(dt); const a = s.chassis + s.cab; if (Math.abs(a) > Math.abs(top)) { top = a; at = t + dt; } } return { s, top: top * DEG, at, end: (s.chassis + s.cab) * DEG }; };
test('поштовх: 0,6° за повної сили, у бік side, згасає за 1,2 с', () => {
  const r = run(1, 1, 1 / 60), l = run(-1, 1, 1 / 60), half = run(1, 0.5, 1 / 60);
  assert.ok(r.top < -0.55 && r.top > -0.66, `праворуч ${r.top.toFixed(3)}°`); assert.ok(Math.abs(r.top + l.top) < 1e-9); assert.ok(Math.abs(half.top / r.top - 0.5) < 0.01);
  assert.ok(r.at < 0.3, `найбільший крен на ${r.at.toFixed(2)} с`); assert.ok(Math.abs(r.end) < 0.05, `залишок ${r.end.toFixed(3)}°`);
});
test('поштовх: однаковий за 30 і 144 кадрів/с, порожні виклики нічого не роблять', () => {
  assert.ok(Math.abs(run(1, 1, 1 / 30).top - run(1, 1, 1 / 144).top) < 0.03);
  for (const [a, b] of [[0, 1], [1, 0], [NaN, 1], [1, NaN]]) assert.equal(run(a, b, 1 / 60).top, 0);
  const s = createSway(); for (let i = 0; i < 20; i++) s.push(1, 1); let m = 0; for (let i = 0; i < 60; i++) { s.step(1 / 60); m = Math.max(m, Math.abs(s.chassis + s.cab) * DEG); } assert.ok(m < 0.8, `черга фур не перекидає: ${m.toFixed(2)}°`);
});
test('яма правим колесом: рама, кабіна й причіп хиляться вправо та просідають, за 3 с усе стихає', () => {
  for (const part of ['front', 'trailer']) {
    const s = createSway(), run = side => { s.clear(); s.bump(part, side, 1); let roll = 0, drop = 0; for (let i = 0; i < 12; i++) { s.step(1 / 60); const r = part === 'front' ? s.cab : s.trailer, h = part === 'front' ? s.cabHeave : s.trailerHeave; if (Math.abs(r) > Math.abs(roll)) roll = r; drop = Math.min(drop, h); } return [roll, drop]; };
    const [r, d] = run(1), [l] = run(-1); assert.ok(r < -0.003 && l > 0.003, `${part}: ${r} ${l}`); assert.ok(d < -0.005); for (let i = 0; i < 180; i++) s.step(1 / 60); assert.ok(Math.abs(s.cab) + Math.abs(s.trailer) + Math.abs(s.heave) < 0.0006);
  }
});
test('вітер без ям не змінився: просідання немає', () => { const s = createSway(); s.push(1, 1); for (let i = 0; i < 20; i++) s.step(1 / 60); assert.ok(s.cab < 0); assert.equal(Math.abs(s.heave) + Math.abs(s.pitch) + Math.abs(s.trailerHeave), 0); });
