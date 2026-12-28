// Іскрова проба (spark test / Funkenprobe): картина іскор при шліфуванні сталі на абразивному крузі.
// Чиста модель, без DOM: хімсклад → параметри пучка іскор → частинки (для рендера і тестів).
//
// Джерела правил (навчальне наближення, не метрологія):
//  [MH]  Machinery's Handbook (Industrial Press), розділ "Spark testing", таблиця характеристик іскор
//        (за даними Norton Co. / U.S. National Bureau of Standards): маловуглецева сталь (1020) — великий об'єм,
//        відносна довжина 70, білі/солом'яні промені, мало вибухів, «вилки»; вуглецева інструментальна —
//        помірно великий об'єм, довжина 55, дуже багато дрібних повторних (розгалужених) вибухів;
//        мідь, латунь, алюміній — іскор немає.
//  [NBS] J. Res. Natl. Bur. Stand. 11(4):527 (1933) — ідентифікація сталей іскровою пробою: кількість та інтенсивність
//        «вуглецевих вибухів» (carbon bursts) зростають з вмістом C; зневуглецьована поверхня дає хибну картину.
//  [ASM] ASM Metals Handbook, стаття "Spark Testing" (том Nondestructive Inspection and Quality Control):
//        Mn — яскраві віялоподібні вибухи ближче до круга; Si — пригнічує вибухи; Cr — скорочує пучок, оранжевий
//        колір, пригнічує вибухи; Ni — роздвоєні «язички»/«наконечники» на кінцях променів; Mo — відокремлені
//        «наконечники списа»; W — короткий темно-червоний пучок.
//  [TC]  U.S. Army TC 9-237 "Welding Theory and Application", розділ "Spark test" (ті самі ознаки для польового сортування).
//  [UA]  Лабораторні практикуми з матеріалознавства («визначення марки сталі за іскрою»): 08кп/Ст3 — довгі світлі
//        солом'яні промені з поодинокими простими розвилками; 45 — багато зірочок; 65Г, У8 — густий кущ із
//        розгалуженими зірочками 2–3-го порядку; аустенітна 12Х18Н10Т — короткий слабкий оранжево-червоний пучок майже
//        без зірочок; стали 40 і 40Х за іскрою відрізняються мало (потрібна додаткова перевірка).
//        Окремого ДСТУ/ГОСТ на іскрову пробу немає — це цехова методика; остаточно марку встановлює хіманаліз.
// Хімсклад марок — ГОСТ 380 (Ст3), ГОСТ 1050 (08кп, 45), ГОСТ 14959 (65Г), ГОСТ 4543 (40Х), ГОСТ 5632 (12Х18Н10Т).
import { MATERIALS } from './materials.js';

const clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x));
const mix = (a, b, k) => a.map((v, i) => v + (b[i] - v) * k);

/** Хімсклад на випадок, якщо в MATERIALS ще немає поля chem (мас. %; [min, max]) */
export const FALLBACK_CHEM = {
  st3: { C: [0.14, 0.22], Mn: [0.40, 0.65], Si: [0.15, 0.30], Cr: [0, 0.3], Ni: [0, 0.3], Cu: [0, 0.3] },
  dc04: { C: [0.05, 0.12], Mn: [0.25, 0.50], Si: [0, 0.03], Cr: [0, 0.1], Ni: [0, 0.25] },
  st45: { C: [0.42, 0.50], Mn: [0.50, 0.80], Si: [0.17, 0.37], Cr: [0, 0.25], Ni: [0, 0.25] },
  s65g: { C: [0.62, 0.70], Mn: [0.90, 1.20], Si: [0.17, 0.37], Cr: [0, 0.25], Ni: [0, 0.25] },
  st40x: { C: [0.36, 0.44], Mn: [0.50, 0.80], Si: [0.17, 0.37], Cr: [0.80, 1.10], Ni: [0, 0.3] },
  ss321: { C: [0, 0.12], Mn: [0, 2.0], Si: [0, 0.8], Cr: [17, 19], Ni: [9, 11], Ti: [0.5, 0.8] },
  cu: { Cu: [99.9, 100] },
  al: { Al: 'rest', Mg: [0.45, 0.9], Si: [0.2, 0.6], Fe: [0, 0.5] }
};

/** Еталонні прутки, яких може не бути в MATERIALS (набір еталонів у цеху ширший за склад) */
export const REF_EXTRA = {
  st40x: { tag: '40Х', name: { uk: 'Сталь 40Х (хромиста)', en: '41Cr4 chromium steel (40Kh)', de: '41Cr4 Chromstahl (40Ch)' }, chem: FALLBACK_CHEM.st40x },
  ss321: { tag: '12Х18Н10Т', name: { uk: '12Х18Н10Т (нержавіюча)', en: '12Kh18N10T stainless (≈ 321)', de: '12Ch18N10T Edelstahl (≈ 1.4541)' }, chem: FALLBACK_CHEM.ss321 }
};

/** Середина діапазону: [min,max] → (min+max)/2; число → число; 'rest' → NaN (основа сплаву) */
export function mid(v) {
  if (typeof v === 'number') return v;
  if (Array.isArray(v)) return v.length >= 2 ? (Number(v[0]) + Number(v[1])) / 2 : Number(v[0]);
  return NaN;
}

const NAME_CU = /(^|[^a-z])(cu|copper|brass|bronze)|мідь|медь|латун|бронз|kupfer|messing/i;
const NAME_AL = /(^|[^a-z])(al|alu|alumin)|алюм|^ад\d|аd31|д16/i;

/** Основа сплаву: 'Fe' | 'Cu' | 'Al' | ... */
export function baseElement(chem, hint = '') {
  if (chem && typeof chem === 'object') {
    for (const [k, v] of Object.entries(chem)) if (typeof v === 'string') return k; // 'rest' / 'основа'
    for (const k of ['Cu', 'Al', 'Ni', 'Ti', 'Mg', 'Zn']) if (mid(chem[k]) > 50) return k;
    if (chem.Fe != null && mid(chem.Fe) < 50) return NAME_CU.test(hint) ? 'Cu' : (NAME_AL.test(hint) || 'Mg' in chem) ? 'Al' : 'X';
    if ('C' in chem || 'Fe' in chem) return 'Fe';
  }
  if (NAME_CU.test(hint)) return 'Cu';
  if (NAME_AL.test(hint)) return 'Al';
  return 'Fe';
}

/** Хімсклад марки за id: MATERIALS[id].chem → REF_EXTRA → FALLBACK_CHEM */
export function chemOf(id) {
  return MATERIALS[id]?.chem || REF_EXTRA[id]?.chem || FALLBACK_CHEM[id] || null;
}

/**
 * Параметри пучка іскор за хімскладом (мас. %, середини діапазонів).
 * Повертає відносні величини: length 1 ≈ маловуглецева сталь; volume, brightness, burstRate, tongue, spearhead — 0…1.
 */
export function sparkProfile(chem, hint = '') {
  const base = baseElement(chem, hint);
  if (base !== 'Fe') {
    // [MH]: мідь, латунь, алюміній — іскор немає; алюміній засалює (забиває) круг
    return { volume: 0, length: 0, color: [0, 0, 0], brightness: 0, burstRate: 0, burstOrder: 0, burstSize: 0, burstStart: 1,
      tongue: 0, spearhead: 0, none: true, loadsWheel: base === 'Al', base };
  }
  const g = k => { const v = mid(chem?.[k]); return Number.isFinite(v) ? v : 0; };
  const C = g('C'), Mn = g('Mn'), Si = g('Si'), Cr = g('Cr'), Ni = g('Ni'), W = g('W'), Mo = g('Mo');

  // довжина: більше C — коротший пучок ([MH]: 1020 → 70, інструментальна ~1 %C → 55); Cr, Ni, W скорочують
  const length = (1.05 - 0.33 * Math.min(C, 1.2)) / (1 + 0.03 * Cr + 0.02 * Ni + 0.08 * W + 0.04 * Si);
  // об'єм пучка: великий у вуглецевих, менший у високолегованих ([MH]: stainless — moderate, W-сталі — small)
  const volume = clamp((1 - 0.18 * Math.min(C, 1)) / (1 + 0.04 * Cr + 0.03 * Ni + 0.06 * W));
  // вуглецеві вибухи (зірочки): ростуть з C [NBS]; Mn підсилює, Si, Cr, Ni, W пригнічують [ASM]
  const burstRate = clamp(Math.min(1, 1.3 * C) * (1 + 0.3 * Math.max(0, Mn - 0.3))
    / (1 + 1.2 * Si) / (1 + 0.3 * Cr) / (1 + 0.04 * Ni) / (1 + 0.3 * W));
  // порядок розгалуження: 1 — проста «вилка», 2 — зірочка з повторним вибухом, 3 — густий кущ
  const cb = C / (1 + 0.5 * Si) / (1 + 0.15 * Cr);
  const burstOrder = Math.round(1 + clamp((cb - 0.2) / 0.4) * 2);
  // променів у вибуху; Mn — віялоподібні, крупні
  const burstSize = (2 + 7 * Math.min(C, 1.2) + 2.5 * Math.max(0, Mn - 0.3)) / (1 + 0.1 * Cr);
  // де починаються вибухи (частка довжини): мало C — лише біля кінця; багато C, Mn — ближче до круга
  const burstStart = clamp(0.8 - 0.6 * clamp(C / 0.8) - 0.15 * clamp(Mn - 0.5), 0.12, 0.9);

  // колір: солом'яно-жовтий → світліший з C і Si → оранжевий з Cr → червонуватий з Ni, W
  let color = [255, 196, 110];
  color = mix(color, [255, 236, 190], clamp((C - 0.1) / 0.6 + 0.2 * Si));
  const orange = Cr / (Cr + 2.5);
  color = mix(color, [255, 138, 48], orange);
  const red = clamp(0.15 * W + 0.02 * Ni);
  color = mix(color, [200, 70, 30], red);
  color = color.map(Math.round);
  const brightness = clamp(0.75 + 0.3 * clamp(C / 0.8) + 0.1 * clamp(Mn - 0.4) - 0.35 * orange - 0.3 * red - 0.05 * Si, 0.15, 1);

  return {
    volume, length, color, brightness, burstRate, burstOrder, burstSize, burstStart,
    tongue: clamp((Ni - 0.3) / 5), // Ni: роздвоєні «язички» на кінцях [ASM]
    spearhead: clamp(Mo / 0.4),     // Mo: відокремлені наконечники списа [ASM]
    none: false, loadsWheel: false, base
  };
}

/** Профіль марки за id матеріалу */
export function gradeProfile(id) {
  const m = MATERIALS[id] || REF_EXTRA[id];
  return sparkProfile(chemOf(id), `${id} ${m?.name?.uk || ''} ${m?.name?.en || ''}`);
}

/** Короткий числовий вектор картини (для тестів і підказки «схожість») */
export function sparkSignature(p) {
  if (p.none) return [0, 0, 0, 0, 0, 0, 0, 0, 0, 0, p.loadsWheel ? 0.5 : 0, 1];
  const [r, g, b] = p.color;
  return [p.length, p.volume, p.burstRate, (p.burstOrder - 1) / 2, p.burstSize / 10, p.burstStart,
    g / r, b / r, p.brightness, p.tongue, p.spearhead, 0];
}
export function sparkDistance(a, b) {
  const x = sparkSignature(a), y = sparkSignature(b);
  return Math.sqrt(x.reduce((s, v, i) => s + (v - y[i]) ** 2, 0));
}
/** Схожість 0…1 */
export const sparkSimilarity = (a, b) => Math.exp(-sparkDistance(a, b) / 0.35);

/** Словесні ознаки (ключі i18n) */
export function sparkTraits(p) {
  if (p.none) return { none: true, loads: p.loadsWheel };
  const [r, g, b] = p.color;
  const col = g / r < 0.45 ? 'red' : g / r < 0.66 ? 'orange' : b / r > 0.6 ? 'white' : 'straw';
  const len = p.length > 0.93 ? 'long' : p.length > 0.75 ? 'mid' : 'short';
  const bursts = p.burstRate < 0.05 ? 'none' : p.burstRate < 0.25 ? 'few' : p.burstOrder >= 3 ? 'dense' : 'many';
  const vol = p.volume > 0.8 ? 'big' : p.volume > 0.6 ? 'mid' : 'small';
  return { none: false, col, len, bursts, vol, tongue: p.tongue > 0.3, spear: p.spearhead > 0.3 };
}

/** Набір марок для проби: MATERIALS + еталони REF_EXTRA, яких немає в MATERIALS (за id або позначенням у назві) */
export function sparkGrades(mats = MATERIALS) {
  const out = Object.keys(mats).map(id => ({ id, name: mats[id].name }));
  for (const [id, e] of Object.entries(REF_EXTRA)) {
    const dup = mats[id] || Object.values(mats).some(m => (m.name?.uk || '').replace(/\s/g, '').toUpperCase().includes(e.tag.toUpperCase()));
    if (!dup) out.push({ id, name: e.name });
  }
  return out;
}

// ---------------------------------------------------------------------------------------------
// Частинки пучка (чиста фізика для рендера; одиниці — пікселі полотна, с)

/** Детермінований генератор (для тестів) */
export function rng32(seed = 1) {
  let s = seed >>> 0 || 1;
  return () => { s ^= s << 13; s >>>= 0; s ^= s >>> 17; s ^= s << 5; s >>>= 0; return (s % 1e9) / 1e9; };
}

export class SparkStream {
  /**
   * @param profile  результат sparkProfile
   * @param o.x,o.y  точка контакту з кругом; o.dir = ±1 (вліво/вправо); o.reach — довжина пучка length=1, px
   */
  constructor(profile, { x = 0, y = 0, dir = 1, reach = 400, rand = Math.random, max = 2600 } = {}) {
    Object.assign(this, { p: profile, x, y, dir, reach, rand, max });
    this.parts = []; this.pressure = 0; this.acc = 0;
    this.stats = { carriers: 0, bursts: 0, children: 0, tongues: 0 };
  }
  setProfile(p) { this.p = p; }
  /** pressure 0…1: сила притискання — більше іскор і трохи довший пучок */
  step(dt, pressure = this.pressure) {
    this.pressure = pressure;
    const p = this.p, R = this.rand;
    if (!p.none && pressure > 0.02) {
      this.acc += dt * 260 * p.volume * (0.25 + 0.75 * pressure);
      while (this.acc >= 1) { this.acc -= 1; if (this.parts.length < this.max) this.spawnCarrier(); }
    } else this.acc = 0;
    const grav = 0.3 * this.reach;
    for (let i = this.parts.length - 1; i >= 0; i--) {
      const s = this.parts[i];
      s.age += dt;
      s.vy += grav * dt * (s.kind === 'carrier' ? 1 : 0.6);
      const drag = s.kind === 'carrier' ? 0.15 : 2.5;
      s.vx *= Math.exp(-drag * dt); s.vy *= Math.exp(-drag * dt);
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.burstAt != null && s.age >= s.burstAt) { s.burstAt = null; this.burst(s); if (s.kind !== 'carrier' || s.order > 1 || R() < 0.5) s.age = s.life; }
      if (s.age >= s.life) {
        if (s.kind === 'carrier') this.endOfCarrier(s);
        this.parts[i] = this.parts[this.parts.length - 1]; this.parts.pop();
      }
    }
  }
  spawnCarrier() {
    const p = this.p, R = this.rand;
    const len = this.reach * p.length * (0.85 + 0.15 * this.pressure) * (0.55 + 0.5 * R());
    const life = 0.42 + 0.12 * R();
    const a = -0.04 + (0.1 + 0.22 * p.volume) * R() * (0.6 + 0.4 * this.pressure); // кут донизу (розкид віяла)
    const v = len / life;
    const s = { kind: 'carrier', x: this.x, y: this.y, vx: this.dir * v * Math.cos(a), vy: v * Math.sin(a), age: 0, life, gen: 0, order: p.burstOrder, w: 1.2 + R() * 0.6 };
    if (R() < p.burstRate) s.burstAt = life * (p.burstStart + (1 - p.burstStart) * R() * 0.95);
    this.parts.push(s); this.stats.carriers++;
  }
  /** Вуглецевий вибух: дочірні промені; порядок > 1 — промені знову вибухають */
  burst(s) {
    const p = this.p, R = this.rand;
    this.stats.bursts++;
    const fork = p.burstOrder <= 1 && s.gen === 0;               // проста «вилка» маловуглецевої сталі
    const n = Math.max(2, Math.round((fork ? 2 + R() * 1.5 : p.burstSize * (s.gen ? 0.5 : 1)) * (0.7 + 0.6 * R())));
    const sp = Math.hypot(s.vx, s.vy), base = Math.atan2(s.vy, s.vx);
    this.flash(s.x, s.y, s.gen ? 0.6 : 1);
    for (let k = 0; k < n && this.parts.length < this.max; k++) {
      const ang = fork ? base + (R() - 0.5) * 0.9 : base + (R() - 0.5) * 2 * (s.gen ? 2.6 : 2.2);
      const v = sp * (fork ? 0.55 + 0.3 * R() : 0.16 + 0.22 * R()) * (s.gen ? 0.7 : 1);
      const c = { kind: 'child', x: s.x, y: s.y, vx: Math.cos(ang) * v, vy: Math.sin(ang) * v, age: 0, life: fork ? 0.06 + 0.06 * R() : 0.07 + 0.09 * R(), gen: s.gen + 1, order: s.order, w: 1 };
      if (c.gen < s.order && R() < (c.gen === 1 ? 0.5 : 0.3)) c.burstAt = c.life * (0.45 + 0.4 * R());
      this.parts.push(c); this.stats.children++;
    }
  }
  flash(x, y, k) { if (this.parts.length < this.max) this.parts.push({ kind: 'flash', x, y, vx: 0, vy: 0, age: 0, life: 0.05, gen: 9, w: 2.5 * k }); }
  /** Кінець променя: Ni — роздвоєний «язичок», Mo — відокремлений наконечник */
  endOfCarrier(s) {
    const p = this.p, R = this.rand;
    if (p.tongue > 0 && R() < p.tongue * 0.7 && this.parts.length < this.max - 3) {
      this.stats.tongues++;
      const sp = Math.hypot(s.vx, s.vy) * 0.35, base = Math.atan2(s.vy, s.vx);
      for (const d of [-0.22, 0.22]) this.parts.push({ kind: 'tongue', x: s.x, y: s.y, vx: Math.cos(base + d) * sp, vy: Math.sin(base + d) * sp, age: 0, life: 0.06, gen: 1, w: 2.2 });
    }
    if (p.spearhead > 0 && R() < p.spearhead * 0.5 && this.parts.length < this.max) {
      this.parts.push({ kind: 'spear', x: s.x + s.vx * 0.02, y: s.y + s.vy * 0.02, vx: s.vx * 0.3, vy: s.vy * 0.3, age: 0, life: 0.07, gen: 1, w: 3 });
    }
  }
}
