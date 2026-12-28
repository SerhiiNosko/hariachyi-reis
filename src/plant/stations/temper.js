// Відпускна піч: температура й час, кольори мінливості на шліфованому зразку-свідку. Твердість покаже лише твердомір.
import * as THREE from 'three';
import { box, cyl, cylC, tube, label, hotMaterial } from '../build.js';
import { createBase, ease, clamp01 } from './base.js';
import { TEMPER, UI, TEMPER_COLOURS, temperColour } from '../texts.js';
import { L } from '../i18n.js';
import { simulateHeatTreat } from '../sim.js';
import { hardnessEdge, HARDNESS } from '../logic.js';
import { partGeometry } from '../partmesh.js';
import { btn, el, num } from '../ui.js';

const RT = 0.97;
export function createTemper(ctx, place) {
  const S = createBase(ctx, { op: 'temper', ...place, hw: 1.2, hd: 1.05, stand: [-0.45, 1.65], cam: { pos: [0.72, 1.86, 2.75], at: [0.16, 1.13, 0.5], fov: 38 } }), g = S.group, b = S.batch(), C = 0x7f8f96, D = 0x2e383b, W = 0.8, H = 0.56, y0 = 0.9;
  b.add(box(1.9, y0, 1.6, 0.03, 2), 'enamel', C, [0, y0 / 2, -0.1]); b.add(box(1.9, 0.62, 1.6, 0.03, 2), 'enamel', C, [0, y0 + H + 0.31, -0.1]); for (const s of [-1, 1]) b.add(box((1.9 - W) / 2, H, 1.6, 0.01), 'enamel', C, [s * (W / 2 + (1.9 - W) / 4), y0 + H / 2, -0.1]); b.add(box(1.9, H, 0.2, 0), 'enamel', C, [0, y0 + H / 2, -0.8]);
  for (const x of [-0.93, 0.93]) b.add(box(0.06, 2.1, 0.06, 0.006), 'enamel', D, [x, 1.05, 0.72]); b.add(cylC(0.24, 0.3, 32), 'enamel', 0x2f5d7c, [0, 2.24, -0.2]); b.add(cylC(0.3, 0.06, 32), 'enamel', D, [0, 2.1, -0.2]);
  for (const s of [-1, 1]) for (let i = 0; i < 5; i++) b.add(cylC(0.011, 1.0, 10, 0.002), 'cast', 0x8a5a3e, [s * (W / 2 - 0.02), y0 + 0.08 + i * 0.1, 0.05], [Math.PI / 2, 0, 0]);
  b.add(box(0.34, 0.6, 0.12, 0.015), 'enamel', 0xbcc5c0, [0.73, 1.2, 0.76]); for (const s of [-1, 1]) b.add(box(0.05, 0.05, 1.5, 0.004), 'steel', 0x8c9296, [s * 0.3, y0 + 0.01, 0.45]); for (const s of [-1, 1]) b.add(box(0.05, 0.86, 0.05, 0.004), 'enamel', D, [s * 0.36, 0.43, 1.14]); b.add(box(0.8, 0.05, 0.05, 0.004), 'enamel', D, [0, 0.86, 1.14]); b.build(g);
  const inner = new THREE.Mesh(new THREE.BoxGeometry(W - 0.012, H - 0.012, 1.36), new THREE.MeshStandardMaterial({ color: 0x4a4541, side: THREE.BackSide, roughness: 0.9, emissive: 0xff4a10, emissiveIntensity: 0 })); inner.position.set(0, y0 + H / 2, 0); g.add(inner);
  const plate = label(0.26, 0.14, (x, w, h) => { x.fillStyle = '#0e1513'; x.fillRect(0, 0, w, h); }, 256); plate.position.set(0.73, 1.36, 0.825); g.add(plate); plate.material.emissive.set(0xffffff); plate.material.emissiveMap = plate.material.map; plate.material.emissiveIntensity = 0.7; const pc = plate.material.map.image.getContext('2d');
  const door = new THREE.Group(), db = S.batch(); db.add(box(0.96, 0.7, 0.09, 0.02, 2), 'enamel', 0x93a2a8, [0, 0, 0]); db.add(box(0.36, 0.05, 0.05, 0.02), 'steel', 0x9aa0a5, [0, -0.24, 0.07]); db.build(door); g.add(door);
  const tray = new THREE.Group(), tb = S.batch(); tb.add(box(0.56, 0.02, 0.5, 0.004), 'cast', 0x6d7274, [0, 0, 0]); for (const s of [-1, 1]) tb.add(box(0.02, 0.05, 0.5, 0.004), 'cast', 0x6d7274, [s * 0.28, 0.015, 0]); tb.build(tray); g.add(tray);
  const mat = hotMaterial(ctx.kit), part = new THREE.Mesh(new THREE.BufferGeometry(), mat); part.castShadow = true; part.position.set(-0.1, 0.012, 0); tray.add(part);
  const wit = new THREE.Mesh(box(0.11, 0.022, 0.075, 0.003), new THREE.MeshStandardMaterial({ color: 0xb9bec4, metalness: 0.9, roughness: 0.2, envMapIntensity: 1.4 })); wit.position.set(0.15, 0.022, 0.08); wit.castShadow = true; tray.add(wit); const bare = new THREE.Color(0xb9bec4), film = new THREE.Color();
  let Tt = 300, hours = 1, ui = null, tl = null, T = 20, dy = 0, z = 1.0, shown = '';
  const setTray = v => { z = v; tray.position.set(0, RT, v); }; setTray(0.95); const setDoor = v => { dy = v; door.position.set(0, y0 + H / 2 + v * 0.7, 0.75); }; setDoor(0); tray.visible = false;
  const gauge = v => { const s = `${Math.round(v)}|${Tt}`; if (s === shown) return; shown = s; const w = 256, h = pc.canvas.height; pc.fillStyle = '#0e1513'; pc.fillRect(0, 0, w, h); pc.textAlign = 'center'; pc.fillStyle = '#ffb648'; pc.font = '700 68px "Helvetica Neue",Arial'; pc.fillText(`${Math.round(v)}°`, w / 2, 68); pc.fillStyle = '#7fd6a2'; pc.font = '500 36px "Helvetica Neue",Arial'; pc.fillText('SP ' + Tt, w / 2, 116); plate.material.map.needsUpdate = true; }; gauge(20);
  const treat = Ttemper => { const s = ctx.job().spec, q = ctx.params('quench') ?? { Taust: 850, soakMin: s.section, medium: 'oil' }; return simulateHeatTreat({ material: ctx.piece().material, d: s.section, ...q, Ttemper, temperH: hours, target: { hrc: s.hrc } }); };
  /** Лабораторія відкрила прогноз твердості: та сама модель, округлено до одиниці. Точне число дає лише твердомір */
  function forecast() { if (!ui?.ahead) return; const v = Math.round(treat(Tt).hrcSurface); ui.ahead.textContent = v < 20 ? '< 20 HRC' : `≈ ${v} HRC`; }
  function finish(Ttemper) {
    const res = hardnessEdge(treat(Ttemper), ctx.job().spec.hrc);
    // твердість студент дізнається на твердомірі: тут показуємо решту зауважень
    const inspect = ctx.job().ops.includes('inspect'), seen = inspect ? res.defects.filter(d => !HARDNESS.includes(d.key)) : res.defects, view = { ...res, defects: seen, quality: res.scrap ? 0 : Math.max(0, Math.round(100 - seen.reduce((a, d) => a + d.penalty, 0))) };
    ctx.complete('temper', { Ttemper, temperH: hours }, res, { view, pending: inspect && !res.scrap, title: L(res.structure).replace(/^./, c => c.toUpperCase()), facts: inspect ? [] : [[TEMPER.hrc, `${Math.round(res.hrcSurface)} HRC`]], lead: inspect ? L(TEMPER.hidden) : '' });
  }
  function go() {
    ui.lock(true); const c = temperColour(Tt); film.set(c[1]); ctx.notes.plan('temper', [...(Tt >= 200 && Tt < 320 ? ['temper.film'] : Tt > 330 ? ['temper.grey'] : []), ...(Tt >= 200 ? ['temper.carbide'] : []), 'temper.now']);
    tl = ctx.timeline([[0.6, u => { setDoor(ease(u)); }], [0.7, u => { setTray(0.95 - 0.95 * ease(u)); if (u > 0.5) ctx.notes.at('temper.now', 0); }], [0.4, u => { setDoor(1 - ease(u)); if (u >= 1) ctx.audio.door(); }],
      [2.4, u => { T = 20 + (Tt - 20) * ease(clamp01(u * 1.6)); gauge(T); if (u > 0.5) ctx.notes.at('temper.carbide', 0); ui.time.textContent = `${num(hours * u, 1)} / ${num(hours, 1)} ${L(UI.hour)}`; }],
      [0.4, u => setDoor(ease(u))], [0.8, u => { setTray(0.95 * ease(u)); wit.material.color.copy(bare).lerp(film, 1); if (u > 0.8) { ctx.notes.at('temper.film', 0); ctx.notes.at('temper.grey', 0); } }], [0.7, u => { T = Tt + (Math.min(Tt, 240) - Tt) * u; }]], () => { tl = null; ctx.piece().T = 40; ui.wit.innerHTML = `<span class="pl-swatch" style="background:${c[1]}"></span>${L(c[2])}`; finish(Tt); });
  }
  return Object.assign(S, {
    open() {
      const { body, foot } = ctx.ui.panel('temper'); tl = null; T = 20; part.geometry.dispose(); part.geometry = partGeometry(ctx.job(), ctx.piece(), ctx.barrel()); tray.visible = true; setTray(0.95); setDoor(0); mat.userData.scaled = 1; wit.material.color.copy(bare);
      const lo = 200, hi = 340, stops = TEMPER_COLOURS.slice(0, 9), strip = stops.map(([t, c], i) => `${c} ${Math.max(0, ((i ? stops[i - 1][0] : lo) - lo) / (hi - lo) * 100).toFixed(0)}% ${Math.min(100, (t - lo) / (hi - lo) * 100).toFixed(0)}%`).slice(1).join(',');
      const a = ctx.ui.slider({ label: TEMPER.setT, min: 100, max: 750, step: 10, value: Tt, unit: '°C', onInput: v => { Tt = v; gauge(20); forecast(); } }), h = ctx.ui.slider({ label: TEMPER.hours, min: 0.5, max: 4, step: 0.5, value: hours, unit: UI.hour, digits: 1, onInput: v => { hours = v; forecast(); } });
      const kv = el('dl', 'pl-kv', `<dt>${L(TEMPER.hours)}</dt><dd>–</dd><dt>${L(TEMPER.witness)}</dt><dd>–</dd>`), dd = kv.querySelectorAll('dd');
      const ahead = ctx.hint('forecastHrc') ? el('dl', 'pl-kv', `<dt>${L(TEMPER.ahead)}</dt><dd></dd>`) : null; body.append(a, h, ...(ahead ? [ahead] : []), el('div', '', `<div class="pl-cap">${L(TEMPER.colours)}</div><div style="height:28px;border-radius:5px;background:linear-gradient(90deg,${strip})"></div><div class="pl-glowt">${[200, 235, 270, 305, 340].map(t => `<span>${t} °C</span>`).join('')}</div>`), kv, el('p', 'pl-hint', L(TEMPER.hint)));
      const g1 = btn(L(TEMPER.go), () => { if (!tl) go(); }, 'main'), g2 = btn(L(TEMPER.skip), () => { if (!tl) { ui.lock(true); finish(20); } }, 'quiet');
      foot.append(g1, g2);       // «Пропустити» стоїть над головною (order у стилі .quiet), але з клавіатури першою йде головна
      ui = { ahead: ahead?.querySelector('dd'), time: dd[0], wit: dd[1], lock: d => { a.disable(d); h.disable(d); g1.disabled = g2.disabled = d; } }; forecast();
    },
    close() { ui = null; tl = null; tray.visible = false; setDoor(0); T = 20; },
    busy: () => !!tl,
    update(dt, t) { tl?.(dt); const k = clamp01((T - 480) / 270); inner.material.emissiveIntensity = k * 0.9; if (ctx.active() === S.op) { mat.userData.setT(T); ctx.setHot(S.world(-0.1, RT + 0.05, z), T); } },
    dispose() { mat.dispose(); inner.material.dispose(); }
  });
}
