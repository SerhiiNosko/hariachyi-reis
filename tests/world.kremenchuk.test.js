// Карта Кременчука й Світловодська (src/world/regions/kremenchuk.js): двори, пірс, маршрути й виїзди на обох кінцях. У гру її переносить dev/kremenchuk/move.py
import test from 'node:test'; import assert from 'node:assert/strict';
import { REGIONS, createLayout } from '../src/world/layout.js'; import { gone, openGates, path } from '../src/core/exits.js';
import { SPUR } from '../src/world/roads.js'; import { createWater } from '../src/world/water.js'; import { LOW_FENCE } from '../src/world/shops.js'; import { MOOR } from '../src/story/boat.js';
const skip = !REGIONS.kremenchuk && 'карту ще не перенесено', world = id => { const { roads, terrain } = createLayout(id); return Object.assign(openGates({ roads, sites: roads.sites, route: roads.route }), { terrain }); };
const K = skip ? null : world('kremenchuk'), E = skip ? null : world('east');

test('двори стоять над водою й за 50 м від неї, пірс – на краю води', { skip }, () => {
  const v = K.roads.rivers, { at, dir } = K.roads.map.pier; assert.deepEqual(K.sites.map(s => s.id), ['kremenchuk_mecha', 'svitlovodsk_boats']);
  for (const s of K.sites) for (const p of [s.dock, s.door, s.spawn]) { assert.ok(v.shore(p.x, p.z) > 50, s.id); assert.ok(K.terrain.heightAt(p.x, p.z) > v.level + 1, s.id); }
  assert.ok(Math.abs(v.shore(...at)) < 3, `край води ${v.shore(...at)}`); assert.ok(v.shore(at[0] + 20 * dir[0], at[1] + 20 * dir[1]) < -10);
});
test('між дворами 5–6 км дорогою в обидва боки', { skip }, () => {
  for (const [a, b] of [[0, 1], [1, 0]]) { const l = K.route(K.sites[a].spawn, K.sites[b].id).length; assert.ok(l > 4800 && l < 6000, `${l}`); }
});
test('виїзди ведуть один до одного, приїзд – ще не від\'їзд', { skip }, () => {
  assert.deepEqual(path(REGIONS, 'east', 'kremenchuk'), ['east', 'kremenchuk']); assert.deepEqual(path(REGIONS, 'kremenchuk', 'east'), ['kremenchuk', 'east']);
  for (const [w, to] of [[E, 'kremenchuk'], [K, 'east']]) {
    const g = w.exits.filter(e => e.to === to); assert.equal(g.length, 1, `виїзд до ${to}`); assert.ok(w.sites.some(s => s.id === g[0].near), g[0].near);
    for (const l of ['uk', 'en', 'de']) assert.ok(g[0].label[l]); assert.ok(gone(g[0], g[0].enter));
  }
});
test('шлях до виїзду й від нього йде асфальтом', { skip }, () => {
  for (const w of [E, K]) for (const g of w.exits) for (const d of [-1, 1]) {
    const o = w.roads.at(g.arm.s + d * 260, -d * 1.875, {}), q = w.roads.at(g.arm.s + d * 260, d * 1.875, {});
    for (const r of [w.route({ x: o.x, z: o.z }, g.id, 2), w.route(g.enter, { x: q.x, z: q.z }, 2)]) for (let i = 0; i < r.points.length; i += 2) assert.equal(w.roads.surfaceKind(r.points[i], r.points[i + 1]), 'asphalt', `${g.id} ${d}: ${r.points[i]}, ${r.points[i + 1]}`);
  }
});
test('вода доходить до берега по всій карті: полотно річки не вужче за русло, яке йде навскоси', { skip }, () => {
  for (const w of [K, E]) {
    let m = null; createWater({ sky: { skyUniforms: {}, SKY_SAMPLE: '' }, roads: w.roads, root: { add: q => { m = q; } }, terrain: w.terrain }); const p = m.geometry.attributes.position, v = w.roads.rivers, H = w.roads.map.half, edge = new Map();
    for (let i = 0; i < p.count; i++) { const x = p.getX(i); if (p.getY(i) !== v.level || Math.abs(x) > H) continue; const e = edge.get(x) ?? [1e9, -1e9]; e[0] = Math.min(e[0], p.getZ(i)); e[1] = Math.max(e[1], p.getZ(i)); edge.set(x, e); }
    assert.ok(edge.size > 100); for (const [x, [a, b]] of edge) for (const z of [a, b]) assert.ok(v.mainShore(x, z) > 0, `край полотна у воді: ${x}, ${z.toFixed(0)}`);
  }
});
test('від дока човнової майстерні щоглу видно: її не закриває ні ріг майстерні, ні ліхтар', { skip }, () => {
  const f = K.roads.sites.find(s => s.id === 'svitlovodsk_boats'), { at, dir } = K.roads.map.pier, uv = (x, z) => { const l = K.roads.local(f, x, z); return [l.u, l.b - SPUR]; }, mast = uv(at[0] - dir[0] * MOOR.z - dir[1] * MOOR.x, at[1] - dir[1] * MOOR.z + dir[0] * MOOR.x);
  const deg = ([u, v], [a, b]) => Math.atan2(b - v, u - a) * 180 / Math.PI; for (const [n, eye] of [['ззаду', [-3.4, 44]], ['з кабіни', [-25.5, 44.8]]]) { const m = deg(eye, mast), corner = deg(eye, [-64, 54.4]), lamp = deg(eye, [-52, 50]); assert.ok(corner - m > 1, `${n}: щогла ${m.toFixed(1)}°, ріг майстерні ${corner.toFixed(1)}°`); assert.ok(Math.abs(m - lamp) > 0.8, `${n}: щогла ${m.toFixed(1)}°, ліхтар ${lamp.toFixed(1)}°`); }
  const [a, c] = LOW_FENCE.boats, v = 44.8 + (mast[1] - 44.8) * (66 - 25.5) / (-25.5 - mast[0]); assert.ok(v > a + 2 && v < c - 2, `промінь минає низьку огорожу: ${v.toFixed(1)}`);
});
