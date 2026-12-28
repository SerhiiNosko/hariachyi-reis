// Версія карти. Дороги перебудовуємо, а збереження живуть довго: хто зупинився на старій карті, має опинитися у своїй смузі, а не в полі чи в будинку.
export const MAP = 2;   // 1 – перше кільце (15 км); 2 – справжні вулиці Харкова й містечка (28.12.2026)
const LANE = 1.9;
/** at { x, z, heading } → те саме, якщо це двір; інакше – найближча дорога, своя смуга, той самий бік руху. near – world.nearestRoad */
export function settleAt(near, at) {
  const r = near(at.x, at.z); if (!r || /^(yard|spur):/.test(r.roadId)) return at;
  const h = r.heading + (Math.cos(at.heading - r.heading) < 0 ? Math.PI : 0); return { x: r.x + Math.cos(h) * LANE, z: r.z - Math.sin(h) * LANE, heading: h };
}
/** Рейс зі збереження старої карти: нове місце, а очікуваний час рахується наново від теперішньої хвилини – довша дорога не робить гравця повільним */
export function moveTrip(near, trip) { return { ...trip, at: Number.isFinite(trip.at?.x + trip.at?.z + trip.at?.heading) ? settleAt(near, trip.at) : trip.at, par: trip.t ?? 0, parFor: null }; }
