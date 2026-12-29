// Повороти на перехресті, кільце й «Розвернутися» на вигаданій дорозі (dev/turns/road.mjs) зі справжньою фізикою й автопілотом.
import test from 'node:test';
import assert from 'node:assert/strict';
import { road, noTraffic } from '../dev/turns/road.mjs';
import { ride, COURSE } from '../dev/turns/ride.mjs';
import { createTurnBack, crossClear } from '../src/core/turnback.js';
import { giveWay, armStop, scanOff, scan } from '../src/core/autopilot.js';

const both = (c, o = {}) => [1, -1].map(dir => ride(c, { dir, from: dir > 0 ? 20 : c.net.L - 20, to: dir > 0 ? c.net.L - 20 : 20, ...o }));

test('повороти R 31: плавно, не за осьову й не з асфальту, поворотник у свій бік', () => {
  for (const snow of [0, 1]) for (const r of both(COURSE(), { snow })) {
    assert.ok(r.done, 'доїхав'); assert.ok(r.still < 1, 'не ставав'); assert.ok(r.ay < 1.5, `бік ${r.ay.toFixed(2)}`); assert.ok(r.brake < 1.5, `гальмо ${r.brake.toFixed(2)}`);
    assert.ok(r.centre > 0, `осьова ${r.centre.toFixed(2)} на s ${r.centreS}`); assert.ok(r.edge > 0.3, `край ${r.edge.toFixed(2)} на s ${r.edgeS}`);
    assert.deepEqual(r.signal.map(q => q[1]), [-1, 0, 1, 0], 'ліворуч, вимкнено, праворуч, вимкнено; на вигинах мовчить');
  }
});
test('кільце: по низькій смузі, не по клумбі; праворуч блимає на в’їзді й на виїзді', () => {
  const c = () => road([[560, 0]], { ring: 260 });
  for (const snow of [0, 1]) for (const r of both(c(), { snow })) { assert.ok(r.done && r.still < 1); assert.ok(r.ay < 1.5, `бік ${r.ay.toFixed(2)}`); assert.ok(r.ringIn > 11.9 + 0.4, `до клумби ${r.ringIn.toFixed(2)}`); assert.deepEqual(r.signal.map(q => q[1]), [1, 0, 1, 0]); }
});
test('коло маршрутом гри (крок рівно 5 м): тягач не зрізає дугу', () => {
  const even = step => { const c = road([[560, 0]], { ring: 260 }), route = (...a) => { const p = c.route(...a).points, P = [p[0], p[1]]; let left = step; for (let i = 2; i < p.length; i += 2) { let x = p[i - 2], z = p[i - 1], d = Math.hypot(p[i] - x, p[i + 1] - z); while (d >= left) { const t = left / d; x += (p[i] - x) * t; z += (p[i + 1] - z) * t; d -= left; left = step; P.push(x, z); } left -= d; } return { points: P }; }; return { ...c, route }; };
  for (const dir of [1, -1]) {
    const off = step => { const c = even(step), from = dir > 0 ? 20 : c.net.L - 20, to = dir > 0 ? c.net.L - 20 : 20, fine = even(0.5).route(from, to, dir).points; let far = 0; const r = ride(c, { dir, from, to, each: ({ b }) => { let m = 1e9; for (let i = 0; i < fine.length; i += 2) m = Math.min(m, Math.hypot(fine[i] - b.x, fine[i + 1] - b.z)); far = Math.max(far, m); } }); assert.ok(r.done); assert.ok(r.ay < 1.5, `бік ${r.ay.toFixed(2)}`); return far; };
    const a = off(5), b = off(2); assert.ok(a < b + 0.2, `від шляху ${a.toFixed(2)} м, з кроком 2 м – ${b.toFixed(2)}`);
  }
});
test('на колі тягач не чекає, наче виїжджає з двору', () => {
  const { net } = road([[560, 0]], { ring: 260 }), sim = noTraffic(); sim.cars = [{ active: true, s: 240, v: 10, dir: 1, mode: 'lane', k: { hl: 2.2 } }];
  for (const h of [0, 1.5, 3, -1.5]) assert.equal(giveWay(net, sim, { s: 262, lat: 16 }, h), null);
});
test('розворот у кишені й колом: у зустрічній смузі, бік до 1,5, вантаж цілий', () => {
  for (const [kind, snow] of [['pocket', 0], ['pocket', 1], ['ring', 0], ['ring', 1]]) for (const dir of [1, -1]) {
    const c = road([[700, 0]], kind === 'ring' ? { ring: 350 } : { pocket: { s: 350, side: dir } }), r = ride(c, { dir, snow, back: true, from: dir > 0 ? 20 : 680, to: dir > 0 ? 680 : 20 });
    assert.ok(r.backT > 0, `${kind}: завершено`); assert.equal(r.end.dir, -dir); assert.ok(Math.abs(r.end.lat * -dir - 1.9) < 0.3, `у своїй смузі: ${r.end.lat}`); assert.ok(r.ay < 1.5, `бік ${r.ay.toFixed(2)}`); assert.equal(r.stress, 0); assert.ok(r.art < 1.15, 'складання до 66°');
  }
});
test('кнопка: лише перед своєю кишенею або колом і коли ще можна спокійно пригальмувати', () => {
  const sim = noTraffic(), t = createTurnBack(), pl = (s, dir = 1, v = 14) => ({ on: true, cross: false, s, dir, v }), pocket = road([[700, 0]], { pocket: { s: 350, side: 1 } }).net, plain = road([[700, 0]]).net;
  assert.equal(t.can(plain, sim, pl(100)), null, 'звичайна дорога'); assert.equal(t.can(pocket, sim, pl(150)).kind, 'pocket'); assert.equal(t.can(pocket, sim, pl(550, -1)), null, 'кишеня на чужому боці'); assert.equal(t.can(pocket, sim, pl(290)), null, 'вже запізно'); assert.equal(t.can(pocket, sim, pl(400)), null, 'проїхали'); assert.equal(t.can(pocket, sim, { on: false }), null, 'не на дорозі');
  assert.equal(t.can(road([[700, 0]], { ring: 350 }).net, sim, pl(550, -1)).kind, 'ring', 'коло годиться з обох боків'); assert.equal(t.start(plain, sim, pl(100)), false); assert.ok(!t.on);
});
test('перетин: заважає лише той, хто вже не встигне стати', () => {
  const sim = noTraffic(), at = (s, v, dir = 1) => { sim.cars = [{ active: true, s, v, dir, k: { hl: 2.2 } }]; return crossClear(sim, 500); };
  assert.ok(at(300, 19)); assert.ok(!at(420, 19)); assert.ok(!at(490, 10)); assert.ok(at(470, 0)); assert.ok(at(560, 15)); assert.ok(!at(545, 15, -1)); assert.ok(at(620, 15, -1));
});
test('виїзд із двору: дорогу видно ще від воріт, стати плавно за 9,2 м від осьової', () => {
  const { net } = road([[560, 0]]), sim = noTraffic(); net.controls = [{ id: 'gate:a', s: 280, kind: 'junction', half: 20 }]; const o = net.at(280, {}), at = lat => ({ x: o.x + Math.cos(o.heading) * lat, z: o.z - Math.sin(o.heading) * lat }), out = o.heading + Math.PI / 2, car = (s, v, dir = 1) => { sim.cars = [{ active: true, s, v, dir, mode: 'lane', k: { hl: 2.2 } }]; };
  const ask = (lat, h = out) => { const p = at(lat); return giveWay(net, sim, Math.abs(lat) < 12 ? net.project(p.x, p.z) : null, h, {}, p); };
  assert.equal(ask(24), null, 'порожня дорога'); car(200, 14); assert.ok(Math.abs(ask(24) - (24 - 9.2 + 2.5)) < 0.3, `відстань до лінії ${ask(24)}`); assert.equal(ask(24, out + Math.PI), null, 'їде у двір'); assert.equal(giveWay(net, sim, null, out), null, 'без місця тягача – як раніше');
  car(270, 20); assert.equal(ask(26), null, 'проїде раніше, ніж тягач буде біля дороги'); car(270, 20, -1); assert.equal(ask(26), null, 'зустрічна вже минула ворота');
});

// ── бічне плече перехрестя: вузол у нулі, плече йде від нього вздовж +z, тягач їде до центра (курс 0), траса – вздовж x ──
const CROSS = { id: 'x', kind: 'X', light: 'x', s: 500, x: 0, z: 0, arms: [{ id: 'x:in', ring: 'in', a: Math.PI / 2, stop: 30 }, { id: 'x:ahead', ring: null, a: Math.PI, stop: 16.5 }] };
const armNet = (light = 'x') => ({ junctions: [{ ...CROSS, light }], controls: [{ id: 'x', kind: light ? 'light' : 'junction', s: 500, half: 30 }], at: (s, o = {}) => Object.assign(o, { x: s - 500, z: 0, heading: -Math.PI / 2, limitKmh: 30 }), project: (x, z) => (Math.abs(z) < 12 ? { s: x + 500, lat: z } : null) });
const armSim = (time, cars = []) => ({ time, cars, walks: [], lights: [{ id: 'x', s: 500, half: 30, off: 0, state: time % 43 < 24 ? 'green' : time % 43 < 27 ? 'yellow' : 'red' }], wrap: d => d });
const box = (z, speed) => ({ x: 1.9, z, hl: 3, hw: 1.25, speed }), armCar = (s, v, dir = 1) => ({ active: true, s, v, dir, lat: 1.9 * dir, k: { hl: 2.2, hw: 0.9 } });

test('плече зі світлофором: головній зелене чи жовте – тягач стає перед лінією, головній червоне – їде', () => {
  for (const time of [5, 20, 25]) { const r = armStop(armNet(), armSim(time), box(16.5 + 3 + 20, 7), 0); assert.ok(Math.abs(r.stop - 20) < 0.01, `${time} с: ${r.stop}`); }
  assert.equal(armStop(armNet(), armSim(28), box(16.5 + 3 + 20, 7), 0).stop, null);
  assert.ok(armStop(armNet(), armSim(40), box(16.5 + 3 + 2.5, 0), 0).stop > 2, 'до зеленого на головній 3 с: перехрестя вже не звільнити');
});
test('з плеча пропускає того, хто ще на перехресті; хто вже проминув дугу або стоїть, не заважає', () => {
  const at = car => armStop(armNet(), armSim(28, [car]), box(16.5 + 3 + 2.5, 0), 0).stop; assert.ok(at(armCar(480, 4)) > 0); assert.equal(at(armCar(530, 8)), null); assert.equal(at(armCar(466, 0)), null);
});
test('плече без світлофора: хто під\'їжджає головною – того чекає; порожньо – їде', () => {
  const net = armNet(null), at = cars => armStop(net, armSim(5, cars), box(16.5 + 3 + 2.5, 0), 0).stop; assert.ok(at([armCar(440, 9)]) > 0); assert.equal(at([]), null); assert.equal(at([armCar(200, 9)]), null);
});
test('рушив від лінії або проминув її – посеред перехрестя не стає', () => {
  const net = armNet(), sim = armSim(28); assert.equal(armStop(net, sim, box(16.5 + 3 + 2.5, 0), 0).stop, null); sim.lights[0].state = 'green'; sim.time = 50; assert.equal(armStop(net, sim, box(16.5 + 3 + 1, 2), 0).stop, null);
  const road = () => ({ limitKmh: 30 }); assert.equal(scanOff(armNet(), armSim(5), box(14, 5), 0, road).stop, null);
  assert.equal(armStop(armNet(), armSim(5), box(40, 7), Math.PI), null, 'їде геть від перехрестя');
});
test('на плечі нижчий ліміт видно завчасно, з точністю до пів метра', () => {
  const road = (x, z) => ({ limitKmh: z > 41.3 ? 50 : 30 }), r = scanOff(armNet(), armSim(28), box(90, 12), 0, road); assert.equal(r.limitKmh, 50); assert.equal(r.drop.kmh, 30); assert.ok(Math.abs(r.drop.gap - (90 - 41.3)) < 0.5, `${r.drop.gap}`);
});
test('без перехресть scanOff – те саме, що giveWay', () => {
  const net = { ...armNet(), junctions: undefined, controls: [] }, road = () => ({ limitKmh: 20 }); for (const cars of [[], [armCar(480, 9)]]) { const b = box(11, 2); assert.equal(scanOff(net, armSim(5, cars), b, 0, road).stop, giveWay(net, armSim(5, cars), net.project(b.x, b.z), 0, {}, b)); }
});
test('scan слухає sim.gate: де чекати перед вузлом і хто попереду на дузі', () => {
  const net = armNet(), pl = { on: true, s: 300, lat: 1.9, dir: 1, v: 8, front: 3, rear: 12, hw: 1.25 }, sim = g => ({ ...armSim(5), lights: [], gate: () => g });
  assert.equal(scan(net, sim(null), pl).stop, null); assert.equal(scan(net, sim({ id: 'x', stop: 12, leader: null, inside: false, round: false }), pl).stop, 12);
  assert.deepEqual(scan(net, sim({ id: 'x', stop: null, leader: { gap: 9, v: 4 }, inside: true, round: true }), pl).leader, { gap: 9, v: 4 });
});
