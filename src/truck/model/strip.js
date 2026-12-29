// Розкладка рулонів штаби, пакетів швелерів, слябів і штаб у кузові: скільки їх за масою, де лежать, чим закріплені. Чиста геометрія, без THREE.
// Висоти – від підлоги платформи, z – від шворня назад, м.
import { DIM } from '../config.js';
import { BED, lashings } from './bars.js';
import { stripWidth } from '../../sim/rollforming.js';

const RHO = 7850, FRONT = -DIM.tr.front + 0.30, BACK = DIM.tr.rear - 0.35;
/** Середина ваги від шворня, м: трохи попереду середини кузова (5,2 м) і осей (7,7 м). Вантаж біля переднього борту перевантажив би сідло й задню вісь тягача */
export const MIDDLE = 4.8;
/** Місця rows рядів завдовжки len уздовж кузова, рівномірно навколо MIDDLE: проміжок не менший за gap, крок не більший за most. → [z середини ряду…] */
function rowsAt(rows, len, gap, most) { const pitch = Math.max(len + gap, Math.min(most, rows > 1 ? (BACK - FRONT - len) / (rows - 1) : 0)), span = pitch * (rows - 1) + len, z0 = Math.max(FRONT, Math.min(BACK - span, MIDDLE - span / 2)) + len / 2; return Array.from({ length: rows }, (_, i) => z0 + i * pitch); }
/** Рулон штаби 106 × 2 мм: ⌀ близько 1,1 м, вічко ⌀ 508 мм. angle – кут клина ложемента. */
export const COIL = { w: 0.106, r: 0.55, bore: 0.254, gap: 0.006, angle: 35 * Math.PI / 180, clear: 0.02 };
const coilKg = (r, w) => Math.PI * (r * r - COIL.bore ** 2) * w * RHO, mm = v => Math.round(v) / 1000;
/** Розміри вантажу – із замовлення (spec, як у цеху: src/core/orders.js); чого там немає – зі сталих цього файлу */
const own = q => !!q?.web && !(q.web === 60 && q.flange === 30 && q.s === 2);   // 60 × 30 × 2 – CHANNEL: у накладній він зі штаби 106 мм
const stripOf = q => (own(q) ? mm(stripWidth(q)) : COIL.w);
/**
 * Рулони масою massKg у packs пачках: вісь поперек кузова, кожна пачка на своєму ложементі.
 * Кількість – ціла, радіус трохи підібрано, щоб маса зійшлася точно.
 * → { n, r, w – ширина штаби, y – висота осі, packs: [{ z, xs: [x…], half }], half, top, straps: [z…], base }
 */
export function coilLoad({ massKg, count = 3, spec = null }) {
  const W = stripOf(spec), n = Math.max(1, Math.round(massKg / coilKg(COIL.r, W))), r = Math.sqrt(massKg / n / (Math.PI * W * RHO) + COIL.bore ** 2), p = Math.min(Math.max(1, count), n), base = 2 * BED.mat + BED.beam, y = base + COIL.clear + r, step = W + COIL.gap;
  const pitch = Math.max(2 * r + 0.45, Math.min(2.4, 9 / p)), z0 = 4.6 - pitch * (p - 1) / 2, packs = Array.from({ length: p }, (_, i) => { const k = Math.floor(n / p) + (i < n % p ? 1 : 0); return { z: z0 + i * pitch, xs: Array.from({ length: k }, (_, j) => (j - (k - 1) / 2) * step), half: (k * step - COIL.gap) / 2 }; });
  const d = 0.13; return { n, r, w: W, y, base, packs, half: Math.max(...packs.map(q => q.half)), d, top: y + Math.sqrt(r * r - d * d), straps: packs.flatMap(q => [q.z - d, q.z + d]) };
}

/** Швелер 60 × 30 × 2 мм завдовжки 2,5 м. Пара лежить полицями одна в одній: нижній догори, верхній донизу зі зсувом 3 мм. */
export const CHANNEL = { h: 0.060, b: 0.030, s: 0.002, len: 2.5 };
/** Маса – за заготовкою: штаба 106 × 2 мм, як у цеху профілів (4,16 кг) */
export const channelKg = COIL.w * CHANNEL.s * CHANNEL.len * RHO;
export const PAIR = { dx: 0.003, dy: 0.0025, w: 0.0645, h: 0.0332 };
/** Швелер із замовлення: переріз, довжина, маса заготовки й місце пари; зазори в парі – як у PAIR */
export function channelOf(q) {
  if (!own(q)) return { ...CHANNEL, kg: channelKg, pair: PAIR }; const h = q.web / 1000, b = q.flange / 1000, s = q.s / 1000, len = q.length / 1000, d = s - CHANNEL.s;
  return { h, b, s, len, kg: stripOf(q) * s * len * RHO, pair: { dx: PAIR.dx + d, dy: PAIR.dy + d, w: PAIR.w + h - CHANNEL.h + d, h: PAIR.h + b - CHANNEL.b + d } };
}
/** Скільки рядів завдовжки len із проміжком gap вміщає кузов */
const fits = (len, gap) => Math.max(1, Math.floor((BACK - FRONT + gap + 0.1) / (len + gap)));
/**
 * Пакети швелерів: по два в ряд поперек кузова, до п'яти рядів. at – [x, y, перевернутий, крайній] лівого нижнього кута кожного швелера в пакеті.
 * → { n, item – розміри одного (channelOf), packs: [{ x, z, at }], w, h, half, top, base, beams: [z…], straps: [z…] }
 */
export function profileLoad({ massKg, spec = null }) {
  const item = channelOf(spec), PR = item.pair, L = item.len, n = Math.max(1, Math.round(massKg / item.kg)), rows = Math.max(1, Math.min(5, fits(L, 0.12), Math.ceil(massKg / 2200))), p = Math.min(n, rows * 2), cols = Math.max(1, Math.round(12 * PAIR.w / PR.w)), base = 2 * BED.mat + BED.beam, w = cols * PR.w, gap = 0.10, packs = [], at0 = rowsAt(Math.ceil(p / 2), L, 0.12, L + 0.12); let h = 0;
  for (let i = 0; i < p; i++) {
    const k = Math.floor(n / p) + (i < n % p ? 1 : 0), pairs = Math.ceil(k / 2), lay = Math.ceil(pairs / cols), at = [];
    for (let q = 0; q < k; q++) { const u = q >> 1, j = Math.floor(u / cols), inRow = Math.min(cols, pairs - j * cols), c = u % cols, x = (c - inRow / 2) * PR.w, y = j * PR.h, up = q % 2; at.push([x + (up ? PR.dx : 0), y + (up ? PR.dy : 0), up, j === 0 || j >= lay - 2 || c === 0 || c === inRow - 1 ? 1 : 0]); }
    h = Math.max(h, lay * PR.h); packs.push({ x: p === 1 ? 0 : (i % 2 ? 1 : -1) * (w + gap) / 2, z: at0[i >> 1], at, h: lay * PR.h });
  }
  const zs = [...new Set(packs.map(q => q.z))], need = Math.max(2, Math.ceil(lashings(massKg) / zs.length)), k = L / CHANNEL.len; return { n, item, packs, w, h, base, half: p === 1 ? w / 2 : w + gap / 2, top: base + h, beams: zs.flatMap(z => [z - 0.95 * k, z, z + 0.95 * k]), straps: zs.flatMap(z => Array.from({ length: need }, (_, i) => z + (2 * i / (need - 1) - 1) * 0.62 * k)) };
}

/** Плоский прокат: сляб 40 × 186 × 1070 мм (62,5 кг) і штаба 12 × 200 × 1000 мм (18,8 кг). kg – маса однієї, як у накладній, gap – між сусідніми в ряді, tie – обв'язка пакета сталевою стрічкою */
export const PLATE = { slabs: { t: 0.040, w: 0.186, len: 1.07, kg: 62.5, gap: 0.012, tie: false }, flats: { t: 0.012, w: 0.200, len: 1.00, kg: 18.8, gap: 0.003, tie: true } };
/** Те саме із замовлення: сляб h0 × b0 × L0, штаба h1 × b1 × L1, мм */
export function plateOf(kind, q) {
  const P = PLATE[kind], [t, w, len] = kind === 'slabs' ? [q?.h0, q?.b0, q?.L0] : [q?.h1, q?.b1, q?.L1]; return t && w && len ? { ...P, t: t / 1000, w: w / 1000, len: len / 1000, kg: Math.round(t * w * len * RHO * 1e-8) / 10 } : P;
}
/**
 * Стоси плоского прокату на брусках: рівномірно вздовж кузова, по два поперек, у ряді по чотири. at – [x, y] середини кожної штуки, y – від брусків.
 * → { n, item – розміри одного (plateOf), k – у скільки разів далі від середини бруски, стрічки й ремені, packs: [{ x, z, at, h }], w, half, top, base, beams: [z…], straps: [z…] }
 */
export function plateLoad({ massKg, kind, spec = null }) {
  const P = plateOf(kind, spec), n = Math.max(1, Math.round(massKg / P.kg)), rows = Math.max(1, Math.min(9, fits(P.len, 0.30), Math.ceil(massKg / 2400))), p = Math.min(n, rows * 2), step = P.w + P.gap, cols = Math.max(1, Math.min(4, Math.floor(1.1 / step))), base = 2 * BED.mat + BED.beam, w = cols * step - P.gap, gap = 0.12, packs = [], at0 = rowsAt(Math.ceil(p / 2), P.len, 0.30, 2.4); let h = 0;
  for (let i = 0; i < p; i++) {
    const k = Math.floor(n / p) + (i < n % p ? 1 : 0), at = []; for (let q = 0; q < k; q++) { const j = Math.floor(q / cols), inRow = Math.min(cols, k - j * cols); at.push([(q % cols - (inRow - 1) / 2) * step, (j + 0.5) * P.t]); }
    const H = Math.ceil(k / cols) * P.t; h = Math.max(h, H); packs.push({ x: p === 1 ? 0 : (i % 2 ? 1 : -1) * (w + gap) / 2, z: at0[i >> 1], at, h: H });
  }
  const zs = [...new Set(packs.map(q => q.z))], need = Math.max(1, Math.ceil(lashings(massKg) / zs.length)), f = P.len < 1 ? P.len : Math.max(1, P.len / 1.07);   // щонайменше ремінь на кожну пару стосів
  return { n, item: P, k: f, packs, w, h, base, half: p === 1 ? w / 2 : w + gap / 2, top: base + h, beams: zs.flatMap(z => [z - 0.33 * f, z + 0.33 * f]), straps: zs.flatMap(z => Array.from({ length: need }, (_, i) => z + (need > 1 ? (2 * i / (need - 1) - 1) * 0.22 * f : 0))) };
}
