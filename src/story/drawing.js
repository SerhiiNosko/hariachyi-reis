// Креслення вітряка, яке гравець розгортає в четвертому епізоді: олівець на пожовклому папері. Повертає рядок SVG, без DOM.
import { DRAWING } from './script.js';
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** Нерівна лінія, ніби від руки: сталий «випадок» від номера лінії */
let n = 0; const wob = k => { const s = Math.sin(++n * 12.9898 + k * 78.233) * 43758.5453; return (s - Math.floor(s) - 0.5) * 2; };
function line(x1, y1, x2, y2, w = 1.6) { const l = Math.hypot(x2 - x1, y2 - y1), a = Math.min(2.2, l * 0.012), mx = (x1 + x2) / 2 + wob(1) * a, my = (y1 + y2) / 2 + wob(2) * a; return `<path d="M${(x1 + wob(3) * 0.8).toFixed(1)} ${(y1 + wob(4) * 0.8).toFixed(1)}Q${mx.toFixed(1)} ${my.toFixed(1)} ${x2.toFixed(1)} ${y2.toFixed(1)}" stroke-width="${w}"/>`; }
const poly = (p, w) => p.map((q, i) => { const r = p[(i + 1) % p.length]; return line(q[0], q[1], r[0], r[1], w); }).join('');

/** Вітряк спереду: підмурок, гранчаста вежа, шатро, чотири крила навхрест */
function mill() {
  n = 0; const cx = 250, base = 432, top = 196, wb = 74, wt = 43, x = (k, y) => cx + k * (wb + (wt - wb) * (base - y) / (base - top)); let s = '';
  s += poly([[cx - 86, base], [cx + 86, base], [cx + 82, base + 20], [cx - 82, base + 20]], 2); for (let i = 0; i < 9; i++) s += line(cx - 78 + i * 19.5, base + (i % 2) * 10, cx - 78 + i * 19.5, base + 10 + (i % 2) * 10, 1);
  s += line(cx - 150, base + 21, cx + 150, base + 21, 1.4);
  for (const k of [-1, -0.42, 0.42, 1]) s += line(x(k, base), base, x(k, top), top, Math.abs(k) === 1 ? 2.2 : 1.5);
  for (const y of [base - 79, base - 158, top]) s += line(x(-1, y), y, x(1, y), y, 1.5);
  for (const [a, b] of [[-1, -0.42], [0.42, 1]]) for (let i = 1; i < 12; i++) { const y = base - i * 19.6; if (y > top) s += line(x(a, y), y, x(b, y), y, 0.6); }   // обшивка бічних граней
  s += poly([[cx - 16, base], [cx - 15, base - 52], [cx + 15, base - 52], [cx + 16, base]], 1.8) + line(cx, base, cx, base - 52, 0.8); s += poly([[cx - 10, base - 128], [cx - 10, base - 104], [cx + 10, base - 104], [cx + 10, base - 128]], 1.4);
  s += `<path d="M${cx - 52} ${top}C${cx - 48} ${top - 52} ${cx - 18} ${top - 76} ${cx} ${top - 82}C${cx + 18} ${top - 76} ${cx + 48} ${top - 52} ${cx + 52} ${top}Z" stroke-width="2.2"/>`;
  for (let i = 1; i < 6; i++) { const y = top - i * 12.5, w = 50 * Math.sqrt(1 - (i / 6.7) ** 2); s += line(cx - w, y, cx + w, y, 0.7); }
  // крила: махи навхрест, решітка з одного боку
  const hx = cx, hy = top - 30, R = 158; s += `<circle cx="${hx}" cy="${hy}" r="8" stroke-width="2.4"/><circle cx="${hx}" cy="${hy}" r="2.5" stroke-width="1.6"/>`;
  for (let q = 0; q < 4; q++) {
    const a = Math.PI / 4 + q * Math.PI / 2 + 0.1, ux = Math.cos(a), uy = Math.sin(a), vx = -uy, vy = ux, P = (r, t) => [hx + ux * r + vx * t, hy + uy * r + vy * t];
    s += line(...P(8, 0), ...P(R, 0), 2.6) + line(...P(44, 25), ...P(R, 25), 1.4) + line(...P(44, 12), ...P(R, 12), 0.7); for (let r = 44; r <= R; r += 12.7) s += line(...P(r, -4), ...P(r, 25), 0.9);
  }
  return s;
}
/** Виноски: куди показує стрілка й де стоїть напис. Порядок – як у DRAWING.parts */
const NOTES = [{ from: [264, 165], to: [470, 152] }, { from: [303, 197], to: [470, 240] }, { from: [276, 182], to: [470, 196] }, { from: [256, 114], to: [470, 64] }, { from: [284, 142], to: [470, 108] }];
/** parts – з drawingParts(); L – переклад {uk,en,de} */
export function drawingSvg(parts, L) {
  const art = mill(); let notes = '';
  parts.forEach((p, i) => { const q = NOTES[i]; notes += `<g class="n ${p.state}">${line(q.from[0], q.from[1], q.to[0] - 8, q.to[1] - 5, 1)}<text x="${q.to[0]}" y="${q.to[1]}">${esc(L(p.text))}</text><text class="st" x="${q.to[0]}" y="${q.to[1] + 18}">${p.state === 'done' ? '✓ ' : ''}${esc(L(DRAWING[p.state]))}</text></g>`; });
  return `<svg class="mill-plan" viewBox="0 0 780 470" role="img" aria-label="${esc(L(DRAWING.title))}"><rect width="780" height="470" class="paper"/><path class="fold" d="M195 0V470M390 0V470M585 0V470"/><g class="pencil">${art}</g>${notes}
    <g class="n">${line(356, 292, 462, 291, 1)}<text x="470" y="296">${esc(L(DRAWING.sails))}</text></g><text class="cap" x="470" y="372">${esc(L(DRAWING.title))}</text><path class="under" d="M470 382Q560 388 700 380"/></svg>`;
}
