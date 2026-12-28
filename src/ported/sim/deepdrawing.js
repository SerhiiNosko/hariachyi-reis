// Глибоке витягування циліндричного стакана з плоскої заготовки (Tiefziehen / deep drawing).
// Джерела:
//   [S]  Siebel E., Beisswänger H. Tiefziehen. München: Hanser, 1955 — зусилля і тиск притискача;
//   [L]  Lange K. (Hrsg.) Umformtechnik, Bd. 3: Blechbearbeitung. Springer, 1990, Kap. 4 — граничне β, витяжка з повтором;
//   [DB] Doege E., Behrens B.-A. Handbuch Umformtechnik. Springer, 2010, Kap. 11;
//   [R]  Романовский В. П. Справочник по холодной штамповке. Л.: Машиностроение, 1979, гл. IV — m₁, m₂…, припуски, зазори;
//   [H]  Hill R. (1948), Whiteley R. L. (1960) — вплив нормальної анізотропії r на граничне β.
// Модель (навчальна, детермінована):
//   D = √(d_m² + 4·d_m·(h + Δh))                                  — сталість площі (тонкостінний стакан, t = const) [R]
//   σ_z = e^{μ·φ}·[1,1·f_r·k̄f·ln(D_a/d_m) + 2·μ·F_пр/(π·D_a·t)] + j·kf·t/(2·r_м)   — Зібель [S], [L]
//       φ = π/2 для першої витяжки, π для повторної (два перегини, j = 2)
//   F = π·d_m·t·σ_z;  відрив дна, якщо F ≥ F_max = π·d_m·t·Rm·k_r                   [S] + поправка на r [H]
//   p_пр = c·[(β−1)³ + d/(200·t)]·Rm,  c = 0,002…0,003                                [S], [L]
// Граничне β не задається таблицею, а випливає з критерію відриву (бісекцією) — тому графік і вердикт узгоджені.
// Спрощення: товщина стінки стала; радіус пуансона не враховано; деформація кільця — тангенціальна |ε_θ|;
// у повторних витяжках зона дна (де рветься) майже не зміцнена, тому межа — Rm вихідного листа [L].
import { MATERIALS, LUBRICANTS, COAL, FURNACE_EFF } from './materials.js';

// Лист для витягування: Rm, МПа; r — коефіцієнт нормальної анізотропії (навчальні типові значення,
// відпалений лист: EN 10130, EN 485-2, EN 1652). DC04 береться з materials.js (sheet).
export const SHEET = {
  st3:  { r: 1.0,  uts: 400 },
  st45: { r: 0.8,  uts: 630 },  // узгоджено з K = 950, n = 0,14: Rm ≈ K·(n/e)ⁿ ≈ 627 (відпалена 45: 550…650)
  s65g: { r: 0.8,  uts: 680 },
  cu:   { r: 0.9,  uts: 220 },
  al:   { r: 0.65, uts: 130 }
};
export const sheetOf = (id) => MATERIALS[id].sheet || SHEET[id];

export const DD = {
  cBH: 0.0025,                 // коефіцієнт Зібеля для тиску притискача, 0,002…0,0025 (Siebel, Stahl u. Eisen 74 (1954) 155) [S]
  rdSmall: 4, rdWrinkle: 12, rdScrap: 15, // r_м у товщинах: < 4t — задири й відрив, > 12t — гофри під радіусом [R], [L]
  qWrinkle: 0.9, qScrap: 0.5,  // p/p_пр: нижче 0,9 — гофри на фланці, нижче 0,5 — гофри затягуються в стінку (брак)
  redrawThin: 0.85,            // t_min/t у зоні колишнього радіуса пуансона при повторній витяжці [L]
  nearLimit: 0.88,             // F/F_max: вище — помітне потоншення біля радіуса пуансона
  nest: 0.78,                  // використання смуги при вирубуванні круглих заготовок (≈ 0,75…0,8) [R]
  annealT: 680,                // °C, проміжний рекристалізаційний відпал сталі/міді
  N: 60                        // точок на одну витяжку
};
export const MAX_DRAWS = 4;

// еквівалентна деформація у фланці (чистий зсув, ε_r = −ε_θ, t = const): ε_e = (2/√3)·|ε_θ|
// (на краю фланця σ_r = 0, лист потовщується і ε_e → |ε_θ|; 2/√3 — верхня оцінка, узгоджена з множником 1,1 Зібеля)
const EQ = 2 / Math.sqrt(3);
const kf = (mat, e) => mat.K * (mat.eps0 + EQ * Math.max(0, e)) ** mat.n;
// Hill'48, нормальна анізотропія: опір деформації фланця (σr = −σθ) і міцність стінки (плоска деформація),
// обидва — відносно ізотропного листа (r = 1), щоб при r = 1 отримати класичні Зібель і F = π·d·t·Rm.
const ISO = 2 / Math.sqrt(3);
export const fR = r => 2 / Math.sqrt(2 + 2 * r / (1 + r)) / ISO;
export const kR = r => (1 + r) / Math.sqrt(1 + 2 * r) / ISO;

/** Припуск на обрізку нерівного краю Δh, мм (апроксимація таблиці [R] для стаканів без фланця) */
export const trimAllowance = (h, d) => Math.round((0.8 + 0.02 * h) * (1 + 0.3 * Math.min(4, h / d)) * 2) / 2;
/** Діаметр заготовки з умови сталості площі серединної поверхні, мм */
export const blankDiameter = (d, h, t) => { const dm = d + t; return Math.sqrt(dm * dm + 4 * dm * (h + trimAllowance(h, d))); };
/** Висота стакана, яку дає заготовка D (без обрізки) */
export const cupHeight = (D, d, t) => { const dm = d + t; return (D * D - dm * dm) / (4 * dm); };
/** Необхідний тиск притискача за Зібелем, МПа */
export const pRequired = (beta, d, t, Rm) => DD.cBH * ((beta - 1) ** 3 + d / (200 * t)) * Rm;

/** Середні діаметри d_m по витяжках: перша — m₁·D, решта — рівні m_r до кінцевого d_m */
export function drawPlan(D, d, t, n, m1) {
  const dm = d + t;
  if (n <= 1) return [dm];
  const d1 = Math.min(D * 0.98, Math.max(dm, m1 * D));
  const mr = (dm / d1) ** (1 / (n - 1));
  const out = [d1];
  for (let i = 1; i < n; i++) out.push(out[i - 1] * mr);
  out[n - 1] = dm;
  return out;
}

/**
 * Одна витяжка: від dPrev (D для першої) до dNow. Повертає криву {sd, F, Da, rho} і пікове зусилля.
 * c — контекст: mat, sh, mu, rd (мм), t, D, q (p/p_пр), annealD (діаметр, при якому кільця востаннє відпалені; D — без відпалу)
 */
export function drawStage(c, dPrev, dNow, first) {
  const { mat, sh, mu, rd, t, D } = c;
  const R = D / 2, rm = dNow / 2, rp = dPrev / 2;
  const beta = dPrev / dNow;
  const pReq = pRequired(beta, dNow - t, t, sh.uts);
  const p = c.q * pReq;
  // площа під притискачем: від зовнішнього краю до початку радіуса матриці
  const dHold = dNow + t + 2 * rd;
  const FBH = p * Math.PI / 4 * Math.max(0, dPrev * dPrev - dHold * dHold);
  const fric = Math.exp(mu * (first ? Math.PI / 2 : Math.PI)), bends = first ? 1 : 2;
  const fr = fR(sh.r);
  // накопичена деформація кільця ρ0 до початку цієї витяжки (від останнього відпалу)
  const ra = c.annealD / 2;
  const eBefore = rho => Math.max(0, Math.log(Math.min(rho, ra) / Math.min(rho, rp)));
  const curve = [];
  let Fpeak = 0, W = 0, sPrev = 0;
  const sEnd = (R * R - rm * rm) / (2 * rm);
  for (let k = 0; k <= DD.N; k++) {
    const rho = rm + (R - rm) * k / DD.N;          // кільце заготовки, що зараз входить у матрицю
    const sd = (rho * rho - rm * rm) / (2 * rm);    // хід = висота нової стінки
    let ratio, eIn, eOut, Da;
    if (first) {
      Da = 2 * Math.sqrt(Math.max(rm * rm, R * R - rho * rho + rm * rm)); // зовнішній діаметр фланця
      ratio = Math.log(Da / dNow);
      const eInner = Math.log(rho / rm), eOuter = Math.log(D / Da);
      eIn = eOuter; eOut = eInner;
    } else {
      Da = dPrev;
      ratio = Math.log(dPrev / dNow);
      eIn = eBefore(rho);
      eOut = eIn + Math.log(Math.min(rho, rp) / rm);
    }
    const kfm = (kf(mat, eIn) + kf(mat, eOut)) / 2;
    const bh = Da > dHold ? 2 * mu * FBH / (Math.PI * Da * t) : 0;
    let sz = fric * (1.1 * fr * kfm * ratio + bh) + bends * kf(mat, eOut) * t / (2 * rd);
    // наростання зусилля на початку ходу (згин на радіусах), поки не встановиться течія
    const kRamp = Math.min(1, sd / (rd + 3 * t));
    sz *= 1 - (1 - kRamp) ** 3;
    const F = Math.PI * dNow * t * sz;            // Н
    W += F * (sd - sPrev) * 1e-3; sPrev = sd;     // Дж
    Fpeak = Math.max(Fpeak, F);
    curve.push({ sd, F, Da, rho });
  }
  // у повторній витяжці дно рветься по зоні, яку потоншив радіус пуансона попередньої витяжки (t_min ≈ 0,85·t) [L]
  const Ftear = Math.PI * dNow * t * sh.uts * kR(sh.r) * (first ? 1 : DD.redrawThin);
  return { curve, Fpeak, Ftear, W, beta, pReq, p, FBH, sEnd, dPrev, dNow };
}

/** Граничний коефіцієнт витягування для витяжки (бісекція за критерієм відриву) */
export function limitRatio(c, dPrev, first) {
  let lo = 1.0001, hi = 4;
  const tears = b => { const s = drawStage(c, dPrev, dPrev / b, first); return s.Fpeak >= s.Ftear; };
  if (!tears(hi)) return hi;
  for (let k = 0; k < 24; k++) { const m = (lo + hi) / 2; tears(m) ? (hi = m) : (lo = m); }
  return lo;
}

function context(p) {
  const mat = MATERIALS[p.material], sh = sheetOf(p.material);
  const mu = (LUBRICANTS[p.lube] || LUBRICANTS.oil).muCold;
  const rd = p.rdT * p.t;
  const d1 = drawPlan(p.D, p.d, p.t, p.draws, p.m1)[0];
  // q = p/p_пр першої витяжки; притискачі повторних витяжок налаштовані з тим самим запасом q
  const q = p.pBH / pRequired(p.D / d1, d1 - p.t, p.t, sh.uts);
  return { mat, sh, mu, rd, t: p.t, D: p.D, q, annealD: p.D };
}

/** Короткий план для панелі керування: β по витяжках, β_max, p_пр (без повної симуляції) */
export function preview(p) {
  const c = context(p);
  const ds = drawPlan(p.D, p.d, p.t, p.draws, p.m1);
  const rows = [];
  let prev = p.D;
  ds.forEach((dn, i) => {
    const first = i === 0;
    rows.push({ i: i + 1, d: dn, beta: prev / dn, m: dn / prev, betaMax: limitRatio(c, prev, first) });
    if (p.anneal) c.annealD = dn; // відпал після кожної витяжки (крім останньої — вона вже не впливає)
    prev = dn;
  });
  const sh = sheetOf(p.material);
  return { rows, pReq: pRequired(p.D / ds[0], ds[0] - p.t, p.t, sh.uts), Dreq: blankDiameter(p.d, p.h, p.t), dh: trimAllowance(p.h, p.d), hAch: cupHeight(p.D, p.d, p.t) };
}

/**
 * @param p { material, d, h, t (мм), D (діаметр заготовки), draws 1…4, m1 (d₁/D для draws > 1), rdT (r_м/t),
 *            pBH (МПа, перша витяжка), lube, v (мм/с), anneal (bool — відпал між витяжками), furnace }
 */
export function simulateDeepDrawing(p) {
  const c = context(p);
  const { mat, sh } = c;
  const ds = drawPlan(p.D, p.d, p.t, p.draws, p.m1);
  const stages = [], curve = [];
  let prev = p.D, sOff = 0, tear = null, W = 0, Fpeak = 0, anneals = 0;
  for (let i = 0; i < ds.length; i++) {
    const st = drawStage(c, prev, ds[i], i === 0);
    st.i = i + 1; st.sOff = sOff;
    for (let k = 0; k < st.curve.length; k++) {
      const pt = st.curve[k];
      curve.push({ ...pt, s: sOff + pt.sd, draw: i + 1, Ftear: st.Ftear, dPrev: prev, dNow: ds[i] });
      Fpeak = Math.max(Fpeak, pt.F);
      if (pt.F >= st.Ftear) { tear = { draw: i + 1, s: sOff + pt.sd, sd: pt.sd, F: pt.F }; break; }
    }
    stages.push(st); W += st.W;
    if (tear) break;
    sOff += st.sEnd;
    if (p.anneal && i < ds.length - 1) { c.annealD = ds[i]; anneals++; }
    prev = ds[i];
  }

  const Dreq = blankDiameter(p.d, p.h, p.t), dh = trimAllowance(p.h, p.d), hAch = cupHeight(p.D, p.d, p.t);
  const s1 = stages[0];
  const q = c.q;
  const rimEps = Math.log(Math.min(p.D, c.annealD) / ds[ds.length - 1]); // ε_θ краю стакана від останнього відпалу
  const loadMax = Math.max(...stages.map(s => s.Fpeak / s.Ftear));

  const defects = [];
  let quality = 100;
  const add = (key, penalty, scrap = false, vars = {}) => { defects.push({ key, penalty, scrap, vars }); quality -= penalty; };
  if (tear) add('tear', 100, true, { n: tear.draw, beta: stages[tear.draw - 1].beta.toFixed(2), F: (tear.F / 1e3).toFixed(1) });
  if (q < DD.qScrap) add('wrinkleScrap', 100, true, { p: p.pBH.toFixed(1), req: s1.pReq.toFixed(2) });
  else if (q < DD.qWrinkle) add('wrinkle', Math.round(15 + 35 * (DD.qWrinkle - q) / (DD.qWrinkle - DD.qScrap)), false, { p: p.pBH.toFixed(1), req: s1.pReq.toFixed(2) });
  if (p.rdT >= DD.rdScrap) add('wallWrinkleScrap', 100, true, { r: p.rdT });
  else if (p.rdT > DD.rdWrinkle) add('wallWrinkle', 12 * (p.rdT - DD.rdWrinkle), false, { r: p.rdT });
  if (p.rdT < DD.rdSmall) add('smallRadius', 15, false, { r: p.rdT });
  if (!tear && loadMax > DD.nearLimit) add('thinning', Math.round(10 + 60 * (loadMax - DD.nearLimit)), false, { pct: Math.round(loadMax * 100) });
  if (hAch < p.h - 0.05) add('short', 100, true, { h: hAch.toFixed(1), req: p.h });
  else if (hAch < p.h + 0.5 * dh) add('noTrim', 15, false, { dh });
  if (rimEps > mat.epsCritCold) add('rimCracks', 100, true, { e: rimEps.toFixed(2), lim: mat.epsCritCold });
  if (p.lube === 'dry') add('galling', p.v > 120 ? 25 : 12);
  const scrap = defects.some(x => x.scrap);
  quality = scrap ? 0 : Math.max(0, Math.round(quality));

  // Економіка однієї деталі
  const massKg = Math.PI * p.D ** 2 / 4 * p.t * 1e-9 * mat.rho;
  const metalCost = massKg / DD.nest * mat.pricePerKg;      // з урахуванням відходу смуги
  const energyCost = W / 3.6e6 * 4 / 0.5;                  // кВт·год × тариф 4 ₴ / ККД 0,5
  const n = ds.length;
  const toolWear = n * (p.lube === 'dry' ? 0.6 : 0.25) * (p.rdT < DD.rdSmall ? 1.6 : 1);
  const handling = n * (0.6 + 40 / p.v);                   // обслуговування й час преса: повільний хід дорожчий
  const eff = FURNACE_EFF[p.furnace || 'base'];
  const coalKg = anneals * massKg * mat.cp * (DD.annealT - 20) / (eff * COAL.heatValue) * 0.5; // садка в піч
  const scrapRate = Math.min(0.9, 0.01 + (100 - quality) / 400 + (loadMax > DD.nearLimit ? (loadMax - DD.nearLimit) * 0.5 : 0));

  return {
    D: p.D, Dreq, dh, hAch, ds, stages, curve, tear, Fpeak, W, q, pReq: s1.pReq, rimEps, loadMax, anneals,
    betas: stages.map(s => s.beta), sTotal: stages.reduce((a, s) => a + s.sEnd, 0),
    defects, quality, scrap, massKg, metalCost, energyCost, toolWear, handling, coalKg, scrapRate,
    ok: !scrap
  };
}
