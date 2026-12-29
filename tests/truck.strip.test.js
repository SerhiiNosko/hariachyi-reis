// Рулони штаби, пакети швелерів, сляби й штаби: маса намальованого збігається з накладною, усе в кузові, ніщо ні в що не врізається.
import test from 'node:test'; import assert from 'node:assert/strict'; import * as THREE from 'three';
import { createCargo } from '../src/truck/model/cargo.js'; import { COIL, CHANNEL, MIDDLE, PAIR, PLATE, channelKg, coilLoad, plateLoad, profileLoad } from '../src/truck/model/strip.js'; import { lashings } from '../src/truck/model/bars.js'; import { DIM } from '../src/truck/config.js';
import { ORDERS, FRAMEBARS } from '../src/core/orders.js'; import { advance } from '../src/core/trip.js';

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
  for (const kg of masses) for (const kind of ['coils', 'profiles', 'slabs', 'flats']) for (const id of ['high', 'low']) { const q = scene({ kind, massKg: kg, count: 3 }, id), F = T.floorY; assert.ok(q.box.min.z > -T.front + 0.08 && q.box.max.z < T.rear - 0.05, `${kind} ${kg}: z ${q.box.min.z.toFixed(2)}…${q.box.max.z.toFixed(2)}`); assert.ok(Math.max(-q.box.min.x, q.box.max.x) < 1.24, `${kind} ${kg}: x ${q.box.max.x}`); assert.ok(q.box.min.y > F - 0.03 && q.box.max.y < F + 1.45); assert.equal(q.left, 1, 'лишається тільки прихований ремінь'); }
  for (const kg of masses) { assert.ok(profileLoad({ massKg: kg }).straps.length >= lashings(kg)); for (const kind of ['slabs', 'flats']) assert.ok(plateLoad({ kind, massKg: kg }).straps.length >= lashings(kg)); if (kg > 21e3) continue; const c = coilLoad({ massKg: kg }); assert.ok(c.straps.length + c.packs.length >= lashings(kg)); }   // рулонів понад 21 т жодне замовлення не возить
});
test('трикутники: medium і low не більше ніж 45 і 40 тисяч для замовлення', () => { for (const [id, max] of [['medium', 45e3], ['low', 40e3]]) for (const st of ['toMetal', 'forge']) { const q = scene(advance({ stage: st }, order), id); assert.ok(q.tri < max, `${id} ${st}: ${Math.round(q.tri)}`); } });
test('сляби й штаби: кількість і маса за накладною, у стосі не протикають один одного, усі на брусках', () => {
  for (const [kind, unit, count] of [['slabs', 62.5, 167], ['flats', 18.8, 500]]) {
    const kg = count * unit, P = PLATE[kind], body = P.t * P.w * P.len * 7850; assert.ok(Math.abs(body / unit - 1) < 0.004, `${kind}: за розмірами ${body.toFixed(2)} кг`); assert.equal(P.kg, unit); const L = plateLoad({ kind, massKg: kg }); assert.equal(L.n, count);
    for (const [id, max] of [['high', 1e9], ['medium', 45e3], ['low', 40e3]]) { const q = scene({ kind, massKg: kg }, id); assert.equal(q.inst.reduce((a, b) => a + b, 0), count, `${kind} ${id}`); assert.ok(q.tri < max, `${kind} ${id}: ${Math.round(q.tri)}`); }
    for (const m of masses) { const l = plateLoad({ kind, massKg: m }); assert.equal(l.packs.reduce((s, p) => s + p.at.length, 0), l.n); assert.ok(Math.abs(l.n * P.kg / m - 1) < 0.06, `${kind} ${m}`); for (const p of l.packs) for (let i = 0; i < p.at.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.abs(p.at[i][0] - p.at[j][0]) > P.w - 1e-9 || Math.abs(p.at[i][1] - p.at[j][1]) > P.t - 1e-9, `${kind} ${m}: ${i} і ${j}`); }
  }
});
test('замовлення на штабу: з бази їде 167 слябів, із прокатного цеху – 500 штаб', () => {
  const slabs = advance({ stage: 'toMetal' }, FRAMEBARS), flats = advance({ stage: 'forge' }, FRAMEBARS); assert.equal(slabs.kind, 'slabs'); assert.equal(flats.kind, 'flats');
  assert.equal(plateLoad(slabs).n, 167); assert.equal(plateLoad(flats).n, FRAMEBARS.count);
});
test('вага лежить посередині причепа, а не над сідлом: стоси рівномірно, з проміжками', () => {
  const centre = l => l.packs.reduce((s, p) => s + p.z * p.at.length, 0) / l.n; assert.ok(MIDDLE > 4.2 && MIDDLE < (T.rear - T.front) / 2 && MIDDLE < T.axle);
  for (const kg of masses) for (const [kind, len, l] of [['slabs', PLATE.slabs.len, plateLoad({ kind: 'slabs', massKg: kg })], ['flats', PLATE.flats.len, plateLoad({ kind: 'flats', massKg: kg })], ['profiles', CHANNEL.len, profileLoad({ massKg: kg })]]) {
    const z = [...new Set(l.packs.map(p => p.z))]; assert.ok(Math.abs(centre(l) - MIDDLE) < 0.4, `${kind} ${kg}: ${centre(l).toFixed(2)} м`); for (let i = 1; i < z.length; i++) assert.ok(z[i] - z[i - 1] - len > 0.11, `${kind} ${kg}: проміжок`);
  }
  for (const l of [plateLoad(advance({ stage: 'toMetal' }, FRAMEBARS)), plateLoad(advance({ stage: 'forge' }, FRAMEBARS))]) { const z = l.packs.map(p => p.z); assert.ok(z.at(-1) - z[0] > 7, 'замовлення займає більшу частину кузова'); }
});

// Замовлення з іншими розмірами (cargo.spec): вантаж малюється за ними, а без spec – як завжди
const BIG = { web: 100, flange: 50, s: 3, r: 4, length: 3000 }, RIBS = { h0: 40, b0: 236, L0: 930, h1: 10, b1: 250, L1: 800 };
test('розміри із замовлення: штук рівно стільки, скільки в накладній, усе в межах кузова', () => {
  const F = T.floorY, load = [[{ kind: 'profiles', massKg: 650 * 13.28, spec: BIG }, 650, c => profileLoad(c)], [{ kind: 'flats', massKg: 560 * 15.7, spec: RIBS }, 560, c => plateLoad(c)], [{ kind: 'slabs', massKg: 140 * 68.9, spec: RIBS }, 140, c => plateLoad(c)]];
  for (const [cargo, count, f] of load) { assert.equal(f(cargo).n, count, cargo.kind); assert.ok(f(cargo).straps.length >= lashings(cargo.massKg)); for (const id of ['high', 'medium', 'low']) { const q = scene(cargo, id); assert.equal(q.inst.reduce((a, b) => a + b, 0), count, `${cargo.kind} ${id}`); assert.ok(q.box.min.z > -T.front + 0.08 && q.box.max.z < T.rear - 0.05 && q.box.max.x < T.halfWidth && q.box.min.y > F - 0.01, `${cargo.kind} ${id}`); } }
  const c = coilLoad({ massKg: 650 * 13.28 * 1.04, spec: BIG }), sum = c.n * Math.PI * (c.r ** 2 - COIL.bore ** 2) * 0.188 * 7850; assert.equal(c.w, 0.188); assert.ok(Math.abs(sum / (650 * 13.28 * 1.04) - 1) < 1e-6);
});
test('великі швелери не протикають один одного', () => {
  const L = profileLoad({ massKg: 650 * 13.28, spec: BIG }), { h, b, s } = L.item, hit = (p, q) => p[0] < q[2] - 1e-9 && q[0] < p[2] - 1e-9 && p[1] < q[3] - 1e-9 && q[1] < p[3] - 1e-9;
  const U = (x, y, up) => [[x, y, x + s, y + b], [x + h - s, y, x + h, y + b], up ? [x, y + b - s, x + h, y + b] : [x, y, x + h, y + s]], at = L.packs[0].at; for (let i = 0; i < at.length; i++) for (let j = 0; j < i; j++) for (const p of U(...at[i])) for (const q of U(...at[j])) assert.ok(!hit(p, q), `${i} і ${j}`);
});
test('spec старого замовлення (60 × 30 × 2, 40 × 186 × 1070, 12 × 200 × 1000) нічого не міняє', () => {
  const near = (a, b) => { const n = o => JSON.stringify(o).match(/-?[\d.]+(e-?\d+)?/g).map(Number), x = n(a), y = n(b); return x.length === y.length && x.every((v, i) => Math.abs(v - y[i]) < 1e-9); };
  for (const m of masses) { for (const f of [coilLoad, profileLoad]) assert.ok(near(f({ massKg: m }), f({ massKg: m, spec: order.spec })), `${f.name} ${m}`); for (const kind of ['slabs', 'flats']) assert.ok(near(plateLoad({ massKg: m, kind }), plateLoad({ massKg: m, kind, spec: { h0: 40, b0: 186, L0: 1070, h1: 12, b1: 200, L1: 1000 } })), `${kind} ${m}`); }
});
