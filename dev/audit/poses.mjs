// Автопоїзд стоїть чи повільно вивертає в незручній позі – упоперек, навскоси, причепом на дорозі: чи проходять машини крізь нього.
import { net, roads } from './ride.mjs'; import { createTrafficSim } from '../../src/traffic/sim.js'; import { readPlayer } from '../../src/traffic/player.js'; import { obbHit } from '../../src/truck/collide.js'; import { DIM, TRACTOR_BOX, TRAILER_BOX } from '../../src/truck/config.js';
/** Поза: задня вісь тягача на (s, lat), кут тягача до дороги a, причепа at */
export function pose(s, lat, a, at) {
  const p = net.at(s, {}), x = p.x + Math.cos(p.heading) * lat, z = p.z - Math.sin(p.heading) * lat, h = p.heading + a, ht = p.heading + at, kx = x - Math.sin(h) * DIM.hitch, kz = z - Math.cos(h) * DIM.hitch;
  return [{ x: x - Math.sin(h) * TRACTOR_BOX.c, z: z - Math.cos(h) * TRACTOR_BOX.c, heading: h, hw: TRACTOR_BOX.hw, hl: TRACTOR_BOX.hl, speed: 0 }, { x: kx - Math.sin(ht) * TRAILER_BOX.c, z: kz - Math.cos(ht) * TRAILER_BOX.c, heading: ht, hw: TRAILER_BOX.hw, hl: TRAILER_BOX.hl, speed: 0 }];
}
export function stand(b, tb, { seed = 1, sec = 120, count = 28 } = {}) {
  const sim = createTrafficSim(net, { count, seed }), pl = { on: false }, H = {}, A = {}, mid = net.project(tb.x, tb.z, {}) ?? net.project(b.x, b.z, {}); let worst = 0, who = '', passed = 0; const was = new Map();
  for (let t = 0; t < sec; t += 1 / 60) { readPlayer(net, b, tb, pl); sim.update(1 / 60, mid.s, pl); if (t < 0.5) for (const c of sim.cars) if (Math.abs(sim.wrap(c.s - mid.s)) < 60) c.active = false;
    for (const c of sim.cars) if (c.active) { const d = sim.wrap(c.s - mid.s) * c.dir; if (was.get(c.id) < -12 && d > 12) passed++; if (Math.abs(d) > 12) was.set(c.id, d); if (Math.abs(d) > 20) continue; const k = c.body ?? c.k; Object.assign(A, { x: c.x, z: c.z, heading: c.heading, hw: k.hw, hl: k.hl }); for (const q of [b, tb]) if (obbHit(A, q, H) && H.depth > worst) { worst = H.depth; who = `${c.kind} ${c.mode} v${c.v.toFixed(1)} lat${c.lat.toFixed(1)} dir${c.dir} | on ${pl.on} cross ${pl.cross}`; } } }
  return { worst: +worst.toFixed(2), who, passed };
}
if (process.argv[1].endsWith('poses.mjs')) {
  const s0 = [2600, roads.sites[1].s, roads.sites[2].s + 6], rows = [];
  for (const s of s0) for (const [n, lat, a, at] of [['у смузі', 1.9, 0, 0], ['упоперек, центр', 0, Math.PI / 2, Math.PI / 2], ['розворот', 2, 1.2, 0.3], ['складений', -2, 2.2, 0.7], ['навскоси', 1, 0.5, 0.4], ['тягач у дворі, причіп на дорозі', 12, -Math.PI / 2, -1.3], ['задом із двору', 9, Math.PI / 2, 1.5], ['хвіст на узбіччі', 6, 0.1, 0.5]]) { const r = stand(...pose(s, lat, a, at)); rows.push([Math.round(s), n, r]); }
  for (const [s, n, r] of rows) console.log(r.worst > 0 ? 'ПЕРЕТИН' : 'добре  ', s, n, JSON.stringify(r));
}
