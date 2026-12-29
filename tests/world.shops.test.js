// Двори цехів: стоять там, де їх чекає карта гри, нічого чужого на них не заходить, автопоїзд заїжджає й виїжджає.
import test from 'node:test';
import assert from 'node:assert/strict';
import { YARD, createRoads } from '../src/world/roads.js';
import { createTerrain, hills } from '../src/world/terrain.js';
import { createColliders } from '../src/world/colliders.js';
import { landUse } from '../src/world/land.js';
import { createCity } from '../src/world/city.js';
import { Props } from '../src/world/props.js';
import { buildSettlements } from '../src/world/settlement.js';
import { buildSites } from '../src/world/sites.js';
import { SHOPS } from '../src/world/shops.js';
import { OBJECTS } from '../src/core/objects.js';
import { createSim, placeSim, stepSim, tractorBox, STEP } from '../src/truck/physics.js';
import { createAutopilot } from '../src/core/autopilot.js';
import { inDock } from '../src/core/trip.js';

const R = createRoads(hills), T = createTerrain(R), shops = R.sites.filter(s => s.kind === 'plant');
/** Забудова околиць і двори без браузера: колайдери справжні, вивіски й дим – заглушки */
const all = [], colliders = createColliders(), add = colliders.add; let from = 'околиця'; colliders.add = (...a) => { const c = add(...a); all.push({ c, from }); return c; };
const labels = [], ctx = { roads: R, terrain: T, land: landUse(R), colliders, props: new Props(), decals: { add() {} }, signs: { add: (t, x, y, z) => labels.push({ t, x, y, z }) }, atlas: { face: new Proxy({}, { get: () => (...a) => a[0] }) }, lamps: [], pools: [], heads: [], smoke: [], fires: [], city: createCity() };
buildSettlements(ctx); from = 'двір'; buildSites(ctx);
/** Межі колайдера в координатах двору */
const span = (f, c) => { const { u, b } = R.local(f, c.x, c.z), t = c.heading - f.heading, k = Math.abs(Math.cos(t)), s = Math.abs(Math.sin(t)), a = k * c.hw + s * c.hl, d = s * c.hw + k * c.hl; return [u - a, u + a, b - d, b + d]; };

test('цехи: id, тип і операція збігаються з картою гри', () => {
  assert.ok(shops.length >= 1);
  for (const f of shops) { const o = OBJECTS.find(q => q.id === f.id); assert.ok(o, f.id); assert.equal(o.kind, 'plant'); assert.equal(o.op, f.op); assert.equal(typeof SHOPS[f.op], 'function'); assert.deepEqual(o.name, f.name, 'назва'); }
  // траса двору – та, на якій він стоїть: від попереднього міста до наступного
  assert.deepEqual(Object.fromEntries(R.sites.filter(s => !s.main).map(s => [s.id, s.leg])), { poltava_profile: 'М-03', khpi_kmit: 'М-03', kharkiv_wire: 'М-29', own_shop: 'М-03', dnipro_rolling: 'М-29' }); for (const s of R.sites) assert.equal(R.legAt(s.s + 1), s.leg, s.id);
});

test('жодна споруда околиць не заходить на двір', () => {
  let n = 0; for (const { c, from } of all) { if (from !== 'околиця' || c.kind === 'tree') continue; n++; for (const f of R.sites) { if (f.campus) continue; const [a, b, d, e] = span(f, c); assert.ok(b < YARD.u0 || a > YARD.u1 || e < YARD.v0 || d > YARD.v1, `${f.id}: ${c.kind} u ${a.toFixed(1)}…${b.toFixed(1)}, b ${d.toFixed(1)}…${e.toFixed(1)}`); } }
  assert.ok(n > 300, `перевірено споруд: ${n}`);
});

test('цехи: склад стоїть у дворі, док і двері вільні', () => {
  for (const f of shops) {
    const own = all.filter(q => q.from === 'двір' && Math.hypot(q.c.x - f.dock.x, q.c.z - f.dock.z) < 130), D = R.local(f, f.dock.x, f.dock.z), du = D.u, db = D.b; assert.ok(own.length > 8, f.id);
    for (const { c } of own) { const [a, b, d, e] = span(f, c); assert.ok(a > YARD.u0 - 1 && b < YARD.u1 + 1 && d > YARD.v0 - 1 && e < YARD.v1 + 1, `${f.id}: поза двором`); assert.ok(b < du - f.dock.l / 2 - 1 || a > du + f.dock.l / 2 + 1 || e < db - f.dock.w / 2 - 1 || d > db + f.dock.w / 2 + 1, `${f.id}: у доку ${c.kind} ${[a, b, d, e].map(x => x.toFixed(1))}`); }
    assert.ok(labels.some(l => Math.hypot(l.x - f.door.x, l.z - f.door.z) < 40), 'вивіска на фасаді');
  }
});

test('цехи: автопоїзд заїжджає з обох боків, стає в док і виїжджає, нічого не зачепивши', () => {
  for (const f of shops) for (const [to, d] of [[f.id, -260], [f.id, 260], ['kharkiv_forge', 0], ['dnipro_metal', 0]]) {
    const env = { heightAt: T.heightAt, surfaceAt: R.surfaceKind, wetness: 0, colliders: [], nColliders: 0 }, s = createSim(), o = {}, tag = `${f.id} → ${to} (${d})`; s.cargoKg = 15000; let start = f.spawn;
    if (d) { R.at(f.s + d, -Math.sign(d) * 1.875, o); start = { x: o.x, z: o.z, heading: o.h + (d > 0 ? Math.PI : 0) }; }
    placeSim(s, start.x, start.z, start.heading, env); const pilot = createAutopilot(), route = R.route({ x: start.x, z: start.z }, to), b = {}; let inp = null, t = 0;
    for (; t < 240; t += STEP) {
      if (Math.round(t / STEP) % 4 === 0) { tractorBox(s, b); env.nColliders = colliders.near(s.rx + Math.sin(s.psiT) * 3, s.rz + Math.cos(s.psiT) * 3, 14, env.colliders); inp = pilot({ x: b.x, z: b.z, heading: b.heading, speed: s.v }, route, { limitKmh: R.nearestRoad(b.x, b.z).limitKmh }); assert.notEqual(R.surfaceKind(b.x, b.z), 'grass', tag + ': з\'їхав на газон'); if (inp.done || (!d && Math.abs(R.wrapD(R.nearestRing(b.x, b.z).s, f.s)) > 120)) break; }
      stepSim(s, inp, env);
    }
    tractorBox(s, b); assert.equal(s.damage, 0, tag + ': зачепив'); assert.ok(t < 239, tag + ': не доїхав'); if (d) assert.ok(inDock(f, b, s.v).inside, tag + ': не в доку');
  }
});
