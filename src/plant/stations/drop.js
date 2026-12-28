// Копер біля столу контролю: вантаж б'є пробну деталь на двох опорах. Наслідок лише якісний – за дефектами й HRC із simulateHeatTreat.
import * as THREE from 'three';
import { box, cylC, cyl, tube, hotMaterial, canvasTexture } from '../build.js';
import { ease, clamp01 } from './base.js';
import { denseGeometry, halfGeometry, partSize } from '../partmesh.js';
import { DROP } from '../texts.js';

/** Що буде з деталлю: { kind: 'split' | 'chip' | 'bend' | 'hold', text } */
export function dropOutcome(steps, ht) {
  const all = steps.flatMap(s => s.res?.defects ?? []), has = k => all.some(d => d.key === k), hd = ht?.defects ?? [], h = k => hd.some(d => d.key === k);
  if (has('burnt') || has('melt') || has('df.burn') || h('ht.burn')) return { kind: 'split', text: DROP.burn };
  if (h('ht.crack')) return { kind: 'split', text: DROP.crack }; if (has('cracks')) return { kind: 'split', text: DROP.forgeCrack };
  if (h('ht.noTemper')) return { kind: 'split', text: DROP.noTemper };
  if (h('ht.soft') || h('ht.temperAc1')) return { kind: 'bend', text: DROP.soft };
  if (h('ht.hard')) return { kind: 'chip', text: DROP.hard }; if (h('ht.temperBrittle')) return { kind: 'chip', text: DROP.brittle };
  return { kind: 'hold', text: DROP.hold };
}

const X0 = -2.05, Y = 0.88, Z = 0.25;
export function createDrop(S, ctx) {
  const g = S.group, b = S.batch(), DK = 0x2b3336, YL = 0xd9a514, BL = 0x3f5f55;
  b.add(box(0.86, 0.62, 0.72, 0.03, 2), 'enamel', BL, [X0, 0.31, Z - 0.05]); b.add(box(0.66, 0.2, 0.5, 0.02, 2), 'cast', 0x5f6466, [X0, 0.72, Z]); b.add(box(0.44, 0.02, 0.3, 0.004), 'steel', 0x8f959a, [X0, 0.825, Z + 0.02]);
  for (const s of [-1, 1]) { b.add(cylC(0.035, 2.1, 24), 'steel', 0xaab0b4, [X0 + s * 0.29, 1.85, Z - 0.03]); b.add(cylC(0.065, 0.1, 24), 'cast', 0x5f6466, [X0 + s * 0.29, 0.86, Z - 0.03]); }
  b.add(box(0.8, 0.2, 0.34, 0.03, 2), 'enamel', BL, [X0, 2.95, Z - 0.03]); b.add(cylC(0.12, 0.34, 24), 'enamel', 0x2f5d7c, [X0 + 0.05, 3.16, Z - 0.03], [0, 0, Math.PI / 2]);
  b.add(box(0.94, 0.05, 0.06, 0.01), 'enamel', YL, [X0, 1.02, Z - 0.42]); for (const s of [-1, 1]) b.add(box(0.05, 1.5, 0.05, 0.006), 'enamel', YL, [X0 + s * 0.45, 1.35, Z - 0.42]); b.add(box(0.94, 0.05, 0.05, 0.006), 'enamel', YL, [X0, 2.08, Z - 0.42]);
  for (let i = 0; i < 17; i++) b.add(cyl(0.004, 1.06, 5), 'steel', 0x767d80, [X0 - 0.42 + i * 0.0525, 1.55, Z - 0.42]); for (let i = 0; i < 18; i++) b.add(cyl(0.004, 0.9, 5), 'steel', 0x767d80, [X0, 1.06 + i * 0.058, Z - 0.418], [0, 0, Math.PI / 2]);
  b.add(box(0.16, 0.26, 0.1, 0.012), 'enamel', 0x9aa5a0, [X0 + 0.36, 0.5, Z + 0.33]); b.add(cylC(0.03, 0.03, 18, 0.006), 'glossy', 0xb3180f, [X0 + 0.36, 0.55, Z + 0.39], [Math.PI / 2, 0, 0]); b.build(g);
  const sup = [-1, 1].map(s => { const o = new THREE.Group(), q = S.batch(); q.add(box(0.034, 0.05, 0.17, 0.005), 'cast', 0x6a7073, [0, -0.03, 0]); q.add(cylC(0.01, 0.16, 18, 0.002), 'steel', 0xc0c6c9, [0, 0, 0], [Math.PI / 2, 0, 0]); q.build(o); o.userData.s = s; g.add(o); return o; });
  const tup = new THREE.Group(), tb = S.batch(); tb.add(box(0.5, 0.3, 0.2, 0.02, 2), 'cast', 0x6a7073, [0, 0.33, 0]); tb.add(box(0.51, 0.05, 0.205, 0.004), 'enamel', YL, [0, 0.4, 0]); for (const s of [-1, 1]) tb.add(cylC(0.055, 0.22, 24), 'steel', 0x8c9296, [s * 0.29, 0.33, -0.03]); tb.add(box(0.09, 0.1, 0.12, 0.01), 'steel', 0x8c9296, [0, 0.14, 0]); tb.add(cylC(0.016, 0.15, 20, 0.003), 'steel', 0xc6ccd0, [0, 0.016, 0], [Math.PI / 2, 0, 0]); tb.add(box(0.03, 0.09, 0.15, 0.003), 'steel', 0xb4babe, [0, 0.055, 0]); tb.build(tup); tup.position.set(X0, 2.2, Z); g.add(tup);
  // деталь і злам
  const grain = canvasTexture(256, 256, (x, w, h) => { x.fillStyle = '#a9adb0'; x.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const r = k => { const v = Math.sin(i * k) * 43758.5453; return v - Math.floor(v); }, v = 120 + r(12.9) * 135 | 0; x.fillStyle = `rgb(${v},${v},${Math.min(255, v + 4)})`; x.beginPath(); x.ellipse(r(78.2) * w, r(37.7) * h, 2 + r(5.1) * 4, 1.5 + r(9.3) * 2.5, r(3.3) * 3.1, 0, 7); x.fill(); } }); grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  const mat = hotMaterial(ctx.kit), frac = new THREE.MeshStandardMaterial({ color: 0xe2e5e7, map: grain, bumpMap: grain, bumpScale: 1.4, metalness: 0.35, roughness: 0.5, emissive: 0xffffff, emissiveMap: grain, emissiveIntensity: 0.12, side: THREE.DoubleSide }); mat.userData.scaled = 1; mat.userData.setT(20); 
  const whole = new THREE.Mesh(new THREE.BufferGeometry(), mat), halves = [1, -1].map(s => { const o = new THREE.Group(); o.add(new THREE.Mesh(new THREE.BufferGeometry(), mat), new THREE.Mesh(new THREE.BufferGeometry(), frac)); o.userData.s = s; o.rotation.order = 'YXZ'; o.children.forEach(m => { m.castShadow = true; }); g.add(o); return o; }); whole.castShadow = true; g.add(whole);
  const N = 22, bits = new THREE.InstancedMesh(new THREE.TetrahedronGeometry(0.0045), frac, N), st = Array.from({ length: N }, () => ({ p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0, s: 1 })), O = new THREE.Object3D(); bits.frustumCulled = false; g.add(bits);
  const scar = new THREE.Mesh(new THREE.IcosahedronGeometry(0.009, 1), frac); g.add(scar);
  let size = { d: 70, h: 20 }, base = null, fly = false, kind = 'hold', Ys = Y;
  const hide = () => { whole.visible = scar.visible = bits.visible = false; halves.forEach(h => { h.visible = false; }); }; hide();
  function prepare() {
    const job = ctx.job(), p = ctx.piece(), bar = ctx.barrel(); size = partSize(job, p); whole.geometry.dispose(); whole.geometry = denseGeometry(job, p, bar); base = whole.geometry.attributes.position.array.slice(); halves.forEach(h => { h.children.forEach(m => m.geometry.dispose()); const q = halfGeometry(job, p, bar, h.userData.s); h.children[0].geometry = q.body; h.children[1].geometry = q.cap; h.position.set(X0, Ys + 0.01, Z); h.rotation.set(0, 0, 0); });
    sup.forEach(o => o.position.set(X0 + o.userData.s * size.d * 0.00038, Ys, Z)); hide(); whole.visible = true; whole.position.set(X0, Ys + 0.01, Z); whole.rotation.set(0, 0, 0); fly = false;
  }
  function bend(u) { const P = whole.geometry.attributes.position, R = size.d / 2000, A = 0.42 * R * u; for (let i = 0; i < P.count; i++) { const x = base[i * 3], k = x / R, y = base[i * 3 + 1], sl = 2 * A * k / R; P.setXYZ(i, x - (y - size.h / 2000) * sl * 0.8, y + A * (k * k - 0.58), base[i * 3 + 2]); } P.needsUpdate = true; whole.geometry.computeVertexNormals(); }
  function hit() {
    const top = Ys + 0.01 + size.h / 1000, w = S.world(X0, top, Z), n = kind === 'split' ? N : kind === 'chip' ? 9 : 0; ctx.shake(kind === 'hold' ? 0.02 : 0.03); ctx.fx.dust?.(w.x, w.y, w.z, 0.1); ctx.audio.drop(kind);
    if (kind === 'split') { whole.visible = false; halves.forEach(h => { h.visible = true; }); }
    if (kind === 'chip') { scar.visible = true; scar.position.set(X0 + size.d / 2000 * 0.35, top - 0.002, Z + size.d / 2000 * 0.9); scar.scale.set(1.5, 0.6, 0.8); }
    st.forEach((q, i) => { const a = i * 2.4, sp = 0.5 + (i * 0.37 % 1) * 1.3; q.on = i < n; q.p.set(kind === 'chip' ? scar.position.x : X0, top - 0.004 - (i % 4) * size.h / 5000, kind === 'chip' ? scar.position.z : Z + (i / N - 0.5) * size.d / 1200); q.v.set(Math.cos(a) * sp, 0.7 + (i * 0.61 % 1) * 1.5, Math.sin(a) * sp * 0.8 + 0.4); q.r = a; q.s = 0.5 + (i * 0.73 % 1) * 1.1; }); bits.visible = n > 0; fly = true; vu = 0;
  }
  let vu = 0;
  function motion(dt) {                                   // уламки й половини – проста балістика, у 3 рази сповільнено
    vu += dt; for (let i = 0; i < N; i++) { const q = st[i]; if (q.on) { q.v.y -= 9.8 * dt; q.p.addScaledVector(q.v, dt); if (q.p.y < 0.838) { q.p.y = 0.838; q.v.multiplyScalar(0); } q.r += dt * 9 * (q.v.lengthSq() > 0 ? 1 : 0); } O.position.copy(q.p); O.rotation.set(q.r, q.r * 1.7, 0); O.scale.setScalar(q.on ? q.s : 0); O.updateMatrix(); bits.setMatrixAt(i, O.matrix); } bits.instanceMatrix.needsUpdate = true;
    if (kind === 'split') for (const h of halves) { const s = h.userData.s, u = clamp01(vu / 0.34), e = ease(u), R = size.d / 2000, y1 = 0.837 + R * 0.34, y0 = Ys + 0.01; h.position.set(X0 + s * (0.004 + (size.d * 0.00038 + 0.032 + R * 0.9) * e), y0 + (y1 - y0) * u * u + 0.05 * Math.sin(Math.PI * u), Z + 0.05 * e); h.rotation.z = -s * (0.35 * e + 0.9 * Math.sin(Math.PI * u)); h.rotation.y = s * 1.0 * e; }
  }
  const cam0 = k => S.world(X0 + 0.14 * k, Y - 0.01 + 0.34 * k, Z + 0.01 + 0.51 * k);     // той самий напрям, далі від деталі: обидві половинки в кадрі
  const cam = { pos: S.world(X0 + 0.14, Y + 0.33, Z + 0.52), at: S.world(X0, Y - 0.01, Z + 0.01), fov: 28 }, apart = { pos: cam0(1.9), at: S.world(X0, Y - 0.03, Z + 0.03), fov: 31 }, far = { pos: S.world(X0 + 0.95, 1.75, Z + 2.5), at: S.world(X0, 1.5, Z), fov: 42 };
  return {
    cam, far, apart, outcome: dropOutcome,
    /** Послідовність випробування; view(c) перемикає ракурс, done() – кінець */
    steps(k, view) {
      kind = k; Ys = Y; prepare(); const rest = Ys + 0.01 + size.h / 1000, H = 2.2; let was = false;
      const drop = kind === 'bend' ? size.d / 2000 * 0.42 * 0.58 : kind === 'split' ? 0.03 : 0;
      return [
        [0.9, u => { if (!was) { was = true; view(far); } tup.position.y = H - 0.35 + 0.35 * ease(u); }],
        [0.55, u => { if (u >= 1) { view(cam); ctx.audio.click(); } }],
        [0.75, () => {}],
        [0.26, u => { tup.position.y = H + (rest - H) * u * u; if (u >= 1) hit(); }],
        [1.0, (u, dt) => { motion(dt / 2.4); if (kind === 'bend') { const e = 1 - (1 - clamp01(u * 5)) ** 2; bend(e); tup.position.y = rest - drop * e; } else if (kind === 'split') tup.position.y = rest - drop * clamp01(u * 5); else tup.position.y = rest + 0.09 * Math.abs(Math.sin(Math.min(1, u * 1.6) * Math.PI)) * (1 - u * 0.4); }],
        [1.5, (u, dt) => { motion(dt / 2); tup.position.y = rest - drop + (0.75 + drop) * ease(clamp01(u * 1.7)); }]
      ];
    },
    reset() { hide(); tup.position.y = 2.2; }, dispose() { mat.dispose(); frac.dispose(); grain.dispose(); }
  };
}
