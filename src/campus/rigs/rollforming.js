// Стенд «Профілювання»: ряд клітей на станині, штаба йде до глядача. Форма валків у кожній кліті – з перерізу, кути – із simulateRollForming.
import * as THREE from 'three';
import { Batch, box, cylC, flatLathe, bolts } from '../kit.js';
import { WAVE } from '../../sim/rollforming.js';
import { half, outline, angleAt, waveAmp, M } from '../rfshape.js';
import { ease, num } from '../schemes/draw.js';
import { L, tri as T } from '../i18n.js';
import { LABS } from '../labs.js';

const Y = 1.03, RB = 0.05, RT = 0.058, EXIT = 1.3, BACK = -2.02, OUT = 0.66, NZ = 230, LOOP = 2 * (2 * M - 1), mm = 1e-3;
export function createRollFormingRig(parent, kit, setup) {
  const g = new THREE.Group(), base = new Batch(kit); parent.add(g); const GR = 0x3f6f8c, DK = 0x2c3436, spec = { web: setup.web, flange: setup.flange, s: setup.s, r: setup.r };
  const zc = (BACK + EXIT + OUT) / 2 - 0.02, len = EXIT + OUT - BACK + 0.12; base.add(box(0.4, 0.13, len, 0.012, 2), 'enamel', GR, [0, 0.8, zc]); base.add(box(0.34, 0.02, len - 0.04, 0.004), 'steel', 0x8f979b, [0, 0.872, zc]);
  for (let i = 0; i < 4; i++) { const z = BACK + 0.12 + i * (len - 0.36) / 3; for (const x of [-0.15, 0.15]) { base.add(box(0.07, 0.74, 0.07, 0.006), 'enamel', GR, [x, 0.37, z]); base.add(box(0.12, 0.02, 0.12, 0.004), 'enamel', DK, [x, 0.01, z]); } base.add(box(0.26, 0.05, 0.05, 0.006), 'enamel', GR, [0, 0.2, z]); }
  for (const z of [EXIT + 0.24, EXIT + 0.54]) { base.add(cylC(0.02, 0.17, 20, 0.003), 'steel', 0xc3c9cc, [0, Y - 0.0205, z], [0, 0, Math.PI / 2]); for (const x of [-0.095, 0.095]) base.add(box(0.016, 0.16, 0.05, 0.003), 'enamel', DK, [x, 0.95, z]); }
  base.add(box(0.2, 0.2, 0.34, 0.015, 2), 'enamel', DK, [0, 0.6, EXIT - 0.2]); base.add(cylC(0.075, 0.28, 28, 0.01), 'enamel', 0x5b6a70, [0, 0.6, EXIT - 0.5], [Math.PI / 2, 0, 0]); base.build(g);

  // ---------- кліті: складаються заново, коли змінюють їхню кількість ----------
  const row = new THREE.Group(); g.add(row); let n = 0, step = 0.3, angles = [], spin = null; const hexG = new THREE.CylinderGeometry(0.017, 0.017, 0.03, 6), hexM = new THREE.MeshStandardMaterial({ color: 0xe0b23a, metalness: 0.5, roughness: 0.4 }), m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), ps = new THREE.Vector3();
  const v2 = (r, a) => new THREE.Vector2(r, a), sym = q => [...q.map(p => v2(p.x, -p.y)).reverse(), ...q.slice(1)], clearRow = () => { row.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); row.clear(); };
  function stands(count) {
    if (count === n) return; n = count; step = Math.min(setup.dist * mm, (EXIT - BACK) / Math.max(1, n - 1)); angles = LABS.rollforming.run(n, setup).res.angles; clearRow(); spin?.dispose(); if (spin) g.remove(spin); const b = new Batch(kit);
    for (let i = 0; i < n; i++) {
      const z = EXIT - (n - 1 - i) * step, h = half(spec, angles[i]), lo = [], up = []; h.outer.forEach(([x, y], k) => { if (h.f[k] <= 0.72) lo.push(v2(RB + (y - 0.2) * mm, x * mm)); }); const e = lo.at(-1); lo.push(v2(e.x, e.y + 0.006), v2(0.02, e.y + 0.006)); h.inner.forEach(([x, y], k) => { if (h.f[k] <= 0.86) up.push(v2(RT - (y - spec.s + 0.2) * mm, x * mm)); }); up.push(v2(0.02, up.at(-1).y));
      b.add(flatLathe(sym(lo), 26), 'steel', 0xb4bcc0, [0, Y - RB, z], [0, 0, -Math.PI / 2]); b.add(flatLathe(sym(up), 26), 'steel', 0xc9cfd2, [0, Y + spec.s * mm + RT, z], [0, 0, -Math.PI / 2]);
      for (const y of [Y - RB, Y + spec.s * mm + RT]) b.add(cylC(0.0145, 0.3, 12, 0.002), 'steel', 0x8a9195, [0, y, z], [0, 0, Math.PI / 2]);
      for (const x of [-0.112, 0.112]) { b.add(box(0.034, 0.3, 0.078, 0.005), 'enamel', GR, [x, 1.03, z]); b.add(cylC(0.009, 0.07, 8, 0.001), 'steel', 0xc3c9cc, [x, 1.205, z]); b.add(cylC(0.017, 0.016, 6, 0.002), 'steel', 0x8a9195, [x, 1.188, z]); }
      for (const y of [Y - RB, Y + spec.s * mm + RT]) for (const x of [-0.131, 0.131]) b.add(cylC(0.025, 0.008, 14, 0.002), 'enamel', DK, [x, y, z], [0, 0, Math.PI / 2]);
    }
    b.build(row); spin = new THREE.InstancedMesh(hexG, hexM, n * 2); spin.frustumCulled = false; g.add(spin); turn(0);
  }
  function turn(s) { for (let i = 0; i < n; i++) for (let k = 0; k < 2; k++) { const z = EXIT - (n - 1 - i) * step; eu.set((k ? -1 : 1) * s / (k ? RT : RB), 0, Math.PI / 2, 'XYZ'); m4.compose(ps.set(0.152, k ? Y + spec.s * mm + RT : Y - RB, z), qt.setFromEuler(eu), one); spin.setMatrixAt(i * 2 + k, m4); } spin.instanceMatrix.needsUpdate = true; }

  // ---------- штаба: контур перерізу вздовж лінії ----------
  const P = new Float32Array(NZ * LOOP * 3), I = []; for (let j = 0; j < NZ - 1; j++) for (let i = 0; i < LOOP; i++) { const a = j * LOOP + i, b = j * LOOP + (i + 1) % LOOP; I.push(a, b, a + LOOP, b, b + LOOP, a + LOOP); } const cap = (NZ - 1) * LOOP; for (let i = 0; i < 2 * M - 2; i++) { const a = cap + i, c = cap + LOOP - 1 - i; I.push(a, a + 1, c, a + 1, c - 1, c); }
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.BufferAttribute(P, 3)); sg.setIndex(I); const sm = new THREE.MeshStandardMaterial({ color: 0xd6dde0, metalness: 0.62, roughness: 0.3, side: THREE.DoubleSide }), strip = new THREE.Mesh(sg, sm); strip.frustumCulled = false; strip.castShadow = strip.receiveShadow = true; g.add(strip);
  function setStrip(head, final, amp) {
    const z0 = EXIT - (n - 1) * step, start = Math.max(-2.17, z0 - 0.3); let k = 0;
    for (let j = 0; j < NZ; j++) {
      const z = start + (head - start) * j / (NZ - 1), pos = (z - z0) / step, h = half(spec, angleAt(pos, angles, final)), near = pos > n - 1 ? pos - n + 1 : Math.abs(pos - Math.round(pos)), grow = Math.min(1, Math.max(0, pos / (n - 1))), A = amp * grow * (1 - Math.exp(-((near * step / 0.045) ** 2))) * Math.sin((z - head) * 2 * Math.PI / 0.125), sn = Math.sin(h.a), cs = Math.cos(h.a);
      const put = (p, i, side) => { const w = A * h.f[i] ** 1.5; P[k++] = side * (p[0] - sn * w) * mm; P[k++] = Y + (p[1] + cs * w) * mm; P[k++] = z; };
      for (let i = M - 1; i > 0; i--) put(h.outer[i], i, -1); for (let i = 0; i < M; i++) put(h.outer[i], i, 1); for (let i = M - 1; i > 0; i--) put(h.inner[i], i, 1); for (let i = 0; i < M; i++) put(h.inner[i], i, -1);
    }
    sg.attributes.position.needsUpdate = true; sg.computeVertexNormals();
  }
  const idle = () => setStrip(EXIT - (n - 1) * step - 0.04, 0, 0); let run = null, clock = 0; stands(setup.start ?? 3); idle();
  return {
    group: g, cam: { wide: { pos: [0.95, 1.86, 3.05], at: [-0.12, 1.02, 0.1], fov: 40 }, close: { pos: [0.42, 1.36, 2.62], at: [0.0, 1.02, 1.42], fov: 25 } },
    preview(v) { stands(v); idle(); }, get busy() { return !!run; },
    start(q, onTick, done) { stands(q.vars.v); run = { q, onTick, done, amp: waveAmp(q.res.alpha, WAVE.good) }; clock = 0; },
    update(dt) { if (!run) return; clock += dt; const T0 = 3.8, u = Math.min(1, clock / T0), z0 = EXIT - (n - 1) * step - 0.04, s = (EXIT + OUT - z0) * (u < 0.1 ? u * u * 5 : u - 0.05) / 0.95, { q, onTick, done, amp } = run; setStrip(z0 + s, q.res.final, amp); turn(s); onTick(u); if (u >= 1) { run = null; done(); } },
    /** «Квітка» перерізів на моніторі: усі переходи накладено, поточний виділено */
    screen(x, W, H, u, v) {
      const A = LABS.rollforming.run(v, setup).res.angles, k = W / 128, cx = W / 2, cy = H * 0.74, path = a => { x.beginPath(); outline(spec, a).forEach(([p, q], i) => (i ? x.lineTo(cx + p * k, cy - q * k) : x.moveTo(cx + p * k, cy - q * k))); x.closePath(); }; x.fillStyle = '#f3f5f1'; x.fillRect(0, 0, W, H); const now = Math.min(A.length - 1, Math.floor(ease(u) * A.length));
      [0, ...A].forEach((a, i) => { path(a); x.fillStyle = i - 1 < now ? 'rgba(28,106,163,.16)' : 'rgba(120,135,145,.07)'; x.fill(); x.strokeStyle = i - 1 <= now ? '#1c6aa3' : '#b9c4c8'; x.lineWidth = 1.5; x.stroke(); }); path(A[now]); x.fillStyle = '#e07b33'; x.fill(); x.strokeStyle = '#94461a'; x.lineWidth = 2; x.stroke(); x.fillStyle = '#22323f'; x.font = '600 24px "Helvetica Neue",sans-serif'; x.textAlign = 'center'; x.fillText(L(T(`Кліть ${now + 1} з ${v}: ${num(A[now], 0)}°`, `Stand ${now + 1} of ${v}: ${num(A[now], 0)}°`, `Gerüst ${now + 1} von ${v}: ${num(A[now], 0)}°`)), W / 2, 36);
    },
    reset() { run = null; }, dispose() { clearRow(); spin?.dispose(); [hexG, sg].forEach(o => o.dispose()); [hexM, sm].forEach(o => o.dispose()); parent.remove(g); g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }
  };
}
