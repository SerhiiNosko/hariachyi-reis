// Тварини: межі трикутників і кілобайтів, цілісність моделей; ті, що обабіч дороги, на неї не виходять і нікого не зустрічають бампером
import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three'; import { statSync } from 'node:fs'; import { createLayout } from '../src/world/layout.js'; import { QUALITY } from '../src/core/quality.js';
import { KINDS, RIG, COATS, NEAR_MAX, FAR_MAX, animalGeometry, seenAt } from '../src/fauna/models.js'; import { createScenes, outOf } from '../src/fauna/scenes.js'; import { createFauna } from '../src/fauna/index.js';
const { roads, terrain } = createLayout('east'), net = roads.network, L = net.length, F = 1 / 30;
// паркани – як у світі: проліт 2,4 м; тут – кілька десятків уздовж сіл
const fences = () => { const items = []; for (const t of net.towns.filter(q => q.village)) for (let d = -t.half + 20; d < t.half; d += 26) for (const side of [-1, 1]) { const p = net.at(t.s + d, {}), lat = side * 14, x = p.x + Math.cos(p.heading) * lat, z = p.z - Math.sin(p.heading) * lat; items.push({ kind: 'fence', x, z, y: terrain.heightAt(x, z), h: p.heading + Math.PI / 2, half: 1.2, H: 1.3, down: false }); } return items; };
const world = () => ({ network: net, roads, heightAt: terrain.heightAt, collidersNear: () => 0, knock: { items: fences() }, snow: 0, wetness: 0 }), SIZE = { cow: [1.3, 1.65], goat: [0.7, 1.15], horse: [1.6, 2.2], roe: [0.9, 1.25], dog: [0.55, 0.85], cat: [0.5, 0.75], stork: [0.9, 1.15], goose: [0.6, 0.9] };

test('моделі: корова ≤ 1500 / 250 трикутників, решта менші; дані ≤ 90 КБ (межа – 120)', () => {
  assert.deepEqual([...KINDS].sort(), Object.keys(SIZE).sort()); const tris = (k, l) => animalGeometry(k, l).index.count / 3, cow = [tris('cow', 0), tris('cow', 1)]; assert.ok(cow[0] <= NEAR_MAX && cow[1] <= FAR_MAX, String(cow));
  for (const k of KINDS) if (k !== 'cow') { assert.ok(tris(k, 0) < cow[0], k); assert.ok(tris(k, 1) <= FAR_MAX, k); } const kb = statSync(new URL('../src/fauna/data.js', import.meta.url)).size / 1024; assert.ok(kb <= 90, 'дані ' + kb);
});
test('поверхні дивляться назовні, розміри природні, ваги суглобів у межах', () => {
  for (const k of KINDS) for (const l of [0, 1]) {
    const g = animalGeometry(k, l), p = g.attributes.position, i = g.index, A = new THREE.Vector3(), B = new THREE.Vector3(), C = new THREE.Vector3(); let v = 0; for (let q = 0; q < i.count; q += 3) { A.fromBufferAttribute(p, i.getX(q)); B.fromBufferAttribute(p, i.getX(q + 1)); C.fromBufferAttribute(p, i.getX(q + 2)); v += A.dot(B.cross(C)) / 6; }
    assert.ok(v > 0, `${k}: об'єм ${v}`); for (const n of ['position', 'normal', 'aRig', 'aKind']) assert.ok(g.attributes[n].array.every(Number.isFinite)); assert.ok(Math.max(...i.array) < p.count); g.computeBoundingBox(); const b = g.boundingBox, h = b.max.y - b.min.y; assert.ok(h > SIZE[k][0] - (l ? 0.12 : 0) && h < SIZE[k][1], `${k}: ${h.toFixed(2)} м`); assert.ok(Math.abs(b.max.x + b.min.x) < 0.05, k + ' перекошено');
  }
  for (const k of KINDS) { assert.ok(COATS[k].length); for (const n of ['fore', 'hind', 'neck', 'head', 'tail', 'flex', 'run', 'graze']) assert.ok(RIG[k][n].every(Number.isFinite), k + n); }
});
test('обабіч дороги: є всі види, усі на суходолі й не ближче 7,5 м до осі, ходять і тікають, але на дорогу не виходять', () => {
  const w = world(), life = createScenes(w, { seed: 4 }), kinds = new Set(life.scenes.map(q => q.kind)), o = {}; for (const k of KINDS) assert.ok(kinds.has(k), 'немає: ' + k); assert.equal(life.scenes.filter(q => q.nest).length, roads.wayside.filter(q => q.id === 'stork_pole').length);
  for (const q of life.scenes) for (let i = 0; i < 40 * 30; i++) { const t = i * F, s = q.s - 60 + t * 3; net.at(s, o); life.update(F, { x: o.x, z: o.z, speed: 12 }, a => { if (a.home !== q || a.home.fixed) return; const p = net.project(a.x, a.z, {}); if (p && Math.abs(p.lat) < 7.5) assert.fail(`${a.kind} на дорозі: ${p.lat.toFixed(1)}`); if (net.landAt(a.x, a.z) === 2 || roads.rivers.shore(a.x, a.z) < 0) assert.fail(a.kind + ' у воді'); if (![a.x, a.y, a.z, a.neck, a.head, a.yaw, a.phase, a.amp].every(Number.isFinite)) assert.fail(a.kind + ': не число'); }); }
});
test('вантажівка з\'їхала з дороги просто в череду – тварини розходяться, перетину немає', () => {
  const w = world(), P = {}; for (const kind of ['cow', 'goat', 'horse', 'goose', 'dog']) {
    const life = createScenes(w, { seed: 9 }), q = life.scenes.find(v => v.kind === kind), cab = { x: 0, z: 0, heading: 0.7, hw: 1.25, hl: 3, speed: 5 }; net.at(q.s + 700, P); for (let i = 0; i < 3; i++) life.update(F, { x: P.x, z: P.z }, () => {}); let met = 0;
    for (let t = -8; t < 8; t += F) { cab.x = q.x - Math.sin(cab.heading) * 5 * t; cab.z = q.z - Math.cos(cab.heading) * 5 * t; life.update(F, { x: cab.x, z: cab.z, speed: 5, parts: [cab, null] }, a => { if (a.home !== q) return; met++; assert.equal(outOf(cab, a.x, a.z, 0.2, {}), 0, kind); }); } assert.ok(met > 100, kind);
  }
});
test('узимку без худоби, гусей і лелек, уночі худоби надворі немає; зблизька ніхто не з\'являється', () => {
  const run = m => { const life = createScenes(world(), { seed: 2, seen: k => seenAt(k) }), o = {}, seen = new Set(), last = new Map(); let i = 0; for (let s = 0; s < L; s += 2, i++) { net.at(s, o); life.update(0.1, { x: o.x, z: o.z, speed: 20, ...m }, a => { seen.add(a.kind + (a.home.nest ? '*' : '')); if (last.get(a) !== i - 1) assert.ok(Math.hypot(a.x - o.x, a.z - o.z) > seenAt(a.kind) - 30, `${a.kind} з'явилася зблизька`); last.set(a, i); }); } return seen; };
  assert.deepEqual([...run({ snow: 1 })].sort(), ['cat', 'dog', 'roe']); const night = run({ hours: 23 }); assert.ok(night.has('stork*'), [...night].join()); for (const k of ['cow', 'goat', 'horse', 'goose', 'dog', 'stork']) assert.ok(!night.has(k), k); assert.ok(run({}).size >= 8);
});
for (const id of ['low', 'medium']) test(`createFauna, ${id}: коло кільцем без помилок, видимих сіток небагато, dispose прибирає все`, () => {
  const scene = new THREE.Scene(), w = world(), f = createFauna({ scene, world: w, quality: QUALITY[id], seed: 5, soon: 0 }), o = {}, me = { on: true, s: 0, lat: 1.875, tail: 1.875, dir: 1, v: 20, front: 3, rear: 15.2, hw: 1.25, parts: null }; let most = 0, sum = 0, n = 0, herd = 0;
  for (let s = 0; s < L; s += 2) { me.s = s; net.at(s, o); f.update(0.1, { x: o.x, z: o.z, speed: 20, hours: 11, player: me }); const on = f.flock.meshes.filter(m => m.visible); if (id === 'low') assert.ok(on.every(m => m.name.endsWith(':lo'))); most = Math.max(most, on.length); sum += on.length; n++; if (f.blocks().length) herd++; for (const m of on) assert.ok(m.instanceMatrix.array.subarray(0, m.count * 16).every(Number.isFinite), m.name); }
  assert.ok(most <= 6, 'сіток щонайбільше ' + most); assert.ok(sum / n < 2.5, 'у середньому ' + sum / n); assert.ok(herd > 20, 'череда не перейшла'); f.dispose(); assert.equal(scene.children.length, 0);
});
