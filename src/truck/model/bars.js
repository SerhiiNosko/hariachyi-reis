// Розкладка прутків у кузові: скільки їх за масою, форма пучків, прокладки, ремені. Чиста геометрія, без THREE.
import { DIM } from '../config.js';

export const BAR = { len: 5.9, rho: 7850, d: 40 };
export const barKg = d => Math.PI * (d / 2000) ** 2 * BAR.len * BAR.rho;
/** Прокладки: гумовий килимок – брусок – килимок – метал, м. */
export const BED = { mat: 0.008, beam: 0.1 };
const FRONT = -DIM.tr.front + 0.30, GAP = 0.35, WIDTH = 2.1, HEX = Math.sqrt(3) / 2;

/** Скільки ременів тримає вантаж на килимках (EN 12195-1: c = 0,8, μ = 0,6, STF = 500 даН, fs = 1,25; docs/research/logistics.md, розділ 3). */
export const lashings = kg => Math.ceil((0.8 - 0.6) * kg * 9.81 * 1.25 / (2 * 0.6 * 5000));

/** Шестикутний пучок для n прутків: рядки w, w+1 … w+k … w. Зайві знімаємо зверху, по черзі з обох країв. Повертає [x, y] у діаметрах, низ на y = 0,5. */
export function hexagon(n, max = n) {
  let best = null;
  for (let w = Math.min(2, max); w <= max; w++) for (let k = 0; k <= max; k++) {
    const miss = k * (2 * w + k - 1) + w + k - max; if (miss < 0) continue; if (miss > w) break;
    const score = Math.abs(w + k - (2 * k + 1) * HEX) + 1.2 * miss / w; if (!best || score < best.score) best = { w, k, score };
  }
  const { w, k } = best, rows = []; for (let j = 0; j <= 2 * k; j++) rows.push(w + k - Math.abs(j - k));
  const out = []; let left = n;
  for (let j = 0; j <= 2 * k && left > 0; j++) { const c = rows[j], use = Math.min(c, left), from = Math.floor((c - use) / 2); for (let i = 0; i < use; i++) out.push([from + i - (c - 1) / 2, 0.5 + j * HEX]); left -= use; }
  return out;
}

/** Опукла оболонка точок [x, y], проти годинникової стрілки. */
export function hull(points) {
  const p = [...points].sort((a, b) => a[0] - b[0] || a[1] - b[1]), half = q => { const h = []; for (const c of q) { while (h.length > 1) { const a = h[h.length - 2], b = h[h.length - 1]; if ((b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]) > 1e-9) break; h.pop(); } h.push(c); } h.pop(); return h; };
  return [...half(p), ...half(p.reverse())];
}
/** Точки на колах радіуса r навколо центрів: дріт і ремінь огинають крайні прутки. */
export const rims = (centres, r, seg = 12) => centres.flatMap(([x, y]) => Array.from({ length: seg }, (_, i) => { const a = (i + 0.5) / seg * 2 * Math.PI; return [x + Math.cos(a) * r, y + Math.sin(a) * r]; }));

/**
 * Вантаж прутків масою massKg, діаметр d у мм. Висоти – від підлоги платформи.
 * → { d, n, bundles: [{ x, z, bars: [[x, y]…] }], beams: [z…], straps: [z…], top, half }
 */
export function barLoad({ massKg, d = BAR.d }) {
  const D = d / 1000, n = Math.max(1, Math.round(massKg / barKg(d))), sets = n > 1 ? 2 : 1, across = Math.min(Math.ceil(n / sets), Math.max(1, Math.min(6, Math.round(massKg / 3300)))), count = Math.min(n, across * sets);
  const base = Math.floor(n / count), extra = n % count, max = base + (extra ? 1 : 0), y0 = 2 * BED.mat + BED.beam;
  const shape = hexagon(max), wide = (Math.max(...shape.map(p => p[0])) * 2 + 1) * D, step = wide + (across > 1 ? Math.max(0.01, Math.min(0.3, (WIDTH - across * wide) / (across - 1))) : 0);
  const zs = Array.from({ length: sets }, (_, i) => FRONT + BAR.len / 2 + i * (BAR.len + GAP)), bundles = [];
  for (let i = 0; i < count; i++) { const x = ((i / sets | 0) - (across - 1) / 2) * step; bundles.push({ x, z: zs[i % sets], bars: hexagon(i < extra ? base + 1 : base, max).map(p => [x + p[0] * D, y0 + p[1] * D]) }); }
  const all = bundles.flatMap(b => b.bars), need = Math.max(2 * sets, lashings(massKg)), straps = [];
  zs.forEach((z, i) => { const m = Math.floor(need / sets) + (i < need % sets ? 1 : 0), s = m === 2 ? 1.4 : 2.5; for (let j = 0; j < m; j++) straps.push(z + (2 * j / (m - 1) - 1) * s); });
  return { d, n, bundles, wide, beams: zs.flatMap(z => [z - 2.2, z, z + 2.2]), straps, top: Math.max(...all.map(p => p[1])) + D / 2, half: Math.max(...all.map(p => Math.abs(p[0]))) + D / 2 };
}
