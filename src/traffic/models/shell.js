// Гладкий кузов: перерізи плавно змінюються вздовж машини, а шибки, арки, фари й зазори вирізаються з готової поверхні кривими.
// Тому нормалі всюди спільні, а краї чіткі. Чиста математика без DOM – працює і в тестах.
// Поверхня – права половина; ліва виходить дзеркально. Осі: вперед −Z, праворуч +X. Тут z рахується від носа (0) до корми (L).

export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v), lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
const HP = Math.PI / 2;

/** Плавна крива через точки [аргумент, значення, злам?] без викидів між ними */
export function curve(pts) {
  const n = pts.length, d = [], L = new Array(n), R = new Array(n); for (let i = 0; i < n - 1; i++) d.push((pts[i + 1][1] - pts[i][1]) / (pts[i + 1][0] - pts[i][0]));
  for (let i = 0; i < n; i++) {
    const a = d[i - 1], b = d[i]; if (i === 0) L[i] = R[i] = b; else if (i === n - 1) L[i] = R[i] = a; else if (pts[i][2]) { L[i] = a; R[i] = b; } else if (a * b <= 0) L[i] = R[i] = 0;
    else { const h0 = pts[i][0] - pts[i - 1][0], h1 = pts[i + 1][0] - pts[i][0], w1 = 2 * h1 + h0, w2 = h1 + 2 * h0; L[i] = R[i] = (w1 + w2) / (w1 / a + w2 / b); }
  }
  return x => {
    if (x <= pts[0][0]) return pts[0][1] + (x - pts[0][0]) * R[0]; if (x >= pts[n - 1][0]) return pts[n - 1][1] + (x - pts[n - 1][0]) * L[n - 1];
    let i = 0; while (x > pts[i + 1][0]) i++; const h = pts[i + 1][0] - pts[i][0], t = (x - pts[i][0]) / h, t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * pts[i][1] + (t3 - 2 * t2 + t) * h * R[i] + (3 * t2 - 2 * t3) * pts[i + 1][1] + (t3 - t2) * h * L[i + 1];
  };
}

/**
 * Оболонка. S = { L, keys(t) → [[x, y]…] від середини днища до середини даху, sharp: номери зламів, bow(t) – вигин перерізу в плані, rake(t, y) – нахил перерізу (похилий передок автобуса),
 * t0, t1 – де кінчаються носова й кормова частини, front/rear: { y, x – осердя, plan(x), lean(y), n }, flare(z, y, q) – зсув назовні }.
 */
export function createShell(S) {
  const sharp = new Set(S.sharp ?? []), wr = S.wr ?? 0.9, cache = new Map();
  function section(t) {
    let c = cache.get(t); if (c) return c; const K = S.keys(t), n = K.length, h = [], T = [];
    for (let i = 0; i < n - 1; i++) h.push(Math.max(1e-5, Math.hypot(K[i + 1][0] - K[i][0], K[i + 1][1] - K[i][1])));
    for (let i = 0; i < n; i++) {
      const a = i ? K[i - 1] : [-K[1][0], K[1][1]], b = K[i], e = i < n - 1 ? K[i + 1] : [-K[n - 2][0], K[n - 2][1]], h0 = i ? h[i - 1] : h[0], h1 = i < n - 1 ? h[i] : h[n - 2];
      const p = [(b[0] - a[0]) / h0, (b[1] - a[1]) / h0], q = [(e[0] - b[0]) / h1, (e[1] - b[1]) / h1];
      if (sharp.has(i)) T.push([p, q]); else { const m = [(p[0] * h1 + q[0] * h0) / (h0 + h1), (p[1] * h1 + q[1] * h0) / (h0 + h1)]; T.push([m, m]); }
    }
    cache.set(t, c = { K, h, T, n }); return c;
  }
  function onSection(s, q, out) {
    const j = clamp(Math.floor(q), 0, s.n - 2), u = q - j, h = s.h[j], a = s.K[j], b = s.K[j + 1], m = s.T[j][1], k = s.T[j + 1][0], u2 = u * u, u3 = u2 * u;
    const A = 2 * u3 - 3 * u2 + 1, B = (u3 - 2 * u2 + u) * h, C = 3 * u2 - 2 * u3, D = (u3 - u2) * h;
    out[0] = A * a[0] + B * m[0] + C * b[0] + D * k[0]; out[1] = A * a[1] + B * m[1] + C * b[1] + D * k[1]; return out;
  }
  const E = [0, 0], zAt = (t, x, y) => t + S.bow(t) * (x / wr) ** 2 + (S.rake ? S.rake(t, y) : 0);
  /** Точка поверхні. st: { t } або { cap: 0 – ніс | 1 – корма, a – кут 0…π/2 } */
  function point(st, q, out) {
    if (st.cap === undefined) { onSection(section(st.t), q, E); out[0] = E[0]; out[1] = E[1]; out[2] = zAt(st.t, E[0], E[1]); }
    else {
      const C = st.cap ? S.rear : S.front, t = st.cap ? S.t1 : S.t0; onSection(section(t), q, E); const ze = st.cap ? S.L - zAt(t, E[0], E[1]) : zAt(t, E[0], E[1]), e = 2 / C.n, k = Math.sin(st.a) ** e, r = 1 - Math.max(0, Math.cos(st.a)) ** e;
      const cx = C.x * Math.min(1, E[0] / (wr * 0.9)), x = cx + (E[0] - cx) * k, y = C.y + (E[1] - C.y) * k, f = C.plan(x) + C.lean(y), z = f + (ze - C.plan(E[0]) - C.lean(E[1])) * r;
      out[0] = x; out[1] = y; out[2] = st.cap ? S.L - z : z;
    }
    if (S.flare) out[0] += S.flare(out[2], out[1], q, out[0]); return out;
  }
  const a = [0, 0, 0], b = [0, 0, 0], c = [0, 0, 0], d = [0, 0, 0], QN = (S.nq ?? 0) || section(S.t0).n - 1;
  function normalAt(s0, s1, q0, q1, st, q, out) {
    point(st, q0, a); point(st, q1, b); point(s0, q, c); point(s1, q, d);
    const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = d[0] - c[0], vy = d[1] - c[1], vz = d[2] - c[2]; out[0] = uy * vz - uz * vy; out[1] = uz * vx - ux * vz; out[2] = ux * vy - uy * vx;
    const l = Math.hypot(...out); if (l < 1e-12) { out[0] = 0; out[1] = 0; out[2] = st.cap ? 1 : -1; } else { out[0] /= l; out[1] /= l; out[2] /= l; } return out;
  }
  /** side – з якого боку злому брати нахил: −1, 0, 1 */
  function normal(st, q, side = 0) {
    const e = 0.03, q0 = clamp(side > 0 ? q : q - e, 0, QN), q1 = clamp(side < 0 ? q : q + e, 0, QN), n = [0, 0, 0], D = st.dir ?? 0;
    if (st.cap !== undefined) { const m = clamp(st.a, 0.06, HP), lo = m - 0.02, hi = Math.min(HP, m + 0.02), s0 = { cap: st.cap, a: st.cap ? hi : lo }, s1 = { cap: st.cap, a: st.cap ? lo : hi }; normalAt(s0, s1, q0, q1, { cap: st.cap, a: m }, q, n); }
    else {
      const h = 0.006, t = st.t; normalAt({ t: D > 0 ? t : Math.max(S.t0, t - h) }, { t: D < 0 ? t : Math.min(S.t1, t + h) }, q0, q1, st, q, n);
      const end = t === S.t0 ? 0 : t === S.t1 ? 1 : -1; if (end >= 0) { const m = [0, 0, 0], s = { cap: end, a: HP - 0.03 }, o = { cap: end, a: HP }; normalAt(end ? o : s, end ? s : o, q0, q1, o, q, m); for (let i = 0; i < 3; i++) n[i] += m[i]; const l = Math.hypot(...n) || 1; for (let i = 0; i < 3; i++) n[i] /= l; }
    }
    if (q <= 0 || q >= QN) { n[0] = 0; const l = Math.hypot(...n) || 1; n[1] /= l; n[2] /= l; } return n;
  }
  /**
   * Сітка: stations – список станцій, rows – номери рядів q. Вершина: [x, y, z, nx, ny, nz, q, t, закріплена].
   * На зламах ряд подвоюється, щоб ребро лишалося чітким. На полюсі ковпака вершини різних рядів збігаються, тож теж закріплені: інакше розріз зсунув би одну з пари й лишив діру. weld – з'єднати їх (грубий рівень: пари спрощуються по-різному).
   */
  function grid(stations, rows, weld = false) {
    const V = [], T = [], RR = []; for (const q of rows) { const s = Number.isInteger(q) && sharp.has(q) && q > 0 && q < QN; if (s) RR.push([q, -1], [q, 1]); else RR.push([q, 0]); }
    const m = RR.length, p = [0, 0, 0];
    for (const st of stations) for (const [q, side] of RR) { point(st, q, p); const n = normal(st, q, side), t = st.cap === undefined ? st.t : st.cap ? S.t1 + (HP - st.a) * 0.15 : S.t0 - (HP - st.a) * 0.15; V.push([p[0], p[1], p[2], n[0], n[1], n[2], q, t, side || st.dir || st.cap !== undefined && st.a < 1e-6 || q <= 0 || q >= QN ? 1 : 0]); }
    const D = (i, j) => { const A = V[i], B = V[j]; return (A[0] - B[0]) ** 2 + (A[1] - B[1]) ** 2 + (A[2] - B[2]) ** 2; };
    for (let i = 0; i < stations.length - 1; i++) { if (stations[i].dir === -1) continue; for (let j = 0; j < m - 1; j++) { if (RR[j][0] === RR[j + 1][0]) continue; const A = i * m + j, B = A + 1, C = A + m, F = C + 1;
      const f = D(A, F) <= D(B, C) ? [[A, B, F], [A, F, C]] : [[A, B, C], [B, F, C]]; for (const t of f) if (D(t[0], t[1]) > 1e-9 && D(t[1], t[2]) > 1e-9 && D(t[0], t[2]) > 1e-9) T.push(t); } }
    if (weld) { const map = V.map((_, i) => i); stations.forEach((st, i) => { if (st.cap === undefined || st.a > 1e-6) return; for (let j = 1; j < m; j++) for (let k = 0; k < j; k++) if (D(i * m + j, i * m + k) < 1e-9) { map[i * m + j] = map[i * m + k]; break; } }); for (const t of T) for (let k = 0; k < 3; k++) t[k] = map[t[k]]; }
    return { V, T };
  }
  return { S, section, onSection, point, normal, grid, QN };
}

/** Станції: ніс (nf кроків), тіло (перелік t, злам – [t]), корма (nr кроків) */
export function stations(S, nf, ts, nr) {
  const out = []; for (let i = 0; i < nf; i++) out.push({ cap: 0, a: HP * i / nf }); for (const t of ts) if (Array.isArray(t)) out.push({ t: t[0], dir: -1 }, { t: t[0], dir: 1 }); else out.push({ t });
  for (let i = nr - 1; i >= 0; i--) out.push({ cap: 1, a: HP * i / nr }); return out;
}
/** Рівномірно розбити відрізки між вузлами: marks – вузли, step – крок. Вузол-масив – злам */
export function spread(marks, step) { const o = [], v = m => (Array.isArray(m) ? m[0] : m); marks.forEach((m, i) => { o.push(m); if (i < marks.length - 1) { const a = v(m), b = v(marks[i + 1]), n = Math.max(1, Math.round((b - a) / step)); for (let k = 1; k < n; k++) o.push(a + (b - a) * k / n); } }); return o; }
export const rowsOf = counts => { const o = [0]; counts.forEach((n, j) => { for (let i = 1; i <= n; i++) o.push(i === n ? j + 1 : j + i / n); }); return o; };

// ── вирізання ──
const mixV = (a, b, u) => { const o = new Array(9); for (let i = 0; i < 8; i++) o[i] = a[i] + (b[i] - a[i]) * u; const l = Math.hypot(o[3], o[4], o[5]) || 1; o[3] /= l; o[4] /= l; o[5] /= l; o[8] = a[8] && b[8] ? 1 : 0; return o; };
/** Поділити навпіл позначені ребра: mark(i, j) → так/ні. Рішення залежить лише від ребра, тож сусіди сходяться без щілин */
export function splitEdges(V, T, mark) {
  const mids = new Map(), mid = (i, j) => { const key = i < j ? i * 1e6 + j : j * 1e6 + i; let v = mids.get(key); if (v === undefined) { if (mark(i, j)) { v = V.length; V.push(mixV(V[i], V[j], 0.5)); } else v = -1; mids.set(key, v); } return v; }, out = [];
  for (const t of T) {
    const [a, b, c, l] = t, x = mid(a, b), y = mid(b, c), z = mid(c, a), n = (x >= 0) + (y >= 0) + (z >= 0); if (!n) { out.push(t); continue; } if (n === 3) { out.push([a, x, z, l], [x, b, y, l], [z, y, c, l], [x, y, z, l]); continue; }
    if (n === 1) { if (x >= 0) out.push([a, x, c, l], [x, b, c, l]); else if (y >= 0) out.push([b, y, a, l], [y, c, a, l]); else out.push([c, z, b, l], [z, a, b, l]); continue; }
    if (x < 0) out.push([y, c, z, l], [a, b, y, l], [a, y, z, l]); else if (y < 0) out.push([z, a, x, l], [b, c, z, l], [b, z, x, l]); else out.push([x, b, y, l], [c, a, x, l], [c, x, y, l]);
  } return out;
}
const dist = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]);
/** Згустити сітку біля кривої f = 0: ребра, довші за size, діляться, доки крива проходить поруч */
export function refine(V, T, f, size, passes = 2) { const val = new Map(), at = i => { let v = val.get(i); if (v === undefined) val.set(i, v = f(V[i])); return v; }; for (let p = 0; p < passes; p++) { const n = T.length; T = splitEdges(V, T, (i, j) => { const d = dist(V[i], V[j]); return d > size && (at(i) * at(j) < 0 || Math.min(Math.abs(at(i)), Math.abs(at(j))) < d * 0.3) && Math.max(Math.abs(at(i)), Math.abs(at(j))) < 0.9; }); if (T.length === n) break; } return T; }
/**
 * Розрізати трикутники T (спільні вершини V) кривою f(вершина) = 0. Повертає { in: f < 0, out: f > 0, edge: [[i, j]…] – край отвору }.
 * Вершини, що майже на кривій, пересуваються на неї: край рівний, а скалок немає. round – скільки разів уточнити дугу між точками краю (хорди довші за chord); fine – спершу згустити сітку біля кривої до такого кроку.
 */
export function cut(V, T, f, { snap = 0.16, round = 0, chord = 0.03, fine = 0 } = {}) {
  if (fine) T = refine(V, T, f, fine);
  const val = new Map(), at = i => { let v = val.get(i); if (v === undefined) { v = f(V[i]); if (Math.abs(v) < 2e-4) v = 0;   /* точки, уже покладені на цю криву, не ріжемо вдруге */ val.set(i, v); } return v; };
  const root = (i, j) => { let a = 0, b = 1, fa = at(i), fb = at(j), u = fa / (fa - fb); for (let k = 0; k < 4; k++) { const m = f(mixV(V[i], V[j], u)); if (Math.abs(m) < 1e-5) break; if (m * fa > 0) { a = u; fa = m; } else { b = u; fb = m; } u = a + (b - a) * clamp(fa / (fa - fb), 0.08, 0.92); } return u; };
  if (snap) for (const t of T) for (let k = 0; k < 3; k++) { const i = t[k], j = t[(k + 1) % 3]; if (at(i) * at(j) >= 0) continue; const u = root(i, j), s = u < snap ? i : u > 1 - snap ? j : -1; if (s >= 0 && !V[s][8]) { const m = mixV(V[i], V[j], u); for (let q = 0; q < 8; q++) V[s][q] = m[q]; val.set(s, 0); } }
  const mids = new Map(), mid = (i, j) => { const key = i < j ? i * 1e6 + j : j * 1e6 + i; let v = mids.get(key); if (v === undefined) { v = V.length; V.push(mixV(V[i], V[j], root(i, j))); val.set(v, 0); mids.set(key, v); } return v; };
  const I = [], O = [], edge = [];
  for (const t of T) {
    const l = t[3], s = [at(t[0]), at(t[1]), at(t[2])], neg = s.filter(v => v < 0).length, pos = s.filter(v => v > 0).length;
    if (!pos || !neg) { (neg ? I : O).push(t); if (neg) for (let k = 0; k < 3; k++) if (s[k] === 0 && s[(k + 1) % 3] === 0) edge.push([t[k], t[(k + 1) % 3]]); continue; }
    if (neg + pos === 2) { const k = s.indexOf(0), a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3], m = mid(b, c), bn = s[(k + 1) % 3] < 0; (bn ? I : O).push([a, b, m, l]); (bn ? O : I).push([a, m, c, l]); edge.push(bn ? [m, a] : [a, m]); continue; }
    const sg = neg === 1 ? -1 : 1, k = s.findIndex(v => v * sg > 0), a = t[k], b = t[(k + 1) % 3], c = t[(k + 2) % 3], p = mid(a, b), q = mid(a, c), one = neg === 1 ? I : O, two = neg === 1 ? O : I;
    one.push([a, p, q, l]); two.push([p, b, c, l], [p, c, q, l]); edge.push(neg === 1 ? [p, q] : [q, p]);
  }
  for (let pass = 0; pass < round; pass++) {   // середина хорди переходить на криву; обидва сусідні трикутники діляться там само
    const own = new Map(), key = (i, j) => (i < j ? i * 1e6 + j : j * 1e6 + i); for (const L of [I, O]) L.forEach((t, n) => { for (let k = 0; k < 3; k++) { const q = key(t[k], t[(k + 1) % 3]); (own.get(q) ?? own.set(q, []).get(q)).push([L, n, t[(k + 2) % 3]]); } });
    const busy = new Set(), more = []; for (let e = 0; e < edge.length; e++) {
      const [i, j] = edge[e], A = V[i], B = V[j]; if (Math.hypot(A[0] - B[0], A[1] - B[1], A[2] - B[2]) < chord) continue; const m = mixV(A, B, 0.5), fm = f(m), side = (own.get(key(i, j)) ?? []).filter(([L, n]) => !busy.has(L[n])); if (side.length !== (own.get(key(i, j)) ?? []).length || !side.length || Math.abs(fm) < 4e-4) continue;
      const to = side.find(([L]) => (L === I) === (fm > 0)); let M = m; if (to) { const C = V[to[2]]; let a = 0, b = 0.5; if (f(mixV(m, C, b)) * fm < 0) { for (let k = 0; k < 9; k++) { const u = (a + b) / 2; f(mixV(m, C, u)) * fm > 0 ? (a = u) : (b = u); } M = mixV(m, C, (a + b) / 2); } else continue; } else continue;
      const v = V.length; V.push(M); for (const [L, n, c] of side) { const t = L[n], k = t.indexOf(c), a = t[(k + 1) % 3], b = t[(k + 2) % 3]; L[n] = [c, a, v, t[3]]; busy.add(L[n]); const x = [c, v, b, t[3]]; busy.add(x); L.push(x); } edge[e] = [i, v]; more.push([v, j]);
    } if (!more.length) break; edge.push(...more);
  }
  return { in: I, out: O, edge };
}

/**
 * Прибрати зайві вершини там, де поверхня й без них така сама: відхилення < tol (м), нормаль відхиляється менш ніж на ang (рад).
 * Трикутник – [a, b, c, мітка]; межа між мітками лишається межею: вершина на ній ковзає лише вздовж неї, тож латки сходяться без щілин.
 * val(вершина) → числа (затінення, пил), які теж мають лишитися майже такими самими (vTol).
 * gap(вершина) – відстань до найближчого зазору. Вона міняється вздовж ребра лінійно, тож ребро, на середині якого справжня відстань помітно більша, намалювало б хибну чорну пляму: таких не робимо (див. falseEdge).
 */
const midV = (a, b) => [0, 1, 2, 3, 4, 5, 6, 7].map(k => (a[k] + b[k]) / 2);
/** Чи бреше лінійна зміна відстані до зазору вздовж ребра i–j */
const falseEdge = (V, gap, i, j) => { const a = gap(i), b = gap(j); if (Math.min(a, b) > 0.004 || Math.abs(a - b) > 0.45 * dist(V[i], V[j])) return false; return gap(-1, midV(V[i], V[j])) > (a + b) * 0.75 + 0.003; };
export function simplify(V, T, tol, ang, { gap = null, passes = 5, val = null, vTol = 0.06 } = {}) {
  const tri = T.map(t => t.slice()), live = new Uint8Array(tri.length).fill(1), at = new Map(), cosA = Math.cos(ang), edges = new Map(), k2 = (i, j) => (i < j ? i * 1e6 + j : j * 1e6 + i);
  tri.forEach((t, n) => { for (let k = 0; k < 3; k++) { const i = t[k], q = k2(i, t[(k + 1) % 3]); let s = at.get(i); if (!s) at.set(i, s = new Set()); s.add(n); const e = edges.get(q); e ? e.push(t[3]) : edges.set(q, [t[3]]); } });
  const rim = new Map(), link = (i, j) => { let s = rim.get(i); if (!s) rim.set(i, s = new Set()); s.add(j); }; for (const [q, e] of edges) if (e.length !== 2 || e[0] !== e[1]) { const i = Math.floor(q / 1e6), j = q % 1e6; link(i, j); link(j, i); }
  const m = [0, 0, 0], o = [0, 0, 0], s = [0, 0, 0], nor = (a, b, c, r) => { const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2]; r[0] = uy * vz - uz * vy; r[1] = uz * vx - ux * vz; r[2] = ux * vy - uy * vx; return Math.sqrt(r[0] * r[0] + r[1] * r[1] + r[2] * r[2]); };
  for (let pass = 0; pass < passes; pass++) {
    let done = 0; for (const [i, set] of at) {
      if (!set.size) continue; const P = V[i], R = rim.get(i), ring = new Set(); if (R && R.size !== 2) continue; for (const n of set) for (let k = 0; k < 3; k++) if (tri[n][k] !== i) ring.add(tri[n][k]); let best = -1, be = 1e9;
      for (const j of R ?? ring) {
        if (!ring.has(j)) continue; let ok = true, mn = -9, h = 0, d = 0, dv = 0; const J = V[j]; if (gap) for (const k of ring) if (k !== j && falseEdge(V, gap, j, k)) { ok = false; break; } if (!ok) continue;
        if (R) { const [a, b] = R, K = V[a === j ? b : a], ex = J[0] - K[0], ey = J[1] - K[1], ez = J[2] - K[2], l2 = ex * ex + ey * ey + ez * ez, u = ((P[0] - K[0]) * ex + (P[1] - K[1]) * ey + (P[2] - K[2]) * ez) / (l2 || 1); if (u < 0 || u > 1 || Math.hypot(P[0] - K[0] - ex * u, P[1] - K[1] - ey * u, P[2] - K[2] - ez * u) > tol * 0.7) continue; }
        for (const n of set) {
          const t = tri[n]; if (t[0] === j || t[1] === j || t[2] === j) continue; const a = t[0] === i ? J : V[t[0]], b = t[1] === i ? J : V[t[1]], c = t[2] === i ? J : V[t[2]], l = nor(a, b, c, m), lo = nor(V[t[0]], V[t[1]], V[t[2]], o); if (l < 3e-6 || m[0] * o[0] + m[1] * o[1] + m[2] * o[2] < 0.86 * l * lo) { ok = false; break; }
          nor(P, b, c, s); const w0 = (s[0] * m[0] + s[1] * m[1] + s[2] * m[2]) / (l * l); nor(P, c, a, s); const w1 = (s[0] * m[0] + s[1] * m[1] + s[2] * m[2]) / (l * l), w2 = 1 - w0 - w1, w = Math.min(w0, w1, w2);
          if (w > mn) { mn = w; if (val) { const q = val(i), A = val(t[0] === i ? j : t[0]), B = val(t[1] === i ? j : t[1]), C = val(t[2] === i ? j : t[2]); dv = 0; for (let k = 0; k < q.length; k++) dv = Math.max(dv, Math.abs(A[k] * w0 + B[k] * w1 + C[k] * w2 - q[k])); } h = Math.abs((P[0] - a[0]) * m[0] + (P[1] - a[1]) * m[1] + (P[2] - a[2]) * m[2]) / l; const x = a[3] * w0 + b[3] * w1 + c[3] * w2, y = a[4] * w0 + b[4] * w1 + c[4] * w2, z = a[5] * w0 + b[5] * w1 + c[5] * w2; d = (x * P[3] + y * P[4] + z * P[5]) / (Math.hypot(x, y, z) || 1); }
        }
        if (!ok || mn < (R ? -0.3 : -0.02) || h > tol || d < cosA || dv > vTol) continue; const e = h / tol + (1 - d) / (1 - cosA) + (R ? 0 : Math.hypot(P[0] - J[0], P[1] - J[1], P[2] - J[2])); if (e < be) { be = e; best = j; }
      }
      if (best < 0) continue; for (const n of [...set]) { const t = tri[n]; if (t[0] === best || t[1] === best || t[2] === best) { live[n] = 0; for (let k = 0; k < 3; k++) at.get(t[k]).delete(n); } else { t[t[0] === i ? 0 : t[1] === i ? 1 : 2] = best; at.get(best).add(n); } } set.clear();
      if (R) { const [a, b] = R, k = a === best ? b : a; rim.get(k)?.delete(i); rim.get(best)?.delete(i); if (k !== best) { link(k, best); link(best, k); } } done++;
    } if (!done) break;
  } return tri.filter((_, n) => live[n]);
}

/** Шкіра кузова: що ще не вирізано (T) і вже призначені латки. finish – спростити все разом і віддати латки їхнім функціям */
export class Skin {
  constructor(V, T) { this.V = V; this.T = T.map(t => [t[0], t[1], t[2], 'b']); this.done = []; this.out = new Map(); this.gaps = []; this.holes = []; }
  /** Призначити трикутники латці; emit(T, E) – що з них збудувати; E – напрямлені ребра краю латки (без площини симетрії) */
  put(T, emit) { const k = 'p' + this.out.size; this.out.set(k, emit); for (const t of T) this.done.push([t[0], t[1], t[2], k]); }
  /** Вирізати область f < 0 */
  take(f, emit, o) { const c = cut(this.V, this.T, f, o); this.T = c.out; if (emit) this.put(c.in, emit); return c; }
  /** Смуга |m| < w, нижче top: три прямі розрізи, тож краї рівні на будь-якій сітці */
  band(m, w, top, emit) { const V = this.V, o = { snap: 0.02 }, A = cut(V, this.T, v => m(v) + w, o), B = cut(V, A.out, v => m(v) - w, o), C = cut(V, B.in, v => v[1] - top, o); this.T = [...A.in, ...B.out, ...C.out]; this.put(C.in, emit); }
  /** Зазор уздовж f = 0: панелі по обидва боки лишаються лаком, але з різними мітками */
  seam(f, o) { const c = cut(this.V, this.T, f, o); for (const t of c.in) t[3] += this.gaps.length; this.T = [...c.in, ...c.out]; this.gaps.push(f); }
  gap(v) { let d = 0.3; for (const f of this.gaps) d = Math.min(d, Math.abs(f(v))); return d; }
  /** Край наскрізного отвору: після спрощення emit(E) отримає ребра, для яких test(вершина) істинний на обох кінцях */
  hole(test, emit) { this.holes.push([test, emit]); }
  finish(tol, ang, paint, shade = null, vTol = 0.06) {
    const V = this.V, memo = new Map(), any = this.gaps.length > 0, gap = (i, v) => { if (v) return this.gap(v); let d = memo.get(i); if (d === undefined) memo.set(i, d = this.gap(V[i])); return d; };
    const mend = (T, n) => { for (let k = 0; any && k < n; k++) { const m = T.length; T = splitEdges(V, T, (i, j) => falseEdge(V, gap, i, j)); if (T.length === m) break; } return T; };
    const tone = new Map(), all = [...mend(this.T, 2), ...this.done], by = new Map(); let T = mend(tol ? simplify(V, all, tol, ang, { gap: any ? gap : null, vTol, val: shade && (i => { let q = tone.get(i); if (!q) { const o = shade(V[i]); tone.set(i, q = [o.k, o.dust]); } return q; }) }) : all, 3);
    // трикутник, у якого всі три вершини на зазорах, був би суцільно чорним: додаємо йому середину
    if (any) T = T.flatMap(t => { if (gap(t[0]) > 0.002 || gap(t[1]) > 0.002 || gap(t[2]) > 0.002) return [t]; const m = V.length; V.push(mixV(mixV(V[t[0]], V[t[1]], 0.5), V[t[2]], 1 / 3)); return [[t[0], t[1], m, t[3]], [t[1], t[2], m, t[3]], [t[2], t[0], m, t[3]]]; });
    for (const t of T) { const k = t[3][0] === 'b' ? 'b' : t[3]; (by.get(k) ?? by.set(k, []).get(k)).push(t); }
    const rim = L => { const m = new Map(); for (const t of L) for (let k = 0; k < 3; k++) { const i = t[k], j = t[(k + 1) % 3], q = i < j ? i * 1e6 + j : j * 1e6 + i; m.set(q, m.has(q) ? null : [i, j]); } return [...m.values()].filter(e => e && !(V[e[0]][0] < 1e-5 && V[e[1]][0] < 1e-5)); };
    paint(by.get('b') ?? []); for (const [k, f] of this.out) if (by.has(k)) f(by.get(k), rim(by.get(k)));
    if (this.holes.length) { const E = rim(T); for (const [test, emit] of this.holes) emit(E.filter(e => test(V[e[0]]) && test(V[e[1]])).map(e => [e[1], e[0]])); }
  }
}

// ── плоскі криві для вирізів ──
/** Багатокутник із заокругленими кутами: pts – [u, v, радіус?]; повертає відстань зі знаком (усередині < 0) і саму ламану .line */
export function poly(pts, r = 0, arc = 5) {
  const n = pts.length, L = [];
  for (let i = 0; i < n; i++) {
    const p = pts[i], a = pts[(i + n - 1) % n], b = pts[(i + 1) % n], R = arc ? p[2] ?? r : 0; if (!R) { L.push([p[0], p[1]]); continue; }
    const la = Math.hypot(a[0] - p[0], a[1] - p[1]), lb = Math.hypot(b[0] - p[0], b[1] - p[1]), ax = (a[0] - p[0]) / la, ay = (a[1] - p[1]) / la, bx = (b[0] - p[0]) / lb, by = (b[1] - p[1]) / lb, co = clamp(ax * bx + ay * by, -0.9999, 0.9999), half = Math.acos(co) / 2, d = Math.min(R / Math.tan(half), la * 0.48, lb * 0.48);
    const x0 = p[0] + ax * d, y0 = p[1] + ay * d, x1 = p[0] + bx * d, y1 = p[1] + by * d, rr = d * Math.tan(half), cl = rr / Math.sin(half), mx = (ax + bx) / (2 * Math.cos(half)), my = (ay + by) / (2 * Math.cos(half)), cx = p[0] + mx * cl, cy = p[1] + my * cl;
    let A = Math.atan2(y0 - cy, x0 - cx), B = Math.atan2(y1 - cy, x1 - cx); while (B - A > Math.PI) B -= 2 * Math.PI; while (B - A < -Math.PI) B += 2 * Math.PI; for (let k = 0; k <= arc; k++) { const q = A + (B - A) * k / arc; L.push([cx + rr * Math.cos(q), cy + rr * Math.sin(q)]); }
  }
  const m = L.length; let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9; for (const [x, y] of L) { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
  const f = (x, y) => {
    const ox = Math.max(x0 - x, x - x1), oy = Math.max(y0 - y, y - y1); if (ox > 0.25 || oy > 0.25) return Math.max(ox, oy);
    let d = 1e9, w = false; for (let i = 0, j = m - 1; i < m; j = i++) { const ax = L[j][0], ay = L[j][1], ex = L[i][0] - ax, ey = L[i][1] - ay, px = x - ax, py = y - ay, l = ex * ex + ey * ey || 1e-12, u = clamp((px * ex + py * ey) / l, 0, 1), qx = px - ex * u, qy = py - ey * u; d = Math.min(d, qx * qx + qy * qy); if ((ay > y) !== (L[i][1] > y) && x < (ex * (y - ay)) / (L[i][1] - ay) + ax) w = !w; }
    return w ? -Math.sqrt(d) : Math.sqrt(d);
  };
  f.line = L; f.box = [x0, x1, y0, y1]; return f;
}
/** Відстань до ламаної без знака */
export function polyline(L) { return (x, y) => { let d = 1e9; for (let i = 1; i < L.length; i++) { const ax = L[i - 1][0], ay = L[i - 1][1], ex = L[i][0] - ax, ey = L[i][1] - ay, px = x - ax, py = y - ay, u = clamp((px * ex + py * ey) / (ex * ex + ey * ey || 1e-12), 0, 1); d = Math.min(d, Math.hypot(px - ex * u, py - ey * u)); } return d; }; }
/** Плавний максимум: перетин областей із заокругленим кутом r */
export const smax = (a, b, r) => { const h = Math.max(r - Math.abs(a - b), 0) / r; return Math.max(a, b) + h * h * r * 0.25; };

/** Точки на готовій поверхні: промінь уздовж осі. axis: 'x' (бік), 'z' (ніс), '-z' (корма), 'y' (верх) */
export function caster(V, T) {
  const make = axis => {
    const [u, v, w, sg] = axis === 'x' ? [2, 1, 0, 1] : axis === 'y' ? [0, 2, 1, 1] : axis === 'z' ? [0, 1, 2, -1] : [0, 1, 2, 1], G = 0.12, cells = new Map(), key = (a, b) => a * 4096 + b;
    for (const t of T) { const [A, B, C] = t.map(i => V[i]), n = A[3 + w] + B[3 + w] + C[3 + w]; if (n * sg <= 0.02) continue; const a0 = Math.floor(Math.min(A[u], B[u], C[u]) / G) + 200, a1 = Math.floor(Math.max(A[u], B[u], C[u]) / G) + 200, b0 = Math.floor(Math.min(A[v], B[v], C[v]) / G) + 200, b1 = Math.floor(Math.max(A[v], B[v], C[v]) / G) + 200; for (let a = a0; a <= a1; a++) for (let b = b0; b <= b1; b++) { const k = key(a, b), q = cells.get(k); q ? q.push(t) : cells.set(k, [t]); } }
    return (p, r) => {
      let best = null; for (const t of cells.get(key(Math.floor(p / G) + 200, Math.floor(r / G) + 200)) ?? []) {
        const A = V[t[0]], B = V[t[1]], C = V[t[2]], d = (B[u] - A[u]) * (C[v] - A[v]) - (C[u] - A[u]) * (B[v] - A[v]); if (Math.abs(d) < 1e-12) continue;
        const s = ((p - A[u]) * (C[v] - A[v]) - (C[u] - A[u]) * (r - A[v])) / d, q = ((B[u] - A[u]) * (r - A[v]) - (p - A[u]) * (B[v] - A[v])) / d; if (s < -1e-4 || q < -1e-4 || s + q > 1.0001) continue;
        const h = A[w] + (B[w] - A[w]) * s + (C[w] - A[w]) * q; if (!best || (h - best.h) * sg > 0) { const n = [0, 1, 2].map(i => A[3 + i] + (B[3 + i] - A[3 + i]) * s + (C[3 + i] - A[3 + i]) * q), l = Math.hypot(...n) || 1; const P = [0, 0, 0]; P[u] = p; P[v] = r; P[w] = h; best = { h, p: P, n: n.map(x => x / l) }; }
      } return best;
    };
  }, memo = {}; return new Proxy({}, { get: (_, k) => (memo[k] ??= make(k)) });
}
