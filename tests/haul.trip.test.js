// Повний рейс без браузера: справжні дороги, фізика вантажівки, інші машини, світлофори й суддя порушень.
import test from 'node:test'; import assert from 'node:assert/strict';
import { createRoads } from '../src/world/roads.js'; import { createTerrain, hills } from '../src/world/terrain.js';
import { createSim, placeSim, stepSim, tractorBox, trailerBox, STEP } from '../src/truck/physics.js';
import { createTrafficSim, createReferee } from '../src/traffic/sim.js'; import { createAutopilot, scan, giveWay } from '../src/core/autopilot.js'; import { obbHit } from '../src/truck/collide.js'; import { inDock, routeFrom, exitPose } from '../src/core/trip.js';
import { createColliders } from '../src/world/colliders.js'; import { SPUR } from '../src/world/roads.js';
const roads = createRoads(hills), terrain = createTerrain(roads), net = roads.network;
import { parkedCars } from '../src/traffic/parked.js'; const parked = parkedCars(net, { share: 0.45 });
// стовпи воріт усіх дворів – як у src/world/sites.js
const posts = createColliders(); for (const f of roads.sites) for (const e of [-1, 1]) { const w = f.world(e * 8.6, SPUR + 0.5); posts.add(w.x, w.z, 0.4, 0.4, f.heading, 'barrier'); }
// фасади цехів, у які автопоїзд може впертися, розвертаючись у дворі
for (const f of roads.sites) if (!f.campus) { const w = f.world(-20, SPUR + 54.4); posts.add(w.x, w.z, 44, 0.4, f.heading, 'building'); }
export function drive(from, to, seed, { cargoKg = 15000, first = false } = {}) {
  const env = { heightAt: terrain.heightAt, surfaceAt: roads.surfaceKind, wetness: 0, colliders: [], nColliders: 0 }, s = createSim(), site = id => roads.sites.find(q => q.id === id); s.cargoKg = cargoKg; const sp = first ? exitPose(roads, from, to) : site(from).spawn; placeSim(s, sp.x, sp.z, sp.heading, env);
  const tr = createTrafficSim(net, { count: 28, seed, tractors: 1, parked: 2 }), judge = createReferee(net, tr), pilot = createAutopilot(), route = routeFrom(roads, sp, to), b = {}, tb = {}, box = {}, hit = {}, P = {}, A = {}, fines = [], pl = { on: false }; let t = 0, hits = 0, off = 0, focus = 0, judged = 0, minGap = 99, still = 0, inp = null, maxOff = 0;
  for (; t < 1500; t += STEP) {
    if (Math.round(t / STEP) % 4 === 0) {
      tractorBox(s, b); trailerBox(s, tb); const at = net.project(b.x, b.z, P); pl.on = !!at && Math.abs(at.lat) < 9; pl.gateS = at && Math.abs(at.lat) > 8 && Math.abs(s.v) < 0.6 ? at.s : null;
      if (pl.on) { net.at(at.s, A); const c = Math.cos(b.heading - A.heading); pl.s = at.s; pl.lat = at.lat; focus = at.s; pl.cross = Math.abs(c) < 0.6; pl.dir = c > 0 ? 1 : -1; pl.v = b.speed; pl.front = b.hl; pl.rear = Math.hypot(tb.x - b.x, tb.z - b.z) + tb.hl; pl.hw = b.hw; const k = tb.hl * 0.9; pl.tail = net.project(tb.x + Math.sin(tb.heading) * k, tb.z + Math.cos(tb.heading) * k, {})?.lat ?? at.lat; if (pl.cross) Object.assign(pl, { dir: 1, v: 0, front: 3, rear: 3, hw: 7 }); }
      tr.update(STEP * 4, focus, pl); if ((judged += STEP * 4) > 0.1) { judged = 0; fines.push(...judge(pl.cross ? null : pl, t)); }
      let view = null;
      if (pl.on && !pl.cross) {
        view = scan(net, tr, pl, route);
      }
      for (const c of [...tr.cars, ...parked]) if ((c.active || c.id >= 1000) && (c.x - b.x) ** 2 + (c.z - b.z) ** 2 < 900) { box.x = c.x; box.z = c.z; box.heading = c.heading; box.hw = c.k.hw; box.hl = c.k.hl; if (obbHit(b, box, hit) || obbHit(tb, box, hit)) hits++; }
      if (!view) { const wait = giveWay(net, tr, at, b.heading); if (wait !== null) view = { limitKmh: 20, stop: wait }; }
      env.nColliders = posts.near(s.rx + Math.sin(s.psiT) * 3, s.rz + Math.cos(s.psiT) * 3, 14, env.colliders); const near = roads.nearestRoad(b.x, b.z); inp = pilot({ x: b.x, z: b.z, heading: b.heading, speed: s.v }, route, view ?? { limitKmh: near.limitKmh });
      if (roads.surfaceKind(b.x, b.z) === 'grass') off++; still = s.v < 0.3 ? still + STEP * 4 : 0; if (inp.done) break; if (still > 90) break;
    }
    stepSim(s, inp, env);
  }
  tractorBox(s, b); return { t, fines, hits, off, damage: s.damage, done: inp.done, docked: inDock(site(to), b, s.v), left: inp.left, km: s.dist / 1000 };
}
/** Перший рейс: старт у дворі носом у ворота; маршрут веде прямо у ворота, а не петлею через двір */
test('перший рейс: виїжджає крізь ворота, не чіпляючи стовпів, і доїжджає', () => {
  const sp = exitPose(roads, 'dnipro_metal', 'kharkiv_forge'), r = routeFrom(roads, sp, 'kharkiv_forge'), f = roads.sites[0]; let gate = Infinity;
  for (let i = 0; i + 1 < r.points.length; i += 2) if (Math.hypot(r.points[i] - f.world(0, SPUR).x, r.points[i + 1] - f.world(0, SPUR).z) < 6) { gate = i / 2; break; }
  assert.ok(gate <= 6, `до воріт ${gate} точок маршруту`);
  const run = drive('dnipro_metal', 'kharkiv_forge', 3, { first: true }), msg = JSON.stringify(run); if (process.env.SHOW) console.log(msg);
  assert.ok(run.done && run.docked.inside, msg); assert.equal(run.damage, 0, msg); assert.equal(run.hits, 0, msg); assert.deepEqual(run.fines, [], msg); assert.equal(run.off, 0, msg);
});
const LEGS = [['dnipro_metal', 'kharkiv_forge'], ['kharkiv_forge', 'poltava_agro'], ['poltava_agro', 'dnipro_metal'], ['kharkiv_forge', 'khpi_kmit'], ['khpi_kmit', 'dnipro_metal'],
  ['dnipro_metal', 'poltava_agro'], ['poltava_agro', 'poltava_profile'], ['poltava_profile', 'kharkiv_forge']];   // ліві повороти у двір і з двору
test('автопілот проїжджає всі перегони: без зіткнень, штрафів і з’їздів, 3–10 хвилин кожен (сусідні двори – швидше)', () => {
  for (const [a, b] of LEGS) for (const seed of [1, 2]) {
    const r = drive(a, b, seed), msg = `${a} → ${b}, сід ${seed}: ${JSON.stringify(r)}`; if (process.env.SHOW) console.log(msg);
    assert.ok(r.done, 'не доїхав: ' + msg); assert.ok(r.docked.inside, 'не в доку: ' + msg); assert.equal(r.hits, 0, msg); assert.deepEqual(r.fines, [], msg); assert.equal(r.off, 0, msg); assert.equal(r.damage, 0, msg); assert.ok(r.t > (r.km < 2 ? 60 : 180) && r.t < (r.km > 9 ? 960 : 600), msg);
  }
});
