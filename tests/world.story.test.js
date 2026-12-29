// Пагорб із вітряком, двір кузні, кав'ярня й прапори.
import assert from 'node:assert/strict';
import test from 'node:test';
import * as THREE from 'three';
import { createColliders } from '../src/world/colliders.js';
import { flagTurn, flagsMesh, placeFlags } from '../src/world/flags.js';
import { createLayout } from '../src/world/layout.js';
import { Props } from '../src/world/props.js';
import { buildRoadside } from '../src/world/roadside.js';
import { createStory, millSpot } from '../src/world/story.js';
import { buildSettlements } from '../src/world/settlement.js';

const { roads: R, terrain: T, land } = createLayout('east'), nop = new Proxy({}, { get: () => () => nop }), labels = [];
const face = new Proxy({}, { get: (_, id) => str => ({ a: 1, id, str }) }), ctx = { roads: R, terrain: T, land, colliders: createColliders(), props: new Props(), decals: nop, wires: nop, city: nop, signs: { add: (r, x, y, z) => labels.push({ str: r.str, x, y, z }) }, atlas: { face }, lamps: [], pools: [], heads: [], smoke: [], fires: [] };
buildRoadside(ctx); const towns = buildSettlements(ctx), flags = placeFlags(ctx, towns, towns.taken), M = millSpot(R.map);

test('пагорб: ліворуч від М-03 дорогою на Полтаву, вищий за дорогу, вітряк видно з 600 м з обох боків', () => {
  const q = R.nearestRing(M.x, M.z), y = T.heightAt(M.x, M.z); assert.ok(q.lat < -80 && q.lat > -135 && R.legAt(q.s) === 'М-03', `${q.s} ${q.lat}`); assert.ok(y > R.at(q.s, 0, {}).y + 5);
  for (const s of [-585, -385, -185, 215, 415, 595].map(d => q.s + d)) { const e = R.at(s, s < q.s ? 1.9 : -1.9, {}), D = Math.hypot(M.x - e.x, M.z - e.z); for (let t = 0.02; t < 0.97; t += 0.01) assert.ok(T.heightAt(e.x + (M.x - e.x) * t, e.z + (M.z - e.z) * t) < e.y + 2.9 + (y + 4 - e.y - 2.9) * t, `рельєф закриває вітряк із s ${s} на ${(D * t).toFixed(0)} м`); }
});

test('між дорогою й вітряком дерев немає, крім садів у самому селі', async () => {
  const { plantTrees } = await import('../src/world/plants.js'), { n, d } = plantTrees(R, T, land, 40000, () => false, towns.garden); let near = 0; for (let i = 0; i < n; i++) { const x = d[i * 8], z = d[i * 8 + 2]; if (land.inView(x, z)) { const q = R.nearestRing(x, z, 400); assert.ok(R.zones.some(t => t.village && Math.abs(R.wrapD(q.s, t.s)) < t.half + 20), `дерево в просвіті: s ${q.s.toFixed(0)}, ${q.lat.toFixed(0)} м`); } if (Math.hypot(x - M.x, z - M.z) < 400) near++; }
  assert.ok(land.inView(M.x, M.z) && near > 0, 'далі від просвіту дерева лишилися'); const p = R.at(R.nearestRing(M.x, M.z).s - 285, 30, {}); assert.ok(!land.inView(p.x, p.z), 'другий бік дороги не чіпаємо');
});

test('network.towns: назва кожного міста й села трьома мовами, для навігатора', () => {
  assert.equal(R.network.towns.length, 10); for (const t of R.network.towns) for (const k of ['uk', 'en', 'de']) assert.ok(t.name?.[k]?.length > 2); assert.ok(R.network.towns.some(t => t.village && t.name.uk === 'Валки'));
});

test('двір кузні: стелаж і стіл з\'являються окремо, схована річ не заважає їхати; вітряк міняє стан', () => {
  const colliders = createColliders(), root = new THREE.Group(), story = createStory({ roads: R, terrain: T, colliders, material: new THREE.MeshBasicMaterial(), root, quality: { id: 'low' } }), f = R.sites.find(s => s.kind === 'forge'), out = [];
  const n = () => { const w = f.world(-17.5, 90 + 51.5); return colliders.near(w.x, w.z, 4, out); }, seen = id => root.getObjectByName('forge-' + id).visible;
  assert.equal(n(), 0); assert.ok(!seen('rack') && !seen('table')); story.setForgeYard({ shelf: true }); assert.ok(seen('rack') && !seen('table')); assert.equal(n(), 1); story.setForgeYard({ shelf: true, table: true }); assert.equal(n(), 2); story.setForgeYard({}); assert.equal(n(), 0);
  assert.equal(story.setMill(3), true); assert.equal(story.setMill(3), false); story.update({ x: 0, z: 0 });
});

test('кав\'ярня одна, у Ковалівці', () => { const k = labels.filter(l => l.str === 'КАВА'); assert.equal(k.length, 1); const q = R.nearestRing(k[0].x, k[0].z); assert.ok(Math.abs(R.wrapD(q.s, R.zones.find(z => z.cafe).s)) < 160); });

test('прапорів мало: по одному на в’їзді в місто й у селі, один в університеті; з однієї точки дороги видно не більше двох', () => {
  const by = k => flags.filter(f => f.kind === k), town = R.zones.filter(z => z.kind === 'town'); console.log(['entry', 'school', 'campus'].map(k => `${k} ${by(k).length}`).join(', '), 'разом', flags.length, '+ майдан');
  assert.equal(by('entry').length, town.filter(z => !z.village && !z.centre).length); assert.equal(by('school').length, town.filter(z => z.village).length); assert.equal(by('campus').length, 1); assert.equal(flags.length, by('entry').length + by('school').length + 1);
  for (const f of flags) { const q = R.nearestRing(f.x, f.z, 400); if (q) assert.ok(q.dist > 9, `${f.kind} на дорозі: ${q.dist}`); }
  assert.equal(labels.filter(l => l.str === 'ШКОЛА').length, town.filter(z => !z.centre).length); for (const l of labels.filter(l => l.str === 'ШКОЛА')) { const d = R.nearestRing(l.x, l.z).dist; assert.ok(d > 14 && d < 45, `вивіска школи за ${d.toFixed(1)} м від осі`); }
  const all = [...flags, ...R.plazas.map(p => p.world(0, p.flag.y))], o = {}; for (let s = 0; s < R.L; s += 25) { R.at(s, 0, o); const n = all.filter(f => Math.hypot(f.x - o.x, f.z - o.z) < 500).length; assert.ok(n <= 2, `s ${s}: ${n}`); }
});

test('прапор: 2 : 3, один набір екземплярів, видно з дороги, а не з ребра', () => {
  for (const low of [true, false]) { const m = flagsMesh(flags, low), b = m.geometry; b.computeBoundingBox(); const s = b.boundingBox; assert.ok(Math.abs((s.max.x - s.min.x) / (s.max.y - s.min.y) - 1.5) < 1e-6); assert.ok(m.isInstancedMesh && m.count === flags.length); }
  let edge = 0; for (let h = 0; h < 6.28; h += 0.1) { const a = flagTurn(h); if (Math.abs(Math.cos(a - h)) < 0.5) edge++; } assert.equal(edge, 0);
});

test('кожен стовбур, до якого доїде вантажівка, має межу: і біля кільця, і біля під\'їздів', async () => {
  const { plantTrees } = await import('../src/world/plants.js'), { addTrunks } = await import('../src/world/colliders.js'), wood = plantTrees(R, T, land, 40000, () => false, towns.garden), C = createColliders(), out = []; addTrunks(C, R, wood); let lane = 0;
  for (let i = 0; i < wood.n; i++) { const o = i * 8, x = wood.d[o], z = wood.d[o + 2]; if (wood.d[o + 4] === 4) continue; const by = R.branches.some(f => { const { u, b } = R.local(f, x, z); return b > 0 && b < f.len && Math.abs(u) < 20; }), r = R.nearestRing(x, z, 60); if (!by && !(r && r.dist < 50)) continue; if (by && !r) lane++; const k = C.near(x, z, 0.1, out); let ok = false; for (let j = 0; j < k; j++) ok ||= Math.hypot(out[j].x - x, out[j].z - z) < 0.01; assert.ok(ok, `стовбур без межі ${x.toFixed(0)} ${z.toFixed(0)}`); }
  assert.ok(lane > 5, `біля під'їздів далі 60 м від кільця: ${lane}`);
});

test('жодне дерево не росте на дорозі, під\'їзді чи шляху двором – зокрема садове', async () => {
  const { plantTrees } = await import('../src/world/plants.js'), { n, d } = plantTrees(R, T, land, 40000, () => false, towns.garden), bad = [];
  for (let i = 0; i < n; i++) { const o = i * 8, q = R.nearestRoad(d[o], d[o + 2]); if (q.dist < 7.9) bad.push(`${d[o].toFixed(0)} ${d[o + 2].toFixed(0)} ${q.roadId} ${q.dist.toFixed(1)}`); } assert.deepEqual(bad.slice(0, 5), []);
  for (const st of R.sites) { const r = R.nearestRoad(st.dock.x, st.dock.z); assert.ok(r.roadId.startsWith('yard:'), st.id); }
});
