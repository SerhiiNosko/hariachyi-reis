// Іскрова проба: гравець шліфує пруток із партії та еталонні прутки на подвійному точилі й називає марку сталі.
// Модель картини іскор — src/sim/sparks.js (джерела правил там). Тут — 2D-полотно з адитивним змішуванням,
// керування, звук і пояснення. Оверлей створюється динамічно й прибирається повністю при закритті.
import { t, L, extend, onLang } from '../i18n.js';
import { MATERIALS } from '../sim/materials.js';
import { SUPPLIERS } from '../supply.js';
import { SparkStream, gradeProfile, sparkGrades, sparkTraits, sparkSimilarity, sparkDistance, REF_EXTRA } from '../sim/sparks.js';

export const SPARK_TEXTS = {
  uk: {
    'sp.title': 'Іскрова проба',
    'sp.lot': 'Партія №{n} (заявлено: {m})',
    'sp.lotMeta': '{kg} кг · постачальник: {s}',
    'sp.unknown': 'Партія №{n}',
    'sp.ref': 'Еталон: {m}',
    'sp.grind': 'Притиснути до круга',
    'sp.refSet': 'Набір еталонів — затисніть, щоб шліфувати',
    'sp.lockRef': 'Шліфувати еталон постійно (для порівняння поруч)',
    'sp.pressure': 'Притискання',
    'sp.pLo': 'легко', 'sp.pHi': 'сильно',
    'sp.answer': 'Висновок: марка металу партії',
    'sp.confirm': 'Записати висновок',
    'sp.lab': 'Віддати на хіманаліз',
    'sp.help': 'Пробіл — пруток партії (лівий круг), R — еталон (правий круг). Тисніть однаково — інакше пучки не порівняти.',
    'sp.legendT': 'На що дивитися',
    'sp.lg.len': '<b>Довжина пучка.</b> Що більше вуглецю та легувальних (Cr, Ni, W), то коротший пучок.',
    'sp.lg.col': '<b>Колір.</b> Солом’яно-жовтий — маловуглецева сталь; світлий, білуватий — більше вуглецю; оранжевий — хром; темно-червоний — аустенітна Cr-Ni або вольфрамова сталь.',
    'sp.lg.burst': '<b>Зірочки (вибухи вуглецю).</b> Поодинокі прості розвилки біля кінця — до ≈0,2 % C; багато зірочок — ≈0,45 % C; густий кущ із розгалуженнями 2–3-го порядку — 0,6 % C і більше. Mn дає яскраві віяла ближче до круга; Si і Cr гасять зірочки.',
    'sp.lg.ends': '<b>Кінці променів.</b> Нікель — роздвоєні «язички»; молібден — відокремлені наконечники.',
    'sp.lg.nonfe': '<b>Кольорові метали</b> (мідь, алюміній) не іскрять; алюміній ще й засалює круг.',
    'sp.lg.tip': 'Шліфуйте чистий метал, а не окалину: зневуглецьований шар дає хибну картину. Іскрова проба — сортування, точну марку встановлює лише хіманаліз.',
    'sp.len.long': 'довгі прямі промені', 'sp.len.mid': 'промені середньої довжини', 'sp.len.short': 'короткі промені',
    'sp.col.straw': 'солом’яно-жовті', 'sp.col.white': 'світлі, білуваті', 'sp.col.orange': 'оранжеві', 'sp.col.red': 'темно-червоні',
    'sp.b.none': 'зірочок майже немає', 'sp.b.few': 'поодинокі прості розвилки біля кінця', 'sp.b.many': 'багато зірочок', 'sp.b.dense': 'густий кущ розгалужених зірочок (2–3-й порядок)',
    'sp.vol.big': 'густий пучок', 'sp.vol.mid': 'помірний пучок', 'sp.vol.small': 'слабкий, рідкий пучок',
    'sp.tongue': 'на кінцях — роздвоєні «язички» (нікель)',
    'sp.spear': 'відокремлені наконечники (молібден)',
    'sp.none': 'іскор немає — це кольоровий метал',
    'sp.loads': 'іскор немає, круг засалюється — алюмінієвий сплав',
    'sp.noneCu': 'іскор немає, круг чистий, стружка червона — мідь',
    'sp.desc': '{vol}, {len}, {col}; {bursts}',
    'sp.right': 'Правильно: це {a}.',
    'sp.wrong': 'Ні: це {a}, а не {g}.',
    'sp.inLot': 'У партії: {d}.',
    'sp.inGuess': 'Для «{g}» було б: {d}.',
    'sp.mixup': 'Заявлено «{m}» — це пересортиця! Партію треба повернути або перемаркувати.',
    'sp.matches': 'Партія відповідає документам.',
    'sp.similar': 'Схожість картин іскор вашої відповіді й партії: {v} %',
    'sp.hard': 'Ці марки за іскрою відрізняються мало (напр. 40Х і 45: хром лише трохи вкорочує пучок, робить його оранжевішим і гасить частину зірочок). Сумнівно — віддайте на хіманаліз.',
    'sp.loaded': 'Круг засалився алюмінієм: пучки сталі слабшають, доки круг не прочиститься.',
    'sp.noSpark': 'Іскор немає.',
    'sp.pick': 'Спершу оберіть марку.',
    'sp.grindFirst': 'Спершу пошліфуйте пруток із партії.',
    'sp.skipped': 'Пробу передано в лабораторію.'
  },
  en: {
    'sp.title': 'Spark test',
    'sp.lot': 'Lot #{n} (declared: {m})',
    'sp.lotMeta': '{kg} kg · supplier: {s}',
    'sp.unknown': 'Lot #{n}',
    'sp.ref': 'Reference: {m}',
    'sp.grind': 'Press against the wheel',
    'sp.refSet': 'Reference set — hold to grind',
    'sp.lockRef': 'Keep grinding the reference (side-by-side)',
    'sp.pressure': 'Pressure',
    'sp.pLo': 'light', 'sp.pHi': 'hard',
    'sp.answer': 'Verdict: grade of the lot',
    'sp.confirm': 'Record verdict',
    'sp.lab': 'Send to the lab',
    'sp.help': 'Space — lot bar (left wheel), R — reference bar (right wheel). Press equally hard, or the streams cannot be compared.',
    'sp.legendT': 'What to look at',
    'sp.lg.len': '<b>Stream length.</b> More carbon and alloying (Cr, Ni, W) — a shorter stream.',
    'sp.lg.col': '<b>Colour.</b> Straw-yellow — low-carbon steel; light, whitish — more carbon; orange — chromium; dull red — austenitic Cr-Ni or tungsten steel.',
    'sp.lg.burst': '<b>Bursts (carbon stars).</b> A few simple forks near the end — up to ≈0.2 % C; many stars — ≈0.45 % C; a dense bush with 2nd–3rd order branching — 0.6 % C and more. Mn gives bright fans close to the wheel; Si and Cr suppress bursts.',
    'sp.lg.ends': '<b>Line ends.</b> Nickel — forked “tongues”; molybdenum — detached spearheads.',
    'sp.lg.nonfe': '<b>Non-ferrous metals</b> (copper, aluminium) give no sparks; aluminium also loads the wheel.',
    'sp.lg.tip': 'Grind clean metal, not scale: a decarburised skin gives a false picture. A spark test sorts metal; only chemical analysis fixes the exact grade.',
    'sp.len.long': 'long straight lines', 'sp.len.mid': 'medium-length lines', 'sp.len.short': 'short lines',
    'sp.col.straw': 'straw-yellow', 'sp.col.white': 'light, whitish', 'sp.col.orange': 'orange', 'sp.col.red': 'dull red',
    'sp.b.none': 'almost no bursts', 'sp.b.few': 'a few simple forks near the end', 'sp.b.many': 'many bursts', 'sp.b.dense': 'a dense bush of branched bursts (2nd–3rd order)',
    'sp.vol.big': 'a full stream', 'sp.vol.mid': 'a moderate stream', 'sp.vol.small': 'a thin, sparse stream',
    'sp.tongue': 'forked “tongues” at the ends (nickel)',
    'sp.spear': 'detached spearheads (molybdenum)',
    'sp.none': 'no sparks — a non-ferrous metal',
    'sp.loads': 'no sparks, the wheel gets loaded — aluminium alloy',
    'sp.noneCu': 'no sparks, the wheel stays clean, red swarf — copper',
    'sp.desc': '{vol}, {len}, {col}; {bursts}',
    'sp.right': 'Correct: it is {a}.',
    'sp.wrong': 'No: it is {a}, not {g}.',
    'sp.inLot': 'The lot shows {d}.',
    'sp.inGuess': 'For “{g}” you would see {d}.',
    'sp.mixup': 'Declared as “{m}” — a mixed-up grade! Return the lot or relabel it.',
    'sp.matches': 'The lot matches its papers.',
    'sp.similar': 'Similarity of your answer’s spark picture to the lot: {v} %',
    'sp.hard': 'These grades differ little in the spark test (e.g. 40Kh and C45: chromium only slightly shortens the stream, makes it more orange and suppresses some bursts). If in doubt, send it to the lab.',
    'sp.loaded': 'The wheel is loaded with aluminium: steel streams are weaker until it cleans itself.',
    'sp.noSpark': 'No sparks.',
    'sp.pick': 'Choose a grade first.',
    'sp.grindFirst': 'Grind the lot bar first.',
    'sp.skipped': 'Sample sent to the lab.'
  },
  de: {
    'sp.title': 'Funkenprobe',
    'sp.lot': 'Los Nr. {n} (deklariert: {m})',
    'sp.lotMeta': '{kg} kg · Lieferant: {s}',
    'sp.unknown': 'Los Nr. {n}',
    'sp.ref': 'Vergleichsprobe: {m}',
    'sp.grind': 'An die Scheibe drücken',
    'sp.refSet': 'Vergleichssatz — gedrückt halten zum Schleifen',
    'sp.lockRef': 'Vergleichsprobe dauernd schleifen (nebeneinander)',
    'sp.pressure': 'Anpressdruck',
    'sp.pLo': 'leicht', 'sp.pHi': 'stark',
    'sp.answer': 'Befund: Werkstoff des Loses',
    'sp.confirm': 'Befund eintragen',
    'sp.lab': 'Ins Labor geben',
    'sp.help': 'Leertaste — Stab aus dem Los (linke Scheibe), R — Vergleichsstab (rechte Scheibe). Gleich stark andrücken, sonst sind die Garben nicht vergleichbar.',
    'sp.legendT': 'Worauf achten',
    'sp.lg.len': '<b>Länge der Garbe.</b> Mehr Kohlenstoff und Legierung (Cr, Ni, W) — kürzere Garbe.',
    'sp.lg.col': '<b>Farbe.</b> Strohgelb — kohlenstoffarmer Stahl; hell, weißlich — mehr Kohlenstoff; orange — Chrom; dunkelrot — austenitischer CrNi- oder Wolframstahl.',
    'sp.lg.burst': '<b>Sternchen (Kohlenstoffexplosionen).</b> Wenige einfache Gabelungen am Ende — bis ≈0,2 % C; viele Sternchen — ≈0,45 % C; dichter Busch mit Verästelung 2.–3. Ordnung — ab 0,6 % C. Mn gibt helle Fächer nahe der Scheibe; Si und Cr unterdrücken die Sternchen.',
    'sp.lg.ends': '<b>Strahlenenden.</b> Nickel — gegabelte „Zungen“; Molybdän — abgesetzte Speerspitzen.',
    'sp.lg.nonfe': '<b>NE-Metalle</b> (Kupfer, Aluminium) funken nicht; Aluminium setzt die Scheibe zu.',
    'sp.lg.tip': 'Blankes Metall schleifen, nicht den Zunder: eine entkohlte Randschicht täuscht. Die Funkenprobe sortiert; die genaue Sorte liefert nur die chemische Analyse.',
    'sp.len.long': 'lange gerade Strahlen', 'sp.len.mid': 'mittellange Strahlen', 'sp.len.short': 'kurze Strahlen',
    'sp.col.straw': 'strohgelb', 'sp.col.white': 'hell, weißlich', 'sp.col.orange': 'orange', 'sp.col.red': 'dunkelrot',
    'sp.b.none': 'fast keine Sternchen', 'sp.b.few': 'wenige einfache Gabelungen am Ende', 'sp.b.many': 'viele Sternchen', 'sp.b.dense': 'dichter Busch verästelter Sternchen (2.–3. Ordnung)',
    'sp.vol.big': 'volle Garbe', 'sp.vol.mid': 'mittlere Garbe', 'sp.vol.small': 'schwache, dünne Garbe',
    'sp.tongue': 'gegabelte „Zungen“ an den Enden (Nickel)',
    'sp.spear': 'abgesetzte Speerspitzen (Molybdän)',
    'sp.none': 'keine Funken — ein NE-Metall',
    'sp.loads': 'keine Funken, die Scheibe setzt sich zu — Aluminiumlegierung',
    'sp.noneCu': 'keine Funken, Scheibe bleibt sauber, rote Späne — Kupfer',
    'sp.desc': '{vol}, {len}, {col}; {bursts}',
    'sp.right': 'Richtig: das ist {a}.',
    'sp.wrong': 'Nein: das ist {a}, nicht {g}.',
    'sp.inLot': 'Im Los: {d}.',
    'sp.inGuess': 'Bei „{g}“ wäre es: {d}.',
    'sp.mixup': 'Deklariert als „{m}“ — Werkstoffverwechslung! Los zurückgeben oder umzeichnen.',
    'sp.matches': 'Das Los entspricht den Papieren.',
    'sp.similar': 'Ähnlichkeit des Funkenbilds Ihrer Antwort mit dem Los: {v} %',
    'sp.hard': 'Diese Sorten unterscheiden sich im Funkenbild kaum (z. B. 41Cr4 und C45: Chrom verkürzt die Garbe nur etwas, färbt sie oranger und unterdrückt einen Teil der Sternchen). Im Zweifel ins Labor.',
    'sp.loaded': 'Die Scheibe ist mit Aluminium zugesetzt: Stahlgarben sind schwächer, bis sie sich freischleift.',
    'sp.noSpark': 'Keine Funken.',
    'sp.pick': 'Zuerst eine Sorte wählen.',
    'sp.grindFirst': 'Zuerst den Stab aus dem Los schleifen.',
    'sp.skipped': 'Probe ins Labor gegeben.'
  }
};
extend(SPARK_TEXTS);

const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);
const ORDER = ['st3', 'dc04', 'st45', 's65g', 'st40x', 'ss321', 'cu', 'al'];
const BAR_COLORS = { cu: '#c8794a', al: '#c9ccd0', ss321: '#a9adb2' };

/** Назва марки (повна) і коротка (без пояснення в дужках) */
export const gradeName = id => L(MATERIALS[id]?.name || REF_EXTRA[id]?.name) || id;
export const gradeShort = id => gradeName(id).replace(/\s*\(.*?\)\s*/g, ' ').trim();

/** Словесний опис картини іскор марки (для пояснень) */
export function describe(id) {
  const p = gradeProfile(id), tr = sparkTraits(p);
  if (tr.none) return t(tr.loads ? 'sp.loads' : p.base === 'Cu' ? 'sp.noneCu' : 'sp.none');
  let s = t('sp.desc', { vol: t('sp.vol.' + tr.vol), len: t('sp.len.' + tr.len), col: t('sp.col.' + tr.col), bursts: t('sp.b.' + tr.bursts) });
  if (tr.tongue) s += '; ' + t('sp.tongue');
  if (tr.spear) s += '; ' + t('sp.spear');
  return s;
}

/** Пояснення відповіді (чиста функція від id — для гри й тестів) */
export function explain(lot, guess) {
  const a = lot.actual, ok = guess === a;
  const out = [ok ? t('sp.right', { a: gradeShort(a) }) : t('sp.wrong', { a: gradeShort(a), g: gradeShort(guess) }), t('sp.inLot', { d: describe(a) })];
  if (!ok) {
    out.push(t('sp.inGuess', { g: gradeShort(guess), d: describe(guess) }));
    const pa = gradeProfile(a), pg = gradeProfile(guess);
    out.push(t('sp.similar', { v: Math.round(sparkSimilarity(pa, pg) * 100) }));
    if (sparkDistance(pa, pg) < 0.3) out.push(t('sp.hard'));
  }
  out.push(lot.declared && lot.declared !== a ? t('sp.mixup', { m: gradeShort(lot.declared) }) : t('sp.matches'));
  return out;
}

let current = null;
onLang(() => current?.relabel());

export function openSparkTest(game, lot, { toast, onClose, onResult, candidates } = {}) {
  current?.close(true);
  const ids = [...new Set([...(candidates || sparkGrades().map(g => g.id)), lot.actual, lot.declared].filter(Boolean))]
    .sort((a, b) => (ORDER.indexOf(a) + 1 || 99) - (ORDER.indexOf(b) + 1 || 99));
  const pLot = gradeProfile(lot.actual);
  const st = { ref: lot.declared && ids.includes(lot.declared) ? lot.declared : ids[0], holdL: false, holdR: false, lock: false,
    P: 0.7, pL: 0, pR: 0, groundL: 0, loadL: 0, loadR: 0, guess: null, done: false, rotL: 0, rotR: 0, reported: false };

  const root = document.createElement('div');
  root.id = 'spark';
  document.body.appendChild(root);
  const $ = s => root.querySelector(s);
  const sup = typeof lot.supplier === 'string' ? SUPPLIERS.find(x => x.id === lot.supplier) : null;
  const supplier = L(sup?.name ?? lot.supplier?.name ?? lot.supplier) || '—';

  root.innerHTML = `<div class="cardWrap spWrap" role="dialog" aria-modal="true" aria-labelledby="spTitle">
    <header class="cardHead"><h2 id="spTitle"></h2><p id="spSub"></p><button class="x" id="spClose" aria-label="close">×</button></header>
    <section class="params spSide">
      <div class="spec" id="spMeta"></div>
      <label for="spP"><span id="spPL"></span> <span class="val" id="spPV"></span></label>
      <input type="range" id="spP" min="0.2" max="1" step="0.05" value="${st.P}">
      <h3 class="spH" id="spLegT"></h3><ul class="spLegend" id="spLeg"></ul>
    </section>
    <section class="view spView"><canvas id="spBg"></canvas><canvas id="spFx"></canvas>
      <div class="spLbl l" id="spLblL"></div><div class="spLbl r" id="spLblR"></div><div class="hint" id="spHelp"></div></section>
    <section class="results spRight">
      <button class="btn primary big spHold" id="spGrind"></button>
      <h3 class="spH" id="spRefT"></h3><div class="spRefs" id="spRefs"></div>
      <label class="spLock"><input type="checkbox" id="spLock"> <span id="spLockL"></span></label>
      <h3 class="spH" id="spAnsT"></h3><div class="seg spAns" id="spAns"></div>
      <div class="actions"><button class="btn primary" id="spOk"></button><button class="btn" id="spLab"></button></div>
      <div id="spMsg" aria-live="polite"></div>
    </section></div>`;

  function relabel() {
    $('#spTitle').textContent = t('sp.title');
    $('#spSub').textContent = t('sp.lot', { n: lot.uid, m: gradeShort(lot.declared) });
    $('#spMeta').innerHTML = esc(t('sp.lotMeta', { kg: Math.round(lot.kg ?? 0), s: supplier }));
    $('#spPL').textContent = t('sp.pressure');
    $('#spLegT').textContent = t('sp.legendT');
    $('#spLeg').innerHTML = ['len', 'col', 'burst', 'ends', 'nonfe', 'tip'].map(k => `<li>${t('sp.lg.' + k)}</li>`).join('');
    $('#spHelp').textContent = t('sp.help');
    $('#spGrind').textContent = t('sp.grind');
    $('#spRefT').textContent = t('sp.refSet');
    $('#spLockL').textContent = t('sp.lockRef');
    $('#spAnsT').textContent = t('sp.answer');
    if (!st.done) $('#spOk').textContent = t('sp.confirm'); else $('#spOk').textContent = t('close');
    $('#spLab').textContent = t('sp.lab');
    $('#spRefs').innerHTML = ids.map(id => `<button class="spRef${id === st.ref ? ' on' : ''}" data-id="${esc(id)}">${esc(gradeShort(id))}</button>`).join('');
    $('#spAns').innerHTML = ids.map(id => `<button class="${id === st.guess ? 'on' : ''}" data-id="${esc(id)}" ${st.done ? 'disabled' : ''}>${esc(gradeShort(id))}</button>`).join('');
    labels(); pval();
  }
  function labels() {
    $('#spLblL').textContent = t('sp.unknown', { n: lot.uid });
    $('#spLblR').textContent = t('sp.ref', { m: gradeShort(st.ref) });
  }
  const pval = () => { $('#spPV').textContent = st.P < 0.45 ? t('sp.pLo') : st.P > 0.8 ? t('sp.pHi') : Math.round(st.P * 100) + ' %'; };

  // ---------- полотна ----------
  const bg = $('#spBg'), fx = $('#spFx'), cb = bg.getContext('2d'), cf = fx.getContext('2d');
  const G = { W: 0, H: 0, dpr: 1 };
  const L0 = new SparkStream(pLot, { dir: -1 }), R0 = new SparkStream(gradeProfile(st.ref), { dir: 1 });
  function layout() {
    const w = fx.clientWidth, h = fx.clientHeight, dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (!w || !h || (w === G.W && h === G.H && dpr === G.dpr)) return;
    Object.assign(G, { W: w, H: h, dpr });
    for (const c of [bg, fx]) { c.width = Math.round(w * dpr); c.height = Math.round(h * dpr); }
    cb.setTransform(dpr, 0, 0, dpr, 0, 0); cf.setTransform(dpr, 0, 0, dpr, 0, 0);
    G.cy = h * 0.34; G.R = Math.max(26, Math.min(h * 0.15, w * 0.085));
    G.cxL = w / 2 - G.R * 1.55; G.cxR = w / 2 + G.R * 1.55;
    const phi = 0.2; G.phi = phi;
    G.xL = G.cxL - G.R * Math.sin(phi); G.xR = G.cxR + G.R * Math.sin(phi); G.yc = G.cy + G.R * Math.cos(phi);
    G.reach = Math.max(80, (G.xL - 14) / 1.08);
    Object.assign(L0, { x: G.xL, y: G.yc, reach: G.reach }); Object.assign(R0, { x: G.xR, y: G.yc, reach: G.reach });
    L0.parts.length = 0; R0.parts.length = 0;
  }

  function drawBg() {
    const { W, H, R, cy } = G;
    const wall = cb.createLinearGradient(0, 0, 0, H);
    wall.addColorStop(0, '#0d0b09'); wall.addColorStop(0.78, '#17130f'); wall.addColorStop(0.78, '#241d16'); wall.addColorStop(1, '#120e0a');
    cb.fillStyle = wall; cb.fillRect(0, 0, W, H);
    // відблиск від іскор на стіні
    const glowK = Math.max(L0.p.none ? 0 : st.pL * L0.p.brightness, 0) + Math.max(R0.p.none ? 0 : st.pR * R0.p.brightness, 0);
    if (glowK > 0.01) {
      const gl = cb.createRadialGradient(W / 2, G.yc, 0, W / 2, G.yc, W * 0.6);
      gl.addColorStop(0, `rgba(255,150,60,${0.12 * glowK})`); gl.addColorStop(1, 'rgba(255,150,60,0)');
      cb.fillStyle = gl; cb.fillRect(0, 0, W, H);
    }
    // шкала довжини пучка (відносна, 1,0 ≈ маловуглецева сталь)
    cb.strokeStyle = 'rgba(201,189,169,.28)'; cb.fillStyle = 'rgba(201,189,169,.55)'; cb.lineWidth = 1;
    cb.font = '11px system-ui,sans-serif'; cb.textAlign = 'center';
    const yS = Math.min(H * 0.76, G.yc + G.R * 0.8);
    for (const [x0, d] of [[G.xL, -1], [G.xR, 1]]) {
      cb.beginPath(); cb.moveTo(x0, yS); cb.lineTo(x0 + d * G.reach * 1.05, yS); cb.stroke();
      for (let k = 1; k <= 10; k++) {
        const x = x0 + d * G.reach * k / 10, big = k % 5 === 0;
        cb.beginPath(); cb.moveTo(x, yS); cb.lineTo(x, yS - (big ? 9 : 5)); cb.stroke();
        if (big) cb.fillText((k / 10).toFixed(1), x, yS + 13);
      }
    }
    // підставка і корпус двигуна
    const body = '#3f5a3a', bodyD = '#2a3c27';
    cb.fillStyle = bodyD; cb.fillRect(W / 2 - R * 0.35, cy, R * 0.7, H * 0.78 - cy);
    cb.fillRect(W / 2 - R * 1.1, H * 0.78 - 8, R * 2.2, 8);
    const gb = cb.createLinearGradient(0, cy - R * 0.6, 0, cy + R * 0.6);
    gb.addColorStop(0, '#5c7b55'); gb.addColorStop(0.5, body); gb.addColorStop(1, bodyD);
    cb.fillStyle = gb; rrect(cb, W / 2 - R * 1.15, cy - R * 0.62, R * 2.3, R * 1.24, R * 0.3); cb.fill();
    cb.fillStyle = 'rgba(0,0,0,.25)'; for (let i = -3; i <= 3; i++) cb.fillRect(W / 2 + i * R * 0.18 - 1.5, cy - R * 0.4, 3, R * 0.8);
    // вали і круги
    wheel(G.cxL, st.rotL, st.loadL); wheel(G.cxR, st.rotR, st.loadR);
    // прутки
    bar(G.xL, -1, st.pL, BAR_COLORS[lot.actual] || '#8d9096');
    bar(G.xR, 1, st.pR, BAR_COLORS[st.ref] || '#8d9096');
    // світіння в точці контакту
    for (const [x, pr, p] of [[G.xL, st.pL, L0.p], [G.xR, st.pR, R0.p]]) {
      if (pr < 0.05 || p.none) continue;
      const g = cb.createRadialGradient(x, G.yc, 0, x, G.yc, R * 0.35);
      g.addColorStop(0, `rgba(255,230,170,${0.9 * pr * p.brightness})`); g.addColorStop(1, 'rgba(255,120,30,0)');
      cb.fillStyle = g; cb.beginPath(); cb.arc(x, G.yc, R * 0.35, 0, 6.283); cb.fill();
    }
  }
  function wheel(cx, rot, load) {
    const { R, cy } = G;
    cb.fillStyle = '#56595d'; cb.fillRect(Math.min(cx, G.W / 2) , cy - R * 0.08, Math.abs(cx - G.W / 2), R * 0.16);
    const g = cb.createRadialGradient(cx - R * 0.3, cy - R * 0.3, R * 0.1, cx, cy, R);
    g.addColorStop(0, '#9a958c'); g.addColorStop(1, '#5e5a54');
    cb.fillStyle = g; cb.beginPath(); cb.arc(cx, cy, R, 0, 6.283); cb.fill();
    // зерно абразиву, що обертається
    cb.save(); cb.translate(cx, cy); cb.rotate(rot); cb.fillStyle = 'rgba(30,28,25,.45)';
    for (let i = 0; i < 28; i++) { const a = i * 2.39996, r = R * (0.45 + 0.5 * ((i * 37) % 11) / 11); cb.fillRect(Math.cos(a) * r, Math.sin(a) * r, 2.2, 2.2); }
    cb.restore();
    if (load > 0.02) { cb.strokeStyle = `rgba(215,218,222,${Math.min(0.85, load)})`; cb.lineWidth = R * 0.12; cb.beginPath(); cb.arc(cx, cy, R * 0.93, 0, 6.283); cb.stroke(); }
    cb.fillStyle = '#2b2d30'; cb.beginPath(); cb.arc(cx, cy, R * 0.32, 0, 6.283); cb.fill();
    cb.fillStyle = '#777b80'; cb.beginPath(); cb.arc(cx, cy, R * 0.1, 0, 6.283); cb.fill();
    // кожух: закриває верх, відкритий знизу-зовні
    const out = cx < G.W / 2 ? -1 : 1;
    cb.strokeStyle = '#4d6b46'; cb.lineWidth = R * 0.16; cb.beginPath();
    if (out < 0) cb.arc(cx, cy, R * 1.1, -Math.PI * 0.05, Math.PI * 0.62, true);
    else cb.arc(cx, cy, R * 1.1, Math.PI * 0.38, Math.PI * 1.05, true);
    cb.stroke();
    // підручник
    cb.fillStyle = '#3a3c40'; cb.fillRect(out < 0 ? cx - R * 1.25 : cx + R * 0.55, cy + R * 1.08 + 10, R * 0.7, 5);
  }
  function bar(x, out, pr, color) {
    const { R } = G, back = (1 - Math.min(1, pr * 1.6)) * 14;
    // пруток підводиться знизу-ззовні вздовж радіуса до точки контакту
    const ax = out * Math.sin(G.phi), ay = Math.cos(G.phi);
    const len = R * 1.9, th = R * 0.26;
    cb.save(); cb.translate(x + ax * back, G.yc + ay * back); cb.rotate(Math.atan2(ay, ax) - Math.PI / 2 + out * 0.5);
    const g = cb.createLinearGradient(-th / 2, 0, th / 2, 0);
    g.addColorStop(0, shade(color, -40)); g.addColorStop(0.45, shade(color, 30)); g.addColorStop(1, shade(color, -55));
    cb.fillStyle = g; cb.fillRect(-th / 2, 0, th, len);
    cb.restore();
  }

  function drawFx(dt) {
    cf.globalCompositeOperation = 'destination-out';
    cf.fillStyle = `rgba(0,0,0,${(1 - Math.exp(-dt / 0.045)).toFixed(3)})`;
    cf.fillRect(0, 0, G.W, G.H);
    cf.globalCompositeOperation = 'lighter';
    cf.lineCap = 'round';
    for (const s of [L0, R0]) drawStream(s, dt);
    cf.globalCompositeOperation = 'source-over';
  }
  function drawStream(S, dt) {
    const p = S.p; if (p.none) return;
    const [r, g, b] = p.color, k = Math.max(dt, 1 / 90) * 1.6, kc = 0.075;
    const cw = `rgb(${Math.min(255, r + 40)},${Math.min(255, g + 50)},${Math.min(255, b + 70)})`, cc = `rgb(${r},${g},${b})`;
    for (const s of S.parts) {
      const f = 1 - s.age / s.life;
      if (s.kind === 'flash') {
        cf.globalAlpha = 0.8 * f * p.brightness; cf.fillStyle = cw;
        cf.beginPath(); cf.arc(s.x, s.y, s.w, 0, 6.283); cf.fill(); continue;
      }
      if (s.kind === 'spear') {
        const a = Math.atan2(s.vy, s.vx), q = 7;
        cf.globalAlpha = 0.9 * f * p.brightness; cf.fillStyle = cc; cf.beginPath();
        cf.moveTo(s.x + Math.cos(a) * q, s.y + Math.sin(a) * q); cf.lineTo(s.x + Math.cos(a + 2.6) * q * 0.6, s.y + Math.sin(a + 2.6) * q * 0.6);
        cf.lineTo(s.x + Math.cos(a - 2.6) * q * 0.6, s.y + Math.sin(a - 2.6) * q * 0.6); cf.fill(); continue;
      }
      const carrier = s.kind === 'carrier';
      cf.globalAlpha = (carrier ? 0.35 + 0.55 * Math.min(1, s.age / 0.05) : 0.9 * f + 0.1) * p.brightness;
      cf.strokeStyle = carrier ? cc : cw; cf.lineWidth = s.w;
      const q = carrier ? Math.min(s.age, kc) : Math.max(k, Math.min(s.age, 0.04)); // носій — довгий слід (інерція зору), дочірні — короткі риски
      cf.beginPath(); cf.moveTo(s.x - s.vx * q, s.y - s.vy * q); cf.lineTo(s.x, s.y); cf.stroke();
    }
    cf.globalAlpha = 1;
  }

  // ---------- звук: гул двигуна + шипіння шліфування (WebAudio, без файлів) ----------
  let ac = null, hiss = null, bp = null, hum = null;
  function audio() {
    if (ac) return;
    try {
      ac = new AudioContext();
      const buf = ac.createBuffer(1, ac.sampleRate * 2, ac.sampleRate), d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      const n = ac.createBufferSource(); n.buffer = buf; n.loop = true;
      bp = ac.createBiquadFilter(); bp.type = 'bandpass'; bp.frequency.value = 3500; bp.Q.value = 0.7;
      hiss = ac.createGain(); hiss.gain.value = 0;
      n.connect(bp).connect(hiss).connect(ac.destination); n.start();
      const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 98;
      const lp = ac.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 260;
      hum = ac.createGain(); hum.gain.value = 0.025;
      o.connect(lp).connect(hum).connect(ac.destination); o.start();
    } catch { ac = null; /* звук недоступний */ }
  }
  function sound() {
    if (!ac || !hiss) return;
    const ferr = p => (p.none ? 0.3 : 1), now = ac.currentTime;
    hiss.gain.setTargetAtTime(0.16 * (st.pL * ferr(L0.p) + st.pR * ferr(R0.p)), now, 0.04);
    const p = st.pL >= st.pR ? L0.p : R0.p;
    bp.frequency.setTargetAtTime(p.none ? 1400 : 2600 + 1600 * p.brightness, now, 0.08);
  }

  // ---------- цикл ----------
  let raf = 0, last = performance.now(), loadedShown = false;
  function frame(now) {
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    layout(); if (!G.W) return;
    const tgtL = st.holdL ? st.P : 0, tgtR = (st.holdR || st.lock) ? st.P : 0;
    st.pL += (tgtL - st.pL) * Math.min(1, dt * 12); st.pR += (tgtR - st.pR) * Math.min(1, dt * 12);
    st.rotL -= dt * 9; st.rotR += dt * 9;
    if (st.pL > 0.05) st.groundL += dt;
    // алюміній засалює круг; сталь поступово його прочищає
    for (const [side, pr, p] of [['loadL', st.pL, L0.p], ['loadR', st.pR, R0.p]]) {
      if (pr < 0.05) continue;
      if (p.loadsWheel) st[side] = Math.min(1, st[side] + dt * 0.5 * pr); else st[side] = Math.max(0, st[side] - dt * 0.12 * pr);
      if (p.loadsWheel && st[side] > 0.3 && !loadedShown) { loadedShown = true; msg(t('sp.loaded'), ''); }
    }
    L0.step(dt, st.pL * (1 - 0.6 * st.loadL)); R0.step(dt, st.pR * (1 - 0.6 * st.loadR));
    drawBg(); drawFx(dt); sound();
  }
  raf = requestAnimationFrame(frame);

  // ---------- керування ----------
  function hold(el, on, off) {
    el.addEventListener('pointerdown', e => { e.preventDefault(); audio(); try { el.setPointerCapture(e.pointerId); } catch { /* */ } on(e); });
    for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) el.addEventListener(ev, off);
  }
  hold($('#spGrind'), () => { st.holdL = true; }, () => { st.holdL = false; });
  hold($('#spRefs'), e => {
    const b = e.target.closest('button[data-id]'); if (!b) return;
    setRef(b.dataset.id); st.holdR = true;
  }, () => { st.holdR = false; });
  function setRef(id) {
    if (id === st.ref) return;
    st.ref = id; R0.setProfile(gradeProfile(id)); R0.parts.length = 0;
    root.querySelectorAll('.spRef').forEach(b => b.classList.toggle('on', b.dataset.id === id));
    labels();
  }
  $('#spLock').onchange = e => { st.lock = e.target.checked; audio(); };
  $('#spP').oninput = e => { st.P = +e.target.value; pval(); };
  $('#spAns').onclick = e => {
    const b = e.target.closest('button[data-id]'); if (!b || st.done) return;
    st.guess = b.dataset.id;
    root.querySelectorAll('#spAns button').forEach(x => x.classList.toggle('on', x === b));
  };
  $('#spOk').onclick = () => (st.done ? close() : answer());
  $('#spLab').onclick = () => { if (st.done) return; report({ uid: lot.uid, skipped: true }); toast?.(t('sp.skipped'), 'tip'); close(); };
  $('#spClose').onclick = () => close();
  const keyH = e => {
    if (e.target?.tagName === 'INPUT' && e.target.type !== 'checkbox' && e.target.type !== 'range') return;
    const down = e.type === 'keydown';
    if (e.code === 'Space') { e.preventDefault(); if (down) audio(); st.holdL = down; }
    else if (e.code === 'KeyR') { if (down) audio(); st.holdR = down; }
    else if (e.key === 'Escape' && down) close();
  };
  const blurH = () => { st.holdL = st.holdR = false; };
  document.addEventListener('keydown', keyH); document.addEventListener('keyup', keyH); window.addEventListener('blur', blurH);

  function answer() {
    if (st.groundL < 0.4) { msg(t('sp.grindFirst'), 'bad'); return; }
    if (!st.guess) { msg(t('sp.pick'), 'bad'); return; }
    st.done = true;
    const correct = st.guess === lot.actual, lines = explain(lot, st.guess);
    $('#spMsg').innerHTML = `<div class="defect ${correct ? 'minor' : ''} spFb" style="${correct ? 'border-left-color:var(--ok)' : ''}">${lines.map(l => `<p>${esc(l)}</p>`).join('')}</div>`;
    root.querySelectorAll('#spAns button').forEach(b => { b.disabled = true; if (b.dataset.id === lot.actual) b.classList.add('right'); });
    $('#spOk').textContent = t('close'); $('#spLab').disabled = true;
    report({ uid: lot.uid, guess: st.guess, correct });
    toast?.(lines[0], correct ? 'good' : 'bad');
  }
  function report(r) { if (st.reported) return; st.reported = true; onResult?.(r); }
  function msg(text, kind) { const el = $('#spMsg'); if (el) el.innerHTML = `<div class="defect ${kind === 'bad' ? '' : 'minor'}">${esc(text)}</div>`; }

  function close(silent) {
    if (current !== api) return;
    current = null;
    cancelAnimationFrame(raf);
    document.removeEventListener('keydown', keyH); document.removeEventListener('keyup', keyH); window.removeEventListener('blur', blurH);
    try { ac?.close(); } catch { /* */ }
    root.remove();
    if (!silent) onClose?.();
  }
  const api = { close, relabel, state: st, streams: [L0, R0] };
  current = api;
  relabel();
  return api;
}

function rrect(c, x, y, w, h, r) {
  c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath();
}
function shade(hex, d) {
  const n = parseInt(hex.slice(1), 16), f = v => Math.max(0, Math.min(255, v + d));
  return `rgb(${f(n >> 16)},${f((n >> 8) & 255)},${f(n & 255)})`;
}
