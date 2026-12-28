// Чисті допоміжні функції: шум, псевдовипадковість, інтерполяція. Без THREE і DOM.
export const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
export const lerp = (a, b, t) => a + (b - a) * t;
export const smoothstep = (a, b, v) => { const t = clamp((v - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };

export function hash2(ix, iz, seed = 0) {
  let h = Math.imul(ix | 0, 374761393) ^ Math.imul(iz | 0, 668265263) ^ Math.imul(seed + 1 | 0, 1442695041);
  h = Math.imul(h ^ (h >>> 13), 1274126177); h = Math.imul(h ^ (h >>> 15), 2246822519);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}
/** mulberry32: відтворюваний потік чисел 0…1 */
export function rng(seed) {
  let a = seed >>> 0;
  return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}
const G = Array.from({ length: 16 }, (_, i) => [Math.cos(i * Math.PI / 8), Math.sin(i * Math.PI / 8)]);
const grad = (ix, iz, seed, dx, dz) => { const g = G[(hash2(ix, iz, seed) * 16) | 0]; return g[0] * dx + g[1] * dz; };
/** Градієнтний шум ≈ −1…1 */
export function noise2(x, z, seed = 0) {
  const ix = Math.floor(x), iz = Math.floor(z), fx = x - ix, fz = z - iz;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fz * fz * fz * (fz * (fz * 6 - 15) + 10);
  return 1.45 * lerp(lerp(grad(ix, iz, seed, fx, fz), grad(ix + 1, iz, seed, fx - 1, fz), u),
    lerp(grad(ix, iz + 1, seed, fx, fz - 1), grad(ix + 1, iz + 1, seed, fx - 1, fz - 1), u), v);
}
export function fbm(x, z, oct, seed = 0) {
  let a = 1, s = 0, n = 0;
  for (let i = 0; i < oct; i++) { s += a * noise2(x, z, seed + i * 17); n += a; a *= 0.5; x = x * 2.03 + 11.7; z = z * 2.03 - 5.3; }
  return s / n;
}
