// Червоне світло: порушення – лише коли передній бампер перетнув намальовану стоп-лінію більш ніж на 1 м і вантажівка їхала на червоне. Усі світлофори всіх карт, кожен під'їзд, і бічні плечі.
import test from 'node:test'; import assert from 'node:assert/strict';
import { REGIONS, createLayout } from '../src/world/layout.js'; import { createTrafficSim, createReferee, LANE_C } from '../src/traffic/sim.js';
const HL = 3.1, maps = Object.keys(REGIONS).map(id => [id, createLayout(id).roads]).filter(([, r]) => r.network.controls.some(c => c.kind === 'light'));
/** Їде носом від −8 м до end м відносно лінії (додатне – за нею), 5 м/с; put(gap) – стан гравця, коли до лінії gap м; red(gap) – чи червоне */
function pass(net, put, end, red = () => true) {
  const sim = createTrafficSim(net, { count: 1, seed: 1 }), judge = createReferee(net, sim); for (const c of sim.cars) c.active = false; const out = []; let t = 0;
  for (let gap = 8; gap >= -end - 1e-9; gap -= 0.1, t += 0.02) { for (const l of sim.lights) { const st = red(gap) ? 'red' : 'green'; l.stateFor = () => st; l.redAt = -9; } const [p, b] = put(gap); out.push(...judge(p, t, b)); } return out.filter(k => k === 'red');
}
for (const [id, roads] of maps) test(`${id}: став до лінії чи ледь за нею – не порушив, проїхав – порушив; кожен світлофор, обидва напрямки`, () => {
  const net = roads.network, L = net.length; let n = 0;
  for (const c of net.controls.filter(c => c.kind === 'light')) for (const dir of [1, -1]) {
    const arm = net.junctions?.find(j => j.id === c.id)?.arms.find(a => a.ring === (dir > 0 ? 'in' : 'out')), at = arm?.at(arm.stop), line = arm ? arm.line ?? net.project(at.x, at.z).s : c.s - dir * c.half; assert.ok(Number.isFinite(line), `${c.id}: де лінія`);   // те саме число, за яким її малюють (roadside.js, junctions.js)
    const put = gap => { const s = (((line - dir * (gap + HL)) % L) + L) % L; return [{ on: true, cross: false, s, lat: LANE_C * dir, tail: LANE_C * dir, dir, v: 5, front: HL, rear: 13, hw: 1.27 }, null]; }, who = `${c.id}, напрямок ${dir}`;
    assert.deepEqual(pass(net, put, -0.3), [], `${who}: за 0,3 м до лінії`); assert.deepEqual(pass(net, put, 0.9), [], `${who}: на 0,9 м за лінією`); assert.deepEqual(pass(net, put, 4), ['red'], `${who}: проїхав`);
    assert.deepEqual(pass(net, put, 4, gap => gap < -0.2), [], `${who}: перетнув на зелене`); assert.deepEqual(pass(net, put, 4, gap => gap > -0.5), [], `${who}: став за лінією, рушив на зелене`); n++;
  }
  assert.ok(n >= 2);
});
const J = maps.flatMap(([id, r]) => (r.network.junctions ?? []).filter(j => j.light).map(j => [id, r.network, j]));
test('бічні плечі: на своє червоне – порушення, на зелене – ні', { skip: !J.length && 'у цьому світі немає перехресть' }, () => {
  for (const [id, net, j] of J) for (const a of j.arms.filter(a => !a.ring)) for (const [green, end, want] of [[false, -0.3, 0], [false, 0.9, 0], [false, 4, 1], [true, 4, 0]]) {
    const real = createTrafficSim(net, { count: 1, seed: 1 }), l = real.lights.find(q => q.id === j.light); let t = 0; const sim = Object.create(real, { time: { get: () => t }, lights: { value: [{ ...l, stateFor: () => (green ? 'green' : 'red') }] } }), judge = createReferee(net, sim); let got = 0;
    for (let gap = 8; gap >= -end - 1e-9; gap -= 0.1, t += 0.02) { const d = a.stop + gap + HL, b = { x: j.x - Math.sin(a.a) * d, z: j.z - Math.cos(a.a) * d, heading: a.a + Math.PI, hl: HL, speed: 5 }; got += judge({ on: false }, t, b).filter(k => k === 'red').length; }
    assert.equal(got, want, `${id} ${j.id}:${a.id}, ${green ? 'зелене' : 'червоне'}, ніс за лінією на ${end} м`);
  }
});
