// Гарячий рейс: стани гри й інтеграція модулів світу, вантажівки та цеху. Контракти – docs/ARCHITECTURE.md
import * as THREE from 'three';
import './core/ui.css';
import { createRender } from './core/render.js';
import { pickQuality, guessQuality, gpuName, gpuInfo, frameCost, nextLevel, lowerLevel } from './core/quality.js';
import { createInput } from './core/input.js';
import { createBus } from './core/events.js';
import { planSituation } from './core/situations.js';
import { ORDERS, jobOf, settle, rankOf, clock, waits, onBoard } from './core/orders.js';
import { newTrip, winterTrip, freeRide, advance, targetSite, inDock, remaining, routeFrom, exitPose, inYard } from './core/trip.js';
import { tourOrder, nextStop } from './core/tour.js';
import { newHappenings, stepHappenings, closeLeg, raining, SHOW } from './core/happenings.js';
import { mapSvg, mapList, NAMES } from './core/bigmap.js';
import { placeCard, jobsAt } from './core/placecard.js';
import { brakeTip } from './truck/brakes.js';
import { COURSES, PASS, passed, isPassed, missing, lesson, finish } from './core/knowledge.js';
import { nextUp, better } from './core/next.js';
import { deptSheet, LINE } from './core/department.js';
import { OBJECTS, stateOf } from './core/objects.js';
import { createTraffic } from './traffic/index.js';
import { createClearway } from './traffic/clearway.js';
import { createRegions, savedPlace } from './core/region.js';
import { aim, gone, newPart, offered, openGates, part, regionOf } from './core/exits.js';
import { crossingSheet } from './core/crossing.js';
import { createFauna } from './fauna/index.js';
import { REGIONS } from './world/layout.js';
import { FINES } from './traffic/sim.js';
import { PLACES, OPEN, seenOf, placeSpots, spotNear } from './core/places.js';
import { notebook } from './core/notebook.js';
import { MAP, moveTrip } from './core/mapver.js';
import { PARTS, offer, buy } from './core/garage.js';
import { defectText } from './plant/ui.js';
import { createAutopilot, createPullOver, enterArm, exitArm, scan, scanOff, turnSignal } from './core/autopilot.js'; import { createTurnBack } from './core/turnback.js';
import { createHandsFree, joinPose, bendAhead, backOnRoad, cleanStep, ownShare, billed } from './core/handsfree.js';
import { loadSave, writeSave } from './core/save.js';
import { t, L, setLang, getLang } from './core/i18n.js';
import { createCinema } from './cinema/index.js';
import { createStory, UI as RADIO } from './story/index.js';
import { buy as buyGrowth, study, opened, ITEMS as GROWTH, UI as GROW, OWN_SITE, growOf, siteFor, placed, shopJob, shopBlock, missingKit, ownBonus } from './core/growth.js';
import { TOOLS, OFFERS, TIPS, createOffers, startHour, shipHour, clockOf, hourLength, DUSK } from './core/controls.js';

const $ = s => document.querySelector(s), esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const dec = v => (getLang() === 'en' ? v.toFixed(1) : v.toFixed(1).replace('.', ','));
const money = n => new Intl.NumberFormat('uk-UA').format(Math.round(n)).replace('-', '−') + ' ₴';
const mods = import.meta.glob('./{world,truck,plant,campus}/index.js');
const load = async n => { const f = mods[`./${n}/index.js`]; if (!f) throw new Error(`${n}: модуля ще немає`); return f(); };

const save = loadSave(); setLang(save.lang);
const gpuRaw = gpuName(), gpu = gpuInfo(gpuRaw), auto = guessQuality(gpuRaw, navigator.deviceMemory ?? 8);
const params = new URLSearchParams(location.search);
const byItself = !params.has('q') && !save.quality;   // рівень обирає гра: спершу за назвою відеокарти, далі за заміром
const quality = { ...pickQuality(params.get('q') ?? save.quality ?? save.auto?.level ?? auto), light: !!gpu.weak };   // light – вбудована карта

const bus = createBus(), input = createInput(), view = createRender($('#gl'), quality, quality.light);
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(60, 1, 0.08, 6000);
let world, truck, plant, traffic, way = null, armed = null, fineT = 0, coach = -1, coachS = '', audioCtx = null, mode = 'loading', order = null, trip = null, route = null, routeT = 0, hours = save.time, keysT = 0, menuT = 0;
const demo = params.has('auto'), pilot = createAutopilot(), pullOver = createPullOver(), hands = createHandsFree(), led = () => demo || hands.on;   // ?auto – показ: гра сама ще й вантажить; ?mute – без звуку
const PACE = 12.4;   // м/с – середня швидкість за правилами з невеликим запасом (автопілот: 13,0)
const V = new THREE.Vector3(), IDLE = { throttle: 0, brake: 0, steer: 0, handbrake: true, run: false, pressed: new Set() };
let deptOn = false;   // гравець на кафедрі: перелік, лекція, дослід або зала лінії
const persist = () => {
  if (!truck) return;   // світ ще або вже не створено: лишається попереднє збереження, інакше закрита під час завантаження вкладка стирала б рейс
  save.region = regions?.id ?? save.region;
  save.trip = trip && trip.stage !== 'done' ? { ...trip, damage: truck.state.damage, at: { x: truck.state.x, z: truck.state.z, heading: truck.state.heading } } : deptOn ? { stage: 'free', to: 'khpi_kmit', at: { x: truck.state.x, z: truck.state.z, heading: truck.state.heading } } : null;   // закрив гру на кафедрі – відкриє її біля кафедри
  save.time = hours; save.lang = getLang(); writeSave(save);
};
const site = id => world.sites.find(s => s.id === id);
/** Карти, відкриті гравцеві: пробні – лише з ?debug=1. Двір може стояти в іншому регіоні, ніж тягач */
let lands = null; const maps = () => (lands ??= Object.fromEntries(Object.entries(REGIONS).filter(([, m]) => !m.trial || params.has('debug')))), stands = id => !!regionOf(maps(), id), allSites = () => Object.values(maps()).flatMap(m => m.sites.map(q => q.id));
/** Куди їхати просто зараз: сам двір або виїзд до його регіону (core/exits.js) */
const goal = id => aim(world, maps(), regions.id, id), gate = id => world.exits.find(e => e.id === id);
/** Замовлення там, де його виконуватимуть: уже здане кузня віддає у власний цех, якщо він куплений і двір є у світі */
const sited = o => { const v = siteFor(save, o); return placed(o, stands(v) ? v : o.via); };
/** Сліди сюжету у світі й кабіні: лише зі зданих замовлень */
let cinema = null, story = null, regions = null, fauna = null, holeHit = null; function marks() { const k = story.traces(trip); world.setMill?.(k.mill); world.setBoat?.(k.boat); world.setArm?.(k.arm); world.setForgeYard?.({ shelf: k.rack, table: k.table }); truck.setKeepsakes?.({ mug: k.mug, cord: k.cord, drawing: k.drawing, paper: k.paper }); }

// ---------- екрани ----------
function screen(html) { $('#map').hidden = true; $('#screen').innerHTML = html; $('#map').innerHTML = ''; $('#hud').hidden = !!html || mode === 'plant' || mode === 'campus'; $('#screen button:not(:disabled)')?.focus({ preventScroll: true }); }
/** Перший вхід: одна кнопка – і ти за кермом */
function intro() {
  mode = 'menu'; $('#plantUi').hidden = true;
  screen(`<div class="sheet"><h1>${t('title')}</h1><p class="sub">${t('introSub')}</p><div class="row"><button class="go big" data-job="${ORDERS[0].id}">${t('sit')}</button><button data-do="menu">${t('settings')}</button></div></div>`);
}
/** Підказки першого рейсу: рушити → кермувати → дорога; біля цілі – заїхати в зону й вийти з кабіни */
function coaching(s, near, left) {
  if (coach < 0) return; const box = $('#coach'), show = key => { box.hidden = !key; if (key && box.dataset.key !== key + getLang()) { box.dataset.key = key + getLang(); box.innerHTML = esc(t(key)).replace(/\{([^}]+)\}/g, '<kbd>$1</kbd>'); } };
  if (led()) return show(near ? 'c_act' : '');   // веде автопілот: про кермо не підказуємо
  const bend = (coach === 1 || coach === 6) && route ? bendAhead(route.points, s.x, s.z, s.heading) : null;
  if (coach === 0 && s.speed > 2) { coach = 1; coachS = trip.t; } else if (coach === 1 && trip.t - coachS > (bend ? 5 : 9)) { coach = bend ? 6 : 4; coachS = trip.t; } else if (coach === 6 && !bend) { coach = 4; coachS = trip.t; } else if (coach === 4 && trip.t - coachS > 14) coach = 5;
  else if (coach === 5 && left < 140) coach = 2; else if (coach === 2 && near) coach = 3; else if (coach === 3 && !near) coach = 2;
  show(coach === 6 ? (bend === 'left' ? 'c_left' : 'c_right') : ['c_go', 'c_steer', 'c_dock', 'c_act', 'c_road'][coach]);
}
/** Карта з усіма об'єктами: що відкрито, для чого потрібен курс, що збудуємо згодом. Клік по місцю – картка з кнопкою «Їхати сюди» */
let picked = null;
const place = id => OBJECTS.find(o => o.id === id), running = () => !!trip && trip.stage !== 'done';
function card(id, built, courses) {
  const o = place(id), st = site(id), s = truck.state, here = !!st && Math.hypot(st.dock.x - s.x, st.dock.z - s.z) < 60;
  const jobs = jobsAt(onBoard(save).map(sited), id).map(q => ({ id: q.id, title: q.title, pay: money(q.pay), locked: waits(q, save.done) || !!missing(q.ops, save) || !!missingKit(q, save) }));
  return placeCard({ o, state: stateOf(o, built, courses), here, busy: running() && trip.stage !== 'free', door: o.kind === 'university', way: !!goal(id), bill: o.kind === 'cinema', jobs, course: L(COURSES.find(c => c.id === o.course)?.title) }, L, t);
}
function chart(goal, at = null) {
  const built = allSites(), courses = [...passed(save), ...growOf(save).have], say = { goal: t('mapGoal'), study: t('mapStudy'), soon: t('mapSoon'), sale: t('mapSale') };   // courses – складені курси й куплене
  return `<div class="chart">${mapSvg(L, { goal, at, built, courses, pick: picked })}${picked ? card(picked, built, courses) : `<div class="objs">${mapList(L, { goal, built, courses, say, course: id => L(COURSES.find(c => c.id === id)?.title) })}</div>`}</div>`;
}
/** Велика карта (M): гра не зупиняється, вантажівка рухається й на ній */
/** Увечері світла карта не має сліпити */
const dusk = () => document.body.classList.toggle('dusk', hours < 6 || hours > 19);
function bigmap(show = $('#map').hidden, keep = false) {
  dusk();
  if (!keep) picked = null;
  const from = trip && { toForge: order.from, toCustomer: order.via }[trip.stage], to = trip && targetSite(trip, order), rem = route && remaining(route.points, truck.state.x, truck.state.z).left;
  $('#map').hidden = !show; if (show) $('#map').innerHTML = `<h2>${t('bigmap')}<button data-close>${t('close')}</button></h2>${chart(to, from ? { ...part(maps(), regions.id, from, to), k: 1 - rem / Math.max(rem, trip.partLen || trip.ev?.total || rem) } : null)}<p>${t('mapPick')} ${t('mapNote')}</p>`;
}
let wasPlant = false, atLine = false;   // atLine – у цеху йде заняття з кафедри, а не замовлення
function menu(tab = 'jobs') {
  deptOn = false;
  dusk();
  if (tab !== 'map') picked = null;
  wasPlant = mode === 'plant' || (mode === 'menu' && wasPlant); mode = 'menu'; world?.setMarker(null); $('#plantUi').hidden = true;   // у меню тягач видно без стовпа-позначки
 
  const jobs = onBoard(save).map(o => { const kit = missingKit(o, save), lock = !!kit || waits(o, save.done), done = save.done.includes(o.id), study = !lock && missing(o.ops, save), way = study && goal('khpi_kmit');
    return `<article class="job ${o.tag ?? ''} ${lock ? 'locked' : ''}"><b>${esc(L(o.title))}</b><span class="pay">${money(o.pay)}</span>${way ? `<button data-ride="khpi_kmit" ${running() && trip.stage !== 'free' ? 'disabled' : ''}>${t('toKhpi')}</button>` : `<button class="${lock || done ? '' : 'go'}" data-job="${o.id}" ${lock ? 'disabled' : ''}>${done ? t('again') : t('take')}</button>`}<p>${esc(lock ? t(kit ? 'needKit' : o.after?.length > 1 ? 'lockedAll' : 'locked') : way ? t('needCourse').replace('{c}', L(COURSES.find(c => c.id === study).title)) : L(o.why))}</p></article>`; }).join('');
  const shop = Object.entries(PARTS).map(([id, p]) => { const o = offer(save, id), l = save.upgrades[id];
    return `<article class="part"><b>${esc(L(p.title))}</b><span class="lv" aria-label="${t('level')} ${l}">${[1, 2].map(i => `<i class="${i <= l ? 'on' : ''}"></i>`).join('')}</span><p>${esc(L(p.text(o ? o.level : l)))}</p><button data-buy="${id}" ${o?.can ? '' : 'disabled'}>${o ? money(o.price) : t('maxed')}</button></article>`; }).join('');
  const album = OPEN.map(id => [id, PLACES[id]]).map(([id, [n, f]]) => save.seen.includes(id) ? `<li class="on"><b>${esc(L(n))}</b><span>${esc(L(f))}</span></li>` : `<li title="${esc(t('albumHint'))}"><b>?</b></li>`).join('');
  const study = atLine && wasPlant, on = trip && trip.stage !== 'done', resume = study || on ? `<div class="row now"><button class="go" data-do="resume">${t(study ? 'toLesson' : 'cont')}</button><span>${esc(L(study ? LINE.title : order.title))}${on && !study && trip.stage !== 'free' ? `<small>${esc($('#taskText').textContent)}</small>` : ''}</span></div>` : '';
  // наступне за сюжетом – угорі, якщо це поїздка на кафедру або в списку до нього треба гортати
  const up = resume ? null : upNext(), next = up && (up.ride || ORDERS.indexOf(up.order) > 1) ? `<div class="row now">${up.button(t(up.ride ? 'toKhpi' : 'take'))}<span>${esc(up.title)}${up.ride ? `<small>${esc(up.why)}</small>` : ''}</span></div>` : '';
  const tourRow = trip?.tour && on ? '' : `<div class="row tour"><button data-do="tour">${t('tour')}</button><span>${t('tourHint')}</span></div>`;
  const setup = `<div class="row"><span>${t('graphics')}:</span>${['auto', 'low', 'medium', 'high'].map(q => `<button data-q="${q}" aria-pressed="${q === (save.quality ?? 'auto')}">${t(q)}<small>${t(q + 'Hint')}</small></button>`).join('')}
    ${['uk', 'en', 'de'].map(l => `<button data-lang="${l}" aria-pressed="${l === getLang()}">${l.toUpperCase()}</button>`).join('')}</div>
    ${gpu.name || gpu.weak ? `<p class="gpu">${t('gpu')}: ${gpu.weak === 'soft' ? t('gpuSoft') : esc(gpu.name) + (gpu.weak ? ', ' + t('gpuBuilt') : '')}</p>${gpu.weak === 'built' ? `<details class="gpu"><summary>${t('gpuTwo')}</summary><p>${t('gpuHow')}</p></details>` : ''}` : ''}
    <div class="row"><label for="vol">${t('volume')}:</label><input id="vol" type="range" min="0" max="100" step="5" value="${save.muted ? 0 : Math.round(save.volume * 100)}"><span id="volN">${volText()}</span></div>
    <div class="row"><span>${t('steering')}:</span>${[[0.7, 'steerSoft'], [1, 'steerNorm'], [1.35, 'steerSharp']].map(([k, n]) => `<button data-steer="${k}" aria-pressed="${k === save.steer}">${t(n)}</button>`).join('')}</div>
    <div class="row"><span>${esc(L(RADIO.radio))}:</span>${[1, 0].map(v => `<button data-radio="${v}" aria-pressed="${!!v === save.radio}">${esc(L(v ? RADIO.on : RADIO.off))}</button>`).join('')}<span class="hint">${esc(L(RADIO.radioHint))}</span></div>
    <div class="row"><span>${t('facts')}:</span>${[1, 0].map(v => `<button data-facts="${v}" aria-pressed="${!!v === save.facts}">${t(v ? 'factsOn' : 'factsOff')}</button>`).join('')}<span class="hint">${t('factsHint')}</span></div>
    <p class="toll">${t('keysShort')}</p><details><summary>${t('keysAll')}</summary><p>${esc(t('keys')).replaceAll(' · ', '<br>')}</p></details>`;
  const tabs = `<nav class="row tabs">${['jobs', 'map', 'garage', 'album', 'setup'].map(k => `<button data-tab="${k}" aria-pressed="${k === tab}">${t('tab' + k[0].toUpperCase() + k.slice(1))}</button>`).join('')}</nav>`;
  const body = {
    jobs: () => `${next}${tourRow}<p class="toll">${t('toll')}</p><div class="jobs">${on || next ? jobs.replaceAll('class="go"', 'class=""') : jobs}</div>`,
    map: () => `<p class="toll">${t('mapPick')}</p><div class="map">${chart(on ? targetSite(trip, order) : null)}</div><p class="toll">${t('osm')}${REGIONS.kremenchuk ? `<br><small>${t('dem')}</small>` : ''}</p>`,
    garage: () => `<div class="parts">${shop}</div>${shopBlock(save, L, money)}`, setup: () => setup,
    album: () => `<h2>${t('album')}</h2><p class="toll">${seenOf(save.seen)} / ${OPEN.length}</p><ul class="album">${album}</ul>${notebook(save.notes, { text: L, esc, lang: getLang(), say: { title: t('notebook'), count: t('notesCount'), empty: t('notesEmpty'), more: t('notesMore') } })}`
  }[tab]();
  screen(`<div class="sheet menu ${tab}"><div class="top"><h1>${t('title')}</h1><b>${t('money')}: ${money(save.money)}</b></div><p class="sub">${t('sub')}</p>${resume}${tabs}${body}</div>`);
}
/** Кліки по карті, спільні для меню й карти в дорозі: місце, «Усі місця», «Їхати сюди» */
function onMap(e, redraw) {
  const b = e.target.closest('[data-ob],[data-back],[data-ride],[data-cinema]'); if (!b) return false; if ('cinema' in b.dataset) { cinema.open(); return true; }
  if (b.dataset.ride) ride(b.dataset.ride); else { picked = b.dataset.ob ?? null; redraw(); } return true;
}
/** Рейс не зникає мовчки: поки він триває, перший клік по «Узяти» перепитує, другий починає новий */
const sure = b => { if (!running() || trip.stage === 'free' || b.dataset.sure) return true; b.dataset.sure = 1; b.textContent = t('swapJob'); return false; };
$('#map').addEventListener('mousedown', e => e.preventDefault());   // фокус лишається на кермуванні: пробіл – гальмо, а не кнопка карти
$('#map').addEventListener('click', e => { if (e.target.closest('[data-close]')) return bigmap(false); if (onMap(e, () => bigmap(true, true))) return; const j = e.target.closest('[data-job]'); if (j && sure(j)) take(ORDERS.find(o => o.id === j.dataset.job)); });
$('#screen').addEventListener('click', e => {
  if (onMap(e, () => { menu('map'); })) return; const b = e.target.closest('button'); if (!b) return; const d = b.dataset;
  if ('dept' in d) return dept(); if ('line' in d) return mechatronics(); if (d.lesson) return attend(d.lesson); if (d.study) return research(d.study);
  if (d.grow) {
    if (!buyGrowth(save, d.grow)) return; persist(); const q = s => $('#screen').querySelector(s);
    if (GROWTH.find(i => i.id === d.grow).group === 'lab') { dept(); q(`[data-study=${d.grow}]`)?.focus(); } else { menu('garage'); (q('[data-grow]:not(:disabled)') ?? q('[data-tab=garage]'))?.focus({ preventScroll: true }); } return;
  }
  if (d.tab) { menu(d.tab); $('#screen').querySelector(`[data-tab=${d.tab}]`)?.focus({ preventScroll: true }); }
  else if (d.job) { if (sure(b)) take(ORDERS.find(o => o.id === d.job)); }
  else if (d.do === 'tour') { if (sure(b)) tour(); }
  else if (d.do === 'resume') { if (wasPlant && (atLine || (trip.stage === 'forge' && !trip.plant))) { mode = 'plant'; screen(''); $('#plantUi').hidden = false; } else { mode = 'drive'; screen(''); if (trip && order && !trip.tour) world.setMarker(goal(targetSite(trip, order))); } } else if (d.do === 'menu') menu();
  else if (d.buy) { if (buy(save, d.buy)) { truck.setUpgrades?.(save.upgrades); persist(); menu('garage'); $('#screen').querySelector(`[data-buy=${d.buy}]`)?.focus({ preventScroll: true }); } }
  else if (d.do === 'copy') copyText(b.dataset.text).then(() => { b.textContent = t('copied'); });
  else if (d.q) { save.quality = d.q === 'auto' ? null : d.q; persist(); location.search = ''; if (!location.search) location.reload(); }
  else if (d.steer) { save.steer = +d.steer; steerFeel(); persist(); menu('setup'); $('#screen').querySelector(`[data-steer="${d.steer}"]`)?.focus({ preventScroll: true }); }
  else if (d.radio) { story.set(d.radio === '1'); persist(); menu('setup'); $('#screen').querySelector(`[data-radio="${d.radio}"]`)?.focus({ preventScroll: true }); }
  else if (d.facts) { save.facts = d.facts === '1'; plant.setNotes?.(save.facts); persist(); menu('setup'); $('#screen').querySelector(`[data-facts="${d.facts}"]`)?.focus({ preventScroll: true }); }
  else if (d.lang) { setLang(d.lang); truck?.setLang?.(d.lang); document.documentElement.lang = d.lang; tools(); persist(); menu('setup'); }
});
$('#screen').addEventListener('input', e => { if (e.target.id !== 'vol') return; save.volume = e.target.value / 100; save.muted = save.volume === 0; loud(); persist(); $('#volN').textContent = volText(); });

// ---------- звук і кнопки на екрані ----------
let out = null; const volText = () => (save.muted ? t('muted') : Math.round(save.volume * 100) + ' %');
/** Уся гра звучить через один регулятор: модулі під'єднуються до audioCtx.destination, а він веде сюди */
function wire(ctx) { out = ctx.createGain(); out.connect(ctx.destination); Object.defineProperty(ctx, 'destination', { value: out }); loud(); return ctx; }
function loud() { if (out) out.gain.setTargetAtTime(save.muted ? 0 : save.volume ** 1.6, audioCtx?.currentTime ?? 0, 0.03); $('#tools').classList.toggle('mute', save.muted); }
const keyHint = k => (k ? `<small>${t('orKey')} ${k}</small>` : '');
function tools() { $('#tools').innerHTML = Object.entries(TOOLS).map(([id, q]) => `<button data-tool="${id}" title="${esc(L(q.name))}${q.key ? ` (${q.key})` : ''}">${q.icon}<span>${esc(L(q.name))}</span></button>`).join(''); shown = null; autoLook(); }
let shown = null; const watch = createOffers();
function showOffers(list) { const k = list.join(); if (k === shown) return; shown = k; $('#offers').innerHTML = list.map(id => `<button data-press="${OFFERS[id].press}">${esc(L(OFFERS[id].name))}${keyHint(OFFERS[id].key)}</button>`).join(''); }
$('#hud').addEventListener('mousedown', e => { if (e.target.closest('button')) e.preventDefault(); });   // фокус лишається на кермуванні
$('#hud').addEventListener('click', e => {
  const d = e.target.closest('button')?.dataset; if (!d) return; if (d.press) input.press(d.press);
  if (d.tool === 'sound') { save.muted = !save.muted; if (!save.muted && !save.volume) save.volume = 1; loud(); persist(); } else if (d.tool) input.press(d.tool);
});
/** Автопілот: увімкнути можна будь-де. Збоку від дороги чи носом у другий бік – гра спершу ставить машину на маршрут */
let said = '', saidT = 0; const say = (key, sec) => { said = key; saidT = sec; };
const steerFeel = () => truck?.setSteering?.(led() ? 1 : save.steer), autoLook = () => { steerFeel(); $('#tools [data-tool=auto]')?.setAttribute('aria-pressed', led()); };
const jam = (x, z) => traffic.sim.cars.some(c => c.active && Math.hypot(c.x - x, c.z - z) < 18);
/** «Розвернутися»: маневр робить сама машина, далі кермо повертається тому, хто вів. Будь-який рух керма зупиняє маневр */
const back = createTurnBack(); let solo = false, turned = false;
function turnBack() {
  if (back.on || !back.start(world.network, traffic.sim, traffic.player)) return; solo = !led(); if (solo) hands.start();
  if (truck.state.cruiseKmh > 0) input.press('cruise'); say('turning', 6); autoLook();
}
/** Кадр розвороту: керування для вантажівки */
function turning(b, s, see) {
  const m = back.step(traffic.sim, b, s.speed, see), out = pilot({ x: b.x, z: b.z, heading: s.heading, speed: s.speed }, back.route ?? route ?? { points: [0, 0, 1, 1] }, m);
  if (m.blink !== sig) { sig = m.blink; truck.setSignal?.(sig); } if (!m.done) return out;
  turned = true; if (solo) { hands.stop(); say('autoOff', 2.5); } autoLook(); if (trip.tour) trip.to = nextStop(world, s); retarget(); if (trip.tour && led()) route = routeFrom(world, s, trip.to); return out;
}
/** Маршрут веде назад: ціль за спиною */
const behind = (s, rem) => { const p = route?.points, i = rem?.index ?? -1; return !!p && i >= 0 && i + 5 < p.length && Math.cos(Math.atan2(p[i] - p[i + 4], p[i + 1] - p[i + 5]) - s.heading) < -0.3; };
function toggleAuto() {
  if (demo) return; if (hands.on) { hands.stop(); back.stop(traffic.sim); } else {
    const s = truck.state, id = goal(targetSite(trip, order)); if (!id) return; route = routeFrom(world, s, id); routeT = 2;
    const p = joinPose(route.points, s, jam); if (p) truck.reset(p); hands.start();
  }
  if (hands.on && truck.state.cruiseKmh > 0) input.press('cruise'); say(hands.on ? 'autoOn' : 'autoOff', hands.on ? 6 : 2.5); autoLook();
}
/** Майстер приїжджає просто на дорогу: екран темнішає на мить, машина ціла, вантаж на місці. Рахунок – наприкінці рейсу */
let fixing = false;
function fix() {
  if (fixing || Math.abs(truck.state.speed) > 0.4 || truck.state.damage < 0.01) return; fixing = true; const T = trip;
  $('#gl').animate([{ filter: 'brightness(1)' }, { filter: 'brightness(0)', offset: 0.45 }, { filter: 'brightness(0)', offset: 0.6 }, { filter: 'brightness(1)' }], 1800);
  setTimeout(() => { if (trip === T) T.fixed = (T.fixed ?? 0) + truck.state.damage; truck.repair(); world.standUp?.(); hurt = 0; hours = (hours + 0.4) % 24; say('fixed', 6); fixing = false; persist(); }, 950);
}
/** Лічильник чистого шляху: рахує лише те, що проїхав сам; автопілот нічого не додає, а удар обнуляє */
let hurt = 0, cleanWas = '', slowT = 0;   // slowT – скільки секунд уже висіла порада про графіку: раз показали – досить
function cleanRoad(dt) {
  const m = Math.abs(truck.state.speed) * dt, d = truck.state.damage, hit = d > hurt + 1e-4; hurt = d; trip.m = (trip.m ?? 0) + m; if (hands.on) trip.auto = (trip.auto ?? 0) + m;
  cleanStep(save.clean, led() ? 0 : m, hit); const now = save.clean.m >= 1000 ? `${t('cleanRoad')}: ${dec(save.clean.m / 1000)} ${t('km')}` : ''; if (now !== cleanWas) { cleanWas = now; $('#cleanKm').hidden = !now; $('#cleanKm').textContent = now; }
}
/** Машина сама вмикає світло (ніч, дощ) і поворотник перед двором. Рукою можна змінити: гра втручається лише тоді, коли змінюється потреба */
let lit = null, sig = 0;
function byCar(inp) {
  const s = truck.state, want = !!world.isNight?.() || (world.wetness ?? 0) > 0.3 || (world.fog ?? 0) > 0.3 || (world.snow ?? 0) > 0; if (want !== lit) { lit = want; if (s.lights !== want) (inp.pressed ??= new Set()).add('lights'); }
}
function signal(index) { if (back.on) return; const d = route && index >= 0 ? turnSignal(world.network, traffic.sim, traffic.player, route.points, index) : 0; if (d !== sig) { sig = d; truck.setSignal?.(d); } }
async function copyText(s) { try { await navigator.clipboard.writeText(s); } catch { const a = document.createElement('textarea'); a.value = s; document.body.append(a); a.select(); document.execCommand('copy'); a.remove(); } }
/** Наступне за сюжетом для кнопок: замовлення або поїздка до ХПІ, коли до нього бракує курсу */
function upNext() {
  const n = nextUp(save); if (!n) return null; const ride = !!n.course && !!goal('khpi_kmit'); if (n.course && !ride) return null;
  return { order: n.order, ride, title: L(n.order.title), why: ride ? t('needCourse').replace('{c}', L(COURSES.find(c => c.id === n.course).title)) : '', button: text => `<button class="go" ${ride ? 'data-ride="khpi_kmit"' : `data-job="${n.order.id}"`}>${esc(text)}</button>` };
}
function result(res, grade) {
  const p = trip.plant ?? { quality: 0, scrap: true, defects: [] }, share = `${t('title')} · ${L(order.title)} · ${t('rank')} ${grade.rank} · ${clock(trip.t)} · ${t('quality')} ${Math.round(p.quality)} · ${t('driving')} ${grade.drive} · ${money(res.total)}`;
  mode = 'result'; const up = upNext(), rise = better(save.results, order.id), go = up ? up.button(up.order.id === order.id ? t('again') : `${t('nextIs')}: ${up.ride ? t('toKhpi') : up.title}`) : '';
  const notes = p.defects.length ? p.defects.map(d => `<div class="note">${esc(defectText(d).what)}\n${esc(defectText(d).fix ?? '')}</div>`).join('') : `<p class="good">${t(p.scale > 0 ? 'cleanScale' : 'clean')}</p>`;
  screen(`<div class="sheet wide"><h1 class="${res.accepted ? 'good' : 'bad'}">${t(res.accepted ? 'accepted' : 'rejected')}</h1><p class="sub">${esc(L(order.title))}</p>
    <dl class="card"><div class="rank r${grade.rank}"><dt>${t('rank')}</dt><dd>${grade.rank}</dd></div><div><dt>${t('quality')}</dt><dd>${Math.round(p.quality)}</dd></div><div><dt>${t('driving')}</dt><dd>${grade.drive}</dd></div><div><dt>${t('time')}</dt><dd>${clock(trip.t)}</dd></div></dl>
    <div class="cols"><div><h2>${t('payout')}</h2><table>${res.lines.map(l => `<tr><td>${t(l.key)}</td><td>${money(l.sum)}</td></tr>`).join('')}<tr><td>${t('total')}</td><td>${money(res.total)}</td></tr></table>${save.clean.m >= 1000 ? `<p class="note">${t('cleanRoad')}: ${dec(save.clean.m / 1000)} ${t('km')}, ${t('record')} ${dec(save.clean.best / 1000)} ${t('km')}</p>` : ''}${ownShare(trip) < 0.5 && save.stats.trips === 1 ? `<p class="note">${t('autoShare')}</p>` : ''}</div>
    <div><h2>${t('learned')}</h2>${notes}${rise ? `<p class="good">${t('better').replace('{a}', rise.was).replace('{b}', rise.now)}</p>` : ''}</div></div><div class="row">${go}<button ${go ? '' : 'class="go"'} data-do="menu">${t('toMenu')}</button><button data-do="copy" data-text="${esc(share)}">${t('copy')}</button></div></div>`);
}

// ---------- рейс ----------
/** Перший рейс і кожен, що береш у дворі металобази, починається з дороги: прокат уже в кузові, тягач стоїть у дворі носом у ворота, на осі виїзду */
function firstStart(o) { truck.reset(exitPose(world, o.from, goal(o.via))); truck.setCargo(advance(trip, o)); happen(); }
/** Узяти замовлення. Металобаза на іншій карті – рейс починається просто там, уже навантажений: порожньої дороги назад на чверть години немає */
async function take(o) {
  const from = sited(o).from, far = regionOf(maps(), from); if (far && far !== regions.id) await move(far, from, `${L(place(from).name)} · ${L(NAMES[place(from).city])}`);
  if (!far || far === regions.id) start(o);
}
function start(o) {
  audioCtx?.resume?.(); o = sited(o); order = o; trip = newTrip(o); trip.via = o.via; trip.winter = !o.mild && winterTrip(save.stats.trips); if (save.stats.trips) hours = o.start ?? startHour(save.stats.trips); watch.reset();
  truck.setCargo(null); truck.setCover?.(false); truck.repair(); world.standUp?.(); happen();
  if (site(o.from) && (save.stats.trips === 0 || inYard(world, o.from, truck.state))) firstStart(o);
  trip.ep = story.episode(o.id); marks();
  retarget(); mode = 'drive'; coach = save.coached || demo ? -1 : 0; hands.stop(); autoLook(); $('#coach').hidden = true; keysT = save.coached ? 14 : 0; screen('');
}
/** Поїздка без вантажу до місця, вибраного на карті. Під час такої поїздки ціль можна змінити */
function ride(id) {
  if (!goal(id) || (running() && trip.stage !== 'free')) return; audioCtx?.resume?.(); const going = running() && trip.stage === 'free', o = place(id);
  order = freeRide(id, o.name, NAMES[o.city]); trip = { ...newTrip(order), stage: 'free', to: id, fines: going ? trip.fines : undefined, t: going ? trip.t : 0 };
  if (!going) { truck.setCargo(null); truck.setCover?.(false); truck.repair(); world.standUp?.(); happen(); if (o.kind === 'university' && (hours < 7 || hours > 10)) hours = 9; }   // заняття – удень: дорога з іншого міста триває до восьми годин на годиннику гри
  hands.stop(); autoLook(); picked = null; retarget(); mode = 'drive'; coach = -1; $('#coach').hidden = true; keysT = save.coached ? 0 : 14; $('#plantUi').hidden = true; screen(''); persist();
}
/** Вільна їзда: дорога не закінчується, ціль сама переходить далі (core/tour.js) */
function tour(to = nextStop(world, truck.state), again = false) {
  audioCtx?.resume?.(); order = tourOrder(to); trip = { ...newTrip(order), stage: 'free', tour: true, to }; evLive = null; if (!again) { truck.setCargo(null); truck.setCover?.(false); truck.repair(); world.standUp?.(); } happen();
  hands.stop(); autoLook(); picked = null; retarget(); mode = 'drive'; coach = -1; $('#coach').hidden = true; keysT = save.coached ? 0 : 14; $('#plantUi').hidden = true; screen(''); persist();
}
function arrived() {
  const o = place(order.to), fines = Math.min(save.money, (trip.fines ?? []).reduce((a, f) => a + f.sum, 0)); save.money -= fines; advance(trip, order); world.setMarker(null); truck.setDestination?.(null); persist(); mode = 'result'; if (o.kind === 'university') return dept(); if (o.kind === 'cinema') return cinema.open();
  const jobs = jobsAt(onBoard(save).map(sited), o.id).filter(q => !waits(q, save.done) && !missing(q.ops, save) && !missingKit(q, save)).map(q => `<button data-job="${q.id}">${esc(L(q.title))} · ${money(q.pay)}</button>`).join('');
  screen(`<div class="sheet"><h1>${esc(L(o.name))}</h1><p class="sub">${t('arrived')}: ${esc(L(NAMES[o.city]))}. ${esc(L(o.about))}</p>${fines ? `<p class="note">${t('finesPaid')}: ${money(fines)}</p>` : ''}${jobs ? `<h2>${t('placeJobs')}</h2><div class="row">${jobs}</div>` : ''}<div class="row"><button class="go" data-tab="map">${t('openMap')}</button><button data-do="menu">${t('toMenu')}</button></div></div>`);
}
/** Кафедра в ХПІ: вибір курсу, саме заняття (src/campus) і повернення до переліку */
let campus = null, news = '';
function dept() { mode = 'result'; deptOn = true; persist(); screen(deptSheet(save, L, t, news, money)); news = ''; }
/** Дослід на приладі лабораторії: та сама кімната, що й на курсі, без лекції й запитань */
async function research(id) {
  audioCtx?.resume?.(); try { campus ??= (await load('campus')).createCampus({ renderer: view.renderer, quality, uiRoot: $('#campusUi'), audioCtx, bus }); } catch (e) { console.error(e); return; }
  mode = 'campus'; screen(''); campus.enter({ study: id }); persist();
}
/** Заняття з мехатроніки: зала автоматичної лінії без рейсу й оплати; вихід – назад до кафедри */
function mechatronics() { audioCtx?.resume?.(); atLine = true; mode = 'plant'; screen(''); $('#hud').hidden = true; $('#plantUi').hidden = false; plant.enter({ shop: 'line', study: true, notes: save.facts, seen: save.notes }); }
bus.on('campus:study', r => {
  const g = study(save, r.id), i = GROWTH.find(q => q.id === r.id); if (g) news = L(GROW.got).replace('{g}', money(g)).replace('{what}', L(i.gives)); persist();
});
async function attend(id) {
  audioCtx?.resume?.(); try { campus ??= (await load('campus')).createCampus({ renderer: view.renderer, quality, uiRoot: $('#campusUi'), audioCtx, bus }); } catch (e) { console.error(e); return; }
  mode = 'campus'; screen(''); campus.enter({ course: lesson(id, save) }); persist();
}
bus.on('campus:done', r => {
  const first = finish(save, r.courseId, r.score), key = first ? 'courseDone' : isPassed(save, r.courseId) ? null : 'courseLow';
  if (key) news = t(key).replace('{c}', L(COURSES.find(c => c.id === r.courseId).title)).replace('{s}', first ? save.courses[r.courseId] : r.score).replace('{p}', PASS); persist();
});
bus.on('campus:exit', () => { if (mode !== 'campus') return; campus.leave(); dept(); });
/** Повернути незавершений рейс після перезавантаження, зміни графіки чи переїзду. Місце вже поставив regions.enter(); якщо дороги з того часу змінились, ставимо на нову */
function restore() {
  if (save.map !== MAP) { if (save.trip) { save.trip = moveTrip(world.nearestRoad, save.trip); if (Number.isFinite(save.trip.at?.x)) truck.reset(save.trip.at); } save.map = MAP; }
  const s = save.trip; if (s?.stage === 'free' && s.tour) { tour(nextStop(world, truck.state), true); trip.m = s.m; mode = 'menu'; return; }
  if (s?.stage === 'free') { if (goal(s.to)) { ride(s.to); trip.fines = s.fines; mode = 'menu'; } return; }
  const w = s && ORDERS.find(q => q.id === s.orderId), o = w && placed(w, stands(s.via) ? s.via : w.via); if (!o) return;
  const { at, ...rest } = s; order = o; trip = { ...newTrip(o), ...rest, fixed: (rest.fixed ?? 0) + (rest.damage ?? 0) - truck.state.damage }; trip.ep ??= story.episode(o.id);   // після перезавантаження машина ціла, але рахунок лишається
  const probe = { stage: trip.stage === 'toForge' ? 'toMetal' : trip.stage === 'toCustomer' ? 'forge' : null };
  truck.setCargo(probe.stage ? advance(probe, o) : null); happen(); truck.setCover?.(!!trip.ev?.list.some(e => e.id === 'rain' && e.done)); retarget();
}
/** Події перегону: зі свого зерна, тож однакові після перезавантаження */
let evLive = null, evWant = false, evDoneT = 0, fogOn = false;
function happen() {
  evLive = null; evWant = false;
  if (trip && (trip.stage === 'toForge' || trip.stage === 'toCustomer') && trip.ev?.leg !== trip.stage) {
    const first = save.stats.trips === 0; trip.ev = newHappenings(trip.seed ?? 1, trip.stage, { first, material: order.material, snow: trip.winter });
    // дорожня ситуація перегону; past – щоб та сама не траплялася поспіль
    trip.sit = planSituation(trip.seed ?? 1, trip.stage, { past: save.past, first, hours, snow: !!trip.winter, rain: trip.ev.list.some(e => e.id === 'rain') }); save.past = [...save.past, trip.sit].slice(-20);   // спокійні перегони теж записуємо: інакше єдина готова ситуація трапилася б лише раз
  }
  sky();
}
/** Погода цього перегону; світ після переїзду новий, тож туди її треба передати ще раз */
function sky() { fogOn = false; world.setWeather(trip?.winter ? 'snow' : raining(trip?.ev) ? 'rain' : foggy() ? 'fog' : 'clear'); }
const foggy = () => trip?.sit === 'fog' && (trip.stage === 'toForge' || trip.stage === 'toCustomer');
function retarget() { deptOn = false; back.stop(traffic.sim); $('#act').hidden = true; const id = targetSite(trip, order); if (trip.tour) { world.setMarker(null); truck.setDestination?.(null); route = null; routeT = 0; $('#taskText').textContent = L(order.title); return; } const to = goal(id); world.setMarker(to); truck.setDestination?.(to); route = null; routeT = 0; if (id) $('#taskText').textContent = to && to !== id ? L(gate(to).label) : trip.stage === 'free' ? `${L(place(id).name)} · ${L(NAMES[place(id).city])}` : `${t(trip.stage === 'forge' && trip.plant ? 'loadParts' : strip(trip.stage))} · ${L(site(id)?.city ?? NAMES[place(id).city])}`; }
/** Для профілів возять рулони, а не прутки: інші слова */
const strip = k => (['channel', 'flat'].includes(order?.part) && ['toMetal', 'toForge', 'load'].includes(k) ? `${k}_${order.part === 'flat' ? 'slab' : 'strip'}` : k === 'toForge' && order?.via === OWN_SITE ? 'toForge_own' : k === 'toForge' && place(order?.via)?.op === 'line' ? 'toForge_line' : k === 'toMetal' && order?.from === 'kharkiv_wire' ? 'toMetal_shop' : k);
const actionLabel = () => ({ toMetal: strip('load'), toForge: 'enter', forge: trip.plant ? 'loadParts' : 'enter', toCustomer: 'deliver', free: 'arrive' })[trip.stage];
function act() {
  if (mode !== 'drive' || $('#act').hidden) return; if (evLive) { evWant = true; return; }
  if (trip.tour) { const g = offered(world, maps(), truck.state); return g && void move(g.to); }   // вільна їзда: кнопка є лише на виїзді до іншої карти
  if (trip.stage === 'free') return arrived();
  if (trip.stage === 'toForge') { trip.road = closeLeg(trip.ev, trip.road); trip.ev = null; advance(trip, order); truck.setCargo(null); retarget(); }
  if (trip.stage === 'forge' && !trip.plant) { if (coach >= 0) { coach = -1; save.coached = true; $('#coach').hidden = true; } return story.stop('before', { trip, order }, () => { atLine = false; mode = 'plant'; $('#hud').hidden = true; $('#plantUi').hidden = false; plant.enter({ job: { ...jobOf(order), run: save.results.filter(q => q.id === order.id).length, ...shopJob(save, order.via) }, notes: save.facts, seen: save.notes, hints: opened(save), resume: trip.plantState ?? null, onStep: st => { if (trip) { trip.plantState = st; persist(); } } }); }); }
  if (trip.stage === 'toCustomer') {
    const run = { ...trip.plant, home: ownBonus(save, order.via), own: ownShare(trip), streak: save.clean.trips, damage: billed(trip, truck.state.damage), cargoStress: truck.state.cargoStress, fines: (trip.fines ?? []).reduce((a, f) => a + f.sum, 0), nFines: trip.fines?.length ?? 0, road: closeLeg(trip.ev, trip.road), t: trip.t, par: trip.par };
    const res = settle(order, run), grade = rankOf(run), best = save.best[order.id]; if (!best || grade.score > best.score) save.best[order.id] = { score: grade.score, rank: grade.rank, t: Math.round(trip.t) };
    advance(trip, order); happen(); truck.setCover?.(false); truck.setCargo(null); world.setMarker(null); truck.setDestination?.(null);
    save.clean.trips = run.damage < 0.01 ? save.clean.trips + (run.own >= 0.5 ? 1 : 0) : 0;
    save.money += res.total; save.stats.trips++; if (res.accepted && !save.done.includes(order.id)) save.done.push(order.id);
    save.results.push({ id: order.id, q: Math.round(trip.plant.quality), sum: res.total, at: new Date().toISOString() }); save.results = save.results.slice(-50); marks(); filmT = res.accepted && (trip.ep === 6 || trip.ep === 8) ? 0 : -1; story.stop('handover', { trip, order, accepted: res.accepted }, () => { filmT = -1; result(res, grade); }); persist(); return;
  }
  trip.road = closeLeg(trip.ev, trip.road); trip.ev = null; const cargo = advance(trip, order); truck.setCargo(cargo); truck.setCover?.(false); if (trip.stage === 'toCustomer') night(order.ship ?? shipHour(save.stats.trips)); happen(); marks(); retarget(); persist();   // спершу година виїзду: від неї залежить, чи буде туман
}
/** Поки цех робить партію, минає ніч: екран темніє на дві з половиною секунди, далі – ранок. Їхати в цей час не можна й не треба */
let nightT = 0, filmT = -1; const NIGHT = 2.6;
function night(h) { hours = h; nightT = NIGHT; const box = $('#night'); box.textContent = t(h < 6 ? 'dawnAt' : h > 12 ? 'noonAt' : 'shipAt').replace('{h}', clockOf(h)); const note = document.createElement('small'); note.textContent = t('kept'); box.append(note); box.hidden = false; }
$('#act').addEventListener('click', act);
bus.on('note:seen', ({ id }) => { if (!save.notes.includes(id)) { save.notes.push(id); persist(); } });
bus.on('plant:done', r => { trip.plant = r; trip.plantState = null; });
bus.on('plant:exit', r => { plant.leave(); atLine = false; if (r?.study) { $('#plantUi').hidden = true; return dept(); } mode = 'drive'; $('#plantUi').hidden = true; $('#hud').hidden = false; retarget(); if (trip.plant) story.stop('after', { trip, order }, () => { marks(); persist(); }); });

// ---------- HUD ----------
let actWas = ''; function actText(s, key = 'E') { if (actWas === s + key + getLang()) return; actWas = s + key + getLang(); $('#act').innerHTML = esc(s) + keyHint(key); }
const mini = $('#mini').getContext('2d'); let hudT = 0, placeT = 0, placeLeg = '', spots = [];
let tip = null, cuts = 0, cutT = 0, gas = false;   // чи гарячі гальма; скільки разів підрізали
function hud(dt) {
  const s = truck.state; keysT -= dt; $('#keys').style.opacity = keysT > 0 ? 1 : 0;
  if ((hudT -= dt) > 0) return; hudT = 0.1;
  if (trip.tour) { const to = nextStop(world, s, order.to); if (to !== order.to) { order.to = trip.to = to; route = null; } }
  const kmh = Math.abs(s.speed * 3.6), road = world.nearestRoad(s.x, s.z), id = goal(targetSite(trip, order)), st = id && (site(id) ?? gate(id));
  if (st?.arm && !trip.tour && gone(st, s)) return void move(st.to);   // межа регіону: далі та сама дорога, але інша карта
  $('#spd').textContent = Math.round(kmh); $('#lim').textContent = road?.limitKmh ?? '–';
  const over = road && road.dist < 8 && kmh > road.limitKmh + 5; $('#speedo').classList.toggle('over', !!over);
  if (st && (!route || (routeT -= 0.1) <= 0)) { const r = route && remaining(route.points, s.x, s.z); if (!route || r.off > 40) { route = routeFrom(world, s, id); if (newPart(trip, regions.id, route.length)) trip.par += route.length / PACE; } routeT = 2; }
  const rem = route && remaining(route.points, s.x, s.z); $('#taskDist').textContent = trip.tour ? `${dec((trip.m ?? 0) / 1000)} ${t('km')}` : rem ? (rem.left > 950 ? dec(rem.left / 1000) + ' ' + t('km') : Math.round(rem.left / 10) * 10 + ' ' + t('m')) : '';
  coaching(s, !$('#act').hidden, rem?.left ?? Infinity); signal(rem && rem.off < 25 ? rem.index : -1);
  const had = evLive; evLive = stepHappenings(trip.ev, 0.1, { left: rem ? rem.left : NaN, speed: s.speed }, evWant); if (trip.ev?.started === 'rain') world.setWeather('rain'); if (foggy()) { if (world.fog > 0) fogOn = true; else if (fogOn) { fogOn = false; trip.sit = ''; } }   // розійшовся – після перезавантаження не вертається
  if (had && !evLive && had.done) { evDoneT = 4; evWant = false; if (had.id === 'rain') truck.setCover?.(true); } evDoneT -= 0.1; if (Math.abs(s.speed) > 0.4) evWant = false;
  truck.setLoose?.(evLive?.id === 'loose'); $('#event').hidden = !(evLive && evLive.t < SHOW) && evDoneT <= 0; $('#event').textContent = evLive ? t('ev_' + evLive.id) : t('ev_done');
  if ((placeT -= 0.1) <= 0) { const leg = trip && trip.stage !== 'free' ? `${trip.seed}:${trip.stage}` : '', id = spotNear(spots, save.seen, s.x, s.z, s.heading, road?.dist < 8 && hours > 6 && hours < 19.5 && !(leg && leg === placeLeg)); $('#place').hidden = !id; if (id) { placeLeg = leg; save.seen.push(id); persist(); const [n, f] = PLACES[id]; $('#place').innerHTML = `<b>${esc(L(n))}</b><span>${esc(L(f))}</span><small>${t('album')}: ${seenOf(save.seen)} / ${OPEN.length}</small>`; placeT = 9; } }
  const dock = st?.dock && !trip.tour && inDock(st, truck.box(), s.speed), near = dock?.inside && dock.stopped;
  const chore = !near && evLive && Math.abs(s.speed) < 0.4, away = trip.tour ? offered(world, maps(), s) : null; $('#act').hidden = !near && !chore && !away; if (away) actText(L(away.go)); else if (near) { evLive = null; actText(t(actionLabel())); } else if (chore) trip.ev.fix > 0 ? actText(t('doing'), '') : actText(t('do_' + evLive.id));
  if (traffic.sim.cuts !== cuts) { cuts = traffic.sim.cuts; cutT = 4.5; } cutT -= 0.1;
  const hot = brakeTip(s.brakeTemp, s.pitch, s.cruiseKmh > 0, tip); if (hot && hot !== 'brakeCool' && !led() && (!tip || (hot === 'brakeOver' && tip !== hot))) say('brakeHot', 4); tip = hot;   // коротко й один раз на спуск
  showOffers(watch.step(0.1, { kmh, limit: road?.limitKmh ?? 0, cruise: s.cruiseKmh, cut: cutT > 0, offroad: s.offroad && !dock?.inside && !!road && road.dist > 9, lost: !back.on && !trip.tour && rem?.off > 60, gas, damage: s.damage, auto: led(), turn: !back.on && !evLive && (trip.tour || behind(s, rem)) && !!back.can(world.network, traffic.sim, traffic.player) })); saidT -= 0.1;
  $('#warn').textContent = saidT > 0 ? t(said) : over && !trip.tour && kmh > road.limitKmh + 12 ? t('over') : dock?.inside && !dock.stopped && !led() ? t('dockHint') : cutT > 0 && !led() ? t('cutIn') : rem?.off > 60 && !back.on && !trip.tour ? t('offroute') : view.struggling && quality.id !== 'low' && (slowT += 0.1) < 12 ? (byItself && save.auto?.level === quality.id && (save.auto = { level: lowerLevel(quality.id), was: [], fixed: true }), t(byItself ? 'slowAuto' : 'slow').replace('{q}', t(lowerLevel(quality.id)))) : '';
  story.update(0.1, { trip, order, s, road, situation: foggy() && world.fog > 0.3 ? { id: 'fog' } : null, region: regions.id, leaving: !!st?.arm, left: rem?.left, herd: fauna && { gate: fauna.gate, phase: fauna.herd.phase }, turned: turned && !(turned = false), hole: s.holeHit !== holeHit ? (holeHit = s.holeHit)?.k : undefined, card: !$('#place').hidden || fineT > 0, note: ['#coach', '#place', '#fine', '#event', '#act'].some(q => !$(q).hidden) || !$('#map').hidden || !!$('#warn').textContent || cutT > 0 || !!dock?.inside || evDoneT > 0 });
  const c = mini, k = 0.16; c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 220, 220); c.translate(110, 140); c.rotate(s.heading); c.scale(k, k); c.translate(-s.x, -s.z);
  c.lineJoin = c.lineCap = 'round';
  if (route) { c.beginPath(); for (let i = 0; i < route.points.length; i += 2) c.lineTo(route.points[i], route.points[i + 1]); c.strokeStyle = '#6d7a82'; c.lineWidth = 58; c.stroke(); c.strokeStyle = '#f2c230'; c.lineWidth = 34; c.stroke(); }
  for (const q of world.sites) { c.fillStyle = q.id === id ? '#ff8a3c' : '#dfe5e6'; c.beginPath(); c.arc(q.dock.x, q.dock.z, 38, 0, 7); c.fill(); }
  c.setTransform(1, 0, 0, 1, 110, 140); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(0, -11); c.lineTo(8, 9); c.lineTo(0, 4); c.lineTo(-8, 9); c.fill();
}

// ---------- кадр ----------
let last = performance.now(); const perf = { n: 0, t: 0, fps: 0, worst: 0 };
export function frame(dt) {
  if (!truck) { input.poll(); return; }   // переїзд: світу немає
  if (cinema?.shown) { input.poll(); return; }   // у залі гра стоїть
  if (mode === 'campus') { const inp = input.poll(); if (inp.pressed.has('menu')) { campus.leave(); return dept(); } campus.update(dt, inp); if (mode === 'campus') view.render(campus.scene, campus.camera, dt); return; }
  if (mode === 'plant') { const inp = input.poll(); plant.update(dt, inp); if (mode === 'plant' && inp.pressed.has('menu')) return menu(); view.render(plant.scene, plant.camera, dt); return; }
  if (mode === 'drive' && !$('#map').hidden) { const inp = input.poll(); if (inp.pressed.has('menu') || inp.pressed.has('map')) bigmap(false); return view.render(scene, camera, dt); }   // карта відкрита – гра стоїть
  const driving = mode === 'drive'; let inp = input.poll(); const talk = driving && (story.open || nightT > 0); if (nightT > 0 && (nightT -= dt) <= 0) $('#night').hidden = true; if (talk) { if (inp.pressed.has('action') || inp.pressed.has('menu')) story.skip(); inp = { ...IDLE, pressed: new Set() }; }
  if (driving && !talk) { if (hands.step(inp)) { back.stop(traffic.sim); say('autoOff', 2.5); autoLook(); } if (inp.pressed.has('auto')) toggleAuto(); if (inp.pressed.has('fix')) fix(); if (inp.pressed.has('turn')) turnBack(); }
  if (led() && driving && (route || back.on) && !talk) { const s = truck.state, p = traffic.player, b = truck.box(), pressed = inp.pressed; const on = p.on && !p.cross, see = on ? scan(world.network, traffic.sim, p, back.route ?? route) : back.on && !back.arm ? { stop: null, limitKmh: 50 } : scanOff(world.network, traffic.sim, b, s.heading, world.nearestRoad);
    see.snow = world.snow ?? 0; if (back.on) { inp = { ...turning(b, s, see), pressed }; way?.reset(p); } else {
    const chore = !!evLive, aside = pullOver(dt, on && chore, s.speed, !see.stop && see.limitKmh > 60 && !traffic.sim.sideBusy(p.s, p.dir)); way(dt, see, p, aside, s.speed, chore); if (aside.stop !== null) see.stop = Math.min(see.stop ?? Infinity, aside.stop); if (chore && Math.abs(s.speed) < 0.3 && !$('#act').hidden && !evWant) act();
    inp = pilot({ x: b.x, z: b.z, heading: s.heading, speed: s.speed }, route, see); if (way.on) inp = way.drive(inp, s.speed); inp.pressed = pressed; if (demo && inp.done && !$('#act').hidden) act(); } }
  else way?.reset(traffic.player);
  if (driving) {
    if (inp.pressed.has('menu')) return menu();
    if (inp.pressed.has('action')) act(); if (inp.pressed.has('camera')) truck.nextCamera(); if (inp.pressed.has('map')) bigmap();
    if (inp.pressed.has('recover')) { const s = truck.state, p = backOnRoad(route?.points, s, world.nearestRoad(s.x, s.z), jam); if (p) truck.reset(p); }
    cleanRoad(dt); if (!talk) trip.t += dt; save.stats.km += Math.abs(truck.state.speed) * dt / 1000;
  }
  if (mode === 'menu' && inp.pressed.has('menu')) $('#screen [data-do=resume]')?.click();
  if (mode === 'menu' && inp.pressed.has('map') && $('#screen').querySelector('.menu')) menu('map');
  if (mode !== 'drive' && mode !== 'plant') menuT += dt;
  gas = driving && inp.throttle > 0.5; if (driving) byCar(inp);
  truck.update(dt, driving && mode === 'drive' ? inp : IDLE);
  if (!((trip?.winter || order?.dusk) && hours >= DUSK && hours < 20)) hours = (hours + dt / hourLength(hours)) % 24; world.setTime(hours); world.hours = hours;
  const s = truck.state, inCab = driving && truck.cameraMode === 'cabin'; $('#mini').hidden = $('#speedo').hidden = inCab; $('#hud').classList.toggle('nose', driving && truck.cameraMode === 'hood'); V.set(s.x, s.y ?? 0, s.z); const film = filmT >= 0 && story.open && !!world.filmPier?.(camera, filmT += dt, V); $('#hud').classList.toggle('film', film); world.update(dt, V, truck.box(), truck.trailerBox()); if (armed !== route) { armed = route; traffic.player.to = exitArm(world.network, route); traffic.player.via = enterArm(world.network, route); }   // куди повертає автопоїзд: машини поступаються на його справжньому шляху
  traffic.update(dt, truck, { honk: !!inp.pressed?.has('horn'), driving }); truck.struck(traffic.sim.knocks); fauna?.update(dt, { x: s.x, z: s.z, speed: s.speed, hours, player: traffic.player, cars: traffic.sim.cars }); if (driving && gustN !== traffic.gust.n) { gustN = traffic.gust.n; if (!CALM) truck.push(traffic.gust.side, traffic.gust.k); }
  if (fineT > 0 && (fineT -= dt) <= 0) $('#fine').hidden = true;
  if (film) { /* розмова на пірсі: кадр уже поставив world.filmPier */ } else if (driving) { truck.updateCamera(camera, dt); if (!talk) hud(dt); }
  else { const a = s.heading + Math.PI + 0.75 + Math.sin(menuT * 0.06) * 0.35, sh = innerWidth > 900 ? 3.6 : 0; camera.position.set(s.x + Math.sin(a) * 12, (s.y ?? 0) + 2.1, s.z + Math.cos(a) * 12); camera.lookAt(s.x - Math.cos(a) * sh, (s.y ?? 0) + 1.7, s.z + Math.sin(a) * sh); }
  view.render(scene, camera, dt);
}
/** Порив від зустрічної фури хитає кабіну (truck.push). Хто просив менше руху, тому без цього */
const CALM = matchMedia('(prefers-reduced-motion: reduce)').matches; let gustN = 0;
function loop(now) {
  requestAnimationFrame(loop); const raw = (now - last) / 1000; last = now; if (raw <= 0) return;
  perf.n++; perf.t += raw; perf.worst = Math.max(perf.worst, raw); if (perf.t >= 1) { perf.fps = Math.round(perf.n / perf.t); perf.n = perf.t = 0; }
  if (!document.hidden && raw < 0.5 && !cinema?.shown) view.adapt(raw);
  frame(Math.min(0.05, raw));
}
/** Штраф або зауваження: вішається на трафік кожного нового світу */
function fine(k) { if (!trip || trip.tour) return; const mild = !trip.warned; trip.warned = true; if (!mild) (trip.fines ??= []).push({ k, sum: FINES[k] }); $('#fine').innerHTML = `<b>${mild ? t('remark') : `${t('fine')} ${money(FINES[k])}`}</b><span>${t('fine_' + k)}</span>`; $('#fine').hidden = false; fineT = 6; }
/** Переїзд до іншого регіону (core/region.js): рейс, вантаж, година й стан машини ті самі. from – виїзд або регіон, з якого їдемо */
async function move(id, from = regions.id, title = '') {
  if (regions.busy || id === regions.id) return; const was = mode, auto = hands.on, out = world.exits.find(e => e.to === id), into = REGIONS[id]?.exits?.find(e => e.to === regions.id); persist(); mode = 'move';
  screen(crossingSheet({ title: title || (out ? L(out.label) : t('loading')), from: title ? null : out?.near, to: title ? from : into?.near, map: { built: allSites(), courses: [...passed(save), ...growOf(save).have], goal: trip && targetSite(trip, order) } }, L)); $('#screen').scrollTop = 0; $('#hud').hidden = true;
  try { await regions.enter(id, { from }); } catch (e) { console.error(e); return screen(`<div class="sheet"><h1>${t('title')}</h1><p class="note">${t('moduleErr')}\n${esc(e.message)}</p></div>`); }
  if (auto && !hands.on) { hands.start(); autoLook(); }   // вільну поїздку повертає ride(), а вона вимикає автопілот
  persist(); if (was === 'drive') { mode = 'drive'; screen(''); } else menu();
}
async function boot() {
  screen(`<div class="sheet"><h1>${t('title')}</h1><p class="sub">${t('loading')}</p><p class="note">${esc(L(TIPS[save.stats.trips ? (Date.now() / 1000 | 0) % TIPS.length : 0]))}</p></div>`); $('#spdU').textContent = t('speed'); $('#keys').textContent = t('keysShort'); tools(); loud();
  await new Promise(r => setTimeout(r, 30));
  try {
    try { if (!params.has('mute')) audioCtx = wire(new AudioContext()); } catch { /* без звуку */ }
    const [w, tr, pl] = await Promise.all([load('world'), load('truck'), load('plant').catch(e => { if (!params.has('debug')) throw e; console.warn(e.message); return { createPlant: () => ({ scene: new THREE.Scene(), camera, enter() {}, leave() {}, update() {} }) }; })]);
    plant = pl.createPlant({ renderer: view.renderer, quality, uiRoot: $('#plantUi'), audioCtx, bus });
    cinema = createCinema({ save, persist, onOpen: () => audioCtx?.suspend?.(), onLeave: () => { audioCtx?.resume?.(); if (mode !== 'drive') { picked = 'kharkiv_cinema'; menu('map'); } } });   // з карти в дорозі – назад на дорогу
    story = createStory({ save, hud: $('#hud'), audio: () => audioCtx, hill: () => world.hill ?? null, sky: () => world, hold: demo ? 4 : 0 });
    const settle = async set => {   // новий світ: усе, що на нього дивиться
      ({ world, traffic, way, truck } = set); fauna = createFauna({ scene, world, quality, soon: params.has('herd') ? 5 : null }); traffic.sim.herd = fauna.gate; cuts = 0; lit = null; gustN = traffic.gust.n;
      traffic.on(fine); truck.on('impact', e => { if (e.kind === 'car') traffic.crash(); });
      truck.setUpgrades?.(save.upgrades); truck.setLang?.(getLang()); autoLook(); restore(); marks(); world.setTime(hours);
      const s = truck.state; V.set(s.x, s.y ?? 0, s.z); world.update(0.016, V, truck.box()); traffic.update(0.016, truck, { driving: false }); truck.updateCamera(camera, 0.016); await view.prepare(scene, camera);
      spots = placeSpots(world.places ?? [], world.network);
    };
    regions = createRegions({
      scene, ready: settle, leave: () => { back.stop(traffic?.sim); fauna?.dispose(); fauna = null; world = traffic = way = truck = null; route = null; spots = []; },
      make: { world: region => openGates(w.createWorld({ scene, renderer: view.renderer, quality, region })), traffic: world => createTraffic({ scene, world, quality, audioCtx }), way: (world, traffic) => createClearway(world.network, traffic.sim), truck: world => tr.createTruck({ scene, world, quality, audioCtx }) }
    });
    if (params.has('debug')) for (const f of Object.values(import.meta.glob('../dev/region/trial.js'))) await f();   // пробна карта: лише там, де лежить чернетка
    const place0 = savedPlace(save, Object.keys(maps())); await regions.enter(place0.region, { at: place0.at });
    if (params.has('debug')) window.__haul = { scene, get world() { return world; }, get traffic() { return traffic; }, get truck() { return truck; }, regions, move, plant, view, perf, save, bus, start, act, ORDERS, frame, get campus() { return campus; }, get mode() { return mode; }, get trip() { return trip; }, setHours: h => { hours = h; } };
    const old = save.auto?.ms > 0 && !save.auto.v;                             // перший спосіб заміру завищував час: такі комп'ютери міряємо ще раз
    if (byItself && (old || !save.auto?.fixed)) {
      const was = old ? [] : save.auto?.was ?? [], ms = frameCost(() => view.render(scene, camera, 0.016), view.renderer.getContext()), to = nextLevel(quality.id, ms, was);
      save.auto = { level: to ?? quality.id, was: [...was, quality.id], fixed: !to, ms: Math.round(ms * 10) / 10, v: 2 }; persist(); if (to) return location.reload();   // один раз на цьому комп'ютері
    }
    if (save.stats.trips === 0 && !trip) intro(); else menu(); last = performance.now(); requestAnimationFrame(loop);
  } catch (e) { console.error(e); screen(`<div class="sheet"><h1>${t('title')}</h1><p class="note">${t('moduleErr')}\n${esc(e.message)}</p></div>`); }
}
addEventListener('pagehide', persist);
document.addEventListener('visibilitychange', () => { if (document.hidden) persist(); });   // сховану вкладку браузер може вивантажити без жодної події
// Браузер може забрати відеокарту (сон, драйвер): рейс уже збережено, після повернення перезавантажуємось
$('#gl').addEventListener('webglcontextlost', e => { e.preventDefault(); if (truck) persist(); });
$('#gl').addEventListener('webglcontextrestored', () => location.reload());
boot();
