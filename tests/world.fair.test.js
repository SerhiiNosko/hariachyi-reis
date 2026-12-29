// Ярмарок у селі: ділянка є в кожному селі, решта села від неї не зсувається, прилавки далеко від дороги, усе прибирається.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createCity } from '../src/world/city.js';
import { createColliders } from '../src/world/colliders.js';
import { HALF, createFair, fairPlan, fairsOf } from '../src/world/fair.js';
import { createLayout } from '../src/world/layout.js';
import { Props } from '../src/world/props.js';
import { buildRoadside } from '../src/world/roadside.js';
import { buildSettlements } from '../src/world/settlement.js';
import { situationPlaces } from '../src/world/works.js';

const nop = new Proxy({}, { get: () => () => nop }), mat = new THREE.MeshBasicMaterial();
function village(id, fair) {
  const { roads: R, terrain, land } = createLayout(id), labels = [], face = new Proxy({}, { get: (_, k) => a => ({ a: 1, id: k, arg: a }) }); if (!fair) for (const z of R.zones) delete z.fair;
  const ctx = { roads: R, terrain, land, colliders: createColliders(), props: new Props(), decals: nop, wires: nop, city: createCity(), atlas: { face }, lamps: [], pools: [], heads: [], smoke: [], fires: [], signs: { add(r, x, y, z) { if (r.id === 'label') labels.push([r.arg, x, y, z].join()); } } };
  Object.assign(ctx, buildRoadside(ctx)); return { R, terrain, ctx, labels, ...buildSettlements(ctx) };
}
const key = q => `${q.x.toFixed(3)},${q.z.toFixed(3)}`;
for (const id of ['east', 'kremenchuk']) test(`ярмарок ${id}: у кожному селі, на рівному, далеко від вузлів; крім двох садиб нічого не зсунулося`, () => {
  const A = village(id, false), B = village(id, true), { R, terrain, ctx } = B, F = fairsOf(R.zones, R.L), N = R.network, near = (l, s, d) => l.some(t => Math.abs(R.wrapD(t.s, s)) < (t.half ?? 0) + d), o = {}, hit = [];
  assert.equal(F.length, R.map.villages.filter(v => v.fair).length); assert.ok(F.length >= (id === 'east' ? 6 : 2)); assert.deepEqual(situationPlaces(R)('fair'), F.map(({ s, dir }) => ({ s, dir })));
  const now = new Set(B.homes.map(key)), was = A.homes.filter(h => !now.has(key(h))); assert.equal(B.homes.length + was.length, A.homes.length, 'нових садиб немає'); assert.ok(was.length <= F.length * 2, `${was.length}`);
  for (const h of was) { const q = R.nearestRing(h.x, h.z, 60); assert.ok(F.some(f => Math.abs(R.wrapD(q.s, f.s)) < HALF + 11 && q.lat * f.dir > 0)); }
  assert.deepEqual(B.labels, A.labels); assert.deepEqual(B.schools.map(key), A.schools.map(key)); assert.deepEqual(B.houses.map(key), A.houses.map(key));
  for (const f of F) {
    assert.ok(!near(N.controls, f.s, 60) && !near(N.stops, f.s, 60) && !near(N.bridges, f.s, 60) && !R.nearBranch(f.s, 60), `${f.name.uk}`); for (const v of [-HALF, 0, HALF]) assert.equal(N.at((f.s + v + R.L) % R.L, o).limitKmh, 50);
    let lo = 1e9, hi = -1e9; const p = fairPlan(f, R.L); for (let v = -20; v <= 20; v += 4) for (const lat of [12.5, 17, 20]) { R.at((f.s + v + R.L) % R.L, lat * f.dir, o); const y = terrain.heightAt(o.x, o.z); lo = Math.min(lo, y); hi = Math.max(hi, y); const n = ctx.colliders.near(o.x, o.z, 0.3, hit); assert.ok(!hit.slice(0, n).some(c => { const dx = o.x - c.x, dz = o.z - c.z, cs = Math.cos(c.heading), sn = Math.sin(c.heading); return Math.abs(dx * cs - dz * sn) < c.hw && Math.abs(dx * sn + dz * cs) < c.hl; }), `${f.name.uk}: на ділянці щось стоїть`); } assert.ok(hi - lo < 1.9, `${f.name.uk}: ${hi - lo}`);
    for (const t of [...p.stalls, ...p.tables, ...p.people]) assert.ok(t.lat * f.dir > 12); for (const c of p.cars) assert.ok(c.lat * f.dir - 2.35 > p.edge, 'машина не виступає до дороги');
  }
});
test('вигляд ярмарку: у межах ціни на кожній якості й зникає без сліду', () => {
  const { roads: R, terrain } = createLayout('kremenchuk'), [f] = fairsOf(R.zones, R.L);
  for (const [id, max, folk, stalls] of [['high', 6000 - 5 * 600, 5, 5], ['medium', 3000 - 2 * 600, 2, 5], ['low', 1200, 0, 3]]) {
    const root = new THREE.Group(), C = createColliders(), Q = createFair({ roads: R, terrain, colliders: C, material: mat, root, quality: { id, shadows: id !== 'low' } }); Q.set({ id: 'fair', ...f }); const n = Q.mesh.geometry.index.count / 3; assert.ok(n < max, `${id}: ${n}`); assert.equal(Q.crew.list.length, folk); assert.equal(C.count, stalls);
    for (const t of Q.crew.list) assert.ok(Math.abs(R.nearestRing(t.x, t.z, 40).lat) > 12); const m = Q.mesh; Q.set({ id: 'fair', ...f }); assert.equal(Q.mesh, m); Q.set({ id: 'bump', s: 100, dir: 1 }); assert.equal(Q.mesh, null); assert.equal(C.count, 0); assert.ok(!root.children.some(c => c.name === 'fair')); Q.dispose();
  }
});
