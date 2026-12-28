// Профілювання у валках (roll forming): П-подібний профіль, дві полиці підгинають на кут angle за n клітей. Чиста модель без DOM.
// 1) Кромка: за перехід полиця a повертається на Δθ, кромка зміщується на 2a·sin(Δθ/2) на базі d. Кут траєкторії α = atan(зміщення/d);
//    практичне правило Halmos: α ≈ 1…1,5° (Hui, Wang, Materials 2018, 11, 1911, табл. 4). Видовження кромки 1/cos α − 1 порівнюємо з σт/E.
//    Гладка траєкторія занижує місцевий пік біля валка (Abeyrathna та ін., 2016), тому хвиля з'являється раніше, ніж дає σт/E.
// 2) Пружинення: Ri/Rf = 4x³ − 3x + 1, x = Ri·σт/(E·s); довжина нейтрального шару в згині стала.
// 3) Розгортка: прямі ділянки + θ·(r + k·s), k = ½(0,65 + 0,5·lg(r/s)), за r/s ≥ 5 k = 0,5 (форма DIN 6935).
// НАВЧАЛЬНЕ НАБЛИЖЕННЯ, звірити викладачеві: межі хвилі (WAVE), найменші радіуси rmin, штрафи.
const X = (uk, en, de) => ({ uk, en, de });
const rad = Math.PI / 180, clamp = (v, a, b) => Math.min(b, Math.max(a, v));
/** Межа текучості й модуль пружності, МПа; rmin – найменший внутрішній радіус, частка товщини */
export const RF = { st3: { ys: 245, E: 2.1e5, rmin: 1 }, dc04: { ys: 180, E: 2.1e5, rmin: 0.5 }, ss321: { ys: 240, E: 2.0e5, rmin: 0.5 } };
/** Кут траєкторії кромки, °: до good хвилі немає; bad – брак для Ст3, для інших сталей рахуємо з умови видовження кромки = σт/E */
export const edgeLimit = material => Math.acos(1 / (1 + RF[material].ys / RF[material].E)) / rad;
export const WAVE = { good: 1.5, bad: edgeLimit('st3') };
export const kFactor = rs => clamp(0.5 * (0.65 + 0.5 * Math.log10(rs)), 0.2, 0.5);
/** Ширина штаби для П-профілю, мм: web – стінка зовні, flange – полиця зовні */
export const stripWidth = ({ web, flange, s, r, angle = 90 }) => web + 2 * flange - 4 * (r + s) * Math.tan(angle * rad / 2) + 2 * angle * rad * (r + kFactor(r / s) * s);
export const edgeAngle = (flange, dTheta, dist) => Math.atan(2 * flange * Math.sin(dTheta * rad / 2) / dist) / rad;
/** Скільки клітей потрібно, щоб кромка йшла не крутіше ніж good */
export function standsFor({ flange, dist, angle = 90 }) { let n = 1; while (n < 60 && edgeAngle(flange, angle / n, dist) > WAVE.good) n++; return n; }
/** Кут після розвантаження, ° */
export function springback({ material, s, r, angle }) { const m = RF[material], x = r * m.ys / (m.E * s), k = 4 * x ** 3 - 3 * x + 1; return angle * (r + s / 2) / (r / k + s / 2); }
/** over – перегин у чистовій кліті, °; strip – ширина штаби, мм; tol – допуск кута, ° */
export function simulateRollForming({ material, s, web, flange, r, stands, dist, over = 0, strip = null, angle = 90, tol = 1 }) {
  const m = RF[material], need = stripWidth({ web, flange, s, r, angle }), step = angle / stands, alpha = edgeAngle(flange, step, dist), edge = 1 / Math.cos(alpha * rad) - 1, final = springback({ material, s, r, angle: angle + over }), defects = [];
  const add = (key, penalty, text, vars = {}, scrap = false) => defects.push({ key, penalty: Math.round(penalty), scrap, vars, text }), best = standsFor({ flange, dist, angle });
  if (alpha > WAVE.good) add('wave', clamp((alpha - WAVE.good) * 40, 5, 60), X('Хвиля на кромці: за одну кліть полиця піднялася надто круто, кромка розтягнулася. Додай клітей або збільш відстань між ними.', 'Edge wave: the flange rose too steeply in one stand and the edge stretched. Add stands or space them wider.', 'Randwelle: Der Schenkel stieg je Gerüst zu steil, der Rand wurde gestreckt. Mehr Gerüste oder größerer Abstand.'), { alpha, best }, alpha > edgeLimit(material));
  if (r < m.rmin * s) add('crack', clamp(40 + 60 * (1 - r / (m.rmin * s)), 0, 80), X('Тріщина на згині: радіус замалий для цієї товщини.', 'Crack at the bend: the radius is too small for this thickness.', 'Riss in der Biegung: Der Radius ist für diese Dicke zu klein.'), { rmin: m.rmin * s }, r < 0.6 * m.rmin * s);
  const off = final - angle; if (Math.abs(off) > tol) add(off < 0 ? 'open' : 'closed', clamp(12 * (Math.abs(off) - tol) + 8, 8, 45), off < 0 ? X('Полиці розкрилися: метал спружинив. Дай перегин у чистовій кліті.', 'The flanges opened: the metal sprang back. Overbend in the final stand.', 'Die Schenkel öffneten sich: Das Blech federte zurück. Im letzten Gerüst überbiegen.') : X('Полиці перегнуто: перегин більший за пружинення.', 'The flanges are overbent: more overbend than springback.', 'Die Schenkel sind überbogen: mehr Überbiegung als Rückfederung.'), { off });
  if (strip != null && Math.abs(strip - need) > 1) add('strip', clamp(6 * Math.abs(strip - need), 6, 50), strip < need ? X('Полиці вийшли короткі: штаба завузька. Розгортку рахують по нейтральному шару.', 'The flanges came out short: the strip is too narrow. Use the neutral layer for the blank width.', 'Die Schenkel sind zu kurz: Das Band ist zu schmal. Die Zuschnittbreite rechnet man auf der neutralen Faser.') : X('Полиці задовгі: штаба заширока, зайвий метал іде у відходи.', 'The flanges are too long: the strip is too wide and metal is wasted.', 'Die Schenkel sind zu lang: Das Band ist zu breit, Material geht verloren.'), { need });
  if (stands > best + 4) add('slow', 5, X('Клітей більше, ніж треба: якість та сама, а валки й налагодження дорожчі.', 'More stands than needed: same quality, dearer rolls and setup.', 'Mehr Gerüste als nötig: gleiche Qualität, aber teurere Rollen und Einrichtung.'), { best });
  const scrap = defects.some(d => d.scrap), quality = Math.max(0, 100 - defects.reduce((a, d) => a + d.penalty, 0));
  return { quality, scrap, defects, alpha, edge, elastic: m.ys / m.E, final, need, best, angles: Array.from({ length: stands }, (_, i) => step * (i + 1) + (i === stands - 1 ? over : 0)) };
}
