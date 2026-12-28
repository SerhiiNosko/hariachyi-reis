import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoads, LANE_C, SHOULDER } from '../src/world/roads.js';
import { createTerrain, hills } from '../src/world/terrain.js';
import { createColliders } from '../src/world/colliders.js';

const R = createRoads(hills), T = createTerrain(R), { ring, sites } = R, { shore, level: WATER } = R.rivers;

test('кільце: радіуси ≥ 100 м, у центрі Харкова ≥ 45 м під знаком 30, підйоми ≤ 5 %, перегони 5–10 км', () => {
  for (let i = 0; i < ring.n; i++) {
    const s = i * ring.ds, r = 1 / Math.max(1e-6, Math.abs(ring.k[i])); assert.ok(r >= (R.limitAt(s) <= 30 ? 45 : r < 100 && R.limitAt(s) <= 50 ? 70 : 100), `радіус ${r.toFixed(0)} на пікеті ${s.toFixed(0)}, межа ${R.limitAt(s)}`);
    assert.ok(Math.abs(ring.y[(i + 1) % ring.n] - ring.y[i]) / ring.ds <= 0.05, `ухил на ${i}`);
  }
  const main = sites.filter(s => s.main); assert.equal(main.length, 3); main.forEach((s, i) => { const d = (main[(i + 1) % main.length].s - s.s + R.L) % R.L; assert.ok(d > 5000 && d < 10000, `${s.id}: ${d}`); });
});

test('маршрут між кожною парою сайтів: крок ≤ 10 м, без розривів і зламів, права смуга, від дока до дока', () => {
  for (const a of sites) for (const b of sites) {
    if (a === b) continue;
    const { points: p, length } = R.route(a.id, b.id), n = p.length / 2; let sum = 0;
    assert.ok(Math.hypot(p[0] - a.dock.x, p[1] - a.dock.z) < 1 && Math.hypot(p.at(-2) - b.dock.x, p.at(-1) - b.dock.z) < 1);
    for (let i = 1; i < n; i++) {
      const dx = p[2 * i] - p[2 * i - 2], dz = p[2 * i + 1] - p[2 * i - 1], d = Math.hypot(dx, dz); sum += d;
      assert.ok(d > 0.5 && d <= 10, `крок ${d}`);
      const q = R.nearestRoad(p[2 * i], p[2 * i + 1]);
      if (i > 1) { const ex = p[2 * i - 2] - p[2 * i - 4], ez = p[2 * i - 1] - p[2 * i - 3]; assert.ok((dx * ex + dz * ez) / d / Math.hypot(ex, ez) > 0.9, `злам на ${i}`); }
      if (/^(yard|spur|side)/.test(q.roadId) || sites.some(s => Math.abs(R.wrapD(q.s, s.s)) < 24)) continue;
      const along = -Math.sin(q.heading) * dx - Math.cos(q.heading) * dz;           // за напрямком осі чи назустріч
      assert.ok(Math.abs(q.lateral * Math.sign(along) - LANE_C) < 0.3, `смуга: ${q.lateral}`);
    }
    assert.ok(Math.abs(sum - length) < length * 0.01);
  }
});

test('маршрут із довільної точки, з двору й на тому самому сайті', () => {
  const o = R.at(4200, 1.9, {}), r = R.route({ x: o.x, z: o.z }, 'dnipro_metal'); assert.ok(r.length > 1500);
  for (const s of sites) { const r = R.route(s.spawn, s.id); assert.ok(r.length > 20 && r.length < 80, `${s.id} ${r.length}`); assert.ok(R.route(s.id, s.spawn).length > 60); }
});

test('nearestRoad: знак зміщення, межа швидкості, скінченні числа далеко від дороги', () => {
  const o = {};
  for (let s = 0; s < R.L; s += 37) for (const lat of [-3, 1.9, 5]) {
    R.at(s, lat, o); const q = R.nearestRoad(o.x, o.z);
    if (/^(spur|side)/.test(q.roadId)) continue;
    assert.ok(Math.abs(q.lateral - lat) < 0.15, `s=${s} lat=${lat} → ${q.lateral}`); assert.ok([30, 50, 70, 90].includes(q.limitKmh));
  }
  for (const [x, z] of [[0, 0], [2500, 2500], [-9000, 40]]) { const q = R.nearestRoad(x, z); assert.ok(Number.isFinite(q.dist) && Number.isFinite(q.heading)); }
});

test('рельєф ніде не вище за полотно, немає сходинок на узбіччі, у дворі – рівно', () => {
  const o = {};
  for (let s = 0; s < R.L; s += 2.3) for (const lat of [-6, -4, 0, 4, 6]) { R.at(s, lat, o); assert.ok(T.gridHeight(o.x, o.z) < R.ribbonHeight(o.x, o.z) - 0.02, `s=${s} lat=${lat}`); }
  for (let s = 0; s < R.L; s += 5) { if (R.bridgeAt(s) || R.bridgeAt(s + 12) || R.bridgeAt(s - 12) || R.branches.some(f => Math.abs(R.wrapD(s, f.s)) < 40)) continue; let prev = null; for (let l = 0; l <= 30; l += 0.5) { R.at(s, l, o); const y = T.heightAt(o.x, o.z); if (prev !== null) assert.ok(Math.abs(y - prev) < 0.45, `сходинка s=${s} l=${l}: ${y - prev}`); prev = y; } }
  for (const s of sites) for (let u = -60; u <= 20; u += 8) { const w = s.world(u, 90 + 30); assert.ok(Math.abs(T.heightAt(w.x, w.z) - s.y) < 1e-6); assert.equal(R.surfaceKind(w.x, w.z), 'yard'); }
});

test('surfaceAt: асфальт, узбіччя, трава', () => {
  const o = {}; for (let s = 5; s < R.L; s += 61) {
    if (R.branches.some(t => Math.abs(R.wrapD(s, t.s)) < 40)) continue;
    const k = l => { R.at(s, l, o); return R.surfaceKind(o.x, o.z); }; assert.equal(k(2), 'asphalt'); assert.equal(k(-5.2), R.inStreet(s) ? 'asphalt' : 'shoulder', 'у місті асфальт до бордюру'); const w = R.at(s, SHOULDER + 3, {}); assert.equal(k(SHOULDER + 3), R.plazaAt(w.x, w.z) ? 'yard' : R.walkAt(s, SHOULDER + 3) ? 'shoulder' : 'grass');
  }
});

test('мости: над водою, полотно вище за воду, під мостом рельєф не піднятий', () => {
  assert.ok(R.bridges.length >= 1);
  for (const b of R.bridges) { const o = R.at(b.s, 0, {}); assert.ok(shore(o.x, o.z) < 0); assert.ok(T.heightAt(o.x, o.z) - T.gridHeight(o.x, o.z) > (b.big ? 10 : 4), `${b.name.uk}: ${T.heightAt(o.x, o.z) - T.gridHeight(o.x, o.z)}`); assert.ok(b.y - (b.level ?? WATER) > 4); }
});

test('сайти: спавн, док і двері – у дворі, контрактні id', () => {
  assert.deepEqual(sites.map(s => s.id), ['dnipro_metal', 'kharkiv_forge', 'poltava_agro', 'poltava_profile', 'khpi_kmit', 'kharkiv_wire', 'dnipro_rolling']); assert.equal(sites.find(s => s.id === 'khpi_kmit').kind, 'university');
  for (const s of sites) { for (const p of [s.spawn, s.dock, s.door]) assert.equal(R.surfaceKind(p.x, p.z), 'yard'); for (const l of ['uk', 'en', 'de']) assert.ok(s.city[l] && s.name[l]); }
});

test('карта – дані: ще один сайт додається рядком, зокрема ліворуч від дороги', () => {
  const map = { ...R.map, sites: structuredClone(R.map.sites) }, k = map.sites[1], cut = k.via.findIndex(p => p[0] < 800);        // перегін Харків – Полтава, пряма ділянка
  map.sites.splice(2, 0, { id: 'extra', kind: 'plant', side: -1, at: [880, -1818], dir: [-1, 0.17], road: 'М-03', city: k.city, name: k.name, via: k.via.slice(cut) }); k.via = k.via.slice(0, cut - 2); map.sides = map.sides.filter(s => s.id !== 'elevator');
  const Q = createRoads(hills, map); assert.equal(Q.sites.length, R.sites.length + 1);
  for (const a of Q.sites) for (const b of Q.sites) if (a !== b) { const { points: q } = Q.route(a.id, b.id); for (let i = 2; i < q.length; i += 2) assert.ok(Math.hypot(q[i] - q[i - 2], q[i + 1] - q[i - 1]) <= 10); assert.ok(Math.hypot(q.at(-2) - b.dock.x, q.at(-1) - b.dock.z) < 1); }
});

test('network: at ↔ project, межі, регулювання, заборона обгону', () => {
  const { network: W } = R, o = {}, p = {};
  assert.ok(W.length > 20000 && W.length < 21500);
  for (let s = 3; s < W.length; s += 53) for (const lat of [-1.875, 0, 1.875]) {
    W.at(s, o); assert.ok([30, 50, 70, 90].includes(o.limitKmh) && typeof o.village === 'boolean' && Number.isFinite(o.k) && Number.isFinite(o.y));
    const x = o.x + Math.cos(o.heading) * lat, z = o.z - Math.sin(o.heading) * lat; assert.ok(W.project(x, z, p)); assert.ok(Math.abs(R.wrapD(p.s, s)) < 0.3 && Math.abs(p.lat - lat) < 0.05);
  }
  assert.equal(W.project(0, 0), null);
  const ids = W.controls.map(c => c.id); assert.equal(new Set(ids).size, ids.length);
  assert.ok(W.controls.filter(c => c.kind === 'light').length >= 2);
  for (const c of W.controls) { assert.ok(c.half > 0 && c.s >= 0 && c.s < W.length); if (c.kind !== 'junction') assert.equal(W.at(c.s).village, true, `${c.id} поза населеним пунктом`); assert.equal(W.at(c.s).noPass, true); }
  for (let i = 0; i < W.controls.length; i++) { const a = W.controls[i], b = W.controls[(i + 1) % W.controls.length]; assert.ok(Math.abs(R.wrapD(b.s, a.s)) > a.half + b.half + 10, `${a.id} ↔ ${b.id}`); }
  for (const b of R.bridges) assert.equal(W.at(b.s).noPass, true);
  let free = 0, run = 0, best = 0; for (let i = 0; i < 2 * ring.n; i++) { if (!R.noPass[i % ring.n]) { run++; best = Math.max(best, run); if (i < ring.n) free++; } else run = 0; }
  assert.ok(free / ring.n > 0.4 && best * ring.ds > 500, `вікна для обгону: ${free / ring.n}, ${best * ring.ds}`);
});

test('колайдери: запит без повторів, повернутий прямокутник потрапляє в усі свої клітинки', () => {
  const c = createColliders(), b = c.add(100, 100, 2, 40, Math.PI / 4, 'barrier'), out = [];
  const e = [100 - Math.sin(Math.PI / 4) * 38, 100 - Math.cos(Math.PI / 4) * 38]; const n = c.near(e[0], e[1], 3, out); assert.equal(n, 1); assert.equal(out[0], b); assert.equal(c.near(-500, 0, 10, out), 0);
});

test('зупинки автобусів: є в мережі, стоять на прямій поза перехрестями, пара на кожне місто й село', () => {
  const { stops } = R.network; assert.equal(stops.length, R.wayside.filter(w => w.id.startsWith('stop_')).length); assert.ok(stops.length >= 10);
  for (const t of stops) { assert.ok(t.side === 1 || t.side === -1); assert.ok(!R.bridgeAt(t.s)); for (const f of R.branches) assert.ok(Math.abs(R.wrapD(f.s, t.s)) > 40, `зупинка ${t.s.toFixed(0)} біля примикання`); }
});

test('мережа для руху: міста, села й мости ті самі, що на карті', () => {
  const { towns, bridges } = R.network; assert.equal(towns.filter(t => !t.village).length, R.sites.filter(s => s.main).length + R.zones.filter(z => z.centre).length); assert.equal(towns.filter(t => t.village).length, R.map.villages.length);
  for (const t of towns) { assert.equal(R.network.at(t.s, {}).village, true); assert.ok(t.half > 50); } assert.equal(bridges.length, R.bridges.length); for (const b of bridges) assert.ok(R.bridgeAt(b.s));
});

test('коридор під 2 + 2 смуги: на М-03 поза містечками й мостами ± 14 м від осі (на прямих ± 17) без посадок, стовпів, щитів і придорожніх споруд', async () => {
  const { plantTrees } = await import('../src/world/plants.js'), { createColliders } = await import('../src/world/colliders.js'), { Props } = await import('../src/world/props.js'), { buildRoadside } = await import('../src/world/roadside.js'), { furnishVerge } = await import('../src/world/verge.js'), { landUse } = await import('../src/world/land.js');
  const land = landUse(R), nop = new Proxy({}, { get: () => () => nop }), face = new Proxy({}, { get: () => () => ({ a: 1 }) }), C = createColliders(), all = [], add = C.add; C.add = (x, z, ...r) => { all.push([x, z, r[3]]); return add.call(C, x, z, ...r); };
  const ctx = { roads: R, terrain: T, land, colliders: C, props: new Props(), decals: nop, wires: nop, city: nop, signs: { add() {} }, atlas: { face }, lamps: [], pools: [], heads: [], smoke: [], fires: [] }; buildRoadside(ctx); furnishVerge(ctx, []);
  const W = R.wide.filter(q => q.id.startsWith('m03')), lane = (x, z) => { const q = R.nearestRing(x, z, 40); const w = q && W.find(w => Math.abs(R.wrapD(q.s, w.s)) < w.len); return w ? { ...q, half: w.half } : null; }, { n, d } = plantTrees(R, T, land, 40000, () => false, []);
  let len = 0; for (const w of W) { len += 2 * w.len; for (let s = w.s - w.len; s < w.s + w.len; s += 4) { assert.ok(Math.abs(R.at(s, 0, {}).k) < 1 / 480, `R ${(1 / Math.abs(R.at(s, 0, {}).k)).toFixed(0)} на ${s.toFixed(0)}`); assert.ok(!R.bridgeAt(s)); } } assert.ok(len > 2300, `${len.toFixed(0)} м`);
  for (let i = 0; i < n; i++) { const q = lane(d[i * 8], d[i * 8 + 2]); if (q) assert.ok(q.dist > q.half, `дерево: s ${q.s.toFixed(0)}, ${q.lat.toFixed(1)} м`); }
  for (const [x, z] of all) { const q = lane(x, z); if (q && q.dist > 7.6) assert.ok(q.dist > q.half, `перешкода: s ${q.s.toFixed(0)}, ${q.lat.toFixed(1)} м`); }
  for (const w of R.wayside) assert.ok(!W.some(q => Math.abs(R.wrapD(q.s, w.s)) < q.len) || Math.abs(w.lat) > 17, `${w.id}: s ${w.s.toFixed(0)}`);
});

test('міська вулиця: асфальт до бордюру лише в містах, села лишаються з узбіччям', () => {
  assert.ok(R.streets.length >= 3); for (const z of R.network.towns) assert.equal(R.inStreet(z.s), !z.village);
  for (const z of R.network.towns) if (z.village) assert.ok(!R.inStreet(z.s + z.half) && !R.inStreet(z.s - z.half));
});
