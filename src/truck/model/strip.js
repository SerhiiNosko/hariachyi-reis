// Розкладка рулонів штаби й пакетів швелерів у кузові: скільки їх за масою, де лежать, чим закріплені. Чиста геометрія, без THREE.
// Висоти – від підлоги платформи, z – від шворня назад, м.
import { DIM } from '../config.js';
import { BED, lashings } from './bars.js';

const RHO = 7850, FRONT = -DIM.tr.front + 0.30;
/** Рулон штаби 106 × 2 мм: ⌀ близько 1,1 м, вічко ⌀ 508 мм. angle – кут клина ложемента. */
export const COIL = { w: 0.106, r: 0.55, bore: 0.254, gap: 0.006, angle: 35 * Math.PI / 180, clear: 0.02 };
const coilKg = r => Math.PI * (r * r - COIL.bore ** 2) * COIL.w * RHO;
/**
 * Рулони масою massKg у packs пачках: вісь поперек кузова, кожна пачка на своєму ложементі.
 * Кількість – ціла, радіус трохи підібрано, щоб маса зійшлася точно.
 * → { n, r, y – висота осі, packs: [{ z, xs: [x…], half }], half, top, straps: [z…], base }
 */
export function coilLoad({ massKg, count = 3 }) {
  const n = Math.max(1, Math.round(massKg / coilKg(COIL.r))), r = Math.sqrt(massKg / n / (Math.PI * COIL.w * RHO) + COIL.bore ** 2), p = Math.min(Math.max(1, count), n), base = 2 * BED.mat + BED.beam, y = base + COIL.clear + r, step = COIL.w + COIL.gap;
  const pitch = Math.max(2 * r + 0.45, Math.min(2.4, 9 / p)), z0 = 4.6 - pitch * (p - 1) / 2, packs = Array.from({ length: p }, (_, i) => { const k = Math.floor(n / p) + (i < n % p ? 1 : 0); return { z: z0 + i * pitch, xs: Array.from({ length: k }, (_, j) => (j - (k - 1) / 2) * step), half: (k * step - COIL.gap) / 2 }; });
  const d = 0.13; return { n, r, y, base, packs, half: Math.max(...packs.map(q => q.half)), d, top: y + Math.sqrt(r * r - d * d), straps: packs.flatMap(q => [q.z - d, q.z + d]) };
}

/** Швелер 60 × 30 × 2 мм завдовжки 2,5 м. Пара лежить полицями одна в одній: нижній догори, верхній донизу зі зсувом 3 мм. */
export const CHANNEL = { h: 0.060, b: 0.030, s: 0.002, len: 2.5 };
/** Маса – за заготовкою: штаба 106 × 2 мм, як у цеху профілів (4,16 кг) */
export const channelKg = COIL.w * CHANNEL.s * CHANNEL.len * RHO;
export const PAIR = { dx: 0.003, dy: 0.0025, w: 0.0645, h: 0.0332 };
/**
 * Пакети швелерів: по два в ряд поперек кузова, до п'яти рядів. at – [x, y, перевернутий, крайній] лівого нижнього кута кожного швелера в пакеті.
 * → { n, packs: [{ x, z, at }], w, h, half, top, base, beams: [z…], straps: [z…] }
 */
export function profileLoad({ massKg }) {
  const n = Math.max(1, Math.round(massKg / channelKg)), rows = Math.max(1, Math.min(5, Math.ceil(massKg / 2200))), p = Math.min(n, rows * 2), cols = 12, base = 2 * BED.mat + BED.beam, w = cols * PAIR.w, gap = 0.10, packs = []; let h = 0;
  for (let i = 0; i < p; i++) {
    const k = Math.floor(n / p) + (i < n % p ? 1 : 0), pairs = Math.ceil(k / 2), lay = Math.ceil(pairs / cols), at = [];
    for (let q = 0; q < k; q++) { const u = q >> 1, j = Math.floor(u / cols), inRow = Math.min(cols, pairs - j * cols), c = u % cols, x = (c - inRow / 2) * PAIR.w, y = j * PAIR.h, up = q % 2; at.push([x + (up ? PAIR.dx : 0), y + (up ? PAIR.dy : 0), up, j === 0 || j >= lay - 2 || c === 0 || c === inRow - 1 ? 1 : 0]); }
    h = Math.max(h, lay * PAIR.h); packs.push({ x: p === 1 ? 0 : (i % 2 ? 1 : -1) * (w + gap) / 2, z: FRONT + CHANNEL.len / 2 + (i >> 1) * (CHANNEL.len + 0.12), at, h: lay * PAIR.h });
  }
  const zs = [...new Set(packs.map(q => q.z))], need = Math.max(2, Math.ceil(lashings(massKg) / zs.length)); return { n, packs, w, h, base, half: p === 1 ? w / 2 : w + gap / 2, top: base + h, beams: zs.flatMap(z => [z - 0.95, z, z + 0.95]), straps: zs.flatMap(z => Array.from({ length: need }, (_, i) => z + (2 * i / (need - 1) - 1) * 0.62)) };
}
