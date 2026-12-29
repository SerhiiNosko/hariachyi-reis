// Скільки гравець справді тягнеться за повільним: поки той у смузі попереду ближче 120 м, а гравець їде повільніше за 80 % дозволеного. Гравець їде кільцем із дозволеною швидкістю й нікого не обганяє.
//   node dev/audit/slow_wait.mjs [сідів = 6]   SNOW=1 – у сніг, MAP=kremenchuk – інша карта
import { Worker, isMainThread, parentPort, workerData } from 'node:worker_threads'; import { SNOW, net } from './ride.mjs'; import { createTrafficSim, idm, KINDS, LANE_C, SLOW_ONES } from '../../src/traffic/sim.js';
/** Зустрічі за sec секунд їзди: { kind, slow – с позаду нього, min – м, go – чи ще їхав у смузі, коли до нього лишалося 160 м, modes } */
export function follow(seed, sec = 1800, snow = SNOW > 0) {
  const sim = createTrafficSim(net, { count: 28, seed, tractors: 1, parked: 2, slow: Object.keys(SLOW_ONES), patrol: true }), A = {}, p = { on: true, s: 900, lat: LANE_C, tail: LANE_C, dir: 1, v: 12, front: 3, rear: 13, hw: 1.27, cross: false, gateS: null }, runs = []; let cur = null; sim.snow = snow; const end = () => { if (cur) { runs.push({ seed, kind: cur.kind, slow: cur.slow, min: cur.min, go: cur.go, modes: [...cur.modes] }); cur = null; } };
  for (let t = 0; t < sec; t += 1 / 30) { net.at(p.s, A); let gap = 999, dv = 0; const v0 = Math.min(22, (A.limitKmh || 90) / 3.6) * (snow ? 0.8 : 1); for (const o of sim.cars) if (o.active && Math.abs(o.lat - p.lat) < 2.4) { const d = sim.wrap(o.s - p.s), g = d - o.k.hl - 3; if (d > 0 && g < gap) { gap = g; dv = p.v - o.v * o.dir; } }
    for (const l of sim.lights) if (l.stateFor(1) !== 'green') { const d = sim.wrap(l.s - p.s) - l.half - 3; if (d > 0 && d < gap) { gap = d; dv = p.v; } } for (const w of sim.walks) if (w.busy) { const d = sim.wrap(w.s - p.s) - w.half - 3; if (d > 0 && d < gap) { gap = d; dv = p.v; } }
    p.v = Math.max(0, p.v + idm(p.v, v0, gap, dv, KINDS.truck) / 30); p.s = (p.s + p.v / 30) % net.length; sim.update(1 / 30, p.s, p);
    const waits = () => sim.lights.some(l => { const q = sim.wrap(l.s - p.s) - l.half; return q > 0 && q < 160 && l.stateFor(1) !== 'green'; });   // на червоне чекають усі, повільний тут ні до чого
    const c = sim.cars.find(c => c.active && c.role === 'tractor' && (d => d > 0 && d < 160)(sim.wrap(c.s - p.s))); if (!c) { end(); continue; }
    if (!cur || cur.c !== c) { end(); cur = { c, kind: c.kind, slow: 0, min: 999, go: c.v > 2 && (c.mode === 'lane' || c.mode === 'cross'), modes: new Set() }; }
    const d = sim.wrap(c.s - p.s); cur.modes.add(c.mode); if (Math.abs(c.lat - p.lat) < 2.4) { cur.min = Math.min(cur.min, d); if (d < 120 && p.v < 0.8 * v0 && !waits()) cur.slow += 1 / 30; } }
  end(); return runs;
}
/** Те саме для сідів 1…seeds кількома потоками водночас */
export async function meetings(seeds, sec = 1800, snow = SNOW > 0, threads = 4) {
  const todo = Array.from({ length: seeds }, (_, i) => i + 1), all = []; await Promise.all(Array.from({ length: Math.min(threads, seeds) }, () => new Promise((done, fail) => { const w = new Worker(new URL(import.meta.url), { workerData: { slowWait: true, sec, snow } }), next = () => (todo.length ? w.postMessage(todo.shift()) : w.terminate().then(done)); w.on('message', runs => { all.push(...runs); next(); }); w.on('error', fail); next(); })));
  return all.sort((a, b) => a.seed - b.seed);
}
if (!isMainThread && workerData?.slowWait) parentPort.on('message', seed => parentPort.postMessage(follow(seed, workerData.sec, workerData.snow)));
else if (isMainThread && process.argv[1]?.endsWith('slow_wait.mjs')) {
  const n = +(process.argv[2] ?? 6), all = await meetings(n), w = all.map(r => r.slow).sort((a, b) => a - b); for (const r of all) console.log(`сід ${r.seed} ${r.kind}: ${r.go ? 'ще їхав' : 'стояв чи з\'їжджав'}, тягнувся ${r.slow.toFixed(0)} с, найближче в смузі ${r.min.toFixed(0)} м, режими ${r.modes.join(',')}`);
  console.log(`зустрічей ${w.length}, на годину ${(w.length / (n * 0.5)).toFixed(1)}, ще їхали ${(100 * all.filter(r => r.go).length / w.length).toFixed(0)} %; тягнувся: медіана ${w[w.length >> 1].toFixed(0)} с, 90 % до ${w[Math.floor(w.length * 0.9)].toFixed(0)} с, найдовше ${w.at(-1).toFixed(0)} с, понад 70 с ${w.filter(x => x > 70).length}`);
}
