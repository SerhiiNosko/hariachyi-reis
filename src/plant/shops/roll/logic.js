// Прокатний цех: вибір гравця → результат, без DOM і сцени. Метал рахує simulateRolling (src/ported/sim/rolling.js): викликаємо її на кожен прохід окремо,
// бо гравець сам задає обтиснення, а модель знає лише готові розклади. Звірено з моделлю на цілих розкладах (tests/plant.roll.test.js).
import { simulateRolling, frictionAt, STANDS, SLAB_L, REVERSE_TIME, TRANSFER_TIME } from '../../../ported/sim/rolling.js';
import { MATERIALS, flowStress } from '../../../ported/sim/materials.js';
import { rejected } from '../../logic.js';
import { DEFECT, WHY } from './texts.js';

/** УСІ НАВЧАЛЬНІ ЧИСЛА ТУТ. Користувач доручив узяти їх із джерел (29.12.2026): docs/research/rules_numbers.md, розділ 2. Плата – пропозиція, її погоджує користувач */
export const TERMS = {
  D: 400, stand: 'duo', lube: 'dry', v: 1,       // мм, кліть, без мастила, м/с – швидкість сталої прокатки
  heat: { min: 900, max: 1320, step: 10, start: 1100 },
  dh: 8,                                         // мм: обтиснення, з якого починає повзунок; з 1100 °C увесь розклад по 8 проходить без збою
  scaleFree: 1250,                               // °C: до цієї температури бали за окалину не знімаємо: сляби так і гріють, а окалину збивають
  enough: 5, extra: 2, extraMax: 10,             // скільки проходів вистачає, скільки балів коштує кожен зайвий і скільки всі разом
  crop: 0.03,                                    // частка на обрізь кінців, та сама, що в моделі (cropLoss)
  pay: 90000                                     // ₴ за перше замовлення
};
export const OPS = ['slab', 'bite', 'passes', 'shear', 'lot'];
export const CUTS = [2, 3, 4, 5];

/** Сляб і штаба, мм; count – штаб у партії */
const DEF = { h0: 40, b0: 186, L0: 1070, h1: 12, b1: 200, L1: 1000, count: 500 };
export function normalizeJob(job) { return { ...job, material: MATERIALS[job.material]?.forge && job.material !== 'al' && job.material !== 'cu' ? job.material : 'st3', spec: { ...DEF, ...(job.spec ?? {}) } }; }
export const LIMIT = STANDS[TERMS.stand];
const kg = (job, h, b, L) => h * b * L * MATERIALS[job.material].rho * 1e-9;
export const slabKg = job => kg(job, job.spec.h0, job.spec.b0, job.spec.L0), stripKg = job => kg(job, job.spec.h1, job.spec.b1, job.spec.L1);

// ---------- один прохід ----------
const one = (job, h0, h1, b, T0) => simulateRolling({ material: job.material, stand: TERMS.stand, D: TERMS.D, lube: TERMS.lube, v: TERMS.v, annealEvery: 0, h0, h1, b, T0, passes: 1, sched: 'dh' });
/** Модель завжди починає з перенесення від печі (15 с). Щоб метал зайшов у валки з температурою T, шукаємо, з якою треба почати */
function startAt(job, h, b, T) { let x = T; for (let k = 0; k < 5; k++) x += T - one(job, h, h - 0.1, b, x).Tstart; return x; }
/** Охолодження t секунд між проходами: випромінювання залежить від часу, поділеного на товщину, тому ті самі 15 с моделі беремо на пропорційно товстішій штабі */
const cool = (job, h, b, T, t) => { const q = h * TRANSFER_TIME / t; return one(job, q, q * 0.99, b, T).Tstart; };

/** Стан металу перед проходом. n – скільки проходів зроблено; L – умовна довжина моделі, за нею рахується пауза між проходами */
export const slab = (job, T) => ({ n: 0, h: job.spec.h0, b: job.spec.b0, L: SLAB_L, T: null, T0: T });
/** Прохід до товщини h1 → { pass, fail, next }. pass – числа моделі, fail – ключ причини або null */
export function rollPass(job, s, h1) {
  const wait = s.n ? REVERSE_TIME + s.L / (TERMS.v * 1000) : 0, T = s.n ? cool(job, s.h, s.b, s.T, wait) : s.T0, r = one(job, s.h, h1, s.b, s.n ? startAt(job, s.h, s.b, T) : T), p = { ...r.passes[0], i: s.n + 1 };
  return { pass: p, fail: r.fail?.key ?? null, res: r, next: { n: s.n + 1, h: h1, b: r.bFinal, L: s.L * s.h / h1 * s.b / r.bFinal, T: r.fail ? p.T : p.Tout, T0: s.T0 } };
}
/** Увесь розклад hs = [h0, …, h1] → проходи, причина зупинки, стан після останнього */
export function rollAll(job, T0, hs) { let s = slab(job, T0); const passes = [], raw = []; for (let i = 1; i < hs.length; i++) { const r = rollPass(job, s, hs[i]); passes.push(r.pass); raw.push(r.res); s = r.next; if (r.fail) return { passes, raw, fail: { key: r.fail, pass: i }, end: s }; } return { passes, raw, fail: null, end: s }; }

/** Куди поставити повзунок після невдачі bad: останнє вдале обтиснення, інакше стартове. Якщо саме воно й не вдалося (метал уже тонший і холодніший) – менше, щоб не пропонувати ту саму помилку */
export const calmer = (hs, bad) => { const last = hs.length > 1 ? hs.at(-2) - hs.at(-1) : TERMS.dh; return last < bad ? last : Math.max(1, Math.min(TERMS.dh, bad - 2)); };

/** Кути для схеми: захоплення за обтисненням і тертя за температурою, ° */
export function angles(job, dh, T) { const mu = frictionAt(TERMS.lube, MATERIALS[job.material], T, TERMS.v); return { bite: Math.acos(1 - dh / TERMS.D) * 180 / Math.PI, grip: Math.atan(mu) * 180 / Math.PI }; }
/** Чому прохід не вдався: числа для тексту */
export function failVars(job, r) { const p = r.pass; return { pass: p.i, dh: Math.round(p.dh * 10) / 10, a: p.alphaDeg.toFixed(1), g: (Math.atan(p.mu) * 180 / Math.PI).toFixed(1), F: (p.F / 1e6).toFixed(1), Fmax: (LIMIT.Fmax / 1e6).toFixed(1), P: Math.round(p.P / 1000), Pmax: LIMIT.Pmax / 1000 }; }
export const failText = key => WHY[key];
/** Непарний прохід закінчується біля ножиць, парний – біля печі */
export const atShears = hs => (hs.length - 1) % 2 === 1;
export const done = (job, hs) => hs.at(-1) <= job.spec.h1 + 1e-9;

// ---------- нагрів ----------
const HEAT = ['rlMelt', 'rlBurnt', 'rlOverheat', 'rlAboveMax', 'rlScale'];
export function heatOf(job, T) {
  const m = MATERIALS[job.material], r = one(job, job.spec.h0, job.spec.h0 - 1, job.spec.b0, T);
  return { T, scale: r.scaleLoss, scaleKg: r.scaleLoss * slabKg(job), resist: flowStress(m, T, 0.3, 10), max: m.forge.Tmax, defects: r.defects.filter(d => HEAT.includes(d.key) && !(d.key === 'rlScale' && T <= TERMS.scaleFree)) };
}

// ---------- оцінка ----------
/** Режим гравця → якість. Штрафи моделі, як є: нагрів – з першого проходу, температура кінця – з першого холодного, поперечна різнотовщинність – з останнього */
export function rollResult(job, T0, hs) {
  const q = rollAll(job, T0, hs), out = [], put = (d, vars = {}) => { if (!out.some(x => x.key === d.key)) out.push({ key: d.key, penalty: d.penalty, scrap: d.scrap, vars: { ...d.vars, ...vars }, text: DEFECT[d.key] }); };
  const h = heatOf(job, T0); for (const d of h.defects) put(d, { T: T0, Tmax: h.max, kg: h.scaleKg.toFixed(1) });
  q.raw.forEach((r, i) => { for (const d of r.defects) if (['rlColdFinish', 'rlEdge'].includes(d.key) || (d.key === 'rlCrown' && i === q.raw.length - 1 && done(job, hs))) put(d, { pass: i + 1 }); });
  if (q.fail) put({ key: q.fail.key, penalty: 100, scrap: true }, failVars(job, { pass: q.passes.at(-1) }));
  const n = q.passes.length, over = Math.min(TERMS.extraMax, Math.max(0, n - TERMS.enough) * TERMS.extra); if (!q.fail && over) put({ key: 'extra', penalty: over, scrap: false }, { n, enough: TERMS.enough });
  const scrap = out.some(d => d.scrap), quality = scrap ? 0 : Math.max(0, Math.round(100 - out.reduce((a, d) => a + d.penalty, 0)));
  return { passes: q.passes, fail: q.fail, Tend: q.end.T, b: q.end.b, h: q.end.h, Fpeak: Math.max(...q.passes.map(p => p.F)), Ppeak: Math.max(...q.passes.map(p => p.P)), scale: h.scale, scaleKg: h.scaleKg, defects: out, scrap, quality };
}
/** Куди повертатися: slab – інша температура, bite – інший розклад */
export const repairs = res => { const k = res.defects.map(d => d.key), hot = k.some(x => HEAT.includes(x)); return { slab: hot || k.includes('rlColdFinish'), bite: k.some(x => !HEAT.includes(x)) }; };
export { rejected };

// ---------- ножиці ----------
/** Довжина штаби після прокатки, мм: об'єм сталий, частина металу пішла в окалину */
export const lengthOf = (job, res) => { const s = job.spec; return s.h0 * s.b0 * s.L0 * (1 - res.scale) / (res.h * res.b); };
/** Скільки цілих штаб виходить і що лишається: crop – обрізь обох кінців, rest – залишок понад цілі штаби */
export function cuts(job, res) { const L = lengthOf(job, res), crop = L * TERMS.crop, n = Math.floor((L - crop) / job.spec.L1); return { L, crop, n, rest: L - crop - n * job.spec.L1 }; }
/** Вибір гравця: few – зайва обрізь, many – остання коротка */
export function cutVerdict(job, res, n) { const c = cuts(job, res); return n === c.n ? { key: 'ok', ...c } : n < c.n ? { key: 'few', ...c, lost: c.L - n * job.spec.L1 } : { key: 'many', ...c, last: Math.max(0, c.L - c.crop - (n - 1) * job.spec.L1) }; }
export const slabsOf = (job, res) => Math.ceil(job.spec.count / Math.max(1, cuts(job, res).n));
