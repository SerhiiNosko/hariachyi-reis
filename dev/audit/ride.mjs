// Поїздка автопоїзда з потоком без браузера: справжні дороги, фізика, ворота. Рахує перетини прямокутників автопоїзда, машин потоку й припаркованих.
// Змінні середовища: MAP=kremenchuk – інша карта, SNOW=1 – сніг на дорозі.
import { createRoads, SPUR } from '../../src/world/roads.js'; import { createTerrain, hills } from '../../src/world/terrain.js'; import { createColliders } from '../../src/world/colliders.js';
import { createSim, placeSim, stepSim, tractorBox, trailerBox, STEP } from '../../src/truck/physics.js'; import { obbHit } from '../../src/truck/collide.js';
import { SLOW_ONES, createTrafficSim, createReferee } from '../../src/traffic/sim.js'; import { parkedCars } from '../../src/traffic/parked.js'; import { readPlayer } from '../../src/traffic/player.js'; import { createBoxes } from '../../src/traffic/boxes.js';
import { createAutopilot, scan, giveWay } from '../../src/core/autopilot.js'; import { routeFrom } from '../../src/core/trip.js'; import { createLayout } from '../../src/world/layout.js';
const made = process.env.MAP ? createLayout(process.env.MAP) : null; export const SNOW = +(process.env.SNOW ?? 0);
export const roads = made?.roads ?? createRoads(hills), terrain = made?.terrain ?? createTerrain(roads), net = roads.network, parked = parkedCars(net, { share: 0.45 });
export const site = id => roads.sites.find(s => s.id === id), legs = () => roads.sites.flatMap(a => roads.sites.filter(b => b !== a).map(b => [a.id, b.id]));
const posts = createColliders(); for (const f of roads.sites) for (const e of [-1, 1]) { const w = f.world(e * 8.6, SPUR + 0.5); posts.add(w.x, w.z, 0.4, 0.4, f.heading, 'barrier'); }
const boxOf = (c, o = {}) => { o.x = c.x; o.z = c.z; o.heading = c.heading; o.hw = (c.body ?? c.k).hw; o.hl = (c.body ?? c.k).hl; return o; };
/** each(стан) – щокроку руху машин; pilot(inp, стан) може підмінити керування */
export function drive(from, to, seed = 1, { count = 28, cargoKg = 15000, each = null, limit = 1500, patience = 240 } = {}) {
  const env = { heightAt: terrain.heightAt, surfaceAt: roads.surfaceKind, wetness: 0, colliders: [], nColliders: 0, ...(SNOW ? { snow: SNOW, trackAt: () => 1 } : {}) }, s = createSim(); s.cargoKg = cargoKg; const sp = site(from).spawn; placeSim(s, sp.x, sp.z, sp.heading, env);
  const rest = parked.map(c => ({ ...c })), tr = createTrafficSim(net, { count, seed, tractors: 1, slow: Object.keys(SLOW_ONES), patrol: true, parked: 2, rest, ground: terrain.heightAt, solids: posts.near }), near = createBoxes(tr, rest), judge = createReferee(net, tr), pilot = createAutopilot(), route = routeFrom(roads, sp, to), b = {}, tb = {}, A = {}, B = {}, H = {}, pl = { on: false }, fines = [], found = { hits: new Map(), pairs: new Map(), rest: new Map() };
  tr.snow = SNOW > 0; let t = 0, focus = net.project(site(from).o.x, site(from).o.z).s, judged = 0, inp = null, still = 0;
  const note = (k, id, d, x) => { const m = found[k], o = m.get(id); if (!o || d > o.d) m.set(id, { ...x, d: +d.toFixed(3), t: +t.toFixed(1), n: (o?.n ?? 0) + 1 }); else o.n++; };
  const who = c => `${c.kind}#${c.id} ${c.mode} v${c.v.toFixed(1)} lat${c.lat.toFixed(2)} dir${c.dir}`;
  for (let i = 0; t < limit; t += STEP, i++) {
    if (i % 4 === 0) {
      tractorBox(s, b); trailerBox(s, tb); focus = readPlayer(net, b, tb, pl) ?? focus; pl.mass = 14700 + cargoKg; tr.update(STEP * 4, focus, pl); if ((judged += STEP * 4) > 0.1) { judged = 0; fines.push(...judge(pl.on && !pl.cross ? pl : null, t)); }
      const act = tr.cars.filter(c => c.active);
      for (const c of act) { boxOf(c, A); const near = (c.x - b.x) ** 2 + (c.z - b.z) ** 2 < 900; if (near) { if (obbHit(b, A, H)) note('hits', 'т' + c.id, H.depth, { part: 'тягач', who: who(c), pl: `lat${pl.lat?.toFixed(1)} on${pl.on} cross${pl.cross} v${s.v.toFixed(1)}` }); if (obbHit(tb, A, H)) note('hits', 'п' + c.id, H.depth, { part: 'причіп', who: who(c), pl: `lat${pl.lat?.toFixed(1)} on${pl.on} cross${pl.cross} v${s.v.toFixed(1)}` }); } }
      if (i % 12 === 0) for (let p = 0; p < act.length; p++) { boxOf(act[p], A); for (let q = p + 1; q < act.length; q++) if ((act[p].x - act[q].x) ** 2 + (act[p].z - act[q].z) ** 2 < 200 && obbHit(A, boxOf(act[q], B), H)) note('pairs', act[p].id + '-' + act[q].id, H.depth, { a: who(act[p]), b: who(act[q]) }); for (const c of rest) if ((act[p].x - c.x) ** 2 + (act[p].z - c.z) ** 2 < 200 && obbHit(A, boxOf(c, B), H)) note('rest', act[p].id + '-' + c.id, H.depth, { a: who(act[p]), lat: c.lat }); }
      each?.({ t, s, b, tb, pl, tr });
      const at = net.project(b.x, b.z, {}); let view = pl.on && !pl.cross ? scan(net, tr, pl, route) : null; if (!view) { const wait = giveWay(net, tr, at, b.heading); if (wait !== null) view = { limitKmh: 20, stop: wait }; }
      { const x = s.rx + Math.sin(s.psiT) * 3, z = s.rz + Math.cos(s.psiT) * 3; env.nColliders = near(x, z, 14, env.colliders, posts.near(x, z, 14, env.colliders)); } inp = pilot({ x: b.x, z: b.z, heading: b.heading, speed: s.v }, route, view ?? { limitKmh: roads.nearestRoad(b.x, b.z).limitKmh });
      still = s.v < 0.3 ? still + STEP * 4 : 0; if (inp.done || still > patience) break;
    }
    stepSim(s, inp, env);
  }
  return { t, done: !!inp.done, fines, hits: [...found.hits.values()], pairs: [...found.pairs.values()], rest: [...found.rest.values()], loose: tr.loose.length };
}
