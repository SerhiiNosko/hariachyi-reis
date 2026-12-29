// Розворот на майданчику бічного плеча, справжня фізика: nice -n 10 node dev/turns/armback.mjs. Бік, складання, запас до краю асфальту, місце після розвороту.
// Плечі – справжні (junctions[].arms[].turn), а якщо таких у world ще немає – вигадане пряме плече з такими самими розмірами.
import { createSim, placeSim, stepSim, tractorBox, trailerBox, STEP } from '../../src/truck/physics.js'; import { createAutopilot } from '../../src/core/autopilot.js'; import { createTurnBack } from '../../src/core/turnback.js';
/** Пряме плече від центра (0, 0) з курсом h; from – де починається асфальт */
export const plainArm = (b = 130, h = 0.6) => ({ id: 'x:test', ring: null, a: h, len: b + 116, stop: 25, turn: { b, half: 35, taper: 14, pave: 12.8 }, at: (d, o = {}) => Object.assign(o, { x: -Math.sin(h) * d, z: -Math.cos(h) * d, heading: h }) });
export const netOf = arm => ({ junctions: [{ id: 'x', x: 0, z: 0, arms: [arm] }] }), quiet = () => ({ cars: [], lights: [], hold: null, wrap: d => d });
const bend = a => Math.atan2(Math.sin(a), Math.cos(a));
/** from – м від центра, звідки їде; v – з якою швидкістю; sim, each – потік; see(b) – що бачить водій (scanOff). Повертає { t, ay, art, edge, stress, still, end: { d, lat, dir } } */
export function turnOn(net, arm, { from = 25, v = 5.5, snow = 0, cargo = 15000, sim = quiet(), each = null, see = null, max = 240, env = {} } = {}) {
  const e = { heightAt: () => 0, surfaceAt: () => 'asphalt', wetness: 0, trackAt: () => 1, colliders: [], nColliders: 0, ...env, snow }, s = createSim(), b = {}, tb = {}, pl = { on: false, parts: [b, tb] }, pilot = createAutopilot(), tour = createTurnBack(), o = {}; s.cargoKg = cargo;
  const T = arm.turn, put = (d, lat) => { arm.at(d, o); return [o.x + Math.cos(o.heading) * lat, o.z - Math.sin(o.heading) * lat]; }, where = (x, z) => { arm.at(T.b, o); const dx = x - o.x, dz = z - o.z, h = o.heading; return { d: T.b - dx * Math.sin(h) - dz * Math.cos(h), lat: dx * Math.cos(h) - dz * Math.sin(h) }; };
  const wide = d => { const k = Math.abs(d - T.b); return k <= T.half ? T.pave : k >= T.half + T.taper ? 4.25 : T.pave + (4.25 - T.pave) * (k - T.half) / T.taper; };
  { const p = put(from, 1.9); arm.at(from, o); placeSim(s, p[0], p[1], o.heading, e); s.v = v; } const P = []; for (let d = from; d < arm.len; d += 5) P.push(...put(d, 1.9)); const straight = { points: Float32Array.from(P) };
  const r = { t: 0, began: null, ay: 0, art: 0, edge: 99, over: 0, brake: 0, still: 0, held: 0, stress: 0, done: false }; let inp = null, sm = 0, last = s.v;
  for (let i = 0; i < max / STEP; i++, r.t += STEP) {
    if (i % 4 === 0) {
      tractorBox(s, b); trailerBox(s, tb); b.speed = s.v; if (!tour.on && r.began === null && tour.start(net, sim, pl)) r.began = r.t; each?.({ t: r.t, dt: STEP * 4, b, tb, s, sim });
      const road = { stop: null, limitKmh: 50, ...see?.(b), snow }, m = tour.step(sim, b, s.v, road); if (sim.hold) r.held += STEP * 4; if (m?.done) { r.done = true; break; } inp = pilot({ x: b.x, z: b.z, heading: b.heading, speed: s.v }, tour.route ?? straight, m ?? road); r.blink = m?.blink ?? r.blink;
      for (const q of [b, tb]) for (const l of [-1, 0, 1]) for (const w of [-1, 1]) { const x = q.x + Math.cos(q.heading) * q.hw * w - Math.sin(q.heading) * q.hl * l, z = q.z - Math.sin(q.heading) * q.hw * w - Math.cos(q.heading) * q.hl * l, c = where(x, z), spare = wide(c.d) - Math.abs(c.lat); if (spare < r.edge) { r.edge = spare; r.edgeD = c.d; } r.far = Math.max(r.far ?? 0, c.d - T.b); }
    }
    stepSim(s, inp, e); const a = (s.v - last) / STEP; last = s.v; sm += (a - sm) * (1 - Math.exp(-STEP / 0.25)); if (r.t > 2) r.brake = Math.max(r.brake, -sm); r.ay = Math.max(r.ay, Math.abs(s.ay)); r.roll = Math.min(r.roll ?? 0, s.v); r.art = Math.max(r.art, Math.abs(bend(s.psi - s.psiT))); if (s.v < 0.3) r.still += STEP;
  }
  const w = where(b.x, b.z); arm.at(T.b, o); r.end = { d: w.d, lat: w.lat, dir: Math.sign(Math.cos(b.heading - o.heading)) }; r.stress = s.stress; r.hold = sim.hold; return r;
}
const f = (v, n = 2) => v.toFixed(n), line = r => `${r.done ? 'розвернувся' : 'НЕ РОЗВЕРНУВСЯ'} за ${f(r.t - (r.began ?? 0), 0)} с, бік ${f(r.ay)}, гальмо ${f(r.brake)}, складання ${f(r.art * 57.3, 0)}°, до краю асфальту ${f(r.edge)} м (за ${f(r.edgeD, 0)} м від центра), за середину на ${f(r.far, 1)} м, стояв ${f(r.still, 0)} с, псування ${f(r.stress, 4)}${r.roll < -0.05 ? `, ВІДКОТИВСЯ ${f(r.roll)} м/с` : ''}; після: ${f(r.end.d, 0)} м від центра, lat ${f(r.end.lat)}, ${r.end.dir < 0 ? 'до центра' : 'НАЗОВНІ'}`;
if (process.argv[1]?.endsWith('armback.mjs')) {
  const { createRoads } = await import('../../src/world/roads.js'), { createTerrain, hills } = await import('../../src/world/terrain.js'), roads = createRoads(hills), ground = createTerrain(roads), net = roads.network, env = { heightAt: ground.heightAt, surfaceAt: roads.surfaceKind }, real = [...net.junctions.flatMap(j => j.arms.filter(a => a.turn)), ...net.sideTurns ?? []], set = real.length ? real.map(a => [net, a]) : [130, 160].map(b => { const a = plainArm(b); return [netOf(a), a]; });
  for (const [n, a] of set) for (const snow of [0, 1]) for (const cargo of [0, 24000]) console.log(`${real.length ? '' : 'вигадане '}${a.id} b ${a.turn.b}, ${snow ? 'сніг' : 'сухо'}, ${cargo / 1000} т: ${line(turnOn(n, a, { snow, cargo, from: a.turn.b === 160 ? 62 : 25, env: real.length ? env : {} }))}`);
}
