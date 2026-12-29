// «Що далі»: одне замовлення за сюжетом. Те саме показують меню, екран розрахунку й репліка героя, тож вони не сперечаються. Без THREE і DOM.
import { ORDERS, waits } from './orders.js';
import { missing, READY } from './knowledge.js';
import { missingKit } from './growth.js';
import { STORY, SECOND } from '../story/script.js';
/** { order, course } – наступне не здане замовлення; course – курс, без якого його не взяти (тоді спершу до ХПІ), або null. Усе здано – null */
export function nextUp(save, { orders = ORDERS, ready = READY } = {}) {
  const line = [...STORY, ...SECOND], at = o => { const i = line.indexOf(o.id); return i < 0 ? 99 : i; };
  for (const o of [...orders].sort((a, b) => at(a) - at(b))) {
    if (save.done.includes(o.id) || missingKit(o, save) || waits(o, save.done)) continue;
    const course = missing(o.ops, save); if (course && !ready.includes(course)) continue; return { order: o, course };
  }
  return null;
}
/** Як вийшло цього разу проти попереднього: { was, now } лише коли стало краще; порівнювати з гіршим гравцеві ні до чого */
export function better(results, id) { const r = results.filter(q => q.id === id), now = r.at(-1), was = r.at(-2); return was && now.q > was.q ? { was: was.q, now: now.q } : null; }
