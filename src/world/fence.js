// Штахетник: один проліт 2,4 м для всіх садиб, колір – на екземпляр. Штахети стоять на z = 0, лаги й стовпчик – позаду (−z), низ – y = 0.
import * as THREE from 'three';
export const SPAN = 2.4, FENCE = ['#3f7a5a', '#4f7fae', '#c8b48a', '#8a5a34', '#e6e2d6'];
export function buildFence(detail = 'hi') {
  const pos = [], col = [], idx = [], quad = (x0, y0, x1, y1, z, k) => { const i = pos.length / 3; pos.push(x0, y0, z, x1, y0, z, x1, y1, z, x0, y1, z); for (let j = 0; j < 4; j++) col.push(k, k, k); idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }, hi = detail !== 'lo', H = SPAN / 2;
  if (hi) {
    for (let x = 0; x < SPAN - 0.05; x += 0.2) quad(x - 0.05 - H, 0.08, x + 0.05 - H, 1.18 + 0.12 * Math.abs(Math.sin(x * 1.3)), 0, 1);
    for (const y of [0.35, 0.95]) { quad(-H, y, H, y + 0.07, -0.05, 0.8); const i = pos.length / 3; pos.push(-H, y + 0.07, -0.05, H, y + 0.07, -0.05, H, y + 0.07, -0.004, -H, y + 0.07, -0.004); for (let j = 0; j < 4; j++) col.push(0.95, 0.95, 0.95); idx.push(i + 3, i + 2, i + 1, i + 3, i + 1, i); }
    for (const [x0, z0, x1, z1] of [[-0.06, -0.06, 0.06, -0.06], [0.06, -0.06, 0.06, -0.18], [0.06, -0.18, -0.06, -0.18], [-0.06, -0.18, -0.06, -0.06]]) { const i = pos.length / 3; pos.push(x0 - H, -0.5, z0, x1 - H, -0.5, z1, x1 - H, 1.35, z1, x0 - H, 1.35, z0); for (let j = 0; j < 4; j++) col.push(0.5, 0.5, 0.5); idx.push(i, i + 1, i + 2, i, i + 2, i + 3); }
  } else { for (let x = 0; x < SPAN - 0.05; x += 0.4) quad(x - 0.05 - H, 0.08, x + 0.15 - H, 1.24, 0, 1); quad(-H, 0.35, H, 0.42, -0.05, 0.8); quad(-H, 0.95, H, 1.02, -0.05, 0.8); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('glow', new THREE.Float32BufferAttribute(new Float32Array(pos.length / 3), 1)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
