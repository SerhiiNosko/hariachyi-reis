// Узбіччя між містами: рекламні й соціальні щити, купи щебеню та піску. Усе – у спільних сітках споруд і знаків, окремих викликів малювання немає.
// З'їзди в поле малюють матеріали землі й полотна (roads.exits), геометрії вони не мають.
import { hash2 } from './noise.js';
import { boardFace } from './signs.js';
import { T } from './surfaces.js';

export const BOARD_GAP = 700, CLEAR = 7;   // м: найменша відстань між щитами вздовж дороги; ближче до осі, ніж CLEAR, не ставимо нічого (там стають машини)
const zinc = { tex: 0, rough: 0.5, metal: 0.6 };

/** Вільне місце на узбіччі: поза містом, кривими, мостами, перехрестями й усім, що вже стоїть; half – півдовжина вздовж дороги */
const freeAt = ({ roads, land, terrain }, taken, s, side, lat, half, r) => {
  const near = (list, m) => list.some(t => Math.abs(roads.wrapD(t.s, s)) < (t.half ?? 0) + m + half);
  if (near(roads.zones, 40) || near(roads.bridges, 70) || near(roads.controls, 70) || near(roads.plazas, 60) || near(roads.wayside.filter(w => w.side === side), 22) || near(roads.exits.filter(e => e.side === side), 7)) return null;
  const p = roads.at(s, side * lat, {}); if (roads.rivers.shore(p.x, p.z) < 25 || land.settled(p.x, p.z, false) > 0.2 || land.wood(p.x, p.z, 0) > 0.3 || land.pine(p.x, p.z) > 0.2 || land.held(p.x, p.z, r + 4)) return null;
  if (taken.some(t => (t.x - p.x) ** 2 + (t.z - p.z) ** 2 < (t.r + r + 1) ** 2) || Math.abs(terrain.heightAt(p.x, p.z) - p.y) > 3.2) return null;
  return p;
};

/** Купа: нерівний конус із шару щебеню або піску */
/** stones – скільки окремих каменів розсипано довкола */
export function heap(b, x, y, z, R, H, col, seed, stones = 44) {
  const N = 18, K = 6, id = []; const rad = (i, k) => R * (k / K) * (0.86 + 0.28 * hash2(i % N, 3, seed)) * (1 + 0.16 * (hash2(i % N, k, seed + 1) - 0.5)), up = (i, k) => k === K ? -0.25 : H * (1 - (k / K) ** 1.25) * (0.86 + 0.28 * hash2(i % N, k, seed + 2));
  for (let k = 0; k <= K; k++) for (let i = 0; i <= N; i++) { const a = i / N * 2 * Math.PI, c = Math.cos(a), s = Math.sin(a), r = rad(i, k), g = H / R * 0.9, tone = 0.74 + 0.5 * hash2(i % N, k, seed + 4); id.push(b.vert(x + c * r, y + (k ? up(i, k) : H * 0.96), z - s * r, c * g, 1, -s * g, i / N * 5, k * 0.8, col.map(v => v * tone), { tex: T.concrete, rough: 1 })); }
  for (let k = 0; k < K; k++) for (let i = 0; i < N; i++) { const q = k * (N + 1) + i; b.idx.push(id[q], id[q + N + 1], id[q + N + 2], id[q], id[q + N + 2], id[q + 1]); }
  for (let i = 0; i < stones; i++) { const a = hash2(i, 1, seed) * 6.283, r = R * (0.8 + 0.6 * hash2(i, 2, seed) ** 2), q = 0.05 + 0.09 * hash2(i, 5, seed); b.box(x + Math.cos(a) * r, y - 0.03, z - Math.sin(a) * r, q, q * 0.8, q * 1.2, '#8d8980', { tex: T.concrete, rough: 1 }); }
}

/** taken – зайняті місця (дерев там не садимо). Повертає, що поставлено: { boards, heaps } */
export function furnishVerge(ctx, taken, low = false) {
  const { roads, terrain, colliders, signs, atlas, props } = ctx, { L } = roads, boards = [], heaps = [], F = atlas.face;
  // щити: двобічні, поперек дороги, з лівого й правого боку навпереміну; ліворуч – за лінією стовпів зв'язку (12,2 м)
  const latAt = (side, s) => (side > 0 ? 13.6 : 17) + roads.widen(s), W = 6, H = 3, gap = low ? BOARD_GAP * 2 : BOARD_GAP;
  for (let s = 240, side = 1; s < L - 240; s += 20) {
    if (boards.length && Math.min(s - boards.at(-1).s, L - s + boards[0].s) < gap) continue;
    let p = freeAt(ctx, taken, s, side, latAt(side, s), 6, 4); if (!p) { side = -side; p = freeAt(ctx, taken, s, side, latAt(side, s), 6, 4); } if (!p) continue;
    const LAT = latAt(side, s), n = boards.length, c = Math.cos(p.h), q = Math.sin(p.h), y0 = Math.min(...[-2, 0, 2].map(u => terrain.heightAt(p.x + c * u, p.z - q * u))), y = Math.max(y0, p.y - 1.2), b = props.at(p.x, p.z);
    b.push(p.x, y, p.z, p.h); for (const u of [-1.9, 1.9]) b.box(u, -0.8, 0, 0.2, 3.3, 0.24, '#8b9093', zinc); b.box(0, 2.35, 0, W + 0.16, H + 0.16, 0.12, '#5d6366', { ...zinc, skip: '' }).pop();
    for (const e of [1, -1]) signs.add(F.billboard(boardFace(n, e > 0 ? 1 : -1)), p.x + q * e * 0.04, y + 2.43 + H / 2, p.z + c * e * 0.04, e > 0 ? p.h : p.h + Math.PI, W, H);
    colliders.add(p.x, p.z, 2.1, 0.2, p.h, 'barrier'); boards.push({ s, side, lat: LAT, half: W / 2 }); taken.push({ x: p.x, z: p.z, r: 4 });
    for (const e of [1, -1]) for (const d of [16, 32, 48]) { const t = roads.at(s - (e > 0 ? 1 : -1) * d, side * (LAT - 1), {}); taken.push({ x: t.x, z: t.z, r: 4 }); }   // дерева не затуляють щита
    side = -side;
  }
  // купи щебеню й піску, наготовані дорожниками
  if (!low) for (let s = 700, side = -1; s < L - 200; s += 25) {
    if (heaps.length && s - heaps.at(-1).s < 1500) continue; const p = freeAt(ctx, taken, s, side, 11.4 + roads.widen(s), 6, 4); if (!p || boards.some(t => Math.abs(roads.wrapD(t.s, s)) < 120)) continue;
    const k = heaps.length, b = props.at(p.x, p.z), list = [[-2.9, [0.37, 0.36, 0.335], 2.2, 1.35], [2.4, k % 2 ? [0.40, 0.32, 0.20] : [0.31, 0.305, 0.29], 1.9, 1.05]];
    for (const [d, col, R, Hh] of list) { const o = roads.at(s + d, side * 11.4, {}); heap(b, o.x, Math.min(terrain.heightAt(o.x, o.z), terrain.heightAt(o.x + 1, o.z), terrain.heightAt(o.x - 1, o.z)) - 0.05, o.z, R, Hh, col, 40 + k * 7 + d | 0); colliders.add(o.x, o.z, R * 0.72, R * 0.72, o.h, 'barrier'); }
    heaps.push({ s, side, lat: 11.4, half: 5 }); taken.push({ x: p.x, z: p.z, r: 6 }); side = -side;
  }
  return { boards, heaps };
}
