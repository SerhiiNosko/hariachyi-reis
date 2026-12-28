import test from 'node:test'; import assert from 'node:assert/strict';
import { createHandsFree, joinPose, bendAhead, backOnRoad, cleanStep, newClean, cleanBonus, ownShare, billed } from '../src/core/handsfree.js';
import { createOffers } from '../src/core/controls.js'; import { settle } from '../src/core/orders.js';
const idle = { throttle: 0, brake: 0, steer: 0, handbrake: false };
test('автопілот віддає кермо на перший рух, але не на газ, який тримали під час увімкнення', () => {
  const h = createHandsFree(); assert.equal(h.step({ ...idle, throttle: 1 }), false); h.start(); assert.equal(h.on, true);
  assert.equal(h.step({ ...idle, throttle: 1 }), false, 'газ ще не відпущено'); assert.equal(h.step(idle), false); assert.equal(h.step({ ...idle, steer: 0.09 }), false, 'люфт геймпада');
  assert.equal(h.step({ ...idle, brake: 1 }), true); assert.equal(h.on, false); assert.equal(h.step({ ...idle, brake: 1 }), false);
});
test('автопілот рушає з місця або стає на маршрут носом куди треба', () => {
  const line = []; for (let z = 0; z >= -200; z -= 5) line.push(0, z);   // на північ: heading 0
  assert.equal(joinPose(line, { x: 1, z: -20, heading: 0.2 }), null); const back = joinPose(line, { x: 1, z: -20, heading: Math.PI });
  assert.ok(Math.abs(back.heading) < 1e-9 && back.x === 0 && back.z === -20); const side = joinPose(line, { x: 30, z: -50, heading: 0 }); assert.deepEqual([side.x, side.z], [0, -50]);
  const free = joinPose(line, { x: 30, z: -50, heading: 0 }, (x, z) => z > -80); assert.equal(free.z, -80, 'там машина – стає далі'); assert.ok(joinPose(line, { x: 0, z: -200, heading: Math.PI }).z <= -185);
});
test('чистий шлях росте, рекорд лишається, удар обнуляє', () => {
  const c = newClean(); cleanStep(c, 5000, false); c.trips = 3; assert.deepEqual(c, { m: 5000, best: 5000, trips: 3 }); cleanStep(c, 10, true); assert.deepEqual(c, { m: 0, best: 5000, trips: 0 });
  assert.equal(cleanBonus(0), 0); assert.equal(cleanBonus(2), 0.04); assert.equal(cleanBonus(50), 0.1); assert.equal(ownShare({}), 1); assert.equal(ownShare({ m: 100, auto: 75 }), 0.25);
});
test('премії за їзду – тому, хто їхав сам; ремонт дорогою рахунку не ховає', () => {
  const o = { pay: 10000 }, base = { quality: 100, scrap: false, t: 10, par: 20 }, keys = r => settle(o, { ...base, ...r }).lines.map(l => l.key);
  assert.ok(keys({ own: 0.6, streak: 2 }).includes('streak')); assert.ok(!keys({ streak: 0 }).includes('streak')); assert.ok(!keys({ own: 0.4, streak: 2 }).some(k => ['streak', 'cleanRun', 'fast'].includes(k)));
  const hit = settle(o, { ...base, damage: billed({ fixed: 0.2 }, 0) }); assert.equal(hit.lines.find(l => l.key === 'repair').sum, -6000); assert.ok(!hit.lines.some(l => l.key === 'cleanRun'));
});
test('майстра пропонуємо битій машині, що стоїть; з автопілотом зайвих кнопок немає', () => {
  const w = createOffers(), st = { kmh: 0, limit: 90, cruise: 0, cut: false, offroad: false, lost: false, gas: false, damage: 0.2, auto: false }, run = s => { let r; for (let i = 0; i < 80; i++) r = [...w.step(0.1, { ...st, ...s })]; return r; };
  assert.deepEqual(run({}), ['fix']); assert.deepEqual(run({ kmh: 40 }), []); assert.deepEqual(run({ damage: 0.01 }), []); assert.deepEqual(run({ damage: 0, kmh: 80, auto: true, cut: true }), []);
});
test('повертає на дорогу носом за маршрутом і на свою смугу, звідки б не з’їхав', () => {
  const line = []; for (let z = 0; z >= -200; z -= 5) line.push(1.9, z);   // їдемо на північ, смуга 1,9 м праворуч від осі
  for (const heading of [0, 0.5, Math.PI / 2, Math.PI, -2]) { const p = backOnRoad(line, { x: -14, z: -60, heading }, null); assert.ok(Math.abs(p.heading) < 1e-9, 'носом за маршрутом'); assert.equal(p.x, 1.9); }
  const on = backOnRoad(line, { x: 2, z: -60, heading: 0 }, null); assert.ok(on && Math.abs(on.heading) < 1e-9, 'і тоді, коли вже стоїть на смузі');
  const road = { x: 0, z: -60, heading: 0 }, north = backOnRoad(null, { x: 9, z: -60, heading: 0.4 }, road), south = backOnRoad(null, { x: 9, z: -60, heading: 3 }, road);
  assert.ok(Math.abs(north.x - 1.9) < 1e-9 && north.heading === 0); assert.ok(Math.abs(south.x + 1.9) < 1e-9 && Math.abs(south.heading - Math.PI) < 1e-9, 'без маршруту – в той бік, куди дивиться');
  assert.equal(backOnRoad(null, { x: 0, z: 0, heading: 0 }, null), null);
});
test('підказка бачить перший поворот і його бік', () => {
  const turn = k => { const p = []; for (let z = 0; z >= -90; z -= 5) p.push(0, z); for (let x = 5; x <= 200; x += 5) p.push(k * x, -90); return p; };
  assert.equal(bendAhead(turn(1), 0, 0, 0), 'right'); assert.equal(bendAhead(turn(-1), 0, 0, 0), 'left'); assert.equal(bendAhead(turn(1), 0, 0, 0, 60), null, 'ще далеко');
  assert.equal(bendAhead(turn(1), 60, -90, -Math.PI / 2), null, 'уже повернув');
});
