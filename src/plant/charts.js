// Графіки й креслення: canvas 2D та SVG. Кольори двох рядів перевірено на розрізнюваність (поверхня – тепла, осердя – холодна).
import { L } from './i18n.js';
import { UI, QUENCH, DIE } from './texts.js';
export const HOT = '#e8702a', COOL = '#4aa3df';
let INK2 = '#b4c3bc', GRID = '#33443f', BG = '#182221'; const INK = '#eef2ea', FONT = '13px "Bahnschrift","Helvetica Neue","Segoe UI",system-ui,sans-serif';

function setup(cv, h) {
  const w = cv.clientWidth || 350, r = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(w * r) || cv.height !== Math.round(h * r)) { cv.width = Math.round(w * r); cv.height = Math.round(h * r); cv.style.height = h + 'px'; }
  const x = cv.getContext('2d'); x.setTransform(r, 0, 0, r, 0, 0); x.clearRect(0, 0, w, h); x.font = FONT; x.lineJoin = x.lineCap = 'round';
  return { x, w, h };
}
const loc = v => L({ uk: String(v).replace('.', ','), en: String(v), de: String(v).replace('.', ',') }), nice = v => { const p = 10 ** Math.floor(Math.log10(v)); return [1, 2, 2.5, 5, 10].find(k => k * p >= v) * p; };
export function ticks(lo, hi, n = 4) { const s = nice((hi - lo) / n), out = []; for (let v = Math.ceil(lo / s) * s; v <= hi + 1e-9; v += s) out.push(+v.toFixed(6)); return out; }

/**
 * Лінійний графік. opt: { h, x:[lo,hi], y:[lo,hi], log, series:[{ key, color, name, data }], bands:[{lo,hi,label}], refs:[{y,label}], upto, xTicks, xFmt, yFmt }
 * series.data – масив { x, y }; upto – показати точки з x ≤ upto (анімація)
 */
export function lineChart(cv, o) {
  const keep = [INK2, GRID, BG]; if (o.paper) [INK2, GRID, BG] = ['#3d5269', '#b7c3c4', '#e8ede9'];
  const H = o.h ?? 170, { x, w, h } = setup(cv, H), l = 42, r = 12, t = 10, b = 24, pw = w - l - r, ph = h - t - b;
  const lx = v => (o.log ? Math.log10(Math.max(v, 1e-3)) : v), [x0, x1] = o.x.map(lx), X = v => l + (lx(v) - x0) / (x1 - x0) * pw, Y = v => t + (1 - (v - o.y[0]) / (o.y[1] - o.y[0])) * ph;
  x.textAlign = 'left'; x.textBaseline = 'alphabetic'; for (const k of o.bands ?? []) { x.fillStyle = 'rgba(99,185,138,.17)'; x.fillRect(l, Y(k.hi), pw, Y(k.lo) - Y(k.hi)); x.fillStyle = INK2; x.fillText(L(k.label), l + 6, Y(k.hi) + 14); }
  x.lineWidth = 1; x.textBaseline = 'middle';
  for (const v of ticks(...o.y, 4)) { x.strokeStyle = GRID; x.beginPath(); x.moveTo(l, Math.round(Y(v)) + 0.5); x.lineTo(w - r, Math.round(Y(v)) + 0.5); x.stroke(); x.fillStyle = INK2; x.textAlign = 'right'; x.fillText(loc(v), l - 6, Y(v)); }
  x.textAlign = 'center'; x.textBaseline = 'alphabetic'; x.fillStyle = INK2;
  const xt = o.log ? [0.1, 1, 10, 100, 1000, 10000].filter(v => v >= o.x[0] && v <= o.x[1]) : o.xTicks ?? ticks(...o.x, 5);
  for (const v of xt) x.fillText(o.xFmt ? o.xFmt(v) : loc(v), Math.min(w - r - 6, X(v)), h - 7);
  for (const k of o.refs ?? []) { x.setLineDash([6, 4]); x.strokeStyle = INK2; x.lineWidth = 1.5; x.beginPath(); x.moveTo(l, Y(k.y)); x.lineTo(w - r, Y(k.y)); x.stroke(); x.setLineDash([]); x.fillStyle = INK2; x.textAlign = k.left ? 'left' : 'right'; x.fillText(typeof k.label === 'string' ? k.label : L(k.label), k.left ? l + 6 : w - r - 2, Y(k.y) - 5); }
  for (const s of o.series) {
    x.strokeStyle = s.color; x.lineWidth = 2; x.beginPath(); let last = null, n = 0;
    for (const p of s.data) { if (o.upto != null && p.x > o.upto) break; if (o.log && p.x < o.x[0]) continue; n++ ? x.lineTo(X(p.x), Y(p.y)) : x.moveTo(X(p.x), Y(p.y)); last = p; }
    x.stroke(); if (last && !o.paper) { x.fillStyle = BG; x.beginPath(); x.arc(X(last.x), Y(last.y), 6, 0, 7); x.fill(); x.fillStyle = s.color; x.beginPath(); x.arc(X(last.x), Y(last.y), 4, 0, 7); x.fill(); }
  }
  cv._chart = { ...o, l, r, t, b, pw, ph, X, Y, inv: px => { const v = x0 + (px - l) / pw * (x1 - x0); return o.log ? 10 ** v : v; } };
  [INK2, GRID, BG] = keep; if (!cv._hover) { cv._hover = true; hover(cv); }
}
function hover(cv) {
  const tip = document.createElement('div'); tip.className = 'pl-tip'; tip.hidden = true; cv.parentElement.append(tip);
  const mark = document.createElement('div'); mark.style.cssText = 'position:absolute;width:1px;background:#b4c3bc;pointer-events:none'; mark.hidden = true; cv.parentElement.append(mark);
  cv.addEventListener('pointerleave', () => { tip.hidden = mark.hidden = true; });
  cv.addEventListener('pointermove', e => {
    const c = cv._chart, b = cv.getBoundingClientRect(), px = e.clientX - b.left; if (!c || px < c.l || px > c.l + c.pw) { tip.hidden = mark.hidden = true; return; }
    const v = c.inv(px), rows = []; let at = null;
    for (const s of c.series) { let best = null; for (const p of s.data) { if (c.upto != null && p.x > c.upto) break; if (!best || Math.abs(p.x - v) < Math.abs(best.x - v)) best = p; } if (best) { at = best.x; rows.push(`${s.name ? L(s.name) + ': ' : ''}${c.yFmt ? c.yFmt(best.y) : Math.round(best.y)}`); } }
    if (!rows.length) return; tip.hidden = mark.hidden = false; tip.textContent = `${c.tipX ? c.tipX(at) : at} – ${rows.join('; ')}`;
    mark.style.left = cv.offsetLeft + c.X(at) + 'px'; mark.style.top = cv.offsetTop + c.t + 'px'; mark.style.height = c.ph + 'px';
    tip.style.top = cv.offsetTop + 4 + 'px'; tip.style.left = Math.min(cv.offsetLeft + b.width - tip.offsetWidth - 4, Math.max(0, cv.offsetLeft + px - tip.offsetWidth / 2)) + 'px';
  });
}

/** Сталевий кут діаграми Fe–Fe₃C: лінії A1, A3, Acm; C – вуглець марки, T – вибрана температура */
export function fecDiagram(cv, { C, Ac1, Ac3, T, h = 172 }) {
  const { x, w } = setup(cv, h), l = 42, r = 12, t = 8, b = 24, pw = w - l - r, ph = h - t - b, X = c => l + c / 1.2 * pw, Y = v => t + (1 - (v - 650) / 450) * ph;
  const A3 = c => (c < 0.8 ? 911 - (911 - 727) * (c / 0.8) ** 0.72 : 727 + (1147 - 727) * (c - 0.8) / (2.14 - 0.8));
  x.fillStyle = 'rgba(232,112,42,.16)'; x.beginPath(); x.moveTo(X(0), Y(1100)); for (let c = 0; c <= 1.2; c += 0.05) x.lineTo(X(c), Y(A3(c))); x.lineTo(X(1.2), Y(1100)); x.fill();
  x.lineWidth = 1; x.textBaseline = 'middle'; x.textAlign = 'right';
  for (const v of [700, 800, 900, 1000, 1100]) { x.strokeStyle = GRID; x.beginPath(); x.moveTo(l, Y(v)); x.lineTo(w - r, Y(v)); x.stroke(); x.fillStyle = INK2; x.fillText(v, l - 6, Y(v)); }
  x.strokeStyle = INK; x.lineWidth = 2; x.beginPath(); for (let c = 0; c <= 1.201; c += 0.02) c ? x.lineTo(X(c), Y(A3(c))) : x.moveTo(X(c), Y(A3(c))); x.stroke(); x.beginPath(); x.moveTo(X(0), Y(727)); x.lineTo(X(1.2), Y(727)); x.stroke();
  x.textBaseline = 'alphabetic'; x.textAlign = 'center'; x.fillStyle = INK2; for (const c of [0, 0.4, 0.8, 1.2]) x.fillText(c.toFixed(1), Math.min(w - r - 8, X(c)), h - 7); x.textAlign = 'left'; x.fillText('% C', X(0.93), h - 7);
  x.fillStyle = INK; x.fillText(L(QUENCH.aus), X(0.6), Y(985)); x.fillStyle = INK2; x.textAlign = 'left'; x.fillText(L(QUENCH.fp), X(0.62), Y(678)); 
  x.strokeStyle = COOL; x.lineWidth = 1.5; x.setLineDash([6, 4]); x.beginPath(); x.moveTo(X(C), t); x.lineTo(X(C), h - b); x.stroke(); x.setLineDash([]);
  x.fillStyle = '#182221'; x.beginPath(); x.arc(X(C), Y(T), 8, 0, 7); x.fill(); x.fillStyle = HOT; x.beginPath(); x.arc(X(C), Y(T), 6, 0, 7); x.fill();
}

const dim = (x1, y1, x2, y2, txt, o = {}) => {
  const v = x1 === x2, m = v ? `translate(${x1 - 6} ${(y1 + y2) / 2}) rotate(-90)` : `translate(${(x1 + x2) / 2} ${y1 - 6})`;
  return `<path d="M${x1} ${y1}L${x2} ${y2}" marker-start="url(#pla)" marker-end="url(#pla)"/><text transform="${o.t ?? m}" text-anchor="middle">${txt}</text>`;
};
/** Ескіз поковки: ліва половина – вигляд, права – розріз. shape: { kind:'puck', d, h, tol } | { kind:'die', part } */
export function drawingSvg(shape) {
  const W = 460, Hh = 290, cx = 220, defs = `<defs><marker id="pla" viewBox="0 0 10 10" refX="9.5" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 3L10 5L0 7z" fill="#17324f"/></marker><pattern id="plh" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V7" stroke="#17324f" stroke-width=".9"/></pattern></defs>`;
  let g = '';
  if (shape.kind === 'die') {
    const { up, lo } = shape.part.profile, R = Math.max(...up.map(p => p[0])), zt = Math.max(...up.map(p => p[1])), zb = Math.min(...lo.map(p => p[1])), k = Math.min(300 / (2 * R), 150 / (zt - zb)), y0 = 95 + zt * k, X = r => cx + r * k, Y = z => y0 - z * k;
    const half = s => [...up.map(p => [X(s * p[0]), Y(p[1])]), ...[...lo].reverse().map(p => [X(s * p[0]), Y(p[1])])].map(p => p.map(v => v.toFixed(1)).join(' ')).join('L');
    g = `<path d="M${half(1)}Z" fill="url(#plh)"/><path d="M${half(-1)}Z"/><path d="M${X(-R)} ${Y(0)}H${cx}" stroke-width="1"/><path class="ax" d="M${cx} ${Y(zt) - 18}V${Y(zb) + 18}"/>`;
    const yb = Y(zb) + 40, xr = X(R) + 34; g += `<path class="th" d="M${X(-R)} ${Y(0)}V${yb + 5}M${X(R)} ${Y(0)}V${yb + 5}M${X(up[1][0])} ${Y(zt)}H${xr + 5}M${X(lo[1][0])} ${Y(zb)}H${xr + 5}"/><g class="th">${dim(X(-R), yb, X(R), yb, '⌀' + (2 * R).toFixed(0))}${dim(xr, Y(zb), xr, Y(zt), (zt - zb).toFixed(0))}</g>`;
  } else {
    const k = Math.min(300 / shape.d, 140 / shape.h), w = shape.d * k / 2, h = shape.h * k, y = 100, c = Math.min(14, h * 0.24);
    const side = s => `M${cx} ${y}H${cx + s * (w - c)}Q${cx + s * (w + 3)} ${y + h / 2} ${cx + s * (w - c)} ${y + h}H${cx}Z`;
    g = `<path d="${side(1)}" fill="url(#plh)"/><path d="${side(-1)}"/><path class="ax" d="M${cx} ${y - 18}V${y + h + 18}"/><path class="th" d="M${cx - w} ${y + h / 2}V${y + h + 46}M${cx + w} ${y + h / 2}V${y + h + 46}M${cx + w - c} ${y}H${cx + w + 42}M${cx + w - c} ${y + h}H${cx + w + 42}"/><g class="th">${dim(cx - w, y + h + 40, cx + w, y + h + 40, '⌀' + shape.d.toFixed(0) + '*')}${dim(cx + w + 36, y + h, cx + w + 36, y, `${shape.h} ± ${shape.tol}`, h < 80 ? { t: `translate(${cx + w + 42} ${y - 12})` } : {})}</g>`;
  }
  return `<svg viewBox="0 0 ${W} ${Hh}" role="img" aria-label="${L(UI.drawing)}"><style>path{fill:none;stroke:#17324f;stroke-width:2.2;stroke-linejoin:round}.th path,path.th{stroke-width:1}.ax{stroke-width:1;stroke-dasharray:14 4 3 4}text{font:italic 17px "Helvetica Neue","Segoe UI",sans-serif;fill:#17324f}marker path{stroke:none;fill:#17324f}</style>${defs}${g}</svg>`;
}
