import test from 'node:test';
import assert from 'node:assert/strict';
import { createRoads, LANE_C, SHOULDER } from '../src/world/roads.js';
import { createTerrain, hills } from '../src/world/terrain.js';
import { createColliders } from '../src/world/colliders.js';

const R = createRoads(hills), T = createTerrain(R), { ring, sites } = R, { shore, level: WATER } = R.rivers;

test('кільце: радіуси ≥ 100 м, у центрі Харкова ≥ 45 м під знаком 30, підйоми ≤ 5 %, перегони 5–10 км', () => {
  for (let i = 0; i < ring.n; i++) {
    const s = i * ring.ds, r = 1 / Math.max(1e-6, Math.abs(ring.k[i])); assert.ok(r >= (R.hubAt(s) ? 28 : R.limitAt(s) <= 30 ? 45 : r < 100 && R.limitAt(s) <= 50 ? 70 : 100), `радіус ${r.toFixed(0)} на пікеті ${s.toFixed(0)}, межа ${R.limitAt(s)}`);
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
      const hub = R.hubs.find(h => h.inside(p[2 * i], p[2 * i + 1])); if (hub) { assert.ok(hub.edge(p[2 * i], p[2 * i + 1]) < -1.25, `${hub.id}: до краю асфальту ${(-hub.edge(p[2 * i], p[2 * i + 1])).toFixed(1)} м`); continue; }          // у вузлі смуга розширена, на колі – кільцева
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
    if (R.hubAt(s)?.round) continue; R.at(s, lat, o); const q = R.nearestRoad(o.x, o.z);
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
    if (R.branches.some(t => Math.abs(R.wrapD(s, t.s)) < 40) || R.hubAt(s) || R.pocketAt(s)) continue;
    const k = l => { R.at(s, l, o); return R.surfaceKind(o.x, o.z); }; assert.equal(k(2), 'asphalt'); assert.equal(k(-5.2), R.inStreet(s) ? 'asphalt' : 'shoulder', 'у місті асфальт до бордюру'); const w = R.at(s, SHOULDER + 3, {}); assert.equal(k(SHOULDER + 3), R.plazaAt(w.x, w.z) ? 'yard' : R.walkAt(s, SHOULDER + 3) ? 'shoulder' : 'grass');
  }
});

test('мости: над водою, полотно вище за воду, під мостом рельєф не піднятий', () => {
  assert.ok(R.bridges.length >= 1);
  for (const b of R.bridges) { const o = R.at(b.s, 0, {}); assert.ok(shore(o.x, o.z) < 0); assert.ok(T.heightAt(o.x, o.z) - T.gridHeight(o.x, o.z) > (b.big ? 10 : 4), `${b.name.uk}: ${T.heightAt(o.x, o.z) - T.gridHeight(o.x, o.z)}`); assert.ok(b.y - (b.level ?? WATER) > 4); }
});

test('сайти: спавн, док і двері – у дворі, контрактні id', () => {
  assert.deepEqual(sites.map(s => s.id), ['dnipro_metal', 'kharkiv_forge', 'poltava_agro', 'poltava_profile', 'khpi_kmit', 'kharkiv_wire', 'own_shop', 'dnipro_rolling']); assert.equal(sites.find(s => s.id === 'khpi_kmit').kind, 'university');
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
  let len = 0; for (const w of W) { len += 2 * w.len; for (let s = w.s - w.len; s < w.s + w.len; s += 4) { assert.ok(Math.abs(R.at(s, 0, {}).k) < 1 / 395, `R ${(1 / Math.abs(R.at(s, 0, {}).k)).toFixed(0)} на ${s.toFixed(0)}`); assert.ok(!R.bridgeAt(s)); } } assert.ok(len > 2300, `${len.toFixed(0)} м`);
  for (let i = 0; i < n; i++) { const q = lane(d[i * 8], d[i * 8 + 2]); if (q) assert.ok(q.dist > q.half, `дерево: s ${q.s.toFixed(0)}, ${q.lat.toFixed(1)} м`); }
  for (const [x, z] of all) { const q = lane(x, z); if (q && q.dist > 7.6) assert.ok(q.dist > q.half, `перешкода: s ${q.s.toFixed(0)}, ${q.lat.toFixed(1)} м`); }
  for (const w of R.wayside) assert.ok(!W.some(q => Math.abs(R.wrapD(q.s, w.s)) < q.len) || Math.abs(w.lat) > 17, `${w.id}: s ${w.s.toFixed(0)}`);
});

test('місця для розвороту: рівно, асфальт 12,8 м в обидва боки, без заборони обгону, перешкод і дерев; із колами – не рідше ніж 4,5 км', async () => {
  const { plantTrees } = await import('../src/world/plants.js'), { landUse } = await import('../src/world/land.js'), { createColliders } = await import('../src/world/colliders.js'), { Props } = await import('../src/world/props.js'), { buildRoadside } = await import('../src/world/roadside.js'), { furnishVerge } = await import('../src/world/verge.js');
  const T2 = R.network.turnouts, o = {}, land = landUse(R), nop = new Proxy({}, { get: () => () => nop }), face = new Proxy({}, { get: () => () => ({ a: 1 }) }), C = createColliders(), all = [], add = C.add; C.add = (x, z, ...r) => { all.push([x, z]); return add.call(C, x, z, ...r); };
  const ctx = { roads: R, terrain: T, land, colliders: C, props: new Props(), decals: nop, wires: nop, city: nop, signs: { add() {} }, atlas: { face }, lamps: [], pools: [], heads: [], smoke: [], fires: [], knock: { add(t) { all.push([t.x, t.z]); } } }; buildRoadside(ctx); furnishVerge(ctx, []); const { n, d } = plantTrees(R, T, land, 40000, () => false, []); for (let i = 0; i < n; i++) all.push([d[i * 8], d[i * 8 + 2]]);
  assert.equal(T2.length, 2 * R.pockets.length); assert.ok(R.pockets.length >= 6);
  for (const q of R.pockets) {
    for (let k = -34; k <= 34; k += 4) { assert.ok(!R.network.at(q.s + k, {}).noPass, `${q.id}: суцільна`); const y = R.at(q.s + k, 0, {}).y; for (const l of [-12.5, -9, -5, 5, 9, 12.5]) { R.at(q.s + k, l, o); assert.equal(R.surfaceKind(o.x, o.z), 'asphalt', `${q.id} ${k} ${l}`); assert.ok(Math.abs(T.heightAt(o.x, o.z) - y) < 0.12, `${q.id}: ${k} ${l}`); } }
    assert.ok(Math.abs(R.at(q.s + 40, 0, {}).y - R.at(q.s - 40, 0, {}).y) < 2.4, `${q.id}: ухил`);
    for (const [x, z] of all) { const r = R.nearestRing(x, z, 40); if (r && Math.abs(R.wrapD(r.s, q.s)) < 45) assert.ok(r.dist > R.pocketW(q, r.s) + 1, `${q.id}: перешкода ${R.wrapD(r.s, q.s).toFixed(0)}, ${r.lat.toFixed(1)}`); }
  }
  const S = [...R.pockets, ...R.hubs.filter(h => h.round)].map(q => q.s).sort((a, b) => a - b); S.forEach((s, i) => { const g = (S[(i + 1) % S.length] - s + R.L) % R.L; assert.ok(g < 4500, `${s.toFixed(0)}: до наступного ${g.toFixed(0)} м`); });
});

test('попереджувальні знаки – за 150–300 м (у місті 50–100), на місцях для розвороту стовпів немає, сусідні щити не ближче 12 м', async () => {
  const { landUse } = await import('../src/world/land.js'), { createColliders } = await import('../src/world/colliders.js'), { Props } = await import('../src/world/props.js'), { buildRoadside } = await import('../src/world/roadside.js'), { crossings } = await import('../src/fauna/herd.js');
  const nop = new Proxy({}, { get: () => () => nop }), found = [], face = new Proxy({}, { get: (_, id) => () => ({ a: 1, id }) }); buildRoadside({ roads: R, terrain: T, land: landUse(R), colliders: createColliders(), props: new Props(), decals: nop, wires: nop, city: nop, signs: { add(r, x, y, z, h) { const q = R.nearestRing(x, z, 12); if (q && r.id !== 'chevron' && r.id !== 'km' && Math.abs(Math.cos(h - q.h)) > 0.95) found.push({ id: r.id, s: q.s, lat: q.lat, dir: Math.cos(h - q.h) > 0 ? 1 : -1 }); } }, atlas: { face }, lamps: [], pools: [], heads: [], smoke: [], fires: [] });
  const has = (id, dir, s, a, b) => found.some(q => q.id === id && q.dir === dir && R.wrapD(s, q.s) * dir > a && R.wrapD(s, q.s) * dir < b); for (const h of crossings(R.network)) for (const dir of [1, -1]) assert.ok(has('cattle', dir, h.s, 149, 301), `череда ${h.s.toFixed(0)} ${dir}`);
  for (const q of R.pockets) for (const dir of [1, -1]) { assert.ok(has('turnBack', dir, q.s, 48, 60) && has('ahead', dir, q.s, 200, 260), `${q.id} ${dir}`); assert.ok(!found.some(t => Math.abs(R.wrapD(t.s, q.s)) < 49), `${q.id}: знак у кишені`); }
  for (const dir of [1, -1]) { const l = found.filter(q => q.dir === dir && q.lat * dir > 0 && Math.abs(q.lat) < 10 && !R.hubAt(q.s)).sort((a, b) => a.s - b.s); l.forEach((q, i) => { const p = l[(i + 1) % l.length], d = (p.s - q.s + R.L) % R.L; assert.ok(d < 1.5 || d > 12, `${q.id} і ${p.id} за ${d.toFixed(1)} м, s ${q.s.toFixed(0)}`); }); }
});
test('стоп-лінія: пікет у даних перехрестя збігається з намальованим і з місцем чекання на плечі', () => {
  for (const j of R.network.junctions) for (const a of j.arms) {
    if (!a.ring) { assert.equal(a.line, null, a.id); continue; }
    const h = R.hubs.find(q => q.id === j.id), dir = a.ring === 'in' ? 1 : -1, p = a.at(a.stop, {}), d = R.wrapD(R.network.project(p.x, p.z, {}).s, a.line);
    assert.ok(Math.abs(d) < 0.1, `${a.id}: ${d.toFixed(2)} м`); if (!h.round) assert.ok(Math.abs(R.wrapD(a.line, h.mid - dir * (h.arcHalf + 9))) < 0.01, a.id);
  }
});

test('міська вулиця: асфальт до бордюру лише в містах, села лишаються з узбіччям', () => {
  assert.ok(R.streets.length >= 3); for (const z of R.network.towns) assert.equal(R.inStreet(z.s), !z.village);
  for (const z of R.network.towns) if (z.village) assert.ok(!R.inStreet(z.s + z.half) && !R.inStreet(z.s - z.half));
});

test('бічні вулиці міських перехресть: тротуар від вузла до кінця плеча без обриву, у селах його немає', async () => {
  const { REGIONS, createLayout } = await import('../src/world/layout.js'); let n = 0;
  for (const id of Object.keys(REGIONS)) { const { roads: Q } = createLayout(id); for (const f of Q.branches) {
    if (!f.hub?.city) { assert.equal(f.pave, undefined, f.id); continue; } n++; const wide = f.end ? f.end.b - f.end.half - f.end.taper : f.len; assert.ok(f.pave.to - f.pave.from > (f.end ? 24 : 80) && f.pave.to < wide, f.id);      // тротуар кінчається перед розворотним майданчиком
    for (const u of [-7.5, 7.5]) for (let b = f.pave.from - 6; b < f.pave.to; b += 2) { const p = f.world(u, b), y = Q.ribbonHeight(p.x, p.z) - f.at(b); assert.equal(Q.surfaceKind(p.x, p.z), 'yard', `${id} ${f.id} ${u} ${b}`); assert.ok(Math.abs(y - Q.paveY) < 0.03, `${f.id} ${b}: ${y}`); }
    const e = f.world(7.5, wide - 1); assert.equal(Q.surfaceKind(e.x, e.z), 'grass', f.id);
  } } assert.ok(n >= 10, `${n}`);
});

test('плечі, далі яких вантажівці не можна: майданчик на 12,8 м в обидва боки, далі поворот за посадку; без ends плече звичайне', async () => {
  const { createLayout, REGIONS } = await import('../src/world/layout.js'); for (const [id, all, gates] of [['east', REGIONS.kyiv.trial ? 15 : 14, 7], ['kremenchuk', 6, 2]]) {
  const { roads: Q, terrain } = createLayout(id), arms = Q.sides.filter(f => f.hub), ends = arms.filter(f => f.end), at = {}, map = Q.map; assert.equal(ends.length, all, id); assert.equal(ends.filter(f => f.end.kind === 'gate').length, gates, id);
  const open = new Set((map.exits ?? []).filter(e => !REGIONS[e.to].trial).map(e => e.at)); for (const f of arms) { assert.equal(!f.end, open.has(f.id), `${f.id}: розворот є скрізь, крім виїздів на відкриті карти`); if (!f.end) assert.equal(f.len, 160); }
  for (const f of ends) {
    const { b, half, taper, pave, stop, tail } = f.end, arm = Q.network.junctions.flatMap(j => j.arms).find(a => a.id === f.id); assert.deepEqual(arm.turn, { b, half, taper, pave }); assert.equal(arm.len, f.len + tail); assert.ok(stop - b > half + taper, 'ворота далі за майданчик'); assert.ok(b - half - taper > f.hub.tan + 14, `${f.id}: майданчик починається за вузлом`);
    for (let d = b - half; d <= b + half; d += 5) for (const u of [-pave + 0.3, -8, 0, 8, pave - 0.3]) { const p = f.world(u, d); assert.equal(Q.surfaceKind(p.x, p.z), 'asphalt', `${f.id} ${u} ${d}`); assert.ok(Math.abs(Q.ribbonHeight(p.x, p.z) - f.at(d)) < 0.12, `${f.id} ${u} ${d}`); assert.ok(terrain.heightAt(p.x, p.z) - f.at(d) < 0.03, `${f.id}: земля вище за асфальт ${u} ${d}`); }
    let last = null; for (let d = 60; d <= arm.len; d += 2) { arm.at(d, at); assert.equal(Q.surfaceKind(at.x, at.z), 'asphalt', `${f.id} ${d}`); const r = Q.nearestRoad(at.x, at.z); assert.ok(r.dist < 0.05 && r.roadId === 'side:' + f.id && Math.cos(r.heading - at.heading) > 0.999, `${f.id} ${d}`); if (last) { const l = Math.hypot(at.x - last.x, at.z - last.z); assert.ok(l > 1.95 && l < 2.01); assert.ok(Math.abs(at.y - last.y) < 0.13, `${f.id}: ухил ${d}`); } last = { ...at }; }
    assert.ok(Math.abs(at.heading - f.heading) > 0.6, 'кінець не видно з майданчика');
  }
  }
});

test('бічні дороги не обриваються в полі: майданчик для розвороту, або стоянка закладу, або «вантажівкам заборонено» на вузькій вулиці; біля господарств – ворота', async () => {
  const im = p => import(`../src/world/${p}.js`), [{ createLayout }, { buildRoadside }, { buildSettlements }, { Props }, { createColliders }, { createCity }] = await Promise.all(['layout', 'roadside', 'settlement', 'props', 'colliders', 'city'].map(im));
  const { roads: Q, terrain, land } = createLayout('east'), side = Q.sides.filter(f => !f.hub), ends = side.filter(f => f.end), N = Q.network.sideTurns, at = {};
  assert.equal(ends.length, 11); for (const f of side) assert.equal([f.end, f.lot, f.noTrucks].filter(Boolean).length, 1, f.id); assert.equal(N.length, ends.length); assert.equal(new Set(N.map(q => q.id)).size, N.length, 'id не повторюються');
  for (const [i, f] of ends.entries()) {
    const { b, half, taper, pave, stop, tail, kind } = f.end, n = N[i]; assert.deepEqual([n.id, n.side, n.s, n.len, n.turn], [`${f.id}:${f.side}`, f.side, f.s, f.len + tail, { b, half, taper, pave }]); assert.ok(stop - b > half + taper && b - half - taper > Q.fc + 19, f.id);
    for (let d = b - half; d <= b + half; d += 5) for (const u of [-pave + 0.3, -8, 0, 8, pave - 0.3]) { const p = f.world(u, d); assert.equal(Q.surfaceKind(p.x, p.z), 'asphalt', `${f.id} ${u} ${d}`); assert.ok(Math.abs(Q.ribbonHeight(p.x, p.z) - f.at(d)) < 0.12 && terrain.heightAt(p.x, p.z) - f.at(d) < 0.03, `${f.id} ${u} ${d}`); }
    let last = null; for (let d = 30; d <= n.len; d += 2) { n.at(d, at); assert.equal(Q.surfaceKind(at.x, at.z), 'asphalt', `${f.id} ${d}`); if (last) { const l = Math.hypot(at.x - last.x, at.z - last.z); assert.ok(l > 1.95 && l < 2.01 && Math.abs(at.y - last.y) < 0.2, `${f.id} ${d}`); } last = { ...at }; }
    if (kind !== 'yard') assert.ok(Math.abs(at.heading - f.heading) > 0.6, `${f.id}: кінець не видно з майданчика`);
  }
  const nop = new Proxy({}, { get: () => () => nop }), seen = [], face = new Proxy({}, { get: (_, id) => () => ({ a: 1, id }) }), ctx = { roads: Q, terrain, land, colliders: createColliders(), props: new Props(), decals: nop, wires: nop, city: createCity(), atlas: { face }, lamps: [], pools: [], heads: [], smoke: [], fires: [], signs: { add: (r, x, y, z) => seen.push({ id: r.id, x, z }) } };
  Object.assign(ctx, buildRoadside(ctx)); buildSettlements(ctx); const has = (f, id, u, b) => { const p = f.world(u, b); return seen.some(q => q.id === id && Math.hypot(q.x - p.x, q.z - p.z) < 1.5); };
  for (const f of side) { const e = f.end; if (f.noTrucks) assert.ok(has(f, 'noTrucks', 7.5, Q.fc + 5), f.id); if (e?.kind === 'gate') assert.ok(has(f, 'height', 2.1, e.stop), f.id); if (e?.kind === 'ban') assert.ok(has(f, 'noTrucks', 7.5, e.stop), f.id);
    if (e && e.kind !== 'ban') { const p = f.world(0, e.stop), hit = [], k = ctx.colliders.near(p.x, p.z, 1, hit); assert.ok(hit.slice(0, k).some(c => c.kind === 'barrier' && Math.hypot(c.x - p.x, c.z - p.z) < 0.5), `${f.id}: ворота тверді`); } }
});

test('нові знаки – лише де є причина: 3.26 там, де далі справді можна обганяти; 1.6 і 1.7 за таблицею ДСТУ; 1.33 за 50–100 м від школи; 5.42.1 на стоянках закладів', async () => {
  const im = p => import(`../src/world/${p}.js`), [{ createLayout, REGIONS }, { buildRoadside, steepRuns }, { buildSettlements }, { placeFlags }, { Props }, { createColliders }, { createCity }] = await Promise.all(['layout', 'roadside', 'settlement', 'flags', 'props', 'colliders', 'city'].map(im)), n = {};
  for (const id of Object.keys(REGIONS)) {
    const { roads: Q, terrain, land } = createLayout(id), nop = new Proxy({}, { get: () => () => nop }), found = [], face = new Proxy({}, { get: (_, k) => a => ({ a: 1, id: k, arg: a }) }), ctx = { roads: Q, terrain, land, colliders: createColliders(), props: new Props(), decals: nop, wires: nop, city: createCity(), atlas: { face }, lamps: [], pools: [], heads: [], smoke: [], fires: [],
      signs: { add(r, x, y, z, h) { const q = Q.nearestRing(x, z, 60); if (q) found.push({ id: r.id, arg: r.arg, s: q.s, lat: q.lat, x, z, dir: Math.cos(h - q.h) > 0 ? 1 : -1 }); } } };
    Object.assign(ctx, buildRoadside(ctx)); const t = buildSettlements(ctx), before = found.length; placeFlags(ctx, t, t.taken); const of = k => found.filter(q => q.id === k), schools = found.slice(before).filter(q => q.id === 'label' && q.arg === 'ШКОЛА');
    for (const q of of('noPassEnd')) for (let d = 0; d < 145; d += 5) assert.ok(!Q.network.at(q.s + q.dir * d, {}).noPass, `${id}: 3.26 на ${q.s.toFixed(0)}, а за ${d} м обгін заборонено`);
    for (const q of of('kids')) { assert.ok(schools.some(c => { const d = Q.wrapD(c.s, q.s) * q.dir; return d > 38 && d < 112; }), `${id}: «Діти» на ${q.s.toFixed(0)}`); assert.ok(q.lat * q.dir > 7); for (const c of ctx.posts) if (c.dir === q.dir && c.side === q.dir) { const d = Math.abs(Q.wrapD(c.s, q.s)); assert.ok(d < 0.6 || d > 24.4, `${id}: «Діти» за ${d.toFixed(0)} м від сусіднього`); } }
    const runs = steepRuns(Q); assert.equal(of('slope').length, 2 * runs.length); for (const r of runs) assert.ok(r.pct >= 4 && r.len > 600 - (r.pct - 4) * 150, JSON.stringify(r)); for (const q of of('slope')) assert.ok(runs.some(r => { const d = Q.wrapD(q.dir > 0 ? r.a : r.b, q.s) * q.dir; return d > 15 && d < 301 && Math.sign(q.arg) === r.up * q.dir; }));
    assert.equal(of('park').length, Q.sides.filter(f => f.lot).length); n[id] = [of('noPassEnd').length, of('kids').length, runs.length];
  }
  assert.deepEqual(n.east.map(k => k > 0), [true, true, false]); assert.deepEqual(n.kremenchuk.map(k => k > 0), [true, true, true]);
});
