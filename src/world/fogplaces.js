// Де туманові стати: поза містом, найкраще в низині чи біля річки. Рахується раз, коли туман уперше чекає свого місця.
import { FOG } from './weather.js';
const STEP = 20;

/** Повертає open(s, dir): чи можна починати туман, коли їдеш через пікет s у бік dir (1 – пікети ростуть) */
export function fogPlaces(roads) {
  const { L } = roads, n = Math.round(L / STEP), ds = L / n, o = {}, at = i => ((i % n) + n) % n, near = (s, z, pad) => Math.abs(roads.wrapD(s, z.s)) < z.half + pad;
  const towns = roads.zones.filter(z => z.kind === 'town'), own = new Set((roads.map.villages ?? []).map(v => v.name?.uk)), village = z => own.has(z.name?.uk);
  const y = [], city = [], built = [], water = [];
  for (let i = 0; i < n; i++) { const s = i * ds; y.push(roads.at(s, 0, o).y); city.push(towns.some(z => !village(z) && near(s, z, 60))); built.push(city[i] || towns.some(z => near(s, z, 0))); water.push(roads.bridges.some(b => Math.abs(roads.wrapD(s, b.s)) < b.half + 60) ? 1 : 0); }
  const sum = y.reduce((q, v) => q + v, 0), wide = Math.round(1200 / ds), mean = y.map((_, i) => { let q = 0; for (let k = -wide; k <= wide; k += 4) q += y[at(i + k)]; return q / (Math.floor(2 * wide / 4) + 1); });
  const a = Math.round(FOG.in / ds), b = Math.round(FOG.hold / ds), c = Math.round(FOG.out / ds);
  const make = dir => {
    // free – уся стрічка туману поза великим містом, а найгустіша частина ще й поза селом; low – наскільки там нижче, ніж довкола, і чи є вода
    const free = [], low = []; for (let i = 0; i < n; i++) { let ok = true, q = 0; for (let k = 0; k <= c && ok; k++) { const j = at(i + dir * k); if (city[j] || k <= b && built[j]) ok = false; if (k >= a && k <= b) q += (mean[j] - y[j]) / 6 + water[j]; } free.push(ok); low.push(ok ? q : -Infinity); }
    const open = free.slice(); for (let i = 0; i < n; i++) if (free[i] && !free[at(i - dir)]) { let len = 0, best = 0; while (len < n && free[at(i + dir * len)]) { if (low[at(i + dir * len)] > low[at(i + dir * best)]) best = len; len++; } for (let k = 0; k < best - 3; k++) open[at(i + dir * k)] = false; for (let k = 1; k < 3; k++) open[at(i - dir * k)] ||= best < 3; }   // до найкращого місця на вільному відрізку чекаємо, за ним – починаємо, де стоїмо
    return open;
  }, way = { 1: make(1), '-1': make(-1) };
  return Object.assign((s, dir) => way[dir < 0 ? -1 : 1][at(Math.round(s / ds))], { any: dir => way[dir].some(Boolean), base: sum / n });
}
