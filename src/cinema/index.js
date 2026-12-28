// Кінотеатр: зала з екраном поверх гри. Відео – лише офіційний вбудований програвач YouTube і лише після «Дивитися»; до того в мережу нічого не йде.
import './cinema.css';
import BUILTIN from './films.json';
import { L, getLang } from '../core/i18n.js';
import { UI, PROCESS } from './texts.js';
import { readFilms, programme, dayOf, filmsOf, shelf, toggleFav, addOwn, question, watched, answer, playerUrl, watchUrl } from './logic.js';
/** Гру відкрито з файлу: YouTube там вбудований програвач не пускає (помилка 153), тож фільм відкриваємо в новій вкладці */
const DISK = location.protocol === 'file:';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

/** Вхід один – open(): з карти або від дверей будівлі. save – збереження гри (поле films); persist() – записати його; root – куди класти залу; onOpen(), onLeave() – спинити й повернути гру */
export function createCinema({ save, persist = () => {}, root = document.body, onOpen = () => {}, onLeave = () => {} }) {
  filmsOf(save); let films = readFilms(BUILTIN), asked = false, bill = [], pick = null, state = 'idle', note = '', quiz = null, gave = null, behind = [];
  const el = document.createElement('section'); el.id = 'cinema'; el.hidden = true; el.setAttribute('role', 'dialog'); el.setAttribute('aria-modal', 'true'); root.append(el);
  const find = id => films.find(f => f.id === id) ?? shelf(save, films).find(f => f.id === id), online = () => navigator.onLine !== false, name = f => f.title || `${L(UI.mine)} ${save.films.own.findIndex(o => o.id === f.id) + 1}`;
  const typing = () => [...el.querySelectorAll('form input')].some(i => i.value || i === document.activeElement), spot = () => { const a = document.activeElement, k = el.contains(a) && Object.entries(a.dataset)[0]; return k ? `[data-${k[0]}="${k[1]}"]` : '.stage .go'; };   // куди повернути фокус після перемальовування
  /** Свіжий список поруч із грою (films.json). Гра з диска чи без мережі лишається на вшитій копії */
  async function refresh() {
    if (asked || !/^https?:$/.test(location.protocol)) return; asked = true;
    try { const r = await fetch('./films.json', { signal: AbortSignal.timeout(4000) }), list = r.ok ? readFilms(await r.json()) : null; if (list) { films = list; if (!el.hidden && state === 'idle' && !typing()) { compose(); draw(spot()); } } } catch { /* вшита копія */ }
  }
  const row = f => { const fav = save.films.fav.includes(f.id), seen = save.films.seen.includes(f.id), kind = PROCESS[f.process];
    return `<li class="${f.id === pick ? 'on' : ''}"><button class="film" data-film="${f.id}" aria-pressed="${f.id === pick}"><b>${esc(name(f))}</b><span>${esc([kind && L(kind), f.min && `${Math.round(f.min)} ${L(UI.min)}`, seen && L(UI.seen)].filter(Boolean).join(' · '))}</span></button><button class="star" data-star="${f.id}" aria-pressed="${fav}" title="${esc(L(fav ? UI.unstar : UI.star))}" aria-label="${esc(L(fav ? UI.unstar : UI.star))}">${fav ? '★' : '☆'}</button></li>`; };
  function stage() {
    const f = pick && find(pick); if (!f) return ''; const tab = `<a class="btn" href="${watchUrl(f.id)}" target="_blank" rel="noopener">${esc(L(UI.tab))}</a>`;
    if (state === 'play') return `<div class="screen"><iframe src="${playerUrl(f.id, getLang())}" title="${esc(name(f))}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" referrerpolicy="strict-origin-when-cross-origin"></iframe></div><div class="bar">${tab}<button class="go" data-do="over">${esc(L(UI.over))}</button></div>`;
    if (state === 'tab') return `<div class="screen"><div class="card"><small>${esc(f.by)}</small><h2>${esc(name(f))}</h2><p>${esc(L(UI.opened))}</p></div></div><div class="bar">${tab}<button class="go" data-do="over">${esc(L(UI.over))}</button></div>`;
    if (state === 'net') return `<div class="screen"><div class="card"><h2>${esc(L(UI.net))}</h2><p>${esc(name(f))}</p></div></div><div class="bar"><button class="go" data-do="watch">${esc(L(UI.retry))}</button></div>`;
    if (state === 'ask') return `<div class="screen"><div class="card ask"><small>${esc(L(UI.ask))}</small><h2>${esc(L(quiz.q))}</h2>${gave ? `<p class="${gave.right ? 'good' : ''}">${gave.right ? esc(L(UI.right).replace('{s}', gave.sum)) : `${esc(L(UI.wrong))} <b>${esc(L(quiz.a.find(a => a.right).text))}</b>`}</p>` : quiz.a.map((a, i) => `<button data-answer="${i}">${esc(L(a.text))}</button>`).join('')}</div></div><div class="bar">${gave ? `<button class="go" data-do="done">${esc(L(UI.over))}</button>` : ''}</div>`;
    return `<div class="screen"><div class="card"><small>${esc(f.by)}</small><h2>${esc(name(f))}</h2>${f.about ? `<p>${esc(L(f.about))}</p>` : ''}</div></div><div class="bar"><span>${esc(L(DISK ? UI.disk : UI.yt))}</span><button class="go" data-do="watch">${esc(L(UI.watch))}</button></div>`;
  }
  function draw(focus) {
    const fav = shelf(save, films);
    el.innerHTML = `<header><div><h1>${esc(L(UI.title))}</h1><p>${esc(L(UI.sub))}</p></div><button data-do="leave">${esc(L(UI.leave))}</button></header><div class="hall"><div class="stage">${stage()}</div><aside><h2>${esc(L(UI.today))}</h2><ul>${bill.map(row).join('')}</ul><h2>${esc(L(UI.fav))}</h2>${fav.length ? `<ul>${fav.map(row).join('')}</ul>` : `<p class="dim">${esc(L(UI.empty))}</p>`}
      <form><input name="link" inputmode="url" autocomplete="off" placeholder="${esc(L(UI.link))}" aria-label="${esc(L(UI.link))}"><input name="title" autocomplete="off" maxlength="80" placeholder="${esc(L(UI.name))}" aria-label="${esc(L(UI.name))}"><button>${esc(L(UI.add))}</button><p role="status">${esc(note)}</p></form></aside></div><i class="seats" aria-hidden="true"></i>`;
    el.classList.toggle('dark', state === 'play'); (focus ? el.querySelector(focus) ?? el.querySelector('.stage .go') : null)?.focus({ preventScroll: true });
  }
  /** Афіша дня складається за тим, що переглянуто до сьогодні: протягом дня вона не міняється */
  function compose() { const s = save.films, d = dayOf(); if (s.day !== d) { s.day = d; s.before = [...s.seen]; } bill = programme(films, d, s.before ?? s.seen); if (!pick || !find(pick)) pick = bill[0]?.id ?? null; }
  const finish = () => { watched(save, pick); quiz = question(save, find(pick)); gave = null; state = quiz ? 'ask' : 'idle'; persist(); draw('.go, [data-answer]'); };
  el.addEventListener('submit', e => { e.preventDefault(); const d = new FormData(e.target), r = addOwn(save, d.get('link'), d.get('title'), films); note = L(UI[r]); const typed = r === 'ok' ? null : [d.get('link'), d.get('title')]; if (r === 'ok') persist(); if (state === 'play') { const p = el.querySelector('form p'); p.textContent = note; if (r === 'ok') e.target.reset(); return; } draw('form input'); if (typed) { const [a, b] = el.querySelectorAll('form input'); a.value = typed[0]; b.value = typed[1]; } });
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
    if (d.star) { toggleFav(save, d.star); persist(); if (state === 'play') { const on = save.films.fav.includes(d.star); el.querySelectorAll(`[data-star="${d.star}"]`).forEach(q => { q.textContent = on ? '★' : '☆'; q.setAttribute('aria-pressed', on); }); return; } if (!find(pick)) pick = bill[0]?.id ?? null; draw(`[data-star="${d.star}"]`); }   // під час фільму розмітку не перемальовуємо: програвач почав би спочатку
    else if (d.film) { pick = d.film; state = 'idle'; note = ''; draw('.stage .go'); }
    else if (d.answer) { const a = quiz.a[+d.answer]; gave = { right: a.right, sum: answer(save, find(pick), a.right) }; persist(); draw('.stage .go'); }
    else if (d.do === 'watch') { state = !online() ? 'net' : DISK ? 'tab' : 'play'; if (state === 'tab') window.open(watchUrl(pick), '_blank', 'noopener'); draw('.stage .go'); } else if (d.do === 'over') finish(); else if (d.do === 'done') { state = 'idle'; draw('.stage .go'); } else if (d.do === 'leave') api.close();
  });
  el.addEventListener('keydown', e => { if (e.repeat && e.target.tagName === 'BUTTON') e.preventDefault(); e.stopPropagation(); if (e.code === 'Escape') api.close(); });
  const api = {
    /** Чи зала відкрита: гра тим часом стоїть */
    get shown() { return !el.hidden; }, get state() { return state; },
    open() { if (!el.hidden) return; state = 'idle'; note = ''; pick = null; compose(); behind = [...root.children].filter(c => c !== el && !c.inert); for (const c of behind) c.inert = true; el.hidden = false; onOpen(); draw('.stage .go'); refresh(); },
    close() { if (el.hidden) return; el.hidden = true; el.innerHTML = ''; for (const c of behind) c.inert = false; behind = []; persist(); onLeave(); }   // разом із розміткою зникає й програвач
  };
  return api;
}
