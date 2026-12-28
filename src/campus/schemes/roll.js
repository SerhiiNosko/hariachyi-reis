// Схеми курсу «Прокатка». Кути, сили, температури й міцність – із src/ported/sim/rolling.js; форма зерен – наочна.
import { simulateRolling, frictionAt, STANDS } from '../../ported/sim/rolling.js';
import { MATERIALS } from '../../ported/sim/materials.js';
import { tri as T, L } from '../i18n.js';
import { C, W, H, ease, seg, num } from './draw.js';

const DEG = 180 / Math.PI, MM = T('мм', 'mm', 'mm'), MN = T('МН', 'MN', 'MN');
/** Гаряча штаба з цеху: Ст3, валки ⌀400, без мастила */
const HOT = { material: 'st3', h0: 40, h1: 12, b: 190, T0: 1150, sched: 'eps', stand: 'duo', D: 400, lube: 'dry', v: 1, annealEvery: 0 };
const BETA = Math.atan(frictionAt('dry', MATERIALS.st3, HOT.T0, HOT.v)), LIM = STANDS.duo.Fmax / 1e6;
const MANY = simulateRolling({ ...HOT, passes: 5 }).passes, ONE = simulateRolling({ ...HOT, passes: 1 }).passes[0];
/** Той самий прохід гарячим і холодним; валки ⌀160 */
const THIN = { ...HOT, h0: 4, h1: 3.2, D: 160, stand: 'quarto', passes: 1 }, PAIR = [1100, 20].map(T0 => { const r = simulateRolling({ ...THIN, T0 }); return { T0, F: r.Fpeak / 1e6, uts: Math.round(r.uts / 10) * 10 }; });

/** Валок із рисками, щоб було видно обертання. a – кут, дод. – за годинниковою стрілкою */
function roll(p, x, y, r, a, n = 10) { p.circle(x, y, r, C.roll, C.ink, 4); for (let i = 0; i < n; i++) { const q = a + i * 2 * Math.PI / n; p.line([[x + Math.cos(q) * r * 0.86, y + Math.sin(q) * r * 0.86], [x + Math.cos(q) * r * 0.95, y + Math.sin(q) * r * 0.95]], C.ink, 4); } p.circle(x, y, Math.max(6, r * 0.05), C.ink, null); }
/** Половина товщини штаби над x (0 – площина виходу), усе в пікселях */
const halfAt = (x, r, hi, ho) => (x >= 0 ? ho : Math.min(hi, ho + r - Math.sqrt(Math.max(0, r * r - x * x))));
function strip(p, cx, cy, r, hi, ho, from, to, fill = C.met) { const up = [], lo = []; for (let i = 0; i <= 70; i++) { const x = from + (to - from) * i / 70, h = halfAt(x - cx, r, hi, ho); up.push([x, cy - h]); lo.unshift([x, cy + h]); } p.poly([...up, ...lo], fill, C.metd, 3); }

const hash = (a, b) => { const n = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return n - Math.floor(n); };
/** Зерна: нерівні шестикутники в координатах металу. map(m, w) → точка на екрані; op(x) – видимість */
function grains(p, a, m0, m1, hh, map, op, tone, edge = C.metd) {
  const dy = a * 0.866, x = p.x, v = (i, j) => { const u = hash(i, j), w = hash(j + 7, i); return [i * a / 2 + (u - 0.5) * a * 0.3, Math.max(-hh, Math.min(hh, j * dy / 3 + (w - 0.5) * a * 0.26))]; };
  for (let r = -Math.ceil(hh / dy) - 1; r <= Math.ceil(hh / dy) + 1; r++) for (let q = Math.floor(m0 / a) - 1; q <= Math.ceil(m1 / a) + 1; q++) {
    const i = q * 2 + (r & 1), j = r * 3, c = [[i, j - 2], [i + 1, j - 1], [i + 1, j + 1], [i, j + 2], [i - 1, j + 1], [i - 1, j - 1]].map(([k, l]) => map(...v(k, l))), k = op((c[0][0] + c[3][0]) / 2); if (k <= 0.02) continue; x.globalAlpha = k; p.poly(c, tone[Math.floor(hash(q + 3, r) * tone.length)], edge, 2);
  } x.globalAlpha = 1;
}

export default {
  'roll-bite'(p, t) {
    const c = t % 11, B = c > 5, u = B ? c - 5 : c, dh = B ? 40 : 14, h0 = 60, k = 1.6, R = HOT.D / 2 * k, cx = 440, cy = 322, hi = h0 / 2 * k, ho = (h0 - dh) / 2 * k, a = Math.acos(1 - dh / HOT.D), xe = cx - Math.sin(a) * R, go = ease(seg(u, 0.2, 1.5)), w = u * 1.1, col = B ? C.bad : C.ok;
    const head = B ? xe - 150 * (1 - go) - (u > 1.5 ? 13 * Math.abs(Math.sin((u - 1.5) * 5)) * Math.min(1, 6 - u) : 0) : xe - 150 * (1 - go) + Math.max(0, u - 1.5) * 260;
    strip(p, cx, cy, R, hi, ho, -20, Math.min(W + 20, head)); roll(p, cx, cy - ho - R, R, -w, 26); roll(p, cx, cy + ho + R, R, w, 26);
    if (u > 1.3) { const N = 330, back = Math.sin(a) * N, pull = Math.tan(BETA) * Math.cos(a) * N; for (const s of [-1, 1]) { const y = cy + s * hi; p.circle(xe, y, 9, C.ink, null); p.arrow(xe, y + s * 17, xe - back, y + s * 17, C.bad, 9); p.arrow(xe, y - s * 17, xe + pull, y - s * 17, C.acc, 9); } }
    p.text(T('валок', 'the roll', 'Walze'), 24, 196, 28, { col: C.bad }); p.text(T('відштовхує', 'pushes back', 'schiebt zurück'), 24, 230, 28, { col: C.bad }); p.text(T('тертя', 'friction', 'Reibung'), 24, 420, 28, { col: C.acc }); p.text(T('втягує', 'pulls in', 'zieht ein'), 24, 454, 28, { col: C.acc });
    const X = 764; p.text(T('Кут захоплення', 'Bite angle', 'Greifwinkel'), X, 74, 30, { bold: false }); p.text(`${num(a * DEG)}°`, X, 126, 58, { col }); p.text(T(`обтиснення ${dh} мм`, `reduction ${dh} mm`, `Abnahme ${dh} mm`), X, 178, 27, { bold: false, col: C.soft });
    p.text(T('Кут тертя', 'Friction angle', 'Reibungswinkel'), X, 446, 30, { bold: false }); p.text(`${num(BETA * DEG)}°`, X, 498, 58, { col: C.acc }); if (u > 1.7) p.text(B ? T('валки ковзають', 'the rolls slip', 'Walzen rutschen') : T('валки захопили', 'the rolls bite', 'Walzen greifen'), X, 580, 28, { col }); return [xe / W, (cy - hi) / H];
  },
  'roll-passes'(p, t) {
    const n = MANY.length, P = 1.5, c = t % (n * P + 3.4), i = Math.min(n - 1, Math.floor(c / P)), u = Math.min(1, c / P - i), q = MANY[i], R = 64, cx = W / 2, cy = 176, k = 1.4, hi = q.hin / 2 * k, ho = q.hout / 2 * k, dir = i % 2 ? -1 : 1, len = 6000, l0 = len / q.hin, l1 = len / q.hout, sh = ease(u), S = l0 + 70, s = sh * (S + 70) - 70, x = p.x, w = sh * 5;
    // розкат: спільний потік, після кожного проходу кліть розвертається
    x.save(); if (dir < 0) { x.translate(W, 0); x.scale(-1, 1); } const tail = cx - (l0 - s), head = s > 0 ? cx + s * q.hin / q.hout : cx + s; strip(p, cx, cy, R, hi, ho, s > l0 ? cx + (s - l0) * q.hin / q.hout : tail, Math.max(head, tail + 1)); roll(p, cx, cy - ho - R, R, -w, 12); roll(p, cx, cy + ho + R, R, w, 12); x.restore();
    p.text(T(`Прохід ${i + 1} з ${n}`, `Pass ${i + 1} of ${n}`, `Stich ${i + 1} von ${n}`), 40, 44, 34); p.text(`${num(q.hin)} → ${num(q.hout)} ${L(MM)}`, W - 40, 44, 40, { al: 'right', col: C.acc });
    // сила за кожен прохід і за один-єдиний
    const X = 96, Y = 566, K = 66, bar = (a, F, col, name, sub) => { p.rect(a, Y - F * K, 92, F * K, col, C.ink, 3); p.text(num(F, 1), a + 46, Y - F * K - 20, 28, { al: 'center', halo: true }); p.text(name, a + 46, Y + 24, 27, { al: 'center' }); if (sub) p.text(sub, a + 46, Y + 54, 25, { al: 'center', bold: false, col: C.soft }); };
    p.text(T('Сила на валки, МН', 'Roll force, MN', 'Walzkraft, MN'), 40, 356, 28); p.line([[40, Y], [W - 40, Y]], C.ink, 3); bar(X + 30, ONE.F / 1e6, C.bad, T('за один', 'in one', 'in einem'), T('не захоплять', 'no bite', 'kein Greifen')); MANY.forEach((m, j) => { if (j < i || u > 0.5 && j === i) bar(X + 270 + j * 124, m.F / 1e6, C.met, String(j + 1), `${num(m.Tout)} °C`); });
    p.line([[40, Y - LIM * K], [W - 40, Y - LIM * K]], C.bad, 4, [14, 10]); p.text(T(`межа кліті ${num(LIM)} ${L(MN)}`, `mill limit ${num(LIM)} MN`, `Grenze des Gerüsts ${num(LIM)} MN`), W - 40, Y - LIM * K - 24, 28, { al: 'right', col: C.bad }); return [0.5, cy / H];
  },
  'roll-grain'(p, t) {
    const x = p.x, cy = 226, R = 78, hi = 62, ho = 44, l = Math.sqrt(R * R - (R - hi + ho) ** 2), s = t * 34, N = 24, tau = [0], TONE = [['#f0a56c', '#e07b33', '#eb9150', '#d86f2a'], ['#c3ccd2', '#aab7bf', '#b7c2c9', '#9dacb6']]; for (let i = 1; i <= N; i++) { const h = halfAt(-l + l * (i - 0.5) / N, R, hi, ho); tau.push(tau[i - 1] + l / N * h / hi); }
    /** Скільки вихідного металу між входом і точкою → де вона */
    const inv = m => { if (m <= 0) return -l + m; if (m >= tau[N]) return (m - tau[N]) * hi / ho; let i = 1; while (tau[i] < m) i++; return -l + l * (i - 1 + (m - tau[i - 1]) / (tau[i] - tau[i - 1])) / N; };
    PAIR.forEach((q, j) => {
      const x0 = j * W / 2, cx = x0 + 262, hot = !j; x.save(); x.beginPath(); x.rect(x0, 0, W / 2, H); x.clip(); const fresh = z => (hot ? seg(z, cx + 34, cx + 116) : 0);
      grains(p, 32, -290 - s, 330 - s, hi, (m, w) => { const z = inv(m + s); return [cx + z, cy + w * halfAt(z, R, hi, ho) / hi]; }, z => 1 - fresh(z), TONE[j], hot ? C.metd : '#566973');
      if (hot) { const e = s * hi / ho; grains(p, 21, 20 - e, 300 - e, ho, (m, w) => [cx + m + e, cy + w], fresh, TONE[0]); }
      for (const e of [-1, 1]) { p.line([[x0, cy + e * hi], [cx - l, cy + e * hi]], hot ? C.metd : '#566973', 4); p.line([[cx, cy + e * ho], [x0 + W / 2, cy + e * ho]], hot ? C.metd : '#566973', 4); } const a = s / R; roll(p, cx, cy - ho - R, R, -a, 14); roll(p, cx, cy + ho + R, R, a, 14); x.restore();
      p.text(hot ? T('Гаряча', 'Hot', 'Warm') : T('Холодна', 'Cold', 'Kalt'), x0 + 34, 46, 36, { col: hot ? C.metd : C.acc }); p.text(`${q.T0} °C`, x0 + 34, 90, 30, { bold: false }); p.text(T('зерно', 'grain', 'Korn'), x0 + W / 2 - 22, cy + 84, 28, { al: 'right', bold: false }); p.text(hot ? T('нове', 'renewed', 'neu') : T('витягнуте', 'stretched', 'gestreckt'), x0 + W / 2 - 22, cy + 117, 28, { al: 'right', bold: false });
      const Y = 480; p.text(T('Сила', 'Force', 'Kraft'), x0 + 34, Y, 30, { bold: false }); p.text(`${num(q.F, 1)} ${L(MN)}`, x0 + 200, Y, 44, { col: hot ? C.ok : C.bad }); p.text(T('Міцність', 'Strength', 'Festigkeit'), x0 + 34, Y + 62, 30, { bold: false }); p.text(`${q.uts} ${L(T('МПа', 'MPa', 'MPa'))}`, x0 + 200, Y + 62, 44);
    });
    p.line([[W / 2, 24], [W / 2, 556]], C.grid, 4); p.text(T(`Однаковий прохід: Ст3, ${num(THIN.h0)} → ${num(THIN.h1, 1)} мм`, `The same pass: S235, ${num(THIN.h0)} → ${num(THIN.h1, 1)} mm`, `Gleicher Stich: S235, ${num(THIN.h0)} → ${num(THIN.h1, 1)} mm`), W / 2, 604, 28, { al: 'center', bold: false, col: C.soft }); return [0.32, cy / H];
  }
};
