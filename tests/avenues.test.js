// Головні вулиці міст (src/world/avenues.js): будинки, дерева, колії. Відтинки беремо з меж міст на карті, а не числами: хай куди зсунеться траса, перевірка та сама.
import test from 'node:test';
import assert from 'node:assert/strict';
import { createLayout } from '../src/world/layout.js';
import { overlap, spot } from '../src/world/centre.js';
import { avenueAt, buildAvenues, LOOKS, planAvenue, TRAM, WALK, wiredAvenues } from '../src/world/avenues.js';
import { createCity } from '../src/world/city.js';
import { placeFlags } from '../src/world/flags.js';
import { Props } from '../src/world/props.js';
import { createAutopilot, scan, scanOff } from '../src/core/autopilot.js';
import { exitPose } from '../src/core/trip.js';
import { obbHit } from '../src/truck/collide.js';
import { createSim, placeSim, stepSim, tractorBox, trailerBox, STEP } from '../src/truck/physics.js';
import { FEET, ROAD } from '../src/world/streetlife.js';

const { roads, land, terrain } = createLayout('east'), { L, wrapD } = roads, mod = s => ((s % L) + L) % L, P = (s, lat = 0) => { const p = roads.at(mod(s), lat, {}); return [p.x, p.z]; };
const towns = roads.zones.filter(z => z.kind === 'town' && !z.village && !z.centre && !roads.map.sites[z.site.idx].old), pools = [], marks = [];
for (const z of towns) for (let d = -z.half + 20, i = 0; d < z.half - 10; d += 38, i++) pools.push({ s: mod(z.s + d), lat: (i % 2 ? 1 : -1) * 4.4 });
for (const z of towns) for (const d of [-150, 30, 170]) { const p = roads.at(mod(z.s + d), 7.5, {}); marks.push([p.x, p.z, Math.sin(p.h), Math.cos(p.h)]); }
const line = z => ({ from: P(z.s - z.half + 30), to: P(z.s + z.half - 30) }), base = { floors: [2, 3], look: 'classic', trees: ['maple', 15], cafe: true };
const plan = (spec, more = {}) => planAvenue({ roads, land, spec, pools, marks, ...more }), [B, A] = towns, both = plan({ ...line(A), ...base, side: 0 }), tram = plan({ ...line(B), side: -1, floors: [4, 5], look: 'grand', trees: ['acacia', 15], tram: true, behind: [9, 16] }, { n: 1 }), all = [both, tram];
const ring = p => roads.nearestRing(p.x, p.z), things = [['trees', 0.4], ['benches', 0.9], ['bins', 0.24], ['columns', 0.9], ['tables', 0.8]], every = Q => things.flatMap(([k, r]) => Q[k].map(p => ({ ...p, r, k })));

test('будинки стоять рядом уздовж вулиці й нікому не заважають', () => {
  assert.deepEqual([A.name.uk ?? A.name, B.name.uk ?? B.name], ['Полтава', 'Дніпро']); assert.ok(both.first.length > 25 && tram.first.length > 10, `${both.first.length}, ${tram.first.length}`);
  for (const Q of all) for (const h of Q.houses) {
    for (let i = 0; i <= 6; i++) for (const v of [-0.5, 0.5]) { const [x, z] = spot(h, (i / 6 - 0.5) * h.w, v * h.d), n = roads.nearestRing(x, z); assert.ok(n.dist > (h.row === 3 ? Q.front + 20 : Q.front - 0.8), `будинок за ${n.dist.toFixed(1)} м від осі, ${n.s | 0}`); assert.ok((roads.hubGap?.(x, z) ?? 99) > 5.5, 'на перехресті');
      for (const f of roads.branches) { const { u, b } = roads.local(f, x, z); assert.ok(!(b > 0 && b < f.len && Math.abs(u) < 11), 'на бічній дорозі'); } assert.ok(roads.rivers.shore(x, z) > 13); assert.ok(!land.inView(x, z), 'затуляє прикмету'); }
    for (const w of roads.wayside) { const p = roads.at(w.s, w.side * w.lat, {}); assert.ok(!overlap({ x: p.x, z: p.z, h: p.h, w: 2.4, d: 5 }, h), 'зупинка в стіні'); }
  }
  // дотикаються лише сусіди зі спільною стіною, і лише рогами на дузі
  for (const Q of all) Q.houses.forEach((h, i) => { for (let j = 0; j < i; j++) if (overlap(h, Q.houses[j], -1.3)) assert.fail(`будинки ${j} і ${i} один в одному`); });
});
test('фасад дивиться на дорогу, сусіди різного кольору, поверхи – як у карті', () => {
  for (const Q of all) { for (const h of Q.first) { const a = ring({ x: h.x, z: h.z }).dist, [x, z] = spot(h, 0, h.d / 2); assert.ok(ring({ x, z }).dist < a - h.d / 2 + 0.6, 'спиною до дороги'); if (!h.school) assert.ok(h.fl >= Q.spec.floors[0] && h.fl <= Q.spec.floors[1]); assert.ok(LOOKS[Q.spec.look].styles.includes(h.style)); }
    for (const side of [1, -1]) { const q = Q.first.filter(h => h.side === side); for (let i = 1; i < q.length; i++) if (q[i].start - q[i - 1].end < 8) assert.notEqual(q[i].tone % 7, q[i - 1].tone % 7, 'два однакові поруч'); } }
  assert.ok(both.first.some(h => h.porch)); assert.ok(tram.houses.filter(h => h.row === 3).every(h => h.fl >= 9 && h.fl <= 16) && tram.houses.some(h => h.row === 3)); assert.ok(!plan({ ...line(B), side: -1, floors: [4, 5], look: 'grand', behind: [9, 16] }, { low: true }).houses.some(h => h.row === 3), 'на low дальших рядів немає');
});
test('школа в місті одна: без вітрин і вивісок', () => {
  for (const Q of all) { assert.ok(Q.school && Q.school.fl === 2 && Q.school.real); assert.equal(Q.houses.filter(h => h.school).length, 1); assert.ok(!Q.signs.some(g => g.house === Q.school)); assert.ok(ring(Q.school).dist - Q.school.d / 2 > 14.3, 'школа впритул до вулиці'); }
  assert.ok(!plan({ ...line(B), side: 1, floors: [4, 5], look: 'grand' }, { prior: tram.houses }).school, 'друга школа в тому самому місті');
});
test('речі стоять за смугою, де ходять люди, не в будинках і не одна на одній', () => {
  for (const Q of all) { const T = every(Q); assert.ok(Q.trees.length > 20 && Q.benches.length > 8 && Q.columns.length);
    for (const a of T) { const d = ring(a).dist; assert.ok(d - a.r > ROAD && d - a.r > FEET[1] - 0.05, `${a.k}: ${(d - a.r).toFixed(2)} м від осі`); for (const h of Q.houses) assert.ok(!overlap({ x: a.x, z: a.z, h: 0, w: a.r * 1.4, d: a.r * 1.4 }, h), a.k + ' у будинку'); }
    for (let i = 0; i < T.length; i++) for (let j = 0; j < i; j++) assert.ok(Math.hypot(T[i].x - T[j].x, T[i].z - T[j].z) > T[i].r + T[j].r, `${T[i].k} і ${T[j].k}`);
    for (const q of Q.paved) assert.ok(q.a >= WALK && q.b <= Q.front + (q.a < Q.front ? 0.01 : 2.01) && q.d1 > q.d0); for (const h of Q.first) assert.ok(Q.paved.some(q => q.side === h.side && q.d0 <= h.start && q.d1 >= h.end), 'будинок без хідника');
  }
});
test('дерева не затуляють знаків, ліхтарів, переходів і виїздів із дворів', () => {
  for (const Q of all) for (const t of Q.trees) {
    for (const [x, z, nx, nz] of marks) { const dx = t.x - x, dz = t.z - z, a = dx * nx + dz * nz; assert.ok(a < 0 || a > 37 || Math.abs(dx * nz - dz * nx) > 3.3, 'дерево перед знаком'); } for (const l of pools) if (l.lat * t.side > 0) assert.ok(Math.abs(wrapD(t.s, l.s)) > 3.1, 'під ліхтарем');
    for (const c of roads.controls) if (c.kind !== 'junction') assert.ok(Math.abs(wrapD(t.s, c.s)) > (c.half ?? 0) + 12, 'біля переходу'); for (const f of roads.branches) if (!f.hub && f.side === t.side) assert.ok(Math.abs(wrapD(t.s, f.s)) > 32, 'біля виїзду');
  }
});
test('трамвай: дві рівнобіжні колії, вільні від усього, кінці – за будинками', () => {
  assert.equal(tram.tracks.length, 2); const [p, q] = tram.tracks, seg = (x, z, T) => { let m = 1e9; for (let i = 0; i + 1 < T.length; i++) { const [ax, az] = T[i], dx = T[i + 1][0] - ax, dz = T[i + 1][1] - az, t = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz))); m = Math.min(m, Math.hypot(x - ax - dx * t, z - az - dz * t)); } return m; };
  for (const [x, z] of p.slice(2, -2)) assert.ok(Math.abs(seg(x, z, q) - 3.4) < 0.25, `між коліями ${seg(x, z, q).toFixed(2)} м`);
  for (const T of tram.tracks) { for (const e of [T[0], T.at(-1)]) assert.ok(roads.nearestRing(...e).dist > tram.front + 15, 'колія обривається на видноті'); for (let i = 1; i + 1 < T.length; i++) { const a = Math.atan2(T[i][0] - T[i - 1][0], T[i][1] - T[i - 1][1]), b = Math.atan2(T[i + 1][0] - T[i][0], T[i + 1][1] - T[i][1]); assert.ok(Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a))) < 0.3, 'злам колії'); }
    for (const h of tram.houses) for (let i = 0; i <= 8; i++) for (const v of [-0.5, 0, 0.5]) assert.ok(seg(...spot(h, (i / 8 - 0.5) * h.w, v * h.d), T) > 4, 'будинок на колії'); for (const a of every(tram)) assert.ok(seg(a.x, a.z, T) > TRAM.bed + a.r, a.k + ' на колії'); for (const m of tram.masts) assert.ok(seg(m.x, m.z, T) > 1.4, 'стовп у габариті вагона'); }
  assert.ok(tram.hedges.length > 4); for (const h of tram.hedges) for (const c of roads.controls) if (c.kind !== 'junction') assert.ok(!(mod(c.s - tram.s0) > h.d0 && mod(c.s - tram.s0) < h.d1), 'живопліт упоперек переходу'); assert.equal(both.tracks.length, 0);
});
test('план щоразу той самий; хибний рядок карти видно одразу', () => {
  const again = plan({ ...line(A), ...base, side: 0 }); assert.deepEqual(again.houses.map(h => [h.x, h.z, h.tone]), both.houses.map(h => [h.x, h.z, h.tone])); assert.deepEqual(again.signs.map(g => g.text), both.signs.map(g => g.text)); assert.ok(plan({ ...line(A), ...base, side: 0 }, { low: true }).trees.length < both.trees.length * 0.75);
  const { from, to } = line(A); for (const bad of [{ look: 'gothic' }, { trees: ['chestnut', 12] }, { side: 2 }, { floors: [5, 3] }, { from: to, to: from }, { tram: true }]) assert.throws(() => plan({ from, to, ...base, side: 0, ...bad }), /avenues/, JSON.stringify(bad));
});
test('avenueAt і wiredAvenues: де забудова й де дроти', () => {
  const q = { ...line(A), ...base, side: -1, wires: true }, r = { ...roads, map: { ...roads.map, avenues: [q, { ...line(B), ...base, side: 1 }] } };
  assert.ok(avenueAt(r, A.s) && avenueAt(r, A.s, -1) && !avenueAt(r, A.s, 1) && !avenueAt(r, mod(A.s + A.half + 50)) && avenueAt(r, B.s, 1)); assert.deepEqual(wiredAvenues(r.map), [{ from: q.from, to: q.to }]); assert.ok(!avenueAt({ ...roads, map: { ...roads.map, avenues: undefined } }, A.s)); assert.deepEqual(wiredAvenues({}), []);
});
/** Зібрати вулиці так, як це робить settlement.js. Дороги й рельєф – копії: buildAvenues підміняє в них висоту й вид покриття */
function build(avenues, low = false) {
  const R = { ...roads, map: { ...roads.map, avenues } }, Y = { ...terrain, gridHeight: (x, z) => terrain.gridHeight(x, z) }, props = new Props(), city = createCity(), spans = [], solid = [], put = [], taken = roads.wayside.map(w => { const p = roads.at(w.s, w.side * w.lat, {}); return { x: p.x, z: p.z, r: w.id.startsWith('stop_') ? 5 : 3 }; }), garden = [], houses = [];
  const ctx = { low, roads: R, terrain: Y, land, props, city, colliders: { add: (...a) => solid.push(a) }, wires: { span: (...a) => spans.push(a) }, signs: { p: [], n: [], add: (f, x, y, z) => put.push([x, y, z]) }, atlas: { face: new Proxy({}, { get: () => () => ({ a: 1 }) }) }, pools }; return { ctx, R, Y, A: buildAvenues(ctx, { taken, garden, houses }), props, spans, solid, put, taken, garden, houses };
}
const rows = [{ ...line(A), ...base, side: 0 }, { ...line(B), side: -1, floors: [4, 5], look: 'grand', trees: ['acacia', 17], tram: true }, { ...line(B), side: 1, floors: [5, 9], look: 'panel', lat: 21, trees: ['acacia', 15], behind: [9, 16] }];
test('геометрія: числа скінченні, хідник урівень із тротуаром і без трави, дрібне – у спільних сітках', () => {
  for (const low of [false, true]) {
    const Q = build(rows, low); let t = 0; for (const b of Q.props.cells.values()) { assert.ok(b.pos.every(Number.isFinite) && b.nor.every(Number.isFinite)); t += b.idx.length / 3; } const m = Q.A.plans.reduce((v, P) => v + P.len, 0) / 100; assert.ok(t / m < 1500, `реквізиту ${Math.round(t / m)} трикутників на 100 м`); assert.ok(Q.spans.flat(2).every(Number.isFinite) && Q.A.meshes.length <= 1, 'окрема сітка – лише літні столики');
    for (const P of Q.A.plans) for (const q of P.paved) for (let d = q.d0 + 1; d < q.d1; d += 2.3) for (let l = q.a + 0.2; l < q.b; l += 0.9) { const p = P.at(d, l, q.side); assert.notEqual(Q.R.surfaceKind(p.x, p.z), 'grass', `трава на плитах, ${p.s | 0}, ${l.toFixed(1)} м`); if (q.a < 9 && l < 12) assert.ok(Math.abs(Q.Y.heightAt(p.x, p.z) - p.y - 0.09) < 0.2, `сходинка ${(Q.Y.heightAt(p.x, p.z) - p.y).toFixed(2)} м`); }
    for (const T of Q.A.plans[1].tracks) for (const [x, z] of T) assert.notEqual(Q.R.surfaceKind(x, z), 'grass', 'трава на колії'); for (const P of Q.A.plans) for (const h of P.houses) assert.ok(Q.solid.some(a => a[0] === h.x && a[1] === h.z && a[5] === 'building'), 'крізь будинок можна проїхати');
  }
});
test('flags.js знаходить у кожному місті місце для напису «ШКОЛА»', () => {
  for (const low of [false, true]) { const Q = build(rows, low); placeFlags(Q.ctx, { houses: Q.houses, schools: [] }, Q.taken); assert.equal(Q.houses.length, 2); for (const h of Q.houses) { assert.ok(h.town); assert.ok(Q.put.some(p => Math.hypot(p[0] - h.x, p[2] - h.z) < h.d / 2 + 2), `${h.town.name.uk ?? h.town.name}: школа без напису`); } }
});
test('без поля avenues нічого не змінюється', () => { const Q = build(undefined); assert.equal(Q.A, null); assert.equal(Q.ctx.avenues, undefined); assert.equal(Q.R.surfaceKind, roads.surfaceKind); assert.equal(Q.taken.length, roads.wayside.length); });
test('виїзд із дворів: причіп за півметра не торкається ні будинків, ні тролейбусних опор, і з автопілотом, і з кермом до упору', () => {
  const Q = build(rows.map(r => ({ ...r, wires: r.side >= 0 }))), solid = Q.solid.map(([x, z, hw, hl, heading, kind]) => ({ x, z, hw: hw + 0.5, hl: hl + 0.5, heading, kind })), free = (x, z) => Q.taken.every(t => Math.hypot(t.x - x, t.z - z) > t.r + 0.4) && roads.branches.every(f => { const { u, b } = roads.local(f, x, z); return Math.abs(u) > 9 || b < 0 || b > 30; }), net = roads.network;
  const yards = roads.sites.filter(f => avenueAt(Q.R, f.s)), at = {};
  for (const f of yards) for (const side of [1, -1]) for (let d = -45; d <= 45; d += 1.5) { roads.at(f.s + d, side * 7.4, at); if (free(at.x, at.z)) solid.push({ x: at.x, z: at.z, hw: 0.65, hl: 0.65, heading: 0, kind: 'опора' }); }   // опора в кожній точці, де trolley.js може її поставити: де саме стане ряд, залежить від ліхтарів
  const sim = { cars: [], lights: [], walks: [], time: 0, wrap: d => roads.wrapD(d, 0) }, env = { heightAt: Q.Y.heightAt, surfaceAt: Q.R.surfaceKind, wetness: 0, snow: 0, trackAt: () => 1, colliders: [], nColliders: 0 }, hit = {}, o = {}; assert.ok(yards.length >= 3, `дворів на вулицях ${yards.length}`);
  for (const f of yards) for (const dir of [1, -1]) for (const lock of [null, 2]) {   // lock – за скільки метрів до осі водій викручує кермо до упору
    roads.at(f.s + dir * 200, dir * 1.875, o); const world = { sites: roads.sites, route: () => route }, route = roads.route({ x: f.dock.x, z: f.dock.z }, { x: o.x, z: o.z }, 2), p = exitPose(world, f.id, f.id), s = createSim(), b = {}, t = {}, pilot = createAutopilot(), near = solid.filter(c => Math.hypot(c.x - p.x, c.z - p.z) < 260); let inp, phase = lock === null ? 2 : 0, gone = false; s.cargoKg = 15000; placeSim(s, p.x, p.z, p.heading, env);
    for (let i = 0; i < 120 * 90 && !gone; i++) {
      if (i % 3 === 0) {
        tractorBox(s, b); trailerBox(s, t); const q = net.project(b.x, b.z, {}), r = { ...roads.nearestRing(b.x, b.z, 200) }, on = q && Math.abs(q.lat) < 6, see = on ? scan(net, sim, { s: q.s, lat: q.lat, dir, v: s.v, front: b.hl, rear: 13, hw: 1.3 }, route) : scanOff(net, sim, { x: b.x, z: b.z, hl: b.hl, speed: s.v }, b.heading, roads.nearestRoad); inp = { ...pilot({ x: b.x, z: b.z, heading: b.heading, speed: s.v }, route, see) };
        if (phase < 2) { if (Math.abs(r.lat) - b.hl < lock) phase = 1; const v = s.v * 3.6, a = b.heading - roads.at(r.s, 0, o).h - (dir > 0 ? 0 : Math.PI); inp.throttle = v < 11 ? 0.5 : 0; inp.brake = v > 13 ? 0.3 : 0; if (phase) { inp.steer = dir * f.side; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.3) phase = 2; } }
        for (const [box, who] of [[b, 'тягач'], [t, 'причіп']]) for (const c of near) if (Math.hypot(c.x - box.x, c.z - box.z) < box.hl + Math.hypot(c.hw, c.hl)) assert.ok(!obbHit(box, c, hit), `${f.id}, ${dir * f.side > 0 ? 'праворуч' : 'ліворуч'}${lock === null ? '' : ', до упору'}: ${who} зачіпає – ${c.kind}, s ${roads.nearestRing(c.x, c.z, 200)?.s | 0}`);
        gone = roads.wrapD(r.s, f.s) * dir > 60;
      }
      stepSim(s, inp, env);
    }
    assert.ok(gone, `${f.id}: не виїхав`);
  }
});
