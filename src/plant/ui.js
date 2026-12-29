// DOM поверх сцени: маршрут, підказки, пульт станції, документи (креслення, паспорт, картка), розбір.
import './plant.css';
import { L, fill, getLang } from './i18n.js';
import { simulateHeatTreat, HT, MEDIA } from './sim.js';
import { UI, PASS, OP_NAME, STATION_NAME, DEFECTS, CARDS } from './texts.js';
import { MATERIALS } from '../ported/sim/materials.js';
import { drawingSvg, lineChart, HOT } from './charts.js';
import { noteScheme } from './notes.js';

const HOLD = 1000;   // мс: довше гравця біля креслення не тримаємо
export const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
export const el = (tag, cls, html) => { const e = document.createElement(tag); if (cls) e.className = cls; if (html != null) e.innerHTML = html; return e; };
export const btn = (text, fn, cls = '') => { const b = el('button', 'pl-btn ' + cls, esc(text)); b.type = 'button'; b.addEventListener('click', fn); return b; };
export const num = (v, d = 0) => { const s = Number(v).toFixed(d); return L({ uk: s.replace('.', ','), en: s, de: s.replace('.', ',') }); };

/** «−41 бал», «−42 бали», «−45 балів»: форма слова за числом */
export function pointsText(n) {
  const s = L(fill(UI.points, { n: num(n, n % 1 ? 1 : 0) })), a = n % 10, b = n % 100, k = getLang() !== 'uk' ? (n === 1 ? 0 : 1) : n % 1 ? 3 : a === 1 && b !== 11 ? 0 : a > 1 && a < 5 && (b < 12 || b > 14) ? 1 : 2;
  return s.replace(/\{([^}]*)\}/, (m, w) => w.split('|')[k]);
}
/** Три частини пояснення дефекту: { what, why, fix } */
export function defectText(d) {
  const vars = { ...d.vars }; if (d.key === 'wrongDecision') { const n = { accept: 'acceptB', rework: 'rework', reject: 'reject' }; vars.chosenT = L(d.names?.[n[vars.chosen]] ?? vars.chosen); vars.rightT = L(d.names?.[n[vars.right]] ?? vars.right); }
  const src = d.text ?? DEFECTS[d.say ?? d.key]; if (!src) return { what: d.key };
  const s = L(fill(src, vars)), [what, why, fix] = (getLang() === 'en' ? s : s.replace(/(\d)\.(\d)/g, '$1,$2')).split('\n'); return { what, why, fix };   // моделі пишуть 2.9, у тексті потрібно 2,9
}

let learnt = false;                          // пояснення про ходьбу зникає назавжди, щойно гравець дійшов до першої станції

/** names – назви операцій, станцій і картки цеху; без них діють назви кузні */
export function createUi(host, cb, names = { op: OP_NAME, station: STATION_NAME, cards: CARDS }) {
  const root = el('div', 'pl'); host.append(root);
  const route = el('nav', 'pl-route'), goal = el('div', 'pl-goal'), tools = el('div', 'pl-tools'), acts = el('div', 'pl-acts'), tip = el('div', 'pl-tip'), note = el('div', 'pl-note'), facts = el('div', 'pl-facts'), layer = el('div');
  root.append(route, goal, tools, acts, note, facts, layer, tip); facts.setAttribute('role', 'status'); acts.hidden = tip.hidden = true;
  let fact = null, lastKey = 0, panel = null, veil = null, review = null, ret = null, wait = null;
  // Enter на кнопці дає і click, і 'action' з poll(): позначаємо, щоб не спрацювало двічі
  root.addEventListener('click', e => { if (e.detail === 0) lastKey = performance.now(); }, true);
  root.addEventListener('keydown', e => { if (e.repeat && e.target.tagName === 'BUTTON') e.preventDefault(); if (e.target.tagName === 'INPUT') { if (e.code === 'Enter') { lastKey = performance.now(); api.pressMain(); } else if (e.code === 'Escape') cb.escape(); } });
  const q = s => root.querySelector(s);

  const api = {
    root,
    get keyClick() { return performance.now() - lastKey < 160; },
    get docOpen() { return !!veil; }, get reviewOpen() { return !!review; }, get panelOpen() { return !!panel; },
    show(on) { root.hidden = !on; },
    /** Головна кнопка того, що зараз відкрите */
    pressMain() { const b = (veil ?? review ?? panel)?.querySelector('.pl-btn.main:not(:disabled)'); if (b) b.click(); return !!b; },
    setRoute(steps, i) {
      route.replaceChildren(...steps.map((s, k) => { const b = el('button', k < i ? 'done' : k === i ? 'now' : '', esc(L(names.op[s.op] ?? s.op))); b.type = 'button'; if (k === i) b.setAttribute('aria-current', 'step'); b.addEventListener('click', () => cb.go(s.op)); return b; }));
    },
    setTools(sheet = UI.passport) { const out = btn(L(UI.exit), cb.exit, 'pl-out'); out.title = L(UI.exitEarly); tools.replaceChildren(btn(L(UI.drawing), cb.drawing), btn(L(sheet), cb.passport), out); note.innerHTML = `${esc(L(UI.controls))}<small>${esc(L(UI.keys))}</small>`; },
    setGoal(text, sub = '') { const h = `${esc(text)}${sub ? `<small>${sub}</small>` : ''}`; if (goal._h !== h) goal.innerHTML = goal._h = h; },
    /** Кнопки дій під час ходьби: [{ text, fn, main }]; say – рядок над ними. Головну натискає й клавіша E */
    setActs(list, say = '') {
      const k = say + '|' + list.map(a => a.text).join('|'); acts.hidden = !list.length && !say; if (acts._k === k) return; acts._k = k;
      acts.replaceChildren(...(say ? [el('p', '', esc(say))] : []), ...list.map(a => btn(a.text, a.fn, a.main ? 'main' : '')));
    },
    /** Назва того, на що показує миша */
    tip(text, x, y) { tip.hidden = !text; if (text) { if (tip._t !== text) tip.textContent = tip._t = text; tip.style.transform = `translate(${x + 16}px,${y + 18}px)`; } },
    walkHud(on) { if (!on) learnt = true; goal.hidden = !on; note.hidden = !on || learnt; tools.classList.toggle('at', !on); route.hidden = !on; if (!on) acts.hidden = tip.hidden = true; api.placeFact(); },

    /** Пульт станції. Повертає { body, foot, close } */
    panel(op) {
      api.closePanel(); panel = el('section', 'pl-panel'); panel.setAttribute('aria-label', L(names.station[op]));
      const h = el('header', '', `<h2>${esc(L(names.station[op]))}</h2>`), help = el('button', 'pl-ic', '?'), x = btn(L(UI.step), () => cb.escape(), 'pl-step'); help.type = x.type = 'button'; help.title = L(UI.about); help.setAttribute('aria-label', L(UI.about)); x.title = L(UI.leaveStation);
      help.addEventListener('click', () => api.card(op)); h.append(help, x);
      const body = el('div', 'pl-body'), foot = el('div', 'pl-foot'); panel.append(h, body, foot); layer.append(panel); return { body, foot, el: panel };
    },
    closePanel() { panel?.remove(); panel = null; api.closeReview(); },

    slider({ label, min, max, step, value, unit, digits = 0, track, onInput }) {
      const id = 'pl' + Math.random().toString(36).slice(2, 8), w = el('div', 'pl-ctl', `<label for="${id}">${esc(L(label))}</label><output for="${id}"></output><input type="range" id="${id}" min="${min}" max="${max}" step="${step}" value="${value}">`), i = w.querySelector('input'), o = w.querySelector('output');
      if (track) i.style.setProperty('--track', track);
      const put = () => { o.innerHTML = `${num(i.value, digits)}<i>${esc(L(unit))}</i>`; }; put(); i.addEventListener('input', () => { put(); onInput(+i.value); });
      w.set = v => { i.value = v; put(); }; w.disable = d => { i.disabled = d; }; return w;
    },
    segmented(label, items, value, onPick) {
      const w = el('div', '', `<div class="pl-lab">${esc(L(label))}</div>`), s = el('div', 'pl-seg'); w.append(s);
      for (const it of items) { const b = el('button', '', esc(L(it.name))); b.type = 'button'; b.setAttribute('aria-pressed', it.id === value); b.addEventListener('click', () => { [...s.children].forEach(c => c.setAttribute('aria-pressed', c === b)); onPick(it.id); }); s.append(b); }
      w.disable = d => [...s.children].forEach(c => { c.disabled = d; }); return w;
    },
    figure(caption, legend = []) { const f = el('figure', 'pl-chart', `<figcaption>${esc(L(caption))}</figcaption>`), c = el('canvas'); f.append(c); if (legend.length) f.append(el('div', 'pl-legend', legend.map(k => `<span><i style="background:${k.color}"></i>${esc(L(k.name))}</span>`).join(''))); f.canvas = c; return f; },
    kv(rows) { return el('dl', 'pl-kv', rows.map(([k, v]) => `<dt>${esc(L(k))}</dt><dd>${v}</dd>`).join('')); },

    // ---- документи ----
    doc(html, buttons, onClose, width, first = false) {
      api.closeDoc(true); ret = document.activeElement; veil = el('div', 'pl-veil'); const d = el('div', 'pl-doc', `<div class="frame">${html}</div>`); if (width) d.style.width = `min(${width}px,100%)`; d.setAttribute('role', 'dialog'); d.setAttribute('aria-modal', 'true');
      const row = el('div', 'pl-row'); buttons.forEach(b => row.append(b)); d.firstChild.append(row); veil.append(d); veil._close = onClose; veil._first = first; veil.addEventListener('pointerdown', e => { if (e.target === veil && onClose !== false) api.closeDoc(); }); layer.append(veil); row.querySelector('.main')?.focus({ preventScroll: true }); return d;
    },
    /** Перше креслення закривається, щойно зала готова (p), але не пізніше ніж за HOLD мс: інакше перші кроки йшли б ривками */
    hold(p) { wait = p; p.finally(() => { if (wait === p) wait = null; }); },
    closeDoc(silent) {
      if (!veil) return;
      if (!silent && veil._first && wait) { const v = veil; if (v._held) return; v._held = true; const b = v.querySelector('.pl-row .main'); b.disabled = true; b.setAttribute('aria-busy', 'true'); let t; const go = () => { clearTimeout(t); v._first = false; if (veil === v) api.closeDoc(); }; t = setTimeout(go, HOLD); wait.finally(() => v._first && go()); return; }
      const f = veil._close; veil.remove(); veil = null; if (!silent) { typeof f === 'function' && f(); ret?.isConnected && ret.focus({ preventScroll: true }); } },
    card(op) { api.doc(`<h2>${esc(L(names.station[op]))}</h2><p>${esc(L(names.cards[op]))}</p>`, [btn(L(UI.passport), () => { api.closeDoc(true); cb.passport(() => api.card(op)); }), btn(L(UI.close), () => api.closeDoc(), 'main')], null, 640); },
    drawing(job, shape, rows, reqs, onClose, first) {
      api.doc(`<div class="two"><div>${drawingSvg(shape)}</div><div style="display:flex;flex-direction:column;gap:14px"><h2>${esc(L(job.title))}</h2><dl class="pl-block">${rows.map(([k, v]) => `<dt>${esc(L(k))}</dt><dd>${esc(v)}</dd>`).join('')}</dl><div><h3>${esc(L(UI.requirements))}</h3><ol class="pl-req">${reqs.map(r => `<li>${esc(r)}</li>`).join('')}</ol></div></div></div>`,
        [btn(L(UI.passport), () => { api.closeDoc(true); cb.passport(() => api.drawing(job, shape, rows, reqs, onClose, first)); }), btn(L(first ? UI.toWork : UI.close), () => api.closeDoc(), 'main')], onClose, 0, !!first);
    },
    /** Картка сталі: усі числа – з materials.js і heattreat.js, крива відпуску порахована тією ж моделлю, що й у грі */
    passport(id, spec, onClose) {
      const m = MATERIALS[id], i = m.info, f = m.forge, h = HT[id], rows = [[PASS.standard, i.standard], [PASS.analog, Object.values(i.analogues).join(', ')], [PASS.carbon, `${num(m.chem.C[0], 2)}…${num(m.chem.C[1], 2)} %`], [PASS.crit, `Ac1 ${h?.Ac1 ?? i.crit?.Ac1 ?? '–'} °C, Ac3 ${h?.Ac3 ?? i.crit?.Ac3 ?? '–'} °C`], [PASS.forgeRange, `${f.Tmin}…${f.Tmax} °C`], [PASS.overheat, `${f.Toverheat} °C`], [PASS.burn, `${f.Tburn} °C`], ...(h ? [[PASS.quench, `${h.Taust[0]}…${h.Taust[1]} °C`], [PASS.medium, h.media.map(k => L(MEDIA[k].name)).join(', ')]] : []), ...(h?.brittle ? [[PASS.brittle, `${h.brittle[0]}…${h.brittle[1]} °C`]] : [])];
      const d = api.doc(`<h2>${esc(L(m.name))}</h2><div class="two"><div style="display:flex;flex-direction:column;gap:10px"><p>${esc(L(i.class))}. ${esc(L(i.structure))}.</p><p>${esc(L(i.ht))}</p><p>${esc(L(i.uses))}</p><figure class="pl-chart paper"><figcaption>${esc(L(PASS.curve))}</figcaption><canvas></canvas></figure></div><dl class="pl-block" style="align-self:start">${rows.map(([k, v]) => `<dt>${esc(L(k))}</dt><dd>${esc(v)}</dd>`).join('')}</dl></div>`, [btn(L(UI.close), () => api.closeDoc(), 'main')], onClose);
      const fig = d.querySelector('figure'); if (!h) return fig.remove(); const q = { material: id, d: spec.section, Taust: (h.Taust[0] + h.Taust[1]) / 2, soakMin: spec.section, medium: h.media[0], temperH: 1 }, data = []; for (let T = 150; T <= 650; T += 50) data.push({ x: T, y: simulateHeatTreat({ ...q, Ttemper: T }).hrcSurface });
      lineChart(fig.querySelector('canvas'), { h: 170, paper: true, x: [150, 650], y: [10, 65], series: [{ color: HOT, data }], bands: spec.hrc ? [{ lo: spec.hrc[0], hi: spec.hrc[1], label: PASS.target }] : [], tipX: x => `${x} °C`, yFmt: y => `${Math.round(y)} HRC` });
    },

    // ---- пояснення: аркуш конспекту ліворуч угорі ----
    /** Показати факт. Зникає сам за 7–8 с (час іде лише в грі: tickFact), миша на аркуші тримає, клік закриває. Фокуса не забирає */
    fact(n) {
      api.closeFact(); const e = el('div', 'pl-fact', `<h3>${esc(L(n.title))}</h3>${noteScheme(n, getLang())}<p>${esc(L(n.text))}</p>`), x = el('button', 'pl-factx', '×'); x.type = 'button'; x.setAttribute('aria-label', L(UI.close)); e.prepend(x);
      fact = { e, left: Math.min(8, Math.max(7, 4 + L(n.text).split(/\s+/).length * 0.17)), hold: false }; const f = fact;
      e.addEventListener('pointerenter', () => { f.hold = true; }); e.addEventListener('pointerleave', () => { f.hold = false; }); e.addEventListener('click', () => { if (fact === f) api.closeFact(); }); facts.append(e); api.placeFact();
    },
    tickFact(dt) { if (fact && !fact.hold && !veil && (fact.left -= dt) <= 0) api.closeFact(); },
    closeFact() { fact?.e.remove(); fact = null; },
    /** Під смужкою етапів, коли гравець іде цехом; праворуч від високої картки розбору, якщо вона дістає до аркуша */
    placeFact() {
      if (!fact) return; const e = fact.e; e.style.left = e.style.top = ''; const below = !route.hidden ? goal.getBoundingClientRect() : null, R = root.getBoundingClientRect(); if (below) e.style.top = `${Math.max(below.bottom - R.top, 64) + 10}px`;
      const a = e.getBoundingClientRect(), r = review?.getBoundingClientRect(); if (r && a.bottom + 8 > r.top) { const x = r.right - R.left + 12; if (x + a.width < R.width - 400) { e.style.left = `${x}px`; e.style.top = `${tools.getBoundingClientRect().bottom - R.top + 10}px`; } else api.closeFact(); }
    },

    // ---- розбір ----
    review({ title, res, facts = [], buttons, stamp, lead, pending }) {
      api.closeReview(); const kind = stamp ?? (pending ? 'wait' : res.scrap ? 'bad' : res.defects.length ? 'note' : 'ok');
      const defs = res.defects.map(d => { const t = defectText(d); return `<div class="pl-def ${d.scrap ? 'scrap' : d.penalty ? '' : 'free'}"><h3>${esc(t.what)}<span>${d.scrap ? '' : d.penalty ? esc(pointsText(d.penalty)) : esc(L(UI.noPenalty))}</span></h3>${t.why ? `<dl><dt>${esc(L(UI.why))}</dt><dd>${esc(t.why)}</dd>${t.fix ? `<dt>${esc(L(UI.fix))}</dt><dd>${esc(t.fix)}</dd>` : ''}</dl>` : ''}</div>`; }).join('');
      review = el('div', 'pl-doc pl-review', `<div class="frame"><div class="pl-head"><div><h2>${esc(title)}</h2>${pending ? '' : `<div class="q">${esc(L(UI.quality))} <b>${res.quality}</b> / 100</div>`}</div><div class="pl-stamp is-${kind}">${esc(L(kind === 'wait' ? UI.stampWait : kind === 'bad' ? UI.stampBad : kind === 'reject' ? UI.stampReject : kind === 'rework' ? UI.rework : kind === 'note' ? UI.stampNote : UI.stampOk))}<small>${esc(L(UI.qc))}</small></div></div>${lead ? `<p>${esc(lead)}</p>` : ''}${facts.length ? `<div class="pl-res">${facts.map(([k, v]) => `<span>${esc(L(k))}: <b>${v}</b></span>`).join('')}</div>` : ''}${defs || (pending ? '' : `<p>${esc(L(UI.clean))}</p>`)}</div>`);
      review.setAttribute('role', 'dialog'); const row = el('div', 'pl-row'); buttons.forEach(b => row.append(b)); review.firstChild.append(row); layer.append(review); api.placeFact(); row.querySelector('.main')?.focus({ preventScroll: true }); return review;
    },
    closeReview() { review?.remove(); review = null; },
    q, dispose() { root.remove(); }
  };
  return api;
}
