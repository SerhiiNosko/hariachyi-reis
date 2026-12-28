// Волочіння дроту (Drahtziehen / wire drawing).
// Напруження волочіння за Зібелем (ідеальна робота + тертя + надлишкова деформація):
//   σd = σ̄s · [ ε·(1 + μ/α) + 2α/3 ],   α — півкут волоки в радіанах
// Оптимальний кут: α_opt = √(1,5·μ·ε)
// Обрив, якщо σd наближається до σs дроту на виході з волоки.
import { MATERIALS, LUBRICANTS, COAL, FURNACE_EFF } from './materials.js';

const meanFlow = (mat, e1, e2) => {
  // середнє σs на ділянці [e1, e2] для σ = K·(ε0+ε)^n
  const a = mat.eps0 + e1, b = mat.eps0 + e2, n1 = mat.n + 1;
  return mat.K * (b ** n1 - a ** n1) / (n1 * (b - a));
};
const flowAt = (mat, e) => mat.K * (mat.eps0 + e) ** mat.n;
// Тимчасовий опір дроту після накопиченої деформації ε
export const utsAt = (mat, e) => mat.wire.law === 'linear'
  ? mat.wire.uts0 + mat.wire.k * e
  : mat.wire.uts0 * (1 + mat.wire.a * Math.sqrt(e));
// Голломон, екстрапольований до ε = 3…4, перевищує σв дроту — обмежуємо σs значенням σв
const flowCapped = (mat, e) => Math.min(flowAt(mat, e), utsAt(mat, e));

/**
 * @param p { material, dIn, dOut, passes, alphaDeg, lube, annealEvery (0 = ніколи), finalAnneal, speed (м/с), furnace, minUts, minElong }
 */
// Поріг стійкості: σd/σs ≤ 0,70 (коефіцієнт запасу γ = σs/σd ≥ 1,4)
export const UNSTABLE = 0.70;

export function simulateDrawing(p) {
  const mat = MATERIALS[p.material];
  const lube = LUBRICANTS[p.lube];
  const mu = lube.muCold;
  const a = p.alphaDeg * Math.PI / 180;
  const n = p.passes;
  const areaRatio = (p.dOut / p.dIn) ** 2;            // A_k / A_0
  const rPass = 1 - areaRatio ** (1 / n);              // обтиснення за прохід
  const epsPass = -Math.log(1 - rPass);

  const passes = [];
  let epsAcc = 0, d = p.dIn, anneals = 0, broken = null, maxRatio = 0, centralBurst = false, brittle = false;
  for (let i = 0; i < n; i++) {
    const d1 = d * Math.sqrt(1 - rPass);
    const sMean = Math.min(meanFlow(mat, epsAcc, epsAcc + epsPass), utsAt(mat, epsAcc + epsPass / 2));
    const sExit = flowCapped(mat, epsAcc + epsPass);
    const sd = sMean * (epsPass * (1 + mu / a) + 2 * a / 3);
    const ratio = sd / sExit;
    // Δ-параметр (геометрія осередку деформації): великі α при малих обтисненнях → центральні розриви
    const delta = (a / rPass) * (1 + Math.sqrt(1 - rPass)) ** 2;
    epsAcc += epsPass;
    if (epsAcc > mat.wire.epsLimit) brittle = true;
    if (delta > 3.2 && epsAcc > 0.5 * mat.wire.epsLimit) centralBurst = true;
    const F = sd * Math.PI * d1 * d1 / 4;
    passes.push({ i: i + 1, d0: d, d1, r: rPass, sd, sExit, ratio, F, delta, epsAcc, annealed: false });
    maxRatio = Math.max(maxRatio, ratio);
    if (ratio >= 0.95 && !broken) broken = i + 1;
    d = d1;
    const last = i === n - 1;
    if ((!last && p.annealEvery > 0 && (i + 1) % p.annealEvery === 0) || (last && p.finalAnneal)) {
      epsAcc = 0; anneals++; passes[passes.length - 1].annealed = true;
    }
  }

  const uts = utsAt(mat, epsAcc);
  // видовження різко падає за перший прохід, далі — плато 1…3 %
  const w = mat.wire;
  const elong = w.deltaMin + (w.delta0 - w.deltaMin) * Math.exp(-epsAcc / 0.2);

  const defects = [];
  let quality = 100, scrapRate = 0;
  const add = (key, penalty, vars = {}, scrap = false) => { defects.push({ key, penalty, vars, scrap }); quality -= penalty; };
  if (broken) add('wireBreak', 100, { pass: broken }, true);
  else if (maxRatio > UNSTABLE) { scrapRate += (maxRatio - UNSTABLE) / 0.2 * 0.6; add('unstable', Math.round(scrapRate * 60), { pct: Math.round(scrapRate * 100) }); }
  if (brittle) add('brittle', 100, { lim: mat.wire.epsLimit }, true);
  if (centralBurst) { scrapRate += 0.3; add('chevron', 25); }
  if (p.lube === 'dry' && p.speed > 3) add('scoring', 20);
  if (p.minUts && uts < p.minUts) add('lowUts', 100, { uts: Math.round(uts), min: p.minUts }, true);
  if (p.minElong && elong < p.minElong) add('lowElong', 100, { el: elong.toFixed(1), min: p.minElong }, true);
  const scrap = defects.some(x => x.scrap);
  quality = scrap ? 0 : Math.max(0, Math.round(quality));

  // Економіка на 1 кг дроту
  const eff = FURNACE_EFF[p.furnace || 'base'];
  const annealCoalPerKg = anneals * mat.cp * (mat.wire.annealT - 20) / (eff * COAL.heatValue) * 0.5; // своя T відпалу/патентування, піч на партію
  // робота волочіння на одиницю об'єму = σd (МПа = 10⁶ Дж/м³) → кВт·год/кг × тариф 4 / ККД 0,6
  const energyPerKg = passes.reduce((s, x) => s + x.sd, 0) * 1e6 / mat.rho / 3.6e6 * 4 / 0.6;
  const dieWear = (p.lube === 'dry' ? 1.2 : p.lube === 'oil' ? 0.5 : 0.25) * n * 0.1;
  const timePerKg = 1 / (p.speed * 0.4); // відносний час (вище швидкість — швидше)

  return { passes, rPass, epsPass, uts, elong, defects, quality, scrap, scrapRate: Math.min(0.9, scrapRate), broken, maxRatio, anneals, annealCoalPerKg, energyPerKg, dieWear, timePerKg, mu };
}
