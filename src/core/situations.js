// Дорожні ситуації: яка трапиться на цьому перегоні (docs/briefs/v4_road_situations.md). Чиста логіка, без THREE і DOM.
// Дві третини перегонів – з однією ситуацією, решта спокійні; та сама двічі поспіль не трапляється. Гравець нічого не втрачає, відліку немає.
import { rng } from '../traffic/sim.js';
export const SITUATIONS = ['fog', 'works', 'bump', 'wedding', 'fair'];
/** Які вже зроблено: решту гра не вибирає */
export const READY = ['fog'];
export const SHARE = 2 / 3;
/** Чи пасує ситуація цій порі: hours – година виїзду, snow – зимовий рейс, rain – на перегоні буде дощ */
export function fits(id, { hours = 12, snow = false, rain = false } = {}) {
  if (id === 'fog') return !snow && !rain && hours >= 5 && hours <= 9;
  if (id === 'fair') return !snow && !rain && hours >= 6.5 && hours <= 14;
  if (id === 'works') return !snow && hours >= 6.5 && hours <= 16;
  if (id === 'wedding') return hours >= 9 && hours <= 16;
  return id === 'bump';
}
/** Ситуація одного перегону або ''. Зі свого зерна, тож після перезавантаження та сама. past – що було на попередніх перегонах, від давнього до недавнього, '' – спокійний; first – перший рейс, перший перегін.
 * Беремо ту, якої найдовше не було: навмання третина була б аваріями, а кожен п'ятий гравець за 15 рейсів не побачив би всіх (docs/review/return/variety.md) */
export function planSituation(seed, leg, { past = [], first = false, ready = READY, ...when } = {}) {
  if (first) return ''; const r = rng(seed * 13 + (leg === 'toForge' ? 5 : 6)); r(); if (r() >= SHARE * Math.min(1, ready.length / 3)) return '';   // доки готових мало, не повторюємо їх раз у раз
  const last = past.at(-1), list = SITUATIONS.filter(id => ready.includes(id) && id !== last && fits(id, when)); if (!list.length) return '';
  const old = Math.min(...list.map(id => past.lastIndexOf(id))), pool = list.filter(id => past.lastIndexOf(id) === old); return pool[Math.floor(r() * pool.length)];
}
