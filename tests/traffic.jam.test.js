// Автопілот не застрягає: міст через Самару, відбійник, трактор попереду й подія з вантажем; машина впритул; дотик не зупиняє рух.
// Повний прогін: node dev/audit/jam.mjs bridge 4 · wall 3 · legs 6 · legs 3 snow
import test from 'node:test'; import assert from 'node:assert/strict';
import { bridge, net, put, ride, wall } from '../dev/audit/jam.mjs'; import { ASIDE, createTrafficSim, LANE_C } from '../src/traffic/sim.js'; import { createCrash } from '../src/traffic/crash.js'; import { roads, colliders } from '../dev/audit/solids.mjs'; import { obbHit } from '../src/truck/collide.js';
const clean = (r, msg) => { assert.equal(r.touch.length, 0, msg); assert.equal(r.damage, 0, msg); assert.deepEqual(r.fines, [], msg); };

test('Самара: трактор попереду, ремінь послабився біля кінця мосту – ніхто нікого не торкається й ніхто не стоїть', () => {
  for (const [s0, seed, gap] of [[60, 1, 10], [80, 1, 10], [100, 2, 10], [160, 1, 22], [180, 2, 22]]) { const r = bridge(s0, seed, gap), msg = `подія за ${s0} м від середини мосту, сід ${seed}: ${JSON.stringify(r)}`; clean(r, msg); assert.equal(r.events, '1/1', msg); assert.ok(r.worst < 5, msg); assert.ok(r.min < 4, msg); }
});
test('перешкода впритул: за 5 с автопілот від\'їжджає назад і об\'їжджає', () => {
  for (const [gap, lat, kind] of [[0.3, 4.1, 'tractor'], [1.5, 1.9, 'truck'], [4, 3, 'car'], [20, 1.9, 'tractor']]) { const r = wall(gap, lat, 0, 2, { kind }), msg = `${kind} за ${gap} м, lat ${lat}: ${JSON.stringify(r)}`; clean(r, msg); assert.ok(r.worst < 40 && r.min < 3, msg); if (gap < 2) assert.ok(r.reversed > 2, msg); }
});
test('увесь рейс із трактором попереду й подією дорогою: доїжджає без дотиків', () => {
  for (const [a, b, s0, snow] of [['dnipro_metal', 'kharkiv_forge', 0.08, false], ['poltava_agro', 'dnipro_metal', 0.85, true]]) { const r = ride(a, b, 3, { tractor: 40, events: [s0 * net.length], snow }), msg = `${a} → ${b}: ${JSON.stringify(r)}`; clean(r, msg); assert.ok(r.done && r.worst < 15, msg); }
});
test('трактор пропускає колону лише там, де вміщається поза смугою і не торкається відбійника', () => {
  const S = {}, H = {}, P = {}, out = []; let stops = 0; for (const seed of [1, 2]) for (let s0 = 700; s0 < net.length; s0 += 1900) {
    const sim = createTrafficSim(net, { count: 1, seed, tractors: 1, solids: colliders.near }), c = sim.cars[0], pl = { on: true, s: s0, lat: LANE_C, tail: LANE_C, dir: 1, v: 9, front: 3, rear: 13, hw: 1.27, cross: false, gateS: null }; put(sim, c, s0 + 25, 1);
    for (let t = 0; t < 90; t += 1 / 30) { const d = sim.wrap(c.s - pl.s); if (d > 18) pl.s += 9 / 30; sim.update(1 / 30, pl.s, pl); if (!c.active) break; if (c.mode !== 'halt' || c.v > 0.05) continue; stops++; assert.ok(Math.abs(c.lat) > ASIDE - 0.2, `s ${c.s.toFixed(0)}: став на lat ${c.lat.toFixed(2)}`); assert.equal(roads.bridgeAt(c.s) ?? null, null);
      Object.assign(S, { x: c.x, z: c.z, heading: c.heading, hw: 1.25, hl: 5.2 }); const n = colliders.near(c.x, c.z, 7, out); for (let i = 0; i < n; i++) assert.ok(!obbHit(S, out[i], H), `s ${c.s.toFixed(0)}: торкається ${out[i].kind}`); break; }
  } assert.ok(stops >= 8, `зупинок ${stops}`);
});
test('гравець стає на узбіччя – трактор попереду туди не з\'їжджає', () => {
  const road = { length: 1e5, controls: [], at: (s, o) => Object.assign(o, { x: 0, z: -s, y: 0, heading: 0, k: 0, limitKmh: 90 }) }, sim = createTrafficSim(road, { count: 1, seed: 1, tractors: 1 }), c = sim.cars[0], pl = { on: true, s: 1000, lat: LANE_C, tail: LANE_C, dir: 1, v: 7, front: 3, rear: 13, hw: 1.27, cross: false, gateS: null, side: 0.1 }; put(sim, c, 1030, 1);
  for (let t = 0; t < 40; t += 1 / 30) { pl.s = c.s - 28; sim.update(1 / 30, pl.s, pl); assert.notEqual(c.mode, 'halt'); }
});
test('легкий дотик не зупиняє машину й не збиває її зі смуги', () => {
  const road = { length: 1e5, at: (s, o) => Object.assign(o, { x: 0, z: -s, y: 0, heading: 0, k: 0 }) }, c = { id: 1, kind: 'tractor', active: true, k: { hw: 1.25, hl: 5.2 }, x: 1.9, z: -100, s: 100, ps: 100, lat: 1.9, pl: 1.9, heading: 0, v: 7, dir: 1, y: 0, pitch: 0, mode: 'lane' }, crash = createCrash(road, { cars: [c] });
  crash.update(1 / 60, [{ x: 1.9, z: -100 + 5.2 + 3.05 - 0.02, heading: 0, hw: 1.27, hl: 3.05, vx: 0, vz: -7.6, w: 0, m: 29700, I: 5e5 }], 100, 1); assert.equal(crash.loose.length, 0); assert.ok(c.v >= 7 && c.s > 100 && !c.body);
});
