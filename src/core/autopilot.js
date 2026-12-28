// Автопілот для перевірок: веде автопоїзд маршрутом за правилами. Без THREE і DOM, тож той самий код працює в тестах і в грі (?debug&auto).
import { idm } from '../traffic/sim.js';
const WHEELBASE = 3.8, STEER_MAX = 0.8, STEER_LAT = 3.9, K = { a: 1.0, b: 1.8, T: 2.0 }, SNOW = { a: 0.6, b: 0.9, T: 3.5 }, NOPRESS = new Set();
/** Дозволена швидкість з урахуванням знаків попереду: гальмувати завчасно. net – world.network */
export function limitAhead(net, s, dir, cap = 80, out = {}) { let v = cap / 3.6; for (let d = 0; d <= 200; d += 20) { const u = net.at(s + d * dir, out).limitKmh / 3.6; v = Math.min(v, Math.sqrt(u * u + 2 * 0.8 * Math.max(0, d - 20))); } return v * 3.6; }
/** Де маршрут виходить зі своєї смуги перед двором ліворуч (далі автопоїзд уже заважає зустрічним): { s, dir } або null. Рахується раз на маршрут */
const TURNS = new WeakMap();
export function leftTurn(net, route) {
  if (!route) return null; if (TURNS.has(route)) return TURNS.get(route); const p = route.points, n = p.length / 2, at = i => net.project(p[2 * i], p[2 * i + 1], {}); let out = null, side = 0;
  for (let i = n - 1, prev = null; i >= 0; i--) { const q = at(i); if (!q) continue; if (Math.abs(q.lat) > 6) { if (prev) break; side = Math.sign(q.lat); continue; } if (side && !out && q.lat * side < -1.4) { out = { s: q.s, dir: -side }; break; } prev = side ? null : q; }
  TURNS.set(route, out); return out;
}
/** Що бачить водій попереду: знак, машина у своїй смузі, стоп-лінія; перед лівим поворотом у двір (route) – зустрічні */
export function scan(net, sim, pl, route = null) {
  let leader = null, stop = null; const lane = 1.9 * pl.dir, own = Math.abs(pl.lat - lane) < 1 ? pl.lat : lane;   // ще вивертає у свою смугу – дивитися, хто в ній, а не хто стоїть і пропускає в сусідній
  for (const c of sim.cars) if (c.active && Math.abs(c.lat - own) < 2.4) { const g = sim.wrap(c.s - pl.s) * pl.dir - pl.front - c.k.hl; if (g > -2 && g < 150 && (!leader || g < leader.gap)) leader = { gap: Math.max(0.3, g), v: c.v * c.dir * pl.dir }; }
  for (const l of sim.lights) { const d = sim.wrap(l.s - pl.s) * pl.dir - l.half - pl.front; if (d > -1 && d < 160 && (l.state === 'red' || (l.state === 'yellow' && pl.v ** 2 / 4 < d))) stop = Math.max(0.3, d); }
  for (const w of sim.walks) if (w.busy && sim.inWay(w, pl.dir)) { const d = sim.wrap(w.s - pl.s) * pl.dir - w.half - pl.front; if (d > -0.5 && d < 120) stop = Math.min(stop ?? 1e9, Math.max(0.3, d - 0.8)); }
  const turn = leftTurn(net, route); if (turn && turn.dir === pl.dir) {
    const d = sim.wrap(turn.s - pl.s) * pl.dir - pl.front;
    if (d > -1 && d < 70) for (const c of sim.cars) if (c.active && c.dir !== pl.dir) { const a = sim.wrap(turn.s - c.s) * c.dir; if (a > -(c.k.hl + 12) && a < 30 + c.v * 10 && !yields(c, a)) { stop = Math.min(stop ?? 1e9, Math.max(0.3, d - 1)); break; } }
  }
  return { limitKmh: limitAhead(net, pl.s, pl.dir), leader, stop, side: swingOut(net, pl) };
}
/** Крутий лівий поворот: причіп зрізає до осьової, тож тягач іде ближче до зовнішнього краю. Повертає зсув праворуч, м: 0 від R 90, 1,1 м від R 50 */
function swingOut(net, pl, o = {}) {
  let k = 0; for (let d = -14; d <= 14; d += 7) { net.at(pl.s + d * pl.dir, o); k += (o.k ?? 0) * pl.dir / 5; }
  return 1.1 * Math.max(0, Math.min(1, (k - 1 / 90) / (1 / 50 - 1 / 90)));
}
/** Водій уже стоїть і пропускає: чекати на нього не треба, інакше обидва стоятимуть вічно */
const yields = (c, d) => c.v < 0.8 && d > c.k.hl;
/** Виїзд із двору: скільки метрів до краю дороги, якщо треба пропустити тих, хто нею їде; null – вільно. Чекати не ближче ніж за 9,2 м від осьової: інакше машини гальмують перед тягачем, а він чекає на них. Хто вже ближче, той виїжджає, якщо машини встигають загальмувати. at – net.project(центр тягача) */
export function giveWay(net, sim, at, heading, out = {}) {
  if (!at || Math.abs(at.lat) < 8) return null; net.at(at.s, out); const toward = Math.sin(out.heading - heading) * at.lat < 0; if (!toward) return null;
  for (const c of sim.cars) if (c.active) { const d = sim.wrap(at.s - c.s) * c.dir; if (d > -c.k.hl - 8 && d < (Math.abs(at.lat) < 9.3 ? 12 + c.v * 3 + c.v * c.v / 7 : 30 + c.v * 8) && !yields(c, d)) return Math.max(0.3, Math.abs(at.lat) - 9.2); }
  return null;
}
/** st: { x, z, heading, speed }. route: { points: [x,z,…] }. o: { limitKmh, leader: { gap, v } | null, stop: м до стоп-лінії | null, snow: 0…1 – на снігу тихіше й далі від машини попереду } */
export function createAutopilot() {
  let idx = 0, last = null;
  return function pilot(st, route, { limitKmh = 50, leader = null, stop = null, side = 0, snow = 0 } = {}) {
    const Q = snow > 0.5 ? SNOW : K, lat = snow > 0.5 ? 0.6 : 1.1, ease = snow > 0.5 ? 0.5 : 0.9; if (snow > 0.5) limitKmh = Math.min(limitKmh, 60);
    if (side) st = { ...st, x: st.x - Math.cos(st.heading) * side, z: st.z + Math.sin(st.heading) * side };   // side – м праворуч від маршруту (узбіччя)
    const p = route.points, n = p.length / 2; if (route !== last) { last = route; idx = 0; let bd = Infinity; for (let i = 0; i < n; i++) { const d = (p[2 * i] - st.x) ** 2 + (p[2 * i + 1] - st.z) ** 2; if (d < bd) { bd = d; idx = i; } } }
    const d2 = i => (p[2 * i] - st.x) ** 2 + (p[2 * i + 1] - st.z) ** 2; while (idx + 1 < n && d2(idx + 1) <= d2(idx)) idx++;
    const step = n > 1 ? Math.hypot(p[2] - p[0], p[3] - p[1]) : 1, v = Math.max(0, st.speed), look = 6.5 + v * 0.75, j = Math.min(n - 1, idx + Math.ceil(look / step));
    const dx = p[2 * j] - st.x, dz = p[2 * j + 1] - st.z, right = dx * Math.cos(st.heading) - dz * Math.sin(st.heading), L2 = Math.max(9, dx * dx + dz * dz);
    const angle = Math.atan(WHEELBASE * 2 * right / L2), max = Math.min(STEER_MAX, Math.atan(WHEELBASE * STEER_LAT / Math.max(v * v, 1e-3)));
    // швидкість: знак, повороти попереду (бокове прискорення ≤ 1,1 м/с², на снігу 0,6), кінець маршруту
    let vt = limitKmh / 3.6 - 0.6; const far = Math.min(n - 2, idx + Math.ceil((v * v / 2 + 25) / step));
    for (let i = Math.max(1, idx); i <= far; i++) { const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), h1 = Math.atan2(p[2 * i] - p[2 * a], p[2 * i + 1] - p[2 * a + 1]), h2 = Math.atan2(p[2 * b] - p[2 * i], p[2 * b + 1] - p[2 * i + 1]), turn = Math.abs(Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1))), k = turn / (2 * step); if (k > 1e-3) vt = Math.min(vt, Math.sqrt(lat / k + 2 * ease * Math.max(0, (i - idx) * step - 4))); }
    const left = (n - 1 - idx) * step, room = Math.min(stop ?? Infinity, left + 0.6); let acc = idm(v, Math.max(1.5, vt), room, room < 1e3 ? v : 0, Q);
    if (leader) acc = Math.min(acc, idm(v, Math.max(1.5, vt), leader.gap, v - leader.v, Q));
    const hold = v < 0.4 && acc <= 0.05, done = left < step * 1.5 && v < 0.4;
    return { throttle: hold || acc <= 0 ? 0 : Math.min(1, acc * 1.1), brake: hold ? 0 : acc < -0.15 && v > 0.4 ? Math.min(1, -acc / 5) : 0, steer: Math.max(-1, Math.min(1, angle / max)), handbrake: hold || done, run: false, pressed: NOPRESS, done, left };
  };
}
/** Зупинка на узбіччі заради вантажу: змістити автопоїзд праворуч і плавно стати. need – подія чекає на гравця. Повертає { side, stop } */
export function createPullOver() {
  let side = 0, room = 0;
  return (dt, need, speed, clear = true) => {
    if (need && (side > 0 || clear)) { if (!side) room = 90; side = Math.min(2.2, side + dt * 0.6); room = Math.max(0.3, room - Math.max(0, speed) * dt); return { side, stop: room }; }
    side = speed > 1.5 ? Math.max(0, side - dt * 0.6) : side; return { side, stop: null };
  };
}
