import test from 'node:test'; import assert from 'node:assert/strict';
import { inYard, newTrip, advance, targetSite, inDock, remaining } from '../src/core/trip.js';
import { loadSave, writeSave, newSave } from '../src/core/save.js';
import { TX } from '../src/core/i18n.js';
import { ORDERS } from '../src/core/orders.js';
import { guessQuality, QUALITY } from '../src/core/quality.js';
test('рейс проходить усі етапи по черзі', () => {
  const o = ORDERS.find(x => x.id === 'gear40x'), tr = newTrip(o), seen = [], cargo = [];
  while (tr.stage !== 'done') { seen.push([tr.stage, targetSite(tr, o)]); cargo.push(advance(tr, o)?.kind ?? null); }
  assert.deepEqual(seen, [['toMetal', 'kharkiv_wire'], ['toForge', 'kharkiv_forge'], ['forge', 'kharkiv_forge'], ['toCustomer', 'poltava_agro']]);
  assert.deepEqual(cargo, ['bars', null, 'gears', null]);
});
test('док: повернута зона, рух, вихід за межі', () => {
  const s = { dock: { x: 10, z: 5, heading: Math.PI / 2, w: 5, l: 20 } }; // уздовж осі X
  assert.ok(inDock(s, { x: 18, z: 5 }, 0).inside); assert.ok(!inDock(s, { x: 10, z: 14 }, 0).inside); assert.ok(!inDock(s, { x: 10, z: 5 }, 3).stopped);
});
test('залишок маршруту', () => { const r = remaining(Float32Array.from([0, 0, 0, 10, 0, 20, 0, 30]), 3, 11); assert.equal(r.left, 20); assert.ok(Math.abs(r.off - Math.hypot(3, 1)) < 1e-6); });
test('збереження: туди й назад; зіпсоване не ламає гру', () => {
  const m = new Map(), st = { getItem: k => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
  assert.ok(writeSave({ ...newSave(), money: 5 }, st)); assert.equal(loadSave(st).money, 5);
  st.setItem([...m.keys()][0], '{oops'); assert.equal(loadSave(st).money, newSave().money);
});
test('усі тексти ядра – трьома мовами', () => { for (const [k, v] of Object.entries(TX)) for (const l of ['uk', 'en', 'de']) assert.ok(v[l], `${k}.${l}`); });
test('графіка: слабка карта – низька, ігрова – висока, невідома – середня', () => {
  const q = (g, m) => guessQuality(g, m);
  for (const g of ['ANGLE (Intel, Intel(R) UHD Graphics 620 Direct3D11)', 'Google SwiftShader', 'ANGLE (AMD, AMD Radeon(TM) Graphics)', 'ANGLE (NVIDIA, NVIDIA GeForce MX250)']) assert.equal(q(g), 'low', g);
  for (const g of ['ANGLE (NVIDIA, NVIDIA GeForce RTX 3060)', 'ANGLE (Apple, ANGLE Metal Renderer: Apple M5 Max)']) assert.equal(q(g), 'high', g);
  for (const g of ['ANGLE (Apple, ANGLE Metal Renderer: Apple M2)', 'ANGLE (NVIDIA, NVIDIA GeForce GTX 1650)', '']) assert.equal(q(g), 'medium', g);
  assert.equal(q('', 4), 'low'); assert.ok(QUALITY.low.pixelRatio <= 1 && !QUALITY.low.shadows);
});

test('замовлення на профілі: з металобази рулони, з цеху профілі, їде до цеху в Полтаві', () => {
  const o = ORDERS.find(x => x.id === 'tentpost'), tr = newTrip(o); assert.equal(targetSite(tr, o), 'dnipro_metal');
  assert.equal(advance(tr, o).kind, 'coils'); assert.equal(targetSite(tr, o), 'poltava_profile'); assert.equal(advance(tr, o), null);
  const c = advance(tr, o); assert.equal(c.kind, 'profiles'); assert.ok(c.massKg > 8000 && c.massKg < 8700); assert.equal(targetSite(tr, o), 'kharkiv_forge');
});
test('замовлення на прокатку: з металобази сляби, з цеху штаби, їде до замовника', async () => {
  const { FRAMEBARS: o } = await import('../src/core/orders.js'), { slabsOf } = await import('../src/plant/shops/roll/logic.js'), tr = newTrip(o), slabs = advance(tr, o); assert.equal(slabs.kind, 'slabs'); assert.equal(targetSite(tr, o), 'dnipro_rolling');
  assert.equal(Math.round(slabs.massKg / (40 * 186 * 1070 * 7.85e-6)), Math.ceil(o.count / 3), 'з одного сляба три штаби'); assert.equal(advance(tr, o), null);
  const flats = advance(tr, o); assert.equal(flats.kind, 'flats'); assert.equal(flats.massKg, 9400); assert.ok(slabs.massKg > flats.massKg * 1.05); assert.equal(targetSite(tr, o), 'poltava_agro'); assert.equal(typeof slabsOf, 'function');
});

test('у дворі металобази метал вантажать одразу, здалеку – треба приїхати', () => {
  const w = { sites: [{ id: 'dnipro_metal', dock: { x: 100, z: 50 } }] }; assert.equal(inYard(w, 'dnipro_metal', { x: 150, z: 90 }), true);
  assert.equal(inYard(w, 'dnipro_metal', { x: 400, z: 50 }), false); assert.equal(inYard(w, 'немає', { x: 100, z: 50 }), false);
});

test('зимовий рейс – кожен п\'ятий, перший завжди літній; у сніг дощу немає', async () => {
  const { winterTrip } = await import('../src/core/trip.js'), { planLeg } = await import('../src/core/happenings.js');
  assert.equal(winterTrip(0), false); assert.equal([...Array(20).keys()].filter(winterTrip).length, 4);
  for (let seed = 1; seed < 200; seed++) for (const material of ['s65g', 's45']) assert.ok(planLeg(seed, 'toCustomer', { material, snow: true }).every(e => e.id !== 'rain'));
});
