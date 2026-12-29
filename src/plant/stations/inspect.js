// Стіл контролю: твердомір Роквелла (три дійсні уколи), штангенциркуль, рішення «придатна / виправити / брак».
import * as THREE from 'three';
import { box, cyl, cylC, tube, label, hotMaterial, canvasTexture, createSkin } from '../build.js';
import { createBase, ease, clamp01 } from './base.js';
import { INSPECT, UI, OP_NAME } from '../texts.js';
import { L, fill } from '../i18n.js';
import { indent, inspectVerdict, rightDecision, mm, HARDNESS } from '../logic.js';
import { partGeometry, partSize } from '../partmesh.js';
import { btn, el, num } from '../ui.js';
import { createDrop, dropOutcome } from './drop.js';
import { DROP } from '../texts.js';

const YT = 0.86, ZT = 0.32, ANV = YT + 0.235;
export function createInspect(ctx, place) {
  const S = createBase(ctx, { op: 'inspect', ...place, hw: 1.25, hd: 0.95, stand: [-0.55, 1.45], cam: { pos: [0.42, 1.52, 1.3], at: [0.03, 1.225, ZT], fov: 40 } }), g = S.group, b = S.batch(), IV = 0xb9c2b8, D = 0x2e383b;
  b.add(box(2.3, 0.07, 1.0, 0.012, 2), 'cast', 0x4f5557, [0, YT - 0.035, 0.2]); for (const s of [-1, 1]) { b.add(box(0.62, YT - 0.08, 0.85, 0.02), 'enamel', 0x3f5f55, [s * 0.8, (YT - 0.08) / 2, 0.18]); for (let i = 0; i < 3; i++) b.add(box(0.2, 0.02, 0.03, 0.006), 'steel', 0x9aa0a5, [s * 0.8, 0.18 + i * 0.24, 0.62]); }
  // твердомір: станина-скоба, голова з циферблатом, гвинт зі столиком і маховиком
  b.add(box(0.27, 0.075, 0.46, 0.02, 2), 'enamel', IV, [0, YT + 0.038, 0.2]); b.add(box(0.15, 0.62, 0.15, 0.03, 3), 'enamel', IV, [0, YT + 0.36, 0.05]); b.add(box(0.19, 0.24, 0.42, 0.04, 3), 'enamel', IV, [0, YT + 0.62, 0.18]); b.add(cylC(0.045, 0.06, 28), 'enamel', IV, [0, YT + 0.48, ZT]); b.add(cylC(0.02, 0.05, 20, 0.003), 'steel', 0xa9afb3, [0, YT + 0.435, ZT]);
  b.add(cylC(0.028, 0.16, 24), 'steel', 0x9aa0a5, [0, YT + 0.13, ZT]); b.add(cylC(0.062, 0.022, 36), 'steel', 0xb3b9bd, [0, ANV - 0.011, ZT]); b.add(new THREE.TorusGeometry(0.085, 0.011, 10, 36), 'glossy', 0x1c2022, [0, YT + 0.1, ZT], [Math.PI / 2, 0, 0]); for (let i = 0; i < 3; i++) b.add(cyl(0.006, 0.17, 8), 'steel', 0x8c9296, [0, YT + 0.1, ZT], [Math.PI / 2, 0, i / 3 * Math.PI]);
  b.add(tube([[0.1, YT + 0.62, 0.05], [0.16, YT + 0.6, 0.08], [0.2, YT + 0.5, 0.2], [0.2, YT + 0.44, 0.27]], 0.009, 16, 8), 'steel', 0x9aa0a5); b.add(new THREE.SphereGeometry(0.02, 14, 10), 'glossy', 0x1c2022, [0.2, YT + 0.42, 0.28]);
  // дрібниці: еталонні плитки, лампа, журнал
  for (let i = 0; i < 3; i++) b.add(cylC(0.032, 0.008 + i * 0.001, 28, 0.001), 'steel', 0xb9bfc3, [-0.36 - i * 0.08, YT + 0.006, 0.52]); b.add(box(0.3, 0.012, 0.21, 0.002), 'matte', 0x2f4d6d, [-0.78, YT + 0.007, 0.3], [0, 0.2, 0]); b.add(box(0.28, 0.01, 0.2, 0.002), 'matte', 0xe6e8e0, [-0.78, YT + 0.018, 0.3], [0, 0.2, 0]);
  b.add(cylC(0.07, 0.02, 24), 'enamel', D, [0.86, YT + 0.01, 0]); b.add(tube([[0.86, YT, 0], [0.88, YT + 0.36, -0.03], [0.72, YT + 0.56, 0.1], [0.55, YT + 0.55, 0.2]], 0.011, 20, 8), 'enamel', D); b.add(cyl(0.085, 0.09, 24, 0.035), 'enamel', 0x3f5f55, [0.52, YT + 0.52, 0.22], [0.2, 0, -0.35]); b.build(g);
  const bench = S.cam, drop = createDrop(S, ctx); S.collider.z += S.group.rotation.y < 0 ? -0.65 : 0.65; S.collider.hz = 1.9;
  // циферблат
  const face = canvasTexture(512, 512, (x, w) => { const c = w / 2; x.fillStyle = '#f0f1ea'; x.beginPath(); x.arc(c, c, c, 0, 7); x.fill(); x.strokeStyle = x.fillStyle = '#16201f'; x.textAlign = 'center'; x.textBaseline = 'middle'; for (let i = 0; i < 100; i++) { const a = i / 100 * 6.28318 - Math.PI / 2, l = i % 10 ? (i % 5 ? 16 : 26) : 38; x.lineWidth = i % 10 ? 3 : 6; x.beginPath(); x.moveTo(c + Math.cos(a) * 238, c + Math.sin(a) * 238); x.lineTo(c + Math.cos(a) * (238 - l), c + Math.sin(a) * (238 - l)); x.stroke(); if (!(i % 10)) { x.font = '600 44px "Helvetica Neue",Arial'; x.fillText(String(i), c + Math.cos(a) * 170, c + Math.sin(a) * 170); } } x.font = '700 50px "Helvetica Neue",Arial'; x.fillText('HRC', c, c + 78); });
  const dial = new THREE.Group(); dial.position.set(0, YT + 0.63, 0.396); const fm = new THREE.Mesh(new THREE.CircleGeometry(0.088, 48), new THREE.MeshStandardMaterial({ map: face, roughness: 0.4 })), rim = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.008, 12, 48), new THREE.MeshStandardMaterial({ color: 0xa9afb3, metalness: 0.95, roughness: 0.2 })), nd = new THREE.Group(), nm = new THREE.Mesh(new THREE.BoxGeometry(0.0035, 0.074, 0.001), new THREE.MeshBasicMaterial({ color: 0xb0271c })); nm.position.y = 0.028; nd.add(nm); nd.position.z = 0.003; dial.add(fm, rim, nd); g.add(dial);
  const tipm = new THREE.Mesh(cyl(0.002, 0.03, 16, 0.008), new THREE.MeshStandardMaterial({ color: 0xc8ced2, metalness: 0.95, roughness: 0.15 })); g.add(tipm); const setTip = v => tipm.position.set(0, YT + 0.4 - v, ZT); setTip(0);
  const mat = hotMaterial(ctx.kit), part = new THREE.Mesh(new THREE.BufferGeometry(), mat); part.castShadow = true; part.visible = false; g.add(part);
  const skin = createSkin(part), dots = new THREE.InstancedMesh(new THREE.CircleGeometry(0.0011, 12), new THREE.MeshBasicMaterial({ color: 0x0e1112 }), 16); dots.count = 0; part.add(dots); const M = new THREE.Matrix4();
  // штангенциркуль
  const cal = new THREE.Group(), cb = S.batch(); cb.add(box(0.2, 0.004, 0.016, 0.001), 'steel', 0xc2c8cb, [0.06, 0, 0]); cb.add(box(0.012, 0.004, 0.055, 0.001), 'steel', 0xc2c8cb, [-0.034, 0, 0.03]); cb.build(cal); const jaw = new THREE.Group(), jb = S.batch(); jb.add(box(0.012, 0.005, 0.055, 0.001), 'steel', 0xaeb5b9, [0, 0, 0.03]); jb.add(box(0.06, 0.007, 0.022, 0.001), 'steel', 0xaeb5b9, [0.026, 0, 0]); jb.build(jaw); cal.add(jaw); g.add(cal); const rest = () => { cal.position.set(0.42, YT + 0.006, 0.5); cal.rotation.set(0, 0.35, 0); jaw.position.x = 0; }; rest();
  let ui = null, tl = null, pts = [], size = null, hrc = null, meas = null, needle = 0, want = 0, needH = false, needS = false;
  const job = () => ctx.job();
  const valid = () => pts.filter(q => q.ok), mean = () => { const v = valid(); return v.length >= 3 ? v.reduce((a, q) => a + q.hrc, 0) / v.length : null; };
  function paint() {
    if (!ui) return; const R = size.d / 2, k = 78 / R;
    if (needH) { ui.face.innerHTML = `<circle cx="90" cy="90" r="78" fill="#7d8487" stroke="#c8ced0" stroke-width="1.5"/><circle cx="90" cy="90" r="${(78 - 2 * k).toFixed(1)}" fill="none" stroke="#5d6467" stroke-dasharray="4 4"/>` + pts.map((q, i) => `<circle cx="${90 + q.x * k}" cy="${90 + q.y * k}" r="4.5" fill="${q.ok ? '#101615' : '#b0271c'}" stroke="#fff" stroke-width="1.2"/>`).join(''); ui.reads.textContent = valid().map(q => num(q.hrc, 1)).join('   ') || '–'; const m = mean(); ui.mean.textContent = m == null ? '–' : m < 20 ? '< 20 HRC' : `${num(m, 1)} HRC`; ui.warn.textContent = m != null && m < 20 ? L(INSPECT.low) : pts.at(-1)?.why ? L(INSPECT[pts.at(-1).why]) : ''; ui.next.hidden = m != null; }
    if (needS) { ui.sz.textContent = meas == null ? '–' : `${num(meas, 1)} ${L(UI.mm)}`; ui.msz.hidden = meas != null; }
    if (ui.cap) ui.cap.hidden = needH && mean() != null; const ready = (!needH || mean() != null) && (!needS || meas != null); ui.dec.forEach(q => { q.disabled = !ready || !!tl; }); ui.first.hidden = ready;
  }
  function poke(x, y) {
    if (tl || !ui || mean() != null || pts.length >= 14) return; const q = indent(hrc, { x, y }, pts.filter(r => r.ok), size.d / 2), h = size.h / 1000, px = part.position.x, pz = part.position.z, travel = YT + 0.4 - 0.015 - (ANV + h);
    tl = ctx.timeline([[0.25, u => { part.position.x = px + (-x / 1000 - px) * u; part.position.z = pz + (ZT - y / 1000 - pz) * u; }], [0.25, u => setTip(travel * ease(u))], [0.45, u => { want = q.ok ? q.hrc / 100 * ease(u) : 0.05; if (u >= 1) ctx.audio.click(); }], [0.2, u => setTip(travel * (1 - ease(u)))]], () => { tl = null; pts.push(q); dots.setMatrixAt(pts.length - 1, M.makeRotationX(-Math.PI / 2).setPosition(x / 1000, h + 0.0004, y / 1000)); dots.count = pts.length; dots.instanceMatrix.needsUpdate = true; const v = valid(); if (v.length) ctx.notes.at('inspect.depth', 0.1); if (v.length === 3 && new Set(v.map(r => r.hrc)).size > 1) ctx.notes.at('inspect.scatter', 0.1); paint(); }); paint();
  }
  function auto() { for (let i = 0; i < 60; i++) { const a = i * 2.4 + 0.6, r = size.d / 2 * (0.3 + 0.4 * ((i * 0.37) % 1)), x = Math.cos(a) * r, y = Math.sin(a) * r; if (indent(hrc, { x, y }, pts, size.d / 2).ok) return poke(x, y); } }
  /** Деталь зсувають до краю столика, щоб нижня губка зайшла під її торець; верхня опускається на верхній торець */
  function measure() {
    if (tl) return; const h = size.h / 1000, r = size.d / 2000, px = part.position.x, pz = part.position.z, over = Math.max(0, 0.087 - r), edge = over + r, wide = h + 0.03;
    tl = ctx.timeline([[0.3, u => { const e = ease(u); part.position.x = px + (over - px) * e; part.position.z = pz + (ZT - pz) * e; }],
      [0.6, u => { const e = ease(u); cal.position.set(0.42 + (edge + 0.035 - 0.42) * e, YT + 0.006 + (ANV + 0.028 - YT - 0.006) * e, 0.5 + (ZT - 0.5) * e); cal.rotation.set(0, 0.35 * (1 - e) - Math.PI / 2 * e, Math.PI / 2 * e); jaw.position.x = wide * e; }],
      [0.4, u => { jaw.position.x = wide + (h - 0.022 - wide) * u; if (u >= 1) ctx.audio.click(); }], [0.6, () => {}], [0.3, u => { if (u >= 1) rest(); part.position.x = over * (1 - ease(u)); }]], () => { tl = null; meas = Math.round(size.h * 10) / 10; paint(); }); paint();
  }
  function decide(d) {
    const s = job().spec, steps = ctx.steps(), ht = ctx.result('temper') ?? ctx.result('quench'), scrapStep = steps.find(q => q.op !== 'inspect' && q.res?.scrap), facts = { scrap: !!scrapStep, meanHrc: mean(), hrc: needH ? s.hrc : null, h: needS ? mm(size.h) : null, spec: s }, v = inspectVerdict(d, facts);
    v.defects.forEach(q => { q.names = INSPECT; }); const hard = (ht?.defects ?? []).filter(q => HARDNESS.includes(q.key)), cause = scrapStep?.res.defects.filter(q => q.scrap) ?? [], view = { ...v, defects: [...cause, ...v.defects, ...(scrapStep ? [] : hard)], quality: scrapStep ? 0 : Math.max(0, v.quality - hard.reduce((a, q) => a + q.penalty, 0)), scrap: !!scrapStep };
    const tall = needS && mm(size.h) > s.h + s.tol, drops = needH && !tall ? dropOutcome(steps, ht) : null, test = v.right !== 'accept' && drops?.kind === 'hold' ? null : drops, bad = test && test.kind !== 'hold';   // недоштамповану деталь копер не виправдовує
    const op = scrapStep ? scrapStep.op : tall ? 'hammer' : v.right === 'accept' ? null : hard.find(q => q.fix === 'retemper') ? 'temper' : hard.length ? 'quench' : null;
    const redo = op && { op, fresh: !!scrapStep || !!bad, text: scrapStep || bad ? L(DROP.one) : L(fill(UI.redoFrom, { op: L(OP_NAME[op]) })) };
    const finish = () => ctx.complete('inspect', { decision: d, readings: valid().map(q => q.hrc), height: meas, test: test?.kind ?? null }, v, { view, noRetry: true, stamp: v.right === 'accept' ? (view.defects.length ? 'note' : 'ok') : scrapStep ? 'reject' : 'rework', title: test ? L(test.text) : L(INSPECT[{ accept: 'acceptB', rework: 'rework', reject: 'reject' }[v.right]]), facts: [...(needH ? [[INSPECT.mean, `${num(mean(), 1)} HRC (${s.hrc[0]}…${s.hrc[1]})`]] : []), ...(needS ? [[UI.height, `${num(meas, 1)} ${L(UI.mm)}`]] : [])], redo });
    ui.dec.forEach(q => { q.disabled = true; }); if (!test) return finish();
    part.visible = false; ui.first.hidden = false; ui.first.textContent = L(DROP.run); tl = ctx.timeline(drop.steps(test.kind, c => { S.cam = c; }), () => { tl = null; ui.first.hidden = true; if (test.kind === 'split') S.cam = drop.apart; finish(); });
  }
  S.aside = true;
  return Object.assign(S, {
    open() {
      const s = job().spec, ht = ctx.result('temper') ?? ctx.result('quench'); needH = !!ht && !!s.hrc; needS = job().ops.includes('hammer'); hrc = ht?.hrcSurface ?? 15; size = partSize(job(), ctx.piece()); pts = []; meas = null; want = needle = 0; dots.count = 0; tl = null; rest();
      ctx.notes.plan('inspect', needH ? undefined : []); S.cam = bench; drop.reset(); part.geometry.dispose(); part.geometry = partGeometry(job(), ctx.piece(), ctx.barrel()); part.position.set(0, ANV, ZT); part.visible = true; skin.set(needS && ctx.piece().pits ? 'pits' : null, size.d, size.h, ctx.barrel()); skin.setT(20); mat.userData.scaled = 0; mat.userData.setT(20); mat.color.multiplyScalar(0.9);
      const { body, foot } = ctx.ui.panel('inspect'); ui = {};
      if (needH) { const a = el('div', '', `<div class="pl-lab">${L(INSPECT.hard)}</div><p class="pl-cap">${L(INSPECT.place)}</p>`), cap = ui.cap = a.querySelector('.pl-cap'), f = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); f.setAttribute('viewBox', '0 0 180 180'); f.setAttribute('width', 176); f.setAttribute('height', 176); f.setAttribute('class', 'pl-face'); f.addEventListener('click', e => { const r = f.getBoundingClientRect(), k = 78 / (size.d / 2); const x = ((e.clientX - r.left) / r.width * 180 - 90) / k, y = ((e.clientY - r.top) / r.height * 180 - 90) / k; if (Math.hypot(x, y) < size.d / 2) poke(x, y); }); a.append(f); const kv = el('dl', 'pl-kv', `<dt>${L(INSPECT.found)}, HRC</dt><dd></dd><dt>${L(INSPECT.mean)}</dt><dd></dd><dt>${L(INSPECT.req)}</dt><dd>${s.hrc[0]}…${s.hrc[1]} HRC</dd>`), dd = kv.querySelectorAll('dd'), w = el('p', 'pl-warn', ''); w.setAttribute('role', 'status'); w.style.fontSize = '14px'; ui.next = btn(L(INSPECT.next), auto); body.append(a, kv, w, ui.next); Object.assign(ui, { face: f, reads: dd[0], mean: dd[1], warn: w }); }
      if (needS) { const kv = el('dl', 'pl-kv', `<dt>${L(INSPECT.size)}</dt><dd></dd><dt>${L(INSPECT.req)}</dt><dd>${s.h} ± ${num(s.tol, s.tol % 1 ? 1 : 0)} ${L(UI.mm)}</dd><dt>${L(INSPECT.surface)}</dt><dd>${L(ctx.piece().pits ? INSPECT.pits : INSPECT.clean)}</dd>`); ui.sz = kv.querySelector('dd'); ui.msz = btn(L(INSPECT.measure), measure); body.append(kv, ui.msz); } else body.append(el('p', 'pl-hint', L(INSPECT.dieSize)));
      const row = el('div', 'pl-row'); ui.dec = [['accept', 'acceptB'], ['rework', 'rework'], ['reject', 'reject']].map(([d, k]) => btn(L(INSPECT[k]), () => decide(d))); row.append(...ui.dec); ui.first = el('p', 'pl-cap', L(INSPECT.first)); foot.append(el('div', 'pl-lab', L(INSPECT.decide)), ui.first, row); paint(); (ui.next ?? ui.msz)?.focus({ preventScroll: true });
    },
    close() { ui = null; tl = null; S.cam = bench; drop.reset(); part.visible = false; rest(); setTip(0); want = 0; },
    busy: () => !!tl,
    update(dt) { tl?.(dt); needle += (want - needle) * Math.min(1, dt * 9); nd.rotation.z = -needle * 6.28318; },
    dispose() { mat.dispose(); skin.dispose(); face.dispose(); drop.dispose(); }
  });
}
