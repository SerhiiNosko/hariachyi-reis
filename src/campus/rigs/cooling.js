// Стенд «Холодіння на бойку»: розжарена поковка в кліщах, холодний бойок, тепловізор на штативі. Температура – з coolStep цеху (LABS.cooling), 30 с показано за кілька секунд.
import * as THREE from 'three';
import { Batch, box, cyl, cylC, tube, bolts } from '../kit.js';
import { createBillet } from '../../plant/billet.js';
import { glowRGB } from '../../plant/build.js';
import { MATERIALS } from '../../ported/sim/materials.js';
import { ease, seg, num } from '../schemes/draw.js';
import { L, tri as T } from '../i18n.js';
import { BENCH, addBench } from './bench.js';

const Y0 = BENCH + 0.115, LIFT = 0.032, DOWN = 0.7, FREE = 0.6, WATCH = 5.2, FONT = '"Helvetica Neue","Segoe UI",sans-serif';
const TXT = { mean: T('Середня температура', 'Mean temperature', 'Mittlere Temperatur'), t: T('{t} с', '{t} s', '{t} s'), lim: T('межа', 'limit', 'Grenze'), sch: T('розподіл – схема', 'pattern: schematic', 'Verteilung: Schema') };
// палітра тепловізора: 0…1200 °C
const STOPS = [[0, 6, 4, 22], [0.18, 44, 12, 96], [0.4, 150, 24, 110], [0.67, 224, 74, 48], [0.84, 250, 158, 38], [1, 255, 238, 150]], TOP = 1200;
const PAL = new Uint8Array(256 * 3); for (let i = 0; i < 256; i++) { const u = i / 255, k = STOPS.findIndex(q => u <= q[0]), b = STOPS[Math.max(1, k)], a = STOPS[Math.max(1, k) - 1], f = (u - a[0]) / (b[0] - a[0]); for (let j = 0; j < 3; j++) PAL[i * 3 + j] = a[j + 1] + (b[j + 1] - a[j + 1]) * f; }

export function createCoolingRig(parent, kit, setup) {
  const g = new THREE.Group(), b = new Batch(kit), DK = 0x2c3436, ST = 0xc3c9cc; parent.add(g); addBench(b, 1.04, 0.64);
  // бойок на підставці
  b.add(box(0.3, 0.045, 0.27, 0.008, 2), 'cast', 0x5a6063, [0, BENCH + 0.0225, 0]); bolts(b, 4, 0.155, [0, BENCH + 0.045, 0], [0, Math.PI / 4, 0], 0.014); b.add(cylC(0.098, 0.07, 56, 0.005), 'steel', 0x99a1a5, [0, Y0 - 0.035, 0]);
  // стійка, якою ходять кліщі
  b.add(box(0.12, 0.02, 0.1, 0.005), 'enamel', DK, [0, BENCH + 0.01, -0.245]); for (const x of [-0.03, 0.03]) b.add(cylC(0.008, 0.25, 16, 0.002), 'steel', ST, [x, BENCH + 0.125, -0.245]); b.add(box(0.09, 0.02, 0.036, 0.005), 'enamel', DK, [0, BENCH + 0.25, -0.245]);
  // дрібниці на столі: холодні зразки тієї самої маси, щипці, рукавиця
  [[0.08, 0.025], [0.05, 0.0316], [0.03, 0.0408]].forEach(([h, r], i) => b.add(cylC(r, h, 32, 0.003), 'cast', 0x6d7275, [0.27 + i * 0.09 + (i > 1 ? 0.004 : 0), BENCH + h / 2, 0.17 - i * 0.02]));
  for (const s of [-1, 1]) b.add(tube([[-0.42, BENCH + 0.008, 0.2 + s * 0.022], [-0.3, BENCH + 0.008, 0.21 + s * 0.012], [-0.25, BENCH + 0.008, 0.215 - s * 0.006], [-0.2, BENCH + 0.008, 0.22 - s * 0.018], [-0.165, BENCH + 0.008, 0.222 - s * 0.004]], 0.005, 18, 7), 'steel', 0x767d81); b.add(cylC(0.009, 0.014, 12, 0.002), 'steel', 0x8a9195, [-0.262, BENCH + 0.012, 0.2145]);
  // штатив: три ноги, колонка, голівка
  const TR = [0.62, 0, 0.36], HY = 1.17; for (let i = 0; i < 3; i++) { const a = i / 3 * 6.283 + 0.5, x = Math.cos(a) * 0.24, z = Math.sin(a) * 0.24; b.add(tube([[TR[0] + x * 0.1, 0.94, TR[2] + z * 0.1], [TR[0] + x * 0.55, 0.475, TR[2] + z * 0.55], [TR[0] + x, 0.012, TR[2] + z]], 0.0105, 8, 8), 'enamel', DK); b.add(cylC(0.016, 0.02, 12, 0.003), 'glossy', 0x15191b, [TR[0] + x, 0.01, TR[2] + z]); }
  b.add(cylC(0.03, 0.06, 20, 0.005), 'enamel', DK, [TR[0], 0.945, TR[2]]); b.add(cylC(0.012, 0.17, 16, 0.002), 'steel', ST, [TR[0], 1.04, TR[2]]); b.add(cylC(0.024, 0.03, 20, 0.004), 'enamel', DK, [TR[0], HY - 0.052, TR[2]]);
  b.add(tube([[TR[0] + 0.07, HY + 0.01, TR[2] + 0.045], [TR[0] + 0.14, HY - 0.14, TR[2] + 0.02], [0.72, 0.8, 0.02], [0.64, 0.82, -0.4], [0.42, 1.24, -0.46]], 0.005, 34, 6), 'glossy', 0x22282b); b.build(g);
  const cam = new THREE.Group(), cb = new Batch(kit), dx = -TR[0], dy = Y0 + 0.03 - HY, dz = -TR[2]; cam.position.set(TR[0], HY, TR[2]); cam.rotation.order = 'YXZ'; cam.rotation.set(Math.atan2(-dy, Math.hypot(dx, dz)), Math.atan2(dx, dz), 0); g.add(cam);
  cb.add(box(0.075, 0.08, 0.15, 0.012, 3), 'enamel', 0x3c4a50, [0, 0, 0]); cb.add(box(0.079, 0.022, 0.12, 0.005, 2), 'enamel', 0xc98a1e, [0, 0.012, -0.005]); cb.add(cylC(0.029, 0.045, 32, 0.004), 'glossy', 0x1c2124, [0, 0, 0.095], [Math.PI / 2, 0, 0]); cb.add(cylC(0.022, 0.004, 32, 0.001), 'glossy', 0x6b2f3c, [0, 0, 0.1175], [Math.PI / 2, 0, 0]); cb.add(box(0.03, 0.012, 0.07, 0.004), 'glossy', 0x1c2124, [0, 0.055, 0]); for (const z of [-0.028, 0.028]) cb.add(box(0.014, 0.022, 0.012, 0.003), 'glossy', 0x1c2124, [0, 0.045, z]); cb.build(cam);
  // кліщі: поперечина на стійці й дві губки
  const arm = new THREE.Group(), jaws = [-1, 1].map(s => { const j = new THREE.Group(), q = new Batch(kit); q.add(box(0.009, 0.01, 0.25, 0.002), 'steel', 0x6b7377, [s * 0.0045, 0, -0.105]); q.add(box(0.012, 0.01, 0.03, 0.002), 'cast', 0x4b5255, [s * 0.006, 0, 0]); q.build(j); arm.add(j); return j; }), ab = new Batch(kit); ab.add(box(0.21, 0.022, 0.03, 0.004), 'enamel', 0x8a3b2a, [0, 0, -0.226]); ab.add(box(0.09, 0.03, 0.045, 0.004), 'enamel', DK, [0, 0, -0.245]); ab.build(arm); g.add(arm);
  const slide = arm.children.filter(o => !jaws.includes(o));
  // поковка й світло від неї на бойку
  const bil = createBillet(kit), hot = new THREE.Mesh(new THREE.CircleGeometry(1, 40), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Color() }, r: { value: 0.3 } }, vertexShader: 'varying vec2 p; void main(){ p = position.xy; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }', fragmentShader: 'varying vec2 p; uniform vec3 c; uniform float r; void main(){ float d = length(p), k = smoothstep(1., r, d); gl_FragColor = vec4(c * k * k, 1.); }' }));
  bil.setScale(0.16); hot.rotation.x = -Math.PI / 2; hot.position.y = Y0 + 0.0008; hot.scale.setScalar(0.094); g.add(bil.mesh, hot);
  let h = 0, d = 0, Tn = setup.T0, sec = 0, run = null, clock = 0; const rgb = [0, 0, 0];
  function setT(t, die) { Tn = t; bil.setT(t); bil.onDie(die); glowRGB(t, rgb); hot.material.uniforms.c.value.setRGB(...rgb).multiplyScalar(0.34 * (0.35 + 0.65 * die)); }
  /** lift – висота над бойком, open – губки розійшлися, back – кліщі відійшли назад */
  function pose(lift, open, back) { bil.mesh.position.y = Y0 + lift; arm.position.set(0, Y0 + Math.max(0.007, h / 2000) + (open ? 0 : lift), 0); jaws.forEach((j, i) => { j.position.set((i ? 1 : -1) * (d / 2000 * 1.015 + 0.012 * open), 0, -back); }); slide.forEach(o => { o.position.z = 0; }); }
  function form(v) { h = v; d = setup.d * Math.sqrt(setup.h / v); const e = Math.log(setup.h / v); bil.shape(d, h, 0.09 * Math.min(1, e), setup.d, setup.h); hot.material.uniforms.r.value = Math.min(0.9, d / 2000 / 0.094 * 0.96); }
  function hold(v) { run = null; sec = 0; form(v); setT(setup.T0, 0); pose(LIFT, 0, 0); }
  hold(setup.start ?? 60);

  // ---------- картинка тепловізора ----------
  const IW = 160, IH = 78, off = document.createElement('canvas'); off.width = IW; off.height = IH; const ox = off.getContext('2d'), img = ox.createImageData(IW, IH), Tmin = MATERIALS[setup.material].forge.Tmin;
  return {
    group: g, live: true, monitor: [[0.36, 1.36, -0.36], -0.12], cam: { wide: { pos: [0.12, 1.56, 2.4], at: [-0.17, 1.16, 0], fov: 40 }, close: { pos: [0.2, 1.32, 1.14], at: [0.17, 1.2, 0], fov: 36 } },
    preview(v) { hold(v); }, get busy() { return !!run; },
    start(q, onTick, done) { hold(q.vars.v); run = { q, onTick, done }; clock = 0; },
    update(dt) {
      if (!run) return; clock += dt; const { q, onTick, done } = run, a = ease(seg(clock, 0, DOWN)), o = seg(clock, DOWN, DOWN + 0.2), r = ease(seg(clock, DOWN + 0.15, DOWN + FREE)), u = seg(clock, DOWN, DOWN + WATCH), c = q.res.curve, x = u * (c.length - 1), i = Math.min(c.length - 2, Math.floor(x));
      sec = setup.time * u; setT(c[i].y + (c[i + 1].y - c[i].y) * (x - i), Math.min(1, u * 5)); pose(LIFT * (1 - a), o, 0.15 * r); if (u > 0) onTick(u); if (u >= 1) { run = null; done(); }
    },
    /** Теплове зображення: силует поковки на бойку. Число – середня температура з моделі, колір біля країв – схематично */
    screen(x, W, H) {
      const k = 0.84, cx = 58, y0 = 69, R = d / 2, contact = Math.min(1, sec / 6), up = sec > 0 ? 0 : 3; let n = 0;
      for (let j = 0; j < IH; j++) for (let i = 0; i < IW; i++) {
        const X = Math.abs(i - cx) / k, Y = (y0 - j) / k - up; let t = 24 + 5 * Math.sin(i * 12.9 + j * 78.2);
        if (Y >= 0 && Y < h && X < R) t = Tn + 40 - 90 * Math.exp(-(R - X) / 4) - 55 * Math.exp(-(h - Y) / 4) - 150 * contact * Math.exp(-Y / 4) + 9 * Math.sin(i * 7.1 + j * 3.7);
        else if (j > y0 && X < 98) { const q = Math.hypot(Math.max(0, X - R), (j - y0) / k); t = 100 + (0.4 * Tn * contact) * Math.exp(-q / 9) + 4 * Math.sin(i * 5.3 + j * 9.1); } else if (X < R + 14) t += 60 * Math.exp(-Math.hypot(Math.max(0, X - R), Math.max(0, Y - h)) / 5);
        const p = Math.min(255, Math.max(0, Math.round(t / TOP * 255))) * 3; img.data[n++] = PAL[p]; img.data[n++] = PAL[p + 1]; img.data[n++] = PAL[p + 2]; img.data[n++] = 255;
      }
      ox.putImageData(img, 0, 0); x.imageSmoothingEnabled = true; x.fillStyle = '#0b0a18'; x.fillRect(0, 0, W, H); x.drawImage(off, 0, 0, W, W * IH / IW);
      // шкала з межею кування
      const sx = W - 34, st = 22, sh = 190, sy = t => st + sh * (1 - t / TOP); for (let i = 0; i < sh; i++) { const p = Math.round((1 - i / sh) * 255) * 3; x.fillStyle = `rgb(${PAL[p]},${PAL[p + 1]},${PAL[p + 2]})`; x.fillRect(sx, st + i, 16, 1.5); } x.strokeStyle = '#cfd6e4'; x.lineWidth = 1; x.strokeRect(sx, st, 16, sh);
      x.fillStyle = '#fff'; x.textAlign = 'right'; x.textBaseline = 'middle'; x.font = `600 19px ${FONT}`; x.fillText('1200', sx - 8, sy(1200) + 4); x.fillText('0', sx - 8, sy(0) - 6); x.fillText(`${Tmin} – ${L(TXT.lim)}`, sx - 14, sy(Tmin)); x.lineWidth = 3; x.strokeStyle = '#fff'; x.beginPath(); x.moveTo(sx - 9, sy(Tmin)); x.lineTo(sx + 21, sy(Tmin)); x.stroke();
      // рядок із числом
      x.fillStyle = '#0b0a18'; x.fillRect(0, 236, W, H - 236); x.textAlign = 'left'; x.fillStyle = '#b9c3d8'; x.font = `500 21px ${FONT}`; x.fillText(L(TXT.mean), 18, 256); x.fillStyle = Tn < Tmin ? '#8fc4ff' : '#ffd27a'; x.font = `700 38px ${FONT}`; x.fillText(`${num(Tn)} °C`, 18, 289); x.textAlign = 'right'; x.fillStyle = '#b9c3d8'; x.font = `500 18px ${FONT}`; x.fillText(L(TXT.sch), W - 18, 256); x.font = `700 38px ${FONT}`; x.fillStyle = '#fff'; x.fillText(L(TXT.t).replace('{t}', num(sec)), W - 18, 289);
    },
    reset() { hold(h || setup.start); },
    dispose() { bil.dispose(); hot.material.dispose(); parent.remove(g); g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }
  };
}
