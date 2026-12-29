// Чиста логіка рейсу: етапи замовлення й перевірка паркування. Без THREE і DOM.
export const STAGES = ['toMetal', 'toForge', 'forge', 'toCustomer', 'done'];
/** Зимовий рейс: третій, восьмий, тринадцятий… Перший завжди літній. trips – скільки рейсів уже здано */
export const winterTrip = trips => trips % 5 === 2;
export function newTrip(order) { return { orderId: order.id, stage: 'toMetal', plant: null, stress: 0, damage: 0, t: 0, par: 0, seed: Math.floor(Math.random() * 1e6), road: null, ev: null }; }
export const targetSite = (trip, o) => ({ toMetal: o.from, toForge: o.via, forge: o.via, toCustomer: o.to, free: o.to })[trip.stage] ?? null;

/** Поїздка без вантажу до місця, вибраного на карті: етап один – free */
const FREE = { uk: 'Поїздка без вантажу', en: 'Drive without cargo', de: 'Fahrt ohne Ladung' };
export const freeRide = (id, name, city) => ({ id: 'free', title: Object.fromEntries(Object.keys(FREE).map(l => [l, `${FREE[l]}: ${name[l]}, ${city[l]}`])), from: null, via: null, to: id });

/** Чи стоїть автопоїзд у зоні дока (будь-яким боком, майже нерухомо) */
export function inDock(site, box, speed) {
  const d = site.dock, dx = box.x - d.x, dz = box.z - d.z, c = Math.cos(d.heading), s = Math.sin(d.heading);
  const lx = dx * c - dz * s, lz = dx * s + dz * c; // у систему дока: heading 0 → −Z
  return { inside: Math.abs(lx) <= d.w / 2 + 1 && Math.abs(lz) <= d.l / 2 + 3, stopped: Math.abs(speed) < 0.4 };
}
/** Сляби на партію штаб: скільки метрових штаб виходить з одного сляба (3 % на обрізь), стільки слябів і везуть */
const slabMass = ({ spec: q, count }) => { const V = q.h0 * q.b0 * q.L0, n = Math.floor(V * 0.97 / (q.h1 * q.b1 * q.L1)); return Math.ceil(count / n) * V * 7.85e-6; };
/** Перейти до наступного етапу; повертає вантаж для кузова або null */
export function advance(trip, o) {
  const m = o.count * o.unitKg;
  switch (trip.stage) {
    case 'toMetal': trip.stage = 'toForge'; return o.part === 'channel' ? { kind: 'coils', massKg: m * 1.04, count: 3, spec: o.spec } : o.part === 'flat' ? { kind: 'slabs', massKg: slabMass(o), count: 6, spec: o.spec } : { kind: 'bars', massKg: m * 1.2, count: 60, d: o.spec.stock?.d ?? 60 };
    case 'toForge': trip.stage = 'forge'; return null;
    case 'forge': trip.stage = 'toCustomer'; return { kind: { gear: 'gears', channel: 'profiles', flat: 'flats' }[o.part] ?? 'forgings', massKg: m, count: 60, spec: o.spec };
    case 'toCustomer': case 'free': trip.stage = 'done'; return null;
    default: return null;
  }
}
/** Чи вантажівка вже у дворі сайта: тоді метал вантажать одразу, розвертатися до навантаження не треба */
export const inYard = (world, id, s, d = 95) => { const q = world.sites.find(w => w.id === id); return !!q && Math.hypot(q.dock.x - s.x, q.dock.z - s.z) < d; };
/** Відстань уздовж маршруту (масив x,z,…) від найближчої точки до кінця */
export function remaining(points, x, z) {
  let bi = 0, bd = Infinity;
  for (let i = 0; i < points.length; i += 2) { const d = (points[i] - x) ** 2 + (points[i + 1] - z) ** 2; if (d < bd) { bd = d; bi = i; } }
  let L = 0; for (let i = bi + 2; i < points.length; i += 2) L += Math.hypot(points[i] - points[i - 2], points[i + 1] - points[i - 1]);
  return { left: L, off: Math.sqrt(bd), index: bi };
}
/**
 * Маршрут до цілі. З двору – від дока й смугою виїзду, а не петлею через в'їзд: береться найближча точка, де маршрут іде в бік руху тягача.
 * world: { sites, route(from, id) }, s: { x, z, heading }
 */
export function routeFrom(world, s, id) {
  const here = world.sites.find(q => q.id !== id && Math.hypot(q.dock.x - s.x, q.dock.z - s.z) < 75); if (!here) return world.route({ x: s.x, z: s.z }, id);
  const r = world.route({ x: here.dock.x, z: here.dock.z }, id), p = r.points, fx = -Math.sin(s.heading), fz = -Math.cos(s.heading); let i = 0, best = Infinity;
  for (let k = 0; k + 3 < Math.min(p.length, 80); k += 2) { const dx = p[k + 2] - p[k], dz = p[k + 3] - p[k + 1], ahead = (dx * fx + dz * fz) / Math.hypot(dx, dz) > 0.9, d = Math.hypot(p[k] - s.x, p[k + 1] - s.z) + (ahead ? 0 : 40); if (d < best) { best = d; i = k; } }
  if (best > 30) return world.route({ x: s.x, z: s.z }, id);   // стоїть не за ходом виїзду (носом у двір): спершу об'їхати двір по колу, а не розвертатися на місці
  return i ? { ...r, points: p.slice(i), length: remaining(p, p[i], p[i + 1]).left } : r;
}
/** Перший рейс: тягач у дворі носом у ворота, на осі виїзду */
export function exitPose(world, from, id) {
  const st = world.sites.find(q => q.id === from), p = world.route({ x: st.dock.x, z: st.dock.z }, id).points; let i = 0, best = Infinity;
  for (let k = 0; k + 1 < Math.min(p.length, 200); k += 2) { const d = Math.hypot(p[k] - st.spawn.x, p[k + 1] - st.spawn.z); if (d < best) { best = d; i = k; } }
  i = Math.min(i + 8, p.length - 6); const heading = Math.atan2(p[i] - p[i + 4], p[i + 1] - p[i + 5]), back = Math.max(0, Math.hypot(p[i] - st.spawn.x, p[i + 1] - st.spawn.z) - 8);
  return { x: p[i] + Math.sin(heading) * back, z: p[i + 1] + Math.cos(heading) * back, heading };
}
