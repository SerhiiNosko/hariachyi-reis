// Стенд «Прокатка»: малий реверсивний стан дуо. Штабка з нанесеною сіткою йде між валками; де який метал зараз – зі сталості об'єму, кути – з моделі.
import * as THREE from 'three';
import { Batch, box, cylC, bolts, canvasTexture } from '../kit.js';
import { ease, num } from '../schemes/draw.js';
import { L, tri as T } from '../i18n.js';
import { LABS } from '../labs.js';

const YP = 1.0, LEN = 0.3, NS = 64, mm = 1e-3, REST = 0.19;
/** Камера: вхід у валки й монітор; вихідний стіл із готовою штабою */
const ENTRY = { pos: [0.16, 1.5, 1.12], at: [0.2, 1.17, -0.4], fov: 42 }, EXIT = { pos: [-0.96, 1.62, -0.84], at: [-0.02, 1.04, -0.5], fov: 38 };
export function createRollingRig(parent, kit, setup) {
  const g = new THREE.Group(), R = setup.D / 2 * mm, H0 = setup.h0 * mm, HB = setup.b / 2 * mm, b = new Batch(kit), GR = 0x4d7a6b, DK = 0x2c3436, ST = 0x8f979b, X = 0.155; g.position.set(0.06, 0, -0.32); g.rotation.y = 0.62; parent.add(g);
  // ---------- станина, стояки кліті, привід ----------
  b.add(box(0.62, 0.68, 0.46, 0.02, 2), 'enamel', GR, [0, 0.38, 0]); b.add(box(0.7, 0.05, 0.54, 0.01), 'enamel', DK, [0, 0.025, 0]); b.add(box(0.6, 0.03, 0.44, 0.006), 'steel', ST, [0, 0.735, 0]); b.add(box(0.3, 0.34, 0.012, 0.006), 'enamel', 0x5c8a7b, [0, 0.36, 0.232]);
  for (const s of [-1, 1]) { const x = s * X; for (const z of [-1, 1]) b.add(box(0.062, 0.6, 0.07, 0.008, 2), 'enamel', GR, [x, 1.04, z * 0.125]); b.add(box(0.066, 0.075, 0.32, 0.012, 2), 'enamel', GR, [x, 1.36, 0]); b.add(box(0.066, 0.04, 0.32, 0.008), 'enamel', GR, [x, 0.77, 0]); for (const z of [-0.145, 0.145]) b.add(cylC(0.013, 0.02, 6, 0.002), 'steel', 0xaab0b3, [x, 0.758, z + Math.sign(z) * 0.02]);
    b.add(box(0.05, 0.13, 0.168, 0.006), 'cast', 0x596266, [x, YP - R, 0]); if (s < 0) { b.add(cylC(0.052, 0.016, 28, 0.003), 'steel', 0xb9c0c4, [x - 0.032, YP - R, 0], [0, 0, Math.PI / 2]); bolts(b, 6, 0.04, [x - 0.041, YP - R, 0], [0, 0, Math.PI / 2], 0.007); } }
  b.add(box(0.37, 0.05, 0.085, 0.01, 2), 'enamel', DK, [0, 1.42, 0]); b.add(cylC(0.03, 0.05, 24, 0.004), 'steel', 0x9aa2a6, [0, 1.46, 0]); b.add(box(0.46, 0.36, 0.34, 0.014, 2), 'enamel', DK, [0.72, 0.18, 0]); b.add(box(0.2, 0.42, 0.28, 0.018, 2), 'enamel', GR, [0.6, 0.57 + 0.43, 0]); b.add(box(0.2, 0.44, 0.24, 0.01), 'enamel', DK, [0.6, 0.56, 0]); b.add(cylC(0.105, 0.3, 32, 0.012), 'enamel', 0x5b6a70, [0.87, 0.92, 0], [0, 0, Math.PI / 2]); b.add(box(0.22, 0.44, 0.18, 0.008), 'enamel', DK, [0.87, 0.58, 0]); b.add(cylC(0.112, 0.05, 32, 0.008), 'enamel', DK, [1.03, 0.92, 0], [0, 0, Math.PI / 2]);
  // столи з боковими лінійками
  for (const s of [-1, 1]) { const z = s * 0.33; b.add(box(0.19, 0.012, 0.42, 0.002), 'steel', 0xa7aeb2, [0, YP - 0.0085, z]); for (const x of [-1, 1]) b.add(box(0.012, 0.022, 0.38, 0.002), 'steel', 0x7f888d, [x * (HB + 0.0085), YP + 0.006, z + s * 0.02]); for (const x of [-0.075, 0.075]) b.add(box(0.02, 0.23, 0.02, 0.003), 'enamel', DK, [x, 0.875, s * 0.5]); b.add(box(0.17, 0.02, 0.3, 0.003), 'enamel', DK, [0, 0.77, s * 0.36]); }
  // пульт: пуск, стоп, аварійна кнопка
  b.add(box(0.05, 0.62, 0.05, 0.006), 'enamel', DK, [-0.36, 0.52, 0.16]); b.add(box(0.12, 0.17, 0.08, 0.012, 2), 'enamel', 0xd8ddd9, [-0.36, 0.9, 0.17]); for (const [y, c, r] of [[0.95, 0x1f8a45, 0.013], [0.905, 0x2b2f31, 0.013]]) b.add(cylC(r, 0.014, 20, 0.003), 'glossy', c, [-0.36, y, 0.214], [Math.PI / 2, 0, 0]); b.add(cylC(0.021, 0.024, 24, 0.005), 'glossy', 0xb3180f, [-0.36, 0.855, 0.218], [Math.PI / 2, 0, 0]); b.build(g);

  // ---------- валки: бочка, шийки, жовті риски, щоб було видно обертання ----------
  const roll = () => { const o = new THREE.Group(), q = new Batch(kit), ax = [0, 0, Math.PI / 2]; q.add(cylC(R, 0.236, 72, 0.004), 'steel', 0xc9d0d3, [0, 0, 0], ax); q.add(cylC(0.045, 0.4, 28, 0.003), 'steel', 0x9aa2a6, [0.04, 0, 0], ax); q.add(cylC(0.036, 0.26, 20, 0.004), 'cast', 0x4a5256, [0.37, 0, 0], ax); for (const x of [0.25, 0.47]) q.add(box(0.05, 0.088, 0.062, 0.008), 'cast', 0x6d767a, [x, 0, 0]); for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; for (const x of [-0.1, 0.1]) q.add(box(0.026, 0.0024, 0.007, 0), 'enamel', 0xe8b21a, [x, Math.cos(a) * R, Math.sin(a) * R], [a, 0, 0]); } q.build(o); return o; };
  const low = roll(), up = new THREE.Group(), top = roll(), ch = new Batch(kit); low.position.y = YP - R; g.add(low); up.add(top); g.add(up);
  for (const s of [-1, 1]) { ch.add(box(0.05, 0.13, 0.168, 0.006), 'cast', 0x596266, [s * X, 0, 0]); ch.add(cylC(0.017, 0.24, 20, 0.002), 'steel', 0xb9c0c4, [s * X, 0.185, 0]); if (s < 0) ch.add(cylC(0.052, 0.016, 28, 0.003), 'steel', 0xb9c0c4, [s * X - 0.032, 0, 0], [0, 0, Math.PI / 2]); } ch.build(up);
  // натискний механізм: штурвал і шкала зазору
  const wheel = new THREE.Group(), wb = new Batch(kit); wb.add(new THREE.TorusGeometry(0.085, 0.009, 10, 40), 'glossy', 0x23282b, [0, 0, 0], [Math.PI / 2, 0, 0]); for (let i = 0; i < 3; i++) wb.add(box(0.165, 0.008, 0.014, 0.003), 'steel', 0x9aa2a6, [0, 0, 0], [0, i * Math.PI / 3, 0]); wb.add(cylC(0.02, 0.05, 20, 0.004), 'steel', 0xb9c0c4, [0, -0.012, 0]); wb.build(wheel); wheel.position.set(0, 1.5, 0); g.add(wheel);

  // ---------- штабка: перерізи вздовж, сітка 10 × 10 мм розтягується разом із металом ----------
  const P = new Float32Array((NS * 8 + 8) * 3), UV = new Float32Array((NS * 8 + 8) * 2), I = []; for (let j = 0; j < NS - 1; j++) for (let f = 0; f < 4; f++) { const a = j * 8 + f * 2, c = a + 8; I.push(a, a + 1, c, a + 1, c + 1, c); } const e0 = NS * 8; I.push(e0, e0 + 2, e0 + 1, e0, e0 + 3, e0 + 2, e0 + 4, e0 + 5, e0 + 6, e0 + 4, e0 + 6, e0 + 7);
  for (let j = 0; j < NS; j++) for (let f = 0; f < 4; f++) for (let k = 0; k < 2; k++) { const i = (j * 8 + f * 2 + k) * 2; UV[i] = j / (NS - 1) * LEN / 0.1; UV[i + 1] = f % 2 ? 0.05 : k * setup.b / 100; }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(P, 3)); sg.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); sg.setIndex(I);
  const grid = canvasTexture(512, 512, (x, w) => { x.fillStyle = '#dfe4e6'; x.fillRect(0, 0, w, w); x.strokeStyle = '#1f4e7a'; x.lineWidth = 5; for (let i = 0; i < 10; i++) { const q = (i + 0.02) * w / 10; x.beginPath(); x.moveTo(q, 0); x.lineTo(q, w); x.moveTo(0, q); x.lineTo(w, q); x.stroke(); } }); grid.wrapS = grid.wrapT = THREE.RepeatWrapping; grid.anisotropy = 8;
  const sm = new THREE.MeshStandardMaterial({ map: grid, metalness: 0.35, roughness: 0.42, side: THREE.DoubleSide }), strip = new THREE.Mesh(sg, sm); strip.frustumCulled = false; strip.castShadow = strip.receiveShadow = true; g.add(strip);
  const pusher = new THREE.Group(), pb = new Batch(kit); pb.add(box(0.05, 0.016, 0.03, 0.003), 'wood', 0xb98a55, [0, 0.008, 0.015]); pb.add(cylC(0.009, 0.24, 14, 0.003), 'wood', 0xb98a55, [0, 0.03, 0.14], [Math.PI / 2 - 0.12, 0, 0]); pb.build(pusher); g.add(pusher);

  let h1 = H0, b1 = HB, l = 0, tau = [0], gap = H0, want = H0, run = null, clock = 0, w = 0, ang = 0;
  /** Обтиснення v, мм: геометрія осередку. tau – скільки вихідного металу вміщує ділянка від входу */
  const half = z => (z >= 0 ? h1 / 2 : Math.min(H0 / 2, h1 / 2 + R - Math.sqrt(Math.max(0, R * R - z * z))));
  function pass(v, bOut = setup.b) { h1 = H0 - v * mm; b1 = bOut / 2 * mm; l = Math.sqrt(R * R - (R - v * mm / 2) ** 2); tau = [0]; for (let i = 1; i <= 16; i++) tau.push(tau[i - 1] + l / 16 * 2 * half(-l + l * (i - 0.5) / 16) / H0); }
  /** Метал, що пройшов вхід на m, – де він: 0 – площина виходу */
  function place(m) { if (m <= 0) return m - l; const e = tau[16]; if (m >= e) return (m - e) * H0 * HB / (h1 * b1); let i = 1; while (tau[i] < m) i++; return -l + l * (i - 1 + (m - tau[i - 1]) / (tau[i] - tau[i - 1])) / 16; }
  /** s – скільки металу (довжина до прокатки) увійшло в осередок; від'ємне – ще на столі */
  function setStrip(s) {
    const yc = YP + h1 / 2; let k = 0; for (let j = 0; j < NS; j++) { const z = place(s - LEN * j / (NS - 1)), h = half(z), q = Math.min(1, Math.max(0, (z + l) / l)), x = HB + (b1 - HB) * q, c = [[-x, h], [x, h], [x, h], [x, -h], [x, -h], [-x, -h], [-x, -h], [-x, h]]; for (const [a, y] of c) { P[k++] = a; P[k++] = yc + y; P[k++] = -z; } }
    for (const j of [0, NS - 1]) for (const f of [0, 2, 4, 6]) { const i = (j * 8 + f) * 3; P[k++] = P[i]; P[k++] = P[i + 1]; P[k++] = P[i + 2]; } sg.attributes.position.needsUpdate = true; sg.computeVertexNormals();
  }
  const push = s => { pusher.position.set(0, YP - 0.001, -place(s - LEN)); }, setGap = v => { gap = v; up.position.y = YP + v + R; wheel.rotation.y = -(H0 - v) / 0.002 * Math.PI * 2 / 3; }, idle = () => { setStrip(-REST); push(-REST); };
  const blank = v => { pass(v); want = h1; idle(); }; blank(setup.start ?? 1); setGap(want);
  return {
    group: g, monitor: [[0.6, 1.6, -0.98], -0.12], cam: { wide: { pos: [0.18, 1.72, 2.2], at: [-0.02, 1.08, -0.2], fov: 38 }, close: { ...ENTRY } },
    preview(v) { blank(v); }, get busy() { return !!run; },
    start(q, onTick, done) { pass(q.vars.v, q.res.bFinal ?? setup.b); want = h1; run = { q, onTick, done, slip: q.outcome === 'high' }; clock = 0; idle(); Object.assign(this.cam.close, ENTRY); },
    update(dt) {
      if (Math.abs(gap - want) > 1e-6) setGap(want + (gap - want) * Math.exp(-7 * dt)); if (!run) { w *= Math.exp(-3 * dt); } else {
        clock += dt; const { onTick, done, slip } = run, A = 1.1, B = slip ? 2.7 : 3.4, u = Math.min(1, Math.max(0, (clock - A) / B)); w += (2.1 - w) * (1 - Math.exp(-5 * dt)); let s;
        if (clock < A) s = -REST * (1 - ease(clock / A)); else if (slip) { const k = Math.sin((clock - A) * 9.5); s = -0.011 * Math.max(0, k) * (1 - 0.25 * u) - 0.0006 * Math.sin(clock * 61); } else { s = u * (LEN + 0.075); if (u > 0.5) Object.assign(this.cam.close, EXIT); } setStrip(s); push(slip || clock < A ? s : Math.min(s, 0.05)); onTick(u); if (clock >= A + B) { run = null; done(); }
      } ang += w * dt; low.rotation.x = ang; top.rotation.x = -ang;
    },
    /** На моніторі – переріз осередку: кут захоплення проти кута тертя */
    screen(x, W, H, u, v) {
      const q = LABS.rolling.run(v, setup).vars, k = 2700, r = R * k, cx = W * 0.6, cy = H * 0.6, ho = (setup.h0 - v) / 2 * mm * k, hi = H0 / 2 * k, a = q.a * Math.PI / 180, be = q.b * Math.PI / 180, ok = q.a < q.b, xe = cx - Math.sin(a) * r, end = ok ? xe - 90 + u * 420 : xe - 60 * Math.max(0, 1 - u * 6) - 8 * Math.abs(Math.sin(u * 24)) * Math.min(1, u * 6), oy = cy - ho - r; x.fillStyle = '#f3f5f1'; x.fillRect(0, 0, W, H);
      x.fillStyle = '#c9d1d5'; x.strokeStyle = '#22323f'; x.lineWidth = 2; for (const s of [-1, 1]) { x.beginPath(); x.arc(cx, cy + s * (ho + r), r, 0, 7); x.fill(); x.stroke(); }
      x.beginPath(); const at = z => { const d = z - cx; return d >= 0 ? ho : Math.min(hi, ho + r - Math.sqrt(Math.max(0, r * r - d * d))); }; for (let i = 0; i <= 60; i++) { const z = end * i / 60; x.lineTo(z, cy - at(z)); } for (let i = 60; i >= 0; i--) { const z = end * i / 60; x.lineTo(z, cy + at(z)); } x.closePath(); x.fillStyle = '#e07b33'; x.fill(); x.strokeStyle = '#94461a'; x.stroke();
      const ray = (t, c, w2, d) => { x.strokeStyle = c; x.lineWidth = w2; x.setLineDash(d); x.beginPath(); x.moveTo(cx, oy); x.lineTo(cx - Math.sin(t) * r, oy + Math.cos(t) * r); x.stroke(); x.setLineDash([]); }, col = ok ? '#1f7a4d' : '#b8321f'; x.fillStyle = ok ? 'rgba(31,122,77,.28)' : 'rgba(184,50,31,.28)'; x.beginPath(); x.moveTo(cx, oy); x.arc(cx, oy, r, Math.PI / 2, Math.PI / 2 + a); x.closePath(); x.fill(); ray(0, '#22323f', 1.5, [4, 4]); ray(a, col, 3.5, []); ray(be, '#1c6aa3', 3, [9, 6]);
      const f = (s, X1, Y1, c, z) => { x.fillStyle = c; x.font = `600 ${z}px "Helvetica Neue",sans-serif`; x.textAlign = 'left'; x.fillText(L(s), X1, Y1); }; f(T('кут захоплення', 'bite angle', 'Greifwinkel'), 14, 32, '#22323f', 25); f(`${num(q.a, 1)}°`, 14, 76, col, 42); f(T('кут тертя', 'friction angle', 'Reibungswinkel'), 14, H - 56, '#22323f', 25); f(`${num(q.b, 1)}°`, 14, H - 14, '#1c6aa3', 42);
    },
    reset() { run = null; w = 0; }, dispose() { sg.dispose(); sm.dispose(); grid.dispose(); parent.remove(g); g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }
  };
}
