// Кривошипний штампувальний прес: розріз штампа, метал заповнює рівчак за результатом simulateDieForging, графік зусилля.
import * as THREE from 'three';
import { label, hotMaterial, flatLathe, canvasTexture } from '../build.js';
import { createBillet } from '../billet.js';
import DIEPRESS from '../models/diepress.js';
import { addDetail, detailTexture } from '../models/load.js';
import { createBase, ease, clamp01 } from './base.js';
import { DIE, UI } from '../texts.js';
import { L, fill } from '../i18n.js';
import { simulateDieForging, DIE_PARTS, DIE_PRESSES } from '../sim.js';
import { metalShape, cavity, GUTTER } from '../diefill.js';
import { MATERIALS } from '../../ported/sim/materials.js';
import { lineChart, COOL } from '../charts.js';
import { btn, el, num } from '../ui.js';

const ANG = 0.5, START = ANG + Math.PI / 4, LEN = Math.PI * 1.5, YP = 0.99, ZD = 0.55, OPEN = 0.3;
/** Лампа над станцією тіні не дає і світила б крізь верх преса: під траверсою приглушуємо лампу й сонце, жар поковки (точкове світло) – ні */
function shadeInside(mat, g) {
  g.updateWorldMatrix(true, false); const inv = { value: g.matrixWorld.clone().invert() }, old = mat.onBeforeCompile, key = mat.customProgramCacheKey(), SPOT = '#if ( NUM_SPOT_LIGHTS > 0 ) && defined( RE_Direct )';
  mat.onBeforeCompile = (s, r) => {
    old.call(mat, s, r); s.uniforms.toSt = inv;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n uniform mat4 toSt; varying vec3 vSt;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vSt = (toSt * modelMatrix * vec4(position, 1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n varying vec3 vSt;')
      .replace('#include <lights_fragment_begin>', THREE.ShaderChunk.lights_fragment_begin.replace(SPOT, 'vec3 pD = reflectedLight.directDiffuse, pS = reflectedLight.directSpecular;\n' + SPOT) + `
      { float under = smoothstep(.93, .84, abs(vSt.x)) * smoothstep(4.6, 4.3, vSt.y) * smoothstep(1.25, .95, vSt.z), k = mix(1., mix(.10, .42, smoothstep(-.4, 1., vSt.z)), under);
        reflectedLight.directDiffuse = mix(pD, reflectedLight.directDiffuse, k); reflectedLight.directSpecular = mix(pS, reflectedLight.directSpecular, k); }`);
  }; mat.customProgramCacheKey = () => key + 'under';
}

export function createDiePress(ctx, place) {
  const S = createBase(ctx, { op: 'die', ...place, hw: 1.65, hd: 1.35, stand: [-0.62, 1.75], cam: { pos: [0.34, 1.36, 1.24], at: [0, 1.02, ZD], fov: 33 } }), g = S.group;
  // модель (dev/plant_models/diepress.py): станина, стіл і штамповий блок; рухомі – повзун і маховик. Самі штампи будуються нижче з профілю рівчака
  const slide = new THREE.Group(), wheel = new THREE.Group(); slide.position.set(0, YP, ZD - 0.2); wheel.position.set(1.72, 5.05, -0.2); g.add(slide, wheel);
  ctx.loadModel(DIEPRESS, { scale: 4, bump: 0.00008, rough: 0.12 }).then(M => { if (!M) return; M.mat.roughness = 1.1; shadeInside(M.mat, g); for (const [o, k] of [[g, 'base'], [slide, 'slide'], [wheel, 'wheel']]) { const q = new THREE.Mesh(M.geo[k], M.mat); q.castShadow = q.receiveShadow = true; o.add(q); } });
  const plate = label(0.82, 0.2, (x, w, h) => { x.fillStyle = '#e8ece6'; x.fillRect(0, 0, w, h); x.fillStyle = '#20323c'; x.textAlign = 'center'; x.font = `700 ${h * 0.52}px "Helvetica Neue",Arial`; x.fillText('25 / 40 МН', w / 2, h * 0.68); }); plate.position.set(0, 5.0, 1.104); g.add(plate);
  // штамп: дві половини з вирізаною чвертю
  const hatch = canvasTexture(128, 128, (x, w, h) => { x.fillStyle = '#93a7b3'; x.fillRect(0, 0, w, h); x.strokeStyle = '#4b606d'; x.lineWidth = 5; for (let i = -4; i < 9; i++) { x.beginPath(); x.moveTo(i * 32, 0); x.lineTo(i * 32 + 128, 128); x.stroke(); } }); hatch.wrapS = hatch.wrapT = THREE.RepeatWrapping;
  const dieM = new THREE.MeshStandardMaterial({ color: 0x8a9297, metalness: 0.85, roughness: 0.36, side: THREE.DoubleSide }), cutM = new THREE.MeshStandardMaterial({ map: hatch, metalness: 0.1, roughness: 0.6, side: THREE.DoubleSide });
  const lower = new THREE.Group(), upper = new THREE.Group(); lower.position.set(0, YP, ZD); g.add(lower); slide.add(upper); upper.position.z = 0.2;
  let part = null, flashT = 1.6;
  if (ctx.quality.id !== 'low') addDetail(dieM, detailTexture(ctx.kit), { scale: 11, bump: 0.00004, rough: 0.35 });
  // зріз штампотримача: інша деталь – штрихування в інший бік; темніше за штамп, щоб око лишалося на рівчаку
  const holdM = new THREE.MeshStandardMaterial({ map: hatch, color: 0x4d565b, metalness: 0.1, roughness: 0.75 });
  for (const [w, h, y] of [[0.7, 0.066, 0.118], [0.488, 0.298, 0.312]]) { const q = new THREE.PlaneGeometry(w, h), uv = q.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, -uv.getX(i) * w * 16, uv.getY(i) * h * 16); const c = new THREE.Mesh(q, holdM); c.position.set(0, y, 0.1805); c.receiveShadow = true; slide.add(c); }
  function dies() {
    for (const [grp, s] of [[upper, 1], [lower, -1]]) {
      grp.children.slice().forEach(c => { c.geometry.dispose(); grp.remove(c); }); const Ro = part.D / 2 + part.land.b + GUTTER.w + 22, pts = [], h = 78; for (let i = 0; i <= 90; i++) { const r = Math.max(0.05, Ro * i / 90); pts.push(new THREE.Vector2(r / 1000, cavity(part, r, flashT)[s > 0 ? 0 : 1] / 1000)); }
      pts.push(new THREE.Vector2(Ro / 1000, s * h / 1000), new THREE.Vector2(0.00005, s * h / 1000));
      grp.add(new THREE.Mesh(flatLathe(pts.slice(0, -1), 60, START, LEN), dieM), new THREE.Mesh(flatLathe(pts.slice(-2), 60, START, LEN), dieM));
      const sh = new THREE.Shape(pts); for (const a of [START, START + LEN]) { const c = new THREE.ShapeGeometry(sh), uv = c.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * 26, uv.getY(i) * 26); c.rotateY(a - Math.PI / 2); grp.add(new THREE.Mesh(c, cutM)); }
      grp.children.forEach(m => { m.castShadow = m.receiveShadow = true; });
    }
  }
  // метал: стала топологія, вершини переписуються
  const n = 60, m = 48, out = { r: new Float32Array(n), top: new Float32Array(n), bot: new Float32Array(n) }, mat = hotMaterial(ctx.kit), core = hotMaterial(ctx.kit); mat.side = core.side = THREE.DoubleSide; core.userData.core = true;
  const mg = new THREE.BufferGeometry(), P = new Float32Array(n * (m + 1) * 2 * 3), U = new Float32Array(n * (m + 1) * 2 * 2), I = []; for (let s = 0; s < 2; s++) for (let j = 0; j < m; j++) for (let i = 0; i < n - 1; i++) { const a = s * n * (m + 1) + j * n + i, c = a + n; s ? I.push(a, a + 1, c, a + 1, c + 1, c) : I.push(a, c, a + 1, a + 1, c, c + 1); }
  mg.setAttribute('position', new THREE.BufferAttribute(P, 3)); mg.setAttribute('uv', new THREE.BufferAttribute(U, 2)); mg.setIndex(I); const metal = new THREE.Mesh(mg, mat); metal.frustumCulled = false; metal.castShadow = true;
  const cg = new THREE.BufferGeometry(), CP = new Float32Array(n * 4 * 3), CU = new Float32Array(n * 4 * 2), CI = []; for (let s = 0; s < 2; s++) for (let i = 0; i < n - 1; i++) { const a = s * 2 * n + i * 2; CI.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } cg.setAttribute('position', new THREE.BufferAttribute(CP, 3)); cg.setAttribute('uv', new THREE.BufferAttribute(CU, 2)); cg.setIndex(CI); const cut = new THREE.Mesh(cg, core); cut.frustumCulled = false;
  const work = new THREE.Group(); work.add(metal, cut); work.position.copy(lower.position); work.visible = false; g.add(work);
  const billet = createBillet(ctx.kit), whole = billet.mesh; whole.visible = false; g.add(whole);
  function setMetal(gap, f, V) {
    metalShape(part, { gap, fill: f, V, flashT, r0: part.D * 0.31 }, out);
    for (let s = 0; s < 2; s++) for (let j = 0; j <= m; j++) { const a = START + LEN * j / m, sn = Math.sin(a), cs = Math.cos(a); for (let i = 0; i < n; i++) { const k = s * n * (m + 1) + j * n + i, r = out.r[i] / 1000; P[k * 3] = r * sn; P[k * 3 + 1] = (s ? out.bot[i] : out.top[i]) / 1000; P[k * 3 + 2] = r * cs; U[k * 2] = r * sn * 8; U[k * 2 + 1] = r * cs * 8; } }
    for (let s = 0; s < 2; s++) { const a = s ? START + LEN : START, sn = Math.sin(a), cs = Math.cos(a); for (let i = 0; i < n; i++) for (let q = 0; q < 2; q++) { const k = s * 2 * n + i * 2 + q, r = out.r[i] / 1000, y = (q ? out.bot[i] : out.top[i]) / 1000; CP[k * 3] = r * sn; CP[k * 3 + 1] = y; CP[k * 3 + 2] = r * cs; CU[k * 2] = r * 8; CU[k * 2 + 1] = y * 8; } }
    mg.attributes.position.needsUpdate = mg.attributes.uv.needsUpdate = cg.attributes.position.needsUpdate = cg.attributes.uv.needsUpdate = true; mg.computeVertexNormals(); cg.computeVertexNormals();
  }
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
      const T = tl || res ? (res && !tl ? ctx.piece().T : heat) : 20; mat.userData.setT(T); billet.setT(T); core.userData.setT(Math.min(1250, T + 25)); core.emissiveIntensity *= 1.25;
      ctx.setHot(S.world(0, YP + 0.05, whole.visible ? whole.position.z : ZD + 0.12), work.visible || whole.visible ? T : 20);
    },
    dispose() { mat.dispose(); billet.dispose(); core.dispose(); dieM.dispose(); cutM.dispose(); holdM.dispose(); hatch.dispose(); }
  });
}
