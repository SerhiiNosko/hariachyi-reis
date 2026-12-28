// Життя на дорозі: автобуси на зупинках, повільний трактор, машина з аварійкою на узбіччі, густий потік
import test from 'node:test'; import assert from 'node:assert/strict';
import { createTrafficSim, createReferee, KINDS, TRACTOR, ASIDE, LANE_C } from '../src/traffic/sim.js'; import { loud, doppler, gustOf, createTrafficSound } from '../src/traffic/sound.js'; import { parkedCars, KEEP_OFF } from '../src/traffic/parked.js'; import { createCrowd } from '../src/traffic/crowd.js'; import { gait, reach } from '../src/traffic/people.js';
const L = 6000, R = L / 2 / Math.PI, stops = [{ s: 1150, side: 1 }, { s: 1250, side: -1 }];
const net = { length: L, stops, controls: [{ id: 'a', s: 3000, kind: 'light', half: 8 }],
  at(s, o) { s = ((s % L) + L) % L; const a = s / R; o.x = R * Math.cos(a); o.z = -R * Math.sin(a); o.y = 0; o.heading = a; o.k = 1 / R; o.village = s > 1000 && s < 1400; o.limitKmh = o.village ? 50 : 90; o.noPass = o.village || Math.abs(s - 3000) < 70; return o; } };
const clash = (sim, a, b) => Math.abs(sim.wrap(a.s - b.s)) < a.k.hl + b.k.hl - 0.05 && Math.abs(a.lat - b.lat) < a.k.hw + b.k.hw - 0.05;
/** Гравець їде попутно зі швидкістю v, але гальмує за тим, хто попереду в його смузі */
function ride(sim, sec, v, each) {
  const p = { on: true, s: 200, lat: LANE_C, dir: 1, v, front: 4, rear: 12.5, hw: 1.27, honk: false }; let hits = 0;
  for (let t = 0; t < sec; t += 1 / 30) {
    let gap = 1e9; for (const c of sim.cars) if (c.active && Math.abs(c.lat - p.lat) < c.k.hw + p.hw) { const d = sim.wrap(c.s - p.s); if (d > 0) gap = Math.min(gap, d - c.k.hl - p.front); }
    for (const l of sim.lights) { const d = sim.wrap(l.s - p.s) - l.half - p.front; if (d > 0 && l.state !== 'green') gap = Math.min(gap, d); }
    p.v = Math.max(0, Math.min(v, p.v + 1.2 / 30, Math.sqrt(Math.max(0, 2 * 3 * (gap - 4))))); p.s = (p.s + p.v / 30) % L; sim.update(1 / 30, p.s, p);
    for (const c of sim.cars) if (c.active) { const d = sim.wrap(c.s - p.s); if (d < c.k.hl + p.front - 0.05 && d > -c.k.hl - p.rear + 0.05 && Math.abs(c.lat - p.lat) < c.k.hw + p.hw) hits++; }
    each?.(t, p);
  }
  return hits;
}
test('густий потік з трактором, автобусами й машиною на узбіччі: ніхто нікого не зачіпає', () => {
  for (const seed of [1, 2, 3, 4]) {
    const sim = createTrafficSim(net, { count: 28, seed, tractors: 1, parked: 2 }); let bad = 0;
    const hits = ride(sim, 500, 21, () => { const c = sim.cars; for (let i = 0; i < c.length; i++) if (c[i].active) for (let j = i + 1; j < c.length; j++) if (c[j].active && clash(sim, c[i], c[j])) bad++; });
    assert.equal(bad, 0, `сід ${seed}: ${bad}`); assert.equal(hits, 0, `сід ${seed}, гравець: ${hits}`);
  }
});
test('дехто підрізає гравця: зрідка, без зіткнень і без штрафу гравцеві', () => {
  let cuts = 0, passes = 0, near = 1e9, fines = 0, close = 1e9;
  for (const seed of [1, 2, 3, 4, 5, 6]) {
    const sim = createTrafficSim(net, { count: 28, seed }), judge = createReferee(net, sim); let n = 0, last = -999, watch = 0; const seen = new Set();
    const hits = ride(sim, 600, 21, (t, p) => {
      for (const c of sim.cars) if (c.over === 'player' && c.mode === 'back' && !seen.has(c.id + '|' + Math.round(t / 20))) { seen.add(c.id + '|' + Math.round(t / 20)); passes++; }
      if (sim.cuts > n) { n = sim.cuts; close = Math.min(close, t - last); last = t; watch = 6; }
      if ((watch -= 1 / 30) > 0) { for (const c of sim.cars) if (c.active && c.dir === p.dir && Math.abs(c.lat - p.lat) < c.k.hw + p.hw) { const g = sim.wrap(c.s - p.s) - c.k.hl - p.front; if (g > 0) near = Math.min(near, g); } fines += judge(p, t).filter(k => k === 'tail' || k === 'danger').length; }
    });
    assert.equal(hits, 0, `сід ${seed}`); cuts += n;
  }
  if (process.env.SHOW) console.log({ cuts, passes, near, close, fines });
  assert.ok(cuts >= 4 && cuts <= 30, `випадків за годину ${cuts}`); assert.ok(near > 4.5, `найближче ${near.toFixed(1)} м`); assert.ok(close > 100, `пауза ${close.toFixed(0)} с`); assert.equal(fines, 0);
});
test('довга машина, ухиляючись, не виносить хвіст за осьову', () => {
  let worst = 9;
  for (const seed of [1, 2, 3, 4]) { const sim = createTrafficSim(net, { count: 28, seed }); ride(sim, 500, 21, () => { for (const c of sim.cars) if (c.active && c.k.hl > 5 && c.mode === 'lane' && c.v > 1) worst = Math.min(worst, Math.abs(c.lat) - c.k.hw - c.k.hl * Math.abs(c.lat - c.pl) * 30 / c.v); }); }
  assert.ok(worst > -0.45, `хвіст за віссю на ${(-worst).toFixed(2)} м`);
});
test('автобус з’їжджає на зупинку зі свого боку, стоїть і повертається в смугу', () => {
  let served = 0, back = 0;
  for (const seed of [1, 2, 3]) {
    const sim = createTrafficSim(net, { count: 28, seed }), was = new Map();
    for (let t = 0; t < 600; t += 1 / 30) { sim.update(1 / 30, 1200, null); for (const c of sim.cars) { if (!c.active) { was.delete(c.id); continue; } if (c.mode === 'halt' && c.v < 0.05) { if (!was.has(c.id)) { served++; const z = stops.find(z => z.side === c.dir); assert.equal(c.kind, 'bus'); assert.ok(Math.abs(sim.wrap(c.s - z.s)) < 3, `від зупинки ${sim.wrap(c.s - z.s)}`); assert.ok(Math.abs(c.lat - ASIDE * c.dir) < 0.6, `lat ${c.lat}`); } was.set(c.id, 1); } else if (c.mode === 'lane' && was.has(c.id) && Math.abs(c.lat - LANE_C * c.dir) < 0.3) { back++; was.delete(c.id); } } }
  }
  assert.ok(served >= 5, `зупинок ${served}`); assert.ok(back >= served - 3, `повернулося ${back} із ${served}`);
});
test('трактор повільний, але довго колону не тримає: стає на узбіччя й пропускає', () => {
  let seen = 0, let_ = 0, worst = 0;
  for (const seed of [1, 2, 3, 4, 5]) {
    const sim = createTrafficSim(net, { count: 20, seed, tractors: 1 }), c = sim.cars[0]; let stuck = 0;
    ride(sim, 600, 21, (t, p) => { if (!c.active) { stuck = 0; return; } seen++; assert.ok(c.v <= TRACTOR.top + 0.2); const d = sim.wrap(c.s - p.s); if (d > 0 && d < 60 && c.mode === 'lane') stuck += 1 / 30; if (c.mode === 'halt' && c.v < 0.1 && d < -30) let_++; worst = Math.max(worst, stuck); });
  }
  assert.ok(seen > 0 && let_ > 0, 'трактор пропустив гравця'); assert.ok(worst < 75, `за трактором ${worst.toFixed(0)} с`);
});
test('машина з аварійкою стоїть на узбіччі за містом і не займає смуги', () => {
  let n = 0; for (const seed of [1, 2, 3]) { const sim = createTrafficSim(net, { count: 14, seed, parked: 1 }), c = sim.cars[0], P = {}; ride(sim, 400, 21, () => { if (!c.active) return; n++; net.at(c.s, P); assert.equal(c.v, 0); assert.equal(c.blink, 2); assert.ok(!P.village && !P.noPass); assert.ok(Math.abs(c.lat) - c.k.hw > LANE_C + KINDS.truck.hw + 0.5); }); }
  assert.ok(n > 1000, `кадрів ${n}`);
});
test('звук і порив: ближче – гучніше, назустріч – вищий тон, легковик не хитає', () => {
  assert.ok(loud(4, 25) > 4 * loud(20, 25) && loud(90, 25) === 0 && loud(4, 0) === 0); assert.ok(doppler(40) > 1 && doppler(-40) < 1 && doppler(0) === 1);
  assert.ok(gustOf('truck', 0, 1, 45) > 0.7); assert.equal(gustOf('car', 0, 1, 45), 0); assert.equal(gustOf('truck', 20, 1, 45), 0); assert.equal(gustOf('truck', 0, 1, 5), 0, 'попутна фура не хитає'); createTrafficSound(null).update(0.1, []);
});
test('припарковані машини: лише в містах, не біля перехресть і зупинок, одна одної не торкаються, смуга вільна', () => {
  const town = { ...net, towns: [{ s: 1200, half: 200, village: false }, { s: 3000, half: 200, village: false }] }, list = parkedCars(town, { share: 0.8 }), wrap = d => { d = ((d % L) + L) % L; return d > L / 2 ? d - L : d; };
  assert.ok(list.length > 20, `машин ${list.length}`); assert.deepEqual(parkedCars(net), [], 'без переліку міст – жодної');
  for (const c of list) { assert.ok(town.towns.some(z => Math.abs(wrap(c.s - z.s)) < z.half)); assert.ok(town.controls.every(z => Math.abs(wrap(c.s - z.s)) >= z.half + KEEP_OFF) && stops.every(z => Math.abs(wrap(c.s - z.s)) >= KEEP_OFF)); assert.ok(Math.abs(c.lat) - c.k.hw - LANE_C - KINDS.truck.hw > 0.7); assert.ok(c.id >= 1000); }
  for (let i = 0; i < list.length; i++) for (let j = i + 1; j < list.length; j++) if (list[i].dir === list[j].dir) assert.ok(Math.abs(wrap(list[i].s - list[j].s)) > list[i].k.hl + list[j].k.hl);
});
test('люди: ходять лише тротуарами, на перехрестя не виходять, пасажири сідають в автобус', () => {
  const town = { ...net, towns: [{ s: 1200, half: 200, village: false }, { s: 3000, half: 200, village: false }] }, crowd = createCrowd(town), sim = createTrafficSim(town, { count: 28, seed: 2 }), wrap = d => { d = ((d % L) + L) % L; return d > L / 2 ? d - L : d; }; let sat = 0;
  assert.ok(crowd.list.filter(p => p.stop === null).length > 12 && crowd.list.filter(p => p.stop !== null).length >= 4);
  for (let t = 0; t < 400; t += 1 / 30) { const f = t < 300 ? 1200 : 3000; sim.update(1 / 30, f, null); crowd.update(1 / 30, f, sim.cars, null); for (const p of crowd.list) { assert.ok(p.lat > 6.3 && p.lat < 9, `lat ${p.lat}`); if (p.hidden) sat++; if (p.stop === null) assert.ok(Math.abs(wrap(p.s - 3000)) > 8 + 12, 'на перехресті'); } }
  assert.ok(sat > 0, 'хтось сів в автобус'); const p = crowd.list.find(q => q.stop === null && Math.abs(wrap(q.s - 3000)) < 200); crowd.update(1, 3000, [], { on: true, lat: 5 * p.side, s: p.s }); assert.ok(p.away > 3, 'відступає, якщо вантажівка на тротуарі');
});
test('хода: одна нога завжди на землі, коліно назад не гнеться', () => {
  for (let t = 0; t < 6.3; t += 0.1) { const a = gait(t, 1), b = gait(t + Math.PI, 1), up = Math.max(reach(a), reach(b)); assert.ok(up > 0.8 && up <= 0.9001, `кульша ${up}`); assert.ok(a[1] >= 0 && b[1] >= 0); }
});
