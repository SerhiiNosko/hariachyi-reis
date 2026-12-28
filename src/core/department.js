// Кафедра в ХПІ як екран гри: перелік курсів, що кожен відкриває, бал. Саме заняття – src/campus. Повертає рядок HTML; без DOM.
import { COURSES, PASS, READY, isPassed } from './knowledge.js';
import { OBJECTS } from './objects.js';
import { NAMES } from './bigmap.js';
import { list, UI as GROW } from './growth.js';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Що відкриває курс: операція в харківській кузні або окремий цех */
export const opensAt = c => OBJECTS.find(o => o.id === (c.opens ?? 'kharkiv_forge'));
/** Прилади лабораторії: купити → провести дослід → грант. Нічого не готово – блоку немає */
function labBlock(save, L, money) {
  const rows = list(save, 'lab').map(i => `<article class="part"><b>${esc(L(i.title))}</b><span></span><p>${esc(L(i.gives))}. ${esc(i.studied ? '' : L(GROW.grant).replace('{g}', money(i.grant)))}</p>${i.studied ? `<span>${esc(L(GROW.done))}</span>` : i.state === 'have' ? `<button class="go" data-study="${i.id}">${esc(L(GROW.study))}</button>` : `<button data-grow="${i.id}" ${i.state === 'can' ? '' : 'disabled'}>${esc(money(i.price))}</button>`}</article>`).join('');
  return rows && `<h2>${esc(L(GROW.lab))} · ${esc(L(GROW.cash))}: ${esc(money(save.money))}</h2><div class="parts">${rows}</div>`;
}
/** Заняття з мехатроніки: автоматична лінія без рейсу й оплати (plant, зала 'line') */
export const LINE = { title: { uk: 'Мехатроніка: автоматична лінія', en: 'Mechatronics: an automatic line', de: 'Mechatronik: eine automatische Linie' }, about: { uk: 'Датчики, умова ходу, регулятор, рух преса, діагностика. Наприкінці – протокол.', en: 'Sensors, stroke condition, controller, press motion, diagnostics. A record sheet at the end.', de: 'Sensoren, Hubbedingung, Regler, Pressenbewegung, Diagnose. Am Ende steht ein Protokoll.' } };
export function deptSheet(save, L, t, news = '', money = String) {
  const dept = OBJECTS.find(o => o.kind === 'university'), rows = [...COURSES].sort((a, b) => READY.includes(b.id) - READY.includes(a.id)).map(c => {
    const ready = READY.includes(c.id), score = save.courses?.[c.id], o = opensAt(c), passed = isPassed(save, c.id), failed = score != null && !passed;
    return `<article class="job ${ready ? '' : 'locked'}"><b>${esc(L(c.title))}</b><span class="pay">${score == null ? '' : esc(t(passed ? 'scoreIs' : 'scoreLow').replace('{s}', score).replace('{p}', PASS))}</span><button class="${ready && !passed ? 'go' : ''}" data-lesson="${c.id}" ${ready ? '' : 'disabled'}>${esc(t(passed ? 'lessonAgain' : failed ? 'retake' : 'toLesson'))}</button><p>${esc(ready ? t('opensWhat').replace('{p}', `${L(o.name)}, ${L(NAMES[o.city])}`) : t('lessonSoon'))}</p></article>`;
  }), lab = labBlock(save, L, money), n = READY.length, jobs = a => `<div class="jobs">${a.join('')}</div>`;   // лабораторія – між готовими курсами й тими, що ще готуємо: інакше кнопки купівлі нижче екрана
  const line = `<article class="job"><b>${esc(L(LINE.title))}</b><span class="pay"></span><button class="go" data-line>${esc(t('toLesson'))}</button><p>${esc(L(LINE.about))}</p></article>`;
  return `<div class="sheet menu dept"><h1>${esc(L(dept.name))}</h1><p class="sub">${esc(L(dept.about))}</p>${news ? `<p class="note">${esc(news)}</p>` : ''}${lab ? `${jobs([...rows.slice(0, n), line])}${lab}<div class="jobs" style="margin-top:10px">${rows.slice(n).join('')}</div>` : jobs([...rows.slice(0, n), line, ...rows.slice(n)])}<div class="row"><button data-do="menu">${esc(t('toMenu'))}</button><button data-tab="map">${esc(t('tabMap'))}</button></div></div>`;
}
