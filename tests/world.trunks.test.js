// Дерева в садах і вздовж дороги не стоять там, де їдуть: під'їзди, бічні дороги, двори, кільце.
import test from 'node:test'; import assert from 'node:assert/strict';
import { addTrunks, createColliders } from '../src/world/colliders.js'; import { createLayout } from '../src/world/layout.js'; import { plantTrees } from '../src/world/plants.js'; import { Props } from '../src/world/props.js'; import { buildRoadside } from '../src/world/roadside.js'; import { buildSettlements } from '../src/world/settlement.js'; import { placeWayside } from '../src/world/wayside.js';
const { roads: R, terrain, land } = createLayout('east'), nop = new Proxy({}, { get: () => () => nop }), face = new Proxy({}, { get: () => () => ({ a: 1 }) }), ctx = { roads: R, terrain, land, colliders: createColliders(), props: new Props(), decals: nop, wires: nop, city: nop, signs: { add() {} }, atlas: { face }, lamps: [], pools: [], heads: [], smoke: [], fires: [] };
Object.assign(ctx, buildRoadside(ctx)); const towns = buildSettlements(ctx); placeWayside(ctx, towns.taken, towns.garden);

test('стовбури не ближче 6 м до осі під\'їздів і бічних доріг, не у дворах і не біля полотна', () => {
  const garden = towns.garden.filter(([x, z]) => !R.onBranch(x, z)), wood = plantTrees(R, terrain, land, 17000, () => false, garden), hard = []; assert.ok(garden.length < towns.garden.length && garden.length > towns.garden.length * 0.9, `${garden.length} з ${towns.garden.length}`);
  addTrunks({ add: (x, z) => hard.push([x, z]) }, R, wood); assert.ok(hard.length > 1000);
  for (const [x, z] of hard) { const r = R.nearestRing(x, z, 40); assert.ok(!r || r.dist >= 10.5, `${x | 0}, ${z | 0}: ${r?.dist.toFixed(1)} м від осі`); for (const f of R.branches) { const { u, b } = R.local(f, x, z); assert.ok(!(b > 0 && b < f.len + 5 && Math.abs(u) < 6), `${x | 0}, ${z | 0}: ${u.toFixed(1)} м від осі ${f.id}`); assert.ok(!f.yard || !R.inYard(u, b), `у дворі ${f.id}`); } }
});
