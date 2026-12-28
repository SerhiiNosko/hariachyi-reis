// Рисунки прокатного цеху: валки перед проходом (полотно пульта), таблиця проходів, креслення штаби.
import { num, esc } from '../../ui.js';
import { glowCss } from '../../build.js';
import { L } from '../../i18n.js';
import { P, R } from './texts.js';

const FONT = '"Bahnschrift","Helvetica Neue","Segoe UI",system-ui,sans-serif';
/** o: { h0, dh, D, T, bite, grip } – мм, °C, ° . Валки, метал і два кути, які треба порівняти */
export function drawGap(cv, o, h = 168) {
  const w = cv.clientWidth || 350, q = Math.min(2, window.devicePixelRatio || 1); if (cv.width !== Math.round(w * q) || cv.height !== Math.round(h * q)) { cv.width = Math.round(w * q); cv.height = Math.round(h * q); cv.style.height = h + 'px'; } const x = cv.getContext('2d'); x.setTransform(q, 0, 0, q, 0, 0); x.clearRect(0, 0, w, h); x.lineJoin = x.lineCap = 'round';
  const k = 0.74, r = o.D / 2 * k, cx = w * 0.7, cy = h / 2, hi = o.h0 / 2 * k, ho = (o.h0 - o.dh) / 2 * k, a = o.bite * Math.PI / 180, g = o.grip * Math.PI / 180, at = d => (d >= 0 ? ho : Math.min(hi, ho + r - Math.sqrt(Math.max(0, r * r - d * d))));
  const xe = cx - Math.sin(a) * r;
  for (const s of [-1, 1]) { const y = cy + s * (ho + r); x.beginPath(); x.arc(cx, y, r, 0, 7); x.fillStyle = '#3a4a4d'; x.fill(); x.strokeStyle = '#8fa39d'; x.lineWidth = 1.5; x.stroke(); }
  // кут від вертикалі: дуга захоплення – суцільна, межа тертя – штрихова
  const oy = cy - ho - r, ray = (t, c, d) => { x.strokeStyle = c; x.lineWidth = 2; x.setLineDash(d); x.beginPath(); x.moveTo(cx - Math.sin(t) * r * 0.62, oy + Math.cos(t) * r * 0.62); x.lineTo(cx - Math.sin(t) * r, oy + Math.cos(t) * r); x.stroke(); x.setLineDash([]); };
  x.save(); x.beginPath(); x.arc(cx, oy, r, 0, 7); x.clip(); x.fillStyle = 'rgba(232,112,42,.30)'; x.beginPath(); x.moveTo(cx, oy); x.arc(cx, oy, r, Math.PI / 2, Math.PI / 2 + a); x.closePath(); x.fill(); x.restore(); ray(0, '#8fa39d', [2, 5]); ray(a, '#e8702a', []); ray(g, '#4aa3df', [6, 5]);
  x.beginPath(); for (let i = 0; i <= 80; i++) { const X = xe * i / 80; x.lineTo(X, cy - at(X - cx)); } for (let i = 80; i >= 0; i--) { const X = xe * i / 80; x.lineTo(X, cy + at(X - cx)); } x.closePath(); x.fillStyle = glowCss(o.T); x.fill();
  x.setLineDash([4, 5]); x.strokeStyle = '#8fa39d'; x.lineWidth = 1.2; x.beginPath(); for (const s of [-1, 1]) { for (let i = 0; i <= 20; i++) { const X = xe + (cx - xe) * i / 20; i ? x.lineTo(X, cy + s * at(X - cx)) : x.moveTo(X, cy + s * at(X - cx)); } x.lineTo(w, cy + s * ho); } x.stroke(); x.setLineDash([]);
  const t = (s, X, Y, c, z, al = 'left', b = 600) => { x.fillStyle = c; x.font = `${b} ${z}px ${FONT}`; x.textAlign = al; x.fillText(s, X, Y); };
  const thin = hi < 9; t(`${num(o.h0)}`, 12, thin ? cy - hi - 5 : cy + 6, thin ? '#eef2ea' : '#2a1206', 17);   // на тонкій штабі число стоїть над нею
  t(`${num(o.h0 - o.dh)}`, w - 10, cy - ho - 8, '#eef2ea', 17, 'right');
  t(L(P.biteA), 12, 18, '#b4c3bc', 13, 'left', 400); t(`${num(o.bite, 1)}°`, 12, 38, '#ff9254', 18); t(L(P.gripA), 12, h - 28, '#b4c3bc', 13, 'left', 400); t(`${num(o.grip, 1)}°`, 12, h - 9, '#6bb8ee', 18);
}

/** Таблиця проходів: смужка під числом – частка межі кліті. rows – проходи моделі, lim – { Fmax, Pmax }, fail – номер невдалого */
export function passTable(rows, lim, fail = 0) {
  const cell = (v, max, s) => { const k = Math.min(1, v / max), c = v > max ? '#ff6b4a' : k > 0.9 ? '#e0a800' : '#5d9c86'; return `<td style="background:linear-gradient(90deg,${c} ${(k * 100).toFixed(0)}%,rgba(120,145,138,.32) 0) no-repeat 0 100%/100% 3px">${s}</td>`; };
  const none = r => fail === r.i && r.bite > 1;       // валки ковзали: сили й потужності прокатки не було
  return `<tr><th>${esc(L(P.n))}</th><th>${esc(L(R.h))}</th><th>${esc(L(R.F))}</th><th>${esc(L(R.P))}</th><th>${esc(L(R.T))}</th></tr>` + rows.map(r => `<tr${fail === r.i ? ' class="bad"' : ''}><td>${r.i}</td><td>${num(r.hin)} → ${num(r.hout)}</td>${none(r) ? '<td>–</td><td>–</td>' : cell(r.F, lim.Fmax, num(r.F / 1e6, 2)) + cell(r.P, lim.Pmax, num(r.P / 1e3))}<td>${Math.round(r.T)}</td></tr>`).join('');
}

const STYLE = 'path{fill:none;stroke:#17324f;stroke-width:2.2;stroke-linejoin:round}.th{stroke-width:1}text{font:italic 17px "Helvetica Neue","Segoe UI",sans-serif;fill:#17324f}marker path{stroke:none;fill:#17324f}';
/** Креслення штаби: вид збоку з розривом і переріз */
export function barSvg(s) {
  const dim = (a, b, y, t) => `<path class="th" marker-start="url(#rfa)" marker-end="url(#rfa)" d="M${a} ${y}H${b}"/><text x="${(a + b) / 2}" y="${y - 7}" text-anchor="middle">${t}</text>`, w = 210, h = w * s.h1 / s.b1, y = 196;
  return `<svg viewBox="0 0 460 290" role="img" aria-label="${L(R.bar)}"><style>${STYLE}</style><defs><marker id="rfa" viewBox="0 0 10 10" refX="9.5" refY="5" markerWidth="8" markerHeight="8" orient="auto-start-reverse"><path d="M0 3L10 5L0 7z"/></marker><pattern id="rfh" width="6" height="6" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><path d="M0 0V6" stroke-width=".9"/></pattern></defs>
<path d="M196 56H50V72H196M264 56H410V72H264"/><path class="th" d="M196 50Q188 58 196 64T196 78M264 50Q256 58 264 64T264 78"/><path class="th" d="M50 78V112M410 78V112"/>${dim(50, 410, 106, s.L1)}
<path d="M125 ${y}h${w}v${h.toFixed(1)}h${-w}z" style="fill:url(#rfh)"/><path class="th" d="M125 ${y + h + 4}V${y + h + 44}M${125 + w} ${y + h + 4}V${y + h + 44}M${125 + w + 4} ${y}H${125 + w + 52}M${125 + w + 4} ${y + h}H${125 + w + 52}"/>${dim(125, 125 + w, y + h + 38, s.b1)}
<path class="th" marker-end="url(#rfa)" d="M${125 + w + 42} ${y - 30}V${y}"/><path class="th" marker-end="url(#rfa)" d="M${125 + w + 42} ${y + h + 30}V${y + h}"/><text x="${125 + w + 52}" y="${y - 14}">${s.h1}</text></svg>`;
}
