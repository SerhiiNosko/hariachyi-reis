// Удар об машину: фура його відчуває, водій сам гальмує до зупинки й не штовхає авто далі. Скарга користувача 29.12.2026: «як їдеш і в когось впилюєшся, то машина не зупиняється, а далі їде».
// Газ затиснуто весь час, фізика фури й crash.js справжні. Числа для ока: node dev/truck.hits.mjs [snow]
import test from 'node:test'; import assert from 'node:assert/strict';
import { hit, CASES } from '../dev/truck.hits.mjs'; import { createSim, placeSim, stepSim, STEP } from '../src/truck/physics.js';
const FAR = { dry: 40, snow: 60 }, still = r => Math.abs(r.sim.v) < 0.05;
for (const snow of [false, true]) for (const fps of [30, 60]) for (const [name, o] of CASES) test(`${snow ? 'сніг' : 'сухо'}, ${fps} к/с: ${name}`, () => {
  const r = hit({ ...o, snow, fps }), m = JSON.stringify({ ...r, sim: 0 }); assert.ok(r.hit, 'удар був'); assert.ok(r.damage > 0.05, 'фура ціла: ' + m); assert.ok(r.events.length >= 1 && r.events[0].vn > 8, 'події удару немає: ' + m);
  assert.ok(r.after < 0.87 * r.before && r.after > 0.5 * r.before, `одразу ${r.before.toFixed(0)} → ${r.after.toFixed(0)}`); assert.ok(r.stop !== null && r.stop <= FAR[snow ? 'snow' : 'dry'], `шлях до зупинки ${r.stop}`); assert.ok(still(r), 'газ затиснуто – стоїть далі'); assert.ok(r.far < r.stop + 0.5); assert.ok(r.lat < 0.12, `складання ${r.lat}`);
});
const PRESS = { throttle: 1, brake: 0 }, OFF = { throttle: 0, brake: 0 };
test('після зупинки: відпустив газ і натиснув знову – їде', () => { const r = hit({ how: 'head', carKmh: 29, off: -2.4, sec: 22, drive: ({ t, hitT }) => (hitT !== null && t > hitT + 6 && t < hitT + 6.3 ? OFF : PRESS) }); assert.ok(r.stop !== null); assert.ok(r.kmh[5] === 0 && r.kmh.at(-1) > 5, r.kmh.join(' ')); });
test('відпустив газ ще під час гальмування: однаково спершу зупинка', () => { const r = hit({ drive: ({ t, hitT }) => (hitT !== null && t > hitT + 0.3 && t < hitT + 0.6 ? OFF : PRESS) }); assert.ok(r.stop !== null && r.stop < 40); assert.ok(still(r)); });
test('назад здати можна одразу після зупинки', () => { let back = 0; hit({ drive: ({ t, hitT, s }) => { back = Math.min(back, s.v); return hitT !== null && t > hitT + 3 ? { throttle: 0, brake: 0.7 } : PRESS; } }); assert.ok(back < -1.5, `назад ${back}`); });
test('автопілот: стоїть 2–3 с і може рушати, хоч газ не відпускав', () => { let stopped = null, go = null; hit({ how: 'head', carKmh: 29, off: -2.4, drive: ({ t, hitT, s }) => { if (hitT !== null && stopped === null && s.v < 0.05) stopped = t; if (stopped !== null && go === null && s.v > 0.3) go = t; return { throttle: 0.6, auto: true }; } }); assert.ok(stopped !== null && go !== null); assert.ok(go - stopped > 2 && go - stopped < 4, `${go - stopped} с`); });
test('круїз після сильного удару вимкнено', () => { let after = null; hit({ drive: ({ s, hitT }) => { if (hitT === null) s.cruise = 16; else after ??= s.cruise; return OFF; } }); assert.equal(after, 0); });
test('легкий дотик: подряпина й звук, але їде далі', () => {
  let forced = 0; const slow = hit({ kmh: 6, drive: ({ s }) => { if (s.halt) forced++; return { throttle: s.v < 1.7 ? 0.5 : 0 }; } }); assert.ok(slow.hit && slow.events.length); assert.ok(slow.damage > 0 && slow.damage < 0.03, `пошкодження ${slow.damage}`); assert.equal(forced, 0, 'водій сам не гальмує');
for (const [kmh, how, carKmh] of [[50, 'stand', 0], [80, 'stand', 0], [70, 'ahead', 40]]) for (const fps of [30, 60]) {
    let halted = 0; const r = hit({ kmh, how, carKmh, fps, edge: 0.1, sec: 14, drive: ({ s }) => { if (s.halt) halted++; return { throttle: s.v < kmh / 3.6 ? 0.6 : 0 }; } }), m = `${kmh} ${how}: ` + JSON.stringify({ ...r, sim: 0 });
    assert.ok(r.hit && r.events.length, 'дзеркалом зачепив: ' + m); assert.equal(halted, 0, 'бік об бік – водій не гальмує: ' + m); assert.ok(r.damage > 0 && r.damage < 0.02, m); assert.ok(r.after > r.before - 3, m); assert.ok(r.car.dv < (how === 'ahead' ? 2 : 1e-9), 'авто не відкидає: ' + m);   // того, хто їде, щонайбільше легко підштовхує: він саме вивертає у свою смугу, а кузов повертає поступово
  }
});
test('стовп, відбійник, знак водія до зупинки не змушують', () => {
  for (const kind of ['barrier', 'pole', 'tree']) { const s = createSim(), env = { heightAt: () => 0, surfaceAt: () => 'asphalt', wetness: 0, snow: 0, colliders: [{ x: 1.3, z: -30, heading: 0, hw: 0.1, hl: 0.1, kind }], nColliders: 1 }; placeSim(s, 0, 0, 0, env); s.v = 12; for (let i = 0; i < 480; i++) stepSim(s, { throttle: 1, brake: 0, steer: 0 }, env); assert.ok(!s.halt, kind); }
});
test('збите авто далі своєю дорогою не їде: звільняє смугу й стоїть з аварійкою, доки фура поруч', () => {
  for (const snow of [false, true]) for (const kmh of [25, 57]) { let blocked = 0, t0 = null, moved = 0, off = null; const r = hit({ kmh, snow, sec: 100, long: true, each: ({ t, hitT, c }) => { if (hitT === null) return; t0 ??= hitT; const k = c.k; if (c.active && Math.abs(c.lat) - k.hw < 3.75) blocked = t - t0; if (!c.body && c.v > 9) moved++; if (off === null && (c.free === 'drive' || !c.body)) off = t - t0; } }), m = JSON.stringify(r.car); assert.ok(r.car.active, m); assert.ok(blocked < 75, `смуга перекрита ${blocked.toFixed(0)} с, ${m}`); assert.ok(Math.abs(r.car.lat) > 3.9, m); assert.equal(r.car.blink, 2, m); assert.equal(moved, 0, 'поїхало далі'); assert.ok(off !== null && off < 14, `від'їжджати починає за ${off} с`); }
});
