// Лабораторний гідравлічний прес: чотири колони, циліндр угорі, манометр, пульт. Стенди штампування, пресування й витягування ставлять у нього своє оснащення.
import * as THREE from 'three';
import { Batch, box, cyl, cylC, tube, bolts, canvasTexture } from '../kit.js';
export const TABLE = 0.92;
export function createPressFrame(parent, kit) {
  const g = new THREE.Group(), b = new Batch(kit), GR = 0x6b8a80, DK = 0x2c3436, X = 0.255, Z = 0.17, TOP = 1.74; parent.add(g);
  b.add(box(0.74, 0.72, 0.56, 0.02, 2), 'enamel', GR, [0, 0.4, 0]); b.add(box(0.78, 0.06, 0.6, 0.01), 'enamel', DK, [0, 0.03, 0]); b.add(box(0.72, 0.1, 0.54, 0.01, 2), 'steel', 0x8f979b, [0, TABLE - 0.05, 0]); for (const x of [-0.17, 0.17]) b.add(box(0.018, 0.01, 0.53, 0), 'cast', 0x2f3436, [x, TABLE - 0.004, 0]);
  for (const s of [-1, 1]) for (const z of [-Z, Z]) { b.add(cylC(0.026, 1.16, 24, 0.004), 'steel', 0xc3c9cc, [s * X, TABLE + 0.42, z]); for (const y of [TABLE + 0.03, TOP + 0.21]) b.add(cylC(0.042, 0.04, 6, 0.004), 'steel', 0x8a9195, [s * X, y, z]); }
  b.add(box(0.72, 0.2, 0.54, 0.025, 2), 'enamel', GR, [0, TOP + 0.06, 0]); b.add(cylC(0.13, 0.44, 40, 0.01), 'enamel', GR, [0, TOP + 0.38, 0]); b.add(cylC(0.155, 0.04, 40, 0.007), 'enamel', DK, [0, TOP + 0.18, 0]); b.add(cylC(0.145, 0.04, 40, 0.007), 'enamel', DK, [0, TOP + 0.61, 0]); bolts(b, 10, 0.128, [0, TOP + 0.64, 0], null, 0.011);
  for (const s of [-1, 1]) b.add(tube([[s * 0.11, TOP + 0.4 + s * 0.12, -0.05], [s * 0.26, TOP + 0.44 + s * 0.1, -0.12], [s * 0.35, TOP + 0.1, -0.2], [s * 0.345, 1.2, -0.23], [s * 0.34, 0.74, -0.22]], 0.009, 30, 8), 'glossy', 0x3a4246);
  for (const [x, c] of [[-0.26, 0x1f8a45], [-0.16, 0xb3180f], [-0.06, 0xe8b21a]]) { b.add(cylC(0.026, 0.02, 20, 0.004), 'steel', 0xaab0b3, [x, 0.6, 0.285], [Math.PI / 2, 0, 0]); b.add(cylC(0.019, 0.034, 20, 0.005), 'glossy', c, [x, 0.6, 0.295], [Math.PI / 2, 0, 0]); } b.add(cylC(0.07, 0.04, 32, 0.006), 'enamel', DK, [0.2, 0.58, 0.29], [Math.PI / 2, 0, 0]); b.build(g);
  // манометр
  const dial = new THREE.Mesh(new THREE.CircleGeometry(0.06, 32), new THREE.MeshStandardMaterial({ roughness: 0.4, map: canvasTexture(256, 256, (x, w) => { x.fillStyle = '#f4f5f0'; x.fillRect(0, 0, w, w); x.translate(128, 128); x.strokeStyle = '#1b2326'; for (let i = 0; i <= 10; i++) { const a = (-225 + 27 * i) * Math.PI / 180; x.lineWidth = i % 5 ? 4 : 8; x.beginPath(); x.moveTo(Math.cos(a) * 92, Math.sin(a) * 92); x.lineTo(Math.cos(a) * 114, Math.sin(a) * 114); x.stroke(); } x.strokeStyle = '#b3180f'; x.lineWidth = 10; x.beginPath(); x.arc(0, 0, 104, 0.12, Math.PI / 4); x.stroke(); }) })); dial.position.set(0.2, 0.58, 0.3115); g.add(dial);
  const hand = new THREE.Mesh(new THREE.PlaneGeometry(0.004, 0.05), new THREE.MeshBasicMaterial({ color: 0xb3180f })); hand.geometry.translate(0, 0.02, 0); hand.position.set(0.2, 0.58, 0.313); g.add(hand);
  // плунжер із плитою
  const ram = new THREE.Group(), r = new Batch(kit); r.add(cylC(0.065, 0.76, 32, 0.004), 'steel', 0xcfd4d6, [0, 0.45, 0]); r.add(box(0.44, 0.07, 0.3, 0.01, 2), 'steel', 0x8f979b, [0, 0.036, 0]); for (const s of [-1, 1]) for (const z of [-Z, Z]) r.add(cylC(0.043, 0.1, 24, 0.005), 'enamel', DK, [s * X, 0.036, z]); r.build(ram); g.add(ram);
  return { group: g, ram, dial(f) { hand.rotation.z = (135 - 270 * Math.min(1, Math.max(0, f))) * Math.PI / 180; }, dispose() { dial.material.map.dispose(); dial.material.dispose(); hand.material.dispose(); parent.remove(g); g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); } };
}
/** Монітор на стійці: криву останнього випробування видно й у сцені */
export function createMonitor(parent, kit, at, rotY) {
  const g = new THREE.Group(), b = new Batch(kit); g.position.set(...at); g.rotation.y = rotY; parent.add(g); b.add(box(0.5, 0.33, 0.03, 0.01, 2), 'glossy', 0x23282b, [0, 0, -0.018]); b.add(box(0.05, 0.05, 0.12, 0.006), 'glossy', 0x23282b, [0, 0, -0.08]); b.add(cylC(0.022, at[1], 16, 0.003), 'steel', 0x9aa0a3, [0, -at[1] / 2, -0.13]); b.add(cylC(0.19, 0.03, 32, 0.006), 'enamel', 0x2c3436, [0, -at[1] + 0.015, -0.13]); b.build(g);
  const cv = document.createElement('canvas'); cv.width = 480; cv.height = 312; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; const m = new THREE.Mesh(new THREE.PlaneGeometry(0.47, 0.3055), new THREE.MeshBasicMaterial({ map: tex })); g.add(m);
  return { canvas: cv, place(p, r) { g.position.set(...p); g.rotation.y = r; }, refresh() { tex.needsUpdate = true; }, dispose() { tex.dispose(); m.material.dispose(); parent.remove(g); g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); } };
}
