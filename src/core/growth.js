// Розвиток: лабораторія в ХПІ з грантами й власний цех. Чиста логіка без DOM. План – docs/briefs/v3_growth.md.
// Правила гри: нічого не псується й не зникає, кредитів і відліку немає; усе, що було безкоштовним, таким і лишається.
const X = (uk, en, de) => ({ uk, en, de });

/**
 * УСІ ЧИСЛА ТУТ. Користувач погодив 28.12.2026. price – ціна, grant – грант за дослід на приладі, ₴; ownBonus – надбавка до плати у власному цеху.
 * tune – що обладнання міняє в розрахунку, лише у власному цеху (навчальні спрощення, теж погоджено): clean – окалину не вбивають у метал, перший удар може бути сильним;
 * scale – угар від пічного, time – множник до часу моделі печі (≈ 60 с на ⌀40): джерела – docs/research/rules_numbers.md, розділ 1;
 * transfer – с від нагріву до штампа замість 5; presses – які преси стоять у цеху. Штрафу за угар (heatVerdict) clean не знімає
 */
export const TERMS = {
  model:    { price: 40000, grant: 60000 },
  camera:   { price: 60000, grant: 90000 },
  scope:    { price: 90000, grant: 135000 },
  hall:     { price: 150000 },
  inductor: { price: 120000, tune: { clean: true, scale: 0.3, time: 0.2 } },
  press40:  { price: 260000, tune: { presses: ['crank40'] } },
  robot:    { price: 160000, tune: { transfer: 2 } },
  ownBonus: 0.15
};

/** Що вже працює у грі. Решта не продається й не показується: за порожнє місце гроші не беремо. Готово – додай id сюди */
export const READY = ['model', 'camera', 'scope', 'hall', 'inductor', 'press40', 'robot'];
/** Двір власного цеху у світі (world.sites) */
export const OWN_SITE = 'own_shop';

const PCT = Math.round(TERMS.ownBonus * 100);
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
    gives: X(`Свій двір у Харкові. Повторні замовлення виконуєш у себе, плата на ${PCT} % більша`, `Your own yard in Kharkiv. You do repeat jobs at home for ${PCT} % more pay`, `Eigener Hof in Charkiw. Wiederholte Aufträge erledigst du bei dir, ${PCT} % mehr Lohn`) },
  { id: 'inductor', group: 'kit', needs: 'hall', opens: 'inductor', title: X('Індукційний нагрівач', 'Induction heater', 'Induktionserwärmer'),
    gives: X('Окалини майже немає: перший удар можна бити сильно', 'Hardly any scale, so the first blow can be a strong one', 'Kaum Zunder: Schon der erste Schlag darf kräftig sein') },
  { id: 'press40', group: 'kit', needs: 'hall', opens: 'press40', title: X('Кривошипний прес 40 МН', 'Crank press 40 MN', 'Kurbelpresse 40 MN'),
    gives: X('Штампування у своєму цеху й нове замовлення: фланець із маточиною', 'Die forging in your own shop and a new job: hub flanges', 'Gesenkschmieden in der eigenen Halle und ein neuer Auftrag: Nabenflansche') },
  { id: 'robot', group: 'kit', needs: 'press40', opens: 'robot', title: X('Робот-перекладач', 'Transfer robot', 'Umsetzroboter'),
    gives: X('Заготовка потрапляє в штамп гарячішою', 'The billet reaches the die hotter', 'Das Rohteil kommt heißer ins Gesenk') }
];
/** Написи блоків «Лабораторія» (кафедра) і «Власний цех» (гараж) */
export const UI = {
  shop: X('Власний цех', 'Your own shop', 'Eigene Werkhalle'), bought: X('Куплено', 'Bought', 'Gekauft'),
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
/** Що додати до завдання цеху: у чужій кузні – нічого, тож там розрахунок і вигляд ті самі. own – це власний цех, kit – що в ньому стоїть, tune – поправки з TERMS */
export function shopJob(save, siteId) {
  if (siteId !== OWN_SITE) return {}; const kit = kitAt(save, siteId); return { own: true, kit, tune: Object.assign({}, ...kit.map(id => TERMS[id].tune)) };
}
/** Де виконувати замовлення. Уперше – там, де написано (там сюжет і люди); уже здане кузня віддає у власний цех, якщо він куплений і має потрібний прес */
export function siteFor(save, order) {
  if (order.via !== 'kharkiv_forge' || !has(save, 'hall') || !save.done.includes(order.id)) return order.via;
  return order.ops.includes('die') && !has(save, 'press40') ? order.via : OWN_SITE;
}
/** Замовлення з місцем виконання via; те саме місце – той самий об'єкт */
export const placed = (order, via) => (!via || via === order.via ? order : { ...order, via });
/** Чого бракує для замовлення з полем kit; null – нічого. Нинішні замовлення цього поля не мають */
export const missingKit = (order, save) => (order.kit && !has(save, order.kit) ? order.kit : null);
/** Частка надбавки за роботу у власному цеху */
export const ownBonus = (save, siteId) => (siteId === OWN_SITE && has(save, 'hall') ? TERMS.ownBonus : 0);

const esc = v => String(v).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Блок «Власний цех» для вкладки «Гараж», рядок HTML. Спершу лише приміщення, після купівлі – обладнання. Нічого не готово – порожньо */
export function shopBlock(save, L, money, ready = READY) {
  const rows = [...list(save, 'shop', ready), ...list(save, 'kit', ready)].filter(i => i.state !== 'needs');
  return rows.length ? `<h2>${esc(L(UI.shop))}</h2><div class="parts">${rows.map(i => `<article class="part"><b>${esc(L(i.title))}</b><span></span><p>${esc(L(i.gives))}.</p>${i.state === 'have' ? `<span>${esc(L(UI.bought))}</span>` : `<button data-grow="${i.id}" ${i.state === 'can' ? '' : 'disabled'}>${esc(money(i.price))}</button>`}</article>`).join('')}</div>` : '';
}
