// Де що росте: лісосмуги вздовж траси й полів, узлісся з підліском, береги, гаї, бур'яни й очерет. Чистий модуль – лише числа.
import { clamp, hash2, noise2, rng, smoothstep } from './noise.js';
import { CROP, FX, FY, fieldPoint } from './fields.js';
export const SPECIES = { poplar: 0, oak: 1, acacia: 2, birch: 3, shrub: 4, willow: 5, pine: 6, maple: 7, weeds: 8, reed: 9 };
const S = SPECIES;

/** Лісосмуга: частки порід; ряди чергують їх шматками по 20–40 м, як у справжніх посадках */
const BELTS = [
  { [S.acacia]: 0.46, [S.maple]: 0.26, [S.oak]: 0.16, [S.birch]: 0.12 },
  { [S.oak]: 0.42, [S.maple]: 0.3, [S.birch]: 0.16, [S.acacia]: 0.12 },
  { [S.birch]: 0.36, [S.poplar]: 0.22, [S.maple]: 0.24, [S.acacia]: 0.18 },
  { [S.pine]: 0.34, [S.birch]: 0.28, [S.oak]: 0.2, [S.maple]: 0.18 }
].map(m => Object.entries(m).map(([k, v]) => [+k, v]));
const pick = (mix, u) => { for (const [sp, w] of mix) if ((u -= w) < 0) return sp; return mix[0][0]; };

/** Стиглість літа за породами: частка дерев із жовтими гілками (кінець серпня, не осінь) */
const TURN = { [S.birch]: 0.5, [S.poplar]: 0.42, [S.maple]: 0.4, [S.acacia]: 0.34, [S.willow]: 0.25, [S.shrub]: 0.22, [S.oak]: 0.1 };
/**
 * Відтінок рослини: множник кольору породи, один байт на канал (0…2), упакований в одне число – його читає шейдер.
 * Плями по 40–80 м зсувають тон і яскравість цілої групи, u і v – випадкові для самого дерева.
 */
export function leafTone(x, z, sp, u, v) {
  const patch = noise2(x / 58, z / 58, 141), tone = noise2(x / 71 + 5, z / 71, 142), k = sp === S.pine ? 0.6 : sp >= S.weeds ? 0.5 : 1;
  let lum = 1 + k * (0.34 * patch + 0.44 * (u - 0.5)), warm = k * (0.34 * tone + 0.36 * (v - 0.5)); if (sp !== S.pine && sp < S.weeds) { if (u * 7.3 % 1 < 0.09) { warm += 0.26; lum += 0.16; } else if (v * 5.7 % 1 < 0.08) { warm -= 0.2; lum -= 0.1; } }   // зрідка – світло-жовта чи сиза крона
  const q = c => Math.round(clamp(c, 0.25, 1.95) * 127.5); return q(lum * (1 + 0.85 * warm)) * 65536 + q(lum * (1 + 0.12 * warm)) * 256 + q(lum * (1 - 1.15 * warm));
}
/** Назад із упакованого числа: [r, g, b], кожен 0…2 */
export const unpackTone = t => [Math.floor(t / 65536), Math.floor(t / 256) % 256, t % 256].map(c => c / 127.5);

/**
 * → { n, d, wanted, under: { n, d } }, d: Float32Array(n × 8) – x, y, z, масштаб, вид, поворот, відтінок (leafTone), побілка 0/1 + частка жовтих гілок.
 * У порядку важливості: спершу біля дороги. all – те саме сховище цілком: дерева, за ними under. under – бур'яни й очерет: межі не мають, колеса їх не помічають.
 */
export function plantTrees(roads, terrain, land, max, blocked = () => false, garden = []) {
  const { mainShore, shore, streamAt } = roads.rivers;
  const list = [], R = rng(4242), o = {}, f = {}, near = [], mid = [], far = [], low = [], W = roads.map.half - 30, lite = max < 6000, bir = lite ? [] : near;      // bir – сосни вздовж дороги: на low їх проріджують окремо, щоб бір лишався бором
  const free = (x, z, m) => { const r = roads.nearestRing(x, z, 40); if (r && r.dist < m || roads.hubGap(x, z) < m - 4) return false; for (const f of roads.branches) { const { u, b } = roads.local(f, x, z); if (b > -5 && b < f.len + 6 && Math.abs(u) < 14) return false; if (f.yard && u > -84 && u < 44 && b > 82 && b < 214) return false; } return shore(x, z) > 5 && !blocked(x, z) && !land.held(x, z, 4); };
  const push = (to, x, y, z, sp, s, white) => { if (lite && sp === S.maple) sp = S.oak; const u = R(), v = R(), t = TURN[sp] ?? 0; to.push(x, y, z, s, sp, R() * 6.283, leafTone(x, z, sp, u, v), white + (R() < t ? 0.25 + 0.65 * R() : 0)); };
  let white = 0; const add = (to, x, z, sp, s, m = 13) => { if (Math.abs(x) > roads.map.half - 20 || Math.abs(z) > roads.map.half - 20 || land.inView(x, z) || !free(x, z, m)) return false; push(to, x, terrain.gridHeight(x, z) - 0.12, z, sp, s, white); return true; };
  const spans = a => (a ?? []).map(p => ({ s: roads.nearestRing(...p.near).s, half: p.half, side: p.side })), openAt = spans(roads.map.open), pineAt = spans(roads.map.pines), inside = (a, s, m = 0, side = 0) => a.some(p => (!p.side || !side || p.side === side) && Math.abs(roads.wrapD(s, p.s)) < p.half + m);      // side – відкрито лише з одного боку
  // Ліси з карти (map.woods): еліпс, частки порід і густота; межу з рваним краєм дає land.oak. Без них нічого не змінюється
  const woods = roads.map.woods ?? [], oak = woods.length && land.oak ? land.oak : () => 0;
  const woodAt = (x, z) => woods.find(w => { const c = Math.cos(w.turn ?? 0), s = Math.sin(w.turn ?? 0), dx = x - w.at[0], dz = z - w.at[1]; return ((dx * c + dz * s) / w.a) ** 2 + ((dz * c - dx * s) / w.b) ** 2 < 1.7; }) ?? woods[0];
  const kindOf = (w, u) => { let sum = 0, last = S.oak; for (const k in w.kinds) sum += w.kinds[k]; for (const k in w.kinds) { last = S[k]; if ((u -= w.kinds[k] / sum) < 0) break; } return last; };
  /** Кущ підліска: лише там, де поруч є крони */
  const bush = (to, x, z, k = 1, m = 12.6) => add(to, x, z, S.shrub, k * (0.55 + 0.6 * R()), m);
  /** Дерево лісу; біля дороги (до 70 м) – у списку, який не проріджують, і вдвічі густіше. Приблизно кожен четвертий дуб стає кленом, на узліссі – кущі */
  const grove = (x, z, i) => {
    const w = woodAt(x, z), r = roads.nearestRoad(x, z), by = w.screen || r && r.dist < 70; if (by && hash2(x, z, 23 + i) < 0.62) bush(near, x + 4.2 - 3 * i, z - 3.6, r.dist < 34 ? 1.05 : 0.8); if (hash2(x, z, 17 + i) > w.density || (i && !by)) return;
    let sp = kindOf(w, hash2(x, z, 19 + i)); if (sp === S.oak && hash2(x, z, 25 + i) < 0.24 + 0.3 * noise2(x / 52, z / 52, 27)) sp = S.maple; add(by ? near : mid, x, z, sp, sp === S.shrub ? 0.5 + hash2(x, z, 21) * 0.5 : 0.82 + hash2(x, z, 21 + i) * 0.45, 12.2);
  };
  const atJunction = (s, side, m = 34) => roads.branches.some(f => Math.abs(roads.wrapD(s, f.s)) < m && (f.side === side || f.yard)) || roads.nearBranch(s, m, side) && !!(roads.hubAt(s) || roads.pocketAt(s)), inTown = (s, m = -30) => roads.zones.some(z => z.kind === 'town' && Math.abs(roads.wrapD(s, z.s)) < z.half + m);
  /** Просвіт перед містом чи мостом: де було відкрито, відкритим і лишається */
  const vista = s => inTown(s, 220) || roads.bridges.some(b => Math.abs(roads.wrapD(s, b.s)) < b.half + 160);

  // 1. посадки вздовж кільця: характер змінюється кожні 300–500 м, між ними – відкриті краєвиди
  for (const side of [-1, 1]) for (let s = 0; s < roads.L; s += 4.4) {
    const run = s / 370 + (side > 0 ? 0 : 0.45), seg = Math.floor(run), fr = run % 1, h = hash2(seg, side, 91), kind = h < 0.2 || (h < 0.36 && vista(s)) ? 'open' : h < 0.35 ? 'poplar' : h < 0.8 ? 'belt' : 'groves';
    if (atJunction(s, side) || roads.bridgeAt(s + 14) || roads.bridgeAt(s - 14)) continue;
    const vill = inTown(s), shift = roads.widen(s), put = (lat, sp, sc, m, to = near) => { roads.at(s + (R() - 0.5) * 3, side * (lat + shift), o); return add(to, o.x, o.z, sp, sc, m); };
    if (vill) { white = 1; if (R() < 0.17) put(13.2 + R() * 1.5, R() < 0.5 ? S.oak : S.acacia, 0.55 + R() * 0.35, 12); white = 0; continue; }
    roads.at(s, side * 24, o); if (oak(o.x, o.z) > 0.5) continue;
    if (inside(pineAt, s, 40)) {      // бір: на узліссі берези, дубки й кущі, далі – самі сосни
      const k = inside(pineAt, s, 0) ? 1 : 0.45; for (let lat = 12.5; lat < 62; lat += 4.2) if (R() < k * (lat < 26 ? 0.66 : 0.56)) { const e = lat < 21 ? 0.3 : 0.1, u = R(); put(lat + R() * 4, u > e ? S.pine : u < e * 0.6 ? S.birch : S.oak, u > e ? 0.82 + R() * 0.36 : 0.5 + R() * 0.4, 12.2, bir); }
      if (R() < 0.8 * k) put(12.8 + R() * 5, S.shrub, 0.5 + R() * 0.6, 12.4); if (R() < 0.7 * k) put(18 + R() * 16, S.shrub, 0.4 + R() * 0.6, 12.4); continue;
    }
    if (inside(openAt, s, 0, side)) { if (R() < 0.012) put(20 + R() * 9, R() < 0.5 ? S.shrub : S.willow, 0.7 + R() * 0.4); continue; }
    const g = smoothstep(0, 0.07, fr) * smoothstep(1, 0.93, fr);
    if (kind === 'poplar') { if (Math.round(s / 4.4) % 2) put(15.5, S.poplar, 0.86 + R() * 0.3); if (R() < 0.62) put(16.5 + R() * 3, S.shrub, 0.6 + R() * 0.6); if (R() < 0.3 * g) put(20.5 + R() * 2, R() < 0.6 ? S.maple : S.acacia, 0.5 + R() * 0.3); }
    else if (kind === 'belt') {       // 2–4 ряди; порода ряду тримається 20–40 м, у стіні зрідка просвіти
      const mix = BELTS[(hash2(seg, side, 92) * BELTS.length) | 0], rows = 2 + ((hash2(seg, side, 93) * 3) | 0), gap = noise2(s / 23, seg * 3.7, 94) > 0.62; if (gap) { if (R() < 0.4) put(15 + R() * 8, S.shrub, 0.5 + R() * 0.5); continue; }
      for (let r = 0; r < rows; r++) if (R() < 0.84 * g) { const u = clamp(0.5 + 0.62 * noise2(s / 31, r * 5.3 + seg, 95) + 0.5 * (R() - 0.5), 0, 0.999); put(17.4 + r * 3.7 + R() * 1.7, pick(mix, u), (r ? 0.8 : 0.66) + R() * 0.42); }
      if (R() < 0.86 * g) put(14.4 + R() * 2.4, S.shrub, 0.55 + R() * 0.65); if (R() < 0.6 * g) put(18.6 + R() * rows * 3.2, S.shrub, 0.6 + R() * 0.6); if (R() < 0.45 * g) put(18.5 + rows * 3.7 + R() * 2, S.shrub, 0.7 + R() * 0.7);
    } else {                          // відкрито: гурти кущів із деревом-двома на межах полів і луках – середній план
      const c = noise2(s / 34, side * 9 + seg, 96); if (kind === 'groves' && c > 0.05 && R() < 0.75) { if (R() < 0.62) put(15 + R() * 15, S.shrub, 0.55 + R() * 0.9); if (R() < 0.3) put(18 + R() * 14, pick(BELTS[2], R()), 0.62 + R() * 0.45); }
      if (kind === 'open' && c > 0.16 && !vista(s) && R() < 0.55) put(15 + R() * 6, S.shrub, 0.4 + R() * 0.5);
      if (R() < 0.03) put(15 + R() * 6, R() < 0.5 ? S.oak : S.birch, 0.8 + R() * 0.45);
    }
    if (noise2(s / 41, side * 5, 97) > 0.12) for (let i = 0; i < 2; i++) { const lat = 38 + 95 * R(); roads.at(s, side * lat, o); roads.fields.field(o.x, o.z, f); if (f.edge < 7 || (f.type === CROP.meadow && noise2(o.x / 27, o.z / 27, 98) > 0.22)) add(near, o.x, o.z, R() < 0.74 ? S.shrub : R() < 0.5 ? S.birch : S.acacia, 0.6 + R() * 0.5, 34); }
  }
  for (const [x, z, sp, sc, min] of garden) { const r = roads.nearestRoad(x, z); if (r.dist >= (min ?? (r.s === undefined ? 8 : 11)) && Math.abs(x) < roads.map.half - 20) push(min ? list : near, x, terrain.gridHeight(x, z) - 0.12, z, sp, sc, 0); }
  // 2. верби й тополі на берегах, гаї: край густий, із кущами, усередині рідше – його не видно
  const BN = Math.ceil(W / 13) + 1, rough = new Float32Array(BN * BN).fill(-1), woody = (x, z) => { const i = (x + W) / 26 | 0, j = (z + W) / 26 | 0, k = j * BN + i; return rough[k] < 0 ? rough[k] = land.wood((i + 0.5) * 26 - W, (j + 0.5) * 26 - W, 0) : rough[k]; };      // чи є тут ліс узагалі: по квадратах 26 м
  for (let x = -W; x < W; x += 13) for (let z = -W, axis = roads.rivers.riverZ(x), wet = roads.rivers.riverHalf(x) + 300; z < W; z += 13) {
    const h = hash2(x, z, 12), d = Math.abs(z - axis) < wet ? shore(x, z) : streamAt(x, z).d, px = x + (h - 0.5) * 11, pz = z + (hash2(x, z, 13) - 0.5) * 11;
    const st = streamAt(px, pz).d; if (st > 5 && st < 34 && h < 0.5 && mainShore(px, pz) > 30) { const r = roads.nearestRing(px, pz, 420); if (!r || r.dist > 24) add(r && r.dist < 420 ? near : mid, px, pz, h < 0.18 ? S.willow : h < 0.4 ? S.shrub : S.poplar, 0.55 + hash2(x, z, 15) * 0.55, 18); continue; }
    if (d > 9 && d < 60 && h < 0.42) { add(mid, px, pz, h < 0.2 ? S.willow : h < 0.36 ? S.shrub : S.poplar, 0.7 + h); continue; }
    if (d > 9 && oak(px, pz) > 0.5) { grove(px, pz, 0); grove(x - (h - 0.5) * 11, z + 6.5, 1); continue; }
    if (d < 9 || land.settled(px, pz) > 0.3) continue; const bor = land.pine(px, pz); if (bor > 0.4) { if (h < 0.93) add(mid, px, pz, h < 0.72 ? S.pine : h < 0.84 ? S.birch : S.oak, 0.8 + hash2(x, z, 14) * 0.4, 60); if (bor < 0.9 || h > 0.6) bush(mid, x, z, 1, 60); continue; } if (land.onHill(px, pz)) { const g = land.onHill(px, pz, 1.05, 'poltava'); if (h < (g ? 0.4 : 0.03)) add(g ? near : mid, px, pz, g && h > 0.2 ? (h > 0.3 ? S.acacia : S.oak) : S.shrub, 0.5 + hash2(x, z, 16) * 0.45); continue; }
    if (woody(x, z) < 0.03) continue; const w = land.wood(px, pz, 0); if (w < 0.42) continue; const edge = w < 0.9, by = !!roads.nearestRing(px, pz, 520), to = by ? mid : far, n = w < 0.55 ? 0 : by ? (edge ? 3 : 1) : h < 0.5 ? 1 : 0;
    for (let i = 0; i < n; i++) { const u = clamp(0.5 + 0.55 * noise2(x / 47, z / 47, 71) + 0.45 * (hash2(x, z, 72 + i) - 0.5), 0, 0.999); add(to, x + (hash2(x, i, z) - 0.5) * 13, z + (hash2(z, i, x) - 0.5) * 13, pick(BELTS[noise2(x / 240, z / 240, 71) > 0.1 ? 3 : 1], u), 0.7 + hash2(x, z, 14 + i) * 0.5); }
    if (edge && (by || h < 0.4)) { bush(to, px, pz); if (by && h < 0.6) bush(mid, x - (h - 0.3) * 13, z + (h - 0.3) * 13); }
  }
  // 3. полезахисні смуги на межах полів, поруч із польовою дорогою (вона з додатного боку межі): ближче до траси – у 2–3 ряди з кущами, вдалині – один ряд
  const strip = (i, j, along, n, sp, u, few, many) => {      // u – чи ростиме смуга: удалині частка few, біля траси – many
    let rows = 0, thin = false; for (let q = 0, next = 0; q < n; q += 5.2) {
      if (q >= next) { next = q + 40; const c = along(q + 20, 0), r = roads.nearestRing(c.x, c.z, 1000); rows = u > (r && r.dist < 420 ? many : few) ? 0 : !r ? 1 : r.dist < 420 ? 3 : 2; thin = !!r && r.dist < 330 && inside(openAt, r.s, 60, Math.sign(r.lat)); }
      for (let k = 0; k < rows; k++) { if (R() > (thin ? 0.3 : rows > 1 ? 0.86 : 0.6)) continue; const p = along(q + R() * 3, (k - (rows - 1) / 2) * 3.2 - 3.6 + R() * 1.6 - 0.8); if (soil(p)) add(rows > 2 ? mid : far, p.x, p.z, pick(sp, clamp(0.5 + 0.6 * noise2(q / 29, i * 7 + j + k * 3.1, 54) + 0.5 * (R() - 0.5), 0, 0.999)), 0.72 + R() * 0.45, 26); }
      if (rows > 1 && !thin && R() < 0.7) { const p = along(q + R() * 4, R() < 0.5 ? -0.4 - R() : -3.6 - rows * 1.6 - R() * 1.6); if (soil(p)) bush(rows > 2 ? mid : far, p.x, p.z, 1.1, 26); }
    }
  }, soil = p => Math.abs(p.x) < W && Math.abs(p.z) < W && oak(p.x, p.z) < 0.2 && land.settled(p.x, p.z) < 0.4 && land.pine(p.x, p.z) < 0.2 && !land.onHill(p.x, p.z) && terrainRoad(p) > 18;
  const c = Math.ceil(W * 1.5 / FX), out = p => Math.abs(p.x) > W + 300 || Math.abs(p.z) > W + 300;
  for (let j = -c * 2; j <= c * 2; j++) for (let i = -c; i <= c; i++) {
    if (out(fieldPoint(i, j, FX / 2, FY / 2))) continue; const sp = hash2(i, j, 52) < 0.24 ? [[S.poplar, 0.82], [S.maple, 0.18]] : BELTS[(hash2(i, j, 55) * BELTS.length) | 0];
    strip(i, j, (q, b) => fieldPoint(i, j, q, b), FX, sp, hash2(i, j, 51), 0.6, 0.92); strip(i, j + 0.5, (q, b) => fieldPoint(i, j, b, q), FY, sp, hash2(i, j, 53), 0.28, 0.72);
  }
  function terrainRoad(p) { const r = roads.nearestRing(p.x, p.z, 30); return r ? r.dist : 99; }

  // 4. бур'яни край узбіччя, біля стовпів, під посадками й на межах полів; очерет біля води
  const herb = (x, z, sp, s, y = terrain.gridHeight(x, z)) => push(low, x, y - 0.06, z, sp, s, 0), spots = roads.reserve ?? [];
  const wild = (x, z) => roads.surfaceKind(x, z) === 'grass' && shore(x, z) > 1.5 && !blocked(x, z) && !roads.onExit(x, z, 2.4) && !spots.some(q => (q.x - x) ** 2 + (q.z - z) ** 2 < q.r * q.r) && !roads.plazaAt(x, z, 2) && !roads.campusAt(x, z, 2);
  if (!lite) {
    const weed = (s, lat, k) => { roads.at(s, lat, o); if (wild(o.x, o.z)) herb(o.x, o.z, S.weeds, k); };
    for (const side of [-1, 1]) for (let s = 0; s < roads.L; s += 1.9) {      // смуги заростей: до країв плями нижчають
      if (atJunction(s, side, 24) || roads.bridgeAt(s) || inTown(s)) continue; const p = noise2(s / 23, side * 11, 121) + 0.3 * noise2(s / 6.1, side * 3, 122);
      if (p > 0.16) for (let i = 0; i < (p > 0.4 ? 2 : 1); i++) weed(s + R() * 2, side * (10 + (R() + R()) * (1.4 + 3 * p)), 0.42 + 0.75 * Math.min(1, p) + R() * 0.25);
      if (p < 0.3) { const lat = side * (16 + 74 * R() * R()); roads.at(s, lat, o); roads.fields.field(o.x, o.z, f); if (noise2(o.x / 17, o.z / 17, 124) > 0.12 && (f.edge < 5 || f.type === CROP.meadow || Math.abs(lat) < 21)) weed(s, lat, 0.6 + R() * 0.5); }
    }
    for (let s = 6; s < roads.L; s += 38) if (!inTown(s) && !roads.bridgeAt(s) && !atJunction(s, -1, 24)) for (let i = 0; i < 6; i++) weed(s + (R() + R() - 1) * 2.6, -12.2 - roads.widen(s) + (R() - 0.5) * 2, 0.6 + R() * 0.45);
    const reeds = (x, z, y) => { const r = roads.nearestRing(x, z, 700); if (!r || roads.bridgeAt(r.s) && r.dist < 13 || roads.nearestRoad(x, z).dist < 11) return; herb(x, z, S.reed, 0.58 + R() * R() * 0.75, Math.max(terrain.gridHeight(x, z), y - 0.45)); };
    for (const q of roads.rivers.streams) for (let i = 1; i + 1 < q.n; i++) { const dx = q.x[i + 1] - q.x[i], dz = q.z[i + 1] - q.z[i], l = Math.hypot(dx, dz); for (let t = 0; t < l; t += 1.15) for (const e of [-1, 1]) { const x = q.x[i] + dx / l * t, z = q.z[i] + dz / l * t; if (noise2(x / 33, z / 33, 123 + e) < -0.05) continue; const w = e * (q.half[i] + 2.4 * R() - 1); if (streamAt(x - dz / l * w, z + dx / l * w).d < -1.6 || mainShore(x, z) < 6) continue; reeds(x - dz / l * w, z + dx / l * w, q.y[i]); } }
    for (let x = -W; x < W; x += 1.4) for (const e of [-1, 1]) { if (noise2(x / 41, e * 7, 125) < 0.16) continue; const z = roads.rivers.riverZ(x) + e * (roads.rivers.riverHalf(x) + 2.6 * R() - 1.2), m = mainShore(x, z); if (m > -1.6 && m < 4 && streamAt(x, z).d > -1.6) reeds(x, z, roads.rivers.level); }
  }
  // бюджет: біля дороги – усе, далі – рівномірно проріджуємо
  const cap = (lite ? max * 1.06 : max * 4.8) * 8, take = (a, room, to = list) => { const n = a.length / 8, k = Math.min(1, room / a.length); for (let i = 0, q = 0; i < n; i++) { q += k; if (q >= 1 - 1e-9) { q -= 1; for (let j = 0; j < 8; j++) to.push(a[i * 8 + j]); } } };
  if (lite) take(bir, Math.min(bir.length * 0.56, cap * 0.36)); take(near, lite ? cap * 0.82 - list.length : cap); take(mid, Math.max(0, (cap - list.length) * 0.8)); take(far, Math.max(0, cap - list.length));
  // одне сховище на все: дерева, за ними – бур'яни; d і under.d – його частини
  const n = list.length / 8; take(low, 1e9); const all = new Float32Array(list);
  return { n, all, d: all.subarray(0, n * 8), wanted: ((lite ? bir.length : 0) + near.length + mid.length + far.length) / 8, under: { n: all.length / 8 - n, d: all.subarray(n * 8) }, parts: [near.length / 8, mid.length / 8, far.length / 8, low.length / 8] };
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
        for (let k = 0; k < 3; k++) { const c0 = fieldPoint(i, j, mx + k * 1.4, my), c1 = fieldPoint(i, j, mx + k * 1.4 + 1.4, my), q = roads.nearestRing((c0.x + c1.x) / 2, (c0.z + c1.z) / 2, 40), e = Math.min(q ? q.dist - 10 : 99, roads.hubGap((c0.x + c1.x) / 2, (c0.z + c1.z) / 2) - 6); if (e < 13 + noise2(c0.x / 14, c0.z / 14, 81) * 0.6 || land.settled(c0.x, c0.z) > 0.3 || shore(c0.x, c0.z) < 26 || land.pine(c0.x, c0.z) > 0.1) continue; out.push(c0.x, terrain.gridHeight(c0.x, c0.z), c0.z, terrain.gridHeight(c1.x, c1.z), f.type === CROP.corn ? 1 : 0, hash2(r, mx * 10 | 0, i), 1 / 3 + k * 2); } continue;
      }
      if (d < 13 || d > band || (d > 45 && r % 2) || (d > 80 && r % 4)) continue; if (land.settled(p.x, p.z) > 0.3 || land.wood(p.x, p.z, 0) > 0.25 || land.pine(p.x, p.z) > 0.1 || land.onHill(p.x, p.z, 1.1) || land.held(p.x, p.z, 8) || shore(p.x, p.z) < 26) continue;
      const a = fieldPoint(i, j, mx, my), b = fieldPoint(i, j, mx + 4.2, my); out.push(a.x, terrain.gridHeight(a.x, a.z), a.z, terrain.gridHeight(b.x, b.z), f.type === CROP.corn ? 1 : 0, hash2(r, mx * 10 | 0, i), 1);
    }
  }
  return { n: out.length / 7, d: new Float32Array(out) };
}
