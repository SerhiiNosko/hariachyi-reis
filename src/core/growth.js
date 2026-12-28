// Розвиток: лабораторія в ХПІ з грантами й власний цех. Чиста логіка без DOM. План – docs/briefs/v3_growth.md.
// Правила гри: нічого не псується й не зникає, кредитів і відліку немає; усе, що було безкоштовним, таким і лишається.
const X = (uk, en, de) => ({ uk, en, de });

/** УСІ ЧИСЛА ТУТ. Користувач погодив 28.12.2026. price – ціна, grant – грант за дослід на приладі, ₴; ownBonus – надбавка до плати у власному цеху */
export const TERMS = {
  model:    { price: 40000, grant: 60000 },
  camera:   { price: 60000, grant: 90000 },
  scope:    { price: 90000, grant: 135000 },
  hall:     { price: 150000 },
  inductor: { price: 120000 },
  press40:  { price: 260000 },
  robot:    { price: 160000 },
  ownBonus: 0.15
};

/** Що вже працює у грі. Решта не продається й не показується: за порожнє місце гроші не беремо. Готово – додай id сюди */
export const READY = ['model', 'camera', 'scope'];
/** Двір власного цеху у світі (world.sites) */
export const OWN_SITE = 'own_shop';

/** group: lab – прилад кафедри, shop – приміщення, kit – обладнання власного цеху. opens – ключ того, що з'являється в грі; needs – без чого не купити */
export const ITEMS = [
  { id: 'model', group: 'lab', opens: 'forecastDie', title: X('Програма моделювання', 'Simulation software', 'Simulationssoftware'),
    study: X('Як метал заповнює штамп', 'How metal fills a die', 'Wie Metall das Gesenk füllt'),
    gives: X('На пресі видно силу й заповнення ще до ходу', 'The press shows force and die fill before the stroke', 'Die Presse zeigt Kraft und Füllung schon vor dem Hub') },
  { id: 'camera', group: 'lab', opens: 'degrees', title: X('Тепловізор', 'Thermal camera', 'Wärmebildkamera'),
    study: X('Як холоне заготовка на бойку', 'How a billet cools on the anvil', 'Wie das Rohteil auf dem Amboss abkühlt'),
    gives: X('На молоті видно температуру металу в градусах', 'The hammer shows the metal temperature in degrees', 'Der Hammer zeigt die Metalltemperatur in Grad') },
  { id: 'scope', group: 'lab', opens: 'forecastHrc', title: X('Мікроскоп і твердомір', 'Microscope and hardness tester', 'Mikroskop und Härteprüfer'),
    study: X('Твердість після різного відпуску', 'Hardness after different tempering', 'Härte nach unterschiedlichem Anlassen'),
    gives: X('На відпуску видно очікувану твердість', 'Tempering shows the expected hardness', 'Beim Anlassen siehst du die erwartete Härte') },
  { id: 'hall', group: 'shop', opens: 'ownShop', title: X('Власний цех', 'Your own shop', 'Eigene Werkhalle'),
    gives: X('Свій двір у Харкові: піч, молот, гартування, відпуск і контроль уже стоять', 'Your own yard in Kharkiv with furnace, hammer, quenching, tempering and inspection', 'Eigener Hof in Charkiw mit Ofen, Hammer, Härten, Anlassen und Prüfung') },
  { id: 'inductor', group: 'kit', needs: 'hall', opens: 'inductor', title: X('Індукційний нагрівач', 'Induction heater', 'Induktionserwärmer'),
    gives: X('Швидкий нагрів, окалини майже немає', 'Fast heating with hardly any scale', 'Schnelle Erwärmung, kaum Zunder') },
  { id: 'press40', group: 'kit', needs: 'hall', opens: 'press40', title: X('Кривошипний прес 40 МН', 'Crank press 40 MN', 'Kurbelpresse 40 MN'),
    gives: X('Об\'ємне штампування у своєму цеху', 'Closed-die forging in your own shop', 'Gesenkschmieden in der eigenen Halle') },
  { id: 'robot', group: 'kit', needs: 'hall', opens: 'robot', title: X('Робот-перекладач', 'Transfer robot', 'Umsetzroboter'),
    gives: X('Заготовка потрапляє в штамп гарячішою', 'The billet reaches the die hotter', 'Das Rohteil kommt heißer ins Gesenk') }
];
/** Написи блоку «Лабораторія» на екрані кафедри */
export const UI = {
  lab: X('Лабораторія', 'Laboratory', 'Labor'), cash: X('Каса', 'Cash', 'Kasse'), study: X('Провести дослід', 'Run the experiment', 'Versuch durchführen'), done: X('Дослід зроблено', 'Experiment done', 'Versuch erledigt'),
  grant: X('Грант за дослід: {g}', 'Grant for the experiment: {g}', 'Förderung für den Versuch: {g}'), got: X('Грант {g} уже в касі. {what}.', 'The {g} grant is in your cash. {what}.', 'Die Förderung von {g} ist in der Kasse. {what}.')
};
const byId = new Map(ITEMS.map(i => [i.id, i])), known = v => [...new Set(Array.isArray(v) ? v : [])].filter(id => byId.has(id));

/** Розвиток у збереженні: { have: [куплене], done: [прилади, на яких дослід зроблено] }. Старе або пошкоджене поле стає порожнім, куплене не губиться */
export function growOf(save) {
  const have = known(save.grow?.have), done = known(save.grow?.done).filter(id => byId.get(id).group === 'lab' && have.includes(id));
  return (save.grow = { have, done });
}
export const has = (save, id) => growOf(save).have.includes(id);

/** Стан покупки: soon – ще не збудовано, have – куплено, needs – спершу треба інше, poor – бракує грошей, can – можна купити */
export function stateOf(save, id, ready = READY) {
  const i = byId.get(id); if (!i) return null; if (has(save, id)) return 'have'; if (!ready.includes(id)) return 'soon';
  if (i.needs && !has(save, i.needs)) return 'needs'; return save.money >= TERMS[id].price ? 'can' : 'poor';
}
/** Купити. Міняє save лише тоді, коли грошей вистачає; повертає true, якщо куплено */
export function buy(save, id, ready = READY) {
  if (stateOf(save, id, ready) !== 'can') return false; save.money -= TERMS[id].price; save.grow.have.push(id); return true;
}
/** Дослід зроблено. Повертає грант, ₴, уже зарахований у касу; удруге або без приладу – 0. Вдалий вибір чи ні, дослід є дослід */
export function study(save, id) {
  const g = growOf(save); if (byId.get(id)?.group !== 'lab' || !g.have.includes(id) || g.done.includes(id)) return 0;
  g.done.push(id); save.money += TERMS[id].grant; return TERMS[id].grant;
}
/** Усе, що видно гравцеві в групі: [{ …item, price, grant, state, studied }]. Незбудоване не показуємо, а куплене видно завжди */
export const list = (save, group, ready = READY) => ITEMS.filter(i => i.group === group).map(i => ({ ...i, price: TERMS[i.id].price, grant: TERMS[i.id].grant ?? 0, state: stateOf(save, i.id, ready), studied: growOf(save).done.includes(i.id) })).filter(i => i.state !== 'soon');

/** Що вже відкрито: набір ключів opens. Прилад відкриває підказку після досліду, приміщення й обладнання – одразу після покупки */
export function opened(save) { const g = growOf(save); return new Set(ITEMS.filter(i => (i.group === 'lab' ? g.done : g.have).includes(i.id)).map(i => i.opens)); }
/** Обладнання для завдання цеху (job.kit). У чужій кузні воно не діє */
export const kitAt = (save, siteId) => (siteId === OWN_SITE ? ITEMS.filter(i => i.group === 'kit' && has(save, i.id)).map(i => i.id) : []);
/** Чого бракує для замовлення з полем kit; null – нічого. Нинішні замовлення цього поля не мають */
export const missingKit = (order, save) => (order.kit && !has(save, order.kit) ? order.kit : null);
/** Частка надбавки за роботу у власному цеху */
export const ownBonus = (save, siteId) => (siteId === OWN_SITE && has(save, 'hall') ? TERMS.ownBonus : 0);
