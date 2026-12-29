// Затори: автопілот, трактор попереду, подія з вантажем (гра стає на узбіччя), справжні відбійники – як у main.js, без браузера.
// node dev/audit/jam.mjs [bridge | legs] [сідів]
import { fork } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { roads, terrain, colliders } from './solids.mjs';
import { createSim, placeSim, stepSim, tractorBox, trailerBox, STEP } from '../../src/truck/physics.js'; import { obbHit } from '../../src/truck/collide.js'; import { createTrafficSim, createReferee, TRACTOR, LANE_C, KINDS } from '../../src/traffic/sim.js';
import { parkedCars } from '../../src/traffic/parked.js'; import { readPlayer } from '../../src/traffic/player.js'; import { createBoxes } from '../../src/traffic/boxes.js'; import { createAutopilot, createPullOver, scan, giveWay } from '../../src/core/autopilot.js'; import { routeFrom } from '../../src/core/trip.js'; import { createClearway } from '../../src/traffic/clearway.js';
export const net = roads.network, site = id => roads.sites.find(q => q.id === id), parked = parkedCars(net, { share: 0.45 }), HAND = 1 / 60;
/** Поставити трактор або іншу машину смугою на s */
export const put = (tr, c, s, dir, o = {}) => Object.assign(c, { active: true, kind: 'tractor', k: TRACTOR, dir, s, ps: s, lat: LANE_C * dir, pl: LANE_C * dir, f: 1, acc: 0, v: 7, free: '', body: null, dents: null, limp: false, yaw: 0, py: 0, roll: 0, dv: 0, mode: 'lane', over: null, passT: 9, stuck: 0, flash: 0, wait: 0, queue: 0, rude: false, tap: 0, dwell: 0, stop: -1, brake: false, blink: 0, color: 0 }, o);
/**
 * start – { s } на маршруті замість двору; events – на яких s починається подія з вантажем; tractor – м попереду, де їде трактор (null – як випаде); setup(tr, pl) – розставити машини.
 * Повертає найдовшу стоянку без причини, дотики, штрафи й час
 */
export function ride(from, to, seed, { start = null, events = [], tractor = null, setup = null, count = 28, limit = 1500, until = null, log = null, cargoKg = 15000, snow = false, old = false } = {}) {
  const env = { heightAt: terrain.heightAt, surfaceAt: roads.surfaceKind, wetness: 0, colliders: [], nColliders: 0 }, s = createSim(); s.cargoKg = cargoKg; const sp = site(from).spawn, route = routeFrom(roads, sp, to), p = route.points; let at0 = { x: sp.x, z: sp.z, heading: sp.heading };
  if (start) { let best = 1e9; for (let i = 0; i + 3 < p.length; i += 2) { const q = net.project(p[i], p[i + 1], {}); if (q && Math.abs(q.lat) < 3 && Math.abs(q.s - start.s) < best) { best = Math.abs(q.s - start.s); at0 = { x: p[i], z: p[i + 1], heading: Math.atan2(p[i] - p[i + 2], p[i + 1] - p[i + 3]) }; } } }
  placeSim(s, at0.x, at0.z, at0.heading, env); const rest = parked.map(c => ({ ...c })), tr = createTrafficSim(net, { count, seed, tractors: 1, parked: 2, rest, ground: terrain.heightAt, solids: colliders.near }), near = createBoxes(tr, rest), judge = createReferee(net, tr), pilot = createAutopilot(), pull = createPullOver(), way = createClearway(net, tr); tr.snow = snow;
  const b = {}, tb = {}, A = {}, H = {}, G = {}, pl = { on: false }, fines = [], touch = new Map(), todo = events.map(e => ({ s: e, on: false, done: false, fix: 0 })); let t = 0, focus = (net.project(at0.x, at0.z) ?? net.project(site(from).o.x, site(from).o.z)).s, judged = 0, inp = null, still = 0, worst = 0, where = null, ready = false, wrecks = 0, met = 0, reversed = 0;
  for (let i = 0; t < limit; t += STEP, i++) {
    if (i % 2 === 0) {
      tractorBox(s, b); trailerBox(s, tb); focus = readPlayer(net, b, tb, pl) ?? focus; pl.mass = 14700 + cargoKg; tr.update(STEP * 2, focus, pl); if ((judged += STEP * 2) > 0.1) { judged = 0; fines.push(...judge(pl.on && !pl.cross ? pl : null, t)); }
      const c = tr.cars.find(q => q.role === 'tractor'); if (!ready && pl.on && !pl.cross) { ready = true; setup?.(tr, pl, rest); if (tractor !== null) put(tr, c, (((pl.s + (pl.front + tractor) * pl.dir) % net.length) + net.length) % net.length, pl.dir); }
      if (tractor !== null && ready && !c.active && pl.on && !pl.cross && !roads.inTown?.(pl.s)) { const q = (((pl.s + 110 * pl.dir) % net.length) + net.length) % net.length; if (!tr.cars.some(o => o.active && Math.abs(tr.wrap(o.s - q)) < 30)) { put(tr, c, q, pl.dir); met++; } }   // щойно відстав – попереду наступний
      let blocked = false; for (const o of tr.cars) if (o.active && (o.x - b.x) ** 2 + (o.z - b.z) ** 2 < 900) { const k = o.body ?? o.k; Object.assign(A, { x: o.x, z: o.z, heading: o.heading, hw: k.hw, hl: k.hl }); if (obbHit(b, A, H) || obbHit(tb, A, H) || o.body && o.dv > 0) { if (!touch.has(o.id)) touch.set(o.id, { t: +t.toFixed(1), s: Math.round(pl.s), lat: +pl.lat.toFixed(2), who: `${o.kind} ${o.mode} v${o.v.toFixed(1)} lat${o.lat.toFixed(2)}` }); } }
      const on = pl.on && !pl.cross, atp = net.project(b.x, b.z, {}), see = on ? scan(net, tr, pl, route) : { stop: giveWay(net, tr, atp, b.heading), limitKmh: roads.nearestRoad(b.x, b.z)?.limitKmh ?? 20 };
      const ev = todo.find(e => !e.done && (e.on || pl.on && Math.abs(tr.wrap(pl.s - e.s)) < 12)); if (ev) ev.on = true; const chore = !!ev, red = !!see.stop;
      const aside = pull(STEP * 2, on && chore, s.v, !see.stop && see.limitKmh > 60 && !tr.sideBusy(pl.s, pl.dir)); if (old) see.side = (see.side ?? 0) + aside.side; else way(STEP * 2, see, pl, aside, s.v, chore); if (aside.stop !== null) see.stop = Math.min(see.stop ?? Infinity, aside.stop);
      if (ev) { if (Math.abs(s.v) > 0.4) ev.fix = 0; else if ((ev.fix += STEP * 2) >= 4) ev.done = true; } see.snow = snow ? 1 : 0;
      const x = s.rx + Math.sin(s.psiT) * 3, z = s.rz + Math.cos(s.psiT) * 3; env.nColliders = near(x, z, 14, env.colliders, colliders.near(x, z, 14, env.colliders)); inp = pilot({ x: b.x, z: b.z, heading: b.heading, speed: s.v }, route, see); if (way.on && !old) inp = way.drive(inp, s.v);
      const why = red || chore || !on; still = Math.abs(s.v) < 0.3 && !why && !see.wait ? still + STEP * 2 : 0; if (still > worst) { worst = still; where = { s: Math.round(pl.s), lat: +pl.lat?.toFixed(2), lead: see.leader?.gap.toFixed(1) }; } if (s.v < -0.2) reversed += STEP * 2;
      log?.({ t, s, b, pl, tr, see, chore, inp, tractor: c, still, way }); if (inp.done || still > 90 || until && until({ t, s, pl, tr, todo })) break;
    }
    stepSim(s, inp, env);
  }
  return { min: +(t / 60).toFixed(1), done: !!inp.done, worst: +worst.toFixed(1), where, touch: [...touch.values()], fines, damage: +s.damage.toFixed(3), met, reversed: +reversed.toFixed(1), events: todo.filter(e => e.done).length + '/' + todo.length };
}
/** Той самий випадок: міст через Самару, трактор попереду, подія починається за d метрів від середини мосту */
/** Перешкода просто у смузі чи на узбіччі: gap – м від бампера, lat – де стоїть, turn – кут, рад */
const SAM = net.bridges.find(b => b.half > 100).s, LONG = s => q => q.pl.s > SAM + s && q.pl.s < SAM + s + 850;   // міст через Самару: усе рахується від його середини, тож нова вісь стенда не ламає
export const wall = (gap, lat, turn, seed, o = {}) => ride('dnipro_metal', 'kharkiv_forge', seed, { start: { s: SAM + 404 }, limit: 240, until: LONG(654), setup(tr, pl) { for (const q of tr.cars) if (q.active && Math.abs(tr.wrap(q.s - pl.s)) < 60) q.active = false; const c = tr.cars.find(q => q.role === 'tractor'), k = { car: KINDS.car, truck: KINDS.truck, tractor: TRACTOR }[o.kind ?? 'tractor']; put(tr, c, pl.s + pl.front + gap + k.hl, 1, { kind: o.kind ?? 'tractor', k, lat, pl: lat, v: 0, mode: 'park', yaw: turn, py: turn }); }, ...o });
export const bridge = (d, seed, gap = 14, o = {}) => ride('dnipro_metal', 'kharkiv_forge', seed, { start: { s: SAM - 166 }, events: [SAM + d], tractor: gap, limit: 260, until: LONG(654), ...o });
if (process.argv[2] === 'worker') { process.on('message', m => { if (!m) return process.disconnect(); const [k, ...a] = m; process.send({ m, r: { bridge, wall, ride }[k](...a) }); }); process.send({}); }
else if (process.argv[1].endsWith('jam.mjs')) {
  const what = process.argv[2] ?? 'bridge', n = +(process.argv[3] ?? 2), seeds = Array.from({ length: n }, (_, i) => i + 1), ids = roads.sites.map(q => q.id), legs = ids.flatMap(a => ids.filter(b => b !== a).map(b => [a, b])), jobs = [], out = [];
  if (what === 'bridge') for (let q = -20; q <= 220; q += 20) for (const k of seeds) for (const g of [10, 22]) jobs.push(['bridge', q, k, g]);
  else if (what === 'wall') { for (const g of [0.3, 1.5, 4, 9, 20]) for (const lat of [1.9, 3, 4.1, 4.95]) for (const kind of ['tractor', 'car', 'truck']) for (const k of seeds) jobs.push(['wall', g, lat, 0, k, { kind }]); }
  else for (const [a, b] of legs) for (const k of seeds) { const L = net.length, sa = net.project(site(a).o.x, site(a).o.z).s, sb = net.project(site(b).o.x, site(b).o.z).s; let d = ((sb - sa) % L + L) % L; if (d > L / 2) d -= L; jobs.push(['ride', a, b, k, { snow: process.argv[4] === 'snow', tractor: 40, events: [((sa + d * (0.25 + 0.1 * k)) % L + L) % L] }]); }
  const total = jobs.length; await Promise.all(Array.from({ length: Math.min(8, total) }, () => new Promise(ok => { const c = fork(fileURLToPath(import.meta.url), ['worker']); c.on('message', q => { if (q.r) out.push(q); c.send(jobs.shift() ?? null); }); c.on('exit', ok); })));
  const bad = out.filter(({ r }) => r.worst > 8 || r.touch.length || r.damage || r.fines.length || (what === 'legs' && !r.done)).sort((a, b) => b.r.worst - a.r.worst); for (const { m, r } of bad.slice(0, 40)) console.log(m.slice(1).map(q => typeof q === 'object' ? q.kind ?? 'подія ' + Math.round(q.events[0]) : q).join(' '), JSON.stringify(r));
  console.log(`${what}: ${total} поїздок, із зауваженнями ${bad.length}; з дотиком ${out.filter(q => q.r.touch.length).length}; найдовша стоянка без причини ${Math.max(...out.map(q => q.r.worst))} с; застрягли (понад 30 с) ${out.filter(q => q.r.worst > 30).length}; доїхали ${out.filter(q => q.r.done).length}; зустріли тракторів ${out.reduce((a, q) => a + q.r.met + 1, 0)}`);
}
