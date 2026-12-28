// Плагін процесу «Пресування (видавлювання)» — Strangpressen / hot extrusion. Специфікація — src/processes/README.md
import * as THREE from 'three';
import { t, L } from '../i18n.js';
import { MATERIALS, LUBRICANTS } from '../sim/materials.js';
import { simulateExtrusion, section, unitCostPerKg, PRESS, CONTAINERS, EX } from '../sim/extrusion.js';
import { ExtrusionView } from '../card/extrusionView.js';
import { box, cyl, gable, windows, M, PAL } from '../world/models.js';

const secLabel = e => e.shape === 'tube' ? `⌀${e.d}×${e.wall}` : e.shape === 'bar' ? `${e.w}×${e.t}` : `⌀${e.d}`;

// ---------- графік: зусилля–хід + гранична діаграма T₀–v ----------
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
function setupCv(cv) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
  cv.width = w * dpr; cv.height = h * dpr;
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
  x.font = '11px Manrope, system-ui, sans-serif';
  return { x, w, h };
}
const niceMax = v => { const p = 10 ** Math.floor(Math.log10(v)); return Math.ceil(v / p * 2) / 2 * p; };
let limitCache = { key: '', grid: null };

/** Гранична діаграма (Saha, рис. 5.1): сітка T₀ × v, у кожній клітинці — результат моделі */
function limitGrid(p) {
  const key = JSON.stringify({ ...p, T0: 0, v: 0 });
  if (limitCache.key === key) return limitCache.grid;
  const f = MATERIALS[p.material].forge, nT = 14, nV = 11;
  const T = i => f.Tmin + (f.Tburn - 10 - f.Tmin) * i / (nT - 1), V = j => Math.exp(Math.log(120) * j / (nV - 1));
  const cells = [];
  for (let i = 0; i < nT; i++) for (let j = 0; j < nV; j++) {
    const r = simulateExtrusion({ ...p, T0: T(i), v: V(j) });
    const c = r.stallAt ? 'stall' : r.defects.some(d => d.key === 'exSpeedCrack') ? 'crack' : r.scrap ? 'scrap' : r.quality >= 80 ? 'ok' : 'weak';
    cells.push({ i, j, c });
  }
  const grid = { cells, nT, nV, Tlo: T(0), Thi: T(nT - 1) };
  limitCache = { key, grid };
  return grid;
}

function drawChart(cv, res, upto, p) {
  const { x, w, h } = setupCv(cv);
  const ink = css('--ink2'), line = css('--line'), acc = css('--acc'), bad = css('--bad'), ok = css('--ok'), sup = css('--sup');
  if (!res) { x.fillStyle = ink; x.fillText(t('noTrial'), 8, h / 2); return; }
  // ---- ліва панель: F(s) ----
  const Lm = 34, T = 14, B = 28, pw = Math.round(w * 0.6) - Lm - 6, ph = h - T - B;
  const sMax = res.S, fMax = niceMax(Math.max(res.pressFmax, res.Fpeak) / 1e6 * 1.08);
  const X = s => Lm + s / sMax * pw, Y = F => T + ph - F / fMax * ph;
  x.strokeStyle = line; x.lineWidth = 1; x.fillStyle = ink;
  for (let i = 0; i <= 4; i++) { const f = fMax * i / 4, y = Y(f); x.beginPath(); x.moveTo(Lm, y); x.lineTo(Lm + pw, y); x.stroke(); x.fillText(f.toFixed(f < 2 ? 1 : 0), 4, y + 4); }
  for (let i = 0; i <= 2; i++) { const s = sMax * i / 2; x.fillText(s.toFixed(0), X(s) - 8, h - 15); }
  x.fillText(t('ex.stroke'), Lm + pw - x.measureText(t('ex.stroke')).width, h - 2);
  x.fillText(t('force'), 4, 10);
  const yP = Y(res.pressFmax / 1e6);
  x.strokeStyle = bad; x.setLineDash([6, 4]); x.beginPath(); x.moveTo(Lm, yP); x.lineTo(Lm + pw, yP); x.stroke(); x.setLineDash([]);
  x.fillStyle = bad; x.fillText(t('ex.pressLim'), Lm + pw - x.measureText(t('ex.pressLim')).width, yP - 4);
  const n = Math.min(res.curve.length, upto ?? res.curve.length);
  x.strokeStyle = acc; x.lineWidth = 2.5; x.beginPath();
  for (let i = 0; i < n; i++) { const c = res.curve[i]; i ? x.lineTo(X(c.s), Y(c.F / 1e6)) : x.moveTo(X(c.s), Y(c.F / 1e6)); }
  x.stroke();
  // прорив (пік) і початок тріщин
  const bt = res.curve.find(c => c.s >= res.sBt);
  if (bt && n && res.curve[n - 1].s >= bt.s && !res.stallAt) {
    x.fillStyle = sup; x.beginPath(); x.arc(X(bt.s), Y(bt.F / 1e6), 4, 0, 7); x.fill();
    x.fillText(t('ex.bt'), Math.min(X(bt.s) + 6, Lm + pw - 40), Y(bt.F / 1e6) - 6);
  }
  if (res.crackAt && n && res.curve[n - 1].s >= res.crackAt.s) {
    const c = res.curve.find(q => q.s >= res.crackAt.s);
    x.fillStyle = bad; x.beginPath(); x.arc(X(c.s), Y(c.F / 1e6), 4, 0, 7); x.fill();
  }
  if (res.stallAt && n === res.curve.length) { x.strokeStyle = bad; x.lineWidth = 2; const sx = X(res.stallAt.s), sy = yP; x.beginPath(); x.moveTo(sx - 5, sy - 5); x.lineTo(sx + 5, sy + 5); x.moveTo(sx + 5, sy - 5); x.lineTo(sx - 5, sy + 5); x.stroke(); }

  // ---- права панель: гранична діаграма ----
  const g = limitGrid(p), gx = Math.round(w * 0.6) + 22, gw = w - gx - 6, gy = T + 10, gh = ph - 10;
  const cw = gw / g.nT, ch = gh / g.nV;
  const col = { ok, weak: ok, crack: acc, stall: bad, scrap: line };
  for (const c of g.cells) {
    x.globalAlpha = c.c === 'ok' ? 0.55 : c.c === 'weak' ? 0.22 : c.c === 'scrap' ? 0.6 : 0.45;
    x.fillStyle = col[c.c]; x.fillRect(gx + c.i * cw, gy + gh - (c.j + 1) * ch, cw + 0.5, ch + 0.5);
  }
  x.globalAlpha = 1; x.strokeStyle = line; x.strokeRect(gx, gy, gw, gh);
  x.fillStyle = ink; x.fillText(t('ex.limit'), gx, T);
  x.fillText(Math.round(g.Tlo) + '', gx - 2, gy + gh + 11); const th = Math.round(g.Thi) + ' °C'; x.fillText(th, gx + gw - x.measureText(th).width, gy + gh + 11);
  x.fillText('v', gx - 12, gy + 8); x.fillText('120', gx - 20, gy + 18); x.fillText('1', gx - 9, gy + gh);
  x.fillText('T₀', gx + gw / 2 - 6, h - 2);
  // поточна точка
  const px = gx + (p.T0 - g.Tlo) / (g.Thi - g.Tlo) * gw, py = gy + gh - Math.log(Math.max(1, p.v)) / Math.log(120) * gh;
  if (px >= gx - 4 && px <= gx + gw + 4) { x.strokeStyle = ink; x.lineWidth = 2; x.beginPath(); x.arc(px, py, 4.5, 0, 7); x.stroke(); }
  // легенда
  const lg = [[bad, 'S'], [acc, 'C']]; let lx = gx + gw - 34;
  for (const [c, s] of lg) { x.fillStyle = c; x.fillRect(lx, T - 8, 7, 7); x.fillStyle = ink; x.fillText(s, lx + 9, T - 1); lx += 18; }
}

export default {
  id: 'extrusion',
  building: 'extrude',
  unit: 'kg',
  cycle: 0.4, // реальних секунд (при 1×) на 1 кг виробу в серії
  name: { uk: 'Пресування (видавлювання)', en: 'Extrusion', de: 'Strangpressen' },

  defaults(tpl) {
    const e = tpl.extrusion, f = MATERIALS[tpl.material].forge;
    return { material: tpl.material, shape: e.shape || 'rod', d: e.d, wall: e.wall, w: e.w, t: e.t, uniform: !!e.uniform,
      method: 'direct', Dc: 100, L0: 300, butt: 8, T0: Math.round((f.Tmin + 0.4 * (f.Tmax - f.Tmin)) / 10) * 10,
      v: tpl.material === 'al' ? 5 : 30, lube: 'dry' };
  },

  controls(p, tpl, game) {
    const mat = MATERIALS[p.material], f = mat.forge, ex = EX[p.material];
    const sec = section(p), R = Math.PI / 4 * p.Dc ** 2 / sec.A;
    const Lmin = Math.round(1.5 * p.Dc / 10) * 10, Lmax = Math.round(4.5 * p.Dc / 10) * 10;
    p.L0 = Math.min(Lmax, Math.max(Lmin, p.L0));
    const stemBad = p.method === 'indirect' && sec.dc > 0.6 * p.Dc;
    return [
      { type: 'spec', lines: [
        `${t('ex.product')}: <b>${secLabel(p)} mm</b> · A = <b>${sec.A.toFixed(0)} mm²</b>`,
        `${t('ex.ratio')} R = <b class="${R < 10 ? 'bad' : ''}">${R.toFixed(1)}</b> · ε = ln R = <b>${Math.log(R).toFixed(2)}</b>`,
        p.uniform ? `<span class="hl">${t('ex.uniform')}</span>` : '',
        stemBad ? `<span class="bad">${t('ex.stemMax', { max: (0.6 * p.Dc).toFixed(0) })}</span>` : '',
        `<span class="muted">${L(PRESS.name)} · ${L(mat.name)}: ${f.Tmin}…${f.Tmax} °C · T<sub>cr</sub> ≈ ${f.Tmelt - ex.margin} °C</span>`] },
      { type: 'seg', name: 'method', label: t('ex.method'), options: [['direct', t('ex.direct')], ['indirect', t('ex.indirect'), !game.has('indirect')]] },
      { type: 'seg', name: 'Dc', label: t('ex.container'), options: CONTAINERS.map(d => [d, '⌀' + d]) },
      { type: 'range', name: 'L0', label: t('ex.billetL'), min: Lmin, max: Lmax, step: 10, unit: ' mm', rerender: true },
      { type: 'range', name: 'butt', label: t('ex.butt'), min: 3, max: 25, step: 1, unit: ' %' },
      { type: 'range', name: 'T0', label: t('temp'), min: 20, max: Math.round(f.Tmelt / 10) * 10 + 20, step: 10, unit: ' °C', live: true },
      { type: 'range', name: 'v', label: t('ex.speed'), min: 1, max: 120, step: 1, unit: ' mm/s' },
      { type: 'seg', name: 'lube', label: t('lube'), options: [['dry', L(LUBRICANTS.dry.name)], ['graphite', L(LUBRICANTS.graphite.name), !game.has('graphite')], ['glass', t('ex.glass'), !game.has('glasslube')]] }
    ];
  },

  simulate: (p) => simulateExtrusion(p),
  View: ExtrusionView,
  chart(cv, res, upto, p) { drawChart(cv, res, upto, p); },

  economics(res) {
    return { unitCost: unitCostPerKg(res), coalPerUnit: res.coalPerKg, scrapRate: Math.min(0.9, 0.02 + res.scrapRate + (100 - res.quality) / 400), trialCost: res.trialCost };
  },

  kv(res) {
    return [['R · ln R', `${res.R.toFixed(1)} · ${res.lnR.toFixed(2)}`], ['ε̇ · kf', `${res.epsRate.toFixed(1)} s⁻¹ · ${res.kf.toFixed(0)} MPa`],
      [t('ex.pPeak'), `${res.pPeak.toFixed(0)} MPa · ${(res.Fpeak / 1e6).toFixed(2)} MN`],
      [t('ex.Tex'), `${Math.round(res.TexMin)}…${Math.round(res.TexMax)} °C (≤ ${res.Tcrack})`],
      [t('ex.buttY'), `${res.Lb.toFixed(0)} mm (≥ ${res.LbMin.toFixed(0)}) · ${(res.yieldK * 100).toFixed(0)}%`],
      [t('ex.billet'), `⌀${res.Db} × ${res.L0} mm · ${res.massBillet.toFixed(1)} kg`],
      [t('ex.vExit'), res.vExit.toFixed(1) + ' m/min'], [t('coal'), res.coalPerKg.toFixed(2) + ' kg/kg']];
  },

  orderSpec(tpl) {
    const e = tpl.extrusion;
    return [t('ex.' + (e.shape || 'rod')) + ' ' + secLabel(e) + ' mm', e.uniform ? t('ex.uniformShort') : ''].filter(Boolean);
  },

  validate(o) {
    const e = o.extrusion || {}, shape = e.shape || 'rod';
    const ok = shape === 'rod' ? e.d > 3 : shape === 'tube' ? e.d > 5 && e.wall > 0.5 && e.wall < e.d / 2 : shape === 'bar' ? e.w > 2 && e.t > 1 : false;
    if (!ok) throw new Error('extrusion: shape rod{d} | tube{d, wall} | bar{w, t}');
    const A = section({ ...e, shape }).A;
    if (!(A < Math.PI / 4 * CONTAINERS[CONTAINERS.length - 1] ** 2 / 4)) throw new Error('extrusion: section too large (R < 4)');
  },

  product(tpl) { return { shape: 'profile', d: section({ shape: 'rod', ...tpl.extrusion }).dc }; },

  /** Пресовий цех: довгий світлий корпус з ліхтарем, піч для заготовок із трубою, стелаж з профілями */
  buildingModel() {
    const g = new THREE.Group();
    const wall = M('exWall', 0x7b8f9c), roof = M('exRoof', 0x45525c), alu = M('exAlu', 0xc9cdd2, { metalness: 0.7, roughness: 0.35 });
    g.add(box(10.4, 0.3, 6.4, M('stoneDark', PAL.stoneDark)));
    g.add(box(7.6, 3.2, 4.6, wall, 0.9, 0.3));                               // корпус преса
    g.add(gable(7.6, 4.6, 1.3, roof, 3.5, 0.3));
    g.add(box(5.2, 0.7, 1.2, wall, 0.9, 4.3));                               // світловий ліхтар
    g.add(gable(5.2, 1.2, 0.5, roof, 5.0, 0.15));
    windows(g, 7.6, 4.6, 2.2, 5);
    g.add(box(2.4, 2.4, 3.6, M('brick', PAL.brick), -4.1, 0.3, -0.3));      // піч нагріву заготовок
    g.add(cyl(0.28, 0.34, 4.6, M('iron', PAL.iron), -4.6, 2.7, -1.3, 12));  // сталева труба печі
    g.userData.chimney = new THREE.Vector3(-4.6, 7.5, -1.3);
    const fire = M('fire', 0xff6a10, { emissive: 0xff5a00, emissiveIntensity: 1.4 });
    const ember = box(1.0, 0.45, 0.08, fire, -4.1, 0.9, 1.52); ember.castShadow = false; g.add(ember); g.userData.ember = ember;
    g.add(box(2.6, 2.6, 0.12, M('black', 0x120c08), 1.8, 0.3, 2.32));       // ворота
    // стелаж з пресованими профілями
    for (const x of [-1.4, 1.2, 3.8]) g.add(box(0.15, 1.0, 0.9, M('iron', PAL.iron), x, 0.3, 3.0));
    for (let r = 0; r < 2; r++) for (let i = 0; i < 6; i++) {
      const bar = cyl(0.07, 0.07, 5.6, alu, 0, 0, 0, 8); bar.rotation.z = Math.PI / 2;
      bar.position.set(1.2, 1.38 + r * 0.16, 2.7 + i * 0.12); g.add(bar);
    }
    g.userData.light = { pos: new THREE.Vector3(-4.1, 1.2, 2.2), color: 0xff7a2a };
    return g;
  },

  texts: {
    uk: {
      'ex.method': 'Спосіб пресування', 'ex.direct': 'Пряме', 'ex.indirect': 'Зворотне', 'ex.container': 'Контейнер, мм',
      'ex.billetL': 'Довжина заготовки', 'ex.butt': 'Прес-залишок (від довжини)', 'ex.speed': 'Швидкість прес-штемпеля',
      'ex.glass': 'Скломастило', 'ex.product': 'Виріб', 'ex.ratio': 'Витяжка', 'ex.rod': 'Пруток', 'ex.tube': 'Труба', 'ex.bar': 'Шина',
      'ex.uniform': 'Рівні властивості по довжині прутка (стала T на виході)', 'ex.uniformShort': 'рівні властивості по довжині',
      'ex.stemMax': 'Зворотне: виріб має пройти крізь порожнистий штемпель (⌀ ≤ {max} мм)',
      'ex.stroke': 'Хід, мм', 'ex.pressLim': 'прес 5 МН', 'ex.bt': 'прорив', 'ex.limit': 'Гранична діаграма',
      'ex.pPeak': 'Тиск / зусилля (пік)', 'ex.Tex': 'T на виході з матриці', 'ex.buttY': 'Прес-залишок · вихід придатного',
      'ex.billet': 'Заготовка', 'ex.vExit': 'Швидкість витікання',
      'def.exBurnt': 'Пережог / підплавлення заготовки: {T} °C ≥ {Tb} °C. Невиправний брак.',
      'def.exOverheat': 'Перегрів заготовки: крупне зерно.',
      'def.exStall': 'Прес «застряг»: потрібне зусилля перевищило {F} МН на {pct}% ходу. Заготовку доведеться вирізати з контейнера. Гарячіша або коротша заготовка, менший контейнер чи зворотне пресування.',
      'def.exStemBore': 'Зворотне пресування: виріб ⌀{dc} мм не проходить крізь порожнистий штемпель (≤ {max} мм). Візьміть більший контейнер або пряме пресування.',
      'def.exGalling': 'Сталь без склозмащення налипає на матрицю: задири, «вимивання» матриці. Потрібне скломастило (спосіб Сежурне).',
      'def.exGlassCold': 'Скло не розм\'якло (метал холодніший за {T} °C): мастило не працює, включення скла на поверхні.',
      'def.exDieHeat': 'Повільне пресування сталі ({v} мм/с): матриця перегрівається і швидко зношується.',
      'def.exLubeAl': 'Алюміній пресують без мастила: мастило затягується в поверхню — пухирі й смуги.',
      'def.exPipe': 'Пресутяжина: прес-залишок {Lb} мм < {min} мм — окисна шкірка заготовки затягнута в серцевину виробу.',
      'def.exLowR': 'Мала витяжка R = {R} < 10: лита структура пропрацьована не повністю.',
      'def.exSpeedCrack': 'Поперечні тріщини «ялинка»: T на виході {T} °C > {Tc} °C (солідус − запас), {pct}% довжини. Зменште швидкість або температуру заготовки.',
      'def.exColdExit': 'Метал виходить надто холодним ({T} °C < {min} °C): гартування на пресі неповне, після штучного старіння (T5) міцність нижча.',
      'def.exSeam': 'Труба через камерну матрицю: при {T} °C зварні шви не зварюються надійно (потрібно ≥ 450 °C).',
      'def.exPCG': 'Пряме пресування: тепло тертя об контейнер підвищує температуру на виході під кінець ходу, тому властивості прутка після гартування на пресі нерівні по довжині, а в кінці можлива пресутяжина. Замовник вимагає зворотне пресування.',
      'def.exLubeCu': 'Мідь пресують без мастила із «сорочкою» (прес-шайба менша за контейнер). Зі змащеним контейнером окиснена поверхня заготовки виходить на поверхню виробу — пухирі й відшарування.',
      'def.exColdBillet': 'Заготовку АД31 нагріто лише до {T} °C (потрібно {min}…500 °C): Mg₂Si не встигає розчинитися за короткий час на виході, після старіння T5 міцність нижча.',
      'bld.extrude': 'Пресовий цех', 'bdesc.extrude': 'Горизонтальний гідравлічний прес 5 МН — малий прес для дрібних профілів (промислові — 10…50 МН): пряме і зворотне пресування прутків, труб і шин. Al і Cu — через плоскі матриці, сталь зі склом — через конічні; труби — через матрицю зі зварювальною камерою.'
    },
    en: {
      'ex.method': 'Extrusion method', 'ex.direct': 'Direct', 'ex.indirect': 'Indirect', 'ex.container': 'Container, mm',
      'ex.billetL': 'Billet length', 'ex.butt': 'Butt (of billet length)', 'ex.speed': 'Ram speed',
      'ex.glass': 'Glass lubricant', 'ex.product': 'Product', 'ex.ratio': 'Extrusion ratio', 'ex.rod': 'Rod', 'ex.tube': 'Tube', 'ex.bar': 'Bus bar',
      'ex.uniform': 'Uniform properties along the rod (constant exit temperature)', 'ex.uniformShort': 'uniform along the length',
      'ex.stemMax': 'Indirect: the product must pass through the hollow stem (⌀ ≤ {max} mm)',
      'ex.stroke': 'Stroke, mm', 'ex.pressLim': '5 MN press', 'ex.bt': 'breakthrough', 'ex.limit': 'Limit diagram',
      'ex.pPeak': 'Pressure / force (peak)', 'ex.Tex': 'Die exit temperature', 'ex.buttY': 'Butt · yield',
      'ex.billet': 'Billet', 'ex.vExit': 'Exit speed',
      'def.exBurnt': 'Billet burnt / incipient melting: {T} °C ≥ {Tb} °C. Irreparable scrap.',
      'def.exOverheat': 'Billet overheated: coarse grain.',
      'def.exStall': 'Sticker: the required force exceeded {F} MN at {pct}% of the stroke. The billet must be cut out of the container. Use a hotter or shorter billet, a smaller container or indirect extrusion.',
      'def.exStemBore': 'Indirect extrusion: a ⌀{dc} mm product does not pass through the hollow stem (≤ {max} mm). Use a larger container or direct extrusion.',
      'def.exGalling': 'Steel without glass lubrication welds to the die: galling and die wash-out. Glass lubricant (Séjournet process) is required.',
      'def.exGlassCold': 'The glass did not soften (metal below {T} °C): no lubrication, glass inclusions on the surface.',
      'def.exDieHeat': 'Slow steel extrusion ({v} mm/s): the die overheats and wears fast.',
      'def.exLubeAl': 'Aluminium is extruded unlubricated: lubricant gets into the surface — blisters and streaks.',
      'def.exPipe': 'Extrusion defect (pipe): butt {Lb} mm < {min} mm — the oxidised billet skin flowed into the product core.',
      'def.exLowR': 'Low extrusion ratio R = {R} < 10: cast structure not fully worked.',
      'def.exSpeedCrack': 'Fir-tree (speed) cracking: exit temperature {T} °C > {Tc} °C (solidus − margin) over {pct}% of the length. Reduce ram speed or billet temperature.',
      'def.exColdExit': 'Exit too cold ({T} °C < {min} °C): incomplete press quench, lower strength after artificial ageing (T5).',
      'def.exSeam': 'Tube through a porthole die: at {T} °C the seam welds are unreliable (≥ 450 °C needed).',
      'def.exPCG': 'Direct extrusion: container friction heats the metal towards the end of the stroke, so the press-quenched rod has non-uniform properties along its length and the back end may contain the extrusion defect. The customer requires indirect extrusion.',
      'def.exLubeCu': 'Copper is extruded unlubricated with a shell (the dummy block is smaller than the container). With a lubricated container the oxidised billet surface becomes the product surface — blisters and peeling.',
      'def.exColdBillet': '6063 billet heated only to {T} °C ({min}–500 °C needed): Mg₂Si has no time to dissolve during the short exit, lower strength after T5 ageing.',
      'bld.extrude': 'Extrusion shop', 'bdesc.extrude': 'Horizontal 5 MN hydraulic press — a small press for small sections (industrial ones are 10–50 MN): direct and indirect extrusion of rods, tubes and bus bars. Al and Cu through flat dies, glass-lubricated steel through conical dies; tubes through porthole (welding-chamber) dies.'
    },
    de: {
      'ex.method': 'Pressverfahren', 'ex.direct': 'Direkt', 'ex.indirect': 'Indirekt', 'ex.container': 'Blockaufnehmer, mm',
      'ex.billetL': 'Blocklänge', 'ex.butt': 'Pressrest (von der Blocklänge)', 'ex.speed': 'Stempelgeschwindigkeit',
      'ex.glass': 'Glasschmierung', 'ex.product': 'Strang', 'ex.ratio': 'Pressverhältnis', 'ex.rod': 'Stange', 'ex.tube': 'Rohr', 'ex.bar': 'Stromschiene',
      'ex.uniform': 'Gleichmäßige Eigenschaften über die Stangenlänge (konstante Austrittstemperatur)', 'ex.uniformShort': 'gleichmäßig über die Länge',
      'ex.stemMax': 'Indirekt: der Strang muss durch den Hohlstempel (⌀ ≤ {max} mm)',
      'ex.stroke': 'Weg, mm', 'ex.pressLim': 'Presse 5 MN', 'ex.bt': 'Durchbruch', 'ex.limit': 'Grenzdiagramm',
      'ex.pPeak': 'Druck / Kraft (Spitze)', 'ex.Tex': 'Strangaustrittstemperatur', 'ex.buttY': 'Pressrest · Ausbringen',
      'ex.billet': 'Pressblock', 'ex.vExit': 'Austrittsgeschwindigkeit',
      'def.exBurnt': 'Block verbrannt / angeschmolzen: {T} °C ≥ {Tb} °C. Ausschuss.',
      'def.exOverheat': 'Block überhitzt: Grobkorn.',
      'def.exStall': 'Presse steckengeblieben: benötigte Kraft über {F} MN bei {pct}% des Weges. Der Block muss aus dem Blockaufnehmer herausgearbeitet werden. Heißerer oder kürzerer Block, kleinerer Aufnehmer oder indirektes Pressen.',
      'def.exStemBore': 'Indirektes Pressen: ein Strang ⌀{dc} mm passt nicht durch den Hohlstempel (≤ {max} mm). Größeren Aufnehmer oder direktes Pressen wählen.',
      'def.exGalling': 'Stahl ohne Glasschmierung verschweißt mit der Matrize: Fressen, Auswaschen der Matrize. Glasschmierung (Ugine-Séjournet) ist nötig.',
      'def.exGlassCold': 'Das Glas ist nicht erweicht (Metall unter {T} °C): keine Schmierung, Glaseinschlüsse an der Oberfläche.',
      'def.exDieHeat': 'Langsames Pressen von Stahl ({v} mm/s): Matrize überhitzt, hoher Verschleiß.',
      'def.exLubeAl': 'Aluminium wird ohne Schmierung gepresst: Schmierstoff gerät in die Oberfläche — Blasen und Streifen.',
      'def.exPipe': 'Pressfehler (Trichter): Pressrest {Lb} mm < {min} mm — die oxidierte Blockhaut ist in den Strangkern geflossen.',
      'def.exLowR': 'Kleines Pressverhältnis R = {R} < 10: Gussgefüge nicht vollständig durchgeknetet.',
      'def.exSpeedCrack': 'Tannenbaumrisse (Warmrisse): Austrittstemperatur {T} °C > {Tc} °C (Solidus − Abstand) auf {pct}% der Länge. Geschwindigkeit oder Blocktemperatur senken.',
      'def.exColdExit': 'Strang zu kalt ({T} °C < {min} °C): unvollständige Pressenabschreckung, geringere Festigkeit nach Warmauslagerung (T5).',
      'def.exSeam': 'Rohr über Kammermatrize: bei {T} °C verschweißen die Pressnähte nicht sicher (≥ 450 °C nötig).',
      'def.exPCG': 'Direktes Strangpressen: die Reibung im Blockaufnehmer erwärmt den Werkstoff zum Pressende hin, die pressenabgeschreckte Stange hat ungleichmäßige Eigenschaften über die Länge, am Ende droht der Pressfehler. Der Kunde verlangt indirektes Pressen.',
      'def.exLubeCu': 'Kupfer wird ohne Schmierung mit Schale gepresst (Pressscheibe kleiner als der Aufnehmer). Bei geschmiertem Aufnehmer wird die oxidierte Blockoberfläche zur Strangoberfläche — Blasen und Abblätterungen.',
      'def.exColdBillet': 'EN AW-6063-Block nur auf {T} °C erwärmt (nötig {min}…500 °C): Mg₂Si löst sich in der kurzen Austrittszeit nicht vollständig, geringere Festigkeit nach T5-Auslagerung.',
      'bld.extrude': 'Strangpresserei', 'bdesc.extrude': 'Horizontale hydraulische Strangpresse 5 MN — eine kleine Presse für kleine Profile (industriell 10…50 MN): direktes und indirektes Pressen von Stangen, Rohren und Schienen. Al und Cu über Flachmatrizen, glasgeschmierter Stahl über konische Matrizen; Rohre über Kammermatrizen.'
    }
  },

  content: {
    id: 'proc-extrusion',
    title: { uk: 'Пресування (видавлювання) металів', en: 'Metal extrusion', de: 'Strangpressen von Metallen' },
    orders: [
      { id: 'al-window-tube', process: 'extrusion', material: 'al', qty: 40, price: 110, days: 6, rep: 5, know: 10, requires: 'extrusion',
        client: { uk: 'Віконна майстерня', en: 'Window workshop', de: 'Fensterbau-Werkstatt' },
        title: { uk: 'Труби АД31 ⌀30×2 для віконних рам', en: '6063 tubes ⌀30×2 for window frames', de: 'EN AW-6063 Rohre ⌀30×2 für Fensterrahmen' },
        extrusion: { shape: 'tube', d: 30, wall: 2 } },
      { id: 'cu-busbar', process: 'extrusion', material: 'cu', qty: 30, price: 185, days: 6, rep: 5, know: 10, requires: 'extrusion',
        client: { uk: 'Електропідстанція', en: 'Electrical substation', de: 'Umspannwerk' },
        title: { uk: 'Мідні шини 40×5 мм', en: 'Copper bus bars 40×5 mm', de: 'Kupferschienen 40×5 mm' },
        extrusion: { shape: 'bar', w: 40, t: 5 } },
      { id: 'al-machining-rod', process: 'extrusion', material: 'al', qty: 40, price: 125, days: 6, rep: 6, know: 12, requires: 'indirect',
        client: { uk: 'Приладобудівний завод', en: 'Instrument works', de: 'Gerätebauwerk' },
        title: { uk: 'Прутки АД31 ⌀30 для обробки різанням (рівні властивості по довжині)', en: '6063 rods ⌀30 for machining (uniform along the length)', de: 'EN AW-6063 Stangen ⌀30 zum Zerspanen (gleichmäßig über die Länge)' },
        extrusion: { shape: 'rod', d: 30, uniform: true } },
      { id: 'steel-shaft-rod', process: 'extrusion', material: 'st45', qty: 60, price: 62, days: 7, rep: 7, know: 14, requires: 'glasslube',
        client: { uk: 'Тракторний завод', en: 'Tractor plant', de: 'Traktorenwerk' },
        title: { uk: 'Пресовані прутки зі сталі 45 ⌀22', en: 'Extruded C45 steel rods ⌀22', de: 'Stranggepresste C45-Stangen ⌀22' },
        extrusion: { shape: 'rod', d: 22 } }
    ],
    articles: [
      { id: 'ex-ratio',
        title: { uk: 'Пресування: витяжка і зусилля', en: 'Extrusion: ratio and force', de: 'Strangpressen: Pressverhältnis und Kraft' },
        formula: { uk: 'p = kf·(0,8 + 1,5·ln R) + 4·τ·L/D;  R = A_конт / A_виробу', en: 'p = kf·(0.8 + 1.5·ln R) + 4·τ·L/D;  R = A_container / A_product', de: 'p = kf·(0,8 + 1,5·ln R) + 4·τ·L/D;  R = A_Rezipient / A_Profil' },
        body: {
          uk: 'Під час пресування (видавлювання) прес-штемпель через прес-шайбу тисне на нагріту заготовку в контейнері, і метал витікає крізь отвір матриці. Головна характеристика — витяжка (пресове відношення) R = A_конт / A_виробу, логарифмічна деформація ε = ln R. Тиск деформації росте пропорційно ln R (формула Джонсона p = kf·(a + b·ln R), a ≈ 0,8, b ≈ 1,2…1,5). Опір деформації kf сильно залежить від температури і трохи — від швидкості деформації ε̇ ≈ 6·v·ln R/D. У прямому пресуванні до цього додається тертя заготовки об контейнер: Δp = 4·τ·L/D, тому найбільше зусилля — на початку, у момент прориву металу в матрицю, а далі воно спадає разом із довжиною заготовки. Пресування дає великі витяжки (R = 10…100) за один хід — недосяжні для прокатки чи волочіння за один прохід.',
          en: 'In extrusion the ram pushes a heated billet in the container through a dummy block, and the metal flows out through the die opening. The key parameter is the extrusion ratio R = A_container / A_product with true strain ε = ln R. The deformation pressure grows with ln R (Johnson: p = kf·(a + b·ln R), a ≈ 0.8, b ≈ 1.2–1.5). The flow stress kf depends strongly on temperature and slightly on strain rate ε̇ ≈ 6·v·ln R/D. In direct extrusion container friction adds Δp = 4·τ·L/D, so the force peaks at the start, at breakthrough, and then falls as the billet gets shorter. Extrusion gives ratios of 10–100 in one stroke — impossible in one rolling or drawing pass.',
          de: 'Beim Strangpressen drückt der Pressstempel über die Pressscheibe den erwärmten Block im Blockaufnehmer durch die Matrizenöffnung. Kenngröße ist das Pressverhältnis R = A_Aufnehmer / A_Strang mit dem Umformgrad φ = ln R. Der Umformdruck wächst mit ln R (Johnson: p = kf·(a + b·ln R), a ≈ 0,8, b ≈ 1,2…1,5). Die Fließspannung kf hängt stark von der Temperatur und schwach von der Umformgeschwindigkeit φ̇ ≈ 6·v·ln R/D ab. Beim direkten Strangpressen kommt die Reibung im Blockaufnehmer hinzu: Δp = 4·τ·L/D — die Kraft ist beim Durchbruch am größten und fällt mit der Blocklänge. Pressverhältnisse von 10…100 in einem Hub sind beim Walzen oder Ziehen in einem Stich unerreichbar.' },
        quiz: { q: { uk: 'Чому в прямому пресуванні зусилля спадає по ходу?', en: 'Why does the force fall during the stroke in direct extrusion?', de: 'Warum fällt die Kraft beim direkten Strangpressen über dem Weg?' },
          options: [{ uk: 'Заготовка остигає', en: 'The billet cools down', de: 'Der Block kühlt ab' },
            { uk: 'Зменшується довжина заготовки, а з нею тертя об контейнер', en: 'The billet gets shorter, and so does the container friction', de: 'Der Block wird kürzer und damit die Reibung im Aufnehmer' },
            { uk: 'Зменшується витяжка R', en: 'The extrusion ratio R decreases', de: 'Das Pressverhältnis R sinkt' }], answer: 1 } },
      { id: 'ex-direct-indirect',
        title: { uk: 'Пряме і зворотне пресування, прес-залишок', en: 'Direct and indirect extrusion, the butt', de: 'Direktes und indirektes Strangpressen, Pressrest' },
        formula: { uk: 'F_пряме − F_зворотне ≈ π·D·L·τ', en: 'F_direct − F_indirect ≈ π·D·L·τ', de: 'F_vorwärts − F_rückwärts ≈ π·D·L·τ' },
        body: {
          uk: 'У прямому пресуванні метал витікає в напрямку руху штемпеля, і вся заготовка ковзає по контейнеру. Гарячі алюміній і мідь налипають на стінку, і заготовка зсувається по шару власного металу (τ ≈ 0,6…0,7·kf/√3), тому тертя може дати половину зусилля. Тепло зсуву нагріває кінець пресування, а в сплавах із Mn, Cr, Zr (6082, 2xxx) сильно здеформований зовнішній шар після гартування дає грубозернистий обідок. У зворотному пресуванні матриця сидить на порожнистому штемпелі, заготовка разом із контейнером рухається на неї і не ковзає — тертя немає, зусилля на 25…50% менше й стале, температура на виході рівномірна, властивості однакові по довжині. Обмеження — виріб має пройти крізь порожнистий штемпель. В обох способах заготовку не випресовують до кінця: прес-залишок (≈ 0,2…0,3·D контейнера у прямому і ≈ 0,1·D у зворотному пресуванні; від довжини заготовки він не залежить) містить окисну шкірку і забруднення. Якщо залишок закороткий, шкірка затягується в серцевину — пресутяжина (дефект кінця пресування).',
          en: 'In direct extrusion the metal flows in the direction of the ram and the whole billet slides along the container. Hot aluminium and copper stick to the wall and the billet shears along a layer of its own metal (τ ≈ 0.6–0.7·kf/√3), so friction can take half of the force. The shear heat warms the back end, and in alloys with Mn, Cr, Zr (6082, 2xxx) the heavily sheared outer layer forms a peripheral coarse-grain ring after solution treatment. In indirect extrusion the die sits on a hollow stem and the billet moves with the container onto it without sliding: no friction, 25–50% less and constant force, uniform exit temperature and properties along the length. The limitation: the product must pass through the hollow stem. In both methods the billet is not pushed out completely: the butt (≈ 0.2–0.3·D of the container in direct and ≈ 0.1·D in indirect extrusion, independent of the billet length) holds the oxidised skin and dirt. If it is too short, the skin is drawn into the core — the extrusion defect (pipe).',
          de: 'Beim direkten Strangpressen fließt der Werkstoff in Stempelrichtung, der ganze Block gleitet im Aufnehmer. Warmes Aluminium und Kupfer haften an der Wand, der Block schert in einer Schicht des eigenen Werkstoffs ab (τ ≈ 0,6…0,7·kf/√3); die Reibung kann die Hälfte der Kraft ausmachen. Die Scherwärme erwärmt das Pressende, und bei Legierungen mit Mn, Cr, Zr (6082, 2xxx) bildet die stark gescherte Randschicht nach dem Lösungsglühen einen Grobkornsaum. Beim indirekten Strangpressen sitzt die Matrize auf einem Hohlstempel, der Block bewegt sich mit dem Aufnehmer ohne Relativbewegung: keine Reibung, 25…50% weniger und konstante Kraft, gleichmäßige Austrittstemperatur und Eigenschaften über die Länge. Einschränkung: der Strang muss durch den Hohlstempel. In beiden Verfahren bleibt ein Pressrest (≈ 0,2…0,3·D des Aufnehmers beim direkten, ≈ 0,1·D beim indirekten Pressen, unabhängig von der Blocklänge) mit der oxidierten Blockhaut. Ist er zu kurz, fließt die Haut in den Strangkern — Pressfehler (Trichter).' },
        quiz: { q: { uk: 'Що дає зворотне пресування порівняно з прямим?', en: 'What does indirect extrusion give compared with direct?', de: 'Was bringt das indirekte gegenüber dem direkten Strangpressen?' },
          options: [{ uk: 'Більшу витяжку при тому самому контейнері', en: 'A larger ratio with the same container', de: 'Ein größeres Pressverhältnis bei gleichem Aufnehmer' },
            { uk: 'Можливість пресувати без прес-залишку', en: 'Extrusion without a butt', de: 'Pressen ohne Pressrest' },
            { uk: 'Немає тертя заготовки об контейнер: менше й стале зусилля', en: 'No billet–container friction: lower, constant force', de: 'Keine Reibung Block–Aufnehmer: geringere, konstante Kraft' }], answer: 2 } },
      { id: 'ex-limit',
        title: { uk: 'Гранична діаграма і скломастило', en: 'Limit diagram and glass lubrication', de: 'Grenzdiagramm und Glasschmierung' },
        formula: { uk: 'T_вих ≈ T_заг + η·p/(ρ·c) < T_солідус − запас', en: 'T_exit ≈ T_billet + η·p/(ρ·c) < T_solidus − margin', de: 'T_Austritt ≈ T_Block + η·p/(ρ·c) < T_Solidus − Abstand' },
        body: {
          uk: 'Робота деформації майже вся переходить у тепло: ΔT ≈ η·p/(ρ·c). Чим швидше пресувати, тим менше тепла встигає піти в інструмент і тим гарячіший метал на виході. Для сплаву АД31 (6063) солідус ≈ 615 °C; якщо метал на виході гарячіший за ≈ 575 °C, межі зерен підплавлюються і на поверхні з\'являються поперечні тріщини «ялинка». Тому існує гранична діаграма пресування: ліворуч (холодна заготовка, висока швидкість) — не вистачає зусилля преса, праворуч — тріщини. Робоче вікно між ними, а найвигідніше — у його верхньому куті (найбільша швидкість). Сталь при 1150…1250 °C без мастила налипає на матрицю; лише у 1950-х Ж. Сежурне (Ugine-Séjournet) запропонував скломастило: скло розм\'якає на гарячій заготовці, змащує й теплоізолює. Сталь пресують швидко, щоб матриця не перегрівалася.',
          en: 'Almost all the deformation work turns into heat: ΔT ≈ η·p/(ρ·c). The faster the extrusion, the less heat can flow into the tooling and the hotter the exit metal. For 6063 aluminium the solidus is ≈ 615 °C; if the exit temperature exceeds ≈ 575 °C, grain boundaries melt and transverse fir-tree cracks appear. Hence the extrusion limit diagram: on the left (cold billet, high speed) the press runs out of force, on the right the product cracks. The working window lies between, and the most economical point is at its top (highest speed). Steel at 1150–1250 °C welds to an unlubricated die; only in the 1950s J. Séjournet (Ugine) introduced glass lubrication: glass softens on the hot billet, lubricates and insulates. Steel is extruded fast so that the die does not overheat.',
          de: 'Fast die gesamte Umformarbeit wird zu Wärme: ΔT ≈ η·p/(ρ·c). Je schneller gepresst wird, desto weniger Wärme fließt ins Werkzeug und desto heißer tritt der Strang aus. Für EN AW-6063 liegt die Solidustemperatur bei ≈ 615 °C; über ≈ 575 °C Austrittstemperatur schmelzen Korngrenzen an und es entstehen Tannenbaumrisse. Daraus folgt das Grenzdiagramm: links (kalter Block, hohe Geschwindigkeit) reicht die Presskraft nicht, rechts reißt der Strang. Dazwischen liegt das Arbeitsfenster; am wirtschaftlichsten ist seine Spitze (höchste Geschwindigkeit). Stahl bei 1150…1250 °C verschweißt mit einer ungeschmierten Matrize; erst in den 1950er Jahren führte J. Séjournet (Ugine) die Glasschmierung ein: Glas erweicht am heißen Block, schmiert und isoliert. Stahl wird schnell gepresst, damit die Matrize nicht überhitzt.' },
        quiz: { q: { uk: 'Що обмежує швидкість пресування алюмінію згори?', en: 'What sets the upper limit of aluminium extrusion speed?', de: 'Was begrenzt die Pressgeschwindigkeit von Aluminium nach oben?' },
          options: [{ uk: 'Розігрів металу до солідусу — тріщини «ялинка»', en: 'Heating of the metal towards the solidus — fir-tree cracks', de: 'Erwärmung bis nahe Solidus — Tannenbaumrisse' },
            { uk: 'Зношування прес-шайби', en: 'Wear of the dummy block', de: 'Verschleiß der Pressscheibe' },
            { uk: 'Окалина на заготовці', en: 'Scale on the billet', de: 'Zunder am Block' }], answer: 0 } }
    ],
    research: [
      { id: 'extrusion', cost: 30, money: 1000, name: { uk: 'Пресування металів', en: 'Metal extrusion', de: 'Strangpressen' },
        desc: { uk: 'Дозволяє збудувати пресовий цех: горизонтальний прес 5 МН, контейнери ⌀80/100/125, пряме пресування прутків, труб і шин.', en: 'Allows building an extrusion shop: horizontal 5 MN press, containers ⌀80/100/125, direct extrusion of rods, tubes and bars.', de: 'Erlaubt den Bau einer Strangpresserei: horizontale 5-MN-Presse, Blockaufnehmer ⌀80/100/125, direktes Strangpressen von Stangen, Rohren und Schienen.' } },
      { id: 'indirect', cost: 20, money: 800, req: 'extrusion', name: { uk: 'Зворотне пресування', en: 'Indirect extrusion', de: 'Indirektes Strangpressen' },
        desc: { uk: 'Матриця на порожнистому штемпелі: немає тертя об контейнер, менше зусилля, рівномірна температура і властивості по довжині.', en: 'Die on a hollow stem: no container friction, lower force, uniform temperature and properties along the length.', de: 'Matrize auf dem Hohlstempel: keine Aufnehmerreibung, geringere Kraft, gleichmäßige Temperatur und Eigenschaften über die Länge.' } },
      { id: 'glasslube', cost: 25, money: 600, req: 'extrusion', name: { uk: 'Скломастило (спосіб Сежурне)', en: 'Glass lubrication (Séjournet)', de: 'Glasschmierung (Ugine-Séjournet)' },
        desc: { uk: 'Скло розм\'якає на гарячій сталі: m ≈ 0,03, теплоізоляція. Відкриває пресування сталі.', en: 'Glass softens on hot steel: m ≈ 0.03 and insulation. Opens steel extrusion.', de: 'Glas erweicht am heißen Stahl: m ≈ 0,03 und Wärmedämmung. Ermöglicht das Strangpressen von Stahl.' } }
    ]
  }
};
