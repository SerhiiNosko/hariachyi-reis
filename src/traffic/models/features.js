// Прийоми, спільні для всіх кузовів: вирізи з товщиною, шибки з чорною облямівкою, решітки, світлові смуги, пошук точки на поверхні.
import { cut, poly, smax, lerp } from './shell.js';
import { style as S, recess } from './parts.js';
import { GLASS } from './soup.js';

/** s – Soup, K – Skin, ray – caster, f – криві кузова (для pane потрібна xr), L – довжина оболонки, z0 – зсув оболонки вздовж машини */
export function features({ s, K, ray, f, L, near, glassFine = near ? 0.11 : 0.3 }) {
  const V = K.V, fine = near ? 0.095 : 0.15, take = (fn, o) => recess(s, K, fn, o), rest = m => T => s.mesh('rest', V, T, m);
  /** z поверхні спереду (o – виступ назовні) і ззаду */
  const on = (x, y, o) => { const p = ray.z(Math.abs(x), y); return p ? p.p[2] + o : 0.2; }, back = (x, y, o) => { const p = ray['-z'](Math.abs(x), y); return p ? p.p[2] - o : L - 0.1; }, side = (z, y) => ray.x(z, y) ?? { p: [0.85, y, z], n: [1, 0, 0] };
  /** Лобове чи заднє скло між станціями t0…t1 */
  const pane = (t0, t1, edge, tint, rad) => { const k = 1.12, P = v => smax(smax((t0 - v[7]) * k, (v[7] - t1) * k, rad), v[0] - f.xr(v[7]) + edge, rad), q = K.take(v => (v[6] < 11.5 || v[7] < t0 - 0.2 || v[7] > t1 + 0.2 ? 1 : P(v)), null, { fine: near ? 0.12 : 0.2 }), w = cut(V, q.in, v => P(v) + 0.028); K.put(w.out, rest(S('gloss'))); K.put(w.in, T => s.mesh('glass', V, T, tint)); };
  /** Скло за контуром fn < 0 з чорною рамкою завширшки rim; split – [[положення, півширина]…] стійки, coord – координата стійки */
  const window = (fn, tint, { rim = 0.014, split = [], frame = S('gloss'), rubber = near, wallDir = null, ...o } = {}) => {
    const r = K.take(fn, null, { round: near ? 2 : 1, chord: near ? 0.035 : 0.08, fine: glassFine, snap: 0.1, ...o }); if (rubber && wallDir) s.wall('rest', V, r.edge, v => [v[0] + wallDir[0], v[1] + wallDir[1], v[2] + wallDir[2]], S('rubber'));
    let g = r.in; if (rim) { const q = cut(V, g, v => fn(v) + rim); K.put(q.out, rest(frame)); g = q.in; } for (const [m, w] of split) { const A = cut(V, g, v => m(v) + w), B = cut(V, A.out, v => m(v) - w); K.put(B.in, rest(frame)); g = [...A.in, ...B.out]; } K.put(g, T => s.mesh('glass', V, T, tint));
  };
  /** Решітка: ніша за контуром P і n горизонтальних планок */
  const bars = (P, depth, n, w, mat, { floor = S('well'), zMax = 0.5 } = {}) => {
    const G = poly(P, 0.02), [, x1, y0, y1] = G.box; take(v => (v[2] > zMax ? 1 : G(v[0], v[1])), { fine, depth, wall: S('gloss'), floor });
    for (let i = 0; i < n; i++) {
      const y = lerp(y0, y1, (i + 0.5) / n); let xe = x1; while (xe > 0.1 && G(xe, y) > -0.004) xe -= 0.01; const m = near ? 5 : 2;
      for (let k = 0; k < m; k++) { const a = xe * k / m, b = xe * (k + 1) / m, za = on(a, y, 0.012), zb = on(b, y, 0.012), p = (x, z, u, v) => [x, y + u * w, z + v]; s.quad('rest', [p(b, zb, -0.5, 0), p(a, za, -0.5, 0), p(a, za, 0.5, 0), p(b, zb, 0.5, 0)], mat); if (near) { s.quad('rest', [p(b, zb, 0.5, 0), p(a, za, 0.5, 0), p(a, za, 0.5, depth - 0.02), p(b, zb, 0.5, depth - 0.02)], mat); s.quad('rest', [p(a, za, -0.5, 0), p(b, zb, -0.5, 0), p(b, zb, -0.5, depth - 0.02), p(a, za, -0.5, depth - 0.02)], mat); } }
    }
  };
  /** Світлова смуга по поверхні: ya…yb, від a до b по x; dir −1 – спереду, 1 – ззаду; o – глибина під ковпаком */
  const strip = (ya, yb, a, b, st, o, dir = 1, n = near ? 6 : 3) => { const at = dir > 0 ? (x, y) => back(x, y, o) : (x, y) => on(x, y, o); for (let i = 0; i < n; i++) { const p = lerp(a, b, i / n), q = lerp(a, b, (i + 1) / n), ym = (ya + yb) / 2, zp = at(p, ym), zq = at(q, ym), Q = [[p, ya, zp], [q, ya, zq], [q, yb, zq], [p, yb, zp]]; s.quad('rest', dir > 0 ? Q : [Q[1], Q[0], Q[3], Q[2]], st); } };
  /** Далекий рівень: лампа вирізана в самій поверхні й поділена кривою m на дві частини – нічого не мерехтить і не тоне в кузові */
  const lamps = (fn, m, a, b) => { const o = { snap: 0.25 }, w = cut(V, K.take(fn, null, o).in, m, o); K.put(w.in, rest(a)); K.put(w.out, rest(b)); };
  /** Далекий рівень: темна стінка всередині кузова за всіма арками одразу; top – [[z, верх]…] */
  const dark = (x, y0, top) => { for (let i = 0; i < top.length - 1; i++) { const [a, h] = top[i], [b, g] = top[i + 1]; s.quad('rest', [[x, y0, b], [x, y0, a], [x, h, a], [x, g, b]], S('well'), { n: [1, 0, 0] }); } };
  return { lamps, dark, V, fine, take, rest, on, back, side, pane, window, bars, strip };
}
export { S, GLASS };
