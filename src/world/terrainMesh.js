// Сітка рельєфу по шматках 320 м: кожен відсікається за видимістю й має три рівні деталізації зі «спідницею» проти щілин.
import * as THREE from 'three';
import { CELL, HALF, N } from './terrain.js';
export const CH = 40;                                    // клітинок у шматку
const index = {};
function lodIndex(step) {                                // спільний індекс для всіх шматків
  if (index[step]) return index[step];
  const S = CH + 1, a = [], m = CH / step, V = (i, j) => (j * S + i) * 1, base = S * S;
  for (let j = 0; j < m; j++) for (let i = 0; i < m; i++) { const p = V(i * step, j * step), q = V((i + 1) * step, j * step), r = V(i * step, (j + 1) * step), t = V((i + 1) * step, (j + 1) * step); a.push(p, r, q, q, r, t); }
  // спідниця: 4 боки по S вершин, опущених униз
  const side = (k, vert, flip) => { for (let i = 0; i < m; i++) { const p = vert(i * step), q = vert((i + 1) * step), p2 = base + k * S + i * step, q2 = base + k * S + (i + 1) * step; flip ? a.push(p, q, p2, q, q2, p2) : a.push(p, p2, q, q, p2, q2); } };
  side(0, i => V(i, 0), true); side(1, i => V(i, CH), false); side(2, j => V(0, j), false); side(3, j => V(CH, j), true);
  return index[step] = new THREE.Uint16BufferAttribute(a, 1);
}
export function buildTerrainChunks(terrain, extra) {
  const { y, road, S: W } = terrain, S = CH + 1, out = [], nC = N / CH, Y = (i, j) => y[Math.min(W - 1, Math.max(0, j)) * W + Math.min(W - 1, Math.max(0, i))];
  for (let cj = 0; cj < nC; cj++) for (let ci = 0; ci < nC; ci++) {
    const total = S * S + 4 * S, pos = new Float32Array(total * 3), nor = new Int8Array(total * 4), dat = new Uint8Array(total * 4), x0 = ci * CH, z0 = cj * CH;
    const put = (k, i, j, dy) => {
      const gi = x0 + i, gj = z0 + j, h = Y(gi, gj), nx = Y(gi - 1, gj) - Y(gi + 1, gj), nz = Y(gi, gj - 1) - Y(gi, gj + 1), l = Math.hypot(nx, 2 * CELL, nz), x = gi * CELL - HALF, z = gj * CELL - HALF;
      pos[3 * k] = x; pos[3 * k + 1] = h - dy; pos[3 * k + 2] = z; nor[4 * k] = nx / l * 127; nor[4 * k + 1] = 2 * CELL / l * 127; nor[4 * k + 2] = nz / l * 127;
      dat[4 * k] = Math.min(255, road[gj * W + gi] * 2); if (extra) extra(x, z, h, dat, 4 * k + 1);
    };
    for (let j = 0, k = 0; j < S; j++) for (let i = 0; i < S; i++, k++) put(k, i, j, 0);
    for (let i = 0; i < S; i++) { const b = S * S; put(b + i, i, 0, 6); put(b + S + i, i, CH, 6); put(b + 2 * S + i, 0, i, 6); put(b + 3 * S + i, CH, i, 6); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 4, true)); g.setAttribute('aLand', new THREE.BufferAttribute(dat, 4, true));
    g.setIndex(lodIndex(1)); g.computeBoundingSphere(); g.userData.center = [(x0 + CH / 2) * CELL - HALF, (z0 + CH / 2) * CELL - HALF]; out.push(g);
  }
  return out;
}
export const LOD = [lodIndex(1), lodIndex(2), lodIndex(5)];
