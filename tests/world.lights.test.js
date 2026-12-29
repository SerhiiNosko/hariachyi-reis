// Світлофори: на вузлі в кожного плеча свої лампи й свій стан, решта плечей від нього не залежить.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLayout, REGIONS } from '../src/world/layout.js';
import { createColliders } from '../src/world/colliders.js';
import { Props } from '../src/world/props.js';
import { buildRoadside } from '../src/world/roadside.js';
import { lightHeads } from '../src/world/effects.js';

const nop = new Proxy({}, { get: () => () => nop }), face = new Proxy({}, { get: () => () => ({ a: 1, u0: 0, u1: 1, v0: 0, v1: 1 }) });
function lamps(id) {
  const { roads, terrain, land } = createLayout(id), ctx = { roads, terrain, land, colliders: createColliders(), props: new Props(), decals: nop, wires: nop, city: nop, signs: { add() {} }, atlas: { face }, lamps: [], pools: [], heads: [], smoke: [], fires: [] };
  buildRoadside(ctx); return { roads, heads: ctx.heads };
}

for (const id of Object.keys(REGIONS)) test(`світлофори ${id}: у кожного плеча вузла дві стійки, і видно їх тому, хто з цього плеча під'їжджає`, () => {
  const { roads, heads } = lamps(id), known = new Set();
  for (const j of roads.network.junctions.filter(q => q.light)) for (const a of j.arms) {
    const own = heads.filter(h => h.id === a.id), out = [-Math.sin(a.a), -Math.cos(a.a)]; known.add(a.id);
    assert.equal(own.length, 6, `${a.id}: лінз ${own.length}`); assert.deepEqual(own.map(h => h.k).sort(), [0, 0, 1, 1, 2, 2]);
    for (const h of own) {
      assert.ok(Math.sin(h.h) * out[0] + Math.cos(h.h) * out[1] > 0.8, `${a.id}: лінза дивиться не на під'їзд`); assert.ok((h.x - j.x) * out[0] + (h.z - j.z) * out[1] > 8, `${a.id}: стійка не на своєму плечі`); assert.ok(!h.cross, `${a.id}: колір береться з іншого плеча`);
    }
  }
  for (const c of roads.controls) if (c.kind === 'light' && !c.hub) { known.add(c.id); assert.ok(heads.some(h => h.id === c.id), c.id); }
  for (const h of heads) assert.ok(known.has(h.id), `зайва лампа ${h.id}`);
});

test('стан одного плеча не міняє ламп інших', () => {
  const { heads } = lamps('east'), H = lightHeads(heads), C = H.mesh.instanceColor.array, lit = id => heads.map((h, i) => [h, i]).filter(([h, i]) => h.id === id && Math.max(C[i * 3], C[i * 3 + 1], C[i * 3 + 2]) > 1).map(([h]) => h.k);
  const arms = ['in', 'ahead', 'out', 'back'].map(k => 'x_poltava:' + k); arms.forEach((a, i) => H.set(a, i < 2 ? 'green' : 'red'));
  assert.deepEqual(arms.map(lit), [[2, 2], [2, 2], [0, 0], [0, 0]]); H.set(arms[0], 'yellow'); assert.deepEqual(arms.map(lit), [[1, 1], [2, 2], [0, 0], [0, 0]]);
  H.set('kharkiv_rymarska', 'green'); assert.deepEqual([...new Set(lit('kharkiv_rymarska'))].sort(), [0, 2], 'світлофор без вузла: поперечна вулиця навпаки');
});
