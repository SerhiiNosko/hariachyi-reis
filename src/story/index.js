// Сюжет «Одна річ»: рація в дорозі, картки на зупинках, сліди у світі. Тексти – script.js, вибір – logic.js, вітряк – mill.js.
import './story.css';
import { WHO, SIDE, UI, DRAWING } from './script.js';
import { L } from '../core/i18n.js';
import { createRadio, createTour, createClass, KHPI, stopLines, drawingParts, episodeOf, stageOf, townOf, traces, storyOf, busy, holdTime, passes, createAround, nearHub } from './logic.js';
import { drawingSvg } from './drawing.js';
export { UI } from './script.js';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]), cap = s => s[0].toUpperCase() + s.slice(1);
const el = (id, host) => { const e = document.createElement('div'); e.id = id; e.hidden = true; host.append(e); return e; };

/**
 * save – збереження гри (поля story і radio); hud – шар приладів, root – куди класти картку; audio() – AudioContext або null; hill() – { x, z } пагорба зі світу або null;
 * sky() – сам світ: hours, snow, wetness для вільної їзди, network і roads – де які міста, ями й вода. Чого немає, про те рація мовчить;
 * hold > 0 – картка закривається сама через стільки секунд на репліку (автопілот).
 */
export function createStory({ save, hud, root = document.body, audio = () => null, hill = () => null, sky = () => null, hold = 0 }) {
  storyOf(save); save.radio ??= true; const around = createAround();
  const line = el('radio', hud), card = el('talk', root); line.setAttribute('role', 'status'); card.setAttribute('role', 'dialog'); card.setAttribute('aria-modal', 'true');
  let radio = null, tour = null, lesson = null, voice = null, spot = null, left = 0, full = 0, done = null, timer = 0, said = null, shut = -1e9;
  const hush = () => { left = 0; line.hidden = true; said = null; };
  line.addEventListener('mousedown', e => e.preventDefault()); line.addEventListener('click', hush);   // фокус лишається на кермуванні
  // Enter на «Далі» – це ще й 'action' для гри: до вводу гри він не доходить. Клік повз кнопку не забирає в неї фокус
  card.addEventListener('keydown', e => { if (e.code === 'Enter') e.stopPropagation(); }); card.addEventListener('mousedown', e => { if (!e.target.closest('button')) e.preventDefault(); });
  /** Клацання тангенти: два тихі короткі шуми */
  function click() {
    const ctx = audio(); if (!ctx || ctx.state !== 'running') return; const n = Math.floor(ctx.sampleRate * 0.16), b = ctx.createBuffer(1, n, ctx.sampleRate), d = b.getChannelData(0);
    for (let i = 0; i < n; i++) { const t = i / n; d[i] = (Math.random() * 2 - 1) * (t < 0.12 ? 1 : 0.28 * (1 - t)); }
    const src = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(); src.buffer = b; f.type = 'bandpass'; f.frequency.value = 1700; f.Q.value = 0.8; g.gain.value = 0.05; src.connect(f).connect(g).connect(ctx.destination); src.start();
  }
  /** Рядок рації на екрані */
  function speak({ id, who, text: words }, at = 'left') {
    const side = L(SIDE[at]), text = L(words).replace('{side}', side).replace('{Side}', cap(side)); said = { id, text }; left = full = holdTime(text);
    line.innerHTML = `<b>${esc(L(WHO[who]))}</b><span>${esc(text)}</span><button type="button" tabindex="-1" aria-label="${esc(L(UI.hush))}">×</button>`; line.hidden = false; line.style.animation = 'none'; void line.offsetWidth; line.style.animation = ''; click();
  }
  const api = {
    /** Картка відкрита (і ще мить після закриття): гра стоїть, ввід – IDLE */
    get open() { return !!done || performance.now() - shut < 180; }, get line() { return said; }, get stage() { return stageOf(save.done); },
    /** Номер епізоду для нового рейсу: записати в trip.ep */
    episode: id => episodeOf(id, save.done),
    traces: trip => traces(save, trip),
    /**
     * Раз на dt секунд, лише в режимі їзди. c: { trip, order, left, s: truck.state, road: world.nearestRoad, note – є інший напис, card – з'явилася картка місця чи штраф }.
     * Необов'язкові: region – id регіону, якщо рейс іде через кілька (left тоді – до виїзду); herd – { gate, phase } з src/fauna; turned – true один раз, коли розворот закінчено; hole – сила удару колеса в ямі, один раз на удар (зміна truck.state.holeHit); situation – { id, d } дорожня ситуація цього перегону (src/core/situations.js) і скільки метрів до неї за ходом; немає – null
     */
    update(dt, c) {
      if (left > 0 && c.card) { if (left > full / 2) voice?.undo(); hush(); } if (left > 0 && (left -= dt) <= 0) hush(); if (!save.radio || !c.trip || (c.trip.stage === 'free' && !c.trip.tour && c.order?.to !== KHPI) || c.trip.stage === 'forge') return;   // без вантажу рація говорить лише у вільній їзді й дорогою на кафедру
      const lateral = c.road && c.road.dist < 9 ? c.road.lateral * (Math.cos(c.s.heading - c.road.heading) < 0 ? -1 : 1) : 9;
      const quiet = busy({ ...c, lateral, hub: nearHub(sky()?.network, c.s) }), more = { ...around(sky(), c.s, c.road, c.herd?.gate), turned: c.turned, hole: c.hole, situation: c.situation }; let r;
      if (c.trip.tour) { const w = sky(); r = (tour ??= createTour(save)).step({ seed: c.trip.seed, m: c.trip.m ?? 0, hours: w?.hours, snow: (w?.snow ?? 0) > 0.3, wet: (w?.wetness ?? 0) > 0.3, town: (c.road?.limitKmh ?? 90) <= 50, quiet, x: c.s.x, z: c.s.z, heading: c.s.heading, speed: c.s.speed, region: c.region, dt, ...more }); if (r) { voice = tour; speak(r.line, r.side); } return; }
      if (c.trip.stage === 'free') { r = (lesson ??= createClass(save)).step({ seed: c.trip.seed, left: c.left, quiet }); if (r) { voice = lesson; speak(r.line); } return; }
      const h = hill() ?? null; if (!radio || spot !== h) { spot = h; radio = createRadio(save, h ? { hill: h } : {}); }
      r = radio.step(dt, { leg: c.trip.stage, ep: c.trip.ep ?? 0, order: c.order.id, to: townOf(c.order.to), ok: passes(c.trip.plant), seed: c.trip.seed, left: c.left, region: c.region, speed: c.s.speed, x: c.s.x, z: c.s.z, heading: c.s.heading, quiet, ...more }); if (r) { voice = radio; speak(r.line, r.side); }
    },
    /** Картка на зупинці. at: before | after | handover; c: { trip, order, accepted }. next() викликається рівно раз: одразу, якщо говорити нічого, або після «Далі» */
    stop(at, c, next = () => {}) {
      if (done) api.skip(); hush(); const to = townOf(c.order.to), ep = c.trip.ep ?? 0; if (!save.radio || (at === 'after' && !passes(c.trip.plant))) return next();   // партія не вдалася – сцена чекає наступної спроби
      const lines = stopLines(at, { ep, order: c.order.id, to, accepted: c.accepted }, save); if (!lines.length) return next();
      const st = save.story; if (c.accepted === false) st.no++; for (const l of lines) if (!l.id.startsWith('hook') && !st.seen.includes(l.id)) st.seen.push(l.id);
      const plan = lines.some(l => l.show === 'drawing'), body = lines.map((l, i) => {
        const far = l.radio === true || l.radio === to, who = L(WHO[l.who]) + (far ? ` · ${L(UI.byRadio)}` : '');
        const more = i > 0 && lines[i - 1].who === l.who;   // той самий мовець: ім'я вдруге не пишемо
        return `<p class="${l.who === 'note' ? 'note' : far ? 'radio' : ''} ${more ? 'more' : ''}">${more ? '' : `<b>${esc(who)}</b>`}<span>${esc(L(l.text))}</span></p>${l.show === 'drawing' ? `<figure>${drawingSvg(drawingParts(save, c.order.id), L)}<figcaption>${esc(L(DRAWING.keep))}</figcaption></figure>` : ''}`;
      }).join('');
      card.innerHTML = `<div class="says ${plan ? 'plan' : ''}"><div class="lines">${body}</div><div class="row"><button type="button" class="go">${esc(L(UI.next))}</button></div></div>`; card.hidden = false; done = next;
      const b = card.querySelector('.go'); b.addEventListener('keydown', e => { if (e.repeat) e.preventDefault(); }); b.addEventListener('click', api.skip); b.focus({ preventScroll: true });   // затиснута клавіша картку не закриває
      if (hold) timer = setTimeout(api.skip, hold * 1000 * lines.length);
    },
    /** Закрити картку або сховати рядок рації */
    skip() { clearTimeout(timer); if (!done) return hush(); const f = done; done = null; shut = performance.now(); card.hidden = true; card.innerHTML = ''; f(); },
    set(on) { save.radio = !!on; if (!on) hush(); },
    dispose() { clearTimeout(timer); done = null; line.remove(); card.remove(); }
  };
  return api;
}
