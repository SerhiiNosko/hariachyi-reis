// Цех гнутих профілів: вибір гравця → результат. Уся фізика – simulateRollForming (src/sim/rollforming.js); тут лише варіанти, тексти причин і бали за дії.
import { simulateRollForming, stripWidth, kFactor, RF, WAVE } from '../../../sim/rollforming.js';
import { DEFECT } from './texts.js';
import { rejected } from '../../logic.js';

export const OPS = ['strip', 'stands', 'thread', 'trial', 'batch'];
export const CHOICE = { strip: [98, 106, 120], stands: [3, 6, 12], over: [0, 1.5, 6] };
/** Варіанти для інших розмірів, ключ – стінка × полиця × товщина. 100 × 50 × 3: полиця вища, тож шести клітей замало; радіус майже дорівнює товщині, тож знайомі 1,5° уже зайві */
const CHOICES = { '100x50x3': { strip: [180, 188, 200], stands: [6, 8, 10], over: [0, 1.5, 6] } };
export const choiceOf = ({ web, flange, s }) => CHOICES[`${web}x${flange}x${s}`] ?? CHOICE;
/** Радіус згину малий проти товщини: метал пружинить слабко, і порада про перегин інша */
export const tight = ({ r, s }) => r / s < 2;
/** НАВЧАЛЬНЕ НАБЛИЖЕННЯ, звірити викладачеві: бали за партію, пущену без проби, коли режим виявився правильним */
export const NO_TRIAL = 10;
/** Швидкість лінії, м/хв: docs/research/new_shops.md, розділ 5 (звичайні профілі – 15–90) */
export const SPEED = 15;

const DEF = { web: 60, flange: 30, s: 2, r: 10, dist: 300, tol: 1, length: 2500, count: 2000 };
export function normalizeJob(job) { const spec = { ...DEF, ...(job.spec ?? {}) }; return { ...job, material: RF[job.material] ? job.material : 'st3', spec }; }

/** Прямі ділянки й дуга по нейтральному шару – числа для підказки, з яких гравець сам складає ширину */
export function layout({ web, flange, s, r }) { const rho = r + kFactor(r / s) * s; return { web: web - 2 * (r + s), flange: flange - r - s, rho, arc: rho * Math.PI / 2, total: stripWidth({ web, flange, s, r }) }; }

/** Градуси для тексту: 15, але 7.5 */
export const deg = v => String(Math.round(v * 10) / 10);
/** Приймуть чи ні: та сама межа 50 балів, що в розрахунку з клієнтом (src/core/orders.js, settle) */
export { rejected };
/** Висновок для режиму: ті самі дефекти й штрафи, що в розрахунку, з причиною й порадою */
export function run(job, { strip, stands, over }) {
  const p = job.spec, q = simulateRollForming({ material: job.material, s: p.s, web: p.web, flange: p.flange, r: p.r, dist: p.dist, tol: p.tol, stands, over, strip }), flange = p.flange + (strip - q.need) / 2;
  const vars = { step: deg(90 / stands), alpha: q.alpha.toFixed(1), final: q.final.toFixed(1), flange: flange.toFixed(1), want: p.flange, best: q.best, over: String(over) };
  const defects = q.defects.map(d => { const key = d.key === 'strip' ? (strip < q.need ? 'short' : 'long') : d.key; return { key, penalty: d.penalty, scrap: d.scrap, vars, text: DEFECT[key === 'closed' && tight(p) ? 'closedTight' : key] }; });
  return { ...q, flange, defects, waves: q.alpha > WAVE.good + 1e-9 && q.defects.some(d => d.key === 'wave') };
}
/** Куди повертатися: strip – інший рулон, stands – переналаштувати кліті */
export const repairs = res => ({ strip: res.defects.some(d => d.key === 'short' || d.key === 'long'), stands: res.defects.some(d => !['short', 'long', 'noTrial'].includes(d.key)) });
/** Підсумок партії: остання проба; без проби – ще й штраф, якщо режим виявився правильним */
export function batchResult(res, tried) {
  const extra = tried || rejected(res) ? [] : [{ key: 'noTrial', penalty: NO_TRIAL, scrap: false, vars: {}, text: DEFECT.noTrial }], defects = [...res.defects, ...extra], scrap = res.scrap;
  return { ...res, defects, scrap, quality: scrap ? 0 : Math.max(0, Math.round(100 - defects.reduce((a, d) => a + d.penalty, 0))) };
}
export const crash = () => ({ quality: 0, scrap: true, defects: [{ key: 'crash', penalty: 100, scrap: true, vars: {}, text: DEFECT.crash }] });
/** Тривалість справжньої партії, год */
export const batchHours = ({ length, count }) => length / 1000 * count / SPEED / 60;
