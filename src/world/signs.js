// Обличчя дорожніх знаків (за зразком ДСТУ 4100): усе намальовано кодом в один атлас.
import * as THREE from 'three';
import { U, worldMat } from './shared.js';
const RED = '#c8141d', BLUE = '#1450a0', F = '"Arial Narrow", Arial, "Helvetica Neue", sans-serif';

/** Щити: великий напис (| – новий рядок), малий напис, тло, літери, смуга, малюнок. Спершу жарти, далі факти про обробку тиском */
export const JOKES = 8, FACTS = 8;
const BOARDS = [
  ['ПРИСТЕБНИСЬ|САМ', 'І вантаж теж: ремені – на кожен рулон', '#f3b61f', '#17191c', '#17191c', 'belt'],
  ['КУЙ, ПОКИ|ГАРЯЧЕ', 'А їдь – поки не спиш. Втомився – зупинись', '#7d1f17', '#fff3dc', '#f0a13a', 'anvil'],
  ['МЕТАЛ ГНЕТЬСЯ,|ПДР – НІ', 'Тримай швидкість за знаком', '#12406e', '#ffffff', '#ffd23c', 'gauge'],
  ['ШУКАЄМО|КОВАЛЯ', 'Характер гартуємо на місці', '#23282d', '#f4f1ea', '#e8622c', 'hammer'],
  ['БОРЩ НЕ|ОБГАНЯЄ', 'І ти на підйомі не поспішай', '#efe6d2', '#8e1c22', '#8e1c22', 'bowl'],
  ['ТЕБЕ ЧЕКАЮТЬ|УДОМА', 'Їдь так, щоб доїхати', '#2f6b4a', '#ffffff', '#f3d34a', 'home'],
  ['40 ТОНН|НЕ СПИНИШ РАПТОМ', 'Тримай відстань', '#e9edf0', '#16324f', '#c8141d', 'truck'],
  ['СОНЯШНИК|ГРІЄ КРАЩЕ', 'Олія першого віджиму від сусіда через поле', '#2b6fb0', '#ffffff', '#ffcc2e', 'flower'],
  ['ТИСК|НЕ ЗРІЗУЄ', 'Він змінює форму металу. Стружки немає', '#24505c', '#ffffff', '#f2b134', 'squeeze'],
  ['ТЬМЯНИЙ?|ГРІЙ ЗНОВУ', 'Жовтий метал кується легко, темно-червоний уже ні', '#2a1b18', '#ffe7c2', '#ff9a2e', 'heat'],
  ['МОНЕТА –|ЦЕ ШТАМПУВАННЯ', 'Малюнок карбують тиском, без нагріву', '#e8e3d3', '#3a3222', '#b98a1e', 'coin'],
  ['БЛЯШАНКА|БЕЗ ШВА', 'Дно і стінку витягли з одного кружка', '#1e7a6d', '#ffffff', '#ffd84d', 'can'],
  ['РЕЙКА|З-ПІД ВАЛКІВ', 'Прокатка: з кожним проходом довша', '#3b4148', '#ffffff', '#ff8a3c', 'rolls'],
  ['ДРІТ|ТЯГНУТЬ', 'Крізь отвір, тонший за нього самого', '#f0ece2', '#1f3a57', '#c4551d', 'wire'],
  ['ЯК ПАСТА|З ТЮБИКА', 'Так пресують алюмінієвий профіль', '#cfe3ee', '#173a54', '#1f6fa8', 'tube'],
  ['РОЗІГНИ|СКРІПКУ', 'На згині метал уже міцніший. Це зміцнення', '#6b2f52', '#ffffff', '#ffd166', 'clip']
];
/** Що написано на n-му щиті для напрямку dir: жарт і факт чергуються, в одному напрямку жоден не повторюється (до 16 щитів); на двох боках щита написи різні */
export const boardFace = (n, dir) => { const k = (n >> 1) + (dir > 0 ? 0 : 5), fact = (n % 2 === 1) === (dir > 0); return fact ? JOKES + k % FACTS : k % JOKES; };
const disc = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }, path = (c, p, f) => { c.fillStyle = f; c.beginPath(); p.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.closePath(); c.fill(); };
/** Малюнки щитів: центр – (0, 0), розмах ± 78 */
const ICONS = {
  belt: (c, f, a) => { disc(c, 0, -46, 24, f); c.fillStyle = f; c.beginPath(); c.roundRect(-44, -16, 88, 92, 22); c.fill(); c.strokeStyle = '#f3b61f'; c.lineWidth = 13; c.beginPath(); c.moveTo(-34, -12); c.lineTo(40, 62); c.stroke(); },
  anvil: (c, f, a) => { path(c, [[-78, -26], [70, -26], [70, 0], [34, 12], [26, 40], [46, 58], [46, 72], [-40, 72], [-40, 58], [-20, 40], [-26, 10], [-56, 2]], f); path(c, [[-20, -40], [44, -40], [44, -30], [-20, -30]], a); },
  gauge: (c, f, a) => { c.lineCap = 'round'; c.strokeStyle = f; c.lineWidth = 13; c.beginPath(); c.arc(0, 26, 66, Math.PI * 0.95, Math.PI * 2.05); c.stroke(); for (let i = 0; i < 7; i++) { const t = Math.PI * (1 + i / 6); c.lineWidth = 6; c.beginPath(); c.moveTo(Math.cos(t) * 44, 26 + Math.sin(t) * 44); c.lineTo(Math.cos(t) * 52, 26 + Math.sin(t) * 52); c.stroke(); } c.strokeStyle = a; c.lineWidth = 10; c.beginPath(); c.moveTo(0, 26); c.lineTo(-24, -14); c.stroke(); disc(c, 0, 26, 13, a); },
  hammer: (c, f, a) => { c.save(); c.rotate(-0.7); c.fillStyle = f; c.fillRect(-7, -30, 14, 108); c.fillStyle = a; c.beginPath(); c.roundRect(-52, -66, 104, 42, 6); c.fill(); c.restore(); },
  bowl: (c, f, a) => { c.fillStyle = f; c.beginPath(); c.arc(0, 6, 70, 0, Math.PI); c.fill(); c.fillRect(-28, 70, 56, 9); c.strokeStyle = f; c.lineWidth = 7; for (const x of [-28, 0, 28]) { c.beginPath(); c.moveTo(x, -8); c.quadraticCurveTo(x + 14, -26, x, -42); c.quadraticCurveTo(x - 14, -56, x, -72); c.stroke(); } },
  home: (c, f, a) => { path(c, [[-76, 0], [0, -66], [76, 0]], a); c.fillStyle = f; c.fillRect(-52, 0, 104, 72); c.fillStyle = a; c.fillRect(-14, 28, 28, 44); c.fillRect(24, 16, 18, 18); c.fillRect(-42, 16, 18, 18); },
  truck: (c, f, a) => { c.fillStyle = f; c.fillRect(-78, -38, 100, 72); c.fillStyle = a; c.beginPath(); c.roundRect(28, -18, 48, 52, 8); c.fill(); c.fillStyle = '#e9edf0'; c.fillRect(50, -8, 20, 18); for (const x of [-56, -28, 50]) { disc(c, x, 40, 16, '#16181a'); disc(c, x, 40, 6, '#c9ced2'); } },
  flower: (c, f, a) => { for (let i = 0; i < 14; i++) { c.save(); c.rotate(i / 14 * 6.283); c.fillStyle = a; c.beginPath(); c.ellipse(0, -52, 12, 27, 0, 0, 7); c.fill(); c.restore(); } disc(c, 0, 0, 34, '#5a3413'); },
  // плити преса стискають заготовку: вона нижча й ширша
  squeeze: (c, f, a) => { c.fillStyle = f; c.fillRect(-66, -76, 132, 24); c.fillRect(-66, 52, 132, 24); c.fillStyle = a; c.beginPath(); c.moveTo(-44, -20); c.lineTo(44, -20); c.quadraticCurveTo(66, 16, 44, 52); c.lineTo(-44, 52); c.quadraticCurveTo(-66, 16, -44, -20); c.fill(); for (const x of [-40, 0, 40]) path(c, [[x - 5, -52], [x + 5, -52], [x + 5, -40], [x + 12, -40], [x, -25], [x - 12, -40], [x - 5, -40]], f); },
  // пруток: від жовтого до темно-червоного
  heat: (c, f, a) => { ['#ffe07a', '#ffb23c', '#f4702a', '#b52a1c', '#5e1712'].forEach((q, i) => { c.fillStyle = q; c.fillRect(-76 + i * 31, -14, 32, 42); }); c.strokeStyle = a; c.lineWidth = 7; c.lineCap = 'round'; for (const x of [-60, -30, 0]) { c.beginPath(); c.moveTo(x, -26); c.quadraticCurveTo(x + 12, -40, x, -52); c.quadraticCurveTo(x - 12, -64, x, -76); c.stroke(); } },
  coin: (c, f, a) => { disc(c, 0, 0, 74, a); c.strokeStyle = f; c.lineWidth = 5; c.beginPath(); c.arc(0, 0, 60, 0, 7); c.stroke(); for (let i = 0; i < 36; i++) { const t = i / 36 * 6.283; c.lineWidth = 3; c.beginPath(); c.moveTo(Math.cos(t) * 67, Math.sin(t) * 67); c.lineTo(Math.cos(t) * 74, Math.sin(t) * 74); c.stroke(); } c.fillStyle = f; c.font = `800 84px ${F}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('1', 0, 5); },
  can: (c, f, a) => { c.fillStyle = a; c.fillRect(-42, -52, 84, 108); c.beginPath(); c.ellipse(0, 56, 42, 14, 0, 0, 7); c.fill(); c.fillStyle = f; c.beginPath(); c.ellipse(0, -52, 42, 14, 0, 0, 7); c.fill(); c.fillRect(-42, -14, 84, 34); disc(c, 0, -53, 7, a); },
  // два валки й розкат, що за ними тонший і довший
  rolls: (c, f, a) => { c.fillStyle = a; c.fillRect(-78, -17, 72, 34); c.fillRect(0, -8, 78, 16); for (const y of [-45, 45]) { disc(c, 0, y, 35, f); disc(c, 0, y, 9, a); } },
  // дріт крізь волоку: ліворуч товстий, праворуч тонкий
  wire: (c, f, a) => { c.fillStyle = a; c.fillRect(-78, -15, 78, 30); c.fillRect(0, -6, 56, 12); path(c, [[52, -20], [80, 0], [52, 20]], a); path(c, [[-24, -70], [26, -70], [26, -7], [4, -7], [-24, -17]], f); path(c, [[-24, 70], [26, 70], [26, 7], [4, 7], [-24, 17]], f); },
  tube: (c, f, a) => { c.save(); c.rotate(-0.5); path(c, [[-80, -36], [22, -30], [22, 30], [-80, 36]], a); c.fillStyle = f; c.fillRect(-86, -40, 12, 80); c.fillRect(22, -15, 20, 30); c.fillStyle = f; c.beginPath(); c.roundRect(42, -9, 44, 18, 9); c.fill(); c.restore(); },
  clip: (c, f, a) => { c.strokeStyle = a; c.lineWidth = 11; c.lineCap = c.lineJoin = 'round'; c.save(); c.rotate(0.5); c.beginPath(); c.moveTo(26, -34); c.lineTo(26, 46); c.arc(0, 46, 26, 0, Math.PI); c.lineTo(-26, -44); c.arc(-7, -44, 19, Math.PI, 0); c.lineTo(12, 34); c.arc(0, 34, 12, 0, Math.PI); c.lineTo(-12, -24); c.stroke(); c.restore(); }
};

export function createSignAtlas() {
  const W = 2048, H = 3840, cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d'), map = new Map(), shelves = []; let y = 4;
  const cell = (key, w0, h0, fn) => { if (map.has(key)) return map.get(key); const k = w0 === 560 ? 0.59 : key.startsWith('bb') ? 0.6 : w0 > 250 ? 0.7 : 0.8, w = Math.round(w0 * k), h = Math.round(h0 * k); // 0,59: вказівників стає рівно шість у ряд. Найтісніша полиця, де вистачає місця; якщо немає – нова
    let q = null; for (const t of shelves) if (t.h >= h && t.h <= h * 1.9 + 6 && t.x + w + 8 <= W && (!q || t.h < q.h)) q = t; if (!q) { if (y + h > H) throw new Error('Атлас знаків переповнено'); shelves.push(q = { x: 4, y, h }); y += h + 8; } const x = q.x, y0 = q.y; c.save(); c.translate(x, y0); c.beginPath(); c.rect(-1, -1, w + 2, h + 2); c.clip(); c.scale(w / w0, h / h0); fn(w0, h0); c.restore(); const r = { u0: x / W, u1: (x + w) / W, v0: 1 - (y0 + h) / H, v1: 1 - y0 / H, a: w / h }; q.x += w + 8; map.set(key, r); return r; };
  const text = (s, px, py, size, col, max, al = 'center', wt = 700) => { c.fillStyle = col; c.textAlign = al; c.textBaseline = 'middle'; c.font = `${wt} ${size}px ${F}`; const w = c.measureText(s).width; if (max && w > max) c.font = `${wt} ${size * max / w}px ${F}`; c.fillText(s, px, py); };
  const poly = (p, col) => { c.fillStyle = col; c.beginPath(); p.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.closePath(); c.fill(); };
  const round = (w, h, r, col, inset = 0) => { c.fillStyle = col; c.beginPath(); c.roundRect(inset, inset, w - 2 * inset, h - 2 * inset, r); c.fill(); };
  const S = 192, circle = inner => cell.bind(null)(inner.key, S, S, () => { c.fillStyle = '#fff'; c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 1, 0, 7); c.fill(); c.strokeStyle = RED; c.lineWidth = 21; c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 13, 0, 7); c.stroke(); inner.draw(); });
  const triangle = (key, draw) => cell(key, S, S * 0.88, (w, h) => { const t = i => [[w / 2, i * 1.9 + 2], [w - i * 1.75 - 2, h - i - 2], [i * 1.75 + 2, h - i - 2]]; c.lineJoin = 'round'; c.fillStyle = c.strokeStyle = RED; c.lineWidth = 8; const p = t(5); c.beginPath(); p.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.closePath(); c.fill(); c.stroke(); poly(t(19), '#fff'); draw(w, h); });
  const man = (px, py, k, col) => { c.save(); c.translate(px, py); c.scale(k, k); c.strokeStyle = c.fillStyle = col; c.lineCap = 'round'; c.lineWidth = 7; c.beginPath(); c.arc(2, -34, 6.5, 0, 7); c.fill(); for (const p of [[[0, -24], [0, -4]], [[0, -4], [12, 8], [14, 24]], [[0, -4], [-9, 10], [-18, 22]], [[0, -21], [13, -12], [20, -4]], [[0, -21], [-12, -14], [-17, -4]]]) { c.beginPath(); p.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.stroke(); } c.restore(); };
  const curve = d => (w, h) => { c.save(); if (d < 0) { c.translate(w, 0); c.scale(-1, 1); } c.strokeStyle = '#111'; c.lineWidth = 15; c.beginPath(); c.moveTo(w * 0.42, h * 0.84); c.lineTo(w * 0.42, h * 0.64); c.quadraticCurveTo(w * 0.42, h * 0.52, w * 0.55, h * 0.46); c.stroke(); poly([[w * 0.5, h * 0.36], [w * 0.67, h * 0.38], [w * 0.58, h * 0.54]], '#111'); c.restore(); };
  /** Три стрілки по колу проти годинникової */
  const whirl = (x0, y0, r, w, col) => { c.strokeStyle = col; c.lineWidth = w; c.lineCap = 'butt'; for (let i = 0; i < 3; i++) { const a = i / 3 * 2 * Math.PI + 0.35, e = a - 1.35; c.beginPath(); c.arc(x0, y0, r, a, e, true); c.stroke(); const px = x0 + Math.cos(e) * r, py = y0 + Math.sin(e) * r, tx = Math.sin(e), ty = -Math.cos(e), nx = Math.cos(e), ny = Math.sin(e), k = w * 1.25; poly([[px + nx * k, py + ny * k], [px - nx * k, py - ny * k], [px + tx * k * 1.7, py + ty * k * 1.7]], col); } };
  const board = (key, w, h, bg, fg, draw) => cell(key, w, h, () => { round(w, h, 14, fg); round(w, h, 11, bg, 5); draw(w, h); });
  /** Мазок «кошачкою»: крапля завдовжки l під кутом a від вертикалі */
  const stroke = (x, y0, a, l, w, col) => { c.save(); c.translate(x, y0); c.rotate(a); c.fillStyle = col; c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(w, -l * 0.35, w * 0.8, -l * 0.85, 0, -l); c.bezierCurveTo(-w * 0.35, -l * 0.7, -w * 0.5, -l * 0.3, 0, 0); c.fill(); c.restore(); };
  const LEAF = ['#2f6b34', '#4f9440', '#8bb33a'], bloom = (x, y0, r, warm) => { const P = warm ? ['#c8241f', '#ef6a2a', '#f7c33c'] : ['#1f4f9e', '#3f86cf', '#f2d24a']; for (const [n, q, w, k] of [[14, 1, 0.24, 0], [11, 0.72, 0.2, 1], [8, 0.44, 0.15, 2]]) for (let i = 0; i < n; i++) stroke(x, y0, i / n * 2 * Math.PI + k * 0.2, r * q, r * w, P[k]); c.fillStyle = '#5a2414'; c.beginPath(); c.arc(x, y0, r * 0.13, 0, 7); c.fill(); };
  const berries = (x, y0, k) => { for (const [a, d] of [[0, 0], [15, 6], [-15, 6], [7, -13], [-8, -13], [0, 17]]) { c.fillStyle = '#c8241f'; c.beginPath(); c.arc(x + a * k, y0 + d * k, 8 * k, 0, 7); c.fill(); c.fillStyle = '#ffd9c8'; c.beginPath(); c.arc(x + (a - 2) * k, y0 + (d - 2) * k, 2.2 * k, 0, 7); c.fill(); } };
  /** «Цибулька»: бутон із вкладених дуг і гребінця мазків; e – 1 униз, −1 угору */
  const bud = (x, y0, e, warm) => { c.save(); c.translate(x, y0); if (e > 0) c.rotate(Math.PI); (warm ? ['#c8241f', '#ef6a2a', '#f7c33c'] : ['#d9471f', '#f3a02c', '#fbe08a']).forEach((q, i) => { c.fillStyle = q; c.beginPath(); c.arc(0, 0, 30 - i * 9, 0, Math.PI); c.fill(); }); for (let i = -2; i <= 2; i++) stroke(i * 9, 2, i * 0.22, 30, 7, i % 2 ? '#f3a02c' : '#c8241f'); c.restore(); };
  /** Фарба на стіні, а не світловідбивна плівка: прозорість 0,8 вимикає нічне світіння знака (див. fEmit) */
  const matte = (w, h) => { c.save(); c.globalCompositeOperation = 'destination-out'; c.fillStyle = 'rgba(0,0,0,.2)'; c.fillRect(0, 0, w, h); c.restore(); };
  const face = {
    limit: n => circle({ key: 'l' + n, draw: () => text(String(n), S / 2, S / 2 + 6, 104, '#111', 118) }),
    /** 3.18 «Рух транспортних засобів, висота яких перевищує … м, заборонено» */
    height: m => circle({ key: 'h' + m, draw: () => { text(String(m).replace('.', ',') + ' м', S / 2, S / 2 + 4, 58, '#111', 128); poly([[S / 2 - 19, 32], [S / 2 + 19, 32], [S / 2, 56]], '#111'); poly([[S / 2 - 19, S - 32], [S / 2 + 19, S - 32], [S / 2, S - 56]], '#111'); } }),
    /** 3.3 «Рух вантажних автомобілів заборонено» */
    noTrucks: () => circle({ key: 'nt', draw: () => { c.fillStyle = '#111'; c.fillRect(76, 66, 72, 42); c.beginPath(); c.moveTo(72, 108); c.lineTo(44, 108); c.lineTo(44, 92); c.lineTo(52, 76); c.lineTo(72, 76); c.closePath(); c.fill(); c.fillRect(44, 104, 104, 9); for (const x of [60, 116, 136]) { c.fillStyle = '#fff'; c.beginPath(); c.arc(x, 115, 12, 0, 7); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(x, 115, 9, 0, 7); c.fill(); } c.fillStyle = '#fff'; c.beginPath(); c.moveTo(50, 90); c.lineTo(55, 80); c.lineTo(66, 80); c.lineTo(66, 90); c.closePath(); c.fill(); } }),
    noPass: () => circle({ key: 'np', draw: () => { const car = (px, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(px, 84, 42, 34, 6); c.fill(); c.beginPath(); c.roundRect(px + 6, 66, 30, 24, 7); c.fill(); c.fillRect(px + 3, 114, 9, 12); c.fillRect(px + 30, 114, 9, 12); }; car(48, RED); car(102, '#111'); } }),
    /** 3.26 «Кінець заборони обгону»: ті самі дві машини сірим, навскіс чорна смуга */
    noPassEnd: () => cell('npe', S, S, () => { c.fillStyle = '#4a4d50'; c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 1, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 6, 0, 7); c.fill(); for (const px of [48, 102]) { c.fillStyle = '#9b9fa2'; c.beginPath(); c.roundRect(px, 84, 42, 34, 6); c.fill(); c.beginPath(); c.roundRect(px + 6, 66, 30, 24, 7); c.fill(); c.fillRect(px + 3, 114, 9, 12); c.fillRect(px + 30, 114, 9, 12); } c.save(); c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 6, 0, 7); c.clip(); c.translate(S / 2, S / 2); c.rotate(-Math.PI / 4); c.fillStyle = '#111'; for (const q of [-17, -5, 7]) c.fillRect(-S / 2, q, S, 7); c.restore(); }),
    /** 1.6 «Крутий підйом» (d > 0) і 1.7 «Крутий спуск»: клин і похил, % */
    slope: (d, pct) => triangle('sl' + Math.sign(d) + pct, (w, h) => { const x = d > 0 ? [0.25, 0.75] : [0.75, 0.25]; poly([[w * x[0], h * 0.86], [w * x[1], h * 0.86], [w * x[1], h * 0.63]], '#111'); text(pct + ' %', w * 0.5, h * 0.52, 34, '#111', 62); }),
    /** 1.33 «Діти» */
    kids: () => triangle('kd', (w, h) => { const run = (x0, y0, k) => { c.save(); c.translate(x0, y0); c.scale(k, k); c.strokeStyle = c.fillStyle = '#111'; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.arc(-5, -35, 7.5, 0, 7); c.fill(); for (const [lw, p] of [[10, [[-2, -22], [3, -3]]], [7, [[3, -3], [-10, 7], [-9, 22]]], [7, [[3, -3], [13, 9], [25, 14]]], [5.5, [[-2, -21], [-14, -14], [-21, -20]]], [5.5, [[-2, -21], [9, -14], [17, -20]]]]) { c.lineWidth = lw; c.beginPath(); p.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.stroke(); } c.restore(); }; run(w * 0.41, h * 0.7, 0.86); run(w * 0.62, h * 0.74, 0.7); }),
    /** 5.42.1 «Місце для стоянки» */
    park: () => cell('pk', S, S, () => { round(S, S, 14, '#fff'); round(S, S, 11, BLUE, 5); text('P', S / 2 + 2, S / 2 + 8, 150, '#fff', 0, 'center', 800); }),
    /** 7.2.1 «Зона дії»: довжина ділянки між двома стрілками */
    span: m => board('sp' + m, 220, 96, '#fff', '#111', (w, h) => { text(m + ' м', w / 2, h / 2 + 3, 46, '#111', w - 84); for (const x of [24, w - 24]) { c.fillStyle = '#111'; c.fillRect(x - 3, 30, 6, h - 46); poly([[x - 11, 34], [x + 11, 34], [x, 13]], '#111'); } }),
    bend: d => triangle('b' + Math.sign(d), curve(-Math.sign(d))),
    /** 1.3.1 і 1.3.2 «Декілька поворотів»: d > 0 – перший праворуч */
    bends: d => triangle('bs' + Math.sign(d), (w, h) => { c.save(); if (d < 0) { c.translate(w, 0); c.scale(-1, 1); } c.strokeStyle = '#111'; c.lineWidth = 14; c.lineJoin = 'round'; c.beginPath(); [[0.42, 0.86], [0.42, 0.74], [0.58, 0.64], [0.44, 0.52], [0.5, 0.42]].forEach(([a, b], i) => i ? c.lineTo(w * a, h * b) : c.moveTo(w * a, h * b)); c.stroke(); poly([[w * 0.41, h * 0.42], [w * 0.6, h * 0.46], [w * 0.55, h * 0.29]], '#111'); c.restore(); }),
    /** 1.35 «Перегін худоби» і 1.36 «Дикі тварини» */
    cattle: () => triangle('ct', (w, h) => { c.save(); c.translate(w * 0.5, h * 0.68); c.fillStyle = c.strokeStyle = '#111'; c.beginPath(); c.roundRect(-27, -15, 50, 24, 7); c.fill(); for (const u of [-25, -16, 11, 18]) c.fillRect(u, 6, 5.5, 20); poly([[-24, -15], [-36, -23], [-46, -17], [-45, -9], [-35, -8], [-27, 2]], '#111'); c.lineWidth = 3.5; c.lineCap = 'round'; c.beginPath(); c.moveTo(-36, -22); c.quadraticCurveTo(-41, -28, -37, -32); c.moveTo(22, -12); c.quadraticCurveTo(30, -8, 28, 10); c.stroke(); c.beginPath(); c.arc(4, 9, 6, 0, 7); c.fill(); c.restore(); }),
    deer: () => triangle('dr', (w, h) => { c.save(); c.translate(w * 0.51, h * 0.66); c.rotate(0.24); c.fillStyle = c.strokeStyle = '#111'; c.lineCap = c.lineJoin = 'round'; poly([[-24, -10], [18, -12], [25, -4], [19, 6], [-6, 5], [-22, 5]], '#111'); poly([[-24, -10], [-31, -32], [-42, -30], [-43, -25], [-34, -21], [-29, 0], [-20, 4]], '#111'); c.lineWidth = 5; for (const p of [[[-20, 2], [-36, 8], [-41, 20]], [[-15, 3], [-28, 14], [-28, 25]], [[17, 2], [27, 13], [38, 15]], [[13, 3], [20, 16], [31, 23]]]) { c.beginPath(); p.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.stroke(); } c.lineWidth = 3; for (const p of [[[-33, -31], [-29, -41], [-34, -48]], [[-30, -40], [-22, -44]], [[-31, -36], [-24, -37]]]) { c.beginPath(); p.forEach(([a, b], i) => i ? c.lineTo(a, b) : c.moveTo(a, b)); c.stroke(); } c.restore(); }),
    /** 5.29 «Місце для розвороту» (до 2021 року – 5.26) */
    turnBack: () => cell('tb', S, S, () => { round(S, S, 14, '#fff'); round(S, S, 11, BLUE, 5); c.strokeStyle = '#fff'; c.lineWidth = 23; c.lineCap = 'butt'; c.beginPath(); c.moveTo(130, 164); c.lineTo(130, 78); c.arc(96, 78, 34, 0, Math.PI, true); c.lineTo(62, 112); c.stroke(); poly([[34, 106], [90, 106], [62, 150]], '#fff'); }),
    /** 7.1.1 «Відстань до об'єкта» */
    ahead: m => board('ah' + m, 176, 88, '#fff', '#111', (w, h) => text(m + ' м', w / 2, h / 2 + 3, 54, '#111', w - 24)),
    /** 1.12 «Вибоїна» */
    pothole: () => triangle('ph', (w, h) => { c.lineWidth = 11; c.lineCap = 'butt'; c.lineJoin = 'round'; c.strokeStyle = '#111'; c.beginPath(); c.moveTo(w * 0.24, h * 0.7); c.lineTo(w * 0.37, h * 0.7); c.bezierCurveTo(w * 0.42, h * 0.7, w * 0.41, h * 0.84, w * 0.5, h * 0.84); c.bezierCurveTo(w * 0.59, h * 0.84, w * 0.58, h * 0.7, w * 0.63, h * 0.7); c.lineTo(w * 0.76, h * 0.7); c.stroke(); }),
    lightAhead: () => triangle('la', (w, h) => ['#d9161f', '#f2b600', '#1a9b46'].forEach((k, i) => { c.fillStyle = k; c.beginPath(); c.arc(w / 2, h * (0.43 + i * 0.185), 12.5, 0, 7); c.fill(); })),
    walkAhead: () => triangle('wa', (w, h) => { man(w / 2, h * 0.66, 0.82, '#111'); }),
    side: d => triangle('sd' + d, (w, h) => { poly([[w / 2 - 9, h * 0.86], [w / 2 - 9, h * 0.44], [w / 2 - 17, h * 0.44], [w / 2, h * 0.27], [w / 2 + 17, h * 0.44], [w / 2 + 9, h * 0.44], [w / 2 + 9, h * 0.86]], '#111'); c.fillStyle = '#111'; if (d >= 0) c.fillRect(w / 2, h * 0.6, 38, 8); if (d <= 0) c.fillRect(w / 2 - 38, h * 0.6, 38, 8); }),
    giveWay: () => cell('gw', S, S * 0.88, (w, h) => { poly([[2, 2], [w - 2, 2], [w / 2, h - 2]], RED); poly([[33, 20], [w - 33, 20], [w / 2, h - 38]], '#fff'); }),
    main: () => cell('mr', S, S, () => { poly([[S / 2, 2], [S - 2, S / 2], [S / 2, S - 2], [2, S / 2]], '#fff'); poly([[S / 2, 10], [S - 10, S / 2], [S / 2, S - 10], [10, S / 2]], '#111'); poly([[S / 2, 15], [S - 15, S / 2], [S / 2, S - 15], [15, S / 2]], '#fff'); poly([[S / 2, 42], [S - 42, S / 2], [S / 2, S - 42], [42, S / 2]], '#f4b400'); }),
    /** 7.8 «Напрямок головної дороги»: from, to – сторони головної (S – знизу, W, N, E), rest – сторони другорядних */
    priority: (from, to, rest = []) => cell('pr' + from + to + rest.join(''), S, S, () => { round(S, S, 14, '#fff'); round(S, S, 11, '#111', 5); round(S, S, 9, '#fff', 9); const E = { S: [S / 2, S - 30], N: [S / 2, 30], W: [30, S / 2], E: [S - 30, S / 2] }, m = [S / 2, S / 2]; c.strokeStyle = '#111'; c.lineCap = 'butt'; c.lineJoin = 'round'; c.lineWidth = 9; for (const q of rest) { c.beginPath(); c.moveTo(...E[q]); c.lineTo(...m); c.stroke(); } c.lineWidth = 25; c.beginPath(); c.moveTo(...E[from]); c.lineTo(...m); c.lineTo(...E[to]); c.stroke(); }),
    /** 4.10 «Круговий рух» і 1.19 «Перехрещення з рухом по колу» */
    round: () => cell('rd', S, S, () => { c.fillStyle = '#fff'; c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 1, 0, 7); c.fill(); c.fillStyle = BLUE; c.beginPath(); c.arc(S / 2, S / 2, S / 2 - 7, 0, 7); c.fill(); whirl(S / 2, S / 2, 48, 15, '#fff'); }),
    roundAhead: () => triangle('ra', (w, h) => whirl(w / 2, h * 0.64, 27, 9, '#111')),
    walk: () => cell('wk', S, S, () => { round(S, S, 14, '#fff'); round(S, S, 11, BLUE, 5); poly([[S / 2, 22], [S - 22, S - 26], [22, S - 26]], '#fff'); man(S / 2, S * 0.63, 1.05, '#111'); }),
    bus: () => cell('bs', 144, 208, (w, h) => { round(w, h, 12, '#fff'); round(w, h, 9, BLUE, 5); c.fillStyle = '#fff'; c.fillRect(22, 50, 100, 106); c.fillStyle = '#111'; c.beginPath(); c.roundRect(34, 66, 76, 66, 8); c.fill(); c.fillStyle = '#fff'; c.fillRect(42, 74, 60, 26); c.fillStyle = '#111'; c.fillRect(42, 130, 14, 14); c.fillRect(88, 130, 14, 14); c.fillStyle = '#fff'; for (const q of [50, 94]) { c.beginPath(); c.arc(q, 116, 5, 0, 7); c.fill(); } }),
    chevron: d => cell('ch' + Math.sign(d), 300, 104, (w, h) => { round(w, h, 8, RED); c.save(); if (d > 0) { c.translate(w, 0); c.scale(-1, 1); } for (let i = 0; i < 3; i++) { const q = 26 + i * 92; poly([[q, 8], [q + 40, 8], [q + 84, h / 2], [q + 40, h - 8], [q, h - 8], [q + 44, h / 2]], '#fff'); } c.restore(); }),
    town: (name, end) => cell((end ? 'e' : 't') + name.uk, Math.max(300, 90 + name.uk.length * 46), 128, (w, h) => { round(w, h, 12, '#111'); round(w, h, 9, '#f6f6f2', 5); text(name.uk, w / 2, h * 0.41, 66, '#111', w - 40); text(name.en, w / 2, h * 0.79, 27, '#111', w - 40, 'center', 400); if (end) { c.strokeStyle = RED; c.lineWidth = 11; c.beginPath(); c.moveTo(14, h - 14); c.lineTo(w - 14, 14); c.stroke(); } }),
    river: n => board('rv' + n.uk, 300, 116, BLUE, '#fff', (w, h) => { text('р. ' + n.uk, w / 2, h * 0.41, 54, '#fff', w - 34); text(n.en, w / 2, h * 0.78, 26, '#fff', w - 40, 'center', 400); }),
    km: n => board('km' + n, 88, 72, BLUE, '#fff', (w, h) => text(String(n), w / 2, h / 2 + 3, 48, '#fff', 68)),
    label: (str, bg, fg) => cell('L' + str, Math.max(200, 56 + str.length * 50), 104, (w, h) => { round(w, h, 8, bg); text(str, w / 2, h / 2 + 4, 74, fg, w - 28); }),
    /** Петриківський розпис, загальний стиль: хвиляста гілка з «цибульками», листям і калиною; малюнок стикується сам із собою. k – барви */
    mural: k => cell('bbm' + k, 900, 255, (w, h) => { c.fillStyle = '#fbf8ef'; c.fillRect(0, 0, w, h); c.fillStyle = '#c8322b'; c.fillRect(0, 6, w, 7); c.fillRect(0, h - 13, w, 7); const y = x => h / 2 + Math.sin(x / w * 2 * Math.PI) * 34; c.strokeStyle = LEAF[0]; c.lineWidth = 6; c.beginPath(); for (let x = -10; x <= w + 10; x += 10) c.lineTo(x, y(x)); c.stroke();
      for (let i = -1; i < 19; i++) { const x = i * w / 18, e = i % 2 ? 1 : -1; for (let j = 0; j < 5; j++) stroke(x + j * 7, y(x) + e * (4 + j * 9), e * (0.5 + j * 0.16), 40 - j * 5, 11, LEAF[(i + j + 2) % 3]); } for (const [u, r, a] of [[0.25, 62, 0], [0.75, 62, 1]]) bloom(w * u, h - y(w * u) + (a ? 18 : -18), r, a === k); for (const x of [0, w / 2, w]) berries(x, h / 2, 1); for (const [u, e] of [[0.42, 1], [0.58, -1], [0.08, -1], [0.92, 1]]) bud(w * u, h / 2 + e * 62, e, k); matte(900, 255); }),
    /** Букет півколом і квіти на темних дверях – для білої хати */
    bouquet: () => cell('bbq', 640, 306, (w, h) => { for (let i = 0; i < 13; i++) { const a = Math.PI * (i + 0.5) / 13; for (let j = 0; j < 4; j++) stroke(w / 2 - Math.cos(a) * (120 + j * 40), h - 6 - Math.sin(a) * (110 + j * 34), -Math.cos(a) * 1.1 + (j % 2 ? 0.5 : -0.5), 62, 14, LEAF[(i + j) % 3]); } bloom(w / 2, h - 96, 84, true); bloom(w / 2 - 170, h - 66, 56, false); bloom(w / 2 + 170, h - 66, 56, false); berries(w / 2 - 96, h - 190, 1.1); berries(w / 2 + 96, h - 190, 1.1); matte(640, 306); }),
    flowerDoor: () => cell('bbd', 183, 333, (w, h) => { c.scale(w / 300, h / 550); w = 300; h = 550; c.fillStyle = '#2a1d1c'; c.fillRect(0, 0, w, h); c.strokeStyle = LEAF[0]; c.lineWidth = 6; c.beginPath(); c.moveTo(w / 2, h - 20); c.bezierCurveTo(w * 0.2, h * 0.7, w * 0.8, h * 0.4, w / 2, 40); c.stroke(); for (let i = 0; i < 9; i++) for (const e of [-1, 1]) stroke(w / 2 + e * 26, 60 + i * 54, e * 1.1, 66, 15, LEAF[i % 3]); bloom(w / 2, h * 0.2, 60, true); bloom(w / 2 - 34, h * 0.5, 66, false); bloom(w / 2 + 30, h * 0.8, 62, true); matte(300, 550); }),
    /** Щити вздовж траси: вигадані написи, без справжніх марок, телефонів і адрес */
    billboard: i => { const [big, small, bg, fg, ac, icon] = BOARDS[i % BOARDS.length]; return cell('bb' + big, 640, 320, (w, h) => {
      c.font = `600 36px ${F}`; const words = small.split(' '), two = c.measureText(small).width > w - 60, cut = words.findIndex((q, k) => words.slice(0, k + 1).join(' ').length >= small.length / 2 - 2) + 1, rows = two ? [words.slice(0, cut).join(' '), words.slice(cut).join(' ')] : [small], S = two ? 100 : 74;
      c.fillStyle = bg; c.fillRect(0, 0, w, h); c.fillStyle = ac; c.fillRect(0, h - S, w, S); c.save(); c.translate(w - 108, 122); ICONS[icon](c, fg, ac); c.restore();
      big.split('|').forEach((s, k, a) => text(s, 30, a.length > 1 ? 74 + k * 82 : 118, a.length > 1 ? 74 : 92, fg, w - 236, 'left', 800)); rows.forEach((r, k) => text(r, 30, two ? h - 73 + k * 42 : h - 35, 36, bg, w - 60, 'left', 600)); }); },
    /** Покажчик напрямків: rows = [{ name, arrow: 'up'|'left'|'right' }] */
    guide: (road, rows) => board('g' + road + rows.map(r => r.name.uk + r.arrow).join(), 560, 74 + rows.length * 104, BLUE, '#fff', w => {
      c.fillStyle = '#fff'; c.beginPath(); c.roundRect(22, 16, 126, 54, 9); c.fill(); c.fillStyle = /^[МН]/.test(road) ? RED : BLUE; c.beginPath(); c.roundRect(26, 20, 118, 46, 6); c.fill(); text(road, 85, 45, 37, '#fff', 104);
      rows.forEach((r, i) => { const y0 = 74 + i * 104, left = r.arrow === 'left', ax = left ? 62 : w - 62, ay = y0 + 46; c.save(); c.translate(ax, ay); c.rotate({ up: 0, left: -Math.PI / 2, right: Math.PI / 2 }[r.arrow]); poly([[-7, 38], [-7, -8], [-25, -8], [0, -40], [25, -8], [7, -8], [7, 38]], '#fff'); c.restore(); const tx = left ? 118 : 30; text(r.name.uk, tx, y0 + 34, 56, '#fff', w - 160, 'left'); text(r.name.en, tx, y0 + 77, 27, '#fff', w - 160, 'left', 400); }); })
  };
  return {
    face, used: () => y / H, material() {
      const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 16; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter;
      const m = worldMat({ map: t, alphaTest: 0.5, roughness: 0.42, side: THREE.FrontSide }, { fEmit: '{float d=length(vWP-cameraPosition);totalEmissiveRadiance+=diffuseColor.rgb*smoothstep(.84,.96,diffuseColor.a)*uNight*(.05+.42*smoothstep(130.,18.,d));}' }); m.userData.dispose = () => t.dispose(); return m;   // світлоповертальна плівка: уночі світиться, коли близько
    }
  };
}
/** Накопичувач граней знаків: один меш на весь світ */
export class SignMesh {
  constructor() { this.p = []; this.n = []; this.u = []; this.i = []; }
  get count() { return this.p.length / 3; }
  /** Центр знака (x,y,z), h – напрямок руху водія, якому його показують */
  add(r, x, y, z, h, w, hgt = w / r.a) { const c = Math.cos(h), s = Math.sin(h), b = this.p.length / 3, nx = s, nz = c; for (const [a, q, u, v] of [[-1, -1, r.u0, r.v0], [1, -1, r.u1, r.v0], [1, 1, r.u1, r.v1], [-1, 1, r.u0, r.v1]]) { this.p.push(x + c * a * w / 2 + nx * 0.035, y + q * hgt / 2, z - s * a * w / 2 + nz * 0.035); this.n.push(nx, 0, nz); this.u.push(u, v); } this.i.push(b, b + 1, b + 2, b, b + 2, b + 3); return hgt; }
  mesh(mat) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(this.u, 2)); g.setIndex(this.i); const m = this.out = new THREE.Mesh(g, mat); m.matrixAutoUpdate = false; m.frustumCulled = false; return m; }
}
