// Тривимірний профіль: контур перерізу (campus/rfshape.js), протягнутий уздовж лінії. Окремо – готові відрізки для столу й пакета.
import * as THREE from 'three';
import { half, M } from '../../../campus/rfshape.js';

export const mm = 1e-3, ALL = Array.from({ length: M }, (_, i) => i), LITE = [0, 1, 3, 5, 8, 11, M - 1];
/** Довжина хвилі на кромці, м. НАОЧНЕ НАБЛИЖЕННЯ, як і її висота (waveAmp) */
export const WAVE_L = 0.16;
export const loopOf = idx => 2 * (2 * idx.length - 1);
/** Записати один переріз: w – прогин кромки, мм */
export function writeSection(P, k, h, idx, y, z, w) {
  const sn = Math.sin(h.a), cs = Math.cos(h.a), n = idx.length, put = (p, i, side) => { const q = w ? w * h.f[i] ** 1.5 : 0; P[k++] = side * (p[0] - sn * q) * mm; P[k++] = y + (p[1] + cs * q) * mm; P[k++] = z; };
  for (let i = n - 1; i > 0; i--) put(h.outer[idx[i]], idx[i], -1); for (let i = 0; i < n; i++) put(h.outer[idx[i]], idx[i], 1); for (let i = n - 1; i > 0; i--) put(h.inner[idx[i]], idx[i], 1); for (let i = 0; i < n; i++) put(h.inner[idx[i]], idx[i], -1); return k;
}
export function loftIndex(sections, idx) {
  const L = loopOf(idx), I = [], cap = (sections - 1) * L, m = 2 * idx.length - 2;
  for (let j = 0; j < sections - 1; j++) for (let i = 0; i < L; i++) { const a = j * L + i, b = j * L + (i + 1) % L; I.push(a, a + L, b, b, a + L, b + L); }
  for (let i = 0; i < m; i++) { const a = cap + i, c = cap + L - 1 - i; I.push(a, c, a + 1, a + 1, c, c - 1); const d = i, e = L - 1 - i; I.push(d, d + 1, e, d + 1, e - 1, e); } return I;
}
/** Відрізок профілю: z від 0 до −len */
export function pieceGeometry(spec, deg, len, amp = 0, idx = ALL) {
  const n = amp ? Math.max(8, Math.round(len / WAVE_L * (idx === ALL ? 8 : 5))) : 2, L = loopOf(idx), P = new Float32Array(n * L * 3), h = half(spec, deg); let k = 0;
  for (let j = 0; j < n; j++) { const z = -len * j / (n - 1); k = writeSection(P, k, h, idx, 0, z, amp * Math.sin(z * 2 * Math.PI / WAVE_L)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setIndex(loftIndex(n, idx)); const f = g.toNonIndexed(); g.dispose(); f.computeVertexNormals();
  const uv = new Float32Array(f.attributes.position.count * 2); for (let i = 0; i < uv.length / 2; i++) { uv[i * 2] = f.attributes.position.getX(i) * 8; uv[i * 2 + 1] = f.attributes.position.getZ(i) * 1.6; } f.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); return f;
}
