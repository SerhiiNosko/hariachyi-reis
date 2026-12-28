// Шість сигналів лінії один під одним: сіра лінія – як має бути, кольорова – як є. Час спільний, тож несправність видно по вертикалі.
import { L } from '../../i18n.js';
import { UI } from '../../texts.js';
import { SIGNALS } from './logic.js';
import { G } from './texts.js';

const RANGE = { part: [0, 1], out: [0, 1], free: [0, 1], slide: [0, 300], force: [0, 40], temp: [1000, 1250] }, UNIT = { slide: () => L(UI.mm), force: () => L(UI.MN), temp: () => '°C' };
/** o: { ref, cur, upto – скільки секунд уже минуло, null – усе, mark – який рядок підсвітити, time } */
export function drawSignals(cv, { ref, cur, upto = null, mark = null, time }) {
  const w = cv.clientWidth || 340, rh = 42, h = rh * SIGNALS.length + 18, k = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(w * k) || cv.height !== Math.round(h * k)) { cv.width = Math.round(w * k); cv.height = Math.round(h * k); cv.style.height = h + 'px'; }
  const x = cv.getContext('2d'); x.setTransform(k, 0, 0, k, 0, 0); x.clearRect(0, 0, w, h); x.font = '13px "Helvetica Neue",Arial'; const l = 116, pw = w - l - 8, X = t => l + t / time * pw;
  SIGNALS.forEach((s, i) => {
    const y0 = i * rh, [a, b] = RANGE[s], Y = v => y0 + rh - 9 - (v - a) / (b - a) * (rh - 17); if (s === mark) { x.fillStyle = '#5a231b'; x.fillRect(0, y0 + 1, w, rh - 2); } x.strokeStyle = '#33443f'; x.lineWidth = 1; x.beginPath(); x.moveTo(0, y0 + rh - 0.5); x.lineTo(w, y0 + rh - 0.5); x.stroke();
    x.fillStyle = s === mark ? '#fff' : '#c3d0ca'; x.textAlign = 'left'; x.textBaseline = 'middle'; x.fillText(L(G.sig[s]), 2, y0 + rh / 2);
    const line = (data, color, width, end) => { x.strokeStyle = color; x.lineWidth = width; x.beginPath(); let last = null; for (const p of data) { if (end != null && p.x > end) break; if (!last) x.moveTo(X(p.x), Y(p.y)); else { if (b === 1) x.lineTo(X(p.x), Y(last.y)); x.lineTo(X(p.x), Y(p.y)); } last = p; } x.stroke(); return last; };
    line(ref[s], 'rgba(160,184,176,.42)', 7); if (cur) { const q = line(cur[s], '#ff8a3d', 2.4, upto); if (q && UNIT[s]) { const most = d => Math.round(Math.max(...d.filter(p => upto == null || p.x <= upto).map(p => p.y))), top = s === 'force' ? most(cur.force) : Math.round(q.y), need = s === 'force' ? most(ref.force) : top; x.fillStyle = '#eef2ea'; x.textAlign = 'right'; x.textBaseline = 'alphabetic'; x.fillText(`${top}${need === top ? '' : ` / ${need}`} ${UNIT[s]()}`, l - 6, y0 + rh - 6); } }
  });
  x.fillStyle = '#b4c3bc'; x.textAlign = 'center'; x.textBaseline = 'alphabetic'; for (let t = 0; t <= time; t += 2) x.fillText(String(t), Math.min(w - 8, X(t)), h - 3);
}
