// Автопілот гравця не застрягає: бачить усе, що стоїть на його справжньому шляху (і на узбіччі), рушає з узбіччя, коли смуга вільна,
// а перед нерухомою перешкодою за 5 с об'їжджає її або від'їжджає назад. Чистий модуль: без THREE і DOM.
export const WAIT = 5;                         // с перед нерухомою перешкодою, після яких автопілот діє сам
const LANE = 1.875, SPACE = 0.6, NEED = 13, BACK = 1.1;   // м – середина смуги; просвіт збоку; м вільного попереду, щоб вивернути повз перешкоду у своїй смузі; м/с заднім ходом
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/**
 * net – world.network, sim – createTrafficSim. Викликати щокадру замість прямого зсуву: way(dt, see, pl, aside, speed, chore)
 *   see – те, що повернув scan (доповнюється: leader, stop, side); pl – traffic.player; aside – { side, stop } від createPullOver; chore – гра саме зупиняється заради вантажу.
 * Повертає true (те саме – way.on), коли треба їхати назад або круто вивернути: тоді way.drive(inp, speed) замінює керування автопілота.
 */
export function createClearway(net, sim) {
  const P = {}, turn = a => Math.atan2(Math.sin(a), Math.cos(a));
  let stuck = 0, hold = 0, side = 0, pass = null, back = 0, from = 0, dist = 0, tries = 0, ready = 0, shy = 0, steer = 0;
  const reset = () => { stuck = hold = side = back = ready = shy = 0; pass = null; tries = 0; };
  /** Черга на світлофор чи перед ворітьми – не перешкода: ті, хто в ній, самі поїдуть */
  const queue = w => !w.body && w.mode === 'lane' && w.stuck < 20 && !w.limp;
  function way(dt, see, pl, aside, speed, chore) {
    const v = Math.abs(speed), pull = aside?.side ?? 0; pl.side = chore ? Math.max(pull, 0.1) : pull; pl.leave = way.on = way.back = false; if (!pl.on || pl.cross) { reset(); return false; }
    dist += v * dt; const lat = pl.lat * pl.dir, red = see.stop != null;
    // куди веде гра: на узбіччя заради вантажу; назад у смугу – одразу, якщо попереду хтось стоїть
    let to = pull; if (!chore && pull > 0 && sim.before(pl, pull, null, 40)) to = 0;
    // рушаємо з узбіччя – спершу пропустити тих, хто їде смугою; довго не вдається – виїжджаємо, коли вони встигають загальмувати
    if (!chore && lat > LANE + 1 && v < 1.5 && !pass) { hold += dt; pl.leave = hold > 5; if (!sim.laneFree(pl, LANE, 6, hold < 8 ? 4.5 : hold < 25 ? 2.2 : 1.2)) { see.stop = 0.3; see.side = (see.side ?? 0) + to; see.wait = true; return false; } } else if (v > 1.5) hold = 0;
    if (pass) {
      const o = pass.who, d = o.active ? sim.wrap(o.s - pl.s) * pl.dir : -99; pass.t += dt;
      if (d < -(pl.rear + o.k.hl + 3) || pass.t > 60) { pass = null; side = 0; } else to = side = pass.side;
    }
    const err = pass ? LANE + pass.side - lat : 0;   // скільки ще зсуватися
    const ob = sim.before(pl, to, pass?.who); if (ob && (!see.leader || ob.gap < see.leader.gap || pass)) see.leader = { gap: Math.max(0.3, ob.gap), v: ob.v }; if (pass && !ob) see.leader = null;
    if (pass) {   // спершу вивернути крутіше й дуже повільно, далі рівно вздовж
      const o = pass.who, d = sim.wrap(o.s - pl.s) * pl.dir - pl.front - o.k.hl, clear = pass.lo - lat - pl.hw; see.limitKmh = Math.min(see.limitKmh, err < -0.35 ? 9 : 18); see.side = to;
      if (err < -0.35 && pl.parts) { net.at(pl.s, P); const off = turn(pl.parts[0].heading - P.heading - (pl.dir < 0 ? Math.PI : 0)); steer = clamp((off - clamp(-err * 0.3, 0, 0.42)) * 2.4, -1, 1); way.on = true; }
      if (d > -0.5 && d < 1.6 && clear < 0.15) { pass = null; side = 0; stuck = WAIT; see.leader = { gap: 0.3, v: 0 }; way.on = false; } return way.on;   // не вписується – ще раз назад
    }
    // повз того, хто стоїть на узбіччі, – трохи лівіше, доки не мине причіп
    let near = 0; for (const list of [sim.cars, sim.loose]) for (const c of list) if (c.active && (list === sim.cars || c.id >= 1000) && c.v < 4 && c.lat * pl.dir > 3) { const d = sim.wrap(c.s - pl.s) * pl.dir; if (d > -pl.rear - c.k.hl - 2 && d < 45) near = Math.min(near, Math.max(-0.45, c.lat * pl.dir - c.k.hw - pl.hw - 0.85 - LANE)); }
    shy += clamp((to > 0.1 ? 0 : near) - shy, -0.4 * dt, 0.4 * dt); see.side = (see.side ?? 0) + to + shy;
    // стоїмо перед нерухомим
    const still = ob && ob.gap < 17 && Math.abs(ob.v) < 0.4 && !queue(ob.who); if (ob && Math.abs(ob.v) < 0.4 && !queue(ob.who) && !chore) see.leader.gap = Math.max(0.3, Math.min(see.leader.gap, ob.gap - NEED + 2));   // зупинитися не впритул, а так, щоб потім вивернути
    if (back > 0) { if (dist - from > back || sim.behind(pl) < 1.2 || !ob) { back = 0; stuck = WAIT; ready = 60; } else return (way.on = way.back = true); }
    ready = still ? Math.max(0, ready - dt) : 0; stuck = still && v < 0.4 && !red && !chore ? stuck + dt : Math.max(0, stuck - dt * 2); if (ready) see.stop = 0.3; if (stuck < WAIT || !ob) return false;   // авто, за яким довго стояли, могло зникнути за один кадр
    const w = ob.lo - pl.hw - SPACE - LANE, shift = Math.min(0, w), over = LANE + shift - pl.hw < 0.1, len = ob.gap + pl.front + 2 * ob.who.k.hl + pl.rear + 12, need = Math.min(NEED + 5, 3 + (NEED - 3) * clamp((lat - LANE - shift) / 3.5, 0, 1) + tries * 1.5);
    if (shift > -4.4 && ob.gap >= need) { if (!over || sim.laneFree(pl, LANE + shift, len, len / (stuck > 15 ? 6 : 4), ob.who)) { pass = { who: ob.who, side: shift, lo: ob.lo, t: 0 }; side = shift; stuck = ready = 0; if (!red) see.stop = null; return false; } }
    else if (ob.gap < need && tries < 6) { const room = sim.behind(pl) - 1.5; if (room > 1) { back = Math.min(room, need - ob.gap + 2); from = dist; tries++; return (way.on = way.back = true); } }
    return false;
  }
  way.on = way.back = false;
  /** Керування замість автопілота: назад – повільно й прямо, причіп тримає рівно помічник заднього ходу; повз перешкоду – крутіше, ніж уміє звичайне слідкування за маршрутом */
  way.drive = (inp, speed) => (!way.back ? { ...inp, steer } : { ...inp, throttle: speed < -BACK - 0.2 ? 0.25 : 0, brake: speed > -BACK ? 0.45 : 0, steer: 0, handbrake: false, done: false });
  /** Гравець узяв кермо: забути все й зняти позначки, на які зважають інші машини */
  way.reset = pl => { reset(); way.on = way.back = false; if (pl) { pl.side = 0; pl.leave = false; } }; Object.defineProperty(way, 'state', { get: () => ({ stuck, back, pass: pass && pass.side, hold }) });
  return way;
}
