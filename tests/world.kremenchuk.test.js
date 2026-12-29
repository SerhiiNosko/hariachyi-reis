// Карта Кременчука й Світловодська (src/world/regions/kremenchuk.js): двори, пірс, маршрути й виїзди на обох кінцях. У гру її переносить dev/kremenchuk/move.py
import test from 'node:test'; import assert from 'node:assert/strict';
import { REGIONS, createLayout } from '../src/world/layout.js'; import { gone, openGates, path } from '../src/core/exits.js';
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
