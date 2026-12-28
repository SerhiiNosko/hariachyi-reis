// Водій: видно лише ззовні крізь скло. Куртка зі світловідбивними смугами, кашкет, темні окуляри, борода.
import * as THREE from 'three';
import { rings } from './steering.js';

const PI = Math.PI, C = { jacket: 0x26344c, band: 0x9aa0a2, lime: 0x858d1c, skin: 0xa8765a, beard: 0x3a2a20, hair: 0x2a1f18, cap: 0x2c4438, shirt: 0x3a3c40, lens: 0x0b0c0e };
export function buildDriver(kit, X) {
  const seg = kit.lite ? 14 : 28, body = (key, col, list, cap = true) => kit.add(key, rings(list.map(([y, rx, rz, z, n = 2.4]) => Array.from({ length: seg }, (_, i) => { const a = i / seg * 2 * PI, c = Math.cos(a), s = Math.sin(a), e = 2 / n; return [X + rx * Math.sign(c) * Math.abs(c) ** e, y, z - rz * Math.sign(s) * Math.abs(s) ** e]; })), cap), col);
  // тулуб і плечі
  body('cloth', C.jacket, [[1.66, 0.19, 0.145, -3.44], [1.80, 0.195, 0.150, -3.44], [1.95, 0.215, 0.150, -3.43], [2.06, 0.232, 0.142, -3.42], [2.13, 0.228, 0.122, -3.42, 2.2], [2.18, 0.180, 0.100, -3.42, 2], [2.215, 0.110, 0.084, -3.43, 2], [2.235, 0.082, 0.078, -3.435, 2]]);
  for (const [y, w, d, k, c] of [[1.905, 0.213, 0.153, 'cloth', C.lime], [1.935, 0.217, 0.153, 'cloth', C.lime]]) body(k, c, [[y - 0.013, w, d, -3.432], [y + 0.013, w + 0.002, d, -3.432]], false); body('cloth', C.band, [[1.908, 0.218, 0.1555, -3.432], [1.932, 0.219, 0.1555, -3.432]], false);
  for (const m of [-1, 1]) kit.add('cloth', new THREE.CapsuleGeometry(0.062, 0.20, 5, seg).rotateZ(m * 0.16).rotateX(-0.42), C.jacket, { at: [X + m * 0.232, 2.005, -3.475] });
  body('cloth', C.jacket, [[2.205, 0.094, 0.090, -3.435, 2], [2.262, 0.084, 0.081, -3.432, 2], [2.292, 0.079, 0.077, -3.432, 2], [2.297, 0.074, 0.072, -3.432, 2], [2.285, 0.066, 0.064, -3.432, 2]], false); body('trim', C.skin, [[2.20, 0.054, 0.056, -3.425, 2], [2.32, 0.050, 0.054, -3.43, 2]]);
  // голова: борода, обличчя, вуха, ніс
  body('cloth', C.beard, [[2.292, 0.020, 0.030, -3.495, 2], [2.300, 0.040, 0.050, -3.482, 2], [2.322, 0.057, 0.072, -3.464, 2.1], [2.350, 0.066, 0.083, -3.452, 2.1], [2.372, 0.0665, 0.080, -3.449, 2.1], [2.385, 0.062, 0.074, -3.449, 2.1]]);
  body('trim', C.skin, [[2.330, 0.050, 0.062, -3.455, 2], [2.365, 0.0655, 0.0835, -3.450, 2.1], [2.400, 0.0700, 0.0875, -3.447, 2.1], [2.440, 0.0725, 0.0890, -3.444, 2.1], [2.475, 0.0730, 0.0900, -3.440, 2.1], [2.520, 0.066, 0.080, -3.435, 2]]);
  body('cloth', C.hair, [[2.375, 0.058, 0.060, -3.405, 2], [2.42, 0.0735, 0.072, -3.415, 2.1], [2.475, 0.0765, 0.080, -3.418, 2.1]]);
  kit.add('trim', new THREE.ConeGeometry(0.0145, 0.046, 6).rotateX(0.42), C.skin, { at: [X, 2.418, -3.541] }); for (const m of [-1, 1]) kit.add('trim', new THREE.SphereGeometry(0.017, 8, 8), C.skin, { at: [X + m * 0.0745, 2.418, -3.436], scale: [0.45, 1.2, 0.8] });
  // окуляри
  for (const m of [-1, 1]) { kit.add('gloss', new THREE.SphereGeometry(0.0215, 12, 8), C.lens, { at: [X + m * 0.030, 2.436, -3.527], rot: [0, -m * 0.28, 0], scale: [1.12, 0.86, 0.32] }); kit.box('gloss', C.lens, 0.003, 0.005, 0.085, X + m * 0.0735, 2.441, -3.482); } kit.box('gloss', C.lens, 0.020, 0.005, 0.005, X, 2.442, -3.533);
  // кашкет із вигнутим козирком
  body('cloth', C.cap, [[2.462, 0.0800, 0.0970, -3.440, 2.1], [2.482, 0.0815, 0.0985, -3.440, 2.1], [2.515, 0.0800, 0.0955, -3.437, 2.1], [2.545, 0.0690, 0.0820, -3.433, 2], [2.563, 0.0450, 0.0530, -3.431, 2], [2.568, 0.012, 0.014, -3.430, 2]]);
  const pos = [], idx = [], n = 10, k = 4; for (const d of [0, -0.005]) for (let j = 0; j <= k; j++) for (let i = 0; i <= n; i++) { const a = (i / n - 0.5) * 2.1, r = j / k; pos.push(X + Math.sin(a) * (0.078 - 0.004 * r), 2.472 - 0.020 * (Math.sin(a) ** 2) * (0.4 + r) - 0.010 * r + d, -3.440 - Math.cos(a) * 0.094 - r * 0.066 * Math.cos(a * 1.25) ** 0.8); }
  for (let q = 0; q < 2; q++) for (let j = 0; j < k; j++) for (let i = 0; i < n; i++) { const a = q * (k + 1) * (n + 1) + j * (n + 1) + i, b = a + 1, c = a + n + 1, d = c + 1; q ? idx.push(a, c, b, b, c, d) : idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); kit.add('cloth', g, C.cap);
}
