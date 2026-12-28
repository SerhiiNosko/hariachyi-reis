// Гартівна дільниця: шахтна піч, баки з водою й оливою, місце для охолодження на повітрі. Криві – simulateHeatTreat.
import * as THREE from 'three';
import { cyl, label, hotMaterial, glowCss, glowRGB } from '../build.js';
import { createBillet } from '../billet.js';
import { createLiquid } from '../liquid.js';
import QUENCHBAY from '../models/quench.js';
import { createBase, ease, clamp01 } from './base.js';
import { QUENCH, UI } from '../texts.js';
import { L, fill } from '../i18n.js';
import { simulateHeatTreat, HT, DIE_PARTS } from '../sim.js';
import { partGeometry } from '../partmesh.js';
import { MATERIALS } from '../../ported/sim/materials.js';
import { lineChart, fecDiagram, HOT, COOL } from '../charts.js';
import { btn, el, num } from '../ui.js';

const X = { pit: -1.25, water: -0.05, oil: 0.95, air: 1.85 }, Z = 0.5, RIM = 0.92, TOP = 1.42;
export function createQuench(ctx, place) {
  const S = createBase(ctx, { op: 'quench', ...place, hw: 2.45, hd: 1.15, stand: [-2.05, 1.75], cam: { pos: [0.5, 2.3, 3.7], at: [0.2, 0.95, 0.4], fov: 40 } }), g = S.group;
  // модель (dev/plant_models/quench.py): шахтна піч, баки, стелаж, балка; рухомі частини – тельфер, підвіска, лопаті
  const hoist = new THREE.Group(), hang = new THREE.Group(), fan = new THREE.Group(); hoist.position.set(X.pit, 0, Z); fan.position.set(X.air, 1.25, Z - 0.62); g.add(hoist, fan); hoist.add(hang);
  const bricks = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xff5a10 });
  ctx.loadModel(QUENCHBAY, { scale: 4, bump: 0.0003, rough: 0.25 }).then(M => {
    if (!M) return; M.mat.roughness = 1.35; const put = (o, geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; o.add(m); }; bricks.map = bricks.emissiveMap = M.mat.map; bricks.needsUpdate = true;
    put(g, M.geo.base, M.mat); put(g, M.geo.pit, bricks, false); put(hoist, M.geo.hoist, M.mat); put(hang, M.geo.hang, M.mat); put(fan, M.geo.fan, M.mat, false);
  });
  const water = createLiquid(ctx.kit, 'water', 0.846, 0.906), oil = createLiquid(ctx.kit, 'oil', 0.846, 0.906); water.mesh.position.set(X.water, RIM - 0.13, Z); oil.mesh.position.set(X.oil, RIM - 0.13, Z); g.add(water.mesh, oil.mesh);
  const tag = (x, t, c) => { const m = label(0.5, 0.15, (k, w, h) => { k.fillStyle = c; k.fillRect(0, 0, w, h); k.fillStyle = '#fff'; k.font = `700 ${h * 0.6}px "Helvetica Neue",Arial`; k.textAlign = 'center'; k.fillText(L(t), w / 2, h * 0.7); }, 256); m.position.set(x, 0.62, Z + 0.475); g.add(m); }; tag(X.water, QUENCH.water, '#1f5f86'); tag(X.oil, QUENCH.oil, '#5d3216');
  // трос, гаряча деталь на підвісці
  const rope = new THREE.Mesh(cyl(0.005, 1, 7), new THREE.MeshStandardMaterial({ color: 0x4a4e50, metalness: 0.7, roughness: 0.45 })); hoist.add(rope);
  const mat = hotMaterial(ctx.kit), stamped = new THREE.Mesh(new THREE.BufferGeometry(), mat), billet = createBillet(ctx.kit); let part = billet.mesh; stamped.castShadow = true; hang.add(stamped, billet.mesh); stamped.visible = billet.mesh.visible = false;
  const setY = y => { hang.position.y = y; const h = 2.6 - y - 0.27; rope.scale.y = h; rope.position.y = y + 0.27 + h / 2; }; setY(TOP);
  /** Кована шайба – та сама заготовка, що була на молоті; штампована деталь – зі свого профілю */
  function fit() { stamped.visible = billet.mesh.visible = false; if (ctx.job().ops.includes('die') && DIE_PARTS[ctx.job().spec.part]) { part = stamped; part.geometry.dispose(); part.geometry = partGeometry(ctx.job(), p(), ctx.barrel()); } else { const q = p(); part = billet.mesh; billet.shape(q.d, q.h, ctx.barrel(), q.d0, q.h0); billet.setPits(q.pits); billet.setScale(0.45); } part.geometry.boundingBox = null; crack.clear(); part.add(crack); part.visible = true; }
  const crack = new THREE.Group(); const crackM = new THREE.MeshBasicMaterial({ color: 0x0a0706 });
  const cams = { all: S.cam, pit: { pos: S.world(-0.45, 2.35, 2.35), at: S.world(-1.1, 0.95, 0.45), fov: 38 } }; for (const k of ['water', 'oil', 'air']) cams[k] = { pos: S.world(X[k] + 0.62, k === 'air' ? 1.75 : 1.95, 2.15), at: S.world(X[k], k === 'air' ? 1.0 : 0.95, Z), fov: 36 };
  let Ta = 800, soak = 15, medium = 'water', ui = null, tl = null, res = null, T = 20, Tp = 700, cool = false, clock = 0;
  const p = () => ctx.piece(), sec = () => ctx.job().spec.section;
  function plot(upto) { if (!ui?.chart || !res) return; const c = res.curve, e = Math.max(10, c.at(-1).t); lineChart(ui.chart.canvas, { h: 176, log: true, x: [0.1, e], y: [0, 1000], upto, xFmt: v => num(v, v < 1 ? 1 : 0), tipX: v => `${num(v, v < 10 ? 1 : 0)} ${L(UI.sec)}`, yFmt: y => Math.round(y) + ' °C', series: [{ color: HOT, name: QUENCH.surface, data: ui.s }, { color: COOL, name: QUENCH.core, data: ui.c }] }); }
  function disc(Ts, Tc) { const cv = ui.sec, x = cv.getContext('2d'), R = 52; x.setTransform(2, 0, 0, 2, 0, 0); x.clearRect(0, 0, 112, 112); const gr = x.createRadialGradient(56, 56, 2, 56, 56, R); for (let i = 0; i <= 8; i++) { const u = i / 8; gr.addColorStop(u, glowCss(Tc + (Ts - Tc) * u * u)); } x.fillStyle = gr; x.beginPath(); x.arc(56, 56, R, 0, 7); x.fill(); x.strokeStyle = '#8fa39d'; x.lineWidth = 1.5; x.stroke(); ui.ts.textContent = `${Math.round(Ts)} °C`; ui.tc.textContent = `${Math.round(Tc)} °C`; }
  function go() {
    ui.lock(true); res = simulateHeatTreat({ material: p().material, d: sec(), Taust: Ta, soakMin: soak, medium, Ttemper: null, temperH: 0, target: { hrc: ctx.job().spec.hrc } });
    ui.setup.hidden = true; ui.run.hidden = false; ui.s = res.curve.map(q => ({ x: q.t, y: q.Ts })); ui.c = res.curve.map(q => ({ x: q.t, y: q.Tc })); part.visible = true; crack.clear(); plot(0); mat.userData.scaled = 1; water.set({ x: 0, z: 0 }); oil.set({ x: 0, z: 0 }); T = p().T = 20; const xm = X[medium], low = medium === 'air' ? 0.86 : 0.7, e = res.curve.at(-1).t, l0 = Math.log10(0.1), l1 = Math.log10(e); let k = 0, dipped = false; ctx.audio.roar(); S.cam = cams.pit;
    const Ac3 = HT[p().material]?.Ac3 ?? 800, kGap = res.curve.reduce((b, q, i) => (q.Tc - q.Ts > res.curve[b].Tc - res.curve[b].Ts ? i : b), 0), mart = res.martSurface > 0.5 ? ['quench.martensite'] : [];
    ctx.notes.plan('quench', Ta < Ac3 ? [] : medium === 'air' ? (res.martSurface < 0.2 ? ['quench.air'] : []) : [medium === 'oil' ? 'quench.flash' : 'quench.steam', ...mart, 'quench.gap']);
    tl = ctx.timeline([
      [2.2, u => { setY(TOP + (0.62 - TOP) * ease(clamp01(u * 5))); T = 20 + (Ta - 20) * (1 - Math.exp(-4 * u)) / (1 - Math.exp(-4)); ui.phase.textContent = `${L(QUENCH.heating)}: ${Math.round(soak * u)} / ${soak} ${L(UI.min)}`; disc(T, T - 60 * (1 - u)); }],
      [0.6, u => { setY(0.62 + (TOP - 0.62) * ease(u)); if (u >= 1) S.cam = cams[medium]; }],
      [0.55 + 0.25 * Math.abs(xm - X.pit), u => { hoist.position.x = X.pit + (xm - X.pit) * ease(u); }],
      [0.35, u => { setY(TOP + (low - TOP) * u); if (u > 0.55 && !dipped) { dipped = true; cool = true; if (medium !== 'air') { ctx.audio.steam(medium === 'water' ? 3 : 1.6, medium === 'water' ? 0.45 : 0.2); const w = S.world(xm, RIM, Z); for (let i = 0; i < 16; i++) medium === 'water' ? ctx.fx.steam(w.x, w.y, w.z, 0.3) : ctx.fx.smoke(w.x, w.y, w.z, 0.12); } } }],
      [4.2, u => { const t = 10 ** (l0 + (l1 - l0) * u); clock = t; while (k < res.curve.length - 1 && res.curve[k].t < t) k++; const q = res.curve[k]; T = q.Ts; plot(t);
        if (medium !== 'air') setY(low + 0.028 * Math.sin(u * 27) * Math.sin(Math.PI * u) ** 0.5);          // деталь у баку рухають, щоб зірвати парову плівку
        if (u > 0.04) { ctx.notes.at('quench.flash'); ctx.notes.at('quench.steam'); ctx.notes.at('quench.air'); } if (q.Ts < 300) ctx.notes.at('quench.martensite', 0); if (k >= kGap) ctx.notes.at('quench.gap', 0); disc(q.Ts, q.Tc); ui.phase.textContent = `${L(QUENCH.cooling)}: ${num(t, t < 10 ? 1 : 0)} ${L(UI.sec)}`; if (medium !== 'air') { const w = S.world(xm, RIM - 0.05, Z), a = clamp01((q.Ts - 90) / 500); if (medium === 'water' && Math.random() < a) ctx.fx.steam(w.x, w.y, w.z, 0.22 * a + 0.05); if (medium === 'oil') { if (q.Ts > 380) ctx.fx.fire(w.x, w.y - 0.09, w.z, 0.5, 0.62, clamp01((q.Ts - 380) / 200)); if (Math.random() < 0.35 * a + 0.05) ctx.fx.smoke(w.x, w.y + 0.1, w.z, 0.2); } if (Math.random() < a) { ctx.fx.bubble(w.x + (Math.random() - 0.5) * 0.3, RIM - 0.12, w.z + (Math.random() - 0.5) * 0.3); } } }],
      [0.6, u => { cool = false; setY(low + (TOP - low) * ease(u)); if (u > 0.5 && res.scrap && !crack.children.length) { addCracks(); ctx.audio.crack(); } }]
    ], () => { tl = null; plot(); T = p().T = 40; const pct = v => `${Math.round(v * 100)} %`; ctx.complete('quench', { Taust: Ta, soakMin: soak, medium }, res, { title: L(res.structure).replace(/^./, c => c.toUpperCase()), facts: [[QUENCH.hrc, `${Math.round(res.hrcQuench)} HRC`], [QUENCH.marS, pct(res.martSurface)], [QUENCH.marC, pct(res.martCore)]] }); });
  }
  function addCracks() { const bb = part.geometry.boundingBox ?? (part.geometry.computeBoundingBox(), part.geometry.boundingBox), R = bb.max.x, h = bb.max.y; for (let i = 0; i < 4; i++) { let a = i * 1.7 + 0.4, r = R * 1.002; for (let j = 0; j < 6; j++) { const m = new THREE.Mesh(new THREE.BoxGeometry(R * 0.19, 0.0012, 0.0016), crackM); m.position.set(Math.cos(a) * r, h + 0.0004, Math.sin(a) * r); m.rotation.y = -a + Math.sin(j * 8 + i) * 0.5; crack.add(m); r -= R * 0.15; a += Math.sin(j * 5 + i) * 0.09; } const v = new THREE.Mesh(new THREE.BoxGeometry(0.0016, h, 0.0016), crackM); a = i * 1.7 + 0.4; v.position.set(Math.cos(a) * R, h / 2, Math.sin(a) * R); crack.add(v); } }
  S.hotOff = 0; S.hotUp = 0.2;
  return Object.assign(S, {
    open() {
      res = null; tl = null; S.cam = cams.all; fit(); hoist.position.x = X.pit; setY(TOP); T = 20;
      const { body, foot } = ctx.ui.panel('quench'), m = MATERIALS[p().material], cr = m.info.crit, h = HT[p().material]; const setup = el('div'), run = el('div'); setup.style.cssText = run.style.cssText = 'display:flex;flex-direction:column;gap:12px'; run.hidden = true;
      const f = ctx.ui.figure(QUENCH.fec), draw = () => fecDiagram(f.canvas, { C: h?.C ?? (m.chem.C[0] + m.chem.C[1]) / 2, ...cr, T: Ta });
      const a = ctx.ui.slider({ label: QUENCH.setT, min: 700, max: 1100, step: 10, value: Ta, unit: '°C', onInput: v => { Ta = v; draw(); } }), s = ctx.ui.slider({ label: QUENCH.soak, min: 5, max: 120, step: 5, value: soak, unit: UI.min, onInput: v => { soak = v; } }), k = ctx.ui.segmented(QUENCH.medium, [{ id: 'water', name: QUENCH.water }, { id: 'oil', name: QUENCH.oil }, { id: 'air', name: QUENCH.air }], medium, v => { medium = v; });
      setup.append(f, a, s, k, el('p', 'pl-hint', L(fill(QUENCH.hint, { d: sec() })))); const chart = ctx.ui.figure(QUENCH.curve, [{ color: HOT, name: QUENCH.surface }, { color: COOL, name: QUENCH.core }]), phase = el('p', 'pl-lab', ''), row = el('div', '', `<div class="pl-cap">${L(QUENCH.section)}</div>`), flex = el('div'); flex.style.cssText = 'display:flex;gap:18px;align-items:center'; const sc = el('canvas'); sc.width = sc.height = 224; sc.style.cssText = 'width:112px;height:112px;flex:none'; const kv = el('dl', 'pl-kv', `<dt>${L(QUENCH.surface)}</dt><dd></dd><dt>${L(QUENCH.core)}</dt><dd></dd>`); kv.style.flex = 1; flex.append(sc, kv); row.append(flex); run.append(phase, chart, row); body.append(setup, run); draw();
      const go1 = btn(L(QUENCH.go), () => { if (!tl && !res) go(); }, 'main'); foot.append(go1); const dd = kv.querySelectorAll('dd'); ui = { setup, run, chart, phase, sec: sc, ts: dd[0], tc: dd[1], lock: d => { go1.disabled = d; foot.hidden = d; } };
    },
    close() { ui = null; tl = null; cool = false; S.cam = cams.all; stamped.visible = billet.mesh.visible = false; hoist.position.x = X.pit; setY(TOP); },
    busy: () => !!tl,
    update(dt, t) {
      const boil = cool ? 0.25 + 0.75 * clamp01((T - 90) / 500) : 0; water.set({ k: medium === 'water' ? boil : 0 }); oil.set({ k: medium === 'oil' ? boil * 0.8 : 0 }); if (Math.abs(ctx.worker.state.x - g.position.x) < 14) { water.update(dt); oil.update(dt); } fan.rotation.z = t * (medium === 'air' && cool ? 22 : 3); Tp += ((ui ? Ta : 800) - Tp) * Math.min(1, dt); const [r, gg, bb] = glowRGB(Tp); bricks.emissive.setRGB(r, gg, bb); bricks.emissiveIntensity = 2.4 * (1 + 0.05 * Math.sin(t * 9)); tl?.(dt);
      if (Math.random() < dt * 0.8) { const w = S.world(X.oil, RIM, Z); ctx.fx.smoke(w.x, w.y, w.z, 0.03); }
      if (ctx.active() === S.op) { mat.userData.setT(T); billet.setT(T); ctx.setHot(S.world(hoist.position.x, hang.position.y + 0.1, Z + 0.1), T); }
    },
    dispose() { mat.dispose(); billet.dispose(); stamped.geometry.dispose(); bricks.dispose(); water.dispose(); oil.dispose(); rope.geometry.dispose(); rope.material.dispose(); crackM.dispose(); }
  });
}
