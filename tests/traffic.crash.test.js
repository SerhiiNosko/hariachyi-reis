// Після удару: машина відлітає за масою, водій приходить до тями й виїжджає, дорога звільняється, людей не зачіпає. Повна матриця з 96 ударів – node dev/audit/crash.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { ram } from '../dev/audit/crash.mjs'; import { slide, strike, flee, createCrash, MASS } from '../src/traffic/crash.js'; import { createManoeuvre } from '../src/traffic/manoeuvre.js'; import { LIMIT, bump, trip } from '../dev/audit/bump.mjs'; import { byNode } from '../src/traffic/nodes.js'; import { parkedCars } from '../src/traffic/parked.js'; import { net as ring } from '../dev/audit/ride.mjs';
const G = 9.81, body = (m, hw, hl, o = {}) => ({ x: 0, z: 0, vx: 0, vz: 0, w: 0, heading: 0, hw, hl, m, I: m * (hw * hw + hl * hl) / 3, body: { hw, hl }, ...o });

test('ковзання: шлях v²/2μg, на снігу – довший', () => {
  const go = grip => { const c = body(1450, 0.9, 2.2, { vz: -12 }); let n = 0; while (slide(c, 1 / 120, grip) && n++ < 9999); return -c.z; }, dry = go(1), snow = go(0.3);
  assert.ok(Math.abs(dry - 144 / (2 * G * 0.62)) < 0.4, `сухо ${dry}`); assert.ok(snow > 3 * dry && snow < 3.6 * dry, `сніг ${snow}`);
});
test('імпульс: легшу машину відкидає сильніше, сума імпульсів зберігається', () => {
  const h = { nx: 0, nz: -1, px: 0, pz: 0 }, dv = {}; for (const kind of ['car', 'van', 'bus', 'truck']) { const a = body(MASS[kind], 1, 3, { z: -3 }), b = body(29700, 1.27, 8, { z: 8, vz: -14 }); dv[kind] = strike(a, b, h); assert.ok(Math.abs(a.m * a.vz + b.m * b.vz + 29700 * 14) < 1, kind); }
  assert.ok(dv.car > dv.van && dv.van > dv.bus && dv.bus > dv.truck); assert.ok(dv.car < 14 * 1.2);
});
test('проїхати впритул – не удар', () => {
  const net = { length: 1e5, at: (s, o) => Object.assign(o, { x: 0, z: -s, y: 0, heading: 0, k: 0 }) }, k = { hw: 0.9, hl: 2.2 }, c = { id: 1, kind: 'car', active: true, k, x: 0, z: -100, s: 100, lat: 0, heading: 0, v: 5, dir: 1, y: 0, pitch: 0, mode: 'lane' }, crash = createCrash(net, { cars: [c] });
  const pass = x => { for (let z = -70; z > -130; z -= 20 / 60) crash.update(1 / 60, [{ x, z, heading: 0, hw: 1.27, hl: 6, vx: 0, vz: -20, w: 0, m: 29700, I: 5e5 }], 100, 1); }; pass(0.9 + 1.27 + 0.12); assert.equal(crash.loose.length, 0); pass(0.9 + 1.27 - 0.1); assert.equal(crash.loose.length, 0, 'самим краєм: дряпає, не відкидає'); assert.ok(crash.knocks.length && crash.knocks.every(q => q.light && q.dv === 0)); crash.knocks.length = 0; c.lat = c.x = 0; pass(0.9 + 1.27 - 0.3); assert.equal(crash.loose.length, 1); assert.ok(crash.knocks[0].dv > 0.25);
});
test('з пози впоперек дороги є шлях у смугу', () => { for (const [hw, hl, edge] of [[0.9, 2.2, 6.4], [1.25, 6, 9.8], [1.25, 6.5, 10.3]]) for (const deg of [60, 95, 140, -80]) { const m = createManoeuvre({ x: 1.8, z: 0, heading: deg / 57.3 }, { hw, hl }, { x: 0, z: 0, heading: 0, k: 0 }, [], { edge }); let r; while ((r = m.step(400)) === null); assert.ok(r && r.path.length > 2, `${hl} м, ${deg}°`); } });
test('людина відскакує від того, що мчить на неї, а повз – стоїть', () => {
  const at = x => fn => fn({ x, z: 8, heading: 0, vx: 0, vz: -10 }, 1.2, 4); const run = flee(0, 0, at(0.3)); assert.ok(run && !run.in && run.x < -0.5); assert.equal(flee(0, 0, at(6)), null); assert.ok(flee(0, 7, at(0.3)).in);
});
for (const [kind, kmh, off, how, after] of [['car', 6, 0, 'stand', 'stop'], ['car', 50, -1.2, 'stand', 'go'], ['van', 80, 0, 'stand', 'stop'], ['bus', 50, 1.4, 'stand', 'go'], ['tractor', 80, 1.4, 'stand', 'stop'], ['truck', 80, 0, 'cross', 'stop'], ['car', 80, 0, 'ahead', 'stop'], ['truck', 80, 1, 'head', 'stop']]) test(`удар: ${how} ${kind} ${kmh} км/год, зсув ${off}`, () => {
  const r = ram({ kind, kmh, off, how, after, sec: 110 }); assert.ok(r.hitT !== null, 'удар був'); assert.equal(r.pen, 0, 'крізь автопоїзд: ' + r.who); assert.equal(r.cars, 0, 'крізь машини: ' + r.whoC); assert.equal(r.people, 0, 'людей не зачепило'); assert.ok(r.block < 75, `смугу перекрито ${r.block.toFixed(0)} с`); assert.ok(r.dv > 0.25);
});
test('зачеплене припарковане авто, хай на 20 см чи на 2 м, вертається на місце, щойно гравець далеко', () => {
  const net = { length: 1e5, at: (s, o) => Object.assign(o, { x: 0, z: -s, y: 0, heading: 0, k: 0 }) }, k = { hw: 0.9, hl: 2.2 }, car = (id, s, lat) => ({ id, kind: 'car', active: true, k, x: lat, z: -s, s, lat, heading: 0, v: 0, dir: 1, y: 0, pitch: 0, roll: 0, mode: 'park' });
  const run = (rest, moves) => { const crash = createCrash(net, { cars: [], rest }), was = rest.map(c => ({ x: c.x, z: c.z, heading: c.heading })); rest.forEach((c, i) => { crash.release(c); Object.assign(c, { vx: 0, vz: 0, w: 0, lost: 0, idle: 0 }, moves[i]); if (!crash.loose.includes(c)) crash.loose.push(c); });
    for (let t = 0; t < 20; t += 1 / 30) crash.update(1 / 30, [], 130, 1); const near = crash.loose.length; for (let t = 0; t < 2; t += 1 / 30) crash.update(1 / 30, [], 700, 1); return { near, left: crash.loose.length, off: Math.max(...rest.map((c, i) => Math.hypot(c.x - was[i].x, c.z - was[i].z) + Math.abs(c.heading - was[i].heading))) }; };
  for (const d of [0.2, 0.6, 1, 2]) { const r = run([car(1001, 100, 5.4)], [{ x: 5.4 - d, heading: 0.1 }]); assert.equal(r.near, 1, `${d} м: поки гравець поруч, лежить де лежало`); assert.equal(r.left, 0, `${d} м`); assert.ok(r.off < 1e-6, `${d} м: ${r.off}`); }
  const r = run([car(1001, 100, 5.4), car(1002, 106, 5.4)], [{ z: -105.6 }, { z: -100.4 }]); assert.equal(r.left, 0, 'двоє стали на місця одне одного'); assert.ok(r.off < 1e-6);
});
test('зачеплене припарковане авто саме звільняє смугу, хоч гравець і стоїть поруч, і не переїжджає на другий бік', () => {
  const street = parkedCars(ring, { share: 0.45 }).map((c, i) => [c, i]).filter(([c]) => !c.lot); let n = 0; for (let q = 0; q < street.length; q += 23) { const [c, i] = street[q], r = bump(i, n++ % 4); assert.ok(r.blocked < 45 && r.blocked < LIMIT, `авто ${i}, s ${c.s.toFixed(0)}: смуга перекрита ${r.blocked.toFixed(0)} с`); assert.ok(r.lat * c.dir > 4.4, `авто ${i}: lat ${r.lat}`); } assert.ok(n > 15);
});
test('рейс повз зачеплене припарковане авто закінчується: автопілот його бачить, не торкається й довго не стоїть', async () => {
  const street = parkedCars(ring, { share: 0.45 }).map((c, i) => [c, i]).filter(([c]) => !c.lot).map(([, i]) => i); let n = 0; for (let k = 0; k < 8; k++) { const r = await trip(street[Math.floor((k + 0.5) * street.length / 8)], k, { seed: k + 1, whole: k === 5, snow: k === 6 }); if (!r) continue; n++; const m = JSON.stringify(r); assert.equal(r.damage, 0, m); assert.equal(r.touch.length, 0, m); assert.ok(r.worst < 45 && r.min < 20, m); if (k === 5) assert.ok(r.done, m); } assert.ok(n >= 6, `рейсів ${n}`);
});
test('перед колом і перехрестям та одразу за ними машини біля бордюру не стоять', () => {
  for (const share of [0.22, 0.45, 0.8]) { const list = parkedCars(ring, { share }).filter(c => !c.lot); assert.ok(list.length > 100); for (const c of list) { assert.ok(!byNode(ring, c.s, c.dir, c.k.hl), `s ${c.s.toFixed(0)}, напрямок ${c.dir}`); for (const j of ring.junctions) { const L = ring.length, d = (((j.s - c.s) * c.dir + L * 1.5) % L) - L / 2; assert.ok(d < 0 ? d < -54 : d > (j.kind === 'round' ? 157 : 90), `${j.id}: ${d.toFixed(0)} м`); } } }
});
