// Рельєф: пагорби регіону, врізані під дорогу. Чистий модуль: висоти рахує та сама сітка, яку бачить гравець.
import { clamp, lerp, noise2, smoothstep } from './noise.js';
import { createRivers } from './river.js';
import EAST from './regions/east.js';

export const CELL = 8, HALF = 3840, N = 2 * HALF / CELL;     // сітка на всю карту, однакова для всіх регіонів
const SINK = 0.7;                                        // рельєф під полотном нижчий, щоб не прорізався крізь дорогу

/** Природний рельєф без доріг: пагорби, долини річок, рівні майданчики під споруди → hills(x, z), м */
export function createRelief(map, { carve, shore }) {
  const H = map.hills ?? [];
  /** Окремі гори й кручі з карти: овальне плато, що спадає на частці edge півосі; підніжжя трохи порізане ярами */
  function features(x, z) {
    let v = 0; for (let i = 0; i < H.length; i++) { const f = H[i], u = (x - f.at[0]) / f.a, w = (z - f.at[1]) / f.b, r2 = u * u + w * w; if (r2 > 1.6) continue; const r = Math.sqrt(r2) + 0.07 * noise2(x / 46, z / 46, 60 + i) + 0.035 * noise2(x / 17, z / 17, 70 + i); v += f.rise * smoothstep(1, 1 - f.edge, r); }
    return v;
  }
  const raw = (x, z) => carve(x, z, map.relief(x, z)) + features(x, z) * smoothstep(3, 46, shore(x, z));
  const pads = (map.places ?? []).filter(p => p.at && !p.campus).map(p => { const dx = p.face[0] - p.at[0], dz = p.face[1] - p.at[1], l = Math.hypot(dx, dz); const [d, r, w] = p.pad ?? [0, p.r, p.w ?? 0]; return { x: p.at[0] - dx / l * d, z: p.at[1] - dz / l * d, r, w, e: p.pad ? 90 : 34, ux: dz / l, uz: -dx / l, y: raw(p.at[0], p.at[1]) }; });
  return function hills(x, z) {
    let h = raw(x, z); for (let i = 0; i < pads.length; i++) { const p = pads[i], dx = x - p.x, dz = z - p.z, E = p.r + p.e, R = E + p.w; if (dx > R || dx < -R || dz > R || dz < -R) continue; const t = clamp(dx * p.ux + dz * p.uz, -p.w, p.w); h = lerp(p.y, h, smoothstep(p.r, E, Math.hypot(dx - p.ux * t, dz - p.uz * t))); }
    return h;
  };
}
/** Рельєф сходу – типовий для createRoads(hills); для інших регіонів див. layout.js */
export const hills = createRelief(EAST, createRivers(EAST));

/** Сітка висот + дані для матеріалу (відстань до дороги) */
export function createTerrain(roads) {
  const S = N + 1, y = new Float32Array(S * S), road = new Float32Array(S * S), inf = { d: 0, y: 0 }, hills = roads.base;
  for (let j = 0, i = 0; j < S; j++) for (let k = 0; k < S; k++, i++) {
    const x = k * CELL - HALF, z = j * CELL - HALF; const h = hills(x, z);
    roads.influence(x, z, inf); road[i] = Math.min(inf.d, 200);
    y[i] = inf.d < 90 ? lerp(inf.y - SINK, h, smoothstep(9.6, 78, inf.d)) : h; const sq = roads.plazaAt(x, z, -9); if (sq) y[i] = sq.y - SINK;
  }
  /** Висота трикутної сітки – рівно та поверхня, яку малюємо */
  function gridHeight(x, z) {
    const gx = clamp((x + HALF) / CELL, 0, N - 1e-6), gz = clamp((z + HALF) / CELL, 0, N - 1e-6), i = gx | 0, j = gz | 0, fx = gx - i, fz = gz - j, a = j * S + i;
    const y10 = y[a + 1], y01 = y[a + S];
    return fx + fz <= 1 ? y[a] + (y10 - y[a]) * fx + (y01 - y[a]) * fz : y[a + S + 1] + (y01 - y[a + S + 1]) * (1 - fx) + (y10 - y[a + S + 1]) * (1 - fz);
  }
  const heightAt = (x, z) => Math.max(gridHeight(x, z), roads.ribbonHeight(x, z));
  return { y, road, S, gridHeight, heightAt };
}
