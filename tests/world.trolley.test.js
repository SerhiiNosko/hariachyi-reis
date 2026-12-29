// Тролейбусні дроти (src/world/trolley.js) і прикмети Кременчука (src/world/landmarks/…)
import test from 'node:test'; import assert from 'node:assert/strict'; import fs from 'node:fs';
import { createLayout } from '../src/world/layout.js'; import { stride, trolleyRows } from '../src/world/trolley.js';
const S0 = 2900;   // до 3660 вузлів немає
const { roads } = createLayout('east'), L = roads.L, point = s => { const o = roads.at(s, 0, {}); return [o.x, o.z]; };

test('опори стоять обабіч дороги, поза проїзною частиною, а дріт не зрізає дугу', () => {
  const s0 = S0, rows = trolleyRows(roads, { from: point(s0), to: point(s0 + 900) }, [], () => true); assert.ok(rows.length > 20);
  for (const r of rows) for (const e of r.ends) assert.ok(roads.nearestRing(e.x, e.z).dist > 6.5, `s ${r.s}`);
  for (let i = 1; i < rows.length; i++) { const d = rows[i].s - rows[i - 1].s; assert.ok(d >= 6 && d <= 55, `крок ${d}`); }
  for (const R of [31, 60, 150, 400]) assert.ok(stride(1 / R) ** 2 / (8 * R) <= 0.5, `R ${R}`);
});
test('ліхтар поруч – дріт чіпляють до нього; де зайнято, опори немає', () => {
  const s0 = S0, line = { from: point(s0), to: point(s0 + 200) }, lamps = []; for (let s = s0; s < s0 + 210; s += 36) lamps.push({ s, lat: 4.4 }, { s, lat: -4.4 });
  assert.ok(trolleyRows(roads, line, lamps, () => false).every(r => r.ends.every(e => e.lamp))); assert.equal(trolleyRows(roads, line, [], () => false).length, 0);
});
test('ліхтарі через один – опора не стає впритул до ліхтаря', () => {
  const s0 = S0, lamps = []; for (let i = 0; i < 24; i++) lamps.push({ s: s0 + 34 * i + 5, lat: i % 2 ? 4.4 : -4.4 });
  const rows = trolleyRows(roads, { from: point(s0), to: point(s0 + 760) }, lamps, () => true); let near = 0, hung = 0; for (const r of rows) r.ends.forEach((e, k) => { const side = k ? -1 : 1; hung += e.lamp; near += !e.lamp && lamps.some(l => l.lat * side > 0 && Math.abs(l.s - r.s) < 6); });
  assert.ok(hung >= rows.length * 0.7, `на ліхтарях ${hung} з ${rows.length}`); assert.equal(near, 0);
});
test('біля воріт, де опор не можна, ряд стає раніше, а не пропускається', () => {
  const s0 = S0; for (let c = s0 + 100; c < s0 + 172; c += 3) {   // ворота на 32 м – де завгодно відносно кроку опор
    const gate = (x, z) => Math.abs(roads.nearestRing(x, z).s - c) < 16, rows = trolleyRows(roads, { from: point(s0), to: point(s0 + 400) }, [], (x, z) => !gate(x, z));
    for (const r of rows) for (const e of r.ends) assert.ok(!gate(e.x, e.z), `опора у воротах, s ${r.s}`);
    for (let i = 1; i < rows.length; i++) { const d = rows[i].s - rows[i - 1].s; assert.ok(d >= 6 && d <= 55, `ворота на ${c}: прогін ${d}`); }
  }
});
test('на перехрестях і колах опори не стоять на асфальті', () => {
  for (const h of roads.hubs ?? []) { const rows = trolleyRows(roads, { from: point(h.s - 150), to: point(h.s + 150) }, [], () => true); assert.ok(rows.length > 4, h.id); for (const r of rows) for (const e of r.ends) assert.ok(roads.hubGap(e.x, e.z) > 2.5, `${h.id}, s ${r.s}`); }
});
test('прикмети Кременчука в межах: hi ≤ 3000, lo ≤ 400 трикутників, файл ≤ 25 КБ, стоять на землі', async () => {
  for (const id of ['kriukiv_church', 'kremenchuk_station', 'kremenchuk_stele', 'ferris_wheel']) {
    const m = await import(`../src/world/landmarks/${id}.js`), n = d => { const g = m.build(d); g.computeBoundingBox(); assert.ok(g.boundingBox.min.y > -0.6 && g.boundingBox.min.y < 0.1, id); return g.index.count / 3; };
    assert.ok(n('hi') <= 3000 && n('lo') <= 400, id); assert.ok(fs.statSync(new URL(`../src/world/landmarks/${id}.js`, import.meta.url)).size <= 25600, id); for (const k of ['uk', 'en', 'de']) assert.ok(m.INFO.name[k], id);
  }
});
