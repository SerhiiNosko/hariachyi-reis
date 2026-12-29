// Як часто гравець наздоганяє трактор: година їзди кільцем із дозволеною швидкістю, 28 машин, кожен сід – окремий процес. node dev/audit/tractor.mjs [сідів=6]
// Зустріч – трактор попереду ближче за 120 м. Проміжок рахуємо від зустрічі до зустрічі.
import { fork } from 'node:child_process'; import { fileURLToPath } from 'node:url'; import { net } from './ride.mjs'; import { createTrafficSim, idm, KINDS, LANE_C } from '../../src/traffic/sim.js';
export function hour(seed, sec = 3600, snow = false, more = {}) {   // more: { slow, patrol } – як у createTrafficSim
  const sim = createTrafficSim(net, { count: 28, seed, tractors: 1, parked: 2, ...more }), c = sim.cars.find(c => c.role === 'tractor'), A = {}, p = { on: true, s: 900, lat: LANE_C, tail: LANE_C, dir: 1, v: 12, front: 3, rear: 13, hw: 1.27, cross: false, gateS: null }, met = [], kinds = [], born = []; let was = false, seen = false, behind = 0, worst = 0; sim.snow = snow;
  for (let t = 0; t < sec; t += 1 / 30) {
    net.at(p.s, A); let gap = 999, dv = 0; const v0 = Math.min(22, (A.limitKmh || 90) / 3.6); for (const o of sim.cars) if (o.active && Math.abs(o.lat - p.lat) < 2.4) { const d = sim.wrap(o.s - p.s), g = d - o.k.hl - 3; if (d > 0 && g < gap) { gap = g; dv = p.v - o.v * o.dir; } }
    for (const l of sim.lights) if (l.stateFor(1) !== 'green') { const d = sim.wrap(l.s - p.s) - l.half - 3; if (d > 0 && d < gap) { gap = d; dv = p.v; } } for (const w of sim.walks) if (w.busy) { const d = sim.wrap(w.s - p.s) - w.half - 3; if (d > 0 && d < gap) { gap = d; dv = p.v; } }
    p.v = Math.max(0, p.v + idm(p.v, v0, gap, dv, KINDS.truck) / 30); p.s = (p.s + p.v / 30) % net.length; sim.update(1 / 30, p.s, p);
    if (c.active && !was) { born.push(t); seen = false; } was = c.active; const d = c.active ? sim.wrap(c.s - p.s) : 1e9; if (!seen && d > 0 && d < 120) { seen = true; met.push(t); kinds.push(c.kind); } behind = d > 0 && d < 40 && c.mode === 'lane' ? behind + 1 / 30 : 0; worst = Math.max(worst, behind);
  }
  return { seed, born: born.length, met, kinds, gaps: met.map((t, i) => t - (i ? met[i - 1] : 0)), worst };
}
if (process.argv[2] === 'worker') process.on('message', s => { process.send(hour(s)); process.disconnect(); });
else if (process.argv[1].endsWith('tractor.mjs')) {
  const n = +(process.argv[2] ?? 6), out = await Promise.all(Array.from({ length: n }, (_, i) => new Promise(ok => { const c = fork(fileURLToPath(import.meta.url), ['worker']); c.on('message', ok); c.send(i + 1); }))), all = out.flatMap(r => r.gaps).sort((a, b) => a - b);
  for (const r of out) console.log(`сід ${r.seed}: з'явився ${r.born}, зустрічей ${r.met.length}, проміжки ${r.gaps.map(g => Math.round(g)).join(' ')} с; найдовше за трактором ${r.worst.toFixed(0)} с`);
  console.log(`медіана між зустрічами ${(all[all.length >> 1] / 60).toFixed(1)} хв, дев'ять із десяти – до ${(all[Math.floor(all.length * 0.9)] / 60).toFixed(1)} хв`);
}
