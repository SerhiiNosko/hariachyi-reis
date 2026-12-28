// Маневр «Розвернутися»: на кишені або колом. Чиста логіка, без THREE і DOM: будує шлях, каже, коли чекати й куди блимати, а веде той самий автопілот.
// Розміри – docs/review/turns.md. Кишеня: network.turnouts = [{ s, side, right, left, before, after }], коло: network.junctions із rc (радіус шляху тягача), x, z, s.
const LANE = 1.9, R = 8.5, OVER = 4, RE = 25, STEP = 2, HOLD = 7, SLOW = 11, KEEP = 27;
// R – півколо, OVER – на стільки м вихід далі за зустрічну смугу, RE – дуга в'їзду на коло, HOLD – де чекає ніс тягача перед півколом, SLOW – км/год на півколі, KEEP – на стільки м від місця з обох боків зупиняється потік
const smooth = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
/** Точка дороги: d м від s0 за рухом dir, lat м праворуч від осі */
const on = (net, s0, dir, d, lat, o) => { net.at(s0 + d * dir, o); return [o.x + Math.cos(o.heading) * lat * dir, o.z - Math.sin(o.heading) * lat * dir]; };
/** Куди можна розвернутися: найближче місце попереду, до якого ще можна спокійно пригальмувати, або null. Чужа кишеня (side інший) не годиться */
export function turnBackAt(net, sim, pl, reach = 260) {
  if (!pl.on || pl.cross) return null; let best = null; const see = (kind, q, lead) => { const d = sim.wrap(q.s - pl.s) * pl.dir - lead; if (d > pl.v * pl.v / 2.2 + 12 && d < reach && (!best || d < best.d)) best = { kind, spot: q, d }; };
  for (const q of net.turnouts ?? []) if (!q.side || q.side === pl.dir) see('pocket', q, (q.before ?? 32) + 6);
  for (const q of net.junctions ?? []) if (q.rc) see('ring', q, q.rc + 45); return best;
}
/** Шлях розвороту від теперішнього місця: { points, hold – м від початку до точки, де чекати, поки вільно (кишеня), enter – м до в'їзду на коло } */
export function planTurnBack(net, sim, pl, { kind, spot }) {
  const P = [], o = {}, dir = pl.dir, put = p => P.push(p[0], p[1]), far = sim.wrap(spot.s - pl.s) * dir; let hold = null, enter = null;
  if (kind === 'pocket') {
    const before = spot.before ?? 32, out = 2 * R - LANE - OVER; for (let d = -far; d < 0; d += STEP) put(on(net, spot.s, dir, d, LANE + (out - LANE) * smooth((d + before) / before), o));
    hold = P.length / 2 * STEP - HOLD; const c = on(net, spot.s, dir, 0, out - R, o), h = o.heading + (dir > 0 ? 0 : Math.PI), fx = -Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
    for (let a = 0; a < Math.PI; a += STEP / R) put([c[0] + (rx * Math.cos(a) + fx * Math.sin(a)) * R, c[1] + (rz * Math.cos(a) + fz * Math.sin(a)) * R]);
    for (let d = 0; d < before + 90; d += STEP) put(on(net, spot.s, dir, -d, -LANE - OVER * (1 - smooth(d / before)), o));
  } else {
    // коло проїжджаємо повністю: в'їзд праворуч, ліворуч довкола острівця, виїзд у той самий бік, звідки приїхали. Плече – пряма до центра
    const e = Math.sqrt((spot.rc + RE) ** 2 - (LANE + RE) ** 2), a0 = Math.atan2(e, LANE + RE); net.at(spot.s - (e + 6) * dir, o); let ux = spot.x - o.x, uz = spot.z - o.z; const l = Math.hypot(ux, uz); ux /= l; uz /= l; const rx = -uz, rz = ux;
    const xy = (r, f) => [spot.x + rx * r + ux * f, spot.z + rz * r + uz * f];             // r – праворуч від плеча, f – уперед від центра
    for (let d = -far; d < -e - 6; d += STEP) put(on(net, spot.s, dir, d, LANE, o)); for (let f = -e - 6; f < -e; f += STEP) put(xy(LANE, f)); enter = P.length / 2 * STEP;
    for (let a = 0; a < a0; a += STEP / RE) put(xy(LANE + RE - RE * Math.cos(a), -e + RE * Math.sin(a)));
    const from = -Math.PI / 2 + (Math.PI / 2 - a0), to = 2 * Math.PI - from - Math.PI; for (let a = from; a < to; a += STEP / spot.rc) put(xy(spot.rc * Math.cos(a), spot.rc * Math.sin(a)));
    for (let a = a0; a > 0; a -= STEP / RE) put(xy(-LANE - RE + RE * Math.cos(a), -e + RE * Math.sin(a)));
    for (let f = e; f < e + 6; f += STEP) put(xy(-LANE, -f)); for (let d = e + 6; d < e + 100; d += STEP) put(on(net, spot.s, dir, -d, -LANE, o));
  }
  return { points: Float32Array.from(P), hold, enter, kind, spot, dir };
}
/**
 * Чи можна зараз виїхати півколом через обидві смуги. Потік уже попрошено зачекати (sim.hold), тож заважає лише той, хто всередині відрізка або вже не встигне спокійно стати перед ним.
 * Хто стоїть – не заважає. Перепитуємо, доки ще можна спокійно стати перед місцем.
 */
export function crossClear(sim, s, snow = false) {
  for (const c of sim.cars) if (c.active) {
    const d = sim.wrap(s - c.s) * c.dir - KEEP - c.k.hl; if (d < -2 * KEEP - 2 * c.k.hl) continue;
    if (c.mode === 'pass' ? d < c.v * 16 : d < c.v * c.v / (snow ? 2.4 : 4) + 2 && !(c.v < 0.8 && d > -2)) return false;   // хто обганяє колону, тому стати ніде: дочекатися
  } return true;
}
/**
 * Розворот від початку до кінця; веде той самий автопілот. У main.js:
 *   turn.can(net, sim, player) → { kind: 'pocket' | 'ring', d } або null – чи показувати кнопку (d – скільки метрів до місця);
 *   turn.start(net, sim, player) → true, якщо почали; далі, поки turn.on: const m = turn.step(sim, box, speed, see); inp = pilot(поза, turn.route, m); truck.setSignal(m.blink);
 *   m.done – розвернулися й стоїмо у своїй смузі (один раз, далі turn.on = false); turn.stop(sim) – гравець узяв кермо.
 * На час перетину просить потік зачекати: sim.hold = { on, s, half, stop }, потім null (той самий вигляд, що в sim.herd).
 * see – те, що дав scan (або { limitKmh, stop } поза дорогою), разом зі snow; на колі see.stop має враховувати, чи вільно в'їхати (sim.gate).
 */
export function createTurnBack() {
  let plan = null, i = 0, going = false;
  return {
    get on() { return !!plan; }, get route() { return plan; }, stop(sim) { plan = null; if (sim) sim.hold = null; }, can: turnBackAt,
    start(net, sim, pl) { const q = turnBackAt(net, sim, pl); if (!q) return false; plan = planTurnBack(net, sim, pl, q); i = 0; going = false; return true; },
    step(sim, b, v, see = {}) {
      if (!plan) return null; const p = plan.points, n = p.length / 2, d2 = k => (p[2 * k] - b.x) ** 2 + (p[2 * k + 1] - b.z) ** 2; while (i + 1 < n && d2(i + 1) <= d2(i)) i++;
      const way = i * STEP, left = (n - 1 - i) * STEP; let { stop = null, leader = null, drop = null, limitKmh = 50, snow = 0 } = see, blink = 0;
      if (plan.kind === 'pocket') {
        const to = plan.hold - way - b.hl, bow = way > plan.hold - 50 && way < plan.hold + HOLD + Math.PI * R + 10; stop = way < plan.hold - 40 ? stop : null;   // далі їдемо не своєю смугою: її правила не для нас
        const asks = way > plan.hold - 45 && way < plan.hold + HOLD + Math.PI * R + 22; if (asks !== !!sim.hold) sim.hold = asks ? { on: true, s: plan.spot.s, half: KEEP, stop: 3 } : null;   // причіп зійшов зі смуг – потік рушає
        if (!going || to > v * v / 2 + 1) { going = to < v * v / 1.8 + 4 && crossClear(sim, plan.spot.s, snow > 0.5); if (!going) { if (to > -4) stop = Math.min(stop ?? 1e9, Math.max(0.3, to)); else going = true; } }
        if (bow) { leader = null; drop = null; limitKmh = Math.min(limitKmh, SLOW); } blink = way < plan.hold - 110 ? 0 : way < plan.hold - 25 ? 1 : way < plan.hold + HOLD + Math.PI * R + 30 ? -1 : 0;
      } else blink = (way > plan.enter - 60 && way < plan.enter + 20) || (left > 98 && left < 142) ? 1 : 0;   // праворуч перед в'їздом і перед виїздом
      const done = left < 60;   // шлях довший, ніж треба: автопілот не скидає газ перед його кінцем
      if (done) plan = null; return { stop, leader, drop, limitKmh, snow, side: 0, blink, done };
    }
  };
}
