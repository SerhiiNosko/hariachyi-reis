// Вигадана дорога для автопілота: прямі, вигини, повороти на перехресті з розширеним полотном, кільце, кишеня. Той самий вигляд, що network зі світу, тільки не замкнена.
// road([[довжина, R], …]) – R > 0 ліворуч, R < 0 праворуч, 0 – пряма; { ring: s, pocket: { s, side }, limit(s) }
const DS = 0.5, bend = a => Math.atan2(Math.sin(a), Math.cos(a));
export const WIDE = R => (R < 27 ? [2.2, 2.0] : R < 35 ? [1.8, 1.6] : R < 50 ? [1.4, 1.3] : R < 80 ? [0.9, 0.8] : R < 130 ? [0.5, 0.4] : [0, 0]);   // docs/review/turns.md: [усередині, зовні]
export function road(parts, { limit = () => 50, corners = [], ring = null, pocket = null } = {}) {
  const X = [0], Z = [0], H = [0], K = [], IN = [], OUT = []; for (const [len, R] of parts) for (let i = 0, n = Math.round(len / DS); i < n; i++) { const k = R ? 1 / R : 0, h = H.at(-1), m = h + k * DS / 2; X.push(X.at(-1) - Math.sin(m) * DS); Z.push(Z.at(-1) - Math.cos(m) * DS); H.push(h + k * DS); K.push(k); const [a, b] = R ? WIDE(Math.abs(R)) : [0, 0]; IN.push(a * Math.sign(k)); OUT.push(b * Math.sign(k)); } K.push(0); IN.push(0); OUT.push(0);
  const N = X.length, L = (N - 1) * DS, clamp = (v, a, b) => Math.max(a, Math.min(b, v));
  const wide = (s, side) => { let w = 0; for (let d = -20; d <= 20; d += 2) { const i = clamp(Math.round((s + d) / DS), 0, N - 1), sg = Math.sign(IN[i]); if (sg) w = Math.max(w, (sg === side ? Math.abs(IN[i]) : Math.abs(OUT[i])) * (1 - Math.abs(d) / 20 * 0.95)); } return w; };
  const net = {
    L, junctions: [...corners.map(s => ({ s }))], turnouts: pocket ? [{ s: pocket.s, side: pocket.side, right: 12.2, left: 7.8, before: 32, after: 9.5 }] : [], controls: [],
    at(s, o = {}) { const f = clamp(s, 0, L - 1e-6) / DS, i = Math.floor(f), t = f - i; o.x = X[i] + (X[i + 1] - X[i]) * t; o.z = Z[i] + (Z[i + 1] - Z[i]) * t; o.heading = o.h = H[i] + (H[i + 1] - H[i]) * t; o.k = K[i]; o.left = 4.25 + wide(s, 1); o.right = 4.25 + wide(s, -1); o.limitKmh = limit(s); return o; },
    project(x, z, o = {}) { let b = 1e9, i = 0; for (let k = 0; k < N; k += 8) { const d = (X[k] - x) ** 2 + (Z[k] - z) ** 2; if (d < b) { b = d; i = k; } } for (let k = Math.max(0, i - 8), e = Math.min(N - 1, i + 8); k <= e; k++) { const d = (X[k] - x) ** 2 + (Z[k] - z) ** 2; if (d < b) { b = d; i = k; } } o.s = i * DS; o.lat = (x - X[i]) * Math.cos(H[i]) - (z - Z[i]) * Math.sin(H[i]); return o; }
  };
  if (ring !== null) { const c = net.at(ring); net.junctions.push({ s: ring, x: c.x, z: c.z, rc: 17, island: 11.9, apron: 13.6, edge: 21 }); }
  /** Маршрут середньою лінією смуги, крок 5 м – як у грі; dir −1 – назустріч. Через кільце – праворуч довкола острівця */
  const route = (from, to, dir = 1, lane = 1.9) => { const P = [], o = {}, q = net.junctions.find(j => j.rc); for (let s = from; dir > 0 ? s < to : s > to; s += dir * 5) { if (q && Math.abs(s - q.s) < 33) continue; if (q && P.length && (s - q.s) * dir > 0 && (P.q ??= 0) === 0) { P.q = 1; around(P, q, dir, Math.PI); } net.at(s, o); P.push(o.x + Math.cos(o.heading) * lane * dir, o.z - Math.sin(o.heading) * lane * dir); } return { points: P }; };
  const around = (P, q, dir, by) => { net.at(q.s, o1); const h = o1.heading + (dir > 0 ? 0 : Math.PI), fx = -Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h), RE = 25, e = Math.sqrt((17 + RE) ** 2 - (1.9 + RE) ** 2), a0 = Math.atan2(e, 1.9 + RE), xy = (r, f) => P.push(q.x + rx * r + fx * f, q.z + rz * r + fz * f);
    for (let a = 0; a < a0; a += 5 / RE) xy(1.9 + RE - RE * Math.cos(a), -e + RE * Math.sin(a)); for (let a = -a0; a < by - Math.PI + a0; a += 5 / 17) xy(17 * Math.cos(a), 17 * Math.sin(a)); for (let a = a0; a > 0; a -= 5 / RE) xy(1.9 + RE - RE * Math.cos(a), e - RE * Math.sin(a)); };
  const o1 = {}; return { net, route };
}
export const noTraffic = () => ({ cars: [], lights: [], walks: [], herd: null, time: 0, wrap: d => d });
export { bend };
