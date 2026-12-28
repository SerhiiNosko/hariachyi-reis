// ХПІ: корпус за моделлю користувача, тераса й двір, куди справді заїжджає автопоїзд.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CAMPUS as C, createRoads } from '../src/world/roads.js';
import { createTerrain, hills } from '../src/world/terrain.js';
import { createColliders } from '../src/world/colliders.js';
import { buildCampusGeometry, furnishCampus } from '../src/world/campus.js';
import { Props } from '../src/world/props.js';
import { K } from '../src/world/facade.js';
import { INFO, WALLS, build, solids } from '../src/world/landmarks/khpi_main.js';
import D from '../src/world/landmarks/data/khpi_main.js';
import { createSim, placeSim, stepSim, tractorBox, STEP } from '../src/truck/physics.js';
import { createAutopilot } from '../src/core/autopilot.js';
import { inDock } from '../src/core/trip.js';

const R = createRoads(hills), T = createTerrain(R), f = R.sites.find(s => s.id === 'khpi_kmit');
/** Дія двору без браузера: справжні колайдери, решта – заглушки */
const yard = () => { const colliders = createColliders(), garden = [], lamps = [], signs = []; furnishCampus({ roads: R, props: new Props(), lamps, colliders, signs: { add: (...a) => signs.push(a) }, atlas: { face: { label: t => t } } }, garden); return { colliders, garden, lamps, signs }; };

test('ХПІ: габарити, ряди вікон і бюджет – як у моделі користувача', () => {
  // кількість прорізів на поверхах 1/2/3 – gak_spec.json, storeys[].ext
  const want = { out0: [4, 6, 6], out1: [2, 2, 2], out2: [23, 23, 23], out3: [2, 2, 2], out4: [4, 6, 6], out5: [16, 16, 16], out6: [31, 35, 35], out7: [16, 16, 16] };
  for (const [id, n] of Object.entries(want)) assert.deepEqual(WALLS.find(w => w.id === id).ops.map(q => q.length), n, id);
  assert.equal(WALLS.flatMap(w => w.ops.flat()).length, D.openings); assert.equal(WALLS.length, 16);
  const hi = build('hi'), lo = build('lo'), panes = g => { const k = g.attributes.aK.array; let n = 0; for (let i = 0; i < k.length; i += 4) if (k[i] === K.arch) n++; return n / 4; }, glazed = WALLS.flatMap(w => w.ops.flat()).filter(o => !o.door && !o.blind).length;
  const fan = WALLS.flatMap(w => w.ops.flat()).filter(o => o.door && o.type !== 'gate').length; assert.equal(panes(hi), glazed + fan, 'вікна й фрамуги hi'); assert.equal(panes(lo), glazed, 'вікна lo');
  for (const g of [hi, lo]) { const b = g.boundingBox; assert.ok(Math.abs(b.max.x - b.min.x - 97.2) < 1.3, 'довжина'); assert.ok(Math.abs(b.max.z - 42.27) < 0.7 && b.min.z < -5.75, 'глибина'); assert.ok(Math.abs(b.max.y - 25.06) < 0.3, 'висота'); for (const v of g.attributes.position.array) assert.ok(Number.isFinite(v)); }
  assert.ok(hi.index.count / 3 < 160000 && lo.index.count / 3 < 6000, `${hi.index.count / 3} і ${lo.index.count / 3}`); assert.equal(INFO.id, 'khpi_main');
});

test('корпус стоїть на терасі рівно по осі двору', () => {
  const p = R.map.places.find(q => q.id === 'khpi_main'), w = f.world(C.axis, C.front), h = Math.atan2(p.at[0] - p.face[0], p.at[1] - p.face[1]);
  assert.ok(Math.hypot(p.at[0] - w.x, p.at[1] - w.z) < 0.05, 'точка фасаду'); assert.ok(Math.abs(Math.sin(h - f.heading - Math.PI)) < 1e-3, 'поворот'); assert.ok(Math.abs(T.heightAt(...p.at) - f.y - C.lift) < 1e-6);
});

test('тераса: heightAt збігається з сіткою, рельєф скрізь нижчий, схил прохідний', () => {
  const g = buildCampusGeometry(f, R), p = g.attributes.position.array, ix = g.index.array;
  const top = (x, z) => { let y = -1e9; for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [3 * ix[i], 3 * ix[i + 1], 3 * ix[i + 2]], d = (p[b + 2] - p[c + 2]) * (p[a] - p[c]) + (p[c] - p[b]) * (p[a + 2] - p[c + 2]); if (Math.abs(d) < 1e-9) continue; const u = ((p[b + 2] - p[c + 2]) * (x - p[c]) + (p[c] - p[b]) * (z - p[c + 2])) / d, v = ((p[c + 2] - p[a + 2]) * (x - p[c]) + (p[a] - p[c]) * (z - p[c + 2])) / d; if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) y = Math.max(y, u * p[a + 1] + v * p[b + 1] + (1 - u - v) * p[c + 1]); } return y; };
  for (let u = C.u0 - 2.9; u <= C.u1 + 2.9; u += 3.1) for (let b = C.b0 + 0.05; b <= C.b1 + 2.9; b += 2.3) {
    const w = f.world(u, b), y = top(w.x, w.z), gr = T.gridHeight(w.x, w.z), inside = u > C.u0 && u < C.u1 && b < C.b1; assert.ok(Math.abs(Math.max(y, gr) - T.heightAt(w.x, w.z)) < 0.01, `u=${u.toFixed(1)} b=${b.toFixed(1)}: ${y} і ${T.heightAt(w.x, w.z)}`); if (inside) assert.ok(gr < y - 0.1, `рельєф проступає: u=${u.toFixed(1)} b=${b.toFixed(1)}, ${(gr - y).toFixed(2)}`);
  }
  const kind = (u, b) => { const w = f.world(u, b); return R.surfaceKind(w.x, w.z); }; assert.equal(kind(C.axis, 172), 'yard'); assert.equal(kind(C.axis + 20, 172), 'grass'); assert.equal(kind(C.axis + 20, 188), 'yard');
});

test('двір ХПІ: автопоїзд заїжджає з обох боків, стає в док і виїжджає, нічого не зачепивши', () => {
  const { colliders, lamps, signs, garden } = yard(), p = R.map.places.find(q => q.id === 'khpi_main'), w0 = f.world(C.axis, C.front), c = Math.cos(f.heading + Math.PI), s0 = Math.sin(f.heading + Math.PI);
  for (const q of solids()) colliders.add(w0.x + c * q.x + s0 * q.z, w0.z - s0 * q.x + c * q.z, q.hw, q.hl, f.heading, 'building'); assert.ok(lamps.length > 12 && signs.length === 1 && garden.length > 50 && p);
  for (const [from, to, d] of [['ring', 'khpi_kmit', -260], ['ring', 'khpi_kmit', 260], ['khpi_kmit', 'poltava_agro', 0], ['khpi_kmit', 'dnipro_metal', 0]]) {
    const env = { heightAt: T.heightAt, surfaceAt: R.surfaceKind, wetness: 0, colliders: [], nColliders: 0 }, s = createSim(), o = {}; s.cargoKg = 12000; let start;
    if (d) { R.at(f.s + d, -Math.sign(d) * 1.875, o); start = { x: o.x, z: o.z, heading: o.h + (d > 0 ? Math.PI : 0) }; } else start = f.spawn;
    placeSim(s, start.x, start.z, start.heading, env); const pilot = createAutopilot(), route = R.route({ x: start.x, z: start.z }, to), b = {}; let inp = null, t = 0;
    for (; t < 240; t += STEP) { if (Math.round(t / STEP) % 4 === 0) { tractorBox(s, b); env.nColliders = colliders.near(s.rx + Math.sin(s.psiT) * 3, s.rz + Math.cos(s.psiT) * 3, 14, env.colliders); inp = pilot({ x: b.x, z: b.z, heading: b.heading, speed: s.v }, route, { limitKmh: R.nearestRoad(b.x, b.z).limitKmh }); assert.notEqual(R.surfaceKind(b.x, b.z), 'grass', 'з\'їхав на газон'); if (inp.done || (!d && Math.abs(R.wrapD(R.nearestRing(b.x, b.z).s, f.s)) > 120)) break; } stepSim(s, inp, env); }
    tractorBox(s, b); assert.equal(s.damage, 0, `${from} → ${to} (${d}): зачепив`); assert.ok(t < 239, `${from} → ${to} (${d}): не доїхав`); if (d) assert.ok(inDock(f, b, s.v).inside, 'не в доку');
  }
});
