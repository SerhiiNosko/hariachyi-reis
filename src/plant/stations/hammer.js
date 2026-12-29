// Пневматичний молот: три кнопки ударів різної сили; з клавіатури – утримати пробіл (замах) і відпустити (удар). Осідання рахує blow() через strike().
import * as THREE from 'three';
import { label, glowCss } from '../build.js';
import { createBillet } from '../billet.js';
import { createBase, clamp01 } from './base.js';
import NEAR from '../models/hammer_near.js';
import FAR from '../models/hammer_far.js';
import { HAMMER, HEAT, UI, glowName } from '../texts.js';
import { L, fill } from '../i18n.js';
import { strike, coolStep, hammerVerdict, forgeAdvice, mm } from '../logic.js';
import { MATERIALS } from '../../ported/sim/materials.js';
import { btn, el, num } from '../ui.js';

const BLOWS = [['light', 0.36], ['medium', 0.65], ['full', 1]];

export function createHammer(ctx, place) {
  const S = createBase(ctx, { op: 'hammer', ...place, hw: 0.75, hd: 0.98, stand: [-0.42, 1.36], cam: { pos: [0.62, 1.17, 1.14], at: [-0.012, 0.862, 0.345], fov: 16.5 } }), g = S.group;
  const Y = 0.8, Z = 0.35;
  const plate = label(0.32, 0.13, (x, w, h) => { x.fillStyle = '#c4c9c2'; x.fillRect(0, 0, w, h); x.strokeStyle = '#2b3432'; x.lineWidth = 6; x.strokeRect(10, 10, w - 20, h - 20); x.fillStyle = '#1b2422'; x.textAlign = 'center'; x.font = '700 52px "Helvetica Neue",Arial'; x.fillText('МОЛОТ ПНЕВМАТИЧНИЙ', w / 2, 88, w - 60); x.font = '500 46px "Helvetica Neue",Arial'; x.fillText('енергія удару 3,15 кДж', w / 2, 154, w - 60); }); plate.position.set(0.2475, 1.86, -0.32); plate.rotation.y = Math.PI / 2; g.add(plate);
  // моделі (станина, шабот, бойки, баба, речі довкола) розпаковує ctx.loadModel; початок координат баби – робоча грань верхнього бойка
  const ram = new THREE.Group(); ram.position.set(0, 1.18, Z); g.add(ram);
  const M4 = new THREE.Matrix4(), QE = (x, y, z) => new THREE.Quaternion().setFromEuler(new THREE.Euler(x, y, z)), at4 = (x, y, z, q, k = 1) => new THREE.Matrix4().compose(new THREE.Vector3(x, y, z), q, new THREE.Vector3(k, k, k));
  Promise.all([ctx.loadModel(NEAR, { scale: 6 }), ctx.loadModel(FAR, { scale: 4, bump: 0.0003, rough: 0.25 })]).then(([near, far]) => {
    if (!near || !far) return; ctx.worker.setModels(near); const M = { near, far }, put = (o, geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; o.add(m); return m; };
    put(g, M.far.geo.base, M.far.mat); put(g, M.near.geo.anvil, M.near.mat); put(ram, M.near.geo.ram, M.near.mat); put(ram, M.far.geo.rod, M.far.mat); put(g, M.far.geo.water, water, false);
    // запасні кліщі: чотири на стояку, одні холонуть у баку
    const spare = [0, 1, 2, 3].map(i => at4(-1.38 + i * 0.175, 1.085 - 0.012 * (i % 2), -0.375, QE(Math.PI / 2 - 0.04, 0.03 * (i - 1.5), 0), 0.95 + 0.05 * (i % 3))); spare.push(at4(-1.03, 0.52, 0.24, QE(-Math.PI / 2 - 0.16, 0.5, 0), 0.9)); 
    for (const [k, s1] of [['tongL', 1], ['tongR', -1]]) { const m = new THREE.InstancedMesh(M.near.geo[k], M.near.mat, spare.length); spare.forEach((q, i) => m.setMatrixAt(i, M4.copy(q).multiply(at4(0, 0, 0, QE(0, s1 * (0.02 + 0.025 * (i % 2)), 0))))); m.computeBoundingSphere(); g.add(m); }
    // нарізані заготовки в ящику
    const rnd = i => { const v = Math.sin(i * 91.7 + 3) * 43758.5453; return v - Math.floor(v); }, bars = []; for (let k = 0; k < 3; k++) for (let i = 0; i < 9 - k; i++) for (let j = 0; j < 5; j++) { const n = k * 60 + i * 7 + j; bars.push(at4(-1.275 + i * 0.062 + 0.02 * k + 0.008 * rnd(n), 0.156 + k * 0.043, -1.335 + j * 0.076 + 0.01 * rnd(n + 9), QE(Math.PI / 2 + 0.12 * (rnd(n + 1) - 0.5), rnd(n + 2) < 0.12 ? 1.1 : 0, 0.25 * (rnd(n + 3) - 0.5)))); }
    const bg = new THREE.CylinderGeometry(0.0205, 0.0205, 0.063, 12); const bm = new THREE.InstancedMesh(bg, stock, bars.length); bars.forEach((q, i) => bm.setMatrixAt(i, q)); bm.receiveShadow = true; bm.computeBoundingSphere(); g.add(bm); own.push(bg, bm);
  });
  const own = [], water = new THREE.MeshStandardMaterial({ color: 0x0b1213, roughness: 0.06, metalness: 0.2 }), stock = new THREE.MeshStandardMaterial({ color: 0x3a3634, roughness: 0.62, metalness: 0.6 });
  const billet = createBillet(ctx.kit); billet.mesh.position.set(0, Y, Z); billet.mesh.visible = false; g.add(billet.mesh); let note = null, peel = 0;
  // слід на нижньому бойку: жар під заготовкою й осип окалини навколо неї, накопичується за нагрів
  const cv = document.createElement('canvas'); cv.width = 192; cv.height = 320; const cx = cv.getContext('2d'), markT = new THREE.CanvasTexture(cv), markM = new THREE.MeshStandardMaterial({ map: markT, transparent: true, roughness: 0.95, metalness: 0.1, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }), mark = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.3), markM); mark.rotation.x = -Math.PI / 2; mark.position.set(0, Y + 0.0012, Z); mark.receiveShadow = true; g.add(mark); const PX = 192 / 0.18;
  function wipe() { cx.clearRect(0, 0, 192, 320); markT.needsUpdate = true; }
  /** Удар лишає темне кільце від торця й дрібну окалину */
  function stamp(R, n) { cx.save(); cx.translate(96, 160); cx.strokeStyle = 'rgba(22,17,16,.20)'; cx.lineWidth = 2.5; cx.beginPath(); cx.arc(0, 0, R * PX, 0, 6.3); cx.stroke(); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, r = (R + 0.002 + 0.055 * Math.random() ** 2.4) * PX, s = 0.4 + 1.1 * Math.random(); cx.fillStyle = `rgba(${34 + 26 * Math.random() | 0},31,30,${0.4 + 0.35 * Math.random()})`; cx.save(); cx.translate(Math.cos(a) * r, Math.sin(a) * r); cx.rotate(a * 5); cx.fillRect(-s, -s * 0.6, 2 * s, 1.2 * s); cx.restore(); } cx.restore(); markT.needsUpdate = true; }
  const REST = 1.0; let ui = null, on = false, charge = 0, charging = false, y = REST, vy = 0, fall = null, shown = 0, goal = 0, last = 1, rebound = 0, T0 = 0;
  const p = () => ctx.piece(), spec = () => ctx.job().spec;
  function shape(h) { const q = p(); shown = h; billet.shape(q.d0 * Math.sqrt(q.h0 / h), h, ctx.barrel(h), q.d0, q.h0); billet.setCrack(q.cracked); billet.setPits(q.pits); }
  /** e – сила удару з кнопки: замах сам дійде до неї; без e замах росте, поки тримають пробіл */
  function begin(e = 0) { if (!on || fall || charging || ctx.paused()) return; charging = true; goal = e; lockBlows(true); }
  const lockBlows = d => ui?.blows.forEach(b => { b.disabled = d; });
  function end() { if (!charging) return; charging = false; if (charge < 0.04) { charge = 0; lockBlows(false); return; } fall = { e: charge, v: 0 }; charge = 0; }
  function impact(e) {
    const T = p().T, r = strike(p(), e); ctx.audio.hit(e, T); ctx.shake(0.012 + 0.03 * e); const w = S.world(0, Y + p().h / 1000, Z), hot = clamp01((T - 600) / 500);
    const R = p().d / 2000; rebound = (0.014 + 0.05 * (1 - hot)) * e;                         // холодний метал пружний: баба відскакує вище
    if (hot > 0.05) { ctx.fx.sparks(w.x, w.y, w.z, 14 + 70 * e * hot, 0.55 + 0.6 * e, 0.5 + hot); ctx.fx.flakes(w.x, Y + 0.006, w.z, 4 + 12 * e * hot, R, 0.55); ctx.fx.smoke(w.x, w.y, w.z, 0.06); } stamp(R, 10 + 30 * e * hot | 0);
    if (r.scale) { note = r.scale === 'off' ? HAMMER.descaled : HAMMER.pressed; const off = r.scale === 'off'; peel = off ? 0.05 : 0.3; for (let i = 0; i < 6; i++) ctx.fx.flakes(w.x, Y + p().h / 1000 * (0.1 + 0.16 * i), w.z, off ? 14 : 4, R, 1.2); stamp(R, off ? 170 : 40); ctx.audio.click(); } else note = null;
    if (r.scale) r.scale === 'off' ? ctx.notes.at('hammer.scale', 0.6) : ctx.notes.skip('hammer.scale'); const k = p().h / p().h0; if (k <= 0.75) ctx.notes.at('hammer.barrel', 0.6); if (k <= 0.5) ctx.notes.at('hammer.volume', 0.6);
    last = e; if (r.cracks) ctx.audio.crack(); advise(); refresh();
  }
  /** Розмір у допуску: головною стає «Поковка готова», а бити далі можна */
  const sized = q => !q.cracked && Math.abs(mm(q.h - spec().h)) <= spec().tol;
  function advise() { if (!ui) return; const q = p(), ok = sized(q), a = forgeAdvice(q, spec(), last), s = L(q.cracked ? HAMMER.crack : ok ? HAMMER.inTol : q.T < MATERIALS[q.material].forge.Tmin ? HAMMER.cold : a === 'reheat' ? HAMMER.goBack : q.skin && !q.clean ? HAMMER.first : note ?? (a === 'harder' ? HAMMER.harder : '')); ui.warn.classList.toggle('tip', s === L(HAMMER.first)); ui.warn.classList.toggle('good', ok || (!q.cracked && note === HAMMER.descaled && s === L(note))); if (ui.warn.textContent !== s) ui.warn.textContent = s; ui.reheat.classList.toggle('main', a === 'reheat'); ui.done.classList.toggle('main', ok); ui.blows.forEach(b => b.classList.toggle('hot', !ok)); }
  function refresh() {
    if (!ui) return; const q = p(), s = spec(), k = clamp01((q.h - s.h) / (q.h0 - s.h)); ui.sw.innerHTML = `<span class="pl-swatch" style="background:${glowCss(q.T)}"></span>${ctx.hint('degrees') ? `${Math.round(q.T / 5) * 5} °C` : L(glowName(q.T))}`;
    ui.h.innerHTML = `${num(q.h, 1)}<i style="font-style:normal;font-size:14px;font-weight:400;color:var(--ink2)"> ${L(UI.mm)}</i>`; ui.bar.style.width = 100 * (1 - k) + '%'; ui.n.textContent = q.blows; ui.w.textContent = q.heats; ui.e.textContent = num(Math.log(q.h0 / q.h), 2);
  }
  function done() { if (!on || fall) return; on = false; charging = false; ui.foot.hidden = true; const v = hammerVerdict(p(), spec()); ctx.complete('hammer', { blows: p().blows, heats: p().heats, h: p().h }, v, { title: `${L(UI.height)} ${num(v.h, 1)} ${L(UI.mm)}`, facts: [[HAMMER.blows, v.blows], [HAMMER.heats, v.heats], [HAMMER.strain, num(Math.log(p().h0 / p().h), 2)]], again: v.defects.some(d => d.key === 'tooTall') ? { text: HAMMER.reheat, fn: () => ctx.reheat() } : null }); }
  S.hotK = 0.62;                             // бойки поруч: світло від металу не має їх засліплювати
  S.aside = true;                            // великий план: під час розбору деталь стає між розбором і пультом
  return Object.assign(S, {
    open() {
      const { body, foot } = ctx.ui.panel('hammer'); on = true; charge = 0; charging = false; last = 1; ctx.setHeld(false); ctx.worker.setCarry(true); wipe(); billet.setScale(peel = p().skin && !p().clean ? 1 : 0.05); shape(p().h); billet.mesh.visible = true; billet.onDie(1); const c = S.world(0, Y, Z); ctx.fx.ledge({ x: c.x, z: c.z, hx: 0.155, hz: 0.09, y: Y });
      const s = spec(); body.append(el('div', 'pl-ctl', `<label>${L(HAMMER.height)}</label><output></output>`), el('div', 'pl-meter', '<i style="background:var(--ok)"></i>'), el('p', 'pl-cap', L(fill(HAMMER.target, { h: s.h, t: num(s.tol, s.tol % 1 ? 1 : 0) }))));
      const kv = el('dl', 'pl-kv', `<dt>${L(HEAT.colour)}</dt><dd></dd><dt>${L(HAMMER.blows)}</dt><dd></dd><dt>${L(HAMMER.heats)}</dt><dd></dd><dt style="white-space:nowrap">${L(HAMMER.strain)}, ε</dt><dd></dd>`), dd = kv.querySelectorAll('dd'); body.append(kv);
      const warn = el('p', 'pl-warn', ''); warn.setAttribute('role', 'status'); const st = el('div', 'pl-blows'), bl = BLOWS.map(([k, e]) => btn(L(HAMMER[k]), () => begin(e), 'hot')), re = btn(L(HAMMER.reheat), () => ctx.reheat()), dn = btn(L(HAMMER.done), done), row = el('div', 'pl-row'); row.append(re, dn);
      st.append(...bl);
      // удар – унизу, де на інших станціях головна кнопка
      foot.append(warn, row, st); ui = { h: body.querySelector('output'), bar: body.querySelector('.pl-meter i'), sw: dd[0], n: dd[1], w: dd[2], e: dd[3], warn, blows: bl, reheat: re, done: dn, foot }; note = null; T0 = p().T; ctx.notes.plan('hammer'); if (!p().skin) ctx.notes.skip('hammer.scale'); advise(); refresh(); document.activeElement?.blur?.();
    },
    close() { on = false; charging = false; ui = null; if (billet.mesh.visible && !ctx.flowDone('hammer')) ctx.setHeld(true); billet.mesh.visible = false; wipe(); ctx.fx.ledge(null); ctx.worker.aim(null); ctx.worker.setCarry(ctx.held()); },
    busy: () => !!fall,
    update(dt, t, input) {
      if (on && !ctx.paused()) { if (input.handbrake) { if (!charging) begin(); } else if (charging && !goal) end(); coolStep(p(), dt, true); if (T0 - p().T > 150) ctx.notes.at('hammer.dark'); }
      if (charging) { charge = Math.min(goal || 1, charge + dt / (goal ? 0.42 : 1.1)); if (goal && charge >= goal) end(); }
      const top = Y + (billet.mesh.visible ? shown / 1000 : 0.12);
      if (fall) {
        fall.v += dt * 60; y -= fall.v * dt; const hitY = Y + p().h / 1000;
        if (!fall.hit && y <= hitY) { impact(fall.e); fall.hit = 0.0001; } if (fall.hit) { fall.hit += dt; const u = clamp01(fall.hit / 0.06); y = hitY; shape(shown + (p().h - shown) * u); if (fall.hit > 0.06) { const v = (fall.hit - 0.06) / (0.09 + rebound * 1.6); y = hitY + Math.max(0, rebound * 4 * v * (1 - v)); if (v >= 1) { shape(p().h); fall = null; if (on) lockBlows(false); } } }
      } else { const want = Math.max(top + 0.12, REST) + 0.26 * charge; y += (want - y) * Math.min(1, dt * 7); }
      ram.position.y = y; if (ui) { if (Math.floor(t * 5) !== ui.k) { ui.k = Math.floor(t * 5); refresh(); if (ui.k % 5 === 0 && on && !fall) advise(); } }
      if (billet.mesh.visible) { billet.setT(p().T); if (billet.scale !== peel) { const d = peel - billet.scale; billet.setScale(Math.abs(d) < 0.01 ? peel : billet.scale + d * Math.min(1, dt * 16)); } const w = S.world(0, Y + shown / 2000, Z); ctx.setHot(w, p().T); ctx.worker.aim(w, p().d / 2000, shown / 1000); }
    },
    dispose() { billet.dispose(); markT.dispose(); markM.dispose(); mark.geometry.dispose(); water.dispose(); stock.dispose(); own.forEach(o => o.dispose()); }
  });
}
