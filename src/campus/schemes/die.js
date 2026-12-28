// Схеми курсу «Об'ємне штампування»: розріз справжнього рівчака, метал – за simulateDieForging, форма – metalShape цеху.
import { DIE_PARTS, DIE_PRESSES } from '../../sim/dieforging.js';
import { cavity, metalShape, GUTTER } from '../../plant/diefill.js';
import { LABS } from '../labs.js';
import { tri as T, L } from '../i18n.js';
import { C, W, H, ease, seg, num } from './draw.js';

const MM = T('мм', 'mm', 'mm'), HZ = T('hз', 'h', 'h'), part = DIE_PARTS.gear, S = LABS.dieforging.setup, RO = part.D / 2 + part.land.b + GUTTER.w + 16, N = 70, out = { r: new Float32Array(N), top: new Float32Array(N), bot: new Float32Array(N) };
const cache = new Map(), sim = f => cache.get(f) ?? cache.set(f, stroke(f)).get(f);
/** Хід преса: зазор і заповнення у функції частки ходу */
export function stroke(flashT) {
  const q = LABS.dieforging.run(flashT, S), r = q.res, V = (part.massKg * S.massK - r.burnOffKg) / 7850e-9, d = part.D * 0.62, h0 = V / (Math.PI * d * d / 4), g0 = h0 - (cavity(part, 0, flashT)[0] - cavity(part, 0, flashT)[1]), sEnd = r.curve.at(-1).s, full = r.stalled ? Math.max(sEnd / 0.9, sEnd + 2) : sEnd;
  return { q, V, d, h0, g0, sEnd, flashT, at(u) { const s = sEnd * Math.min(1, Math.max(0, u)); let i = 0; while (i < r.curve.length - 1 && r.curve[i].s < s) i++; return { s, gap: Math.max(0, g0 * (1 - s / full)), fill: r.curve[i].fill, F: r.curve[i].F }; } };
}
function section(p, m, u, cx, cy, k, tall = 52) {
  const { gap, fill } = m.at(u), f = m.flashT, up = [], lo = []; for (let i = -60; i <= 60; i++) { const r = RO * i / 60, [a, b] = cavity(part, Math.abs(r), f); up.push([cx + r * k, cy - (a + gap) * k]); lo.push([cx + r * k, cy - b * k]); }
  metalShape(part, { gap, fill, V: m.V, flashT: f, r0: m.d / 2 }, out); const M = []; for (let i = N - 1; i >= 0; i--) M.push([cx - out.r[i] * k, cy - out.top[i] * k]); for (let i = 0; i < N; i++) M.push([cx + out.r[i] * k, cy - out.top[i] * k]); for (let i = N - 1; i >= 0; i--) M.push([cx + out.r[i] * k, cy - out.bot[i] * k]); for (let i = 0; i < N; i++) M.push([cx - out.r[i] * k, cy - out.bot[i] * k]);
  p.poly(M, C.met, C.metd, 3); p.poly([...up, [cx + RO * k, cy - (tall + gap) * k], [cx - RO * k, cy - (tall + gap) * k]], p.steel); p.poly([...lo, [cx + RO * k, cy + tall * k], [cx - RO * k, cy + tall * k]], p.steel); return { gap, fill };
}
export default {
  'die-fill'(p, t) {
    const c = t % 7, u = 1 - (1 - seg(c, 0.6, 4)) ** 1.5, back = ease(seg(c, 6, 7)), m = sim(1.6), k = 3.7, cx = W / 2, cy = 408, e = section(p, m, u * (1 - back), cx, cy, k, 42), top = cy - (42 + e.gap) * k;
    if (!back) for (const s of [-1, 1]) p.arrow(cx + s * 66 * k, top + 20, cx + s * 66 * k, top + 86, C.acc, 12); p.text(T('верхній штамп', 'upper die', 'Obergesenk'), cx, top + 30, 32, { al: 'center', halo: true }); p.text(T('нижній штамп', 'lower die', 'Untergesenk'), cx, cy + 42 * k - 28, 32, { al: 'center', halo: true });
    if (u > 0.96 && !back) { p.text(T('рівчак', 'impression', 'Gravur'), 40, 150, 34, { col: C.acc }); p.line([[110, 176], [cx - 54 * k, cy - 14 * k]], C.acc, 4); } return [0.5 - 54 * k / W, (cy - 6 * k) / H];
  },
  'die-flash'(p, t) {
    const c = t % 6.5, u = 0.8 + 0.2 * ease(seg(c, 0.4, 3.4)), m = sim(1.6), k = 11.5, x = p.x, cx = W / 2 - 62 * k, cy = 332; section(p, m, u, cx, cy, k, 40); const on = seg(c, 1.2, 2.4), R = part.D / 2, y0 = cy;
    if (on > 0) { x.globalAlpha = on; p.arrow(cx + 42 * k, cy, cx + 54 * k, cy - 9 * k, C.acc, 13); p.arrow(cx + 62 * k, y0, cx + 71 * k, y0, C.bad, 6); p.text(T('у кут', 'into the corner', 'in die Ecke'), cx + 55 * k, cy - 21 * k, 34, { col: C.acc, al: 'center', halo: true }); x.globalAlpha = 1; }
    const ly = cy + 24 * k; p.line([[cx + R * k, cy + 2 * k], [cx + R * k, ly - 18]], C.ink, 3); p.line([[cx + (R + part.land.b) * k, cy + 2 * k], [cx + (R + part.land.b) * k, ly - 18]], C.ink, 3); p.text(T('місток: метал холоне й опирається', 'flash land: metal cools and resists', 'Gratsteg: Metall kühlt ab und bremst'), Math.min(cx + (R + 4.5) * k, W - 40), ly + 6, 32, { al: 'center', halo: true });
    p.text(T('магазин', 'gutter', 'Gratrille'), cx + 81 * k, cy - 12 * k, 30, { al: 'center', halo: true }); return [(cx + (R + 4) * k) / W, cy / H];
  },
  'die-force'(p, t) {
    const F = DIE_PRESSES[S.press].F / 1e6, set = [[1.0, '#7a2e0c'], [1.6, '#c65a1e'], [2.6, '#e9a06a']], c = Math.min(1, seg(t % 9, 0.4, 4.6)), ax = p.axes(120, 86, 640, 400, [30, 75], [0, 48], T('хід преса, мм', 'press stroke, mm', 'Pressenhub, mm'), T('Сила, МН', 'Force, MN', 'Kraft, MN'), { yt: 4, xt: 3 });
    p.line([[120, ax.fy(F)], [760, ax.fy(F)]], C.bad, 4, [14, 10]); p.text(T('межа преса', 'press limit', 'Pressengrenze'), 136, ax.fy(F) - 24, 28, { col: C.bad }); let foc = [0.7, 0.4];
    for (const [f, col] of set) { const m = sim(f), cv = m.q.res.curve, lim = 30 + c * (cv.at(-1).s - 30), pts = cv.filter(q => q.s >= 30 && q.s <= lim + 1e-9).map(q => [ax.fx(q.s), ax.fy(q.F / 1e6)]); if (pts.length > 1) p.line(pts, col, 7); if (c >= 1) { const e = pts.at(-1); p.text(`${L(HZ)} = ${num(f, 1)} ${L(MM)}`, e[0] + 16, e[1] + (f === 1 ? 14 : 0), 30, { col }); if (f === 1) foc = [e[0] / W, e[1] / H]; } }
    p.text(T('hз ≈ 0,015 · √Fп', 'h ≈ 0.015 · √A', 'h ≈ 0,015 · √A'), 120, 602, 38, { col: C.acc }); p.text(T('Fп – площа поковки в плані', 'A: plan area of the forging', 'A: projizierte Fläche'), 430, 603, 28, { bold: false }); return foc;
  }
};
