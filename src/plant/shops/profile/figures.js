// Креслення й схеми цеху гнутих профілів: SVG для документів, полотно для пульта.
import { half, outline } from '../../../campus/rfshape.js';
import { num } from '../../ui.js';
import { L } from '../../i18n.js';
import { P } from './texts.js';

const poly = (pts, X, Y) => pts.map(([x, y], i) => `${i ? 'L' : 'M'}${X(x).toFixed(1)} ${Y(y).toFixed(1)}`).join('');
const STYLE = 'path,line{fill:none;stroke:#17324f;stroke-width:2.2;stroke-linejoin:round}.th{stroke-width:1}.ax{stroke-width:1;stroke-dasharray:14 4 3 4}text{font:italic 17px "Helvetica Neue","Segoe UI",sans-serif;fill:#17324f}marker path{stroke:none;fill:#17324f}';
/** Креслення перерізу з розмірами */
export function profileSvg(s) {
  const W = 460, H = 330, k = Math.min(260 / s.web, 170 / s.flange), cx = 215, y0 = 225, X = x => cx + x * k, Y = y => y0 - y * k, w = s.web / 2, yd = y0 + 46, xd = X(w) + 42, a = Math.SQRT1_2, c = w - s.s - s.r, ax = X(-c - s.r * a), ay = Y(s.s + s.r - s.r * a);
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${L(P.part)}"><style>${STYLE}</style><defs><marker id="pfa" viewBox="0 0 10 10" refX="9.5" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 3L10 5L0 7z"/></marker><pattern id="pfh" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V6" stroke-width=".9"/></pattern></defs>
<path d="${poly(outline(s, 90), X, Y)}Z" fill="url(#pfh)" style="fill:url(#pfh)"/><path class="ax" d="M${cx} ${Y(s.flange) - 14}V${y0 + 22}"/>
<path class="th" d="M${X(-w)} ${y0 + 4}V${yd + 6}M${X(w)} ${y0 + 4}V${yd + 6}M${X(w) + 4} ${Y(s.flange)}H${xd + 6}M${X(w) + 4} ${y0}H${xd + 6}"/><path class="th" marker-start="url(#pfa)" marker-end="url(#pfa)" d="M${X(-w)} ${yd}H${X(w)}"/><path class="th" marker-start="url(#pfa)" marker-end="url(#pfa)" d="M${xd} ${y0}V${Y(s.flange)}"/>
<text x="${cx}" y="${yd - 7}" text-anchor="middle">${s.web}</text><text transform="translate(${xd - 7} ${(y0 + Y(s.flange)) / 2}) rotate(-90)" text-anchor="middle">${s.flange}</text>
<path class="th" marker-end="url(#pfa)" d="M${cx - 30} ${Y(s.flange * 0.66)}L${ax} ${ay}"/><text x="${cx - 48}" y="${Y(s.flange * 0.66) - 6}">R${s.r}</text>
<path class="th" d="M${X(-w * 0.35)} ${Y(s.s / 2)}L${X(-w * 0.35) - 26} ${y0 + 26}H${X(-w * 0.35) - 62}"/><text x="${X(-w * 0.35) - 60}" y="${y0 + 21}">s${s.s}</text></svg>`;
}
/** Для вибору рулону: половина прямих ділянок і дуги, нейтральний шар пунктиром */
export function stripSvg(s) {
  const W = 350, H = 128, k = 3.3 * Math.min(1, 60 / s.web, 30 / s.flange), cx = W / 2, y0 = 112, X = x => cx + x * k, Y = y => y0 - y * k, h = half(s, 90), mid = i => [(h.outer[i][0] + h.inner[i][0]) / 2, (h.outer[i][1] + h.inner[i][1]) / 2], N = h.outer.length, right = Array.from({ length: N }, (_, i) => mid(i)), b = 1, e = 8, seg = (from, to, side, col) => `<path d="${poly(right.slice(from, to + 1).map(([x, y]) => [side * x, y]), X, Y)}" stroke="${col}" stroke-width="2.6" fill="none" stroke-dasharray="7 4"/>`;
  return `<svg viewBox="0 0 ${W} ${H}" width="100%" aria-hidden="true"><path d="${poly(outline(s, 90), X, Y)}Z" fill="#53666a" stroke="#8fa5a6" stroke-width="1"/>${[-1, 1].map(q => seg(0, b, q, '#7fd0ee') + seg(b, e, q, '#f0b90b') + seg(e, N - 1, q, '#7fd0ee')).join('')}</svg>`;
}
function fit(cv, h) { const w = cv.clientWidth || 350, d = Math.min(2, devicePixelRatio || 1); cv.width = w * d; cv.height = h * d; const x = cv.getContext('2d'); x.setTransform(d, 0, 0, d, 0, 0); x.clearRect(0, 0, w, h); return [x, w]; }
const trace = (x, pts, X, Y) => { x.beginPath(); pts.forEach(([p, q], i) => (i ? x.lineTo(X(p), Y(q)) : x.moveTo(X(p), Y(q)))); x.closePath(); };
/** «Квітка»: перерізи після кожної кліті, накладені один на один */
export function drawFlower(cv, sp, angles) {
  const [x, w] = fit(cv, 170), k = Math.min(2.6, (w - 24) / (124 * sp.web / 60)), X = v => w / 2 + v * k, Y = v => 128 - v * k; [0, ...angles].forEach((a, i, all) => { trace(x, outline(sp, a), X, Y); const end = i === all.length - 1 && i > 0; x.fillStyle = end ? '#e07b33' : 'rgba(120,200,215,.14)'; x.fill(); x.strokeStyle = end ? '#ffb27a' : 'rgba(150,215,225,.75)'; x.lineWidth = 1.2; x.stroke(); });
  if (angles.length) { x.fillStyle = '#b4c3bc'; x.font = '13px "Helvetica Neue",sans-serif'; x.textAlign = 'center'; x.fillText(`0° … ${num(angles.at(-1), angles.at(-1) % 1 ? 1 : 0)}°`, w / 2, 158); }
}
/** Переріз проби поверх контуру за кресленням */
export function drawCheck(cv, nom, sp, final) {
  const [x, w] = fit(cv, 200), k = Math.min(4.6, (w - 40) / (68 * nom.web / 60)), X = v => w / 2 + v * k, Y = v => 184 - v * k; trace(x, outline(sp, final), X, Y); x.fillStyle = '#e07b33'; x.fill(); trace(x, outline(nom, 90), X, Y); x.strokeStyle = '#dfe8e6'; x.lineWidth = 1.6; x.setLineDash([6, 4]); x.stroke(); x.setLineDash([]);
}
