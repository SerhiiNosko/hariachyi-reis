// Чи звільняє смугу кожне зачеплене припарковане авто: б'ємо по черзі всі, автопоїзд стоїть за ним і чекає. Швидко, без фізики тягача.
//   nice -n 10 node dev/audit/bump.mjs [кожне k-те = 1]
// Друга частина, справжні рейси: nice -n 10 node dev/audit/bump.mjs trip [скільки = 6] – авто зсунуто у смугу перед автопілотом, рейс має закінчитися.
import { net, parked, roads, terrain } from './ride.mjs'; import { createCrash } from '../../src/traffic/crash.js'; import { LANE_C } from '../../src/traffic/sim.js';
export const LIMIT = 100;   // с: довше смуга перекритою не лишається
/** Удар по авто i: зсув і швидкість від k. Повертає { blocked – с, home, max } */
export function bump(i, k = 0, { rest = parked.map(c => ({ ...c })), away = false } = {}) {
  const c = rest[i], crash = createCrash(net, { cars: [], rest, ground: terrain.heightAt }), P = net.at(c.s, {}), cs = Math.cos(P.heading), sn = Math.sin(P.heading), into = -[0.5, 1.2, 2, 3.2][k % 4] * c.dir, h = P.heading + (c.dir < 0 ? Math.PI : 0), dt = 1 / 30;
  crash.release(c); c.x += cs * into; c.z -= sn * into; c.heading += [0.06, -0.25, 0.5, 1.2][k % 4]; c.vx = -Math.sin(h) * k % 4; c.vz = -Math.cos(h) * (k % 4); if (!crash.loose.includes(c)) crash.loose.push(c);
  // тягач і причіп стоять у смузі позаду
  const part = (back, hl, m) => { const Q = net.at((c.s - back * c.dir + net.length) % net.length, {}); return { x: Q.x + Math.cos(Q.heading) * LANE_C * c.dir, z: Q.z - Math.sin(Q.heading) * LANE_C * c.dir, heading: Q.heading + (c.dir < 0 ? Math.PI : 0), hw: 1.27, hl, vx: 0, vz: 0, w: 0, m, I: m * 12 }; }, parts = away ? [] : [part(15, 3, 9000), part(24, 5, 20000)], from = away ? c.s - 600 * c.dir : c.s - 15 * c.dir;
  let blocked = 0, still = 0; for (let t = 0; t < 160 && crash.loose.length; t += dt) { crash.update(dt, parts, from, 1); if (c.body && Math.abs(c.lat) - c.k.hw < 3.75) blocked = t; else if (!crash.loose.length) break; still = t; }
  return { blocked, home: !c.body, t: still, lat: c.lat };
}
/** Рейс повз зсунуте авто i: автопілот починає за 100 м до нього. whole – їхати до воріт, інакше доки не мине авто на 120 м */
export async function trip(i, k = 0, { seed = 1, whole = false, snow = false } = {}) {
  const { ride, site, parked: all } = await import('./jam.mjs'), c = all[i], L = net.length, near = d => { d = ((d % L) + L) % L; return d > L / 2 ? d - L : d; }, at = id => net.project(site(id).o.x, site(id).o.z).s, ids = roads.sites.map(q => q.id);
  // найкоротший рейс, який проїжджає авто з його боку
  let leg = null, best = 1e9; for (const a of ids) for (const b of ids) if (a !== b) { const d = near(at(b) - at(a)), x = near(c.s - at(a)); if (d * c.dir > 0 && x * c.dir > 180 && (d - x) * c.dir > 200 && Math.abs(d) < best) { best = Math.abs(d); leg = [a, b]; } }
  if (!leg) return null; let hit = null; const r = ride(...leg, seed, { start: { s: (((c.s - 100 * c.dir) % L) + L) % L }, snow, setup(tr, pl, rest) { hit = rest[i]; const P = net.at(hit.s, {}), into = -[0.5, 1.2, 2, 3.2][k % 4] * c.dir; tr.crash.release(hit); hit.x += Math.cos(P.heading) * into; hit.z -= Math.sin(P.heading) * into; hit.heading += [0.06, -0.25, 0.5, 1.2][k % 4]; if (!tr.loose.includes(hit)) tr.loose.push(hit); }, until: whole ? null : q => near(q.pl.s - c.s) * c.dir > 120 });
  return { i, k, leg: leg.join(' → '), s: Math.round(c.s), ...r };
}
if (import.meta.url === `file://${process.argv[1]}` && process.argv[2] === 'trip') {
  const n = +process.argv[3] || 6, whole = process.argv[4] === 'whole', snow = process.argv.includes('snow'), street = parked.map((c, i) => i).filter(i => !parked[i].lot); let bad = 0, worst = 0, ran = 0;
  for (let q = 0; q < n; q++) { const i = street[Math.floor((q + 0.5) * street.length / n)], r = await trip(i, q, { seed: q + 1, whole, snow }); if (!r) continue; ran++; worst = Math.max(worst, r.worst); const no = r.touch.filter(x => !/wreck/.test(x.who)).length || r.damage || r.worst > 45 || whole && !r.done; if (no) { bad++; console.log('ПОГАНО', JSON.stringify(r)); } }
  console.log(`рейсів ${ran}, погано ${bad}, найдовша стоянка ${worst} с`); process.exit(bad ? 1 : 0);
}
if (import.meta.url === `file://${process.argv[1]}` && process.argv[2] !== 'trip') {
  const step = +process.argv[2] || 1, all = []; for (let i = 0; i < parked.length; i += step) if (!parked[i].lot) all.push({ i, s: parked[i].s, dir: parked[i].dir, k: (i / step) % 4, ...bump(i, (i / step) % 4) });
  const q = all.map(a => a.blocked).sort((a, b) => a - b); console.log(`авто ${all.length}, смуга перекрита: половина до ${q[q.length >> 1].toFixed(0)} с, 90 % до ${q[Math.floor(q.length * 0.9)].toFixed(0)}, найдовше ${q.at(-1).toFixed(0)}; вдома ${all.filter(a => a.home).length}`); const bad = all.filter(a => a.blocked > LIMIT); for (const a of all.sort((x, y) => y.blocked - x.blocked).slice(0, 6)) console.log(`  авто ${a.i}, s ${a.s.toFixed(0)}, dir ${a.dir}, удар ${a.k}: ${a.blocked.toFixed(0)} с, lat ${a.lat.toFixed(2)}`); process.exit(bad.length ? 1 : 0);
}
