import test from 'node:test'; import assert from 'node:assert/strict'; import { createAutopilot, limitAhead } from '../src/core/autopilot.js';
const line = n => ({ points: Array.from({ length: n * 2 }, (_, i) => i % 2 ? -(i >> 1) * 2 : 0) });
/** Їде прямою за машиною; повертає найбільше потрібне гальмування, найменший проміжок і швидкість перед гальмуванням */
function run(snow, { cut = 1e9, brake = 2, gap = 60, limit = 90 } = {}) {
  const pilot = createAutopilot(), route = line(3000), st = { x: 0, z: 0, heading: 0, speed: 12 }; let lead = { z: gap, v: 12 }, hard = 0, least = 1e9, cruise = 0;
  for (let t = 0; t < 160; t += 0.05) { const a = t > cut ? -brake : lead.v < 25 ? 0.4 : 0; lead.v = Math.max(0, lead.v + a * 0.05); lead.z += lead.v * 0.05; const g = lead.z + st.z, o = pilot(st, route, { limitKmh: limit, leader: g < 150 ? { gap: Math.max(0.3, g), v: lead.v } : null, snow }); const acc = o.handbrake ? -2 : o.throttle * 0.9 - o.brake * 5; hard = Math.max(hard, o.brake * 5); st.speed = Math.max(0, st.speed + acc * 0.05); st.z -= st.speed * 0.05; least = Math.min(least, g); if (t < cut) cruise = Math.max(cruise, st.speed * 3.6); }
  return { hard, least, cruise, end: st.speed };
}
test('вільна пряма зі знаком 90: улітку 85–90, на снігу 60–65 км/год', () => { const free = { gap: 1e6 }, dry = run(0, free).cruise, ice = run(1, free).cruise; assert.ok(dry > 85 && dry <= 90, String(dry)); assert.ok(ice > 60 && ice <= 65, String(ice)); });
const net = { at: s => ({ limitKmh: s > 500 ? 50 : 90 }) };
test('спокійна їзда: на вільній дорозі гальмує не різкіше 1,5 м/с² перед знаком 50, перед поворотом і в кінці, знака не перевищує', () => {
  for (const snow of [0, 1]) { const pilot = createAutopilot(), pts = []; let x = 0, z = 0, h = 0; for (let i = 0; i < 700; i++) { pts.push(x, z); if (i > 420 && i < 436) h -= 0.1; x -= Math.sin(h) * 2; z -= Math.cos(h) * 2; }
    const st = { x: 0, z: 0, heading: 0, speed: 0 }, route = { points: pts }; let way = 0, hard = 0, o = null, t = 0, fast = 0; for (; t < 200; t += 1 / 60) {
      const lim = way > 500 ? 50 : 90, drop = way < 500 ? { gap: 500 - way, kmh: 50 } : null; o = pilot(st, route, { limitKmh: limitAhead(net, way, 1), drop, snow }); if (o.done) break;
      const a = o.handbrake ? -1 : o.throttle * Math.min(1.6, 9.5 / Math.max(1, st.speed)) - o.brake * 7.9 - 0.06; hard = Math.max(hard, o.brake * 7.9); fast = Math.max(fast, st.speed * 3.6 - lim); st.speed = Math.max(0, st.speed + a / 60); way += st.speed / 60; const i = Math.min(698, way / 2 | 0), f = way / 2 - i; st.x = pts[2 * i] + (pts[2 * i + 2] - pts[2 * i]) * f; st.z = pts[2 * i + 1] + (pts[2 * i + 3] - pts[2 * i + 1]) * f; st.heading = Math.atan2(pts[2 * i] - pts[2 * i + 2], pts[2 * i + 1] - pts[2 * i + 3]); }
    assert.ok(o.done, 'не доїхав'); assert.ok(hard <= 1.55, `сніг ${snow}: ${hard}`); assert.ok(fast <= 0.3, `понад знак ${fast}`); assert.ok(o.left > 1 && o.left < 3, 'стоїть за ' + o.left); }
});
test('машина попереду стає: на снігу вистачає зчеплення 0,3 від сухого (≈ 2,3 м/с²), удару немає', () => { const r = run(1, { cut: 70, brake: 2.2 }); assert.ok(r.least > 1, 'проміжок ' + r.least); assert.ok(r.hard < 2.3 * 0.9, 'гальмування ' + r.hard); assert.equal(r.end < 0.5, true); });
