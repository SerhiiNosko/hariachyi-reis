// Предмети, що падають від удару: що падає, куди, і чи все повертається.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createColliders } from '../src/world/colliders.js';
import { createKnock } from '../src/world/knock.js';
import { createLayout } from '../src/world/layout.js';
import { Props } from '../src/world/props.js';
import { buildRoadside } from '../src/world/roadside.js';
import { buildSettlements } from '../src/world/settlement.js';
import { SignMesh } from '../src/world/signs.js';
import { placeWayside } from '../src/world/wayside.js';

const { roads: R, terrain: T, land } = createLayout('east'), nop = new Proxy({}, { get: () => () => nop }), knock = createKnock(T), colliders = createColliders(), props = new Props(), signs = new SignMesh();
const face = new Proxy({}, { get: () => () => ({ a: 1, u0: 0, u1: 1, v0: 0, v1: 1 }) }), ctx = { roads: R, terrain: T, land, colliders, props, decals: nop, wires: nop, city: nop, signs, atlas: { face }, lamps: [], pools: [], heads: [], smoke: [], fires: [], knock, instance: id => id === 'fence' ? { set() {}, reset() {} } : null };
Object.assign(ctx, buildRoadside(ctx)); const towns = buildSettlements(ctx); placeWayside(ctx, towns.taken, towns.garden); const root = new THREE.Group(), mat = new THREE.MeshBasicMaterial(); const meshes = props.meshes(mat, root); signs.mesh(mat);
const of = k => knock.items.filter(t => t.kind === k), truck = (t, speed, lat = 0) => { const h = t.h, s = Math.sin(h), c = Math.cos(h); return { x: t.x + s * 3 + c * lat, z: t.z + c * 3 - s * lat, heading: h, hw: 1.25, hl: 3.05, speed }; }, run = (n, b = null) => { for (let i = 0; i < n; i++) knock.update(1 / 60, b); };
const span = t => { let lo = 1e9, hi = -1e9, far = 0; for (const p of t.parts) { if (!p.src) continue; const a = p.src.out.geometry.attributes.position.array; for (let i = p.from; i < p.to; i++) { lo = Math.min(lo, a[i * 3 + 1]); hi = Math.max(hi, a[i * 3 + 1]); far = Math.max(far, Math.hypot(a[i * 3] - t.x, a[i * 3 + 2] - t.z)); } } return { lo: lo - t.y, hi: hi - t.y, far }; };

test('падають знаки, щити назв, напрямні стовпчики й паркани; у жорстких межах їх немає', () => {
  assert.ok(of('sign').length > 40 && of('board').length > 15 && of('post').length > 150 && of('fence').length > 200, ['sign', 'board', 'post', 'fence'].map(k => k + ' ' + of(k).length).join()); const out = [];
  for (const t of knock.items) { assert.ok(t.parts.length, t.kind); const n = colliders.near(t.x, t.z, 0.05, out); for (let i = 0; i < n; i++) assert.ok(Math.hypot(out[i].x - t.x, out[i].z - t.z) > 0.02, `${t.kind} лишився перешкодою ${t.x.toFixed(0)} ${t.z.toFixed(0)}`); }
});
test('кожна деталь належить своєму предмету: вершини поруч з основою й не нижче землі більш як на пів метра', () => { for (const t of knock.items) { const q = span(t); if (q.hi < -1e8) continue; assert.ok(q.far < t.half + 1.9, `${t.kind} ${t.x.toFixed(0)} ${t.z.toFixed(0)}: ${q.far.toFixed(1)} м`); assert.ok(q.lo > -1.2 && q.hi < 7, `${t.kind} ${q.lo.toFixed(2)}…${q.hi.toFixed(2)}`); } });
test('знак падає від удару вперед за рухом і лягає; подія має місце, напрям і швидкість; потім усе стоїть як було', () => {
  const t = of('sign').find(q => q.flat && !q.half), p = t.parts.map(x => x.src.out.geometry.attributes.position.array.slice()), got = [], off = knock.on(e => got.push({ ...e })), was = span(t); run(2, truck(t, 14)); assert.equal(got.length, 1); assert.equal(got[0].kind, 'sign'); assert.ok(got[0].soft && got[0].speed === 14 && Math.hypot(got[0].nx, got[0].nz) > 0.99);
  const b = truck(t, 14), fx = -Math.sin(b.heading), fz = -Math.cos(b.heading); assert.ok(got[0].nx * fx + got[0].nz * fz < -0.7, 'напрям від предмета до машини'); run(200); const q = span(t); assert.ok(was.hi > 2 && q.hi < 1.1, `висота ${was.hi.toFixed(2)} → ${q.hi.toFixed(2)}`); assert.equal(knock.down, 1);
  knock.reset(); assert.equal(knock.down, 0); t.parts.forEach((x, i) => assert.deepEqual(x.src.out.geometry.attributes.position.array, p[i])); off(); run(2, truck(t, 14)); assert.equal(got.length, 1); assert.equal(knock.down, 1); knock.reset();
});
test('стоїть, коли машина стоїть або проїздить поруч; повільний дотик валить без відльоту', () => {
  const t = of('post')[10]; run(5, truck(t, 0)); assert.equal(knock.down, 0); run(5, truck(t, 20, 1.5)); assert.equal(knock.down, 0); run(3, truck(t, 1)); assert.equal(knock.down, 1); run(240); const q = span(t); assert.ok(q.hi < 0.5 && q.far < 1.2, `${q.hi.toFixed(2)} ${q.far.toFixed(2)}`); knock.reset();
});
test('паркан валиться прольотами: сусідні стоять; причіп теж валить', () => {
  const t = of('fence').find(q => Math.abs(q.half - 1.2) < 0.01), b = { ...truck(t, 8), hw: 0.6 }; run(3, b); assert.ok(knock.down >= 1 && knock.down <= 2, knock.down); knock.reset();
  knock.update(1 / 60, { ...b, x: b.x + 500 }, { ...b }); assert.ok(knock.down >= 1); knock.reset();
});
test('поки ударів немає, сітки не оновлюються', () => { const v = meshes.map(m => m.geometry.attributes.position.version); run(60, { x: 0, z: 0, heading: 0, hw: 1.25, hl: 3, speed: 0 }); assert.deepEqual(meshes.map(m => m.geometry.attributes.position.version), v); });
