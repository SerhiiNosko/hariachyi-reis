// «Конспект»: пояснення, які гравець уже бачив у цеху, лишаються в альбомі. Непрочитаних не показуємо переліком, лише скільки їх ще чекає: альбом має тішити, а не нагадувати про борги.
import { NOTES, noteScheme } from '../plant/notes.js';
const X = (uk, en, de) => ({ uk, en, de });
const OPS = { heat: X('Нагрів', 'Heating', 'Erwärmen'), hammer: X('Кування', 'Hammer forging', 'Freiformschmieden'), die: X('Штампування', 'Die forging', 'Gesenkschmieden'), quench: X('Гартування', 'Quenching', 'Abschrecken'), temper: X('Відпуск', 'Tempering', 'Anlassen'), inspect: X('Контроль', 'Inspection', 'Prüfung'),
  bite: X('Захоплення', 'Bite', 'Greifen'), passes: X('Проходи', 'Passes', 'Stiche'), shear: X('Різання', 'Shearing', 'Schneiden'), lot: X('Прокатана партія', 'Rolled batch', 'Walzlos'),
  strip: X('Штаба', 'Strip', 'Band'), stands: X('Кліті', 'Stands', 'Gerüste'), thread: X('Заправлення', 'Threading', 'Einfädeln'), trial: X('Проба', 'Trial', 'Probe'), batch: X('Партія', 'Batch', 'Serie'),
  sense: X('Датчики', 'Sensors', 'Sensoren'), rule: X('Умова ходу', 'Stroke condition', 'Hubbedingung'), loop: X('Регулятор', 'Controller', 'Regler'), stroke: X('Рух повзуна', 'Slide motion', 'Stößelbewegung'), start: X('Пуск лінії', 'Line start', 'Start der Linie') };
export const known = seen => NOTES.filter(n => seen.includes(n.id));
/** text – (об'єкт мов) → рядок, esc – екранування, say – { title, count, empty, more } готові підписи */
export function notebook(seen, { text, esc, lang, say }) {
  const mine = known(seen), left = NOTES.length - mine.length, ops = [...new Set(mine.map(n => n.op))];
  const body = ops.map(op => `<section><h4>${esc(text(OPS[op] ?? X(op, op, op)))}</h4>${mine.filter(n => n.op === op).map(n => `<article><b>${esc(text(n.title))}</b><p>${esc(text(n.text))}</p>${noteScheme(n, lang)}</article>`).join('')}</section>`).join('');
  return `<h2>${esc(say.title)}</h2><p class="toll">${esc(mine.length ? say.count.replace('{n}', mine.length).replace('{m}', NOTES.length) : say.empty)}</p>${mine.length ? `<div class="notebook">${body}</div>` : ''}${mine.length && left ? `<p class="toll">${esc(say.more)}</p>` : ''}`;
}
