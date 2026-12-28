// Проїзд вигаданою дорогою справжньою фізикою й автопілотом: node dev/turns/ride.mjs. Міряє бік, гальмування, запас до осьової й краю асфальту, поворотник.
import { road, noTraffic, bend } from './road.mjs';
const root = new URL('../../src/', import.meta.url).href, [{ createSim, placeSim, stepSim, tractorBox, trailerBox, STEP }, { createAutopilot, scan, turnSignal }, { createTurnBack }, { readPlayer }] = await Promise.all(['truck/physics.js', 'core/autopilot.js', 'core/turnback.js', 'traffic/player.js'].map(f => import(root + f)));
const env = { heightAt: () => 0, surfaceAt: () => 'asphalt', wetness: 0, trackAt: () => 1, colliders: [], nColliders: 0 };
/** back – розвернутися, щойно можна; sim – потік (cars можна рухати в each) */
export function ride({ net, route }, { from = 20, to = net.L - 20, dir = 1, snow = 0, cargo = 24000, back = false, sim = noTraffic(), each = null, max = 400 } = {}) {
  const e = { ...env, snow }, s = createSim(), b = {}, tb = {}, pl = { on: false }, pilot = createAutopilot(), tour = createTurnBack(), o = {}, main = route(from, to, dir); s.cargoKg = cargo; { const p = main.points; placeSim(s, p[2], p[3], Math.atan2(p[0] - p[2], p[1] - p[3]), e); }
  const r = { ay: 0, brake: 0, jerk: 0, centre: 9, edge: 9, ringIn: 99, ringOut: 0, slow: 99, art: 0, still: 0, t: 0, done: false, log: [], signal: [] }; let way = main, inp = null, last = 0, sm = 0, sg = 0, idx = 0;
  for (let i = 0; i < 120 * max; i++) {
    if (i % 2 === 0) {
      tractorBox(s, b); trailerBox(s, tb); b.speed = s.v; readPlayer(net, b, tb, pl); const q = { snow, ...(pl.on && !pl.cross ? scan(net, sim, pl, way) : { limitKmh: 50, stop: null, leader: null }) };
      if (back && !tour.on && !r.back && tour.start(net, sim, pl)) { way = tour.route; idx = 0; r.back = r.t; }
      const m = tour.step(sim, b, s.v, q), view = m ?? q; if (m?.done) r.backT = r.t - r.back;
      inp = pilot({ x: b.x, z: b.z, heading: b.heading, speed: s.v }, way, view); const p = way.points; let bd = Infinity; for (let k = Math.max(0, idx - 3); k < Math.min(p.length / 2, idx + 12); k++) { const d = (p[2 * k] - b.x) ** 2 + (p[2 * k + 1] - b.z) ** 2; if (d < bd) { bd = d; idx = k; } }
      const g = m ? m.blink : turnSignal(net, sim, pl, p, 2 * idx); if (g !== sg) { r.signal.push([+r.t.toFixed(1), g, Math.round(pl.s ?? 0)]); sg = g; } each?.({ t: r.t, s, b, tb, pl, inp, way, view, m }); if (inp.left < 12 || inp.done) { r.done = true; break; }
    }
    stepSim(s, inp, e); r.t += STEP; const a = (s.v - last) / STEP; last = s.v; const f = sm; sm += (a - sm) * (1 - Math.exp(-STEP / 0.25)); if (r.t > 3) { r.brake = Math.max(r.brake, -sm); r.jerk = Math.max(r.jerk, Math.abs(sm - f) / STEP); } r.ay = Math.max(r.ay, Math.abs(s.ay)); if (s.v < 0.3 && r.t > 5) r.still += STEP; r.art = Math.max(r.art, Math.abs(bend(s.psi - s.psiT)));
    if (i % 12 === 0 && !back) for (const [q, trailer] of [[b, 0], [tb, 1]]) { const c = Math.cos(q.heading), n = Math.sin(q.heading), ring = net.junctions.find(j => j.rc); for (const m of [-1, 1]) for (let l = -q.hl; l <= q.hl + 0.01; l += q.hl / 6) { const x = q.x + c * q.hw * m - n * l, z = q.z - n * q.hw * m - c * l, w = net.project(x, z, {}); if (ring && Math.abs(w.s - ring.s) < 34) { const d = Math.hypot(x - ring.x, z - ring.z); r.ringIn = Math.min(r.ringIn, d); if (Math.hypot(b.x - ring.x, b.z - ring.z) < 18.5 && !trailer) r.ringOut = Math.max(r.ringOut, d); continue; } net.at(w.s, o); const lat = w.lat * dir, edge = dir > 0 ? o.right : o.left; if (lat < r.centre) { r.centre = lat; r.centreS = w.s; } if (edge - lat < r.edge) { r.edge = edge - lat; r.edgeS = w.s; } } }
    if (Math.abs(s.v) > 1) r.slow = Math.min(r.slow, s.v * 3.6);
  }
  r.end = { x: b.x, z: b.z, heading: b.heading, ...pl }; r.stress = s.stress; return r;
}
const f = (v, n = 2) => v.toFixed(n).padStart(6), line = r => `бік ${f(r.ay)} гальмо ${f(r.brake)} ривок ${f(r.jerk)} | до осьової ${f(r.centre)} (s ${Math.round(r.centreS ?? 0)}) до краю ${f(r.edge)} (s ${Math.round(r.edgeS ?? 0)}) | найтихіше ${f(r.slow, 0)} км/год, ${f(r.t, 0)} с, стояв ${f(r.still, 0)} с ${r.done ? '' : 'НЕ ДОЇХАВ'} | поворотник ${r.signal.map(q => `${q[2]}:${q[1]}`).join(' ')}`;
const D = Math.PI / 180, turn = (R, deg) => [Math.abs(R) * deg * D, R];
export const COURSE = () => { const R = 31, a = R * 85 * D; return road([[200, 0], turn(R, 85), [250, 0], turn(-R, 85), [200, 0], turn(200, 40), [60, 0], turn(-250, 50), [200, 0]], { limit: s => (s < 900 ? 50 : 90), corners: [200 + a / 2, 200 + a + 250 + a / 2] }); };
if (process.argv[1].endsWith('ride.mjs')) {
  for (const snow of [0, 1]) for (const cargo of [0, 24000]) for (const dir of [1, -1]) { const c = COURSE(); console.log(`повороти ${snow ? 'сніг' : 'сухо'} ${cargo / 1000} т ${dir > 0 ? 'туди  ' : 'назад '}`, line(ride(c, { snow, cargo, dir, from: dir > 0 ? 20 : c.net.L - 20, to: dir > 0 ? c.net.L - 20 : 20 }))); }
  for (const snow of [0, 1]) for (const dir of [1, -1]) { const c = road([[260, 0], [300, 0]], { ring: 260 }), r = ride(c, { snow, dir, from: dir > 0 ? 20 : c.net.L - 20, to: dir > 0 ? c.net.L - 20 : 20 }); console.log(`кільце ${snow ? 'сніг' : 'сухо'}`, line(r), `| у кільці ${f(r.ringIn)} … ${f(r.ringOut)}`); }
  for (const kind of ['pocket', 'ring']) for (const snow of [0, 1]) for (const dir of [1, -1]) { const c = road([[700, 0]], kind === 'ring' ? { ring: 350 } : { pocket: { s: 350, side: dir } }), r = ride(c, { snow, dir, back: true, from: dir > 0 ? 20 : c.net.L - 20, to: dir > 0 ? c.net.L - 20 : 20 }); console.log(`розворот ${kind} ${snow ? 'сніг' : 'сухо'} ${dir}`, line(r), `| маневр ${f(r.backT ?? -1, 0)} с, злам ${f(r.art * 57.3, 0)}°, псування ${f(r.stress, 4)}, після: dir ${r.end.dir} lat ${f(r.end.lat)}`); }
}
