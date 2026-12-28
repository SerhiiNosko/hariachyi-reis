// Гнатів вітряк «Степовик» на шість станів і дві речі для двору кузні: стелаж і стіл із лавкою. Усе кодом, кольори у вершинах.
// build(stage, 'hi' | 'lo') → геометрія з position, normal, color, glow, як у src/world/landmarks: метри, y = 0 – земля, передній бік (двері) – −Z.
// Стани: 0 – старий підмурок у бур'яні; 1 – скошено, підмурок рівний, дубові бруси; 2 – нижній ярус, вісім стояків; 3 – каркас на три яруси; 4 – вежу обшито, каркас шатра на землі; 5 – шатро нагорі, рами крил на козлах.
import * as THREE from 'three';
export const STAGES = 6, RADIUS = 10;   // RADIUS – рівний майданчик, що потрібен навколо
const N = 8, BASE = 0.7, TIER = 3, R0 = 3.6, R3 = 2.5, TOP = BASE + TIER * 3, CAP = 3.1, STEP = Math.PI * 2 / N, A0 = -Math.PI / 2 - STEP / 2;   // грань 0 дивиться в −Z
export const lin = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4), rgb = (r, g, b) => [lin(r), lin(g), lin(b)];
const C = {
  stone: rgb(0.76, 0.72, 0.63), stoneOld: rgb(0.67, 0.64, 0.56), moss: rgb(0.52, 0.55, 0.33), grit: rgb(0.78, 0.74, 0.66), oak: rgb(0.7, 0.53, 0.34), oakEnd: rgb(0.8, 0.65, 0.45), pine: rgb(0.76, 0.62, 0.42), board: rgb(0.66, 0.53, 0.37),
  shingle: rgb(0.5, 0.39, 0.28), blue: rgb(0.16, 0.39, 0.68), blueDark: rgb(0.1, 0.27, 0.5), glass: rgb(0.24, 0.27, 0.29), iron: rgb(0.27, 0.28, 0.3), steel: rgb(0.62, 0.64, 0.66), dark: rgb(0.09, 0.08, 0.07), weed: rgb(0.58, 0.66, 0.31), dry: rgb(0.86, 0.79, 0.48), mowed: rgb(0.5, 0.52, 0.25), hay: rgb(0.7, 0.62, 0.34)
};
const add = (a, b, k = 1) => [a[0] + b[0] * k, a[1] + b[1] * k, a[2] + b[2] * k], sub = (a, b) => add(a, b, -1), mix = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t];
const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]], len = a => Math.hypot(...a), unit = a => { const l = len(a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };

/** Накопичувач трикутників із пласкими нормалями. Випадок сталий: та сама модель щоразу */
export function maker(seed) {
  const P = [], M = [], K = [], G = []; let s = seed;
  const rnd = () => { s = (s * 16807) % 2147483647; return s / 2147483647; }, tint = (c, k = 0.12) => { const m = 1 + (rnd() - 0.5) * 2 * k; return [c[0] * m, c[1] * m, c[2] * m]; };
  const tri = (a, b, c, col, glow = 0) => { const w = cross(sub(b, a), sub(c, a)); if (len(w) < 1e-9) return; const n = unit(w); for (const p of [a, b, c]) { P.push(...p); M.push(...n); K.push(...col); G.push(glow); } };
  const quad = (a, b, c, d, col, glow) => { tri(a, b, c, col, glow); tri(a, c, d, col, glow); };
  /** Шестигранник: нижні чотири точки за годинниковою, якщо дивитися згори, і верхні над ними – тоді грані дивляться назовні */
  const hexa = (b, t, col, end = col) => { quad(b[0], b[1], b[2], b[3], end); quad(t[3], t[2], t[1], t[0], end); for (let i = 0; i < 4; i++) { const j = (i + 1) % 4; quad(b[i], t[i], t[j], b[j], col); } };
  /** Брус від p до q: w – поперек, h – уздовж up */
  const beam = (p, q, w, h, col, up = [0, 1, 0], end = col) => {
    const d = unit(sub(q, p)); let x = cross(d, up); if (len(x) < 0.05) x = cross(d, [1, 0, 0]); x = unit(x); const y = unit(cross(x, d)), f = o => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => add(add(o, x, i * w / 2), y, j * h / 2)); hexa(f(p), f(q), col, end);
  };
  const box = (x, y, z, w, h, l, col, a = 0) => { const c = Math.cos(a), n = Math.sin(a), f = Y => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, j]) => { const u = i * w / 2, v = j * l / 2; return [x + c * u + n * v, Y, z - n * u + c * v]; }); hexa(f(y), f(y + h), col); };
  const stone = (x, y, z, w, h, l, a, col, j = 0.16) => { const c = Math.cos(a), n = Math.sin(a), f = Y => [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([i, k]) => { const u = i * w / 2 * (1 - rnd() * j), v = k * l / 2 * (1 - rnd() * j); return [x + c * u + n * v, Y - rnd() * h * j * 0.5, z - n * u + c * v]; }); hexa(f(y), f(y + h), tint(col)); };
  /** Тіло обертання навколо осі від p до q: пари [частка довжини, радіус] */
  const turn = (p, q, prof, n, col) => { const d = sub(q, p), u = unit(d); let x = cross(u, [0, 1, 0]); if (len(x) < 0.05) x = [1, 0, 0]; x = unit(x); const y = cross(x, u), at = (k, i) => { const a = i / n * Math.PI * 2; return add(add(add(p, d, k[0]), x, Math.cos(a) * k[1]), y, Math.sin(a) * k[1]); }; for (let k = 0; k + 1 < prof.length; k++) for (let i = 0; i < n; i++) quad(at(prof[k], i), at(prof[k + 1], i), at(prof[k + 1], i + 1), at(prof[k], i + 1), col); };
  const done = () => { const g = new THREE.BufferGeometry(), f = (a, n) => new THREE.BufferAttribute(new Float32Array(a), n); g.setAttribute('position', f(P, 3)); g.setAttribute('normal', f(M, 3)); g.setAttribute('color', f(K, 3)); g.setAttribute('glow', f(G, 1)); g.computeBoundingBox(); g.computeBoundingSphere(); return g; };
  return { rnd, tint, tri, quad, hexa, beam, box, stone, turn, done };
}
/** Радіус вежі по кутах на висоті y та кут i на цій висоті */
const rad = y => R0 + (R3 - R0) * (y - BASE) / (TOP - BASE), corner = (i, y, k = 0) => { const a = A0 + i * STEP, r = rad(y) + k; return [Math.cos(a) * r, y, Math.sin(a) * r]; };

function weeds(m, n, r0, r1, h) { for (let i = 0; i < n; i++) { const a = m.rnd() * 6.283, r = r0 + (r1 - r0) * Math.sqrt(m.rnd()), x = Math.cos(a) * r, z = Math.sin(a) * r, H = h * (0.5 + m.rnd() * 0.8), c = m.tint(m.rnd() < 0.35 ? C.dry : C.weed, 0.25); for (let k = 0; k < 3; k++) { const b = m.rnd() * 6.283, w = 0.07 + m.rnd() * 0.05, t = 0.12 + m.rnd() * 0.25; m.tri([x - Math.sin(b) * w, 0, z + Math.cos(b) * w], [x + Math.sin(b) * w, 0, z - Math.cos(b) * w], [x + Math.cos(b) * t, H, z + Math.sin(b) * t], c); } } }
/** Підмурок: old – старий, з прогалинами й моховинням; інакше рівне кільце й кам'яний поріг */
function footing(m, old, lo) {
  const n = lo ? 16 : 26; for (let row = 0; row < 2; row++) for (let i = 0; i < n; i++) {
    if (old && ((row && m.rnd() < 0.62) || m.rnd() < 0.12)) continue; const a = (i + row * 0.5) / n * Math.PI * 2, r = 3.85 + (old ? (m.rnd() - 0.5) * 0.3 : 0), w = 2 * Math.PI * r / n * (old ? 0.92 : 0.985);
    m.stone(Math.cos(a) * r, row * BASE / 2 - (old ? m.rnd() * 0.12 : 0), Math.sin(a) * r, w, BASE / 2, 0.62, -a - Math.PI / 2 + (old ? (m.rnd() - 0.5) * 0.25 : 0), old && m.rnd() < 0.3 ? C.moss : old ? C.stoneOld : C.stone, old ? 0.3 : 0.1);
  }
  if (old && !lo) for (let i = 0; i < 11; i++) { const a = m.rnd() * 6.283, r = 4.7 + m.rnd() * 3; m.stone(Math.cos(a) * r, -0.05, Math.sin(a) * r, 0.4 + m.rnd() * 0.4, 0.2 + m.rnd() * 0.2, 0.35 + m.rnd() * 0.3, m.rnd() * 3, m.rnd() < 0.4 ? C.moss : C.stoneOld, 0.35); }
  if (!old) { m.box(0, 0, -4.45, 1.7, 0.24, 0.7, m.tint(C.stone)); m.box(0, 0.24, -4.3, 1.5, 0.23, 0.45, m.tint(C.stone)); }
}
/** Жорно, сперте на підмурок */
const millstone = (m, lo) => { const a = 0.6, r = 4.75, x = Math.cos(a) * r, z = Math.sin(a) * r, d = [Math.cos(a) * 0.95, 0.32, Math.sin(a) * 0.95], c = [x, 0.62, z], n = lo ? 10 : 20; m.turn(add(c, d, -0.13), add(c, d, 0.13), [[0, 0.12], [0, 0.68], [0.1, 0.7], [0.9, 0.7], [1, 0.68], [1, 0.12], [0, 0.12]], n, C.grit); };
function beams(m, rows, lo) { for (let r = 0; r < rows; r++) { if (!lo) for (const z of [-2, 0, 2]) m.box(-6.4, 0.12 + r * 0.36 - 0.08, z, 1.75, 0.08, 0.1, C.pine); for (let i = 0; i < 5; i++) m.beam([-7.1 + i * 0.35, 0.28 + r * 0.36, -3 + m.rnd() * 0.12], [-7.1 + i * 0.35, 0.28 + r * 0.36, 3 + m.rnd() * 0.12], 0.28, 0.28, m.tint(C.oak), [0, 1, 0], C.oakEnd); } }
/** Копиці скошеної трави */
const hay = (m, lo) => { for (const [x, z, r] of [[6.6, -4.4, 1], [7.6, -1.6, 0.75]]) m.turn([x, 0, z], [x, r * 1.35, z], [[0, r], [0.35, r * 0.95], [0.7, r * 0.55], [1, 0.02]], lo ? 7 : 12, m.tint(C.hay)); };
/** Каркас: стояки, пояси, розкоси на tiers ярусів */
function frame(m, tiers, lo) {
  const top = BASE + tiers * TIER; for (let i = 0; i < N; i++) { m.beam(corner(i, BASE), corner(i, top + (tiers < 3 ? 0.35 : 0)), 0.26, 0.26, m.tint(C.oak), [0, 0, 1], C.oakEnd);
    for (let t = 0; t <= tiers; t++) m.beam(corner(i, BASE + t * TIER), corner(i + 1, BASE + t * TIER), t ? 0.18 : 0.28, t ? 0.2 : 0.24, m.tint(C.oak));
    for (let t = 0; t < tiers; t++) { const y0 = BASE + t * TIER + 0.1, y1 = y0 + TIER - 0.2; if (t === 0 && i === 0) { if (!lo) m.beam(corner(0, 2.9), corner(1, 2.9), 0.16, 0.16, m.tint(C.pine)); continue; } if ((i + t) % 2) m.beam(corner(i, y0), corner(i + 1, y1), 0.12, 0.14, m.tint(C.pine)); else m.beam(corner(i + 1, y0), corner(i, y1), 0.12, 0.14, m.tint(C.pine)); if (!lo) m.beam(corner(i, (y0 + y1) / 2), corner(i + 1, (y0 + y1) / 2), 0.1, 0.12, m.tint(C.pine)); } }
  for (let t = 1; t <= tiers; t++) { const y = BASE + t * TIER + 0.12, r = rad(y) * Math.cos(STEP / 2) - 0.1, n = lo ? 3 : 7; for (let k = 0; k < n; k++) { const z = -r + (k + 0.5) * 2 * r / n, w = Math.min(r, r * 1.414 - Math.abs(z)); m.box(0, y, z, 2 * w, 0.05, 2 * r / n - 0.03, m.tint(C.pine)); } }   // помости
}
/** Риштування з боку +X на levels настилів, із драбиною */
function scaffold(m, levels, lo) {
  const x0 = 4.15, x1 = 5.35, z = 2.2, H = levels * 2.6 + 1.1; for (const x of [x0, x1]) for (const s of [-1, 0, 1]) m.beam([x, 0, s * z], [x, H, s * z], 0.1, 0.1, m.tint(C.pine), [0, 0, 1]);
  for (let l = 1; l <= levels; l++) { const y = l * 2.6; for (let k = 0; k < (lo ? 1 : 4); k++) { const w = (x1 - x0) / (lo ? 1 : 4); m.box(x0 + w * (k + 0.5), y, 0, w - 0.03, 0.05, 2 * z + 0.5, m.tint(C.board)); } m.beam([x1, y + 1, -z], [x1, y + 1, z], 0.05, 0.12, m.tint(C.pine)); if (!lo) for (const s of [-1, 0, 1]) m.beam([x0, y - 0.08, s * z], [x1, y - 0.08, s * z], 0.07, 0.12, m.tint(C.pine)); m.beam([x1 + 0.06, y - 2.5, l % 2 ? -z : z], [x1 + 0.06, y, l % 2 ? z : -z], 0.05, 0.12, m.tint(C.pine)); }
  if (lo) return; for (let l = 0; l < levels; l++) { const y0 = l * 2.6, z0 = l % 2 ? 1.6 : -1.6, dz = l % 2 ? -0.9 : 0.9, p = [x1 - 0.25, y0 + 0.05, z0], q = [x1 - 0.25, y0 + 3.3, z0 + dz]; for (const s of [-0.2, 0.2]) m.beam([p[0] + s, p[1], p[2]], [q[0] + s, q[1], q[2]], 0.05, 0.07, C.pine); for (let k = 1; k < 10; k++) { const c = mix(p, q, k / 10); m.beam([c[0] - 0.2, c[1], c[2]], [c[0] + 0.2, c[1], c[2]], 0.04, 0.04, C.board); } }
}
/** Прямокутник на грані i: низ y, висота h, ширина w, виступ o */
const plate = (i, y, h, w, o) => { const a = A0 + (i + 0.5) * STEP, c = Math.cos(a), s = Math.sin(a), p = (u, Y) => { const r = rad(Y) * Math.cos(STEP / 2) + o; return [c * r - s * u, Y, s * r + c * u]; }; return [p(-w / 2, y), p(-w / 2, y + h), p(w / 2, y + h), p(w / 2, y)]; };
/** Обшита вежа: дошки внапуск, двері, вікна */
function tower(m, lo) {
  const rows = lo ? 6 : 30, h = (TOP - BASE) / rows; for (let i = 0; i < N; i++) for (let r = 0; r < rows; r++) {
    const y = BASE + r * h, n = lo ? 1 : 2, k = lo ? 0.13 : 0.15, a = corner(i, y, k), b = corner(i + 1, y, k), c = corner(i + 1, y + h, k - 0.045), d = corner(i, y + h, k - 0.045), cut = lo ? 1 : 0.3 + m.rnd() * 0.4;
    for (let q = 0; q < n; q++) { const t0 = q ? cut : 0, t1 = q || n === 1 ? 1 : cut; m.quad(mix(a, b, t0), mix(d, c, t0), mix(d, c, t1), mix(a, b, t1), m.tint(C.board, 0.14)); } if (!lo) { const e = corner(i, y, k - 0.06), f = corner(i + 1, y, k - 0.06); m.quad(a, b, f, e, C.shingle); }
  }
  for (let i = 0; i < N; i++) m.beam(corner(i, BASE, 0.14), corner(i, TOP, 0.12), 0.16, 0.16, m.tint(C.oak, 0.06), [0, 0, 1]);   // кутові накладки
  const slab = (i, y, hh, w, o, col, glow) => m.quad(...plate(i, y, hh, w, o), col, glow), open = (i, y, hh, w, fill, glow) => { slab(i, y - 0.1, hh + 0.2, w + 0.24, 0.17, C.blue); slab(i, y, hh, w, 0.18, fill, glow); };
  open(0, BASE + 0.05, 2.05, 1.05, C.blueDark, 0); for (const u of lo ? [] : [0.35, 1, 1.65]) slab(0, BASE + 0.05 + u, 0.07, 0.95, 0.195, C.blue, 0); if (!lo) slab(0, BASE + 1.05, 0.12, 0.05, 0.2, C.iron, 0);
  for (const [i, y] of [[0, 4.7], [0, 7.6], [2, 4.7], [4, 4.7], [6, 4.7], [3, 7.6], [5, 7.6]]) { open(i, y, 1, 0.66, C.glass, 1); if (!lo) { slab(i, y + 0.47, 0.07, 0.66, 0.2, C.blue, 0); slab(i, y, 1, 0.06, 0.2, C.blue, 0); } }
  m.turn([0, TOP - 0.05, 0], [0, TOP + 0.12, 0], [[0, R3 + 0.2], [0, R3 + 0.24], [1, R3 + 0.24], [1, 0]], lo ? 8 : 16, C.oak);   // кільце, по якому ходитиме шатро
}
const BELL = [[0, 2.95], [0.12, 2.86], [0.3, 2.62], [0.5, 2.15], [0.68, 1.5], [0.84, 0.8], [0.95, 0.3], [1, 0.02]], bell = k => { for (let i = 1; i < BELL.length; i++) if (k <= BELL[i][0]) { const [a, r] = BELL[i - 1], [b, q] = BELL[i]; return r + (q - r) * (k - a) / (b - a); } return 0; };
/** Каркас шатра: кільце, ребра й лати */
function capFrame(m, o, lo) {
  const n = lo ? 8 : 16, p = (i, k, d = 0) => { const a = i / n * Math.PI * 2, r = Math.max(0.03, bell(k) + d); return [o[0] + Math.cos(a) * r, o[1] + k * CAP, o[2] + Math.sin(a) * r]; }, ks = lo ? [0, 0.35, 0.65, 0.97] : [0, 0.15, 0.32, 0.5, 0.66, 0.82, 0.97];
  for (let i = 0; i < n; i++) { for (let k = 0; k + 1 < ks.length; k++) m.beam(p(i, ks[k]), p(i, ks[k + 1]), 0.1, 0.14, m.tint(C.pine), [Math.cos(i / n * 6.283), 0.2, Math.sin(i / n * 6.283)]); m.beam(p(i, 0), p(i + 1, 0), 0.22, 0.2, m.tint(C.oak)); if (!lo) for (const k of [0.32, 0.6]) m.beam(p(i, k, 0.05), p(i + 1, k, 0.05), 0.05, 0.05, m.tint(C.pine)); }
}
/** Готове шатро під ґонтом, вал із маточиною спереду */
function cap(m, o, lo) {
  const n = lo ? 12 : 24, rows = lo ? 5 : 14, p = (i, k, d) => { const a = i / n * Math.PI * 2, r = Math.max(0.02, bell(k) + d); return [o[0] + Math.cos(a) * r, o[1] + k * CAP, o[2] + Math.sin(a) * r]; };
  for (let r = 0; r < rows; r++) { const k0 = r / rows, k1 = (r + 1) / rows, s = lo ? 0 : (r % 2) * 0.5; for (let i = 0; i < n; i++) { m.quad(p(i + s, k0, 0.07), p(i + s, k1, 0), p(i + 1 + s, k1, 0), p(i + 1 + s, k0, 0.07), m.tint(C.shingle, 0.2)); if (!lo) m.quad(p(i + s, k0, 0.07), p(i + 1 + s, k0, 0.07), p(i + 1 + s, k0, 0), p(i + s, k0, 0), C.dark); } }
  for (let i = 0; i < n; i++) m.tri(p(i, 0, 0), p(i + 1, 0, 0), [o[0], o[1], o[2]], C.shingle); m.turn([o[0], o[1] + CAP - 0.1, o[2]], [o[0], o[1] + CAP + 0.75, o[2]], [[0, 0.09], [0.3, 0.05], [0.42, 0.13], [0.55, 0.13], [0.68, 0.03], [1, 0.01]], 8, C.iron);
  const y = o[1], z = o[2], w = 0.75, F = [[-w, y + 0.1, z - 3.05], [w, y + 0.1, z - 3.05], [w, y + 1.35, z - 3.05], [0, y + 1.95, z - 3.05], [-w, y + 1.35, z - 3.05]], B = F.map(q => [q[0], q[1], z - 1.1]);   // виступ із валом
  m.quad(F[0], F[4], F[2], F[1], C.board); m.tri(F[4], F[3], F[2], C.board); for (const [i, j] of [[0, 1], [1, 2], [4, 0]]) m.quad(F[i], F[j], B[j], B[i], C.board); for (const [i, j] of [[2, 3], [3, 4]]) m.quad(add(F[i], [Math.sign(F[i][0]) * 0.1, 0.02, -0.15]), add(F[j], [Math.sign(F[j][0]) * 0.1, 0.05, -0.15]), add(B[j], [0, 0.05, 0]), add(B[i], [Math.sign(B[i][0]) * 0.1, 0.02, 0]), C.shingle);
  const a = [0, y + 0.72, z - 2.6], b = [0, y + 0.86, z - 3.85]; m.turn(a, b, [[0, 0.2], [1, 0.2], [1, 0]], lo ? 8 : 14, C.oak); if (!lo) for (const t of [0.5, 0.94]) m.turn(mix(a, b, t - 0.03), mix(a, b, t + 0.03), [[0, 0.2], [0, 0.225], [1, 0.225], [1, 0.2]], 14, C.iron);
}
/** Рами крил на козлах: махи й решітка, ще без полотна */
function sails(m, lo) {
  for (const z of [-2.6, 2.6]) for (const x of [-7.6, -5.2]) { m.beam([x - 0.35, 0, z], [x, 0.85, z], 0.08, 0.1, C.pine, [0, 0, 1]); m.beam([x + 0.35, 0, z], [x, 0.85, z], 0.08, 0.1, C.pine, [0, 0, 1]); } for (const z of [-2.6, 2.6]) m.beam([-8.1, 0.88, z], [-4.7, 0.88, z], 0.1, 0.12, m.tint(C.pine));
  for (let k = 0; k < 4; k++) { const y = 1.02 + (k >> 1) * 0.2, x = -7.85 + (k % 2) * 1.75; m.beam([x, y, -3.75], [x, y, 3.75], 0.15, 0.15, m.tint(C.oak), [0, 1, 0], C.oakEnd); m.beam([x + 1.2, y, -2.1], [x + 1.2, y, 3.75], 0.05, 0.05, m.tint(C.pine)); if (!lo) m.beam([x + 0.6, y, -2.1], [x + 0.6, y, 3.75], 0.04, 0.05, m.tint(C.pine)); for (let i = 0; i < (lo ? 5 : 15); i++) { const z = -2.1 + i * 5.85 / (lo ? 4 : 14); m.beam([x - 0.12, y, z], [x + 1.24, y, z], 0.04, 0.05, m.tint(C.pine)); } }
}
/** Геометрія стану 0…5 */
export function build(stage, detail = 'hi') {
  const lo = detail === 'lo', s = Math.max(0, Math.min(STAGES - 1, stage | 0)), m = maker(7919 + s * 131); footing(m, s === 0, lo); millstone(m, lo);
  if (s === 0) weeds(m, lo ? 90 : 420, 0.4, 8.5, 0.9); else { hay(m, lo); if (!lo) weeds(m, 60, 7.5, 9.6, 0.4); }
  if (s >= 1 && s <= 3) beams(m, 4 - s, lo); if (s === 2) { frame(m, 1, lo); scaffold(m, 1, lo); } if (s === 3) { frame(m, 3, lo); scaffold(m, 3, lo); } if (s >= 4) tower(m, lo);
  if (s === 4) { for (const [x, z] of [[-8.5, 3], [-4.6, 3], [-6.55, 1.1], [-6.55, 4.9]]) m.box(x, 0, z, 0.4, 0.3, 0.4, m.tint(C.oak)); capFrame(m, [-6.55, 0.4, 3], lo); } if (s === 5) { cap(m, [0, TOP + 0.12, 0], lo); sails(m, lo); }
  return m.done();
}
/** Перешкоди стану: { x, z, hw, hl, a } у координатах моделі, як solids() у споруд світу */
export const solids = stage => [{ x: 0, z: 0, hw: 3.8, hl: 3.8, a: 0 }, ...(stage >= 1 ? [stage === 4 ? { x: -6.55, z: 3, hw: 2.6, hl: 2.6, a: 0 } : { x: -6.5, z: 0, hw: 1.7, hl: 3.8, a: 0 }] : []), ...(stage === 2 || stage === 3 ? [{ x: 4.8, z: 0, hw: 0.7, hl: 2.5, a: 0 }] : [])];

/** Вітряк для світу. material – матеріал споруд (кольори у вершинах, атрибут glow); near – відстань до докладної моделі, м */
export function createMill({ material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 }), near = 320, stage = 0 } = {}) {
  const object3D = new THREE.Group(), hi = new THREE.Mesh(undefined, material), lo = new THREE.Mesh(undefined, material); object3D.name = 'story-mill'; hi.castShadow = hi.receiveShadow = lo.castShadow = true; object3D.add(hi, lo); let now = -1;
  const api = {
    object3D, get stage() { return now; },
    /** Змінити стан: перебудовує лише за новим числом */
    set(n) { const s = Math.max(0, Math.min(STAGES - 1, n | 0)); if (s === now) return false; now = s; for (const [m, d] of [[hi, 'hi'], [lo, 'lo']]) { m.geometry.dispose(); m.geometry = build(s, d); } return true; },
    /** focus – { x, z } камери у світі */
    update(focus) { const d = Math.hypot(object3D.position.x - focus.x, object3D.position.z - focus.z); hi.visible = d < near * (hi.visible ? 1.06 : 0.94); lo.visible = !hi.visible; },
    dispose() { hi.geometry.dispose(); lo.geometry.dispose(); object3D.removeFromParent(); }
  };
  lo.visible = false; api.set(stage); return api;
}

/** Двір кузні: 'rack' – стелаж із чотирма шайбами й парою шестерень, 'table' – стіл із лавкою. Передній бік – −Z */
export function buildYard(what) {
  const m = maker(what === 'rack' ? 4231 : 977);
  if (what === 'rack') {
    for (const x of [-0.8, 0.8]) for (const z of [-0.22, 0.22]) m.box(x, 0, z, 0.06, 1.75, 0.06, C.iron); for (const y of [0.35, 0.9, 1.45]) m.box(0, y, 0, 1.7, 0.04, 0.52, m.tint(C.board));
    for (let i = 0; i < 4; i++) { const x = -0.57 + i * 0.2; m.turn([x, 1.09, -0.1], [x + 0.025, 1.1, -0.1], [[0, 0.045], [0, 0.09], [1, 0.09], [1, 0.045], [0, 0.045]], 18, m.tint(C.steel, 0.06)); }
    const gear = (x, y, r, n) => { m.turn([x, y, -0.16], [x, y, -0.06], [[0, 0.05], [0, r], [1, r], [1, 0.05], [0, 0.05]], n * 2, C.steel); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, u = [Math.cos(a), Math.sin(a), 0]; m.beam([x + u[0] * r * 0.98, y + u[1] * r * 0.98, -0.11], [x + u[0] * (r + 0.035), y + u[1] * (r + 0.035), -0.11], r * 3.1 / n, 0.1, C.steel, [0, 0, 1]); } };
    gear(-0.4, 1.155, 0.18, 22); gear(0.12, 1.085, 0.11, 14); m.box(0.5, 0.94, 0, 0.4, 0.22, 0.32, m.tint(C.pine)); m.box(-0.35, 0.39, 0, 0.7, 0.26, 0.36, m.tint(C.pine)); m.box(0.45, 0.39, 0.02, 0.36, 0.18, 0.3, C.blue);
  } else {
    for (let i = 0; i < 5; i++) m.box(0, 0.72, -0.4 + i * 0.2, 2.2, 0.06, 0.19, m.tint(C.oak)); for (const x of [-0.92, 0.92]) for (const z of [-0.36, 0.36]) { m.box(x, 0.02, z, 0.11, 0.7, 0.11, m.tint(C.oak)); m.turn([x, 0, z], [x, 0.02, z], [[0, 0.09], [1, 0.09], [1, 0]], 14, C.steel); }   // під ніжками – ті самі чотири шайби
    for (const z of [-0.36, 0.36]) m.box(0, 0.6, z, 1.8, 0.1, 0.05, C.oak); for (const s of [-1, 1]) { m.box(0, 0.42, s * 0.85, 2, 0.06, 0.32, m.tint(C.oak)); for (const x of [-0.8, 0.8]) m.box(x, 0, s * 0.85, 0.09, 0.42, 0.28, m.tint(C.oak)); }
    for (const [x, z] of [[-0.45, -0.15], [0.35, 0.1]]) m.turn([x, 0.78, z], [x, 0.88, z], [[0, 0], [0, 0.04], [1, 0.045], [1, 0.038], [0.2, 0.034], [0.2, 0]], 12, rgb(0.86, 0.87, 0.84));
  }
  return m.done();
}
