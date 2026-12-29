// Життя на Сумській (src/world/streetlife.js): межі, де можна ставити речі, і що нічого не заважає їхати, ходити й бачити знаки.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLayout } from '../src/world/layout.js';
import { overlap, planCentre, house, spot } from '../src/world/centre.js';
import { Facade } from '../src/world/facade.js';
import { lin } from '../src/world/build.js';
import { readFileSync } from 'node:fs';
import { plantTrees } from '../src/world/plants.js';
import { Props } from '../src/world/props.js';
import { U } from '../src/world/shared.js';
import { buildStreetLife, doorsOf, FEET, planLife, POSTERS, rangeOf, ROAD, SHOPS, WIRE } from '../src/world/streetlife.js';

const { roads, land, terrain } = createLayout('east'), RANGE = rangeOf(roads), plan = planCentre({ roads, land }), zone = roads.zones.find(z => z.centre), pools = [], garden = plan.trees.map(t => [t[0], t[1]]);
// ліхтарі – як у roadside.js: через 38 м по черзі з обох боків, крім примикань
for (let d = -zone.half + 20, i = 0; d < zone.half - 10; d += 38, i++) { const off = q => roads.branches.some(f => f.side === q && Math.abs(roads.wrapD(zone.s + d, f.s)) < 30); let side = i % 2 ? 1 : -1; if (off(side)) side = -side; if (!off(side)) pools.push({ s: zone.s + d, lat: side * 4.4 }); }
const sign = (s, lat, dir) => { const p = roads.at(s, lat, {}), h = dir > 0 ? p.h : p.h + Math.PI; return [p.x, p.z, Math.sin(h), Math.cos(h)]; }, marks = [sign(RANGE[0] + 500, -9, -1), sign(RANGE[0] + 1090, 7.5, 1), sign(RANGE[0] + 1400, -7.5, -1)];
const L = planLife({ roads, land, plan, pools, garden, marks }), low = planLife({ roads, land, plan, pools, garden, marks, low: true }), ring = p => roads.nearestRing(p.x, p.z);
const ground = [['trees', 0.4], ['benches', 0.35], ['bins', 0.25], ['racks', 0.45], ['columns', 0.9]];   // річ і півширина впоперек вулиці

test('усе стоїть на своїй ділянці, далі від дороги й від смуги, де ходять люди', () => {
  for (const P of [L, low]) for (const [k, r] of ground) for (const p of P[k]) {
    const n = ring(p), d = Math.abs(n.lat); assert.ok(d - r > ROAD, `${k} ${n.s | 0}: ${d.toFixed(2)}`); assert.ok(d - r > FEET[1], `${k} ${n.s | 0} заважає перехожим: ${(d - r).toFixed(2)}`); assert.ok(d < 12, k);
    assert.ok(roads.wrapD(n.s, RANGE[0]) > -1 && roads.wrapD(RANGE[1], n.s) > -1, k + ' поза ділянкою');
  }
  for (const t of L.tables) assert.ok(ring(t).dist - (t.big ? 1.35 : 0.9) > FEET[1], 'столик'); for (const p of L.poles) if (p.lat < 30) assert.ok(ring(p).dist - 0.15 > ROAD + 0.5, 'стовп');
});
test('речі не заходять у будинки, на бічні вулиці й одна на одну', () => {
  const all = [...ground.flatMap(([k, r]) => L[k].map(p => ({ ...p, r, k }))), ...L.tables.map(p => ({ ...p, r: 0.85, k: 'столик' })), ...L.poles.map(p => ({ ...p, r: 0.15, k: 'стовп' }))];
  for (const a of all) {
    for (const h of plan.houses) assert.ok(!overlap({ x: a.x, z: a.z, h: 0, w: a.r * 1.4, d: a.r * 1.4 }, h), `${a.k} у будинку, ${ring(a).s | 0}`);
    for (const t of plan.streets) { const dx = a.x - t.a[0], dz = a.z - t.a[1], b = dx * t.tx + dz * t.tz, u = Math.abs(-dx * t.tz + dz * t.tx); if (b > 0 && b < t.len) assert.ok(u > t.road + a.r, `${a.k} на бічній вулиці, ${ring(a).s | 0}`); }
  }
  for (let i = 0; i < all.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(all[i].x - all[j].x, all[i].z - all[j].z) > all[i].r + all[j].r, `${all[i].k} і ${all[j].k}, ${ring(all[i]).s | 0}`);
});
test('опора дротів не затуляє знака: відступає вбік, а опор не меншає', () => {
  const hides = (p, [x, z, nx, nz]) => { const dx = p.x - x, dz = p.z - z, a = dx * nx + dz * nz; return a > 0.3 && a < 15 && Math.abs(dx * nz - dz * nx) < 1; }, own = L.poles.filter(p => p.lat < 9); assert.ok(own.length > 10);
  const back = own.filter((_, i) => i % 4 === 0).map(p => { const dir = p.side > 0 ? 1 : -1; return sign(p.s + 8 * dir, p.side * p.lat, dir); }), after = planLife({ roads, land, plan, pools, garden, marks: [...marks, ...back] });
  assert.ok(back.some(m => L.poles.some(p => hides(p, m))), 'проба має закривати знаки'); for (const m of back) for (const p of after.poles) assert.ok(!hides(p, m), `опора перед знаком, ${ring(p).s | 0}`); assert.ok(after.poles.length >= L.poles.length - 2, `${after.poles.length} із ${L.poles.length}`);
});
test('дерево не затуляє знака, світлофора й ліхтаря', () => {
  assert.ok(planLife({ roads, land, plan, pools, garden }).trees.length > L.trees.length, 'знаки мають прибирати дерева');
  for (const t of L.trees) {
    for (const [x, z, nx, nz] of marks) { const dx = t.x - x, dz = t.z - z, a = dx * nx + dz * nz; assert.ok(a < 0 || a > 37 || Math.abs(dx * nz - dz * nx) > 3.3, `дерево перед знаком, ${ring(t).s | 0}`); }
    for (const c of roads.controls) if (c.kind !== 'junction') assert.ok(Math.abs(roads.wrapD(ring(t).s, c.s)) > (c.half ?? 0) + 10); for (const l of pools) if (Math.sign(l.lat) === t.side) assert.ok(Math.abs(roads.wrapD(ring(t).s, l.s)) > 2.8);
    for (const p of roads.map.places) if (p.wall) assert.ok(Math.hypot(p.at[0] - t.x, p.at[1] - t.z) > 23, 'дерево перед «градусником»');
  }
});
test('вивіски – над справжніми дверима, на стіні, без повторів поруч', () => {
  const door = lin('#5b4634').map(v => v.toFixed(4)).join();
  for (const r of [0, 1, 3].map(style => L.signs.find(g => g.house.style === style)?.house).filter(Boolean)) {      // двері шукаємо в геометрії будинку: якщо centre.js їх пересуне, тест скаже
    const F = new Facade(); house(F, r, 0, 0, () => 0, null); const c = Math.cos(r.h), s = Math.sin(r.h), us = []; for (let i = 0; i < F.p.length / 3; i++) if (F.c.slice(i * 4, i * 4 + 3).map(v => v.toFixed(4)).join() === door) us.push(c * (F.p[i * 3] - r.x) - s * (F.p[i * 3 + 2] - r.z));
    assert.ok(us.length); for (const u of doorsOf(r)) assert.ok(us.some(v => Math.abs(v - u) < 0.9), `двері на ${u.toFixed(2)}`); for (const v of us) assert.ok(doorsOf(r).some(u => Math.abs(v - u) < 0.9), 'зайві двері');
  }
  L.signs.forEach((g, i) => { assert.ok(Math.abs(g.u) + g.wide / 2 < g.house.w / 2 + 0.3, g.text + ' ширша за стіну'); assert.ok(g.wide > g.w); for (let k = Math.max(0, i - 6); k < i; k++) assert.notEqual(L.signs[k].text, g.text, 'однакові вивіски поруч'); });
  assert.equal(L.signs.filter(g => g.text === SHOPS.at(-1)[0]).length, 1); assert.ok(new Set(L.signs.map(g => g.text)).size > 20);
  for (const g of L.signs) { const [x, z] = spot(g.house, g.u, g.house.d / 2 + 1.25); assert.ok(roads.nearestRing(x, z).dist > 9, 'консоль над тротуаром, а не над дорогою'); }
});
test('дроти: вище за вантажівку, від опори до опори, пара над кожним напрямком', () => {
  assert.equal(L.lines.length, 2); for (const line of L.lines) line.forEach((p, i) => { const n = roads.nearestRing(p[0], p[2]), y = roads.at(n.s, 0, {}).y; if (n.dist < 7) assert.ok(p[1] - y > 5.5 && p[1] - y < 6.6, `висота ${(p[1] - y).toFixed(2)}`); if (i) assert.ok(Math.hypot(p[0] - line[i - 1][0], p[2] - line[i - 1][2]) < 80, `проліт на ${n.s | 0}`); });
  for (const q of L.spans) { assert.equal(q.ends.length, 2); const [a, b] = q.ends, d = Math.hypot(a.x - b.x, a.z - b.z); assert.ok(d > 10 && d < 40, `розтяжка ${d.toFixed(1)} м`); } assert.ok(L.spans.length > 40); assert.ok(WIRE.y > 5.5); assert.ok(Math.hypot(WIRE.lat - WIRE.gap - 1.9, WIRE.y - 5.7) > 1, 'дріт далі за метр від камери ззаду'); assert.ok(L.poles.length < 45);
});
test('ділянка – та сама Сумська, хоч би які були пікети', () => {
  const at = s => roads.at(s, 0, {}), a = at(RANGE[0]), b = at(RANGE[1]); assert.ok(Math.hypot(a.x - 2084, a.z + 2223) < 15, 'початок'); assert.ok(Math.hypot(b.x - 739, b.z + 1227) < 25, 'кінець'); assert.equal(L.columns.length, 7); assert.ok(L.signs.length > 140);
});
test('на low – удвічі менше, поза Харковом – нічого', () => {
  assert.ok(low.trees.length < L.trees.length * 0.7 && low.benches.length < L.benches.length * 0.6 && low.tables.length < L.tables.length * 0.6 && !low.racks.length); assert.equal(buildStreetLife({ centre: null }), null);
});
test('вага: у кадрі лише речі біля гравця, узимку столиків немає, перешкоди – дерева, тумби й стовпи', () => {
  const build = lo => { const solid = [], ctx = { low: lo, roads, land, terrain, pools, props: new Props(), colliders: { add: (...a) => solid.push(a) }, wires: { span() {} }, signs: { p: [], n: [] }, centre: { plan, floor: new Map(plan.houses.map(h => [h, 0])), plates: [] } }, trees = garden.map(t => [...t]); const life = buildStreetLife(ctx, { garden: trees }); let n = 0; for (const b of ctx.props.cells.values()) { n += b.idx.length / 3; assert.ok(b.pos.every(Number.isFinite)); } return { ...ctx.centre, n, solid, life, trees }; };
  const hi = build(false), lo = build(true), [street, summer] = hi.strips; assert.ok(hi.n < 13000, `спільні сітки ${hi.n}`); const all = q => q.n + q.strips.reduce((m, k) => m + k.g.index.count / 3, 0); assert.equal(lo.strips.length, 1); assert.ok(all(lo) < all(hi) / 2, `low ${all(lo)} проти ${all(hi)}`); assert.equal(hi.solid.length, hi.life.columns.length + hi.life.poles.length); assert.ok(hi.trees.slice(garden.length).every(t => t[4] === ROAD));
  let most = 0; for (let s = RANGE[0]; s < RANGE[1]; s += 100) { const p = roads.at(s, 1.9, {}); U.uFocus.value.set(p.x, p.y, p.z); U.uSnow.value = 0; let n = 0; for (const q of hi.strips) { q.range(q === street ? 250 : 340); n += q.g.drawRange.count / 3; } most = Math.max(most, n); U.uSnow.value = 1; summer.range(340); assert.equal(summer.g.drawRange.count, 0); street.range(250); assert.ok(street.g.drawRange.count > 0); }
  U.uSnow.value = 0; assert.ok(most < 24000, `біля гравця ${most}`); U.uFocus.value.set(0, 0, 9000); street.range(250); assert.equal(street.g.drawRange.count, 0); assert.ok(hi.plates.every(q => q.l.w > 0 && q.l.h > 0 && Number.isFinite(q.x + q.y + q.z)));
});
// plants.js пропускає дерева вулиці ближче до дороги й не проріджує їх: на low інакше лишаються порожні решітки
const joined = /sc, min\] of garden/.test(readFileSync(new URL('../src/world/plants.js', import.meta.url), 'utf8'));
test('у кожній решітці росте дерево – і на low', { skip: joined ? false : 'вулицю ще не під\'єднано в plants.js' }, () => {
  for (const [P, max] of [[L, 5000 * 3.4], [low, 1500 * 3]]) { const { d, n } = plantTrees(roads, terrain, land, max, () => false, P.trees.map(t => [t.x, t.z, t.sp ?? 1, t.sc ?? 0.6, ROAD])), at = new Set(); for (let i = 0; i < n; i++) at.add(`${d[i * 8].toFixed(1)} ${d[i * 8 + 2].toFixed(1)}`); for (const t of P.trees) assert.ok(at.has(`${Math.fround(t.x).toFixed(1)} ${Math.fround(t.z).toFixed(1)}`), `порожня решітка, ${ring(t).s | 0}`); }
});
test('написи: короткі, без цифр, адрес і марок; афіші мають по два рядки', () => {
  for (const [a, b] of SHOPS) for (const t of [a, b]) { assert.ok(t.length <= 16, t); assert.ok(!/[\d@"'«»]/.test(t), t); assert.ok(!/[a-z]/i.test(t), t); } for (const [, , head, rows, foot] of POSTERS) { assert.equal(rows.length, 2); for (const t of [head, ...rows, foot]) assert.ok(t.length <= 14 && !/\d/.test(t), t); }
});
