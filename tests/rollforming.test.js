import test from 'node:test'; import assert from 'node:assert/strict';
import { simulateRollForming as sim, standsFor, stripWidth, springback, edgeAngle, edgeLimit, kFactor, RF } from '../src/sim/rollforming.js';
const base = { material: 'st3', s: 2, web: 60, flange: 30, r: 3, dist: 300 };
test('кількість клітей збігається з інженерною практикою: 6–10 для полиці 30 мм, 8–12 для 90 мм', () => {
  const a = standsFor({ flange: 30, dist: 300 }), b = standsFor({ flange: 90, dist: 500 }); assert.ok(a >= 6 && a <= 10, `30 мм: ${a}`); assert.ok(b >= 8 && b <= 12, `90 мм: ${b}`);
});
test('ширина штаби П-профілю 130×90×6 – близько 285–290 мм', () => { const w = stripWidth({ web: 130, flange: 90, s: 6, r: 6 }); assert.ok(w > 283 && w < 292, w.toFixed(1)); });
test('кромка: крутіше від більшої полиці й кроку, пологіше від більшої відстані; межа узгоджена з σт/E', () => {
  assert.ok(edgeAngle(60, 15, 300) > edgeAngle(30, 15, 300) && edgeAngle(30, 20, 300) > edgeAngle(30, 10, 300) && edgeAngle(30, 15, 500) < edgeAngle(30, 15, 300));
  const e = a => 1 / Math.cos(a * Math.PI / 180) - 1; for (const m in RF) assert.ok(e(1.5) < RF[m].ys / RF[m].E && Math.abs(e(edgeLimit(m)) / (RF[m].ys / RF[m].E) - 1) < 1e-6, m);
  assert.ok(edgeLimit('dc04') < edgeLimit('st3')); assert.ok(Math.abs(kFactor(1) - 0.325) < 1e-9 && kFactor(5) > 0.49 && kFactor(20) === 0.5);
});
test('пружинення: кут менший за заданий, росте з r/s і межею текучості', () => {
  const d = o => 90 - springback({ material: 'st3', s: 2, r: 3, angle: 90, ...o }); assert.ok(d({}) > 0 && d({ r: 12 }) > d({}) && d({ s: 4 }) < d({}) && d({ material: 'dc04' }) < d({}));
});
test('добре налаштування приймають, кожна помилка дає свій дефект із порадою', () => {
  const ok = sim({ ...base, stands: standsFor(base), strip: stripWidth(base) }); assert.equal(ok.defects.length, 0); assert.equal(ok.quality, 100); assert.equal(ok.angles.length, ok.best);
  const key = o => sim({ ...base, stands: 7, strip: stripWidth(base), ...o }).defects.map(d => d.key);
  assert.ok(sim({ ...base, stands: 2 }).scrap); assert.ok(key({ stands: 5 }).includes('wave') && key({ r: 1, strip: null }).includes('crack') && key({ over: 6 }).includes('closed') && key({ r: 40, web: 200, flange: 80, dist: 900, stands: 8, strip: null }).includes('open') && key({ strip: 100 }).includes('strip') && key({ stands: 20 }).includes('slow'));
  for (const d of [...sim({ ...base, stands: 3, r: 1, over: 6, strip: 90 }).defects]) for (const l of ['uk', 'en', 'de']) assert.ok(d.text[l]);
});
