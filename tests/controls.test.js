import test from 'node:test'; import assert from 'node:assert/strict';
import { createOffers, turnAhead, OFFERS, TOOLS, TIPS, startHour, START_HOURS, shipHour, SHIP_HOURS, clockOf, hourLength } from '../src/core/controls.js';
const base = { kmh: 0, limit: 50, cruise: 0, cut: false, offroad: false, lost: false, gas: false };
const run = (w, sec, st) => { let r = []; for (let i = 0; i < sec * 10; i++) r = [...w.step(0.1, { ...base, ...st })]; return r; };
test('кнопки з’являються лише за потреби', () => {
  const w = createOffers(); assert.deepEqual(run(w, 5, {}), []); assert.deepEqual(run(w, 5, { kmh: 45 }), [], 'у місті круїз не пропонуємо');
  assert.deepEqual(run(w, 8, { kmh: 72, limit: 90 }), ['cruise']); assert.deepEqual(run(w, 1, { kmh: 72, limit: 90, cruise: 70 }), ['cruiseOff']);
  assert.deepEqual(run(w, 1, { kmh: 40, cut: true }), ['horn']);
  assert.deepEqual(run(w, 2, { kmh: 20, offroad: true }), []); assert.deepEqual(run(w, 4, { kmh: 20, offroad: true }), ['recover']); w.reset();
  assert.deepEqual(run(w, 9, { offroad: true }), [], 'на початку рейсу у дворі не пропонуємо'); assert.deepEqual(run(w, 5, { gas: true }), ['recover'], 'застряг: газ є, руху немає');
});
test('круїз пропонуємо двічі за рейс; хто не скористався, того більше не турбуємо', () => {
  const w = createOffers(), fast = { kmh: 72, limit: 90 }, slow = { kmh: 40 }, seen = () => { const r = run(w, 8, fast); run(w, 3, slow); return r.includes('cruise'); };
  assert.deepEqual([seen(), seen(), seen(), seen()], [true, true, false, false]); w.reset(); assert.ok(seen(), 'новий рейс – знову');
  run(w, 8, fast); run(w, 2, { ...fast, cruise: 70 }); run(w, 3, slow); assert.ok(seen() && seen(), 'хто користується, тому й далі зручно');
});
test('поворотник: крутий поворот видно за 55 м, пологий вигин – ні', () => {
  const line = [], push = (x, z) => line.push(x, z); for (let z = 0; z >= -100; z -= 4) push(0, z); for (let x = 4; x <= 60; x += 4) push(x, -100);
  assert.equal(turnAhead(line, 0), 0); assert.equal(turnAhead(line, 2 * 15), 1); assert.equal(turnAhead(line.map((v, i) => (i % 2 ? v : -v)), 2 * 15), -1); assert.equal(turnAhead(line, line.length - 12), 0);
  const arc = []; for (let a = 0; a < 1.5; a += 0.03) arc.push(120 - 120 * Math.cos(a), -120 * Math.sin(a)); for (let i = 0; i < arc.length - 40; i += 2) assert.equal(turnAhead(arc, i), 0);
});
test('тексти кнопок і порад – трьома мовами, рейси починаються о різній порі', () => {
  for (const q of [...Object.values(OFFERS).map(o => o.name), ...Object.values(TOOLS).map(o => o.name), ...TIPS]) for (const l of ['uk', 'en', 'de']) assert.ok(q[l]?.length > 1 && q[l].length < 110, q.uk);
  assert.equal(startHour(0), 7.2, 'перший рейс – зранку, коли сонце низько'); assert.ok(hourLength(7) > hourLength(13) && hourLength(18.5) > hourLength(16)); for (let i = 0; i < 12; i++) assert.notEqual(startHour(i), startHour(i + 1)); assert.ok(START_HOURS.every(h => h >= 5 && h <= 19));
  assert.equal(SHIP_HOURS.length, START_HOURS.length); assert.ok(SHIP_HOURS.every(h => h >= 5 && h <= 11), 'з партією виїжджаємо вранці'); assert.equal(shipHour(5), SHIP_HOURS[0]); assert.equal(clockOf(8.5), '8:30'); assert.equal(clockOf(10), '10:00');
});
