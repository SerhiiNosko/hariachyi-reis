// Дорожні ситуації: де вони можуть бути, і вигляд дорожніх робіт – що стоїть, що тверде, що падає й чи все прибирається.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createColliders } from '../src/world/colliders.js';
import { lightHeads } from '../src/world/effects.js';
import { createKnock } from '../src/world/knock.js';
import { REGIONS, createLayout } from '../src/world/layout.js';
import { SignMesh } from '../src/world/signs.js';
import { FACES, createWorks, situationPlaces, worksPlan } from '../src/world/works.js';

const face = new Proxy({}, { get: () => () => ({ a: 1, u0: 0.1, u1: 0.2, v0: 0.1, v1: 0.2 }) }), mat = new THREE.MeshBasicMaterial();
function make(id, q) {
  const { roads, terrain } = createLayout(id), colliders = createColliders(), knock = createKnock(terrain), signs = new SignMesh(), root = new THREE.Group(), lamps = [1, -1].flatMap(d => [0, 1, 2].map(k => ({ id: 'works:' + d, k, x: 0, y: -500, z: 0, h: 0 })));
  signs.add(face.x(), 1, 2, 3, 0, 1); signs.reserve(FACES); signs.mesh(mat); const heads = lightHeads(lamps); return { roads, terrain, colliders, knock, signs, root, heads, works: createWorks({ roads, terrain, colliders, knock, signs, atlas: { face }, heads, material: mat, root, quality: { id: q, shadows: q !== 'low', trees: 1 } }) };
}
const zone = (s, dir, len = 130) => ({ id: 'works', s, dir, s0: s - len / 2, s1: s + len / 2, lat: 1.875 * dir, limitKmh: 50 });

for (const id of Object.keys(REGIONS)) test(`місця ${id}: роботи далеко від вузлів, дворів, зупинок, мостів і міст, обидва напрямки`, () => {
  const { roads: R } = createLayout(id), at = situationPlaces(R), W = at('works'), o = {}, far = (list, s, d) => list.every(t => Math.abs(R.wrapD(t.s, s)) >= (t.half ?? 0) + d); assert.ok(W.length > 40, `${W.length}`); assert.equal(at('works'), W);
  for (const { s, both } of W) { assert.ok(far(R.network.controls, s, 250) && far(R.network.stops, s, 150) && far(R.network.bridges, s, 100) && far(R.network.towns, s, 100) && far(R.branches.map(f => ({ s: f.s })), s, 250), `${s}`); assert.equal(R.edgeAt(s), 0); assert.equal(R.network.at(s, o).limitKmh, 90); if (both) assert.ok(far(R.network.controls, s, 350)); }
  for (const k of ['works', 'bump', 'wedding']) for (const d of [1, -1]) assert.ok(at(k).some(q => q.dir === d), `${k} ${d}`); assert.deepEqual(at('fog'), []); assert.deepEqual(at('toString'), []);
});

test('поділ ділянки однаковий для обох напрямків і не виходить за стоп-лінії', () => {
  for (const len of [80, 110, 130, 160]) { const p = worksPlan({ s0: 10, s1: 10 + len, dir: 1, lat: 1.875 }, 5000), q = worksPlan({ s0: 10, s1: 10 + len, dir: -1, lat: -1.875 }, 5000); assert.ok(0 < p.open && p.open < p.from && p.from + 14 < p.to && p.to < p.close && p.close < p.len, `${len}`); assert.equal(p.at(0), 10); assert.equal(q.at(0), 10 + len); assert.equal(q.side, -1); }
  assert.equal(worksPlan({ s0: 4950, s1: 30, dir: 1 }, 5000).len, 80);
});

for (const dir of [1, -1]) test(`роботи, закрито смугу ${dir}: проїзд вільний, тверде лише на закритій смузі, усе прибирається`, () => {
  const { roads: R, colliders: C, knock: K, signs, root, heads, works } = make('kremenchuk', 'high'), s = 10200, near = [], o = {}; assert.equal(works.mesh, null); const p0 = signs.out.geometry.attributes.position.array.slice();
  works.set(zone(s, dir)); const p = works.plan, geo = works.mesh.geometry; assert.ok(geo.index.count / 3 < 6000 - 2 * 707, `трикутників ${geo.index.count / 3}`); assert.equal(C.count, 3); assert.equal(works.crew.length, 2);
  for (let v = -20; v <= p.len + 20; v += 1) for (const lat of [-0.4, -1.9, -3.2]) { R.at(p.at(v), p.side * lat, o); assert.equal(C.near(o.x, o.z, 0.15, near), 0, `на вільній смузі ${v} ${lat}`); assert.equal(K.near(o.x, o.z, 0.15, near), 0, `конус на вільній смузі ${v} ${lat}`); }
  for (const c of works.solid) { const r = R.nearestRing(c.x, c.z, 20); assert.equal(Math.sign(r.lat), dir); assert.ok(Math.abs(r.lat) > 0.7 && Math.abs(r.lat) < 4); }
  const w = works.crew.map(m => R.nearestRing(m.x, m.z, 20)); for (const q of w) assert.ok(Math.sign(q.lat) === dir && Math.abs(R.wrapD(q.s, s)) < p.len / 2);
  // світлофори: по три лінзи на своєму боці, обличчям до того, хто під'їжджає
  const M = new THREE.Matrix4(), P = new THREE.Vector3(); [1, -1].forEach((d, i) => { for (let k = 0; k < 3; k++) { heads.mesh.getMatrixAt(i * 3 + k, M); P.setFromMatrixPosition(M); const q = R.nearestRing(P.x, P.z, 20), h = d > 0 ? q.h : q.h + Math.PI, e = M.elements; assert.ok(q.lat * d > 5.5 && q.lat * d < 7, `лампа ${d}`); assert.ok(e[8] * Math.sin(h) + e[10] * Math.cos(h) > 0.99); assert.ok(Math.abs(R.wrapD(q.s, s - d * p.len / 2)) < 7); } });
  const shown = signs.out.geometry.attributes.position.array; let n = 0; for (let i = 4; i < 4 + FACES * 4; i++) if (shown[i * 3 + 1] > -400) n++; assert.ok(n / 4 >= 12 && n / 4 <= FACES, `знаків ${n / 4}`); assert.deepEqual(shown.slice(0, 12), p0.slice(0, 12), 'сталі знаки не зачеплено');
  const mesh = works.mesh; works.set(zone(s, dir)); assert.equal(works.mesh, mesh, 'та сама ділянка – нічого не робимо'); const items = K.items.length; assert.ok(items > 20);
  // конус падає м'яко й устає
  const c = K.items.find(t => t.kind === 'cone'), hit = { x: c.x, z: c.z, heading: c.h, hw: 1.25, hl: 3, speed: 8 }, got = []; K.on(e => got.push({ kind: e.kind, soft: e.soft, mass: e.mass })); for (let i = 0; i < 80; i++) K.update(1 / 30, i < 3 ? hit : null); assert.ok(got.length && got.every(e => e.soft && e.kind === 'cone' && e.mass === 2)); K.reset(); assert.equal(K.down, 0);
  works.set({ ...zone(s + 900, dir) }); assert.equal(K.items.length, items); assert.equal(C.count, 3); works.set(null); assert.equal(K.items.length, 0); assert.equal(C.count, 0); assert.equal(C.near(o.x, o.z, 400, near), 0); assert.equal(works.mesh, null); assert.ok(!root.children.some(m => m.name === 'works')); assert.deepEqual(shown.slice(0, 12), p0.slice(0, 12)); for (let i = 4; i < shown.length / 3; i++) assert.ok(shown[i * 3 + 1] < -400, 'тимчасовий знак лишився');
  works.set({ id: 'bump', s, dir }); works.set({ id: 'works', s, dir }); assert.equal(works.on, null, 'без розмірів від потоку нічого не ставимо');
});

test('на medium удвічі легше, на low немає ні робітників, ні катка', () => {
  const tri = q => { const w = make('kremenchuk', q).works; w.set(zone(10200, 1)); return { n: w.mesh.geometry.index.count / 3, crew: w.crew.length, solid: w.solid.length }; }, m = tri('medium'), l = tri('low'); assert.ok(m.n + 2 * 707 < 3700, `${m.n}`); assert.ok(l.n < 1800, `${l.n}`); assert.equal(l.crew, 0); assert.equal(l.solid, 2); assert.equal(m.crew, 2);
});

test('робітники відходять, коли вантажівка заїхала на закриту смугу, і повертаються до роботи', () => {
  const { roads: R, works } = make('kremenchuk', 'medium'); works.set(zone(10200, 1)); const m = works.crew[0], q = R.nearestRing(m.x, m.z, 20), o = R.at(q.s - 10, q.lat, {}), box = { x: o.x, z: o.z, heading: o.h, speed: 6 }, f = new THREE.Vector3(o.x, o.y, o.z);
  for (let i = 0; i < 40; i++) works.update(1 / 30, f, box); assert.ok(m.k > 0.95); for (let i = 0; i < 90; i++) works.update(1 / 30, f, { ...box, speed: 0 }); assert.ok(m.k < 0.05); R.at(q.s - 10, -q.lat, o); for (let i = 0; i < 30; i++) works.update(1 / 30, f, { ...box, x: o.x, z: o.z }); assert.ok(m.k < 0.05, 'на своїй смузі нікого не лякаємо');
});
