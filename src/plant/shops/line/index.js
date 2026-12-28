// Дільниця мехатроніки: датчики → умова ходу → регулятор нагріву → рух повзуна → пуск. Рух і камера – shell.js, комірка – cell.js, висновки – logic.js.
import * as THREE from 'three';
import { createMaterials } from '../../build.js';
import { createShed, shedEnvironment } from '../shed.js';
import { createWorker } from '../../worker.js';
import { createAudio } from '../../audio.js';
import { createUi, btn, el, num, esc } from '../../ui.js';
import { createShell, NONE } from '../../shell.js';
import { timeline, ease } from '../../stations/base.js';
import { L } from '../../i18n.js';
import { createFlow, packState, fits } from '../../logic.js';
import { cavity } from '../../diefill.js';
import { DIE_PARTS } from '../../../sim/dieforging.js';
import { createCell, AT } from './cell.js';
import { NAMES, P, ASK, SPOT, SENSOR, READ, CARD, COL } from './texts.js';
import { SENSORS, PLACES, CARDS, placeSensor, sensorsDone, fullRule, checkRule, normalizeJob } from './logic.js';

const HALL = { hw: 7.5, z0: -9, z1: 9 }, LANE = [-1.4, 1.4], V = (...a) => new THREE.Vector3(...a), ORDER = ['die', 'robot', 'temp', 'slide'];
/** Маленькі значки датчиків: форма – як у моделей на лінії */
const ICON = { ir: '<rect x="3" y="9" width="15" height="8" rx="2"/><path d="M21 9l5-3M21 13h6M21 17l5 3"/>', ind: '<rect x="3" y="9" width="17" height="8" rx="1"/><path d="M7 9v8M10 9v8M13 9v8"/><path d="M24 6v14"/>', pyro: '<rect x="3" y="8" width="14" height="10" rx="2"/><path d="M17 11h3v4h-3M22 13h5" stroke-dasharray="2 2"/>', enc: '<circle cx="15" cy="13" r="9"/><circle cx="15" cy="13" r="2.5"/><path d="M15 4v4M15 18v4M6 13h4M20 13h4"/>', tc: '<path d="M3 7h9l12 6-12 6H3"/><circle cx="25" cy="13" r="2"/>' };
const icon = id => `<svg viewBox="0 0 30 26" width="30" height="26" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true">${ICON[id]}</svg>`;

export function createLineShop({ renderer, quality, uiRoot, audioCtx = null, bus }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.05, 80), kit = createMaterials(quality), env = shedEnvironment(renderer); scene.environment = env.texture; scene.environmentIntensity = 0.7;
  const shed = createShed(scene, kit, quality, { ...HALL, eave: 7.2, accent: 0x3f5a9a, lane: LANE, laneZ: 0.4 }), worker = createWorker(scene, kit, quality), audio = createAudio(audioCtx, { room: 0.12 });
  const part = DIE_PARTS.gear, cell = createCell(scene, kit, quality, part), R = cell.robot;
  let job = null, flow = null, sel = null, sent = false, onStep = null, tl = null, U = null;
  const free = () => ({ placed: {}, rule: { cards: [null, null, null], ops: [null, null] } });

  // ---------- пози комірки ----------
  const floorY = AT.die[1] + cavity(part, 0, cell.flash)[1] / 1000 + cell.bh / 2 + 0.002, DIE = V(AT.die[0], floorY, AT.die[2]), dieP = R.to(DIE.x, DIE.y + 0.012, DIE.z), OUT = { az: AT.home, r: 1.42, y: 1.34 };
  /** Шлях робота «поза штампом → у штампі»: спершу поворот зі складеною рукою, потім висування. Прапорець відходить від датчика вже на повороті */
  const reach = u => { const t = ease(Math.min(1, u * 2)), e = ease(Math.max(0, u * 2 - 1)); return { az: OUT.az + (dieP.az - OUT.az) * t, r: OUT.r + (dieP.r - OUT.r) * e, y: OUT.y + (dieP.y - OUT.y) * e }; };
  let inNow = 0, inWant = 0;
  /** Показати стан лінії: деталь у штампі, робот вийшов, завіса вільна, деталь на стрічці */
  function pose(s, snap) { inWant = s.out ? 0 : 1; if (snap) inNow = inWant; cell.billet(null); cell.inDie(s.part ? 1120 : null); cell.curtain(s.free); cell.parts(s.belt ? 1 : 0, 0.5); }
  const rest = () => { pose({ part: false, out: true, free: true, belt: false }, true); cell.allow(false); cell.parts(4, 0.4); };
  const screen = (a, b = '', ok = null) => cell.screen((x, w, h) => { x.textAlign = 'center'; x.fillStyle = ok == null ? '#dfe8e6' : ok ? '#63d398' : '#ff8a72'; x.font = '700 58px "Helvetica Neue",Arial'; x.fillText(a, w / 2, h / 2 + (b ? -6 : 18), w - 40); x.fillStyle = '#9fb3ad'; x.font = '400 34px "Helvetica Neue",Arial'; x.fillText(b, w / 2, h / 2 + 56, w - 40); });

  // ---------- станції ----------
  const none = new THREE.Group(), cam = (p, l, fov, k) => ({ pos: V(...p), at: V(...l), fov, k });
  const station = (op, x, z, click, c, extra) => ({ op, group: none, stand: { x, z, heading: 0 }, collider: null, click, cam: c, castAll: true, ownFocus: true, update() {}, dispose() {}, close() { U = null; }, ...extra });
  const anim = (steps, done) => { tl = timeline(steps, () => { tl = null; done?.(); }); }, speak = (text, kind = 'good') => { U.say.className = 'pl-warn ' + kind; U.say.textContent = text; };
  const open = op => { const { body, foot } = ui.panel(op), say = el('p', 'pl-warn', ''); say.setAttribute('role', 'status'); U = { body, foot, say }; return U; };
  const VIEW = { all: cam([1.5, 2.8, 2.6], [-0.95, 1.2, -2.7], 49, 2.6), die: cam([1.35, 1.78, -2.1], [0.42, 1.08, -4.0], 34, 2.6), robot: cam([0.5, 1.25, 0.0], [-0.55, 0.72, -1.55], 38, 2.6), temp: cam([-1.75, 1.75, -0.15], [-2.85, 1.1, -1.6], 36, 2.6), slide: cam([4.4, 5.5, -2.7], [2.55, 5.0, -4.9], 34, 2.2), rule: cam([1.75, 3.0, 4.0], [0.6, 1.15, -2.6], 45, 3) };
  const CELL = { x: -0.6, z: -2.2, hx: 1.2, hz: 1.2, h: 2.4 }, DESK = { x: AT.desk[0], z: AT.desk[1], hx: 0.36, hz: 0.3, h: 1.5 };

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
          sel.placed[at] = id; const o = cell.sensors[at], y = o.position.y; o.visible = true; [...grid.children].forEach(c => { c.disabled = true; }); rows(); anim([[0.45, u => { o.position.y = y + 0.25 * (1 - ease(u)); if (u >= 1) audio.press(); }]]);
          const n = ORDER.find(p => sel.placed[p] !== PLACES[p].right) ?? null, go = btn(L(n ? P.nextPlace : P.next), () => { if (tl) return; if (!n) return finish('sense', { ...sel.placed }); at = n; place(); }, 'main'); h.foot.append(go); go.focus({ preventScroll: true });
        }
        place();
      },
      close() { this.cam = VIEW.all; U = null; rest(); }
    }),
    station('rule', AT.desk[0], 1.55, DESK, VIEW.rule, {
      open() {
        const h = open('rule'), q = sel.rule; rest(); cell.parts(0); const slots = el('div', 'pl-slots'), cards = el('div', 'pl-cards'), tab = el('table', 'pl-truth'), self = this; this.bad = null;
        h.body.append(el('p', 'pl-hint', esc(L(P.ruleAsk))), slots, cards, tab); const go = btn(L(P.check), () => run(), 'main'); h.foot.append(h.say, go);
        const changed = () => { tab.replaceChildren(); h.say.textContent = ''; self.done = false; go.textContent = L(P.check); cell.allow(false); draw(); };
        function draw(lock) {
          slots.replaceChildren(); q.cards.forEach((c, i) => {
            if (i) { const w = el('div', 'pl-op'); for (const o of ['and', 'or']) { const b = el('button', '', esc(L(P[o]))); b.type = 'button'; b.disabled = lock; b.setAttribute('aria-pressed', q.ops[i - 1] === o); b.addEventListener('click', () => { q.ops[i - 1] = o; audio.click(); changed(); }); w.append(b); } slots.append(w); }
            const s = el('button', c ? 'slot full' : 'slot', c ? `${esc(L(CARD[c]))}<i aria-hidden="true">×</i>` : esc(L(P.slot))); s.type = 'button'; s.disabled = lock || !c; s.addEventListener('click', () => { q.cards[i] = null; audio.click(); changed(); }); slots.append(s);
          });
          cards.hidden = !q.cards.includes(null); cards.replaceChildren(...CARDS.map(c => { const b = el('button', '', esc(L(CARD[c]))); b.type = 'button'; b.disabled = lock || q.cards.includes(c) || !q.cards.includes(null); b.addEventListener('click', () => { q.cards[q.cards.indexOf(null)] = c; audio.click(); changed(); }); return b; })); go.disabled = lock || !fullRule(q);
        }
        function run() {
          if (self.done) return finish('rule', { cards: [...q.cards], ops: [...q.ops] });
          const r = checkRule(q), cols = q.cards.includes('belt') ? ['part', 'out', 'free', 'belt'] : ['part', 'out', 'free'], T = r.rows.length > 8 ? 0.42 : 0.62; draw(true); speak(L(P.checking), 'tip'); notes?.();
          tab.innerHTML = `<tr>${cols.map(c => `<th>${esc(L(COL[c]))}</th>`).join('')}<th>${esc(L(P.go))}</th></tr>` + r.rows.map(s => `<tr>${cols.map(c => `<td>${s[c] ? 1 : 0}</td>`).join('')}<td></td></tr>`).join(''); const tr = [...tab.querySelectorAll('tr')].slice(1);
          anim(r.rows.map((s, i) => { let first = true; return [T, u => { if (first) { first = false; tr[i - 1]?.classList.remove('now'); tr[i].classList.add('now'); pose(s); cell.allow(false); } if (u > 0.55 && !tr[i].lastChild.textContent) { tr[i].lastChild.textContent = s.got ? '1' : '0'; if (s.got) tr[i].classList.add('go'); cell.allow(s.got); screen(L(s.got ? P.allowed : P.wait), '', s.got); if (s.got) audio.click(); } }]; }), () => {
            tr.at(-1).classList.remove('now'); if (r.verdict === 'ok') { speak(L(P.ok)); self.done = true; draw(true); go.disabled = false; go.textContent = L(P.next); pose({ part: true, out: true, free: true }); cell.allow(true); screen(L(P.allowed), '', true); go.focus({ preventScroll: true }); return; }
            const i = r.rows.indexOf(r.row); tr[i].classList.add('bad'); pose(r.row); cell.allow(r.row.got); screen(L(r.row.got ? P.allowed : P.wait), '', r.row.got); speak(L(r.verdict === 'stuck' ? P.stuck : P.unsafe[r.miss[0]]), ''); draw(false); tab.scrollIntoView?.({ block: 'nearest' });
          });
        }
        draw(); cards.querySelector('button')?.focus({ preventScroll: true });
      },
      close() { U = null; rest(); screen('40 МН'); }
    })
  ];
  let notes = null;

  // ---------- хід робіт ----------
  const OPS = S.map(s => s.op), save = () => onStep?.(packState('line', job, flow, { sel }));
  function apply() { for (const p of ORDER) cell.sensors[p].visible = !!sel.placed[p]; }
  function restore(s) { flow = createFlow({ ops: OPS }, s); const f = free(); sel = { ...f, ...s.sel, placed: { ...s.sel?.placed }, rule: s.sel?.rule ?? f.rule }; apply(); }
  function finish(op, params, r = { quality: 100, scrap: false, defects: [] }) { flow.record(op, params, r); flow.accept(); shell.leaveStation(true); ui.setRoute(flow.steps, flow.index); save(); if (!flow.finished) shell.go(flow.current); }
  const ui = createUi(uiRoot, { action: () => shell.action(), escape: () => shell.escape(), exit: () => shell.exit(), go: op => { if (!shell.paused() && !shell.active?.busy()) { shell.leaveStation(true); shell.go(op); } }, drawing() {}, passport() {} }, NAMES);
  for (const s of S) s.busy = () => !!tl;
  const shell = createShell({ renderer, uiRoot, scene, camera, worker, audio, ui, stations: S, bounds: { ...HALL, z0: -1 }, gate: { x: 0, z: HALL.z1 - 1.4 }, target: () => (flow && !flow.finished ? flow.current : null), finished: () => !!flow?.finished, foreign: op => ui.card(op), name: op => NAMES.station[op],
    path: (w, s) => [{ x: s.stand.x, z: Math.max(2.2, Math.min(w.z, 5)) }, { x: s.stand.x, z: s.stand.z }], atExit() { save(); bus?.emit('plant:exit'); }, walls: [{ x: 0, z: 0.05, hx: 7.5, hz: 0.12 }, ...[AT.desk, AT.panel].map(([x, z]) => ({ x, z, hx: 0.34, hz: 0.24 }))] });
  function update(dt, input = NONE) {
    if (!shell.on) return; const v = shell.begin(dt, input); if (!shell.on || v == null) return; const a = shell.active; tl?.(dt);
    inNow += Math.max(-dt * 3.4, Math.min(dt * 3.4, inWant - inNow)); R.set({ ...reach(inNow), grip: 1 }); worker.setEars(false); worker.reach(...(a?.op === 'rule' ? [[-0.16, -0.26, -0.42], [0.16, -0.26, -0.42]] : [null, null])); worker.update(dt, v); shell.step(v); shell.stationsUpdate(dt, input); ui.tickFact(dt); cell.update(dt); shell.lod(); shed.update(dt, a ? shell.look : worker.root.position); shell.camera(dt); shell.guide(); if (!shell.active) ui.setGoal('');
  }
  return {
    scene, camera, update,
    enter({ job: j, resume, onStep: cb = null }) {
      onStep = cb; const same = job && flow && !sent && job.id === j.id && resume !== null; if (!same) { job = normalizeJob(j); flow = createFlow({ ops: OPS }); sel = free(); sent = false; if (fits(resume, 'line', job, OPS)) restore(resume); apply(); }
      rest(); screen('40 МН'); shell.start(); ui.setTools(); ui.setRoute(flow.steps, flow.index); update(0.001, NONE); if (!flow.finished) shell.go(flow.current);
    },
    leave() { tl = null; shell.stop(); ui.closeFact(); }, setNotes() {},
    debug: { job: () => job, get state() { return { active: shell.active?.op ?? null, target: flow?.current ?? null, sel, busy: !!tl, steps: flow?.steps }; }, go: op => shell.go(op), open: op => shell.openStation(shell.find(op)), stations: S, worker, ui, scene, cell, shell, pose, VIEW, camera },
    dispose() { this.leave(); shell.dispose(); worker.dispose(); cell.dispose(); shed.dispose(); audio.dispose(); ui.dispose(); env.dispose(); kit.dispose(); }
  };
}
