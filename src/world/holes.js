// Ями на трасі: network.holes = [{ s, lat, r, depth }], упорядковано за s. s – уздовж кільця, м; lat – зсув від осі, м (праворуч за рухом у бік зростання s – плюс);
// r – радіус 0,25–0,6 м; depth – глибина 0,03–0,08 м. Для карти масив сталий. Малює їх roadMaterial, колеса вантажівки читають той самий масив. Чистий модуль.
import { rng } from './noise.js';

/** По скільки ям у групах, групи йдуть по черзі в обох смугах: у свій бік – приблизно раз на 1,7 км, тобто раз на 75–90 с їзди */
const GROUPS = [2, 3, 1, 2, 3, 1, 2, 2, 3, 3, 1, 2, 3, 2, 1, 3, 2, 1, 3, 2, 2, 3, 1, 2];
export const SIGN = 150, KEEP = 60;                       // м: знак 1.12 «Вибоїна» перед групою; відстань до світлофора, переходу, зупинки, в'їзду
/** Смуги коліс автопоїзда від його осі: переднє 1,03 м, задні 0,755 і 1,09 м, шина 0,3 м */
export const TYRES = [0.6, 1.25];
const LANE = 3.75;

/** Чи можна проїхати групу, лишаючись у своїй смузі й не зачепивши жодної ями: повертає зсув осі вантажівки від осьової лінії або null */
export function gapFor(group) {
  for (let c = TYRES[1] + 0.05; c <= LANE - TYRES[1] - 0.05 + 1e-9; c += 0.05) if (group.every(({ lat, r }) => { const a = Math.abs(lat); return [-1, 1].every(k => { const lo = c + (k > 0 ? TYRES[0] : -TYRES[1]), hi = c + (k > 0 ? TYRES[1] : -TYRES[0]); return a + r < lo - 0.03 || a - r > hi + 0.03; }); })) return c;
  return null;
}

/** Група в одній смузі: головна яма – у правій або лівій колії, решта поруч; напрямок dir = ±1 */
function shape(R, n, dir, s0) {
  const right = R() < 0.65, out = [];
  for (let i = 0, d = 0; i < n; i++) {
    const main = i !== 1 || n === 1, r = main ? (right ? 0.38 + 0.2 * R() : 0.34 + 0.15 * R()) : 0.25 + 0.06 * R(), a = main ? (right ? 2.68 + r + 0.12 * R() : 1.08 - r - 0.05 * R()) : (right ? 1.4 : 2.35) + 0.16 * (R() - 0.5);
    out.push({ s: s0 + d, lat: dir * a, r, depth: Math.min(0.08, 0.03 + 0.05 * R() * (0.55 + 0.45 * r / 0.52)) }); d += 1.1 + 2.2 * R();
  }
  return out;
}

/** near(s, half) – чи заважає щось на відстані half від s (дорога, знаки) */
export function layHoles({ L, wrapD, zones, bridges, controls, branches, stops, slabs }) {
  const R = rng(1812), out = [], M = GROUPS.length, free = (s, dir) => {
    const hit = (list, m) => list.some(t => Math.abs(wrapD(s, t.s)) < (t.half ?? 0) + m);
    if (hit(zones, 25) || hit(bridges, 40) || hit(controls, KEEP + 8) || hit(branches, KEEP + 20) || hit(stops, KEEP + 8) || (slabs && hit([slabs], 20))) return false;
    const q = s - dir * SIGN; return !bridges.some(b => Math.abs(wrapD(q, b.s)) < b.half + 12) && !branches.some(b => Math.abs(wrapD(q, b.s)) < 30) && !stops.some(t => t.side === dir && Math.abs(wrapD(q, t.s)) < 24);
  };
  for (let g = 0; g < M; g++) {
    const dir = g % 2 ? -1 : 1;
    for (let k = 0; k < 400; k++) {
      const s = L * (g + 0.06 + 0.88 * R()) / M; if (!free(s, dir)) continue; const group = shape(R, GROUPS[g], dir, s);
      if (group.some(h => h.s >= L) || gapFor(group) === null || group.some((h, i) => group.some((q, j) => j < i && Math.hypot(h.s - q.s, h.lat - q.lat) < h.r + q.r + 0.15))) continue;
      out.push(...group); break;
    }
  }
  return out.sort((a, b) => a.s - b.s).map(h => Object.freeze({ s: +h.s.toFixed(2), lat: +h.lat.toFixed(3), r: +h.r.toFixed(3), depth: +h.depth.toFixed(3) }));
}
/** Групи: ями тієї самої смуги, ближчі за 15 м одна від одної → [{ s0, s1, dir, holes }] */
export function holeGroups(holes) {
  const out = []; for (const h of holes) { const dir = Math.sign(h.lat), g = out.findLast(t => t.dir === dir); if (g && h.s - g.s1 < 15) { g.holes.push(h); g.s1 = h.s; } else out.push({ s0: h.s, s1: h.s, dir, holes: [h] }); } return out;
}
