// Світлофор перехрестя, що дивиться на потік: зелене триває, доки на ньому є кому їхати, і переходить убік, коли там чекають. Чистий модуль: без THREE і DOM.
// Дві фази ті самі, що в junction.js: 0 – плечі in та ahead, 1 – out та back. Кінець зеленого відомо за NOTICE с, тож stateFor(who, dt) не бреше: хто не встигає, гальмує здалеку й спокійно.
import { LIGHT, armPhase } from './junction.js';
export const FLOW = { least: 12, most: 26, notice: 8, reach: 14 };   // с: найкоротше й найдовше зелене; за скільки до кінця його вирішено; за скільки секунд їзди до лінії машину вже видно

/** off – зсув початку, щоб сусідні світлофори не перемикалися разом */
export function createSignal(off = 0) {
  let g = armPhase(0, off, 0) < armPhase(0, off, 1) ? 0 : 1, from = -armPhase(0, off, g), end = null;   // g – чиє зелене, from – відколи, end – доки (null – ще не вирішено)
  const wait = LIGHT.yellow + LIGHT.clear;
  if (-from > FLOW.least) from = -FLOW.least;
  return {
    /** Стан фази q у мить t; t може бути трохи раніше або пізніше за теперішню */
    state(q, t) {
      if (q === g) { if (t < from) return 'red'; if (end === null || t < end) return 'green'; return t < end + LIGHT.yellow ? 'yellow' : 'red'; }
      if (end !== null && t >= end + wait) return 'green'; const was = from - wait; return t >= was && t < was + LIGHT.yellow ? 'yellow' : t < was ? 'green' : 'red';
    },
    /** Скільки секунд зеленому фази q ще горіти: 99 – кінця ще не вирішено */
    left: (q, t) => (q !== g ? 0 : end === null ? 99 : end - t),
    /**
     * Крок. need(q) – кого видно на плечах фази q: { any – хтось їде чи чекає, late – хтось не встигне проїхати за NOTICE с, тобто черга ще не розійшлася }
     */
    step(t, need) {
      if (end !== null) { if (t >= end + wait) { from = end + wait; g = 1 - g; end = null; } return; }
      const age = t - from; if (age < FLOW.least - FLOW.notice || !need(1 - g).any) return;
      if (!need(g).late || age >= FLOW.most - FLOW.notice) end = t + FLOW.notice;
    },
  };
}
