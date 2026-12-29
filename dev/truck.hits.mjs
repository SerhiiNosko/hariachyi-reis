// Удар автопоїзда в машину потоку, газ затиснуто: справжня фізика фури й справжній crash.js, порядок кадру – як у main.js (фура, потік, відгук фури).
//   nice -n 10 node dev/truck.hits.mjs [snow]
import { net, roads, terrain } from './audit/ride.mjs'; import * as T from '../src/truck/physics.js';
import { createTrafficSim, KINDS, LANE_C, SNOW } from '../src/traffic/sim.js'; import { readPlayer } from '../src/traffic/player.js'; import { createBoxes } from '../src/traffic/boxes.js';
/**
 * how: 'stand' – стоїть у смузі, 'ahead' – їде попереду carKmh, 'head' – назустріч у нашій смузі, 'side' – стоїть збоку, фура зачіпає її бортом.
 * edge – зачепити лише краєм: скільки метрів перекриття збоку.
 * drive(стан) → керування; без нього газ затиснуто весь час. Повертає швидкості одразу до й після удару, шлях до зупинки, пошкодження
 */
export function hit({ kind = 'car', how = 'stand', kmh = 57, carKmh = 0, kg = 12000, off = 0, edge = null, snow = false, fps = 30, sec = 25, s0 = 2450, drive = null, each = null, long = false }) {
  const env = { heightAt: terrain.heightAt, surfaceAt: roads.surfaceKind, wetness: 0, snow: snow ? 1 : 0, trackAt: () => 0.6, colliders: [], nColliders: 0 }, s = T.createSim(), p = net.at(s0, {}); s.cargoKg = kg; T.placeSim(s, p.x + Math.cos(p.heading) * LANE_C, p.z - Math.sin(p.heading) * LANE_C, p.heading, env); s.v = kmh / 3.6; s.gear = kmh > 40 ? 10 : 5;
  const tr = createTrafficSim(net, { count: 4, seed: 1, rest: [], ground: terrain.heightAt }), near = createBoxes(tr, []), b = {}, tb = {}, pl = { on: false, mass: T.totalMass(s) }, dt = 1 / fps, out = { before: null, after: null, stop: null, stopT: null, far: 0, damage: 0, events: [], kmh: [] };
  T.tractorBox(s, b); T.trailerBox(s, tb); readPlayer(net, b, tb, pl); tr.snow = snow; tr.grip = snow ? SNOW.slide : 1; tr.update(dt, s0, pl); for (const c of tr.cars) c.active = false;
  const c = tr.cars[0], k = KINDS[kind], v = carKmh / 3.6; Object.assign(c, { active: true, kind, k, dir: how === 'head' ? -1 : 1, s: s0 + 26 + k.hl + (how === 'head' ? 40 : 0), lat: LANE_C + off, v, f: 0.3, mode: how === 'head' ? 'pass' : how === 'ahead' ? 'lane' : 'park', over: null, passT: 99, body: null, free: '', yaw: 0, py: 0, dv: 0, limp: false }); c.ps = c.s; c.pl = c.lat;
  const steer = () => { const a = net.project(b.x, b.z, {}); if (!a) return 0; const q = net.at(a.s + 14, {}), dx = q.x + Math.cos(q.heading) * LANE_C - b.x, dz = q.z - Math.sin(q.heading) * LANE_C - b.z; return Math.max(-1, Math.min(1, (dx * Math.cos(b.heading) - dz * Math.sin(b.heading)) / 14 * 2.2)); };
  let acc = 0, x0 = 0, z0 = 0, hitT = null, dist = 0;
  for (let t = 0; t < sec; t += dt) {
    for (const o of tr.cars) if (o !== c) o.active = false; if (hitT === null && !c.body) { c.v = v; c.acc = 0; c.lat = edge === null ? LANE_C + off : pl.lat + b.hw + k.hw - edge; }   // до удару машина їде рівно, як задано
    const was = s.v, state = { t, s, b, tb, c, tr, pl, hitT, dt }, inp = { throttle: 1, brake: 0, steer: steer(), ...drive?.(state) }, d0 = s.dist;
    env.nColliders = near(s.rx + Math.sin(s.psiT) * 3, s.rz + Math.cos(s.psiT) * 3, 14, env.colliders, 0); s.nEvents = 0; acc += dt; while (acc >= T.STEP - 1e-9) { T.stepSim(s, inp, env); acc -= T.STEP; } for (let i = 0; i < s.nEvents; i++) out.events.push({ t, vn: s.events[i].vn, part: s.events[i].part });
    T.tractorBox(s, b); T.trailerBox(s, tb); const f = readPlayer(net, b, tb, pl) ?? pl.s; tr.update(dt, f, pl); s.nEvents = 0; for (const q of tr.knocks) if (q.by === 'player') T.struck?.(s, q); for (let i = 0; i < s.nEvents; i++) out.events.push({ t, vn: s.events[i].vn, part: s.events[i].part, local: { ...s.events[i].local } });
    if (hitT === null && (c.body || out.events.length)) { hitT = t; out.before = was * 3.6; out.after = s.v * 3.6; x0 = s.rx; z0 = s.rz; dist = s.dist; }
    if (hitT !== null) { if (out.stop === null && Math.abs(s.v) < 0.05) { out.stop = s.dist - dist; out.stopT = t - hitT; } if (out.kmh.length < t - hitT) out.kmh.push(Math.round(s.v * 3.6)); out.lat = Math.max(out.lat ?? 0, Math.abs(s.psi - s.psiT)); }
    each?.({ ...state, inp, hitT }); if (!long && t - (hitT ?? t) > 20) break;
  }
  out.far = s.dist - dist; out.damage = s.damage; out.stress = s.stress; out.hit = hitT !== null; out.car = { free: c.free, mode: c.mode, blink: c.blink, lat: c.lat, limp: !!c.limp, active: c.active, dv: c.dv }; out.sim = s; return out;
}
export const CASES = [['стоїть, 57 км/год, 26,7 т', { kmh: 57 }], ['стоїть, 68 км/год, порожній', { kmh: 68, kg: 0 }], ['попереду 20 км/год, 68 км/год', { kmh: 68, how: 'ahead', carKmh: 20 }], ['зустрічна, 53 км/год', { kmh: 53, how: 'head', carKmh: 29 }]];
if (import.meta.url === `file://${process.argv[1]}`) for (const fps of [30, 60]) for (const [name, o] of CASES) { const r = hit({ ...o, fps, snow: process.argv[2] === 'snow' }); console.log(`${fps} к/с ${name}: ${r.before?.toFixed(0)} → ${r.after?.toFixed(0)} км/год, ${r.stop === null ? 'НЕ СТАЛА, ' + r.far.toFixed(0) + ' м' : `стала за ${r.stop.toFixed(0)} м і ${r.stopT.toFixed(1)} с`}, пошкодження ${r.damage.toFixed(3)}, вантаж ${r.stress.toFixed(3)}, складання ${(r.lat * 57.3).toFixed(1)}°, щосекунди ${r.kmh.slice(0, 8).join(' ')}; авто ${JSON.stringify(r.car)}`); }
