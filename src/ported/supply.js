// Постачання металу: постачальники, форми прокату, партії на складі, пересортиця.
// Без DOM. Стан — у game.s.lots (склад) і game.s.shipments (підводи з dir: 'in').
import { MATERIALS } from './sim/materials.js';
import { extend } from './i18n.js';

/** Форми металопродукції. k — множник ціни до базової ціни марки (сляб дешевший, лист дорожчий). */
export const FORMS = {
  slab:   { k: 0.85, shape: 'sheet',   name: { uk: 'Сляб (прокатка)', en: 'Slab (for rolling)', de: 'Bramme (zum Walzen)' } },
  rod:    { k: 1.00, shape: 'coil',    name: { uk: 'Катанка ⌀6,5…8 (волочіння)', en: 'Wire rod ⌀6.5…8 (drawing)', de: 'Walzdraht ⌀6,5…8 (Ziehen)' } },
  bar:    { k: 1.00, shape: 'profile', name: { uk: 'Пруток сортовий (кування)', en: 'Bar stock (forging)', de: 'Stabstahl (Schmieden)' } },
  sheet:  { k: 1.15, shape: 'sheet',   name: { uk: 'Лист холоднокатаний (штампування)', en: 'Cold-rolled sheet (stamping)', de: 'Kaltband/Blech (Stanzen)' } },
  billet: { k: 0.95, shape: 'profile', name: { uk: 'Заготовка лита (пресування)', en: 'Cast billet (extrusion)', de: 'Pressbolzen (Strangpressen)' } }
};

/** Яку форму металу бере процес (плагін може задати form сам) */
// Прокатка: товстий сляб — гаряча прокатка; тонкий підкат (≤ 10 мм) — холодна прокатка листа.
export const PROCESS_FORM = { upsetting: 'bar', drawing: 'rod', deepdrawing: 'sheet', rolling: tpl => (tpl?.rolling?.h0 > 10 ? 'slab' : 'sheet'), extrusion: 'billet' };
export function formFor(proc, tpl) {
  const f = proc?.form ?? PROCESS_FORM[proc?.id] ?? 'bar';
  return typeof f === 'function' ? f(tpl) : f;
}

const STEELS = ['st3', 'st45', 's65g', 'dc04', 'st40x'];
/** Постачальники (вигадані). price — множник ціни; days — доставка, діб; risk — ймовірність пересортиці партії. */
export const SUPPLIERS = [
  { id: 'kombinat', mats: STEELS, price: 1.0, days: 1.0, minLot: 200, risk: 0, cert: true, color: 0x7d6b5a,
    name: { uk: 'Металургійний комбінат «Рудний Кряж»', en: '«Ore Ridge» Iron & Steel Works', de: 'Hüttenwerk «Erzkamm»' },
    note: { uk: 'Повний цикл: доменна піч → конвертер → МБЛЗ → прокатні стани. Сертифікат якості на кожну плавку. Великі партії, доставка за добу.',
            en: 'Integrated works: blast furnace → converter → continuous caster → rolling mills. Mill certificate for every heat. Large lots, one-day delivery.',
            de: 'Integriertes Hüttenwerk: Hochofen → Konverter → Strangguss → Walzwerke. Abnahmeprüfzeugnis je Schmelze. Große Lose, Lieferung in einem Tag.' } },
  { id: 'trader', mats: STEELS, price: 0.84, days: 0.3, minLot: 50, risk: 0.18, cert: false, color: 0x8a5a3a,
    name: { uk: 'Торговий дім «Залізний ряд»', en: '«Iron Row» Trading House', de: 'Handelshaus «Eisenreihe»' },
    note: { uk: 'Перекупник: дешевше і швидко, малі партії, але без сертифіката — буває пересортиця. Перевіряйте вхідний метал!',
            en: 'A reseller: cheaper and fast, small lots, but no certificate — mixed-up grades happen. Inspect incoming metal!',
            de: 'Zwischenhändler: billiger und schnell, kleine Lose, aber ohne Zeugnis — Verwechslungen kommen vor. Wareneingang prüfen!' } },
  { id: 'special', mats: ['ss321', 'st40x', 's65g'], price: 1.08, days: 1.5, minLot: 100, risk: 0, cert: true, color: 0x5a6e7d,
    name: { uk: 'Завод спецсталей «Дніпровий сплав»', en: '«Dnipro Alloy» Special Steel Works', de: 'Edelstahlwerk «Dnipro-Legierung»' },
    note: { uk: 'Електросталеплавильні печі й позапічна обробка: леговані й нержавіючі сталі. Дорожче, зате точна хімія.',
            en: 'Electric arc furnaces and secondary metallurgy: alloy and stainless steels. Pricier, but precise chemistry.',
            de: 'Elektrolichtbogenöfen und Sekundärmetallurgie: legierte und nichtrostende Stähle. Teurer, aber genaue Analyse.' } },
  { id: 'cuworks', mats: ['cu'], price: 1.0, days: 1.0, minLot: 50, risk: 0, cert: true, color: 0xb4643c,
    name: { uk: 'Мідеплавильний завод «Червона Гора»', en: '«Red Hill» Copper Works', de: 'Kupferhütte «Roter Berg»' },
    note: { uk: 'Концентрат → штейн → чорнова мідь → вогневе й електролітичне рафінування → катоди → литво й прокат.',
            en: 'Concentrate → matte → blister copper → fire and electrolytic refining → cathodes → casting and rolling.',
            de: 'Konzentrat → Stein → Blisterkupfer → Feuer- und Elektrolyseraffination → Kathoden → Gießen und Walzen.' } },
  { id: 'alworks', mats: ['al'], price: 1.0, days: 1.0, minLot: 50, risk: 0, cert: true, color: 0x9aa4ad,
    name: { uk: 'Алюмінієвий завод «Срібний Затон»', en: '«Silver Bay» Aluminium Works', de: 'Aluminiumwerk «Silberbucht»' },
    note: { uk: 'Боксит → глинозем (процес Байєра) → електроліз розплаву (Голл–Еру) → лиття заготовок і прокат.',
            en: 'Bauxite → alumina (Bayer process) → molten-salt electrolysis (Hall–Héroult) → billet casting and rolling.',
            de: 'Bauxit → Tonerde (Bayer-Verfahren) → Schmelzflusselektrolyse (Hall-Héroult) → Bolzenguss und Walzen.' } }
];

/** Які форми реально випускають для марки (з паспорта марки, якщо є) */
export function formsOf(matId) {
  const f = MATERIALS[matId]?.info?.forms;
  if (Array.isArray(f) && f.length) return f.filter(x => FORMS[x]);
  if (matId === 'dc04') return ['sheet', 'slab'];
  if (matId === 's65g') return ['rod', 'bar', 'sheet'];
  return Object.keys(FORMS);
}
/** Пропозиції постачальника (лише наявні в грі марки) */
export function offers(sup) {
  return sup.mats.filter(m => MATERIALS[m]).flatMap(m => formsOf(m).map(form => ({ mat: m, form, price: unitPrice(sup, m, form) })));
}
export const unitPrice = (sup, mat, form) => Math.round(MATERIALS[mat].pricePerKg * FORMS[form].k * sup.price * 10) / 10;

/** Підміна при пересортиці: схожа на вигляд сталь іншої марки */
const SWAP = { st45: ['st3', 's65g'], s65g: ['st45', 'st3'], st40x: ['st45', 'st3'], st3: ['st45'], dc04: ['st3'] };
export function pickActual(sup, mat, rnd = Math.random) {
  if (rnd() >= sup.risk) return mat;
  const c = (SWAP[mat] || []).filter(m => MATERIALS[m]);
  return c.length ? c[Math.floor(rnd() * c.length)] : mat;
}

/** Скільки металу (кг) на одиницю продукції — з результату симуляції процесу */
export function metalPerUnit(proc, res, eco, matId) {
  const price = MATERIALS[matId].pricePerKg;
  if (eco?.metalKg > 0) return eco.metalKg;
  if (res?.metalCost > 0) return res.metalCost / price;          // осадка, витягування: маса заготовки з відходами
  if (res?.metalPerKg > 0) return Math.max(1, res.metalPerKg / price); // пресування: з урахуванням прес-залишку
  if (res?.scaleLoss != null && res?.cropLoss != null) return 1 + res.scaleLoss + res.cropLoss; // прокатка
  return proc.unit === 'kg' ? 1.04 : 1;
}

/** Залишок на складі за маркою (як заявлено) і формою */
export const stockOf = (lots, mat, form) => lots.filter(l => l.mat === mat && l.form === form).reduce((a, l) => a + l.kg, 0);

/** Узяти kg металу з партій (FIFO). Повертає список {lot, kg} або null, якщо не вистачає. */
export function take(lots, mat, form, kg) {
  if (stockOf(lots, mat, form) + 1e-9 < kg) return null;
  const out = [];
  for (const l of lots.filter(x => x.mat === mat && x.form === form)) {
    const k = Math.min(l.kg, kg); if (k <= 0) continue;
    l.kg -= k; kg -= k; out.push({ lot: l, kg: k });
    if (kg <= 1e-9) break;
  }
  for (let i = lots.length - 1; i >= 0; i--) if (lots[i].kg <= 1e-6) lots.splice(i, 1);
  return out;
}

export const SUPPLY_TEXTS = {
  uk: {
    'sup.title': 'Постачання металу', 'sup.stock': 'Склад металу', 'sup.empty': 'Склад порожній.',
    'sup.buy': 'Замовити', 'sup.kg': '{v} кг', 'sup.perKg': '{p} ₴/кг', 'sup.days': 'доставка {d} доби', 'sup.lot': 'партія від {v} кг',
    'sup.cert': 'сертифікат', 'sup.noCert': 'без сертифіката', 'sup.unverified': 'не перевірено', 'sup.verified': 'перевірено',
    'sup.spark': 'Іскрова проба', 'sup.lab': 'Хіманаліз у лабораторії — {p} ₴',
    'sup.ordered': 'Замовлено: {m}, {f}, {kg} кг — підвода в дорозі.', 'sup.arrived': 'Прибув метал: {m}, {kg} кг.',
    'sup.noMetal': 'Немає металу на складі: {m} — {f}. Замовте на ринку.',
    'sup.wrong': 'Пересортиця! Партія «{m}» від {s} виявилась маркою {a}. Вироби з неї — брак.',
    'sup.found': 'Перевірка: партія заявлена як {m}, а насправді {a}. Постачальник повернув {r} ₴, метал переписано як {a}.',
    'sup.ok': 'Перевірка підтвердила марку {m}.', 'sup.need': 'Потрібно для серії: {f}, ≈{kg} кг',
    'sup.forms': 'Форма', 'sup.passport': 'Паспорт марки', 'sup.whereHint': 'Кожен процес бере свою форму металу: кування — пруток, волочіння — катанку, штампування — лист, прокатка — сляб, пресування — литу заготовку.'
  },
  en: {
    'sup.title': 'Metal supply', 'sup.stock': 'Metal stock', 'sup.empty': 'The store is empty.',
    'sup.buy': 'Order', 'sup.kg': '{v} kg', 'sup.perKg': '{p} ₴/kg', 'sup.days': 'delivery {d} d', 'sup.lot': 'lots from {v} kg',
    'sup.cert': 'certificate', 'sup.noCert': 'no certificate', 'sup.unverified': 'not inspected', 'sup.verified': 'inspected',
    'sup.spark': 'Spark test', 'sup.lab': 'Lab chemical analysis — {p} ₴',
    'sup.ordered': 'Ordered: {m}, {f}, {kg} kg — the cart is on its way.', 'sup.arrived': 'Metal arrived: {m}, {kg} kg.',
    'sup.noMetal': 'No metal in stock: {m} — {f}. Order it at the market.',
    'sup.wrong': 'Mixed-up grade! The «{m}» lot from {s} turned out to be {a}. Parts made from it are scrap.',
    'sup.found': 'Inspection: the lot was declared as {m} but is {a}. The supplier refunded {r} ₴; the metal is relabelled as {a}.',
    'sup.ok': 'Inspection confirmed grade {m}.', 'sup.need': 'Needed for the batch: {f}, ≈{kg} kg',
    'sup.forms': 'Form', 'sup.passport': 'Grade passport', 'sup.whereHint': 'Each process takes its own product form: forging — bar, wire drawing — wire rod, stamping — sheet, rolling — slab, extrusion — cast billet.'
  },
  de: {
    'sup.title': 'Metallversorgung', 'sup.stock': 'Metalllager', 'sup.empty': 'Das Lager ist leer.',
    'sup.buy': 'Bestellen', 'sup.kg': '{v} kg', 'sup.perKg': '{p} ₴/kg', 'sup.days': 'Lieferung {d} T', 'sup.lot': 'Lose ab {v} kg',
    'sup.cert': 'Zeugnis', 'sup.noCert': 'ohne Zeugnis', 'sup.unverified': 'ungeprüft', 'sup.verified': 'geprüft',
    'sup.spark': 'Funkenprobe', 'sup.lab': 'Chemische Analyse im Labor — {p} ₴',
    'sup.ordered': 'Bestellt: {m}, {f}, {kg} kg — der Wagen ist unterwegs.', 'sup.arrived': 'Metall eingetroffen: {m}, {kg} kg.',
    'sup.noMetal': 'Kein Metall auf Lager: {m} — {f}. Auf dem Markt bestellen.',
    'sup.wrong': 'Werkstoffverwechslung! Das Los «{m}» von {s} ist in Wahrheit {a}. Teile daraus sind Ausschuss.',
    'sup.found': 'Prüfung: Los als {m} deklariert, tatsächlich {a}. Der Lieferant erstattete {r} ₴; das Metall wird als {a} geführt.',
    'sup.ok': 'Prüfung bestätigt Werkstoff {m}.', 'sup.need': 'Für die Serie nötig: {f}, ≈{kg} kg',
    'sup.forms': 'Form', 'sup.passport': 'Werkstoffpass', 'sup.whereHint': 'Jedes Verfahren braucht seine Erzeugnisform: Schmieden — Stabstahl, Drahtziehen — Walzdraht, Stanzen — Blech, Walzen — Bramme, Strangpressen — Pressbolzen.'
  }
};
extend(SUPPLY_TEXTS);
