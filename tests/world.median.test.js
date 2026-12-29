// Дороги 2 + 2: полотно розсунуто, речі відсунуто разом із краєм, у смугах нічого не стоїть, посередині суцільний бар'єр.
import test from 'node:test';
import assert from 'node:assert/strict';
import { REGIONS, createLayout } from '../src/world/layout.js';
import { createColliders } from '../src/world/colliders.js';
import { Props } from '../src/world/props.js';
import { buildRoadside } from '../src/world/roadside.js';
import { furnishVerge } from '../src/world/verge.js';
import { buildRoadGeometries } from '../src/world/roadMesh.js';
import { barriers } from '../src/world/median.js';
import { TAPER } from '../src/world/lanes.js';

const { roads: R, terrain, land } = createLayout('kyiv', { wide: true }), O = {}, P = {}, nop = new Proxy({}, { get: () => () => nop }), face = new Proxy({}, { get: (_, id) => () => ({ a: 1, id }) }), signs = [], solid = [], C = createColliders();
const ctx = { roads: R, terrain, land, colliders: { ...C, add(...a) { solid.push(a); return C.add(...a); } }, props: new Props(), decals: nop, wires: nop, city: nop, signs: { add: (r, x, y, z, h) => signs.push({ id: r.id, x, z, h }) }, atlas: { face }, lamps: [], pools: [], heads: [], smoke: [], fires: [] };
buildRoadside(ctx); furnishVerge(ctx, []); const full = barriers(R);

test('відступи: at і nearestRing обернені, справжній відступ більший рівно на розширення', () => {
  assert.equal(R.spans.length, 2); let wide = 0;
  for (let s = 3; s < R.L; s += 11) { const e = R.edgeAt(s); if (e > 4.3) wide++; if (R.hubAt(s)) continue; for (const lat of [-11, -6, -1.9, 1.9, 6, 11]) { R.at(s, lat, O); const q = R.nearestRing(O.x, O.z); assert.ok(Math.abs(q.lat - lat) < 0.02, `s ${s}: ${q.lat} замість ${lat}`); assert.ok(Math.abs(q.off - lat - Math.sign(lat) * R.edgeAt(q.s)) < 0.02); } }
  assert.ok(wide * 11 > 3000, `${wide * 11} м`);
});
test('асфальт на обох половинах, висота рівна, потік і маршрут їдуть правою смугою', () => {
  const N = R.network, l = {};
  for (const q of full) for (let s = q.s0 + 5; s < q.s1; s += 23) for (const dir of [1, -1]) {
    N.lane(s, dir, l); assert.ok(l.inner !== null); for (const off of [l.lat, l.inner]) { R.axisAt(s, off, O); assert.equal(R.surfaceKind(O.x, O.z), 'asphalt'); assert.ok(Math.abs(R.ribbonHeight(O.x, O.z) - O.y) < 0.02); N.project(O.x, O.z, P); assert.ok(Math.abs(P.lat - off) < 0.02); assert.ok(Math.abs(R.nearestRoad(O.x, O.z).lateral - off) < 0.02); }
    R.at(s, dir * 1.875, O); R.axisAt(s, l.lat, P); assert.ok(Math.hypot(O.x - P.x, O.z - P.z) < 0.01);
  }
  const a = R.at(full[0].s0 + 50, 2, {}), b = R.at(full[0].s1 - 50, 2, {}), way = R.route(a, b).points; for (let i = 0; i < way.length; i += 2) { const q = R.nearestRing(way[i], way[i + 1]); assert.ok(Math.abs(q.lat - 1.875) < 0.1, `маршрут: ${q.lat} на s ${q.s}`); }
});
test('у смугах і на узбіччі ближче метра від краю нічого твердого, крім бар\'єра', () => {
  const bad = []; for (const [x, z, hw, hl, h, kind] of solid) { const q = R.nearestRing(x, z, 60); if (!q || !(R.edgeAt(q.s) > 0) || Math.abs(q.off) < 0.05) continue; if (q.dist - (hl < 1 ? Math.max(hw, hl) : 0) < 5.2) bad.push([kind, Math.round(q.s), +q.off.toFixed(1)]); } assert.deepEqual(bad.slice(0, 5), []);
});
test('бар\'єр суцільний від переходу до переходу, поза відрізками його немає', () => {
  const own = solid.map(a => ({ a, q: { ...R.nearestRing(a[0], a[1], 60) } })).filter(({ a, q }) => a[5] === 'barrier' && Math.abs(q.off) < 0.05).map(({ a, q }) => [q.s, a[3]]).sort((p, q) => p[0] - q[0]);
  for (const b of full) { const m = own.filter(([s]) => s > b.s0 - 1 && s < b.s1 + 1); let at = b.s0; for (const [s, l] of m) { assert.ok(s - l < at + 0.3, `щілина перед s ${s}`); at = s + l; } assert.ok(at > b.s1 - 0.3); }
  assert.ok(own.every(([s]) => full.some(b => s > b.s0 && s < b.s1)));
});
test('знаки: 4.7 перед кожним бар\'єром, початок і кінець другої смуги', () => { for (const [id, n] of [['passRight', 4], ['laneStart', 4], ['laneEnd', 4]]) assert.equal(signs.filter(q => q.id === id).length, n, id); });
test('сітка: у полотна немає ні щілин, ні накладень', () => {
  const at = new Map(); for (const g of buildRoadGeometries(R)) { const p = g.attributes.position, a = g.attributes.aRoad; for (let i = 0; i < p.count; i++) { if (a.getW(i) > 1.5) continue; const q = R.nearestRing(p.getX(i), p.getZ(i), 30); if (!q || !(R.edgeAt(q.s) > 4.3)) continue; assert.ok(Math.abs(Math.abs(a.getX(i)) - (Math.abs(q.off) > 4.4 ? q.dist : 0)) < 0.05 || Math.abs(q.off) < 4.4 || Math.abs(q.off) > 10.5, `${q.off}: ${a.getX(i)}`); const k = Math.round(q.off * 100); at.set(k, (at.get(k) ?? 0) + 1); } }
  for (const v of [-1035, -435, 0, 435]) assert.ok([...at.keys()].some(k => Math.abs(k - v) < 30), `немає вершин на ${v}`);
});
test('вимкнено: полотно 1 + 1 на всіх картах, а з увімкненим поза широкими відрізками не зсувається жодна точка', () => {
  for (const id of Object.keys(REGIONS)) {
    const A = createLayout(id, { wide: false }), B = createLayout(id, { wide: true }), Q = A.roads, a = {}, b = {}; assert.equal(Q.spans.length, 0, id); assert.equal(B.roads.spans.length, (REGIONS[id].lanes ?? []).length, id); assert.equal(Q.L, B.roads.L);
    const near = s => B.roads.spans.some(q => { const d = (((s - q.s0) % Q.L) + Q.L) % Q.L; return d < q.s1 - q.s0 + 70 || d > Q.L - 70; });
    for (let s = 1; s < Q.L; s += 9) {
      assert.equal(Q.edgeAt(s), 0); Q.at(s, 0, a); const x = a.x, z = a.z, c = Math.cos(a.h), n = Math.sin(a.h), skip = near(s);
      for (const lat of [-14, -5, -1.875, 1.875, 5, 14]) {
        Q.at(s, lat, a); assert.ok(Math.abs(a.x - x - c * lat) < 1e-9 && Math.abs(a.z - z + n * lat) < 1e-9, `${id} ${s}`); const q = Q.nearestRing(a.x, a.z, 60); assert.equal(q.off, q.lat); if (skip) continue;
        B.roads.at(s, lat, b); assert.ok(a.x === b.x && a.y === b.y && a.z === b.z, `${id} ${s} ${lat}`); assert.equal(Q.surfaceKind(a.x, a.z), B.roads.surfaceKind(a.x, a.z), `${id} ${s} ${lat}`); assert.equal(Q.ribbonHeight(a.x, a.z), B.roads.ribbonHeight(a.x, a.z)); assert.equal(Q.nearestRoad(a.x, a.z).lateral, B.roads.nearestRoad(a.x, a.z).lateral);
      }
    }
    if (B.roads.spans.length) continue; const g = buildRoadGeometries(Q), k = buildRoadGeometries(B.roads); assert.equal(g.length, k.length); g.forEach((m, i) => assert.deepEqual(m.attributes.position.array, k[i].attributes.position.array, id));
  }
});
