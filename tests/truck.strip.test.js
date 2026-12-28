// Рулони штаби та пакети швелерів: маса намальованого збігається з накладною, усе в кузові, ніщо ні в що не врізається.
import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { createCargo } from '../src/truck/model/cargo.js'; import { COIL, CHANNEL, PAIR, channelKg, coilLoad, profileLoad } from '../src/truck/model/strip.js'; import { lashings } from '../src/truck/model/bars.js'; import { DIM } from '../src/truck/config.js';
import { ORDERS } from '../src/core/orders.js'; import { advance } from '../src/core/trip.js';

const T = DIM.tr, order = ORDERS.find(o => o.part === 'channel'), masses = [600, 1600, 5200, 8653, 12000, 24000];
/** Точні габарити за вершинами: коробка повернутого рулона була б більша за сам рулон. */
function hull(o, box) { const p = o.geometry.attributes.position, m = new THREE.Matrix4(), v = new THREE.Vector3(); for (let k = 0; k < (o.isInstancedMesh ? o.count : 1); k++) { o.isInstancedMesh ? o.getMatrixAt(k, m) : m.identity(); for (let i = 0; i < p.count; i++) box.expandByPoint(v.fromBufferAttribute(p, i).applyMatrix4(m)); } }
function scene(cargo, id) { const parent = new THREE.Group(), c = createCargo({ wood: { map: null }, all: {} }, { id }, parent); c.set(cargo); const inst = [], box = new THREE.Box3(); let tri = 0; parent.traverse(o => { if (o.isMesh && o.visible) hull(o, box); if (o.isInstancedMesh) inst.push(o.count); if (o.isMesh && o.visible) { const g = o.geometry; tri += (g.index ? g.index.count : g.attributes.position.count) / 3 * (o.count ?? 1); } }); c.set(null); const left = parent.children.length; c.dispose(); return { inst, box, tri, left }; }

test('рулони: сума мас рівно за накладною, ⌀ 1,0–1,2 м, три пачки', () => {
  for (const kg of masses.slice(1)) { const c = coilLoad({ massKg: kg }), sum = c.n * Math.PI * (c.r ** 2 - COIL.bore ** 2) * COIL.w * 7850; assert.ok(Math.abs(sum / kg - 1) < 1e-6); assert.ok(c.r > 0.5 && c.r < 0.6, `r ${c.r}`); assert.equal(c.packs.length, 3); assert.equal(c.packs.reduce((s, p) => s + p.xs.length, 0), c.n); assert.ok(c.packs[1].z - c.packs[0].z > 2 * c.r + 0.3); assert.ok(c.y - c.r > 0.12, 'рулон не торкається підлоги'); }
});
test('рулон спирається на обидва клини ложемента', () => { const c = coilLoad({ massKg: 8653 }), y = c.y - c.r * Math.cos(COIL.angle); assert.ok(y > c.base + 0.05); assert.ok(c.r * Math.sin(COIL.angle) > 0.25); });
test('швелери із замовлення: на платформі рівно стільки, скільки в накладній', () => {
  const cargo = advance({ stage: 'forge' }, order); assert.equal(cargo.kind, 'profiles'); const p = profileLoad(cargo); assert.equal(p.n, order.count); assert.ok(Math.abs(channelKg - order.unitKg) < 0.005);
  for (const id of ['high', 'medium', 'low']) assert.equal(scene(cargo, id).inst.reduce((a, b) => a + b, 0), order.count, id);
});
test('швелери не протикають один одного: пара полицями одна в одній', () => {
  const { h, b, s } = CHANNEL, U = (x, y, up) => (up ? [[x, y, x + s, y + b], [x + h - s, y, x + h, y + b], [x, y + b - s, x + h, y + b]] : [[x, y, x + s, y + b], [x + h - s, y, x + h, y + b], [x, y, x + h, y + s]]), hit = (p, q) => p[0] < q[2] - 1e-9 && q[0] < p[2] - 1e-9 && p[1] < q[3] - 1e-9 && q[1] < p[3] - 1e-9;
  const at = profileLoad({ massKg: 5200 }).packs[0].at.slice(0, 60); for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) for (const p of U(...at[i])) for (const q of U(...at[j])) assert.ok(!hit(p, q), `${i} і ${j}`); assert.ok(PAIR.w > h + PAIR.dx);
});
test('усе в межах кузова, після розвантаження порожньо, ременів досить', () => {
  for (const kg of masses) for (const kind of ['coils', 'profiles']) for (const id of ['high', 'low']) { const q = scene({ kind, massKg: kg, count: 3 }, id), F = T.floorY; assert.ok(q.box.min.z > -T.front + 0.08 && q.box.max.z < T.rear - 0.05, `${kind} ${kg}: z ${q.box.min.z.toFixed(2)}…${q.box.max.z.toFixed(2)}`); assert.ok(Math.max(-q.box.min.x, q.box.max.x) < 1.24, `${kind} ${kg}: x ${q.box.max.x}`); assert.ok(q.box.min.y > F - 0.03 && q.box.max.y < F + 1.45); assert.equal(q.left, 1, 'лишається тільки прихований ремінь'); }
  for (const kg of masses) { assert.ok(profileLoad({ massKg: kg }).straps.length >= lashings(kg)); if (kg > 21e3) continue; const c = coilLoad({ massKg: kg }); assert.ok(c.straps.length + c.packs.length >= lashings(kg)); }   // рулонів понад 21 т жодне замовлення не возить
});
test('трикутники: medium і low не більше ніж 45 і 40 тисяч для замовлення', () => { for (const [id, max] of [['medium', 45e3], ['low', 40e3]]) for (const st of ['toMetal', 'forge']) { const q = scene(advance({ stage: st }, order), id); assert.ok(q.tri < max, `${id} ${st}: ${Math.round(q.tri)}`); } });
