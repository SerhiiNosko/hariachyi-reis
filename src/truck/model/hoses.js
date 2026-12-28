// Спіральні шланги гальм і кабель між кабіною та причепом: одна сітка, що тягнеться за кутом зчіпки.
import * as THREE from 'three';
import { HOSE } from './outside.js';

const TURNS = 15, SEG = 15, TUBE = 6, R = 0.036, r = 0.0068, LEN = 1.35;
export function createHoses({ tractor, trailer, material }) {
  const nH = HOSE.from.length, N = TURNS * SEG, one = (N + 1) * TUBE, pos = new Float32Array(nH * one * 3), nor = new Float32Array(nH * one * 3), col = new Float32Array(nH * one * 3), idx = [], c = new THREE.Color();
  for (let h = 0; h < nH; h++) { c.set(HOSE.col[h]); for (let i = 0; i <= N; i++) for (let j = 0; j < TUBE; j++) { const k = h * one + i * TUBE + j; col.set([c.r, c.g, c.b], k * 3); if (i < N) { const a = k, b = h * one + i * TUBE + (j + 1) % TUBE; idx.push(a, b, a + TUBE, b, b + TUBE, a + TUBE); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setIndex(idx); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 1.5, -2.3), 1.6);
  const mesh = new THREE.Mesh(g, material); mesh.name = 'hoses'; mesh.receiveShadow = true; tractor.add(mesh);
  const M = new THREE.Matrix4(), V = () => new THREE.Vector3(), A = V(), B = V(), D = V(), T = V(), U = V(), W = V(), Q = V(), Y = new THREE.Vector3(0, 1, 0), L = V(), RAD = V(), BI = V(); let last = NaN;
  function build() {
    for (let h = 0; h < nH; h++) {
      A.fromArray(HOSE.from[h]); B.fromArray(HOSE.to[h]).applyMatrix4(M); D.subVectors(B, A); const d = D.length(), sag = 0.55 * Math.sqrt(Math.max(0.01, LEN * LEN - d * d)) * 0.62;
      for (let i = 0; i <= N; i++) {
        const t = i / N, e = Math.min(1, t * 9, (1 - t) * 9), rad = R * e * e * (3 - 2 * e), f = t * TURNS * 2 * Math.PI; T.copy(D); T.y -= sag * 4 * (1 - 2 * t); T.normalize(); U.crossVectors(T, Y).normalize(); W.crossVectors(U, T); Q.copy(A).addScaledVector(D, t); Q.y -= sag * 4 * t * (1 - t);
        RAD.copy(U).multiplyScalar(Math.cos(f)).addScaledVector(W, Math.sin(f)); Q.addScaledVector(RAD, rad); L.copy(U).multiplyScalar(-Math.sin(f)).addScaledVector(W, Math.cos(f)).multiplyScalar(rad * TURNS * 2 * Math.PI).addScaledVector(D, 1).normalize(); BI.crossVectors(L, RAD).normalize(); RAD.crossVectors(BI, L);
        for (let j = 0; j < TUBE; j++) { const a = -j / TUBE * 2 * Math.PI, x = Math.cos(a), y = Math.sin(a), k = (h * one + i * TUBE + j) * 3; for (let q = 0; q < 3; q++) { const n = RAD.getComponent(q) * x + BI.getComponent(q) * y; nor[k + q] = n; pos[k + q] = Q.getComponent(q) + n * r; } }
      }
    }
    g.attributes.position.needsUpdate = g.attributes.normal.needsUpdate = true;
  }
  return { mesh, update() { tractor.updateMatrix(); trailer.updateMatrix(); M.copy(tractor.matrix).invert().multiply(trailer.matrix); const e = M.elements, key = e[8] * 7 + e[9] * 3 + e[13]; if (!(Math.abs(key - last) < 0.006)) { last = key; build(); } }, dispose() { g.dispose(); } };
}
