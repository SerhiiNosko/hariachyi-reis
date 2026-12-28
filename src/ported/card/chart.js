import { UNSTABLE } from '../sim/drawing.js';
// Графіки на canvas: крива зусилля–хід та стовпчики σd/σs за проходами.
const css = v => getComputedStyle(document.documentElement).getPropertyValue(v).trim();

function setup(cv) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), w = cv.clientWidth, h = cv.clientHeight;
  cv.width = w * dpr; cv.height = h * dpr;
  const x = cv.getContext('2d'); x.setTransform(dpr, 0, 0, dpr, 0, 0); x.clearRect(0, 0, w, h);
  x.font = '12px Manrope, system-ui, sans-serif';
  return { x, w, h };
}
function niceMax(v) { const p = 10 ** Math.floor(Math.log10(v)); return Math.ceil(v / p * 2) / 2 * p; }

/** Зусилля (МН) від ходу (мм); upto — скільки точок показати (анімація) */
export function drawForce(cv, res, upto, labels) {
  const { x, w, h } = setup(cv);
  const ink = css('--ink2'), grid = css('--line'), acc = css('--acc'), bad = css('--bad');
  const L = 44, R = 12, T = 14, B = 30, pw = w - L - R, ph = h - T - B;
  if (!res) { x.fillStyle = ink; x.fillText(labels.empty, L, T + ph / 2); return; }
  const sMax = Math.max(1, res.h0 - res.hTarget);
  const fMax = niceMax(Math.max(res.pressFmax, res.Fpeak) / 1e6 * 1.08);
  const X = s => L + s / sMax * pw, Y = f => T + ph - f / fMax * ph;
  x.strokeStyle = grid; x.lineWidth = 1; x.fillStyle = ink;
  for (let i = 0; i <= 4; i++) { const f = fMax * i / 4, y = Y(f); x.beginPath(); x.moveTo(L, y); x.lineTo(L + pw, y); x.stroke(); x.fillText(f.toFixed(f < 1 ? 2 : 1), 4, y + 4); }
  for (let i = 0; i <= 4; i++) { const s = sMax * i / 4; x.fillText(s.toFixed(0), X(s) - 6, h - 16); }
  x.fillText(labels.x, L + pw - x.measureText(labels.x).width, h - 2);
  x.save(); x.translate(12, T + 2); x.fillText(labels.y, 0, 0); x.restore();
  // межа преса
  x.strokeStyle = bad; x.setLineDash([6, 4]); x.beginPath(); x.moveTo(L, Y(res.pressFmax / 1e6)); x.lineTo(L + pw, Y(res.pressFmax / 1e6)); x.stroke(); x.setLineDash([]);
  x.fillStyle = bad; x.fillText(labels.press, L + 6, Y(res.pressFmax / 1e6) - 5);
  // крива
  const n = Math.min(res.curve.length, upto ?? res.curve.length);
  x.strokeStyle = acc; x.lineWidth = 2.5; x.beginPath();
  for (let i = 0; i < n; i++) { const p = res.curve[i]; const px = X(p.s), py = Y(p.F / 1e6); i ? x.lineTo(px, py) : x.moveTo(px, py); }
  x.stroke();
  if (res.crackAt && n > 0) { const s = res.h0 - res.crackAt.h; if (s <= res.curve[n - 1].s) { x.fillStyle = bad; x.beginPath(); x.arc(X(s), Y(res.curve.find(p => p.h <= res.crackAt.h).F / 1e6), 5, 0, 7); x.fill(); } }
}

/** Стовпчики σd/σs для кожного проходу; upto — до якого проходу показано */
export function drawPasses(cv, res, upto, labels) {
  const { x, w, h } = setup(cv);
  const ink = css('--ink2'), grid = css('--line'), acc = css('--acc'), bad = css('--bad'), ok = css('--ok');
  const L = 36, R = 10, T = 14, B = 28, pw = w - L - R, ph = h - T - B;
  if (!res) { x.fillStyle = ink; x.fillText(labels.empty, L, T + ph / 2); return; }
  const Y = v => T + ph - Math.min(1.1, v) / 1.1 * ph;
  x.fillStyle = ink; x.strokeStyle = grid;
  for (const v of [0, 0.25, 0.5, UNSTABLE, 1]) { x.beginPath(); x.moveTo(L, Y(v)); x.lineTo(L + pw, Y(v)); x.stroke(); x.fillText(v.toFixed(2), 2, Y(v) + 4); }
  x.strokeStyle = bad; x.setLineDash([6, 4]); x.beginPath(); x.moveTo(L, Y(0.95)); x.lineTo(L + pw, Y(0.95)); x.stroke(); x.setLineDash([]);
  x.fillStyle = bad; x.fillText(labels.limit, L + pw - x.measureText(labels.limit).width, Y(0.95) - 5);
  const n = res.passes.length, bw = pw / n;
  for (let i = 0; i < n && i <= (upto ?? n); i++) {
    const p = res.passes[i];
    x.fillStyle = p.ratio >= 0.95 ? bad : p.ratio > UNSTABLE ? acc : ok;
    x.fillRect(L + i * bw + bw * 0.18, Y(p.ratio), bw * 0.64, Y(0) - Y(p.ratio));
    x.fillStyle = ink; x.fillText(String(i + 1), L + i * bw + bw / 2 - 3, h - 16);
    if (p.annealed) { x.fillStyle = css('--sup'); x.fillText('A', L + i * bw + bw / 2 - 4, Y(p.ratio) - 4); }
  }
  x.fillStyle = ink; x.fillText(labels.x, L + pw - x.measureText(labels.x).width, h - 2);
}
