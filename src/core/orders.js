// Замовлення v1. Кожне проходить увесь ланцюг і розв'язне (tests/orders.test.js перебирає параметри).
import { DIE_PARTS } from '../sim/dieforging.js';
import { cleanBonus } from './handsfree.js';
import { READY, OWN_SITE, missingKit } from './growth.js';
import { READY as TAUGHT } from './knowledge.js';
import kremenchuk from '../world/regions/kremenchuk.js';
import kyiv from '../world/regions/kyiv.js';
const X = (uk, en, de) => ({ uk, en, de });
/** Прокатний цех: з'являється у списку разом із курсом «Прокатка» */
export const FRAMEBARS = { id: 'framebars', title: X('Штаби для рам сільгоспмашин', 'Flat bars for farm machinery frames', 'Flachstäbe für Landmaschinenrahmen'),
  why: X('Гарячий сляб Ст3 прокатують на штабу 12 мм і ріжуть по метру.', 'A hot S235 slab is rolled into 12 mm flat bar and cut into metre lengths.', 'Eine heiße Bramme aus S235 wird zu 12 mm Flachstahl gewalzt und auf Meterlänge geschnitten.'),
  material: 'st3', part: 'flat', ops: ['roll'], count: 500, unitKg: 18.8, pay: 90000,
  from: 'dnipro_metal', via: 'dnipro_rolling', to: 'poltava_agro', needs: 1,
  spec: { h0: 40, b0: 186, L0: 1070, h1: 12, b1: 200, L1: 1000, count: 500 } };
/** Замовлення для власного преса 40 МН (kit). У списку з'являється, коли прес увімкнено в READY; узяти можна після купівлі. Плата – пропозиція, в погодженій таблиці її немає */
export const FLANGE = { id: 'flange40x', title: X('Фланці з маточиною', 'Hub flanges', 'Nabenflansche'),
  why: X('Для приводу сівалок. Штампування на твоєму пресі 40 МН.', 'For seed drill drives. Forged on your own 40 MN press.', 'Für Sämaschinenantriebe. Geschmiedet auf deiner 40-MN-Presse.'),
  material: 'st40x', part: 'flange', ops: ['heat', 'die', 'quench', 'temper', 'inspect'], count: Math.round(12000 / DIE_PARTS.flange.massKg / 100) * 100, unitKg: DIE_PARTS.flange.massKg, pay: 110000,
  from: 'dnipro_metal', via: OWN_SITE, to: 'poltava_agro', kit: 'press40',
  spec: { finish: 'die', part: 'flange', section: 42, hrc: [27, 34] } };
/**
 * Друга історія: Кременчук і Світловодськ (docs/review/story/kremenchuk.md). У списку з'являються разом із картою, коли в неї зникає trial.
 * after – після яких замовлень відкривається; ship – година виїзду з партією; start – година виїзду по метал; dusk – увечері годинник чекає, як узимку, тож темряви в рейсі немає; mild – цей рейс не взимку. Плата – пропозиція, як у FLANGE.
 */
const gears = Math.round(12000 / DIE_PARTS.gear.massKg / 100) * 100;
export const HARBOUR = [
  { id: 'pierst3', title: X('Швелери для пірса', 'Channels for a pier', 'U-Profile für einen Steg'),
    why: X('Холодну штабу Ст3 згинають у валках на швелер. Пірс будують у Світловодську, біля самої води.', 'Cold S235 strip is roll-formed into channels. The pier is being built in Svitlovodsk, right by the water.', 'Kaltes Band aus S235 wird zu U-Profilen gewalzt. Der Steg entsteht in Switlowodsk, direkt am Wasser.'),
    material: 'st3', part: 'channel', ops: ['profile'], count: 2000, unitKg: 4.16, pay: 88000,
    from: 'dnipro_metal', via: 'poltava_profile', to: 'svitlovodsk_boats', after: ['washer45', 'winch40x', 'gear40x', 'tentpost', 'share65g'],
    spec: { web: 60, flange: 30, s: 2, r: 10, dist: 300, tol: 1, length: 2500, count: 2000 } },
  { id: 'armgear40x', title: X('Шестерні для маніпулятора', 'Gears for a robot arm', 'Zahnräder für einen Roboterarm'),
    why: X('Заготовки зі сталі 40Х штампують у кузні. Зуби наріжуть уже в Кременчуці, у цеху мехатроніки.', 'The 41Cr4 blanks are die-forged in the forge. The teeth are cut in Kremenchuk, at the mechatronics shop.', 'Die Rohlinge aus 41Cr4 werden in der Schmiede gepresst. Verzahnt wird in Krementschuk, in der Mechatronik-Werkstatt.'),
    material: 'st40x', part: 'gear', ops: ['heat', 'die', 'quench', 'temper', 'inspect'], count: gears, unitKg: DIE_PARTS.gear.massKg, pay: 108000,
    from: 'dnipro_metal', via: 'kharkiv_forge', to: 'kremenchuk_mecha', after: ['pierst3'], ship: 7, start: 6.4, dusk: true,
    spec: { finish: 'die', part: 'gear', section: 30, hrc: [27, 34] } },
  { id: 'boatgear40x', title: X('Шестерні для човнових лебідок', 'Gears for boat winches', 'Zahnräder für Bootswinden'),
    why: X('Автоматична лінія штампує сама. Твоя робота – датчики, умова ходу, регулятор і рух преса.', 'The automatic line forges by itself. Your job is the sensors, the stroke condition, the controller and the press motion.', 'Die automatische Linie schmiedet selbst. Deine Arbeit sind Sensoren, Hubbedingung, Regler und Pressenbewegung.'),
    material: 'st40x', part: 'gear', ops: ['line'], count: gears, unitKg: DIE_PARTS.gear.massKg, pay: 104000,
    from: 'dnipro_metal', via: 'kremenchuk_mecha', to: 'svitlovodsk_boats', after: ['armgear40x'], ship: 13.75, mild: true,
    spec: { part: 'gear', count: gears } }
];
/**
 * Побічні замовлення: відкриваються після другої історії, на дошці щонайбільше SIDE_MAX (onBoard). Кожне просить іншої відповіді, ніж схоже з історії: інша марка, твердість чи обтиснення.
 * Числа й джерела – docs/research/orders_numbers.md. Плата – пропозиція, як у FLANGE.
 */
const forged = ['heat', 'hammer', 'quench', 'temper', 'inspect'], side = { side: true, after: ['boatgear40x'], from: 'dnipro_metal' };
export const SIDE = [
  { ...side, id: 'pumpgear45', tag: 'zsu', title: X('Для ЗСУ: шестерні водяних насосів', 'For the Armed Forces: water pump gears', 'Für die Streitkräfte: Zahnräder für Wasserpumpen'),
    why: X('Форма знайома, а сталь інша: 45 замість 40Х. Партію в Полтаві заберуть волонтери.', 'The shape is familiar, the steel is not: C45 instead of 41Cr4. Volunteers collect the batch in Poltava.', 'Die Form ist bekannt, der Stahl nicht: C45 statt 41Cr4. Freiwillige holen das Los in Poltawa ab.'),
    material: 'st45', part: 'gear', ops: ['heat', 'die', 'quench', 'temper', 'inspect'], count: gears, unitKg: DIE_PARTS.gear.massKg, pay: 98000, via: 'kharkiv_forge', to: 'poltava_agro',
    spec: { finish: 'die', part: 'gear', section: 30, hrc: [21, 28] } },
  { ...side, id: 'sprocket45', title: X('Зірочки ланцюгового конвеєра', 'Conveyor chain sprockets', 'Kettenräder für Förderer'),
    why: X('Сталь 45, як у шайб, але твердіша: ланцюг стирає зуби. У серії гартують лише зуби, а ми – усю заготовку.', 'C45 as in the washers, but harder: the chain wears the teeth. In series production only the teeth are hardened, here the whole blank is.', 'C45 wie bei den Scheiben, aber härter: Die Kette verschleißt die Zähne. In der Serie härtet man nur die Zähne, hier das ganze Rohteil.'),
    material: 'st45', part: 'washer', ops: forged, count: 13000, unitKg: 0.81, pay: 64000, via: 'kharkiv_forge', to: 'dnipro_rolling',
    spec: { finish: 'hammer', stock: { d: 45, h: 65 }, h: 25, tol: 1, section: 25, hrc: [38, 45] } },
  { ...side, id: 'sharebar65g', title: X('Штаба на лемеші й долота', 'Flat bars for plough shares and points', 'Flachstahl für Pflugschare und Meißel'),
    why: X('Сталь 65Г опирається валкам дужче, ніж Ст3. Обтиснення за прохід доведеться підібрати наново.', 'Steel 65G resists the rolls more than S235. The reduction per pass has to be chosen anew.', 'Stahl 65G setzt den Walzen mehr Widerstand entgegen als S235. Die Stichabnahme muss neu gewählt werden.'),
    material: 's65g', part: 'flat', ops: ['roll'], count: 500, unitKg: 18.8, pay: 102000, via: 'dnipro_rolling', to: 'poltava_agro',
    spec: { h0: 40, b0: 186, L0: 1070, h1: 12, b1: 200, L1: 1000, count: 500 } },
  { ...side, id: 'hammer65g', title: X('Молотки зернодробарок', 'Grain mill hammers', 'Schlägel für Getreidemühlen'),
    why: X('Та сама 65Г, що в наконечників, але зерно швидко стирає м\'який метал. Твердість потрібна більша.', 'The same 65G as in the cultivator points, but grain quickly wears soft metal. More hardness is needed.', 'Derselbe 65G wie bei den Grubberspitzen, aber Getreide verschleißt weiches Metall schnell. Gefragt ist mehr Härte.'),
    material: 's65g', part: 'point', ops: forged, count: 30000, unitKg: 0.3, pay: 92000, via: 'kharkiv_forge', to: 'poltava_agro',
    spec: { finish: 'hammer', stock: { d: 40, h: 30 }, h: 10, tol: 1, section: 10, hrc: [52, 59] } },
  { ...side, id: 'chainroll40x', title: X('Ролики конвеєрного ланцюга', 'Conveyor chain rollers', 'Laufrollen für Förderketten'),
    why: X('Ролик котиться й стирається, тож 40Х має бути твердою. Не кожна температура відпуску тут безпечна.', 'A roller rolls and wears, so the 41Cr4 must be hard. Not every tempering temperature is safe here.', 'Eine Rolle läuft und verschleißt, also muss der 41Cr4 hart sein. Nicht jede Anlasstemperatur ist hier sicher.'),
    material: 'st40x', part: 'washer', ops: forged, count: 18000, unitKg: 0.5, pay: 84000, via: 'kharkiv_forge', to: 'dnipro_rolling',
    spec: { finish: 'hammer', stock: { d: 45, h: 40 }, h: 16, tol: 1, section: 16, hrc: [47, 54] } },
  { ...side, id: 'keybar45', title: X('Штаба під шпонки', 'Bar stock for machine keys', 'Vormaterial für Passfedern'),
    why: X('Штаба 16 мм зі сталі 45. Потім її калібрують холодним волочінням і ріжуть на шпонки 25×14.', '16 mm flat bar of C45. It is then cold-drawn to size and cut into 25×14 keys.', '16 mm Flachstahl aus C45. Danach wird er kalt auf Maß gezogen und zu Passfedern 25×14 geschnitten.'),
    material: 'st45', part: 'flat', ops: ['roll'], count: 300, unitKg: 30.1, pay: 88000, via: 'dnipro_rolling', to: 'kharkiv_forge',
    spec: { h0: 40, b0: 190, L0: 1660, h1: 16, b1: 200, L1: 1200, count: 300 } }
];
export const SIDE_MAX = 3;
/** Київ: мостова майстерня. З'являються разом із картою, коли в неї зникає trial. Розміри нові, тож режим доводиться шукати наново (docs/review/regions/kyiv.md, розділ 4). Плата – пропозиція, як у FLANGE */
export const KYIV = [
  { id: 'bridgechannel', title: X('Швелери для оглядового майданчика', 'Channels for a viewing platform', 'U-Profile für eine Aussichtsplattform'),
    why: X('Холодну штабу Ст3 згинають у валках на швелер. Полиця вища, ніж у стійок, тож налаштування буде інше. Майданчик стоятиме над Дніпром.', 'Cold S235 strip is roll-formed into channels. The flange is higher than on the posts, so the setup is different. The platform will stand above the Dnipro.', 'Kaltes Band aus S235 wird zu U-Profilen gewalzt. Der Schenkel ist höher als bei den Pfosten, also ist auch die Einstellung anders. Die Plattform wird über dem Dnipro stehen.'),
    material: 'st3', part: 'channel', ops: ['profile'], count: 650, unitKg: 13.28, pay: 80000,
    from: 'dnipro_metal', via: 'poltava_profile', to: 'kyiv_bridge', after: ['boatgear40x'],
    spec: { web: 100, flange: 50, s: 3, r: 4, dist: 300, tol: 1, length: 3000, count: 650 } },
  { id: 'bridgeribs', title: X('Ребра жорсткості мостових балок', 'Stiffeners for bridge girders', 'Steifen für Brückenträger'),
    why: X('Гарячий сляб Ст3 прокатують на штабу 10 мм. Ребра приварять до балок, щоб стінка не випиналася. Для справжніх мостів беруть спеціальну мостову сталь, Ст3 тут – навчальне спрощення.', 'A hot S235 slab is rolled into 10 mm flat bar. Welded to the girders, the stiffeners keep the web from buckling. Real bridges use special bridge steel; S235 is a simplification for this lesson.', 'Eine heiße Bramme aus S235 wird zu 10 mm Flachstahl gewalzt. An die Träger geschweißt, verhindern die Steifen das Beulen des Stegs. Für echte Brücken nimmt man speziellen Brückenstahl, S235 ist hier eine Vereinfachung für den Unterricht.'),
    material: 'st3', part: 'flat', ops: ['roll'], count: 560, unitKg: 15.7, pay: 90000,
    from: 'dnipro_metal', via: 'dnipro_rolling', to: 'kyiv_bridge', after: ['bridgechannel'],
    spec: { h0: 40, b0: 236, L0: 930, h1: 10, b1: 250, L1: 800, count: 560 } }
];
/** Замовлення ще чекає: замало виконаних (needs) або не зроблено попереднє (after) */
export const waits = (o, done) => (o.needs ?? 0) > done.length || !!o.after?.some(id => !done.includes(id));
const rolls = o => !o.ops.includes('roll') || TAUGHT.includes('roll');
export const ORDERS = [
  { id: 'washer45', title: X('Заготовки опорних шайб', 'Thrust washer blanks', 'Rohlinge für Druckscheiben'),
    why: X('Перше замовлення, для комбайнів: осадка на молоті й поліпшення сталі 45.', 'First job, for combines: hammer upsetting and quench-and-temper of C45.', 'Erster Auftrag, für Mähdrescher: Stauchen am Hammer und Vergüten von C45.'),
    material: 'st45', part: 'washer', ops: ['heat', 'hammer', 'quench', 'temper', 'inspect'], count: 13000, unitKg: 0.62, pay: 38000,
    from: 'dnipro_metal', via: 'kharkiv_forge', to: 'poltava_agro',
    spec: { finish: 'hammer', stock: { d: 40, h: 63 }, h: 20, tol: 1, section: 20, hrc: [22, 28] } },
  { id: 'winch40x', tag: 'zsu', title: X('Для ЗСУ: заготовки шайб лебідок', 'For the Armed Forces: winch washer blanks', 'Für die Streitkräfte: Rohlinge für Windenscheiben'),
    why: X('Лебідками витягують застряглі машини. Сталь 40Х; у Полтаві партію заберуть волонтери.', 'Winches pull out stuck vehicles. 41Cr4 steel; volunteers collect the batch in Poltava.', 'Mit Winden zieht man festgefahrene Fahrzeuge heraus. Stahl 41Cr4; Freiwillige holen das Los in Poltawa ab.'),
    material: 'st40x', part: 'washer', ops: ['heat', 'hammer', 'quench', 'temper', 'inspect'], count: 12300, unitKg: 0.9, pay: 62000,
    from: 'dnipro_metal', via: 'kharkiv_forge', to: 'poltava_agro', needs: 1,
    spec: { finish: 'hammer', stock: { d: 45, h: 72 }, h: 27, tol: 1, section: 27, hrc: [28, 34] } },
  { id: 'gear40x', title: X('Заготовки шестерень редуктора', 'Gearbox gear blanks', 'Zahnradrohlinge für Getriebe'),
    why: X('Об\'ємне штампування з облоєм і гартування легованої сталі.', 'Closed-die forging with flash and hardening of an alloy steel.', 'Gesenkschmieden mit Grat und Härten eines legierten Stahls.'),
    material: 'st40x', part: 'gear', ops: ['heat', 'die', 'quench', 'temper', 'inspect'], count: Math.round(12000 / DIE_PARTS.gear.massKg / 100) * 100, unitKg: DIE_PARTS.gear.massKg, pay: 96000,
    from: 'kharkiv_wire', via: 'kharkiv_forge', to: 'poltava_agro', needs: 1,
    spec: { finish: 'die', part: 'gear', section: 30, hrc: [27, 34] } },
  { id: 'tentpost', tag: 'zsu', title: X('Для ЗСУ: стійки наметів', 'For the Armed Forces: tent posts', 'Für die Streitkräfte: Zeltpfosten'),
    why: X('Холодну штабу Ст3 згинають у валках на швелер. Партію в Харкові заберуть волонтери.', 'Cold S235 strip is roll-formed into channels. Volunteers collect the batch in Kharkiv.', 'Kaltes Band aus S235 wird zu U-Profilen gewalzt. Freiwillige holen das Los in Charkiw ab.'),
    material: 'st3', part: 'channel', ops: ['profile'], count: 2000, unitKg: 4.16, pay: 78000,
    from: 'dnipro_metal', via: 'poltava_profile', to: 'kharkiv_forge', needs: 1,
    spec: { web: 60, flange: 30, s: 2, r: 10, dist: 300, tol: 1, length: 2500, count: 2000 } },
  { id: 'share65g', title: X('Наконечники культиваторних лап', 'Cultivator points', 'Grubberspitzen'),
    why: X('Пружинна сталь: висока твердість без тріщин.', 'Spring steel: high hardness without cracking.', 'Federstahl: hohe Härte ohne Risse.'),
    material: 's65g', part: 'point', ops: ['heat', 'hammer', 'quench', 'temper', 'inspect'], count: 40000, unitKg: 0.41, pay: 118000,
    from: 'dnipro_metal', via: 'kharkiv_forge', to: 'poltava_agro', needs: 2,
    spec: { finish: 'hammer', stock: { d: 32, h: 65 }, h: 15, tol: 1, section: 15, hrc: [38, 45] } },
  ...(kyiv.trial ? [] : KYIV.slice(0, 1)),   // «далі» після Кременчука веде одразу до Києва: курсу для швелерів уже досить
  ...(TAUGHT.includes('roll') ? [FRAMEBARS] : []),
  ...(READY.includes('press40') ? [FLANGE] : []),
  ...(kremenchuk.trial ? [] : HARBOUR),
  ...(kyiv.trial ? [] : KYIV.slice(1).filter(rolls)),   // ребра – після курсу «Прокатка» й простих штаб
  ...(kremenchuk.trial ? [] : SIDE.filter(rolls))
];
/** Що показує дошка в меню: історія – уся, побічних – не більше SIDE_MAX, спершу ще не зроблені, далі ті, що робили найдавніше. Закритих побічних не показуємо */
export function onBoard(save, orders = ORDERS) {
  const last = id => (save.results ?? []).findLastIndex(r => r.id === id), open = orders.filter(o => o.side && !waits(o, save.done)).sort((a, b) => save.done.includes(a.id) - save.done.includes(b.id) || last(a.id) - last(b.id)).slice(0, SIDE_MAX);
  const rank = o => (save.done.includes(o.id) ? 3 : waits(o, save.done) || missingKit(o, save) ? 2 : o.side ? 1 : 0); return [...orders.filter(o => !o.side), ...open].sort((a, b) => rank(a) - rank(b));   // нові, які можна взяти, – угорі; зроблені – внизу
}
export const jobOf = o => ({ id: o.id, title: o.title, material: o.material, part: o.part, ops: o.ops, spec: o.spec });

/** Частка оплати за якість: без стрибків, кожен відсоток до 100 важить */
export const qualityShare = q => (q < 50 ? q / 100 : 0.5 + (q - 50) * 0.013);
/**
 * Розрахунок з клієнтом. quality 0…100, damage/cargoStress 0…1, fines – сума штрафів, ₴, attempts – пробних заготовок,
 * own – частка шляху за кермом (решту вів автопілот), streak – чистих рейсів поспіль до цього;
 * t і par – час їзди й орієнтир, с. Підсумок ніколи не від'ємний.
 */
export function settle(order, { quality, scrap, damage = 0, cargoStress = 0, fines = 0, attempts = 1, t = Infinity, par = 0, road = null, own = 1, streak = 0, home = 0 }) {
  const lines = [], add = (key, sum) => { sum = Math.round(sum); if (sum) lines.push({ key, sum }); }, base = scrap ? 0 : order.pay * qualityShare(quality), clean = fines === 0 && damage < 0.01 && own >= 0.5;
  lines.push({ key: 'work', sum: Math.round(base) });
  if (cargoStress < 0.08) add('careful', base * 0.08); else add('cargo', -base * Math.min(0.3, cargoStress * 0.3));
  if (home) add('home', base * home);   // частка надбавки за роботу у власному цеху
  if (clean) add('cleanRun', base * 0.07);
  if (clean && t <= par) add('fast', base * 0.05);
  if (clean) add('streak', base * cleanBonus(streak));
  if (road) { add('loose', base * (road.loose ?? 0)); add('dry', base * (road.dry ?? 0)); }
  if (attempts > 2) add('blanks', -1500 * (attempts - 2));
  add('repair', damage > 0.01 ? -damage * 30000 : 0); add('fines', -fines);
  let total = lines.reduce((a, l) => a + l.sum, 0); if (total < 0) { add('insured', -total); total = 0; }   // невдалий рейс не забирає зароблене раніше
  return { lines, total, accepted: !scrap && quality >= 50 };
}
/** Ранг рейсу: 60 % – якість металу, 40 % – їзда */
export function rankOf({ quality, scrap, damage = 0, cargoStress = 0, nFines = 0 }) {
  const drive = Math.max(0, 100 - 40 * Math.min(1, cargoStress) - 60 * Math.min(1, damage * 2) - 8 * nFines), score = Math.round((scrap ? 0 : quality) * 0.6 + drive * 0.4);
  return { drive: Math.round(drive), score, rank: scrap ? 'D' : score >= 92 ? 'S' : score >= 80 ? 'A' : score >= 65 ? 'B' : 'C' };
}
export const clock = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
