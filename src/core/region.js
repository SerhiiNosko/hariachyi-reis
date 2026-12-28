// Переїзд між регіонами: у пам'яті завжди один світ. Чистий модуль, без THREE і DOM: світ, машини й тягач створює main.js через make.
// Порядок: тягач → машини → світ звільнено, доки новий ще не створено; інакше в пам'яті на мить два світи (+350 МБ).
import { exitPose } from './trip.js';

export const HOME = 'east';
const whole = p => [p?.x, p?.z, p?.heading].every(Number.isFinite);   // не сумою: null + 1 – теж число, а NaN у збереженні стає null

/**
 * Де стоїть гравець за збереженням: { region, at }. У старих збереженнях регіону немає – це схід.
 * Регіон, якого в цій збірці немає (проба з ?debug=1), – теж схід, але без координат: вони з іншої карти.
 */
export function savedPlace(save, list) {
  const id = save?.region ?? HOME, known = list.includes(id), at = save?.trip?.at;
  return { region: known ? id : HOME, at: known && whole(at) ? { x: at.x, z: at.z, heading: at.heading } : null };
}

/**
 * Де поставити тягач у новому світі. at – готове місце { x, z, heading }; from – id виїзду, регіон, з якого приїхали, або id двору.
 * Виїзди: world.exits = [{ id, to: регіон, enter: { x, z, heading } }]. Нічого не підійшло – перший двір носом у ворота.
 */
export function entryPose(world, at = null, from = null) {
  if (whole(at)) return at;
  const gate = from && world.exits?.find(e => e.id === from || e.to === from); if (whole(gate?.enter)) return gate.enter;
  const yard = world.sites.find(s => s.id === from) ?? world.sites[0], next = world.sites.find(s => s !== yard) ?? world.exits?.[0];   // двір один – носом до виїзду
  return next ? exitPose(world, yard.id, next.id) : { x: yard.spawn.x, z: yard.spawn.z, heading: yard.spawn.heading };
}

/** Стан машини, який переїзд не змінює. Вантаж, ремені й тент повертає restore() у main.js: вони залежать від рейсу */
export const takeTruck = ({ state: s, cameraMode }) => ({ dents: s.dents, damage: s.damage, fuel: s.fuel, lights: s.lights, camera: cameraMode });
export function giveTruck(truck, k) {
  truck.setDents?.(k.dents, k.damage); truck.refuel?.(k.fuel); truck.state.lights = k.lights; if (k.camera) truck.setCamera?.(k.camera);
}

/**
 * Машини трафіку – теж перешкоди для тягача. Лише окремою функцією: стрілка, створена всередині переїзду, тримала б його змінні,
 * а з ними й попередній світ (виміряно: +340 МБ щоразу).
 */
export function joinTraffic(world, traffic) {
  const still = world.collidersNear; world.collidersNear = (x, z, r, out) => traffic.near(x, z, r, out, still(x, z, r, out));
}

const quietly = f => { try { f(); } catch (e) { console.warn('Переїзд: ' + e.message); } };
const breath = () => new Promise(r => setTimeout(r, 30));   // показати екран переїзду; requestAnimationFrame у схованій вкладці мовчить

/**
 * make:  { world(id), traffic(world), way(world, traffic), truck(world) }
 * leave() – main.js забуває старий світ: усі свої посилання = null, маршрут і місця альбому – порожні.
 * ready({ id, world, traffic, way, truck }) – main.js бере новий світ: слухачі, налаштування, рейс, перший кадр, view.prepare. Може бути async.
 * step(назва) – 'leave' | 'world' | 'cars' | 'ready': для екрана переїзду, перед кожним довгим кроком.
 */
export function createRegions({ scene, make, leave = () => {}, ready = () => {}, step = () => {}, pause = breath }) {
  let now = null, busy = false;

  function drop(set) {
    for (const k of ['truck', 'traffic', 'world']) if (set?.[k]) quietly(() => set[k].dispose());
  }
  /** Світ, що не добудувався, dispose не має: прибираємо все, чого до спроби у сцені не було */
  function sweep(had) {
    for (const o of [...scene.children]) if (!had.has(o)) { scene.remove(o); quietly(() => o.traverse?.(q => { q.geometry?.dispose(); for (const m of [].concat(q.material ?? [])) m.dispose(); })); }
  }
  /** Не в async-функції: її призупинений кадр тримав би старий світ, доки будується новий */
  function release() { const old = now; now = null; leave(); drop(old); }
  async function build(id, at, from, kept) {
    const had = new Set(scene.children), set = { id };
    try {
      step('world'); await pause(); set.world = make.world(id);
      step('cars'); await pause(); set.traffic = make.traffic(set.world); set.way = make.way(set.world, set.traffic); joinTraffic(set.world, set.traffic);
      set.truck = make.truck(set.world); if (kept) giveTruck(set.truck, kept); set.truck.reset(entryPose(set.world, at, from));
      step('ready'); await pause(); now = set; await ready(set);
    } catch (e) { now = null; leave(); drop(set); sweep(had); throw e; }
  }

  return {
    get id() { return now?.id ?? null; }, get busy() { return busy; },
    /**
     * Перейти до регіону. where: { at, from } – див. entryPose. Перший виклик – під час завантаження гри.
     * Повертає { ok: true } або { ok: false, error }: новий регіон не створився, гравець стоїть там, де стояв.
     * Не вдалося й повернутися – кидає помилку: збереження ціле, досить перезавантажити сторінку.
     */
    async enter(id, { at = null, from = null } = {}) {
      if (busy) return { ok: false, error: null }; busy = true;
      try {
        let back = null, kept = null;
        if (now) { const s = now.truck.state; back = { id: now.id, at: { x: s.x, z: s.z, heading: s.heading } }; kept = takeTruck(now.truck); }
        if (now) { step('leave'); await pause(); release(); }
        try { await build(id, at, from, kept); return { ok: true }; } catch (error) { if (!back) throw error; console.error(error); await build(back.id, back.at, null, kept); return { ok: false, error }; }
      } finally { busy = false; }
    }
  };
}
