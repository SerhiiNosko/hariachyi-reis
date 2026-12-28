// Навігатор: маневри на справжній мережі доріг, нахил карти, масштаб, затори, міста попереду. Малювання тут не перевіряється.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoads } from '../src/world/roads.js';
import { hills } from '../src/world/terrain.js';
import { createNav, lengths, maneuvers, projector, viewAhead, slowSpans, distance, placesAlong } from '../src/truck/nav.js';

const R = createRoads(hills), on = (x, z) => !!R.network.project(x, z, {}), S = R.sites.map(s => ({ id: s.id, name: s.name, city: s.city, dock: s.dock }));
const world = { network: R.network, route: R.route, nearestRoad: R.nearestRoad, sites: S };

test('маневри: між будь-якими сайтами рівно один виїзд на трасу й один з’їзд, вигини траси маневрами не стають', () => {
  for (const a of S) for (const b of S) { if (a === b) continue; const p = R.route(a.id, b.id).points, L = lengths(p), m = maneuvers(p, L, on), k = m.filter(q => q.kind !== 'bend').map(q => q.kind); assert.deepEqual(k, ['enter', 'leave'], `${a.id} → ${b.id}: ${JSON.stringify(m.map(q => [q.kind, Math.round(q.d)]))}`); assert.ok(m[0].d < 260 && L[L.length - 1] - m[m.length - 1].d < 260); assert.ok(m.every(q => q.dir === 1 || q.dir === -1)); }
});
test('маневр: бік повороту правильний', () => {
  const road = (x, z) => Math.abs(x) < 6, p = side => { const q = []; for (let z = 200; z >= 0; z -= 5) q.push(0, z); for (let x = 5; x <= 100; x += 5) q.push(side * x, 0); return new Float32Array(q); };   // їдемо в −Z, далі праворуч (+x) або ліворуч
  for (const side of [1, -1]) { const q = p(side), [m] = maneuvers(q, lengths(q), road); assert.equal(m.kind, 'leave'); assert.equal(m.dir, side); assert.ok(Math.abs(m.d - 200) < 12, `${m.d}`); }
});
test('нахил карти: вантажівка на своєму місці, далі – вище й дрібніше, зворотне перетворення сходиться', () => {
  for (const ahead of [210, 300, 1050]) { const pr = projector(512, 330, 231, 58, ahead), o = {}; pr.to(0, 0, o); assert.deepEqual([o.x, o.y], [256, 231]); pr.to(0, ahead, o); assert.ok(Math.abs(o.y - 58) < 0.01); const far = pr.to(10, ahead, {}).x - 256, nearX = pr.to(10, 0, {}).x - 256; assert.ok(far < nearX * 0.45 && far > 0); for (const f of [-15, 40, ahead * 0.8]) assert.ok(Math.abs(pr.back(pr.to(0, f, {}).y) - f) < 0.01); }
});
test('масштаб: у місті ближче, на трасі далі, перед поворотом найближче', () => { assert.ok(viewAhead(50, true) < viewAhead(80, false)); assert.ok(viewAhead(80, false, 200) < viewAhead(50, true)); });
test('затор: дві повільні машини поруч – ділянка, одна – ні, потік на дозволеній швидкості – ні', () => {
  assert.equal(slowSpans([{ d: 100, speed: 2 }], 50).length, 0); assert.equal(slowSpans([{ d: 100, speed: 13 }, { d: 120, speed: 13 }], 50).length, 0); const [q] = slowSpans([{ d: 130, speed: 0 }, { d: 100, speed: 2 }], 50); assert.deepEqual(q, [88, 142]);
});
test('відстань: формат', () => { assert.deepEqual(distance(357, 'uk'), ['350', 'm']); assert.deepEqual(distance(4210, 'uk'), ['4,2', 'km']); assert.deepEqual(distance(4210, 'en'), ['4.2', 'km']); });
test('стан: проїхав частину маршруту – залишок меншає, маневр попереду, назва дороги є', () => {
  const nav = createNav(world), p = R.route('dnipro_metal', 'kharkiv_forge').points, at = i => ({ x: p[i * 2], z: p[i * 2 + 1], speed: 20, heading: 0 }); nav.set('kharkiv_forge'); nav.update(1, at(2)); const all = nav.left; assert.equal(nav.turn.kind, 'enter'); nav.update(1, at(500)); assert.ok(nav.left < all - 2000 && nav.done > 2000); assert.equal(nav.road, 'М-29'); assert.equal(nav.turns.at(-1).kind, 'leave'); assert.equal(nav.name.uk, 'Харківська кузня');
  assert.ok(nav.ring.length > 2000 && nav.box.x1 - nav.box.x0 > 4000); const yard = createNav(world), s = R.sites[1].dock; yard.update(1, { x: s.x, z: s.z, speed: 0, heading: 0 }); assert.equal(yard.road, null, 'службова назва двору не є назвою дороги'); nav.set(null); nav.update(1, at(500)); assert.equal(nav.points, null);
});
test('маршрут лишився позаду – навігатор просить розвернутися, а не вигадує поворот; у дворі мовчить', () => {
  const p = R.route('dnipro_metal', 'kharkiv_forge').points, i = 500, h = Math.atan2(-(p[i * 2 + 2] - p[i * 2]), -(p[i * 2 + 3] - p[i * 2 + 1])), nav = createNav({ ...world, route: () => ({ points: p }) }), st = { x: p[i * 2], z: p[i * 2 + 1], speed: 10 };
  nav.set('kharkiv_forge'); nav.update(1, { ...st, heading: h }); assert.equal(nav.back, false); nav.update(1, { ...st, heading: h + Math.PI }); assert.equal(nav.back, true); nav.update(1, { x: p[0], z: p[1], speed: 0, heading: h }); assert.equal(nav.back, false);
});
test('наступне місто: початок на межі міста, міста призначення в списку немає, без назв список порожній', () => {
  const net = R.network, p = R.route('dnipro_metal', 'kharkiv_forge').points, len = lengths(p), name = i => ({ uk: `Село ${i}`, en: `V${i}`, de: `D${i}` }), towns = net.towns.map((t, i) => ({ ...t, name: t.village ? name(i) : S.find(s => s.id === 'kharkiv_forge').city }));
  const named = { ...net, towns, project: net.project }, a = placesAlong(p, len, named, S.find(s => s.id === 'kharkiv_forge').city), q = {}; assert.ok(a.length >= 1, 'на цьому маршруті є хоч одне село');
  for (const { d, name: n } of a) { const i = len.findIndex(l => l >= d), t = towns.find(x => x.name === n), g = net.project(p[i * 2], p[i * 2 + 1], q), off = Math.abs(((g.s - t.s) % net.length + net.length * 1.5) % net.length - net.length / 2); assert.ok(t.village); assert.ok(off < t.half && off > t.half - 60, `${n.uk}: ${off} із ${t.half}`); }
  assert.deepEqual(placesAlong(p, len, { ...net, towns: net.towns.map(({ name, ...t }) => t) }, null), []);
});
