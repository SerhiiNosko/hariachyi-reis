// Паспорт матеріалу: склад, стандарт, аналоги, властивості, як виготовляють, форми постачання, як розпізнати,
// і спрощена діаграма Fe–Fe₃C (сталева частина) з інтервалом кування марки.
// renderPassport(matId) → HTML;  drawFeC(canvas, matId) → малює діаграму;  mountPassport(el, matId) — обидва разом.
// Дані — MATERIALS[id].chem та MATERIALS[id].info у src/sim/materials.js.
import { MATERIALS } from '../sim/materials.js';
import { L, t, extend, getLang } from '../i18n.js';

export const MATERIAL_TEXTS = {
  uk: {
    'mp.title': 'Паспорт матеріалу', 'mp.standard': 'Стандарт', 'mp.analogues': 'Аналоги', 'mp.class': 'Клас',
    'mp.chem': 'Хімічний склад, мас. %', 'mp.rest': 'решта', 'mp.structure': 'Структура', 'mp.props': 'Властивості — {s}',
    'mp.hb': 'Твердість HB', 'mp.uts': 'Тимчасовий опір σв, МПа', 'mp.elong': 'Відносне видовження δ, %', 'mp.rho': 'Густина, кг/м³',
    'mp.price': 'Ціна, ₴/кг', 'mp.crit': 'Критичні точки', 'mp.magnetic': 'Магнітна', 'mp.yes': 'так', 'mp.no': 'ні',
    'mp.weld': 'Зварюваність', 'mp.uses': 'Застосування', 'mp.made': 'Як виготовляють', 'mp.forms': 'Форми постачання', 'mp.ht': 'Термообробка',
    'mp.recognize': 'Як розпізнати', 'mp.temps': 'Температури обробки', 'mp.diagram': 'Діаграма Fe–Fe₃C (сталева частина)',
    'mp.tempBar': 'Температурні інтервали',
    'mp.forgeLine': 'Гаряча деформація {a}…{b} °C; вище {o} °C — перегрів (крупне зерно), вище {u} °C — перепал (брак); солідус {m} °C.',
    'mp.blue': 'Синьоламкість 200…400 °C — не деформувати.', 'mp.coldLine': 'Нижче ≈ {r} °C наклеп зберігається (холодна деформація); рекристалізація {r}…{r1} °C.',
    'mp.noFeC': 'Аустенітна сталь: перетворення α↔γ немає, діаграма Fe–C до неї не застосовна.',
    'mp.f.slab': 'сляб', 'mp.f.billet': 'заготовка', 'mp.f.bar': 'пруток', 'mp.f.rod': 'катанка', 'mp.f.sheet': 'лист',
    'mp.d.L': 'Р', 'mp.d.Lg': 'Р+А', 'mp.d.g': 'А (аустеніт)', 'mp.d.ag': 'Ф+А', 'mp.d.gc': 'А+ЦII', 'mp.d.ap': 'Ф+П', 'mp.d.pc': 'П+ЦII',
    'mp.d.C': 'C, мас. %', 'mp.d.forge': 'кування', 'mp.d.over': 'перегрів', 'mp.d.burn': 'перепал', 'mp.d.sol': 'солідус',
    'mp.d.cold': 'холодна', 'mp.d.rec': 'рекристалізація', 'mp.d.hot': 'гаряча обробка', 'mp.d.anneal': 'відпал'
  },
  en: {
    'mp.title': 'Material passport', 'mp.standard': 'Standard', 'mp.analogues': 'Equivalents', 'mp.class': 'Class',
    'mp.chem': 'Chemical composition, wt %', 'mp.rest': 'balance', 'mp.structure': 'Microstructure', 'mp.props': 'Properties — {s}',
    'mp.hb': 'Hardness HB', 'mp.uts': 'Tensile strength Rm, MPa', 'mp.elong': 'Elongation A, %', 'mp.rho': 'Density, kg/m³',
    'mp.price': 'Price, ₴/kg', 'mp.crit': 'Critical points', 'mp.magnetic': 'Magnetic', 'mp.yes': 'yes', 'mp.no': 'no',
    'mp.weld': 'Weldability', 'mp.uses': 'Applications', 'mp.made': 'How it is made', 'mp.forms': 'Product forms', 'mp.ht': 'Heat treatment',
    'mp.recognize': 'How to recognise it', 'mp.temps': 'Working temperatures', 'mp.diagram': 'Fe–Fe₃C diagram (steel part)',
    'mp.tempBar': 'Temperature ranges',
    'mp.forgeLine': 'Hot working {a}…{b} °C; above {o} °C — overheating (coarse grain), above {u} °C — burning (scrap); solidus {m} °C.',
    'mp.blue': 'Blue brittleness 200…400 °C — do not deform.', 'mp.coldLine': 'Below ≈ {r} °C work hardening is retained (cold forming); recrystallisation {r}…{r1} °C.',
    'mp.noFeC': 'Austenitic steel: no α↔γ transformation, the Fe–C diagram does not apply.',
    'mp.f.slab': 'slab', 'mp.f.billet': 'billet', 'mp.f.bar': 'bar', 'mp.f.rod': 'wire rod', 'mp.f.sheet': 'sheet',
    'mp.d.L': 'L', 'mp.d.Lg': 'L+γ', 'mp.d.g': 'γ (austenite)', 'mp.d.ag': 'α+γ', 'mp.d.gc': 'γ+Fe₃C', 'mp.d.ap': 'α+P', 'mp.d.pc': 'P+Fe₃C',
    'mp.d.C': 'C, wt %', 'mp.d.forge': 'forging', 'mp.d.over': 'overheating', 'mp.d.burn': 'burning', 'mp.d.sol': 'solidus',
    'mp.d.cold': 'cold', 'mp.d.rec': 'recrystallisation', 'mp.d.hot': 'hot working', 'mp.d.anneal': 'anneal'
  },
  de: {
    'mp.title': 'Werkstoffdatenblatt', 'mp.standard': 'Norm', 'mp.analogues': 'Vergleichsmarken', 'mp.class': 'Klasse',
    'mp.chem': 'Chemische Zusammensetzung, Masse-%', 'mp.rest': 'Rest', 'mp.structure': 'Gefüge', 'mp.props': 'Eigenschaften — {s}',
    'mp.hb': 'Härte HB', 'mp.uts': 'Zugfestigkeit Rm, MPa', 'mp.elong': 'Bruchdehnung A, %', 'mp.rho': 'Dichte, kg/m³',
    'mp.price': 'Preis, ₴/kg', 'mp.crit': 'Umwandlungspunkte', 'mp.magnetic': 'Magnetisch', 'mp.yes': 'ja', 'mp.no': 'nein',
    'mp.weld': 'Schweißeignung', 'mp.uses': 'Verwendung', 'mp.made': 'Herstellung', 'mp.forms': 'Lieferformen', 'mp.ht': 'Wärmebehandlung',
    'mp.recognize': 'Woran erkennt man ihn', 'mp.temps': 'Umformtemperaturen', 'mp.diagram': 'Eisen-Kohlenstoff-Diagramm (Stahlteil)',
    'mp.tempBar': 'Temperaturbereiche',
    'mp.forgeLine': 'Warmumformung {a}…{b} °C; über {o} °C Überhitzen (Grobkorn), über {u} °C Verbrennen (Ausschuss); Solidus {m} °C.',
    'mp.blue': 'Blausprödigkeit 200…400 °C — nicht umformen.', 'mp.coldLine': 'Unter ≈ {r} °C bleibt die Verfestigung erhalten (Kaltumformung); Rekristallisation {r}…{r1} °C.',
    'mp.noFeC': 'Austenitischer Stahl: keine α↔γ-Umwandlung, das Fe-C-Diagramm gilt nicht.',
    'mp.f.slab': 'Bramme', 'mp.f.billet': 'Knüppel/Bolzen', 'mp.f.bar': 'Stabstahl', 'mp.f.rod': 'Walzdraht', 'mp.f.sheet': 'Blech',
    'mp.d.L': 'S', 'mp.d.Lg': 'S+γ', 'mp.d.g': 'γ (Austenit)', 'mp.d.ag': 'α+γ', 'mp.d.gc': 'γ+Fe₃C', 'mp.d.ap': 'α+P', 'mp.d.pc': 'P+Fe₃C',
    'mp.d.C': 'C, Masse-%', 'mp.d.forge': 'Schmieden', 'mp.d.over': 'Überhitzen', 'mp.d.burn': 'Verbrennen', 'mp.d.sol': 'Solidus',
    'mp.d.cold': 'kalt', 'mp.d.rec': 'Rekristallisation', 'mp.d.hot': 'Warmumformung', 'mp.d.anneal': 'Glühen'
  }
};
extend(MATERIAL_TEXTS);

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
/** Число з десятковою комою для uk/de */
const num = v => {
  let s = String(+v.toFixed(3));
  const dec = (s.split('.')[1] || '').length, want = v >= 99 ? 2 : v >= 10 ? 1 : v > 0 ? 2 : 0;
  if (dec < want) s = v.toFixed(want);
  return getLang() === 'en' ? s : s.replace('.', ',');
};
/** [min, max] → «a…b», «≤ b», «≥ a» */
export function fmtRange([a, b]) {
  if (a === 0) return '≤ ' + num(b);
  if (b === 100) return '≥ ' + num(a);
  return num(a) + '…' + num(b);
}
/** Середній вміст вуглецю, % (для [0, max] — max/2, але не менше 0,02) */
export const carbonOf = mat => { const c = mat.chem?.C || [0, 0]; return c[0] === 0 ? Math.max(0.02, c[1] / 2) : (c[0] + c[1]) / 2; };

/** HTML паспорта марки */
export function renderPassport(matId) {
  const m = MATERIALS[matId];
  if (!m) return '';
  const i = m.info || {}, f = m.forge;
  const row = (k, v) => `<span>${esc(k)}</span><span>${esc(v)}</span>`;
  const para = (k, v) => v ? `<p><b>${esc(k)}:</b> ${esc(L(v))}</p>` : '';
  const chem = Object.entries(m.chem || {}).filter(([, r]) => r[1] > 0);
  const chip = (el, v) => `<span style="display:inline-block;margin:0 6px 6px 0;padding:2px 8px;border:1px solid var(--line);border-radius:6px;font-size:13px;font-variant-numeric:tabular-nums;white-space:nowrap"><b>${esc(el)}</b> ${esc(v)}</span>`;
  const showBase = i.base && !(m.chem || {})[i.base];
  const chemTable = `<div>${showBase ? chip(i.base, t('mp.rest')) : ''}${chem.map(([el, r]) => chip(el, fmtRange(r))).join('')}</div>`;
  const analog = Object.entries(i.analogues || {}).map(([k, v]) => `${k}: ${v}`).join(' · ');
  const kv = [
    row(t('mp.hb'), i.hb != null ? '≈ ' + i.hb : '—'),
    row(t('mp.uts'), i.uts ? i.uts.join('…') : '—'),
    row(t('mp.elong'), i.elong != null ? '≥ ' + i.elong : '—'),
    row(t('mp.rho'), m.rho),
    i.crit ? row(t('mp.crit'), `Ac1 ${i.crit.Ac1}, Ac3 ${i.crit.Ac3} °C`) : '',
    row(t('mp.magnetic'), t(i.magnetic ? 'mp.yes' : 'mp.no')),
    row(t('mp.price'), m.pricePerKg)
  ].join('');
  const forms = (i.forms || []).map(k => `<span class="tag">${esc(t('mp.f.' + k))}</span>`).join(' ');
  const temps = esc(t('mp.forgeLine', { a: f.Tmin, b: f.Tmax, o: f.Toverheat, u: f.Tburn, m: f.Tmelt }))
    + ' ' + esc(t('mp.coldLine', { r: m.Trec0, r1: m.Trec1 })) + (m.blueBrittle ? ' ' + esc(t('mp.blue')) : '');
  const feC = i.family === 'steel';
  return `<div class="passport" data-mat="${esc(matId)}">
  <h3 style="margin-top:0">${esc(t('mp.title'))}: ${esc(L(m.name))}</h3>
  <p class="muted">${esc(L(i.class))}</p>
  <p><b>${esc(t('mp.standard'))}:</b> ${esc(i.standard || '—')}<br><b>${esc(t('mp.analogues'))}:</b> ${esc(analog || '—')}</p>
  <h3>${esc(t('mp.chem'))}</h3>${chemTable}
  ${para(t('mp.structure'), i.structure)}
  <h3>${esc(t('mp.props', { s: L(i.state) }))}</h3><div class="kv">${kv}</div>
  ${para(t('mp.ht'), i.ht)}${para(t('mp.weld'), i.weldability)}
  <h3>${esc(t(feC ? 'mp.diagram' : 'mp.tempBar'))}</h3>
  <canvas class="mp-diagram" data-mat="${esc(matId)}" style="width:100%;height:${feC ? 250 : 190}px;display:block"></canvas>
  <p class="muted">${temps}${i.family === 'stainless' ? ' ' + esc(t('mp.noFeC')) : ''}</p>
  ${para(t('mp.made'), i.made)}
  <p><b>${esc(t('mp.forms'))}:</b> ${forms || '—'}</p>
  ${para(t('mp.uses'), i.uses)}
  ${para(t('mp.recognize'), i.recognize)}
</div>`;
}

/** Вставити паспорт в елемент і намалювати діаграму */
export function mountPassport(el, matId) {
  el.innerHTML = renderPassport(matId);
  const cv = el.querySelector('canvas.mp-diagram');
  if (cv) drawFeC(cv, matId);
}

// ───────────────────────── малювання ─────────────────────────
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
function setup(cv) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth || 340, h = cv.clientHeight || 230;
  cv.width = w * dpr; cv.height = h * dpr;
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
  x.font = '11px Manrope, system-ui, sans-serif';
  return { x, w, h };
}
const alpha = (col, a) => { // '#rrggbb' → rgba
  const m = /^#?([0-9a-f]{6})$/i.exec(col || ''); if (!m) return col;
  const n = parseInt(m[1], 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})`;
};

// Спрощена діаграма Fe–Fe₃C (Гуляев; ASM Vol. 3): точки A 1538, H 0,09/1495, J 0,16/1495, B 0,53/1495, N 1394,
// G 912, P 0,02/727, S 0,8/727, E 2,14/1147. Лінії GS (A3) і SE (Acm) — з помірною кривизною.
const FEC = {
  liquidus: [[0, 1538], [0.53, 1495], [2.14, 1347]],
  solidus: [[0, 1538], [0.09, 1495], [0.16, 1495], [2.14, 1147]],
  peritectic: [[0.09, 1495], [0.53, 1495]],
  dHN: [[0.09, 1495], [0, 1394]], dJN: [[0.16, 1495], [0, 1394]],
  A3: [[0, 912], [0.2, 850], [0.4, 800], [0.6, 760], [0.8, 727]],
  Acm: [[0.8, 727], [1.0, 785], [1.2, 845], [1.6, 970], [2.14, 1147]],
  GP: [[0, 912], [0.02, 727]],
  A1: [[0.02, 727], [2.14, 727]]
};

/**
 * Для сталей (family 'steel') — спрощена діаграма Fe–Fe₃C 0…2,14 % C, 400…1600 °C з вертикаллю марки
 * та смугами: кування Tmin…Tmax, перегрів, перепал. Для інших — температурна шкала (див. drawTempBar).
 */
export function drawFeC(cv, matId) {
  const m = MATERIALS[matId];
  if (!m) return;
  if (m.info?.family !== 'steel') return drawTempBar(cv, matId);
  const { x, w, h } = setup(cv);
  const ink = css('--ink') || '#eee', ink2 = css('--ink2') || '#bbb', grid = css('--line') || '#444',
    acc = css('--acc') || '#ff7a1c', bad = css('--bad') || '#ff5b4a', ok = css('--ok') || '#7fc28a';
  const Lm = 38, R = 78, T = 10, B = 30, pw = w - Lm - R, ph = h - T - B;
  const cMax = 2.14, tMin = 400, tMax = 1600;
  const X = c => Lm + c / cMax * pw, Y = T_ => T + ph - (T_ - tMin) / (tMax - tMin) * ph;
  // сітка й осі
  x.strokeStyle = grid; x.lineWidth = 1; x.fillStyle = ink2;
  for (let T_ = 400; T_ <= 1600; T_ += 200) { x.beginPath(); x.moveTo(Lm, Y(T_)); x.lineTo(Lm + pw, Y(T_)); x.stroke(); x.fillText(String(T_), 4, Y(T_) + 4); }
  for (const c of [0, 0.5, 1, 1.5, 2]) { x.beginPath(); x.moveTo(X(c), T); x.lineTo(X(c), T + ph); x.stroke(); x.fillText(String(c).replace('.', getLang() === 'en' ? '.' : ','), X(c) - 6, h - 16); }
  x.fillText(t('mp.d.C'), Lm + pw - x.measureText(t('mp.d.C')).width, h - 3);
  x.fillText('T, °C', 4, h - 3);
  // смуги марки (під лініями): вертикальна стрічка навколо вмісту C
  const f = m.forge, c0 = carbonOf(m), xc = X(c0), sw = 14;
  const band = (a, b, col) => { const y1 = Y(Math.min(tMax, b)), y0 = Y(Math.max(tMin, a)); if (y0 > y1) { x.fillStyle = col; x.fillRect(xc - sw / 2, y1, sw, y0 - y1); } };
  // світлий горизонтальний фон інтервалу кування на всю ширину
  x.fillStyle = alpha(ok, 0.10); x.fillRect(Lm, Y(f.Tmax), pw, Y(f.Tmin) - Y(f.Tmax));
  band(f.Tmin, f.Tmax, alpha(ok, 0.75));
  band(f.Tmax, f.Toverheat, alpha(acc, 0.35));
  band(f.Toverheat, f.Tburn, alpha(acc, 0.8));
  band(f.Tburn, f.Tmelt, alpha(bad, 0.85));
  // лінії діаграми
  const poly = (pts, col = ink, lw = 1.6, dash = []) => { x.strokeStyle = col; x.lineWidth = lw; x.setLineDash(dash); x.beginPath(); pts.forEach(([c, T_], k) => (k ? x.lineTo(X(c), Y(T_)) : x.moveTo(X(c), Y(T_)))); x.stroke(); x.setLineDash([]); };
  for (const k of ['liquidus', 'solidus', 'peritectic', 'dHN', 'dJN', 'A3', 'Acm', 'GP', 'A1']) poly(FEC[k], k === 'A1' || k === 'A3' || k === 'Acm' ? ink2 : ink);
  // евтектоїдна точка S
  x.fillStyle = ink; x.beginPath(); x.arc(X(0.8), Y(727), 3, 0, 7); x.fill();
  x.fillStyle = ink2; x.fillText('S 0,8 % · 727 °C'.replace(/,/g, getLang() === 'en' ? '.' : ','), X(0.8) + 5, Y(727) + 13);
  const far = (...cands) => cands.reduce((b, p) => (Math.abs(p[0] - c0) > Math.abs(b[0] - c0) ? p : b));
  const [a3c, a3t] = far([0.1, 915], [0.62, 795]);
  x.fillText('A1', Lm + pw - 16, Y(727) - 3); x.fillText('A3', X(a3c), Y(a3t)); x.fillText('Acm', X(1.45) + 6, Y(925));
  // підписи областей
  x.fillStyle = ink2;
  const lab = (k, c, T_) => { const s = t(k); x.fillText(s, X(c) - x.measureText(s).width / 2, Y(T_) + 4); };
  lab('mp.d.L', 1.1, 1545); lab('mp.d.Lg', 1.4, 1360); lab('mp.d.g', 0.75, 1050); lab('mp.d.gc', 1.75, 845);
  lab('mp.d.ag', ...far([0.2, 765], [0.56, 745])); lab('mp.d.ap', 0.4, 560); lab('mp.d.pc', 1.5, 560);
  // вертикаль марки
  x.strokeStyle = acc; x.lineWidth = 2; x.setLineDash([5, 4]); x.beginPath(); x.moveTo(xc, T); x.lineTo(xc, T + ph); x.stroke(); x.setLineDash([]);
  const gname = getLang() === 'uk' ? m.info.grade : (m.info.analogues?.EN || m.info.grade);
  const name = (gname || L(m.name).split(' (')[0]) + ' · ' + num(+c0.toFixed(2)) + ' % C';
  x.font = 'bold 11px Manrope, system-ui, sans-serif'; x.fillStyle = acc;
  const nw = x.measureText(name).width; x.fillText(name, Math.min(Lm + pw - nw, Math.max(Lm + 2, xc - nw / 2)), T + ph - 4);
  x.font = '11px Manrope, system-ui, sans-serif';
  // критичні точки марки
  if (m.info.crit) for (const v of [m.info.crit.Ac1, m.info.crit.Ac3]) { x.fillStyle = ink; x.fillRect(xc - 5, Y(v) - 1, 10, 2); }
  // підписи смуг праворуч
  const right = Lm + pw + 6;
  const tag = (s, T_, col) => { x.fillStyle = col; x.fillText(s, right, Math.max(T + 9, Math.min(T + ph, Y(T_) + 4))); };
  tag(`${t('mp.d.forge')}`, (f.Tmin + f.Tmax) / 2 + 20, ok); tag(`${f.Tmin}…${f.Tmax}`, (f.Tmin + f.Tmax) / 2 - 45, ok);
  tag(t('mp.d.over'), (f.Toverheat + f.Tburn) / 2, acc);
  tag(t('mp.d.burn'), Math.min(f.Tmelt, f.Tburn + 40), bad);
  x.strokeStyle = alpha(ok, 0.6); x.lineWidth = 1; x.setLineDash([3, 3]);
  for (const v of [f.Tmin, f.Tmax]) { x.beginPath(); x.moveTo(Lm, Y(v)); x.lineTo(Lm + pw, Y(v)); x.stroke(); }
  x.setLineDash([]);
}

/**
 * Температурна шкала для кольорових металів і аустенітної сталі: холодна деформація, рекристалізація,
 * гаряча обробка, перегрів/перепал, відпал і солідус.
 */
export function drawTempBar(cv, matId) {
  const m = MATERIALS[matId];
  if (!m) return;
  const { x, w, h } = setup(cv);
  const ink = css('--ink') || '#eee', ink2 = css('--ink2') || '#bbb', grid = css('--line') || '#444',
    acc = css('--acc') || '#ff7a1c', bad = css('--bad') || '#ff5b4a', ok = css('--ok') || '#7fc28a', sup = css('--sup') || '#7fb0d6';
  const f = m.forge, Lm = 110, R = 14, T = 8, B = 26, pw = w - Lm - R;
  const tTop = Math.ceil((f.Tmelt + 60) / 100) * 100, step = tTop > 1000 ? 200 : 100;
  const X = v => Lm + Math.max(0, Math.min(tTop, v)) / tTop * pw;
  const rows = [
    ['mp.d.cold', 20, m.Trec0, sup],
    ['mp.d.rec', m.Trec0, m.Trec1, alpha(sup, 0.45)],
    ['mp.d.hot', f.Tmin, f.Tmax, ok],
    ['mp.d.over', f.Toverheat, f.Tburn, acc],
    ['mp.d.burn', f.Tburn, f.Tmelt, bad]
  ];
  const rh = (h - T - B) / (rows.length + 1);
  x.strokeStyle = grid; x.lineWidth = 1; x.fillStyle = ink2;
  for (let v = 0; v <= tTop; v += step) { x.beginPath(); x.moveTo(X(v), T); x.lineTo(X(v), h - B); x.stroke(); x.fillText(String(v), X(v) - 10, h - 10); }
  x.fillText('°C', 4, h - 10);
  rows.forEach(([k, a, b, col], i) => {
    const y = T + i * rh + 3;
    x.fillStyle = ink2; x.fillText(t(k), 4, y + rh / 2 + 2);
    x.fillStyle = col; x.fillRect(X(a), y, Math.max(2, X(b) - X(a)), rh - 6);
    x.fillStyle = ink; const lbl = `${a}…${b}`; if (X(b) - X(a) > x.measureText(lbl).width + 4) x.fillText(lbl, X(a) + 3, y + rh / 2 + 2);
  });
  // відпал
  const yA = T + rows.length * rh + 3, aT = m.wire?.annealT;
  if (aT) {
    x.fillStyle = ink2; x.fillText(t('mp.d.anneal'), 4, yA + rh / 2 + 2);
    x.fillStyle = sup; x.beginPath(); x.arc(X(aT), yA + rh / 2 - 2, 5, 0, 7); x.fill();
    x.fillStyle = ink; x.fillText(`${aT}`, X(aT) + 8, yA + rh / 2 + 2);
  }
  // солідус
  x.strokeStyle = bad; x.lineWidth = 2; x.beginPath(); x.moveTo(X(f.Tmelt), T); x.lineTo(X(f.Tmelt), h - B); x.stroke();
  x.fillStyle = bad; const s = `${t('mp.d.sol')} ${f.Tmelt}`, sw = x.measureText(s).width;
  x.fillText(s, X(f.Tmelt) + 4 + sw > w - R ? X(f.Tmelt) - 4 - sw : X(f.Tmelt) + 4, T + rh / 2 + 5);
}
