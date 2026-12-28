// Стенд «Об'ємне штампування»: половина розрізного штампа за склом, пластилін тече за тією ж формою, що й метал у цеху.
import * as THREE from 'three';
import { flatLathe } from '../kit.js';
import { DIE_PARTS } from '../../sim/dieforging.js';
import { cavity, metalShape, GUTTER } from '../../plant/diefill.js';
import { stroke } from '../schemes/die.js';
import { ease } from '../schemes/draw.js';
import { createPressFrame, TABLE } from './frame.js';

const HDIE = 74, OPEN = 0.17;
export function createDieRig(parent, kit, setup) {
  const F = createPressFrame(parent, kit), g = new THREE.Group(), part = DIE_PARTS[setup.part], Y0 = TABLE + HDIE / 1000; g.position.set(0, Y0, 0.05); F.group.add(g);
  const steelM = new THREE.MeshStandardMaterial({ color: 0x8d969b, metalness: 0.8, roughness: 0.34, side: THREE.DoubleSide }), cutM = new THREE.MeshStandardMaterial({ color: 0xc3ccd1, metalness: 0.35, roughness: 0.42, side: THREE.DoubleSide }), clayM = new THREE.MeshStandardMaterial({ color: 0xc65f2c, roughness: 0.62, side: THREE.DoubleSide }), faceM = new THREE.MeshStandardMaterial({ color: 0xe07b3c, roughness: 0.7, side: THREE.DoubleSide });
  const lower = new THREE.Group(), upper = new THREE.Group(); g.add(lower, upper); let flashT = 1.6;
  const Ro = part.D / 2 + part.land.b + GUTTER.w + 22, clear = grp => grp.children.slice().forEach(c => { c.geometry.dispose(); grp.remove(c); });
  function dies() {
    for (const [grp, s] of [[upper, 1], [lower, -1]]) {
      clear(grp); const pts = []; for (let i = 0; i <= 96; i++) { const r = Math.max(0.05, Ro * i / 96); pts.push(new THREE.Vector2(r / 1000, cavity(part, r, flashT)[s > 0 ? 0 : 1] / 1000)); } const e = [new THREE.Vector2(Ro / 1000, s * HDIE / 1000), new THREE.Vector2(5e-5, s * HDIE / 1000)];
      grp.add(new THREE.Mesh(flatLathe([...pts, ...e], 40, Math.PI / 2, Math.PI), steelM)); const sh = new THREE.Shape([...pts, ...e, ...[...e].reverse().map(p => new THREE.Vector2(-p.x, p.y)), ...[...pts].reverse().map(p => new THREE.Vector2(-p.x, p.y))]); grp.add(new THREE.Mesh(new THREE.ShapeGeometry(sh), cutM)); grp.children.forEach(m => { m.castShadow = m.receiveShadow = true; });
    }
  }
  // пластилін: половина тіла обертання + площина розрізу, вершини переписуються
  const n = 60, m = 30, out = { r: new Float32Array(n), top: new Float32Array(n), bot: new Float32Array(n) }, P = new Float32Array(n * (m + 1) * 6), I = []; for (let s = 0; s < 2; s++) for (let j = 0; j < m; j++) for (let i = 0; i < n - 1; i++) { const a = s * n * (m + 1) + j * n + i, c = a + n; s ? I.push(a, a + 1, c, a + 1, c + 1, c) : I.push(a, c, a + 1, a + 1, c, c + 1); }
  const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.BufferAttribute(P, 3)); bg.setIndex(I); const body = new THREE.Mesh(bg, clayM); body.frustumCulled = false; body.castShadow = true;
  const FP = new Float32Array(n * 4 * 3), FI = []; for (let s = 0; s < 2; s++) for (let i = 0; i < n - 1; i++) { const a = s * 2 * n + i * 2; FI.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } const fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(FP, 3)); fg.setIndex(FI); const face = new THREE.Mesh(fg, faceM); face.frustumCulled = false; const clay = new THREE.Group(); clay.add(body, face); g.add(clay);
  function setClay(gap, fill, V, r0) {
    metalShape(part, { gap, fill, V, flashT, r0 }, out);
    for (let s = 0; s < 2; s++) for (let j = 0; j <= m; j++) { const a = Math.PI / 2 + Math.PI * j / m, sn = Math.sin(a), cs = Math.cos(a); for (let i = 0; i < n; i++) { const k = (s * n * (m + 1) + j * n + i) * 3, r = out.r[i] / 1000; P[k] = r * sn; P[k + 1] = (s ? out.bot[i] : out.top[i]) / 1000; P[k + 2] = r * cs; } }
    for (let s = 0; s < 2; s++) for (let i = 0; i < n; i++) for (let q = 0; q < 2; q++) { const k = (s * 2 * n + i * 2 + q) * 3; FP[k] = (s ? -1 : 1) * out.r[i] / 1000; FP[k + 1] = (q ? out.bot[i] : out.top[i]) / 1000; FP[k + 2] = 0.0004; }
    bg.attributes.position.needsUpdate = fg.attributes.position.needsUpdate = true; bg.computeVertexNormals(); fg.computeVertexNormals();
  }
  // скло перед розрізом
  const glassM = new THREE.MeshPhysicalMaterial({ color: 0xdff0ee, transparent: true, opacity: 0.12, roughness: 0.04, metalness: 0, envMapIntensity: 1.6, depthWrite: false }), glass = new THREE.Mesh(new THREE.BoxGeometry(0.25, 0.1, 0.01), glassM); glass.position.set(0, -0.022, 0.008); g.add(glass);
  let gap = 0, run = null, clock = 0; const setGap = v => { gap = v; upper.position.y = v; F.ram.position.y = Y0 + v + HDIE / 1000; }, blank = v => { flashT = v; dies(); const M = stroke(v); setClay(M.g0, 0, M.V, M.d / 2); setGap(OPEN); F.dial(0); };
  blank(setup.flashT ?? 3.2);
  return {
    group: F.group, cam: { wide: { pos: [0.3, 1.5, 2.15], at: [-0.22, 1.2, 0], fov: 38 }, close: { pos: [0.03, 1.13, 0.78], at: [0, 1.015, 0.04], fov: 24 } },
    preview(v) { blank(v); }, get busy() { return !!run; },
    /** Випробування: onTick(частка, стан) веде графік, done – кінець */
    start(q, onTick, done) { const M = stroke(q.vars.v); flashT = q.vars.v; dies(); run = { M, onTick, done }; clock = 0; },
    update(dt) {
      if (!run) return; clock += dt; const { M, onTick, done } = run, A = 0.55, B = 2.9;
      if (clock < A) setGap(OPEN + (M.g0 / 1000 - OPEN) * ease(clock / A)); else if (clock < A + B) { const u = 1 - (1 - (clock - A) / B) ** 1.7, s = M.at(u); setClay(s.gap, s.fill, M.V, M.d / 2); setGap(s.gap / 1000); F.dial(s.F / 40e6 * 0.93); onTick(s.s / M.sEnd); } else { const s = M.at(1); setClay(s.gap, s.fill, M.V, M.d / 2); setGap(s.gap / 1000); onTick(1); run = null; done(); }
    },
    reset() { run = null; }, dispose() { [upper, lower].forEach(clear); bg.dispose(); fg.dispose(); glass.geometry.dispose(); [steelM, cutM, clayM, faceM, glassM].forEach(x => x.dispose()); F.dispose(); }
  };
}
