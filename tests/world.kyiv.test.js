import test from 'node:test';
import assert from 'node:assert/strict';
import { openGates } from '../src/core/exits.js';
import { routeFrom } from '../src/core/trip.js';
import { REGIONS, createLayout } from '../src/world/layout.js';
import { planLanes } from '../src/world/lanes.js';
const { map, roads: R, terrain: T } = createLayout('kyiv'), O = {}, place = id => map.places.find(p => p.id === id);

test('кільце: два мости над водою, помірні ухили', () => {
  assert.ok([true, undefined].includes(map.trial), 'trial: true – карту сховано, без поля – відкрито'); assert.ok(R.L > 11000 && R.L < 12500, `${R.L}`); assert.equal(R.bridges.length, 2);
  let up = 0, a = null; for (let s = 0; s < R.L; s += 10) { R.at(s, 0, O); if (a !== null) up = Math.max(up, Math.abs(O.y - a) / 10); a = O.y; } assert.ok(up < 0.055, `ухил ${up}`);
});
test('з Південного мосту Лавру видно з кабіни: праворуч, у кадрі, не за пагорбом', () => {
  const [lx, lz] = place('kyiv_lavra').at, base = T.heightAt(lx, lz), b = R.bridges.find(b => { R.at(b.s, 0, O); return O.x > 0; });
  for (const d of [-250, -130]) { R.at(b.s + d, 0, O); const dx = lx - O.x, dz = lz - O.z, D = Math.hypot(dx, dz), side = Math.atan2(-dx, dz) * 180 / Math.PI; assert.ok(side > 15 && side < 40, `кут ${side}`);
    let need = -99; for (let q = 20; q < D - 45; q += 8) { const t = q / D; need = Math.max(need, O.y + 2.5 + (T.heightAt(O.x + dx * t, O.z + dz * t) - O.y - 2.5) / t); } assert.ok(need - base < 15, `видно лише вище ${need - base} м`); }
});
test('пілон ліворуч від проїзду, знак «КИЇВ» – на зовнішньому боці вигину', () => {
  const side = id => R.nearestRing(...place(id).at, 60).lat; assert.ok(side('kyiv_south') < -12); assert.ok(side('kyiv_sign') < -20);
});
test('відрізки 2 + 2 не заходять на вузли, двори й примикання', () => {
  const n = R.network, blocks = [...n.controls, ...R.branches.map(f => ({ id: f.id, s: f.s, half: 20 })), ...n.turnouts.map(t => ({ id: t.id, s: t.s, half: 60 }))];
  const p = planLanes(REGIONS.kyiv.lanes, { L: R.L, sAt: (x, z) => R.nearestRing(x, z).s, blocks }); assert.equal(p.length, 2); assert.ok(p.reduce((s, q) => s + q.s1 - q.s0, 0) > 3200);
});
const open = () => openGates({ roads: R, sites: R.sites.map(({ id, dock, spawn }) => ({ id, dock, spawn })), route: R.route })   /* як у грі: двори світу не мають місця на кільці */, passes = (p, x, z, r) => { for (let i = 0; i < p.length; i += 2) if (Math.hypot(p[i] - x, p[i + 1] - z) < r) return true; return false; };
test('до майстерні ведемо повз знак і Південним мостом, назад – найкоротшим шляхом', () => {
  const W = open(), [g] = W.exits, [yard] = W.sites, sign = place('kyiv_sign').at, south = place('kyiv_south').at, there = W.route(g.enter, yard.id, 2), back = routeFrom(W, { x: yard.dock.x, z: yard.dock.z, heading: yard.dock.heading }, g.id);
  assert.ok(passes(there.points, ...sign, 80) && passes(there.points, ...south, 80)); assert.ok(!passes(back.points, ...south, 400)); assert.ok(there.length > back.length + 1000, `${there.length} ${back.length}`);
  // стик двох частин: без стрибків, розворотів і з'їздів з дороги
  for (const [{ points: p }, step] of [[there, 2], [back, 5]]) for (let i = 2; i + 3 < p.length; i += 2) { const a = [p[i] - p[i - 2], p[i + 1] - p[i - 1]], b = [p[i + 2] - p[i], p[i + 3] - p[i + 1]]; assert.ok(Math.hypot(...a) < step + 0.1); assert.ok(a[0] * b[0] + a[1] * b[1] > 0, `розворот біля ${p[i]}, ${p[i + 1]}`); assert.notEqual(R.surfaceKind(p[i], p[i + 1]), 'grass'); }
});
test('перерахунок у дорозі не розвертає: з будь-якого місця маршрут іде далі тим самим боком', () => {
  const W = open(), yard = W.sites[0], p = W.route(W.exits[0].enter, yard.id, 5).points; let rest = Infinity;
  for (let i = 60; i < p.length - 120; i += 40) { const r = W.route({ x: p[i], z: p[i + 1] }, yard.id, 5); assert.ok(r.length < rest + 1, `${p[i]}, ${p[i + 1]}: ${r.length} після ${rest}`); rest = r.length; }
  const s = W.exits[0].arm.s; R.at(s - 300, 0, O); const other = { x: O.x, z: O.z }; assert.ok(!passes(W.route(other, yard.id, 5).points, ...place('kyiv_south').at, 400), 'хто сам поїхав Північним, того не вертаємо');
});
