// Прийоми креслення для екрана: світлий слайд 1024 × 640, товсті лінії, короткі підписи.
import { L } from '../i18n.js';
export const W = 1024, H = 640;
export const C = { bg: '#f3f5f1', ink: '#22323f', soft: '#62727e', grid: '#d3dad8', met: '#e07b33', metd: '#94461a', die: '#a9bac5', cut: '#7f95a3', acc: '#1c6aa3', bad: '#b8321f', ok: '#1f7a4d', roll: '#8ea3b1' };
const FONT = '"Bahnschrift","Helvetica Neue","Segoe UI",system-ui,sans-serif';
export const ease = u => { u = Math.min(1, Math.max(0, u)); return u * u * (3 - 2 * u); };
/** Відрізок циклу: частка часу між a і b, 0…1 */
export const seg = (t, a, b) => Math.min(1, Math.max(0, (t - a) / (b - a)));
export const num = (v, d = 0) => { const s = Number(v).toFixed(d); return L({ uk: s.replace('.', ','), en: s, de: s.replace('.', ',') }); };
let hatchTile = null;
export function pen(x) {
  const p = {
    x, clear() { x.setTransform(1, 0, 0, 1, 0, 0); x.fillStyle = C.bg; x.fillRect(0, 0, W, H); x.lineJoin = x.lineCap = 'round'; },
    text(s, a, b, size = 30, { col = C.ink, al = 'left', bold = true, halo = false } = {}) { x.font = `${bold ? 600 : 400} ${size}px ${FONT}`; x.textAlign = al; x.textBaseline = 'middle'; const q = typeof s === 'string' ? s : L(s); if (halo) { x.strokeStyle = C.bg; x.lineWidth = 9; x.strokeText(q, a, b); } x.fillStyle = col; x.fillText(q, a, b); return x.measureText(q).width; },
    line(pts, col = C.ink, w = 4, dash = null) { x.strokeStyle = col; x.lineWidth = w; x.setLineDash(dash ?? []); x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.stroke(); x.setLineDash([]); },
    poly(pts, fill, stroke = C.ink, w = 3) { x.beginPath(); pts.forEach(([a, b], i) => (i ? x.lineTo(a, b) : x.moveTo(a, b))); x.closePath(); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = w; x.stroke(); } },
    rect(a, b, w, h, fill, stroke = C.ink, lw = 3) { p.poly([[a, b], [a + w, b], [a + w, b + h], [a, b + h]], fill, stroke, lw); },
    circle(a, b, r, fill, stroke = C.ink, w = 3) { x.beginPath(); x.arc(a, b, r, 0, 7); if (fill) { x.fillStyle = fill; x.fill(); } if (stroke) { x.strokeStyle = stroke; x.lineWidth = w; x.stroke(); } },
    arrow(a, b, c, d, col = C.acc, w = 8) { const q = Math.atan2(d - b, c - a), k = w * 2.4, e = [c - Math.cos(q) * k, d - Math.sin(q) * k]; p.line([[a, b], e], col, w); p.poly([[c, d], [e[0] - Math.sin(q) * k * 0.62, e[1] + Math.cos(q) * k * 0.62], [e[0] + Math.sin(q) * k * 0.62, e[1] - Math.cos(q) * k * 0.62]], col, null); },
    /** Штриховка розрізу інструмента */
    get steel() { if (!hatchTile) { const c = document.createElement('canvas'); c.width = c.height = 20; const g = c.getContext('2d'); g.fillStyle = C.die; g.fillRect(0, 0, 20, 20); g.strokeStyle = C.cut; g.lineWidth = 2; for (const o of [-20, 0, 20]) { g.beginPath(); g.moveTo(o, 20); g.lineTo(o + 20, 0); g.stroke(); } hatchTile = c; } return x.createPattern(hatchTile, 'repeat'); },
    /** Розмірна лінія зі стрілками */
    dim(a, b, c, d, s, { col = C.ink, dx = 0, dy = 0, al = 'center', size = 30 } = {}) { p.arrow((a + c) / 2, (b + d) / 2, a, b, col, 3); p.arrow((a + c) / 2, (b + d) / 2, c, d, col, 3); p.text(s, (a + c) / 2 + dx, (b + d) / 2 + dy, size, { col, al, halo: true }); },
    /** Осі графіка: повертає функції координат */
    axes(l, t, w, h, X, Y, xl, yl, { yt = 4, xt = 4, xd = 0, yd = 0 } = {}) {
      const fx = v => l + (v - X[0]) / (X[1] - X[0]) * w, fy = v => t + h - (v - Y[0]) / (Y[1] - Y[0]) * h; for (let i = 0; i <= yt; i++) { const v = Y[0] + (Y[1] - Y[0]) * i / yt; p.line([[l, fy(v)], [l + w, fy(v)]], C.grid, 2); p.text(num(v, yd), l - 14, fy(v), 26, { al: 'right', col: C.soft, bold: false }); } for (let i = 0; i <= xt; i++) { const v = X[0] + (X[1] - X[0]) * i / xt; p.text(num(v, xd), fx(v), t + h + 26, 26, { al: 'center', col: C.soft, bold: false }); }
      p.text(yl, l - 60, t - 32, 28); p.text(xl, l + w, t + h + 62, 28, { al: 'right' }); return { fx, fy };
    }
  };
  return p;
}
