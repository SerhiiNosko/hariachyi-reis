// DOM кафедри: конспект слайда, протокол досліду, запитання, залікова книжка. Головна дія завжди остання й унизу.
import './campus.css';
import { L, fill } from './i18n.js';
import { UI } from './texts.js';
import { lineChart } from '../plant/charts.js';

const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
const btn = (text, fn, cls = '') => { const b = el('button', 'ca-btn ' + cls, esc(L(text))); b.type = 'button'; b.addEventListener('click', fn); return b; };
export const num = (v, d) => { const s = d == null ? String(v) : Number(v).toFixed(d); return L({ uk: s.replace('.', ','), en: s, de: s.replace('.', ',') }); };

export function createUi(host, cb) {
  const root = el('div', 'ca'), top = el('div', 'ca-top'), layer = el('div'), fade = el('div', 'ca-fade'); root.append(top, layer, fade); host.append(root); root.hidden = true; let lastKey = -1e9, sheet = null;
  // Enter на кнопці дає і click, і 'action' з poll(): позначаємо, щоб не спрацювало двічі
  root.addEventListener('click', e => { if (e.detail === 0) lastKey = performance.now(); }, true); root.addEventListener('keydown', e => { if (e.repeat && e.target.tagName === 'BUTTON') e.preventDefault(); if (e.target.tagName === 'INPUT' && e.code === 'Enter') { lastKey = performance.now(); api.pressMain(); } });
  const put = s => { sheet?.remove(); sheet = s; if (s) { layer.append(s); s.querySelector('.ca-btn.main:not(:disabled)')?.focus({ preventScroll: true }); } return s; };
  const plot = (cv, ch, old, upto, h) => lineChart(cv, { h, paper: true, x: ch.x, y: ch.y, upto, xTicks: ch.xTicks, refs: ch.refs ?? [{ y: ch.ref.y, label: ch.ref.label, left: !ch.ref.right }], series: [...old.map(d => ({ color: '#9fb3cc', data: d })), { color: '#c4501a', data: ch.data }], tipX: x => num(x, 1), yFmt: y => num(y, 1) });
  const api = {
    root, get keyClick() { return performance.now() - lastKey < 160; }, show(on) { root.hidden = !on; }, clear() { put(null); }, setFade(k) { fade.style.opacity = k; fade.style.pointerEvents = k > 0.5 ? 'auto' : 'none'; },
    pressMain() { const b = sheet?.querySelector('.ca-btn.main:not(:disabled)'); if (b) b.click(); return !!b; },
    header(title, sub, lab) { root.classList.toggle('is-lab', !!lab); const d = el('div', '', `<b>${esc(L(title))}</b><span>${esc(L(sub))}</span>`); top.replaceChildren(d, btn(UI.leave, cb.leave)); },
    slide(s, i, n) {
      const e = el('section', 'ca-sheet ca-notes', `<div class="ca-no">${i + 1}/${n}</div><div><h2>${esc(L(s.title))}</h2><p>${esc(L(s.text))}</p></div>`), a = el('div', 'ca-acts'); if (i) a.append(btn(UI.back, cb.back)); a.append(btn(i < n - 1 ? UI.next : UI.toLab, cb.next, 'main')); e.append(a); e.setAttribute('aria-live', 'polite'); put(e);
    },
    /** Протокол досліду. Повертає { setup, running, result, curve } */
    lab(d, session) {
      const e = el('section', 'ca-sheet ca-lab'), body = el('div', 'ca-body'), foot = el('div', 'ca-foot'); e.append(body, foot); put(e); let value = d.start, guess = null, cv = null, ch = null, old = [];
      const head = () => [el('h2', '', esc(L(d.ask))), el('ul', 'ca-given', d.given.map(g => `<li>${esc(L(g))}</li>`).join(''))], put2 = (b, f) => { body.replaceChildren(...b.filter(Boolean)); foot.replaceChildren(...f.filter(Boolean)); body.scrollTop = 0; };
      const table = () => (session.trials.length ? el('table', '', `<thead><tr><th>${esc(typeof d.sym === 'string' ? d.sym : L(d.sym))}${L(d.unit) ? ', ' + esc(L(d.unit)) : ''}</th>${d.cols.map(c => `<th>${esc(L(c))}</th>`).join('')}<th></th></tr></thead><tbody>${session.trials.map((t, i) => `<tr class="${i === session.trials.length - 1 ? 'now' : ''}"><td>${num(t.value, d.digits)}</td>${t.row.map(c => (typeof c === 'object' ? `<td class="word">${esc(L(c))}</td>` : `<td>${num(c).replace('-', '−')}</td>`)).join('')}<td class="mark ${t.outcome === 'ok' ? 'good' : 'bad'}">${t.outcome === 'ok' ? '✓' : '✗'}</td></tr>`).join('')}</tbody>`) : null);
      const figure = () => { const f = el('figure', 'ca-fig', `<figcaption>${esc(L(ch.yLabel))}</figcaption>`); cv = el('canvas'); f.append(cv, el('span', '', esc(L(ch.xLabel)))); return f; };
      const A = {
        setup() {
          guess = null; cv = null; const c = el('div', 'ca-ctl', `<label for="caV">${esc(L(d.label))}, ${esc(typeof d.sym === 'string' ? d.sym : L(d.sym))}</label><output for="caV"></output><input id="caV" type="range" min="${d.min}" max="${d.max}" step="${d.step}" value="${value}">`), i = c.querySelector('input'), o = c.querySelector('output'), show = () => { o.innerHTML = `${num(value, d.digits)}<small>${esc(L(d.unit))}</small>`; }; show(); i.addEventListener('input', () => { value = Math.round(+i.value * 100) / 100; show(); cb.preview(value); });
          const g = el('fieldset', 'ca-guess', `<legend>${esc(L(UI.guess))}</legend>${['low', 'ok', 'high'].map(k => `<label><input type="radio" name="caG" value="${k}">${esc(L(d.guess[k]))}</label>`).join('')}`), go = btn(UI.test, () => cb.test(value, guess), 'main'), need = el('p', 'ca-small', esc(L(UI.needGuess))); go.disabled = true; g.addEventListener('change', q => { guess = q.target.value; go.disabled = false; need.hidden = true; });
          const n = session.trials.length; put2([...(n && session.course.study ? head().slice(0, 1) : head()), el('p', 'ca-small', esc(L(d.table))), n && !session.found ? el('p', '', `<b>${esc(L(UI.hint))}:</b> ${esc(L(d.hint))}`) : null, c, g, table()], [need, go]); i.focus({ preventScroll: true });
        },
        running(chart, prev) { ch = chart; old = prev; put2([...head(), figure()], [btn(UI.running, () => {}, 'main')]); foot.firstChild.disabled = true; api.curve = u => plot(cv, ch, old, ch.upto != null ? ch.x[0] + (ch.upto - ch.x[0]) * u : ch.x[1] * u, 214); api.curve(0); },
        result(q, t) {
          const good = t.guess === t.outcome, r = el('div', 'ca-res ' + (good ? '' : 'bad'), `<h3>${esc(L(good ? UI.right : UI.wrong))}</h3><p>${esc(L(fill(d.why[t.outcome], q.vars)))}</p>`), f = figure(), more = session.canTry, done = session.labDone;
          put2([el('h2', '', esc(`${L(d.label)}: ${num(t.value, d.digits)} ${L(d.unit)}`.trim())), r, f, table()], [more && !done ? el('p', 'ca-small', esc(L(fill(UI.left, { n: 3 - session.trials.length })))) : null, more ? btn(UI.again, () => cb.again(), done ? 'quiet' : 'main') : null, done ? btn(session.course.study ? UI.endStudy : UI.toQuiz, () => cb.toQuiz(), 'main') : null]); plot(cv, ch, old, ch.upto, 172); foot.querySelector('.main')?.focus({ preventScroll: true });
        }
      };
      return A;
    },
    /** Малюнок для монітора в сцені */
    monitor(canvas, ch, old, upto) { canvas._hover = true; plot(canvas, ch, old, upto, 228); },
    quiz(q, i, n, answered) {
      const e = el('section', 'ca-sheet ca-notes ca-quiz', `<div class="ca-no">${i + 1}/${n}</div><h2>${esc(L(q.q))}</h2>`), list = el('div', 'ca-ans'); q.a.forEach((a, k) => { const b = el('button', '', `<i>${k + 1}</i><span>${esc(L(a))}</span><em></em>`); b.type = 'button'; b.addEventListener('click', () => cb.answer(k)); list.append(b); }); e.append(list);
      if (answered) { [...list.children].forEach((b, k) => { b.disabled = true; if (k === q.right) { b.className = 'good'; b.lastChild.textContent = L(UI.yes); } else if (k === answered.i) { b.className = 'bad'; b.lastChild.textContent = L(UI.no); } }); const w = el('div', 'ca-why', `<p>${esc(L(q.why))}</p>`), a = el('div', 'ca-acts'); a.append(btn(i < n - 1 ? UI.next : UI.finish, cb.nextQ, 'main')); w.append(a); e.append(w); } put(e); if (!answered) list.firstChild.focus({ preventScroll: true });
    },
    book({ course, score, passed, pass, labText, quizText, place, text }) {
      const v = el('div', 'ca-veil'), b = el('div', 'ca-book', `<div class="ca-page"><h3>${esc(L(UI.book))}</h3><dl><dt>${esc(L(UI.subject))}</dt><dd>${esc(L(course.title))}</dd><dt>${esc(L(UI.taught))}</dt><dd>${esc(L(course.teacher.role))}</dd><dt>${esc(L(UI.labRow))}</dt><dd>${esc(labText)}</dd><dt>${esc(L(UI.quizRow))}</dt><dd>${esc(quizText)}</dd><dt>${esc(L(UI.score))}</dt><dd class="big">${score} / 100</dd></dl><div class="ca-stamp ${passed ? '' : 'low'}">${esc(L(passed ? UI.passed : UI.failed))}</div></div><div class="ca-page"><h3>${esc(L(passed ? UI.opened : UI.closed))}</h3><h2>${esc(place)}</h2><p>${esc(L(passed ? text : fill(UI.failText, { p: pass })))}</p></div>`), a = el('div', 'ca-acts'); b.setAttribute('role', 'dialog'); b.setAttribute('aria-modal', 'true'); a.append(...(passed ? [btn(UI.retake, cb.retake, 'quiet'), btn(UI.toTruck, cb.exit, 'main')] : [btn(UI.toTruck, cb.exit, 'quiet'), btn(UI.retake, cb.retake, 'main')])); b.lastChild.append(a); v.append(b); put(v);
    },
    dispose() { root.remove(); }
  };
  return api;
}
