// Вісь дороги вузлами: пряма, дуга радіуса R на кожному вузлі, знову пряма. Так видно, де вигин і який він крутий; кільцю віддаємо точки сплайна. Чистий модуль.
const len = (a, b) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/**
 * Точки сплайна для `via`: { from, to, pts: [[x, z, R], …], step } – кінці from і to у список не входять (вони – точки дотику сусіднього сайта або кінець попередньої ділянки).
 * Вузол без R – злам (центр кола). Після згладжування сплайном дуга R 34 дає R ≈ 32 на осі, дуги від 150 м майже не міняються.
 * Крок точок міняється плавно: стрибок кроку дав би стрибок кривини, а з ним – зайве обмеження швидкості.
 */
export function trace({ from, to, pts, step = 14 }) {
  const P = [from, ...pts, to], D = [from.slice(0, 2)], sharp = []; let cur = from;                         // D – щільна ламана, sharp – крутий вузол: індекс точки
  const line = b => { const a = cur, n = Math.max(1, Math.round(len(a, b))); for (let i = 1; i <= n; i++) D.push([a[0] + (b[0] - a[0]) * i / n, a[1] + (b[1] - a[1]) * i / n]); cur = b; };
  for (let i = 1; i + 1 < P.length; i++) {
    const A = P[i - 1], B = P[i], C = P[i + 1], la = len(A, B), lc = len(B, C), u = [(B[0] - A[0]) / la, (B[1] - A[1]) / la], v = [(C[0] - B[0]) / lc, (C[1] - B[1]) / lc], R = B[2], sg = Math.sign(u[0] * v[1] - u[1] * v[0]), t = Math.acos(Math.max(-1, Math.min(1, u[0] * v[0] + u[1] * v[1])));
    if (!R || t < 0.01) { line(B); continue; }
    const T = R * Math.tan(t / 2), s0 = [B[0] - u[0] * T, B[1] - u[1] * T], room = (s0[0] - cur[0]) * u[0] + (s0[1] - cur[1]) * u[1];
    if (room < -0.5 || T > lc + 0.5) throw new RangeError(`Дуга R ${R} на вузлі ${B[0]}, ${B[1]} не вміщається: бракує ${Math.max(-room, T - lc).toFixed(0)} м`);
    if (room > 0.5) line(s0);
    const n = Math.max(4, Math.round(R * t)), cx = s0[0] - u[1] * sg * R, cz = s0[1] + u[0] * sg * R, X = s0[0] - cx, Z = s0[1] - cz, d0 = D.length;
    for (let k = 1; k <= n; k++) { const q = sg * t * k / n; D.push([cx + X * Math.cos(q) - Z * Math.sin(q), cz + X * Math.sin(q) + Z * Math.cos(q)]); } cur = D.at(-1); if (R < 60) sharp.push([d0, D.length - 1]);
  }
  line(to);
  // крок: 5 м на крутих дугах, далі росте на 0,12 м за метр до step
  const n = D.length, cum = new Float64Array(n), W = new Float64Array(n); for (let i = 1; i < n; i++) cum[i] = cum[i - 1] + len(D[i - 1], D[i]);
  const st = i => { let v = step; for (const [a, b] of sharp) v = Math.min(v, 5 + 0.12 * Math.max(0, cum[a] - cum[i], cum[i] - cum[b])); return v; };
  for (let i = 1; i < n; i++) W[i] = W[i - 1] + (cum[i] - cum[i - 1]) / st(i);
  const m = Math.max(2, Math.round(W[n - 1])), out = []; let j = 0;
  for (let k = 1; k < m; k++) { const w = W[n - 1] * k / m; while (W[j + 1] < w) j++; const f = (w - W[j]) / (W[j + 1] - W[j]); out.push([0, 1].map(q => Math.round((D[j][q] + (D[j + 1][q] - D[j][q]) * f) * 100) / 100)); }
  return out;
}
