// Цех гнутих профілів (Полтава): рулон → кліті → заправлення → проба → партія. Рух і камера – shell.js, лінія – line.js, висновки – logic.js.
import * as THREE from 'three';
import { createMaterials } from '../../build.js';
import { createShed, shedEnvironment } from '../shed.js';
import { createWorker } from '../../worker.js';
import { createAudio } from '../../audio.js';
import { createUi, btn, el, num, esc } from '../../ui.js';
import { prepare } from '../../warm.js';
import { createShell, NONE } from '../../shell.js';
import { timeline, ease, clamp01 } from '../../stations/base.js';
import { box, cylC } from '../../build.js';
import { UI, PASS } from '../../texts.js';
import { L, fill } from '../../i18n.js';
import { createFlow, packState, fits, summary } from '../../logic.js';
import { MATERIALS } from '../../../ported/sim/materials.js';
import { RF, WAVE } from '../../../sim/rollforming.js';
import { waveAmp } from '../../../campus/rfshape.js';
import { createLine, AX, RACK } from './line.js';
import { NAMES, P } from './texts.js';
import { createNotes } from '../../notes.js';
import { OPS, choiceOf, SPEED, normalizeJob, layout, run, repairs, batchResult, crash, batchHours, deg, rejected } from './logic.js';
import { drawFlower, drawCheck, profileSvg, stripSvg } from './figures.js';

const HALL = { hw: 7.5, z0: -9, z1: 13 }, LANE = [-0.75, 1.9], WAIT = 4.76, OUT = -0.12, TRIAL = 1.05, ZE = -2.72;   // WAIT – кінець штаби перед першою кліттю, OUT – за правильною головою, ZE – де лягає кінець проби
export function createProfileShop({ renderer, quality, uiRoot, audioCtx = null, bus }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.05, 80), kit = createMaterials(quality), env = shedEnvironment(renderer); scene.environment = env.texture; scene.environmentIntensity = 0.7;
  const shed = createShed(scene, kit, quality, { ...HALL, eave: 6, accent: 0x2b7a78, lane: LANE, props }), worker = createWorker(scene, kit, quality), audio = createAudio(audioCtx, { room: 0.1 });
  const lineFor = q => createLine(scene, kit, { ...q, strips: choiceOf(q).strip }), sizeOf = q => [q.web, q.flange, q.s, q.r].join('x');
  let line = lineFor(normalizeJob({ material: 'st3' }).spec), size = sizeOf(normalizeJob({}).spec), CHOICE = choiceOf({}); const later = [...line.later];
  /** Інший переріз – інші рулони, напрямні ролики, шаблон і касета: лінію складаємо заново */
  function fitLine() { CHOICE = choiceOf(job.spec); const k = sizeOf(job.spec); if (k === size) return; size = k; line.dispose(); line = lineFor(job.spec); later.splice(0, later.length, ...line.later); }
  let job = null, flow = null, sel = null, res = null, tried = false, spoiled = 0, trials = 0, sent = false, finished = null, threaded = null, running = 0, runT = 0, onStep = null;
  const free = () => ({ strip: null, stands: null, over: null });

  // ---------- реквізит: пакети профілю, піддони, верстак ----------
  function props(p, d) {
    for (const [x, z] of [[5.6, 6.2], [5.6, 2.6], [5.6, -1.0]]) { for (const q of [-1.1, 1.1]) p.add(box(1.5, 0.1, 0.1, 0), 'matte', 0x9c7a50, [x, 0.05, z + q]); for (let r = 0; r < 5; r++) for (let c = 0; c < 9; c++) for (const [a, b, w, h] of [[0, 0.0015, 0.07, 0.003], [-0.0335, 0.0175, 0.003, 0.035], [0.0335, 0.0175, 0.003, 0.035]]) d.add(box(w, h, 3, 0), 'steel', [0xaab3b7, 0xb9c1c4, 0x9fa9ad][(r + c) % 3], [x - 0.62 + c * 0.155 + a, 0.12 + r * 0.05 + b, z + 0.02 * Math.sin(c * 5 + r)]); for (const q of [-0.9, 0.9]) p.add(box(1.46, 0.27, 0.02, 0), 'enamel', 0x2a5f8a, [x, 0.22, z + q]); }
    for (let i = 0; i < 4; i++) p.add(box(0.62, 1.9, 0.5, 0.01), 'enamel', 0x5d7683, [2.6 + i * 0.64, 0.95, HALL.z0 + 0.32]); p.add(box(2.6, 0.07, 0.8, 0.01), 'matte', 0x7b5c3a, [-5.2, 0.9, HALL.z0 + 0.6]); for (const q of [-1.1, 1.1]) p.add(box(0.4, 0.86, 0.7, 0.01), 'enamel', 0x35617f, [-5.2 + q, 0.43, HALL.z0 + 0.6]);
    for (let i = 0; i < 6; i++) { p.add(cylC(0.16 - 0.01 * (i % 3), 0.12, 28, 0.01), 'steel', 0xb4bcc0, [-6.1 + i * 0.36, 1.0, HALL.z0 + 0.6]); } p.add(cylC(0.08, 0.5, 18), 'glossy', 0xb3180f, [HALL.hw - 0.32, 1.1, 9.6]); for (const z of [7.4, 8.1]) p.add(cylC(0.29, 0.88, 28), 'enamel', 0x2b5f7a, [6.6, 0.44, z]);
  }

  // ---------- станції ----------
  const at = (x, y, z) => new THREE.Vector3(AX.x + x, y, z), cam = (p, l, fov, k) => ({ pos: at(...p), at: at(...l), fov, k }), none = new THREE.Group();
  const station = (op, x, z, box, c, extra) => { const head = Math.atan2(x, 0) || Math.PI / 2; return { op, group: none, stand: { x: AX.x + x, z, heading: head }, collider: null, click: { x: AX.x + box[0], z: box[1], hx: box[2], hz: box[3], h: box[4] ?? 1.9 }, cam: c, castAll: true, ownFocus: true, update() {}, dispose() {}, ...extra }; };
  const dg = v => num(+deg(v), deg(v) % 1 ? 1 : 0);
  const view = n => { const zc = AX.last + (Math.min(n, 9) - 1) * AX.step / 2, d = 0.95 + 0.13 * Math.min(n, 9); return cam([0.62 + 0.3 * d, 1.3 + 0.36 * d, zc + d], [0.02, 1.02, zc - 0.05], 38, 3); }, follow = z => { const h = Math.max(z, 0.62); return cam([0.5, 2.02, h + 0.92], [0.0, 1.0, h - 0.12], 36, 6); }, dot = c => `<span class="pl-swatch" style="background:${c}"></span>`;
  let ui2 = null, tl = null; const anim = (steps, done) => { tl = timeline(steps, () => { tl = null; done?.(); }); }, busy = () => !!tl;
  const choice = (label, list, value, unit, pick) => { const s = ui.segmented(label, list.map(v => ({ id: v, name: { uk: String(v).replace('.', ',') + unit, en: v + unit, de: String(v).replace('.', ',') + unit } })), value, pick); return s; };
  const speak = (text, kind = 'good') => { ui2.say.className = 'pl-warn ' + kind; ui2.say.textContent = text; };
  const head = op => { const { body, foot } = ui.panel(op); const say = el('p', 'pl-warn', ''); say.setAttribute('role', 'status'); ui2 = { body, foot, say }; return ui2; };
  /** Дію виконано: одне речення «чому» й кнопка «Далі» */
  const doneBtn = (op, params) => { const b = btn(L(P.next), () => { finish(op, params, { quality: 100, scrap: false, defects: [] }); }, 'main'); ui2.foot.replaceChildren(ui2.say, b); b.focus({ preventScroll: true }); };
  const focusFirst = () => ui2.body.querySelector('button:not(:disabled)')?.focus({ preventScroll: true });
  const spec = () => ({ ...job.spec, flange: job.spec.flange + (sel.strip - layout(job.spec).total) / 2 }), amp = () => (res?.waves ? waveAmp(res.alpha, WAVE.good) : 0);
  const stripTo = (h, o = {}) => line.setStrip({ head: h, sp: spec(), amp: 0, ...o }), feed = ds => { line.turn(ds); runT = 0.25; };

  const S = [
    station('strip', 2.35, 6.7, [-1.1, 8.4, 1.5, 1.8, 2], cam([3.25, 1.95, 10.75], [-1.45, 0.98, 8.62], 44), {
      open() {
        const h = head('strip'), q = layout(job.spec); let pick = sel.strip; line.guard(false);
        h.body.append(el('div', 'pl-fig', stripSvg(job.spec)), el('p', 'pl-hint', esc(L(P.stripHint))), ui.kv([[P.straight, dot('#7fd0ee') + `${num(q.web, 0)} ${L(UI.mm)}`], [P.flanges, dot('#7fd0ee') + `2 × ${num(q.flange, 0)} ${L(UI.mm)}`], [P.arcs, dot('#f0b90b') + `2 × ${num(q.arc, 1)} ${L(UI.mm)}`]]));
        const seg = choice(P.stripW, CHOICE.strip, pick, '', v => { pick = v; go.disabled = false; mark(v); }), mark = v => { const i = CHOICE.strip.indexOf(v), c = line.coils[i]; line.halo.visible = i >= 0 && line.mounted !== i; if (i >= 0) line.halo.position.set(c.o.position.x + c.w / 2, c.o.position.y, c.o.position.z); };
        const go = btn(L(P.mount), () => {
          const i = CHOICE.strip.indexOf(pick), c = line.coils[i]; seg.disable(true); go.disabled = true; line.halo.visible = false; speak(L(P.mounting), 'tip');
          const fin = () => { sel.strip = pick; if (threaded?.strip !== pick) threaded = null; stripTo(WAIT); speak(L(fill(P.mounted, { w: pick }))); doneBtn('strip', { strip: pick }); }; if (line.mounted === i) return fin(); if (line.mounted != null) line.mounted = null; line.hideStrip(); line.piece.visible = false; threaded = null;
          const A = [c.home.x, c.home.y, c.home.z], B = [1.05, AX.coilY, AX.coil], up = 1.74, zg = 9.4, put = (x, y, z) => { c.o.position.set(x, y, z); line.setHook(x, y, z); }; audio.click();
          anim([[0.9, u => { const e = ease(u); line.setHook(1.5 + (A[0] - 1.5) * e, 2.9 + (A[1] - 2.9) * e ** 3, 10.3 + (A[2] - 10.3) * e); }], [0.7, u => put(A[0], A[1] + (up - A[1]) * ease(u), A[2])], [0.5, u => put(A[0], up, A[2] + (zg - A[2]) * ease(u))], [1.1, u => put(A[0] + (B[0] - A[0]) * ease(u), up, zg)], [0.9, u => { const e = ease(u); put(B[0], up + (B[1] - up) * e, zg + (B[2] - zg) * e); }], [0.6, u => { put(B[0] * (1 - ease(u)), B[1], B[2]); if (u >= 1) { audio.stamp(); notes.plan('strip'); notes.at('strip.cold'); notes.at('strip.neutral'); } }], [0.6, u => { const e = ease(u); line.setHook(1.1 * e, B[1] + 0.6 * e * e, B[2]); if (u >= 1) line.mounted = i; }], [0.5, u => { const e = ease(u); line.setHook(1.1 + 0.4 * e, B[1] + 0.6 + (2.9 - B[1] - 0.6) * e, B[2] + (10.3 - B[2]) * e); }]], fin);
        }, 'main'); go.disabled = pick == null; h.body.append(seg); h.foot.append(h.say, go); if (pick != null) mark(pick); focusFirst();
      }, close() { line.halo.visible = false; ui2 = null; }
    }),
    station('stands', 2.05, 1.2, [0, 1.9, 0.5, 2.4, 1.5], null, {
      open() {
        const h = head('stands'); let n = sel.stands, o = sel.over; line.guard(false); const fig = ui.figure(P.flower); fig.canvas.style.height = '170px'; const kv = ui.kv([[P.per, ''], [P.rise, '']]), dd = kv.querySelectorAll('dd');
        const show = () => { this.cam = view(n ?? 6); const q = n && run(job, { strip: sel.strip, stands: n, over: o ?? 0 }); drawFlower(fig.canvas, spec(), q ? q.angles : []); dd[0].textContent = q ? `${dg(90 / n)}°` : '–'; dd[1].textContent = q ? `${num(q.alpha, 1)}°` : '–'; go.disabled = n == null || o == null; };
        const a = choice(P.nStands, CHOICE.stands, n, '', v => { n = v; show(); }), b = choice(P.over, CHOICE.over, o, '°', v => { o = v; show(); });
        const go = btn(L(P.set), () => {
          a.disable(true); b.disable(true); go.disabled = true; speak(L(P.setting), 'tip'); const keep = threaded && threaded.stands === n; sel.stands = n; sel.over = o; res = run(job, sel); if (!keep) { threaded = null; stripTo(WAIT); }
          const cfg = { n, angles: res.angles, final: res.final, spec: spec() }; let set = false; line.piece.visible = false;
          anim([[0.5, u => { line.rolls.position.y = 0; }], [1.3, u => { if (!set) { set = true; line.configure(cfg); if (keep) stripTo(OUT); } line.rolls.position.y = 0.35 * (1 - ease(u)) ** 2; if (u >= 1) { audio.press(); notes.plan('stands'); notes.at('stands.flower'); notes.at('stands.path'); } }], [0.3, () => {}]], () => { line.screen(`${dg(90 / n)}°`, ''); speak(L(fill(P.ready, { step: dg(90 / n) }))); doneBtn('stands', { stands: n, over: o }); });
        }, 'main'); h.body.append(a, b, fig, kv); h.foot.append(h.say, go); show(); focusFirst();
      }, close() { ui2 = null; }
    }),
    station('thread', 1.85, AX.desk, [AX.deskX, AX.desk, 0.4, 0.5, 1.6], null, {
      hold: false, head: WAIT,
      open() {
        const h = head('thread'), self = this; this.head = WAIT; this.hold = false; this.live = true; notes.plan('thread'); this.cam = follow(WAIT); stripTo(WAIT); line.guard(true); const total = () => sel.stands;
        const m = el('div', 'pl-meter', '<i></i>'), kv = ui.kv([[P.guard, L(P.closed)], [P.passed, '']]), jog = btn(L(P.jog), () => {}, 'main pl-strike'), fast = btn(L(P.fast), () => this.crash());
        // коротке натискання веде штабу до наступної кліті, довге – поки тримають
        const next = () => { let z = OUT; for (let i = 0; i < total(); i++) if (this.head > line.zOf(i) - 0.05) { z = line.zOf(i) - 0.06; break; } return Math.max(OUT, z); }; let at = 0; this.to = null;
        const down = e => { e.preventDefault(); if (self.live) { self.hold = true; at = performance.now(); } }, up = () => { if (self.hold && performance.now() - at < 260) self.to = next(); self.hold = false; }; jog.addEventListener('click', e => { if (e.detail === 0 && self.live && !keys.has('Space')) self.to = next(); }); jog.addEventListener('pointerdown', down); for (const k of ['pointerup', 'pointercancel', 'pointerleave']) jog.addEventListener(k, up); jog.addEventListener('contextmenu', e => e.preventDefault());
        this.show = () => { let k = 0; for (let i = 0; i < total(); i++) if (this.head < line.zOf(i) - 0.02) k++; kv.querySelectorAll('dd')[1].textContent = L(fill(P.of, { a: k, b: total() })); m.firstChild.style.width = `${100 * clamp01((WAIT - this.head) / (WAIT - OUT))}%`; if (k) notes.at('thread.friction'); if (k >= total() / 2) notes.at('thread.slip'); }; this.show();
        h.body.append(el('p', 'pl-hint', esc(L(P.threadHint))), kv, m); h.foot.append(h.say, fast, jog); ui2.jog = jog; ui2.fast = fast; jog.focus({ preventScroll: true });
      },
      update(dt, t, input) {
        if (!this.live || tl || !ui2?.jog || shell.paused()) return; const on = this.hold || keys.has('Space'); if (on) this.to = null; else if (this.to == null) return; const ds = Math.min(0.55 * dt, this.head - (this.to ?? OUT)); if (ds < 1e-5) this.to = null; this.head -= ds; feed(ds); stripTo(this.head); this.cam = follow(this.head); this.show();
        if (this.head <= OUT + 1e-4) { this.live = false; this.hold = false; ui2.fast.disabled = true; threaded = { strip: sel.strip, stands: sel.stands }; speak(L(P.threaded)); doneBtn('thread', { mode: 'jog' }); }
      },
      crash() {
        this.live = false; ui2.jog.disabled = ui2.fast.disabled = true; const z1 = line.zOf(0) + 0.075, z0 = this.head = Math.max(this.head, z1 + 0.3); let k = z0;
        anim([[0.5, u => { const z = z0 + (z1 - z0) * u * u; feed(k - z); k = z; stripTo(z); this.cam = follow(z); if (u >= 1) { audio.crack(); audio.stamp(); shell.shake(0.03); } }], [0.55, u => { stripTo(z1, { buckle: 0.2 * ease(u) }); line.alarm(3 * (u * 4 % 1 > 0.5)); }], [0.9, u => line.alarm(3 * (u * 4 % 1 > 0.5))]], () => { spoiled++; const r = crash(); flow.record('thread', { mode: 'fast' }, r); emit({ mode: 'fast' }, r); ui.review({ title: L(P.crashT), res: r, buttons: [btn(L(P.rethread), () => { ui.closeReview(); line.alarm(0); const s = flow.steps[flow.index]; s.res = null; s.status = 'wait'; ui.setRoute(flow.steps, flow.index); this.open(); }, 'main')] }); });
      },
      close() { this.live = false; this.hold = false; line.alarm(0); ui2 = null; }
    }),
    station('trial', 1.62, -4.3, [0, -2.9, 0.4, 2.4, 1.4], cam([0.95, 1.62, -3.0], [0.0, 1.03, -0.1], 36), {
      far: null, near: null, open() {
        this.far ??= this.cam; this.near ??= cam([0.24, 1.17, ZE - 0.42], [0.015, 1.02, ZE + 0.02], 25, 3); this.side ??= cam([0.42, 1.2, ZE - 0.46], [0.02, 1.0, ZE + 0.24], 32, 2.4); this.cam = this.far; line.gauge.visible = line.piece.visible = false; line.guard(true); stripTo(OUT);
        const h = head('trial'), a = btn(L(P.measure), () => this.cut(), 'main'), b = btn(L(P.skip), () => { tried = false; finish('trial', { trial: false }, { quality: 100, scrap: false, defects: [] }); }); h.body.append(el('p', 'pl-hint', esc(L(P.trialHint)))); h.foot.append(h.say, b, a); a.focus({ preventScroll: true });
      },
      cut() {
        const h = ui2, A = amp(), sp = spec(); trials++; if (trials > 1) spoiled++; h.foot.replaceChildren(h.say); speak(L(P.running), 'tip'); let k = OUT; const end = AX.cut - TRIAL, z2 = ZE + TRIAL, lift = res.final > 90 + job.spec.tol ? (sp.flange - sp.s) * 0.001 : 0, gz = ZE + 0.011, gy = AX.y + sp.s * 0.001;
        const fig = ui.figure(P.section, [{ color: '#e07b33', name: P.actual }, { color: '#dfe8e6', name: P.nominal }]); fig.canvas.style.height = '200px'; const kv = ui.kv([[P.inStand, `${dg(90 + sel.over)}°`], [P.angle, '–'], [P.fh, '–'], [P.edge, '–']]), dd = [...kv.querySelectorAll('dd')].slice(1), put = (i, v, bad) => { dd[i].textContent = v; dd[i].style.color = bad ? 'var(--bad)' : 'var(--ok)'; }, bad = q => res.defects.some(d => q.includes(d.key));
        anim([
          [2.6, u => { const z = OUT + (end - OUT) * (u < 0.9 ? u / 0.95 * 1.0 : 0.947 + (u - 0.9) * 0.53); feed(k - z); k = z; stripTo(z, { amp: A }); }],
          [0.35, u => { line.setBlade(ease(u)); if (u >= 1) { audio.press(); shell.shake(0.012); line.setPiece(sp, res.final, A, TRIAL); line.piece.visible = true; line.piece.position.set(0, AX.y, AX.cut); stripTo(AX.cut + 0.012, { amp: A }); } }],
          [1.0, u => { line.setBlade(1 - ease(u)); line.piece.position.z = AX.cut + (z2 - AX.cut) * ease(u); }],
          [0.9, u => { this.cam = this.near; if (u >= 1) { h.body.replaceChildren(fig, kv); drawCheck(fig.canvas, job.spec, sp, res.final); speak(L(P.gauging), 'tip'); } }],
          [1.2, u => { line.gauge.visible = true; line.gauge.position.set(0, gy + lift + 0.13 * (1 - ease(u)), gz); if (u >= 1) { audio.click(); put(0, `${num(res.final, 1)}°`, bad(['open', 'closed'])); notes.plan('trial'); notes.at('trial.springback'); notes.at('trial.corner'); } }],
          [1.1, u => { if (u >= 1) put(1, `${num(res.flange, 1)} ${L(UI.mm)}`, bad(['short', 'long'])); }],
          [1.5, u => { this.cam = this.side; if (u >= 1) put(2, L(res.waves ? P.wavy : P.even), res.waves); }]
        ], () => { tried = true; h.say.textContent = ''; verdict(); });
      },
      close() { this.cam = this.far ?? this.cam; line.gauge.visible = false; line.setBlade(0); ui2 = null; }
    }),
    station('batch', 1.85, AX.desk - 0.02, [AX.deskX, AX.desk, 0.4, 0.5, 1.6], cam([2.75, 2.35, -6.1], [0.12, 0.72, -1.7], 42), {
      open() {
        const h = head('batch'), s = job.spec; line.piece.visible = false; line.guard(true); stripTo(AX.cut + 0.012, { amp: amp() }); line.setStack(spec(), res.final, amp(), s.length / 1000);
        const kv = ui.kv([[P.made, `0 ${L(P.pcs)}`]]), m = el('div', 'pl-meter', '<i></i>'), go = btn(L(P.start), () => this.go(kv.querySelector('dd'), m.firstChild), 'main'); h.body.append(el('p', 'pl-hint', esc(L(fill(P.batchHint, { n: s.count, l: num(s.length / 1000, 1), v: SPEED, h: num(batchHours(s), 1) })))), kv, m); h.foot.append(h.say, go); go.focus({ preventScroll: true });
      },
      go(out, bar) {
        const Len = job.spec.length / 1000, A = amp(), sp = spec(), N = 6, T = 1.75, total = N * T; let k = 0, last = -1; ui2.foot.replaceChildren(ui2.say); speak(L(P.go), 'tip'); line.setPiece(sp, res.final, A, Len); audio.roar(); notes.plan('batch', [...(job.spec.count * Len === 5000 ? ['batch.length'] : []), 'batch.cut']);
        anim([[total, u => {
          const t = u * total, i = Math.min(N - 1, Math.floor(t / T)), q = t / T - i, z0 = AX.cut + 0.012, run1 = clamp01(q / 0.7), z = z0 + (AX.cut - Len - z0) * run1; if (i !== last) { last = i; k = z0; if (i) audio.roar(); }
          if (q < 0.7) { feed(Math.max(0, k - z)); k = z; stripTo(z, { amp: A }); line.setBlade(0); if (i) { const d = clamp01(q / 0.32); line.piece.visible = d < 1; line.piece.position.set(0.66 * ease(d), AX.y + 0.02 - 0.42 * d * d, AX.cut - 1.2); } }
          else { const c = (q - 0.7) / 0.3; if (c > 0.3) { notes.at('batch.cut', 0); if (i) notes.at('batch.length', 0); } line.setBlade(c < 0.4 ? ease(c / 0.4) : 1 - ease((c - 0.4) / 0.6)); if (c > 0.4) { if (!line.piece.visible || line.piece.position.x) { audio.click(); } line.piece.visible = true; line.piece.position.set(0, AX.y, AX.cut - 1.2 * ease((c - 0.4) / 0.6)); stripTo(z0, { amp: A }); } }
          const f = clamp01(u * 1.02); line.stack.count = Math.round(line.CAP * f); out.textContent = `${Math.round(job.spec.count * f)} ${L(P.pcs)}`; bar.style.width = `${100 * f}%`; line.screen(String(Math.round(job.spec.count * f)), L(P.pcs));
        }], [0.4, () => { line.piece.visible = false; }]], () => { line.stack.count = line.CAP; const r = batchResult(res, tried); flow.record('batch', { trial: tried }, r); emit({ ...sel, trial: tried }, r); final(r); });
      },
      close() { line.piece.visible = false; line.setBlade(0); ui2 = null; }
    })
  ];

  // ---------- хід робіт ----------
  /** Віддати грі стан роботи: після кожної прийнятої операції, повернення до попередньої та виходу посеред роботи */
  const save = () => onStep?.(packState('profile', job, flow, { sel, tried, trials, spoiled, threaded }));
  /** Лінія за збереженим станом: рулон на розмотувачі, кліті виставлено, штаба на своєму місці */
  function restore(s) {
    flow = createFlow({ ops: OPS }, s); sel = { ...free(), ...s.sel }; tried = !!s.tried; trials = s.trials ?? 0; spoiled = s.spoiled ?? 0; threaded = s.threaded ?? null; if (sel.strip == null) return;
    line.mounted = CHOICE.strip.indexOf(sel.strip); if (sel.stands != null) { res = run(job, sel); line.configure({ n: sel.stands, angles: res.angles, final: res.final, spec: spec() }); line.screen(`${dg(90 / sel.stands)}°`, ''); } stripTo(threaded ? OUT : WAIT);
  }
  const emit = (params, r) => bus?.emit('plant:op', { jobId: job.id, op: 'profile', params, res: r });
  function finish(op, params, r) {
    flow.record(op, params, r); flow.accept(); if (op === 'stands' && threaded) { flow.record('thread', { mode: 'jog' }, { quality: 100, scrap: false, defects: [] }); flow.accept(); }   // змінили лише перегин – штаба лишилася в клітях
    shell.leaveStation(true); ui.setRoute(flow.steps, flow.index); save(); shell.go(flow.current);
  }
  function back(op) { ui.closeReview(); flow.back(op); finished = null; shell.leaveStation(true); line.piece.visible = false; if (line.stack) line.stack.count = 0; ui.setRoute(flow.steps, flow.index); save(); shell.go(op); }
  const fixes = r => { const q = repairs(r), o = []; if (q.strip) o.push([P.fixStrip, 'strip']); if (q.stands) o.push([P.fixStands, 'stands']); return o; };
  function verdict() {
    const good = !rejected(res), f = fixes(res), clean = !res.defects.length; emit({ ...sel, trial: true }, res);
    const pass = main => btn(L(clean || good ? P.toBatch : P.toBatchBad), () => { ui.closeReview(); finish('trial', { trial: true }, res); }, main ? 'main' : ''), b = f.map(([t, op], i) => btn(L(t), () => back(op), i || (good && res.quality >= 90) ? '' : 'main')); b.push(pass(!f.length || res.quality >= 90)); if (b[0] && !b[0].classList.contains('main')) b.reverse();
    ui.review({ title: L(fill(P.trialT, { a: num(res.final, 1), f: num(res.flange, 1) })), res: { ...res, quality: res.scrap ? 0 : res.quality }, stamp: good ? null : 'bad', lead: clean ? L(P.okTrial) : null, facts: [[P.wS, `${sel.strip} ${L(UI.mm)}`], [P.nS, sel.stands], [P.oS, `${num(sel.over, sel.over % 1 ? 1 : 0)}°`]], buttons: b });
  }
  function leave() { ui.closeReview(); done(); bus?.emit('plant:exit'); }
  function final(r) {
    finished = summary(flow.steps.filter(s => s.op === 'batch')); finished.quality = r.quality; flow.accept(); save(); ui.setRoute(flow.steps, flow.index); audio.stamp(); const bad = rejected(r), out = btn(L(UI.exitBtn), leave, bad ? '' : 'main'), again = btn(L(UI.tryAgain), () => back(fixes(r)[0]?.[1] ?? 'strip'), 'main');
    ui.closePanel(); ui.review({ title: L(UI.final), res: r, stamp: bad ? 'bad' : r.defects.length ? 'note' : 'ok', lead: L(bad ? (tried ? UI.finalBad : P.late) : UI.finalGood), facts: trials ? [[P.trials, trials]] : [], buttons: bad ? [again, out] : [out] });
  }
  function done() { if (sent) return; sent = true; bus?.emit('plant:done', { jobId: job.id, ops: [{ op: 'profile', params: { ...sel, trial: tried }, res: finished, attempts: 1 + spoiled }], quality: finished.quality, scrap: finished.scrap, defects: finished.defects, attempts: 1 + spoiled }); }

  // ---------- документи ----------
  function drawing(first) {
    const s = job.spec, rows = [[UI.material, L(MATERIALS[job.material].name)], [P.radius, `${s.r} ${L(UI.mm)}`], [P.length, `${num(s.length / 1000, 1)} ${L({ uk: 'м', en: 'm', de: 'm' })}`], [P.count, `${s.count} ${L(P.pcs)}`]], reqs = [fill(P.reqAngle, { tol: s.tol }), fill(P.reqFlange, { flange: s.flange }), P.reqEdge];
    ui.doc(`<div class="two"><div>${profileSvg(s)}</div><div style="display:flex;flex-direction:column;gap:14px"><h2>${esc(L(job.title ?? fill(P.size, s)))}</h2><dl class="pl-block">${rows.map(([k, v]) => `<dt>${esc(L(k))}</dt><dd>${esc(v)}</dd>`).join('')}</dl><div><h3>${esc(L(UI.requirements))}</h3><ol class="pl-req">${reqs.map(r => `<li>${esc(L(r))}</li>`).join('')}</ol></div></div></div>`,
      [btn(L(P.sheet), () => { ui.closeDoc(true); passport(() => drawing(first)); }), btn(L(first ? UI.toWork : UI.close), () => ui.closeDoc(), 'main')], first ? () => shell.go(flow.current) : null, 0, !!first);
  }
  function passport(back) {
    const m = MATERIALS[job.material], i = m.info, r = RF[job.material], rows = [[PASS.standard, i.standard], [PASS.analog, Object.values(i.analogues).join(', ')], [P.yield, `${r.ys} ${L({ uk: 'МПа', en: 'MPa', de: 'MPa' })}`], [P.uts, `${i.uts[0]}…${i.uts[1]} ${L({ uk: 'МПа', en: 'MPa', de: 'MPa' })}`], [P.elong, `${i.elong} %`], [P.young, `${num(r.E / 1000, 0)} ${L({ uk: 'ГПа', en: 'GPa', de: 'GPa' })}`], [P.rmin, `${num(r.rmin * job.spec.s, 0)} ${L(UI.mm)}`]];
    ui.doc(`<h2>${esc(L(m.name))}</h2><p>${esc(L(i.class))}. ${esc(L(i.structure))}.</p><p>${esc(L(P.cold))} ${esc(L(i.uses))}</p><dl class="pl-block">${rows.map(([k, v]) => `<dt>${esc(L(k))}</dt><dd>${esc(v)}</dd>`).join('')}</dl>`, [btn(L(UI.close), () => ui.closeDoc(), 'main')], typeof back === 'function' ? back : null, 640);
  }

  const ui = createUi(uiRoot, { action: () => shell.action(), escape: () => shell.escape(), exit: () => ui.reviewOpen && flow?.finished ? leave() : shell.exit(), go: op => { if (!shell.paused() && !shell.active?.busy()) { shell.leaveStation(true); shell.go(op); } }, drawing: () => drawing(false), passport }, NAMES);
  const notes = createNotes({ show: n => ui.fact(n), bus });
  for (const s of S) s.busy = busy; const TH = S.find(s => s.op === 'thread'); Object.defineProperty(TH, 'ownKeys', { get: () => !!TH.live });   // поки штабу ведуть, пробіл і E не тиснуть кнопок
  const lane = x => Math.max(LANE[0] + 0.25, Math.min(LANE[1] - 0.2, x));
  const shell = createShell({ renderer, uiRoot, scene, camera, worker, audio, ui, stations: S, bounds: HALL, gate: { x: 0.4, z: HALL.z1 - 1.4 }, target: () => (flow && !flow.finished ? flow.current : null), finished: () => !!flow?.finished, foreign: op => ui.card(op), name: op => NAMES.station[op],
    path: (w, s) => [{ x: lane(w.x), z: w.z }, { x: lane(s.stand.x), z: s.stand.z }, { x: s.stand.x, z: s.stand.z }], atExit() { if (flow.finished) return final(batchResult(res, tried)); save(); bus?.emit('plant:exit'); },
    walls: [{ x: AX.x - 0.2, z: 1.3, hx: 0.75, hz: 7.6 }, { x: AX.x + RACK[0].x, z: 9.0, hx: 0.55, hz: 1.9 }, { x: AX.x + 0.66, z: -3.05, hx: 0.34, hz: 1.6 }, { x: AX.x + AX.deskX, z: AX.desk, hx: 0.24, hz: 0.36 }, { x: 5.6, z: 2.6, hx: 0.85, hz: 5.3 }] });
  // пробіл для поштовхів: тримати, а не натискати
  const keys = new Set(), kd = e => { if (e.code === 'Space' && TH.live && !shell.paused()) { e.preventDefault(); keys.add('Space'); } }, ku = e => { if (e.code === 'Space') { if (keys.delete('Space')) e.preventDefault(); } }; addEventListener('keydown', kd, true); addEventListener('keyup', ku, true);

  function update(dt, input = NONE) {
    if (!shell.on) return; const v = shell.begin(dt, input); if (!shell.on || v == null) return; const a = shell.active; tl?.(dt); runT = Math.max(0, runT - dt); running += ((runT > 0 ? 1 : 0) - running) * Math.min(1, dt * 6);
    worker.setEars(['thread', 'trial', 'batch'].includes((a ?? shell.near)?.op)); worker.reach(...(a && a.op !== 'trial' ? [[-0.2, -0.24, -0.4], [0.2, -0.24, -0.4]] : [null, null])); worker.update(dt, v); shell.step(v); shell.stationsUpdate(dt, input); notes.tick(dt); ui.tickFact(dt); line.railIn.visible = !(a === TH && TH.head > 3.4); line.update(dt); shell.lod(); shed.update(dt, a ? shell.look : worker.root.position); shell.camera(dt);
    shell.guide(); if (!shell.active) { ui.setGoal(flow.finished ? L(UI.goExit) : ''); }
  }
  const warm = prepare({ renderer, scene, camera, quality, more: later }); ui.hold(warm.done);
  return {
    scene, camera, update,
    enter({ job: j, resume, onStep: cb = null, notes: tell = true, seen = null }) {
      onStep = cb; const same = job && flow && !sent && job.id === j.id && resume !== null; notes.start({ notes: tell, seen, fresh: !same }); if (same) { shell.start(); ui.setTools(P.sheet); ui.setRoute(flow.steps, flow.index); return; }
      job = normalizeJob(j); fitLine(); flow = createFlow({ ops: OPS }); sel = free(); res = null; tried = false; spoiled = trials = 0; sent = false; finished = null; threaded = null; line.mounted = null; line.hideStrip(); line.configure(null); line.piece.visible = false; if (line.stack) line.stack.count = 0; line.screen('', '');
      const back = fits(resume, 'profile', job, OPS); if (back) restore(resume);
      shell.start(); ui.setTools(P.sheet); ui.setRoute(flow.steps, flow.index); update(0.001, NONE); if (!back) return drawing(true);
      if (flow.finished) final(batchResult(res, tried)); else shell.go(flow.current);
    },
    leave() { tl = null; shell.stop(); ui.closeFact(); keys.clear(); },
    setNotes(v) { notes.on = v; if (!v) ui.closeFact(); },
    debug: { job: () => job, get state() { return { active: shell.active?.op ?? null, target: flow?.current ?? null, sel: { ...sel }, res, tried, trials, spoiled, busy: !!tl, steps: flow?.steps }; }, go: op => shell.go(op), open: op => shell.openStation(shell.find(op)), stations: S, worker, ui, scene, get line() { return line; }, shell },
    dispose() { this.leave(); warm.stop(); removeEventListener('keydown', kd, true); removeEventListener('keyup', ku, true); shell.dispose(); worker.dispose(); line.dispose(); shed.dispose(); audio.dispose(); ui.dispose(); env.dispose(); kit.dispose(); }
  };
}
