// Виїзди між регіонами: де вони, як до них їхати й куди вони ведуть. Чистий модуль, без THREE і DOM; сам переїзд – core/region.js.
// Виїзд у даних регіону: exits: [{ id, at, to, near, label }].
//   at – id другорядної дороги (sides) або плеча перехрестя ('x_poltava:ahead'); side – бік, якщо дорога перетинає трасу; to – регіон;
//   near – двір, біля міста якого виїзд (для місця вантажівки на карті); label – готовий напис { uk, en, de }: «Виїзд на Кременчук».
// Немає такої дороги в регіоні – немає й виїзду: карта від цього не ламається.

/** На бічній дорозі, м від її початку: LINE – тут регіон закінчується, STOP – кінець маршруту (далі за LINE, щоб автопілот не гальмував), START – де з'являється той, хто приїхав */
export const LINE = 92, STOP = 140, START = 118;
const LANE = 1.875, WIDTH = 12;                         // вісь смуги від осі дороги; на скільки вбік від осі ще вважаємо, що їдемо цією дорогою
const RIGHT = 11, LEFT = 11, SWING = [1.5, 0.7], WIDE = [1, 1];   // радіус повороту праворуч і ліворуч, м; зсув від смуги до й після дуги, м: праворуч – уліво, ліворуч – управо. Підібрано проїздом автопоїзда, щоб причіп не зачепив тих, хто чекає на плечі (dev/kremenchuk/gates.mjs)

const FADE = 25, add = (p, d, k) => [p[0] + d[0] * k, p[1] + d[1] * k], smooth = t => { const c = Math.min(1, Math.max(0, t)); return c * c * (3 - 2 * c); };
const right = d => [-d[1], d[0]], dot = (a, b) => a[0] * b[0] + a[1] * b[1];

/** Виїзди регіону з місцями. roads – world.roads */
export function gatesOf(roads) {
  return (roads.map.exits ?? []).flatMap(e => {
    const f = roads.sides.find(q => q.id === e.at && (!e.side || q.side === e.side)); if (!f) return [];
    const p = f.world(-LANE, START), q = f.world(LANE, LINE);
    return [{ ...e, arm: f, x: q.x, z: q.z, enter: { x: p.x, z: p.z, heading: f.heading + Math.PI } }];
  });
}
/** Точка в координатах бічної дороги: b – від траси, u – праворуч від осі, якщо їхати геть від траси */
const local = (g, p) => { const d = [p.x - g.arm.o.x, p.z - g.arm.o.z]; return { u: dot(d, g.arm.U), b: dot(d, g.arm.V) }; };
const onArm = (g, p) => { const { u, b } = local(g, p); return Math.abs(u) < WIDTH && b > 22 && b < g.arm.len + 25; };
/**
 * Чи тягач за межею регіону. Питати лише про виїзд, до якого зараз веде рейс. Куди дивиться ніс, не важить: хто щойно приїхав і вирішив вернутися, стоїть за межею носом у регіон.
 * Туди-сюди гра не стрибатиме: найкоротший шлях регіонами (path) двічі через ту саму межу не йде.
 */
export const gone = (g, s) => { const { u, b } = local(g, s); return Math.abs(u) < WIDTH && b > LINE; };
/**
 * Вільна їзда: виїзд, до якого гравець звернув сам, – або null. Тягач на його дорозі носом геть від траси, і карта за нею відкрита (maps).
 * Хто щойно приїхав, стоїть носом у регіон: йому нічого не пропонуємо. Напис кнопки – exits[].go
 */
export const offered = (world, maps, s) => world.exits?.find(g => maps[g.to] && onArm(g, s) && -Math.sin(s.heading) * g.arm.V[0] - Math.cos(s.heading) * g.arm.V[1] > 0.7) ?? null;

// ── дорога до виїзду й від нього ──
const lane = (g, out, b) => { const p = g.arm.world(out ? LANE : -LANE, b); return [p.x, p.z]; };      // права смуга за ходом руху
const lanes = (g, out, b0, b1) => { const m = Math.max(1, Math.round(Math.abs(b1 - b0) / 2)); return Array.from({ length: m + 1 }, (_, i) => lane(g, out, b0 + (b1 - b0) * i / m)); };
/**
 * Поворот дугою: before – точки своєю смугою до перехрестя, after – смугою після нього; біля перехрестя обидві прямі.
 * Праворуч тягач бере ширше: до дуги відходить до осьової на SWING[0] м, після неї – на SWING[1], інакше причіп зрізає кут по траві.
 */
function bend(before, after) {
  const P = before.at(-1), Q = after[0], u = unit(before.at(-2), P), v = unit(Q, after[1]), sin = u[0] * v[1] - u[1] * v[0], turn = Math.atan2(sin, dot(u, v)); if (Math.abs(turn) < 0.35) return [...before, ...after];   // майже прямо
  const s = Math.sign(turn), n = right(u), w = right(v), wide = turn > 0 ? SWING : [-WIDE[0], -WIDE[1]], A = add(P, n, -wide[0]), B = add(Q, w, -wide[1]), k = ((B[0] - A[0]) * v[1] - (B[1] - A[1]) * v[0]) / sin, I = add(A, u, k);
  const half = Math.tan(Math.abs(turn) / 2), T = Math.min((turn > 0 ? RIGHT : LEFT) * half, Math.max(1, Math.min(k, dot([B[0] - I[0], B[1] - I[1]], v)))), R = T / half, a0 = add(I, u, -T), a1 = add(I, v, T), c = add(a0, n, s * R), arc = [];
  for (let i = 0, m = Math.max(4, Math.ceil(Math.abs(turn) * R / 2)); i <= m; i++) { const a = turn * i / m, x = a0[0] - c[0], z = a0[1] - c[1]; arc.push([c[0] + x * Math.cos(a) - z * Math.sin(a), c[1] + x * Math.sin(a) + z * Math.cos(a)]); }
  // смуги дотягуємо до дуги; на FADE м від неї тягач вертається у свою смугу. Саме відстань, а не проєкція на напрям: траса – кільце, і далеко звідси проєкція знову від'ємна
  const fade = (q, c, e, by) => add(q, e, -by * (1 - smooth(Math.hypot(q[0] - c[0], q[1] - c[1]) / FADE))), line = (q, d, l) => Array.from({ length: Math.max(0, Math.ceil(l / 2)) }, (_, i) => add(q, d, 2 * (i + 1)));
  const head = [...before, ...line(P, u, k - T)].map(q => [q, dot([a0[0] - q[0], a0[1] - q[1]], u)]).filter(([q, d]) => d > 0.5 || Math.hypot(q[0] - a0[0], q[1] - a0[1]) > 80).map(([q]) => fade(q, a0, n, wide[0]));
  const tail = [...line(Q, [-v[0], -v[1]], dot([Q[0] - a1[0], Q[1] - a1[1]], v)).reverse(), ...after].map(q => [q, dot([q[0] - a1[0], q[1] - a1[1]], v)]).filter(([q, d]) => d > 0.5 || Math.hypot(q[0] - a1[0], q[1] - a1[1]) > 80).map(([q]) => fade(q, a1, w, wide[1]));
  return [...head, ...arc, ...tail];
}
/** Маршрут у тому самому вигляді, що й roads.route(): рівномірний крок, { points: x,z,…; length } */
function even(pts, step) {
  const p = pts.filter((q, i) => !i || Math.hypot(q[0] - pts[i - 1][0], q[1] - pts[i - 1][1]) > 0.01), at = [0]; for (let i = 1; i < p.length; i++) at.push(at[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]));
  const length = at.at(-1), m = Math.max(1, Math.ceil(length / step)), points = new Float32Array((m + 1) * 2); let i = 1;
  for (let q = 0; q <= m; q++) { const t = length * q / m; while (i + 1 < p.length && at[i] < t) i++; const f = at[i] > at[i - 1] ? Math.min(1, (t - at[i - 1]) / (at[i] - at[i - 1])) : 0; points[2 * q] = p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f; points[2 * q + 1] = p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f; }
  return { points, length };
}
const pairs = a => { const o = []; for (let i = 0; i < a.length; i += 2) o.push([a[i], a[i + 1]]); return o; }, unit = (a, b) => { const l = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1; return [(b[0] - a[0]) / l, (b[1] - a[1]) / l]; };
/** З якої відстані від центра траса вже пряма: на перехресті – за дугою, на звичайному примиканні – 30 м */
const reach = g => (g.arm.hub ? Math.max(...g.arm.hub.legs.map(q => q.reach)) + 1 : 30);

/** Траса → виїзд. ring – точки маршруту до центра примикання */
function leave(g, ring) {
  const C = [g.arm.o.x, g.arm.o.z], hub = g.arm.hub, far = p => Math.hypot(p[0] - C[0], p[1] - C[1]), end = lane(g, true, STOP);
  if (hub?.round) { const leg = near(hub, ring[Math.max(0, first(ring, p => far(p) < 80) - 1)], C), way = hub.path([-leg[0], -leg[1]], g.arm.V); return [...ring.slice(0, first(ring, p => far(p) < way.from + 1)), ...way, lane(g, true, Math.max(hub.tan, way.from + 4)), end]; }
  const D = reach(g), i = first(ring, p => far(p) < D), head = ring.slice(0, Math.max(1, i)); if (head.length < 2) return [head[0], ...lanes(g, true, D, STOP)];   // уже на перехресті
  return bend(head, lanes(g, true, D, STOP));
}
/** Виїзд → траса: те саме навпаки. from – де стоїть тягач на бічній дорозі */
function join(g, ring, from) {
  const C = [g.arm.o.x, g.arm.o.z], hub = g.arm.hub, V = [-g.arm.V[0], -g.arm.V[1]], far = p => Math.hypot(p[0] - C[0], p[1] - C[1]), b0 = Math.max(24, local(g, from).b), start = lane(g, false, b0);
  if (hub?.round) { const leg = near(hub, ring[Math.min(ring.length - 1, last(ring, p => far(p) < 80) + 1)], C), way = hub.path(V, leg), k = last(ring, p => far(p) < way.from + 1); return [start, ...(b0 > way.from + 6 ? [lane(g, false, way.from + 4)] : []), ...way, ...ring.slice(k + 1)]; }
  const D = reach(g), k = last(ring, p => far(p) < D), tail = ring.slice(k + 1); if (tail.length < 2) return [start, ring.at(-1)];
  return bend(lanes(g, false, b0, Math.min(b0 - 2, D)), tail);
}
const first = (a, f) => { const i = a.findIndex(f); return i < 0 ? a.length : i; }, last = (a, f) => { for (let i = a.length; i-- > 0;) if (f(a[i])) return i; return -1; };
/** Плече самої траси, у бік якого лежить точка: маршрут приходить звідти або йде туди */
const near = (hub, p, C) => { const t = unit(C, p), l = hub.legs.filter(q => q.ring); return l.reduce((a, b) => (dot(b.d, t) > dot(a.d, t) ? b : a)).d; };

/**
 * Світ із виїздами: world.exits і world.route(), що розуміє id виїзду так само, як id двору, а також старт із бічної дороги.
 * Навігатор, автопілот і маршрут на міні-карті беруть світ, як і раніше.
 * through [x, z] у даних виїзду – через яку точку кільця вести від нього до двору, хай навіть це довше: у Києві – через Південний міст. Діє лише між виїздом і цією точкою,
 * тому залежить тільки від місця тягача: хто точку проїхав або поїхав іншим боком, далі має звичайний найкоротший шлях. До виїзду теж веде найкоротший.
 */
export function openGates(world) {
  const gates = gatesOf(world.roads), plain = world.route; world.exits = gates; if (!gates.length) return world;
  const { L, nearestRing } = world.roads, mod = q => ((q % L) + L) % L, at = (x, z) => nearestRing(x, z).s, vias = [];
  for (const g of gates) if (g.through) for (const st of world.roads.sites) {   // бік, у який від виїзду ближче до точки; двір має бути за нею
    const s = at(...g.through), dir = mod(s - g.arm.s) <= L / 2 ? 1 : -1, far = mod(dir * (s - g.arm.s)); if (mod(dir * (st.s - g.arm.s)) > far) vias.push({ to: st.id, x: g.through[0], z: g.through[1], s0: g.arm.s, dir, far });
  }
  const ring = (from, to, step) => {
    const v = typeof to === 'string' && typeof from !== 'string' && vias.find(q => q.to === to && mod(q.dir * (at(from.x, from.z) - q.s0) + 20) < q.far); if (!v) return plain(from, to, step);
    const a = pairs(plain(from, v, 2).points), b = pairs(plain(v, to, 2).points); return even([...a, ...b.slice(1)], step);
  };
  world.route = (from, to, step = 5) => {
    const a = typeof from === 'string' ? null : gates.find(g => onArm(g, from)), b = typeof to === 'string' ? gates.find(g => g.id === to) : null; if (!a && !b) return ring(from, to, step);
    if (a && a === b) return even([lane(b, true, Math.min(local(a, from).b, LINE)), lane(b, true, STOP)], step);
    const mid = g => ({ x: g.arm.o.x, z: g.arm.o.z }); let pts = pairs(ring(a ? mid(a) : from, b ? mid(b) : to, 2).points); if (a) pts = join(a, pts, from); if (b) pts = leave(b, pts); return even(pts, step);
  };
  return world;
}

// ── куди їхати, якщо двір в іншому регіоні ──
// maps – карти, відкриті гравцеві: { east: { sites, exits }, … }
/** Регіон, де стоїть двір, або null */
export const regionOf = (maps, site) => Object.keys(maps).find(id => maps[id].sites.some(s => s.id === site)) ?? null;
/** Найкоротший шлях регіонами: ['east', …, 'kyiv']; дороги немає – null */
export function path(maps, from, to) {
  const back = { [from]: null }, queue = [from]; if (!maps[from] || !maps[to]) return null;
  for (const id of queue) { if (id === to) { const out = []; for (let q = to; q; q = back[q]) out.unshift(q); return out; } for (const e of maps[id].exits ?? []) if (maps[e.to] && !(e.to in back)) { back[e.to] = id; queue.push(e.to); } }
  return null;
}
/** Куди вести тягач зараз: id двору, якщо він у цьому світі, інакше id виїзду; null – дороги немає. here – теперішній регіон */
export function aim(world, maps, here, site) {
  if (!site || world.sites.some(s => s.id === site)) return site ?? null;
  const next = path(maps, here, regionOf(maps, site))?.[1]; return world.exits?.find(e => e.to === next)?.id ?? null;
}
/** Частина перегону на карті України: дворі-орієнтири { from, to }. До виїзду – від двору до міста біля виїзду, далі – від того міста */
export function part(maps, here, from, to) {
  const link = (a, b) => maps[a]?.exits?.find(e => e.to === b)?.near, A = regionOf(maps, from), B = regionOf(maps, to), before = A !== here && path(maps, A, here)?.at(-2), after = B !== here && path(maps, here, B)?.[1];
  return { from: before ? link(before, here) ?? from : from, to: after ? link(here, after) ?? to : to };
}
/** Почався новий відрізок (етап у цьому регіоні): true один раз. Повернутися через межу й отримати норму часу вдруге не можна. east – як у старих збереженнях, без назви регіону */
export function newPart(trip, region, length) {
  const key = region === 'east' ? trip.stage : `${trip.stage}@${region}`, had = (trip.parFor ?? '').split(' '), fresh = !had.includes(key);
  if (fresh) trip.parFor = [...had.filter(k => k.split('@')[0] === trip.stage), key].join(' '); if (fresh || !trip.partLen) trip.partLen = length; return fresh;
}
