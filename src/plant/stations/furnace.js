// Нагрів: камерна піч, а у власному цеху з індуктором – індукційний нагрівач на її місці. Температура задається, температуру металу гравець оцінює за кольором.
import * as THREE from 'three';
import { label, glowRGB, glowCss } from '../build.js';
import { createBillet } from '../billet.js';
import FURNACE from '../models/furnace.js';
import { createBase, ease } from './base.js';
import { HEAT, COIL, glowName, UI } from '../texts.js';
import { L, fill } from '../i18n.js';
import { heatStep, finishHeat, heatVerdict, hasInductor, heatClock } from '../logic.js';
import { addInductor, addPocket, addDesk, coilLength, restY, SCREEN } from '../heater.js';
import { lineChart, HOT } from '../charts.js';
import { MATERIALS } from '../../ported/sim/materials.js';
import { btn, el, num } from '../ui.js';

const SPEED = 20;                       // у стільки разів прискорено час у печі
export function createFurnace(ctx, place) {
  const S = createBase(ctx, { op: 'heat', ...place, hw: 1.5, hd: 1.25, stand: [-0.42, 2.36], cam: { pos: [0.95, 1.78, 3.05], at: [-0.02, 1.13, 0.6], fov: 40 } }), g = S.group, oven = new THREE.Group(); g.add(oven);   // oven – усе, що належить печі; лампа лишається в g: зміна кількості ламп перезбирає всі шейдери
  const W = 0.92, H = 0.62, y0 = 0.92, door = new THREE.Group(); oven.add(door);
  // модель (dev/plant_models/furnace.py): кожух, шамотна камера, заслінка. Цегла камери світиться своїм кольором, тож шви лишаються темнішими
  const bricks = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 1, emissive: 0xff5a10 });
  ctx.loadModel(FURNACE, { scale: 4, bump: 0.0003, rough: 0.25 }).then(M => {
    if (!M) return; const put = (o, geo, mat, cast = true) => { const m = new THREE.Mesh(geo, mat); m.castShadow = cast; m.receiveShadow = true; o.add(m); }; bricks.map = bricks.emissiveMap = M.mat.map; bricks.needsUpdate = true;
    put(oven, M.geo.base, M.mat); put(oven, M.geo.chamber, bricks, false); put(door, M.geo.door, M.mat);
  });
  // потенціометр на щиті: задана температура
  const gauge = label(0.34, 0.2, (x, w, h) => { x.fillStyle = '#101614'; x.fillRect(0, 0, w, h); }, 256); gauge.position.set(0.94, 1.37, 1.2215); g.add(gauge); const gc = gauge.material.map.image.getContext('2d'); gauge.material.emissive.set(0xffffff); gauge.material.emissiveMap = gauge.material.map; gauge.material.emissiveIntensity = 0.7;
  const plate = label(0.44, 0.106, (x, w, h) => { x.fillStyle = '#c9cdc6'; x.fillRect(0, 0, w, h); x.fillStyle = '#1b2422'; x.font = `600 ${h * 0.42}px "Helvetica Neue",Arial`; x.textAlign = 'center'; x.fillText('КАМЕРНА ПІЧ 1300 °C', w / 2, h * 0.63, w - 30); }); plate.position.set(0.925, 1.96, 1.0095); oven.add(plate);
  // ланцюги заслінки: ланки зникають на блоках угорі
  const link = new THREE.TorusGeometry(0.0125, 0.0042, 5, 9).scale(1, 1.95, 1), linkM = new THREE.MeshStandardMaterial({ color: 0x4d4a48, metalness: 0.75, roughness: 0.5 }), chain = new THREE.InstancedMesh(link, linkM, 80), LM = new THREE.Matrix4(); chain.frustumCulled = false; door.add(chain); for (let i = 0; i < 80; i++) chain.setMatrixAt(i, LM.makeRotationY((i >> 1) % 2 ? Math.PI / 2 : 0).setPosition(i % 2 ? 0.4 : -0.4, 0.45 + (i >> 1) * 0.041, 0.03));
  const light = new THREE.PointLight(0xff7a2a, 0, 7, 1.6); light.position.set(0, y0 + 0.4, 1.0); g.add(light);
  const metal = createBillet(ctx.kit), billet = metal.mesh; g.add(billet); billet.visible = false; let crust = 0;
  const mate = createBillet(ctx.kit); mate.shape(45, 80); mate.setScale(0.8); mate.setAir(0.1); const mates = new THREE.InstancedMesh(mate.mesh.geometry, mate.mat, 5), M = new THREE.Matrix4(); for (let i = 0; i < 5; i++) mates.setMatrixAt(i, M.makeRotationY(i * 1.3).setPosition(-0.34 + i * 0.17, y0 + 0.002, -0.05 - 0.09 * (i % 2))); oven.add(mates);

  // ---- індуктор: котушка вздовж осі Z станції, кишеня перед нею. Складаємо, коли він справді є ----
  const IN = { z: 0.86, y: 1.05, pocket: 0.33, stand: 0.98, desk: [-0.95, 0.62] }; let coil = null, ind = false, clock = 1;   // clock – множник часу на пульті, null – час не показуємо
  function buildCoil() {
    coil = new THREE.Group(); g.add(coil); const line = new THREE.Group(), n = coilLength(1), b = S.batch(), d = S.batch(), low = ctx.quality.id === 'low'; line.rotation.y = -Math.PI / 2; line.position.z = IN.z - n; coil.add(line);
    addInductor(b, d, { x0: 0, x1: n, y: IN.y, z: 0, low, faces: [1, -1] }); addPocket(b, d, [n + IN.pocket, IN.stand, 0]); b.build(line); d.build(line, { cast: false });
    const b2 = S.batch(), d2 = S.batch(); addDesk(b2, d2, IN.desk); b2.build(coil); d2.build(coil, { cast: false }); coil.updateMatrixWorld(true);
  }
  const zPocket = IN.z + IN.pocket, gaugeAt = [gauge.position.clone(), new THREE.Vector3(IN.desk[0], SCREEN.y, IN.desk[1] + SCREEN.z)];
  /** Заготовка в індукторі: out 0 – у котушці, 1 – стоїть у кишені */
  function inCoil(out) {
    const h = p().h / 1000, r = p().d / 2000, z1 = IN.z - 0.1 - h / 2, u = Math.min(1, out / 0.7), tip = ease(Math.max(0, (out - 0.7) / 0.3)), a = (1 - tip) * Math.PI / 2, zc = z1 + (zPocket - z1) * ease(u), yc = (IN.y + restY(r)) * (1 - tip) + (IN.stand + h / 2) * tip;
    billet.rotation.x = a; billet.position.set(0, yc - h / 2 * Math.cos(a), zc - h / 2 * Math.sin(a));
  }

  const wide = S.cam, near = { pos: S.world(0.26, 1.33, 1.95), at: S.world(-0.01, 1.05, 0.72), fov: 27 }, close = { pos: S.world(0.5, 1.5, 2.15), at: S.world(0.02, 1.06, 0.55), fov: 33 };
  let est = null, pyro = null, Tf = 900, Tw = 700, mode = 'idle', doorY = 0, time = 0, hist = [], ui = null, tl = null, lastTxt = '';
  const doorAt = u => { doorY += (u - doorY) * 0.12; door.position.set(0, y0 + H / 2 + 0.05 + doorY * 0.68, 1.14); chain.count = 2 * Math.max(0, Math.floor((2.86 - door.position.y - 0.45) / 0.041)); }; doorAt(0);
  const drawGauge = () => { const w = 256, h = gc.canvas.height; gc.fillStyle = '#0e1513'; gc.fillRect(0, 0, w, h); gc.fillStyle = '#ffb648'; gc.font = '700 74px "Helvetica Neue",Arial'; gc.textAlign = 'center'; gc.fillText(Math.round(Tw) + '°', w / 2, 80); gc.fillStyle = '#7fd6a2'; gc.font = '500 38px "Helvetica Neue",Arial'; gc.fillText(pyro == null ? 'Задано ' + Tf : 'Пірометр ' + pyro + '°', w / 2, 130, w - 16); gauge.material.map.needsUpdate = true; }; drawGauge();
  const p = () => ctx.piece();
  function refresh() {
    if (!ui) return; const T = p()?.T ?? 20, q = mode === 'in';
    ui.sw.innerHTML = `<span class="pl-swatch" style="background:${glowCss(T)}"></span>${L(glowName(T))}`; ui.tm.textContent = `${Math.floor(time / 60)}:${String(Math.floor(time % 60)).padStart(2, '0')}`; ui.est.hidden = !q; ui.go.textContent = L(q ? HEAT.out : HEAT.start); ui.soak.forEach(o => { o.hidden = clock == null; }); ui.fast.hidden = ind; ui.go.disabled = mode === 'move';
  }
  function load() { mode = 'move'; est = pyro = null; drawGauge(); refresh(); ind ? ctx.audio.click() : ctx.audio.door(); ctx.setHeld(false); metal.shape(p().d, p().h, ctx.barrel(), p().d0, p().h0); metal.setPits(p().pits); metal.setCrack(p().cracked); metal.setScale(crust = p().skin ? 1 : 0); billet.visible = true; billet.rotation.x = 0; ctx.worker.setCarry(true); time = 0; hist = [{ x: 0, y: p().T }];
    tl = ctx.timeline([[1.15, u => { if (ind) inCoil(1 - u); else billet.position.set(0, y0 + 0.012, 1.35 - 0.85 * ease(u)); }]], () => { tl = null; mode = 'in'; S.cam = ind ? near : close; ctx.worker.setCarry(false); if (!ind) ctx.audio.roar(); ctx.notes.plan('heat', ind ? ['heat.colour'] : ['heat.colour', 'heat.scale', ...(Tf >= 1000 ? ['heat.radiation'] : [])]); refresh(); }); }
  function out() { S.cam = wide; mode = 'move'; refresh(); ctx.worker.setCarry(true); finishHeat(p()); tl = ctx.timeline([[0.45, () => {}], [1.05, u => { if (ind) inCoil(u); else billet.position.z = 0.5 + 0.85 * ease(u); }]], () => { tl = null; mode = 'idle'; billet.visible = false; ctx.setHeld(true); if (!ctx.held()) ctx.worker.setCarry(false); const v = heatVerdict(p(), ctx.forging()); v.curve = hist; pyro = v.T; drawGauge(); ctx.audio.click(); result(v); }); }
  function result(v) {
    const f = MATERIALS[p().material].forge, fig = ctx.ui.figure(HEAT.curve), tE = hist.at(-1).x; if (clock != null) ui.body.append(fig); if (clock != null) lineChart(fig.canvas, { h: 180, x: [0, Math.max(1, tE)], y: [0, 1400], bands: [{ lo: f.Tmin, hi: f.Tmax, label: HEAT.range }], series: [{ color: HOT, data: hist }], xFmt: x => num(x, tE < 3 ? 1 : 0), tipX: x => `${num(x, 1)} ${L(UI.min)}`, yFmt: y => Math.round(y) + ' °C' });
    ui.go.hidden = true; const cold = v.T < f.Tmin && !v.scrap, low = v.defects.some(d => d.key.startsWith('lowHeat'));
    ctx.complete('heat', { Tf, timeS: Math.round(time), guess: est }, v, { title: L(fill(HEAT.result, { T: v.T })), facts: est == null ? [] : [[HEAT.guess, `${est} °C`], [HEAT.miss, `${Math.abs(est - v.T)} °C`]], again: cold || low ? { text: ind ? COIL.back : HEAT.back, fn: () => { ctx.reopen('heat'); load(); }, pass: low } : null });
  }
  return Object.assign(S, {
    /** Власний цех: індуктор замість печі */
    equip(job) { ind = hasInductor(job); clock = heatClock(job); if (ind && !coil) buildCoil(); if (coil) coil.visible = ind; oven.visible = !ind; const k = +ind; gauge.position.copy(gaugeAt[k]); gauge.rotation.x = ind ? SCREEN.tilt : 0; gauge.scale.setScalar(ind ? 1.6 : 1); light.position.set(0, ind ? IN.y + 0.55 : y0 + 0.4, ind ? zPocket + 0.35 : 1.0); S.cam = wide; },
    /** Де нагріта заготовка чекає на робота: точка цеху під її торцем */
    spot: () => S.world(0, ind ? IN.stand : y0 + 0.012, ind ? zPocket : 1.35),
    /** open(): панель керування; тут же й повторний нагрів охололої поковки */
    open() {
      const { body, foot } = ctx.ui.panel('heat'); mode = 'idle'; ui = { body };
      const s = ctx.ui.slider({ label: ind ? COIL.setT : HEAT.setT, min: 700, max: 1300, step: 10, value: Tf, unit: '°C', onInput: v => { Tf = v; pyro = null; drawGauge(); } }); body.append(s);
      const kv = el('dl', 'pl-kv', `<dt>${L(HEAT.colour)}</dt><dd></dd><dt>${L(ind ? COIL.soak : HEAT.soak)}</dt><dd></dd>`); [ui.sw, ui.tm] = kv.querySelectorAll('dd'); ui.fast = el('p', 'pl-hint pl-fast', L(HEAT.fast)); ui.soak = [ui.tm, kv.querySelectorAll('dt')[1]]; body.append(kv, ui.fast);
      const ts = [500, 600, 700, 800, 900, 1000, 1100, 1200]; body.append(el('div', '', `<div class="pl-cap">${L(HEAT.scale)}</div><div class="pl-glow">${ts.map(t => `<i style="background:linear-gradient(90deg,${glowCss(t)},${glowCss(t + 100)})"></i>`).join('')}</div><div class="pl-glowt">${[500, 700, 900, 1100, 1300].map(t => `<span>${t} °C</span>`).join('')}</div>`), el('p', 'pl-hint', L(ind ? COIL.hint : HEAT.hint)));
      ui.est = ctx.ui.slider({ label: HEAT.estimate, min: 500, max: 1300, step: 10, value: 900, unit: '°C', onInput: v => { est = v; } }); kv.after(ui.est);
      ui.go = btn('', () => (mode === 'in' ? out() : mode === 'idle' && load()), 'main'); foot.append(ui.go); refresh();
    },
    close() { S.cam = wide; ui = null; if (mode === 'in' || mode === 'move') { tl = null; mode = 'idle'; billet.visible = false; if (p().Tpeak > 500) { finishHeat(p()); ctx.setHeld(true); } ctx.worker.aim(null); ctx.worker.setCarry(ctx.held()); } },
    busy: () => mode === 'move',
    update(dt, t) {
      Tw += (Tf - Tw) * Math.min(1, dt * 0.9); const f = 1 + 0.05 * Math.sin(t * 11) + 0.04 * Math.sin(t * 27.3), [r, gg, bb] = glowRGB(Tw);
      bricks.emissive.setRGB(r, gg, bb); bricks.emissiveIntensity = 2.6 * f; light.color.setRGB(r, gg, bb); light.intensity = (2.5 + 6 * Math.max(0, (Tw - 650) / 600)) * f * (0.25 + 0.75 * doorY); mate.setT(Tw - 40); if (ind) { const T = billet.visible ? p().T : 20; light.color.setRGB(...glowRGB(T)); light.intensity = 0.7 * Math.max(0, (T - 550) / 600); }
      doorAt(ctx.active() === S.op || ctx.near() === S.op ? 1 : 0.3); if (!ind && Math.random() < dt * 7 * doorY) { const q = S.world((Math.random() - 0.5) * 0.7, y0 + 0.05, 0.6); ctx.fx.flame(q.x, q.y, q.z, 0.06, 0.6); }
      if (Math.abs(Tf - Tw) > 1 && Math.random() < 0.2) drawGauge();
      tl?.(dt);
      if (mode === 'in' && !ctx.paused()) { const d = dt * SPEED; heatStep(p(), Tw, d); time += d * (clock ?? 1); const T = p().T; if (T > 620) ctx.notes.at('heat.colour'); if (!ind && T > 960) ctx.notes.at('heat.scale'); if (!ind && T > 300 && Tw > 1000) ctx.notes.at('heat.radiation'); if (time / 60 - hist.at(-1).x > 0.08 * (clock ?? 1)) hist.push({ x: time / 60, y: p().T }); refresh(); }
      if (billet.visible) { metal.setT(p().T); metal.setAir(ind ? 1 : 0.1 + 0.9 * Math.max(0, Math.min(1, (billet.position.z - 0.6) / 0.7))); crust = Math.max(crust, Math.min(1, (p().T - 780) / 300)); metal.setScale(p().clean ? Math.min(0.05, crust) : crust); }          // окалина наростає латками
      if (tl && billet.visible) ctx.worker.aim(ind ? S.world(0, billet.position.y + p().h / 2000 * Math.cos(billet.rotation.x), billet.position.z + p().h / 2000 * Math.sin(billet.rotation.x)) : S.world(billet.position.x, y0 + 0.012 + p().h / 2000, billet.position.z), p().d / 2000, p().h / 1000); else if (ctx.active() === S.op) ctx.worker.aim(null);
      if (ctx.active() === S.op) { const w = S.world(billet.position.x, y0 + 0.05, billet.visible ? billet.position.z : 0.4); ctx.setHot(w, billet.visible ? p().T : 20); }
    },
    dispose() { metal.dispose(); mate.dispose(); mates.dispose(); bricks.dispose(); link.dispose(); linkM.dispose(); }
  });
}
