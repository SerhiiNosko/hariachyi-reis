// Вода регіону: велика річка як функція z(x) з островом і малі річки як плавні ламані з даних карти. Чистий модуль.
import { clamp, lerp, noise2, smoothstep } from './noise.js';
const REACH = 420, C = 200;

/** map.river – велика річка, map.streams – малі, map.island – острів. Функції можна брати окремо: const { shore } = roads.rivers */
export function createRivers(map) {
  const { level: WATER, deck, z: riverZ, half, banks } = map.river, IS = map.island;
  const riverHalf = x => half(x) + (IS ? 44 * Math.exp(-(((x - IS.x) / 165) ** 2)) : 0);
  /** Відстань від берега острова: > 0 – на острові */
  const onIsland = (x, z) => { if (!IS || Math.abs(x - IS.x) > IS.a * 1.5) return -1e9; const u = (x - IS.x) / IS.a, v = (z - riverZ(IS.x)) / IS.b, r = Math.hypot(u, v); return (1 - r) * IS.b * (0.75 + 0.5 * Math.abs(v) / (r + 1e-6)) + 4 * noise2(x / 24, z / 24, 44); };
  function mainShore(x, z) { const c = riverZ(x), k = (riverZ(x + 4) - riverZ(x - 4)) / 8; return Math.max(Math.abs(z - c) / Math.hypot(1, k) - riverHalf(x), onIsland(x, z)); }

  // ── малі річки: сплайн Кетмулла – Рома, крок ≈ 20 м, пошук через клітини 200 м ──
  const cells = new Map();
  const streams = (map.streams ?? []).map((d, idx) => {
    const P = d.pts, x = [], z = [], q = [], n = P.length; let L = 0;
    for (let i = 0; i + 1 < n; i++) {
      const a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], e = P[Math.min(n - 1, i + 2)], m = Math.ceil(Math.hypot(c[0] - b[0], c[1] - b[1]) / (d.pond ? 7 : 20));
      for (let k = i ? 1 : 0; k <= m; k++) { const t = k / m, f = j => 0.5 * (2 * b[j] + (c[j] - a[j]) * t + (2 * a[j] - 5 * b[j] + 4 * c[j] - e[j]) * t * t + (3 * b[j] - a[j] - 3 * c[j] + e[j]) * t ** 3), X = f(0), Z = f(1); if (x.length) L += Math.hypot(X - x.at(-1), Z - z.at(-1)); x.push(X); z.push(Z); q.push(L); }
    }
    // рівень тримається, а в останній чверті спадає до великої річки; ставок (pond) – стояча вода, береги сходяться на кінцях
    const s = { ...d, idx, x, z, rim: d.rim ?? 0, n: x.length, y: q.map(v => d.pond ? d.level : lerp(d.level, d.mouth ?? WATER, smoothstep(0.72, 0.97, v / L))), half: q.map(v => d.w * (0.9 + 0.25 * noise2(v / (d.pond ? 40 : 130), idx * 7.7, 45)) * (d.pond ? Math.sqrt(Math.max(0.01, 1 - (2 * v / L - 1) ** 2)) : 1)) };
    for (let i = 0; i + 1 < s.n; i++) for (let a = Math.floor((Math.min(x[i], x[i + 1]) - REACH) / C); a <= (Math.max(x[i], x[i + 1]) + REACH) / C; a++) for (let b = Math.floor((Math.min(z[i], z[i + 1]) - REACH) / C); b <= (Math.max(z[i], z[i + 1]) + REACH) / C; b++) { const k = a * 1000 + b; cells.has(k) ? cells.get(k).push(idx, i) : cells.set(k, [idx, i]); }
    return s;
  });
  const hit = { d: 1e9, y: 0, id: -1, half: 0, rim: 0 };
  /** Найближча мала річка: d – відстань від урізу (< 0 – у воді), y – рівень води; повертає спільний об'єкт */
  function streamAt(x, z) {
    hit.d = 1e9; hit.id = -1; const a = cells.get(Math.floor(x / C) * 1000 + Math.floor(z / C)); if (!a) return hit;
    for (let q = 0; q < a.length; q += 2) {
      const s = streams[a[q]], i = a[q + 1], dx = s.x[i + 1] - s.x[i], dz = s.z[i + 1] - s.z[i], t = clamp(((x - s.x[i]) * dx + (z - s.z[i]) * dz) / (dx * dx + dz * dz), 0, 1), half = lerp(s.half[i], s.half[i + 1], t), d = Math.hypot(s.x[i] + dx * t - x, s.z[i] + dz * t - z) - half;
      if (d < hit.d) { hit.d = d; hit.y = lerp(s.y[i], s.y[i + 1], t); hit.id = s.idx; hit.half = half; hit.rim = s.rim; }
    }
    return hit;
  }
  /** Відстань від урізу найближчої води: < 0 – у воді */
  const shore = (x, z) => Math.min(mainShore(x, z), streamAt(x, z).d);
  /** Рівень найближчої води */
  const levelAt = (x, z) => { const s = streamAt(x, z); return s.d < mainShore(x, z) ? s.y : WATER; };
  /** Врізати долини в природні пагорби */
  function carve(x, z, h) {
    const d = mainShore(x, z), is = onIsland(x, z);
    if (is > -30) h = d < 0 ? WATER - 4.2 + 4.2 * smoothstep(-26, 0, d) : WATER + 0.3 + (IS.top - 0.3) * smoothstep(0, 22, d) + 0.5 * noise2(x / 20, z / 20, 9);
    else if (d < 6) h = WATER - 4.2 + 4.6 * smoothstep(-46, 6, d);          // дно з пологим урізом
    else if (d < 520) { const south = z > riverZ(x), w = banks[south ? 1 : 0], low = WATER + 0.4 + (south ? 0.05 : 0.012) * d + 0.5 * noise2(x / 60, z / 60, 9) * smoothstep(6, 40, d); h = lerp(Math.max(low, WATER + 0.4), Math.max(h, WATER + 2.5), smoothstep(6, w, d)); }
    const s = streamAt(x, z); if (s.d > (s.rim || 300) || d < 4) return h;      // біля гирла мала річка вже розчиняється у великій; rim – ставок міняє рельєф лише на стільки метрів від берега
    if (s.d < 2) return Math.min(h, s.y - 1.7 + 1.8 * smoothstep(-9, 2, s.d));
    const low = s.y + 0.5 + 0.9 * smoothstep(2, 26, s.d) + 0.004 * s.d + 0.45 * noise2(x / 34, z / 34, 19) * smoothstep(6, 30, s.d);   // заплава з луками
    return s.rim ? lerp(low, h, smoothstep(6, s.rim, s.d)) : lerp(low, Math.max(h, s.y + 1.2), smoothstep(16, 270, s.d));
  }
  return { level: WATER, deck: WATER + deck, streams, riverZ, riverHalf, mainShore, streamAt, shore, levelAt, carve };
}
