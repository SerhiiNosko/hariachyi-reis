// Приємна їзда: перемикання без ривка, м'яка зупинка, кермо з клавіатури. Екстрене гальмування не змінилося.
import test from 'node:test'; import assert from 'node:assert/strict';
import { createSim, placeSim, stepSim, STEP } from '../src/truck/physics.js';
const env = (snow = 0) => ({ heightAt: () => 0, surfaceAt: () => 'asphalt', wetness: 0, snow, trackAt: () => 1, colliders: [], nColliders: 0 }), NO = { throttle: 0, brake: 0, steer: 0, handbrake: false };
function start(kmh, kg = 15000, snow = 0, gear = 0) { const s = createSim(); s.cargoKg = kg; placeSim(s, 0, 0, 0, env(snow)); s.v = kmh / 3.6; if (gear) s.gear = gear; return s; }

test('розгін: перемикання не рвуть, час той самий', () => {
  const s = start(0), a = []; let t = 0, gears = 0, g = s.gear; for (; t < 60 && s.v < 85 / 3.6; t += STEP) { stepSim(s, { ...NO, throttle: 1 }, env()); a.push(s.ax); if (s.gear !== g) { g = s.gear; gears++; } }
  let jerk = 0; for (let i = 12; i < a.length; i++) jerk = Math.max(jerk, Math.abs(a[i] - a[i - 12]) / 0.1);
  assert.ok(gears >= 7, `перемикань ${gears}`); assert.ok(jerk < 7.5, `ривок ${jerk}`); assert.ok(t < 38.5, `до 85 за ${t}`);
});
test('екстрене гальмування: шлях той самий, що був до цієї зміни', () => {
  for (const [kmh, gear, kg, was] of [[50, 10, 0, 15.41], [85, 12, 0, 42.33], [50, 10, 15000, 18.52], [85, 12, 15000, 47.94], [85, 12, 24000, 56.72]]) { const s = start(kmh, kg, 0, gear); while (s.v > 0) stepSim(s, { ...NO, brake: 1 }, env()); assert.ok(Math.abs(s.dist - was) < 0.03, `${kmh} км/год, ${kg} кг: ${s.dist.toFixed(2)} замість ${was}`); }
});
test('звичайна зупинка: в кінці м\'яко, шлях довший не більше ніж на 0,3 м, на узвозі не котиться', () => {
  for (const [kmh, gear, brake, was] of [[20, 6, 0.3, 7.37], [50, 10, 0.3, 42.36], [20, 6, 1, 3.97]]) { const s = start(kmh, 15000, 0, gear); let last = 0; while (s.v > 0) { last = s.ax; stepSim(s, { ...NO, brake }, env()); } assert.ok(s.dist - was < 0.3 && s.dist - was > -0.02, `шлях ${s.dist}`); assert.ok(-last < 1.6, `перед зупинкою ${-last}`); }
  const hill = { ...env(), heightAt: (x, z) => -z * 0.076 }, s = start(0, 24000); placeSim(s, 0, 0, 0, hill); s.v = 2; const y = []; for (let i = 0; i < 120 * 8; i++) { stepSim(s, NO, hill); y.push(s.rz); } assert.equal(s.v, 0); assert.ok(Math.abs(y.at(-1) - y[120 * 4]) < 0.01, 'сповз');
});
test('кермо: короткий натиск на 85 км/год зсуває на 15–20 см, секунда на 30 км/год вантаж не псує, на снігу псує вчетверо менше', () => {
  const press = (kmh, sec, { k = 1, snow = 0, total = 2 } = {}) => { const s = start(kmh, 15000, snow); s.steerK = k; for (let i = 0; i < 240; i++) { stepSim(s, { ...NO, throttle: 0.3 }, env(snow)); s.v = kmh / 3.6; } s.stress = 0; const x = s.rx; let ay = 0; for (let i = 0; i < total * 120; i++) { stepSim(s, { ...NO, throttle: 0.35, steer: i * STEP < sec ? 1 : 0 }, env(snow)); ay = Math.max(ay, Math.abs(s.ay)); } return { x: s.rx - x, stress: s.stress, ay }; };
  const tap = press(85, 0.15).x; assert.ok(tap > 0.15 && tap < 0.2, `натиск ${tap}`); const one = press(30, 1); assert.equal(one.stress, 0); assert.ok(one.ay < 2.75, `бік ${one.ay}`);
  assert.ok(press(85, 0.15, { k: 0.7 }).x < tap && press(85, 0.15, { k: 1.35 }).x > tap); assert.ok(press(50, 2, { snow: 1, total: 5 }).stress < 0.0135 / 3.5, 'на снігу');
});
