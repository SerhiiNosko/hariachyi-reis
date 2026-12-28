// Переріз П-профілю під час профілювання: кут полиць росте, довжина нейтрального шару стала (та сама k, що й у stripWidth).
import { kFactor } from '../sim/rollforming.js';
const RAD = Math.PI / 180;
export const NA = 7, NF = 7, M = 2 + NA + NF;             // точок півперерізу: стінка, згин, полиця
/** Точки півперерізу від осі до кромки, мм: outer/inner = [[x, y]…], y = 0 – низ стінки; f – частка довжини полиці; a – кут, рад */
export function half({ web, flange, s, r }, deg) {
  const a = deg * RAD, rho = r + kFactor(r / s) * s, b = web / 2 - r - s, len = flange - r - s + (Math.PI / 2 - a) * rho, sn = Math.sin(a), cs = Math.cos(a), outer = [[0, 0]], inner = [[0, s]], f = [0];
  for (let i = 0; i <= NA; i++) { const q = a * i / NA; outer.push([b + (r + s) * Math.sin(q), (r + s) * (1 - Math.cos(q))]); inner.push([b + r * Math.sin(q), r + s - r * Math.cos(q)]); f.push(0); }
  const [ox, oy] = outer.at(-1), [ix, iy] = inner.at(-1); for (let i = 1; i <= NF; i++) { const l = len * i / NF; outer.push([ox + l * cs, oy + l * sn]); inner.push([ix + l * cs, iy + l * sn]); f.push(i / NF); }
  return { outer, inner, f, a };
}
/** Замкнений контур повного перерізу для схем */
export function outline(spec, deg) { const { outer, inner } = half(spec, deg), L = p => p.map(([x, y]) => [-x, y]); return [...L(outer).reverse(), ...outer.slice(1), ...[...inner].reverse(), ...L(inner).slice(1)]; }
/** Кут полиць між клітями: штаба гнеться перед самими валками. pos – місце в лінії в кроках клітей (0 – перша кліть) */
export function angleAt(pos, angles, final) { const n = angles.length; if (pos >= n - 1) return angles[n - 1] + (final - angles[n - 1]) * Math.min(1, (pos - n + 1) / 0.15); const i = Math.floor(pos), a = i < 0 ? 0 : angles[i], b = angles[i + 1]; return pos < -1 ? 0 : a + (b - a) * (pos - i) ** 2.2; }
/** Розмах хвилі на кромці, мм. НАОЧНЕ НАБЛИЖЕННЯ: модель дає лише кут підйому кромки, а висоту хвилі – ні */
export const waveAmp = (alpha, good) => (alpha <= good ? 0 : Math.min(9, 1.6 + (alpha - good) * 2.9));
