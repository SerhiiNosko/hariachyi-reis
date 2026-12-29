// Дільниця мехатроніки: датчики → умова ходу → регулятор нагріву → рух повзуна → пуск. Рух і камера – shell.js, комірка – cell.js, висновки – logic.js.
import * as THREE from 'three';
import { createMaterials } from '../../build.js';
import { createShed, shedEnvironment } from '../shed.js';
import { createWorker } from '../../worker.js';
import { createAudio } from '../../audio.js';
import { createUi, btn, el, num, esc } from '../../ui.js';
import { prepare } from '../../warm.js';
import { createShell, NONE } from '../../shell.js';
import { timeline, ease } from '../../stations/base.js';
import { UI } from '../../texts.js';
import { L, fill, getLang } from '../../i18n.js';
import { createFlow, packState, fits, summary } from '../../logic.js';
import { lineChart, HOT } from '../../charts.js';
import { createNotes } from '../../notes.js';
import { MATERIALS } from '../../../ported/sim/materials.js';
import { cavity } from '../../diefill.js';
import { DIE_PARTS } from '../../../sim/dieforging.js';
import { createCell, AT, STEP } from './cell.js';
import { drawSignals } from './signals.js';
import { NAMES, P, H, M, G, R as DOC, ASK, SPOT, SENSOR, READ, CARD, COL } from './texts.js';
import { TERMS, SENSORS, PLACES, CARDS, GAIN, LAW, FIXES, CYCLE, BEAT, placeSensor, fullRule, checkRule, normalizeJob, loopVerdict, secondOrder, pressRun, travel, touchOf, strokeAt, stockOf, faultOf, signals, repair, trueT, repairs, rejected } from './logic.js';

const HALL = { hw: 7.5, z0: -9, z1: 9 }, LANE = [-1.4, 1.4], V = (...a) => new THREE.Vector3(...a), ORDER = ['die', 'robot', 'temp', 'slide'];
/** Маленькі значки датчиків: форма – як у моделей на лінії */
const ICON = { ir: '<rect x="3" y="9" width="15" height="8" rx="2"/><path d="M21 9l5-3M21 13h6M21 17l5 3"/>', ind: '<rect x="3" y="9" width="17" height="8" rx="1"/><path d="M7 9v8M10 9v8M13 9v8"/><path d="M24 6v14"/>', pyro: '<rect x="3" y="8" width="14" height="10" rx="2"/><path d="M17 11h3v4h-3M22 13h5" stroke-dasharray="2 2"/>', enc: '<circle cx="15" cy="13" r="9"/><circle cx="15" cy="13" r="2.5"/><path d="M15 4v4M15 18v4M6 13h4M20 13h4"/>', tc: '<path d="M3 7h9l12 6-12 6H3"/><circle cx="25" cy="13" r="2"/>' };
const icon = id => `<svg viewBox="0 0 30 26" width="30" height="26" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">${ICON[id]}</svg>`;

export function createLineShop({ renderer, quality, uiRoot, audioCtx = null, bus }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.05, 80), kit = createMaterials(quality), env = shedEnvironment(renderer); scene.environment = env.texture; scene.environmentIntensity = 0.7;
  const shed = createShed(scene, kit, quality, { ...HALL, eave: 7.2, accent: 0x3f5a9a, lane: LANE, laneZ: 0.4 }), worker = createWorker(scene, kit, quality), audio = createAudio(audioCtx, { room: 0.12 });
  const part = DIE_PARTS.gear, cell = createCell(scene, kit, quality, part), R = cell.robot;
  let job = null, flow = null, sel = null, sent = false, onStep = null, tl = null, U = null, res = null, trials = 0, finished = null, study = false, lessons = 0, live = false;
  const free = () => ({ placed: {}, rule: { cards: [null, null, null], ops: [null, null] }, p: GAIN.p.start, i: GAIN.i.start, touch: null, dwell: null, fixed: false });

  // ---------- пози комірки ----------
  const floorY = AT.die[1] + cavity(part, 0, cell.flash)[1] / 1000 + cell.bh / 2 + 0.002, DIE = V(AT.die[0], floorY, AT.die[2]), dieP = R.to(DIE.x, DIE.y + 0.012, DIE.z), OUT = { az: AT.home, r: 1.42, y: 1.34 };
  /** Шлях робота «поза штампом → у штампі»: спершу поворот зі складеною рукою, потім висування. Прапорець відходить від датчика вже на повороті */
  const reach = u => { const t = ease(Math.min(1, u * 2)), e = ease(Math.max(0, u * 2 - 1)); return { az: OUT.az + (dieP.az - OUT.az) * t, r: OUT.r + (dieP.r - OUT.r) * e, y: OUT.y + (dieP.y - OUT.y) * e }; };
  let inNow = 0, inWant = 0;
  /** Показати стан лінії: деталь у штампі, робот вийшов, завіса вільна, деталь на стрічці */
  function pose(s, snap) { inWant = s.out ? 0 : 1; if (snap) inNow = inWant; cell.billet(null); cell.inDie(s.part ? 1120 : null); cell.curtain(s.free); cell.parts(s.belt ? 1 : 0, 0.5); }
  const rest = () => { live = false; cell.fault(null); cell.belt(0); cell.forged(null); cell.work.work.visible = false; cell.setGap(0.3); cell.coil(0, sel ? loopVerdict(job, sel.p, sel.i).T : TERMS.set); pose({ part: false, out: true, free: true, belt: false }, true); cell.allow(false); cell.parts(4, 0.1); };

  // ---------- такт лінії: робот, прес, поковка й стрічка – функція одного часу ----------
  const lawOf = () => ({ touch: sel.touch, dwell: sel.dwell }), up = p => ({ az: p.az, r: 1.42, y: 1.36 }), cav = cavity(part, 0, cell.flash)[1] / 1000, GRIP = 0.065;
  const PK = R.to(AT.pocket[0], AT.pocket[1] + cell.bh / 2, AT.pocket[2]); PK.az += 2 * Math.PI; const DG = { ...dieP, r: dieP.r - GRIP, y: AT.die[1] + 0.004 }, bl = R.to(AT.belt.x0 + 0.2, 0, AT.belt.z), BL = { ...bl, r: bl.r - GRIP, y: AT.belt.y + 0.012 - cav };
  const KEYS = [[0, PK], [0.35, up(PK)], [1, up(dieP)], [1.7, { ...dieP, y: dieP.y + 0.05 }], [BEAT.put, dieP], [2.5, up(dieP)], [BEAT.clear, OUT], [BEAT.back, OUT], [6.3, up(dieP)], [6.75, DG], [BEAT.take, DG], [7.25, up(dieP)], [7.65, up(BL)], [BEAT.drop, BL], [8.4, up(BL)], [9.5, up(PK)], [CYCLE, PK]];
  const arm = c => { let k = 1; while (k < KEYS.length - 1 && KEYS[k][0] < c) k++; const [t0, a] = KEYS[k - 1], [t1, b] = KEYS[k], u = ease(Math.min(1, Math.max(0, (c - t0) / (t1 - t0)))); return { az: a.az + (b.az - a.az) * u, r: a.r + (b.r - a.r) * u, y: a.y + (b.y - a.y) * u, grip: c < BEAT.put || (c > BEAT.take - 0.08 && c < BEAT.drop) ? 0 : 1 }; };
  let formed = false; const start = V(AT.coil.x1, AT.coil.y, AT.coil.z), pocket = V(AT.pocket[0], AT.pocket[1] + cell.bh / 2, AT.pocket[2]), q1 = V(0, 0, 0);
  /** Показати лінію в мить c такту. o: { T – справжня температура заготовки, res – розрахунок ходу, n – скільки поковок уже зроблено } */
  function beat(c, { T, res, n = 0 }) {
    live = true; const law = lawOf(), S = travel(job), lag = res.contact, arr = res.curve, sEnd = arr.at(-1).s, full = res.stalled ? Math.max(sEnd / 0.9, sEnd + 2) : sEnd, V0 = (stockOf(job) - (res.burnOffKg ?? 0)) / (MATERIALS[job.material].rho * 1e-9), g0 = part.D * 0.62 * 0.997 - (cavity(part, 0, cell.flash)[0] - cavity(part, 0, cell.flash)[1]);
    const h = c < BEAT.hit - 0.6 ? 300 : Math.min(300, strokeAt(job, law, c - BEAT.hit)), done = Math.min(1, Math.max(0, 1 - h / S)), gapOf = u => g0 * (1 - sEnd * u / full); R.set(arm(c)); const tip = cell.tip();
    cell.setGap((h > S ? g0 + (h - S) * (300 - g0) / (300 - S) : gapOf(done)) / 1000);
    const next = c > 8.3 ? ease(Math.min(1, (c - 8.3) / 0.6)) : 0; cell.coil(next, T); if (c < BEAT.put) cell.billet(tip, T); else if (next) cell.billet(q1.lerpVectors(start, pocket, next), T, 1 - next); else cell.billet(null);
    const hit = c >= BEAT.hit; cell.inDie(c >= BEAT.put && !hit ? T - 12 : null); cell.work.work.visible = hit && c < BEAT.take; let k = 0;
    if (!hit) formed = false; else if (!formed) { const s1 = sEnd * done; while (k < arr.length - 1 && arr[k].s < s1) k++; const end = c - BEAT.hit > lag; cell.work.setMetal(gapOf(end ? 1 : done), end ? res.fill : arr[k].fill, V0); if (end) formed = true; }
    if (hit && c < BEAT.take) { cell.work.setT(formed ? res.Tend + (res.Tdie - res.Tend) * Math.min(1, Math.max(0, (c - BEAT.hit - lag) / Math.max(0.05, law.dwell))) : arr[k].T); cell.glow(1.9); }
    cell.forged(c >= BEAT.take && c < BEAT.drop ? q1.set(tip.x + GRIP * Math.sin(R.state.az), tip.y - 0.004 + cav, tip.z + GRIP * Math.cos(R.state.az)) : null, res.Tdie);
    const fresh = c >= BEAT.drop; cell.parts(Math.min(9, n + (fresh ? 1 : 0)), (fresh ? c - BEAT.drop : c + CYCLE - BEAT.drop) * STEP / CYCLE); return { ...arr[formed ? arr.length - 1 : k], on: hit };
  }
  const screen = (a, b = '', ok = null) => cell.screen((x, w, h) => { x.textAlign = 'center'; x.fillStyle = ok == null ? '#dfe8e6' : ok ? '#63d398' : '#ff8a72'; x.font = '700 58px "Helvetica Neue",Arial'; x.fillText(a, w / 2, h / 2 + (b ? -6 : 18), w - 40); x.fillStyle = '#9fb3ad'; x.font = '400 34px "Helvetica Neue",Arial'; x.fillText(b, w / 2, h / 2 + 56, w - 40); });

  // ---------- станції ----------
  const none = new THREE.Group(), cam = (p, l, fov, k) => ({ pos: V(...p), at: V(...l), fov, k });
  const station = (op, x, z, click, c, extra) => ({ op, group: none, stand: { x, z, heading: 0 }, collider: null, click, cam: c, castAll: true, ownFocus: true, update() {}, dispose() {}, close() { U = null; }, ...extra });
  const anim = (steps, done) => { tl = timeline(steps, () => { tl = null; done?.(); }); }, speak = (text, kind = 'good') => { U.say.className = 'pl-warn ' + kind; U.say.textContent = text; };
  const open = op => { const { body, foot } = ui.panel(op), say = el('p', 'pl-warn', ''); say.setAttribute('role', 'status'); U = { body, foot, say }; return U; };
  const VIEW = { all: cam([1.5, 2.8, 2.6], [-0.95, 1.2, -2.7], 49, 2.6), die: cam([1.35, 1.78, -2.1], [0.42, 1.08, -4.0], 34, 2.6), robot: cam([0.5, 1.25, 0.0], [-0.55, 0.72, -1.55], 38, 2.6), temp: cam([-1.75, 1.75, -0.15], [-2.85, 1.1, -1.6], 36, 2.6), slide: cam([4.4, 5.5, -2.7], [2.55, 5.0, -4.9], 34, 2.2), rule: cam([1.75, 3.0, 4.0], [0.6, 1.15, -2.6], 45, 3), loop: cam([-1.7, 1.95, 0.75], [-3.35, 1.0, -1.75], 42, 3), press: cam([1.95, 1.95, -0.9], [0.3, 1.25, -4.1], 38, 2.8), close: cam([0.7, 1.42, -3.42], [0.35, 1.03, -4.15], 34, 3.4), line: cam([1.55, 3.1, 3.7], [-0.15, 1.05, -2.7], 50, 3) };
  const CELL = { x: -0.6, z: -2.2, hx: 1.2, hz: 1.2, h: 2.4 }, DESK = { x: AT.desk[0], z: AT.desk[1], hx: 0.36, hz: 0.3, h: 1.5 }, COIL = { x: -4.4, z: -1.0, hx: 1.6, hz: 1.7, h: 1.5 };

  const S = [
    station('sense', -0.6, 1.75, CELL, VIEW.all, {
      open() {
        const h = open('sense'), self = this; rest(); let at = ORDER.find(p => sel.placed[p] !== PLACES[p].right) ?? null;
        const list = el('dl', 'pl-kv'), ask = el('h3', 'pl-ask'), grid = el('div', 'pl-picks'), out = el('p', 'pl-read'); h.body.append(list, ask, grid, out); h.foot.append(h.say);
        const rows = () => { list.innerHTML = ORDER.map(p => `<dt${p === at ? ' class="now"' : ''}>${esc(L(SPOT[p]))}</dt><dd>${sel.placed[p] ? esc(L(SENSOR[sel.placed[p]])) : '–'}</dd>`).join(''); };
        const tried = new Set();
        function place() {
          tried.clear(); rows(); out.textContent = ''; h.say.textContent = ''; self.cam = at ? VIEW[at] : VIEW.all; h.foot.replaceChildren(h.say); ask.hidden = grid.hidden = !at;
          if (!at) { speak(L(P.placed)); const b = btn(L(P.next), () => finish('sense', { ...sel.placed }), 'main'); h.foot.append(b); b.focus({ preventScroll: true }); return; }
          ask.textContent = L(ASK[at]); pose({ part: at === 'die', out: true, free: true, belt: false }, true); if (at === 'temp') cell.billet(V(...AT.pocket).add(V(0, cell.bh / 2, 0)), 1150);
          const used = Object.values(sel.placed); grid.replaceChildren(...SENSORS.map(id => { const b = el('button', '', `${icon(id)}<span>${esc(L(SENSOR[id]))}</span>`); b.type = 'button'; b.disabled = used.includes(id); b.addEventListener('click', () => pick(id, b)); return b; })); grid.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
        }
        function pick(id, b) {
          const r = placeSensor(at, id); audio.click(); [...grid.children].forEach(c => c.classList.toggle('on', c === b)); out.innerHTML = `${esc(L(P.show))}: <b>${esc(L(READ[at][id]))}</b>`; speak(L(r.text), r.ok ? 'good' : ''); if (!r.ok) { tried.add(id); b.disabled = true; b.classList.add('no'); return; }
          sel.placed[at] = id; const o = cell.sensors[at], y = o.position.y; o.visible = true; [...grid.children].forEach(c => { c.disabled = true; }); rows(); anim([[0.45, u => { o.position.y = y + 0.25 * (1 - ease(u)); if (u >= 1) audio.press(); }]]); if (at === 'robot') { notes.plan('sense', ['sense.silence']); notes.at('sense.silence', 0.6); } if (at === 'temp') { notes.plan('sense', ['sense.number']); notes.at('sense.number', 0.6); }
          const n = ORDER.find(p => sel.placed[p] !== PLACES[p].right) ?? null, go = btn(L(n ? P.nextPlace : P.next), () => { if (tl) return; if (!n) return finish('sense', { ...sel.placed }); at = n; place(); }, 'main'); h.foot.append(go); go.focus({ preventScroll: true });
        }
        place();
      },
      close() { this.cam = VIEW.all; U = null; rest(); }
    }),
    station('rule', AT.desk[0], 1.55, DESK, VIEW.rule, {
      open() {
        const h = open('rule'), q = sel.rule; rest(); cell.parts(0); const slots = el('div', 'pl-slots'), cards = el('div', 'pl-cards'), tab = el('table', 'pl-truth'), hint = el('p', 'pl-hint', esc(L(P.ruleAsk))), self = this;
        h.body.append(hint, slots, cards, tab); const go = btn(L(P.check), () => run(), 'main'); h.foot.append(h.say, go);
        const changed = () => { tab.replaceChildren(); hint.hidden = false; h.say.textContent = ''; self.done = false; go.textContent = L(P.check); cell.allow(false); draw(); };
        function draw(lock) {
          slots.replaceChildren(); q.cards.forEach((c, i) => {
            if (i) { const w = el('div', 'pl-op'); for (const o of ['and', 'or']) { const b = el('button', '', esc(L(P[o]))); b.type = 'button'; b.disabled = lock; b.setAttribute('aria-pressed', q.ops[i - 1] === o); b.addEventListener('click', () => { q.ops[i - 1] = o; audio.click(); changed(); }); w.append(b); } slots.append(w); }
            const s = el('button', c ? 'slot full' : 'slot', c ? `${esc(L(CARD[c]))}<i aria-hidden="true">×</i>` : esc(L(P.slot))); s.type = 'button'; s.disabled = lock || !c; s.addEventListener('click', () => { q.cards[i] = null; audio.click(); changed(); }); slots.append(s);
          });
          cards.hidden = !q.cards.includes(null); cards.replaceChildren(...CARDS.map(c => { const b = el('button', '', esc(L(CARD[c]))); b.type = 'button'; b.disabled = lock || q.cards.includes(c) || !q.cards.includes(null); b.addEventListener('click', () => { q.cards[q.cards.indexOf(null)] = c; audio.click(); changed(); }); return b; })); go.disabled = lock || !fullRule(q);
        }
        function run() {
          if (self.done) return finish('rule', { cards: [...q.cards], ops: [...q.ops] });
          const r = checkRule(q), cols = q.cards.includes('belt') ? ['part', 'out', 'free', 'belt'] : ['part', 'out', 'free'], T = r.rows.length > 8 ? 0.42 : 0.62; draw(true); speak(L(P.checking), 'tip'); hint.hidden = true; tab.classList.toggle('long', r.rows.length > 8); notes.plan('rule'); notes.at('rule.scan', 1.5);
          tab.innerHTML = `<tr>${cols.map(c => `<th>${esc(L(COL[c]))}</th>`).join('')}<th>${esc(L(P.go))}</th></tr>` + r.rows.map(s => `<tr>${cols.map(c => `<td>${s[c] ? 1 : 0}</td>`).join('')}<td></td></tr>`).join(''); const tr = [...tab.querySelectorAll('tr')].slice(1);
          anim(r.rows.map((s, i) => { let first = true; return [T, u => { if (first) { first = false; tr[i - 1]?.classList.remove('now'); tr[i].classList.add('now'); pose(s); cell.allow(false); if (!s.free) notes.at('rule.safety', 0.3); } if (u > 0.55 && !tr[i].lastChild.textContent) { tr[i].lastChild.textContent = s.got ? '1' : '0'; if (s.got) tr[i].classList.add('go'); cell.allow(s.got); screen(L(s.got ? P.allowed : P.wait), '', s.got); if (s.got) audio.click(); } }]; }), () => {
            tr.at(-1).classList.remove('now'); if (r.verdict === 'ok') { speak(L(P.ok)); self.done = true; draw(true); go.disabled = false; go.textContent = L(P.next); pose({ part: true, out: true, free: true }); cell.allow(true); screen(L(P.allowed), '', true); go.focus({ preventScroll: true }); return; }
            const i = r.rows.indexOf(r.row); tr[i].classList.add('bad'); pose(r.row); cell.allow(r.row.got); screen(L(r.row.got ? P.allowed : P.wait), '', r.row.got); speak(L(r.verdict === 'stuck' ? P.stuck : P.unsafe[r.miss[0]]), ''); draw(false);
          });
        }
        draw(); cards.querySelector('button')?.focus({ preventScroll: true });
      },
      close() { U = null; rest(); screen('40 МН'); }
    }),
    station('loop', AT.panel[0], 1.55, COIL, VIEW.loop, {
      open() {
        const h = open('loop'), lim = MATERIALS[job.material].forge.Tmax; rest(); let v = null, ran = false; const deg = t => `${Math.round(t)} °C`;
        const fig = ui.figure(H.chart), sp = ui.slider({ label: H.p, ...GAIN.p, value: sel.p, unit: H.none, onInput: x => { sel.p = x; show(); } }), si = ui.slider({ label: H.i, ...GAIN.i, value: sel.i, unit: H.per, digits: 2, onInput: x => { sel.i = +x.toFixed(2); show(); } }), kv = ui.kv([[H.end, ''], [H.error, ''], [H.peak, ''], [H.time, '']]), dd = kv.querySelectorAll('dd');
        const plot = upto => lineChart(fig.canvas, { h: innerHeight < 760 ? 150 : 196, x: [0, 120], y: [880, 1280], bands: [{ lo: TERMS.set - TERMS.band, hi: TERMS.set + TERMS.band, label: H.need }], refs: [{ y: lim, label: `${lim} °C – ${L(H.lim)}` }], series: [{ color: HOT, data: v.curve }], upto, tipX: x => `${Math.round(x)} ${L(UI.sec)}`, yFmt: y => deg(y), xFmt: x => `${x}` });
        const show = () => { v = loopVerdict(job, sel.p, sel.i); ran = false; h.say.textContent = ''; h.foot.replaceChildren(h.say, go); plot(); cell.coil(0, v.T); cell.billet(pocket, v.T); const over = Math.max(0, (v.peak - v.end) / (v.end - TERMS.hold)); dd[0].textContent = deg(v.end); dd[1].textContent = deg(Math.max(0, Math.round(v.error))); dd[2].textContent = over > 0.005 ? `${deg(v.peak)} (+${num(over * 100)} %)` : deg(v.peak); dd[3].textContent = v.settle < 119 ? `${num(v.settle)} ${L(UI.sec)}` : L(H.never); };
        const go = btn(L(H.go), () => {
          if (ran && v.ok) return finish('loop', { p: sel.p, i: sel.i }); sp.disable(true); si.disable(true); go.disabled = true; speak(L(H.run), 'tip'); audio.roar(); notes.plan('loop', [sel.i === 0 ? 'loop.error' : 'loop.memory']);
          anim([[6, u => { const t = u * 120, k = Math.min(v.curve.length - 1, Math.floor(t * 2)), T = v.curve[k].y; plot(t); cell.coil((u * 6) % 1, T); cell.billet(pocket, T); screen(deg(T), `${Math.round(t)} ${L(UI.sec)}`); if (sel.i === 0 && t > 70) notes.at('loop.error'); if (T > TERMS.set + 25) notes.at('loop.memory', 0.2); }]], () => {
            sp.disable(false); si.disable(false); go.disabled = false; ran = true; speak(L(fill(H[v.key], { e: Math.round(v.error), peak: Math.round(v.peak), lim, t: num(v.settle), n: TERMS.settle })), v.ok ? 'good' : ''); if (v.ok) go.textContent = L(P.next); else { const row = el('div', 'pl-row'); row.append(btn(L(H.keep), () => finish('loop', { p: sel.p, i: sel.i }), 'quiet'), go); h.foot.append(row); } go.focus({ preventScroll: true });
          });
        }, 'main');
        h.body.append(el('p', 'pl-hint', esc(L(fill(H.task, { set: TERMS.set, band: TERMS.band, t: TERMS.settle, lim })))), fig, sp, si, kv); h.foot.append(h.say, go); const old = show; sp.addEventListener('input', () => { go.textContent = L(H.go); }); si.addEventListener('input', () => { go.textContent = L(H.go); }); old();
      },
      close() { U = null; rest(); screen('40 МН'); }
    }),
    station('stroke', AT.desk[0], 1.55, { x: AT.press[0], z: AT.press[1], hx: 1.6, hz: 1.4, h: 5 }, VIEW.press, {
      open() {
        const h = open('stroke'), self = this; rest(); this.cam = VIEW.press; const crank = { touch: 'crank', dwell: 0 }, fmt = v => num(v, v % 1 ? 1 : 0);
        const fig = ui.figure(M.chart, [{ color: HOT, name: M.yours }, { color: '#8fa39d', name: M.crank }]), kv = ui.kv([[M.force, '–'], [M.fill, '–'], [M.contact, '–'], [M.temp, '–']]), dd = kv.querySelectorAll('dd');
        const curve = (law, x1) => { const o = []; for (let t = -0.12; t <= x1; t += 0.01) o.push({ x: t, y: strokeAt(job, law, t) }); return o; };
        const plot = upto => { const ok = sel.touch != null && sel.dwell != null, law = lawOf(), x1 = ok ? Math.max(0.7, travel(job) / touchOf(job, law.touch) + law.dwell + 0.25) : 0.7, d = ok ? curve(law, x1) : []; lineChart(fig.canvas, { h: innerHeight < 760 ? 140 : 178, x: [-0.12, x1], y: [0, 160], xTicks: x1 > 1 ? [0, 0.5, 1, 1.5] : [0, 0.2, 0.4, 0.6], series: [{ color: '#8fa39d', data: curve(crank, x1).filter(p => p.y <= 160), name: M.crank }, { color: HOT, data: d.filter(p => p.y <= 160 && (upto == null || p.x <= upto)), name: M.yours }], tipX: x => `${num(x, 2)} ${L(UI.sec)}`, yFmt: y => `${Math.round(y)} ${L(UI.mm)}`, xFmt: x => `${num(x, x ? 1 : 0)}` }); };
        const pick = () => { plot(); go.disabled = sel.touch == null || sel.dwell == null; dd.forEach(d => { d.textContent = '–'; }); };
        const v = LAW.touch.map(t => ({ id: t, name: { uk: num(touchOf(job, t) / 1000, 2), en: num(touchOf(job, t) / 1000, 2), de: num(touchOf(job, t) / 1000, 2) } })), w = LAW.dwell.map(t => ({ id: t, name: { uk: fmt(t), en: fmt(t), de: fmt(t) } }));
        const a = ui.segmented(M.touch, v, sel.touch, x => { sel.touch = x; pick(); }), b = ui.segmented(M.dwell, w, sel.dwell, x => { sel.dwell = x; pick(); });
        const go = btn(L(M.go), () => {
          const heat = loopVerdict(job, sel.p, sel.i), law = lawOf(), S = travel(job); res = pressRun(job, heat.T, law); const o = { T: heat.T, res, n: 0 }, lag = res.contact; a.disable(true); b.disable(true); go.disabled = true; speak(L(M.load), 'tip'); trials++; notes.plan('stroke', law.touch === 'crank' ? ['stroke.hot'] : undefined); let peak = 0, boom = false;
          anim([
            [2.4, u => beat(0.4 + u * 2.6, o)],
            [1.0, u => { self.cam = VIEW.close; beat(3 + u * 0.8, o); if (u >= 1) { speak(L(M.slow), 'tip'); audio.press(); } }],
            [1.2, u => { const c = 3.8 + u * 0.4; beat(c, o); plot(c - BEAT.hit); if (u > 0.4 && law.touch !== 'crank') notes.at('stroke.servo'); }],
            [Math.max(0.9, lag * 5), u => { const x = beat(BEAT.hit + u * lag, o); plot(u * lag); if (!boom) { boom = true; audio.stamp(); shell.shake(0.004 * (res.v / 300) ** 2); } peak = Math.max(peak, x.F); dd[0].textContent = `${num(peak / 1e6, 1)} ${L(UI.MN)}`; dd[1].textContent = `${num(x.fill * 100)} %`; dd[2].textContent = `${num(u * lag, 2)} ${L(UI.sec)}`; dd[3].textContent = `${Math.round(x.T)} °C`; }],
            [Math.max(0.35, law.dwell * 3), u => { beat(BEAT.hit + lag + u * law.dwell, o); plot(lag + u * law.dwell); dd[2].textContent = `${num(lag + u * law.dwell, 2)} ${L(UI.sec)}`; dd[3].textContent = `${Math.round(res.Tend + (res.Tdie - res.Tend) * u)} °C`; if (u > 0.3) notes.at('stroke.hot'); }],
            [0.9, u => { beat(BEAT.hit + lag + law.dwell + u * 0.42, o); plot(lag + law.dwell + u * 0.42); }], [0.5, () => {}]
          ], () => verdict());
        }, 'main'); h.body.append(el('p', 'pl-hint', esc(L(fill(M.task, { v: num(TERMS.touch / 1000, 1), T: TERMS.endT })))), a, b, fig, kv); h.foot.append(h.say, go); pick();
      },
      close() { U = null; this.cam = VIEW.press; rest(); }
    }),
    station('start', AT.desk[0], 1.55, DESK, VIEW.line, {
      open() {
        const h = open('start'), law = lawOf(), heat = loopVerdict(job, sel.p, sel.i), fault = sel.fixed ? null : faultOf(job), ref = signals(job, law, null, heat.T), self = this; rest(); this.cam = VIEW.line;
        const fig = ui.figure(G.chart, [{ color: '#ff8a3d', name: G.now }, { color: '#6d807a', name: G.ref }]), list = el('div', 'pl-cards pl-fixes'); let cur = null; const plot = (t, mark) => drawSignals(fig.canvas, { ref, cur, upto: t, mark, time: CYCLE });
        const look = f => { cell.fault(f); if (f === 'curtain') cell.curtain(false, false); else cell.curtain(true); };
        /** Один такт. speed – у скільки разів швидше за справжній */
        const cycle = (f, speed, n, each) => {
          cur = signals(job, law, f, heat.T); const T = f === 'glass' ? trueT(heat.T) : heat.T, r = pressRun(job, T, law), end = cur.stop ? 6 : CYCLE; let boom = false, was = null;
          return [end / speed, u => { const c = Math.min(CYCLE - 1e-3, u * end), k = Math.min(cur.part.length - 1, Math.round(c * 20)), ok = !!(cur.part[k].y && cur.out[k].y && cur.free[k].y); beat(cur.stop ? Math.min(c, BEAT.stop) : c, { T, res: r, n }); look(f); if (ok !== was) { was = ok; cell.allow(ok); screen(L(ok ? P.allowed : P.wait), '', ok); } if (!boom && c > BEAT.hit) { boom = true; audio.stamp(); shell.shake(0.004 * (r.v / 300) ** 2); } cell.belt(cur.stop && c > BEAT.stop ? 0 : speed * STEP / CYCLE); plot(c); each?.(u); }];
        };
        const go = btn(L(G.go), () => { go.disabled = true; speak(L(G.run), 'tip'); audio.roar(); anim([cycle(fault, 1.3, 3)], () => { cell.belt(0); if (!fault) return ready(); speak(L(cur.stop ? G.stop : G.odd), ''); choose(); }); }, 'main');
        function choose() {
          go.remove(); list.replaceChildren(el('h3', 'pl-ask', esc(L(G.ask))), ...FIXES.map(id => { const b = el('button', '', esc(L(G.fix[id]))); b.type = 'button'; b.addEventListener('click', () => fix(id, b)); return b; })); list.hidden = false; list.querySelector('button')?.focus({ preventScroll: true });
        }
        function fix(id, b) {
          if (tl) return; audio.click(); const sig = { flag: 'out', curtain: 'free', glass: 'force' }[fault]; if (!repair(fault, id)) { b.disabled = true; plot(cur.stop ? 6 : null, sig); speak(L(fill(G.wrong, { s: L(G.sig[sig]) })), ''); return; }
          list.hidden = true; plot(cur.stop ? 6 : null, sig); self.cam = { flag: VIEW.robot, curtain: VIEW.rule, glass: VIEW.temp }[fault]; speak(L(fill(G.right[fault], { a: Math.round(heat.T), b: Math.round(trueT(heat.T)) }))); const fact = { flag: 'start.compare', glass: 'start.force' }[fault]; notes.plan('start', fact ? [fact] : []); anim([[1.3, () => {}], [0.3, u => { if (u >= 1) { look(null); audio.press(); } }], [1.6, () => { if (fact) notes.at(fact, 0.2); }]], () => { sel.fixed = true; save(); ready(); });
        }
        function ready() { list.hidden = true; const b = btn(L(G.batch), () => batch(b), 'main'); h.foot.replaceChildren(h.say, b); b.focus({ preventScroll: true }); }
        function batch(b) {
          b.disabled = true; self.cam = VIEW.line; speak(L(G.done)); const kv = ui.kv([[G.made, `0 ${L(G.pcs)}`]]), out = kv.querySelector('dd'); h.body.append(kv); const put = u => { const n = Math.round(job.spec.count * u); out.textContent = `${n} ${L(G.pcs)}`; }; audio.roar();
          anim([cycle(null, 2.2, 4, u => put(u / 2)), cycle(null, 2.2, 5, u => put(0.5 + u / 2)), [0.6, () => put(1)]], () => { cell.belt(0); flow.record('start', { fault: faultOf(job) }, { quality: 100, scrap: false, defects: [] }); flow.accept(); save(); ui.setRoute(flow.steps, flow.index); shell.leaveStation(true); final(); });
        }
        h.body.append(fig, list); list.hidden = true; h.foot.append(h.say, go); plot(0); if (sel.fixed) ready(); else go.focus({ preventScroll: true });
      },
      close() { U = null; this.cam = VIEW.line; rest(); screen('40 МН'); }
    })
  ];

  // ---------- хід робіт ----------
  const OPS = S.map(s => s.op), save = () => onStep?.(packState('line', job, flow, { sel, trials })), slim = r => { const { curve, press, ...o } = r; return o; };
  const strokeRes = () => (sel.touch == null || sel.dwell == null ? null : pressRun(job, loopVerdict(job, sel.p, sel.i).T, lawOf()));
  function apply() { for (const p of ORDER) cell.sensors[p].visible = !!sel.placed[p]; }
  function restore(s) { flow = createFlow({ ops: OPS }, s); const f = free(); sel = { ...f, ...s.sel, placed: { ...s.sel?.placed }, rule: s.sel?.rule ?? f.rule }; trials = s.trials ?? 0; res = strokeRes(); }
  function finish(op, params, r = { quality: 100, scrap: false, defects: [] }) { flow.record(op, params, r); flow.accept(); shell.leaveStation(true); ui.setRoute(flow.steps, flow.index); save(); if (!flow.finished) shell.go(flow.current); }
  function back(op) { ui.closeReview(); flow.back(op); finished = null; shell.leaveStation(true); ui.setRoute(flow.steps, flow.index); save(); shell.go(op); }
  const redo = (r, main) => repairs(job, sel, r).map((op, i) => btn(L(op === 'loop' ? M.heat : M.again), () => back(op), main && !i ? 'main' : ''));
  function verdict() {
    bus?.emit('plant:op', { jobId: job.id, op: 'line', params: { p: sel.p, i: sel.i, ...lawOf() }, res: slim(res) }); const bad = rejected(res), fine = res.quality >= 90, ok = btn(L(M.accept), () => { ui.closeReview(); finish('stroke', lawOf(), slim(res)); }, fine ? 'main' : ''), b = redo(res, !fine);
    ui.review({ title: L(M.title), res, stamp: bad ? 'bad' : null, facts: [[M.force, `${num(res.Fpeak / 1e6, 1)} ${L(UI.MN)}`], [M.contact, `${num(res.touchTime, 2)} ${L(UI.sec)}`], [M.temp, `${Math.round(res.Tdie)} °C`]], buttons: bad ? b : fine ? [ok, ...b] : [...b, ok] });
  }
  function final() {
    res ??= strokeRes(); finished = summary(flow.steps.filter(s => s.op === 'stroke')); finished.quality = res.quality; const bad = rejected(res), out = btn(L(study ? DOC.toCampus : UI.exitBtn), leave, bad ? '' : 'main'), sheet = btn(L(DOC.sheet), () => protocol(() => final()));
    audio.stamp(); ui.closePanel(); ui.review({ title: L(study ? NAMES.station.start : UI.final), res: { ...res, defects: finished.defects }, stamp: bad ? 'bad' : finished.defects.length ? 'note' : 'ok', lead: study ? null : L(bad ? UI.finalBad : UI.finalGood), facts: [[G.made, `${job.spec.count} ${L(G.pcs)}`]], buttons: [...(finished.defects.length ? redo(res, bad) : []), sheet, out] });
  }
  function leave() { ui.closeDoc(true); ui.closeReview(); done(); bus?.emit('plant:exit', study ? { study: true, quality: finished?.quality ?? null } : undefined); }
  function done() { if (sent || !finished) return; sent = true; if (study) { lessons++; return; } bus?.emit('plant:done', { jobId: job.id, ops: [{ op: 'line', params: { p: sel.p, i: sel.i, ...lawOf() }, res: finished, attempts: Math.max(1, trials) }], quality: finished.quality, scrap: finished.scrap, defects: finished.defects, attempts: Math.max(1, trials) }); }

  // ---------- документи ----------
  const low = s => (getLang() === 'de' ? s : s[0].toLowerCase() + s.slice(1)), ruleText = q => q.cards.map((c, i) => (i ? `${L(P[q.ops[i - 1]])} ` : '') + L(CARD[c])).join(' ');
  function protocol(onClose) {
    const v = loopVerdict(job, sel.p, sel.i), law = lawOf(), rows = [[DOC.sensors, ORDER.map(p => `${L(SPOT[p])} – ${low(L(SENSOR[sel.placed[p]]))}`).join('; ')], [DOC.rule, ruleText(sel.rule)], [DOC.loop, L(fill(DOC.loopText, { p: sel.p, i: num(sel.i, 2), end: Math.round(v.end), peak: Math.round(v.peak), t: v.settle < 119 ? num(v.settle) : '–' }))], [DOC.law, L(fill(DOC.lawText, { v: num(touchOf(job, law.touch) / 1000, 2), d: num(law.dwell, law.dwell % 1 ? 1 : 0) }))], [DOC.part, L(fill(DOC.partText, { F: num(res.Fpeak / 1e6, 1), T: Math.round(res.Tdie) }))], [DOC.fault, L(G.what[faultOf(job)])], [UI.quality, `${res.quality} / 100`]];
    const d = ui.doc(`<h2>${esc(L(DOC.sheet))}: ${esc(low(L(job.title ?? DOC.lesson)))}</h2><div class="two"><dl class="pl-block pl-sheet">${rows.map(([k, x]) => `<dt>${esc(L(k))}</dt><dd>${esc(x)}</dd>`).join('')}</dl><figure class="pl-chart paper"><figcaption>${esc(L(H.chart))}</figcaption><canvas></canvas></figure></div>`, [btn(L(UI.close), () => ui.closeDoc(), 'main')], onClose);
    lineChart(d.querySelector('canvas'), { h: 220, paper: true, x: [0, 120], y: [880, 1280], bands: [{ lo: TERMS.set - TERMS.band, hi: TERMS.set + TERMS.band, label: H.need }], series: [{ color: HOT, data: v.curve }], tipX: x => `${Math.round(x)} ${L(UI.sec)}`, yFmt: y => `${Math.round(y)} °C` });
  }
  function drawing(first) {
    const lim = MATERIALS[job.material].forge.Tmax; ui.drawing({ title: job.title ?? DOC.lesson }, { kind: 'die', part }, [[UI.material, L(MATERIALS[job.material].name)], [UI.mass, `${num(part.massKg, 2)} ${L(UI.kg)}`], [DOC.count, `${job.spec.count} ${L(G.pcs)}`]], [L(fill(DOC.reqHeat, { set: TERMS.set, band: TERMS.band, lim })), L(fill(DOC.reqTouch, { v: num(TERMS.touch / 1000, 1) })), L(fill(DOC.reqEnd, { T: TERMS.endT })), L(UI.noFold), L(UI.refDim)], first ? () => shell.go(flow.current) : null, first);
  }
  const ui = createUi(uiRoot, { action: () => shell.action(), escape: () => shell.escape(), exit: () => (ui.reviewOpen && flow?.finished ? leave() : shell.exit()), go: op => { if (!shell.paused() && !shell.active?.busy()) { shell.leaveStation(true); shell.go(op); } }, drawing: () => drawing(false), passport: cb => ui.passport(job.material, { section: 30 }, typeof cb === 'function' ? cb : null) }, NAMES);
  const notes = createNotes({ show: n => ui.fact(n), bus });
  for (const s of S) s.busy = () => !!tl;
  const shell = createShell({ renderer, uiRoot, scene, camera, worker, audio, ui, stations: S, bounds: { ...HALL, z0: -1 }, gate: { x: 0, z: HALL.z1 - 1.4 }, target: () => (flow && !flow.finished ? flow.current : null), finished: () => !!flow?.finished, foreign: op => ui.card(op), name: op => NAMES.station[op],
    path: (w, s) => [{ x: s.stand.x, z: Math.max(2.2, Math.min(w.z, 5)) }, { x: s.stand.x, z: s.stand.z }], atExit() { if (flow.finished) return final(); save(); bus?.emit('plant:exit', study ? { study: true, quality: null } : undefined); }, walls: [{ x: 0, z: 0.05, hx: 7.5, hz: 0.12 }, ...[AT.desk, AT.panel].map(([x, z]) => ({ x, z, hx: 0.34, hz: 0.24 }))] });
  function update(dt, input = NONE) {
    if (!shell.on) return; const v = shell.begin(dt, input); if (!shell.on || v == null) return; const a = shell.active; tl?.(dt);
    inNow += Math.max(-dt * 3.4, Math.min(dt * 3.4, inWant - inNow)); if (!live) R.set({ ...reach(inNow), grip: 1 }); notes.tick(dt); worker.setEars(a?.op === 'stroke' || a?.op === 'start'); worker.reach(...(a && a.op !== 'sense' ? [[-0.16, -0.26, -0.42], [0.16, -0.26, -0.42]] : [null, null])); worker.update(dt, v); shell.step(v); shell.stationsUpdate(dt, input); ui.tickFact(dt); cell.update(dt); shell.lod(); shed.update(dt, a ? shell.look : worker.root.position); shell.camera(dt); shell.guide(); if (!shell.active) ui.setGoal('');
  }
  const warm = prepare({ renderer, scene, camera, quality, ready: cell.ready }); ui.hold(warm.done);
  return {
    scene, camera, update,
    /** job – замовлення; study: true – заняття з кафедри без рейсу: та сама зала, але без оплати й без події plant:done */
    enter({ job: j, resume, onStep: cb = null, notes: tell = true, seen = null, study: lesson = false }) {
      onStep = cb; study = lesson; j ??= { id: 'lesson', run: lessons }; const same = job && flow && !sent && job.id === j.id && resume !== null; notes.start({ notes: tell, seen, fresh: !same }); let first = false;
      if (!same) { job = normalizeJob(j); flow = createFlow({ ops: OPS }); sel = free(); res = null; trials = 0; sent = false; finished = null; first = !fits(resume, 'line', job, OPS); if (!first) restore(resume); }
      apply(); rest(); screen('40 МН'); shell.start(); ui.setTools(); ui.setRoute(flow.steps, flow.index); update(0.001, NONE); if (first) return drawing(true); if (flow.finished) final(); else shell.go(flow.current);
    },
    leave() { tl = null; shell.stop(); ui.closeFact(); }, setNotes(v) { notes.on = v; if (!v) ui.closeFact(); },
    debug: { job: () => job, get state() { return { active: shell.active?.op ?? null, target: flow?.current ?? null, sel, res, trials, busy: !!tl, steps: flow?.steps }; }, go: op => shell.go(op), open: op => shell.openStation(shell.find(op)), stations: S, worker, ui, scene, cell, shell, pose, VIEW, camera },
    dispose() { this.leave(); warm.stop(); shell.dispose(); worker.dispose(); cell.dispose(); shed.dispose(); audio.dispose(); ui.dispose(); env.dispose(); kit.dispose(); }
  };
}
