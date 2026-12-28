// Нагрів гальм: енергія, остигання, порада; на силу гальм температура не впливає
import test from 'node:test'; import assert from 'node:assert/strict';
import { heatBrakes, brakeTip, HEAT, WARM, OVER } from '../src/truck/brakes.js'; import { createSim, placeSim, stepSim, STEP } from '../src/truck/physics.js';
const G = 9.81, road = slope => ({ heightAt: (x, z) => 2000 + z * slope, surfaceAt: () => 'asphalt', wetness: 0, colliders: [], nColliders: 0 });
/** Спуск із похилом slope: speed – яку швидкість тримати, м/с; cruise – круїзом чи робочими гальмами */
export function descend(slope, speed, metres, cruise) {
  const env = road(slope), s = createSim(); s.cargoKg = 15000; placeSim(s, 0, 0, 0, env); s.v = speed; if (cruise) s.cruise = speed; let top = 20, vmax = 0;
  while (s.dist < metres) { const e = s.v - speed; stepSim(s, cruise ? { throttle: 0, brake: 0, steer: 0 } : { throttle: e < -0.5 ? 0.4 : 0, brake: e > 0 ? Math.min(1, e * 0.3) : 0, steer: 0 }, env); top = Math.max(top, s.brakeT); vmax = Math.max(vmax, s.v); }
  return { top, end: s.brakeT, vmax };
}
test('енергія однієї зупинки переходить у тепло дисків', () => {
  const env = road(0), s = createSim(); s.cargoKg = 15000; placeSim(s, 0, 0, 0, env); s.v = 22; const m = 29700; while (s.v > 0.1) stepSim(s, { throttle: 0, brake: 0.5, steer: 0 }, env);
  const ideal = 0.5 * m * 22 * 22 / HEAT.cap; assert.ok(s.brakeT - 20 > ideal * 0.6 && s.brakeT - 20 < ideal * 1.1, `+${(s.brakeT - 20).toFixed(0)} °C, за енергією ${ideal.toFixed(0)}`);
});
test('остигають до температури повітря, на ходу швидше', () => {
  let a = 300, b = 300; for (let i = 0; i < 6000; i++) { a = heatBrakes(a, 0, 22, 0.1); b = heatBrakes(b, 0, 0, 0.1); } assert.ok(a < b && a > 20 && b < 300); assert.equal(heatBrakes(20, 0, 20, 1), 20);
});
test('спуск 7,6 %: робочі гальма гріються до поради, з круїзом лишаються холодними', () => {
  const foot = descend(0.076, 16, 3000, false), engine = descend(0.076, 16, 3000, true); if (process.env.SHOW) console.log(foot, engine);
  assert.ok(foot.top > WARM, `робочими ${foot.top.toFixed(0)}`); assert.ok(engine.top < 30, `круїзом ${engine.top.toFixed(0)}`); assert.ok(engine.vmax < 16 + 3, `швидкість ${engine.vmax.toFixed(1)}`);
});
test('порада: на спуску – круїз, на рівному – гальмувати раніше, не блимає біля межі', () => {
  assert.equal(brakeTip(100, -0.07, false), null); assert.equal(brakeTip(WARM + 5, -0.07, false), 'brakeDown'); assert.equal(brakeTip(WARM + 5, 0, false), 'brakeEarly'); assert.equal(brakeTip(WARM + 5, -0.07, true), 'brakeCool'); assert.equal(brakeTip(OVER, -0.07, false), 'brakeOver');
  assert.equal(brakeTip(WARM - 10, -0.07, false, 'brakeDown'), 'brakeDown'); assert.equal(brakeTip(WARM - 30, -0.07, false, 'brakeDown'), null); assert.equal(brakeTip(OVER - 10, -0.07, false, 'brakeOver'), 'brakeOver');
});
