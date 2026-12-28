// Матеріали кафедри: до набору цеху додано дуб, паркет «ялинкою», метлаську плитку, кахлі й білу штукатурку. Усе – кодом.
import * as THREE from 'three';
import { createMaterials } from '../plant/build.js';
export { Batch, box, cyl, cylC, tube, flatLathe, canvasTexture, bolts } from '../plant/build.js';

export function createKit(quality) {
  const kit = createMaterials(quality), { n1, n2, n3, S } = kit.noise, cl = v => Math.min(1, Math.max(0, v)), at = (n, x, y) => n[((y % S) + S) % S * S + ((x % S) + S) % S], h = (a, b, s = 0) => { const n = Math.sin(a * 127.1 + b * 311.7 + s * 74.7) * 43758.5453; return n - Math.floor(n); };
  const std = o => new THREE.MeshStandardMaterial(o), add = (id, scale, o) => { kit.m[id] = std({ vertexColors: true, roughness: 1, metalness: 0, ...o }); kit.scale[id] = scale; };
  const grain = (x, y) => at(n1, x >> 3, y) * 0.6 + at(n2, x >> 4, y * 2) * 0.4;       // волокна вздовж U
  add('wood', 0.9, { map: kit.texture((i, x, y, c) => { const g = grain(x, y), k = 0.62 + 0.55 * g; c[0] = cl(k); c[1] = cl(k * 0.96); c[2] = cl(k * 0.9); }, true), roughnessMap: kit.texture((i, x, y, c) => { c[0] = 0; c[1] = 0.42 + 0.3 * grain(x, y); c[2] = 0; }) });
  // паркет: планка 4 × 1, візерунок повторюється через 8 клітинок
  const plank = (x, y) => { const s = S / 8, i = Math.floor(x / s), j = Math.floor(y / s), r = ((i - j) % 8 + 8) % 8, fx = x / s - i, fy = y / s - j; return r < 4 ? { a: (i - r + 8) % 8, b: j, u: (r + fx) / 4, v: fy, d: 0 } : { a: i, b: (j - (7 - r) + 8) % 8 + 20, u: (7 - r + fy) / 4, v: fx, d: 1 }; };
  const gap = p => Math.min(1, Math.min(p.v, 1 - p.v) * 14, Math.min(p.u, 1 - p.u) * 56);
  add('parquet', 1.6, { map: kit.texture((i, x, y, c) => { const p = plank(x, y), t = 0.72 + 0.3 * h(p.a, p.b), g = p.d ? grain(y, x) : grain(x, y), k = t * (0.8 + 0.34 * g) * (0.45 + 0.55 * gap(p)); c[0] = cl(k); c[1] = cl(k * (0.93 + 0.05 * h(p.b, p.a, 3))); c[2] = cl(k * 0.86); }, true), roughnessMap: kit.texture((i, x, y, c) => { const p = plank(x, y); c[0] = 0; c[1] = cl(0.3 + 0.35 * n3[i] + 0.4 * (1 - gap(p))); c[2] = 0; }) });
  // метласька плитка: восьмикутник і темний квадрат
  const oct = (x, y) => { const s = S / 4, fx = x / s - Math.floor(x / s), fy = y / s - Math.floor(y / s), a = Math.min(fx, 1 - fx), b = Math.min(fy, 1 - fy), e = a + b - 0.29; return { dark: e < 0, edge: Math.min(1, Math.min(Math.abs(e) * 24, e < 0 ? 1 : Math.min(a, b) * 34)), id: h(Math.floor(x / s), Math.floor(y / s)) }; };
  add('metlakh', 1.9, { map: kit.texture((i, x, y, c) => { const p = oct(x, y), k = (0.55 + 0.45 * p.edge) * (0.92 + 0.12 * n1[i]); if (p.dark) { c[0] = 0.2 * k; c[1] = 0.24 * k; c[2] = 0.27 * k; } else { const t = 0.9 + 0.1 * p.id; c[0] = 0.8 * t * k; c[1] = 0.74 * t * k; c[2] = 0.62 * t * k; } }, true), roughnessMap: kit.texture((i, x, y, c) => { const p = oct(x, y); c[0] = 0; c[1] = cl(0.24 + 0.25 * n3[i] + 0.45 * (1 - p.edge)); c[2] = 0; }) });
  const til = (x, y) => { const s = S / 4, fx = x / s - Math.floor(x / s), fy = y / s - Math.floor(y / s); return Math.min(1, Math.min(fx, 1 - fx, fy, 1 - fy) * 40); };
  add('tile', 1.65, { map: kit.texture((i, x, y, c) => { const e = til(x, y), k = 0.66 + 0.34 * e, t = 0.96 + 0.05 * h(Math.floor(x * 4 / S), Math.floor(y * 4 / S), 9); c[0] = c[1] = c[2] = cl(k * t); }, true), roughnessMap: kit.texture((i, x, y, c) => { c[0] = 0; c[1] = cl(0.16 + 0.08 * n1[i] + 0.6 * (1 - til(x, y))); c[2] = 0; }) });
  add('plaster', 0.35, { map: kit.texture((i, x, y, c) => { const k = 0.93 + 0.1 * (n3[i] - 0.5) + 0.04 * (n2[i] - 0.5); c[0] = cl(k); c[1] = cl(k * 0.995); c[2] = cl(k * 0.985); }, true), bumpMap: kit.texture((i, x, y, c) => { c[0] = c[1] = c[2] = n2[i]; }), bumpScale: 0.5, roughness: 0.94 });
  return kit;
}
