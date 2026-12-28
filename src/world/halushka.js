// Майданчик закладу «Галушка-Драйв» (бічна дорога halushka, прямокутники lot): розмітка стоянки, габаритні ворота перед проїздом, клумби, ліхтарі, столики.
// Сам заклад – landmarks/poltava_halushka.js. Проїзд під дахом – для легкових: просвіт 3,7 м, тож балка воріт на 3,5 м тверда для вантажівки.
import { T } from './surfaces.js';

const ID = 'poltava_halushka', LANE = -5.65, CLEAR = 3.5;   // вісь проїзду в координатах моделі, м; висота на знаку, м
export function furnishHalushka({ roads, props, colliders, decals, signs, atlas, lamps }, taken) {
  const f = roads.sides.find(q => q.id === 'halushka' && q.lot), p = roads.map.places.find(q => q.id === ID); if (!f || !p) return;
  const { u: cu, b: cb } = { ...roads.local(f, ...p.at) }, y = f.y, b = props.at(...p.at), F = atlas.face, zinc = { rough: 0.42, metal: 0.75 }, conc = { tex: T.concrete, rough: 0.95, scale: 3 }, wood = { tex: T.wood, rough: 0.85, scale: 1 };
  const solid = (u, v, hw, hl, kind = 'barrier') => { const w = f.world(u, v); colliders.add(w.x, w.z, hw, hl, f.heading, kind); };
  const flat = (u0, u1, v0, v1) => decals.add([[u0, v0], [u0, v1], [u1, v1], [u1, v0]].map(([u, v]) => { const w = f.world(u, v); return [w.x, y, w.z]; }));
  b.push(f.o.x, y, f.o.z, f.heading);   // далі координати (u, y, −b) бічної дороги
  // стоянка: риски й колесовідбійники
  const { u, b: pb, step, n } = f.park, u0 = u - step / 2; for (let i = 0; i <= n; i++) flat(u0 + i * step - 0.06, u0 + i * step + 0.06, pb - 2.6, pb + 2.5);
  flat(u0 - 0.06, u0 + n * step + 0.06, pb - 2.72, pb - 2.6); for (let i = 0; i < n; i++) b.box(u + i * step, 0, -(pb - 2.25), 1.7, 0.1, 0.16, '#c9c5b8', conc);
  // стрілки: заїзд до віконця й виїзд навколо будівлі
  const lane = cu - LANE, arrow = (x, v) => { flat(x - 0.07, x + 0.07, v - 1.1, v + 0.4); for (let k = 0; k < 5; k++) flat(x - 0.36 + k * 0.07, x + 0.36 - k * 0.07, v + 0.4 + k * 0.17, v + 0.4 + (k + 1) * 0.17); }; arrow(lane, 34); arrow(lane, 57.5);
  // габаритні ворота по обидва боки проїзду
  for (const [v, out] of [[cb - 9.6, 1], [cb + 7.6, -1]]) {
    for (const e of [-1, 1]) b.box(lane + e * 2.75, 0, -v, 0.16, CLEAR + 0.32, 0.16, '#1f4a3a', zinc).box(lane + e * 2.75, 0, -v, 0.5, 0.3, 0.5, '#b3b0a8', conc);
    for (let k = 0; k < 9; k++) b.box(lane - 2.64 + (k + 0.5) * 5.28 / 9, CLEAR, -v, 5.28 / 9, 0.24, 0.14, k % 2 ? '#1b1b1b' : '#f0b400', { rough: 0.6 });
    solid(lane, v, 2.85, 0.2); if (out > 0) { const w = f.world(lane + 2.75, v - 0.12); signs.add(F.height(CLEAR), w.x, y + 2.7, w.z, f.heading, 0.7); }
  }
  // клумби з чорнобривцями – між стоянкою й проїздом і край заїзду
  const bed = (x, v, w, d) => { b.box(x, 0, -v, w, 0.42, d, '#c9c5b8', { ...conc, top: { col: '#4a3a2a', tex: T.plain } }); const N = Math.round(w / 0.42), M = Math.max(1, Math.round(d / 0.45)); for (let i = 0; i < N; i++) for (let j = 0; j < M; j++) { const k = (i * 7 + j * 3) % 5, r = 0.15 + 0.03 * (k % 3); const X = x - w / 2 + (i + 0.5) * w / N, Z = -v + (j - (M - 1) / 2) * d / M * 0.8, H = 0.17 + 0.03 * k; b.lathe(X, 0.38, Z, [[r * 1.25, 0], [r * 1.15, H * 0.7], [0, H]], 6, '#4f7a2e', { rough: 0.95 }); for (let q = 0; q < 3; q++) { const t = q * 2.1 + i + j; b.lathe(X + Math.cos(t) * r * 0.62, 0.38 + H * 0.72, Z + Math.sin(t) * r * 0.62, [[0.055, 0], [0.065, 0.04], [0, 0.07]], 5, (i + j + q) % 3 ? '#e8921c' : '#c8481c', { rough: 0.9 }); } } solid(x, v, w / 2, d / 2); taken.push({ x: f.world(x, v).x, z: f.world(x, v).z, r: 1 }); };
  bed(lane + 6.4, cb - 7.2, 3.6, 0.9); bed(-14.6, 41, 0.9, 5.6);
  // столики просто неба з боку глухої стіни
  for (const [x, v] of [[cu - 14.6, cb - 4], [cu - 14.6, cb + 0.6]]) { b.box(x, 0.7, -v, 0.8, 0.06, 1.8, '#9a6b3c', wood); for (const e of [-1, 1]) b.box(x + e * 0.68, 0.42, -v, 0.28, 0.05, 1.8, '#9a6b3c', wood).box(x, 0, -v + e * 0.6, 1.4, 0.7, 0.08, '#6d4a29', wood); solid(x, v, 0.8, 0.95); }
  // ліхтарі – як у дворах
  for (const [x, v] of [[-15.5, 24], [-56.5, 24], [-56.5, 60]]) { b.lathe(x, 0, -v, [[0.13, 0], [0.07, 7.4]], 8, '#8c9295', zinc).box(x + (x < -30 ? 0.7 : -0.7), 7.35, -v, 1.5, 0.09, 0.16, '#5c6366', zinc).box(x + (x < -30 ? 1.2 : -1.2), 7.22, -v, 0.6, 0.12, 0.28, '#ffdcae', { emit: -11, skip: 't' }); solid(x, v, 0.18, 0.18); const w = f.world(x + (x < -30 ? 1.2 : -1.2), v); lamps.push({ x: w.x, y: y + 7.1, z: w.z, r: 2.4, col: [1, 0.82, 0.55], pow: 1.7, h: 7 }); }
  b.pop();
}
