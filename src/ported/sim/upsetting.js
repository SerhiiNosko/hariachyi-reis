// Осадка циліндричної заготовки (Stauchen / upsetting).
// Зусилля за Зібелем: F = σs · A · (1 + μ·d / (3h)),  d = d0·√(h0/h)  (сталість об'єму)
// Теплообмін, угар, теплоємність — docs/review/DECISIONS-B.md (Ф1–Ф5); функції в materials.js.
import { MATERIALS, LUBRICANTS, PRESSES, COAL, FURNACE_EFF, flowStress, airRate, contactRate, cpAt, scaleAt } from './materials.js';

export const TRANSFER_TIME = 6; // с — перенесення з печі на прес

/**
 * @param p { material, d0, partD, partH, T0, lube, press, v, furnace }
 * @returns результат пробної поковки
 */
export function simulateUpsetting(p) {
  const mat = MATERIALS[p.material];
  const press = PRESSES[p.press];
  const V = Math.PI * p.partD ** 2 / 4 * p.partH;          // мм³ (за кресленням поковки)
  const d0 = p.d0;
  const h0 = V / (Math.PI * d0 ** 2 / 4);
  const ratio = h0 / d0;
  const massKg = V * 1e-9 * mat.rho;
  const hTarget = p.partH;
  const lube = LUBRICANTS[p.lube];

  const defects = [];
  let T = p.T0;
  // Перенесення з печі: випромінювання + конвекція з усієї поверхні
  if (p.T0 > 100) for (let t = 0; t < TRANSFER_TIME; t += 0.1) T -= airRate(T, d0, h0, mat) * 0.1;
  const Tstart = T;

  const N = 160;
  const curve = [];            // {s, F, T, eps, d}
  let W = 0, crackAt = null, h = h0, stalled = false, Fpeak = 0, time = 0;
  let tc = 0, blows = 1, Wblow = 0, Tlow = T; // tc — час контакту з бойками в поточному ударі
  for (let i = 1; i <= N; i++) {
    const hn = h0 - (h0 - hTarget) * i / N;
    const dh = h - hn;
    const dt = dh / p.v;
    time += dt; tc += dt;
    const hm = (h + hn) / 2;
    const eps = Math.log(h0 / hm);
    const epsRate = p.v / hm;
    // теплообмін (торці — бойки, ∝ 1/√t; бокова — повітря) + деформаційний розігрів (≈ 90% роботи в тепло)
    T -= contactRate(T, d0 * Math.sqrt(h0 / hm), hm, mat, tc) * dt;
    const sig = flowStress(mat, T, eps, epsRate);
    T += 0.9 * sig * (dh / hm) / (mat.rho * cpAt(mat, T) * 1e-3); // ΔT = 0.9·σ·dε/(ρ·c(T))
    Tlow = Math.min(Tlow, T);
    const wHot = T > mat.Trec1 ? 1 : T < mat.Trec0 ? 0 : (T - mat.Trec0) / (mat.Trec1 - mat.Trec0);
    const mu = lube.muCold * (1 - wHot) + lube.muHot * wHot;
    const d = d0 * Math.sqrt(h0 / hn);
    const F = sig * Math.PI * d * d / 4 * (1 + mu * d / (3 * hn)); // Н (МПа·мм²)
    if (F > press.Fmax) { stalled = true; curve.push({ s: h0 - hn, F: press.Fmax, T, eps, d, h: hn }); break; }
    const dW = F * dh * 1e-3; // Дж
    // Гвинтовий прес — енергетичний: якщо енергії маховика E не вистачає, потрібен ще удар.
    // Між ударами (60/spm с) заготовка остигає на повітрі, контакт із бойками починається знову.
    if (press.E && Wblow + dW > press.E) {
      blows++; Wblow = 0; tc = 0;
      const pause = 60 / press.spm;
      for (let t = 0; t < pause; t += 0.1) T -= airRate(T, d, hn, mat) * 0.1;
      time += pause;
      Tlow = Math.min(Tlow, T);
    }
    Wblow += dW;
    W += dW;
    Fpeak = Math.max(Fpeak, F);
    h = hn;
    curve.push({ s: h0 - hn, F, T, eps, d, h: hn, mu });

    // Критерій тріщин на бочці (спрощений, навчальний)
    if (crackAt == null) {
      const f = mat.forge;
      const hotDuct = smooth(f.Tmin - 250, f.Tmin, T);
      let epsCrit = mat.epsCritCold * (1 - hotDuct) + 3.0 * hotDuct;
      epsCrit *= Math.max(0.6, 1.25 - 1.2 * mu);
      // синьоламкість — за температурою заготовки на початку деформації (динамічне деформаційне старіння
      // за повільної деформації); швидкий адіабатичний розігрів удару її не викликає
      if (mat.blueBrittle && Tstart > 200 && Tstart < 400) epsCrit *= 0.6;
      if (eps > epsCrit) crackAt = { h: hn, eps, T };
    }
  }

  const f = mat.forge;
  const hFinal = h;
  const dFinal = d0 * Math.sqrt(h0 / hFinal);
  const epsTotal = Math.log(h0 / hFinal);
  let quality = 100;
  const add = (key, penalty, scrap = false, vars = {}) => { defects.push({ key, penalty, scrap, vars }); quality -= penalty; };

  if (p.T0 >= f.Tmelt) add('melt', 100, true);
  else if (p.T0 >= f.Tburn) add('burnt', 100, true);
  else if (p.T0 > f.Toverheat) add('overheat', 35, false);
  else if (p.T0 > f.Tmax) add('aboveMax', 10, false, { Tmax: f.Tmax });
  if (ratio > 2.5) add('buckling', 60, true, { ratio: ratio.toFixed(2) });
  if (stalled) add('stalled', 100, true, { h: hFinal.toFixed(1), F: (press.Fmax / 1e6).toFixed(1) });
  else if (press.E && blows > press.maxBlows) add('noEnergy', 100, true, { n: blows, E: press.E / 1000, max: press.maxBlows });
  else if (press.E && blows > 1) add('blows', 2 * (blows - 1), false, { n: blows, E: press.E / 1000 });
  if (crackAt) add('cracks', 70, true, { eps: crackAt.eps.toFixed(2), T: Math.round(crackAt.T) });
  // кінець кування нижче Tmin — за найнижчою температурою під час ходу
  if (!crackAt && Tstart > 100 && Tlow < f.Tmin && Tlow > mat.Trec0) add('belowMin', 10, false, { Tmin: f.Tmin });
  if (p.maxTemp != null && p.T0 > p.maxTemp) add('scaleReq', 50, false, { max: p.maxTemp });
  // окалина (угар) — параболічне окиснення, своє для кожного матеріалу
  const scaleLoss = scaleAt(mat, p.T0);
  if (scaleLoss > 0.02) add('scale', Math.round(scaleLoss * 200), false, { pct: (scaleLoss * 100).toFixed(1) });
  const barrel = curve.length ? (curve[curve.length - 1].mu ?? 0) * dFinal / hFinal * 0.12 : 0;
  quality = Math.max(0, Math.round(quality));

  // Економіка однієї поковки
  const eff = FURNACE_EFF[p.furnace || 'base'];
  const coalKg = p.T0 > 60 ? massKg * (1 + scaleLoss) * mat.cp * (p.T0 - 20) / (eff * COAL.heatValue) : 0;
  const metalCost = massKg * (1 + scaleLoss) * mat.pricePerKg;
  const energyCost = W / 3.6e6 * 4 / 0.5; // кВт·год × тариф / ККД приводу
  const scrap = defects.some(d => d.scrap);

  return {
    hTarget, h0, d0, ratio, massKg, hFinal, dFinal, epsTotal, Tstart, Tend: T, Tlow, Fpeak, W, time, blows,
    curve, crackAt, stalled, defects, quality: scrap ? 0 : quality, scrap,
    barrel, coalKg, metalCost, energyCost, scaleLoss, pressFmax: press.Fmax,
    ok: !scrap && Math.abs(hFinal - hTarget) < 0.5
  };
}

function smooth(a, b, x) {
  const t = Math.min(1, Math.max(0, (x - a) / (b - a)));
  return t * t * (3 - 2 * t);
}
