// Ями: яке колесо в яку яму потрапило й наскільки сильно. Лише логіка, без THREE і звуку; рух машини не змінює.
// Дані – world.network.holes = [{ s, lat, r, depth }], упорядковані за s; lat > 0 – праворуч від осі дороги.
import { DIM } from './config.js';

const TYRE = 0.16, NEAR = 24, KMH40 = 40 / 3.6;
/** Осі: де стоять (м за шворнем тягача чи причепа), півколія, до чого кріпляться */
const AXLES = [{ part: 'front', z: -DIM.wheelbase, w: DIM.trackFront / 2 }, { part: 'rear', z: 0, w: DIM.trackRear / 2 }, ...[-1, 0, 1].map(i => ({ part: 'trailer', z: DIM.tr.axle + i * DIM.tr.axleStep, w: DIM.trackTrailer / 2 }))];
/** Сила удару 0…1: глибша яма й більша швидкість б'ють дужче; повільно колесо скочується майже м'яко */
export const strength = (depth, r, v) => Math.min(1, depth / 0.08) * Math.min(1, 0.55 + r * 0.75) * Math.min(1, 0.22 + 0.78 * Math.abs(v) / 22);
/** Скільки додати до cargoStress за одну вісь: до 40 км/год – нічого; уся глибока яма на 80 км/год дає близько 0,02 */
export const stressOf = (k, v) => (Math.abs(v) <= KMH40 ? 0 : 0.007 * k * Math.min(1, (Math.abs(v) - KMH40) / KMH40));

export function createHoles(network) {
  const list = network?.holes ?? [], q = {}, H = list.map(h => { network.at(h.s, q); return { ...h, x: q.x + Math.cos(q.heading) * h.lat, z: q.z - Math.sin(q.heading) * h.lat }; }), L = network?.length ?? 1;
  const wheels = AXLES.flatMap(a => [-1, 1].map(side => ({ ...a, side, px: NaN, pz: NaN, in: -1 }))), out = []; let lastS = 0;
  const gap = (a, b) => Math.abs(((a - b) % L + L * 1.5) % L - L / 2);
  return {
    count: H.length,
    clear() { for (const w of wheels) { w.px = w.pz = NaN; w.in = -1; } },
    /** p – { rx, rz, psi, hx, hz, psiT } (задня вісь тягача, шворінь, курси), v – м/с. Повертає удари цього кадру: [{ part, side, k }] */
    step(p, v) {
      out.length = 0; if (!H.length) return out; const g = network.project(p.rx, p.rz, q); if (!g) { this.clear(); return out; } lastS = g.s;
      for (const w of wheels) {
        const tr = w.part === 'trailer', ox = tr ? p.hx : p.rx, oz = tr ? p.hz : p.rz, a = tr ? p.psiT : p.psi, c = Math.cos(a), s = Math.sin(a), x = ox + c * w.side * w.w + s * w.z, z = oz - s * w.side * w.w + c * w.z, x0 = Number.isFinite(w.px) ? w.px : x, z0 = Number.isFinite(w.pz) ? w.pz : z, dx = x - x0, dz = z - z0, l2 = dx * dx + dz * dz; w.px = x; w.pz = z;
        if (l2 > 9) { w.in = -1; continue; } let hit = -1;                                    // стрибок на іншу позицію – не їзда
        for (let i = 0; i < H.length; i++) { const h = H[i]; if (gap(h.s, lastS) > NEAR) continue; const t = l2 > 0 ? Math.max(0, Math.min(1, ((h.x - x0) * dx + (h.z - z0) * dz) / l2)) : 0; if (Math.hypot(h.x - x0 - dx * t, h.z - z0 - dz * t) < h.r + TYRE) { hit = i; break; } }
        if (hit >= 0 && hit !== w.in) { const k = strength(H[hit].depth, H[hit].r, v); if (k > 0.02) out.push({ part: w.part, side: w.side, k }); } w.in = hit;
      }
      return out;
    }
  };
}
