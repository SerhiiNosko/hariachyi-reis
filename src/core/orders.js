// Замовлення v1. Кожне проходить увесь ланцюг і розв'язне (tests/orders.test.js перебирає параметри).
import { DIE_PARTS } from '../sim/dieforging.js';
import { cleanBonus } from './handsfree.js';
import { READY, OWN_SITE } from './growth.js';
import { READY as TAUGHT } from './knowledge.js';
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
export const ORDERS = [
  { id: 'washer45', title: X('Заготовки опорних шайб', 'Thrust washer blanks', 'Rohlinge für Druckscheiben'),
    why: X('Перше замовлення, для комбайнів: осадка на молоті й поліпшення сталі 45.', 'First job, for combines: hammer upsetting and quench-and-temper of C45.', 'Erster Auftrag, für Mähdrescher: Stauchen am Hammer und Vergüten von C45.'),
    material: 'st45', part: 'washer', ops: ['heat', 'hammer', 'quench', 'temper', 'inspect'], count: 13000, unitKg: 0.62, pay: 38000,
    from: 'dnipro_metal', via: 'kharkiv_forge', to: 'poltava_agro',
    spec: { finish: 'hammer', stock: { d: 40, h: 63 }, h: 20, tol: 1, section: 20, hrc: [30, 37] } },
  { id: 'winch40x', tag: 'zsu', title: X('Для ЗСУ: заготовки шайб лебідок', 'For the Armed Forces: winch washer blanks', 'Für die Streitkräfte: Rohlinge für Windenscheiben'),
    why: X('Лебідками витягують застряглі машини. Сталь 40Х; у Полтаві партію заберуть волонтери.', 'Winches pull out stuck vehicles. 41Cr4 steel; volunteers collect the batch in Poltava.', 'Mit Winden zieht man festgefahrene Fahrzeuge heraus. Stahl 41Cr4; Freiwillige holen das Los in Poltawa ab.'),
    material: 'st40x', part: 'washer', ops: ['heat', 'hammer', 'quench', 'temper', 'inspect'], count: 12300, unitKg: 0.9, pay: 62000,
    from: 'dnipro_metal', via: 'kharkiv_forge', to: 'poltava_agro', needs: 1,
    spec: { finish: 'hammer', stock: { d: 45, h: 72 }, h: 27, tol: 1, section: 27, hrc: [32, 39] } },
  { id: 'gear40x', title: X('Заготовки шестерень редуктора', 'Gearbox gear blanks', 'Zahnradrohlinge für Getriebe'),
    why: X('Об\'ємне штампування з облоєм і гартування легованої сталі.', 'Closed-die forging with flash and hardening of an alloy steel.', 'Gesenkschmieden mit Grat und Härten eines legierten Stahls.'),
    material: 'st40x', part: 'gear', ops: ['heat', 'die', 'quench', 'temper', 'inspect'], count: Math.round(12000 / DIE_PARTS.gear.massKg / 100) * 100, unitKg: DIE_PARTS.gear.massKg, pay: 96000,
    from: 'dnipro_metal', via: 'kharkiv_forge', to: 'poltava_agro', needs: 1,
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
  ...(TAUGHT.includes('roll') ? [FRAMEBARS] : []),
  ...(READY.includes('press40') ? [FLANGE] : [])
];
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
