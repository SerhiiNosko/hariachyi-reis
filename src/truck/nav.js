// Навігатор кабіни. Угорі – логіка без DOM (маневри, масштаб, нахил карти, затори), унизу – малювання у 2D-canvas.
// Дані лише зі світу: network.at, towns, sides, landAt, route, nearestRoad, collidersNear. Готових картинок немає.
import { remaining } from '../core/trip.js';
import { limitSign } from './gauges.js';

const T3 = (uk, en, de) => ({ uk, en, de });
export const TXT = {
  km: T3('км', 'km', 'km'), m: T3('м', 'm', 'm'), min: T3('хв', 'min', 'min'), kmh: T3('км/год', 'km/h', 'km/h'), free: T3('Вільна їзда', 'Free driving', 'Freie Fahrt'), arrive: T3('Ви на місці', 'You have arrived', 'Ziel erreicht'),
  goal: T3('Ціль', 'Destination', 'Ziel'), jam: T3('затор', 'traffic', 'Stau'), out: T3('Виїзд на', 'Turn onto', 'Auffahrt'), on: T3('Прямо по', 'Continue on', 'Weiter auf'), back: T3('Розверніться', 'Turn around', 'Bitte wenden'), safe: T3('де дозволено', 'where permitted', 'wo erlaubt')
};
const F = 'system-ui, "Segoe UI", Arial, sans-serif', PI = Math.PI, wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), clamp = (v, a, b) => Math.max(a, Math.min(b, v));
/** Карта: сторона фону в пікселях і далекий край у рази дрібніший за ближній */
const LAND = 192, TILT = 2.5, SQUASH = 0.72;

/** Відстань від початку маршруту до кожної його точки, м */
export function lengths(p) { const L = new Float32Array(p.length / 2); for (let i = 1; i < L.length; i++) L[i] = L[i - 1] + Math.hypot(p[i * 2] - p[i * 2 - 2], p[i * 2 + 1] - p[i * 2 - 1]); return L; }
/** Напрям маршруту на відстані d, за відрізком завдовжки ±w */
function headingAt(p, L, d, w = 6) {
  const at = q => { let i = 1; while (i < L.length - 1 && L[i] < q) i++; const k = clamp((q - L[i - 1]) / Math.max(1e-6, L[i] - L[i - 1]), 0, 1); return [p[i * 2 - 2] + (p[i * 2] - p[i * 2 - 2]) * k, p[i * 2 - 1] + (p[i * 2 + 1] - p[i * 2 - 1]) * k]; };
  const a = at(d - w), b = at(d + w); return Math.atan2(-(b[0] - a[0]), -(b[1] - a[1]));
}
/**
 * Маневри: з'їзд із траси чи виїзд на неї та крутий віраж. Звичайний вигин дороги й об'їзд двору маневрами не є.
 * onRing(x, z) → чи лежить точка на трасі. Повертає [{ d, dir: −1 ліворуч | 1 праворуч, kind: 'enter'|'leave'|'bend' }], впорядковано за d
 */
export function maneuvers(p, L, onRing) {
  const out = [], n = L.length, end = L[n - 1]; let was = onRing(p[0], p[1]);
  for (let i = 1; i < n; i++) {
    const on = onRing(p[i * 2], p[i * 2 + 1]); if (on === was) continue; was = on;
    // поворот розтягнутий на десятки метрів: шукаємо місце, де маршрут повертає найшвидше
    let best = 0, bd = L[i]; for (let d = Math.max(8, L[i] - 45); d <= Math.min(end - 8, L[i] + 45); d += 5) { const t = wrap(headingAt(p, L, d + 10) - headingAt(p, L, d - 10)); if (Math.abs(t) > Math.abs(best)) { best = t; bd = d; } }
    if (Math.abs(best) > 0.2) out.push({ d: bd, dir: best > 0 ? -1 : 1, kind: on ? 'enter' : 'leave' });
  }
  for (let d = 40, i = 0; d < end - 40; d += 15) { while (L[i] < d) i++; if (!onRing(p[i * 2], p[i * 2 + 1])) continue; const t = wrap(headingAt(p, L, d + 35) - headingAt(p, L, d - 35)); if (Math.abs(t) > 1.5 && !out.some(m => Math.abs(m.d - d) < 120)) out.push({ d, dir: t > 0 ? -1 : 1, kind: 'bend' }); }
  return out.sort((a, b) => a.d - b.d);
}
/** Скільки метрів видно вперед: у місті й перед поворотом ближче, на трасі далі */
export const viewAhead = (kmh, town, toTurn = Infinity) => Math.min(town ? 300 : 300 + 750 * clamp((kmh - 25) / 55, 0, 1), toTurn < 260 ? 210 : Infinity);
/** Нахилена карта: метри вперед f і праворуч r → піксель; w – у скільки разів дрібніше, ніж біля вантажівки */
export function projector(W, H, cy, top, ahead) {
  const p = (TILT - 1) / ahead, z = (cy - top) * TILT / (SQUASH * ahead);
  return { z, p, to(r, f, o) { const w = Math.max(0.05, 1 + p * f); o.w = w; o.x = W / 2 + z * r / w; o.y = cy - SQUASH * z * f / w; return o; }, back(y) { const q = (cy - y) / (SQUASH * z); return q / (1 - p * q); } };
}
/** Повільні ділянки попереду: машини в наш бік, що їдуть повільніше за 40 % дозволеного. cars: [{ d, speed }] → [[від, до], …], м від вантажівки */
export function slowSpans(cars, limitKmh) {
  const slow = cars.filter(c => c.speed * 3.6 < limitKmh * 0.4).sort((a, b) => a.d - b.d), out = [];
  for (const c of slow) { const q = out[out.length - 1]; if (q && c.d - q[1] < 45) { q[1] = c.d; q[2]++; } else out.push([c.d, c.d, 1]); }
  return out.filter(q => q[2] > 1).map(([a, b]) => [Math.max(0, a - 12), b + 12]);
}
/** Відстань для людини: 40, 350 м; 1,2; 14 км */
export function distance(m, lang) { if (m < 975) return [String(m < 100 ? Math.max(10, Math.round(m / 10) * 10) : Math.round(m / 50) * 50), 'm']; const k = m / 1000; return [k < 10 ? (lang === 'en' ? k.toFixed(1) : k.toFixed(1).replace('.', ',')) : String(Math.round(k)), 'km']; }

/** Міста й села попереду на маршруті: [{ d – початок від старту, м, name }]. Місто призначення вже написано згори, тому його тут немає. */
export function placesAlong(points, len, net, city) {
  const out = [], q = {}; if (!net?.project || !net.towns?.some(t => t.name)) return out; let was = null;
  for (let i = 0, next = 0; i < len.length; i++) {
    if (len[i] < next) continue; next = len[i] + 40; const g = net.project(points[i * 2], points[i * 2 + 1], q), t = g ? net.towns.find(a => Math.abs(((g.s - a.s) % net.length + net.length * 1.5) % net.length - net.length / 2) < a.half) ?? null : was;
    if (t && t !== was && t.name && t.name.uk !== city?.uk && len[i] > 0) out.push({ d: len[i], name: t.name }); was = t;
  }
  return out;
}
/** Стан навігатора. Маршрут перераховує зрідка, затори – раз на секунду. */
export function createNav(world) {
  const net = world.network, sites = world.sites ?? [], id = s => sites.find(q => q.id === s), box = { x0: 1e9, x1: -1e9, z0: 1e9, z1: -1e9 }, q = {}, near = [];
  const nav = { ring: null, sides: net?.sides ?? [], land: null, box, dest: null, name: null, city: null, points: null, len: null, done: 0, left: 0, index: 0, back: false, places: [], turn: null, turns: [], slow: [], road: null, town: false, limit: 0, ahead: 300, sites, tick: 9, last: 9, jamT: 0 };
  if (net?.at) { const n = Math.ceil(net.length / 12), a = nav.ring = new Float32Array(n * 2 + 2); for (let i = 0; i <= n; i++) { net.at((i % n) * net.length / n, q); a[i * 2] = q.x; a[i * 2 + 1] = q.z; box.x0 = Math.min(box.x0, q.x); box.x1 = Math.max(box.x1, q.x); box.z0 = Math.min(box.z0, q.z); box.z1 = Math.max(box.z1, q.z); } const m = 700, s = Math.max(box.x1 - box.x0, box.z1 - box.z0) / 2 + m, cx = (box.x0 + box.x1) / 2, cz = (box.z0 + box.z1) / 2; box.x0 = cx - s; box.x1 = cx + s; box.z0 = cz - s; box.z1 = cz + s; }
  // вид місцевості – один байт на клітинку; кольори накладає малювання
  if (net?.landAt) { const a = nav.land = new Uint8Array(LAND * LAND), k = (box.x1 - box.x0) / LAND; for (let j = 0; j < LAND; j++) for (let i = 0; i < LAND; i++) a[j * LAND + i] = net.landAt(box.x0 + (i + 0.5) * k, box.z0 + (j + 0.5) * k); }
  const onRing = (x, z) => !net?.project || !!net.project(x, z, q);
  nav.set = d => { const s = d ? id(d) : null; nav.dest = d; nav.name = s?.name ?? null; nav.city = s?.city ?? null; nav.points = nav.len = nav.turn = null; nav.turns = []; nav.places = []; nav.slow = []; nav.last = nav.tick = 99; };
  function jams(st) {
    nav.slow = []; if (!world.collidersNear || !nav.points) return; const p = nav.points, L = nav.len, seen = new Set(), cars = [];
    for (let i = nav.index, next = nav.done; i < L.length && L[i] < nav.done + 600; i++) {
      if (L[i] < next) continue; next = L[i] + 24; const n = world.collidersNear(p[i * 2], p[i * 2 + 1], 13, near), h = headingAt(p, L, L[i]);
      for (let k = 0; k < n; k++) { const c = near[k]; if (c.kind !== 'car' || !(c.id >= 0) || seen.has(c.id) || Math.cos(c.heading - h) < 0.7) continue; seen.add(c.id); cars.push({ d: L[i] - nav.done, speed: Math.abs(c.speed ?? 0) }); }
    }
    nav.slow = slowSpans(cars, nav.limit || 50).map(([a, b]) => [a + nav.done, b + nav.done]);
  }
  nav.update = (dt, st) => {
    nav.tick += dt; nav.last += dt; nav.jamT -= dt; const kmh = Math.abs(st.speed) * 3.6; nav.ahead += (viewAhead(kmh, nav.town, nav.turn ? nav.turn.d - nav.done : Infinity) - nav.ahead) * Math.min(1, dt * 0.9);
    if (nav.tick < 0.4) return; nav.tick = 0;
    const r = world.nearestRoad?.(st.x, st.z), on = r && r.dist < 12; nav.limit = on ? r.limitKmh || 0 : 0; if (on && typeof r.roadId === 'string' && !r.roadId.includes(':')) nav.road = r.roadId;
    if (net?.towns && net.project) { const g = net.project(st.x, st.z, q); nav.town = !g || net.towns.some(t => Math.abs(((g.s - t.s) % net.length + net.length * 1.5) % net.length - net.length / 2) < t.half); }
    if (!nav.dest || !world.route) return;
    let rem = nav.points && remaining(nav.points, st.x, st.z);
    if (!rem || (rem.off > 45 && nav.last > 4)) {
      nav.points = world.route({ x: st.x, z: st.z }, nav.dest)?.points ?? null; nav.last = 0; if (!nav.points?.length) { nav.points = null; return; }
      nav.len = lengths(nav.points); nav.turns = maneuvers(nav.points, nav.len, onRing); nav.places = placesAlong(nav.points, nav.len, net, nav.city); rem = remaining(nav.points, st.x, st.z); nav.jamT = 0;
    }
    nav.index = rem.index / 2; nav.left = rem.left; nav.done = nav.len[nav.index]; nav.turn = nav.turns.find(t => t.d > nav.done + 4) ?? null; nav.back = nav.left > 40 && nav.limit > 20 && Math.cos(st.heading - headingAt(nav.points, nav.len, nav.done + 12)) < -0.35; if (nav.jamT <= 0) { nav.jamT = 1; jams(st); }
  };
  return nav;
}

// ── малювання ──
const PAL = {
  day: { land: [[236, 233, 220], [199, 219, 180], [160, 199, 219], [222, 217, 208]], yard: '#cfc8bb', side: '#ffffff', road: '#fffdf6', edge: '#b9b19c', route: '#2f74e0', rim: '#ffffff', past: '#9ea7b2', text: '#26313c', halo: '#ffffff', sky: '#dfe8ee' },
  night: { land: [[38, 49, 62], [36, 68, 60], [24, 76, 112], [57, 68, 82]], yard: '#4b5a6a', side: '#74879a', road: '#8395a8', edge: '#1b2530', route: '#4f9bff', rim: '#e3eeff', past: '#56626f', text: '#dfe8f1', halo: '#10171f', sky: '#0e151d' }
};
const PANEL = '#18222e', SLOW = '#f08a24', P = {}, Q = {};
const cache = new WeakMap();   // фон двох палітр і повернута проміжна карта – на один навігатор
function ground(nav, N) {
  let g = cache.get(nav); if (!g) { const mk = (w, h) => { const c = document.createElement('canvas'); c.width = w; c.height = h; return c; }; cache.set(nav, g = { flat: mk(256, 256), base: mk(LAND, LAND), night: null }); }
  if (g.night !== N) { g.night = N; const c = g.base.getContext('2d'), im = c.createImageData(LAND, LAND), pal = (N ? PAL.night : PAL.day).land; for (let i = 0; i < nav.land.length; i++) { const v = pal[nav.land[i]] ?? pal[0]; im.data[i * 4] = v[0]; im.data[i * 4 + 1] = v[1]; im.data[i * 4 + 2] = v[2]; im.data[i * 4 + 3] = 255; } c.putImageData(im, 0, 0); }
  return g;
}
const rrect = (c, x, y, w, h, r, col) => { c.fillStyle = col; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
/** Фон: повертаємо карту носом угору, тоді розтягуємо рядками за нахилом */
function drawLand(c, W, H, nav, st, pr, N, top) {
  const g = ground(nav, N), b = nav.box, k = (b.x1 - b.x0) / LAND, far = nav.ahead * 1.12, back = Math.min(-20, pr.back(H)), side = W / 2 / pr.z * (1 + pr.p * far), sx = 256 / (2 * side), sy = 256 / (far - back), t = g.flat.getContext('2d'), cs = Math.cos(st.heading), sn = Math.sin(st.heading);
  // x карти → r = dx·cos − dz·sin, f = −(dx·sin + dz·cos)
  t.setTransform(1, 0, 0, 1, 0, 0); const base = (N ? PAL.night : PAL.day).land[0]; t.fillStyle = `rgb(${base})`; t.fillRect(0, 0, 256, 256); const ox = b.x0 - st.x, oz = b.z0 - st.z;
  t.setTransform(k * cs * sx, k * sn * sy, -k * sn * sx, k * cs * sy, 128 + (ox * cs - oz * sn) * sx, (far + ox * sn + oz * cs) * sy); t.drawImage(g.base, 0, 0);
  for (let y = top; y < H; y += 3) { const f = pr.back(y + 1.5), w = 1 + pr.p * f, f2 = pr.back(y + 4.5), v = (far - f) * sy, half = W / 2 / pr.z * w * sx, h = Math.max(0.6, (f - f2) * sy); if (v >= 0 && v < 256) c.drawImage(g.flat, 128 - half, Math.min(255.4 - h, v), half * 2, h, 0, y, W, 3.4); }
}
/** Стрічка дороги: суцільний многокутник, ширина спадає з відстанню; малюємо лише видиме. a…b – номери точок, round – круглі кінці */
const X = new Float32Array(1024), Y = new Float32Array(1024), HW = new Float32Array(1024);
function ribbon(c, p, st, pr, w, min, col, lim, a = 0, b = p.length / 2 - 1, round = true) {
  const cs = Math.cos(st.heading), sn = Math.sin(st.heading); c.fillStyle = col; let n = 0;
  const flush = () => {
    if (n > 1) {
      c.beginPath(); for (let q = 0; q < 2 * n; q++) { const i = q < n ? q : 2 * n - 1 - q, u = Math.max(0, i - 1), v = Math.min(n - 1, i + 1), dx = X[v] - X[u], dy = Y[v] - Y[u], l = Math.hypot(dx, dy) || 1, k = (q < n ? 1 : -1) * HW[i] / l; c.lineTo(X[i] - dy * k, Y[i] + dx * k); } c.fill();
      if (round) for (const i of [0, n - 1]) { c.beginPath(); c.arc(X[i], Y[i], HW[i], 0, 7); c.fill(); }
    } n = 0;
  };
  for (let i = a; i <= b; i++) {
    const dx = p[i * 2] - st.x, dz = p[i * 2 + 1] - st.z, r = dx * cs - dz * sn, f = -(dx * sn + dz * cs); if (!(f > lim[0] && f < lim[1] && Math.abs(r) < lim[2])) { flush(); continue; }
    pr.to(r, f, P); if (n && i < b && Math.hypot(P.x - X[n - 1], P.y - Y[n - 1]) < 2) continue; if (n === 1024) flush(); X[n] = P.x; Y[n] = P.y; HW[n++] = Math.max(min, w / P.w) / 2;
  }
  flush();
}
/** Двір – чотирикутник: points – його вісь, w – ширина, м */
function yard(c, s, st, pr, col) {
  const [ax, az, bx, bz] = s.points, l = Math.hypot(bx - ax, bz - az) || 1, nx = -(bz - az) / l * s.w / 2, nz = (bx - ax) / l * s.w / 2, cs = Math.cos(st.heading), sn = Math.sin(st.heading); c.fillStyle = col; c.beginPath();
  for (const [x, z] of [[ax + nx, az + nz], [bx + nx, bz + nz], [bx - nx, bz - nz], [ax - nx, az - nz]]) { const dx = x - st.x, dz = z - st.z, f = -(dx * sn + dz * cs); if (f < -0.7 / pr.p) return; pr.to(dx * cs - dz * sn, f, P); c.lineTo(P.x, P.y); } c.fill();
}
function turnIcon(c, x, y, s, m) {
  c.save(); c.translate(x, y); c.scale(s, s); c.strokeStyle = c.fillStyle = '#ffffff'; c.lineWidth = 7; c.lineCap = 'round'; c.lineJoin = 'round'; c.beginPath();
  if (!m) { c.moveTo(0, 20); c.lineTo(0, -8); c.stroke(); c.beginPath(); c.moveTo(0, -23); c.lineTo(13, -5); c.lineTo(-13, -5); c.fill(); }
  else { c.scale(m.dir, 1); if (m.kind === 'bend') { c.moveTo(-10, 20); c.lineTo(-10, -4); c.arc(1, -4, 11, PI, 0); c.lineTo(12, 5); c.stroke(); c.beginPath(); c.moveTo(12, 20); c.lineTo(24, 3); c.lineTo(0, 3); c.fill(); } else { c.moveTo(-10, 20); c.lineTo(-10, 3); c.quadraticCurveTo(-10, -8, 1, -8); c.lineTo(5, -8); c.stroke(); c.beginPath(); c.moveTo(22, -8); c.lineTo(4, -21); c.lineTo(4, 5); c.fill(); } }
  c.restore();
}
function fit(c, s, w, size, weight = 700) { let k = size; do c.font = `${weight} ${k}px ${F}`; while (c.measureText(s).width > w && --k > 13); return s; }
/** d – дані панелі приладів: night, hours, limit */
export function drawNav(c, W, H, nav, st, d, lang) {
  const T = k => TXT[k][lang] ?? TXT[k].uk, L = o => o?.[lang] ?? o?.uk ?? '', N = !!d.night, C = N ? PAL.night : PAL.day, go = !!(nav.dest && nav.points), kmh = Math.abs(st.speed) * 3.6, cy = H * 0.70, bot = 50;
  const to = nav.turn ? nav.turn.d - nav.done : Infinity, close = go && !nav.back && to < 150, head = go ? (close ? 84 : 58) : 0, pr = projector(W, H, cy, 58, nav.ahead), lim = [Math.max(-0.9 / pr.p, pr.back(H + 30)), nav.ahead * 1.25, W / 2 / pr.z * 3.2];
  c.fillStyle = `rgb(${C.land[0]})`; c.fillRect(0, 0, W, H); if (nav.land) drawLand(c, W, H, nav, st, pr, N, 0); c.lineCap = c.lineJoin = 'round';
  const u = clamp(pr.z / 1.3, 0.62, 1.35), main = 21 * u, minor = 11 * u;
  c.lineCap = 'butt'; for (const s of nav.sides) if (s.w > 20) yard(c, s, st, pr, C.yard); c.lineCap = 'round'; for (const s of nav.sides) if (s.w <= 20) ribbon(c, s.points, st, pr, minor + 3, 2.6, C.edge, lim); if (nav.ring) ribbon(c, nav.ring, st, pr, main + 5, 5, C.edge, lim); for (const s of nav.sides) if (s.w <= 20) ribbon(c, s.points, st, pr, minor, 1.6, C.side, lim); if (nav.ring) ribbon(c, nav.ring, st, pr, main, 3.4, C.road, lim);
  if (go) {
    const p = nav.points, i = nav.index, n = p.length / 2 - 1, a = Math.max(0, i - 40); ribbon(c, p, st, pr, 13 * u, 3, C.past, lim, a, i); ribbon(c, p, st, pr, 19 * u, 7, C.rim, lim, i, n); ribbon(c, p, st, pr, 13 * u, 4.4, C.route, lim, i, n);
    for (const [s0, s1] of nav.slow) { let q0 = i, q1; while (q0 < n && nav.len[q0] < s0) q0++; q1 = q0; while (q1 < n && nav.len[q1] < s1) q1++; if (q1 > q0) ribbon(c, p, st, pr, 13 * u, 4.4, SLOW, lim, q0, q1); }
  }
  // легкий серпанок біля обрію, щоб далекий край карти не рябів
  const fog = c.createLinearGradient(0, head, 0, head + 70), rgb = N ? '26,36,47' : '223,232,238'; fog.addColorStop(0, `rgba(${rgb},.85)`); fog.addColorStop(1, `rgba(${rgb},0)`); c.fillStyle = fog; c.fillRect(0, head, W, 70);
  const cs = Math.cos(st.heading), sn = Math.sin(st.heading), put = (x, z) => { const dx = x - st.x, dz = z - st.z, f = -(dx * sn + dz * cs); Q.f = f; if (f < lim[0] || f > nav.ahead * 1.05) return false; pr.to(dx * cs - dz * sn, f, Q); return Q.x > 24 && Q.x < W - 24 && Q.y > head + 26 && Q.y < H - bot - 8; };
  c.textAlign = 'center'; c.textBaseline = 'middle';
  for (const s of nav.sites) if (s.id !== nav.dest && put(s.dock.x, s.dock.z)) { rrect(c, Q.x - 6, Q.y - 6, 12, 12, 3, N ? '#8b9db0' : '#5b6b7b'); c.font = `600 15px ${F}`; c.lineWidth = 4; c.strokeStyle = C.halo; c.strokeText(L(s.name), Q.x, Q.y - 17); c.fillStyle = C.text; c.fillText(L(s.name), Q.x, Q.y - 17); }
  const goal = go && nav.sites.find(s => s.id === nav.dest); if (goal && (put(goal.dock.x, goal.dock.z), Q.f > 0 && Q.f < nav.ahead * 1.05 && Q.x > 0 && Q.x < W && Q.y > head)) { Q.x = clamp(Q.x, 18, W - 18); Q.y = Math.max(Q.y, head + 43); c.fillStyle = '#d9382b'; c.strokeStyle = '#fff'; c.lineWidth = 3; c.beginPath(); c.arc(Q.x, Q.y - 25, 13, 0.80 * PI, 0.20 * PI); c.lineTo(Q.x, Q.y); c.closePath(); c.stroke(); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(Q.x, Q.y - 25, 5, 0, 7); c.fill(); }
  // номер дороги просто на полотні
  if (nav.road && go) { let i = nav.index; while (i < nav.len.length - 1 && nav.len[i] < nav.done + nav.ahead * 0.42) i++; if (nav.len[i] - nav.done > nav.ahead * 0.3 && !(nav.turn && nav.turn.kind !== 'bend' && nav.len[i] > nav.turn.d - 15) && put(nav.points[i * 2], nav.points[i * 2 + 1])) { c.font = `700 15px ${F}`; const w = c.measureText(nav.road).width + 14; rrect(c, Q.x + 16, Q.y - 12, w, 24, 5, '#ffffff'); rrect(c, Q.x + 18, Q.y - 10, w - 4, 20, 4, '#2456a6'); c.fillStyle = '#fff'; c.fillText(nav.road, Q.x + 16 + w / 2, Q.y + 1); } }
  // вантажівка
  c.save(); c.translate(W / 2, cy); c.fillStyle = 'rgba(0,0,0,.22)'; c.beginPath(); c.ellipse(0, 7, 24, 13, 0, 0, 7); c.fill(); c.fillStyle = '#ff7a1a'; c.strokeStyle = '#ffffff'; c.lineWidth = 5; c.beginPath(); c.moveTo(0, -23); c.lineTo(18, 15); c.lineTo(0, 7); c.lineTo(-18, 15); c.closePath(); c.stroke(); c.fill(); c.restore();
  // верхня смуга: маневр, відстань, куди
  if (go && nav.back) { c.fillStyle = PANEL; c.fillRect(0, 0, W, head); turnIcon(c, 36, head / 2 + 1, 0.92, { dir: -1, kind: 'bend' }); c.textAlign = 'left'; c.fillStyle = '#ffffff'; fit(c, T('back'), 230, 29); c.fillText(T('back'), 72, head / 2 + 2); const x = 72 + c.measureText(T('back')).width + 14; c.fillStyle = '#b9cbe0'; fit(c, T('safe'), W - x - 12, 20, 600); c.fillText(T('safe'), x, head / 2 + 4); }
  else if (go) {
    const m = nav.turn, far = to > 1500 || m?.kind === 'bend' && to > 400, show = far ? null : m, big = close ? 1.35 : 1; c.fillStyle = close ? '#1f5fc0' : PANEL; c.fillRect(0, 0, W, head); turnIcon(c, close ? 48 : 36, head / 2 + 1, 0.92 * big, show);
    const [v, unit] = distance(Math.min(to, nav.left), lang); c.fillStyle = '#ffffff'; c.textAlign = 'left'; c.font = `700 ${close ? 42 : 31}px ${F}`; const x = close ? 92 : 68, s = `${v} ${T(unit)}`; c.fillText(s, x, head / 2 + 2); const x2 = x + c.measureText(s).width + 20;
    const end = show?.kind === 'leave', a = nav.left < 40 ? T('arrive') : end ? L(nav.name) : `${show?.kind === 'enter' ? T('out') : T('on')} ${nav.road ?? ''}`.trim(), b = nav.left < 40 ? L(nav.name) : `→ ${L(nav.city)}`; fit(c, a, W - x2 - 12, close ? 25 : 21); c.fillText(a, x2, head / 2 - (close ? 15 : 11)); c.fillStyle = '#b9cbe0'; fit(c, b, W - x2 - 12, close ? 22 : 18, 600); c.fillText(b, x2, head / 2 + (close ? 17 : 13));
  }
  // нижня смуга: хвилини, кілометри, затор; праворуч – наступне місто чи село, якщо вміщається
  c.fillStyle = PANEL; c.fillRect(0, H - bot, W, bot); c.textAlign = 'left'; const y = H - bot / 2 + 1;
  if (go) {
    const v = Math.max(11, Math.min(20, Math.abs(st.speed) || 14)), min = Math.max(1, Math.round(nav.left / v / 60)), [q, unit] = distance(nav.left, lang), jam = nav.slow.length > 0; c.fillStyle = jam ? '#ffb45c' : '#8fe0a8'; c.font = `700 29px ${F}`; const s = `${min} ${T('min')}`; c.fillText(s, 16, y); let x = 16 + c.measureText(s).width + 18; c.fillStyle = '#ffffff'; c.font = `600 23px ${F}`; const e = `${q} ${T(unit)}`; c.fillText(e, x, y); x += c.measureText(e).width + 16; if (jam) { c.fillStyle = '#ffb45c'; c.font = `600 19px ${F}`; c.fillText(T('jam'), x, y); x += c.measureText(T('jam')).width + 12; }
    const p = nav.places.find(a => a.d > nav.done + 30); if (p) { const [n, u] = distance(p.d - nav.done, lang), far = ` ${n} ${T(u)}`, name = L(p.name); c.textAlign = 'right'; c.font = `500 18px ${F}`; const w = c.measureText(far).width; c.font = `600 19px ${F}`; if (x + c.measureText(name).width + w < W - 30) { c.fillStyle = '#ffffff'; c.fillText(name, W - 16 - w, y); c.font = `500 18px ${F}`; c.fillStyle = '#9fb3c8'; c.fillText(far, W - 16, y); } }
  } else { c.fillStyle = '#ffffff'; c.font = `600 24px ${F}`; c.fillText(`${T('free')}${nav.road ? ` · ${nav.road}` : ''}`, 16, y); }
  // своя швидкість і обмеження
  const over = nav.limit && kmh > nav.limit + 5, by = H - bot - 66; rrect(c, 10, by, 66, 56, 12, over ? '#c9302a' : PANEL); c.textAlign = 'center'; c.fillStyle = '#ffffff'; c.font = `700 29px ${F}`; c.fillText(String(Math.round(kmh)), 43, by + 23); c.font = `500 13px ${F}`; c.fillStyle = over ? '#ffe3df' : '#9fb3c8'; c.fillText(T('kmh'), 43, by + 44); if (nav.limit) limitSign(c, 104, by + 28, 25, nav.limit);
}
