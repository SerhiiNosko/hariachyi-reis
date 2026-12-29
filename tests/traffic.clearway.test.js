// Автопілот стоїть за нерухомим авто (src/traffic/clearway.js): що буває, коли воно раптом зникає
import test from 'node:test'; import assert from 'node:assert/strict'; import { createClearway } from '../src/traffic/clearway.js';
test('довго стояв за нерухомим авто, і воно зникло за один кадр: без помилок, і можна їхати далі', () => {
  const car = { id: 7, body: {}, mode: 'wreck', active: true, s: 110, lat: 1.9, k: { hw: 0.9, hl: 2.2 }, stuck: 0 }; let ob = { gap: 6, v: 0, lo: 1, who: car };
  const sim = { cars: [], loose: [], wrap: d => d, before: () => ob, behind: () => 0.5, laneFree: () => false, sideBusy: () => true }, net = { length: 1e4, at: (s, o) => Object.assign(o, { x: 0, z: -s, heading: 0 }) };
  const way = createClearway(net, sim), pl = { on: true, cross: false, s: 100, lat: 1.9, dir: 1, front: 3, rear: 14, hw: 1.27 }, step = () => { const see = { limitKmh: 70, leader: null, stop: null }; way(1 / 30, see, pl, { side: 0, stop: null }, 0, false); return see; };
  for (let i = 0; i < 30 * 40; i++) step(); assert.ok(way.state.stuck > 30, `стояв ${way.state.stuck.toFixed(0)} с`);
  ob = null; let see; for (let i = 0; i < 30 * 30; i++) see = step(); assert.equal(way.state.stuck, 0); assert.equal(see.stop, null); assert.equal(way.on, false);
});
