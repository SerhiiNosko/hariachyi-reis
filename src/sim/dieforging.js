// Об'ємне штампування у відкритому штампі (з облоєм) на кривошипному пресі. Чиста модель без DOM.
// Зусилля наприкінці ходу – Сторожев–Попов для круглих у плані поковок:
//   P = σs·[ (1,5 + b/2hз)·Fм + (1,5 + b/hз + 0,08·D/hз)·Fп ],  hз,рек ≈ 0,015·√Fп
// НАВЧАЛЬНІ НАБЛИЖЕННЯ: заповнення – за балансом металу й опором містка облою; звірити з довідником «Ковка и штамповка», т. 2.
import { MATERIALS, flowStress, airRate, scaleAt, contactRate } from '../ported/sim/materials.js';

const X = (uk, en, de) => ({ uk, en, de });
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Контури рівчака, мм від площини розніму: up – верхній штамп (z ≥ 0), lo – нижній (z ≤ 0); r від осі до площини розніму */
export const DIE_PARTS = {
  gear: { name: X('Заготовка шестерні', 'Gear blank', 'Zahnradrohling'), land: { b: 9 },
    profile: { up: [[0, 6], [16, 6], [18, 24], [30, 24], [33, 9], [47, 9], [50, 17], [59, 17], [61, 0]], lo: [[0, -4], [16, -4], [18, -14], [30, -14], [33, -8], [47, -8], [50, -15], [59, -15], [61, 0]] } },
  flange: { name: X('Фланець із маточиною', 'Hub flange', 'Nabenflansch'), land: { b: 8 },
    profile: { up: [[0, 34], [20, 34], [23, 12], [51, 10], [53, 0]], lo: [[0, -8], [51, -8], [53, 0]] } }
};
/** Об'єм тіла обертання під ламаною (мм³): ∫ 2π r |z| dr */
const revolve = pts => pts.slice(1).reduce((V, [r1, z1], i) => {
  const [r0, z0] = pts[i], a = Math.abs(z0), b = Math.abs(z1), dr = r1 - r0;
  return V + 2 * Math.PI * dr * (r0 * (a + b) / 2 + dr * (a + 2 * b) / 6);
}, 0);
for (const p of Object.values(DIE_PARTS)) {
  p.V = revolve(p.profile.up) + revolve(p.profile.lo);
  p.D = 2 * Math.max(...p.profile.up.map(q => q[0]));
  p.area = Math.PI * p.D ** 2 / 4;
  p.massKg = p.V * 7850e-9;
  p.hRec = 0.015 * Math.sqrt(p.area);       // рекомендована товщина містка облою, мм
  p.depth = Math.max(...p.profile.up.map(q => q[1])) - Math.min(...p.profile.lo.map(q => q[1]));
}
export const DIE_PRESSES = {
  crank25: { name: X('Кривошипний прес 25 МН', 'Crank press 25 MN', 'Kurbelpresse 25 MN'), F: 25e6, v: 450 },
  crank40: { name: X('Кривошипний прес 40 МН', 'Crank press 40 MN', 'Kurbelpresse 40 MN'), F: 40e6, v: 420 }
};
const TRANSFER = 5; // с, піч → штамп; p.transfer – інший час, якщо в цеху стоїть робот

export function simulateDieForging(p) {
  const mat = MATERIALS[p.material], part = DIE_PARTS[p.part], press = DIE_PRESSES[p.press], f = mat.forge;
  const defects = [], add = (key, penalty, text, extra = {}) => defects.push({ key, penalty, text, vars: {}, ...extra });
  const rho = mat.rho * 1e-9, burnOff = scaleAt(mat, p.T0), Vm = p.stockMassKg * (1 - burnOff) / rho;
  const d0 = part.D * 0.62, h0 = Vm / (Math.PI * d0 * d0 / 4);
  let T = p.T0; for (let t = 0; t < (p.transfer ?? TRANSFER); t += 0.1) T -= airRate(T, d0, h0, mat) * 0.1;
  const Tstart = T, b = part.land.b;

  // метал, потрібний для заповнення: товстий місток слабо тримає, і більше металу йде в облой
  const flashNeed = clamp(0.11 * (p.flashT / part.hRec) ** 1.3 * (1 + 0.5 * clamp((f.Tmin + 150 - Tstart) / 300, 0, 1)), 0.06, 0.5);
  const fillMetal = clamp(Vm / (part.V * (1 + flashNeed)), 0, 1);

  const S = Math.max(h0 - p.flashT, part.depth * 0.4), N = 80, curve = [], v = p.v ?? press.v; // мм/с; p.v – сервопрес, де швидкість обирають
  const forceAt = (h, sig) => sig * ((1.5 + b / (2 * h)) * Math.PI * (part.D + b) * b + (1.5 + b / h + 0.08 * part.D / h) * part.area);
  let Fpeak = 0, fill = 0, hEnd = p.flashT, stalled = false, tc = 0;
  for (let i = 0; i <= N; i++) {
    const x = i / N, dt = S / v / N; tc += dt;
    T -= contactRate(T, part.D * 0.8, Math.max(part.depth * 0.6, 12), mat, tc) * dt;
    const sig = flowStress(mat, T, 0.3 + x, v / Math.max(8, part.depth * (1.2 - x)));
    const up = sig * Math.PI * d0 * d0 / 4 * (1.1 + x), h = p.flashT + (1 - x) * S * 0.25;
    // фази: осаджування → заповнення рівчака → витіснення облою (різке зростання зусилля)
    const close = x < 0.55 ? 0 : ((x - 0.55) / 0.45) ** 3;
    const F = up * (1 - close) + forceAt(h, sig) * close;
    if (F > press.F) { stalled = true; hEnd = h; curve.push({ s: x * S, F: press.F, fill, T }); Fpeak = press.F; break; }
    fill = fillMetal * (x < 0.3 ? 0.55 * x / 0.3 : 0.55 + 0.45 * ((x - 0.3) / 0.7) ** 0.8);
    Fpeak = Math.max(Fpeak, F); curve.push({ s: x * S, F, fill, T });
  }
  const flashKg = Math.max(0, Vm - part.V * fill) * rho, flashShare = flashKg / p.stockMassKg;

  let scrap = false;
  if (p.T0 >= f.Tburn) { scrap = true; add('df.burn', 100, X(`Перепал: ${Math.round(p.T0)} °C.\nМежі зерен оплавилися, метал розсипається під пресом.\nВиправити не можна. Для цієї сталі верхня межа – ${f.Tmax} °C.`, `Burning: ${Math.round(p.T0)} °C.\nGrain boundaries melted and the metal crumbles in the press.\nIt cannot be repaired. The upper limit for this steel is ${f.Tmax} °C.`, `Verbrennen: ${Math.round(p.T0)} °C.\nDie Korngrenzen sind angeschmolzen, das Metall zerbröckelt.\nNicht reparierbar. Obergrenze für diesen Stahl: ${f.Tmax} °C.`), { scrap: true }); }
  else if (p.T0 > f.Tmax) add('df.overheat', p.T0 >= f.Toverheat ? 25 : 10, X(`Перегрів: ${Math.round(p.T0)} °C.\nЗерно виросло, окалини більше, поверхня груба.\nГрій не вище ${f.Tmax} °C.`, `Overheating: ${Math.round(p.T0)} °C.\nThe grain has grown, there is more scale and a rough surface.\nHeat to no more than ${f.Tmax} °C.`, `Überhitzung: ${Math.round(p.T0)} °C.\nDas Korn ist gewachsen, mehr Zunder, raue Oberfläche.\nHöchstens auf ${f.Tmax} °C erwärmen.`));
  if (T < f.Tmin) add('df.cold', Math.round(clamp((f.Tmin - T) / 5 + 6, 6, 40)), X(`Метал охолов до ${Math.round(T)} °C ще під час штампування.\nНижче ${f.Tmin} °C сталь міцнішає: штамп зношується, можливі тріщини й затиски.\nПідвищ температуру нагріву.`, `The metal cooled to ${Math.round(T)} °C during forging.\nBelow ${f.Tmin} °C the steel gets stronger: the die wears and cracks or laps may form.\nRaise the heating temperature.`, `Das Metall kühlte beim Schmieden auf ${Math.round(T)} °C ab.\nUnter ${f.Tmin} °C steigt die Festigkeit: Gesenkverschleiß, Risse und Falten drohen.\nErwärmtemperatur erhöhen.`));
  if (stalled) { scrap = true; add('df.stall', 100, X(`Недоштампування: пресу не вистачило зусилля (${(press.F / 1e6).toFixed(0)} МН).\nШтамп не зімкнувся: холодний метал або надто тонкий місток облою різко піднімає зусилля.\nЗбільш місток, грій гарячіше або візьми потужніший прес.`, `The press ran out of force (${(press.F / 1e6).toFixed(0)} MN) and the die did not close.\nCold metal or a flash land that is too thin raises the force sharply.\nUse a thicker flash, a hotter billet or a bigger press.`, `Die Presskraft reichte nicht (${(press.F / 1e6).toFixed(0)} MN), das Gesenk schloss nicht.\nKaltes Metall oder ein zu dünner Gratspalt erhöht die Kraft stark.\nGratspalt vergrößern, heißer erwärmen oder größere Presse nehmen.`), { scrap: true }); }
  else if (Fpeak > 0.9 * press.F) add('df.nearLimit', 8, X(`Прес працює на межі: ${(Fpeak / 1e6).toFixed(1)} із ${(press.F / 1e6).toFixed(0)} МН.\nУ серії холодніша заготовка заклинить прес.\nТрохи збільш місток облою або температуру.`, `The press is at its limit: ${(Fpeak / 1e6).toFixed(1)} of ${(press.F / 1e6).toFixed(0)} MN.\nIn series production a colder billet will jam it.\nIncrease the flash thickness or temperature slightly.`, `Die Presse arbeitet an der Grenze: ${(Fpeak / 1e6).toFixed(1)} von ${(press.F / 1e6).toFixed(0)} MN.\nIn der Serie blockiert ein kälterer Rohling die Presse.\nGratspalt oder Temperatur etwas erhöhen.`));
  if (!stalled && fill < 0.995) {
    const bad = fill < 0.97; if (bad) scrap = true;
    const thick = p.flashT > part.hRec * 1.5;
    add('df.underfill', bad ? 100 : Math.round((1 - fill) * 1000) + 8, X(`Рівчак заповнено лише на ${(fill * 100).toFixed(1)} %.\n${thick ? 'Місток облою надто товстий: метал легше тече в облой, ніж у кути штампа.' : 'Замало металу: частина згоріла в окалину, решти не вистачило на рівчак і облой.'}\n${thick ? 'Зменш товщину містка.' : 'Візьми важчу заготовку.'}`, `The die cavity is only ${(fill * 100).toFixed(1)} % full.\n${thick ? 'The flash land is too thick: metal flows into the flash more easily than into the corners.' : 'Not enough metal: some was lost to scale, and the rest could not fill both cavity and flash.'}\n${thick ? 'Reduce the flash thickness.' : 'Use a heavier billet.'}`, `Die Gravur ist nur zu ${(fill * 100).toFixed(1)} % gefüllt.\n${thick ? 'Der Gratspalt ist zu dick: Das Metall fließt leichter in den Grat als in die Ecken.' : 'Zu wenig Metall: Ein Teil ist verzundert, der Rest reichte nicht für Gravur und Grat.'}\n${thick ? 'Gratspalt verkleinern.' : 'Schwereren Rohling nehmen.'}`), bad ? { scrap: true } : {});
  }
  if (!scrap && flashShare > 0.2) add('df.flash', Math.round(clamp((flashShare - 0.2) * 120 + 4, 4, 25)), X(`Забагато облою: ${(flashShare * 100).toFixed(0)} % маси заготовки піде в обрізь.\nЗаготовка важча, ніж треба на рівчак і нормальний облой.\nЗменш масу заготовки: метал – найбільша частина собівартості.`, `Too much flash: ${(flashShare * 100).toFixed(0)} % of the billet will be trimmed off.\nThe billet is heavier than the cavity and a normal flash require.\nReduce the billet mass: metal is the largest part of the cost.`, `Zu viel Grat: ${(flashShare * 100).toFixed(0)} % des Rohlings werden abgegratet.\nDer Rohling ist schwerer als für Gravur und normalen Grat nötig.\nRohlingsmasse senken: Material ist der größte Kostenanteil.`));
  const quality = scrap ? 0 : Math.max(0, 100 - defects.reduce((a, x) => a + x.penalty, 0));
  return { quality, scrap, defects, Fpeak, fill, flashKg, flashShare, hFlash: hEnd, Tstart, Tend: T, stalled, burnOffKg: burnOff * p.stockMassKg, curve };
}
