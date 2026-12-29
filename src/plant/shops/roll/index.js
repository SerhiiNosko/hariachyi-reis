// Прокатний цех: нагрів сляба → перше захоплення → решта проходів → ножиці → партія. Рух і камера – shell.js, лінія – mill.js, метал – metal.js, висновки – logic.js.
import * as THREE from 'three';
import { createMaterials } from '../../build.js';
import { createShed, shedEnvironment } from '../shed.js';
import { createWorker } from '../../worker.js';
import { createAudio } from '../../audio.js';
import { createFx } from '../../fx.js';
import { createUi, btn, el, num, esc } from '../../ui.js';
import { prepare } from '../../warm.js';
import { createShell, NONE } from '../../shell.js';
import { timeline, ease } from '../../stations/base.js';
import { UI } from '../../texts.js';
import { L, fill, getLang } from '../../i18n.js';
import { createFlow, packState, fits, summary } from '../../logic.js';
import { createNotes } from '../../notes.js';
import { MATERIALS } from '../../../ported/sim/materials.js';
import { createMill, AT, OPEN } from './mill.js';
import { drawGap, passTable, barSvg } from './figures.js';
import { NAMES, P, R as DOC } from './texts.js';
import { TERMS, OPS, CUTS, LIMIT, normalizeJob, heatOf, rollPass, rollAll, rollResult, angles, calmer, failVars, failText, atShears, done as thin, repairs, rejected, cuts, cutVerdict, slabsOf, stripKg } from './logic.js';

const HALL = { hw: 7.5, z0: -9, z1: 9 }, LANE = [-1.4, 1.4], V = (...a) => new THREE.Vector3(...a), REST = 0.42, V0 = TERMS.v, mm = 1e-3;

export function createRollShop({ renderer, quality, uiRoot, audioCtx = null, bus }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(50, 1, 0.05, 80), kit = createMaterials(quality), env = shedEnvironment(renderer); scene.environment = env.texture; scene.environmentIntensity = 0.62;
  const shed = createShed(scene, kit, quality, { ...HALL, eave: 7.2, accent: 0xa8552a, lane: LANE, laneZ: 0.4 }), worker = createWorker(scene, kit, quality), audio = createAudio(audioCtx, { room: 0.16 }), fx = createFx(scene, quality);
  const mill = createMill(scene, kit, quality, normalizeJob({})), metal = mill.metal;
  let job = null, flow = null, sel = null, sent = false, onStep = null, tl = null, U = null, res = null, trials = 0, finished = null, pieces = [], bar = null, dh = TERMS.dh;
  const free = () => ({ T: TERMS.heat.start, heated: false, hs: [job.spec.h0], idle: false, cut: null });

  // ---------- метал на лінії ----------
  /** Де розкат після n проходів: 0 – перед кліттю з боку печі; далі – по черзі праворуч і ліворуч. Довжина справжнього сляба, не умовна довжина моделі */
  const state = hs => { const r = rollAll(job, sel.T, hs), e = r.end; return { ...e, len: job.spec.h0 * job.spec.b0 * job.spec.L0 / (e.h * e.b) * mm, T: e.T ?? sel.T }; };
  /** Відстань від валків до кінця розкату: звичайна, а довга штаба з боку печі стає ближче, щоб не впертися в заслінку */
  const gapAt = (n, L) => (n % 2 ? REST : Math.max(0.02, Math.min(REST, -AT.front - 0.02 - L)));
  function lay(hs) { const s = state(hs), dir = s.n % 2 ? -1 : 1, dist = gapAt(s.n, s.len); bar = { h: s.h * mm, b: s.b * mm, L: s.len, dir }; metal.pass({ hin: bar.h, hout: bar.h, bin: bar.b, bout: bar.b, L: bar.L, dir, flip: s.n % 2 === 1, first: !s.n }); metal.set(-dist); metal.setT(s.T); metal.mesh.visible = true; }
  /** Штаба біля ножиць після холостого ходу або непарного проходу; lead – де передній кінець */
  function strip(lead, L = bar.L) { metal.pass({ hin: bar.h, hout: bar.h, bin: bar.b, bout: bar.b, L, dir: 1, flip: false, first: false }); metal.set(lead); }
  function rest() { tl = null; mill.roll(0); mill.table(0); mill.door(0); mill.kick(0); mill.pieces(pieces = []); const hs = sel.hs; if (!sel.heated) { metal.mesh.visible = false; return; } if (hs.length > 1 && thin(job, hs) && (atShears(hs) || sel.idle)) { lay(hs); if (atShears(hs)) { metal.pass({ hin: bar.h, hout: bar.h, bin: bar.b, bout: bar.b, L: bar.L, dir: 1, flip: false, first: false }); } strip(REST + bar.L); mill.setGap(bar.h, true); } else { lay(hs); mill.setGap(hs.length > 1 ? hs.at(-1) * mm : OPEN, true); } }

  const VIEW = { slab: cam([-1.75, 1.95, 0.35], [-4.55, 1.0, -3.2], 43, 2.6), bite: cam([-1.72, 1.78, -2.86], [-0.05, 1.03, -3.34], 40, 3), exit: cam([1.95, 1.85, -2.72], [0.16, 0.97, -3.34], 42, 2.2), wide: cam([0.35, 3.3, 1.25], [0.1, 1.2, -3.2], 52, 2.4), shear: cam([6.2, 2.35, 0.25], [4.25, 0.9, -2.95], 45, 2.8), lot: cam([3.4, 3.0, 2.0], [1.1, 0.85, -3.2], 52, 2) };
  function cam(p, l, fov, k) { return { pos: V(...p), at: V(...l), fov, k }; }

  // ---------- рух ----------
  const anim = (steps, done) => { tl = timeline(steps, () => { tl = null; done?.(); }); }, once = f => { let on = true; return u => { if (on) { on = false; f(u); } }; };
  /** Сляб із печі до валків, k – прискорення */
  const deliver = (T, k = 1) => { const L0 = job.spec.L0 * mm, from = 6.155 - L0, h = job.spec.h0 * mm, b = job.spec.b0 * mm; let open = false; return [
    [0.7 / k, u => { if (!open) { open = true; mill.door(1); audio.door(); metal.mesh.visible = false; } if (u > 0.5 && !metal.mesh.visible) { bar = { h, b, L: L0, dir: 1 }; metal.pass({ hin: h, hout: h, bin: b, bout: b, L: L0, dir: 1, flip: false, first: true }); metal.setT(T); metal.set(-from); metal.mesh.visible = true; } }],
    [2.1 / k, u => { mill.table(u < 1 ? 1.7 * k : 0); metal.set(-from + (from - REST) * ease(u)); if (u > 0.75) mill.door(0); }]]; };
  /** Прохід до товщини h1. o: { k – прискорення, quick, view, onEnd }. Повертає кроки часу */
  function passSteps(hs, h1, o = {}) {
    const k = o.k ?? 1, s = state(hs), r = rollPass(job, rollAll(job, sel.T, hs).end, h1), dir = s.n % 2 ? -1 : 1, near = gapAt(s.n, s.len), fail = r.fail, geo = { hin: s.h * mm, hout: h1 * mm, bin: s.b * mm, bout: r.next.b * mm, L: s.len, dir, flip: s.n % 2 === 1, first: !s.n }, T0 = r.pass.T, T1 = r.pass.Tout ?? T0; let m = null, bang = false, cold = 0;
    const begin = once(() => { mill.setGap(h1 * mm); audio.click(); }), go = once(() => { m = metal.pass(geo); metal.set(-near); metal.setT(T0); mill.roll(dir * V0 * k); mill.table(dir * V0 * k); audio.mill(fail ? 1 : geo.L * geo.hin / geo.hout / V0 / k); if (!fail) screen(`${num(r.pass.P / 1e3)} ${L(P.kW)}`, `${num(r.pass.F / 1e6, 2)} ${L(UI.MN)}`); });
    const gapT = Math.max(0.25, Math.abs(mill.gap - h1 * mm) / 0.045 + 0.1) / (k > 1 ? 1.4 : 1), out = [[gapT, begin], [near / V0 / k, u => { go(); metal.set(-near * (1 - u)); }]];
    if (!fail) {
      const Lout = geo.L * geo.hin * geo.bin / (geo.hout * geo.bout), far = gapAt(s.n + 1, Lout), D = (Lout + far) / V0 / k; let flake = 0;
      out.push([D, u => { const X = u * (Lout + far); metal.set(u * metal.after(far)); metal.setT(T0 + (T1 - T0) * u); if (u * D > flake && X < Lout) { flake += 0.05; fx.flakes(-dir * 0.09, AT.y + geo.hin * 0.5, AT.z + (Math.random() - 0.5) * geo.bin, s.n ? 1 : 4, 0.05, 1.3); if (Math.random() < 0.35) fx.steam(dir * 0.3, AT.y + 0.1, AT.z, 0.07, 0.5); } if (u >= 1) { mill.table(0); mill.roll(0); } }]);
      out.push([0.25 / k, once(() => { bar = { h: geo.hout, b: geo.bout, L: Lout, dir }; })]);
    } else if (fail === 'rlNoBite') out.push([2.2, u => { const w = Math.sin(u * 34); metal.set(0.004 * Math.max(0, w) - 0.012 * Math.max(0, -w)); if (Math.random() < 0.3) fx.sparks(-0.12, AT.y + geo.hin, AT.z + (Math.random() - 0.5) * 0.15, 3, 0.5, 0.8); if (u >= 1) { mill.roll(0); mill.table(0); } }]);
    else { const stop = fail === 'rlStall' ? 0.34 : 0.13, D = fail === 'rlStall' ? 1.5 : 0.32; out.push([D, u => { const q = fail === 'rlStall' ? 1 - (1 - u) ** 2.2 : u; metal.set(m.tau[16] * Math.min(1, q * 4) + stop * q); if (fail === 'rlStall') { mill.roll(dir * V0 * (1 - u)); mill.table(dir * V0 * (1 - u)); } else if (u >= 1 && !bang) { bang = true; mill.kick(0.014); mill.roll(0, true); mill.table(0); audio.hit(0.9, 700); shell.shake(0.02); fx.dust(0, AT.y + 1.2, AT.z + 0.5); } if (u >= 1) { mill.roll(0); mill.table(0); } }], [1.0, u => { cold = u; metal.setT(T0 - 160 * u); if (Math.random() < 0.2) fx.smoke(-dir * 0.3, AT.y + 0.1, AT.z, 0.1); }]); }
    return { steps: out, r };
  }

  // ---------- станції ----------
  const none = new THREE.Group(), station = (op, x, click, c, extra) => ({ op, group: none, stand: { x, z: 0.12, heading: 0 }, collider: null, click, cam: c, castAll: true, ownFocus: true, update() {}, dispose() {}, close() { U = null; }, ...extra });
  const speak = (text, kind = 'good') => { if (!U) return; U.say.className = 'pl-warn ' + kind; U.say.textContent = text; }, open = op => { const { body, foot } = ui.panel(op), say = el('p', 'pl-warn', ''); say.setAttribute('role', 'status'); U = { body, foot, say }; return U; };
  const D = AT.desks.map(q => q[0]), STAND = { x: 0, z: AT.z, hx: 1.1, hz: 1.2, h: 3.2 }, OVEN = { x: -5.7, z: AT.z, hx: 1.5, hz: 1.6, h: 3 }, SHEAR = { x: 4.4, z: AT.z, hx: 1.3, hz: 1, h: 2.4 };

  /** Пульт кліті: спільний для першого проходу й решти */
  function openStand(self, op) {
    const h = open(op), one = op === 'bite'; self.cam = one ? VIEW.bite : VIEW.wide; if (one) dh = TERMS.dh; rest(); let hs = [...sel.hs], shot = null;
    const fig = ui.figure(P.figure), tab = el('table', 'pl-truth pl-passes'), left = () => hs.at(-1) - job.spec.h1, rows = (upto = hs) => { const q = upto.length > 1 ? rollAll(job, sel.T, upto) : { passes: [] }; tab.hidden = !q.passes.length; tab.innerHTML = passTable(q.passes, LIMIT, q.fail?.pass ?? 0); };
    const cur = () => rollPass(job, rollAll(job, sel.T, hs).end, hs.at(-1) - dh).pass, plot = () => { const p = cur(), a = angles(job, dh, p.T); drawGap(fig.canvas, { h0: hs.at(-1), dh, D: TERMS.D, T: p.T, ...a }, innerHeight < 760 ? 140 : 168); if (!tl) mill.setGap((hs.at(-1) - dh) * mm); };
    let ctl = null; const slot = el('div'); function slider() { const max = Math.min(28, left()); dh = Math.min(dh, max); ctl = ui.slider({ label: P.dh, min: 1, max, step: 1, value: dh, unit: UI.mm, onInput: v => { dh = v; h.say.textContent = ''; if (go.dataset.k !== 'roll') ready(); plot(); } }); ctl.querySelector('input').disabled = max < 2; slot.replaceChildren(ctl); }
    const foot = (...b) => { h.foot.replaceChildren(h.say, ...b); b.at(-1)?.focus({ preventScroll: true }); }, go = btn(L(P.roll), () => roll(), 'main'); go.dataset.k = 'roll'; const ready = () => { foot(go); };
    function roll() {
      const h1 = hs.at(-1) - dh, { steps, r } = passSteps(hs, h1); shot = [...hs, h1]; ctl.disable(true); go.disabled = true; speak(L(fill(P.rolling, { n: hs.length })), 'tip'); trials += r.fail ? 1 : 0; const last = thin(job, shot), prev = hs.length > 1 ? rollAll(job, sel.T, hs).passes.at(-1) : null, p = r.pass, tell = one ? [r.fail === 'rlStall' ? 'bite.power' : 'bite.radius', ...(r.fail ? [] : ['bite.power'])] : r.fail ? [] : [...(prev && p.dh <= prev.dh && p.F > prev.F * 1.02 ? ['passes.thin'] : []), ...(last ? ['passes.length'] : []), ...(p.F > 1e6 ? ['passes.flat'] : []), 'passes.chill']; notes.plan(op, tell);
      if (one && !r.fail) { const q = steps.pop(); steps.push([q[0], u => { self.cam = VIEW.exit; q[1](u); }]); }
      anim(steps, () => { tell.forEach(id => notes.at(id, 0.2)); ctl.disable(false); go.disabled = false; rows(shot); if (r.fail) return failed(r); hs = shot; sel.hs = [...hs]; save(); after(r); });
    }
    function failed(r) {
      save(); const bad = dh;
      speak(L(fill(failText(r.fail), Object.fromEntries(Object.entries(failVars(job, r)).map(([k, v]) => [k, num(+v, String(v).includes('.') ? 1 : 0)])))), ''); const slip = r.fail === 'rlNoBite';
      const b = btn(L(slip ? P.less : P.fresh), () => { b.disabled = true; h.say.textContent = ''; if (dh === bad) { dh = calmer(hs, bad); slider(); } ctl.disable(true); const back = slip ? [[0.7, u => { mill.table(-1); metal.set(-gapAt(hs.length - 1, bar.L) * ease(u)); if (u >= 1) mill.table(0); }]] : [...retreat(), ...replay()]; anim(back, () => { ctl.disable(false); rows(); lay(hs); plot(); foot(go); }); }, 'main'); foot(b);
    }
    /** Зіпсований сляб відвозять, новий іде з печі й проходить уже знайдені проходи швидше */
    const retreat = () => { return [[0.9, u => { mill.setGap(OPEN); mill.table(-1.6); mill.roll(0); if (u > 0.3) { const q = (u - 0.3) / 0.7; metal.mesh.position.x = -5.2 * ease(q); } if (u >= 1) { mill.table(0); metal.mesh.visible = false; metal.mesh.position.x = 0; } }]]; };
    const replay = () => { const out = [...deliver(sel.T, 1.5)]; for (let i = 1; i < hs.length; i++) { const pre = hs.slice(0, i), q = passSteps(pre, hs[i], { k: 2.6 }); out.push(...q.steps); } return out; };
    function after() {
      if (one) { const b = btn(L(P.next), () => finish('bite', { dh: job.spec.h0 - hs.at(-1) }), 'main'); speak(L(fill(P.bitten, { h0: num(job.spec.h0), h1: num(hs.at(-1)) }))); slot.replaceChildren(); return foot(b); }
      if (!thin(job, hs)) { slider(); h.say.textContent = ''; lay(hs); plot(); return foot(go); }
      slot.replaceChildren(); fig.hidden = true; if (atShears(hs)) { speak(L(fill(P.ready, { h: num(job.spec.h1) }))); return foot(btn(L(P.next), judge, 'main')); }
      speak(L(fill(P.wrongSide, { h: num(job.spec.h1) })), 'tip'); foot(btn(L(P.idle), e => { e.currentTarget.disabled = true; const Lb = bar.L, way = Lb + REST + gapAt(0, Lb); anim([[0.7, () => mill.setGap(OPEN)], [way / 1.6, u => { strip(REST + Lb - way * (1 - u)); mill.table(u < 1 ? 1.6 : 0); mill.roll(u < 1 ? 1.6 : 0); }]], () => { sel.idle = true; save(); judge(); }); }, 'main'));
    }
    function judge() { h.foot.replaceChildren(h.say); res = rollResult(job, sel.T, sel.hs); verdict(); }
    if (one) h.body.append(el('p', 'pl-hint', esc(L(fill(P.aim, { h0: job.spec.h0, h1: job.spec.h1 }))))); h.body.append(slot, ...(!one && innerWidth <= 900 ? [tab, fig] : [fig, tab])); rows(); if (thin(job, hs) || (one && hs.length > 1)) { fig.hidden = true; if (one) { self.cam = VIEW.exit; after(); } else if (sel.idle || atShears(hs)) judge(); else after(); return; } slider(); plot(); foot(go); if (hs.length === 1) mill.setGap((hs.at(-1) - dh) * mm);
  }

  const S = [
    station('slab', D[0], OVEN, VIEW.slab, {
      open() {
        const h = open('slab'); sel.heated = false; sel.hs = [job.spec.h0]; sel.idle = false; rest(); mill.fire(sel.T); const kv = ui.kv([[P.resist, ''], [P.lost, ''], [P.limit, '']]), dd = kv.querySelectorAll('dd'), show = () => { const q = heatOf(job, sel.T); dd[0].textContent = `${num(q.resist)} ${L(P.MPa)}`; dd[1].textContent = `${num(q.scaleKg, 1)} ${L(UI.kg)}`; dd[2].textContent = `${q.max} °C`; mill.fire(sel.T); screen(`${sel.T} °C`); };
        const sl = ui.slider({ label: P.temp, ...TERMS.heat, value: sel.T, unit: P.deg, onInput: v => { sel.T = v; show(); } }), go = btn(L(P.heat), () => {
          sl.disable(true); go.disabled = true; speak(L(P.heating), 'tip'); audio.roar(); anim([[2.4, u => screen(`${Math.round(20 + (sel.T - 20) * (1 - (1 - u) ** 2.4))} °C`)], [0.3, once(() => speak(L(fill(P.heated, { T: sel.T }))))], ...deliver(sel.T)], () => { sel.heated = true; const b = btn(L(P.out), () => finish('slab', { T: sel.T }), 'main'); h.foot.replaceChildren(h.say, b); b.focus({ preventScroll: true }); });
        }, 'main'); h.body.append(sl, kv); h.foot.append(h.say, go); show(); go.focus({ preventScroll: true });
      }, close() { U = null; }
    }),
    station('bite', D[1], STAND, VIEW.bite, { open() { openStand(this, 'bite'); }, close() { U = null; this.cam = VIEW.bite; } }),
    station('passes', D[1], STAND, VIEW.wide, { open() { openStand(this, 'passes'); }, close() { U = null; this.cam = VIEW.wide; } }),
    station('shear', D[2], SHEAR, VIEW.shear, {
      open() {
        const h = open('shear'), s = job.spec, c = cuts(job, res ??= rollResult(job, sel.T, sel.hs)); rest(); const size = (...a) => a.map(v => (typeof v === 'number' ? num(v) : v)).join(' × ') + ` ${L(UI.mm)}`; let n = null;
        const kv = ui.kv([[P.was, size(s.h0, s.b0, s.L0)], [P.now, size(s.h1, Math.round(res.b), '?')]]), dd = kv.querySelectorAll('dd'), ask = el('h3', 'pl-ask', esc(L(fill(P.ask, { l: num(s.L1 / 1000, s.L1 % 1000 ? 1 : 0) })))), opts = () => ui.segmented(P.pick, CUTS.map(k => ({ id: k, name: { uk: String(k), en: String(k), de: String(k) } })), n, v => { n = v; go.disabled = false; h.say.textContent = ''; }); let seg = opts(); const go = btn(L(P.cut), () => cut(), 'main'); go.disabled = true;
        function cut() {
          const v = cutVerdict(job, res, n); rest(); seg.disable(true); go.disabled = true; h.say.textContent = ''; trials += v.key === 'ok' ? 0 : 1; const head = c.crop / 2 * mm, Lb = c.L * mm; let rem = Lb, T = metal.state.T; const steps = [], lead0 = metal.state.lead;
          const push = (L1, i) => { steps.push([Math.max(0.3, L1 / 1.7), u => { const from = i < 0 ? lead0 : AT.shear, to = AT.shear + L1; mill.table(u < 1 ? 1.7 : 0); strip(from + (to - from) * ease(u), rem); }], [0.16, u => { blade(u); if (u >= 1) { rem -= L1; strip(AT.shear, Math.max(0.004, rem)); audio.stamp(); pieces.push({ x: AT.shear + L1 / 2, z: 0, y: AT.y, L: L1, T, h: bar.h, b: bar.b, crop: i < 0 }); mill.pieces(pieces); } }], i < 0 ? [0.3, u => { blade(1 - u); const p = pieces.at(-1); p.y = AT.y - 0.72 * u * u; p.x = AT.shear + 0.04 + 0.14 * u; p.r = -1.2 * u; mill.pieces(pieces); }] : [0.42, u => { blade(1 - u); const p = pieces.at(-1), e = ease(u); p.x = AT.shear + L1 / 2 + (4.91 - AT.shear - L1 / 2) * e; p.z = u > 0.4 ? (0.56 + i * Math.max(0.225, bar.b + 0.024)) * ease((u - 0.4) / 0.6) : 0; p.y = AT.y + (u > 0.4 ? 0.02 : 0); mill.pieces(pieces); }]); };
          push(head, -1); for (let i = 0; i < n; i++) { const L1 = Math.min(s.L1 * mm, Math.max(0.05, Lb - head * 2 - i * s.L1 * mm)); if (Lb - head * 2 - i * s.L1 * mm <= 0) break; push(L1, i); } notes.plan('shear'); let told = false; steps.push([0.1, () => { if (!told) { told = true; notes.at('shear.hot'); } }]);
          anim(steps, () => { mill.table(0); dd[1].textContent = size(s.h1, Math.round(res.b), Math.round(c.L)); const q = { L: num(c.L / 1000, 2), n, lost: num((v.lost ?? 0) / 1000, 1), last: num((v.last ?? 0) / 1000, 2) }; speak(L(fill(P[v.key], q)), v.key === 'ok' ? 'good' : ''); if (v.key !== 'ok') { save(); seg.replaceWith(seg = opts()); go.disabled = true; return; } sel.cut = n; const b = btn(L(P.next), () => finish('shear', { n }), 'main'); seg.remove(); ask.remove(); h.foot.replaceChildren(h.say, b); b.focus({ preventScroll: true }); });
        }
        const blade = u => { mill.blade.position.y = AT.y + 0.16 - 0.15 * u; }; h.body.append(kv, ask, seg); h.foot.append(h.say, go); seg.querySelector('button')?.focus({ preventScroll: true });
      }, close() { U = null; mill.blade.position.y = AT.y + 0.16; }
    }),
    station('lot', D[1], STAND, VIEW.lot, {
      open() {
        const h = open('lot'), s = job.spec, r = res ??= rollResult(job, sel.T, sel.hs), n = slabsOf(job, r); rest(); const tab = el('table', 'pl-truth pl-passes'); tab.innerHTML = passTable(r.passes, LIMIT); const kv = ui.kv([[P.gauge, `${num(s.h1, 1)} ${L(UI.mm)}`], [P.width, `${num(r.b)} ${L(UI.mm)}`], [DOC.slabs, num(n)], [P.made, `0 / ${s.count}`]]), dd = kv.querySelectorAll('dd');
        const go = btn(L(P.batch), () => {
          go.disabled = true; speak(L(P.run), 'tip'); audio.roar(); notes.plan('lot'); notes.at('lot.crown', 1.2); notes.at('lot.quarto', 1.2); const steps = [], hs = sel.hs; let total = 0; for (let q = 0; q < 2; q++) { steps.push(...deliver(sel.T, 2.2)); for (let i = 1; i < hs.length; i++) steps.push(...passSteps(hs.slice(0, i), hs[i], { k: 3 }).steps); } total = steps.reduce((a, x) => a + x[0], 0); let t0 = 0;
          const put = u => { dd[3].textContent = `${Math.round(s.count * Math.min(1, u))} / ${s.count}`; }; anim(steps.map(([d, f]) => { const a = t0; t0 += d; return [d, u => { f(u); put((a + d * u) / total); }]; }), () => { put(1); flow.record('lot', { slabs: n }, { quality: 100, scrap: false, defects: [] }); flow.accept(); save(); ui.setRoute(flow.steps, flow.index); shell.leaveStation(true); final(); });
        }, 'main'); h.body.append(kv, tab); h.foot.append(h.say, go); go.focus({ preventScroll: true });
      }
    })
  ];

  // ---------- хід робіт ----------
  const save = () => onStep?.(packState('roll', job, flow, { sel, trials })), slim = r => { const { passes, ...o } = r; return { ...o, passes: passes.map(p => ({ h: p.hout, F: Math.round(p.F / 1e4) / 100, P: Math.round(p.P / 1e3), T: Math.round(p.T) })) }; };
  const screen = (a, b = '') => mill.screen((x, w, h) => { x.textAlign = 'center'; x.fillStyle = '#ffb648'; x.font = '700 96px "Helvetica Neue",Arial'; x.fillText(a, w / 2, h / 2 + (b ? 6 : 32), w - 40); x.fillStyle = '#9fb3ad'; x.font = '400 36px "Helvetica Neue",Arial'; x.fillText(b, w / 2, h / 2 + 74, w - 40); });
  function finish(op, params, r = { quality: 100, scrap: false, defects: [] }) { flow.record(op, params, r); flow.accept(); shell.leaveStation(true); ui.setRoute(flow.steps, flow.index); save(); if (!flow.finished) shell.go(flow.current); }
  function back(op) { ui.closeReview(); flow.back(op); finished = null; res = null; sel.idle = false; sel.cut = null; sel.hs = [job.spec.h0]; if (op === 'slab') sel.heated = false; shell.leaveStation(true); rest(); ui.setRoute(flow.steps, flow.index); save(); shell.go(op); }
  const redo = (r, main) => { const q = repairs(r), a = []; if (q.slab) a.push('slab'); if (q.bite || !a.length) a.push('bite'); return a.map((op, i) => btn(L(op === 'slab' ? P.reheat : P.again), () => back(op), main && !i ? 'main' : '')); };
  function verdict() {
    bus?.emit('plant:op', { jobId: job.id, op: 'roll', params: { T: sel.T, hs: [...sel.hs] }, res: slim(res) }); const bad = rejected(res), fine = res.quality >= 90, ok = btn(L(P.accept), () => { ui.closeReview(); finish('passes', { T: sel.T, hs: [...sel.hs] }, slim(res)); }, fine ? 'main' : ''), b = redo(res, !fine);
    ui.review({ title: L(P.title), res, stamp: bad ? 'bad' : null, facts: [[P.count, num(res.passes.length)], [P.end, `${Math.round(res.Tend)} °C`], [P.maxF, `${num(res.Fpeak / 1e6, 2)} ${L(UI.MN)}`], [P.maxP, `${num(res.Ppeak / 1e3)} ${L(P.kW)}`]], buttons: bad ? b : fine ? [ok, ...b] : [...b, ok] });
  }
  function final() {
    res ??= rollResult(job, sel.T, sel.hs); finished = summary(flow.steps.filter(s => s.op === 'passes')); finished.quality = res.quality; const bad = rejected(res), out = btn(L(UI.exitBtn), leave, bad ? '' : 'main'), sheet = btn(L(DOC.sheet), () => protocol(() => final()));
    audio.stamp(); ui.closePanel(); ui.review({ title: L(UI.final), res: { ...res, defects: finished.defects }, stamp: bad ? 'bad' : finished.defects.length ? 'note' : 'ok', lead: L(bad ? UI.finalBad : UI.finalGood), facts: [[P.made, `${job.spec.count} ${L(P.pcs)}`]], buttons: [...(finished.defects.length ? redo(res, bad) : []), sheet, out] });
  }
  function leave() { ui.closeDoc(true); ui.closeReview(); done(); bus?.emit('plant:exit'); }
  function done() { if (sent || !finished) return; sent = true; const attempts = 1 + trials; bus?.emit('plant:done', { jobId: job.id, ops: [{ op: 'roll', params: { T: sel.T, hs: [...sel.hs] }, res: finished, attempts }], quality: finished.quality, scrap: finished.scrap, defects: finished.defects, attempts }); }

  // ---------- документи ----------
  const low = s => (getLang() === 'de' ? s : s[0].toLowerCase() + s.slice(1)), dims = (a, b, c) => L(fill(DOC.size, { a: num(a), b: num(b), c: num(c) }));
  function protocol(onClose) {
    const s = job.spec, c = cuts(job, res), rows = [[DOC.heat, L(fill(DOC.heatText, { T: sel.T, kg: num(res.scaleKg, 1) }))], [DOC.slab, dims(s.h0, s.b0, s.L0)], [DOC.bar, dims(s.h1, res.b, s.L1)], [P.end, `${Math.round(res.Tend)} °C`], [DOC.slabs, num(slabsOf(job, res))], [UI.quality, `${res.quality} / 100`]];
    ui.doc(`<h2>${esc(L(DOC.sheet))}: ${esc(low(L(job.title)))}</h2><div class="two"><dl class="pl-block pl-sheet">${rows.map(([k, x]) => `<dt>${esc(L(k))}</dt><dd>${esc(x)}</dd>`).join('')}</dl><div><h3>${esc(L(DOC.schedule))}</h3><table class="pl-truth pl-passes paper">${passTable(res.passes, LIMIT)}</table><p>${esc(L(fill(DOC.limits, { F: num(LIMIT.Fmax / 1e6), P: num(LIMIT.Pmax / 1e3) })))}</p></div></div>`, [btn(L(UI.close), () => ui.closeDoc(), 'main')], onClose);
  }
  function drawing(first) {
    const s = job.spec, m = MATERIALS[job.material], rows = [[UI.material, L(m.name)], [UI.mass, `${num(stripKg(job), 1)} ${L(UI.kg)}`], [DOC.count, `${s.count} ${L(P.pcs)}`]], reqs = [L(fill(DOC.reqSize, { h: s.h1, b: s.b1, l: s.L1 })), L(fill(DOC.reqHeat, { T: m.forge.Tmax })), L(fill(DOC.reqEnd, { T: m.forge.Tmin })), L(UI.noFold)], close = first ? () => shell.go(flow.current) : null;
    const pass = btn(L(UI.passport), () => { ui.closeDoc(true); ui.passport(job.material, { section: job.spec.h1 }, () => drawing(first)); });
    ui.doc(`<div class="two"><div>${barSvg(s)}</div><div style="display:flex;flex-direction:column;gap:14px"><h2>${esc(L(job.title))}</h2><dl class="pl-block">${rows.map(([k, v]) => `<dt>${esc(L(k))}</dt><dd>${esc(v)}</dd>`).join('')}</dl><div><h3>${esc(L(UI.requirements))}</h3><ol class="pl-req">${reqs.map(r => `<li>${esc(r)}</li>`).join('')}</ol></div></div></div>`, [pass, btn(L(first ? UI.toWork : UI.close), () => ui.closeDoc(), 'main')], close, 0, !!first);
  }
  const ui = createUi(uiRoot, { action: () => shell.action(), escape: () => shell.escape(), exit: () => (ui.reviewOpen && flow?.finished ? leave() : shell.exit()), go: op => { if (!shell.paused() && !shell.active?.busy()) { shell.leaveStation(true); shell.go(op); } }, drawing: () => drawing(false), passport: cb => ui.passport(job.material, { section: job.spec.h1 }, typeof cb === 'function' ? cb : null) }, NAMES);
  const notes = createNotes({ show: n => ui.fact(n), bus });
  for (const s of S) s.busy = () => !!tl;
  const shell = createShell({ renderer, uiRoot, scene, camera, worker, audio, ui, stations: S, bounds: { ...HALL, z0: -1.6 }, gate: { x: 0, z: HALL.z1 - 1.4 }, target: () => (flow && !flow.finished ? flow.current : null), finished: () => !!flow?.finished, foreign: op => ui.card(op), name: op => NAMES.station[op],
    path: (w, s) => [{ x: s.stand.x, z: Math.max(1.6, Math.min(w.z, 5)) }, { x: s.stand.x, z: s.stand.z }], atExit() { if (flow.finished) return final(); save(); bus?.emit('plant:exit'); }, walls: [{ x: 0, z: AT.rail, hx: 7.5, hz: 0.12 }, ...AT.desks.map(([x, z]) => ({ x, z, hx: 0.36, hz: 0.24 }))] });
  function update(dt, input = NONE) {
    if (!shell.on) return; const v = shell.begin(dt, input); if (!shell.on || v == null) return; const a = shell.active; tl?.(dt);
    for (const p of pieces) p.T = Math.max(20, p.T - 9 * dt); if (pieces.length) mill.pieces(pieces); mill.update(dt); fx.update(dt, shell.height, shell.fov, shell.viewH);
    notes.tick(dt); worker.setEars(!!a && a.op !== 'slab'); worker.reach(...(a ? [[-0.16, -0.26, -0.42], [0.16, -0.26, -0.42]] : [null, null])); worker.update(dt, v); shell.step(v); shell.stationsUpdate(dt, input); ui.tickFact(dt); shell.lod(); shed.update(dt, a ? shell.look : worker.root.position); shell.camera(dt); shell.guide(); if (!shell.active) ui.setGoal('');
  }
  const warm = prepare({ renderer, scene, camera, quality, ready: mill.ready }); ui.hold(warm.done);
  return {
    scene, camera, update,
    enter({ job: j, resume, onStep: cb = null, notes: tell = true, seen = null }) {
      onStep = cb; const same = job && flow && !sent && job.id === j.id && resume !== null; notes.start({ notes: tell, seen, fresh: !same }); let first = false;
      if (!same) { job = normalizeJob(j); flow = createFlow({ ops: OPS }); sel = free(); res = null; trials = 0; sent = false; finished = null; first = !fits(resume, 'roll', job, OPS); if (!first) { flow = createFlow({ ops: OPS }, resume); sel = { ...free(), ...resume.sel }; trials = resume.trials ?? 0; } }
      mill.units(getLang() === 'en' ? '.' : ',', L(UI.mm)); rest(); screen('400', getLang() === 'uk' ? 'ДУО' : 'DUO'); shell.start(); ui.setTools(); ui.setRoute(flow.steps, flow.index); update(0.001, NONE); if (first) return drawing(true); if (flow.finished) final(); else shell.go(flow.current);
    },
    leave() { tl = null; shell.stop(); ui.closeFact(); }, setNotes(v) { notes.on = v; if (!v) ui.closeFact(); },
    debug: { job: () => job, get state() { return { active: shell.active?.op ?? null, target: flow?.current ?? null, sel, res, trials, busy: !!tl, steps: flow?.steps }; }, go: op => shell.go(op), open: op => shell.openStation(shell.find(op)), stations: S, worker, ui, scene, mill, shell, VIEW, camera },
    dispose() { this.leave(); warm.stop(); shell.dispose(); worker.dispose(); mill.dispose(); fx.dispose(); shed.dispose(); audio.dispose(); ui.dispose(); env.dispose(); kit.dispose(); }
  };
}
