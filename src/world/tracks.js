// Накатані колії на снігу: одна формула для шейдера (ground.js) і для фізики (world.trackAt), щоб картинка й зчеплення не розходилися. Чистий модуль.
import { SPUR } from './roads.js';
import { smoothstep } from './noise.js';
const LANE = 1.875, HALF = 0.9, IN = 0.3, OUT = 0.66;                      // вісь смуги; від неї до середини колії; повна й нульова ширина
const WAVES = [[0.15, 41, 2.1], [0.09, 15.3, 4.7]];                        // колія трохи блукає в смузі: амплітуда м, довжина м, зсув для іншого боку
const CLEAR = { u: -24, v: 34, half: 9, near: 8, far: 15 };                // розчищене місце у дворі навколо дока
const g = v => (Number.isInteger(v) ? v + '.' : String(v));

export const TRACK_GL = `
 float snowTrack(float s,float al,float ld,float n){float o=${WAVES.map(([a, l, p]) => `${g(a)}*sin(s/${g(l)}+ld*${g(p)})`).join('+')};return smoothstep(${g(OUT)},${g(IN)},abs(abs(al-${g(LANE)}+o)-${g(HALF)})+n);}`;
export const CLEAR_GL = `
 float yardClear(vec2 q,float n){return smoothstep(${g(CLEAR.far)},${g(CLEAR.near)},length(max(abs(q-vec2(${g(CLEAR.u)},${g(CLEAR.v)}))-${g(CLEAR.half)},0.))+n);}`;

/** s – пікет у мітках полотна, lat – зміщення від осі → 1 у колії до асфальту, 0 на снігу */
export function snowTrack(s, lat) {
  const ld = lat >= 0 ? 1 : 0; let o = 0; for (const [a, l, p] of WAVES) o += a * Math.sin(s / l + ld * p);
  return 1 - smoothstep(IN, OUT, Math.abs(Math.abs(Math.abs(lat) - LANE + o) - HALF));
}
/** u, v – координати двору (v від воріт) → 1, де розчищено до бетону */
export const yardClear = (u, v) => 1 - smoothstep(CLEAR.near, CLEAR.far, Math.hypot(Math.max(Math.abs(u - CLEAR.u) - CLEAR.half, 0), Math.max(Math.abs(v - CLEAR.v) - CLEAR.half, 0)));

/** → trackAt(x, z): 0…1, наскільки під колесом видно тверде покриття, коли лежить сніг. Узбіччя, трава, закруглення й майдани – 0, перехрестя й кола траси – 0,8 */
export function createTracks(roads) {
  const dash = Math.round(roads.L / 12) * 12 / roads.L, A = roads.asphalt;
  return (x, z) => {
    for (let i = 0; i < roads.hubs.length; i++) if (roads.hubs[i].inside(x, z)) return roads.surfaceKind(x, z) === 'asphalt' ? 0.8 : 0;     // вузли посипано: під колесами мокрий асфальт
    if (roads.pockets.length) { const q = roads.nearestRing(x, z, 14); if (q && q.dist > A && roads.pocketAt(q.s) && roads.surfaceKind(x, z) === 'asphalt') return 0.8; }
    const r = roads.nearestRing(x, z, 5); if (r && r.dist <= A) return snowTrack(r.s * dash, r.lat);
    for (let i = 0; i < roads.branches.length; i++) {
      const f = roads.branches[i], dx = x - f.o.x, dz = z - f.o.z; if (dx * dx + dz * dz > f.r * f.r) continue;
      const { u, b } = roads.local(f, x, z); if (b < 0) continue; if (f.yard && roads.inYard(u, b)) return yardClear(u, b - SPUR); if (b <= f.len && Math.abs(u) <= A) return snowTrack(b, u);
    }
    return 0;
  };
}
