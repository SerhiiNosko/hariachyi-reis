// Плагін процесу «Глибоке витягування» (Tiefziehen). Специфікація — src/processes/README.md
import * as THREE from 'three';
import { t, L } from '../i18n.js';
import { MATERIALS, LUBRICANTS } from '../sim/materials.js';
import { simulateDeepDrawing, preview, blankDiameter, sheetOf, DD } from '../sim/deepdrawing.js';
import { DeepDrawingView } from '../card/deepdrawingView.js';
import { box, cyl, windows, M, PAL } from '../world/models.js';

const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
const f2 = v => v.toFixed(2);

/** Графік: зусилля пуансона (кН) від сумарного ходу (мм) з межею відриву F_max = π·d·t·Rm для кожної витяжки */
function chartForce(cv, res, upto) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
  cv.width = w * dpr; cv.height = h * dpr;
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
  x.font = '12px Manrope, system-ui, sans-serif';
  const ink = css('--ink2'), grid = css('--line'), acc = css('--acc'), bad = css('--bad'), sup = css('--sup');
  const Lm = 44, R = 12, T = 14, B = 30, pw = w - Lm - R, ph = h - T - B;
  if (!res) { x.fillStyle = ink; x.fillText(t('noTrial'), Lm, T + ph / 2); return; }
  const sMax = Math.max(1, res.sTotal);
  const top = Math.max(...res.stages.map(s => Math.max(s.Ftear, s.Fpeak))) / 1e3 * 1.1;
  const p10 = 10 ** Math.floor(Math.log10(top)), fMax = Math.ceil(top / p10 * 2) / 2 * p10;
  const X = s => Lm + s / sMax * pw, Y = f => T + ph - f / fMax * ph;
  x.strokeStyle = grid; x.lineWidth = 1; x.fillStyle = ink;
  for (let i = 0; i <= 4; i++) { const f = fMax * i / 4, y = Y(f); x.beginPath(); x.moveTo(Lm, y); x.lineTo(Lm + pw, y); x.stroke(); x.fillText(f.toFixed(f < 10 ? 1 : 0), 4, y + 4); }
  for (let i = 0; i <= 4; i++) { const s = sMax * i / 4; x.fillText(s.toFixed(0), X(s) - 6, h - 16); }
  x.fillText(t('dd.stroke'), Lm + pw - x.measureText(t('dd.stroke')).width, h - 2);
  x.save(); x.translate(12, T + 2); x.fillText(t('dd.force'), 0, 0); x.restore();
  // межа відриву для кожної витяжки (сходинки) і розділювачі витяжок
  x.strokeStyle = bad; x.setLineDash([6, 4]); x.lineWidth = 1.5;
  for (const st of res.stages) { const y = Y(st.Ftear / 1e3); x.beginPath(); x.moveTo(X(st.sOff), y); x.lineTo(X(st.sOff + st.sEnd), y); x.stroke(); }
  x.setLineDash([]);
  const s0 = res.stages[0]; x.fillStyle = bad; x.fillText(t('dd.tearLine'), Lm + 6, Y(s0.Ftear / 1e3) - 5);
  x.strokeStyle = grid; x.fillStyle = sup;
  res.stages.forEach(st => { if (st.sOff > 0) { x.beginPath(); x.moveTo(X(st.sOff), T); x.lineTo(X(st.sOff), T + ph); x.stroke(); } x.fillText(String(st.i), X(st.sOff) + 4, T + 12); });
  // крива
  const n = Math.min(res.curve.length, upto ?? res.curve.length);
  x.strokeStyle = acc; x.lineWidth = 2.5; x.beginPath();
  for (let i = 0; i < n; i++) { const p = res.curve[i], px = X(p.s), py = Y(p.F / 1e3); (i && res.curve[i - 1].draw === p.draw) ? x.lineTo(px, py) : x.moveTo(px, py); }
  x.stroke();
  if (res.tear && n >= res.curve.length) { x.fillStyle = bad; x.beginPath(); x.arc(X(res.tear.s), Y(res.tear.F / 1e3), 5, 0, 7); x.fill(); }
}

/** Будівля штампувальні ≈ 10×7 м: сталевий каркас, шедовий (пилкоподібний) дах із засклінням, кривошипний прес біля воріт */
function buildingModel() {
  const g = new THREE.Group();
  const wall = M('ddWall', 0x7b8a94), frame = M('ddFrame', 0x34495a), glass = M('ddGlass', 0x9fc4d8, { emissive: 0x24404f, emissiveIntensity: 0.3 });
  g.add(box(10.5, 0.3, 7.5, M('stoneDark', PAL.stoneDark)));
  g.add(box(10, 3.4, 7, wall, 0, 0.3));
  for (const x of [-5, -2.5, 0, 2.5, 5]) for (const z of [-3.5, 3.5]) g.add(box(0.25, 3.5, 0.25, frame, x, 0.3, z)); // колони каркаса
  g.add(box(10.2, 0.25, 7.2, frame, 0, 3.7));
  // шеди: три зуби, засклений крутий бік — на північ (−z)
  for (let i = 0; i < 3; i++) {
    const z0 = -3.5 + i * 7 / 3, dz = 7 / 3;
    const sh = new THREE.Shape([new THREE.Vector2(0, 0), new THREE.Vector2(dz, 0), new THREE.Vector2(0, 1.3)]);
    const geo = new THREE.ExtrudeGeometry(sh, { depth: 10, bevelEnabled: false }); geo.translate(0, 0, -5);
    const m = new THREE.Mesh(geo, M('roofDark', PAL.roofDark)); m.rotation.y = -Math.PI / 2; m.position.set(0, 3.95, z0); m.castShadow = true; g.add(m);
    const gl = box(9.8, 1.15, 0.06, glass, 0, 3.98, z0 + 0.04); gl.castShadow = false; g.add(gl);
  }
  // ворота і вікна
  g.add(box(2.8, 2.6, 0.12, M('ddDoor', 0x2c3a44), 2.2, 0.3, 3.56));
  windows(g, 10, 7, 1.7, 3, 'back');
  // кривошипний прес під навісом біля воріт, маховик крутиться при роботі
  const paint = M('ddPress', 0x2f6f5f);
  g.add(box(1.4, 0.4, 1.0, paint, -2.6, 0.3, 4.4));
  [-3.1, -2.1].forEach(x => g.add(box(0.28, 2.2, 0.8, paint, x, 0.7, 4.4)));
  g.add(box(1.5, 0.6, 1.0, paint, -2.6, 2.9, 4.4));
  const wheel = cyl(0.55, 0.55, 0.18, M('iron', PAL.iron), 0, 0, 0, 16);
  wheel.rotation.x = Math.PI / 2; wheel.position.set(-2.6, 3.2, 4.98); g.add(wheel);
  g.userData.wheel = wheel; g.userData.wheelAxis = 'y';
  // рулон листа і стос готових стаканів
  const coil = cyl(0.6, 0.6, 0.9, M('steel', PAL.steel, { metalness: 0.6, roughness: 0.4 }), 0, 0, 0, 16);
  coil.rotation.z = Math.PI / 2; coil.position.set(-4.3, 0.9, 4.5); g.add(coil);
  for (let i = 0; i < 5; i++) g.add(cyl(0.22, 0.2, 0.35, M('steel', PAL.steel), 0.4 + (i % 3) * 0.5, 0.3 + Math.floor(i / 3) * 0.36, 4.5, 10));
  return g;
}

const TX = {
  uk: {
    'dd.cup': 'Стакан', 'dd.blankD': 'Діаметр заготовки D, мм', 'dd.draws': 'Кількість витяжок', 'dd.m1': 'Коефіцієнт 1-ї витяжки m₁ = d₁/D',
    'dd.rd': 'Радіус матриці r_м, у товщинах t', 'dd.pBH': 'Тиск притискача p, МПа (перша витяжка; притискачі наступних налаштовано з тим самим запасом p/p_пр)', 'dd.betaMax': 'β_max (межа відриву)', 'dd.anneal': 'Проміжний відпал між витяжками', 'dd.speed': 'Швидкість пуансона, мм/с',
    'dd.Dreq': 'D за сталістю площі', 'dd.trim': 'припуск на обрізку', 'dd.betaTot': 'Загальне β = D/d', 'dd.draw': 'Витяжка',
    'dd.pReq': 'p_пр за Зібелем', 'dd.hAch': 'Висота із цієї заготовки', 'dd.stroke': 'Хід пуансона, мм', 'dd.force': 'Зусилля, кН',
    'dd.tearLine': 'межа відриву π·d·t·Rm', 'dd.betas': 'β по витяжках', 'dd.betaMax': 'Граничне β₁', 'dd.Fpeak': 'Макс. зусилля', 'dd.Ftear': 'Зусилля відриву дна',
    'dd.load': 'F / F_max', 'dd.q': 'p / p_пр', 'dd.mass': 'Маса заготовки', 'dd.rmat': 'Rm = {rm} МПа, r = {r}',
    'def.tear': 'Відрив дна у витяжці {n}: β = {beta}, зусилля {F} кН досягло межі π·d·t·Rm. Зменште β (більше витяжок), збільште r_м, змастіть, не перетискайте фланець.',
    'def.wrinkle': 'Гофри на фланці: тиск притискача {p} МПа < потрібного ≈ {req} МПа (Зібель).',
    'def.wrinkleScrap': 'Фланець зібрався в гофри і затягнувся у стінку: {p} МПа замало (треба ≈ {req} МПа). Брак.',
    'def.wallWrinkle': 'Гофри під радіусом матриці: r_м = {r}·t завеликий, лист там нічим не притиснутий.',
    'def.wallWrinkleScrap': 'Радіус матриці {r}·t — стінка пішла в складки. Брак. Беріть r_м ≈ 5…10·t.',
    'def.smallRadius': 'Малий радіус матриці ({r}·t < 4·t): задири, велике зусилля згину, ризик відриву.',
    'def.thinning': 'Робота біля межі: F = {pct}% від зусилля відриву — потоншення стінки біля дна, частина деталей рватиметься.',
    'def.short': 'Не вистачає висоти: із заготовки виходить {h} мм, а треба {req} мм. Збільште D.',
    'def.noTrim': 'Немає припуску на обрізку нерівного краю (≈ {dh} мм). Збільште D.',
    'def.rimCracks': 'Тріщини на краю: накопичена деформація {e} > {lim}. Потрібен проміжний відпал.',
    'def.galling': 'Без мастила: задири на матриці, подряпини на стаканах, швидкий знос інструмента.',
    'bld.stamp': 'Штампувальня', 'bdesc.stamp': 'Листове штампування і глибоке витягування: кривошипний прес, вирубні та витяжні штампи.'
  },
  en: {
    'dd.cup': 'Cup', 'dd.blankD': 'Blank diameter D, mm', 'dd.draws': 'Number of draws', 'dd.m1': 'First-draw ratio m₁ = d₁/D',
    'dd.rd': 'Die radius r_d, in thicknesses t', 'dd.pBH': 'Blank-holder pressure p, MPa (first draw; the redraw holders are set with the same margin p/p_req)', 'dd.betaMax': 'β_max (tearing limit)', 'dd.anneal': 'Intermediate annealing between draws', 'dd.speed': 'Punch speed, mm/s',
    'dd.Dreq': 'D from constant surface area', 'dd.trim': 'trim allowance', 'dd.betaTot': 'Total β = D/d', 'dd.draw': 'Draw',
    'dd.pReq': 'p_req (Siebel)', 'dd.hAch': 'Height from this blank', 'dd.stroke': 'Punch stroke, mm', 'dd.force': 'Force, kN',
    'dd.tearLine': 'tearing limit π·d·t·Rm', 'dd.betas': 'β per draw', 'dd.betaMax': 'Limiting β₁', 'dd.Fpeak': 'Peak force', 'dd.Ftear': 'Bottom tearing force',
    'dd.load': 'F / F_max', 'dd.q': 'p / p_req', 'dd.mass': 'Blank mass', 'dd.rmat': 'Rm = {rm} MPa, r = {r}',
    'def.tear': 'Bottom torn off in draw {n}: β = {beta}, force {F} kN reached the limit π·d·t·Rm. Lower β (more draws), larger r_d, lubricate, do not over-clamp the flange.',
    'def.wrinkle': 'Flange wrinkling: blank-holder pressure {p} MPa < required ≈ {req} MPa (Siebel).',
    'def.wrinkleScrap': 'The flange wrinkled and the folds were drawn into the wall: {p} MPa is far too low (need ≈ {req} MPa). Scrap.',
    'def.wallWrinkle': 'Wrinkles under the die radius: r_d = {r}·t is too large, the sheet is unsupported there.',
    'def.wallWrinkleScrap': 'Die radius {r}·t — the wall has folded. Scrap. Use r_d ≈ 5…10·t.',
    'def.smallRadius': 'Small die radius ({r}·t < 4·t): galling, high bending force, risk of tearing.',
    'def.thinning': 'Working close to the limit: F = {pct}% of the tearing force — wall thinning near the bottom, some parts will tear.',
    'def.short': 'Height not reached: the blank gives {h} mm, {req} mm required. Increase D.',
    'def.noTrim': 'No trim allowance for the uneven rim (≈ {dh} mm). Increase D.',
    'def.rimCracks': 'Rim cracks: accumulated strain {e} > {lim}. Intermediate annealing is required.',
    'def.galling': 'Dry drawing: galling on the die, scratched cups, rapid tool wear.',
    'bld.stamp': 'Stamping shop', 'bdesc.stamp': 'Sheet metal stamping and deep drawing: crank press, blanking and drawing dies.'
  },
  de: {
    'dd.cup': 'Napf', 'dd.blankD': 'Rondendurchmesser D, mm', 'dd.draws': 'Anzahl der Züge', 'dd.m1': 'Ziehverhältnis 1. Zug m₁ = d₁/D',
    'dd.rd': 'Ziehkantenradius r_M, in Blechdicken t', 'dd.pBH': 'Niederhalterdruck p, MPa (Erstzug; die Niederhalter der Weiterzüge mit derselben Reserve p/p_erf eingestellt)', 'dd.betaMax': 'β_max (Reißgrenze)', 'dd.anneal': 'Zwischenglühen zwischen den Zügen', 'dd.speed': 'Stempelgeschwindigkeit, mm/s',
    'dd.Dreq': 'D aus Oberflächengleichheit', 'dd.trim': 'Beschnittzugabe', 'dd.betaTot': 'Gesamt-β = D/d', 'dd.draw': 'Zug',
    'dd.pReq': 'p_erf nach Siebel', 'dd.hAch': 'Höhe aus dieser Ronde', 'dd.stroke': 'Stempelweg, mm', 'dd.force': 'Kraft, kN',
    'dd.tearLine': 'Bodenreißkraft π·d·t·Rm', 'dd.betas': 'β je Zug', 'dd.betaMax': 'Grenzziehverhältnis β₁', 'dd.Fpeak': 'Max. Ziehkraft', 'dd.Ftear': 'Bodenreißkraft',
    'dd.load': 'F / F_max', 'dd.q': 'p / p_erf', 'dd.mass': 'Rondenmasse', 'dd.rmat': 'Rm = {rm} MPa, r = {r}',
    'def.tear': 'Bodenreißer im {n}. Zug: β = {beta}, Ziehkraft {F} kN erreichte π·d·t·Rm. β verringern (mehr Züge), r_M vergrößern, schmieren, Flansch nicht überklemmen.',
    'def.wrinkle': 'Falten 1. Art im Flansch: Niederhalterdruck {p} MPa < erforderlich ≈ {req} MPa (Siebel).',
    'def.wrinkleScrap': 'Der Flansch hat Falten geworfen, sie wurden in die Zarge gezogen: {p} MPa viel zu wenig (≈ {req} MPa nötig). Ausschuss.',
    'def.wallWrinkle': 'Falten 2. Art unter der Ziehkante: r_M = {r}·t zu groß, das Blech liegt dort frei.',
    'def.wallWrinkleScrap': 'Ziehkantenradius {r}·t — die Zarge hat Falten geworfen. Ausschuss. r_M ≈ 5…10·t wählen.',
    'def.smallRadius': 'Kleiner Ziehkantenradius ({r}·t < 4·t): Kaltaufschweißungen, hohe Biegekraft, Reißgefahr.',
    'def.thinning': 'Nahe der Grenze: F = {pct}% der Bodenreißkraft — Ausdünnung am Boden, ein Teil der Näpfe reißt.',
    'def.short': 'Höhe nicht erreicht: die Ronde ergibt {h} mm, gefordert {req} mm. D vergrößern.',
    'def.noTrim': 'Keine Beschnittzugabe für den ungleichmäßigen Rand (≈ {dh} mm). D vergrößern.',
    'def.rimCracks': 'Randrisse: Formänderung {e} > {lim}. Zwischenglühen nötig.',
    'def.galling': 'Trocken gezogen: Kaltaufschweißungen am Ziehring, verkratzte Näpfe, schneller Werkzeugverschleiß.',
    'bld.stamp': 'Stanzerei', 'bdesc.stamp': 'Blechumformung und Tiefziehen: Kurbelpresse, Schneid- und Ziehwerkzeuge.'
  }
};

const ML = (uk, en, de) => ({ uk, en, de });

const CONTENT = {
  id: 'proc-deepdrawing',
  title: ML('Глибоке витягування', 'Deep drawing', 'Tiefziehen'),
  research: [
    { id: 'stamping', cost: 25, money: 800, name: ML('Листове штампування', 'Sheet metal forming', 'Blechumformung'),
      desc: ML('Дозволяє збудувати штампувальню: вирубування круглих заготовок і глибоке витягування за одну операцію.',
        'Allows building a stamping shop: blanking of round blanks and single-stage deep drawing.',
        'Erlaubt den Bau einer Stanzerei: Ronden schneiden und Tiefziehen im Erstzug.') },
    { id: 'redraw', cost: 15, money: 500, req: 'stamping', name: ML('Повторне витягування', 'Redrawing', 'Weiterzug'),
      desc: ML('Штампи для 2–4 витяжок (притискач-гільза) і проміжний відпал. Відкриває замовлення на глибокі стакани h > 0,7·d.',
        'Dies for 2–4 draws (sleeve blank holder) and intermediate annealing. Unlocks orders for deep cups h > 0.7·d.',
        'Werkzeuge für 2–4 Züge (Hülsenniederhalter) und Zwischenglühen. Schaltet Aufträge für tiefe Näpfe h > 0,7·d frei.') }
  ],
  orders: [
    { id: 'dd-cans', process: 'deepdrawing', material: 'dc04', qty: 150, price: 9, days: 4, rep: 4, know: 8,
      client: ML('Консервний завод', 'Cannery', 'Konservenfabrik'),
      title: ML('Корпуси банок ⌀73 × 52 мм', 'Can bodies ⌀73 × 52 mm', 'Dosenrümpfe ⌀73 × 52 mm'),
      deepdrawing: { d: 73, h: 52, t: 0.5 } },
    { id: 'dd-al-pots', process: 'deepdrawing', material: 'al', qty: 80, price: 19, days: 5, rep: 5, know: 10,
      client: ML('Посудна артіль', 'Cookware workshop', 'Geschirrmanufaktur'),
      title: ML('Алюмінієві каструльки ⌀100 × 60 мм', 'Aluminium saucepans ⌀100 × 60 mm', 'Aluminium-Kochtöpfe ⌀100 × 60 mm'),
      deepdrawing: { d: 100, h: 60, t: 1.2 } },
    { id: 'dd-filter', process: 'deepdrawing', material: 'dc04', qty: 80, price: 24, days: 6, rep: 6, know: 12,
      client: ML('Тракторний завод', 'Tractor plant', 'Traktorenwerk'),
      title: ML('Корпуси масляних фільтрів ⌀76 × 110 мм', 'Oil-filter housings ⌀76 × 110 mm', 'Ölfiltergehäuse ⌀76 × 110 mm'),
      deepdrawing: { d: 76, h: 110, t: 0.8 }, requires: 'redraw' },
    { id: 'dd-cu-caps', process: 'deepdrawing', material: 'cu', qty: 200, price: 11, days: 6, rep: 6, know: 12,
      client: ML('Радіозавод', 'Radio factory', 'Radiowerk'),
      title: ML('Мідні ковпачки ⌀20 × 30 мм', 'Copper caps ⌀20 × 30 mm', 'Kupferkappen ⌀20 × 30 mm'),
      deepdrawing: { d: 20, h: 30, t: 0.5 }, requires: 'redraw' }
  ],
  articles: [
    { id: 'dd-ldr', title: ML('Коефіцієнт витягування і відрив дна', 'Drawing ratio and bottom tearing', 'Ziehverhältnis und Bodenreißer'),
      formula: { uk: 'D = √(d² + 4·d·h);  β = D/d ≤ β_max;  F = π·d·t·[1,1·k̄f·ln(D/d)·e^{μπ/2} + …] < π·d·t·Rm', en: 'D = √(d² + 4·d·h);  β = D/d ≤ β_max;  F = π·d·t·[1.1·k̄f·ln(D/d)·e^{μπ/2} + …] < π·d·t·Rm', de: 'D = √(d² + 4·d·h);  β = D/d ≤ β_max;  F = π·d·t·[1,1·kfm·ln(D/d)·e^{μπ/2} + …] < π·d·t·Rm' },
      body: ML(
        'Діаметр плоскої заготовки знаходять зі сталості площі поверхні: для стакана без фланця D = √(d² + 4·d·h) плюс припуск на обрізку нерівного краю. Пуансон тягне фланець у матрицю через стінку стакана, тому зусилля витягування не може перевищити міцність стінки біля дна F_max = π·d·t·Rm — інакше дно відривається. Зусилля за Зібелем зростає з ln β, з тертям (множник e^{μπ/2} на радіусі матриці) і зі згином на радіусі матриці (t/2r_м). Тому граничне β_max ≈ 1,9…2,3 залежить від матеріалу (більший коефіцієнт анізотропії r — більше β), мастила, радіуса матриці (оптимум ≈ 5…10·t) і відносної товщини t/D. У вітчизняних довідниках замість β задають m = d/D ≥ 0,5…0,55.',
        'The blank diameter follows from constant surface area: for a cup without flange D = √(d² + 4·d·h) plus a trim allowance for the uneven rim. The punch pulls the flange into the die through the cup wall, so the drawing force cannot exceed the wall strength near the bottom F_max = π·d·t·Rm — otherwise the bottom tears off. Siebel\'s force grows with ln β, with friction (factor e^{μπ/2} at the die radius) and with bending at the die radius (t/2r_d). Hence the limiting ratio β_max ≈ 1.9…2.3 depends on the material (higher normal anisotropy r — higher β), lubrication, die radius (optimum ≈ 5…10·t) and relative thickness t/D. Eastern-European handbooks use m = d/D ≥ 0.5…0.55 instead of β.',
        'Der Rondendurchmesser folgt aus der Oberflächengleichheit: für einen Napf ohne Flansch D = √(d² + 4·d·h) plus Beschnittzugabe. Der Stempel zieht den Flansch über die Zarge in den Ziehring, daher darf die Ziehkraft die Bodenreißkraft F_max = π·d·t·Rm nicht erreichen. Die Ziehkraft nach Siebel wächst mit ln β, mit der Reibung (Faktor e^{μπ/2} an der Ziehkante) und mit der Biegung an der Ziehkante (t/2r_M). Daher hängt das Grenzziehverhältnis β_max ≈ 1,9…2,3 vom Werkstoff (größere senkrechte Anisotropie r — größeres β), der Schmierung, dem Ziehkantenradius (Optimum ≈ 5…10·t) und der relativen Blechdicke t/D ab.'),
      quiz: { q: ML('Що станеться, якщо β більше за граничне?', 'What happens if β exceeds the limit?', 'Was passiert, wenn β das Grenzziehverhältnis überschreitet?'),
        options: [ML('Утворяться гофри на фланці', 'The flange wrinkles', 'Der Flansch wirft Falten'), ML('Відірветься дно стакана', 'The cup bottom tears off', 'Der Napfboden reißt ab'), ML('Стакан вийде нижчим', 'The cup comes out lower', 'Der Napf wird niedriger')], answer: 1 } },
    { id: 'dd-blankholder', title: ML('Притискач: між гофрами і відривом', 'Blank holder: between wrinkles and tearing', 'Niederhalter: zwischen Falten und Reißer'),
      formula: { uk: 'p = (2…3)·10⁻³·[(β−1)³ + d/(200·t)]·Rm', en: 'p = (2…3)·10⁻³·[(β−1)³ + d/(200·t)]·Rm', de: 'p = (2…3)·10⁻³·[(β−1)³ + d/(200·s₀)]·Rm' },
      body: ML(
        'У фланці діють тангенціальні напруження стиску, тому тонкий лист втрачає стійкість і збирається в гофри (гофри першого роду). Притискач не дає йому вигинатися. Потрібний тиск за Зібелем p = (2…3)·10⁻³·[(β−1)³ + d/(200·t)]·Rm: він зростає з β і для тонкого листа. Замалий тиск — гофри; завеликий — сила тертя 2·μ·F_пр додається до зусилля витягування, і дно відривається. Якщо радіус матриці завеликий (> 10…12·t), лист під ним нічим не притиснутий і утворює гофри другого роду на стінці.',
        'Tangential compressive stresses act in the flange, so a thin sheet buckles and wrinkles (wrinkles of the first kind). The blank holder prevents this. Siebel\'s required pressure p = (2…3)·10⁻³·[(β−1)³ + d/(200·t)]·Rm grows with β and for thin sheet. Too little pressure — wrinkles; too much — the friction force 2·μ·F_BH adds to the drawing force and the bottom tears off. If the die radius is too large (> 10…12·t), the sheet under it is unsupported and wrinkles of the second kind appear on the wall.',
        'Im Flansch wirken tangentiale Druckspannungen, daher knickt dünnes Blech aus und wirft Falten 1. Art. Der Niederhalter verhindert das. Der erforderliche Druck nach Siebel p = (2…3)·10⁻³·[(β−1)³ + d/(200·t)]·Rm steigt mit β und bei dünnem Blech. Zu wenig Druck — Falten; zu viel — die Reibkraft 2·μ·F_N addiert sich zur Ziehkraft, der Boden reißt. Ist der Ziehkantenradius zu groß (> 10…12·t), liegt das Blech darunter frei und es entstehen Falten 2. Art in der Zarge.'),
      quiz: { q: ML('Що буде при замалому тиску притискача?', 'What happens if the blank-holder pressure is too low?', 'Was passiert bei zu geringem Niederhalterdruck?'),
        options: [ML('Відрив дна', 'Bottom tearing', 'Bodenreißer'), ML('Пружинення стінки', 'Wall springback', 'Rückfederung der Zarge'), ML('Гофри на фланці', 'Flange wrinkling', 'Falten im Flansch')], answer: 2 } },
    { id: 'dd-redraw', title: ML('Повторні витяжки і відпал', 'Redrawing and annealing', 'Weiterzug und Zwischenglühen'),
      formula: { uk: 'm₁ ≈ 0,50…0,55;  m₂, m₃… ≈ 0,75…0,82;  β_заг = β₁·β₂·…·β_n', en: 'm₁ ≈ 0.50…0.55;  m₂, m₃… ≈ 0.75…0.82;  β_total = β₁·β₂·…·β_n', de: 'm₁ ≈ 0,50…0,55;  m₂, m₃… ≈ 0,75…0,82;  β_ges = β₁·β₂·…·β_n' },
      body: ML(
        'Глибокий стакан (h > 0,7·d) за одну операцію не витягнути: загальне β розбивають на кілька витяжок, β_заг = β₁·β₂·…. Перша витяжка допускає m₁ ≈ 0,5…0,55, а наступні лише m ≈ 0,75…0,82 (β ≈ 1,2…1,35). Причина: метал стінки вже зміцнений наклепом і потребує більшого зусилля, лист двічі перегинається на радіусах, а рветься дно по незміцненій і потоншеній зоні колишнього радіуса пуансона. Проміжний рекристалізаційний відпал знімає наклеп і дозволяє більше β у наступній витяжці — це особливо важливо для міді й латуні з сильним зміцненням. Довідкові m₁, m₂ (Романовський) — робочі значення із запасом; β_max на панелі — межа відриву, вона на 5…20 % вища.',
        'A deep cup (h > 0.7·d) cannot be drawn in one operation: the total β is split into several draws, β_tot = β₁·β₂·…. The first draw allows m₁ ≈ 0.5…0.55, the following ones only m ≈ 0.75…0.82 (β ≈ 1.2…1.35). The reason: the wall metal is already work-hardened and needs more force, the sheet is bent twice at the radii, while the bottom tears in the unhardened, thinned zone of the former punch radius. Intermediate recrystallisation annealing removes work hardening and allows a larger β in the next draw — especially important for strongly hardening copper and brass. Handbook m₁, m₂ are working values with a safety margin; β_max on the panel is the tearing limit, 5–20% higher.',
        'Ein tiefer Napf (h > 0,7·d) lässt sich nicht in einem Zug herstellen: das Gesamt-β wird auf mehrere Züge verteilt, β_ges = β₁·β₂·…. Der Erstzug erlaubt m₁ ≈ 0,5…0,55, die Weiterzüge nur m ≈ 0,75…0,82 (β ≈ 1,2…1,35). Grund: die Zarge ist bereits kaltverfestigt und erfordert mehr Kraft, das Blech wird an zwei Radien gebogen, der Boden reißt aber in der unverfestigten, ausgedünnten Zone des früheren Stempelradius. Zwischenglühen baut die Verfestigung ab und erlaubt ein größeres β im nächsten Zug — besonders wichtig für stark verfestigendes Kupfer und Messing. Die Tabellenwerte m₁, m₂ sind Arbeitswerte mit Reserve; β_max im Bedienfeld ist die Reißgrenze und liegt 5…20 % höher.'),
      quiz: { q: ML('Чому коефіцієнт повторної витяжки m₂ більший (β менше), ніж першої?', 'Why is the redraw ratio m₂ larger (β smaller) than in the first draw?', 'Warum ist m₂ im Weiterzug größer (β kleiner) als im Erstzug?'),
        options: [ML('Пуансон менший і тому слабший', 'The punch is smaller and therefore weaker', 'Der Stempel ist kleiner und daher schwächer'), ML('Мастило вигоряє після першої витяжки', 'The lubricant burns off after the first draw', 'Der Schmierstoff verbrennt nach dem Erstzug'),
          ML('Стінка зміцнена наклепом, а рветься незміцнена потоншена зона дна', 'The wall is work-hardened, but the unhardened thinned bottom zone tears', 'Die Zarge ist verfestigt, es reißt aber die unverfestigte, ausgedünnte Bodenzone')], answer: 2 } }
  ]
};

export default {
  id: 'deepdrawing',
  building: 'stamp',
  unit: 'pc',
  cycle: 0.5, // реальних секунд (при 1×) на один стакан у серії
  name: ML('Глибоке витягування', 'Deep drawing', 'Tiefziehen'),

  defaults(tpl) {
    const o = tpl.deepdrawing;
    return { material: tpl.material, d: o.d, h: o.h, t: o.t, D: Math.round(blankDiameter(o.d, o.h, o.t)),
      draws: 1, m1: 0.55, rdT: 6, pBH: 1.0, lube: 'dry', anneal: false, v: 100 };
  },

  controls(p, tpl, game) {
    const rd = game.has('redraw');
    if (!rd) { p.draws = 1; p.anneal = false; }
    if (p.draws === 1) p.anneal = false;
    const pv = preview(p), sh = sheetOf(p.material);
    const dRange = [Math.floor(pv.Dreq * 0.85), Math.ceil(pv.Dreq * 1.25)];
    p.D = Math.min(dRange[1], Math.max(dRange[0], p.D));
    const plan = pv.rows.map(r => `${t('dd.draw')} ${r.i}: β = <b class="${r.beta > r.betaMax ? 'bad' : ''}">${f2(r.beta)}</b> (m = ${f2(r.m)}) · ${t('dd.betaMax')} ≈ ${f2(r.betaMax)}`);
    const q = p.pBH / pv.pReq;
    return [
      { type: 'spec', lines: [
        `${t('dd.cup')}: <b>⌀${p.d} × ${p.h} mm</b>, t = ${p.t} mm · <span class="muted">${t('dd.rmat', { rm: sh.uts, r: sh.r })}</span>`,
        `${t('dd.Dreq')}: <span class="hl">D ≈ ${pv.Dreq.toFixed(1)} mm</span> <span class="muted">(${t('dd.trim')} ${pv.dh} mm)</span>`,
        `${t('dd.hAch')}: <b class="${pv.hAch < p.h ? 'bad' : ''}">${pv.hAch.toFixed(1)} mm</b> · ${t('dd.betaTot')} = <b>${f2(p.D / (p.d + p.t))}</b>`,
        ...plan,
        `${t('dd.pReq')}: <b>${pv.pReq.toFixed(2)} MPa</b> · ${t('dd.q')} = <b class="${q < DD.qWrinkle ? 'bad' : ''}">${f2(q)}</b>`] },
      { type: 'range', name: 'D', label: t('dd.blankD'), min: dRange[0], max: dRange[1], step: 0.5, live: true },
      { type: 'seg', name: 'draws', label: t('dd.draws'), options: [1, 2, 3, 4].map(n => [n, String(n), n > 1 && !rd]) },
      p.draws > 1 ? { type: 'range', name: 'm1', label: t('dd.m1'), min: 0.40, max: 0.90, step: 0.01 } : null,
      { type: 'range', name: 'rdT', label: t('dd.rd'), min: 2, max: 16, step: 1, unit: '·t' },
      { type: 'range', name: 'pBH', label: t('dd.pBH'), min: 0.1, max: 6, step: 0.05 },
      { type: 'seg', name: 'lube', label: t('lube'), options: Object.entries(LUBRICANTS).filter(([, l]) => !l.wireOnly).map(([k, l]) => [k, L(l.name), l.research && !game.has(l.research)]) },
      { type: 'seg', name: 'anneal', label: t('dd.anneal'), options: [[false, '—'], [true, '✓', !rd || p.draws === 1]] },
      { type: 'range', name: 'v', label: t('dd.speed'), min: 20, max: 300, step: 10 }
    ].filter(Boolean);
  },

  simulate: (p) => simulateDeepDrawing(p),
  View: DeepDrawingView,
  chart(cv, res, upto) { chartForce(cv, res, upto); },

  economics(res) {
    return { unitCost: res.metalCost + res.energyCost + res.toolWear + res.handling, coalPerUnit: res.coalKg, scrapRate: res.scrapRate, trialCost: res.metalCost };
  },

  kv(res) {
    const lim = res.stages.reduce((a, s) => (s.Fpeak / s.Ftear > a.Fpeak / a.Ftear ? s : a));
    return [[t('dd.betas'), res.betas.map(f2).join(' → ')], [t('dd.Fpeak'), (res.Fpeak / 1e3).toFixed(1) + ' kN'],
      [t('dd.Ftear') + ` (${t('dd.draw')} ${lim.i})`, (lim.Ftear / 1e3).toFixed(1) + ' kN'], [t('dd.load'), Math.round(res.loadMax * 100) + '%'],
      [t('dd.q'), f2(res.q)], ['D / h', `${res.D} / ${res.hAch.toFixed(1)} mm`], [t('dd.mass'), (res.massKg * 1000).toFixed(0) + ' g'],
      ...(res.coalKg ? [[t('coal'), res.coalKg.toFixed(3) + ' kg']] : [])];
  },

  orderSpec(tpl) {
    const o = tpl.deepdrawing;
    return [`⌀${o.d} × ${o.h} mm`, `t = ${o.t} mm`, `D ≈ ${blankDiameter(o.d, o.h, o.t).toFixed(0)} mm`];
  },

  validate(o) {
    const x = o.deepdrawing || {};
    if (!(x.d >= 5 && x.h > 0 && x.t >= 0.1 && x.t <= x.d / 8)) throw new Error('deepdrawing: d ≥ 5, h > 0, 0.1 ≤ t ≤ d/8');
    if (!MATERIALS[o.material] || !sheetOf(o.material)) throw new Error('deepdrawing: material');
  },

  product(tpl) { return { shape: 'cup', d: tpl.deepdrawing.d, h: tpl.deepdrawing.h }; },
  buildingModel,
  texts: TX,
  content: CONTENT
};
