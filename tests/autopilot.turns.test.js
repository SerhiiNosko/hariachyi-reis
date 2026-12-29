// Повороти на перехресті, кільце й «Розвернутися» на вигаданій дорозі (dev/turns/road.mjs) зі справжньою фізикою й автопілотом.
import test from 'node:test';
import assert from 'node:assert/strict';
import { road, noTraffic } from '../dev/turns/road.mjs';
import { ride, COURSE } from '../dev/turns/ride.mjs';
import { createTurnBack, crossClear } from '../src/core/turnback.js';
import { plainArm, netOf, quiet, turnOn } from '../dev/turns/armback.mjs';
import { leftTurn, giveWay, armStop, scanOff, scan, createAutopilot, exitArm, enterArm } from '../src/core/autopilot.js';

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
test('розворот колом: потік знає, що їдемо довкола острівця, до самого виїзду; гравець узяв кермо – ознаку знято', () => {
  const c = road([[700, 0]], { ring: 350 }); c.net.junctions[0].id = 'kolo'; const sim = noTraffic(), seen = [], r = ride(c, { back: true, sim, each: ({ b }) => { const o = c.net.at(350, {}), far = Math.hypot(b.x - o.x, b.z - o.z); if (sim.around) seen.push(far); else if (far < 30) seen.push(-1); } });
  assert.ok(r.backT > 0); assert.ok(!seen.includes(-1), 'на колі ознака стоїть завжди'); assert.ok(seen[0] > 60, `за ${seen[0]} м до центра`); assert.equal(sim.around, null);
  const t = createTurnBack(); assert.ok(t.start(c.net, sim, { on: true, cross: false, s: 150, dir: 1, v: 10 })); sim.around = 'kolo'; t.stop(sim); assert.equal(sim.around, null); assert.equal(sim.hold, null);
});
test('майданчик на бічному плечі: кнопка лише дорогою від перехрестя і завчасно, розворот до своєї смуги, потік просить зачекати', () => {
  const arm = plainArm(130), net = netOf(arm), o = arm.at(0), R = [Math.cos(o.heading), -Math.sin(o.heading)], tour = createTurnBack(), at = (d, lat, turn = 0, speed = 6) => { const p = arm.at(d); return { on: false, parts: [{ x: p.x + R[0] * lat, z: p.z + R[1] * lat, heading: p.heading + turn, hl: 3, speed }] }; }, can = (...q) => tour.can(net, quiet(), at(...q));
  assert.equal(can(40, 1.9).kind, 'arm'); assert.equal(can(40, 1.9, Math.PI), null, 'до центра'); assert.equal(can(85, 1.9), null, 'вже запізно'); assert.equal(can(150, 1.9), null, 'проїхали'); assert.equal(can(40, 7), null, 'не у своїй смузі'); assert.equal(tour.can(netOf({ ...arm, turn: undefined }), quiet(), at(40, 1.9)), null, 'плече без майданчика');
  for (const b of [130, 160]) for (const snow of [0, 1]) { const one = plainArm(b), holds = [], r = turnOn(netOf(one), one, { snow, from: b - 100, each: ({ sim }) => { if (sim.hold && !holds.length) holds.push({ ...sim.hold }); } }); assert.ok(r.done, 'завершено'); assert.equal(r.end.dir, -1); assert.ok(Math.abs(r.end.lat + 1.9) < 0.3, `у своїй смузі: ${r.end.lat}`); assert.ok(r.ay < 1.5, `бік ${r.ay}`); assert.ok(r.edge > 0.6, `до краю ${r.edge}`); assert.ok(r.art < 1.15); assert.equal(r.stress, 0); assert.deepEqual(holds[0], { on: true, arm: 'x:test', b, half: 27, stop: 3 }); assert.equal(r.hold, null, 'потік відпущено'); }
});
test('майданчик на бічній дорозі (sideTurns): так само, але потік не притримує – там нікого', () => {
  const road = plainArm(115), net = { junctions: [], sideTurns: [road] }, held = [], r = turnOn(net, road, { from: 20, each: ({ sim }) => { if (sim.hold) held.push(1); } }); assert.ok(r.done); assert.equal(r.end.dir, -1); assert.ok(Math.abs(r.end.lat + 1.9) < 0.3); assert.equal(held.length, 0); assert.ok(r.end.d > 50, `до траси ще ${r.end.d} м`);
});
test('перетин на плечі: хто не встигне стати – чекаємо, чужий бік і ті, що минули, не заважають', () => {
  const arm = plainArm(130), h = arm.at(0).heading, see = (d, v, dir = -1, lat = -1.9) => { const p = arm.at(d); return crossClear({ cars: [{ active: true, x: p.x + Math.cos(h) * lat, z: p.z - Math.sin(h) * lat, heading: h + (dir > 0 ? 0 : Math.PI), v, dir: 1, s: 0, mode: 'cross', k: { hl: 2.2 } }] }, 130, false, arm); };
  assert.ok(!see(170, 10)); assert.ok(see(230, 10)); assert.ok(see(60, 10), 'уже минув'); assert.ok(!see(90, 10, 1, 1.9)); assert.ok(see(162, 0), 'стоїть перед місцем'); assert.ok(see(150, 10, -1, 20), 'не на плечі');
});
test('виїзд із двору: дорогу видно ще від воріт, стати плавно за 9,2 м від осьової', () => {
  const { net } = road([[560, 0]]), sim = noTraffic(); net.controls = [{ id: 'gate:a', s: 280, kind: 'junction', half: 20 }]; const o = net.at(280, {}), at = lat => ({ x: o.x + Math.cos(o.heading) * lat, z: o.z - Math.sin(o.heading) * lat }), out = o.heading + Math.PI / 2, car = (s, v, dir = 1) => { sim.cars = [{ active: true, s, v, dir, mode: 'lane', k: { hl: 2.2 } }]; };
  const ask = (lat, h = out) => { const p = at(lat); return giveWay(net, sim, Math.abs(lat) < 12 ? net.project(p.x, p.z) : null, h, {}, p); };
  assert.equal(ask(24), null, 'порожня дорога'); car(200, 14); assert.ok(Math.abs(ask(24) - (24 - 9.2 + 2.5)) < 0.3, `відстань до лінії ${ask(24)}`); assert.equal(ask(24, out + Math.PI), null, 'їде у двір'); assert.equal(giveWay(net, sim, null, out), null, 'без місця тягача – як раніше');
  car(270, 20); assert.equal(ask(26), null, 'проїде раніше, ніж тягач буде біля дороги'); car(270, 20, -1); assert.equal(ask(26), null, 'зустрічна вже минула ворота');
  car(230, 30 / 3.6); assert.equal(ask(8.7), null, 'сухо: за 50 м на 30 км/год машина встигає'); sim.snow = true; assert.ok(ask(8.7) > 0, 'на снігу за 50 м не встигає: чекаємо'); car(210, 30 / 3.6); assert.equal(ask(8.7), null, 'за 70 м встигає й на снігу'); sim.snow = false;
});

// ── бічне плече перехрестя: вузол у нулі, плече йде від нього вздовж +z, тягач їде до центра (курс 0), траса – вздовж x ──
const CROSS = { id: 'x', kind: 'X', light: 'x', s: 500, x: 0, z: 0, arms: [{ id: 'x:in', ring: 'in', a: Math.PI / 2, stop: 30 }, { id: 'x:ahead', ring: null, a: Math.PI, stop: 16.5 }] };
const armNet = (light = 'x') => ({ junctions: [{ ...CROSS, light }], controls: [{ id: 'x', kind: light ? 'light' : 'junction', s: 500, half: 30 }], at: (s, o = {}) => Object.assign(o, { x: s - 500, z: 0, heading: -Math.PI / 2, limitKmh: 30 }), project: (x, z) => (Math.abs(z) < 12 ? { s: x + 500, lat: z } : null) });
// світлофор: траса має один стан в обидва боки, плече – зелене, поки на трасі червоне. Двофазний – нижче, two()
const faces = time => (who, dt = 0) => { const t = (((time + dt) % 43) + 43) % 43; return typeof who === 'number' ? (t < 24 ? 'green' : t < 27 ? 'yellow' : 'red') : t < 27 ? 'red' : t < 39 ? 'green' : t < 42 ? 'yellow' : 'red'; };
const armSim = (time, cars = []) => ({ time, cars, walks: [], lights: [{ id: 'x', s: 500, half: 30, stateFor: faces(time) }], wrap: d => d });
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
  const net = armNet(), sim = armSim(28); assert.equal(armStop(net, sim, box(16.5 + 3 + 2.5, 0), 0).stop, null); sim.lights[0].stateFor = faces(50); sim.time = 50; assert.equal(armStop(net, sim, box(16.5 + 3 + 1, 2), 0).stop, null);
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
test('хтось обігнав і став упритул: автопілот бачить його ще в маневрі, відновлює дистанцію й робить це м\'яко', () => {
  const pl = { on: true, s: 300, lat: 1.9, dir: 1, v: 11, front: 3, rear: 12, hw: 1.25 }, car = { ...armCar(311.2, 11), mode: 'back', lat: -1.5 }; assert.ok(Math.abs(scan({ ...armNet(), junctions: [] }, { ...armSim(5, [car]), lights: [] }, pl).leader.gap - 6) < 0.01);
  const pilot = createAutopilot(), route = { points: Float32Array.from({ length: 800 }, (_, i) => (i % 2 ? -5 * (i >> 1) : 0)) }; let v = 11, z = 0, gap = 6, close = 0, most = 0, a = 0;   // попереду їде рівно 11 м/с
  for (let i = 0; i < 60 * 25; i++) { const o = pilot({ x: 0, z, heading: 0, speed: v }, route, { limitKmh: 60, leader: { gap, v: 11 } }), to = o.brake ? -0.12 - 8 * o.brake : o.throttle * Math.min(1.6, 9.5 / v) - 0.064 - 1.1e-4 * v * v; a += (to - a) * 0.05; v = Math.max(0, v + a / 60); z -= v / 60; gap += (11 - v) / 60; most = Math.max(most, -a); if (gap < 0.6 * v) close += 1 / 60; }
  assert.ok(close < 3, `заблизько ${close.toFixed(1)} с`); assert.ok(gap > 15, `проміжок ${gap.toFixed(1)} м`); assert.ok(most < 1.3, `гальмо ${most.toFixed(2)}`);
});
test('зустрічний обганяє й передумав: автопілот гальмує рівно й завчасно, а хто не гальмує – перед тим різко', () => {
  // his – як гальмує зустрічний; з рейсу khpi_kmit → poltava_agro: 14 і 19,7 м/с, 245 м, передумав за 141 м
  const meet = his => { const pilot = createAutopilot(), route = { points: Float32Array.from({ length: 800 }, (_, i) => (i % 2 ? -5 * (i >> 1) : 0)) }; let v = 14, u = 19.7, z = 0, gap = 245, a = 0, most = 0;
    for (let i = 0; i < 60 * 30 && gap > 0 && v + u > 0.5; i++) { if (gap < 141) u = Math.max(0, u - his / 60); const o = pilot({ x: 0, z, heading: 0, speed: v }, route, { limitKmh: 70, leader: { gap, v: -u } }), to = o.brake ? -0.12 - 8 * o.brake : o.throttle * Math.min(1.6, 9.5 / Math.max(1, v)) - 0.064 - 1.1e-4 * v * v; a += (to - a) * 0.05; v = Math.max(0, v + a / 60); z -= v / 60; gap -= (v + u) / 60; most = Math.max(most, -a); } return { gap, most }; };
  const calm = meet(3); assert.ok(calm.gap > 2.5, `розминулися за ${calm.gap.toFixed(1)} м`); assert.ok(calm.most < 2.2, `гальмо ${calm.most.toFixed(2)}`); assert.ok(meet(0).most > 4, 'не гальмує – спокійно чекати не можна');
});
test('автобус рушає з узбіччя з поворотником: автопілот бачить його одразу, а не коли той уже в смузі', () => {
  const pl = { on: true, s: 300, lat: 1.9, dir: 1, v: 18, front: 3, rear: 12, hw: 1.25 }, net = { ...armNet(), junctions: [] }, bus = (mode, dir = 1) => ({ ...armCar(388, 0.7, dir), mode, lat: 4.95 * dir }), gap = c => scan(net, { ...armSim(5, [c]), lights: [] }, pl).leader?.gap ?? null;
  assert.ok(Math.abs(gap(bus('join')) - 82.8) < 0.01); assert.equal(gap(bus('halt')), null, 'стоїть на зупинці – не заважає'); assert.equal(gap(bus('join', -1)), null, 'зустрічний');
});
test('перед лівим поворотом: далекого зустрічного в останню мить не лякається, близького пропускає', () => {
  const net = { junctions: [], controls: [], at: (s, o = {}) => Object.assign(o, { x: s, z: 0, heading: -Math.PI / 2, limitKmh: 50, k: 0 }), project: (x, z) => (Math.abs(z) < 12 ? { s: x, lat: z } : null) };
  const points = []; for (let x = 0; x <= 200; x += 5) points.push(x, 1.9); for (let i = 1; i <= 6; i++) points.push(200 + 2 * i, 1.9 - 3 * i); const route = { points: Float32Array.from(points) };
  const pl = (d, v) => ({ on: true, s: 200 - 3 - d, lat: 1.9, dir: 1, v, front: 3, rear: 12, hw: 1.25 }), stop = (d, v, a, u = 12) => scan(net, { ...armSim(5, [armCar(200 + a, u, -1)]), lights: [] }, pl(d, v), route).stop;
  const near = stop(20, 6, 120); assert.ok(near > 10 && near < 25, `здалеку чекає: ${near}`); assert.equal(stop(1.5, 5, 125), null, 'пізно й далеко – їде'); assert.ok(stop(1.5, 5, 60) !== null, 'близько – стає');
});
test('перед лівим поворотом: повільна довга машина минула кабіну, але стоїть поруч із причепом – чекаємо, бо причіп зрізає поворот', () => {
  // рейс svitlovodsk_boats → to_east, сухо, сід 2: причіп торкнувся борту вантажівки, що їхала колоною 1,6 м/с
  const net = { junctions: [], controls: [], at: (s, o = {}) => Object.assign(o, { x: s, z: 0, heading: -Math.PI / 2, limitKmh: 50, k: 0 }), project: (x, z) => (Math.abs(z) < 12 ? { s: x, lat: z } : null) };
  const points = []; for (let x = 0; x <= 200; x += 5) points.push(x, 1.9); for (let i = 1; i <= 6; i++) points.push(200 + 2 * i, 1.9 - 3 * i); const route = { points: Float32Array.from(points) }, me = { on: true, s: 195.5, lat: 1.9, dir: 1, v: 0, front: 3, rear: 12, hw: 1.25 };
  const cross = leftTurn(net, route).x, stop = (tail, v, hl = 5) => scan(net, { ...armSim(5, [{ ...armCar(cross + tail - hl, v, -1), k: { ...armCar(0, 0).k, hl } }]), lights: [] }, me, route).stop;   // tail – де її корма відносно місця, де шляхи перетинаються
  for (const v of [0, 1.6]) for (const tail of [-1, -4, -8]) assert.ok(stop(tail, v) !== null, `корма за ${-tail} м, ${v} м/с: рано`); assert.equal(stop(-11, 1.6), null, 'минула й причіп – їдемо'); assert.equal(stop(-4, 12), null, 'швидка вже далеко, доки причіп зрізає');
});

// Перехрестя зі світлофором на прямій трасі: центр s = 200, намальовані лінії за 25 м; маршрут звертає ліворуч на плече x:left
const HUB = { id: 'x', s: 200, x: 200, z: 0, light: 'x', arms: [{ id: 'x:in', ring: 'in', stop: 25, at: d => ({ x: 200 - d, z: 0 }) }, { id: 'x:out', ring: 'out', stop: 25, at: d => ({ x: 200 + d, z: 0 }) }, { id: 'x:left', ring: null, stop: 16.5, len: 140, at: d => ({ x: 212, z: -d }) }] };
const hubNet = { junctions: [HUB], controls: [], at: (s, o = {}) => Object.assign(o, { x: s, z: 0, heading: -Math.PI / 2, limitKmh: 50, k: 0 }), project: (x, z) => (Math.abs(z) < 12 ? { s: x, lat: z } : null) };
const points = (...p) => ({ points: Float32Array.from(p.flat()) }), straight = to => Array.from({ length: to / 5 + 1 }, (_, i) => [5 * i, 1.9]), toArm = points(...straight(200), ...Array.from({ length: 40 }, (_, i) => [Math.min(213.9, 202 + 2 * i), 1.9 - 3 * (i + 1)])), onward = points(...straight(400));
const hubSim = (time, cars = [], more = {}) => ({ ...armSim(time, cars), lights: [{ id: 'x', s: 200, half: 25, stateFor: faces(time) }], ...more }), nose = (s, v) => ({ on: true, s: s - 3, lat: 1.9, dir: 1, v, front: 3, rear: 12, hw: 1.25 });
const stopAt = (time, me, cars, route = toArm, more) => scan(hubNet, hubSim(time, cars, more), me, route).stop;

test('ліворуч на плече: зустрічні йдуть, а зеленому ще довго – чекає перед своєю лінією, під кінець зеленого виїжджає на перехрестя', () => {
  const car = armCar(270, 12, -1); assert.ok(Math.abs(stopAt(12, nose(165, 5), [car]) - 10) < 0.01, 'до лінії 10 м'); assert.ok(stopAt(19, nose(165, 5), [car]) > 20, 'зелене кінчається'); assert.equal(stopAt(12, nose(165, 5), []), null, 'нікого – їде');
});
test('уже на перехресті: кого зупинить жовте чи червоне, того не чекає; хто проскочить – чекає', () => {
  const rolls = armCar(245, 7, -1), runs = armCar(232, 7, -1), me = nose(190, 0); assert.ok(stopAt(12, me, [rolls]) !== null, 'зелене: зустрічний їде'); assert.equal(stopAt(25, me, [rolls]), null); assert.equal(stopAt(30, me, [rolls]), null); assert.ok(stopAt(25, me, [runs]) !== null, 'до лінії вже не стане');
});
test('зустрічна їде дугою перехрестя чи кільця через нашу смугу: це не лобова, не гальмує; лобова на дорозі – гальмує', () => {
  const see = mode => scan({ ...armNet(), junctions: [] }, armSim(5, [{ ...armCar(330, 6, -1), lat: 1.5, mode }]), { on: true, s: 300, lat: 1.9, dir: 1, v: 7, front: 3, rear: 12, hw: 1.25 }).leader; assert.equal(see('cross'), null); assert.ok(see('pass').v < 0);
});
test('передумав обганяти: поруч чи стоїть – не гальмує перед ним, далеко попереду й повільніший – гальмує завчасно', () => {
  const see = (far, v, more = []) => scan({ ...armNet(), junctions: [] }, armSim(5, [{ ...armCar(303 + 2.2 + far, v), lat: -1.9, mode: 'abort' }, ...more]), { on: true, s: 300, lat: 1.9, dir: 1, v: 14, front: 3, rear: 12, hw: 1.25 }).leader;
  assert.equal(see(3, 12), null); assert.equal(see(15, 0), null); assert.ok(Math.abs(see(30, 5).gap - 30) < 0.01); assert.equal(see(30, 5, [armCar(303 + 2.2 + 25, 13)]).v, 5, 'повільніший важливіший, ніж ближчий'); assert.equal(see(30, 20, [armCar(303 + 2.2 + 40, 13)]).v, 13);
});
test('стоїть перед поворотом: не рушає під машину, яка от-от проїде; коли вона справді минає – рушає', () => {
  for (const [far, v] of [[41, 10.1], [48, 13.7], [25, 10]]) assert.ok(stopAt(12, nose(197, 0.9), [armCar(197 + far + 2.2, v, -1)]) !== null, `${far} м, ${v} м/с`); assert.equal(stopAt(12, nose(197, 0), [armCar(202, 12, -1)]), null);
});
test('хто вже поступається автопоїздові, і ті, що за ним, не заважають', () => {
  const polite = { ...armCar(240, 5, -1), mode: 'cross', go: false, by: { id: 'player' } }, behind = armCar(255, 8, -1), me = nose(190, 0); assert.equal(stopAt(12, me, [polite, behind]), null); assert.ok(stopAt(12, me, [{ ...polite, by: null }]) !== null);
});
test('звертає на плече: пропускати довгих на дузі траси не просять; хто їде трасою далі – чекає', () => {
  const more = { gate: () => ({ id: 'x', stop: 1, leader: null, inside: false, round: false }) }; assert.equal(stopAt(12, nose(165, 0), [], toArm, more), null); assert.equal(stopAt(12, nose(165, 0), [], onward, more), 1);
});
test('на плечі бачить попутного попереду, а зустрічного й того, хто стоїть упоперек, за перешкоду не має', () => {
  const b = { x: 213.9, z: -60, hl: 3, hw: 1.25, speed: 8 }, road = () => ({ limitKmh: 50 }), see = (x, z, heading, v) => scanOff(hubNet, { ...hubSim(12, [{ ...armCar(0, v), x, z, heading, mode: 'cross' }]), ahead: () => null }, b, 0, road).leader;
  const van = see(213.9, -75, 0, 4.8); assert.ok(Math.abs(van.gap - 9.8) < 0.01 && Math.abs(van.v - 4.8) < 0.01); assert.equal(see(210.1, -75, Math.PI, 8), null); assert.equal(see(213.9, -75, Math.PI / 2, 0), null);
});
test('enterArm: плече, де маршрут починається, і куди далі трасою; з траси – null', () => {
  const back = points(...Array.from({ length: 40 }, (_, i) => [Math.min(210.1, 198 + 2 * (39 - i)), -1.9 - 3 * (40 - i)]), ...straight(200).map(([x]) => [200 - x, -1.9])); assert.deepEqual(enterArm(hubNet, back), { from: 'x:left', to: 'x:in' });
  assert.equal(enterArm(hubNet, toArm), null); assert.equal(enterArm(hubNet, onward), null); assert.equal(enterArm(hubNet, null), null);
});
test('виїзд із плеча: на своє зелене порядок каже вузол, на червоне стоїть однаково; вузол про трасу плеча не стосується', () => {
  const see = (time, gate) => scanOff(armNet(), { ...armSim(time), gate: () => gate }, box(45, 4), 0, () => ({ limitKmh: 50 })), node = (stop, from = 'x:ahead', leader = null) => ({ id: 'x', stop, leader, inside: false, round: false, from });
  assert.equal(see(28, node(null)).stop, null); assert.equal(see(28, node(6)).stop, 6); assert.equal(see(28, node(6, 'x:in')).stop, null); assert.ok(see(5, node(null)).stop > 0, 'світло плеча червоне');
  assert.deepEqual(see(28, node(null, 'x:ahead', { gap: 7, v: 3 })).leader, { gap: 7, v: 3 });
});
test('дві фази: дивиться на світло свого напрямку; з плеча на своє зелене прямо не чекає потоку, який стоїть чи їде на трасі', () => {
  // x_poltava, плече ahead, 46 с на своєму зеленому: разом із ним зелене мав сусідній напрямок траси, і фура чесно його пропускала
  const two = (one, other) => [{ id: 'x', s: 500, half: 30, stateFor: who => (who === 1 || who === 'x:ahead' ? one : other) }], road = () => ({ limitKmh: 50 }), node = { id: 'x', stop: null, leader: null, inside: false, round: false, from: 'x:ahead' };
  const flow = [armCar(480, 4), armCar(520, 3, -1), armCar(462, 9)], off = (one, gate = node) => scanOff(armNet(), { ...armSim(28, flow), lights: two(one, 'red'), gate: () => gate }, box(16.5 + 3 + 2.5, 0), 0, road).stop;
  assert.equal(off('green'), null, 'своє зелене'); assert.ok(off('red') > 0); assert.ok(off('yellow') > 0); assert.equal(off('green', { ...node, stop: 2 }), 2, 'ліворуч або хтось ще на вузлі: каже вузол');
  const on = (dir, one, other, more = {}) => scan({ ...armNet(), junctions: [] }, { ...armSim(28), lights: two(one, other).map(l => ({ ...l, ...more })) }, { on: true, s: 500 - dir * 60, lat: 1.9 * dir, dir, v: 8, front: 3, rear: 12, hw: 1.25 }).stop;
  assert.equal(on(1, 'green', 'red'), null); assert.ok(on(-1, 'green', 'red') > 20); assert.ok(on(1, 'red', 'green') > 20); assert.equal(on(-1, 'red', 'green'), null); assert.equal(on(1, 'red', 'red', { dir: -1 }), null, 'світло біля робіт для зустрічних'); assert.ok(on(1, 'red', 'red', { dir: 1 }) > 20);
});
test('обганяє нас, але вже повільніший: він вернеться перед нами – пригальмувати завчасно; хто швидший, той не заважає', () => {
  const net = { ...armNet(), junctions: [] }, pl = { on: true, s: 300, lat: 1.9, dir: 1, v: 13, front: 3, rear: 12, hw: 1.25 }, see = v => scan(net, { ...armSim(5, [{ ...armCar(332, v), mode: 'pass', lat: -1.9 }, armCar(336, 13)]), lights: [] }, pl).leader;
  assert.ok(Math.abs(see(8.5).v - 8.5) < 0.01); assert.equal(see(20).v, 13);
});
test('уже повертає ліворуч: далекий зустрічний, що пригальмує спокійно, посеред повороту не зупиняє; близький зупиняє', () => {
  const net = { junctions: [], controls: [], at: (s, o = {}) => Object.assign(o, { x: s, z: 0, heading: -Math.PI / 2, limitKmh: 50, k: 0 }), project: (x, z) => (Math.abs(z) < 12 ? { s: x, lat: z } : null) };
  const p = []; for (let x = 0; x <= 200; x += 5) p.push(x, 1.9); for (let i = 1; i <= 6; i++) p.push(200 + 2 * i, 1.9 - 3 * i); const route = { points: Float32Array.from(p) };
  const me = (d, v) => ({ on: true, s: 200 - 3 - d, lat: 1.9, dir: 1, v, front: 3, rear: 12, hw: 1.25 }), see = (d, v, a) => scan(net, { ...armSim(5, a === null ? [] : [armCar(200 + a, 9.2, -1)]), lights: [] }, me(d, v), route).stop;
  see(1, 0.5, null); assert.equal(see(0, 3, 48), null, 'за 48 м на 33 км/год: пригальмує'); see(20, 3, null);
  scan(net, { ...armSim(5), lights: [], lets: true }, me(1, 0.5), route); assert.equal(see(0, 3, 48), null, 'рушив, бо пропустили'); assert.ok(see(0, 3, 30) !== null, 'за 30 м – ні');
});
test('exitArm: id плеча, лише коли маршрут на ньому кінчається', () => {
  assert.equal(exitArm(hubNet, toArm), 'x:left'); assert.equal(exitArm(hubNet, onward), null); assert.equal(exitArm(hubNet, null), null);
});
