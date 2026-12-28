// Дільниця мехатроніки: вибір гравця → результат, без DOM і сцени. Метал рахують simulateDieForging і contactRate; тут лише датчики, умова ходу, регулятор, закон руху й несправності.
// План і джерела – docs/review/mechatronics_plan.md.
import { simulateDieForging, DIE_PARTS, DIE_PRESSES } from '../../../sim/dieforging.js';
import { MATERIALS, contactRate } from '../../../ported/sim/materials.js';
import { rejected } from '../../logic.js';
import { WHY, DEFECT } from './texts.js';

/** УСІ НАВЧАЛЬНІ ЧИСЛА ТУТ: їх має підтвердити викладач. Плата – пропозиція, її погоджує користувач */
export const TERMS = {
  tau1: 20, tau2: 5,             // с, сталі часу нагріву: поверхня й осердя (час у грі прискорено; межі потужності індуктора немає)
  hold: 900, set: 1150,          // °C: лінія стоїть на підігріві → робоча температура
  band: 20, settle: 60,          // ± °C і за скільки секунд заготовка має ввійти в ці межі
  touch: 300, endT: 1080,        // мм/с і °C: вимога до закону руху – не бити сильніше, не остудити більше
  penalty: 8,                    // балів за кожне порушення закону руху, як за «прес на межі» в simulateDieForging
  transfer: 2,                   // с, робот від індуктора до штампа
  glass: 0.6, lambda: 0.9,       // пропускання брудного скла й довжина хвилі пірометра, мкм
  pay: 104000                    // ₴ за перше замовлення
};
export const OPS = ['sense', 'rule', 'loop', 'stroke', 'start'];

const DEF = { part: 'gear', press: 'crank40', count: 5300 };
export function normalizeJob(job) { return { ...job, material: MATERIALS[job.material]?.forge ? job.material : 'st40x', spec: { ...DEF, ...(job.spec ?? {}) }, run: Math.max(0, job.run | 0) }; }

// ---------- 1. датчики ----------
export const SENSORS = ['ir', 'ind', 'pyro', 'enc', 'tc'];
/** Місце → що там потрібно. hot – розжарений метал поруч, num – потрібне число, а не «так чи ні» */
export const PLACES = { die: { right: 'ir', num: false }, robot: { right: 'ind', num: false }, temp: { right: 'pyro', num: true }, slide: { right: 'enc', num: true } };
export const placeSensor = (place, sensor) => { const ok = PLACES[place].right === sensor; return { ok, text: ok ? WHY[place].ok : WHY[place][sensor] }; };
export const sensorsDone = placed => Object.keys(PLACES).every(p => placed?.[p] === PLACES[p].right);

// ---------- 2. умова ходу ----------
/** part – деталь у штампі, out – робот вийшов, free – завіса вільна, belt – деталь на конвеєрі, inside – робот у штампі (не out) */
export const CARDS = ['part', 'out', 'free', 'belt', 'inside'], NEED = ['part', 'out', 'free'];
const read = (s, c) => (c === 'inside' ? !s.out : !!s[c]), bits = [false, true];
export const STATES = bits.flatMap(part => bits.flatMap(out => bits.flatMap(free => bits.map(belt => ({ part, out, free, belt })))));
/** І виконується раніше за АБО, як у програмі контролера */
export function evalRule({ cards, ops }, s) { let any = false, all = read(s, cards[0]); for (let i = 1; i < cards.length; i++) { const v = read(s, cards[i]); if (ops[i - 1] === 'and') all = all && v; else { any = any || all; all = v; } } return any || all; }
export const allowed = s => NEED.every(k => s[k]);
export const fullRule = r => !!r && r.cards.length === 3 && r.cards.every(c => CARDS.includes(c)) && new Set(r.cards).size === 3 && r.ops.length === 2 && r.ops.every(o => o === 'and' || o === 'or');
/** Прогін усіх станів. verdict: unsafe – десь дозвіл зайвий (важливіше), stuck – десь лінія чекала б вічно; row – найпоказовіший стан, miss – чого в ньому бракує */
export function checkRule(rule) {
  const belt = rule.cards.includes('belt'), rows = STATES.filter(s => belt || !s.belt).map(s => ({ ...s, want: allowed(s), got: evalRule(rule, s) })), miss = r => NEED.filter(k => !r[k]);
  const unsafe = rows.filter(r => r.got && !r.want).sort((a, b) => miss(a).length - miss(b).length)[0], stuck = rows.find(r => !r.got && r.want), row = unsafe ?? stuck ?? null;
  return { rows, verdict: unsafe ? 'unsafe' : stuck ? 'stuck' : 'ok', row, miss: row ? miss(row) : [] };
}

// ---------- 3. регулятор ----------
export const GAIN = { p: { min: 1, max: 10, step: 1, start: 2 }, i: { min: 0, max: 0.4, step: 0.05, start: 0 } };
/** Лише П: згасання, частка перерегулювання й усталена похибка другого порядку, °C */
export function secondOrder(p, { tau1, tau2, hold, set } = TERMS) { const z = (tau1 + tau2) / (2 * Math.sqrt(tau1 * tau2 * (1 + p))); return { zeta: z, over: z < 1 ? Math.exp(-Math.PI * z / Math.sqrt(1 - z * z)) : 0, error: (set - hold) / (1 + p) }; }
/** Межа Рауса для П та І разом */
export const stable = (p, i, { tau1, tau2 } = TERMS) => (tau1 + tau2) * (1 + p) > tau1 * tau2 * i;
/** Перехід hold → set. p = K·Kp, i = K·Ki, 1/с */
export function heatLoop(p, i, time = 120, q = TERMS) {
  const dt = 0.02, D = q.set - q.hold, curve = [{ x: 0, y: q.hold }]; let a = 0, b = 0, sum = 0, peak = 0, last = 0;
  for (let n = 1; n <= Math.round(time / dt); n++) { const e = 1 - b; sum += e * dt; a += (p * e + i * sum - a) / q.tau1 * dt; b += (a - b) / q.tau2 * dt; peak = Math.max(peak, b); if (Math.abs(1 - b) * D > q.band) last = n * dt; if (n % 25 === 0) curve.push({ x: n * dt, y: q.hold + D * b }); }
  return { curve, end: q.hold + D * b, peak: q.hold + D * peak, settle: last };
}
/** low – не дійшла до уставки, over – вище від межі нагріву сталі, slow – дійшла запізно */
export function loopVerdict(job, p, i) {
  const r = heatLoop(p, i), lim = MATERIALS[job.material].forge.Tmax, key = r.peak > lim ? 'over' : r.settle < TERMS.settle ? 'ok' : r.settle < 119 ? 'slow' : 'low';
  return { ...r, key, ok: key === 'ok', lim, error: TERMS.set - r.end, T: key === 'over' ? r.peak : r.end };
}

// ---------- 4. закон руху ----------
/** touch – швидкість у мить дотику, мм/с (crank – як у кривошипного преса); dwell – витримка внизу, с */
export const LAW = { touch: [100, 300, 'crank'], dwell: [0, 0.5, 1] };
export const CRANK = { stroke: 300, rpm: 56 };
export const stockOf = job => DIE_PARTS[job.spec.part].massKg * 1.16;
/** Шлях повзуна від дотику до низу, мм: та сама геометрія заготовки, що в simulateDieForging */
export function travel(job) { const g = DIE_PARTS[job.spec.part], d = g.D * 0.62; return stockOf(job) / (MATERIALS[job.material].rho * 1e-9) / (Math.PI * d * d / 4) - flashOf(job); }
export const flashOf = job => Math.round(DIE_PARTS[job.spec.part].hRec * 10) / 10;
/** Кривошип: s = R(1 − cos φ), φ – кут до нижньої точки */
export function crankAt(h) { const R = CRANK.stroke / 2, w = CRANK.rpm * Math.PI / 30, f = Math.acos(1 - h / R); return { v: R * w * Math.sin(f), t: f / w }; }
export const touchOf = (job, touch) => (touch === 'crank' ? crankAt(travel(job)).v : touch);
/** Висота повзуна над низом у часі, мм: t = 0 – дотик, до нього швидкий підхід, після витримки – підйом */
export function strokeAt(job, { touch, dwell }, t) {
  const S = travel(job), down = touch === 'crank' ? crankAt(S).t : S / touch, up = t - down - dwell;
  if (touch === 'crank') { const R = CRANK.stroke / 2, w = CRANK.rpm * Math.PI / 30, f = t < down ? down - t : up > 0 ? up : 0; return R * (1 - Math.cos(Math.min(Math.PI, f * w))); }
  if (t < 0) return Math.min(CRANK.stroke, S - t * 760); if (t < down) return S - touch * t; return up > 0 ? Math.min(CRANK.stroke, up * 760) : 0;
}
/** Хід преса з температури T: сила, заповнення, поковка після витримки. Штрафи – за удар і за холод */
/** Спільна модель радить змінити місток облою, а тут його не змінюють: порада – те, що справді є на лінії */
const OWN = { 'df.stall': DEFECT.stall, 'df.nearLimit': DEFECT.near };
export function pressRun(job, T, { touch, dwell }) {
  const mat = MATERIALS[job.material], g = DIE_PARTS[job.spec.part], S = travel(job), v = touchOf(job, touch), contact = touch === 'crank' ? crankAt(S).t : S / touch;
  const r = simulateDieForging({ material: job.material, part: job.spec.part, press: job.spec.press, T0: T, stockMassKg: stockOf(job), flashT: flashOf(job), transfer: TERMS.transfer, ...(touch === 'crank' ? {} : { v: touch }) });
  let Te = r.Tend; for (let t = 0; t < dwell - 1e-9; t += 0.01) Te -= contactRate(Te, g.D * 0.8, Math.max(g.depth * 0.6, 12), mat, contact + t) * 0.01;
  const vars = { v: (v / 1000).toFixed(2), lim: (TERMS.touch / 1000).toFixed(1), T: Math.round(Te), endT: TERMS.endT, x: Math.round((v / TERMS.touch) ** 2) }, extra = [];
  if (v > TERMS.touch * 1.01) extra.push({ key: 'hit', penalty: TERMS.penalty, vars, text: DEFECT.hit }); if (Te < TERMS.endT && !r.scrap) { // той самий рух за правильної температури дав би тепліший метал – отже, винен нагрів, а не повзун
    const cold = T < TERMS.set - TERMS.band && pressRun(job, TERMS.set, { touch, dwell }).Tdie >= TERMS.endT, key = cold ? 'cold' : dwell ? 'chill' : 'slow'; extra.push({ key, penalty: TERMS.penalty, vars: { ...vars, T0: Math.round(T), set: TERMS.set }, text: DEFECT[key] });
  }
  const defects = [...r.defects.map(d => (OWN[d.key] ? { ...d, text: OWN[d.key], vars: { ...d.vars, set: TERMS.set, F: (r.Fpeak / 1e6).toFixed(1), max: Math.round(DIE_PRESSES[job.spec.press].F / 1e6) } } : d)), ...extra]; return { ...r, defects, quality: r.scrap ? 0 : Math.max(0, r.quality - extra.length * TERMS.penalty), v, contact, touchTime: contact + dwell, Tdie: Te, press: DIE_PRESSES[job.spec.press] };
}

// ---------- 5. пуск і діагностика ----------
export const FAULTS = ['flag', 'curtain', 'glass'], FIXES = ['flag', 'curtain', 'glass', 'enc'], SIGNALS = ['part', 'out', 'free', 'slide', 'force', 'temp'];
/** Перша зустріч – найпростіша несправність, далі по черзі */
export const faultOf = job => FAULTS[job.run % FAULTS.length];
const C2 = 14387.75; // мкм·К
/** Справжня температура за брудного скла: 1/T = 1/Tпоказ + (λ/C2)·ln τ, наближення Віна */
export const trueT = (shown, tau = TERMS.glass, lambda = TERMS.lambda) => 1 / (1 / (shown + 273.15) + lambda / C2 * Math.log(tau)) - 273.15;
/** Такт лінії, с: робот кладе заготовку, відходить, прес б'є, робот забирає поковку. Ті самі миті беруть і сигнали, і сцена */
export const CYCLE = 10, BEAT = { put: 2, clear: 3, stop: 3.6, hit: 4.2, back: 5.9, take: 6.85, drop: 8 };
/** Сигнали лінії. fault = null – як має бути. Лінія чекає, доки умова ходу не виконана: з несправним датчиком прес не рушає */
export function signals(job, law, fault = null, shown = TERMS.set) {
  const T = fault === 'glass' ? trueT(shown) : shown, r = pressRun(job, T, law), F = r.Fpeak / 1e6, S = CRANK.stroke, down = BEAT.hit, out = {}, n = CYCLE * 20; for (const k of SIGNALS) out[k] = [];
  const stop = fault === 'flag' || fault === 'curtain', lag = r.contact, top = Math.round((down + lag) * 20);   // точка top стоїть точно в кінці ходу, інакше пік сили губиться між відліками
  for (let k = 0; k <= n; k++) {
    const t = k === top ? down + lag : k / 20, c = stop ? Math.min(t, BEAT.stop) : t, inDie = c >= BEAT.put && c < BEAT.take, away = c >= BEAT.clear && c < BEAT.back, h = c < down - 0.6 || c > down + lag + law.dwell + 1.2 ? S : Math.min(S, strokeAt(job, law, c - down)), work = c >= down && c <= down + lag + law.dwell;
    const put = (key, y) => out[key].push({ x: t, y }); put('part', inDie ? 1 : 0); put('out', away && fault !== 'flag' ? 1 : 0); put('free', fault === 'curtain' ? 0 : 1); put('slide', h); put('force', work ? F * Math.min(1, (c - down) / lag) ** 3 : 0); put('temp', shown);
  }
  return { ...out, F, T, stop, time: CYCLE };
}
/** Які сигнали відрізняються від справної лінії */
export function odd(job, law, fault) { const a = signals(job, law), b = signals(job, law, fault), tol = { part: 0.5, out: 0.5, free: 0.5, slide: 5, force: 1, temp: 5 }; return SIGNALS.filter(k => a[k].some((p, i) => Math.abs(p.y - b[k][i].y) > tol[k])); }
export const repair = (fault, fix) => fix === fault;

/** Який крок переробити: спершу нагрів, якщо він не в нормі, далі рух повзуна */
export function repairs(job, sel, r) { if (!r.defects.length) return []; const out = []; if (!loopVerdict(job, sel.p, sel.i).ok) out.push('loop'); if (r.defects.some(d => ['hit', 'chill', 'slow'].includes(d.key)) || !out.length) out.push('stroke'); return out; }
/** Підсумок партії: метал і закон руху. Датчики, умова й несправність балів не знімають: без них лінія просто не йде */
export const lineResult = (job, { p, i, touch, dwell }) => pressRun(job, loopVerdict(job, p, i).T, { touch, dwell });
export { rejected };
