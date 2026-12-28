// Кривошипний штампувальний прес: розріз штампа, метал заповнює рівчак за результатом simulateDieForging, графік зусилля.
import * as THREE from 'three';
import { label } from '../build.js';
import { createDieWork, shadeInside } from '../diework.js';
import DIEPRESS from '../models/diepress.js';
import { createBase, ease, clamp01 } from './base.js';
import { DIE, UI } from '../texts.js';
import { L, fill } from '../i18n.js';
import { simulateDieForging, DIE_PARTS, DIE_PRESSES } from '../sim.js';
import { cavity } from '../diefill.js';
import { MATERIALS } from '../../ported/sim/materials.js';
import { lineChart, COOL } from '../charts.js';
import { btn, el, num } from '../ui.js';

const YP = 0.99, ZD = 0.55, OPEN = 0.3;
export function createDiePress(ctx, place) {
  const S = createBase(ctx, { op: 'die', ...place, hw: 1.65, hd: 1.35, stand: [-0.62, 1.75], cam: { pos: [0.34, 1.36, 1.24], at: [0, 1.02, ZD], fov: 33 } }), g = S.group;
  // модель (dev/plant_models/diepress.py): станина, стіл і штамповий блок; рухомі – повзун і маховик. Самі штампи будуються нижче з профілю рівчака
  const slide = new THREE.Group(), wheel = new THREE.Group(); slide.position.set(0, YP, ZD - 0.2); wheel.position.set(1.72, 5.05, -0.2); g.add(slide, wheel);
  ctx.loadModel(DIEPRESS, { scale: 4, bump: 0.00008, rough: 0.12 }).then(M => { if (!M) return; M.mat.roughness = 1.1; shadeInside(M.mat, g); for (const [o, k] of [[g, 'base'], [slide, 'slide'], [wheel, 'wheel']]) { const q = new THREE.Mesh(M.geo[k], M.mat); q.castShadow = q.receiveShadow = true; o.add(q); } });
  const plate = label(0.82, 0.2, (x, w, h) => { x.fillStyle = '#e8ece6'; x.fillRect(0, 0, w, h); x.fillStyle = '#20323c'; x.textAlign = 'center'; x.font = `700 ${h * 0.52}px "Helvetica Neue",Arial`; x.fillText('25 / 40 МН', w / 2, h * 0.68); }); plate.position.set(0, 5.0, 1.104); g.add(plate);
  const W = createDieWork({ kit: ctx.kit, quality: ctx.quality, g, slide, y: YP, z: ZD }), { work, whole, billet, setMetal } = W, dies = () => W.dies(part, flashT);
  let part = null, flashT = 1.6;
  let ui = null, tl = null, mass = 0, press = 'crank25', gapNow = OPEN, res = null, heat = 20, chart = null;
  const setGap = v => { gapNow = v; slide.position.y = YP + v; }; setGap(OPEN);
  const rho = () => MATERIALS[ctx.job().material].rho * 1e-9;
  function preview() { const V = mass / rho(), d = part.D * 0.62; billet.shape(d, V / (Math.PI * d * d / 4), 0); billet.setScale(0.5); whole.position.set(0, YP + cavity(part, 0, flashT)[1] / 1000 + 0.002, ZD); }
  function plot(upto) {
    if (!chart) return; const F = DIE_PRESSES[press].F / 1e6, cv = res?.curve ?? []; lineChart(chart.canvas, { h: 158, x: [0, res ? Math.max(1, cv.at(-1).s) : 50], y: [0, Math.max(F * 1.12, 28)], refs: [{ y: F, label: fill(DIE.limit, { F }), left: true }], series: [{ color: COOL, data: cv.map(q => ({ x: q.s, y: q.F / 1e6 })) }], upto, tipX: x => `${num(x, 1)} ${L(UI.mm)}`, yFmt: y => `${num(y, 1)} ${L(UI.MN)}` });
  }
  const run = () => { const q = ctx.piece(); return simulateDieForging({ material: q.material, part: ctx.job().spec.part, T0: q.Tsim ?? q.T, stockMassKg: mass, flashT, press, transfer: ctx.job().tune?.transfer }); };
  /** Лабораторія відкрила прогноз: сила й заповнення ще до ходу – та сама модель, округлено */
  function forecast() { if (!ui || res || !ctx.hint('forecastDie')) return; const r = run(); ui.ahead(r); }
  function go() {
    const q = ctx.piece(), T0 = q.Tsim ?? q.T; ui.lock(true); res = run();
    const V = (mass - (res.burnOffKg ?? 0)) / rho(), d = part.D * 0.62, h0 = V / (Math.PI * d * d / 4), g0 = h0 - (cavity(part, 0, flashT)[0] - cavity(part, 0, flashT)[1]), sEnd = res.curve.at(-1).s, full = res.stalled ? Math.max(sEnd / 0.9, sEnd + 2) : sEnd;
    // факти про заповнений рівчак – лише коли він справді заповнився
    const good = !res.stalled && !res.scrap && res.fill > 0.97; ctx.notes.plan('die', good ? undefined : []);
    ctx.worker.setCarry(true); whole.visible = true; heat = q.T; const zA = ZD + 0.75, yW = whole.position.y; let cur = -1;
    tl = ctx.timeline([
      [0.7, u => { const k = ease(u); whole.position.z = zA + (ZD - zA) * k; whole.position.y = yW + 0.08 * (1 - k); }],
      [0.35, u => { ctx.worker.setCarry(false); setGap(OPEN + (g0 / 1000 + 0.03 - OPEN) * ease(u)); if (u > 0.9 && cur < 0) { cur = 0; ctx.audio.press(); } }],
      [2.6, u => {
        whole.visible = false; work.visible = true; const s = sEnd * (1 - (1 - u) ** 1.6), arr = res.curve; while (cur < arr.length - 1 && arr[cur].s < s) cur++; const c = arr[cur], gap = Math.max(0, g0 * (1 - s / full)); heat = c.T; setGap(gap / 1000); setMetal(gap, c.fill, V); plot(s);
        ui.live(c); if (c.F > 0.6 * res.Fpeak && u > 0.5) ctx.notes.at('die.force', 0); if (Math.random() < 0.3) { const w = S.world(0, YP, ZD); ctx.fx.sparks(w.x, w.y, w.z, 1 + 5 * u * u, 0.4 + u * 0.5, 0.8); ctx.fx.smoke(w.x, w.y + 0.05, w.z, 0.07); } if (u > 0.93) ctx.shake(0.012);
      }],
      [0.25, () => {}],
      [0.8, u => { setGap(gapNow + (OPEN - gapNow) * ease(u) * 0.35); if (u > 0.5) ['die.flash', 'die.fibre', 'die.draft'].forEach(id => ctx.notes.at(id, 0.1)); if (u >= 1) setGap(OPEN); }]
    ], () => { tl = null; plot(); q.T = res.Tend; const s = ctx.job().spec; ctx.complete('die', { stockMassKg: mass, flashT, press, T0: Math.round(T0) }, res, { title: `${L(DIE.fill)}: ${num(res.fill * 100, res.fill < 0.999 ? 1 : 0)} %`, facts: [[DIE.peak, `${num(res.Fpeak / 1e6, 1)} ${L(UI.MN)}`], [DIE.flashOut, `${num(res.flashKg, 2)} ${L(UI.kg)}`], [DIE.tEnd, `${Math.round(res.Tend)} °C`]] }); });
  }
  return Object.assign(S, {
    open() {
      const was = part, own = ctx.job().tune?.presses; part = DIE_PARTS[ctx.job().spec.part] ?? DIE_PARTS.gear; if (part !== was) mass = 0; if (own && !own.includes(press)) press = own[0]; mass ||= Math.round(part.massKg * 1.02 * 20) / 20; flashT = Math.min(4, Math.max(0.8, flashT)); res = null; ctx.setHeld(false); whole.visible = false; work.visible = false; setGap(OPEN); dies(); preview();
      const { body, foot } = ctx.ui.panel('die'), lo = Math.round(part.massKg * 20) / 20;
      const sm = ctx.ui.slider({ label: DIE.mass, min: lo, max: Math.round(part.massKg * 1.5 * 20) / 20, step: 0.05, value: mass, unit: UI.kg, digits: 2, onInput: v => { mass = v; preview(); forecast(); } }), sf = ctx.ui.slider({ label: DIE.flash, min: 0.8, max: 4, step: 0.1, value: flashT, unit: UI.mm, digits: 1, onInput: v => { flashT = v; dies(); preview(); forecast(); } });
      const sp = ctx.ui.segmented(DIE.press, Object.entries(DIE_PRESSES).filter(([id]) => !own || own.includes(id)).map(([id, q]) => ({ id, name: `${q.F / 1e6} ${L(UI.MN)}` })), press, v => { press = v; plot(); forecast(); });
      chart = ctx.ui.figure(DIE.force); const kv = el('dl', 'pl-kv', `<dt>${L(DIE.fill)}</dt><dd>–</dd><dt>${L(DIE.peak)}</dt><dd>–</dd>`), dd = kv.querySelectorAll('dd'); const cap = el('div', 'pl-cap', L(DIE.ahead)); cap.hidden = !ctx.hint('forecastDie'); body.append(sm, sf, sp, chart, cap, kv, el('p', 'pl-hint', L(fill(DIE.hint, { m: num(part.massKg, 2) }))));
      const b1 = btn(L(DIE.go), () => { if (!tl && !res) go(); }, 'main'); foot.append(b1); let pk = 0; ui = { lock: d => { [sm, sf, sp].forEach(x => x.disable(d)); b1.disabled = d; }, ahead: r => { dd[0].textContent = `≈ ${num(r.fill * 100)} %`; dd[1].textContent = `≈ ${num(r.Fpeak / 1e6)} ${L(UI.MN)}`; }, live: c => { cap.hidden = true; pk = Math.max(pk, c.F); dd[0].textContent = `${num(c.fill * 100)} %`; dd[1].textContent = `${num(pk / 1e6, 1)} ${L(UI.MN)}`; } }; plot(); forecast();
    },
    close() { ui = chart = null; tl = null; work.visible = whole.visible = false; setGap(OPEN); if (!ctx.flowDone('die')) ctx.setHeld(true); ctx.worker.setCarry(ctx.held()); },
    busy: () => !!tl,
    update(dt, t) {
      wheel.rotation.x += dt * 3.2; tl?.(dt); if (ctx.active() !== S.op) return;
      const T = tl || res ? (res && !tl ? ctx.piece().T : heat) : 20; W.setT(T);
      ctx.setHot(S.world(0, YP + 0.05, whole.visible ? whole.position.z : ZD + 0.12), work.visible || whole.visible ? T : 20);
    },
    dispose() { W.dispose(); }
  });
}
