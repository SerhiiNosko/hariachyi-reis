// Чиста логіка цеху: хід операцій, крок нагріву й охолодження, удар, вердикти, підсумок. Без DOM і сцени.
// Власних фізичних моделей тут немає: лише виклики функцій із src/ported і src/sim та підсумовування їхніх результатів.
import { MATERIALS, LUBRICANTS, HEAT, airRate, scaleAt } from '../ported/sim/materials.js';
import { blow, epsCrit } from '../ported/manual/forge.js';
import { simulateDieForging, DIE_PARTS, DIE_PRESSES } from './sim.js';

export const OPS = ['heat', 'hammer', 'die', 'quench', 'temper', 'inspect'];
/** Дж; те саме значення, що E_MAX у src/ported/manual/forge.js (там не експортовано) */
export const HAMMER_ENERGY = 3150;
export const SCRAP_PENALTY = 100;
/** Угар, від якого піч дає зауваження (частка маси). Число за викладачем */
const SCALE_MAX = 0.02;
/** НАВЧАЛЬНЕ НАБЛИЖЕННЯ, звірити викладачеві: light – найсильніший перший удар, що ще збиває окалину, а не вбиває її в метал (частка енергії); penalty – бали за ямки після одного нагріву */
export const SCALE = { light: 0.4, penalty: 4 };
/** НАВЧАЛЬНЕ НАБЛИЖЕННЯ, звірити викладачеві: бали за заготовку, з якою до розміру не встигнути (low) і яка холодніша за інтервал кування (cold). Після повторного нагріву вони зникають */
export const LOW_HEAT = { low: 10, cold: 20 };
/** с: дорога від печі до молота (заміряно 2,3) і час, поки заготовка лежить на бойку до першого удару */
const CARRY = { air: 3, die: 2 };

/** Доповнити замовлення типовими значеннями, щоб цех не падав на неповному spec */
export function normalizeJob(job) {
  const s = job.spec ?? {};
  const ops = (job.ops ?? []).filter(o => OPS.includes(o));
  const stock = { d: s.stock?.d ?? 50, h: s.stock?.h ?? 100 };
  const treated = ops.includes('quench') || ops.includes('temper');
  return {
    ...job, ops, material: MATERIALS[job.material] ? job.material : 'st45',
    spec: { ...s, stock, h: s.h ?? Math.round(stock.h / 2), tol: s.tol ?? 1.5, section: s.section ?? 40, hrc: s.hrc ?? (treated ? [28, 34] : null) }
  };
}

/** Розміри круглої заготовки заданої маси (h/d = k; для осадки безпечно до 2,5) */
export function billetOfMass(massKg, rho, k = 1.6) {
  const V = massKg / rho * 1e9;                       // мм³
  const d = Math.cbrt(4 * V / (Math.PI * k));
  return { d, h: k * d };
}

/** Чи стоїть у залі прес: у чужій кузні завжди, у власному цеху – куплений (або якщо без нього замовлення не зробити) */
export const hasPress = job => !job.own || !!job.kit?.includes('press40') || job.ops.includes('die');
/** Робот біля преса сам переносить заготовку з нагріву в штамп: технолог іде до преса без неї. Лише коли одразу після нагріву штампують */
export const robotCarries = job => !!job.own && !!job.kit?.includes('robot') && job.ops[job.ops.indexOf('die') - 1] === 'heat';
export const hasInductor = job => !!job.own && !!job.kit?.includes('inductor');
/** Множник до часу нагріву на пульті: час рахує модель печі, а індуктор гріє швидше. Число (tune.time) дає викладач; доки його немає – null, і час індуктора не показуємо */
export const heatClock = job => (hasInductor(job) ? job.tune?.time ?? null : 1);
export const newPiece = (material, { d, h }) => ({ material, d0: d, h0: h, d, h, T: 20, Tpeak: 20, heats: 0, scaleLoss: 0, blows: 0, coldBlows: 0, cracked: false });

/** Нагрів у печі: потік від стінок з температурою Tf мінус власне випромінювання – та сама airRate з обох боків */
export function heatStep(p, Tf, dt) {
  const mat = MATERIALS[p.material];
  for (let left = dt; left > 1e-6;) {
    const h = Math.min(2, left); left -= h;
    p.T += (airRate(Tf, p.d, p.h, mat) - airRate(p.T, p.d, p.h, mat)) * h;
  }
  p.Tpeak = Math.max(p.Tpeak, p.T);
  return p.T;
}

/** Охолодження на повітрі; onDie – нижній торець лежить на бойку (HEAT.htcRest, як у ручному куванні «Слободи») */
export function coolStep(p, dt, onDie = false) {
  const mat = MATERIALS[p.material];
  let r = airRate(p.T, p.d, p.h, mat);
  if (onDie) r += HEAT.htcRest * (p.T - 20) / (mat.rho * mat.cp * 1e3 * p.h * 1e-3);
  p.T = Math.max(20, p.T - r * dt);
  return p.T;
}

/** Угар за нагрів до T. scaleK – множник із tune.scale: у власному цеху з індуктором окалини може бути менше, ніж у печі (число дає викладач, без нього 1) */
export const burnOff = (p, T) => scaleAt(MATERIALS[p.material], T) * (p.scaleK ?? 1);
/** Маса заготовки для simulateDieForging: модель сама знімає угар печі, тож різницю через множник повертаємо в масу. Без множника – та сама маса */
export const dieStock = (p, massKg, T) => (p.scaleK == null ? massKg : massKg * (1 - burnOff(p, T)) / (1 - scaleAt(MATERIALS[p.material], T)));
/** Заготовку вийнято з печі: рахуємо угар за цей нагрів. Повернули в піч без жодного удару (skin) – це той самий нагрів, а не ще один */
export function finishHeat(p) {
  const loss = burnOff(p, p.Tpeak);
  if (!p.skin) { p.heats++; p.loss0 = p.scaleLoss; }
  p.skin = true; p.hHeat = p.h; p.scaleLoss = 1 - (1 - (p.loss0 ?? 0)) * (1 - loss);
  return p;
}

/** Штангенциркуль показує десяті: судимо за тим самим числом, яке бачить гравець */
export const mm = v => Math.round(v * 10) / 10;
const defect = (key, penalty, vars = {}, scrap = false) => ({ key, penalty, vars, ...(scrap ? { scrap: true } : {}) });
const verdict = defects => {
  const scrap = defects.some(d => d.scrap);
  return { quality: scrap ? 0 : Math.max(0, 100 - defects.reduce((s, d) => s + d.penalty, 0)), scrap, defects };
};

const coldForDie = (p, spec, T) => !dieCloses(p.material, spec.part, T), coldForHammer = (p, spec, T) => forgeAdvice(carried({ ...p, T, Tpeak: T }), spec) === 'reheat';
/** Найкращий нагрів саме цієї заготовки, °C з кроком 5: lo – з нього вистачить тепла на всю операцію, hi – вище починаються зауваження.
 *  clean: false – чистого вікна немає: поки метал досить гарячий для операції, окалини вже більше за норму */
export function heatWindow(p, spec) {
  const mat = MATERIALS[p.material], f = mat.forge, cold = T => (spec.die ? coldForDie : coldForHammer)(p, spec, T), step = 5, a0 = Math.ceil(f.Tmin / step), b0 = Math.floor(f.Tmax / step);
  let a = a0 - 1, b = b0; while (b - a > 1) { const m = (a + b) >> 1; if (cold(m * step)) a = m; else b = m; }
  let hi = b0; while (hi >= b && 1 - (1 - (p.loss0 ?? 0)) * (1 - burnOff(p, hi * step)) > SCALE_MAX) hi--;
  // прес замкне штамп і за холоднішого металу, але лише з товстим облоєм: радимо нагрів, з якого поковка виходить без зауважень
  if (spec.die && hi >= b) { let l = b - 1, r = hi + 1; while (r - l > 1) { const m = (l + r) >> 1; if (dieCloses(p.material, spec.part, m * step, true)) r = m; else l = m; } if (r <= hi) b = r; }
  return hi >= b ? { lo: b * step, hi: hi * step, clean: true } : { lo: b * step, hi: b0 * step, clean: false };
}

/** Ключі й штрафи – як у simulateUpsetting, щоб гравець бачив ті самі правила в усій грі.
 *  spec – коли далі молот або прес (die: true): піч питає ту саму модель, тож не похвалить нагріву, з яким там нічого не вийде */
export function heatVerdict(p, spec = null) {
  const f = MATERIALS[p.material].forge, out = [], T = Math.round(p.Tpeak);
  if (p.Tpeak >= f.Tmelt) out.push(defect('melt', SCRAP_PENALTY, { T, Tmelt: f.Tmelt }, true));
  else if (p.Tpeak >= f.Tburn) out.push(defect('burnt', SCRAP_PENALTY, { T, Tburn: f.Tburn }, true));
  else if (p.Tpeak > f.Toverheat) out.push(defect('overheat', 35, { T, Tmax: f.Tmax }));
  else if (p.Tpeak > f.Tmax) out.push(defect('aboveMax', 10, { T, Tmax: f.Tmax }));
  // порада одна й та сама з обох боків: «замало» й «забагато окалини» називають той самий найкращий режим
  const w = spec && p.Tpeak < f.Tburn ? heatWindow(p, spec) : null, best = w ? { lo: w.lo, hi: w.hi } : {};
  if (p.T < f.Tmin) out.push(defect('underheat', LOW_HEAT.cold, { T: Math.round(p.T), Tmin: f.Tmin }));
  else if (spec?.die) { if (w && coldForDie(p, spec, p.T)) out.push(defect('lowHeatDie', LOW_HEAT.low, { T: Math.round(p.T), ...best, F: DIE_PRESSES[STRONG].F / 1e6 })); }
  else if (w && coldForHammer(p, spec, p.T)) out.push(defect('lowHeat', LOW_HEAT.low, { T: Math.round(p.T), Tmin: f.Tmin, ...best }));
  if (p.scaleLoss > SCALE_MAX) out.push({ ...defect('scale', Math.round(p.scaleLoss * 200), { pct: (p.scaleLoss * 100).toFixed(1), ...best }), say: !w || (p.heats > 1 && !w.clean) ? (p.clean ? 'scaleOwn' : 'scale') : w.clean ? 'scaleOver' : 'scaleNeed' });   // say – який текст показати, ключ той самий
  return { ...verdict(out), T: Math.round(p.T), Tpeak: T, scaleLoss: p.scaleLoss, heats: p.heats };
}

export const muAt = (mat, T, lube = 'dry') => (T > mat.Trec1 ? LUBRICANTS[lube].muHot : LUBRICANTS[lube].muCold);

/** Один удар молота: charge 0…1 – частка енергії */
export function strike(p, charge, lube = 'dry') {
  const mat = MATERIALS[p.material], mu = muAt(mat, p.T, lube), T0 = p.T;
  if (p.T < mat.forge.Tmin) p.coldBlows++;
  // clean – нагріто індуктором у власному цеху: вбивати в метал нічого
  let scale = null; if (p.skin) { p.skin = false; scale = p.clean ? null : charge <= SCALE.light ? 'off' : 'pits'; if (scale === 'pits') p.pits = (p.pits ?? 0) + 1; }   // перший удар після печі: окалина відлітає або вдавлюється
  const r = blow({ h: p.h, T: p.T, h0: p.h0, d0: p.d0 }, mat, HAMMER_ENERGY * charge, mu);
  p.h = r.h; p.T = r.T; p.blows++;
  p.d = p.d0 * Math.sqrt(p.h0 / p.h);
  const eps = Math.log(p.h0 / p.h), crit = epsCrit(mat, T0, mu);
  const cracks = !p.cracked && eps > crit;
  if (cracks) { p.cracked = true; p.crackT = T0; p.crackEps = eps; }
  return { dEps: r.dEps, eps, crit, cracks, mu, scale };
}

/** Та сама заготовка біля молота: стільки вона холоне дорогою від печі */
export function carried(p) { const q = { ...p }; for (let t = 0; t < CARRY.air + CARRY.die - 1e-6; t += 0.1) coolStep(q, 0.1, t >= CARRY.air); return q; }
/** Чи дійдуть удари до розміру, поки метал не холодніший за нижню межу: перший після печі легкий, решта повні. Найближчий удар можна зробити одразу, тож через нього не завертаємо */
function reaches(p, spec) {
  const Tmin = MATERIALS[p.material].forge.Tmin, goal = spec.h + spec.tol, q = { ...p };
  for (let n = 0; n < 40 && q.h > goal; n++) { for (let k = 0; k < 6; k++) coolStep(q, 0.26, true); if (n && q.T < Tmin) return false; strike(q, q.skin && !q.clean ? SCALE.light : 1); }
  return q.h <= goal;
}
/** Порада під час кування – та сама модель наперед. 'reheat' – до розміру не встигнути, а новий нагрів допоможе; 'harder' – останній замах був замалий; null – усе гаразд.
 *  Коли з висоти, з якої почався цей нагрів (hHeat), одного нагріву замало навіть від верхньої межі, метал кують, доки не захолоне: завертати його раніше немає сенсу */
export function forgeAdvice(p, spec, charge = 1) {
  const Tmin = MATERIALS[p.material].forge.Tmin, goal = spec.h + spec.tol; if (p.cracked || p.h <= goal) return null;
  if (p.T < Tmin) return 'reheat';
  if (!reaches(p, spec)) { const h = p.hHeat ?? p.h, best = carried({ ...p, h, d: p.d0 * Math.sqrt(p.h0 / h), T: MATERIALS[p.material].forge.Tmax - 20, skin: true }); return reaches(best, spec) || (p.skin && p.T < best.T - 40) ? 'reheat' : null; }
  return charge < 0.45 && p.h - goal > 1.5 ? 'harder' : null;
}

const STRONG = Object.keys(DIE_PRESSES).reduce((a, b) => (DIE_PRESSES[b].F > DIE_PRESSES[a].F ? b : a));
/** Чи вийде придатна (neat – без жодного зауваження) поковка з металу, вийнятого за T: перебираємо все, що гравець може вибрати біля найсильнішого преса. Дорогу від печі рахує сама simulateDieForging */
export function dieCloses(material, part, T, neat = false) {
  const m = DIE_PARTS[part]?.massKg; if (!m) return true;
  for (let k = 1.5; k > 0.99; k -= 0.05) for (let flashT = 4; flashT > 0.75; flashT -= 0.4) { const r = simulateDieForging({ material, part, T0: T, stockMassKg: m * k, flashT, press: STRONG }); if (!r.scrap && (!neat || r.quality >= 100)) return true; }
  return false;
}

/** Вердикт кування за правилами ручного режиму «Слободи» */
export function hammerVerdict(p, spec) {
  const f = MATERIALS[p.material].forge, dh = mm(p.h - spec.h), out = [];
  if (p.cracked) out.push(defect('cracks', SCRAP_PENALTY, { eps: (p.crackEps ?? 0).toFixed(2), T: Math.round(p.crackT ?? p.T) }, true));
  if (dh < -spec.tol) out.push(defect('tooThin', SCRAP_PENALTY, { h: p.h.toFixed(1), h1: spec.h, tol: spec.tol }, true));
  else if (dh > spec.tol) out.push(defect('tooTall', Math.min(60, Math.round(dh * 10)), { h: p.h.toFixed(1), h1: spec.h, tol: spec.tol }));
  else if (Math.round(Math.abs(dh) * 10) > 0) out.push(defect('heightOff', Math.round(Math.abs(dh) * 10), { h: p.h.toFixed(1), h1: spec.h, d: Math.abs(dh).toFixed(1) }));
  if (p.coldBlows && !p.cracked) out.push(defect('belowMin', 5 * p.coldBlows, { n: p.coldBlows, Tmin: f.Tmin }));
  if (p.pits) out.push(defect('pits', SCALE.penalty * p.pits, { n: p.pits }));
  if (p.heats > 1) out.push(defect('reheats', 3 * (p.heats - 1), { n: p.heats }));
  return { ...verdict(out), h: p.h, d: p.d, T: Math.round(p.T), blows: p.blows, heats: p.heats };
}

/** Укол твердоміра в точці (x, y) торця радіуса R, мм. Недійсний укол не дає числа – так само вчать у лабораторії */
export function indent(hrc, pt, prev, R) {
  if (Math.hypot(pt.x, pt.y) > R - 2) return { ...pt, ok: false, why: 'edge' };
  if (prev.some(q => Math.hypot(q.x - pt.x, q.y - pt.y) < 4)) return { ...pt, ok: false, why: 'near' };
  const s = Math.sin(pt.x * 12.9898 + pt.y * 78.233) * 43758.5453;   // розкид приладу ±0,5 HRC, сталий для точки
  return { ...pt, ok: true, hrc: Math.round((hrc + (s - Math.floor(s) - 0.5)) * 2) / 2 };
}

/** НАВЧАЛЬНЕ НАБЛИЖЕННЯ, звірити викладачеві: твердомір розкидає покази до ±0,75 HRC (розкид і заокруглення), тож ближче ніж margin до межі креслення той самий режим дає то придатний, то непридатний показ; penalty – бали за режим без запасу */
export const EDGE = { margin: 1, penalty: 5 };
export const HARDNESS = ['ht.soft', 'ht.hard', 'edgeLow', 'edgeHigh'];
/** Біля межі креслення замість «зам'яка» чи «затверда» кажемо «на межі». Далі від межі твердомір завжди підтверджує модель, тож картка й вимір не сперечаються */
export function hardnessEdge(res, hrc) {
  if (!hrc || res.scrap) return res; const h = res.hrcSurface, low = Math.abs(h - hrc[0]) < EDGE.margin; if (!low && Math.abs(h - hrc[1]) >= EDGE.margin) return res;
  const defects = [...res.defects.filter(d => !HARDNESS.includes(d.key)), { ...defect(low ? 'edgeLow' : 'edgeHigh', EDGE.penalty, { v: low ? hrc[0] : hrc[1] }), fix: low ? 'reharden' : 'retemper' }];
  return { ...res, defects, quality: Math.max(0, Math.round(100 - defects.reduce((a, d) => a + d.penalty, 0))) };
}

/** Яке рішення правильне: accept | rework | reject. Судимо лише за виміряним і видимим – так само, як гравець */
export function rightDecision({ scrap, meanHrc, hrc, h, spec }) {
  if (scrap || (h != null && h < spec.h - spec.tol)) return 'reject';
  if (h != null && h > spec.h + spec.tol) return 'rework';
  if (hrc && meanHrc != null && (meanHrc < hrc[0] || meanHrc > hrc[1])) return 'rework';
  return 'accept';
}

export function inspectVerdict(decision, facts) {
  const right = rightDecision(facts), out = [];
  if (decision !== right) out.push(defect('wrongDecision', decision === 'accept' ? 20 : 10, { chosen: decision, right }));
  return { ...verdict(out), decision, right, meanHrc: facts.meanHrc };
}

/** Збережений стан роботи: простий об'єкт під JSON. Криві графіків не беремо – вони потрібні лише на своїй станції */
export const packState = (shop, job, flow, rest) => JSON.parse(JSON.stringify({ v: 1, shop, jobId: job.id, index: flow.index, steps: flow.steps, ...rest }, (k, v) => (k === 'curve' ? undefined : v)));
/** Чи підходить збережене до цього замовлення: інший цех, маршрут чи версія – починаємо спочатку */
export const fits = (s, shop, job, ops) => !!s && s.v === 1 && s.shop === shop && s.jobId === job.id && Array.isArray(s.steps) && s.steps.length === ops.length && s.steps.every((q, k) => q.op === ops[k]) && s.index >= 0 && s.index <= ops.length;

/** Хід робіт: послідовність операцій, спроби, підсумок. saved – стан із packState, з якого продовжити */
export function createFlow(job, saved = null) {
  const steps = job.ops.map((op, k) => ({ op, status: 'wait', attempts: 0, params: null, res: null, ...(saved ? structuredClone(saved.steps[k]) : {}) }));
  let i = saved?.index ?? 0;
  return {
    steps,
    get index() { return i; },
    get current() { return steps[i]?.op ?? null; },
    get finished() { return i >= steps.length; },
    result: op => steps.find(s => s.op === op)?.res ?? null,
    params: op => steps.find(s => s.op === op)?.params ?? null,
    /** Записати результат спроби; далі гравець або приймає його (accept), або повторює */
    record(op, params, res) {
      const s = steps[i]; if (s?.op !== op) return null;
      s.attempts++; s.params = params; s.res = res; s.status = res.scrap ? 'scrap' : 'done';
      return s;
    },
    accept() { if (steps[i]?.res) i++; return steps[i]?.op ?? null; },
    /** Повернутися до операції op; усе після неї стає невиконаним */
    back(op) {
      const k = steps.findIndex(s => s.op === op); if (k < 0 || k > i) return false;
      for (let j = k; j < steps.length; j++) { steps[j].status = 'wait'; steps[j].res = null; steps[j].params = null; }
      i = k; return true;
    }
  };
}

// Ту саму причину бачать дві моделі (піч і штампування) – у підсумку вона одна
const SAME = { aboveMax: 'overheat', 'df.overheat': 'overheat', burnt: 'burn', melt: 'burn', 'df.burn': 'burn' };

/** Партію приймають від 50 балів – та сама межа, що в core/orders.js */
export const rejected = r => r.scrap || r.quality < 50;
/** Звідки повторити замовлення: операція з найбільшим зауваженням (хибне рішення контролера – лише коли інших немає) */
export function redoOp(defects) { const w = defects.find(d => d.scrap) ?? defects.find(d => d.op !== 'inspect') ?? defects[0]; return !w ? 'heat' : w.op === 'temper' ? 'quench' : w.op === 'quench' || w.op === 'inspect' ? w.op : 'heat'; }

/** Підсумок замовлення: 100 мінус усі штрафи; однаковий дефект із кількох операцій рахується один раз (найбільший) */
export function summary(steps) {
  const map = new Map();
  for (const s of steps) for (const d of s.res?.defects ?? []) {
    const k = SAME[d.key] ?? d.key, old = map.get(k);
    if (!old || d.penalty > old.penalty) map.set(k, { ...d, op: s.op });
  }
  // про окалину вже сказала піч: бали лишаються, а зауваження в підсумку й розрахунку не повторюємо
  const all = [...map.values()].sort((a, b) => b.penalty - a.penalty), scale = map.get('scale')?.penalty ?? 0, defects = all.filter(d => d !== map.get('scale'));
  const scrap = steps.some(s => s.res?.scrap);
  const quality = scrap ? 0 : Math.max(0, Math.round(100 - all.reduce((q, d) => q + (d.penalty || 0), 0)));
  return { quality, scrap, defects, scale, spoiled: steps.reduce((n, s) => n + Math.max(0, s.attempts - 1), 0) };
}
