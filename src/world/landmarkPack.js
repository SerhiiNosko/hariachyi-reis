// Розпаковувач споруд, змодельованих у Blender (dev/landmarks3d). Дані: [вершин, індексів, [x0, y0, z0], крок, base64].
// Потоки після deflate: координати x, y, z (різниці сусідніх вершин, молодші й старші байти), нормалі (int8 × 3), колір sRGB і світіння (різниці), індекси (відстань від наступної нової вершини).
import * as THREE from 'three';
import { unzlibSync } from 'three/addons/libs/fflate.module.js';
const LIN = Float32Array.from({ length: 256 }, (_, i) => { const v = i / 255; return v <= 0.04045 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; });
export function unpack([nv, ni, lo, step, data]) {
  const b = unzlibSync(Uint8Array.from(atob(data), c => c.charCodeAt(0))), pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), col = new Float32Array(nv * 3), glow = new Float32Array(nv), index = new Uint16Array(ni); let o = 0;
  for (let c = 0; c < 3; c++, o += 2 * nv) for (let i = 0, v = 0; i < nv; i++) { const z = b[o + i] | b[o + nv + i] << 8; v = v + (z >> 1 ^ -(z & 1)) & 65535; pos[3 * i + c] = lo[c] + v * step; }
  for (let i = 0; i < nv; i++) { const x = b[o + i] << 24 >> 24, y = b[o + nv + i] << 24 >> 24, z = b[o + 2 * nv + i] << 24 >> 24, l = Math.hypot(x, y, z) || 1; nor[3 * i] = x / l; nor[3 * i + 1] = y / l; nor[3 * i + 2] = z / l; } o += 3 * nv;
  for (let c = 0; c < 4; c++, o += nv) for (let i = 0, v = 0; i < nv; i++) { const z = b[o + i]; v = v + (z >> 1 ^ -(z & 1)) & 255; if (c < 3) col[3 * i + c] = LIN[v]; else glow[i] = v / 255; }
  for (let i = 0, top = 0; i < ni; i++) { const v = top - (b[o + i] | b[o + ni + i] << 8); index[i] = v; if (v === top) top++; }
  const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', pos, 3], ['normal', nor, 3], ['color', col, 3], ['glow', glow, 1]]) g.setAttribute(k, new THREE.BufferAttribute(a, n)); g.setIndex(new THREE.BufferAttribute(index, 1)); return g;
}
