// Гартування і відпуск циліндричної деталі. Чиста модель без DOM.
// 1) Охолодження: радіальна нестаціонарна теплопровідність циліндра (явна схема), тепловіддача залежить від T поверхні й середовища.
// 2) Мартенсит: частка за часом охолодження 800→500 °C (t85) відносно t50 сталі, помножена на повноту аустенітизації.
// 3) Твердість: мартенсит HRC ≈ 20 + 60·√C (C ≤ 0,6 %); відпуск – параметр Холломона–Джаффе, зведений до еквівалентної T за 1 год.
// НАВЧАЛЬНІ НАБЛИЖЕННЯ: t50, криві відпуску й тепловіддачі відкалібровано за критичними діаметрами; звірити з марочником.
import { MATERIALS } from '../ported/sim/materials.js';

const X = (uk, en, de) => ({ uk, en, de });

/** Критичні точки, прогартовуваність (t50, с), твердість ферито-перліту, твердість після відпуску 1 год при 100…700 °C */
export const HT = {
  st3:   { Ac1: 735, Ac3: 850, C: 0.18, Ceq: 0.22, t50: 0.5, hrcFP: 2,  temper: [44, 42, 38, 32, 25, 16, 8],  Taust: [880, 910], media: ['water'] },
  st45:  { Ac1: 730, Ac3: 755, C: 0.46, Ceq: 0.49, t50: 3.4, hrcFP: 14, temper: [59, 56, 51, 43, 34, 25, 17], Taust: [820, 860], media: ['water'] },
  st40x: { Ac1: 743, Ac3: 815, C: 0.40, Ceq: 0.48, t50: 14,  hrcFP: 18, temper: [57, 54, 50, 45, 38, 30, 21], Taust: [840, 870], media: ['oil'], brittle: [250, 400] },
  s65g:  { Ac1: 721, Ac3: 745, C: 0.66, Ceq: 0.71, t50: 8.5, hrcFP: 25, temper: [63, 60, 55, 48, 39, 30, 22], Taust: [800, 830], media: ['oil'], brittle: [250, 350] }
};

// Тепловіддача, Вт/(м²·К), за температурою поверхні: плівкове → бульбашкове кипіння → конвекція
const H = {
  water: [[20, 700], [100, 2500], [200, 7500], [300, 9500], [450, 8000], [600, 4500], [750, 2000], [950, 1200]],
  oil:   [[20, 120], [200, 250], [300, 450], [400, 1200], [500, 2300], [600, 2000], [700, 900], [950, 450]],
  air:   [[20, 12], [300, 30], [600, 65], [950, 130]]
};
export const MEDIA = {
  water: { name: X('Вода 20 °C', 'Water, 20 °C', 'Wasser, 20 °C'), T: 20 },
  oil:   { name: X('Олива 50 °C', 'Oil, 50 °C', 'Öl, 50 °C'), T: 50 },
  air:   { name: X('Повітря (нормалізація)', 'Air (normalising)', 'Luft (Normalglühen)'), T: 20 }
};
const lerp = (tab, x) => {
  if (x <= tab[0][0]) return tab[0][1];
  for (let i = 1; i < tab.length; i++) if (x <= tab[i][0]) { const [a, A] = tab[i - 1], [b, B] = tab[i]; return A + (B - A) * (x - a) / (b - a); }
  return tab[tab.length - 1][1];
};
const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

/** Криві охолодження поверхні й осердя циліндра ⌀d (мм) */
export function coolCylinder(d, T0, medium) {
  const N = 12, R = d / 2000, dr = R / N, k = 30, rc = 7850 * 640, a = k / rc, Tm = MEDIA[medium].T;
  const T = new Float64Array(N + 1).fill(T0), Q = new Float64Array(N + 1);
  const dt = 0.2 * dr * dr / a, curve = [{ t: 0, Ts: T0, Tc: T0 }];
  let t = 0, next = 0.1, s8 = null, s5 = null, c8 = null, c5 = null, dMax = 0;
  const tEnd = medium === 'air' ? 7200 : 900;
  while (t < tEnd && T[0] > Tm + 40) {
    const h = lerp(H[medium], T[N]);
    Q[0] = T[0] + 4 * a * dt / (dr * dr) * (T[1] - T[0]);
    for (let i = 1; i < N; i++) Q[i] = T[i] + a * dt / (dr * dr) * ((1 + 0.5 / i) * (T[i + 1] - T[i]) - (1 - 0.5 / i) * (T[i] - T[i - 1]));
    const rm = R - dr / 2, V = (R * R - rm * rm) / 2; // баланс напівкомірки поверхні
    Q[N] = T[N] + dt / (rc * V) * (k * rm * (T[N - 1] - T[N]) / dr - h * R * (T[N] - Tm));
    T.set(Q); t += dt;
    if (s8 === null && T[N] <= 800) s8 = t; if (s5 === null && T[N] <= 500) s5 = t;
    if (c8 === null && T[0] <= 800) c8 = t; if (c5 === null && T[0] <= 500) c5 = t;
    dMax = Math.max(dMax, T[0] - T[N]);
    if (t >= next) { curve.push({ t, Ts: T[N], Tc: T[0] }); next = Math.max(next + 0.1, t * 1.03); }
  }
  // якщо гартують нижче 800 °C – рахуємо від початку охолодження
  return { curve, t85s: (s5 ?? tEnd) - (s8 ?? 0), t85c: (c5 ?? tEnd) - (c8 ?? 0), dMax };
}

const mart = (t85, t50) => 1 / (1 + (Math.max(t85, 0.01) / t50) ** 2.6);
export const hrcMartensite = C => 20 + 60 * Math.sqrt(Math.min(0.6, C));

/** Твердість мартенситу після відпуску */
export function hrcTempered(ht, T, hours) {
  const q = hrcMartensite(ht.C);
  if (T == null || T < 60) return q;
  const Teq = (T + 273) * (20 + Math.log10(Math.max(0.1, hours))) / 20 - 273;
  return Math.min(q, lerp([[20, q], ...ht.temper.map((h, i) => [100 + i * 100, h])], Teq));
}

export function simulateHeatTreat(p) {
  const mat = MATERIALS[p.material], ht = HT[p.material];
  if (!ht) throw new Error(`heattreat: немає даних для ${p.material}`);
  const { d, Taust, soakMin, medium, Ttemper = null, temperH = 1 } = p;
  const defects = [], add = (key, penalty, text, extra = {}) => defects.push({ key, penalty, text, vars: {}, ...extra });
  const c = coolCylinder(d, Taust, medium);

  // повнота аустенітизації: температура й витримка (орієнтир 1 хв на 1 мм перерізу)
  const kT = clamp((Taust - ht.Ac1) / (ht.Ac3 + 15 - ht.Ac1), 0, 1), soakNeed = d;
  const kS = clamp(soakMin / (0.8 * soakNeed), 0, 1), aust = kT * (0.4 + 0.6 * kS);
  const martSurface = aust * mart(c.t85s, ht.t50), martCore = aust * (kS < 1 ? kS : 1) * mart(c.t85c, ht.t50);

  const mix = (m, hM) => m * Math.max(hM, ht.hrcFP) + (1 - m) * ht.hrcFP;
  const qM = hrcMartensite(ht.C), hT = hrcTempered(ht, Ttemper, temperH);
  const hrcQuench = mix(martSurface, qM), hrcSurface = mix(martSurface, hT), hrcCore = mix(martCore, hT);

  // --- дефекти ---
  let scrap = false;
  if (Taust >= mat.forge.Tburn) { scrap = true; add('ht.burn', 100, X('Перепал: деталь у брухт.\nМежі зерен оплавилися й окиснилися, метал розсипається.\nВиправити не можна. Наступного разу тримай температуру далеко від солідуса.', 'Burning: the part is scrap.\nGrain boundaries melted and oxidised.\nIt cannot be repaired. Keep well below the solidus next time.', 'Verbrennen: Das Teil ist Ausschuss.\nKorngrenzen sind angeschmolzen und oxidiert.\nNicht reparierbar. Nächstes Mal deutlich unter der Solidustemperatur bleiben.'), { scrap: true }); }
  else if (Taust > ht.Taust[1] + 40) add('ht.overheat', Math.round(clamp((Taust - ht.Taust[1] - 40) / 6 + 8, 8, 35)), X(`Перегрів: ${Math.round(Taust)} °C.\nЗерно аустеніту виросло, мартенсит вийшов грубоголчастий і крихкий.\nДля цієї сталі досить ${ht.Taust[0]}…${ht.Taust[1]} °C.`, `Overheating: ${Math.round(Taust)} °C.\nThe austenite grain has grown, so the martensite is coarse and brittle.\nThis steel needs only ${ht.Taust[0]}–${ht.Taust[1]} °C.`, `Überhitzung: ${Math.round(Taust)} °C.\nDas Austenitkorn ist gewachsen, der Martensit ist grob und spröde.\nFür diesen Stahl genügen ${ht.Taust[0]}…${ht.Taust[1]} °C.`));
  if (kT < 1) add('ht.underheat', Math.round(40 * (1 - kT)) + 5, X(`Недогрів: ${Math.round(Taust)} °C.\nНе вся структура стала аустенітом (Ac3 ≈ ${ht.Ac3} °C): лишився м'який ферит, твердість нижча.\nГріти на 30…50 °C вище Ac3.`, `Underheating: ${Math.round(Taust)} °C.\nThe structure is not fully austenitic (Ac3 ≈ ${ht.Ac3} °C): soft ferrite remains and hardness drops.\nHeat 30–50 °C above Ac3.`, `Unterhärtung: ${Math.round(Taust)} °C.\nDas Gefüge ist nicht vollständig austenitisch (Ac3 ≈ ${ht.Ac3} °C): Weicher Ferrit bleibt, die Härte sinkt.\n30…50 °C über Ac3 erwärmen.`));
  if (kS < 1) add('ht.shortSoak', Math.round(25 * (1 - kS)) + 3, X(`Мала витримка: ${Math.round(soakMin)} хв.\nОсердя ⌀${d} мм не встигло прогрітися.\nОрієнтир – близько 1 хв на 1 мм перерізу.`, `Soak too short: ${Math.round(soakMin)} min.\nThe core of the ⌀${d} mm part did not heat through.\nRule of thumb: about 1 min per mm of section.`, `Haltezeit zu kurz: ${Math.round(soakMin)} min.\nDer Kern von ⌀${d} mm wurde nicht durchwärmt.\nFaustregel: etwa 1 min je mm Querschnitt.`));
  else if (soakMin > 2.2 * soakNeed) add('ht.longSoak', Math.round(clamp((soakMin / soakNeed - 2.2) * 8, 3, 18)), X('Надмірна витримка.\nУтворилася зайва окалина, а поверхня втратила вуглець і стала м\'якшою.\nСкороти витримку: близько 1 хв на 1 мм перерізу.', 'Soak too long.\nExtra scale formed, and the surface lost carbon and became softer.\nShorten the soak: about 1 min per mm of section.', 'Haltezeit zu lang.\nMehr Zunder, die Oberfläche ist entkohlt und weicher.\nHaltezeit kürzen: etwa 1 min je mm Querschnitt.'));

  // гартівні тріщини: перепад температур × схильність мартенситу до крихкості
  const crackIdx = martSurface * (c.dMax / 400) * (ht.Ceq / 0.5) ** 1.5 * (Taust > ht.Taust[1] + 40 ? 1.15 : 1);
  if (crackIdx > 1.25) { scrap = true; add('ht.crack', 100, X(`Гартівні тріщини: деталь у брухт.\n${medium === 'water' ? 'Вода охолоджує цю сталь надто різко' : 'Охолодження надто різке'}: поверхня вже стала мартенситом, а осердя перетворюється пізніше й розпирає її.\nСпробуй м'якше середовище – оливу – і не перегрівай.`, 'Quench cracks: the part is scrap.\nCooling was too severe: the surface was already martensite when the core transformed and expanded.\nTry a milder medium – oil – and do not overheat.', 'Härterisse: Das Teil ist Ausschuss.\nZu schroffe Abkühlung: Die Oberfläche war schon Martensit, als sich der Kern umwandelte und ausdehnte.\nMilderes Mittel wählen – Öl – und nicht überhitzen.'), { scrap: true, vars: { idx: crackIdx } }); }
  else if (crackIdx > 1.15) add('ht.distort', 10, X('Жолоблення й високі залишкові напруження.\nОхолодження було на межі допустимого для цієї сталі й перерізу.\nЗанурюй вертикально, не перегрівай або візьми оливу.', 'Distortion and high residual stress.\nCooling was at the limit for this steel and section.\nImmerse vertically, avoid overheating, or use oil.', 'Verzug und hohe Eigenspannungen.\nDie Abkühlung lag an der Grenze für Stahl und Querschnitt.\nSenkrecht eintauchen, nicht überhitzen oder Öl nehmen.'));

  const hardened = martSurface > 0.5;
  if (!hardened && medium !== 'air' && kT >= 1) add('ht.slow', 20, X('Деталь не загартувалася.\nОхолодження повільніше за критичне: аустеніт устиг розпастися на ферит і перліт.\nПотрібне різкіше середовище або сталь із кращою прогартовуваністю.', 'The part did not harden.\nCooling was slower than critical, so austenite transformed to ferrite and pearlite.\nUse a faster medium or a steel with better hardenability.', 'Keine Härtung.\nDie Abkühlung lag unter der kritischen Geschwindigkeit, der Austenit zerfiel in Ferrit und Perlit.\nSchrofferes Mittel oder besser härtbaren Stahl wählen.'));
  if (medium === 'air') add('ht.air', 15, X('Вийшла нормалізація, а не гартування.\nПовітря охолоджує повільно: структура дрібна й рівномірна, але м\'яка.\nДля високої твердості бери воду або оливу – залежно від сталі.', 'This is normalising, not hardening.\nAir cools slowly: the structure is fine and uniform, but soft.\nFor high hardness use water or oil, depending on the steel.', 'Das ist Normalglühen, keine Härtung.\nLuft kühlt langsam: feines, gleichmäßiges, aber weiches Gefüge.\nFür hohe Härte je nach Stahl Wasser oder Öl nehmen.'));
  if (hardened && !scrap && Ttemper != null && Ttemper < 140) add('ht.noTemper', 30, X('Деталь не відпущено.\nМартенсит гартування крихкий, а напруження лишилися: вона може тріснути навіть на складі.\nРоби відпуск одразу після гартування.', 'The part was not tempered.\nAs-quenched martensite is brittle and stressed: it may crack even in storage.\nTemper right after quenching.', 'Das Teil wurde nicht angelassen.\nHärtungsmartensit ist spröde und verspannt: Es kann sogar im Lager reißen.\nSofort nach dem Härten anlassen.'));
  if (hardened && ht.brittle && Ttemper >= ht.brittle[0] && Ttemper <= ht.brittle[1]) add('ht.temperBrittle', 10, X(`Відпускна крихкість.\nВідпуск при ${Math.round(Ttemper)} °C потрапляє в небезпечну зону ${ht.brittle[0]}…${ht.brittle[1]} °C: ударна в'язкість падає.\nВідпускай нижче або вище цієї зони – за потрібною твердістю.`, `Temper embrittlement.\nTempering at ${Math.round(Ttemper)} °C falls in the range ${ht.brittle[0]}–${ht.brittle[1]} °C where impact toughness drops.\nTemper below or above this range, depending on the required hardness.`, `Anlassversprödung.\nAnlassen bei ${Math.round(Ttemper)} °C liegt im Bereich ${ht.brittle[0]}…${ht.brittle[1]} °C, die Kerbschlagzähigkeit sinkt.\nJe nach Sollhärte darunter oder darüber anlassen.`));
  if (Ttemper > ht.Ac1) { add('ht.temperAc1', 60, X(`Гартування втрачено.\nВідпуск вище Ac1 (${ht.Ac1} °C) знову утворив аустеніт.\nЗагартуй деталь ще раз і відпускай нижче Ac1.`, `The hardening is lost.\nTempering above Ac1 (${ht.Ac1} °C) formed austenite again.\nHarden the part again and temper below Ac1.`, `Die Härtung ist verloren.\nAnlassen über Ac1 (${ht.Ac1} °C) bildete erneut Austenit.\nErneut härten und unter Ac1 anlassen.`)); }

  // Ttemper: null – показуємо лише гартування, креслення перевіряємо після відпуску
  const [lo, hi] = Ttemper == null ? [0, 70] : p.target?.hrc ?? [0, 70];
  const hs = Ttemper > ht.Ac1 ? ht.hrcFP : hrcSurface;
  if (!scrap && hs < lo - 0.5) add('ht.soft', Math.round(clamp((lo - hs) * 5, 8, 60)), X(`Твердість ${hs.toFixed(0)} HRC, а потрібно ${lo}…${hi}.\n${martSurface < 0.8 ? 'Замало мартенситу після гартування.' : 'Відпуск надто високий або довгий.'}\nЗагартуй деталь ще раз і відпусти за нижчої температури.`, `Hardness is ${hs.toFixed(0)} HRC, required ${lo}–${hi}.\n${martSurface < 0.8 ? 'Too little martensite after quenching.' : 'Tempering was too hot or too long.'}\nHarden again and temper at a lower temperature.`, `Härte ${hs.toFixed(0)} HRC, gefordert ${lo}…${hi}.\n${martSurface < 0.8 ? 'Zu wenig Martensit nach dem Härten.' : 'Zu hoch oder zu lange angelassen.'}\nErneut härten und niedriger anlassen.`), { fix: 'reharden' });
  if (!scrap && hs > hi + 0.5) add('ht.hard', Math.round(clamp((hs - hi) * 4, 8, 50)), X(`Твердість ${hs.toFixed(0)} HRC, а потрібно ${lo}…${hi}.\nВідпуск заслабкий: деталь тверда, але крихка.\nВідпусти ще раз за вищої температури.`, `Hardness is ${hs.toFixed(0)} HRC, required ${lo}–${hi}.\nTempering was too mild: the part is hard but brittle.\nTemper again at a higher temperature.`, `Härte ${hs.toFixed(0)} HRC, gefordert ${lo}…${hi}.\nZu schwach angelassen: hart, aber spröde.\nErneut bei höherer Temperatur anlassen.`), { fix: 'retemper' });

  const structure = !hardened ? X('ферит + перліт', 'ferrite + pearlite', 'Ferrit + Perlit')
    : Ttemper == null || Ttemper < 140 ? X('мартенсит гартування', 'as-quenched martensite', 'Härtungsmartensit')
    : Ttemper < 300 ? X('мартенсит відпуску', 'tempered martensite', 'angelassener Martensit')
    : Ttemper < 480 ? X('троостит відпуску', 'tempered troostite', 'Anlasstroostit') : X('сорбіт відпуску', 'tempered sorbite', 'Anlasssorbit');
  const quality = scrap ? 0 : Math.max(0, 100 - defects.reduce((a, x) => a + x.penalty, 0));
  return { quality, scrap, defects, hrcQuench, hrcSurface: hs, hrcCore, martSurface, martCore, structure, curve: c.curve, t85s: c.t85s, t85c: c.t85c, dT: c.dMax, crackIdx };
}
