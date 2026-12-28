// Події в дорозі: прості рішення про вантаж, без вікон посеред їзди. Чиста логіка, без THREE і DOM.
// loose – послабився ремінь; rain – дощ на відкриті вироби. Зробив – премія, проїхав повз – нічого не втратив: гравець має відпочивати, а не хвилюватися (рішення 28.12.2026), тож і відліку часу немає.
import { rng } from '../traffic/sim.js';
export const FIX_TIME = 4, SHOW = 12;   // с на ремінь чи тент; с, скільки видно напис: далі лишається тільки кнопка, коли машина стоїть
export const EFFECT = { loose: 0.04, dry: 0.06 };
/** Події одного перегону. leg: 'toForge' | 'toCustomer'; first – перший рейс гравця (на першому перегоні він лише вчиться їхати); snow – зимовий рейс, дощу в ньому немає */
export function planLeg(seed, leg, { first = false, material = '', snow = false } = {}) {
  const r = rng(seed * 7 + (leg === 'toForge' ? 1 : 2)); r(); const a = r(), at = 0.25 + r() * 0.3;
  if (leg === 'toForge') return first ? [] : a < 0.55 ? [] : [{ id: 'loose', at }];
  if (leg === 'toCustomer') {   // третина перегонів спокійна: та сама пригода щоразу набридає
    if (!snow && material === 's65g') return [{ id: 'rain', at }]; if (a < 0.35) return []; return [{ id: !snow && a < 0.7 ? 'rain' : 'loose', at }];
  }
  return [];
}
export const newHappenings = (seed, leg, o) => ({ leg, list: planLeg(seed, leg, o).map(e => ({ ...e, on: false, done: false, t: 0, bad: 0 })), total: 0, fix: 0 });
/**
 * Один крок. st: { left – м до цілі, speed }. want – гравець натиснув «зробити». Повертає подію, що чекає на гравця, або null; ev.started – щойно почалося.
 */
export function stepHappenings(h, dt, { left, speed }, want = false) {
  if (!h || !Number.isFinite(left)) return null; if (!h.total) h.total = Math.max(1, left); const done = 1 - left / h.total; let live = null; h.started = null;
  for (const e of h.list) {
    if (!e.on && !e.done && done >= e.at && left > 500) { e.on = true; h.started = e.id; }
    if (!e.on || e.done) continue; e.t += dt; live = e;
    if (e.id === 'rain') e.bad = Math.min(1, e.bad + dt / 100);
    if (Math.abs(speed) > 0.4) h.fix = 0; else if (h.fix > 0 || want) { h.fix += dt; if (h.fix >= FIX_TIME) { h.fix = 0; e.done = true; live = null; } }
  }
  return live;
}
/** Кінець перегону: премії частками оплати { loose, dry }. Тент, натягнутий одразу, дає повну премію, пізніше – меншу */
export function closeLeg(h, sum = {}) {
  const s = { loose: sum?.loose > 0 ? sum.loose : 0, dry: sum?.dry ?? 0 }; for (const e of h?.list ?? []) { if (!e.done) continue; if (e.id === 'loose') s.loose += EFFECT.loose; if (e.id === 'rain') s.dry += EFFECT.dry * (1 - e.bad / 2); }
  return s;
}
export const raining = h => !!h?.list.some(e => e.id === 'rain' && e.on);
