// Розкладка рулонів штаби, пакетів швелерів, слябів і штаб у кузові: скільки їх за масою, де лежать, чим закріплені. Чиста геометрія, без THREE.
// Висоти – від підлоги платформи, z – від шворня назад, м.
import { DIM } from '../config.js';
import { BED, lashings } from './bars.js';

const RHO = 7850, FRONT = -DIM.tr.front + 0.30, BACK = DIM.tr.rear - 0.35;
/** Середина ваги від шворня, м: трохи попереду середини кузова (5,2 м) і осей (7,7 м). Вантаж біля переднього борту перевантажив би сідло й задню вісь тягача */
export const MIDDLE = 4.8;
/** Місця rows рядів завдовжки len уздовж кузова, рівномірно навколо MIDDLE: проміжок не менший за gap, крок не більший за most. → [z середини ряду…] */
function rowsAt(rows, len, gap, most) { const pitch = Math.max(len + gap, Math.min(most, rows > 1 ? (BACK - FRONT - len) / (rows - 1) : 0)), span = pitch * (rows - 1) + len, z0 = Math.max(FRONT, Math.min(BACK - span, MIDDLE - span / 2)) + len / 2; return Array.from({ length: rows }, (_, i) => z0 + i * pitch); }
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
  const n = Math.max(1, Math.round(massKg / channelKg)), rows = Math.max(1, Math.min(5, Math.ceil(massKg / 2200))), p = Math.min(n, rows * 2), cols = 12, base = 2 * BED.mat + BED.beam, w = cols * PAIR.w, gap = 0.10, packs = [], at0 = rowsAt(Math.ceil(p / 2), CHANNEL.len, 0.12, CHANNEL.len + 0.12); let h = 0;
  for (let i = 0; i < p; i++) {
    const k = Math.floor(n / p) + (i < n % p ? 1 : 0), pairs = Math.ceil(k / 2), lay = Math.ceil(pairs / cols), at = [];
    for (let q = 0; q < k; q++) { const u = q >> 1, j = Math.floor(u / cols), inRow = Math.min(cols, pairs - j * cols), c = u % cols, x = (c - inRow / 2) * PAIR.w, y = j * PAIR.h, up = q % 2; at.push([x + (up ? PAIR.dx : 0), y + (up ? PAIR.dy : 0), up, j === 0 || j >= lay - 2 || c === 0 || c === inRow - 1 ? 1 : 0]); }
    h = Math.max(h, lay * PAIR.h); packs.push({ x: p === 1 ? 0 : (i % 2 ? 1 : -1) * (w + gap) / 2, z: at0[i >> 1], at, h: lay * PAIR.h });
  }
  const zs = [...new Set(packs.map(q => q.z))], need = Math.max(2, Math.ceil(lashings(massKg) / zs.length)); return { n, packs, w, h, base, half: p === 1 ? w / 2 : w + gap / 2, top: base + h, beams: zs.flatMap(z => [z - 0.95, z, z + 0.95]), straps: zs.flatMap(z => Array.from({ length: need }, (_, i) => z + (2 * i / (need - 1) - 1) * 0.62)) };
}

/** Плоский прокат: сляб 40 × 186 × 1070 мм (62,5 кг) і штаба 12 × 200 × 1000 мм (18,8 кг). kg – маса однієї, як у накладній, gap – між сусідніми в ряді, tie – обв'язка пакета сталевою стрічкою */
export const PLATE = { slabs: { t: 0.040, w: 0.186, len: 1.07, kg: 62.5, gap: 0.012, tie: false }, flats: { t: 0.012, w: 0.200, len: 1.00, kg: 18.8, gap: 0.003, tie: true } };
/**
 * Стоси плоского прокату на брусках: рівномірно вздовж кузова, по два поперек, у ряді по чотири. at – [x, y] середини кожної штуки, y – від брусків.
 * → { n, packs: [{ x, z, at, h }], w, half, top, base, beams: [z…], straps: [z…] }
 */
export function plateLoad({ massKg, kind }) {
  const P = PLATE[kind], n = Math.max(1, Math.round(massKg / P.kg)), rows = Math.max(1, Math.min(9, Math.ceil(massKg / 2400))), p = Math.min(n, rows * 2), cols = 4, base = 2 * BED.mat + BED.beam, step = P.w + P.gap, w = cols * step - P.gap, gap = 0.12, packs = [], at0 = rowsAt(Math.ceil(p / 2), P.len, 0.30, 2.4); let h = 0;
  for (let i = 0; i < p; i++) {
    const k = Math.floor(n / p) + (i < n % p ? 1 : 0), at = []; for (let q = 0; q < k; q++) { const j = Math.floor(q / cols), inRow = Math.min(cols, k - j * cols); at.push([(q % cols - (inRow - 1) / 2) * step, (j + 0.5) * P.t]); }
    const H = Math.ceil(k / cols) * P.t; h = Math.max(h, H); packs.push({ x: p === 1 ? 0 : (i % 2 ? 1 : -1) * (w + gap) / 2, z: at0[i >> 1], at, h: H });
  }
  const zs = [...new Set(packs.map(q => q.z))], need = Math.max(1, Math.ceil(lashings(massKg) / zs.length));   // щонайменше ремінь на кожну пару стосів
  return { n, packs, w, h, base, half: p === 1 ? w / 2 : w + gap / 2, top: base + h, beams: zs.flatMap(z => [z - 0.33, z + 0.33]), straps: zs.flatMap(z => Array.from({ length: need }, (_, i) => z + (need > 1 ? (2 * i / (need - 1) - 1) * 0.22 : 0))) };
}
