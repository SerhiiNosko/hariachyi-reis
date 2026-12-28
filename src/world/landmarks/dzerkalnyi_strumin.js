// «Дзеркальний струмінь» («Скляний струмінь»), Харків, вул. Сумська, сквер навпроти оперного театру; 1947.
// Не колонада, а чотири пілони з іонічними пілястрами й три яруси арок (кожен повернутий на 45° до нижчого),
// сталева маківка зі шпилем; тераса на гранітній стіні, у стіні ніша з гладким водоспадом, за альтанкою – великий басейн.
//
// Рамка: початок – центр альтанки, −Z – бік Сумської (азимут ≈ 288°), +X – азимут ≈ 18°; великий басейн лежить позаду, у +Z.
import * as THREE from 'three';

export const INFO = {
  id: 'dzerkalnyi_strumin',
  name: { uk: 'Дзеркальний струмінь', en: 'Mirror Stream', de: 'Brunnen „Spiegelstrahl“' },
  footprint: [24.2, 44.2],   // x −11.6…12.6, z −5.9…38.2: разом із басейном
  height: 13.7,
};

// ───────── розміри, м ─────────
const T = 1.35;                       // підлога тераси над площею з боку Сумської
const POST_IN = 1.02, POST_OUT = 1.85, PIL = 0.075;   // пілон: внутрішня й зовнішня грані, виступ пілястри
const Y_CAP = T + 3.8, Y_IMP = T + 4.12, Y1 = T + 4.35;   // низ капітелі, імпост, п'ята нижніх арок
// яруси арок: h – півсторона квадрата, hin – внутрішня грань, Ri / Re – радіуси, yc – п'ята, rot – поворот
const TIERS = [
  { h: 1.85, hin: 1.02, Ri: 1.02, Re: 1.87, yc: Y1, rot: 0, n: 20, nLo: 6 },
  { h: 1.28, hin: 0.72, Ri: 0.72, Re: 1.28, yc: T + 6.24, rot: Math.PI / 4, n: 14, nLo: 4, foot: 0.3 },
  { h: 0.9, hin: 0.57, Ri: 0.57, Re: 0.9, yc: T + 7.64, rot: 0, n: 12, nLo: 4, foot: 0.3 },
];
// половина тераси з боку +X: осі парапету від пілона до сходів
const LOW = [[1.8, -1.68], [2.5, -1.9], [3.02, -2.38], [3.4, -2.85]];
const P1 = [3.4, -2.85], P2 = [5.62, -5.15], P3 = [7.75, -3.05];
const HALF = [[0.97, -1.42], [0.97, -2.04], [2.0, -2.04], [2.68, -2.3], [3.14, -3.1], [5.61, -5.66], [8.26, -3.05], [8.3, 2.16]];
// басейн: зовнішній край борту (обрис за OpenStreetMap, way 282176981)
const POOL = [[8.5, 2.06], [10.6, 4.02], [11.82, 5.87], [12.45, 7.7], [12.45, 9.6], [11.75, 11.05], [10.2, 11.04], [8.9, 11.12], [7.75, 11.75], [7.05, 13.1], [6.98, 14.5], [7.48, 16.1], [8.01, 18.14], [8.12, 20.1], [7.82, 21.7], [7.21, 23.64], [7.12, 25.4], [7.4, 27.8], [8.0, 29.8], [8.09, 31.91], [7.34, 34.21], [6.7, 35.22], [5.48, 36.62], [4.29, 37.41], [2.85, 38.01], [1.4, 38.15], [0, 38.0], [-1.39, 37.48], [-2.98, 36.34], [-3.75, 35.1], [-4.22, 33.48], [-4.33, 31.75], [-4.0, 30.7], [-3.25, 29.4], [-2.7, 27.82], [-2.43, 26.21], [-2.45, 24.6], [-2.6, 23.1], [-3.33, 20.64], [-4.1, 19.3], [-5.61, 17.83], [-7.76, 16.39], [-8.85, 14.81], [-9.35, 13.2], [-9.51, 11.44], [-9.35, 9.18], [-8.85, 6.6], [-8.45, 4.2], [-8.4, 2.06]];
const POOL_LO = [0, 2, 4, 7, 9, 12, 16, 19, 23, 27, 32, 37, 41, 44];   // останній кут додає pool()
const RIM = T + 0.16, WATER = T + 0.06;

// ───────── кольори (sRGB 0…1) ─────────
const K = {
  white: [0.93, 0.935, 0.925], shade: [0.86, 0.87, 0.87], joint: [0.8, 0.81, 0.81], rail: [0.72, 0.735, 0.735],
  granite: [0.485, 0.455, 0.435], graniteTop: [0.6, 0.585, 0.57], graniteLow: [0.4, 0.38, 0.365], niche: [0.25, 0.235, 0.22],
  slate: [0.3, 0.32, 0.335], slateTop: [0.43, 0.45, 0.46], steel: [0.63, 0.655, 0.68], steelDark: [0.33, 0.35, 0.37], hollow: [0.15, 0.155, 0.165],
  deep: [0.13, 0.235, 0.26], mirror: [0.5, 0.67, 0.77], sheet: [0.6, 0.75, 0.82], foam: [0.93, 0.965, 0.98], lamp: [0.95, 0.96, 1],
};
const lin = c => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const tone = (rgb, k = 1) => rgb.map(v => lin(Math.min(1, Math.max(0, v * k))));
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t);
const hash = i => { let h = (i * 374761393 + 668265263) | 0; h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };

// ───────── накопичувач трикутників ─────────
function kit() {
  const pos = [], nor = [], col = [], glo = [];
  const face = (a, b, c) => { const u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]]; return [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]]; };
  /** p – три точки, n – нормаль назовні (одна або три), c – колір (один або три). Обхід виправляється сам, щоб збігався з нормаллю. */
  function tri(p, n, c, g = 0) {
    const f = face(...p), l = Math.hypot(...f); if (l < 1e-8) return;
    const ns = Array.isArray(n?.[0]) ? n : [n, n, n], cs = Array.isArray(c[0]) ? c : [c, c, c], gs = Array.isArray(g) ? g : [g, g, g];
    const s = ns[0] ? f.reduce((q, v, i) => q + v * (ns[0][i] + ns[1][i] + ns[2][i]), 0) : 1;
    for (const i of s < 0 ? [0, 2, 1] : [0, 1, 2]) { const m = ns[i] ?? f, k = Math.hypot(...m) || 1; pos.push(...p[i]); nor.push(m[0] / k, m[1] / k, m[2] / k); col.push(...cs[i]); glo.push(gs[i]); }
  }
  const pick = (v, i, deep) => (Array.isArray(deep ? v?.[0] : v) ? v[i] : v);
  /** Чотирикутник a-b-c-d по колу; n, c, g – спільні або по чотири */
  function quad(a, b, c, d, n, k, g = 0) {
    const p = [a, b, c, d]; for (const t of [[0, 1, 2], [0, 2, 3]]) tri(t.map(i => p[i]), t.map(i => pick(n, i, true)), t.map(i => pick(k, i, true)), t.map(i => pick(g, i, false)));
  }
  return { pos, nor, col, glo, tri, quad };
}
/** Рамка: u – убік, y – вгору, w – назовні; кут 0 дивиться в −Z */
const frame = (th, ox = 0, oz = 0) => { const s = Math.sin(th), c = Math.cos(th); return { at: (u, y, w) => [ox + u * c + w * s, y, oz + u * s - w * c], dir: (u, y, w) => [u * c + w * s, y, u * s - w * c] }; };

/** Паралелепіпед у рамці f; skip – грані, яких не видно: t b (верх, низ), l r (−u, +u), i o (−w, +w) */
function box(m, f, [u0, u1], [y0, y1], [w0, w1], c, { skip = '', c1 = c, g = 0 } = {}) {
  const A = f.at, D = f.dir, side = (a, b, n) => m.quad(A(a[0], y0, a[1]), A(b[0], y0, b[1]), A(b[0], y1, b[1]), A(a[0], y1, a[1]), n, [c, c, c1, c1], g);
  if (!skip.includes('o')) side([u0, w1], [u1, w1], D(0, 0, 1)); if (!skip.includes('i')) side([u0, w0], [u1, w0], D(0, 0, -1));
  if (!skip.includes('l')) side([u0, w0], [u0, w1], D(-1, 0, 0)); if (!skip.includes('r')) side([u1, w0], [u1, w1], D(1, 0, 0));
  if (!skip.includes('t')) m.quad(A(u0, y1, w0), A(u1, y1, w0), A(u1, y1, w1), A(u0, y1, w1), [0, 1, 0], c1, g);
  if (!skip.includes('b')) m.quad(A(u0, y0, w0), A(u1, y0, w0), A(u1, y0, w1), A(u0, y0, w1), [0, -1, 0], c, g);
}
/** Тіло обертання навколо (cx, cz): prof – [радіус, y, колір?]; smooth = false – грані, як канелюри */
function lathe(m, cx, cz, prof, n, c, { g = 0, smooth = true, shift = 0 } = {}) {
  for (let i = 0; i + 1 < prof.length; i++) {
    const [r0, y0, k0 = c] = prof[i], [r1, y1, k1 = c] = prof[i + 1], ny = r0 - r1, nr = y1 - y0;
    for (let s = 0; s < n; s++) {
      const a = (s + shift) / n * Math.PI * 2, b = (s + 1 + shift) / n * Math.PI * 2, P = (r, y, t) => [cx + r * Math.sin(t), y, cz - r * Math.cos(t)], N = t => [nr * Math.sin(t), ny, -nr * Math.cos(t)], h = (a + b) / 2;
      m.quad(P(r0, y0, a), P(r0, y0, b), P(r1, y1, b), P(r1, y1, a), smooth ? [N(a), N(b), N(b), N(a)] : N(h), [k0, k0, k1, k1], g);
    }
  }
}
/** Зсув ламаної вбік: d > 0 – ліворуч від напрямку руху в площині (x, z) */
function shifted(pts, d, closed = false) {
  const n = pts.length, nrm = (a, b) => { const x = b[0] - a[0], z = b[1] - a[1], l = Math.hypot(x, z); return [z / l, -x / l]; };
  return pts.map((p, i) => {
    const a = i || closed ? nrm(pts[(i + n - 1) % n], p) : null, b = i < n - 1 || closed ? nrm(p, pts[(i + 1) % n]) : null, u = a ?? b, v = b ?? a, k = d / Math.max(0.35, 1 + u[0] * v[0] + u[1] * v[1]);
    return [p[0] + (u[0] + v[0]) * k, p[1] + (u[1] + v[1]) * k];
  });
}
/** Стрічка сталої товщини вздовж ламаної: рейка, стінка, цоколь (з торцями) */
function ribbon(m, pts, half, y0, y1, c, { bottom = false, ends = true, c1 = c } = {}) {
  const L = shifted(pts, half), R = shifted(pts, -half), at = (p, y) => [p[0], y, p[1]];
  for (let i = 0; i + 1 < pts.length; i++) {
    const x = pts[i + 1][0] - pts[i][0], z = pts[i + 1][1] - pts[i][1], n = [z, 0, -x];
    m.quad(at(L[i], y0), at(L[i + 1], y0), at(L[i + 1], y1), at(L[i], y1), n, [c, c, c1, c1]); m.quad(at(R[i], y0), at(R[i + 1], y0), at(R[i + 1], y1), at(R[i], y1), n.map(v => -v), [c, c, c1, c1]);
    m.quad(at(L[i], y1), at(L[i + 1], y1), at(R[i + 1], y1), at(R[i], y1), [0, 1, 0], c1); if (bottom) m.quad(at(L[i], y0), at(L[i + 1], y0), at(R[i + 1], y0), at(R[i], y0), [0, -1, 0], c);
  }
  if (ends) for (const [i, j] of [[0, 1], [pts.length - 1, pts.length - 2]]) m.quad(at(L[i], y0), at(R[i], y0), at(R[i], y1), at(L[i], y1), [pts[i][0] - pts[j][0], 0, pts[i][1] - pts[j][1]], [c, c, c1, c1]);
}
/** Горизонтальний багатокутник на висоті y */
function flat(m, pts, y, colour, g = 0) {
  for (const t of THREE.ShapeUtils.triangulateShape(pts.map(p => new THREE.Vector2(p[0], p[1])), [])) m.tri(t.map(i => [pts[i][0], y, pts[i][1]]), [0, 1, 0], t.map(i => colour(pts[i])), g);
}
const mirrorX = pts => pts.map(([x, z]) => [-x, z]);

// ───────── альтанка ─────────
/** Ярус із чотирьох арок: кожна – півкільце, що тягнеться всередину до сусідніх по діагоналі (тому без стиків) */
function tier(m, t, hi, first) {
  const { h, hin, Ri, Re, yc, rot } = t, n = hi ? t.n : t.nLo, W = tone(K.white), S = tone(K.shade), J = tone(K.joint);
  // профіль лицьового боку [радіус, виступ]: тонка тяга біля отвору, поле, валик по краю
  const prof = !hi ? [[Ri, h + 0.03], [Re, h + 0.03]] : first ? [[Ri, h + 0.04], [Ri + 0.13, h + 0.04], [Ri + 0.13, h], [Re - 0.2, h], [Re - 0.2, h + 0.055], [Re, h + 0.055]] : [[Ri, h], [Re - 0.15, h], [Re - 0.15, h + 0.04], [Re, h + 0.04]];
  for (let s = 0; s < 4; s++) {
    const f = frame(rot + s * Math.PI / 2), P = (R, a, w) => f.at(R * Math.cos(a), yc + R * Math.sin(a), w), rad = (a, k) => f.dir(k * Math.cos(a), k * Math.sin(a), 0), out = f.dir(0, 0, 1);
    const inner = (R, a) => Math.max(hin, Math.abs(R * Math.cos(a))), cut = a => Math.min(Re, Math.max(Ri, hin / Math.max(1e-6, Math.abs(Math.cos(a)))));
    for (let k = 0; k < n; k++) {
      const a = Math.PI * k / n, b = Math.PI * (k + 1) / n;
      for (let i = 0; i + 1 < prof.length; i++) {
        const [r0, w0] = prof[i], [r1, w1] = prof[i + 1], step = r0 === r1, up = w1 > w0;
        m.quad(P(r0, a, w0), P(r0, b, w0), P(r1, b, w1), P(r1, a, w1), step ? [rad(a, up ? -1 : 1), rad(b, up ? -1 : 1), rad(b, up ? -1 : 1), rad(a, up ? -1 : 1)] : out, step ? J : W);
      }
      const we = prof.at(-1)[1], wi = prof[0][1];
      m.quad(P(Re, a, we), P(Re, b, we), P(Re, b, inner(Re, b)), P(Re, a, inner(Re, a)), [rad(a, 1), rad(b, 1), rad(b, 1), rad(a, 1)], W);
      if (hi || t.h > 1) m.quad(P(Ri, a, wi), P(Ri, b, wi), P(Ri, b, inner(Ri, b)), P(Ri, a, inner(Ri, a)), [rad(a, -1), rad(b, -1), rad(b, -1), rad(a, -1)], S, hi ? 0.16 : 0.12);
      if (hi) m.quad(P(Ri, a, hin), P(Ri, b, hin), P(cut(b), b, hin), P(cut(a), a, hin), f.dir(0, 0, -1), S, 0.08);
    }
    // ніжка кута: заходить у склепіння нижчого яруса
    if (t.foot && hi) box(m, f, [hin, h], [yc - t.foot, yc], [hin, h], W, { skip: 'tb' });
    else if (t.foot) box(m, f, [hin, h], [yc - t.foot, yc], [hin, h], W, { skip: 'tbil' });
    if (hi) keystone(m, f, t, first);
  }
}
/** Замковий камінь; у нижньому ярусі – ширший, з полицею й левиною маскою */
function keystone(m, f, { h, Ri, Re, yc }, first) {
  const W = tone(K.white, 1.02), J = tone(K.joint), y0 = yc + Ri - 0.03, y1 = yc + Re + (first ? 0.02 : 0.035), w1 = h + (first ? 0.13 : 0.085), w0 = h - 0.12, b = first ? 0.25 : Re * 0.105, t = first ? 0.34 : Re * 0.15, A = f.at;
  m.quad(A(-b, y0, w1), A(b, y0, w1), A(t, y1, w1), A(-t, y1, w1), f.dir(0, 0, 1), W);
  for (const s of [-1, 1]) m.quad(A(s * b, y0, w0), A(s * b, y0, w1), A(s * t, y1, w1), A(s * t, y1, w0), f.dir(s, 0, 0), J);
  m.quad(A(-b, y0, w0), A(b, y0, w0), A(b, y0, w1), A(-b, y0, w1), [0, -1, 0], J); if (!first) return m.quad(A(-t, y1, w0), A(t, y1, w0), A(t, y1, w1), A(-t, y1, w1), [0, 1, 0], W);
  box(m, f, [-0.44, 0.44], [y1 - 0.09, y1 + 0.04], [w0, w1 + 0.09], W);
  // маска: щокатий клин із носом – зблизька читається як рельєф
  const c = [0, y0 + 0.34, w1 + 0.085], ring = [[-0.15, 0.62], [0.15, 0.62], [0.17, 0.36], [0.07, 0.1], [-0.07, 0.1], [-0.17, 0.36]].map(([u, y]) => [u, y0 + y, w1]);
  ring.forEach((p, i) => { const q = ring[(i + 1) % 6], e = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2 - c[1]]; m.tri([A(...p), A(...q), A(...c)], f.dir(e[0] * 1.2, e[1] * 1.2, 1), tone(K.white, i % 2 ? 0.93 : 1)); });
}
function pylons(m, hi) {
  const W = tone(K.white), S = tone(K.shade), J = tone(K.joint), low = tone(K.white, 0.9);
  for (let q = 0; q < 4; q++) {
    // рамка кута: обидві зовнішні грані (o та r) дивляться назовні
    const f = frame(q * Math.PI / 2), r = [POST_IN, POST_OUT];
    if (!hi) { box(m, f, [POST_IN, 1.9], [T - 0.05, Y_CAP], [POST_IN, 1.9], low, { skip: 'tb', c1: W }); box(m, f, [0.98, 1.98], [Y_CAP, Y1], [0.98, 1.98], W, { skip: 'tb' }); continue; }
    box(m, f, r, [T + 0.4, Y1], r, W, { skip: 'tb' });
    box(m, f, [0.985, 1.985], [T - 0.03, T + 0.46], [0.985, 1.985], low, { skip: 'b', c1: W }); box(m, f, [1.0, 1.95], [T + 0.46, T + 0.54], [1.0, 1.95], W, { skip: 'b' });
    box(m, f, [0.99, 1.985], [Y_IMP, Y1], [0.99, 1.985], W);
    // на кожній із двох зовнішніх граней: пілястра, шийка, подушка капітелі й дві волюти
    for (const [g, sg] of [[f, 1], [frame((q + 1) * Math.PI / 2), -1]]) {
      const U = (a, b) => (sg > 0 ? [a, b] : [-b, -a]), o = POST_OUT, e = o + PIL;
      box(m, g, U(1.11, 1.8), [T + 0.54, Y_CAP + 0.1], [o - 0.02, e], W, { skip: 'tbi' });
      box(m, g, U(1.075, 1.835), [Y_CAP - 0.07, Y_CAP - 0.01], [o - 0.02, e + 0.035], W, { skip: 'i' });
      box(m, g, U(1.12, 1.79), [Y_CAP + 0.09, Y_IMP], [o - 0.02, e + 0.05], S, { skip: 'ti' }); box(m, g, U(1.2, 1.71), [Y_CAP + 0.17, Y_CAP + 0.24], [o, e + 0.075], W, { skip: 'i' });
      for (const u of [1.13, 1.78]) {
        const cu = sg * u, cy = Y_CAP + 0.185, R = 0.125, w = e + 0.085, n = 8, pt = (i, ww) => g.at(cu + R * Math.cos(i / n * 2 * Math.PI), cy + R * Math.sin(i / n * 2 * Math.PI), ww), nn = i => g.dir(Math.cos(i / n * 2 * Math.PI), Math.sin(i / n * 2 * Math.PI), 0);
        for (let i = 0; i < n; i++) { m.quad(pt(i, o), pt(i + 1, o), pt(i + 1, w), pt(i, w), [nn(i), nn(i + 1), nn(i + 1), nn(i)], W); m.tri([pt(i, w), pt(i + 1, w), g.at(cu, cy, w - 0.02)], g.dir(0, 0, 1), [W, W, J]); }
      }
    }
  }
  if (hi) for (let s = 0; s < 4; s++) { const f = frame(s * Math.PI / 2); box(m, f, [-1.05, 1.05], [Y1 - 0.12, Y1 - 0.08], [1.41, 1.45], S, { skip: 'lr' }); }   // стяжки в арках
}
function crown(m, hi) {
  const St = tone(K.steel), D = tone(K.steelDark), H = tone(K.hollow), y = T + 8.46, n = hi ? 24 : 8;
  if (!hi) {
    lathe(m, 0, 0, [[1.06, y + 0.04, D], [1.02, y + 0.2, St], [0.36, y + 0.68, St], [0.08, y + 0.95, St]], n, St);
    lathe(m, 0, 0, [[0.08, y + 0.95], [0.21, y + 1.55], [0.1, y + 1.85], [0.012, T + 12.32]], 4, St); return;
  }
  lathe(m, 0, 0, [[0, y + 0.02, H], [0.86, y + 0.0, D], [1.0, y + 0.04, D], [1.06, y + 0.12, D], [1.06, y + 0.17, St], [0.99, y + 0.2, St], [0.8, y + 0.21, St]], n, D);
  lathe(m, 0, 0, [[0.8, y + 0.21, H], [0.62, y + 0.5, H], [0.33, y + 0.64, H]], 16, H);
  // вісім гнутих ребер маківки
  const rib = [[0.98, 0.18], [0.98, 0.29], [0.86, 0.32], [0.8, 0.46], [0.68, 0.58], [0.52, 0.64], [0.34, 0.7], [0.3, 0.56], [0.6, 0.18]];
  for (let i = 0; i < 8; i++) {
    const f = frame((i + 0.5) * Math.PI / 4), P = (p, u) => f.at(u, y + p[1], p[0]), v = 0.115;
    for (let k = 0; k < 6; k++) { const a = rib[k], b = rib[k + 1]; m.quad(P(a, -v), P(a, v), P(b, v), P(b, -v), f.dir(0, a[0] - b[0], b[1] - a[1]), St); }
    for (const t of THREE.ShapeUtils.triangulateShape(rib.map(p => new THREE.Vector2(...p)), [])) for (const s of [-1, 1]) m.tri(t.map(j => P(rib[j], s * v)), f.dir(s, 0, 0), tone(K.steel, 0.86));
  }
  lathe(m, 0, 0, [[0.3, y + 0.6], [0.37, y + 0.67], [0.36, y + 0.71], [0.2, y + 0.84], [0.17, y + 0.9]], 16, St);
  lathe(m, 0, 0, [[0.17, y + 0.9], [0.16, y + 0.96], [0.075, y + 1.04], [0.075, y + 1.14], [0.13, y + 1.22]], 10, St);
  lathe(m, 0, 0, [[0.13, y + 1.22, tone(K.steel, 0.8)], [0.215, y + 1.42], [0.232, y + 1.58], [0.2, y + 1.62]], 14, St, { smooth: false });   // ребриста ваза
  lathe(m, 0, 0, [[0.2, y + 1.62], [0.09, y + 1.72], [0.115, y + 1.8], [0.1, y + 1.84], [0.055, y + 2.9], [0.008, T + 12.32]], 8, St);
}

// ───────── тераса, парапет, водоспад ─────────
function pedestal(m, [x, z], th, s) {
  const f = frame(th, x, z), W = tone(K.white), low = tone(K.white, 0.9), r = d => [-s / 2 - d, s / 2 + d];
  box(m, f, r(0.045), [T - 0.03, T + 0.36], r(0.045), low, { skip: 'b', c1: W }); box(m, f, r(0), [T + 0.36, T + 1.06], r(0), W, { skip: 'tb' }); box(m, f, r(0.06), [T + 1.05, T + 1.18], r(0.06), W);
}
function balusters(m, a, b, gapA, gapB, hi) {
  const x = b[0] - a[0], z = b[1] - a[1], L = Math.hypot(x, z), at = d => [a[0] + x * d / L, a[1] + z * d / L], W = tone(K.white), low = tone(K.white, 0.9), line = [at(gapA - 0.05), at(L - gapB + 0.05)];
  if (!hi) return ribbon(m, [at(0), at(L)], 0.15, T - 0.03, T + 1.12, tone(K.rail), { c1: W });
  ribbon(m, line, 0.17, T - 0.03, T + 0.3, low, { ends: false, c1: W }); ribbon(m, line, 0.165, T + 0.94, T + 1.09, W, { ends: false, bottom: true });
  const run = L - gapA - gapB, n = Math.max(1, Math.round(run / 0.275));
  for (let i = 0; i < n; i++) { const [px, pz] = at(gapA + run * (i + 0.5) / n); lathe(m, px, pz, [[0.055, T + 0.28], [0.098, T + 0.46], [0.045, T + 0.78], [0.075, T + 0.96]], 5, W, { shift: i * 0.37 }); }
}
/** Кладка вздовж ламаної: ряди каменю з легкою різницею тону */
function masonry(m, pts, rows, base, step, seed) {
  for (let i = 0; i + 1 < pts.length; i++) {
    const a = pts[i], b = pts[i + 1], x = b[0] - a[0], z = b[1] - a[1], L = Math.hypot(x, z), n = step ? Math.max(1, Math.round(L / step)) : 1;
    for (let r = 0; r + 1 < rows.length; r++) {
      const cuts = [0]; for (let k = 1; k < n; k++) cuts.push((k + (r % 2 ? 0.22 : -0.22)) / n); cuts.push(1);
      for (let k = 0; k < n; k++) {
        const p = t => [a[0] + x * t, a[1] + z * t], u = p(cuts[k]), v = p(cuts[k + 1]), c = tone(base, step ? (rows[r] < 0 ? 0.84 : 1) * (0.91 + 0.18 * hash(seed + i * 61 + r * 17 + k)) : 1);
        m.quad([u[0], rows[r], u[1]], [v[0], rows[r], v[1]], [v[0], rows[r + 1], v[1]], [u[0], rows[r + 1], u[1]], [z, 0, -x], c);
      }
    }
  }
}
function terrace(m, hi) {
  const half = hi ? HALF : [HALF[1], HALF[2], HALF[4], HALF[5], HALF[6], HALF[7]], rows = hi ? [-2, 0, 0.46, 0.91, T] : [-2, T];
  flat(m, [...half, ...mirrorX(half).reverse()], T, () => tone(K.graniteTop));   // від ніші по +X, назад по −X
  // обхід: нормаль назовні – праворуч від руху, тому +X-половину проходимо у зворотному порядку
  masonry(m, [...half].reverse(), rows, K.granite, hi ? 1.05 : 0, 5); masonry(m, mirrorX(half), rows, K.granite, hi ? 1.05 : 0, 71);
  // ніша з водоспадом
  const f = frame(0), N = tone(K.niche), G = tone(K.graniteTop, 0.92), back = hi ? 1.42 : 1.72;
  m.quad([-0.97, -2, -back], [0.97, -2, -back], [0.97, T, -back], [-0.97, T, -back], [0, 0, -1], N);
  if (hi) { box(m, f, [-1.0, 1.0], [T - 0.13, T + 0.022], [1.3, 2.09], G); for (const s of [-1, 1]) box(m, f, s < 0 ? [-0.62, -0.5] : [0.5, 0.62], [T - 0.3, T - 0.12], [1.4, 1.9], G, { skip: 'ti' }); }
  // гладка завіса: дугою від щілини під плитою до чаші
  const W0 = 0.5, W1 = 0.43, nu = hi ? 9 : 1, nv = hi ? 8 : 1, yT = T - 0.14, yB = 0.33, S = (i, j) => {
    const u = i / nu * 2 - 1, v = j / nv, w = W0 + (W1 - W0) * v; return [u * w, yT + (yB - yT) * v, -(1.76 + 0.3 * Math.sqrt(v) + (hi ? 0.012 * Math.sin(i * 2.4) * v : 0))];
  }, sc = (i, j) => { const v = j / nv; return tone(mix(mix(K.sheet, K.mirror, 0.5 + 0.5 * Math.sin(v * 7 + 0.6)), K.foam, Math.min(1, hi ? 0.12 + 0.75 * v ** 3 + (i % 3 === 1 ? 0.22 : 0) : 0.3))); };
  for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) m.quad(S(i, j), S(i + 1, j), S(i + 1, j + 1), S(i, j + 1), [0, 0.35 * (1 - j / nv), -1], [sc(i, j), sc(i + 1, j), sc(i + 1, j + 1), sc(i, j + 1)], 0.5);
  // напівкругла чаша під завісою
  const cz = -1.98, Ro = 1.24, R = hi ? 0.96 : 1.2, H = hi ? 0.42 : 0.33, ns = hi ? 12 : 3, P = (r, a, y) => [r * Math.cos(a), y, cz - r * Math.sin(a)], g = tone(K.graniteLow), gt = tone(K.granite), D = tone(K.deep, 1.15), F = tone(K.foam, 0.93);
  for (let k = 0; k < ns; k++) {
    const a = Math.PI * k / ns, b = Math.PI * (k + 1) / ns, n = t => [Math.cos(t), 0, -Math.sin(t)], I = t => n(t).map(v => -v), O = [n(a), n(b), n(b), n(a)], c0 = [0, 0.33, cz - 0.1];
    m.quad(P(Ro, a, -2), P(Ro, b, -2), P(Ro, b, H), P(Ro, a, H), O, g); if (hi) m.quad(P(Ro, a, H), P(Ro, b, H), P(R, b, H), P(R, a, H), [0, 1, 0], gt);
    if (hi) m.quad(P(R, a, 0.2), P(R, b, 0.2), P(R, b, H), P(R, a, H), [I(a), I(b), I(b), I(a)], g); m.tri([P(R + 0.02, a, 0.33), P(R + 0.02, b, 0.33), c0], [0, 1, 0], [D, D, F], [0.3, 0.3, 0.5]);
  }
  if (hi) for (const u of [-0.34, 0, 0.34]) box(m, f, [u - 0.06, u + 0.06], [0.3, 0.385], [2.42, 2.52], tone(K.lamp), { skip: 'b', g: 1 });
  for (const s of [1, -1]) {
    const M = p => [p[0] * s, p[1]], W = tone(K.white), low = tone(K.white, 0.9), wall = LOW.map(M), q = [P1, P2, P3].map(M), end = [8.0 * s, 0.86];
    if (hi) { ribbon(m, wall, 0.15, T - 0.03, T + 0.96, low, { c1: W, ends: false }); ribbon(m, wall, 0.19, T + 0.93, T + 1.03, W, { bottom: true }); balusters(m, q[0], q[1], 0.3, 0.32, hi); balusters(m, q[1], q[2], 0.32, 0.3, hi); } else ribbon(m, [wall[0], ...q], 0.17, T - 0.03, T + 1.12, tone(K.rail), { c1: W });
    const r0 = [2.25 * s, 1.6], r1 = [4.85 * s, 1.6], r2 = [7.6 * s, 1.6];
    if (hi) { balusters(m, r0, r1, 0.26, 0.28, hi); balusters(m, r1, r2, 0.28, 0.02, hi); } else balusters(m, [1.8 * s, 1.6], r2, 0, 0, hi);
    // широка тумба біля сходів з боку басейну
    const e = frame(0, ...end); box(m, e, [-0.42, 0.42], [T - 0.03, T + 1.06], [-1.06, 1.0], low, { skip: hi ? 'tb' : 'b', c1: W });
    if (!hi) continue; box(m, e, [-0.48, 0.48], [T + 1.05, T + 1.18], [-1.12, 1.06], W);
    const th = s * Math.atan2(P2[1] - P1[1], P2[0] - P1[0]); pedestal(m, q[0], th, 0.54); pedestal(m, q[1], th, 0.6); pedestal(m, q[2], th, 0.54); pedestal(m, r0, 0, 0.42); pedestal(m, r1, 0, 0.48);
  }
}
/** Бічні сходи: від площі на майданчик, з майданчика на терасу; ззаду – такий самий спуск */
function stairs(m, hi) {
  const Y = 1.0, x1 = 11.2, zA = -5.45, zB = -3.0, zC = 0.9, zD = 3.35, n = 6, G = tone(K.graniteTop), g = tone(K.granite), low = tone(K.graniteLow), f = frame(0);
  for (const s of [1, -1]) {
    const U = (a, b) => (s > 0 ? [a, b] : [-b, -a]), side = z => 5.75 + (z + 5.66) * 1.01, X = (x, y, z) => [x * s, y, z];
    if (hi) for (let i = 0; i < n; i++) {
      const y0 = i ? Y * i / n : -2, y1 = Y * (i + 1) / n, za = zA + (zB - zA) * i / n, zb = zA + (zB - zA) * (i + 1) / n, xa = side(za) - 0.12, za2 = zD + (zC - zD) * i / n, zb2 = zD + (zC - zD) * (i + 1) / n;
      m.quad(X(xa, y0, za), X(x1, y0, za), X(x1, y1, za), X(xa, y1, za), [0, 0, -1], g); if (i < n - 1) m.quad(X(xa, y1, za), X(x1, y1, za), X(x1, y1, zb), X(xa, y1, zb), [0, 1, 0], G);
      m.quad(X(8.1, y0, za2), X(x1, y0, za2), X(x1, y1, za2), X(8.1, y1, za2), [0, 0, 1], g); if (i < n - 1) m.quad(X(8.1, y1, za2), X(x1, y1, za2), X(x1, y1, zb2), X(8.1, y1, zb2), [0, 1, 0], G);
    } else { const x = x1 + 0.4; m.quad(X(5.7, -0.5, zA - 1.1), X(x, -0.5, zA - 1.1), X(x, Y, zB), X(7.9, Y, zB), [0, 1, -0.4], low); m.quad(X(7.9, -0.5, zD + 1.1), X(x, -0.5, zD + 1.1), X(x, Y, zC), X(7.9, Y, zC), [0, 1, 0.4], low); }
    const xe = hi ? x1 : x1 + 0.4, zt = zA + (zB - zA) * (n - 1) / n, zu = zD + (zC - zD) * (n - 1) / n; m.quad(X(7.9, Y, hi ? zt : zB), X(xe, Y, hi ? zt : zB), X(xe, Y, hi ? zu : zC), X(7.9, Y, hi ? zu : zC), [0, 1, 0], G);
    if (hi) box(m, f, U(8.1, 8.68), [Y - 0.05, Y + 0.175], [0.12, 2.42], G, { skip: 'b' });   // проміжна сходинка на терасу
    // щока сходів: похилий гранітний брус
    const c = [[zA - 0.55, 0.34], [zA - 0.1, 0.42], [zB, Y + 0.32], [zC, Y + 0.32], [zD + 0.1, 0.34]], xi = x1 - 0.04, xo = x1 + 0.4;
    for (let k = 0; k + 1 < c.length; k++) {
      if (!hi && !k) continue; const [z0, y0] = c[k], [z1, y1] = c[k + 1]; for (const x of [xi, xo]) if (hi || x === xo) m.quad(X(x, -2, z0), X(x, -2, z1), X(x, y1, z1), X(x, y0, z0), [(x === xo ? 1 : -1) * s, 0, 0], g);
      if (hi) m.quad(X(xi, y0, z0), X(xo, y0, z0), X(xo, y1, z1), X(xi, y1, z1), [0, z1 - z0, y0 - y1], G);
    }
    for (const [z, y, d] of [[...c[hi ? 0 : 1], -1], [...c[4], 1]]) if (hi) m.quad(X(xi, -2, z), X(xo, -2, z), X(xo, y, z), X(xi, y, z), [0, 0, d], low);
  }
}

// ───────── басейн ─────────
function pool(m, hi) {
  const out = hi ? POOL : [...POOL_LO, POOL.length - 1].map(i => POOL[i]), n = out.length, cap = shifted(out, 0.05, true), inn = shifted(out, -0.45, true), core = shifted(out, hi ? -1.35 : -0.45, true), at = (p, y) => [p[0], y, p[1]];
  const near = tone(mix(K.mirror, K.deep, 0.5)), far = tone(K.mirror, 1.04), c = p => mix(near, far, p[1] / 38), edge = tone(K.deep), top = tone(K.slateTop);
  for (let i = 0; i < n; i++) {
    const j = (i + 1) % n, a = out[i], b = out[j], N = [b[1] - a[1], 0, a[0] - b[0]], w = tone(K.slate, 0.93 + 0.14 * hash(i * 7 + 3));
    m.quad(at(a, -2), at(b, -2), at(b, RIM - 0.1), at(a, RIM - 0.1), N, w);
    if (hi) { m.quad(at(cap[i], RIM - 0.1), at(cap[j], RIM - 0.1), at(cap[j], RIM), at(cap[i], RIM), N, top); m.quad(at(a, RIM - 0.1), at(b, RIM - 0.1), at(cap[j], RIM - 0.1), at(cap[i], RIM - 0.1), [0, -1, 0], w); m.quad(at(inn[i], WATER - 0.05), at(inn[j], WATER - 0.05), at(inn[j], RIM), at(inn[i], RIM), N.map(v => -v), w); }
    const o = hi ? cap : out, y = hi ? RIM : RIM - 0.1; m.quad(at(o[i], y), at(o[j], y), at(inn[j], y), at(inn[i], y), [0, 1, 0], top);
    if (hi) m.quad(at(inn[i], WATER), at(inn[j], WATER), at(core[j], WATER), at(core[i], WATER), [0, 1, 0], [edge, edge, c(core[j]), c(core[i])], 0.22);
  }
  flat(m, core, hi ? WATER : RIM - 0.14, c, 0.26);
  if (!hi) return;
  // низькі пінні джерельця: високих струменів немає, бо непрозорі й нерухомі вони читаються як стовпи
  const Fo = tone(K.foam), Fb = tone(mix(K.foam, K.mirror, 0.35));
  for (const [x, z, h] of [[-6, 6.5, 0.7], [6.6, 6.5, 0.7], [-5.2, 13, 0.6], [9.4, 8.2, 0.6], [0.6, 8.6, 0.95], [-1.6, 7.7, 0.8], [2.8, 7.7, 0.8], [2.4, 16, 0.7], [2.4, 21, 0.7], [2.4, 26, 0.7], [2.2, 31, 0.7], [2, 35, 0.6]]) lathe(m, x, z, [[0.3, WATER - 0.02, Fb], [0.21, WATER + h * 0.28, Fo], [0.13, WATER + h * 0.72, Fo], [0.02, WATER + h, Fo]], 6, Fo, { g: 0.45 });
}

export function build(detail = 'hi') {
  const hi = detail !== 'lo', m = kit();
  terrace(m, hi); stairs(m, hi); pool(m, hi); pylons(m, hi); TIERS.forEach((t, i) => tier(m, t, hi, !i)); crown(m, hi);
  const g = new THREE.BufferGeometry(); for (const [k, a, n] of [['position', m.pos, 3], ['normal', m.nor, 3], ['color', m.col, 3], ['glow', m.glo, 1]]) g.setAttribute(k, new THREE.Float32BufferAttribute(a, n));
  g.computeBoundingBox(); g.computeBoundingSphere(); return g;
}

/** Перешкоди: тераса з альтанкою, крила парапету, чаша під водоспадом, бічні сходи, басейн частинами */
export function solids() {
  const strip = ([x0, z0], [x1, z1], hw) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw, hl: Math.hypot(x1 - x0, z1 - z0) / 2, a: Math.atan2(x1 - x0, z1 - z0) }), rect = (x0, x1, z0, z1) => ({ x: (x0 + x1) / 2, z: (z0 + z1) / 2, hw: (x1 - x0) / 2, hl: (z1 - z0) / 2, a: 0 });
  const out = [rect(-8.3, 8.3, -2.04, 2.1), rect(-1.24, 1.24, -3.2, -2)];
  for (const s of [1, -1]) { const M = p => [p[0] * s, p[1]]; out.push(strip(M(P1), M([5.4, -4.92]), 0.45), strip(M([5.6, -5.0]), M([7.9, -2.75]), 0.5), rect(...(s > 0 ? [8.3, 11.6] : [-11.6, -8.3]), -5.4, 3.35)); }
  return [...out, rect(-9.4, 12.3, 2.1, 11.1), rect(-8.6, 7.3, 11.1, 16), rect(-4, 7.9, 16, 21.5), rect(-2.7, 7.4, 21.5, 29.5), rect(-4.1, 7.6, 29.5, 34.8), rect(-2.2, 5.6, 34.8, 37.8)];
}

/*
 * Звідки що взято.
 * – План (альтанка, крила парапету, обрис басейну), напрям і координати: OpenStreetMap, ways 1347563518…1347563546 та 282176981.
 * – Будова й висоти: фото з Wikimedia Commons (File:Mirror Stream - 02.jpg, - 04.jpg, - 09.jpg, Kharkiv Symbol 02.jpg); масштаб – за людьми на
 *   знімку й шириною альтанки. Обміряних креслень не знайдено: висота 13,7 м над площею – оцінка (в OSM стоїть 12,2 м).
 * – Насправді земля за альтанкою вища за площу з боку Сумської приблизно на 0,9 м. Тут підлога рівна, тому борт басейну здається вищим, а бічні
 *   сходи мають ще й спуск назад. Огорожі клумб, прожекторів і високих струменів немає навмисно.
 */
