// Патрульний автомобіль: той самий седан (car.js) зі смугами вздовж борту, написом і низькою балкою маячків. Оформлення власне: без емблем, жетонів і чужих позначок.
// near, hi: смуги вирізано із самого лаку вздовж рядів перерізу (ряд 5 – найширше місце борту, 7 – пояс), тому щілин і мерехтіння немає; написи – латки того ж лаку з розгорткою на атлас.
// lo: трикутників на вирізи бракує, тож увесь борт розгорнуто на намальований вигляд збоку (UV.police.side), лінії беруться з тих самих рядів.
import { buildCar, carShadow, CARS, shellOf, wheelsOf } from './car.js';
import { cut, clamp, lerp } from './shell.js';
import { rgb } from './soup.js';
import { style as S, UV } from './parts.js';

const C = CARS.car, WHITE = [1, 1, 1];
/** Кольори смуг: у вершинах і в атласі ті самі, інакше край напису було б видно */
export const PAINT = { blue: 0x1b4fa6, yellow: 0xf2c21a }, WORD = 'ПОЛІЦІЯ';
const BLUE = rgb(PAINT.blue), YELLOW = rgb(PAINT.yellow);
/** Ряди перерізу: низ жовтої, межа, верх синьої. Кінці смуг похилі; DOOR, HOOD, BOOT – де стоять написи, м від носа (BOOT – висота) */
const ROWS = [4.68, 5, 7], ends = y => [0.78 - (y - 0.6) * 0.5, 3.93 - (y - 0.6) * 0.5], DOOR = { z: [1.5, 2.36], h: 0.25 }, HOOD = { x: 0.5, z: [0.55, 0.87] }, BOOT = { x: 0.31, y: [0.898, 1.036] };

let side = null;
/** Лінії смуг на борту [[z, низ жовтої, межа, верх синьої]…] і пряма, вздовж якої йде напис на дверях */
export function sideLines() {
  if (side) return side; const sh = shellOf(C, true), at = (t, q) => { const p = [0, 0, 0]; sh.point({ t }, q, p); return p; }, L = []; for (let i = 0; i <= 36; i++) { const t = 0.4 + 3.7 * i / 36, p = ROWS.map(q => at(t, q)); L.push([p[1][2], p[0][1], p[1][1], p[2][1]]); }
  const mid = z => { let i = 1; while (i < L.length - 1 && L[i][0] < z) i++; const a = L[i - 1], b = L[i], u = (z - a[0]) / (b[0] - a[0]); return (lerp(a[2], b[2], u) + lerp(a[3], b[3], u)) / 2; }, y0 = mid(DOOR.z[0]), y1 = mid(DOOR.z[1]);
  return side = { L, ends, door: { z: DOOR.z, h: DOOR.h, y0, k: (y1 - y0) / (DOOR.z[1] - DOOR.z[0]) } };
}
const uvIn = (c, u, v) => [lerp(c[0], c[2], u), lerp(c[1], c[3], v)];

/** Смуги й написи в лаку: викликається, коли решту вже вирізано, а зазори прокладено */
function skin(K, { s, shade }) {
  const V = K.V, { door } = sideLines(), part = (T, f, snap = 0) => cut(V, T, f, { snap }), keep = (...L) => { for (const T of L) K.T.push(...T); };
  // латка лишається частиною своєї панелі: межі зазорів між дверима не зникають під час спрощення
  const put = (T, st) => { const by = new Map(); for (const t of T) (by.get(t[3]) ?? by.set(t[3], []).get(t[3])).push(t); for (const q of by.values()) K.put(q, L => s.mesh('paint', V, L, (v, m) => ({ ...shade(v), ...st(v, m) }))); };
  let T = K.T, a, b; K.T = [];
  a = part(T, v => ROWS[0] - v[6], 0.12); b = part(a.in, v => v[6] - ROWS[2], 0.12); keep(a.out, b.out);
  a = part(b.in, v => ends(v[1])[0] - v[2]); b = part(a.in, v => v[2] - ends(v[1])[1]); keep(a.out, b.out);
  a = part(b.in, v => v[6] - ROWS[1], 0.12); put(a.in, () => ({ col: YELLOW }));
  const l = part(a.out, v => door.z[0] - v[2]), r = part(l.in, v => v[2] - door.z[1]); put([...l.out, ...r.out], () => ({ col: BLUE }));
  // ліворуч слово йде від носа до корми, праворуч – від корми до носа: з кожного боку читається прямо
  put(r.in, (v, m) => { const u = (v[2] - door.z[0]) / (door.z[1] - door.z[0]); return { col: WHITE, uv: uvIn(UV.police.door, m < 0 ? u : 1 - u, 0.5 + (v[1] - door.y0 - door.k * (v[2] - door.z[0])) / door.h) }; });
  const word = (test, x, f0, f1, st) => { const far = []; T = []; for (const t of K.T) (test(V[t[0]]) && test(V[t[1]]) && test(V[t[2]]) ? T : far).push(t); K.T = far; const p = part(T, v => v[0] - x), q = part(p.in, f0), w = part(q.in, f1); keep(p.out, q.out, w.out); put(w.in, st); };
  word(v => v[6] > 11 && v[7] < C.cowl, HOOD.x, v => HOOD.z[0] - v[2], v => v[2] - HOOD.z[1], (v, m) => ({ col: WHITE, uv: uvIn(UV.police.hood, 0.5 - m * v[0] / HOOD.x / 2, (v[2] - HOOD.z[0]) / (HOOD.z[1] - HOOD.z[0])) }));
  word(v => v[2] > C.L - 0.45, BOOT.x, v => BOOT.y[0] - v[1], v => v[1] - BOOT.y[1], (v, m) => ({ col: WHITE, uv: uvIn(UV.police.hood, 0.5 + m * v[0] / BOOT.x / 2, (v[1] - BOOT.y[0]) / (BOOT.y[1] - BOOT.y[0])) }));
}

/** Рівень lo: борт на картинку збоку. Розгортка лінійна за z та y, тож малюнок не залежить від того, як спрощено сітку */
const SIDE = { y: [0.15, 1.0] };
const flat = (v, m) => ({ uv: uvIn(UV.police.side[m < 0 ? 0 : 1], v[2] / C.L, clamp((v[1] - SIDE.y[0]) / (SIDE.y[1] - SIDE.y[0]), 0, 1)) });

const dome = { '-1': rgb(0x08286e), 1: rgb(0x6e0a10) }, CODE = { '-1': 7.25, 1: 7.5 };
/** Балка: темна основа на двох опорах, ліворуч синій ковпак, праворуч червоний, між ними корпус. Лампи: 7.25 – синя, 7.5 – червона (materials.js) */
const BAR = { z: 2.42, y: 1.476, top: 1.568, x0: 0.095, x1: 0.53, w: 0.135 };
function bar(s, detail) {
  const near = detail === 'near', B = BAR, h = B.top - B.y, M = { mirror: false };
  const face = (m, p, st, n) => { const f = q => [m * q[0], q[1], q[2]], o = q => (m > 0 ? q : [...q].reverse()); s.quad('rest', o(p).map(f), st, { ...M, n: o(n).map(f) }); }, col = m => ({ col: dome[m], lamp: CODE[m] });
  if (detail === 'lo') { const y0 = 1.425, x = B.x1, w = B.w - 0.01, t = w - 0.03; for (const m of [-1, 1]) { const st = S('dome', col(m)), Q = (p, n) => face(m, p, st, [n, n, n, n]); Q([[0, B.top, B.z + t], [x, B.top, B.z + t], [x, B.top, B.z - t], [0, B.top, B.z - t]], [0, 1, 0]); Q([[0, y0, B.z + w], [x, y0, B.z + w], [x, B.top, B.z + t], [0, B.top, B.z + t]], [0, 0.2, 0.98]); Q([[x, y0, B.z - w], [0, y0, B.z - w], [0, B.top, B.z - t], [x, B.top, B.z - t]], [0, 0.2, -0.98]); Q([[x, y0, B.z + w], [x, y0, B.z - w], [x, B.top, B.z - t], [x, B.top, B.z + t]], [1, 0, 0]); } return; }
  // переріз ковпака: [частка півширини, частка висоти, нормаль]; уздовж X до зовнішнього кінця він плавно меншає
  const P = near ? [[1, 0], [0.97, 0.5], [0.8, 0.86], [0.45, 1], [-0.45, 1], [-0.8, 0.86], [-0.97, 0.5], [-1, 0]] : [[1, 0], [0.9, 0.72], [0.5, 1], [-0.5, 1], [-0.9, 0.72], [-1, 0]], X = near ? [[B.x0, 1], [0.24, 1], [0.38, 1], [0.47, 0.985], [0.505, 0.93], [B.x1, 0.76]] : [[B.x0, 1], [0.46, 0.99], [B.x1, 0.8]];
  const at = ([x, k], [u, v]) => [x, B.y + h * v * (0.5 + 0.5 * k), B.z + B.w * u * k], nor = ([, k], i) => { const p = P[Math.max(0, i - 1)], q = P[Math.min(P.length - 1, i + 1)], dy = (p[1] - q[1]) * h, dz = (p[0] - q[0]) * B.w, e = (1 - k) * 2.6, l = Math.hypot(dy, dz, e * Math.hypot(dy, dz)) || 1; return [e * Math.hypot(dy, dz) / l, dz / l, -dy / l]; };
  const sweep = (m, X, st, g = 0) => { for (let j = 0; j < X.length - 1; j++) for (let i = 0; i < P.length - 1; i++) { const a = X[j], b = X[j + 1], q = [[a, i], [b, i], [b, i + 1], [a, i + 1]]; face(m, q.map(([x, k]) => { const p = at(x, P[k]); return [p[0], p[1] + g * P[k][1], p[2] + g * P[k][0]]; }), st, q.map(([x, k]) => nor(x, k))); } };
  const cap = (m, x, st, d, g = 0) => { const L = P.map(p => { const q = at(x, p); return [q[0], q[1] + g * p[1], q[2] + g * p[0]]; }), n = [d, 0, 0]; for (let i = 0, j = P.length - 1; i + 1 < j; i++, j--) { const q = [L[i], L[i + 1], L[j - 1], L[j]]; face(m, d > 0 ? [q[0], q[3], q[2], q[1]] : q, st, [n, n, n, n]); } };
  for (const m of [-1, 1]) {
    sweep(m, X, S('dome', { ...col(m), rough: 0.14 })); cap(m, X.at(-1), S('dome', { ...col(m), rough: 0.14 }), 1);
    if (near) for (const x of [0.24, 0.38]) { const r = [[x - 0.006, 1], [x + 0.006, 1]], st = S('dome', { col: dome[m], k: 0.35, rough: 0.3 }); sweep(m, r, st, 0.003); cap(m, r[0], st, -1, 0.003); cap(m, r[1], st, 1, 0.003); }   // ребра між секціями
  }
  const body = S('frame', { k: 0.8, rough: 0.4 }); s.box('rest', body, B.x0 * 2 + 0.012, h * 0.96, B.w * 2 + 0.006, 0, B.y + h * 0.47, B.z, { ...M, r: near ? 0.018 : 0 });
  if (!near) { s.box('rest', body, B.x1 * 2 - 0.02, 0.07, B.w * 2 - 0.03, 0, B.y - 0.028, B.z, M); return; }   // здалеку опори й основа – одна планка
  s.box('rest', body, B.x1 * 2 - 0.02, 0.026, B.w * 2 - 0.01, 0, B.y - 0.008, B.z, { ...M, r: 0.008 }); s.box('rest', S('plastic'), 0.06, 0.07, 0.2, 0.43, 1.436, B.z, { r: 0.012 });
}

const KIT = { skin, flat, trim: bar };
export const buildPolice = (kind, detail) => buildCar('car', detail, KIT);
export const policeShadow = () => carShadow('car', s => s.box('paint', { col: WHITE }, BAR.x1 * 2, BAR.top - 1.42, BAR.w * 2, 0, (BAR.top + 1.42) / 2, BAR.z, { mirror: false }));
export const policeWheels = wheelsOf(C);

/** Намалювати клітинки UV.police в атласі: g – контекст полотна size × size */
export function drawLivery(g, size) {
  const px = c => [c[0] * size, (1 - c[3]) * size, (c[2] - c[0]) * size, (c[3] - c[1]) * size], hex = n => '#' + n.toString(16).padStart(6, '0'), { L, door } = sideLines(); g.save(); g.textAlign = 'center'; g.textBaseline = 'alphabetic';
  /** Слово висотою великої літери cap і шириною w (у пікселях полотна) із центром у нулі */
  const word = (col, w, cap) => { g.fillStyle = col; g.font = 'bold 100px Arial, "Liberation Sans", sans-serif'; const m = g.measureText(WORD); g.scale(w / m.width, cap / 71.6); g.fillText(WORD, 0, 35.8); };
  const cell = (c, bg, col, w, cap, pad) => { const [x, y, W, H] = px(c); g.save(); g.fillStyle = bg; g.fillRect(x - pad, y - pad, W + pad * 2, H + pad * 2); g.translate(x + W / 2, y + H / 2); word(col, W * w, H * cap); g.restore(); };
  cell(UV.police.door, hex(PAINT.blue), '#ffffff', 0.84, 0.52, 6); cell(UV.police.hood, '#ffffff', hex(PAINT.blue), 0.92, 0.72, 4);
  UV.police.side.forEach((c, i) => {
    const [x, y, W, H] = px(c), X = z => x + z / C.L * W, Y = v => y + (SIDE.y[1] - v) / (SIDE.y[1] - SIDE.y[0]) * H, path = P => { g.beginPath(); P.forEach(([z, v]) => g.lineTo(X(z), Y(v))); g.closePath(); }; g.save(); g.fillStyle = '#ffffff'; g.fillRect(x - 2, y - 2, W + 4, H + 4);
    path([[ends(0.2)[0], 0.2], [ends(1)[0], 1], [ends(1)[1], 1], [ends(0.2)[1], 0.2]]); g.clip(); for (const [col, a, b] of [[PAINT.yellow, 1, 2], [PAINT.blue, 2, 3]]) { g.fillStyle = hex(col); path([...L.map(p => [p[0], p[a]]), ...[...L].reverse().map(p => [p[0], p[b]])]); g.fill(); }
    const zc = (door.z[0] + door.z[1]) / 2, kx = W / C.L, ky = H / (SIDE.y[1] - SIDE.y[0]); g.translate(X(zc), Y(door.y0 + door.k * (zc - door.z[0]))); g.transform(1, -door.k * ky / kx, 0, 1, 0, 0); g.scale(i ? -1 : 1, 1); word('#ffffff', (door.z[1] - door.z[0]) * 0.84 * kx, door.h * 0.52 * ky); g.restore();
  }); g.restore();
}
