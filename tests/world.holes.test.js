// Ями на трасі та дані для навігатора: network.holes, network.landAt, network.sides.
import test from 'node:test'; import assert from 'node:assert/strict';
import { createLayout } from '../src/world/layout.js';
import { KEEP, gapFor, holeGroups } from '../src/world/holes.js';
import { ASPHALT, LANE, YARD } from '../src/world/roads.js';
const { roads: R, map } = createLayout('east'), N = R.network, H = N.holes, away = (s, list) => Math.min(...list.map(t => Math.abs(R.wrapD(s, t.s)) - (t.half ?? 0)));

test('ями: 30–60 на кільце, за зростанням s, розміри за контрактом, масив сталий', () => {
  assert.ok(H.length >= 30 && H.length <= 60, `${H.length}`); H.forEach((h, i) => { assert.ok(!i || h.s > H[i - 1].s); assert.ok(h.s >= 0 && h.s < R.L); assert.ok(h.r >= 0.25 && h.r <= 0.6 && h.depth >= 0.03 && h.depth <= 0.08); assert.ok(Math.abs(h.lat) - h.r > 0 && Math.abs(h.lat) + h.r < ASPHALT); });
  assert.deepEqual(createLayout('east').roads.network.holes, H); assert.ok(H.some(h => h.lat > 0) && H.some(h => h.lat < 0));
});
test('ями: поза містами й мостами, не ближче 60 м до світлофорів, переходів, зупинок і примикань', () => {
  for (const h of H) { assert.ok(away(h.s, N.bridges) > 20); assert.ok(away(h.s, R.zones) > 0, `s ${h.s} у зоні обмеження`); for (const list of [R.controls, R.branches, N.stops]) assert.ok(away(h.s, list) >= KEEP, `s ${h.s}`); }
});
// найдовша перерва – Харків: у містах ям немає
test('ями: групами по 1–3, кожну групу можна проїхати у своїй смузі, не зачепивши жодної', () => {
  const G = holeGroups(H); for (const dir of [1, -1]) { const q = G.filter(g => g.dir === dir); assert.ok(q.length >= 8, `груп у бік ${dir}: ${q.length}`); q.forEach((g, i) => { const d = i ? g.s0 - q[i - 1].s0 : g.s0 + R.L - q.at(-1).s0; assert.ok(d > 300 && d < 8000, `між групами ${d.toFixed(0)} м`); }); } assert.equal(G.reduce((n, g) => n + g.holes.length, 0), H.length);
  for (const g of G) {
    assert.ok(g.holes.length <= 3); const c = gapFor(g.holes); assert.ok(c !== null, `s ${g.s0}`); assert.ok(c - 1.25 > 0 && c + 1.25 < LANE);
    for (const h of g.holes) for (const [a, b] of [[c - 1.25, c - 0.6], [c + 0.6, c + 1.25]]) assert.ok(Math.abs(h.lat) + h.r < a || Math.abs(h.lat) - h.r > b);      // шини не торкаються країв ями
  }
  // а посередині смуги колесо в яму потрапляє – інакше вони були б лише малюнком
  for (const g of G) assert.ok(g.holes.some(h => [[0.625, 1.275], [2.475, 3.125]].some(([a, b]) => Math.abs(h.lat) + h.r > a && Math.abs(h.lat) - h.r < b)), `s ${g.s0}`);
  assert.equal(gapFor([{ lat: 0.9, r: 0.5 }, { lat: 2.8, r: 0.5 }]), null);
});
test('landAt: вода, ліс, забудова, поле', () => {
  const p = R.at(map.pines ? R.nearestRing(...map.pines[0].near).s : 0, 40, {}), t = R.sites[0].world(-20, 126), b = N.bridges.map(q => R.at(q.s, 10, {})); assert.equal(N.landAt(p.x, p.z), 1); assert.equal(N.landAt(t.x, t.z), 3); for (const q of b) assert.equal(N.landAt(q.x, q.z), 2);
  const c = [0, 0, 0, 0]; for (let z = -3800; z < 3800; z += 60) for (let x = -3800; x < 3800; x += 60) c[N.landAt(x, z)]++; assert.ok(c[0] > c[1] && c[1] > 0 && c[2] > 0 && c[3] > 0);
});
test('sides: вісь кожної гілки від кільця до кінця, у дворів – ще й майданчик', () => {
  assert.equal(N.sides.length, R.branches.length + R.sites.length); const bent = R.branches.filter(f => f.end?.tail).length; assert.equal(N.sides.filter(q => q.points.length === 10).length, bent); assert.equal(N.sides.filter(q => q.points.length === 4).length, N.sides.length - bent);      // плече з майданчиком веде вісь і далі, за поворот
  for (const { points, w } of N.sides) { assert.ok(points.every(Number.isFinite) && w > 0); }
  for (const f of R.branches) assert.ok(N.sides.some(q => Math.hypot(q.points[0] - f.o.x, q.points[1] - f.o.z) < 0.01 && Math.abs(Math.hypot(q.points[2] - q.points[0], q.points[3] - q.points[1]) - f.len) < 0.01));
  assert.equal(N.sides.filter(q => q.w === YARD.v1 - YARD.v0).length, R.sites.length);
});
test('знак 1.12 «Вибоїна» – по одному за 150–300 м перед кожною розбитою ділянкою, перед однією ямою – жодного, праворуч від водія й лицем до нього', async () => {
  const [{ buildRoadside }, { landUse }, { createColliders }, { Props }] = await Promise.all(['roadside', 'land', 'colliders', 'props'].map(f => import(`../src/world/${f}.js`))), { terrain } = createLayout('east'), found = [], nop = new Proxy({}, { get: () => () => nop });
  const face = new Proxy({}, { get: (_, id) => () => ({ a: 1, id }) }), ctx = { roads: R, terrain, land: landUse(R), colliders: createColliders(), props: new Props(), decals: nop, wires: nop, signs: { add: (r, x, y, z, h) => r.id === 'pothole' && found.push({ ...R.nearestRing(x, z), face: h }) }, atlas: { face }, lamps: [], pools: [], heads: [], smoke: [], fires: [] }; buildRoadside(ctx);
  const G = holeGroups(H).filter(g => g.holes.length > 1); assert.equal(found.length, G.length);
  for (const g of G) { const first = g.dir > 0 ? g.s0 : g.s1, f = found.find(q => { const d = R.wrapD(first, q.s) * g.dir; return d > 149 && d < 300 && Math.sign(q.lat) === g.dir; }); assert.ok(f, `s ${first}`); assert.equal(Math.sign(f.lat), g.dir); assert.ok(Math.cos(f.face - f.h) * g.dir > 0.95); }
});
