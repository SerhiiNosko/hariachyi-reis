// Плагін процесу «Прокатка листа і смуги» (Walzen / flat rolling). Специфікація — src/processes/README.md
import * as THREE from 'three';
import { t, L } from '../i18n.js';
import { MATERIALS, COAL } from '../sim/materials.js';
import { simulateRolling, ROLL_LUBES, STANDS, schedule, frictionAt, biteMax } from '../sim/rolling.js';
import { RollingView } from '../card/rollingView.js';
import { box, cyl, gable, windows, M, PAL } from '../world/models.js';

// ---------- графік: навантаження за проходами ----------
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();
function setupCanvas(cv) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
  cv.width = w * dpr; cv.height = h * dpr;
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
  x.font = '12px Manrope, system-ui, sans-serif';
  return { x, w, h };
}

/** Стовпчики F/Fmax за проходами + точки tg α/μ (захоплення) + риски P/Pmax; межа = 1 */
function drawRolling(cv, res, upto) {
  const { x, w, h } = setupCanvas(cv);
  const ink = css('--ink2'), grid = css('--line'), acc = css('--acc'), bad = css('--bad'), ok = css('--ok'), sup = css('--sup');
  const Lm = 36, R = 10, T = 26, B = 28, pw = w - Lm - R, ph = h - T - B;
  if (!res) { x.fillStyle = ink; x.fillText(t('noTrial'), 8, T + ph / 2); return; }
  const top = 1.3, Y = v => T + ph - Math.min(top, Math.max(0, v)) / top * ph;
  x.strokeStyle = grid; x.fillStyle = ink; x.lineWidth = 1;
  for (const v of [0, 0.25, 0.5, 0.75, 1, 1.25]) { x.beginPath(); x.moveTo(Lm, Y(v)); x.lineTo(Lm + pw, Y(v)); x.stroke(); x.fillText(v.toFixed(2), 2, Y(v) + 4); }
  x.strokeStyle = bad; x.setLineDash([6, 4]); x.beginPath(); x.moveTo(Lm, Y(1)); x.lineTo(Lm + pw, Y(1)); x.stroke(); x.setLineDash([]);
  x.fillStyle = bad; x.fillText(t('rl.limit'), Lm + pw - x.measureText(t('rl.limit')).width, Y(1) - 4);
  // легенда
  let lx = Lm; x.fillStyle = ok; x.fillRect(lx, 7, 10, 10); x.fillStyle = ink; x.fillText(t('rl.lgF'), lx + 14, 16); lx += 24 + x.measureText(t('rl.lgF')).width;
  x.fillStyle = sup; x.beginPath(); x.arc(lx + 5, 12, 4.5, 0, 7); x.fill(); x.fillStyle = ink; x.fillText(t('rl.lgBite'), lx + 14, 16); lx += 24 + x.measureText(t('rl.lgBite')).width;
  x.fillStyle = ink; x.fillRect(lx, 11, 12, 2.5); x.fillText(t('rl.lgP'), lx + 16, 16);
  const n = Math.max(1, res.n), bw = pw / n, shown = Math.min(res.passes.length, upto ?? res.passes.length);
  for (let i = 0; i < shown; i++) {
    const p = res.passes[i], fr = p.F / res.Fmax, cx = Lm + i * bw + bw / 2;
    x.fillStyle = fr >= 1 ? bad : fr > 0.8 ? acc : ok;
    x.fillRect(Lm + i * bw + bw * 0.2, Y(fr), bw * 0.6, Y(0) - Y(fr));
    x.fillStyle = ink; x.fillRect(Lm + i * bw + bw * 0.12, Y(p.P / res.Pmax) - 1.2, bw * 0.76, 2.5);
    x.fillStyle = p.bite > 1 ? bad : sup; x.beginPath(); x.arc(cx, Y(p.bite), Math.min(5, bw * 0.22), 0, 7); x.fill();
    if (p.annealed) { x.fillStyle = sup; x.fillText('A', cx - 4, Y(1.25) + 4); }
    if (n <= 8) { x.fillStyle = ink; const s = (p.F / 1e6).toFixed(2); x.fillText(s, cx - x.measureText(s).width / 2, Math.max(T + 10, Y(fr) - 4)); }
  }
  x.fillStyle = ink;
  const every = n > 12 ? 2 : 1;
  for (let i = 0; i < n; i += every) x.fillText(String(i + 1), Lm + i * bw + bw / 2 - 3, h - 15);
  x.fillText(t('rl.passN'), Lm + pw - x.measureText(t('rl.passN')).width, h - 2);
}

// ---------- модель будівлі на мапі: довгий прокатний цех ≈ 13 × 6 м ----------
function makeRollingMill() {
  const g = new THREE.Group();
  g.add(box(13.6, 0.3, 6.8, M('stoneDark', PAL.stoneDark)));
  g.add(box(13, 3.6, 6, M('brick', PAL.brick), 0, 0.3));
  const roof = gable(6, 13, 1.7, M('roofDark', PAL.roofDark), 3.9, 0.35); roof.rotation.y = Math.PI / 2; g.add(roof);
  // світловий ліхтар на гребені
  g.add(box(9, 0.55, 1.1, M('iron', PAL.iron), 0, 5.25, 0));
  const lan = M('lantern', PAL.glowWin, { emissive: PAL.glowWin, emissiveIntensity: 0.25 });
  for (const z of [-0.56, 0.56]) { const s = box(8.4, 0.3, 0.04, lan, 0, 5.37, z); s.castShadow = false; g.add(s); }
  windows(g, 13, 6, 1.5, 6);
  // нагрівальна піч із високим димарем у торці
  g.add(box(2.8, 4.6, 3.4, M('stone', PAL.stone), -5.3, 0.3, -0.9));
  g.add(cyl(0.42, 0.55, 6.2, M('brick', PAL.brick), -5.8, 4.9, -1.6, 12));
  g.userData.chimney = new THREE.Vector3(-5.8, 11.3, -1.6);
  // ворота з виходом рольганга і гарячою смугою на ньому
  g.add(box(2.4, 2.4, 0.1, M('black', 0x120c08), 2.2, 0.3, 3.02));
  for (let x = 1.4; x <= 6.4; x += 0.5) { const r = cyl(0.08, 0.08, 0.6, M('steel', PAL.steel), x, 0, 3.4, 8); r.rotation.x = Math.PI / 2; r.position.y = 0.7; g.add(r); }
  g.add(box(5.4, 0.45, 0.1, M('iron', PAL.iron), 3.9, 0.3, 3.1)); g.add(box(5.4, 0.45, 0.1, M('iron', PAL.iron), 3.9, 0.3, 3.7));
  const hot = M('hotstrip', 0xff6a10, { emissive: 0xff5a00, emissiveIntensity: 1.4 });
  const strip = box(3.6, 0.05, 0.45, hot, 4.2, 0.78, 3.4); strip.castShadow = false; g.add(strip);
  g.userData.ember = strip;
  // маховик / муфта приводу на протилежному торці
  const pivot = new THREE.Group(); pivot.position.set(6.62, 2.0, -1.2); pivot.rotation.y = Math.PI / 2; g.add(pivot);
  const wheel = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.12, 6, 20), M('iron', PAL.iron)); wheel.castShadow = true; pivot.add(wheel);
  const spoke = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.12, 0.1), M('iron', PAL.iron)); wheel.add(spoke);
  g.userData.wheel = wheel; g.userData.wheelAxis = 'z';
  // рулони й пачка листів біля цеху
  for (let i = 0; i < 3; i++) { const c = cyl(0.42, 0.42, 0.6, M('steel', PAL.steel, { metalness: 0.6, roughness: 0.4 }), -0.8 - i * 1.0, 0, 3.45, 14); c.rotation.x = Math.PI / 2; c.position.y = 0.72; g.add(c); }
  for (let i = 0; i < 4; i++) g.add(box(1.8, 0.08, 0.6, M('steel', PAL.steel, { metalness: 0.6, roughness: 0.4 }), -4.6, 0.3 + i * 0.09, 3.45));
  g.userData.light = { pos: new THREE.Vector3(2.2, 1.3, 3.6), color: 0xff7a2a };
  return g;
}

// ---------- тексти ----------
const TX = {
  uk: {
    'rl.T0': 'Температура нагріву, °C', 'rl.passes': 'Кількість проходів', 'rl.sched': 'Розподіл обтиснень',
    'rl.sched.eps': 'рівні ε', 'rl.sched.dh': 'рівні Δh', 'rl.sched.taper': 'спадні', 'rl.stand': 'Кліть',
    'rl.D': 'Діаметр робочих валків D, мм', 'rl.lube': 'Мастило / МОР', 'rl.v': 'Швидкість прокатки, м/с',
    'rl.anneal': 'Проміжний відпал після кожних N проходів', 'rl.noAnneal': 'без відпалу',
    'rl.draft1': 'Δh першого проходу', 'rl.biteMax': 'Δh_max (захоплення, tg α ≤ μ)', 'rl.hot': 'гаряча прокатка', 'rl.Trec': 'рекристалізація',
    'rl.passN': 'Прохід', 'rl.limit': 'межа', 'rl.lgF': 'F/Fmax', 'rl.lgBite': 'tg α / μ', 'rl.lgP': 'P/Pmax',
    'rl.Fpeak': 'Макс. зусилля прокатки', 'rl.Ppeak': 'Макс. потужність', 'rl.alpha': 'Кут захоплення / arctg μ', 'rl.Tfin': 'Т кінця прокатки',
    'rl.cold': 'холодна', 'rl.eps': 'Деформація після відпалу φ', 'rl.uts': 'Міцність σв', 'rl.hmin': 'Мін. товщина (Стоун)',
    'rl.crown': 'Прогин валків', 'rl.coalKg': 'Вугілля на 1 кг', 'rl.width': 'Ширина (з розширенням)',
    'def.rlNoBite': 'Валки не захопили розкат у проході {pass}: кут захоплення α = {a}° > arctg μ = {b}°. Обтиснення Δh = {dh} мм, а можна не більше {max} мм. Більше проходів, більші валки або вище тертя.',
    'def.rlOverload': 'Перевантаження кліті у проході {pass}: зусилля прокатки {F} МН > {Fmax} МН — зруйнувався запобіжник (брехер). Зменште обтиснення, візьміть менші валки, мастило або нагрійте метал.',
    'def.rlStall': 'Двигун не потягнув у проході {pass}: потрібно {P} кВт > {Pmax} кВт. Зменште швидкість прокатки або обтиснення.',
    'def.rlEdge': 'Крайові тріщини у проході {pass}: накопичена деформація φ = {eps} > {lim}. Потрібен проміжний рекристалізаційний відпал або гаряча прокатка.',
    'def.rlMinGauge': 'Прохід {pass} неможливий: товщина нижча за мінімальну для цих валків (Стоун, ≈ {h} мм) — валки лише пружно сплющуються, обтиснення не відбувається. Потрібні менші робочі валки (кварто), краще мастило (менше μ) або відпал (менша σs).',
    'def.rlSurface': 'Замовник вимагає світлу холоднокатану поверхню: нагрів не вище {max} °C.',
    'def.rlColdFinish': 'Прокатка нижче температури гарячої деформації (прохід {pass}: {T} °C < {Tmin} °C): різнозернистість, наклеп, більше зусилля. Нагрійте вище або прокатуйте швидше.',
    'def.rlStick': 'Налипання м\'якого металу на сухі валки: задири на поверхні. Потрібне мастило.',
    'def.rlScale': 'Окалина: втрата {pct}% металу, вкатана окалина на поверхні.',
    'def.rlCrown': 'Різнотовщинність по ширині: прогин валків {c} мкм ({pct}% товщини). Зменште останнє обтиснення (спадний розподіл) або візьміть кліть кварто.',
    'def.rlLowUts': 'Міцність {uts} МПа < вимоги {min} МПа: замало холодної деформації після останнього відпалу.',
    'def.rlMelt': 'Метал розплавився — температура вище точки плавлення.',
    'def.rlBurnt': 'Пережог: окиснення меж зерен. Невиправний брак.',
    'def.rlOverheat': 'Перегрів: крупне зерно, знижена ударна в\'язкість.',
    'def.rlAboveMax': 'Вище верхньої межі гарячої деформації ({Tmax} °C): ризик перегріву, зайва окалина.',
    'bld.roll': 'Прокатний стан',
    'bdesc.roll': 'Реверсивна кліть дуо з рольгангами і нагрівальною піччю: гарячекатана і холоднокатана смуга, лист. Після дослідження — кліть кварто.'
  },
  en: {
    'rl.T0': 'Heating temperature, °C', 'rl.passes': 'Number of passes', 'rl.sched': 'Draft distribution',
    'rl.sched.eps': 'equal ε', 'rl.sched.dh': 'equal Δh', 'rl.sched.taper': 'tapering', 'rl.stand': 'Stand',
    'rl.D': 'Work roll diameter D, mm', 'rl.lube': 'Lubricant / coolant', 'rl.v': 'Rolling speed, m/s',
    'rl.anneal': 'Intermediate anneal every N passes', 'rl.noAnneal': 'no anneal',
    'rl.draft1': 'Δh of the first pass', 'rl.biteMax': 'Δh_max (bite, tan α ≤ μ)', 'rl.hot': 'hot rolling', 'rl.Trec': 'recrystallisation',
    'rl.passN': 'Pass', 'rl.limit': 'limit', 'rl.lgF': 'F/Fmax', 'rl.lgBite': 'tan α / μ', 'rl.lgP': 'P/Pmax',
    'rl.Fpeak': 'Peak roll force', 'rl.Ppeak': 'Peak power', 'rl.alpha': 'Bite angle / arctan μ', 'rl.Tfin': 'Finishing temperature',
    'rl.cold': 'cold', 'rl.eps': 'Strain since anneal φ', 'rl.uts': 'Strength UTS', 'rl.hmin': 'Minimum gauge (Stone)',
    'rl.crown': 'Roll deflection', 'rl.coalKg': 'Coal per kg', 'rl.width': 'Width (with spread)',
    'def.rlNoBite': 'The rolls failed to bite in pass {pass}: bite angle α = {a}° > arctan μ = {b}°. Draft Δh = {dh} mm, the limit is {max} mm. Use more passes, larger rolls or higher friction.',
    'def.rlOverload': 'Stand overloaded in pass {pass}: roll force {F} MN > {Fmax} MN — the breaker block failed. Reduce the draft, use smaller rolls, lubricate or heat the metal.',
    'def.rlStall': 'The motor stalled in pass {pass}: {P} kW needed > {Pmax} kW. Reduce rolling speed or the draft.',
    'def.rlEdge': 'Edge cracks in pass {pass}: accumulated strain φ = {eps} > {lim}. An intermediate recrystallisation anneal or hot rolling is needed.',
    'def.rlMinGauge': 'Pass {pass} is impossible: the gauge is below the minimum for these rolls (Stone, ≈ {h} mm) — the rolls only flatten elastically and no reduction occurs. Use smaller work rolls (four-high), better lubrication (lower μ) or anneal (lower flow stress).',
    'def.rlSurface': 'The customer requires a bright cold-rolled surface: heat no higher than {max} °C.',
    'def.rlColdFinish': 'Rolling below the hot-working temperature (pass {pass}: {T} °C < {Tmin} °C): mixed grain, work hardening, higher force. Heat more or roll faster.',
    'def.rlStick': 'Soft metal sticks to dry rolls: pick-up and scoring on the surface. Lubrication is needed.',
    'def.rlScale': 'Scale: {pct}% metal loss, rolled-in scale on the surface.',
    'def.rlCrown': 'Thickness variation across the width: roll deflection {c} µm ({pct}% of thickness). Reduce the last draft (tapering schedule) or use a four-high stand.',
    'def.rlLowUts': 'Strength {uts} MPa < required {min} MPa: not enough cold reduction after the last anneal.',
    'def.rlMelt': 'The metal melted — temperature above the melting point.',
    'def.rlBurnt': 'Burning: grain boundaries oxidised. Irreparable scrap.',
    'def.rlOverheat': 'Overheating: coarse grain, lower toughness.',
    'def.rlAboveMax': 'Above the upper hot-working limit ({Tmax} °C): overheating risk, extra scale.',
    'bld.roll': 'Rolling mill',
    'bdesc.roll': 'Two-high reversing stand with roller tables and a reheating furnace: hot- and cold-rolled strip and sheet. Four-high stand after research.'
  },
  de: {
    'rl.T0': 'Erwärmungstemperatur, °C', 'rl.passes': 'Anzahl der Stiche', 'rl.sched': 'Stichplan',
    'rl.sched.eps': 'gleiche φ', 'rl.sched.dh': 'gleiche Δh', 'rl.sched.taper': 'fallend', 'rl.stand': 'Gerüst',
    'rl.D': 'Arbeitswalzendurchmesser D, mm', 'rl.lube': 'Schmierstoff / Kühlmittel', 'rl.v': 'Walzgeschwindigkeit, m/s',
    'rl.anneal': 'Zwischenglühen alle N Stiche', 'rl.noAnneal': 'ohne Glühen',
    'rl.draft1': 'Δh des ersten Stichs', 'rl.biteMax': 'Δh_max (Greifbedingung, tan α ≤ μ)', 'rl.hot': 'Warmwalzen', 'rl.Trec': 'Rekristallisation',
    'rl.passN': 'Stich', 'rl.limit': 'Grenze', 'rl.lgF': 'F/Fmax', 'rl.lgBite': 'tan α / μ', 'rl.lgP': 'P/Pmax',
    'rl.Fpeak': 'Max. Walzkraft', 'rl.Ppeak': 'Max. Leistung', 'rl.alpha': 'Greifwinkel / arctan μ', 'rl.Tfin': 'Walzendtemperatur',
    'rl.cold': 'kalt', 'rl.eps': 'Umformgrad seit Glühen φ', 'rl.uts': 'Zugfestigkeit Rm', 'rl.hmin': 'Minimale Walzdicke (Stone)',
    'rl.crown': 'Walzendurchbiegung', 'rl.coalKg': 'Kohle je kg', 'rl.width': 'Breite (mit Breitung)',
    'def.rlNoBite': 'Die Walzen greifen im Stich {pass} nicht: Greifwinkel α = {a}° > arctan μ = {b}°. Stichabnahme Δh = {dh} mm, zulässig höchstens {max} mm. Mehr Stiche, größere Walzen oder höhere Reibung.',
    'def.rlOverload': 'Gerüst überlastet im Stich {pass}: Walzkraft {F} MN > {Fmax} MN — der Brechtopf ist gebrochen. Stichabnahme verringern, kleinere Walzen, Schmierung oder höhere Temperatur.',
    'def.rlStall': 'Der Motor bleibt im Stich {pass} stehen: {P} kW nötig > {Pmax} kW. Walzgeschwindigkeit oder Stichabnahme verringern.',
    'def.rlEdge': 'Kantenrisse im Stich {pass}: Umformgrad φ = {eps} > {lim}. Zwischenglühen (Rekristallisation) oder Warmwalzen nötig.',
    'def.rlMinGauge': 'Stich {pass} ist unmöglich: die Dicke liegt unter der Mindestdicke für diese Walzen (Stone, ≈ {h} mm) — die Walzen plätten nur elastisch ab, es findet keine Abnahme statt. Kleinere Arbeitswalzen (Quarto), bessere Schmierung (kleineres μ) oder Glühen (kleinere Fließspannung).',
    'def.rlSurface': 'Der Kunde fordert eine blanke kaltgewalzte Oberfläche: Erwärmung höchstens {max} °C.',
    'def.rlColdFinish': 'Walzen unterhalb der Warmumformtemperatur (Stich {pass}: {T} °C < {Tmin} °C): Mischkorn, Verfestigung, höhere Walzkraft. Höher erwärmen oder schneller walzen.',
    'def.rlStick': 'Weiches Metall klebt an trockenen Walzen: Aufschweißungen und Riefen. Schmierung nötig.',
    'def.rlScale': 'Zunder: {pct}% Metallverlust, eingewalzter Zunder.',
    'def.rlCrown': 'Dickenunterschied über die Breite: Walzendurchbiegung {c} µm ({pct}% der Dicke). Letzten Stich verringern (fallender Stichplan) oder Quarto-Gerüst verwenden.',
    'def.rlLowUts': 'Festigkeit {uts} MPa < gefordert {min} MPa: zu wenig Kaltumformung nach dem letzten Glühen.',
    'def.rlMelt': 'Das Metall ist geschmolzen — Temperatur über dem Schmelzpunkt.',
    'def.rlBurnt': 'Verbrennen: Korngrenzen oxidiert. Nicht reparierbarer Ausschuss.',
    'def.rlOverheat': 'Überhitzung: Grobkorn, geringere Zähigkeit.',
    'def.rlAboveMax': 'Über der oberen Warmumformgrenze ({Tmax} °C): Überhitzungsgefahr, mehr Zunder.',
    'bld.roll': 'Walzwerk',
    'bdesc.roll': 'Duo-Reversiergerüst mit Rollgängen und Wärmofen: warm- und kaltgewalztes Band und Blech. Quarto-Gerüst nach Forschung.'
  }
};

// ---------- вміст: замовлення, статті, дослідження ----------
const CONTENT = {
  id: 'proc-rolling',
  title: { uk: 'Прокатка', en: 'Rolling', de: 'Walzen' },
  research: [
    { id: 'rolling', cost: 30, money: 1200, name: { uk: 'Прокатне виробництво', en: 'Rolling technology', de: 'Walztechnik' },
      desc: { uk: 'Дозволяє збудувати прокатний стан: реверсивна кліть дуо, валки ⌀250 і ⌀400 мм, 2 МН, 350 кВт.', en: 'Allows building a rolling mill: two-high reversing stand, rolls ⌀250 and ⌀400 mm, 2 MN, 350 kW.', de: 'Erlaubt den Bau eines Walzwerks: Duo-Reversiergerüst, Walzen ⌀250 und ⌀400 mm, 2 MN, 350 kW.' } },
    { id: 'quarto', cost: 25, money: 2500, req: 'rolling', name: { uk: 'Кліть кварто', en: 'Four-high stand', de: 'Quarto-Gerüst' },
      desc: { uk: 'Малі робочі валки ⌀100/⌀160 мм спираються на опорні ⌀450 мм: менше зусилля і мінімальна товщина, майже без прогину. 3 МН, 450 кВт. Відкриває тонку пружинну стрічку.', en: 'Small work rolls ⌀100/⌀160 mm backed by ⌀450 mm backup rolls: lower force and minimum gauge, almost no deflection. 3 MN, 450 kW. Opens thin spring strip.', de: 'Kleine Arbeitswalzen ⌀100/⌀160 mm, gestützt von Stützwalzen ⌀450 mm: geringere Walzkraft und Mindestdicke, kaum Durchbiegung. 3 MN, 450 kW. Ermöglicht dünnes Federband.' } }
  ],
  orders: [
    { id: 'rl-hot-strip', process: 'rolling', material: 'st3', qty: 150, price: 36, days: 6, rep: 5, know: 10, requires: 'rolling',
      client: { uk: 'Вагонобудівний завод', en: 'Railcar plant', de: 'Waggonbauwerk' },
      title: { uk: 'Гарячекатана смуга 6 мм зі сляба', en: 'Hot-rolled strip 6 mm from a slab', de: 'Warmband 6 mm aus der Bramme' },
      rolling: { h0: 40, h1: 6, b: 200 } },
    { id: 'rl-al-sheet', process: 'rolling', material: 'al', qty: 100, price: 80, days: 6, rep: 4, know: 10, requires: 'rolling',
      client: { uk: 'Покрівельна артіль', en: 'Roofing cooperative', de: 'Dachdeckergenossenschaft' },
      title: { uk: 'Алюмінієвий лист 1 мм', en: 'Aluminium sheet 1 mm', de: 'Aluminiumblech 1 mm' },
      rolling: { h0: 8, h1: 1.0, b: 500 } },
    { id: 'rl-cu-strip', process: 'rolling', material: 'cu', qty: 60, price: 150, days: 7, rep: 5, know: 12, requires: 'rolling',
      client: { uk: 'Трансформаторний завод', en: 'Transformer works', de: 'Transformatorenwerk' },
      title: { uk: 'Холоднокатана мідна стрічка 0,7 мм (напівтверда)', en: 'Cold-rolled copper strip 0.7 mm (half-hard)', de: 'Kaltgewalztes Kupferband 0,7 mm (halbhart)' },
      rolling: { h0: 8, h1: 0.7, b: 120, maxTemp: 100, minUts: 300 } },
    { id: 'rl-spring-strip', process: 'rolling', material: 's65g', qty: 40, price: 80, days: 8, rep: 7, know: 14, requires: 'quarto',
      client: { uk: 'Годинникова фабрика', en: 'Clock factory', de: 'Uhrenfabrik' },
      title: { uk: 'Пружинна стрічка 0,15 мм', en: 'Spring strip 0.15 mm', de: 'Federband 0,15 mm' },
      rolling: { h0: 1.0, h1: 0.15, b: 120, maxTemp: 100, minUts: 850 } }
  ],
  articles: [
    { id: 'rl-bite',
      title: { uk: 'Захоплення металу валками', en: 'Bite: how rolls grip the metal', de: 'Greifbedingung beim Walzen' },
      formula: { uk: 'tg α ≤ μ,   cos α = 1 − Δh/D,   Δh_max = D·(1 − cos(arctg μ)) ≈ μ²·R', en: 'tan α ≤ μ,   cos α = 1 − Δh/D,   Δh_max = D·(1 − cos(arctan μ)) ≈ μ²·R', de: 'tan α ≤ μ,   cos α = 1 − Δh/D,   Δh_max = D·(1 − cos(arctan μ)) ≈ μ²·R' },
      body: {
        uk: 'Валки затягують розкат у валковий зазор лише силою тертя. На вході валок тисне на метал нормальною силою N, яка виштовхує смугу назад, а сила тертя μN тягне її вперед. Захоплення відбудеться, якщо μ·cos α ≥ sin α, тобто tg α ≤ μ, де α — кут захоплення, cos α = 1 − Δh/D. Звідси граничне обтиснення за прохід Δh_max = D·(1 − cos(arctg μ)) ≈ μ²·R. При гарячій прокатці без мастила μ ≈ 0,3–0,4 (кут захоплення 17–22°), при холодній з емульсією — 0,05–0,1 (3–6°). Тому холодну смугу обтискають за багато проходів малими Δh, а більші валки дозволяють більші обтиснення. Рівні абсолютні обтиснення Δh дають однаковий кут захоплення в усіх проходах. Після захоплення сталий процес можливий і при α ≈ 2·arctg μ — але спершу метал треба захопити (Целиков, Грудев).',
        en: 'Rolls pull the slab into the roll gap by friction alone. At entry the roll presses on the metal with a normal force N that pushes the strip back, while the friction force μN pulls it in. Bite occurs if μ·cos α ≥ sin α, i.e. tan α ≤ μ, where α is the bite angle and cos α = 1 − Δh/D. Hence the maximum draft per pass Δh_max = D·(1 − cos(arctan μ)) ≈ μ²·R. Dry hot rolling has μ ≈ 0.3–0.4 (bite angles 17–22°), cold rolling with emulsion 0.05–0.1 (3–6°). That is why cold strip is reduced in many passes with small drafts, and why larger rolls allow larger drafts. Equal absolute drafts Δh give the same bite angle in every pass. Once bitten, steady rolling is possible up to α ≈ 2·arctan μ — but the metal has to be bitten first (Dieter, Roberts).',
        de: 'Die Walzen ziehen das Walzgut allein durch Reibung in den Walzspalt. Am Eintritt drückt die Walze mit der Normalkraft N, die das Band zurückschiebt, während die Reibkraft μN es hineinzieht. Gegriffen wird, wenn μ·cos α ≥ sin α, also tan α ≤ μ; α ist der Greifwinkel, cos α = 1 − Δh/D. Daraus folgt die größte Stichabnahme Δh_max = D·(1 − cos(arctan μ)) ≈ μ²·R. Beim trockenen Warmwalzen ist μ ≈ 0,3–0,4 (Greifwinkel 17–22°), beim Kaltwalzen mit Emulsion 0,05–0,1 (3–6°). Deshalb wird Kaltband in vielen Stichen mit kleinen Abnahmen gewalzt, und größere Walzen erlauben größere Abnahmen. Gleiche absolute Abnahmen Δh ergeben in jedem Stich denselben Greifwinkel. Im stationären Walzen ist α bis etwa 2·arctan μ möglich — aber zuerst muss gegriffen werden (Lange, Umformtechnik).' },
      quiz: { q: { uk: 'μ = 0,1, валки D = 400 мм. Яке найбільше обтиснення за прохід?', en: 'μ = 0.1, rolls D = 400 mm. What is the maximum draft per pass?', de: 'μ = 0,1, Walzen D = 400 mm. Wie groß ist die maximale Stichabnahme?' },
        options: [{ uk: '≈ 2 мм', en: '≈ 2 mm', de: '≈ 2 mm' }, { uk: '≈ 40 мм', en: '≈ 40 mm', de: '≈ 40 mm' }, { uk: '≈ 0,2 мм', en: '≈ 0.2 mm', de: '≈ 0,2 mm' }], answer: 0 } },
    { id: 'rl-force',
      title: { uk: 'Зусилля прокатки і кліть кварто', en: 'Roll force and the four-high stand', de: 'Walzkraft und Quarto-Gerüst' },
      formula: { uk: 'F = 1,155·k̄f·b·l_d·Q_p,   l_d = √(R·Δh),   Q_p = (e^Q − 1)/Q, Q = μ·l_d/h_m,   h_min ≈ 3,58·D·μ·kf/E', en: 'F = 1.155·k̄f·b·l_d·Q_p,   l_d = √(R·Δh),   Q_p = (e^Q − 1)/Q, Q = μ·l_d/h_m,   h_min ≈ 3.58·D·μ·kf/E', de: 'F = 1,155·kfm·b·l_d·Q_p,   l_d = √(R·Δh),   Q_p = (e^Q − 1)/Q, Q = μ·l_d/h_m,   h_min ≈ 3,58·D·μ·kf/E' },
      body: {
        uk: 'Зусилля прокатки — це середній тиск, помножений на площу контакту b·l_d, де довжина осередку деформації l_d = √(R·Δh). Середній тиск дорівнює опору деформації 1,155·k̄f (плоска деформація: ширина майже не змінюється) помноженому на коефіцієнт напруженого стану Q_p, що враховує тертя: Q_p = (e^Q − 1)/Q, Q = μ·l_d/h_m. Чим довша дуга контакту відносно товщини, тим вищий «пагорб тиску». Тому великі валки, які краще захоплюють, потребують більшого зусилля й потужності P = 2·F·λ·l_d·v/R (λ ≈ 0,45–0,5). Під тиском валки ще й пружно сплющуються (Хічкок) і прогинаються: існує мінімальна товщина, тонше якої смугу не прокатати (Стоун: h_min ≈ 3,58·D·μ·kf/E), а посередині ширини смуга виходить товщою. Кліть кварто має малі робочі валки, що спираються на великі опорні: мале зусилля, мала h_min і майже немає прогину.',
        en: 'Roll force is the mean pressure times the contact area b·l_d, where the projected arc of contact l_d = √(R·Δh). The mean pressure is the plane-strain flow stress 1.155·k̄f (width hardly changes) times a friction factor Q_p = (e^Q − 1)/Q, Q = μ·l_d/h_m. The longer the arc relative to the thickness, the higher the friction hill. So larger rolls, which bite better, need more force and power P = 2·F·λ·l_d·v/R (λ ≈ 0.45–0.5). Under load the rolls also flatten elastically (Hitchcock) and bend: there is a minimum gauge below which the strip cannot be rolled (Stone: h_min ≈ 3.58·D·μ·kf/E), and the strip comes out thicker in the middle. A four-high stand has small work rolls supported by large backup rolls: low force, small h_min and almost no deflection.',
        de: 'Die Walzkraft ist der mittlere Druck mal der gedrückten Fläche b·l_d, mit der gedrückten Länge l_d = √(R·Δh). Der mittlere Druck ist der Formänderungswiderstand 1,155·k̄f (ebener Formänderungszustand, die Breite ändert sich kaum) mal dem Reibungsfaktor Q_p = (e^Q − 1)/Q, Q = μ·l_d/h_m. Je länger der Walzspalt im Verhältnis zur Dicke, desto höher der Druckberg. Größere Walzen greifen besser, brauchen aber mehr Walzkraft und Leistung P = 2·F·λ·l_d·v/R (λ ≈ 0,45–0,5). Unter Last plätten die Walzen elastisch ab (Hitchcock) und biegen sich durch: Es gibt eine Mindestdicke (Stone: h_min ≈ 3,58·D·μ·kf/E), und das Band wird in der Mitte dicker. Das Quarto-Gerüst hat kleine Arbeitswalzen, gestützt von großen Stützwalzen: geringe Walzkraft, kleine Mindestdicke, kaum Durchbiegung.' },
      quiz: { q: { uk: 'Навіщо в кліті кварто малі робочі валки?', en: 'Why does a four-high stand have small work rolls?', de: 'Warum hat ein Quarto-Gerüst kleine Arbeitswalzen?' },
        options: [{ uk: 'Щоб краще захоплювати товстий сляб', en: 'To bite thick slabs better', de: 'Um dicke Brammen besser zu greifen' }, { uk: 'Щоб зменшити зусилля й мінімальну товщину тонкої смуги', en: 'To reduce force and minimum gauge for thin strip', de: 'Um Walzkraft und Mindestdicke bei dünnem Band zu senken' }, { uk: 'Щоб швидше охолоджувати смугу', en: 'To cool the strip faster', de: 'Um das Band schneller zu kühlen' }], answer: 1 } },
    { id: 'rl-hotcold',
      title: { uk: 'Гаряча і холодна прокатка', en: 'Hot and cold rolling', de: 'Warm- und Kaltwalzen' },
      formula: { uk: 'φ = 1,155·ln(h₀/h₁),   σв ≈ σв0·(1 + a·√φ)', en: 'φ = 1.155·ln(h₀/h₁),   UTS ≈ UTS₀·(1 + a·√φ)', de: 'φ = 1,155·ln(h₀/h₁),   Rm ≈ Rm₀·(1 + a·√φ)' },
      body: {
        uk: 'Гарячу прокатку ведуть вище температури рекристалізації: сталь Ст3 нагрівають до 1150–1250 °C і закінчують прокатку не нижче ≈ 800 °C. Опір деформації в 5–10 разів менший, ніж у холодному стані, а наклеп знімається між проходами. Але тонка смуга швидко остигає випромінюванням і від контакту з холодними валками, а на поверхні утворюється окалина, тому прокатують швидко, а останні проходи роблять, поки метал гарячий. Холодна прокатка дає світлу поверхню, точні розміри і зміцнення (наклеп), але потребує великих зусиль і мастила. Коли накопичена деформація перевищує пластичність металу, на кромках з\'являються крайові тріщини — потрібен проміжний рекристалізаційний відпал. Міцність готової стрічки визначає деформація після останнього відпалу: для «напівтвердого» стану відпал ставлять не в кінці маршруту.',
        en: 'Hot rolling is done above the recrystallisation temperature: S235 steel is heated to 1150–1250 °C and finished no lower than ≈ 800 °C. Flow stress is 5–10 times lower than cold and work hardening is removed between passes. But thin strip cools quickly by radiation and by contact with the cold rolls, and scale forms, so rolling must be fast and the last passes done while the metal is still hot. Cold rolling gives a bright surface, close tolerances and strength from work hardening, but needs high forces and lubrication. When accumulated strain exceeds the ductility of the metal, edge cracks appear — an intermediate recrystallisation anneal is needed. Strength of the finished strip depends on the strain after the last anneal: for a half-hard temper the anneal is not placed at the end of the schedule.',
        de: 'Warmwalzen erfolgt oberhalb der Rekristallisationstemperatur: S235 wird auf 1150–1250 °C erwärmt, die Walzendtemperatur liegt nicht unter ≈ 800 °C. Die Fließspannung ist 5–10-mal kleiner als kalt, die Verfestigung wird zwischen den Stichen abgebaut. Dünnes Band kühlt aber durch Strahlung und Kontakt mit den kalten Walzen schnell ab, und es bildet sich Zunder — also schnell walzen und die letzten Stiche im warmen Zustand fertigen. Kaltwalzen liefert blanke Oberfläche, enge Toleranzen und Festigkeit durch Verfestigung, braucht aber hohe Walzkräfte und Schmierung. Übersteigt der Umformgrad das Formänderungsvermögen, entstehen Kantenrisse — ein Zwischenglühen (Rekristallisation) ist nötig. Die Festigkeit des Fertigbands bestimmt der Umformgrad nach dem letzten Glühen: für „halbhart“ wird nicht am Ende geglüht.' },
      quiz: { q: { uk: 'При холодній прокатці мідної смуги з\'явилися крайові тріщини. Що робити?', en: 'Edge cracks appeared while cold rolling copper strip. What should you do?', de: 'Beim Kaltwalzen von Kupferband entstehen Kantenrisse. Was tun?' },
        options: [{ uk: 'Збільшити швидкість прокатки', en: 'Increase rolling speed', de: 'Walzgeschwindigkeit erhöhen' }, { uk: 'Поставити проміжний рекристалізаційний відпал', en: 'Add an intermediate recrystallisation anneal', de: 'Ein Zwischenglühen einfügen' }, { uk: 'Прокатувати без мастила', en: 'Roll without lubricant', de: 'Ohne Schmierung walzen' }], answer: 1 } }
  ]
};

export default {
  id: 'rolling',
  building: 'roll',
  unit: 'kg',
  cycle: 0.35, // реальних секунд (при 1×) на 1 кг смуги
  name: { uk: 'Прокатка', en: 'Flat rolling', de: 'Walzen' },

  defaults(tpl, game) {
    const r = tpl.rolling, mat = MATERIALS[tpl.material];
    return { material: tpl.material, h0: r.h0, h1: r.h1, b: r.b, maxTemp: r.maxTemp, minUts: r.minUts,
      T0: r.maxTemp != null ? 20 : mat.forge.Tmax - 80, passes: 6, sched: 'eps', stand: 'duo', D: 400,
      lube: 'dry', v: 1, annealEvery: 0 };
  },

  controls(p, tpl, game) {
    const mat = MATERIALS[p.material], f = mat.forge;
    const st = STANDS[p.stand] || STANDS.duo;
    if (!st.rolls.includes(p.D)) p.D = st.rolls[st.rolls.length - 1];
    const hs = schedule(p.h0, p.h1, p.passes, p.sched), dh1 = Math.max(...hs.slice(1).map((h, i) => hs[i] - h));
    const mu = frictionAt(p.lube, mat, p.T0, p.v), dmax = biteMax(p.D, mu);
    const an = p.passes < 2;
    return [
      { type: 'spec', lines: [
        `${p.h0} → <b>${p.h1} mm</b> × ${p.b} mm · φ = <b>${(1.155 * Math.log(p.h0 / p.h1)).toFixed(2)}</b>`,
        p.maxTemp != null ? `<span class="hl">T ≤ ${p.maxTemp} °C</span>` : '', p.minUts ? `<span class="hl">σв ≥ ${p.minUts} MPa</span>` : '',
        `${t('rl.draft1')}: <b class="${dh1 > dmax ? 'bad' : ''}">${dh1.toFixed(2)} mm</b> · ${t('rl.biteMax')}: <b>${dmax.toFixed(2)} mm</b> (μ ≈ ${mu.toFixed(2)})`,
        `<span class="muted">${L(mat.name)}: ${t('rl.hot')} ${f.Tmin}…${f.Tmax} °C · ${t('rl.Trec')} ${mat.Trec0}…${mat.Trec1} °C</span>`] },
      { type: 'range', name: 'T0', label: t('rl.T0'), min: 20, max: Math.round(f.Tmelt + 40), step: 10, unit: ' °C', live: true },
      { type: 'range', name: 'passes', label: t('rl.passes'), min: 1, max: 16, step: 1, rerender: true },
      { type: 'seg', name: 'sched', label: t('rl.sched'), options: ['eps', 'dh', 'taper'].map(k => [k, t('rl.sched.' + k)]) },
      { type: 'seg', name: 'stand', label: t('rl.stand'), options: Object.entries(STANDS).map(([k, s]) => [k, L(s.name), s.research && !game.has(s.research)]) },
      { type: 'seg', name: 'D', label: t('rl.D'), options: st.rolls.map(d => [d, '⌀' + d]) },
      { type: 'seg', name: 'lube', label: t('rl.lube'), options: Object.entries(ROLL_LUBES).map(([k, l]) => [k, L(l.name)]) },
      { type: 'range', name: 'v', label: t('rl.v'), min: 0.3, max: 3, step: 0.1, rerender: true },
      { type: 'seg', name: 'annealEvery', label: t('rl.anneal'), options: [[0, t('rl.noAnneal')], ...[1, 2, 3, 4, 5, 6].map(k => [k, String(k), an || k >= p.passes])] }
    ];
  },

  simulate: (p) => simulateRolling(p),
  View: RollingView,
  chart(cv, res, upto) { drawRolling(cv, res, upto); },

  economics(res, p) {
    const mat = MATERIALS[p.material];
    return {
      unitCost: mat.pricePerKg * (1 + res.scaleLoss + res.cropLoss) + res.energyPerKg + res.rollWear + 1.5,
      coalPerUnit: res.heatCoalPerKg + res.annealCoalPerKg,
      scrapRate: Math.min(0.9, 0.02 + (100 - res.quality) / 400),
      trialCost: mat.pricePerKg
    };
  },

  kv(res) {
    const worst = res.passes.reduce((a, x) => (x.bite > (a?.bite ?? -1) ? x : a), null);
    const last = res.passes[res.passes.length - 1];
    return [
      [t('rl.Fpeak'), `${(res.Fpeak / 1e6).toFixed(2)} / ${(res.Fmax / 1e6).toFixed(1)} MN`],
      [t('rl.Ppeak'), `${Math.round(res.Ppeak / 1000)} / ${Math.round(res.Pmax / 1000)} kW`],
      worst ? [t('rl.alpha'), `${worst.alphaDeg.toFixed(1)}° / ${(Math.atan(worst.mu) * 180 / Math.PI).toFixed(1)}°`] : null,
      [t('rl.Tfin'), res.cold ? t('rl.cold') : Math.round(res.Tend) + ' °C'],
      [t('rl.eps'), res.epsAcc.toFixed(2)], [t('rl.uts'), Math.round(res.uts) + ' MPa'],
      last ? [t('rl.hmin'), last.hMin.toFixed(3) + ' mm'] : null,
      [t('rl.crown'), Math.round(res.crownMm * 1000) + ' µm'],
      [t('rl.width'), res.bFinal.toFixed(1) + ' mm'],
      [t('rl.coalKg'), (res.heatCoalPerKg + res.annealCoalPerKg).toFixed(2) + ' kg']
    ].filter(Boolean);
  },

  orderSpec(tpl) {
    const r = tpl.rolling;
    return [`${r.h0} → ${r.h1} × ${r.b} mm`, r.maxTemp != null ? `T ≤ ${r.maxTemp} °C` : '', r.minUts ? `σв ≥ ${r.minUts} MPa` : ''].filter(Boolean);
  },

  validate(o) {
    const r = o.rolling || {};
    if (!(r.h0 > r.h1 && r.h1 >= 0.05 && r.b > 0)) throw new Error('rolling: h0 > h1 ≥ 0.05, b > 0');
  },

  product(tpl) { return { shape: 'sheet', w: tpl.rolling.b, t: tpl.rolling.h1 }; },
  buildingModel: makeRollingMill,
  texts: TX,
  content: CONTENT,
  coalPrice: COAL.price
};
