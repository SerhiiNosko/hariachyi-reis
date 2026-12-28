import test from 'node:test'; import assert from 'node:assert/strict'; import { createAutopilot } from '../src/core/autopilot.js';
const line = n => ({ points: Array.from({ length: n * 2 }, (_, i) => i % 2 ? -(i >> 1) * 2 : 0) });
/** Їде прямою за машиною; повертає найбільше потрібне гальмування, найменший проміжок і швидкість перед гальмуванням */
function run(snow, { cut = 1e9, brake = 2, gap = 60, limit = 90 } = {}) {
  const pilot = createAutopilot(), route = line(3000), st = { x: 0, z: 0, heading: 0, speed: 12 }; let lead = { z: gap, v: 12 }, hard = 0, least = 1e9, cruise = 0;
  for (let t = 0; t < 160; t += 0.05) { const a = t > cut ? -brake : lead.v < 25 ? 0.4 : 0; lead.v = Math.max(0, lead.v + a * 0.05); lead.z += lead.v * 0.05; const g = lead.z + st.z, o = pilot(st, route, { limitKmh: limit, leader: g < 150 ? { gap: Math.max(0.3, g), v: lead.v } : null, snow }); const acc = o.handbrake ? -2 : o.throttle * 0.9 - o.brake * 5; hard = Math.max(hard, o.brake * 5); st.speed = Math.max(0, st.speed + acc * 0.05); st.z -= st.speed * 0.05; least = Math.min(least, g); if (t < cut) cruise = Math.max(cruise, st.speed * 3.6); }
  return { hard, least, cruise, end: st.speed };
}
test('на снігу автопілот їде не швидше 60 км/год, на сухому – за знаком', () => { assert.ok(run(1).cruise <= 60.5, String(run(1).cruise)); assert.ok(run(0).cruise > 75, String(run(0).cruise)); });
test('машина попереду стає: на снігу вистачає зчеплення 0,3 від сухого (≈ 2,3 м/с²), удару немає', () => { const r = run(1, { cut: 70, brake: 2.2 }); assert.ok(r.least > 1, 'проміжок ' + r.least); assert.ok(r.hard < 2.3 * 0.9, 'гальмування ' + r.hard); assert.equal(r.end < 0.5, true); });
