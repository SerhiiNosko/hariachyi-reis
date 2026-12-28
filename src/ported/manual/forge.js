// Ручний режим: осадка на пневматичному молоті. Гравець сам б'є, стежить за кольором металу, повертає заготовку в піч.
// Фізика удару: енергія E·η витрачається на деформацію: Σ F(h)·Δh = η·E, F — за Зібелем, σs — з flowStress (ε̇ молота ≈ v/h).
import * as THREE from 'three';
import { t, L } from '../i18n.js';
import { MATERIALS, LUBRICANTS, COAL, FURNACE_EFF, HEAT, flowStress, glowColor, airRate, cpAt } from '../sim/materials.js';
import { simulateUpsetting } from '../sim/upsetting.js';
import { Stage, MAT_COLORS } from '../card/stage.js';

const E_MAX = 3150;   // Дж — ряд ГОСТ 28032-89; пневматичний молот з масою падаючих частин ≈ 150…200 кг (75-кг молот ≈ 1 кДж)
// ККД удару η = (1 − k²)·M_ш/(M_ш + m): гаряча заготовка (k ≈ 0,1…0,2) ≈ 0,85, холодна (k ≈ 0,4…0,5) ≈ 0,65
const etaAt = (mat, T) => T >= mat.Trec1 ? 0.85 : T <= mat.Trec0 ? 0.65 : 0.65 + 0.2 * (T - mat.Trec0) / (mat.Trec1 - mat.Trec0);
const S = 0.022;      // масштаб сцени: 1 мм = 0.022
const TOL = 1.0;      // допуск на висоту, мм
const $ = s => document.querySelector(s);
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function colorName(T) {
  return T < 550 ? 'c.black' : T < 680 ? 'c.darkred' : T < 820 ? 'c.cherry' : T < 1000 ? 'c.orange' : T < 1230 ? 'c.yellow' : 'c.white';
}

/** Чиста модель одного удару (для тестів і гри) */
export function blow(state, mat, energy, mu) {
  let { h, T } = state; const { h0, d0 } = state;
  let E = energy * etaAt(mat, T), eps0 = Math.log(h0 / h);
  const v = 5500; // мм/с — швидкість баби в момент удару ≈ √(2E/m)
  let steps = 0;
  while (E > 0 && h > 2 && steps++ < 4000) {
    const dh = 0.1, eps = Math.log(h0 / h), d = d0 * Math.sqrt(h0 / h);
    const sig = flowStress(mat, T, eps, v / h);
    const F = sig * Math.PI * d * d / 4 * (1 + mu * d / (3 * h));
    E -= F * dh * 1e-3; h -= dh;
    T += 0.9 * sig * (dh / h) / (mat.rho * cpAt(mat, T) * 1e-3);
  }
  T -= 6; // контакт з бойками за удар (≈ 3 мс, потік ∝ 1/√t): 3…6 K
  return { h, T, dEps: Math.log(h0 / h) - eps0 };
}

/** Чи з'являються тріщини (та сама логіка, що й у simulateUpsetting) */
export function epsCrit(mat, T, mu) {
  const f = mat.forge;
  const k = Math.min(1, Math.max(0, (T - (f.Tmin - 250)) / 250)), hot = k * k * (3 - 2 * k);
  let e = mat.epsCritCold * (1 - hot) + 3.0 * hot;
  e *= Math.max(0.6, 1.25 - 1.2 * mu);
  if (mat.blueBrittle && T > 200 && T < 400) e *= 0.6;
  return e;
}

let stage = null, raf = null, keyH = null;

export function openManual(game, order, p, { toast, onClose }) {
  const tpl = game.tpl(order), mat = MATERIALS[tpl.material], f = mat.forge;
  const V = Math.PI * p.partD ** 2 / 4 * p.partH, h0 = V / (Math.PI * p.d0 ** 2 / 4);
  const lube = LUBRICANTS[p.lube] || LUBRICANTS.dry;
  const base = simulateUpsetting({ ...p, press: 'hydro', v: 30 }); // для собівартості
  const st = { h0, d0: p.d0, h: h0, T: p.T0 > 60 ? p.T0 - 40 : p.T0, blows: 0, heats: 1, cold: 0, cracked: false, done: false, charge: 0, charging: false };
  const muAt = T => (T > mat.Trec1 ? lube.muHot : lube.muCold);

  const root = $('#manual'); root.hidden = false;
  root.innerHTML = `<div class="cardWrap manualWrap">
    <header class="cardHead"><h2>${t('manualTitle')}</h2><p>${esc(L(tpl.title))} · ${esc(L(mat.name))} · ⌀${p.partD} × ${p.partH} mm</p><button class="x" id="mClose" aria-label="close">×</button></header>
    <section class="params" id="mInfo"></section>
    <section class="view"><canvas id="mCanvas"></canvas><div class="hint">${t('manualHelp')}</div></section>
    <section class="results">
      <div class="meter"><i id="mCharge"></i></div><p class="muted" style="margin:4px 0 12px">${t('energy')}</p>
      <button class="btn primary big" id="mStrike" style="width:100%;min-height:72px;font-size:20px">${t('strike')}</button>
      <div class="actions"><button class="btn" id="mHeat">${t('reheat')}</button><button class="btn" id="mDone">${t('finishForge')}</button></div>
      <div id="mMsg"></div>
    </section></div>`;

  // ---------- 3D ----------
  stage = new Stage($('#mCanvas'), new THREE.Vector3(5.4, 3.8, 7.6), new THREE.Vector3(0, 1.9, 0));
  const sc = stage.scene;
  const iron = new THREE.MeshStandardMaterial({ color: 0x2f3236, metalness: 0.7, roughness: 0.45 });
  const frameM = new THREE.MeshStandardMaterial({ color: 0x3f5a3a, metalness: 0.3, roughness: 0.6 });
  const mk = (geo, m, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = o.receiveShadow = true; sc.add(o); return o; };
  mk(new THREE.CylinderGeometry(0.9, 1.1, 0.8, 24), iron, 0, 0.4, 0);            // шабот
  mk(new THREE.BoxGeometry(1.2, 0.25, 0.9), iron, 0, 0.92, 0);                    // нижній боєк
  mk(new THREE.BoxGeometry(0.6, 4.4, 1.0), frameM, -1.3, 2.2, 0);                 // станина
  mk(new THREE.BoxGeometry(1.9, 0.6, 1.0), frameM, -0.35, 4.3, 0);
  mk(new THREE.CylinderGeometry(0.5, 0.5, 1.4, 20), frameM, 0, 4.9, 0);           // циліндр
  const tup = new THREE.Group(); sc.add(tup);
  const tupBody = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.9, 0.8), iron); tupBody.castShadow = true; tup.add(tupBody);
  const tupDie = new THREE.Mesh(new THREE.BoxGeometry(1.2, 0.2, 0.9), iron); tupDie.position.y = -0.55; tup.add(tupDie);
  const rod = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 2, 12), new THREE.MeshStandardMaterial({ color: 0xc9ced3, metalness: 0.9, roughness: 0.2 })); rod.position.y = 1.3; tup.add(rod);
  const dieTop = 1.045;
  const billetMat = new THREE.MeshStandardMaterial({ color: MAT_COLORS[tpl.material] || 0x888888, metalness: 0.5, roughness: 0.6 });
  const billet = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 40), billetMat); billet.castShadow = true; sc.add(billet);
  const glow = new THREE.PointLight(0xff7a2a, 0, 5, 1.6); glow.position.set(0.8, 1.6, 1.0); sc.add(glow);
  const cracks = new THREE.Group(); sc.add(cracks);
  // піч (горн) збоку
  mk(new THREE.BoxGeometry(1.6, 1.1, 1.2), new THREE.MeshStandardMaterial({ color: 0x8a4a32, roughness: 0.9 }), 2.6, 0.55, -1.2);
  const coals = mk(new THREE.BoxGeometry(1.2, 0.1, 0.8), new THREE.MeshStandardMaterial({ color: 0x220800, emissive: 0xff4a00, emissiveIntensity: 1.2 }), 2.6, 1.12, -1.2);
  const sparks = [];
  let tupY = 4.0, tupTarget = 4.0, shake = 0;
  const topY = () => dieTop + st.h * S + 0.65;

  function geom() {
    const d = st.d0 * Math.sqrt(st.h0 / st.h), b = Math.min(0.3, muAt(st.T) * Math.log(st.h0 / st.h) * 0.55);
    const pts = [new THREE.Vector2(0, 0)];
    for (let i = 0; i <= 20; i++) { const y = i / 20, k = 1 - (2 * y - 1) ** 2; pts.push(new THREE.Vector2(d * S / 2 * (1 - b * 0.5 + b * k), y * st.h * S)); }
    pts.push(new THREE.Vector2(0, st.h * S));
    billet.geometry.dispose(); billet.geometry = new THREE.LatheGeometry(pts, 48); billet.position.y = dieTop;
    if (st.cracked && !cracks.children.length) {
      const m = new THREE.MeshBasicMaterial({ color: 0x100604 });
      for (let i = 0; i < 9; i++) { const a = i / 9 * 6.283; const c = new THREE.Mesh(new THREE.BoxGeometry(0.02, st.h * S * 0.5, 0.02), m); c.position.set(Math.cos(a) * d * S / 2 * 1.08, dieTop + st.h * S / 2, Math.sin(a) * d * S / 2 * 1.08); c.rotation.y = -a; cracks.add(c); }
    }
  }
  function paint() {
    const [r, g, b] = glowColor(st.T);
    const hot = Math.min(1, Math.max(0, (st.T - 450) / 400));
    billetMat.color.set(MAT_COLORS[tpl.material] || 0x888888).multiplyScalar(1 - 0.85 * hot);
    billetMat.emissive.setRGB(r, g * 0.62, b * 0.3); billetMat.emissiveIntensity = 0.9;
    glow.color.setRGB(r || 0, g || 0, b || 0); glow.intensity = (r + g) * 5;
  }
  geom(); paint();

  stage.updaters.push(dt => {
    // охолодження в реальному часі: випромінювання + конвекція
    // нижній торець лежить на ковадлі: α ≈ 1 кВт/(м²·К) (Altan 2005, «free resting»); 0,6 — ігровий масштаб часу
    if (!st.done) st.T -= (airRate(st.T, st.d0 * Math.sqrt(st.h0 / st.h), st.h, mat) + HEAT.htcRest * (st.T - 20) / (mat.rho * mat.cp * 1e3 * st.h * 1e-3)) * dt * 0.6;
    paint();
    if (st.charging) st.charge = Math.min(1, st.charge + dt / 1.2);
    $('#mCharge') && ($('#mCharge').style.width = (st.charge * 100).toFixed(0) + '%');
    tupY += (tupTarget - tupY) * Math.min(1, dt * (tupTarget < tupY ? 30 : 4));
    if (tupTarget < tupY + 0.02 && tupTarget !== 4.0 && Math.abs(tupY - tupTarget) < 0.02) tupTarget = 4.0;
    tup.position.y = tupY;
    shake *= 0.85; stage.camera.position.y += (Math.random() - 0.5) * shake;
    coals.material.emissiveIntensity = 1 + Math.sin(performance.now() / 120) * 0.2;
    for (const s of sparks) { if (!s.alive) continue; s.age += dt; s.v.y -= 9 * dt; s.m.position.addScaledVector(s.v, dt); if (s.age > 0.8 || s.m.position.y < 0) { s.alive = false; s.m.visible = false; } }
  });
  const tick = () => { renderInfo(); raf = setTimeout(tick, 250); };
  tick();

  // ---------- звук удару (WebAudio, без файлів) ----------
  let ac = null;
  function clang(power) {
    try {
      ac = ac || new AudioContext();
      const now = ac.currentTime, o = ac.createOscillator(), g = ac.createGain();
      o.type = 'triangle'; o.frequency.setValueAtTime(st.T > 700 ? 140 : 620, now); o.frequency.exponentialRampToValueAtTime(st.T > 700 ? 60 : 380, now + 0.25);
      g.gain.setValueAtTime(0.25 * power + 0.05, now); g.gain.exponentialRampToValueAtTime(0.001, now + (st.T > 700 ? 0.25 : 0.8));
      o.connect(g).connect(ac.destination); o.start(now); o.stop(now + 0.9);
    } catch { /* звук недоступний */ }
  }

  // ---------- дії ----------
  function strike() {
    if (st.done || st.charge < 0.03) { st.charge = 0; return; }
    const E = E_MAX * st.charge, mu = muAt(st.T);
    const below = st.T < f.Tmin;
    const Tblow = st.T; // синьоламкість — за температурою заготовки перед ударом
    const r = blow(st, mat, E, mu);
    st.h = Math.max(1, r.h); st.T = r.T; st.blows++;
    if (below) st.cold++;
    if (!st.cracked && Math.log(st.h0 / st.h) > epsCrit(mat, Tblow, mu)) { st.cracked = true; msg(t('def.cracks', { eps: Math.log(st.h0 / st.h).toFixed(2), T: Math.round(st.T) }), 'bad'); }
    tupTarget = topY(); shake = 0.04 + 0.08 * st.charge;
    clang(st.charge);
    if (st.T > 650) for (let i = 0; i < 14 * st.charge + 4; i++) spark();
    st.charge = 0; geom();
    if (st.h < p.partH - TOL) msg(t('tooThin'), 'bad');
  }
  function spark() {
    let s = sparks.find(x => !x.alive);
    if (!s) { s = { m: new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.03, 0.03), new THREE.MeshBasicMaterial({ color: 0xffb35a })) }; sc.add(s.m); sparks.push(s); }
    const a = Math.random() * 6.283; s.m.position.set(Math.cos(a) * 0.4, dieTop + 0.1, Math.sin(a) * 0.4); s.m.visible = true;
    Object.assign(s, { v: new THREE.Vector3(Math.cos(a) * 3, 1 + Math.random() * 2.5, Math.sin(a) * 3), age: 0, alive: true });
  }
  function reheat() {
    if (st.done) return;
    const mass = V * 1e-9 * mat.rho, coal = mass * mat.cp * (p.T0 - st.T) / (FURNACE_EFF[game.furnace()] * COAL.heatValue);
    if (game.s.coal < coal) { msg(t('noCoal'), 'bad'); return; }
    game.s.coal -= Math.max(0, coal); st.T = p.T0 - 40; st.heats++;
    msg(`${t('heats')}: ${st.heats}`, '');
  }
  function finish() {
    if (st.done) return;
    if (st.h > p.partH + TOL) { msg(`${t('targetH')}: ${p.partH} ± ${TOL} mm`, 'bad'); return; }
    st.done = true;
    const defects = [];
    let q = 100 - st.cold * 5 - (st.heats - 1) * 3 - Math.round(Math.abs(st.h - p.partH) * 10);
    if (p.T0 > f.Tmax) { q -= 10; defects.push({ key: 'aboveMax', penalty: 10, vars: { Tmax: f.Tmax } }); }
    if (st.cold) defects.push({ key: 'belowMin', penalty: st.cold * 5, vars: { Tmin: f.Tmin } });
    const scrap = st.cracked || st.h < p.partH - TOL || p.T0 >= f.Tburn;
    if (st.cracked) defects.push({ key: 'cracks', penalty: 100, scrap: true, vars: { eps: Math.log(st.h0 / st.h).toFixed(2), T: Math.round(st.T) } });
    q = scrap ? 0 : Math.max(0, q);
    const res = { ...base, quality: q, scrap, defects, manual: true, coalKg: base.coalKg * st.heats };
    game.logTrial('upsetting', res);
    if (!scrap) { game.approveCard(order.uid, { ...p }, res); msg(t('manualDone', { q }), 'good'); toast(t('manualDone', { q }), 'good'); }
    else msg(t('seriesBlocked'), 'bad');
    $('#mDone').textContent = t('close');
    $('#mDone').onclick = close;
  }
  function msg(text, kind) { const el = $('#mMsg'); if (el) el.innerHTML = `<div class="defect ${kind === 'bad' ? '' : 'minor'}" style="${kind === 'good' ? 'border-left-color:var(--ok)' : ''}">${esc(text)}</div>`; }
  function renderInfo() {
    const el = $('#mInfo'); if (!el) return;
    const ok = st.T >= f.Tmin && st.T <= f.Tmax;
    el.innerHTML = `<div class="spec">${t('targetH')}: <b>${p.partH} ± ${TOL} mm</b><br>${t('currentH')}: <b class="${st.h < p.partH - TOL ? 'bad' : ''}">${st.h.toFixed(1)} mm</b></div>
      <div class="spec" style="margin-top:10px">${t('tempNow')}: <b class="${ok ? '' : 'bad'}">≈ ${Math.round(st.T)} °C</b><br>${t('colorHint', { c: t(colorName(st.T)) })}
      <br><span class="muted">${esc(L(mat.name))}: ${f.Tmin}…${f.Tmax} °C</span></div>
      <div class="kv"><span>${t('blows')}</span><span>${st.blows}</span><span>${t('heats')}</span><span>${st.heats}</span><span>${t('strain')}</span><span>${Math.log(st.h0 / st.h).toFixed(2)}</span><span>${t('lube')}</span><span>${esc(L(lube.name))}</span></div>`;
  }

  const sBtn = $('#mStrike');
  sBtn.addEventListener('pointerdown', e => { e.preventDefault(); st.charging = true; });
  const rel = () => { if (st.charging) { st.charging = false; strike(); } };
  sBtn.addEventListener('pointerup', rel); sBtn.addEventListener('pointerleave', rel);
  keyH = e => {
    if (e.code === 'Space') { e.preventDefault(); if (e.type === 'keydown' && !e.repeat) st.charging = true; if (e.type === 'keyup') rel(); }
    if (e.key === 'Escape' && e.type === 'keydown') close();
  };
  document.addEventListener('keydown', keyH); document.addEventListener('keyup', keyH);
  $('#mHeat').onclick = reheat;
  $('#mDone').onclick = finish;
  $('#mClose').onclick = close;

  function close() {
    clearTimeout(raf); stage?.dispose(); stage = null;
    document.removeEventListener('keydown', keyH); document.removeEventListener('keyup', keyH);
    try { ac?.close(); } catch { /* */ }
    root.hidden = true; root.innerHTML = '';
    onClose?.();
  }
}
