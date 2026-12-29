// Припарковані машини вздовж міських вулиць: стоять правим боком біля бордюру, групами з проміжками. Без THREE і DOM.
import { KINDS, rng } from './sim.js'; import { byNode } from './nodes.js';
export const CURB = 5.05, KEEP_OFF = 45, BUS_IN = 78;   // м від осі до центра машини; м до перехрестя, воріт, переходу чи зупинки; м перед зупинкою, де автобус уже з'їжджає на узбіччя
/** net.towns = [{ s, half, village }]; net.park = [{ x, z, heading }] – готові місця на стоянках закладів (у списку мають lot: true; висоту дає index.js). Повертає список того самого вигляду, що й sim.cars: x, y, z, heading, pitch, kind, color, k, v = 0 */
export function parkedCars(net, { seed = 5, share = 0.45, max = 520 } = {}) {
  const L = net.length, r = rng(seed * 31 + 7), out = [], P = {}, wrap = d => { d = ((d % L) + L) % L; return d > L / 2 ? d - L : d; };
  const busy = (s, dir) => net.controls.some(c => Math.abs(wrap(c.s - s)) < c.half + KEEP_OFF) || (net.stops ?? []).some(z => { const d = wrap(z.s - s) * dir; return Math.abs(d) < KEEP_OFF || z.side === dir && d > 0 && d < BUS_IN; }) || (net.bridges ?? []).some(b => Math.abs(wrap(b.s - s)) < b.half + 15);
  for (const z of net.towns ?? []) for (const dir of [1, -1]) {
    let run = 0, off = 0;
    for (let d = -z.half + 12; d < z.half - 12;) {
      const van = r() < 0.12, k = van ? KINDS.van : KINDS.car, s = (((z.s + d) % L) + L) % L; if (run <= 0 && off <= 0) { if (r() < share * (z.village ? 0.25 : 1)) run = 2 + Math.floor(r() * 5); else off = 14 + r() * 30; }
      if (off > 0) { d += off; off = 0; continue; } run--; net.at(s, P);
      if (!busy(s, dir) && Math.abs(P.k ?? 0) < 1 / 120 && out.length < max) { const lat = (CURB + (r() - 0.5) * 0.16) * dir, h = P.heading, y1 = net.at((s + 2) % L, {}).y, y0 = net.at((s - 2 + L) % L, {}).y; out.push({ id: 1000 + out.length, kind: van ? 'van' : 'car', k, dir, s, lat, v: 0, acc: 0, blink: 0, roll: 0, color: Math.floor(r() * 8), x: P.x + Math.cos(h) * lat, z: P.z - Math.sin(h) * lat, y: P.y, heading: h + (dir < 0 ? Math.PI : 0) + (r() - 0.5) * 0.03, pitch: Math.atan2(y1 - y0, 4) * dir }); }
      d += 2 * k.hl + 1.1 + r() * 1.6;
    }
  }
  // під'їзди до кіл і перехресть вільні; прибираємо наприкінці, щоб решта машин лишилася на своїх місцях
  const kept = out.filter(c => !byNode(net, c.s, c.dir, c.k.hl)); out.length = 0; kept.forEach((c, i) => { c.id = 1000 + i; out.push(c); });
  // стоянки закладів: далеко від осі, тож s – лише найближча точка дороги (project так далеко не бачить)
  for (const q of net.park ?? []) { let s = 0, best = 1e18; for (let i = 0; i < L; i += 8) { net.at(i, P); const d = (P.x - q.x) ** 2 + (P.z - q.z) ** 2; if (d < best) { best = d; s = i; } } net.at(s, P); const lat = (q.x - P.x) * Math.cos(P.heading) - (q.z - P.z) * Math.sin(P.heading), van = r() < 0.15; out.push({ id: 1000 + out.length, kind: van ? 'van' : 'car', k: van ? KINDS.van : KINDS.car, dir: Math.sign(lat) || 1, s, lat, v: 0, acc: 0, blink: 0, roll: 0, pitch: 0, color: Math.floor(r() * 8), x: q.x, z: q.z, y: q.y ?? P.y, heading: q.heading, lot: true }); }
  return out;
}
