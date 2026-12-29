// Перехрестя й кола в потоці (src/traffic/nodes.js) на справжніх дорогах. Поки network.junctions немає, перевіряти нічого.
import test from 'node:test'; import assert from 'node:assert/strict';
import { net } from '../dev/audit/ride.mjs'; import { createTrafficSim, KINDS, SLOW_ONES, LANE_C } from '../src/traffic/sim.js'; import { obbHit } from '../src/truck/collide.js';
const J = net.junctions ?? [], skip = !J.length && 'у цьому світі немає перехресть', box = (c, o) => { const k = c.body ?? c.k; return Object.assign(o, { x: c.x, z: c.z, heading: c.heading, hw: k.hw, hl: k.hl }); };
const free = sim => { for (const c of sim.cars) if (c.mode !== 'cross') { c.active = false; c.rest = 1e9; } };
test('на кожному вузлі машини розминаються без дотиків і їдуть з бічних плечей', { skip }, () => {
  for (const j of J) for (const snow of [false, true]) {
    const sim = createTrafficSim(net, { count: 28, seed: 3 }), A = {}, B = {}, H = {}, side = new Set(); sim.snow = snow; let worst = 0, who = '';
    for (let i = 0; i < 90 * 30; i++) { sim.update(1 / 30, j.s, null); if (i % 6) continue; const a = sim.cars.filter(c => c.active && (c.x - j.x) ** 2 + (c.z - j.z) ** 2 < 200 ** 2); for (const c of a) if (c.id >= 28) side.add(c.id); for (let p = 0; p < a.length; p++) for (let q = p + 1; q < a.length; q++) if ((a[p].x - a[q].x) ** 2 + (a[p].z - a[q].z) ** 2 < 200 && obbHit(box(a[p], A), box(a[q], B), H) && H.depth > worst) { worst = H.depth; who = `${a[p].kind} ${a[p].mode} і ${a[q].kind} ${a[q].mode}, ${(i / 30).toFixed(0)} с`; } }
    assert.equal(worst, 0, `${j.id} ${snow ? 'сніг' : 'сухо'}: ${who}`); assert.ok(side.size >= 3, `${j.id}: з бічних плечей ${side.size}`);
  }
});
const near = (d, extra) => {   // автопоїзд за d метрів до центра кола, смугою
  const j = J.find(q => q.kind === 'round'), sim = createTrafficSim(net, { count: 28, seed: 5, tractors: 1 }); sim.update(1 / 30, j.s, null); free(sim); const s = j.s - d, at = q => { const o = net.at(s + q, {}); return { x: o.x + Math.cos(o.heading) * LANE_C, z: o.z - Math.sin(o.heading) * LANE_C, heading: o.heading }; };
  const pl = { on: true, s, lat: LANE_C, tail: LANE_C, dir: 1, v: 0, front: 3, rear: 13, hw: 1.27, cross: false, gateS: null, parts: [{ ...at(0), hw: 1.27, hl: 3 }, { ...at(-7), hw: 1.27, hl: 6.2 }] }, c = sim.cars.find(c => c.role === 'tractor'); Object.assign(c, { active: true, dir: 1, v: 0, ps: s + extra.d, s: s + extra.d, pl: extra.lat, lat: extra.lat, dwell: 9, at: s + extra.d, over: null, body: null, stuck: 0, queue: 0, rest: 0, ...extra.o }); sim.update(1 / 30, s, pl); return sim.gate();
};
test('трактор, що став на узбіччя пропустити гравця, не попереду нього: інакше обидва чекали б вічно', { skip }, () => { for (const far of [200, 170]) for (const [kind, lat] of [['tractor', 4.95], ['combine', 5.2]]) for (const d of [2, 14]) { const g = near(far, { d, lat, o: { kind, k: SLOW_ONES[kind], mode: 'halt' } }); assert.ok(g, 'коло поруч'); assert.ok(!g.leader || g.leader.gap > 30, `${kind} за ${d} м, ${JSON.stringify(g)}`); } });
test('хто стоїть у смузі гравця перед колом – попереду', { skip }, () => { const g = near(170, { d: 14, lat: 0.6, o: { kind: 'car', k: KINDS.car, mode: 'abort' } }); assert.ok(g?.leader && g.leader.gap > 5 && g.leader.gap < 12, JSON.stringify(g)); });
