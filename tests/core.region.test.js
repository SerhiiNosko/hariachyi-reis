import test from 'node:test';
import { existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createRegions, savedPlace, entryPose, joinTraffic, takeTruck, HOME } from '../src/core/region.js';
import { newSave, loadSave } from '../src/core/save.js';
import { createLayout, REGIONS } from '../src/world/layout.js';

const AT = { x: 10, z: -20, heading: 0.5 }, box = s => ({ getItem: () => JSON.stringify(s) });
const YARDS = [0, 500].map((x, i) => ({ id: 'двір ' + i, dock: { x, z: 0, heading: 0 }, spawn: { x, z: 40 } })), ROAD = Array.from({ length: 80 }, (_, i) => (i % 2 ? i * 5 : 0));
/** Замість світу, машин і тягача – записи в журналі; bad – регіон, що не створюється */
function rig({ bad = null, badReady = null } = {}) {
  const log = [], alive = new Set(), scene = { children: ['світло'], remove(o) { this.children.splice(this.children.indexOf(o), 1); } };
  const thing = (kind, id, more = {}) => { const o = { kind, id, ...more, dispose() { log.push(`− ${kind} ${id}`); alive.delete(o); } }; log.push(`+ ${kind} ${id}`); alive.add(o); return o; };
  const make = {
    world(id) { if (id === bad) { scene.children.push({ недобудований: id }); throw new Error('немає двору'); } return thing('world', id, { collidersNear: () => 2, sites: YARDS, route: () => ({ points: ROAD }), exits: [{ id: 'gate', to: id === 'east' ? 'west' : 'east', enter: AT }] }); },
    traffic: w => thing('traffic', w.id, { near: (x, z, r, out, n) => n + 1 }), way: () => () => {},
    truck: w => thing('truck', w.id, { state: { x: 0, z: 0, heading: 0, damage: 0, fuel: 1, lights: false, dents: [] }, cameraMode: 'chase', reset(p) { Object.assign(this.state, { x: p.x, z: p.z, heading: p.heading }); }, setDents(d, k) { this.state.dents = d; this.state.damage = k; }, refuel(f) { this.state.fuel = f; }, setCamera(c) { this.cameraMode = c; } })
  };
  const seen = [], regions = createRegions({ scene, make, pause: async () => {}, step: s => log.push(s), leave: () => { seen.length = 0; log.push('забуто'); }, ready: set => { if (set.id === badReady) throw new Error('шейдер'); seen.push(set); } });
  return { log, alive, scene, regions, seen };
}

test('старі збереження – схід, координати на місці', () => {
  const old = newSave(); delete old.region; old.trip = { at: AT }; const s = loadSave(box(old));
  assert.deepEqual(savedPlace(s, ['east']), { region: HOME, at: AT });
  assert.deepEqual(savedPlace(newSave(), ['east']), { region: HOME, at: null });
  assert.deepEqual(savedPlace(null, ['east']), { region: HOME, at: null });
});
test('збережений регіон відновлюється разом із місцем', () => {
  assert.deepEqual(savedPlace({ region: 'west', trip: { at: { ...AT, зайве: 1 } } }, ['east', 'west']), { region: 'west', at: AT });
});
test('регіону немає в збірці: схід, але не чужі координати', () => {
  assert.deepEqual(savedPlace({ region: 'west', trip: { at: AT } }, ['east']), { region: HOME, at: null });
  assert.deepEqual(savedPlace({ region: 'east', trip: { at: { x: null, z: 1, heading: 0 } } }, ['east']), { region: HOME, at: null });
});
test('місце в\'їзду: готова поза → виїзд → двір → перший двір', () => {
  const east = createLayout('east'), { network } = east.roads, world = { sites: east.roads.sites, route: east.roads.route ?? network.route, exits: [{ id: 'poltava_north', to: 'kyiv', enter: AT }] };
  assert.equal(entryPose(world, AT, 'kyiv'), AT); assert.equal(entryPose(world, null, 'kyiv'), AT); assert.equal(entryPose(world, null, 'poltava_north'), AT);
  const first = entryPose(world), forge = entryPose(world, null, 'kharkiv_forge'), d = (p, id) => { const s = world.sites.find(q => q.id === id); return Math.hypot(p.x - s.dock.x, p.z - s.dock.z); };
  assert.ok(d(first, 'dnipro_metal') < 95, 'гра, як і раніше, починається на металобазі'); assert.ok(d(forge, 'kharkiv_forge') < 95);
  assert.deepEqual(entryPose(world, null, 'невідомий'), first);
});
test('регіон з одним двором: тягач стає носом до виїзду, а без виїздів – просто у дворі', () => {
  const st = { id: 'двір', dock: { x: 0, z: 0, heading: 0 }, spawn: { x: 0, z: 40, heading: 0.3 } }, asked = [], world = { sites: [st], exits: [{ id: 'to_east', to: 'east' }], route: (a, id) => { asked.push(id); return { points: Float32Array.from(ROAD) }; } };
  const p = entryPose(world); assert.ok([p.x, p.z, p.heading].every(Number.isFinite)); assert.deepEqual(asked, ['to_east']);
  assert.deepEqual(entryPose({ sites: [st], route: world.route }), { x: 0, z: 40, heading: 0.3 });
});
test('порядок: старе звільнено раніше, ніж створено нове, і в пам\'яті завжди один світ', async () => {
  const { regions, log, alive, seen } = rig(); assert.deepEqual(await regions.enter('east'), { ok: true }); assert.equal(regions.id, 'east'); log.length = 0;
  await regions.enter('west', { from: 'east' });
  assert.deepEqual(log, ['leave', 'забуто', '− truck east', '− traffic east', '− world east', 'world', '+ world west', 'cars', '+ traffic west', '+ truck west', 'ready']);
  for (const id of ['east', 'west', 'east', 'west', 'east']) { await regions.enter(id); assert.equal(alive.size, 3); assert.equal(seen.length, 1); assert.equal(regions.id, id); }
});
test('стан машини переїзд не змінює, місце – в\'їзд', async () => {
  const { regions, seen } = rig(); await regions.enter('east'); const t = seen[0].truck; Object.assign(t.state, { damage: 0.3, fuel: 0.4, lights: true, dents: [{ d: 0.1 }] }); t.cameraMode = 'cabin'; const was = takeTruck(t);
  await regions.enter('west', { from: 'east' }); assert.notEqual(seen[0].truck, t); assert.deepEqual(takeTruck(seen[0].truck), was); assert.equal(seen[0].truck.state.x, AT.x);
});
test('машини трафіку додано до перешкод один раз на світ', async () => {
  const { regions, seen } = rig(); await regions.enter('east'); assert.equal(seen[0].world.collidersNear(0, 0, 5, []), 3); await regions.enter('west'); assert.equal(seen[0].world.collidersNear(0, 0, 5, []), 3);
  const w = { collidersNear: () => 1 }; joinTraffic(w, { near: (x, z, r, out, n) => n + 4 }); assert.equal(w.collidersNear(0, 0, 1, []), 5);
});
for (const [name, o] of [['світ не створився', { bad: 'west' }], ['збій після створення', { badReady: 'west' }]]) test(`${name}: гравець там, де стояв, зайвого в сцені немає`, async t => {
  t.mock.method(console, 'error', () => {}); const { regions, seen, scene, alive } = rig(o); await regions.enter('east'); Object.assign(seen[0].truck.state, { x: 77, z: 5, heading: 1, damage: 0.2 });
  const r = await regions.enter('west'); assert.equal(r.ok, false); assert.ok(r.error instanceof Error); assert.equal(regions.id, 'east'); assert.equal(regions.busy, false);
  assert.equal(seen[0].truck.state.x, 77); assert.equal(seen[0].truck.state.damage, 0.2); assert.deepEqual(scene.children, ['світло']); assert.equal(alive.size, 3);
});
test('перший світ не створився – помилка йде до екрана завантаження', async () => { const { regions } = rig({ bad: 'east' }); await assert.rejects(regions.enter('east'), /немає двору/); assert.equal(regions.busy, false); assert.equal(regions.id, null); });
test('під час переїзду другий не починається', async () => {
  const { regions, log } = rig(); await regions.enter('east'); const a = regions.enter('west'); assert.equal(regions.busy, true); assert.deepEqual(await regions.enter('east'), { ok: false, error: null }); assert.deepEqual(await a, { ok: true }); assert.equal(regions.id, 'west'); assert.equal(log.filter(l => l === '+ world west').length, 1);
});
const trial = existsSync(new URL('../dev/west/map.js', import.meta.url)) && existsSync(new URL('../dev/region/trial.js', import.meta.url));   // чернетка Заходу лежить не в кожній копії
test('пробний регіон позначено, розкладка створюється', { skip: !trial && 'немає чернетки' }, async () => {
  const { default: west } = await import('../dev/region/trial.js'); assert.equal(REGIONS.west, west); assert.equal(west.trial, true); assert.ok(!REGIONS.east.trial);
  const w = createLayout('west'); assert.ok(w.roads.sites.length >= 2);
});
