// Автопілот для перевірок: веде автопоїзд маршрутом за правилами. Без THREE і DOM, тож той самий код працює в тестах і в грі (?debug&auto).
const WHEELBASE = 3.8, STEER_MAX = 0.8, STEER_LAT = 3.9, NOPRESS = new Set();
/** Спокійна їзда: a – розгін і b – гальмування, яке водій планує, м/с²; T – проміжок до машини попереду, с; lat – бокове прискорення в повороті, м/с²; jerk – як швидко міняє педаль, м/с³; top – не швидше, км/год */
const DRY = { a: 1.0, b: 1.1, T: 2.0, lat: 1.1, jerk: 1.2, top: 90 }, SNOW = { a: 0.7, b: 0.8, T: 3.2, lat: 0.8, jerk: 0.8, top: 65 }, UNDER = 1.8;   // UNDER – на стільки км/год тихіше за знак
/** Дозволена швидкість з урахуванням знаків попереду: гальмувати завчасно. net – world.network */
export function limitAhead(net, s, dir, cap = 90, out = {}) { let v = cap / 3.6; for (let d = 0; d <= 300; d += 20) { const u = net.at(s + d * dir, out).limitKmh / 3.6; v = Math.min(v, Math.sqrt(u * u + 2 * 0.8 * Math.max(0, d - 20))); } return v * 3.6; }
/** Де маршрут виходить зі своєї смуги, щоб повернути ліворуч у двір чи на плече (тут чекаємо): { s, dir, x – де тягач уже зачіпає зустрічну смугу, go – уже рушив } або null. Рахується раз на маршрут */
const TURNS = new WeakMap();
export function leftTurn(net, route) {
  if (!route) return null; if (TURNS.has(route)) return TURNS.get(route); const p = route.points, n = p.length / 2, at = i => net.project(p[2 * i], p[2 * i + 1], {}); let out = null, side = 0, x = null;
  for (let i = n - 1, prev = null; i >= 0; i--) { const q = at(i); if (!q) continue; if (Math.abs(q.lat) > 6) { if (prev) break; side = Math.sign(q.lat); continue; } if (side && q.lat * side > -1.1) x = q.s; if (side && !out && q.lat * side < -1.4) { out = { s: q.s, dir: -side, x: x ?? q.s, go: false }; break; } prev = side ? null : q; }
  TURNS.set(route, out); return out;
}
/** Де маршрут сходить з осі траси (двір, бічне плече): s або null */
const EXITS = new WeakMap();
function exitAt(net, route) {
  if (!route) return null; if (EXITS.has(route)) return EXITS.get(route); const p = route.points, n = p.length / 2; let s = null; for (let i = n - 1; i >= 0; i--) { const q = net.project(p[2 * i], p[2 * i + 1], {}); if (q && Math.abs(q.lat) <= 6) { s = i === n - 1 ? null : q.s; break; } } EXITS.set(route, s); return s;
}
/** Бічне плече перехрестя, на яке веде маршрут: id або null. Потокові (player.to), щоб машини поступалися автопоїздові на його справжньому шляху */
export function exitArm(net, route) {
  const s = exitAt(net, route); if (s === null) return null; const p = route.points, n = p.length / 2, x = p[2 * n - 2], z = p[2 * n - 1]; let best = null, near = 12;
  for (const j of net.junctions ?? []) for (const a of j.arms) if (!a.ring && a.at) { const o = a.at(Math.min(a.len ?? 60, Math.hypot(x - j.x, z - j.z)), {}), d = Math.hypot(o.x - x, o.z - z); if (d < near) { near = d; best = a.id; } } return best;
}
/** Маршрут починається на бічному плечі: { from – плече, to – куди далі трасою } або null. Потокові (player.via): тягач на плечі такий самий учасник, як усі */
const VIA = new WeakMap();
export function enterArm(net, route) {
  if (!route) return null; if (VIA.has(route)) return VIA.get(route); const p = route.points, n = p.length / 2; let via = null;
  for (const j of net.junctions ?? []) for (const a of j.arms) if (!via && !a.ring && a.at) { const d = Math.hypot(p[0] - j.x, p[1] - j.z), o = a.at(d, {}); if (d > (a.len ?? 150) + 25 || Math.hypot(o.x - p[0], o.z - p[1]) > 12) continue; let i = 0; while (i < n - 1 && Math.hypot(p[2 * i] - j.x, p[2 * i + 1] - j.z) > 60) i++; while (i < n - 1 && Math.hypot(p[2 * i] - j.x, p[2 * i + 1] - j.z) < 70) i++;
    let near = 1e9, to = null; for (const r of j.arms) if (r.ring) { const e = r.at(70, {}), g = Math.hypot(e.x - p[2 * i], e.z - p[2 * i + 1]); if (g < near) { near = g; to = r.id; } } via = { from: a.id, to }; } VIA.set(route, via); return via;
}
/** Хто їде попереду поза віссю траси, на бічному плечі: { gap, v } або null. Лише попутні: хто стоїть упоперек, той пропускає нас, і чекати на нього – стояти обом. b – кузов тягача */
function ahead(sim, b, heading) {
  let best = null; const sn = Math.sin(heading), cs = Math.cos(heading); for (const c of sim.cars) { if (!c.active || c.x === undefined || c.heading === undefined) continue; const x = c.x - b.x, z = c.z - b.z, f = -x * sn - z * cs, k = c.body ?? c.k, gap = f - b.hl - k.hl; if (f < 0 || gap > 80 || Math.abs(x * cs - z * sn) > b.hw + k.hw + 0.1) continue; const same = Math.cos(c.heading - heading); if (same < 0.7) continue; if (!best || gap < best.gap) best = { gap: Math.max(0.3, gap), v: c.v * same }; } return best;
}
/** Стоп-лінія головної дороги перед світлофором l для тих, хто їде в бік dir: s уздовж осі */
const LINES = new WeakMap();
function lineOf(net, l, dir) {
  const arm = net.junctions?.find(q => q.light === l.id)?.arms?.find(a => a.ring === (dir > 0 ? 'in' : 'out')); if (!arm?.at) return l.s - dir * l.half;
  if (!LINES.has(arm)) { const o = arm.at(arm.stop, {}); LINES.set(arm, net.project(o.x, o.z, {})?.s ?? l.s - dir * l.half); } return LINES.get(arm);
}
/** Чи зупинить зустрічну машину c світлофор біля місця s: червоний або жовтий, і до своєї лінії вона ще встигає стати */
const held = (net, sim, c, s) => sim.lights.some(l => { const now = l.stateFor(c.dir); if (now === 'green' || Math.abs(sim.wrap(l.s - s)) > l.half + 25) return false; const d = sim.wrap(lineOf(net, l, c.dir) - c.s) * c.dir - c.k.hl; return d > -1 && c.v * c.v / (now === 'red' ? 7 : 5) < d + 1; });
/** Зустрічні йдуть, а зеленому ще довго: на перехресті не стояти, чекати перед своєю стоп-лінією. Скільки до неї, м; 1e9 – лінії немає, її вже минули, м'яко стати вже ніяк або зелене кінчається: тоді виїхати, і зустрічні зараз зупиняться */
const SOON = 6;
function before(net, sim, pl, turn) {
  for (const l of sim.lights) { if (l.stateFor(pl.dir) !== 'green' || Math.abs(sim.wrap(l.s - turn.s)) > l.half + 25) continue; const d = sim.wrap(lineOf(net, l, pl.dir) - pl.s) * pl.dir - pl.front; if (d > -0.3 && pl.v ** 2 / 3 < d + 0.5 && l.stateFor(pl.dir, SOON) === 'green') return Math.max(0.3, d); }
  return 1e9;
}
/** За скільки секунд автопоїзд пройде D метрів, розганяючись на acc до 5,3 м/с: так довго він перекриває зустрічну смугу */
const clearing = (v, D, acc) => { const t = Math.max(0, 5.3 - v) / acc, s = (v + 5.3) / 2 * t; return v > 5.3 || s < D ? t + (D - s) / 5.3 : (Math.sqrt(v * v + 2 * acc * D) - v) / acc; };
const TAIL = 10;   // на стільки метрів позаду місця, де шляхи перетинаються, причіп у повороті заходить на зустрічну смугу: на лівих поворотах у двори й до виїздів виміряно 7,5–8,5 м
/** Лівий поворот: чи заважає зустрічна машина c. d – від носа тягача до місця, де чекаємо */
function blocks(net, sim, pl, turn, c, d) {
  const a = sim.wrap(turn.s - c.s) * c.dir, x = sim.wrap(turn.x - c.s) * c.dir, way = Math.max(0, sim.wrap(turn.x - pl.s) * pl.dir - pl.front);
  if (x < 0 && x + c.k.hl > -TAIL && c.v < 4) return true;   // повільна колона поруч із причепом: він зрізає поворот і зачепив би того, хто вже минув кабіну
  const t = (Math.sqrt(pl.v * pl.v + 3.4 * way) - pl.v) / 1.7; if (x + c.k.hl + 4 < c.v * t * 0.85) return false;   // мине місце, де шляхи перетинаються, раніше, ніж туди доїде тягач, навіть якщо рушить жваво
  const l = sim.lights.find(q => Math.abs(sim.wrap(q.s - turn.s)) < q.half + 25), fresh = l?.stateFor(c.dir) === 'green' && l.stateFor(c.dir, -6) !== 'green';   // щойно загорілося зелене: черга навпроти зараз рушить
  const u = c.mode === 'join' || (l && (c.v > 0.3 || fresh)) ? Math.max(c.v, 7) : c.v, firm = (turn.go && pl.v > 0.6) || (pl.v > 3 && pl.v ** 2 / 2.6 > d - 1);   // уже рушив або м'яко стати вже ніяк: чекати лише того, хто справді близько
  if (turn.go && pl.v > 0.6 && !(c.v < 4 && x < 12) && a - 12 > c.v * c.v / (sim.snow > 0.5 ? 1.6 : 3)) return false;   // уже повертаємо, а він далеко й пригальмує спокійно: не ставати посеред повороту через пів секунди запасу
  return a < (firm ? 6 + u * clearing(pl.v, Math.max(0, d) + 25, sim.snow > 0.5 ? 0.5 : 0.8) : 30 + u * 10) && !yields(c, a) && !held(net, sim, c, turn.s);
}
/** Зелений, але не встигнути: гальмувати здалеку й м'яко, а не коли вже загориться жовтий */
const late = (l, dir, d, v) => v * v / 3 < d && l.stateFor(dir, d / Math.max(4, v) + 0.4) !== 'green';
/** Наскільки сильно треба гальмувати, щоб за 6 м до машини мати її швидкість v */
const hurry = (pl, v = 1e9, gap = 1e9) => Math.max(0, pl.v - v) ** 2 / Math.max(1, gap - 6);
/** Що бачить водій попереду: знак, машина у своїй смузі, стоп-лінія; перед лівим поворотом у двір (route) – зустрічні */
export function scan(net, sim, pl, route = null) {
  let leader = null, stop = null, quits = null; const lane = 1.9 * pl.dir, own = Math.abs(pl.lat - lane) < 1 ? pl.lat : lane;   // ще вивертає у свою смугу – дивитися, хто в ній, а не хто стоїть і пропускає в сусідній. back – обігнав і вертається в нашу смугу, abort – передумав обганяти, або pass – ще обганяє, але вже повільніший за нас: далеко попереду (quits) теж вернеться перед нами, а поруч чекає, доки ми проїдемо, тож перед ним не гальмувати, join – рушає з узбіччя з поворотником: місце їм дати одразу
  for (const c of sim.cars) if (c.active && !(c.mode === 'cross' && c.dir !== pl.dir) && (Math.abs(c.lat - own) < 2.4 || ((c.mode === 'back' || c.mode === 'join' || c.mode === 'abort' || c.mode === 'pass') && c.dir === pl.dir))) { const g = sim.wrap(c.s - pl.s) * pl.dir - pl.front - c.k.hl; if ((c.mode === 'abort' || c.mode === 'pass') && Math.abs(c.lat - own) >= 2.4) { if (g > 10 && g < 80 && c.v > 1 && hurry(pl, c.v, g) > hurry(pl, quits?.v, quits?.gap)) quits = { gap: g, v: c.v }; continue; } if (g > -2 && g < 260 && (!leader || g < leader.gap)) leader = { gap: Math.max(0.3, g), v: c.v * c.dir * pl.dir }; }
  if (quits && hurry(pl, quits.v, quits.gap) > hurry(pl, leader?.v, leader?.gap)) leader = quits;
  for (const l of sim.lights) { if (l.dir && l.dir !== pl.dir) continue; const now = l.stateFor(pl.dir), near = sim.wrap(l.s - pl.s) * pl.dir - l.half - pl.front, d = near > -1 || near < -20 ? near : sim.wrap(lineOf(net, l, pl.dir) - pl.s) * pl.dir - pl.front;   // half може бути більший, ніж до намальованої лінії: поки її не минули, світлофор ще наш
    if (d > -1 && d < 260 && (now === 'red' || (now === 'yellow' && pl.v ** 2 / 4 < d) || (now === 'green' && late(l, pl.dir, d, pl.v)))) stop = Math.min(stop ?? 1e9, Math.max(0.3, d)); }
  for (const w of sim.walks) if (w.busy && sim.inWay(w, pl.dir)) { const d = sim.wrap(w.s - pl.s) * pl.dir - w.half - pl.front; if (d > -0.5 && d < 120) stop = Math.min(stop ?? 1e9, Math.max(0.3, d - 0.8)); }
  if (sim.herd?.on) { const h = sim.herd, d = sim.wrap(h.s - pl.s) * pl.dir - h.half - h.stop - pl.front; if (d > -h.stop && d < 300) stop = Math.min(stop ?? 1e9, Math.max(0.3, d + 2)); }   // череда переходить дорогу
  const turn = leftTurn(net, route); if (turn && turn.dir === pl.dir && !sim.lets) {   // lets – зустрічний уже став і пропускає
    const d = sim.wrap(turn.s - pl.s) * pl.dir - pl.front;
    if (d > -1 && d < 70) { let first = 1e9; for (const c of sim.cars) if (c.active && c.dir !== pl.dir && after(c)) first = Math.min(first, sim.wrap(turn.s - c.s) * c.dir);   // хто їде за тим, що вже поступається, стане за ним
      const wait = sim.cars.some(c => c.active && c.dir !== pl.dir && sim.wrap(turn.s - c.s) * c.dir <= first && blocks(net, sim, pl, turn, c, d)); if (wait) stop = Math.min(stop ?? 1e9, Math.max(0.3, d - 1), before(net, sim, pl, turn)); turn.go = !wait && d < 6; } else turn.go = false;
  }
  else if (turn && sim.lets) { const d = sim.wrap(turn.s - pl.s) * pl.dir - pl.front; turn.go = d > -1 && d < 6; }   // рушив, бо його пропустили: далі це вже його поворот, навіть якщо той, хто пропускав, поїхав
  const node = sim.gate?.(); if (node) {   // перехрестя чи коло: де чекати й хто попереду на справжньому шляху (рахує потік, src/traffic/crossflow.js)
    // звертаємо тут із траси: пропускати довгих на її дузі, якою ми не їдемо, не треба – таке місце чекання лежить ближче, ніж стоп-лінія
    const out = exitAt(net, route), l = out !== null && Math.abs(sim.wrap(out - pl.s)) < 120 ? sim.lights.find(q => q.id === node.id) : null, early = l && node.stop != null && node.stop < sim.wrap(lineOf(net, l, pl.dir) - pl.s) * pl.dir - pl.front - 2;
    if (node.stop != null && !early) {   // вузол і світлофор міряють до тієї самої лінії з різницею до метра: брати ближчу одразу, а то місце зупинки перескакує й гальмо смикає
      const own = sim.lights.find(q => q.id === node.id), d = own ? sim.wrap(lineOf(net, own, pl.dir) - pl.s) * pl.dir - pl.front : 1e9; stop = Math.min(stop ?? 1e9, Math.max(0.3, Math.abs(d - node.stop) < 2.5 ? Math.min(d, node.stop) : node.stop + (node.round ? 1.8 : 0)));   // на колі це місце перед чужою смугою, а не лінія: запас уже в ньому, і зайві 2,5 м робили б гальмо різким
    }
    if (node.inside || node.round) leader = node.leader ?? (node.inside ? null : leader); else if (node.leader && (!leader || node.leader.gap < leader.gap)) leader = node.leader;
  }
  return { limitKmh: limitAhead(net, pl.s, pl.dir), leader, stop, side: swingOut(net, pl), drop: nextDrop(net, pl) };
}
/** Нижчий знак попереду, заради якого гальмувати треба найраніше: { gap, kmh } або null */
function nextDrop(net, pl, o = {}) {
  let best = null, most = 0; for (let d = 5; d <= 330; d += 5) { const kmh = net.at(pl.s + d * pl.dir, o).limitKmh, u = kmh / 3.6; if (pl.v <= u - 0.5) continue; const n = (pl.v ** 2 - (u - 0.5) ** 2) / (2 * d); if (n > most) { most = n; best = { gap: d - 5, kmh }; } } return best;
}
/**
 * Лівий поворот: причіп зрізає до осьової на 59/R − 0,63 м (виміряно, docs/review/turns.md), тож тягач бере ширше ще до дуги, за SWING[1] м, і вертається за SWING[0] м до її кінця. SPARE – запас, м.
 * Повертає зсув праворуч від середини смуги, м; не далі, ніж дозволяє асфальт (right, left у network.at)
 */
const SWING = [6, 18], SPARE = 0;
function swingOut(net, pl, o = {}) {
  let k = 0; for (let at = SWING[0]; at <= SWING[1]; at += 4) { let q = 0; for (let d = -9; d <= 9; d += 3) { net.at(pl.s + (at + d) * pl.dir, o); q += (o.k ?? 0) * pl.dir / 7; } k = Math.max(k, q); } if (k < 1 / 110) return 0;
  net.at(pl.s, o); const edge = pl.dir > 0 ? o.right : o.left, most = edge ? Math.max(0.4, edge - 1.9 - 1.75) : 1.1; return clamp(59 * k + SPARE, 0, most) * Math.min(1, (k - 1 / 110) / (1 / 70 - 1 / 110));
}
const bendOf = a => Math.atan2(Math.sin(a), Math.cos(a));
/**
 * Поворотник: −1 – ліворуч, 1 – праворуч, 0. points, index – маршрут і місце найближчої точки в масиві, як у turnAhead (controls.js).
 * Блимаємо, коли маршрут звертає з дороги або сама дорога повертає на перехресті (network.junctions); звичайний вигин – ні.
 * На колі (junction із rc) – праворуч перед в'їздом і перед виїздом, поки їдемо по колу – ні.
 */
export function turnSignal(net, sim, pl, points, index, reach = 80, o = {}) {
  const i = index >> 1, n = points.length / 2, dir = k => Math.atan2(points[2 * k] - points[2 * k + 2], points[2 * k + 1] - points[2 * k + 3]), len = k => Math.hypot(points[2 * k + 2] - points[2 * k], points[2 * k + 3] - points[2 * k + 1]); if (index < 0 || i + 2 >= n) return 0;
  const road = pl.on && !pl.cross, node = road ? (net.junctions ?? []).find(q => { const d = sim.wrap(q.s - pl.s) * pl.dir, r = (q.rc ?? 10) + 25; return d < reach + r && d > -r; }) : null, ring = (net.junctions ?? []).find(q => q.rc && Math.hypot(q.x - points[2 * i], q.z - points[2 * i + 1]) < q.rc + 45) ?? (node?.rc ? node : null);
  let turn = 0, way = 0, early = 0, h = dir(i); for (let k = i; k + 2 < n && way < reach; k++) {
    const g = dir(k + 1), e = bendOf(g - h); h = g; way += len(k);
    if (Math.abs(e) > 0.004 && turn * e < 0) { if (Math.abs(turn) > 0.12 && !(ring && turn > 0 && way < 24)) break; turn = 0; } turn += e; if (way < 9) early = turn;   // дуга скінчилася, далі інша
    if (Math.abs(turn) > 0.6 && !(ring && turn > 0)) break;
  }
  if (Math.abs(turn) < (Math.abs(early) > 0.1 ? 0.12 : 0.6) || (ring && turn > 0)) return 0;
  if (road && !node && !ring) { net.at(pl.s, o); const a = o.heading; net.at(pl.s + pl.dir * Math.max(20, way), o); if (Math.abs(bendOf(o.heading - a)) > 0.35) return 0; }   // так гне сама дорога
  return turn > 0 ? -1 : 1;
}
/** Водій уже стоїть і пропускає, або на перехресті вирішив їхати після нас (by, plan – src/traffic/junction.js): чекати на нього не треба, інакше обидва стоятимуть вічно */
const yields = (c, d) => (c.v < 0.8 && d > c.k.hl) || after(c), after = c => c.mode === 'cross' && (c.go ? c.plan?.get('player') === -1 : c.by?.id === 'player');
/** Місце відносно дороги біля воріт, поки до неї далі, ніж бачить net.project (12 м): { s, lat } або null */
const GATES = new WeakMap(); const EDGE = 9.2;   // 2,5 м – стільки автопілот лишає до лінії, тож центр тягача стає рівно за EDGE від осьової
function nearGate(net, x, z) {
  let list = GATES.get(net); if (!list) GATES.set(net, list = (net.controls ?? []).filter(c => c.id.startsWith('gate:')).map(c => { const o = net.at(c.s, {}); return { s: c.s, x: o.x, z: o.z, sin: Math.sin(o.heading), cos: Math.cos(o.heading) }; }));
  for (const g of list) { const dx = x - g.x, dz = z - g.z, lat = dx * g.cos - dz * g.sin, along = -dx * g.sin - dz * g.cos; if (Math.abs(lat) < 32 && Math.abs(along) < 16) return { s: g.s + along, lat }; } return null;
}
/** Виїзд із двору: скільки метрів до краю дороги, якщо треба пропустити тих, хто нею їде; null – вільно. Чекати не ближче ніж за 9,2 м від осьової: інакше машини гальмують перед тягачем, а він чекає на них. Хто вже ближче, той виїжджає, якщо машини встигають загальмувати (на снігу потік гальмує в 2,4 раза слабше: SNOW.b у traffic/sim.js). at – net.project(центр тягача), pos – сам центр { x, z }: з ним видно дорогу ще від воріт, тож гальмо м'яке */
export function giveWay(net, sim, at, heading, out = {}, pos = null) {
  if (!at && pos) at = nearGate(net, pos.x, pos.z);
  if (!at || Math.abs(at.lat) < 7.2 || net.junctions?.some(q => q.rc && Math.abs(sim.wrap(at.s - q.s)) < q.rc + 8)) return null; net.at(at.s, out);   // на колі тягач теж далеко від осі, але вже їде
  const toward = Math.sin(out.heading - heading) * at.lat < 0; if (!toward) return null;
  const T = clamp((Math.abs(at.lat) - EDGE - 0.6) / 4, 0, 6);   // за стільки секунд тягач доїде до лінії: важить, де машина буде тоді
  for (const c of sim.cars) if (c.active) { const d = sim.wrap(at.s - c.s) * c.dir - c.v * T; if (d + 0.3 * c.v * T > -c.k.hl - 8 && d < (Math.abs(at.lat) < 9.3 ? 12 + c.v * 3 + c.v * c.v / (sim.snow ? 2.9 : 7) : 20 + c.v * 6.5) && !yields(c, d)) return Math.max(0.3, Math.abs(at.lat) - EDGE + 2.5); }
  return null;
}
const HELD = new WeakMap();   // HELD: { t – відколи тягач стоїть біля лінії (хто довго чекає, задовольняється меншим проміжком), go – плече, з якого вже рушив: рішення не міняє }
/**
 * Під'їзд до перехрестя бічним плечем (network.junctions, не коло): { stop, drop } – стоп-лінія, якщо треба чекати, і знижена швидкість перед вузлом; null – тягач не на плечі.
 * Зі світлофором – лише на своє зелене; завжди пропускає тих, хто ще на перехресті, а без світлофора – і тих, хто до нього під'їжджає. Проминув лінію – їде до кінця, посеред перехрестя не стає. Час до лінії рахуємо не швидше ніж за 20 км/год: тягач іще сповільниться, і «не встигаю» має стати видно завчасно.
 * b – прямокутник тягача { x, z, hl, speed }
 */
export function armStop(net, sim, b, heading, road = null, gated = false) {
  for (const q of net.junctions ?? []) {
    if (q.rc) continue; const dx = b.x - q.x, dz = b.z - q.z; if (dx * dx + dz * dz > 170 * 170) continue;
    for (const a of q.arms ?? []) {
      if (a.ring) continue; const s = Math.sin(a.a), c = Math.cos(a.a), out = -dx * s - dz * c, side = dx * c - dz * s, gap = out - b.hl - a.stop;
      if (out < 0 || Math.abs(side) > 7 || Math.cos(heading - a.a) > -0.5) continue;
      const v = Math.max(0, b.speed), drop = road && lower(b, a.a, road); let m = HELD.get(sim); if (!m) HELD.set(sim, m = { t: sim.time, go: null }); if (v > 0.5) m.t = sim.time; if (gap < -0.3 || m.go === a.id) return { stop: null, drop };
      const wait = { stop: Math.max(0.3, gap), drop }, T = gap / clamp(v, 4, 5.5), into = v < 2 ? 5 : 3, half = net.controls?.find(k => k.id === q.id)?.half ?? 30, l = q.light && sim.lights.find(k => k.id === q.light);
      if (l && (l.stateFor(a.id) !== 'green' || !(l.stateFor(a.id, T + 0.4) === 'green' || v * v / 4 > gap))) return wait;   // своє зелене має ще горіти, коли тягач перетне лінію
      const calm = 1 - 0.55 * Math.min(1, Math.max(0, sim.time - m.t) / 40);
      if (!(l && gated)) for (const k of sim.cars) if (k.active) {   // d – до межі вузла за ходом машини: від'ємне – вона вже на ньому; into – за стільки секунд від лінії тягач буде на її дорозі
        const d = sim.wrap(q.s - k.s) * k.dir - half, end = 9 - 2 * half - k.k.hl; if (d < end) continue;   // дуга скінчилася – машина вже не заважає
        if (d < 1 ? d - k.v * (T + into) > end && k.v > 0.8 : !l && d - k.v * T < (20 + k.v * 6.5) * calm && !yields(k, d)) return wait;
      }
      if (gap < v * v / 2.2 + 3.5) m.go = a.id; return { stop: null, drop };
    }
  }
  const m = HELD.get(sim); if (m) m.go = null; return null;
}
/** Нижчий ліміт попереду на плечі: { gap, kmh } або null. road(x, z) – world.nearestRoad */
function lower(b, a, road) {
  const at = d => road(b.x + Math.sin(a) * d, b.z + Math.cos(a) * d)?.limitKmh ?? 0, now = at(0); for (let d = 8; d <= 104; d += 8) { const kmh = at(d); if (kmh >= now) continue; let p = d - 8, q = d; while (q - p > 0.3) { const m = (p + q) / 2; if (at(m) < now) q = m; else p = m; } return { gap: p, kmh }; } return null;
}
/** Поза головною дорогою (двір, виїзд, плече перехрестя): що бачить водій. road(x, z) – world.nearestRoad: звідси ліміт тут і далі на плечі. Те саме, що scan() для дороги */
export function scanOff(net, sim, b, heading, road) {
  const limitKmh = road(b.x, b.z)?.limitKmh ?? 20, leader = ahead(sim, b, heading), node = sim.gate?.(), from = node?.from && !/:(in|out)$/.test(node.from), arm = armStop(net, sim, b, heading, road, !!from);   // gated: на своє зелене прямо не чекати нікого, а кому поступитися ліворуч і хто ще на перехресті, каже вузол
 
  if (arm && from) { const stop = node.stop === null ? arm.stop : arm.stop === null ? Math.max(0.3, node.stop) : Math.min(arm.stop, Math.max(0.3, node.stop)), front = node.leader; return { limitKmh, leader: front && (!leader || front.gap < leader.gap) ? front : leader, stop, drop: arm.drop }; }   // хто кому поступається на перехресті, вирішує вузол: машини питають його ж
  if (arm) return { limitKmh, leader, ...arm };
  if (net.junctions?.some(q => !q.rc && (b.x - q.x) ** 2 + (b.z - q.z) ** 2 < 24 * 24)) return { limitKmh, leader, stop: null };   // уже на перехресті: доїхати
  return { limitKmh, leader, stop: giveWay(net, sim, net.project(b.x, b.z), heading, {}, b) };
}
/** Сповільнення, щоб через gap метрів мати швидкість u. Зовсім поруч і майже з тією швидкістю – не бити по гальмах, а дотиснути за секунду */
const need = (v, u, gap) => (v > u ? (v * v - u * u) / (2 * Math.max(0.3, (v + u) / 2, gap)) : 0);
/** Те саме до повної зупинки: останній метр котитися, щоб стати без ривка */
const halt = (v, gap) => { const all = Math.min(v < 1.2 ? 1 : 9, v * v / (2 * Math.max(0.05, gap - v * 0.25))); return v > 1.2 && gap > 2.2 ? Math.max(all, need(v, 1.2, gap - 1.8)) : all; };
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/**
 * Водій тримає задумане прискорення want за виміряним: газ і гальмо самі підлаштовуються до маси, підйому й передачі.
 * st: { x, z, heading, speed }. route: { points: [x,z,…] }. o: { limitKmh, leader: { gap, v } | null, stop: м до стоп-лінії | null, snow: 0…1 – на снігу тихіше й далі від машини попереду, drop: { gap, kmh } – найближчий нижчий знак }
 */
export function createAutopilot() {
  let idx = 0, last = null, px = 0, pz = 0, pv = 0, meas = 0, dt = 1 / 60, want = 0, slowing = false, extra = 0, grab = 0, ref = 0, lv = null, la = 0, gap0 = 0, was = 0;
  return function pilot(st, route, { limitKmh = 50, leader = null, stop = null, side = 0, snow = 0, drop = null } = {}) {
    const Q = snow > 0.5 ? SNOW : DRY, v = Math.max(0, st.speed), p = route.points, n = p.length / 2;
    // скільки часу минуло, видно зі шляху: окремого годинника автопілот не має
    { const d = Math.hypot(st.x - px, st.z - pz), m = (v + pv) / 2; if (route !== last || d > 5) { meas = want = extra = ref = 0; slowing = false; lv = null; } else { if (m > 0.5 && d > 0.002) dt = clamp(d / m, 0.004, 0.1); meas += ((v - pv) / dt - meas) * (1 - Math.exp(-dt / 0.2)); } px = st.x; pz = st.z; pv = v; }
    if (side) st = { ...st, x: st.x - Math.cos(st.heading) * side, z: st.z + Math.sin(st.heading) * side };   // side – м праворуч від маршруту (узбіччя)
    if (route !== last) { last = route; idx = 0; let bd = Infinity; for (let i = 0; i < n; i++) { const d = (p[2 * i] - st.x) ** 2 + (p[2 * i + 1] - st.z) ** 2; if (d < bd) { bd = d; idx = i; } } }
    const d2 = i => (p[2 * i] - st.x) ** 2 + (p[2 * i + 1] - st.z) ** 2; while (idx + 1 < n && d2(idx + 1) <= d2(idx)) idx++;
    const step = n > 1 ? Math.hypot(p[2] - p[0], p[3] - p[1]) : 1, look = 6.5 + v * 0.75;
    // місце між точками маршруту: без нього відстань стрибала б на цілий крок, а з нею й педаль та кермо
    const e = Math.min(n - 1, idx + 1), a0 = Math.max(0, e - 1), ex = p[2 * e] - p[2 * a0], ez = p[2 * e + 1] - p[2 * a0 + 1], el = Math.hypot(ex, ez) || 1, along = ((st.x - p[2 * idx]) * ex + (st.z - p[2 * idx + 1]) * ez) / el, left = (n - 1 - idx) * step - along;
    // точка прицілювання – рівно за look метрів, а не найближча далі: крок маршруту 5 м, і на колі тягач зрізав би дугу на півметра
    const q = Math.min(n - 1, idx + Math.max(0, along + look) / step), j = Math.min(n - 1, Math.floor(q)), j1 = Math.min(n - 1, j + 1);
    const dx = p[2 * j] + (p[2 * j1] - p[2 * j]) * (q - j) - st.x, dz = p[2 * j + 1] + (p[2 * j1 + 1] - p[2 * j + 1]) * (q - j) - st.z, right = dx * Math.cos(st.heading) - dz * Math.sin(st.heading), L2 = Math.max(9, dx * dx + dz * dz);
    const angle = Math.atan(WHEELBASE * 2 * right / L2), max = Math.min(STEER_MAX, Math.atan(WHEELBASE * STEER_LAT / Math.max(v * v, 1e-3)));
    // знак, повороти попереду, кінець маршруту
    let vt = Math.max(1.5, (Math.min(limitKmh, Q.top) - (limitKmh > 30 ? UNDER : 0.8)) / 3.6), N = 0; const far = Math.min(n - 2, idx + Math.ceil((v * v / 2 + 30) / step));
    for (let i = Math.max(1, idx - 1); i <= far; i++) { const a = Math.max(0, i - 2), b = Math.min(n - 1, i + 2), h1 = Math.atan2(p[2 * i] - p[2 * a], p[2 * i + 1] - p[2 * a + 1]), h2 = Math.atan2(p[2 * b] - p[2 * i], p[2 * b + 1] - p[2 * i + 1]), turn = Math.abs(Math.atan2(Math.sin(h2 - h1), Math.cos(h2 - h1))), k = turn / (2 * step); if (k > 1e-3) { const u = Math.sqrt((limitKmh > 30 ? 1 : limitKmh > 20 ? 1.12 : 1.35) * Q.lat / k), d = (i - idx) * step - along - 6; if (d <= 0) vt = Math.min(vt, u); else { N = Math.max(N, need(v, u, d)); vt = Math.min(vt, Math.sqrt(u * u + 2 * Q.b * d)); } } }
    if (drop) N = Math.max(N, need(v, Math.max(1.5, (drop.kmh - UNDER) / 3.6), drop.gap - 16));
    const room = Math.min(stop ?? Infinity, left + 0.6) - 2.5; N = Math.max(N, halt(v, room)); let free = clamp(0.8 * (vt - v), -Q.b, Q.a);
    if (leader) {
      if (lv === null || Math.abs(leader.gap - gap0) > 6) { lv = leader.v; la = 0; } la += ((leader.v - lv) / dt - la) * (1 - Math.exp(-dt / 0.35)); lv = leader.v; gap0 = leader.gap;
      const dv = v - leader.v, keep = 3 + Q.T * Math.max(0, leader.v), way = leader.gap - keep; free = Math.min(free, Math.max(dv < 0 ? -0.15 - 0.6 * Math.max(0, 1 + dv / 1.2) : -Q.b, 0.2 * way - 0.6 * dv));   // обігнали й від'їжджають – досить відпустити газ; став упритул і їде з нашою швидкістю – плавно відстати
      // назустріч у нашій смузі: він теж гальмує, тож нам лишається відстань без його шляху (2,5 м/с² сухо, 1,2 у сніг, і 0,8 с, щоб передумати). Ближче, ніж треба обом, – за всю швидкість зближення
      const his = -leader.v, mine = leader.gap - 8 - his * 0.8 - his * his / (snow > 0.5 ? 2.4 : 5), whole = need(dv, 0, leader.gap - 4);
      N = leader.v < -1 ? Math.max(N, leader.gap > dv * 5 ? Math.min(Q.b, need(dv, 0, way)) : mine > 5 ? Math.min(whole, Math.max(Q.b, need(v, 0, mine))) : whole) : Math.max(N, need(dv, 0, way > 0.5 ? way : leader.gap - 4) - 0.7 * clamp(la, 0, 0.9), halt(v, leader.gap - 3 + (la < -0.4 ? leader.v ** 2 / (-2 * (dv < -1.5 ? Math.max(la, -3) : la)) : 1e3 * Math.max(0, leader.v))));   // сам гальмує – рахувати до місця, де він стане (ще швидший за нас – не вважати, що так і битиме по гальмах); розганяється – щойно рушив, тож проміжок росте й сам
    } else lv = null;
    // гальмувати починає, коли вже час, і тоді рівно до кінця; різкіше – лише якщо інакше не встигнути
    if (N > Q.b * 0.85) slowing = true; else if (N < Q.b * 0.3 && room > 6) slowing = false; const goal = Math.max(-6, slowing ? Math.min(free, -N * 1.04) : free), hard = N > 1.7 * Q.b;
    want = clamp(goal, want - (hard ? 9 : Q.jerk * 1.5) * dt, want + (v < 2 ? 2 : 1) * Q.jerk * dt); if (hard && want > goal) want = Math.max(goal, want - 9 * dt);
    ref += (want - ref) * (1 - Math.exp(-dt / 0.45));   // педаль діє не миттєво: порівнювати з тим, що мало б уже статися
    const hold = v < 0.15 && (room < 0.6 || free <= 0.05 || (leader && leader.gap < 4)), done = left < step * 1.5 && v < 0.4; if (hold) { want = Math.max(0, want); want = 0; meas = extra = grab = ref = 0; slowing = false; }
    const top = Math.min(1.6, 9.5 / Math.max(1, v)), gas = (want + 0.064 + 1.1e-4 * v * v) / top + extra, press = want < (was > 0 ? -0.2 : -0.32) && v > 0.1 ? clamp((-want - 0.12) / 8 + grab, 0.01, v < 0.4 ? 0.09 : 1) : 0;
    grab = press ? clamp(grab + clamp(meas - ref, -0.5, 0.5) * 0.10 * dt, -0.12, 0.3) : 0; if (!press && gas > 0 && gas < 1 && v > 0.5) extra = clamp(extra + clamp(ref - meas, -0.4, 0.4) * 0.35 * dt, -0.4, 0.8); was = press;
    return { throttle: hold || press || want < -0.12 ? 0 : clamp(gas, 0, 1), brake: hold ? 0 : press, steer: clamp(angle / max, -1, 1), handbrake: hold || done, run: false, auto: true, pressed: NOPRESS, done, left };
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
