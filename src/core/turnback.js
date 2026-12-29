// Маневр «Розвернутися»: на кишені, колом або на майданчику бічного плеча. Чиста логіка, без THREE і DOM: будує шлях, каже, коли чекати й куди блимати, а веде той самий автопілот.
// Розміри – docs/review/turns.md. Кишеня: network.turnouts = [{ s, side, right, left, before, after }], коло: network.junctions із rc (радіус шляху тягача), x, z, s.
// Плече: junctions[].arms[].turn = { b – середина майданчика, м від центра вузла, half, taper, pave }, дорога – arm.at(d), курс назовні. Геометрія та сама, що в кишені.
// Бічна дорога: network.sideTurns – той самий вигляд, d – від осі траси. Машини потоку туди не їздять, тож притримувати нікого (empty).
const LANE = 1.9, R = 8.5, OVER = 4, RE = 25, STEP = 2, HOLD = 7, SLOW = 11, SLOPE = 10.4, GIVE = 18, KEEP = 27, BEFORE = 32;
// R – півколо, OVER – на стільки м вихід далі за зустрічну смугу, RE – дуга в'їзду на коло, HOLD – де чекає ніс тягача перед півколом, SLOW – км/год на півколі, SLOPE – те саме на бічному плечі, де майданчик буває похилий, GIVE – не швидше після розвороту на плечі: попереду вже перехрестя, а кермо вертається гравцеві, KEEP – на стільки м від місця з обох боків зупиняється потік, BEFORE – за скільки м до місця тягач починає брати праворуч
const A = {}, smooth = u => (u <= 0 ? 0 : u >= 1 ? 1 : u * u * (3 - 2 * u));
/** Точка дороги road.at (кільце або плече): d м від s0 за рухом dir, lat м праворуч від осі */
const on = (road, s0, dir, d, lat, o) => { road.at(s0 + d * dir, o); return [o.x + Math.cos(o.heading) * lat * dir, o.z - Math.sin(o.heading) * lat * dir]; };
/** Де на плечі точка x, z: d – м від центра вузла, lat – праворуч від осі, dir – 1 назовні, −1 до центра, 0 – упоперек. Рахує від прямої через майданчик: до його кінця плече пряме */
function along(arm, x, z, heading) { const o = arm.at(arm.turn.b, {}), h = o.heading, dx = x - o.x, dz = z - o.z, c = Math.cos(heading - h); return { d: arm.turn.b - dx * Math.sin(h) - dz * Math.cos(h), lat: dx * Math.cos(h) - dz * Math.sin(h), dir: c > 0.8 ? 1 : c < -0.8 ? -1 : 0 }; }
/** Майданчик попереду на плечі, яким тягач b їде від перехрестя, або null */
function armSpot(net, b, reach) {
  if (!b) return null; const near = (net.junctions ?? []).filter(j => (b.x - j.x) ** 2 + (b.z - j.z) ** 2 < 300 * 300).flatMap(j => j.arms ?? []).filter(a => a.turn);
  for (const arm of [...near, ...net.sideTurns ?? []]) {
    const q = along(arm, b.x, b.z, b.heading), v = Math.max(0, b.speed ?? 0), d = arm.turn.b - q.d - BEFORE - 6; if (q.dir === 1 && Math.abs(q.lat - LANE) < 2.5 && q.d > 12 && d > v * v / 2.2 + 12 && d < reach) return { kind: 'arm', spot: { arm, s: arm.turn.b, before: BEFORE, empty: !near.includes(arm) }, d };
  } return null;
}
/** Куди можна розвернутися: найближче місце попереду, до якого ще можна спокійно пригальмувати, або null. Чужа кишеня (side інший) не годиться */
export function turnBackAt(net, sim, pl, reach = 260) {
  if (!pl.on) return armSpot(net, pl.parts?.[0], reach); if (pl.cross) return null; let best = null; const see = (kind, q, lead) => { const d = sim.wrap(q.s - pl.s) * pl.dir - lead; if (d > pl.v * pl.v / 2.2 + 12 && d < reach && (!best || d < best.d)) best = { kind, spot: q, d }; };
  for (const q of net.turnouts ?? []) if (!q.side || q.side === pl.dir) see('pocket', q, (q.before ?? BEFORE) + 6);
  for (const q of net.junctions ?? []) if (q.rc) see('ring', q, q.rc + 45); return best;
}
/** Шлях розвороту від теперішнього місця: { points, hold – м від початку до точки, де чекати, поки вільно (кишеня), enter – м до в'їзду на коло } */
export function planTurnBack(net, sim, pl, { kind, spot }) {
  const P = [], o = {}, arm = spot.arm, road = arm ?? net, dir = arm ? 1 : pl.dir, put = p => P.push(p[0], p[1]), far = arm ? spot.s - along(arm, pl.parts[0].x, pl.parts[0].z, pl.parts[0].heading).d : sim.wrap(spot.s - pl.s) * dir; let hold = null, enter = null;
  if (kind !== 'ring') {
    const before = spot.before ?? BEFORE, out = 2 * R - LANE - OVER; for (let d = -far; d < 0; d += STEP) put(on(road, spot.s, dir, d, LANE + (out - LANE) * smooth((d + before) / before), o));
    hold = P.length / 2 * STEP - HOLD; const c = on(road, spot.s, dir, 0, out - R, o), h = o.heading + (dir > 0 ? 0 : Math.PI), fx = -Math.sin(h), fz = -Math.cos(h), rx = Math.cos(h), rz = -Math.sin(h);
    for (let a = 0; a < Math.PI; a += STEP / R) put([c[0] + (rx * Math.cos(a) + fx * Math.sin(a)) * R, c[1] + (rz * Math.cos(a) + fz * Math.sin(a)) * R]);
    for (let d = 0, end = arm ? Math.min(before + 90, spot.s - 8) : before + 90; d < end; d += STEP) put(on(road, spot.s, dir, -d, -LANE - OVER * (1 - smooth(d / before)), o));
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
 * arm – місце на бічному плечі: s тоді в метрах від центра вузла.
 */
export function crossClear(sim, s, snow = false, arm = null) {
  for (const c of sim.cars) if (c.active) {
    let gap = null; if (!arm) gap = sim.wrap(s - c.s) * c.dir; else { if (c.x === undefined || (c.x - arm.at(s, A).x) ** 2 + (c.z - A.z) ** 2 > 200 * 200) continue; const q = along(arm, c.x, c.z, c.heading); if (Math.abs(q.lat) > 6 || !q.dir) continue; gap = (s - q.d) * q.dir; }
    const d = gap - KEEP - c.k.hl; if (d < -2 * KEEP - 2 * c.k.hl) continue; if (arm && c.halts > 0 && d > 1) continue; if (arm && c.halts < 0 && d < 150) return false;   // на плечі машина вирішує один раз: 1 – стане перед місцем, −1 – проїде
    if (c.mode === 'pass' ? d < c.v * 16 : d < c.v * c.v / (snow ? 2.4 : 4) + 2 && !(c.v < 0.8 && d > -2)) return false;   // хто обганяє колону, тому стати ніде: дочекатися
  } return true;
}
/**
 * Розворот від початку до кінця; веде той самий автопілот. У main.js:
 *   turn.can(net, sim, player) → { kind: 'pocket' | 'ring' | 'arm', d } або null – чи показувати кнопку (d – скільки метрів до місця);
 *   turn.start(net, sim, player) → true, якщо почали; далі, поки turn.on: const m = turn.step(sim, box, speed, see); inp = pilot(поза, turn.route, m); truck.setSignal(m.blink);
 *   m.done – розвернулися й стоїмо у своїй смузі (один раз, далі turn.on = false); turn.stop(sim) – гравець узяв кермо.
 * На час перетину просить потік зачекати: sim.hold = { on, s, half, stop }, потім null (той самий вигляд, що в sim.herd); на плечі – { on, arm: id, b, half, stop }, b – м від центра вузла. На колі – sim.around = id кола, доки їдемо довкола острівця.
 * see – те, що дав scan (або { limitKmh, stop } поза дорогою), разом зі snow; на колі see.stop має враховувати, чи вільно в'їхати (sim.gate).
 */
export function createTurnBack() {
  let plan = null, i = 0, going = false;
  return {
    get on() { return !!plan; }, /** розворот на бічному плечі: дорогу попереду дає scanOff, а не scan */ get arm() { return plan?.spot.arm ?? null; }, get route() { return plan; }, stop(sim) { plan = null; if (sim) sim.hold = sim.around = null; }, can: turnBackAt,
    start(net, sim, pl) { const q = turnBackAt(net, sim, pl); if (!q) return false; plan = planTurnBack(net, sim, pl, q); i = 0; going = false; return true; },
    step(sim, b, v, see = {}) {
      if (!plan) return null; const p = plan.points, n = p.length / 2, d2 = k => (p[2 * k] - b.x) ** 2 + (p[2 * k + 1] - b.z) ** 2; while (i + 1 < n && d2(i + 1) <= d2(i)) i++;
      const way = i * STEP, left = (n - 1 - i) * STEP; let { stop = null, leader = null, drop = null, limitKmh = 50, snow = 0 } = see, blink = 0;
      if (plan.kind !== 'ring') {
        const to = plan.hold - way - b.hl, bow = way > plan.hold - 50 && way < plan.hold + HOLD + Math.PI * R + 10; stop = way < plan.hold - 40 || (plan.spot.arm && !bow && way > plan.hold) ? stop : null;   // далі їдемо не своєю смугою: її правила не для нас. На плечі після розвороту попереду вже перехрестя
        const asks = way > plan.hold - 45 && way < plan.hold + HOLD + Math.PI * R + 22; if (!plan.spot.empty && asks !== !!sim.hold) sim.hold = asks ? { on: true, ...(plan.spot.arm ? { arm: plan.spot.arm.id, b: plan.spot.s } : { s: plan.spot.s }), half: KEEP, stop: 3 } : null;   // причіп зійшов зі смуг – потік рушає
        if (!going || to > v * v / 2 + 1) { going = to < v * v / 1.8 + 4 && crossClear(sim, plan.spot.s, snow > 0.5, plan.spot.arm); if (!going) { if (to > -4) stop = Math.min(stop ?? 1e9, Math.max(0.3, to)); else going = true; } }
        if (bow) { leader = null; drop = null; limitKmh = Math.min(limitKmh, plan.spot.arm ? SLOPE : SLOW); } else if (plan.spot.arm && way > plan.hold) limitKmh = Math.min(limitKmh, GIVE); blink = way < plan.hold - 110 ? 0 : way < plan.hold - 25 ? 1 : way < plan.hold + HOLD + Math.PI * R + 30 ? -1 : 0;
      } else {
        blink = (way > plan.enter - 60 && way < plan.enter + 20) || (left > 98 && left < 142) ? 1 : 0;   // праворуч перед в'їздом і перед виїздом
        sim.around = way > plan.enter - 60 && left > 80 ? plan.spot.id : null;   // їдемо колом повністю: потік тримає автопоїзд учасником, доки причіп не зійде з кола
        const g = sim.around && left > 100 ? sim.gate?.() : null; if (g && g.id === plan.spot.id) { stop = g.stop; leader = g.leader ?? null; }   // на колі дорогу попереду знає потік: scan рахував би проїзд прямо
      }
      const done = left < 60 || plan.spot.arm && way > plan.hold + HOLD + Math.PI * R + 40;   // шлях довший, ніж треба: автопілот не скидає газ перед його кінцем. На плечі – щойно причіп у смузі: до перехрестя ще далеко
      if (done) { plan = null; sim.around = null; } return { stop, leader, drop, limitKmh, snow, side: 0, blink, done };
    }
  };
}
