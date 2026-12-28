// Екран переїзду між регіонами: карта України й вантажівка, що нею їде. Повертає рядок HTML; без DOM, без THREE.
// Поки будується новий світ, сторінка на 2–5 с завмирає. Рухається лише transform окремого шару: його веде відеокарта, тож вантажівка їде й тоді.
import { SITE_CITY, mapSvg, pt } from './bigmap.js';
const BOX = [-10, -5, 1235, 835], ZOOM = 1.7;          // viewBox карти й на скільки наблизити
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
/** title – готовий заголовок; from, to – двори біля виїзду й в'їзду; map – built, courses і goal, як у mapSvg; text – (об'єкт мов) → рядок */
export function crossingSheet({ title, from, to, map = {} }, text) {
  const head = `<h1>${esc(title)}</h1>`; if (!SITE_CITY[from] || !SITE_CITY[to]) return `<div class="sheet">${head}</div>`;
  const a = pt(SITE_CITY[from]), b = pt(SITE_CITY[to]), w = BOX[2] / ZOOM, h = BOX[3] / ZOOM, fit = (v, lo, size, part) => Math.round(Math.min(lo + size - part, Math.max(lo, v - part / 2)));
  const x0 = fit((a[0] + b[0]) / 2, BOX[0], BOX[2], w), y0 = fit((a[1] + b[1]) / 2, BOX[1], BOX[3], h), at = p => [(p[0] - x0) / w * 100, (p[1] - y0) / h * 100].map(v => v.toFixed(2) + '%');
  const svg = mapSvg(text, map).replace(/viewBox="[^"]*"/, `viewBox="${x0} ${y0} ${w.toFixed(1)} ${h.toFixed(1)}"`), [ax, ay] = at(a), [bx, by] = at(b);
  return `<div class="sheet menu map">${head}<div class="map"><div class="trek">${svg}<i style="--ax:${ax};--ay:${ay};--bx:${bx};--by:${by}"><b></b></i></div></div></div>`;
}
