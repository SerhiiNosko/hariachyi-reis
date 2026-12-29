// Дрібна пригода на узбіччі й прикраси весільної колони: смуга вільна, усе прибирається, ціна в межах.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { bumpPlan, createBump } from '../src/world/bump.js';
import { createKnock } from '../src/world/knock.js';
import { createLayout } from '../src/world/layout.js';
import { createWeddingDecor, decorGeometry, skin } from '../src/world/wedding.js';
import { situationPlaces } from '../src/world/works.js';
import { CARS } from '../src/traffic/models/car.js';

const mat = new THREE.MeshBasicMaterial(), tris = g => (g.index ? g.index.count : g.attributes.position.count) / 3;
const make = (id, q) => { const { roads, terrain } = createLayout(id), knock = createKnock(terrain), root = new THREE.Group(); return { roads, terrain, knock, root, bump: createBump({ roads, terrain, knock, material: mat, root, quality: { id: q, shadows: q !== 'low' } }) }; };

test('план пригоди: машини й люди за edge, на узбіччі; усе між s0 і s1; для обох напрямків – дзеркально, і через нуль кільця', () => {
  for (const L of [5000, 21059]) for (const s of [3, 900, L - 2]) for (const dir of [1, -1]) {
    const p = bumpPlan({ s, dir }, L), wrap = d => ((d % L) + 1.5 * L) % L - L / 2, len = wrap(p.s1 - p.s0); assert.ok(len > 40 && len < 60, `${len}`); assert.equal(p.dir, dir);
    for (const q of [p.front, p.rear, p.patrol]) { const c = Math.cos(q.turn), n = Math.abs(Math.sin(q.turn)); assert.ok(q.lat * dir - 0.97 * c - 2.2 * n >= p.edge, `край ${q.lat}`); assert.ok(q.lat * dir + 0.97 * c - 2.2 * n < 6.6); assert.ok(wrap(q.s - p.s0) > 2 && wrap(p.s1 - q.s) > 2); }
    for (const q of [...p.people, p.sign]) { assert.ok(q.lat * dir > p.edge + 0.3); assert.ok(wrap(q.s - p.s0) > 0.4 && wrap(p.s1 - q.s) > 0.4); }
    assert.ok(wrap(p.rear.s - p.sign.s) * dir > 30, 'знак – не ближче 30 м за машинами'); assert.ok(wrap(p.front.s - p.rear.s) * dir > 4.4, 'кузови не один в одному');
  }
});
for (const id of ['east', 'kremenchuk']) test(`пригода ${id}: на кожному якості малюється, у межах ціни, і зникає без сліду`, () => {
  for (const q of ['high', 'medium', 'low']) {
    const W = make(id, q), { roads: R, bump: B, knock: K, root } = W, before = K.items.length, places = situationPlaces(R)('bump'), o = {};
    for (const place of [places[0], places[places.length >> 1], places.find(t => t.dir === -1)]) {
      B.set({ id: 'bump', ...place }); assert.equal(K.items.length, before + 1); const m = B.mesh; B.set({ id: 'bump', ...place }); assert.equal(B.mesh, m, 'те саме місце – не перебудовуємо'); assert.ok(tris(m.geometry) < (q === 'high' ? 700 : 600), `${tris(m.geometry)}`);
      const P = m.geometry.attributes.position; for (let i = 0; i < P.count; i++) assert.ok(Number.isFinite(P.getX(i) + P.getY(i) + P.getZ(i)));
      assert.equal(B.crew.list.length, q === 'low' ? 2 : 3); for (const t of B.crew.list) { const r = R.nearestRing(t.x, t.z, 20); assert.ok(r.lat * place.dir > 4.9, `${r.lat}`); assert.ok(Math.abs(t.y - W.terrain.heightAt(t.x, t.z)) < 0.01); }
      // люди відходять від тягача далі від дороги й вертаються
      const a = B.crew.list[0]; R.at(R.nearestRing(a.x, a.z, 20).s, 0, o); const focus = { x: a.x, y: a.y, z: a.z }, h = Math.atan2(-a.sx, -a.sz); assert.ok(a.sx * (a.x - o.x) + a.sz * (a.z - o.z) > 0, 'відступає від осі');
      for (let i = 0; i < 40; i++) B.update(0.05, focus, { x: a.x - a.sx * 6, z: a.z - a.sz * 6, heading: h, speed: 5 }, false); assert.ok(a.k > 0.95); for (let i = 0; i < 90; i++) B.update(0.05, focus, null, true); assert.ok(a.k < 0.05);
    }
    B.set(null); assert.equal(K.items.length, before); assert.equal(root.children.filter(c => c.name === 'bump').length, 0); B.set({ id: 'works', s: 100, dir: 1 }); assert.equal(B.mesh, null); B.set({ id: 'bump', s: NaN, dir: 1 }); assert.equal(B.mesh, null); B.dispose(); assert.ok(!root.children.some(c => c.visible && c.isMesh && c.count > 0));
  }
});
test('весільні прикраси: лежать на кузові, не ширші за дзеркала, у межах ціни', () => {
  for (const kind of Object.keys(CARS)) for (const lead of [false, true]) for (const fine of [false, true]) {
    const g = decorGeometry(kind, lead, fine), P = g.attributes.position, c = CARS[kind], top = skin(c); g.computeBoundingBox(); assert.ok(g.boundingBox.max.x < 1.05 && g.boundingBox.min.x > -1.05); assert.ok(g.boundingBox.min.y > 0.5 && g.boundingBox.max.y < 2.2);
    for (let i = 0; i < P.count; i++) { const d = P.getZ(i) + c.L / 2; if (d < 1 || d > c.cowl - 0.15 || Math.abs(P.getX(i)) > 0.6) continue; assert.ok(P.getY(i) > top(d, P.getX(i)) - 0.01, `${kind}: стрічка під капотом на ${d.toFixed(2)}`); } g.dispose();
  }
  for (const [q, max] of [['high', 3900], ['medium', 2000], ['low', 2000]]) {
    const root = new THREE.Group(), D = createWeddingDecor({ root, quality: { id: q, shadows: q !== 'low' } }), M = new THREE.Matrix4(); D.begin(); D.end(); assert.equal(root.children.length, 0, 'без весілля – нічого в сцені');
    D.begin(); ['car', 'car2', 'car', 'car2', 'car'].forEach((k, i) => assert.ok(D.add(M, k, i))); assert.equal(D.add(M, 'truck', 5), false); assert.equal(D.add(M, 'constructor', 5), false); D.end();
    const on = root.children.filter(m => m.visible); assert.ok(on.length <= 3); const n = on.reduce((a, m) => a + tris(m.geometry) * m.count, 0); assert.ok(n <= max, `${q}: ${n}`); D.begin(); D.end(); assert.ok(root.children.every(m => !m.visible)); D.dispose(); assert.equal(root.children.length, 0);
  }
});
