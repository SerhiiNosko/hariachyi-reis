// Гаряче пресування (видавлювання) прутків і профілів — Strangpressen / hot extrusion.
// Джерела: Перлин И. Л., Райтбарг Л. Х. «Теория прессования металлов» (1975); Lange K. "Umformtechnik", Bd. 2 (1988);
// Bauser M., Sauer G., Siegert K. "Strangpressen" (2001); Saha P. K. "Aluminum Extrusion Technology" (2000);
// Dieter G. E. "Mechanical Metallurgy", гл. 19 (1986); Johnson W., Kudo H. "The Mechanics of Metal Extrusion" (1962).
//
// Модель (навчальна, детермінована):
//  • Пресове відношення (витяжка) R = A_конт / A_виробу,  ідеальна деформація ε = ln R.
//  • Тиск деформації (Джонсон): p_d = kf·(a + b·ln R)·f_форми,  a = 0,8, b = 1,5 — уже містить тертя в матриці
//    і надлишкову (зсувну) роботу. f_форми = 1 + 0,1·(П/П_кола − 1) — «фактор форми» профілю (Saha, гл. 4).
//  • Тертя в контейнері (лише пряме пресування): Δp = 4·τ·L/D,  τ = m·kf/√3 (фактор тертя m). Без мастила гарячі
//    Al і Cu налипають на стінку, і заготовка зсувається по шару власного металу: τ_s ≈ (0,6…0,7)·kf/√3
//    (Bauser, Extrusion 2006, с. 66–76, рис. 3.5, 3.12: ≈ 50 % зусилля на тертя при L = 3,5…4,5·D) → m = 0,7.
//    L — поточна довжина заготовки, тому зусилля
//    спадає по ходу; у зворотному пресуванні заготовка відносно контейнера не рухається → цього члена немає.
//  • kf — з flowStress(mat, T, ε, ε̇) за температурою заготовки в контейнері і середньою швидкістю деформації
//    за Фелтхемом: ε̇ = 6·v·ln R·tg α / D,  α = 45° (мертва зона перед плоскою матрицею, Dieter 19-4).
//  • Температура на виході (Saha, гл. 5; Lange 5.4): T_вих = T_заг + ψ·η·(p_d + χ·p_т0·x)/(ρ·c),
//    η = 0,9 — частка роботи в тепло, ψ = v/(v + v½) — частка тепла, яка не встигає піти в інструмент
//    (повільно — ізотермічно, швидко — адіабатично); v½ ∝ (b/ρc)², b = √(λ·c·ρ) — коефіцієнт теплозасвоєння
//    (Bauser, рівн. 3.29–3.33): Al ≈ Cu ≈ 2 мм/с, гаряча сталь ≈ 0,5 мм/с (тепло з неї йде повільніше), χ = 0,5 — половина тепла тертя йде в метал,
//    x — частка ходу (у прямому пресуванні T_вих зростає під кінець — класична причина тріщин «ялинка»).
//  • Тріщини від швидкості (speed cracking): T_вих > T_солідус − запас. Разом з межею зусилля преса це дає
//    граничну діаграму пресування (Grenzdiagramm / extrusion limit diagram, Saha рис. 5.1).
//  • Прес-залишок (Pressrest): у прямому пресуванні без мастила ≥ 0,3·D, інакше окисна шкірка
//    затягується у виріб — пресутяжина (Перлин, гл. VI; Каргін 2011: 0,3·Dк / 0,1·Dк, від довжини заготовки
//    не залежить; Bauser, рівн. 3.3, 3.55). Зворотне — досить 0,1·D.
//  • Склозмащення (Ugine-Séjournet, 1950-ті): скло розм'якає на гарячій сталі, m ≈ 0,03; без нього сталь
//    налипає на матрицю — задири й «вимивання» матриці. Al і Cu пресують без мастила (Cu — із «сорочкою»:
//    прес-шайба менша за контейнер, окиснена периферія лишається на стінці; Bauser 3.1.2, 5.13.8).
//  • Матриці: для Al/Cu — плоскі (мертва зона, α ≈ 45°), для сталі зі склом — конічні; у моделі не розрізняються.
//  • АД31 (6063): нагрів заготовки 450…500 °C (Bauser, табл. 5.7); холодніша заготовка — Mg₂Si не встигає
//    розчинитися за короткий час на виході, після старіння T5 міцність нижча.
// Спрощення: заготовка однорідно прогріта; охолодження в контейнері — експонента до T контейнера;
// пружність преса й розгін не враховано; зусилля верхньої «дозаповнення» контейнера — лінійне.
import { MATERIALS, COAL, FURNACE_EFF, flowStress, airRate } from './materials.js';

/** Горизонтальний гідравлічний прес прямого/зворотного пресування */
export const PRESS = { Fmax: 5.0e6, name: { uk: 'Горизонтальний гідравлічний прес 5 МН', en: 'Horizontal hydraulic press 5 MN', de: 'Horizontale hydraulische Strangpresse 5 MN' } };
export const CONTAINERS = [80, 100, 125];          // діаметри контейнера, мм
export const CLEAR = 4;                             // зазор заготовка–контейнер по діаметру, мм
export const TRANSFER_TIME = 8;                     // с — від печі до контейнера
export const DEAD_TIME = 25;                        // с — допоміжний час циклу (подача, прес-залишок, ніж)
export const A_J = 0.8, B_J = 1.5;                  // коефіцієнти Джонсона (у межах 10 % з Bauser p = kf·ln R/η_F, η_F = 0,5…0,6)
const ETA = 0.9, CHI = 0.5, TAN_A = 1;              // частка роботи в тепло; частка тепла тертя в метал; tg 45° (плоска матриця)

// Матеріал-специфічні дані пресування (Bauser табл. 3.1; Saha табл. 5.2; Перлин табл. 12) — навчальні наближення
export const EX = {
  al:   { Tcont: 430, margin: 40,  vHalf: 2,  dieWear: 0.4, credit: 0.7,  TexMin: 500, T0min: 450, tauK: 1.2 }, // солідус 6063 ≈ 615 °C; T_вих 500…580 °C (RUSAL 6063)
  cu:   { Tcont: 450, margin: 60,  vHalf: 2,  dieWear: 0.9, credit: 0.85, tauK: 0.5 },
  st3:  { Tcont: 450, margin: 100, vHalf: 0.5, dieWear: 2.0, credit: 0.3,  steel: true, tauK: 0.35 },
  st45: { Tcont: 450, margin: 100, vHalf: 0.5, dieWear: 2.2, credit: 0.3,  steel: true, tauK: 0.35 },
  s65g: { Tcont: 450, margin: 100, vHalf: 0.5, dieWear: 2.5, credit: 0.3,  steel: true, tauK: 0.35 },
  dc04: { Tcont: 450, margin: 100, vHalf: 0.5, dieWear: 2.0, credit: 0.3,  steel: true, tauK: 0.35 }
};
// Фактор тертя m у контейнері (Bauser 3.1.1.4; Lange 5.3): без мастила — налипання, зсув по шару металу (τ_s ≈ 0,7·kf/√3)
export const EX_LUBE = { dry: { m: 0.7 }, graphite: { m: 0.5 }, glass: { m: 0.03, Tsoft: 800 } };

/** Переріз виробу: площа, периметр, описаний діаметр. e = { shape: 'rod'|'tube'|'bar', d, wall, w, t } */
export function section(e) {
  if (e.shape === 'tube') { const di = e.d - 2 * e.wall; return { A: Math.PI / 4 * (e.d ** 2 - di ** 2), P: Math.PI * (e.d + di), dc: e.d, hollow: true }; }
  if (e.shape === 'bar') return { A: e.w * e.t, P: 2 * (e.w + e.t), dc: Math.hypot(e.w, e.t) };
  return { A: Math.PI / 4 * e.d ** 2, P: Math.PI * e.d, dc: e.d };
}


/**
 * @param p { material, shape, d, wall, w, t, uniform, method: 'direct'|'indirect', Dc, L0 (мм), butt (% довжини), T0, v (мм/с), lube, furnace }
 */
export function simulateExtrusion(p) {
  const mat = MATERIALS[p.material], ex = EX[p.material] || EX.st3, f = mat.forge;
  const direct = p.method !== 'indirect';
  const sec = section(p);
  const Dc = p.Dc, Ac = Math.PI / 4 * Dc ** 2, Db = Dc - CLEAR;
  const R = Ac / sec.A, lnR = Math.log(R);
  const shapeF = 1 + 0.1 * (sec.P / (2 * Math.sqrt(Math.PI * sec.A)) - 1);
  const rhoC = mat.rho * mat.cp / 1000;               // МДж/(м³·К): 1 МПа роботи = 1 МДж/м³
  const Tcrack = f.Tmelt - ex.margin;                 // межа «гарячоламкості» (солідус − запас)

  // мастило: скло працює лише на гарячому металі (розм'якання)
  let lubeKey = p.lube || 'dry';
  const glassCold = lubeKey === 'glass' && p.T0 < EX_LUBE.glass.Tsoft;
  const m = glassCold ? EX_LUBE.dry.m : EX_LUBE[lubeKey].m;

  // перенесення з печі
  let Tb0 = p.T0;
  // охолодження під час перенесення — як в осадці: випромінювання + конвекція (materials.js, airRate)
  if (p.T0 > 100) for (let t = 0; t < TRANSFER_TIME; t += 0.1) Tb0 -= airRate(Tb0, Db, p.L0, mat) * 0.1;

  // геометрія ходу: дозаповнення контейнера (осадка ⌀Db → ⌀Dc), потім витікання до прес-залишку
  const L1 = p.L0 * (Db / Dc) ** 2;                   // довжина після дозаповнення
  const sFill = p.L0 - L1;
  const Lb = L1 * p.butt / 100;                        // прес-залишок, мм
  const S = sFill + (L1 - Lb);                         // повний хід пресування
  const epsRate = 6 * p.v * lnR * TAN_A / Dc;          // Фелтхем
  const tau = ex.tauK * Dc * (lubeKey === 'glass' && !glassCold ? 3 : 1); // с — стала охолодження в контейнері (скло — теплоізоляція)
  const psi = p.v / (p.v + ex.vHalf);

  const N = 120, curve = [];
  let W = 0, Fpeak = 0, stallAt = null, crackAt = null, TexMin = Infinity, TexMax = -Infinity, pFr0 = null, sBt = null;
  for (let i = 0; i <= N; i++) {
    const s = S * i / N, time = s / p.v;
    const Tb = ex.Tcont + (Tb0 - ex.Tcont) * Math.exp(-time / tau);
    const kf = flowStress(mat, Tb, lnR, epsRate);
    const L = s < sFill ? L1 : L1 - (s - sFill);      // поточна довжина заготовки
    const pd = kf * (A_J + B_J * lnR) * shapeF;
    const pf = direct ? 4 * (m * kf / Math.sqrt(3)) * L / Dc : 0;
    let pr, Tex = null;
    if (s < sFill) pr = (pd + pf) * (0.15 + 0.85 * (s / sFill) ** 2); // дозаповнення: тиск наростає до прориву
    else {
      if (sBt == null) { sBt = s; pFr0 = pf; }
      // кінцевий підйом: мертва зона «з'їдається», коли залишок тонший за 0,25·D
      const endRise = L < 0.25 * Dc ? 1 + 0.6 * (0.25 * Dc / Math.max(L, 1) - 1) : 1;
      pr = (pd + pf) * Math.min(endRise, 2);
      const x = (s - sBt) / Math.max(1e-6, S - sBt);
      Tex = Tb + psi * ETA * (pd + CHI * pFr0 * x) / rhoC;
      TexMin = Math.min(TexMin, Tex); TexMax = Math.max(TexMax, Tex);
      if (crackAt == null && Tex > Tcrack) crackAt = { s, x, T: Tex };
    }
    const F = pr * Ac;                                 // Н (МПа·мм²)
    if (F > PRESS.Fmax) { stallAt = { s, F }; curve.push({ s, F: PRESS.Fmax, p: PRESS.Fmax / Ac, Tb, Tex, L, kf }); break; }
    if (i) W += (F + curve[curve.length - 1].F) / 2 * (S / N) * 1e-3; // Дж
    Fpeak = Math.max(Fpeak, F);
    curve.push({ s, F, p: pr, Tb, Tex, L, kf });
  }
  const bt = curve.find(c => c.s >= (sBt ?? S)) || curve[curve.length - 1];
  const kfBt = bt.kf, pd0 = kfBt * (A_J + B_J * lnR) * shapeF;

  // ---- дефекти ----
  const defects = [];
  let quality = 100, scrapRate = 0;
  const add = (key, penalty, scrap = false, vars = {}) => { defects.push({ key, penalty, scrap, vars }); quality -= penalty; };
  if (p.T0 >= f.Tburn) add('exBurnt', 100, true, { T: p.T0, Tb: f.Tburn });
  else if (p.T0 > f.Toverheat) add('exOverheat', 20, false);
  if (stallAt) add('exStall', 100, true, { F: (PRESS.Fmax / 1e6).toFixed(1), pct: Math.round(stallAt.s / S * 100) });
  if (!direct && sec.dc > 0.6 * Dc) add('exStemBore', 100, true, { dc: sec.dc.toFixed(0), max: (0.6 * Dc).toFixed(0) });
  if (ex.steel && (lubeKey !== 'glass' || glassCold)) add('exGalling', 100, true);
  else if (lubeKey === 'glass' && glassCold) add('exGlassCold', 25, false, { T: EX_LUBE.glass.Tsoft });
  if (ex.steel && lubeKey === 'glass' && !glassCold && p.v < 25) add('exDieHeat', 20, false, { v: p.v });
  if (p.material === 'al' && lubeKey !== 'dry' && !glassCold) add('exLubeAl', 30, false);
  if (p.material === 'cu' && lubeKey !== 'dry' && !glassCold) add('exLubeCu', 30, false);
  if (ex.T0min && p.T0 < ex.T0min) add('exColdBillet', 25, false, { T: p.T0, min: ex.T0min });
  const LbMin = (direct ? (m >= 0.5 ? 0.3 : 0.2) : 0.1) * Dc;
  if (Lb < LbMin) add('exPipe', 100, true, { Lb: Lb.toFixed(0), min: LbMin.toFixed(0) });
  if (R < 10) add('exLowR', 25, false, { R: R.toFixed(1) });
  if (!stallAt && crackAt) {
    const frac = 1 - crackAt.x; // частка довжини виробу з тріщинами (від місця появи до кінця)
    if (frac > 0.25) add('exSpeedCrack', 100, true, { T: Math.round(crackAt.T), Tc: Tcrack, pct: Math.round(frac * 100) });
    else { scrapRate += frac; add('exSpeedCrack', Math.round(frac * 160), false, { T: Math.round(crackAt.T), Tc: Tcrack, pct: Math.round(frac * 100) }); }
  }
  if (!stallAt && ex.TexMin && TexMin < ex.TexMin) add('exColdExit', 25, false, { T: Math.round(TexMin), min: ex.TexMin });
  if (sec.hollow && p.material === 'al' && Tb0 < 450) add('exSeam', 100, true, { T: Math.round(Tb0) });
  if (p.uniform && p.material === 'al' && direct) add('exPCG', 100, true);
  const scrap = defects.some(d => d.scrap);
  quality = scrap ? 0 : Math.max(0, Math.round(quality));

  // ---- економіка на 1 кг виробу ----
  const massBillet = mat.rho * Math.PI / 4 * Db ** 2 * p.L0 * 1e-9;   // кг
  const massProd = mat.rho * Ac * (L1 - Lb) * 1e-9 * 0.97;            // кг (−3% обрізь переднього/заднього кінця)
  const yieldK = massProd / massBillet;
  const scalp = direct ? 1 : 1.04;                    // зворотне: обточена заготовка (шкірка йде у виріб)
  const price = mat.pricePerKg * scalp;
  const metalPerKg = price / yieldK - ex.credit * mat.pricePerKg * (1 / yieldK - 1); // відходи — на переплав
  const eff = FURNACE_EFF[p.furnace || 'base'];
  const coalPerKg = p.T0 > 60 ? mat.cp * (p.T0 - 20) / (eff * COAL.heatValue) / yieldK : 0;
  const energyPerKg = W / 3.6e6 * 4 / 0.5 / massProd;                 // кВт·год × 4 ₴ / ККД 0,5
  const dieWearPerKg = ex.dieWear * (defects.some(d => d.key === 'exDieHeat') ? 3 : 1);
  const cycleTime = S / p.v + DEAD_TIME;                               // с на заготовку
  const timePerKg = 0.12 * cycleTime / massProd;                       // 0,12 ₴/с — бригада і прес
  const vExit = p.v * R * 60 / 1000;                                   // м/хв
  const trialCost = massBillet * mat.pricePerKg * (1 - ex.credit) + 5; // пробна заготовка йде на переплав

  return {
    R, lnR, epsRate, shapeF, Dc, Ac, Db, L0: p.L0, L1, Lb, LbMin, S, sFill, sBt: sBt ?? S, direct, m, Tb0, Tcrack,
    TexMin: isFinite(TexMin) ? TexMin : Tb0, TexMax: isFinite(TexMax) ? TexMax : Tb0,
    kf: kfBt, pd: pd0, pPeak: Fpeak / Ac, Fpeak, pressFmax: PRESS.Fmax, W, curve, stallAt, crackAt,
    massBillet, massProd, yieldK, trialCost, metalPerKg, coalPerKg, energyPerKg, dieWearPerKg, timePerKg, cycleTime, vExit,
    defects, quality, scrap, scrapRate: Math.min(0.9, scrapRate), ok: !scrap
  };
}

/** Собівартість 1 кг (без вугілля) — спільна для плагіна й тестів */
export const unitCostPerKg = r => r.metalPerKg + r.energyPerKg + r.dieWearPerKg + r.timePerKg + 1;
