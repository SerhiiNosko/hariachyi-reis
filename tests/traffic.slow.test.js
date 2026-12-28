// Повільні, яких приємно обігнати (трактор, комбайн, стара легкова), патрульна машина й обгін тягача, що повертає ліворуч
import test from 'node:test'; import assert from 'node:assert/strict';
import { createTrafficSim, KINDS, LANE_C, PATROL, SLOW_ONES } from '../src/traffic/sim.js'; import { hour } from '../dev/audit/tractor.mjs'; import { net } from '../dev/audit/ride.mjs';
const ALL = { slow: Object.keys(SLOW_ONES), patrol: true }, H = 1 / 30;
const road = (o = {}) => ({ length: 1e5, controls: [], at: (s, p) => Object.assign(p, { x: 0, z: -s, y: 0, heading: 0, k: 0, limitKmh: 90 }), ...o });
const put = (c, s, o = {}) => Object.assign(c, { active: true, kind: 'car', k: KINDS.car, dir: 1, s, ps: s, lat: LANE_C, pl: LANE_C, f: 1, acc: 0, v: 0, body: null, limp: false, yaw: 0, py: 0, mode: 'lane', over: null, passT: 9, stuck: 0, wait: 0, queue: 0, dwell: 0, stop: -1, halts: 0, jam: 0 }, o);

test('повільні трапляються раз на 2–6 хв, різні, водночас один; за ним гравець не стоїть довше хвилини', () => {
  const R = [1, 2, 6].map(seed => hour(seed, 1500, false, ALL)), gaps = R.flatMap(r => r.gaps).sort((a, b) => a - b), mid = gaps[gaps.length >> 1], kinds = new Set(R.flatMap(r => r.kinds));
  assert.ok(mid >= 120 && mid <= 360, `медіана ${mid.toFixed(0)} с`); assert.ok(kinds.size >= 2, [...kinds].join(' ')); for (const r of R) assert.ok(r.worst < 60, `сід ${r.seed}: ${r.worst.toFixed(0)} с`);
});

test('патруль: найбільше один, не обганяє й не перевищує, нікого не зачіпає, стоїть лише в черзі', () => {
  const A = {}; let seen = 0; for (const seed of [1, 4]) {
    const sim = createTrafficSim(net, { count: 28, seed, tractors: 1, parked: 2, ...ALL }); let focus = 900; for (let t = 0; t < 900; t += H) {
      focus = (focus + 14 * H) % net.length; sim.update(H, focus, null); const P = sim.cars.filter(c => c.active && c.kind === 'police'), S = sim.cars.filter(c => c.active && SLOW_ONES[c.kind]); assert.ok(P.length <= 1 && S.length <= 1);
      for (const c of P) { seen += H; assert.ok(!c.body, 'патруль у аварії'); assert.ok(c.mode !== 'park', 'патруль стоїть на узбіччі'); assert.ok(c.mode !== 'pass' || c.v < 12, 'обганяє'); net.at(c.s, A); assert.ok(c.v * 3.6 < A.limitKmh + 5, `${(c.v * 3.6).toFixed(0)} км/год при знаку ${A.limitKmh}`); }
    } }
  assert.ok(seen > 60, `патруля майже не видно: ${seen.toFixed(0)} с`); const free = PATROL.v.map(f => 90 - f * 90); assert.ok(free[0] <= 10 && free[1] >= 5);
});

test('хто вертається після обгону в проміжок за повільним, гальмує спокійно', () => {
  const sim = createTrafficSim(road(), { count: 2, seed: 1, slow: ['tractor'] }), [a, b] = sim.cars; put(a, 1000, { v: 10, k: { ...KINDS.car, top: 10 } }); put(b, 960, { v: 24, lat: 0.9, pl: 0.9, mode: 'back' }); let low = 0, gap = 99;
  for (let t = 0; t < 15; t += H) { sim.update(H, 980, null); low = Math.min(low, b.acc); if (Math.abs(b.lat - a.lat) < 1.8) gap = Math.min(gap, a.s - b.s - 4.4); } assert.ok(low > -5.5, `${low.toFixed(1)} м/с²`); assert.ok(gap > 1.5, `проміжок ${gap.toFixed(1)} м`);
});

const truck = (s, v, o = {}) => ({ on: true, s, lat: LANE_C, tail: LANE_C, dir: 1, v, front: 3, rear: 13, hw: 1.27, cross: false, gateS: null, ...o });
test('тягач під\'їжджає до воріт: хто обганяє, лишається за причепом; sim.abreast бачить того, хто вже поруч', () => {
  const sim = createTrafficSim(road({ controls: [{ s: 1100, half: 12, kind: 'site' }] }), { count: 1, seed: 1 }), c = sim.cars[0], pl = truck(1020, 9); put(c, 960, { v: 22, lat: -LANE_C, pl: -LANE_C, mode: 'pass', over: null });
  assert.ok(!sim.abreast(truck(1300, 9)) && sim.abreast(pl), 'ззаду швидко йде ліворуч'); let near = 99;
  for (let t = 0; t < 8 && pl.s < 1090; t += H) { pl.v = Math.max(4, pl.v - H); pl.s += pl.v * H; sim.update(H, pl.s, pl); if (c.lat < 0.5) near = Math.min(near, pl.s - pl.rear - c.s - 2.2); } assert.ok(near > -0.5, `ліворуч повз причіп на ${(-near).toFixed(1)} м`);
  put(c, pl.s - 6, { v: pl.v, lat: -LANE_C, pl: -LANE_C, mode: 'pass' }); assert.ok(sim.abreast(pl), 'поруч'); put(c, pl.s - 60, { v: 10 }); assert.ok(!sim.abreast(pl), 'у своїй смузі позаду – не заважає');
});

test('лоб у лоб у зустрічній смузі поруч із колоною: здає назад, поки не стане у свою смугу', () => {
  const sim = createTrafficSim(road(), { count: 5, seed: 1 }), [a, b, c, d, e] = sim.cars, stand = { k: { ...KINDS.car, top: 0.01 }, passT: 1e9 }; put(b, 1000, stand); put(d, 992, stand); put(e, 1008, stand); put(c, 1010, { ...stand, dir: -1, lat: -LANE_C, pl: -LANE_C }); put(a, 1001, { lat: -LANE_C, pl: -LANE_C, mode: 'abort' });
  let ok = 0; for (let t = 0; t < 40 && !ok; t += H) { b.stuck = d.stuck = c.stuck = e.stuck = 0; sim.update(H, 1000, null); if (a.mode === 'lane' && Math.abs(a.lat - LANE_C) < 0.3) ok = t; } assert.ok(ok, `лишилася в ${a.mode}, lat ${a.lat.toFixed(1)}, s ${a.s.toFixed(0)}`); assert.ok(a.s < d.s - 2 * a.k.hl, `не позаду останньої машини: ${(d.s - a.s).toFixed(1)} м`);
});

test('хто передумав обганяти поруч зі щільною колоною, вертається за кілька секунд: колона лишає проміжок без різкого гальмування', () => {
  const sim = createTrafficSim(road(), { count: 9, seed: 1 }), [a, ...col] = sim.cars, k = { ...KINDS.car, top: 10.3 }; col.forEach((c, i) => put(c, 1000 - i * 17, { v: 10.3, k, passT: 1e9 })); put(a, 975, { v: 8, lat: -LANE_C, pl: -LANE_C, mode: 'abort' });
  let back = 0, low = 0; for (let t = 0; t < 30 && !back; t += H) { sim.update(H, a.s, null); for (const c of col) { c.passT = 1e9; low = Math.min(low, c.acc); } if (Math.abs(a.lat - LANE_C) < 0.3) back = t; }
  assert.ok(back && back < 12, `повернувся за ${back.toFixed(1)} с, ${a.mode}`); assert.ok(low > -3, `колона гальмує ${low.toFixed(1)} м/с²`);
});

test('передумав обганяти й став бік у бік із трактором: трактор їде далі, а не чекає на нього, і обидва не стоять', () => {
  const sim = createTrafficSim(road(), { count: 5, seed: 1 }), [a, ...col] = sim.cars; col.forEach((c, i) => put(c, 1000 - i * 14, { v: 0, k: { ...KINDS.car, top: 9 }, passT: 1e9 })); put(a, 1003.9, { v: 0, lat: -LANE_C, pl: -LANE_C, mode: 'abort' });
  let back = 0; for (let t = 0; t < 25 && !back; t += H) { sim.update(H, a.s, null); for (const c of col) c.passT = 1e9; if (Math.abs(a.lat - LANE_C) < 0.3) back = t; }
  assert.ok(back, `не повернувся: ${a.mode}, lat ${a.lat.toFixed(1)}`); assert.ok(col[0].v > 3, `перший у колоні ${col[0].v.toFixed(1)} м/с`);
});
