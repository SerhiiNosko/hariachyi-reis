// Ворота дворів: тягач визирає – потік їде повз і не б'є по гальмах; рушає – хто став, стоїть далі; довго чекає ліворуч – зустрічні пропускають; автобус рушає після нас.
import test from 'node:test'; import assert from 'node:assert/strict';
import { createTrafficSim, LANE_C } from '../src/traffic/sim.js'; import { drive } from '../dev/audit/ride.mjs';
const DT = 1 / 30, G = 1000, road = (stops = []) => ({ length: 1e5, stops, controls: [{ id: 'yard', kind: 'junction', s: G, half: 20 }], at: (s, o) => Object.assign(o, { x: 0, z: -s, y: 0, heading: 0, k: 0, limitKmh: 60 }), project: (x, z, o = {}) => Object.assign(o, { s: -z, lat: x }) });
const K = { hl: 2.2, hw: 0.9, a: 1.4, b: 2.4, T: 1.5, v: [1, 1] }, car = (sim, i, s, dir, v = 14, more = {}) => Object.assign(sim.cars[i], { active: true, kind: 'car', k: K, dir, s, ps: s, lat: LANE_C * dir, pl: LANE_C * dir, f: 1, v, acc: 0, mode: 'lane', over: null, passT: 99, stuck: 0, flash: 0, dwell: 0, stop: -1, free: '', body: null, limp: false, yaw: 0, py: 0, color: 0, ...more });
/** Лише ті машини, які поставив тест: нові не з'являються */
const empty = (n, r = road()) => { const sim = createTrafficSim(r, { count: n, seed: 1 }); for (const c of sim.cars) { c.active = false; c.role = 'none'; c.rest = 1e9; } return sim; };
const box = (x, z, heading, hl, speed = 0) => ({ x, z, heading, hw: 1.27, hl, speed });
/** Стан тягача впоперек дороги: lat центра, праворуч від осі, носом до дороги */
const yard = (lat, v = 0) => ({ on: Math.abs(lat) < 9, s: G, lat, tail: lat + 12, dir: 1, v: 0, front: 3, rear: 3, hw: 7, cross: true, gateS: Math.abs(v) < 0.6 && lat > 7 ? G : null, parts: [box(lat, -G, Math.PI / 2, 3.05, v), box(lat + 9, -G, Math.PI / 2, 6.8, v)] });

test('тягач стоїть у воротах і чекає: машина проїжджає повз, лише прибравши газ', () => {
  const sim = empty(1), c = car(sim, 0, G - 120, 1), pl = yard(8.6); let most = 0; for (let t = 0; t < 12; t += DT) { sim.update(DT, G, pl); most = Math.min(most, c.acc); } assert.ok(c.s > G + 20, `s ${c.s.toFixed(0)}`); assert.ok(most > -2, `гальмувала ${most.toFixed(1)} м/с²`);
});
test('тягач рушає з двору: машина, що стала й пропускає, назустріч не рушає', () => {
  const sim = empty(1), c = car(sim, 0, G - 27, 1, 0); let lat = 8.6, v = 0; for (let t = 0; t < 6; t += DT) { v = Math.min(3, v + 0.8 * DT); lat -= v * DT; sim.update(DT, G, yard(lat, v)); } assert.ok(c.s < G - 24, `під'їхала на ${(c.s - G + 27).toFixed(1)} м`);
});
test('автопоїзд довго чекає лівого повороту: зустрічні стають перед воротами, sim.lets це каже, а як він не повертає – їдуть далі', () => {
  const sim = empty(3), pl = { on: true, s: G - 16, lat: LANE_C, tail: LANE_C, dir: 1, v: 0, front: 3, rear: 13, hw: 1.27, cross: false, gateS: null }; let t = 0, given = null, most = 0; const spawn = i => car(sim, i, G + 150 + i * 30, -1);
  for (let i = 0; i < 3; i++) spawn(i); for (; t < 75; t += DT) { for (let i = 0; i < 3; i++) if (sim.cars[i].s < G - 60 && t < 40) sim.cars[i].s = sim.cars[i].ps = G + 190 + i * 30; sim.update(DT, G, pl); for (const c of sim.cars) most = Math.min(most, c.acc); if (sim.lets && sim.cars.some(c => c.v < 0.8)) given ??= t; if (given !== null && t - given < 1) for (const c of sim.cars) assert.ok(c.s > G + 10 || c.s < G - 5, `стоїть у воротах: ${c.s}`); }
  assert.ok(given > 17 && given < 45, `пропустили на ${given} с`); assert.ok(most > -4.5, `гальмували ${most.toFixed(1)}`); assert.ok(sim.cars.every(c => c.v > 3), 'потік так і стоїть');
});
test('на світлофорі чи за іншою машиною це не чекання: зустрічних не зупиняє', () => {
  const sim = empty(2), me = { on: true, s: G - 16, lat: LANE_C, tail: LANE_C, dir: 1, v: 0, front: 3, rear: 13, hw: 1.27, cross: false, gateS: null }, c = car(sim, 0, G + 140, -1); car(sim, 1, G - 16 + 3 + 2.2 + 2, 1, 0, { mode: 'park' }); for (let t = 0; t < 50; t += DT) { if (c.s < G - 60) c.s = c.ps = G + 140; sim.update(DT, G, me); assert.equal(sim.lets, false); }
});
test('автобус рушає із зупинки після автопоїзда, а не перед ним', () => {
  const r = road([{ s: 2000, side: 1 }]), sim = empty(1, r), bus = car(sim, 0, 2000, 1, 0, { kind: 'bus', k: { hl: 6, hw: 1.25, a: 0.8, b: 2, T: 1.8, v: [1, 1] }, mode: 'halt', at: 2000, stop: 0, dwell: 1, lat: 4.95, pl: 4.95 }), pl = { on: true, s: 1960, lat: LANE_C, tail: LANE_C, dir: 1, v: 9, front: 3, rear: 13, hw: 1.27, cross: false, gateS: null };
  let left = null; for (let t = 0; t < 14; t += DT) { pl.s += pl.v * DT; sim.update(DT, pl.s, pl); if (left === null && bus.mode === 'join') left = pl.s - bus.s; } assert.ok(left === null || left > 13, `рушив, коли ми були на ${left}`); assert.ok(left !== null, 'так і не рушив');
});
test('справжні виїзди з дворів: жодна легкова поруч не гальмує до упору, причіп нікого не чіпає', () => {
  for (const [a, b, seed] of [['dnipro_metal', 'poltava_agro', 1], ['poltava_agro', 'kharkiv_forge', 3], ['poltava_profile', 'dnipro_metal', 4]]) { let most = 0, who = ''; const r = drive(a, b, seed, { limit: 100, each: ({ t, pl, tr }) => { if (pl.s === undefined || (Math.abs(pl.lat) < 2.5 && !pl.cross)) return; for (const c of tr.cars) if (c.active && !c.body && c.v > 2 && c.kind !== 'bus' && !c.role && Math.abs(tr.wrap(c.s - pl.s)) < 90 && c.acc < most) { most = c.acc; who = `${c.kind} ${c.mode} на ${t.toFixed(0)} с, ${(tr.wrap(pl.s - c.s) * c.dir).toFixed(0)} м`; } } }); assert.equal(r.hits.length, 0, `${a} → ${b}: ${JSON.stringify(r.hits)}`); assert.ok(most > -5.6, `${a} → ${b}: ${most.toFixed(1)} м/с², ${who}`); }
});
test('череда на дорозі: потік стає за кілька метрів, ніхто її не об\'їжджає, а потім їде далі', () => {
  const sim = empty(4), herd = { on: true, s: G + 600, half: 7, stop: 7 }; sim.herd = herd; [0, 1, 2].forEach(i => car(sim, i, G + 400 - i * 25, 1, 14, { passT: 0 })); car(sim, 3, G + 800, -1); let most = 0;
  for (let t = 0; t < 60; t += DT) { sim.update(DT, G + 600, null); for (const c of sim.cars) { most = Math.min(most, c.acc); assert.ok(Math.abs(c.s - herd.s) - c.k.hl > herd.half + 2, `${c.id} за ${(Math.abs(c.s - herd.s) - c.k.hl).toFixed(1)} м`); assert.ok(Math.abs(c.lat - LANE_C * c.dir) < 0.6, 'об\'їжджає череду'); } }
  assert.ok(sim.cars.every(c => c.v < 0.3), 'хтось не став'); assert.ok(most > -4.5, `гальмували ${most.toFixed(1)}`); herd.on = false; for (let t = 0; t < 25; t += DT) sim.update(DT, G + 600, null); assert.ok(sim.cars.every(c => c.v > 6), 'потік не рушив');
});
test('впритул до автопоїзда, що стоїть, машина за кілька секунд здає назад', () => {
  const sim = empty(1), c = car(sim, 0, G + 300, 1, 0), pl = { on: true, s: G + 300 + 2.2 + 13.2, lat: LANE_C, tail: LANE_C, dir: 1, v: 0, front: 3, rear: 13, hw: 1.27, cross: false, gateS: null }; for (let t = 0; t < 9; t += DT) sim.update(DT, pl.s, pl); const gap = pl.s - 13 - c.s - 2.2; assert.ok(gap > 1.5 && gap < 4, `проміжок ${gap.toFixed(2)}`);
});
test('розворот (sim.hold): обидва напрямки стають спокійно, хто не встигає – проїжджає, потім усі рушають', () => {
  const sim = empty(7), S = G + 600, h = { on: true, s: S, half: 27, stop: 3 }; [0, 1, 2].forEach(i => car(sim, i, S - 150 - i * 25, 1, 14, { passT: 0 })); [3, 4].forEach(i => car(sim, i, S + 160 + (i - 3) * 25, -1, 14)); car(sim, 5, S - 45, 1, 14); car(sim, 6, S + 20, -1, 14); sim.hold = h; let most = 0;
  for (let t = 0; t < 40; t += DT) { sim.update(DT, S, null); for (const c of sim.cars) { most = Math.min(most, c.acc); if (c.id < 5) { assert.ok(Math.abs(c.s - S) - c.k.hl > h.half, `${c.id} заїхав на відрізок`); assert.ok(Math.abs(c.lat - LANE_C * c.dir) < 0.6, 'об\'їжджає'); } } }
  assert.ok(most > -3.2, `гальмували ${most.toFixed(1)}`); assert.ok(sim.cars.filter(c => c.id < 5).every(c => c.v < 0.3), 'хтось не став'); assert.ok(sim.cars.filter(c => c.id > 4).every(c => (c.s - S) * c.dir > 60), 'хто не встигав, мав проїхати');
  sim.hold = null; for (let t = 0; t < 25; t += DT) sim.update(DT, S, null); assert.ok(sim.cars.every(c => c.v > 6), 'потік не рушив');
});
test('розворот: хто вирішив стати, не передумує; хто вже обганяв, повертається в чергу', () => {
  for (const v of [18, 22, 25]) { const sim = empty(1), S = G + 700, c = car(sim, 0, S - 195, 1, v), h = { on: true, s: S, half: 27, stop: 3 }; sim.hold = h; let up = 0, most = 0, low = 99; for (let t = 0; t < 40; t += DT) { sim.update(DT, S, null); low = Math.min(low, c.v); up = Math.max(up, c.v - low); most = Math.min(most, c.acc); } assert.ok(c.v < 0.3 && S - c.s - c.k.hl > h.half, `${v} м/с: не став`); assert.ok(up < 0.6, `${v} м/с: знову розігнався на ${up.toFixed(1)}`); assert.ok(most > -3.2, `${v} м/с: гальмував ${most.toFixed(1)}`); }
  const sim = empty(4), S = G + 700, q = [0, 1, 2].map(i => car(sim, i, S - 130 - i * 14, 1, 9)), p = car(sim, 3, S - 185, 1, 15, { lat: -LANE_C, pl: -LANE_C, mode: 'pass', over: q[2] }); sim.hold = { on: true, s: S, half: 27, stop: 3 };
  for (let t = 0; t < 45; t += DT) { sim.update(DT, S, null); assert.ok(S - p.s - p.k.hl > 27, 'той, хто обганяв, заїхав на відрізок'); } assert.ok(p.v < 0.5, 'не став'); assert.ok(Math.abs(p.lat - LANE_C) < 0.6, `стоїть на зустрічній: lat ${p.lat.toFixed(1)}`);
});
