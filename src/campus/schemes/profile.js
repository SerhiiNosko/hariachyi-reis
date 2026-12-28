// Схеми курсу «Профілювання»: переріз зі сталою розгорткою, кути й пружинення – із src/sim/rollforming.js.
import { edgeAngle, standsFor, springback, WAVE } from '../../sim/rollforming.js';
import { LABS } from '../labs.js';
import { half, outline, angleAt, waveAmp } from '../rfshape.js';
import { tri as T, L } from '../i18n.js';
import { C, W, H, ease, seg, num } from './draw.js';

const S = LABS.rollforming.setup, BEST = standsFor(S), put = (pts, cx, cy, k) => pts.map(([x, y]) => [cx + x * k, cy - y * k]), lin = n => Array.from({ length: n }, (_, i) => 90 * (i + 1) / n);
/** Штаба в аксонометрії: z – уздовж лінії вправо, x – у глибину */
function strip3(p, n, x0, y0, len, wave, head) {
  const A = lin(n), kz = len / (n + 0.9), pr = (pos, x, y) => [x0 + (pos + 1) * kz - x * 0.62, y0 - y * 2.1 - x * 0.62], N = 220, rows = []; for (let i = 0; i <= N; i++) { const pos = -1 + (n + 0.9) * i / N; if (pos > head) break; const h = half(S, angleAt(pos, A, 90)), near = pos > n - 1 ? 1 : Math.sin(Math.PI * (pos - Math.floor(pos))), w = wave * Math.max(0, pos / (n - 1)) * near * Math.sin(pos * kz / 11), b = h.outer[1], e = h.outer.at(-1); rows.push([pos, b, [e[0] - Math.sin(h.a) * w, e[1] + Math.cos(h.a) * w]]); }
  for (let i = 0; i < n; i++) { const [a, b] = [pr(i, 46, -9), pr(i, -46, -9)]; p.line([a, b], C.roll, 15); }
  const quad = (f, col) => { for (let i = 1; i < rows.length; i++) { const [a, b] = [rows[i - 1], rows[i]]; p.poly([pr(a[0], ...f(a)[0]), pr(b[0], ...f(b)[0]), pr(b[0], ...f(b)[1]), pr(a[0], ...f(a)[1])], col, col, 1); } }, edge = (f, col, w) => p.line(rows.map(r => pr(r[0], ...f(r))), col, w);
  quad(r => [[r[1][0], r[1][1]], [r[2][0], r[2][1]]], '#c96a28'); edge(r => r[2], C.metd, 4); quad(r => [[-r[1][0], 0], [r[1][0], 0]], '#f0a56c'); quad(r => [[-r[1][0], r[1][1]], [-r[2][0], r[2][1]]], C.met); edge(r => [-r[1][0], 0], C.metd, 2); edge(r => [-r[2][0], r[2][1]], wave ? C.bad : C.ok, 7); const q = rows.at(-1); return pr(q[0], -q[2][0], q[2][1]);
}
export default {
  'rf-flower'(p, t) {
    const n = BEST, c = t % 8, pos = -1 + n * ease(seg(c, 0.5, 6)), A = lin(n), deg = angleAt(Math.min(pos, n - 1 - 1e-6), A, 90), yl = 176, x = i => 180 + i * 134, k = 6, cx = W / 2, cy = 566;
    // лінія збоку: видно, як піднімається кромка
    const low = [], top = []; for (let i = 0; i <= 80; i++) { const q = -1 + (pos + 1) * i / 80; low.push([x(q), yl]); top.push([x(q), yl - half(S, angleAt(q, A, 90)).outer.at(-1)[1] * 1.7 - 4]); } p.poly([...top, ...low.reverse()], C.met, C.metd, 3);
    for (let i = 0; i < n; i++) { p.circle(x(i), yl + 44, 42, C.roll, C.ink, 3); p.circle(x(i), yl - 48, 42, i <= pos + 0.02 ? '#b9cad5' : C.roll, C.ink, 3); p.circle(x(i), yl + 44, 8, C.ink, null); p.circle(x(i), yl - 48, 8, C.ink, null); p.text(`${num(A[i])}°`, x(i), yl + 112, 30, { al: 'center', col: i <= pos + 0.02 ? C.acc : C.soft }); }
    // «квітка»: усі перерізи накладено
    [0, ...A].forEach((a, i) => { if (i - 1 <= pos + 0.02) p.poly(put(outline(S, a), cx, cy, k), 'rgba(28,106,163,.14)', C.acc, 2); }); const sec = put(outline(S, deg), cx, cy, k); p.poly(sec, C.met, C.metd, 3); p.text(T('кути полиць після кожної кліті', 'flange angle after each stand', 'Schenkelwinkel nach jedem Gerüst'), cx, cy + 40, 30, { al: 'center', bold: false }); const e = half(S, deg).outer.at(-1); return [(cx - e[0] * k) / W, (cy - e[1] * k) / H];
  },
  'rf-edge'(p, t) {
    const c = t % 9, f = [0, 0]; [[3, 236], [BEST, 540]].forEach(([n, y], i) => {
      const a = edgeAngle(S.flange, 90 / n, S.dist), h = -1 + (n + 0.9) * ease(seg(c, 0.3 + i * 2.6, 3 + i * 2.6)), e = strip3(p, n, 118, y, 800, waveAmp(a, WAVE.good) * 1.9, h), bad = a > WAVE.good; if (!i) f.splice(0, 2, e[0] / W, e[1] / H); p.text(T(`${n} ${n < 5 ? 'кліті' : 'клітей'}: кромка йде під ${num(a, 1)}°`, `${n} stands: the edge climbs at ${num(a, 1)}°`, `${n} Gerüste: Rand steigt mit ${num(a, 1)}°`), 60, y - 178, 34, { col: bad ? C.bad : C.ok });
      p.text(bad ? T('кромка розтяглася, хвиля', 'stretched edge, waves', 'gestreckter Rand, Wellen') : T('кромка рівна', 'straight edge', 'gerader Rand'), W - 50, y - 178, 30, { al: 'right', col: bad ? C.bad : C.ok });
    }); return f;
  },
  'rf-spring'(p, t) {
    const big = { ...S, r: 20, web: 90, flange: 62 }, sp = a => springback({ ...big, angle: a }), over = 90 * 90 / sp(90) - 90, c = t % 7, open = ease(seg(c, 2.2, 3.4)), hold = 1 - ease(seg(c, 1.8, 2.3)), a = 90 + over * (1 - open), k = 5.6, cx = 250, cy = 540;
    const one = d => { const h = half(big, d); return put([...h.outer, ...[...h.inner].reverse()], cx, cy, k); }, tip = d => { const e = half(big, d).outer.at(-1); return [cx + e[0] * k, cy - e[1] * k]; }; p.poly(one(90 + over), null, C.acc, 3); p.poly(one(a), C.met, C.metd, 3); const q = tip(a), z = tip(90 + over);
    if (hold > 0.02) { p.x.globalAlpha = hold; p.circle(q[0] + 88 - 4, q[1] + 120, 80, C.roll); p.circle(q[0] - 96, q[1] + 120, 80, C.roll); p.x.globalAlpha = 1; } if (open > 0.05) p.arrow(z[0] - 4, z[1] - 28, z[0] + 26 + 40 * open, z[1] - 24, C.bad, 7);
    const X = 636; p.text(T('У валках', 'In the rolls', 'In den Rollen'), X, 110, 30, { bold: false }); p.text(`${num(90 + over, 1)}°`, X, 158, 58, { col: C.acc }); p.text(T('Після валків', 'After the rolls', 'Nach den Rollen'), X, 240, 30, { bold: false }); p.text(open > 0.95 ? '90,0°'.replace(',', L({ uk: ',', en: '.', de: ',' })) : '…', X, 288, 58, { col: C.ok });
    p.text(T('Пружинення кута 90°, Ст3, 2 мм:', 'Springback at 90°, St3, 2 mm:', 'Rückfederung bei 90°, St3, 2 mm:'), X - 60, 420, 27, { bold: false }); [3, 20].forEach((r, i) => p.text(`r = ${r} ${L(T('мм', 'mm', 'mm'))}:  ${num(90 - springback({ ...S, r, angle: 90 }), 1)}°`, X - 60, 470 + i * 46, 34)); return [q[0] / W, q[1] / H];
  }
};
