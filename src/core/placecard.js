// Картка місця на карті: що там роблять, чи можна їхати, які замовлення через нього йдуть. Повертає рядок HTML; без DOM.
import { KINDS } from './objects.js';
import { NAMES, icon } from './bigmap.js';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Замовлення, що проходять через місце */
export const jobsAt = (orders, id) => orders.filter(o => o.from === id || o.via === id || o.to === id);
/**
 * o – об'єкт карти, state – open | study | soon, here – вантажівка вже на місці, busy – триває рейс із замовленням,
 * door – тут можна зайти всередину (кафедра); way – сюди є під'їзд; bill – кінотеатр, афішу видно звідусіль; jobs – [{ id, title, pay, locked }], course – назва курсу; L – переклад об'єкта мов, t – тексти інтерфейсу
 */
export function placeCard({ o, state, here = false, busy = false, jobs = [], course = '', door = false, way = true, bill = false }, L, t) {
  const say = state === 'soon' ? t('placeSoon') : here ? t('placeHere') : busy && way ? t('placeBusy') : state === 'sale' ? t('placeSale') : state === 'study' ? t('placeStudy').replace('{c}', course) : '';
  const list = !busy && state !== 'soon' && jobs.length ? `<h4>${esc(t('placeJobs'))}</h4>${jobs.map(j => `<button data-job="${esc(j.id)}" ${j.locked ? 'disabled' : ''}><span>${esc(L(j.title))}</span><b>${esc(j.pay)}</b></button>`).join('')}` : '';
  return `<article class="spot ${state}" aria-live="polite"><button data-back>← ${esc(t('allPlaces'))}</button><h3>${icon(o.kind)}<span>${esc(L(o.name))}<small>${esc(L(NAMES[o.city]))}${L(KINDS[o.kind]) === L(o.name) ? '' : ` · ${esc(L(KINDS[o.kind]))}`}</small></span></h3><p>${esc(L(o.about))}</p>${say ? `<p class="say">${esc(say)}</p>` : ''}${bill ? `<button class="ride" data-cinema>${esc(t('seeBill'))}</button>` : ''}${way && state !== 'soon' && !here && !busy ? `<button class="ride" data-ride="${esc(o.id)}">${esc(t('ride'))}</button>` : ''}${door && here && !busy ? `<button class="ride" data-dept>${esc(t('enterDept'))}</button>` : ''}${list}</article>`;
}
