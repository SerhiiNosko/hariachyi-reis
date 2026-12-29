// Дороги вільні: жодна стіна на жодній карті не ближче ніж 1 м до краю асфальту – ні траси, ні бічної дороги, ні під'їзду, ні плеча перехрестя.
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import test from 'node:test';
import { createCity } from '../src/world/city.js';
import { createColliders } from '../src/world/colliders.js';
import { REGIONS, createLayout } from '../src/world/layout.js';
import { Props } from '../src/world/props.js';
import { buildRoadside } from '../src/world/roadside.js';
import { ASPHALT } from '../src/world/roads.js';
import { buildSettlements, onRoad } from '../src/world/settlement.js';
import { buildSites } from '../src/world/sites.js';
import { placeWayside } from '../src/world/wayside.js';

const draft = new URL('../dev/kremenchuk/map.js', import.meta.url); if (!REGIONS.kremenchuk && existsSync(draft)) await import(draft);      // поки карту не перенесено, беремо чернетку
/** Стіни цілого світу без браузера: хати, сараї, панельні будинки, вулиці, корпуси дворів */
function wallsOf(id) {
  const { roads, terrain, land } = createLayout(id), all = [], colliders = createColliders(), add = colliders.add, nop = new Proxy({}, { get: () => () => nop }), face = new Proxy({}, { get: () => () => ({ a: 1, u0: 0, u1: 1, v0: 0, v1: 1 }) });
  colliders.add = (...a) => { if (a[5] === 'building') all.push({ x: a[0], z: a[1], hw: a[2], hl: a[3], h: a[4] }); return add(...a); };
  const ctx = { roads, terrain, land, colliders, props: new Props(), decals: nop, wires: nop, city: createCity(), signs: { add() {} }, atlas: { face }, lamps: [], pools: [], heads: [], smoke: [], fires: [] };
  Object.assign(ctx, buildRoadside(ctx)); const t = buildSettlements(ctx); buildSites(ctx); placeWayside(ctx, t.taken, t.garden); return { roads, all, fences: ctx.fences };
}
/** Від точки до краю асфальту найближчої дороги, м */
function toEdge(roads, x, z) {
  const r = roads.nearestRing(x, z, 30); let e = Math.min(r ? r.dist - ASPHALT : 99, roads.hubGap(x, z));
  for (const f of roads.branches) { const { u, b } = roads.local(f, x, z); e = Math.min(e, Math.hypot(Math.max(0, Math.abs(u) - ASPHALT), Math.max(0, -b, b - f.len))); } return e;
}
for (const id of ['east', 'kremenchuk']) test(`${id}: жодна споруда й жоден паркан не ближче 1 м до краю жодної дороги`, { skip: !REGIONS[id] && 'карти немає' }, () => {
  const { roads, all, fences } = wallsOf(id), bad = []; assert.ok(all.length > (id === 'east' ? 1500 : 100), `споруд ${all.length}`);
  for (const q of all) {
    const c = Math.cos(q.h), s = Math.sin(q.h), n = Math.ceil(q.hw), m = Math.ceil(q.hl); let e = 1e9, at = null;      // уся площа через 2 м, а не лише контур: довгий будинок може накрити дорогу серединою
    for (let i = 0; i <= n; i++) for (let j = 0; j <= m; j++) { const a = (i / n * 2 - 1) * q.hw, b = (j / m * 2 - 1) * q.hl, x = q.x + a * c + b * s, z = q.z - a * s + b * c, d = toEdge(roads, x, z); if (d < e) { e = d; at = [x, z]; } }
    if (e < 1) bad.push(`${(q.hw * 2).toFixed(0)} × ${(q.hl * 2).toFixed(0)} біля ${at.map(v => v.toFixed(0))}: ${e.toFixed(1)} м`);
  }
  for (const q of fences) for (const t of [-1.2, 0, 1.2]) { const e = toEdge(roads, q.x + t * Math.cos(q.h), q.z - t * Math.sin(q.h)); if (e < 1) bad.push(`паркан біля ${q.x.toFixed(0)},${q.z.toFixed(0)}: ${e.toFixed(1)} м`); }
  assert.deepEqual(bad, []);
});

test('західний в’їзд до Харкова: високі квартали обабіч траси видно ще до знака, а вільної дороги до Валок не менше 900 м', () => {
  const { roads, all } = wallsOf('east'), [q] = roads.map.quarters, a = roads.nearestRing(...q.from).s, b = roads.nearestRing(...q.to).s, out = { 1: 0, '-1': 0 };
  for (const h of all) { const r = roads.nearestRing(h.x, h.z, 320); if (r && r.s > a && r.s < b && r.dist > 60 && h.hw > 12 && h.hl >= 6) out[Math.sign(r.lat)]++; } assert.ok(out[1] >= 9 && out[-1] >= 9, JSON.stringify(out));
  const towns = roads.zones.filter(z => z.kind === 'town').sort((x, y) => x.s - y.s), i = towns.findIndex(z => z.centre || Math.abs(roads.wrapD(z.s, a)) < z.half), k = towns[i], n = towns[(i + 1) % towns.length]; assert.ok(roads.wrapD(n.s - n.half, k.s + k.half) >= 900, `${roads.wrapD(n.s - n.half, k.s + k.half)}`);
});

test('західний в’їзд: ряд перед кварталами стоїть увесь, до осі не ближче 14 м', () => {
  const { roads, all } = wallsOf('east'); for (const [kind, near, lat, w = 14] of roads.map.quarters[0].front) {
    const p = roads.at(roads.nearestRing(...near).s, lat, {}), h = all.find(q => Math.hypot(q.x - p.x, q.z - p.z) < 0.5 && Math.abs(q.hw - w / 2) < 0.1); assert.ok(h, `${kind} ${near}`); assert.ok(Math.abs(lat) - h.hl > 14, `${kind} ${lat}`); }
});

test('onRoad: довгий будинок поперек бічної вулиці не проходить, поруч із нею – проходить', () => {
  const { roads } = createLayout('east'), f = roads.branches.find(q => q.id === 'x_poltava:ahead'), put = (u, b, turn) => { const p = f.world(u, b); return onRoad(roads, p.x, p.z, f.heading + turn, 62, 14); };
  assert.ok(put(0, 90, 0)); assert.ok(put(30, 90, 0), 'торець на асфальті'); assert.ok(put(24, 90, 0.6)); assert.ok(!put(44, 110, 0)); assert.ok(put(12, 100, Math.PI / 2)); assert.ok(!put(20, 110, Math.PI / 2));
});
