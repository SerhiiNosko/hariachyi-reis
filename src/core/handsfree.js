// Автопілот для гравця, чистий шлях без подряпин і виклик майстра. Чиста логіка, без THREE і DOM.
// Рішення користувача 28.12.2026: дивитися на дорогу, коли хочеться нічого не робити; після удару відновлюватися просто, але мати інтерес берегтися.
import { remaining } from './trip.js';

/** Чи веде машину гра. Увімкнув, тримаючи газ – спершу відпусти; далі будь-який рух керма, газу чи гальма повертає керування гравцеві */
export function createHandsFree() {
  let on = false, free = false;
  return {
    get on() { return on; },
    start() { on = true; free = false; }, stop() { on = false; },
    /** Раз на кадр. true – гравець щойно взяв кермо */
    step(inp) {
      if (!on) return false; const hands = inp.throttle > 0.1 || inp.brake > 0.1 || Math.abs(inp.steer) > 0.15 || !!inp.handbrake;
      if (!hands) free = true; else if (free) { on = false; return true; } return false;
    }
  };
}
/**
 * Звідки автопілот може рушити. null – просто з місця. Інакше поза на маршруті: машина збоку від дороги або стоїть носом у другий бік.
 * busy(x, z) – чи там хтось є; тоді береться точка трохи далі за маршрутом.
 */
export function joinPose(points, s, busy = () => false) {
  const r = remaining(points, s.x, s.z), last = points.length - 6; if (last < 0) return null;
  const head = i => Math.atan2(points[i] - points[i + 4], points[i + 1] - points[i + 5]), turn = a => Math.abs(Math.atan2(Math.sin(a), Math.cos(a)));
  const at = Math.min(r.index, last); if (r.off < 6 && turn(head(at) - s.heading) < 0.9) return null;
  let i = at; for (let k = 0; k < 40 && i + 2 <= last && busy(points[i], points[i + 1]); k++) i += 2;
  return { x: points[i], z: points[i + 1], heading: head(i) };
}

/** Перший крутий поворот попереду за маршрутом: 'left' | 'right' | null. reach – як далеко дивимось, м */
export function bendAhead(points, x, z, heading, reach = 130) {
  let i = remaining(points, x, z).index, way = 0;
  for (; i + 3 < points.length && way < reach; i += 2) {
    const dx = points[i] - points[i + 2], dz = points[i + 1] - points[i + 3], len = Math.hypot(dx, dz); if (len < 0.01) continue;
    const d = Math.atan2(dx, dz) - heading, turn = Math.atan2(Math.sin(d), Math.cos(d)); if (Math.abs(turn) > 0.7) return turn > 0 ? 'left' : 'right'; way += len;
  }
  return null;
}

/** Повернути на дорогу: за ходом маршруту, на свою смугу. Без маршруту – найближча дорога в той бік, куди дивиться вантажівка */
export function backOnRoad(points, s, road, busy) {
  const p = points && (joinPose(points, s, busy) ?? joinPose(points, { x: s.x, z: s.z, heading: s.heading + Math.PI }, busy)); if (p) return p;
  if (!road) return null; const h = road.heading + (Math.cos(road.heading - s.heading) < 0 ? Math.PI : 0);
  return { x: road.x + Math.cos(h) * 1.9, z: road.z - Math.sin(h) * 1.9, heading: h };
}

/** Чистий шлях: кілометри за кермом без удару й рейси поспіль. clean – запис у збереженні: { m, best, trips } */
export const newClean = () => ({ m: 0, best: 0, trips: 0 });
export function cleanStep(c, metres, hit) { if (hit) { c.m = 0; c.trips = 0; return c; } c.m += metres; if (c.m > c.best) c.best = c.m; return c; }
/** Премія за чисті рейси поспіль до цього: 2 % за кожен, найбільше 10 % */
export const cleanBonus = trips => Math.min(0.1, 0.02 * Math.max(0, trips));
/** Частка шляху, яку гравець проїхав сам: 1 – усе. Премії за їзду отримує той, хто проїхав сам щонайменше половину */
export const ownShare = trip => (trip.m > 0 ? 1 - Math.min(1, (trip.auto ?? 0) / trip.m) : 1);
/** Пошкодження, за яке прийде рахунок: теперішнє й уже виправлене дорогою */
export const billed = (trip, now) => Math.min(1.5, now + (trip.fixed ?? 0));
