// Люди обабіч дороги – де хто йде й стоїть. Без THREE і DOM. Перехожі ходять тротуарами міст, пасажири чекають на зупинках і сідають в автобус.
import { rng } from './sim.js';
import { flee } from './crash.js';
export const WALK = [6.95, 8.15], WAIT = [7.5, 8.4], DOOR = 6.5;     // м від осі: смуга тротуару, місце на зупинці, двері автобуса
/**
 * net.towns = [{ s, half, village }], net.stops = [{ s, side }]; density – перехожих на 100 м одного боку вулиці.
 * Людина: { s, side, lat, go (напрям уздовж дороги, 0 – стоїть), v, face ('road' – обличчям до дороги), look (0…1 – зовнішність), hidden, stop }
 */
export function createCrowd(net, { density = 2.4, seed = 3 } = {}) {
  const L = net.length, r = rng(seed * 17 + 5), wrap = d => { d = ((d % L) + L) % L; return d > L / 2 ? d - L : d; }, list = [], A = {}, lerp = (a, b, t) => a + (b - a) * t;
  const cuts = net.controls.filter(c => c.kind !== 'crosswalk').map(c => [c.s, c.half + 14]);
  for (const z of net.towns ?? []) if (!z.village) for (const side of [1, -1]) {
    // відрізки тротуару між перехрестями: через примикання перехожі не ходять
    let seg = [[-z.half + 8, z.half - 8]]; for (const [s, h] of cuts) { const d = wrap(s - z.s); seg = seg.flatMap(([a, b]) => (d + h < a || d - h > b ? [[a, b]] : [[a, d - h], [d + h, b]].filter(([p, q]) => q - p > 24))); }
    for (const [a, b] of seg) for (let i = 0, n = Math.round((b - a) / 100 * density + r() * 0.8); i < n; i++) { const go = r() < 0.5 ? 1 : -1, pace = 1.05 + r() * 0.5; list.push({ id: list.length, s: (((z.s + a + (b - a) * r()) % L) + L) % L, from: z.s + a, to: z.s + b, side, lat: lerp(...WALK, r()), go, pace, v: pace, face: 'way', look: r(), hidden: false, stop: null, away: 0, along: 0, d: 0 }); }
  }
  for (const [k, z] of (net.stops ?? []).entries()) for (let i = 0, n = 2 + Math.floor(r() * 3); i < n; i++) { const ds = (i - (n - 1) / 2) * 1.5 + (r() - 0.5) * 0.7, lat = lerp(...WAIT, r()); list.push({ id: list.length, s: (((z.s + ds) % L) + L) % L, side: z.side, lat, home: { ds, lat }, go: 0, pace: 1.2, v: 0, face: 'road', look: r(), hidden: false, stop: k, away: 0, along: 0, d: 0 }); }
  return {
    list,
    /** cars – sim.cars; focus – де гравець; player – стан гравця або null: якщо він виїхав на тротуар, люди відступають; movers – sim.movers: від автопоїзда й вибитих машин відскакують */
    update(dt, focus, cars, player, movers = null) {
      for (const p of list) {
        p.d = Math.abs(wrap(p.s - focus)); if (p.d > 400) { if (p.stop !== null && p.hidden) { p.hidden = false; p.lat = p.home.lat; p.s = (((net.stops[p.stop].s + p.home.ds) % L) + L) % L; p.face = 'road'; } continue; }
        const near = player?.on && player.lat * p.side > 3.9 && Math.abs(wrap(p.s - player.s)) < 16; let run = null; p.along ??= 0;
        if (movers && p.d < 160 && !p.hidden) { net.at(p.s + p.along, A); const u = (p.lat + p.away) * p.side, c = Math.cos(A.heading), n = Math.sin(A.heading); run = flee(A.x + c * u, A.z - n * u, movers); if (run) { const k = run.in ? 1 : 5.5 * dt; p.along -= (run.x * n + run.z * c) * k; p.away += (run.x * c - run.z * n) * p.side * k; } }
        if (!run) { p.away = near ? Math.max(p.away, Math.min(4.5, p.away + dt * 5)) : p.away - Math.sign(p.away) * Math.min(Math.abs(p.away), dt * 0.8); p.along -= Math.sign(p.along) * Math.min(Math.abs(p.along), dt * 0.8); }
        if (p.stop === null) {
          p.v = near ? 0 : p.pace; p.s = (((p.s + p.v * p.go * dt) % L) + L) % L; if ((p.go > 0 && wrap(p.s - p.to) > 0) || (p.go < 0 && wrap(p.s - p.from) < 0)) p.go = -p.go;
        } else {
          const z = net.stops[p.stop], bus = cars.find(c => c.active && c.kind === 'bus' && c.mode === 'halt' && c.v < 0.3 && c.dir === z.side && Math.abs(wrap(c.s - z.s)) < 4);
          p.v = 0; if (bus && !p.hidden) {   // до найближчих дверей: передніх або середніх
            const door = [4.6, -0.6].map(q => bus.s + q * bus.dir).sort((a, b) => Math.abs(wrap(a - p.s)) - Math.abs(wrap(b - p.s)))[0], ds = wrap(door - p.s), dl = DOOR - p.lat, q = Math.hypot(ds, dl);
            if (q < 0.25) p.hidden = true; else { p.v = p.pace; p.s = (((p.s + ds / q * p.v * dt) % L) + L) % L; p.lat += dl / q * p.v * dt; p.go = Math.sign(ds); p.face = 'bus'; p.turn = Math.atan2(dl, Math.abs(ds)); }
          } else if (!bus && p.face === 'bus') p.face = 'road';
        }
      }
    }
  };
}
