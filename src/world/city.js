// Щільна забудова міста: цегляні й тиньковані будинки на 4–6 поверхів уздовж вулиць і навколо майдану. Вікна малює шейдер фасадів, тож будинок – близько 150 трикутників.
import * as THREE from 'three';
import { Facade, K, WIN } from './facade.js';
import { hash2 } from './noise.js';

const CELL = 480, TONE = ['#dcc79a', '#e8dfcb', '#cdcac2', '#dcbfa9', '#e6d6a8', '#d3d7d2', '#e3cdb4'], BRICK = ['#a27a66', '#b39678', '#93705c'], TIN = ['#7e8a86', '#8a5a48', '#6f7f77', '#94938c'], TRIM = '#ece7db', STONE = '#a8a298', IRON = '#3a3d40';

export function createCity() {
  const cells = new Map(), stats = { houses: 0, tris: 0 };
  const cell = (x, z) => { const k = Math.floor(x / CELL) + ':' + Math.floor(z / CELL); return cells.get(k) ?? cells.set(k, new Facade()).get(k); };
  /** Будинок: центр x, z, поворот h (фасад – місцева +z), w × d, floors поверхів; lo і hi – найнижча й найвища земля під ним; style: 0 – карниз і бляшаний дах, 1 – цегла, 2 – плаский дах і широкі вікна */
  function house(x, z, h, w, d, floors, lo, hi, style, seed) {
    const F = cell(x, z), c = Math.cos(h), s = Math.sin(h), R = k => hash2(seed, k, 47), sd = Math.floor(R(1) * 250), y0 = hi + 0.1, T = (u, y, q) => [x + c * u + s * q, y0 + y, z - s * u + c * q], N = (u, q) => [c * u + s * q, 0, -s * u + c * q], brick = style === 1, wide = style === 2;
    const col = (brick ? BRICK : TONE)[Math.floor(R(2) * (brick ? 3 : 7))], g1 = 4.1, fh = wide ? 3.3 : 3.55, H = g1 + (floors - 1) * fh, trim = wide ? col : TRIM, up = wide ? [2.5, 2.95, 1.9, 0.95] : [1.35, 2.9 + 0.5 * R(3), 2.05, 0.85];
    /** Стіна від (u0, q0) до (u1, q1) з рядами вікон: перший поверх – вітрини й під'їзди, вище – сітка вікон */
    const side = (u0, q0, u1, q1, front, top = H) => {
      const L = Math.hypot(u1 - u0, q1 - q0), n = N(-(q1 - q0) / L, (u1 - u0) / L), band = (a, b, z0, k, g) => F.quad([T(u0, a, q0), T(u1, a, q1), T(u1, b, q1), T(u0, b, q0)], [[0, z0, 99, 0], [L, z0, 99, 0], [L, z0 + b - a, 99, 0], [0, z0 + b - a, 99, 0]], k[1], k[0], { n, seed: sd, g });
      const grid = ([ww, pt, hh, sill], f) => { const m = Math.max(0, Math.floor((L - 1.2) / pt)); return { k: [Math.round(ww * WIN), Math.round(pt * WIN), Math.round(hh * WIN)], g: [(L - m * pt + pt - ww) / 2, m + 0.5, f, sill] }; };
      const a = grid(front ? [2.3, 3.1, 2.75, 0.6] : [1.35, 3.2, 1.8, 1.2], g1), b = grid(up, fh); band(lo - hi - 0.6, 0, -1, [[K.stone], STONE]); band(0, g1, 0, [[K.wall, ...a.k], front && !wide ? '#b9b1a2' : col], a.g); band(g1, top, fh, [[brick ? K.brickwall : K.wall, ...b.k], col], b.g);
    };
    const W = w / 2, D = d / 2, B = (u, y, q, bw, bh, bd, cl, k, o = {}) => { const p = T(u, y, q); F.box(p[0], p[1], p[2], bw, bh, bd, cl, [k], { a: h, seed: sd, ...o }); };
    side(-W, D, W, D, true); side(W, D, W, -D, false); side(W, -D, -W, -D, false); side(-W, -D, -W, D, false);
    B(0, g1 - 0.15, 0, w + 0.36, 0.32, d + 0.36, trim, K.stone, { skip: '' });
    if (wide) { // конструктивізм: гладкий парапет, сходова клітка суцільного скла
      B(0, H, 0, w + 0.1, 0.9, d + 0.1, col, K.plaster, { top: '#8b8780', topK: [K.roof] }); const u = (R(4) - 0.5) * w * 0.6; B(u, 0, D + 0.1, 4.4, H + 2.4, 1.8, col, K.plaster, { top: '#8b8780', topK: [K.roof] }); const q = D + 1.02, n = N(0, 1), gh = H - 3.4; F.quad([T(u - 1.3, 3.6, q), T(u + 1.3, 3.6, q), T(u + 1.3, 3.6 + gh, q), T(u - 1.3, 3.6 + gh, q)], [[0, 0, 2.6, gh], [2.6, 0, 2.6, gh], [2.6, gh, 2.6, gh], [0, gh, 2.6, gh]], '#34363a', [K.window, 3, Math.round(gh / 1.3), 0], { n, seed: sd, g: [9, 1, 0.1, 0] }); B(u, 0, D + 1.05, 1.9, 2.6, 0.12, '#5b4634', K.paint);
    } else {
      B(0, H, 0, w + 0.5, 0.35, d + 0.5, trim, K.stone, { skip: '' }); B(0, H + 0.35, 0, w + 1.3, 0.3, d + 1.3, trim, K.stone, { skip: '' });
      // вальмовий дах із фальцевої бляхи
      const e = 0.7, y = H + 0.65, r = 2.6 + R(5), i = D + e, tin = TIN[Math.floor(R(6) * 4)], hip = Math.min(W * 0.5, D + 1), E = [[-W - e, i], [W + e, i], [W + e, -i], [-W - e, -i]], A = [-W + hip, 0], Z = [W - hip, 0], sl = Math.hypot(i, r), f4 = L => [[0, 0, 99, 0], [L, 0, 99, 0], [L, sl, 99, 0], [0, sl, 99, 0]], P = ([u, q], yy) => T(u, yy, q);
      F.quad([P(E[0], y), P(E[1], y), P(Z, y + r), P(A, y + r)], f4(w), tin, [K.seam], { seed: sd }); F.quad([P(E[2], y), P(E[3], y), P(A, y + r), P(Z, y + r)], f4(w), tin, [K.seam], { seed: sd }); for (const [p, q, t] of [[E[1], E[2], Z], [E[3], E[0], A]]) F.quad([P(p, y), P(q, y), P(t, y + r), P(t, y + r)], f4(d), tin, [K.seam], { seed: sd });
      for (let k = 0; k < 3; k++) { const u = (k - 1) * w * 0.29 + (R(k + 10) - 0.5) * 3; B(u, y + 0.6, -D * 0.45, 0.7, r + 0.7, 1.3, '#a5705a', K.brick); if (k !== 1 && R(k + 14) > 0.35) { B(u + 2.5, y + 0.55, D * 0.62, 1.5, 1.5, 2.2, trim, K.plaster, { top: tin, topK: [K.seam] }); } }
      // ризаліт із фронтоном і під'їзд
      if (w > 44 && R(7) > 0.35) { const rw = w * 0.24, q = D + 0.9, top = H + 1.7; side(-rw / 2, q, rw / 2, q, true, H); for (const g of [-1, 1]) B(g * rw / 2, 0, D + 0.45, 0.5, H, 0.95, trim, K.stone); B(0, H - 0.01, D + 0.3, rw + 0.7, 0.5, 1.6, trim, K.stone, { skip: '' }); B(0, H + 0.49, D - 0.2, rw, top - H, 1.9, col, brick ? K.brick : K.plaster, { top: TRIM, topK: [K.stone] }); }
      for (let k = 0; k < 8; k++) { if (R(k + 20) > 0.55) continue; const m = Math.floor((w - 1.2) / up[1]), n = Math.floor(R(k + 30) * m), u = -W + (w - m * up[1]) / 2 + (n + 0.5) * up[1], f = Math.floor(R(k + 40) * (floors - 1)), y = g1 + f * fh + 0.02; if (Math.abs(u) < w * 0.15) continue; B(u, y, D + 0.5, 2.3, 0.16, 1.05, TRIM, K.stone, { skip: '' }); B(u, y + 0.16, D + 1, 2.3, 0.9, 0.05, IRON, K.paint, { skip: '' }); for (const g of [-1, 1]) B(u + g * 1.13, y + 0.16, D + 0.5, 0.05, 0.9, 1, IRON, K.paint, { skip: '' }); }
    }
    for (const u of [-w * 0.3, w * 0.3]) { B(u, 0, D + 0.06, 1.7, 2.7, 0.16, '#5b4634', K.paint); B(u, 2.85, D + 0.6, 2.6, 0.14, 1.3, TRIM, K.stone, { skip: '' }); }
    stats.houses++;
  }
  return { house, cell, stats, meshes(root, material) { const out = []; for (const F of cells.values()) { stats.tris += F.triangles; const m = new THREE.Mesh(F.geometry(), material); m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'city'; root.add(m); out.push(m); } cells.clear(); return { cull(f, far) { for (const m of out) { const s = m.geometry.boundingSphere; m.visible = Math.hypot(s.center.x - f.x, s.center.z - f.z) - s.radius < far; } } }; } };
}
