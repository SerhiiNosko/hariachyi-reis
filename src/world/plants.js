// Де що росте: посадки вздовж траси, межі полів, береги, гаї. Чистий модуль – лише числа.
import { hash2, noise2, rng, smoothstep } from './noise.js';
import { CROP, FX, FY, fieldPoint } from './fields.js';
export const SPECIES = { poplar: 0, oak: 1, acacia: 2, birch: 3, shrub: 4, willow: 5, pine: 6 };

/** → { n, d: Float32Array(n × 8) – x, y, z, масштаб, вид, поворот, відтінок, 0 } у порядку важливості (спершу біля дороги) */
export function plantTrees(roads, terrain, land, max, blocked = () => false, garden = []) {
  const { mainShore, shore, streamAt } = roads.rivers;
  const list = [], R = rng(4242), o = {}, near = [], mid = [], far = [], S = SPECIES;
  const free = (x, z, m) => { const r = roads.nearestRing(x, z, 40); if (r && r.dist < m) return false; for (const f of roads.branches) { const { u, b } = roads.local(f, x, z); if (b > -5 && b < f.len + 6 && Math.abs(u) < 14) return false; if (f.yard && u > -84 && u < 44 && b > 82 && b < 214) return false; } return shore(x, z) > 5 && !blocked(x, z) && !land.held(x, z, 4); };
  const add = (to, x, z, sp, s, m = 13) => { if (Math.abs(x) > roads.map.half - 20 || Math.abs(z) > roads.map.half - 20 || land.inView(x, z) || !free(x, z, m)) return; to.push(x, terrain.gridHeight(x, z) - 0.12, z, s, sp, R() * 6.283, R(), white); }; let white = 0;
  const spans = a => (a ?? []).map(p => ({ s: roads.nearestRing(...p.near).s, half: p.half })), openAt = spans(roads.map.open), pineAt = spans(roads.map.pines), inside = (a, s, m = 0) => a.some(p => Math.abs(roads.wrapD(s, p.s)) < p.half + m);
  // Ліси з карти (map.woods): еліпс, частки порід і густота; межу з рваним краєм дає land.oak. Без них нічого не змінюється
  const woods = roads.map.woods ?? [], oak = woods.length && land.oak ? land.oak : () => 0;
  const woodAt = (x, z) => woods.find(w => { const c = Math.cos(w.turn ?? 0), s = Math.sin(w.turn ?? 0), dx = x - w.at[0], dz = z - w.at[1]; return ((dx * c + dz * s) / w.a) ** 2 + ((dz * c - dx * s) / w.b) ** 2 < 1.7; }) ?? woods[0];
  const kindOf = (w, u) => { let sum = 0, last = S.oak; for (const k in w.kinds) sum += w.kinds[k]; for (const k in w.kinds) { last = S[k]; if ((u -= w.kinds[k] / sum) < 0) break; } return last; };
  /** Дерево лісу; біля дороги (до 70 м) – у списку, який не проріджують, і вдвічі густіше */
  const grove = (x, z, i) => { const w = woodAt(x, z), r = roads.nearestRoad(x, z), by = r && r.dist < 70; if (hash2(x, z, 17 + i) > w.density || (i && !by)) return; const sp = kindOf(w, hash2(x, z, 19 + i)); add(by ? near : mid, x, z, sp, sp === S.shrub ? 0.5 + hash2(x, z, 21) * 0.5 : 0.82 + hash2(x, z, 21 + i) * 0.45, 12.2); };
  // 1. посадки вздовж кільця: характер змінюється кожні 300–500 м, між ними – відкриті краєвиди
  for (const side of [-1, 1]) for (let s = 0; s < roads.L; s += 4.4) {
    const seg = Math.floor(s / 370 + (side > 0 ? 0 : 0.45)), h = hash2(seg, side, 91), kind = h < 0.36 ? 'open' : h < 0.52 ? 'poplar' : h < 0.86 ? 'belt' : 'shrubs'; const fr = (s / 370 + (side > 0 ? 0 : 0.45)) % 1;
    if (roads.branches.some(f => Math.abs(roads.wrapD(s, f.s)) < 34 && (f.side === side || f.yard)) || roads.bridgeAt(s + 14) || roads.bridgeAt(s - 14)) continue;
    const vill = roads.zones.some(z => z.kind === 'town' && Math.abs(roads.wrapD(s, z.s)) < z.half - 30), shift = roads.widen(s), put = (lat, sp, sc, m) => { roads.at(s + (R() - 0.5) * 3, side * (lat + shift), o); add(near, o.x, o.z, sp, sc, m); };
    if (vill) { white = 1; if (R() < 0.17) put(13.2 + R() * 1.5, R() < 0.5 ? S.oak : S.acacia, 0.55 + R() * 0.35, 12); white = 0; continue; }
    roads.at(s, side * 24, o); if (oak(o.x, o.z) > 0.5) continue;
    if (inside(pineAt, s, 40)) { const k = inside(pineAt, s, 0) ? 1 : 0.45; for (let lat = 12.5; lat < 62; lat += 4.2) if (R() < k * 0.62) put(lat + R() * 4, R() < 0.93 ? S.pine : S.birch, 0.82 + R() * 0.36, 12.2); if (R() < 0.25 * k) put(12.5 + R() * 9, S.shrub, 0.4 + R() * 0.45, 12); continue; }
    if (inside(openAt, s)) { if (R() < 0.012) put(20 + R() * 9, R() < 0.5 ? S.shrub : S.willow, 0.7 + R() * 0.4); continue; }
    if (kind === 'poplar') { if (Math.round(s / 4.4) % 2) put(15.5, S.poplar, 0.86 + R() * 0.3); if (R() < 0.3) put(17 + R() * 3, S.shrub, 0.7 + R() * 0.7); }
    else if (kind === 'belt') { const g = smoothstep(0, 0.08, fr) * smoothstep(1, 0.92, fr); if (R() < 0.62 * g) put(16.5 + R() * 2.5, R() < 0.55 ? S.acacia : R() < 0.6 ? S.oak : S.birch, 0.7 + R() * 0.42); if (R() < 0.75 * g) put(21 + R() * 5, R() < 0.5 ? S.oak : S.acacia, 0.8 + R() * 0.4); if (R() < 0.8 * g) put(14.5 + R() * 3, S.shrub, 0.6 + R() * 0.8); if (R() < 0.4 * g) put(26 + R() * 4, S.shrub, 0.8 + R() * 0.8); }
    else if (kind === 'shrubs') { if (R() < 0.3) put(14 + R() * 7, S.shrub, 0.6 + R() * 0.9); if (R() < 0.05) put(17 + R() * 5, S.birch, 0.8 + R() * 0.3); }
    else if (R() < 0.022) put(15 + R() * 6, R() < 0.5 ? S.oak : S.birch, 0.8 + R() * 0.45);
  }
  for (const [x, z, sp, sc] of garden) { const r = roads.nearestRoad(x, z); if (r.dist >= (r.s === undefined ? 8 : 11) && Math.abs(x) < roads.map.half - 20) near.push(x, terrain.gridHeight(x, z) - 0.12, z, sc, sp, R() * 6.283, R(), 0); }
  // 2. верби й тополі на берегах, гаї
  const W = roads.map.half - 30;
  for (let x = -W; x < W; x += 13) for (let z = -W; z < W; z += 13) {
    const h = hash2(x, z, 12), d = shore(x, z), px = x + (h - 0.5) * 11, pz = z + (hash2(x, z, 13) - 0.5) * 11;
    const st = streamAt(px, pz).d; if (st > 5 && st < 34 && h < 0.42 && mainShore(px, pz) > 30) { const r = roads.nearestRing(px, pz, 420); if (!r || r.dist > 24) add(r && r.dist < 420 ? near : mid, px, pz, h < 0.2 ? S.willow : h < 0.33 ? S.shrub : S.poplar, 0.55 + hash2(x, z, 15) * 0.55, 18); continue; }
    if (d > 9 && d < 60 && h < 0.34) { add(mid, px, pz, h < 0.2 ? S.willow : h < 0.27 ? S.shrub : S.poplar, 0.7 + h * 1.4); continue; }
    if (d > 9 && oak(px, pz) > 0.5) { grove(px, pz, 0); grove(x - (h - 0.5) * 11, z + 6.5, 1); continue; }
    if (d < 9 || land.settled(px, pz) > 0.3) continue; if (land.pine(px, pz) > 0.4) { if (h < 0.93) add(mid, px, pz, h < 0.8 ? S.pine : S.birch, 0.8 + hash2(x, z, 14) * 0.4, 60); continue; } if (land.onHill(px, pz)) { const g = land.onHill(px, pz, 1.05, 'poltava'); if (h < (g ? 0.3 : 0.02)) add(g ? near : mid, px, pz, g && h > 0.12 ? (h > 0.2 ? S.acacia : S.oak) : S.shrub, 0.5 + hash2(x, z, 16) * 0.45); continue; }
    const w = land.wood(px, pz, 0); if (w > 0.55 && h < 0.82) { const sp = noise2(x / 240, z / 240, 71) > 0.1 ? (h < 0.6 ? S.birch : S.oak) : h < 0.5 ? S.oak : h < 0.68 ? S.acacia : S.shrub; add(mid, px, pz, sp, 0.75 + hash2(x, z, 14) * 0.5); }
  }
  // 3. полезахисні смуги на межах полів
  const c = Math.ceil(W * 1.5 / FX);
  for (let j = -c * 2; j <= c * 2; j++) for (let i = -c; i <= c; i++) {
    if (hash2(i, j, 51) < 0.6) for (let mx = 0; mx < FX; mx += 7.5) { const p = fieldPoint(i, j, mx + R() * 3, R() * 7 - 3.5); if (oak(p.x, p.z) < 0.2 && Math.abs(p.x) < W && Math.abs(p.z) < W && terrainRoad(p) > 18 && land.settled(p.x, p.z) < 0.4 && land.pine(p.x, p.z) < 0.2 && !land.onHill(p.x, p.z)) add(far, p.x, p.z, hash2(i, j, 52) < 0.3 ? S.poplar : R() < 0.5 ? S.acacia : S.oak, 0.72 + R() * 0.45, 26); }
    if (hash2(i, j, 53) < 0.28) for (let my = 0; my < FY; my += 8) { const p = fieldPoint(i, j, R() * 6 - 3, my + R() * 3); if (oak(p.x, p.z) < 0.2 && Math.abs(p.x) < W && Math.abs(p.z) < W && land.settled(p.x, p.z) < 0.4 && land.pine(p.x, p.z) < 0.2 && !land.onHill(p.x, p.z)) add(far, p.x, p.z, R() < 0.5 ? S.oak : S.birch, 0.7 + R() * 0.4, 26); }
  }
  function terrainRoad(p) { const r = roads.nearestRing(p.x, p.z, 30); return r ? r.dist : 99; }
  // бюджет: біля дороги – усе, далі – рівномірно проріджуємо
  const cap = max * 8, take = (a, room) => { const n = a.length / 8, k = Math.min(1, room / a.length); for (let i = 0, q = 0; i < n; i++) { q += k; if (q >= 1 - 1e-9) { q -= 1; for (let j = 0; j < 8; j++) list.push(a[i * 8 + j]); } } };
  take(near, cap); take(mid, Math.max(0, (cap - list.length) * 0.5)); take(far, Math.max(0, cap - list.length));
  return { n: list.length / 8, d: new Float32Array(list), wanted: (near.length + mid.length + far.length) / 8 };
}

/** Картки рядів соняшнику й кукурудзи в смузі до `band` м від дороги: x, y, z, вид (0 – соняшник, 1 – кукурудза); ряд іде вздовж поля */
export function plantCrops(roads, terrain, land, band) {
  const { field } = roads.fields, { shore } = roads.rivers;
  const out = [], f = {}, { road, S } = terrain, HALF = roads.map.half, CELL = 8, W = HALF - 40;
  const rd = (x, z) => road[Math.round((z + HALF) / CELL) * S + Math.round((x + HALF) / CELL)];
  const c = Math.ceil(W * 1.5 / FX);
  for (let j = -c * 2; j <= c * 2; j++) for (let i = -c; i <= c; i++) {
    const m = fieldPoint(i, j, FX / 2, FY / 2); if (Math.abs(m.x) > W + 300 || Math.abs(m.z) > W + 300) continue; field(m.x, m.z, f); if (f.type !== CROP.sunflower && f.type !== CROP.corn) continue;
    for (let my = 5.4, r = 0; my < FY - 5.2; my += 1.4, r++) for (let mx = 5.4; mx < FX - 9; mx += 4.2) {
      const p = fieldPoint(i, j, mx + 2.1, my); if (Math.abs(p.x) > W || Math.abs(p.z) > W) continue; const d = rd(p.x, p.z);
      if (d < 17 && d > 9) {                                     // край поля біля дороги: картка ділиться на три, щоб не було сходинок
        for (let k = 0; k < 3; k++) { const c0 = fieldPoint(i, j, mx + k * 1.4, my), c1 = fieldPoint(i, j, mx + k * 1.4 + 1.4, my), q = roads.nearestRing((c0.x + c1.x) / 2, (c0.z + c1.z) / 2, 40), e = q ? q.dist - 10 : 99; if (e < 13 + noise2(c0.x / 14, c0.z / 14, 81) * 0.6 || land.settled(c0.x, c0.z) > 0.3 || shore(c0.x, c0.z) < 26 || land.pine(c0.x, c0.z) > 0.1) continue; out.push(c0.x, terrain.gridHeight(c0.x, c0.z), c0.z, terrain.gridHeight(c1.x, c1.z), f.type === CROP.corn ? 1 : 0, hash2(r, mx * 10 | 0, i), 1 / 3 + k * 2); } continue;
      }
      if (d < 13 || d > band || (d > 45 && r % 2) || (d > 80 && r % 4)) continue; if (land.settled(p.x, p.z) > 0.3 || land.wood(p.x, p.z, 0) > 0.25 || land.pine(p.x, p.z) > 0.1 || land.onHill(p.x, p.z, 1.1) || land.held(p.x, p.z, 8) || shore(p.x, p.z) < 26) continue;
      const a = fieldPoint(i, j, mx, my), b = fieldPoint(i, j, mx + 4.2, my); out.push(a.x, terrain.gridHeight(a.x, a.z), a.z, terrain.gridHeight(b.x, b.z), f.type === CROP.corn ? 1 : 0, hash2(r, mx * 10 | 0, i), 1);
    }
  }
  return { n: out.length / 7, d: new Float32Array(out) };
}
