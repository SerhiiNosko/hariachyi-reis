// Поздовжня прокатка листа/смуги на гладких валках (Walzen von Flachprodukten / flat rolling).
// Навчальна модель: детермінована, швидка, усі коефіцієнти — тут, з посиланнями.
//
// Джерела:
//  [Ц]  Целиков А. И., Никитин Г. С., Рокотян С. Е. Теория продольной прокатки. — М.: Металлургия, 1980.
//  [Г]  Грудев А. П. Теория прокатки. — М.: Металлургия, 1988 (умова захоплення, тиск, температура).
//  [L]  Lange K. (Hrsg.) Umformtechnik, Bd. 2: Massivumformung / Bd. 3: Blechbearbeitung. Springer, 1988–90.
//  [R]  Roberts W. L. Flat Processing of Steel. Marcel Dekker, 1988 (+ Hot Rolling of Steel, 1983; Cold Rolling of Steel, 1978).
//  [D]  Dieter G. E. Mechanical Metallurgy, 3rd ed., McGraw-Hill, 1986, ch. 17 «Rolling of metals».
//
// Основні співвідношення (на один прохід, i — номер проходу):
//  Обтиснення (Stichabnahme)  Δh = h_вх − h_вих;  кут захоплення (Greifwinkel)  α = arccos(1 − Δh/D)
//  Умова захоплення [Ц, Г, D]: tg α ≤ μ  →  Δh_max = D·(1 − cos(arctg μ)) ≈ μ²·R
//  Довжина осередку деформації (gedrückte Länge) l_d = √(R'·Δh), R' — сплющений радіус за Хічкоком [R, D]:
//      R' = R·(1 + C·F/(b·Δh)),  C = 16(1 − ν²)/(π·E_в) ≈ 2,2·10⁻⁵ мм²/Н (сталеві валки)
//  Зусилля (Walzkraft) [L, D]: F = 1,155·k̄f · b · l_d · Q_p   (1,155 = 2/√3 — плоска деформація, Мізес)
//  Коефіцієнт напруженого стану (тертя) — наближений розв'язок методу смуг для кулонівського тертя
//  (спрощення Бленда–Форда, постійна kf у дузі контакту) [D, гл. 17; Г]:
//      Q_p = (e^Q − 1)/Q,  Q = μ·l_d/h_m,  h_m = (h_вх + h_вих)/2      (≈ 1 + μ·l_d/(2h_m) при малих Q)
//      Гаряча прокатка — налипання (τ ≤ k): тиск росте лінійно, Форд–Александер [R, Hot Rolling; Ford, Alexander,
//      J. Inst. Metals 92 (1963–64) 397]: Q_FA = π/4 + l_d/(4h_m) (не менше 1). Беремо min(Q_BF, Q_FA),
//      змішуючи з холодним Q_BF за часткою рекристалізації.
//      Спрощення: неоднорідність деформації товстих смуг (l_d/h_m < 1) не враховано.
//  Швидкість деформації за Екелундом [R, L]: ε̇ = 2·v·√(Δh/R)/(h_вх + h_вих)
//  Еквівалентна деформація плоскої деформації: φ = 1,155·ln(h_вх/h_вих)
//  Момент прокатки (обидва валки) [Ц, D]: M = 2·F·λ·l_d,  λ ≈ 0,5 (гаряча) … 0,45 (холодна); потужність P = M·v/R
//  Мінімальна товщина за Стоуном [R, Cold Rolling of Steel]: h_min = 3,58·D·μ·kf'/E_в
//  Розширення (Breitung) за Зібелем [L]: Δb ≈ 0,35·(Δh/h_вх)·l_d — для широких смуг b/h > 5 мале, лише показуємо.
//  Охолодження [R, Hot Rolling]: випромінювання dT/dt = −2·εσ(T⁴ − T∞⁴)/(ρ·c·h);
//      контакт із валками ΔT = 2·α_к·(T − T_в)·t_к/(ρ·c·h_m),  t_к = l_d/v,  α_к ≈ 25 кВт/(м²·К) — коеф. тепловіддачі у зоні контакту [R]
//      Деформаційний розігрів ΔT = 0,9·k̄f·φ·Q_p/(ρ·c)  (φ — еквівалентна, тож робота плоскої деформації = k̄f·φ).
//  Холодна прокатка (T₀ < T_rec0): емульсія та охолодження валків тримають T ≈ T₀ (спрощення).
import { MATERIALS, COAL, FURNACE_EFF, flowStress, smoothstep, scaleAt } from './materials.js';
import { utsAt } from './drawing.js';

// Мастильно-охолоджувальні рідини для прокатки: μ холодна / гаряча (сталеві валки).
// Діапазони [L, R, Г]: гаряча без мастила 0,3–0,45; холодна з емульсією 0,05–0,1; з прокатним маслом 0,03–0,06.
export const ROLL_LUBES = {
  dry:  { name: { uk: 'Без мастила', en: 'Dry', de: 'Trocken' }, muCold: 0.15, muHot: 0.38 },
  emul: { name: { uk: 'Емульсія', en: 'Emulsion', de: 'Emulsion' }, muCold: 0.08, muHot: 0.30 },
  oil:  { name: { uk: 'Прокатне масло', en: 'Rolling oil', de: 'Walzöl' }, muCold: 0.05, muHot: 0.24 }
};

// Кліті (Walzgerüste). crown — прогин валків, мм на 1 МН (поперечна різнотовщинність).
export const STANDS = {
  duo: { name: { uk: 'Реверсивна кліть дуо', en: 'Two-high reversing stand', de: 'Duo-Reversiergerüst' },
    rolls: [250, 400], Fmax: 2.0e6, Pmax: 350e3, crown: 0.02 },
  quarto: { name: { uk: 'Кліть кварто', en: 'Four-high stand', de: 'Quarto-Gerüst' },
    rolls: [100, 160], Fmax: 3.0e6, Pmax: 450e3, crown: 0.003, research: 'quarto' }
};

const E_ROLL = 210000;                 // МПа, модуль пружності сталевих валків
const C_HITCH = 16 * (1 - 0.3 ** 2) / (Math.PI * E_ROLL); // мм²/Н, Хічкок
const T_ROLL = 60;                     // °C, температура поверхні валків
const HTC_ROLL = 25000;                // Вт/(м²·К), тепловіддача смуга–валок (окалина/мастило як контактний опір) [R]
                                       // Chen–Samarasekera–Hawbolt 1993: 25…35 для вуглецевої сталі; для Al реально
                                       // на порядок більше — модель зосередженої температури цього не відтворює (спрощення)
const SIGMA = 5.67e-8;
// Ступінь чорноти поверхні (окиснена сталь ≈ 0,8; мідь ≈ 0,6; алюміній ≈ 0,2) — довідкові наближення
const EMISS = { cu: 0.6, al: 0.2 };
export const SLAB_L = 600;             // мм, довжина пробного розкату на вході (для часу і охолодження)
export const TRANSFER_TIME = 15;       // с, з печі до кліті
export const REVERSE_TIME = 3;         // с, реверс і перестановка гвинтів між проходами

/** Частка «гарячої» поведінки (рекристалізація) */
export const hotW = (mat, T) => smoothstep(mat.Trec0, mat.Trec1, T);

/** Коефіцієнт тертя за мастилом, температурою, швидкістю (гідродинамічний ефект змащених валків [R]) */
export function frictionAt(lubeKey, mat, T, v) {
  const l = ROLL_LUBES[lubeKey];
  const mu = l.muCold + (l.muHot - l.muCold) * hotW(mat, T);
  return lubeKey === 'dry' ? mu : mu * (1 - 0.2 * smoothstep(0.5, 3, v));
}

/** Граничне обтиснення за умовою захоплення: Δh_max = D·(1 − cos(arctg μ)) */
export const biteMax = (D, mu) => D * (1 - 1 / Math.sqrt(1 + mu * mu));

/** Розподіл обтиснень: 'eps' — рівні відносні, 'dh' — рівні абсолютні Δh (сталий кут захоплення), 'taper' — спадні */
export function schedule(h0, h1, n, sched) {
  const hs = [h0];
  if (sched === 'dh') for (let i = 1; i <= n; i++) hs.push(h0 - (h0 - h1) * i / n);
  else {
    const w = Array.from({ length: n }, (_, i) => sched === 'taper' && n > 1 ? 1.5 - i / (n - 1) : 1);
    const sw = w.reduce((s, x) => s + x, 0), et = Math.log(h0 / h1);
    let e = 0;
    for (let i = 0; i < n; i++) { e += et * w[i] / sw; hs.push(h0 * Math.exp(-e)); }
  }
  hs[n] = h1;
  return hs;
}

/** Температура відпалу: рекристалізація + запас */
export const annealT = (mat) => (mat.Trec0 + mat.Trec1) / 2 + 100;

/**
 * @param p { material, h0, h1, b, maxTemp?, minUts?, T0, passes, sched, stand, D, lube, v (м/с), annealEvery (0 = ні), furnace }
 */
export function simulateRolling(p) {
  const mat = MATERIALS[p.material];
  const st = STANDS[p.stand] || STANDS.duo;
  const D = p.D, R = D / 2, n = p.passes, v = p.v;
  const emis = EMISS[p.material] ?? 0.8, rc = mat.rho * mat.cp * 1e3; // Дж/(м³·К)
  const hs = schedule(p.h0, p.h1, n, p.sched);
  const cold = p.T0 < mat.Trec0;
  const f = mat.forge;
  const Tfin = mat.roll?.Tfinish ?? f.Tmin; // кінець гарячої прокатки (АД31: 300 °C)

  // охолодження випромінюванням за час dt (с), товщина h (мм)
  const radiate = (T, h, dt) => {
    for (let t = 0; t < dt; t += 0.25) {
      const step = Math.min(0.25, dt - t);
      T -= 2 * emis * SIGMA * ((T + 273) ** 4 - 293 ** 4) / (rc * h * 1e-3) * step;
    }
    return T;
  };
  let T = p.T0;
  if (!cold) T = radiate(T, p.h0, TRANSFER_TIME);
  const Tstart = T;

  const passes = [];
  let epsAcc = 0, b = p.b, L = SLAB_L, anneals = 0, fail = null, edgeAt = null, blue = false, coldFinish = null, minGaugeAt = null;
  let Wvol = 0; // робота на одиницю об'єму, МДж/м³ (= МПа)
  for (let i = 0; i < n; i++) {
    const hin = hs[i], hout = hs[i + 1], dh = hin - hout, hm = (hin + hout) / 2;
    const mu = frictionAt(p.lube, mat, T, v);
    const alpha = Math.acos(Math.max(-1, 1 - dh / D));
    const bite = Math.tan(alpha) / mu;                     // ≤ 1 — захоплення є
    const phi = 1.155 * Math.log(hin / hout);
    const rate = 2 * v * 1000 * Math.sqrt(dh / R) / (hin + hout);
    // середнє kf за прохід (правило Сімпсона по деформації)
    const kf = (flowStress(mat, T, epsAcc, rate) + 4 * flowStress(mat, T, epsAcc + phi / 2, rate) + flowStress(mat, T, epsAcc + phi, rate)) / 6;
    let Rf = R, F = 0, l = 0, Qp = 1;
    for (let k = 0; k < 10; k++) {                         // ітерація Хічкока
      l = Math.sqrt(Rf * dh);
      const Q = Math.min(12, mu * l / hm);
      Qp = Q > 1e-6 ? (Math.exp(Q) - 1) / Q : 1;
      const wh = hotW(mat, T), qFA = Math.max(1, Math.PI / 4 + 0.25 * l / hm); // Форд–Александер (налипання)
      Qp = (1 - wh) * Qp + wh * Math.min(Qp, qFA);
      F = 1.155 * kf * b * l * Qp;                         // Н (МПа·мм²)
      Rf = Math.min(20 * R, R * (1 + C_HITCH * F / (b * dh)));
    }
    const lam = cold ? 0.45 : 0.5;
    const P = 2 * F * lam * l * 1e-3 * v / (R * 1e-3) / 0.85; // Вт, з ККД приводу 0,85
    const kfExit = 1.155 * flowStress(mat, T, epsAcc + phi, rate);
    const hMin = 3.58 * D * mu * kfExit / E_ROLL;          // Стоун
    const spread = 0.35 * (dh / hin) * l;
    const pass = { i: i + 1, hin, hout, dh, alpha, alphaDeg: alpha * 180 / Math.PI, mu, bite, F, P, l, Rf, Qp, kf, T, rate, b, hMin, phi, epsAcc: epsAcc + phi, annealed: false };
    passes.push(pass);
    if (bite > 1) { fail = { key: 'rlNoBite', pass: i + 1 }; break; }
    if (F > st.Fmax) { fail = { key: 'rlOverload', pass: i + 1 }; break; }
    if (P > st.Pmax) { fail = { key: 'rlStall', pass: i + 1 }; break; }
    // мінімальна товщина (Стоун) — межа стану: валки лише пружно сплющуються, прохід неможливий
    if (hout < hMin) { minGaugeAt = { pass: i + 1, hMin }; fail = { key: 'rlMinGauge', pass: i + 1 }; break; }

    // теплообмін у проході
    const Lout = L * hin / hout * b / (b + spread);
    if (!cold) {
      const tc = l * 1e-3 / v;
      T -= 2 * HTC_ROLL * (T - T_ROLL) * tc / (rc * hm * 1e-3);
      T += 0.9 * kf * phi * Qp * 1e6 / rc;                  // φ — еквівалентна, тож робота = k̄f·φ·Q_p
    }
    Wvol += kf * phi * Qp;
    // крайові тріщини: накопичена деформація проти пластичності (гаряча пластичність вища, як в осадці)
    const Tpass = T, epsNow = epsAcc + phi;
    if (mat.blueBrittle && Tstart > 200 && Tstart < 400) blue = true; // синьоламкість — за температурою нагріву
    const hd = smoothstep(f.Tmin - 250, f.Tmin, Tpass);
    // межа крайових тріщин холодної прокатки — своя для матеріалу (mat.edgeRoll, materials.js)
    const lim = (mat.edgeRoll * (1 - hd) + Math.max(4.0, mat.edgeRoll) * hd) * (blue ? 0.6 : 1);
    if (epsNow > lim && !edgeAt) edgeAt = { pass: i + 1, eps: epsNow, lim };
    // наклеп і рекристалізація між проходами
    epsAcc = epsNow * (1 - (cold ? 0 : hotW(mat, Tpass)));
    pass.epsAcc = epsAcc;
    if (!cold && Tpass < Tfin && !coldFinish) coldFinish = { pass: i + 1, T: Tpass };
    b += spread; L = Lout;
    pass.Tout = T;
    const last = i === n - 1;
    if (!last && p.annealEvery > 0 && (i + 1) % p.annealEvery === 0) {
      epsAcc = 0; anneals++; pass.annealed = true;
      if (!cold) T = Math.max(T, annealT(mat));            // після відпалу — з печі
    }
    if (!last && !cold) T = radiate(T, hout, REVERSE_TIME + L / (v * 1000));
  }

  // ---- властивості і дефекти ----
  // σв після наклепу: дані волочіння за еквівалентною деформацією; 65Г — свій закон для відпаленої смуги (mat.strip)
  const uts = utsAt(mat.strip ? { ...mat, wire: { ...mat.wire, law: undefined, ...mat.strip } } : mat, Math.max(0, epsAcc));
  const Fpeak = Math.max(0, ...passes.map(x => x.F)), Ppeak = Math.max(0, ...passes.map(x => x.P));
  const last = passes[passes.length - 1];
  const crownMm = last ? st.crown * last.F / 1e6 : 0, crownPct = 100 * crownMm / p.h1;
  const defects = [];
  let quality = 100;
  const add = (key, penalty, scrap = false, vars = {}) => { defects.push({ key, penalty, scrap, vars }); quality -= penalty; };
  if (p.T0 >= f.Tmelt) add('rlMelt', 100, true);
  else if (p.T0 >= f.Tburn) add('rlBurnt', 100, true);
  else if (p.T0 > f.Toverheat) add('rlOverheat', 35);
  else if (p.T0 > f.Tmax) add('rlAboveMax', 10, false, { Tmax: f.Tmax });
  if (fail) {
    const x = passes[fail.pass - 1];
    if (fail.key === 'rlNoBite') add('rlNoBite', 100, true, { pass: fail.pass, a: x.alphaDeg.toFixed(1), b: (Math.atan(x.mu) * 180 / Math.PI).toFixed(1), dh: x.dh.toFixed(2), max: biteMax(D, x.mu).toFixed(2) });
    else if (fail.key === 'rlOverload') add('rlOverload', 100, true, { pass: fail.pass, F: (x.F / 1e6).toFixed(2), Fmax: (st.Fmax / 1e6).toFixed(1) });
    else if (fail.key === 'rlMinGauge') add('rlMinGauge', 100, true, { pass: fail.pass, h: x.hMin.toFixed(3) });
    else add('rlStall', 100, true, { pass: fail.pass, P: Math.round(x.P / 1000), Pmax: Math.round(st.Pmax / 1000) });
  }
  if (edgeAt) add('rlEdge', 100, true, { pass: edgeAt.pass, eps: edgeAt.eps.toFixed(2), lim: edgeAt.lim.toFixed(2) });
  if (p.maxTemp != null && p.T0 > p.maxTemp) add('rlSurface', 100, true, { max: p.maxTemp });
  if (coldFinish) add('rlColdFinish', 12, false, { T: Math.round(coldFinish.T), Tmin: Tfin, pass: coldFinish.pass });
  if (p.lube === 'dry' && (p.material === 'cu' || p.material === 'al') && Tstart < mat.Trec1) add('rlStick', 25);
  const scaleLoss = scaleAt(mat, p.T0); // угар — параболічне окиснення (materials.js)
  if (scaleLoss > 0.02) add('rlScale', Math.round(scaleLoss * 200), false, { pct: (scaleLoss * 100).toFixed(1) });
  if (!fail && crownPct > 1.5) add('rlCrown', Math.min(40, Math.round((crownPct - 1.5) * 8)), false, { c: (crownMm * 1000).toFixed(0), pct: crownPct.toFixed(1) });
  if (p.minUts && uts < p.minUts) add('rlLowUts', 100, true, { uts: Math.round(uts), min: p.minUts });
  const scrap = defects.some(d => d.scrap);
  quality = scrap ? 0 : Math.max(0, Math.round(quality));

  // ---- економіка на 1 кг ----
  const eff = FURNACE_EFF[p.furnace || 'base'];
  const heatCoalPerKg = p.T0 <= 60 ? 0 : (1 + scaleLoss) * mat.cp * (p.T0 - 20) / (eff * COAL.heatValue);
  const annealCoalPerKg = anneals * mat.cp * (annealT(mat) - 20) / (eff * COAL.heatValue) * 0.5; // піч на партію рулонів
  // робота деформації на 1 кг: Wvol·10⁶ Дж/м³ / ρ → Дж/кг; ÷3,6·10⁶ → кВт·год/кг; тариф 4 ₴, ККД 0,7
  const energyPerKg = Wvol * 1e6 / mat.rho / 3.6e6 * 4 / 0.7;
  const rollWear = (p.lube === 'dry' ? 1.5 : p.lube === 'emul' ? 1 : 0.8) * (cold ? 1 : 1.5) * passes.length * 0.06;
  const cropLoss = 0.03; // обрізь кінців розкату

  return {
    passes, hs, n, D, stand: p.stand, Fmax: st.Fmax, Pmax: st.Pmax, Fpeak, Ppeak, Tstart, Tend: T, cold,
    epsAcc, uts, anneals, bFinal: b, crownMm, crownPct, fail, edgeAt, minGaugeAt, coldFinish,
    defects, quality, scrap, scaleLoss, cropLoss, heatCoalPerKg, annealCoalPerKg, energyPerKg, rollWear,
    ok: !scrap
  };
}
