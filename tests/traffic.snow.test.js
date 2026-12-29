// Сніг: потік їде тихіше й далі одне від одного, ніхто ні в кого не врізається, навіть коли автопоїзд різко гальмує
import test from 'node:test'; import assert from 'node:assert/strict';
import { net, parked, terrain } from '../dev/audit/ride.mjs'; import { createTrafficSim, KINDS, LANE_C, SNOW } from '../src/traffic/sim.js'; import { obbHit } from '../src/truck/collide.js'; import { readPlayer } from '../src/traffic/player.js'; import { pose } from '../dev/audit/poses.mjs';
/** Причіп котиться за тягачем (вісь за 8 м від сідла), а не продовжує його, мов дошка: інакше на дузі корма виїжджала б назовні й била тих, хто стоїть осторонь */
const P = {}, place = (s, lat, r) => { const h = net.at(s, P).heading; r.ht = r.ht === undefined ? h : r.ht + Math.sin(h - r.ht) * r.v / 30 / 8; return pose(s, lat, 0, Math.atan2(Math.sin(r.ht - h), Math.cos(r.ht - h))); };
/** Автопоїзд їде за потоком, кожні 25 с гальмує на межі зчеплення до зупинки */
function run(snow, seed, sec = 240) {
  const rest = parked.map(c => ({ ...c })), sim = createTrafficSim(net, { count: 28, seed, rest, ground: terrain.heightAt }); sim.snow = snow; sim.grip = snow ? SNOW.slide : 1; const out = { sum: 0, n: 0, gap: 0, g: 0, hits: 0, pen: 0, b: 0 }, pl = { on: false, mass: 30000 }, A = {}, B = {}, H = {}; let s = 3000, v = 12; const roll = { v }; const mu = (snow ? 0.45 : 1) * 0.78 * 9.81;
  const box = (c, o) => { const k = c.body ?? c.k; o.x = c.x; o.z = c.z; o.heading = c.heading; o.hw = k.hw; o.hl = k.hl; return o; };
  for (let t = 0; t < sec; t += 1 / 30) {
    const slam = t % 40 > 28, ahead = Math.min(...sim.cars.filter(c => c.active && Math.abs(c.lat - LANE_C) < 2.4 && sim.wrap(c.s - s) > 0).map(c => sim.wrap(c.s - s) - c.k.hl - 5)), want = Math.min(snow ? 14 : 20, Math.max(0, (ahead - 6) / (snow ? 3.5 : 2))); v = Math.max(0, v + (slam ? -mu * 0.95 : Math.max(-mu * 0.8, Math.min(0.8, want - v))) / 30); s = (s + v / 30) % net.length;
    roll.v = v; const [b, tb] = place(s, LANE_C, roll); b.speed = tb.speed = v; const f = readPlayer(net, b, tb, pl) ?? s; if (t < 0.05) for (const c of sim.cars) if (Math.abs(sim.wrap(c.s - s)) < 70) c.active = false; sim.update(1 / 30, f, pl); out.hits += sim.loose.filter(c => c.idle === 0 && c.free === 'slide').length;
    if (t > 20) for (const c of sim.cars) if (c.active && !c.body) { out.b = Math.max(out.b, -c.acc); if (c.mode === 'lane' && c.v > 3) { out.sum += c.v; out.n++; } for (const q of [b, tb]) if (obbHit(box(c, A), q, H)) out.pen = Math.max(out.pen, H.depth); }
    if (Math.round(t * 30) % 10 === 0) { const a = sim.cars.filter(c => c.active); for (let i = 0; i < a.length; i++) for (let j = i + 1; j < a.length; j++) if ((a[i].x - a[j].x) ** 2 + (a[i].z - a[j].z) ** 2 < 200 && obbHit(box(a[i], A), box(a[j], B), H)) out.pen = Math.max(out.pen, H.depth); }
  }
  return { ...out, mean: out.sum / out.n };
}
for (const seed of [1, 2, 3]) test(`сніг, потік ${seed}: ніхто не врізається, гальмують у межах зчеплення`, () => { const r = run(true, seed); assert.equal(r.hits, 0); assert.equal(r.pen, 0); assert.ok(r.b <= SNOW.brake + 1e-6, `гальмування ${r.b}`); });
test('на снігу їдуть тихіше, ніж сухою дорогою', () => { const a = run(false, 4, 120), b = run(true, 4, 120); assert.ok(b.mean < a.mean * 0.85, `${b.mean.toFixed(1)} проти ${a.mean.toFixed(1)} м/с`); });
test('проміжок за машиною на снігу помітно більший', () => {
  const gap = snow => { const sim = createTrafficSim({ length: 1e5, controls: [], at: (s, o) => Object.assign(o, { x: 0, y: 0, z: -s, heading: 0, k: 0, limitKmh: 50, village: false }) }, { count: 2, seed: 1 }); sim.update(0.01, 0, null); const [a, b] = sim.cars; Object.assign(a, { active: true, kind: 'car', k: { ...KINDS.car, top: 9 }, s: 200, ps: 200, lat: LANE_C, dir: 1, v: 9, mode: 'lane', f: 1 }); Object.assign(b, { active: true, kind: 'truck', k: KINDS.truck, s: 120, ps: 120, lat: LANE_C, dir: 1, v: 9, mode: 'lane', f: 1 }); sim.snow = snow; for (let t = 0; t < 60; t += 1 / 30) sim.update(1 / 30, a.s, null); return (a.s - b.s - 8.7) / b.v; };
  const dry = gap(false), wet = gap(true); assert.ok(wet > dry + 1.2, `${wet.toFixed(1)} с проти ${dry.toFixed(1)} с`);
});
