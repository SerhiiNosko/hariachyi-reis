// Череда переходить дорогу: коли й де, хто як іде, що на дорозі зайнято. Чистий модуль: без THREE і DOM.
// Правило гри: зіткнення немає ніколи. Корова ступає на асфальт, лише коли кожен водій устигає стати; хто не гальмує, перед тим череда розходиться.
// Місцеві координати: u – упоперек дороги за ходом череди (0 – вісь), q – уздовж дороги від середини переїзду. lat = way · u.
import { rng } from '../world/noise.js';
import { outOf } from './scenes.js';

/** Переїзди поза містом: точка на осі дороги. Обидва – на перегонах, де 2 + 2 смуг не буде. Знак 1.35 ставити за 150–300 м з обох боків */
export const PLACES = [{ id: 'samar', near: [1045.6, 695.2] }, { id: 'petrykivka', near: [-2731.4, 684.6] }];
export const RULE = {
  far: [600, 1000],        // м: на такій відстані череда збирається обабіч – її ще не видно
  start: 370, first: 250,  // м: коли рушає; ближче 250 м перед машиною, що їде, на асфальт не виходить ніхто
  gap: [600, 900],         // с їзди між переходами
  hours: [7, 17.8],        // удень; у сутінках і вночі – ніколи
  rain: 0.35,              // у дощ – лише кожен третій раз
  half: 7, stop: 7         // м: півширина переїзду вздовж дороги; за скільки метрів до нього стають машини
};
const MIX = [0, 1, 2, 4, 5, 3, 6], EDGE = 4.25, LONG = 1.25, GATE = -6.9, CLEAR = 7.3, DASH = 4.7, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);

/** Чи годиться місце: поза містом, без крутих вигинів (R від 340 м), далі 200 м від мостів, перехресть, дворів і зупинок */
export function crossingOk(net, s) {
  const L = net.length, off = t => { const d = (((t - s) % L) + L) % L; return Math.min(d, L - d); }, o = {};
  for (let d = -80; d <= 80; d += 20) { net.at(s + d, o); if (Math.abs(o.k ?? 0) > 1 / 340 || o.village || o.limitKmh < 90) return false; }
  return ![...(net.bridges ?? []), ...net.controls].some(t => off(t.s) - (t.half ?? 0) < 200) && !(net.stops ?? []).some(t => off(t.s) < 200) && !(net.towns ?? []).some(t => off(t.s) < t.half + 40);
}
/** Переїзди на цій карті: [{ id, s }] */
export const crossings = (net, places = PLACES) => places.map(p => ({ id: p.id, s: p.s ?? net.project(...p.near, {})?.s })).filter(p => p.s !== undefined && crossingOk(net, p.s));

/**
 * network – world.network; seed – зерно; places – crossings(); soon – через скільки секунд їзди можлива перша череда.
 * trunks(s) → [{ q, lat, r }] – стовбури й кущі поруч (їх знає index.js): тварини їх обходять.
 */
export function createHerd({ network: net, seed = 1, places = crossings(net), soon = null, trunks = () => [] }) {
  const L = net.length, r = rng(seed * 31 + 9), wrap = d => { d = ((d % L) + L) % L; return d > L / 2 ? d - L : d; }, list = [], A = {}, blocks = [], pool = [], cars = [], gate = { on: false, s: 0, half: RULE.half, stop: RULE.stop };
  let phase = 'none', s0 = 0, way = 1, face = 1, time = 0, drive = 0, next = soon ?? 240 + r() * 240, busy = 0, alarm = 0, went = 0, idle = 0, pv = 0, pa = 0, asked = -1, honk = 0, wood = [], parts = null; const O = {};  const place = { id: null };
  const between = (a, b) => a + (b - a) * r();

  /** Найближче до q вільне від дерев місце на лінії u */
  const freeQ = (u, q, room = 1.2) => { for (let i = 0; i < 24; i++) { const t = q + (i % 2 ? 1 : -1) * Math.ceil(i / 2) * 0.5; if (!wood.some(w => Math.hypot(way * w.lat - u, w.q - t) < w.r + room)) return t; } return q; };
  function gather(p, dir) {
    s0 = p.s; place.id = p.id; way = r() < 0.5 ? 1 : -1; face = dir; list.length = 0; busy = alarm = went = idle = 0; net.at(s0, A); wood = trunks(s0);
    const hue = Math.floor(r() * 7), n = 5 + Math.floor(r() * 5), room = Math.max(1.75, 13.5 / (n - 1)), stop = r() < 0.8 ? 1 + Math.floor(r() * (n - 2)) : -1;
    for (let i = 0; i < n; i++) {
      const u = -8.6 - i * Math.min(room, 2.3) - r() * 0.8, q = freeQ(u, (i % 2 ? 1 : -1) * between(0.9, 3.9)), end = between(13, 32);
      list.push({ id: i, kind: 'cow', gap: i ? room * between(0.8, 1.15) : 0, coat: MIX[(i + hue) % 7], seed: r(), size: between(0.93, 1.05), u, q, aim: clamp(q, -4.4, 4.4), pace: between(0.8, 1.06), v: 0, vq: 0, on: false, done: false, pause: i === stop ? between(1.8, 3) : 0, at: between(-2.2, 1.6), end, endq: freeQ(end, between(-15, 15), 1.8), long: LONG, push: 0, look: 0, x: 0, z: 0, h: 0, s: 0, lat: 0, amp: 0 });
    }
    const m = { id: n, kind: 'man', coat: 0, seed: r(), size: 1, gap: 0, u: -11, q: freeQ(-11, 5, 0.5), aim: 5, pace: 1.35, v: 0, vq: 0, on: false, done: false, pause: 0, at: 0, end: 12, endq: -5, long: 0.3, push: 0, look: 0, x: 0, z: 0, h: 0, s: 0, lat: 0, amp: 0 }; list.push(m);
    for (const c of list) { c.dir = c.kind === 'man' ? 0 : between(-0.8, 0.8); place3(c); } phase = 'wait';
  }
  /** Місце у світі; dir – куди дивиться відносно ходу череди, рад */
  function place3(c) { c.s = (((s0 + c.q) % L) + L) % L; c.lat = way * c.u; net.at(c.s, A); const a = A.heading; c.x = A.x + Math.cos(a) * c.lat; c.z = A.z - Math.sin(a) * c.lat; c.roadY = A.y; c.h = a - way * (Math.PI / 2 - c.dir); }

  /** Машина відносно переїзду: g – скільки до нього від переднього бампера, t – за скільки секунд доїде */
  function car(o, s, lat, tail, dir, v, a, front, rear, hw, mine) {
    if (v < -0.3) { dir = -dir; v = -v; a = 0; [front, rear] = [rear, front]; }
    const rel = wrap(s - s0) * dir, g = -rel - front - RULE.half, past = rel - rear > RULE.half; o.g = g; o.past = past; o.v = v; o.mine = mine; o.dir = dir; o.s = s; o.front = front; o.rear = rear; o.t = g / Math.max(v, 0.01);
    o.stands = v < 0.7; o.calm = o.stands || (v < 5 && v * v / 6 < g - 2) || (a < -0.3 && v * v / (2 * Math.max(-a, mine ? 2.2 : 3.6)) < g + 1); const lo = Math.min(lat, tail) - hw, hi = Math.max(lat, tail) + hw; o.c0 = way > 0 ? lo : -hi; o.c1 = way > 0 ? hi : -lo; o.qf = wrap(s - s0) + dir * front; o.qr = wrap(s - s0) - dir * rear; return o;
  }
  const slot = i => pool[i] ?? (pool[i] = {});
  function look(dt, me, others) {
    cars.length = 0; let n = 0;
    if (me?.on && Math.abs(wrap(me.s - s0)) < 700) { const v = me.v ?? 0; if (dt > 0) pa += (clamp((v - pv) / dt, -9, 9) - pa) * (1 - Math.exp(-dt / 0.2)); pv = v; cars.push(car(slot(n++), me.s, me.lat, me.tail ?? me.lat, me.dir, v, pa, me.front, me.rear, me.hw, true)); } else { pv = me?.v ?? 0; pa = 0; }
    if (others) for (const c of others) if (c.active && Math.abs(wrap(c.s - s0)) < 320) cars.push(car(slot(n++), c.s, c.lat, c.lat, c.dir, c.v, c.acc ?? 0, c.k.hl, c.k.hl, c.k.hw, false));
  }
  /** Чи можна ступити на дорогу: кожен або стоїть, або спокійно зупиняється, або ще далеко */
  const clear = first => { for (const c of cars) { if (c.past) continue; if (c.g < 0) { if (c.stands && (Math.min(c.qf, c.qr) > 3 || Math.max(c.qf, c.qr) < -3)) continue; return false; } if (first && c.mine && !(c.g >= RULE.first + c.v * 1.4 || c.stands)) return false; if (!c.calm && c.t < DASH + 1.5) return false; } return true; };

  function walk(c, dt, open) {
    const man = c.kind === 'man', fast = man ? 4.4 : 3.4, before = c.u < GATE, tail = list.length - 1; let v = c.pace * (honk > 0 ? 1.3 : 1) * (1 + 0.9 * clamp((busy - 21) / 7, 0, 1)), vq = clamp((c.aim + 0.4 * Math.sin(time * 0.35 + c.seed * 40) - c.q) * 0.5, -0.35, 0.35), hold = false;
    if (man && !c.go && !c.back) {   // пастух спершу виходить на узбіччя й показує водієві палицею, рушає останнім
      const ready = list.every(o => o.kind === 'man' || o.u > -4.5), du = -5.6 - c.u, dq = -face * (RULE.half - 0.4) - c.q; if (ready && open) c.go = true; else { c.look = 1; v = clamp(du * 1.5, -1.3, 1.3); vq = clamp(dq * 1.5, -1.3, 1.3); if (Math.abs(du) + Math.abs(dq) < 0.25) { v = vq = 0; c.face = Math.PI / 2 * face * way; } else c.face = null; }
      c.v += clamp(v - c.v, -3 * dt, 3 * dt); c.vq += clamp(vq - c.vq, -3 * dt, 3 * dt); return;
    }
    c.face = null; if (man) { c.look = 0; c.aim = 0; }
    if (before && !c.on && c.u + Math.max(0.12, c.v * 0.4) >= GATE && !open) { v = 0; hold = true; }
    if (before && !c.on && c.gap && !alarm && busy < 22) { const p = list[c.id - 1]; if (p.u - c.u < c.gap && p.u < 3) v = Math.min(v, 0.25 * Math.max(0, p.v)); }   // ідуть низкою, а не лавою
    // пройшли – розбрідаються пастися
    if (c.u > CLEAR + 1 || c.back) { c.done = true; const du = c.end - c.u, dq = c.endq - c.q, d = Math.hypot(du, dq); if (d < 0.8) v = vq = 0; else { const k = Math.min(c.pace * 0.85, d * 0.6) / d; v = du * k; vq = dq * k; } }
    // одна корова на мить спиняється посеред дороги й дивиться на водія
    if (c.pause > 0 && c.u > c.at && !alarm && busy < 18) { const near = cars.some(k => !k.past && !k.stands && k.t < 9 && !k.calm); if (!near) { c.pause -= dt; v = 0; hold = true; c.look = 1; if (c.pause <= 0) c.look = 0; } } else if (!man) c.look = 0;
    // не наступати на тих, хто попереду; поруч – розійтися
    for (const o of list) if (o !== c && !(o.kind === 'man' && !o.go)) {
      const du = o.u - c.u, dq = o.q - c.q, w = c.long + o.long + 0.35, side = dq > 0 || (dq === 0 && o.id > c.id) ? -1 : 1; if (Math.abs(dq) > 1.25 || Math.abs(du) > w + 1) continue;
      if (Math.abs(du) < w - 0.5 && !(c.done && c.v < 0.05)) vq += side * 0.55; else if (du > 0) { const room = (du - w) / 1; if (alarm <= 0 || !c.on) v = Math.min(v, Math.max(0, o.v + room)); vq += side * 0.4; }
    }
    if (Math.abs(c.u) > 9) for (const w of wood) { const du = way * w.lat - c.u, dq = w.q - c.q, d = Math.hypot(du, dq); if (d < w.r + 2.2 && du * c.v + dq * c.vq > 0) { vq += (dq > 0 ? -1 : 1) * 0.9; if (d < w.r + 0.9) v = Math.min(v, 0.35); } }
    // водій не гальмує: хто на дорозі – бігом далі, хто ще перед його смугою і не встигне – чекає
    for (const k of cars) if (!k.past) {
      const c0 = k.c0 - c.long - 0.55, c1 = k.c1 + c.long + 0.55, lo = Math.min(k.qf, k.qr) - 1, hi = Math.max(k.qf, k.qr) + 1, across = c.q > lo && c.q < hi;
      if (k.stands) { if (across && c.u < c0 + 0.3 && c.u > c0 - 1.6 && c.on) { v = Math.min(v, 0); vq = 0.9 * (hi - c.q < c.q - lo ? 1 : -1); } else if (across && c.u >= c0 + 0.3 && c.u < c1) v = Math.max(v, 1.6); else if (!across && c.on && c.u > c0 - 1 && c.u < c1 && Math.min(Math.abs(c.q - lo), Math.abs(c.q - hi)) < 0.5) vq = c.q <= lo ? Math.min(vq, 0) : Math.max(vq, 0); continue; }
      if (k.calm && k.g > 0 || !(alarm > 0) || c.u >= c1) continue; const T = ((c.q * k.dir - (k.dir > 0 ? k.qf : -k.qf)) - 1) / Math.max(k.v, 0.5), need = (c1 - c.u) / fast + Math.max(0, fast - c.v) / 9; if (T < -0.5 && !across) continue;
      if (c.u < c0 && need > T - 0.5) { v = c.u > c0 - 0.5 ? -1.8 : 0; hold = true; } else if (c.on) v = fast;
    }
    if (alarm > 0 && c.on && !hold && c.u < CLEAR) v = Math.max(v, fast);
    const quick = alarm > 0 || v < c.v ? 5 : 1.4; c.v += clamp(v - c.v, -5 * dt, quick * dt); c.vq += clamp(clamp(vq, -1.1, 1.1) - c.vq, -2.5 * dt, 2.5 * dt); if (tail < 0) return;
  }
  /** Остання межа: слід машини й тварини не перетинаються за жодних умов */
  function apart(c) {
    c.push = 0; for (const w of wood) { const du = c.u - way * w.lat, dq = c.q - w.q, d = Math.hypot(du, dq), m = w.r + (c.kind === 'man' ? 0.3 : 0.55); if (d < m && d > 0.01) { c.u += du / d * (m - d); c.q += dq / d * (m - d); } }
    const eu = c.long * Math.abs(Math.cos(c.dir)) + 0.42 * Math.abs(Math.sin(c.dir)) + 0.2, eq = c.long * Math.abs(Math.sin(c.dir)) + 0.42 * Math.abs(Math.cos(c.dir)) + 0.3;
    for (const k of cars) { const lo = Math.min(k.qf, k.qr) - eq, hi = Math.max(k.qf, k.qr) + eq, a = k.c0 - eu, b = k.c1 + eu; if (c.q <= lo || c.q >= hi || c.u <= a || c.u >= b) continue; const u = b - c.u < c.u - a ? b : a; c.push = Math.max(c.push, Math.abs(u - c.u)); c.u = u; }
    if (parts) for (const b of parts) { if (!b) continue; place3(c); const m = outOf(b, c.x, c.z, c.long * 0.8 + 0.3, O); if (!m) continue; const e = net.at(s0, A).heading, dx = O.x - c.x, dz = O.z - c.z; c.u += way * (dx * Math.cos(e) - dz * Math.sin(e)); c.q -= dx * Math.sin(e) + dz * Math.cos(e); if (Math.abs(c.u) < 9) c.push = Math.max(c.push, m); }
  }

  function step(dt, me) {
    const first = !went, open = gate.on && clear(first); alarm = Math.max(0, alarm - dt); if (cars.some(k => !k.past && !k.calm && (k.g < 0 ? !k.stands : k.t < DASH + (k.mine ? 1.8 : 0.3)))) alarm = 0.8; honk = me?.honk ? 1.5 : Math.max(0, honk - dt);
    let on = 0; blocks.length = 0;
    for (const c of list) {
      if (phase === 'wait') { c.v = c.vq = 0; continue; } walk(c, dt, open);
      if (!c.on && c.u < GATE && c.u + c.v * dt >= GATE) { if (open) { c.on = true; if (!went) went = time; } else c.v = 0; }
      c.u += c.v * dt; c.q += c.vq * dt; if (c.on && c.u > CLEAR) c.on = false; if (c.kind === 'man' && c.go && !c.on && c.u < 0) c.on = true;
      const sp = Math.hypot(c.v, c.vq), want = c.face ?? (sp > 0.18 && c.v > -0.4 ? Math.atan2(c.vq, Math.max(c.v, -0.2)) : c.dir), d = Math.atan2(Math.sin(want - c.dir), Math.cos(want - c.dir)); c.dir += clamp(d * 3, -1.9, 1.9) * dt; apart(c); c.amp = sp < 0.12 ? 0 : Math.min(1, sp / 0.7) + clamp((sp - 1.9) / 1.2, 0, 1);
    }
    for (const c of list) { place3(c); if (Math.abs(c.lat) < EDGE + c.long) { const b = c.block ?? (c.block = { s: 0, lat0: 0, lat1: 0, s0: 0, s1: 0 }), eu = c.long * Math.abs(Math.cos(c.dir)) + 0.4, eq = c.long * Math.abs(Math.sin(c.dir)) + 0.4; b.s = c.s; b.lat0 = c.lat - eu; b.lat1 = c.lat + eu; b.s0 = c.s - eq; b.s1 = c.s + eq; blocks.push(b); on++; } }
    busy = on ? busy + dt : Math.max(0, busy - 2 * dt); idle = on || phase !== 'go' ? 0 : idle + dt; return on;
  }

  return {
    list, gate, places,
    get phase() { return phase; }, get place() { return phase === 'none' ? null : place.id; }, get s() { return s0; }, get way() { return way; }, get alarm() { return alarm > 0; }, get wait() { return Math.max(0, next - drive); },
    /** Що зайнято на дорозі: [{ s, lat0, lat1, s0, s1 }] – по одному на тварину чи пастуха; той самий масив щоразу */
    blocks: () => blocks,
    /** Чи вільна ділянка: s ± half, смуга від lat0 до lat1 */
    free(s, lat0 = -EDGE, lat1 = EDGE, half = 0) { for (const b of blocks) if (Math.abs(wrap(b.s - s)) < half + 1.7 && b.lat1 > lat0 && b.lat0 < lat1) return false; return true; },
    /** Лише для стенда й перевірок: зібрати череду просто зараз */
    call(id, dir = 1) { const p = places.find(q => q.id === id) ?? places[0]; if (p) gather(p, dir); return !!p; },
    /** me – стан гравця (traffic.player): { on, s, lat, tail, dir, v, front, rear, hw, honk } або null; others – traffic.sim.cars */
    update(dt, me, { hours = 12, snow = 0, rain = 0, cars: others = null } = {}) {
      time += dt; const v = Math.abs(me?.v ?? 0); if (v > 1.5) drive += dt;
      if (snow > 0.01) { phase = 'none'; list.length = blocks.length = 0; gate.on = false; asked = -1; return; }
      if (phase === 'none') {
        blocks.length = 0; gate.on = false; if (!me?.on || drive < next || v < 2 || hours < RULE.hours[0] || hours > RULE.hours[1] - 0.3) return;
        for (let i = 0; i < places.length; i++) { const d = wrap(places[i].s - me.s) * me.dir; if (d > RULE.far[0] && d < RULE.far[1]) { if (asked === i) return; asked = i; if (rain > 0.2 && r() > RULE.rain) return; gather(places[i], me.dir); return; } } asked = -1; return;
      }
      look(dt, me, others); parts = me?.parts ?? null; const mine = cars.find(k => k.mine), far = me ? Math.abs(wrap(me.s - s0)) : 0;
      if (phase === 'wait') {
        const day = hours >= RULE.hours[0] && hours <= RULE.hours[1]; if (far > 1150) { phase = 'none'; list.length = 0; return; }
        if (mine && !mine.past && day && mine.v > 1.5 && mine.g >= RULE.first && mine.g < RULE.start && (mine.t < 17 || mine.g < RULE.first + 12)) { phase = 'go'; face = mine.dir; gate.on = true; gate.s = s0; next = drive + between(...RULE.gap); }
      } else if (phase === 'go' && list.every(c => c.u > CLEAR - 0.4)) { phase = 'rest'; gate.on = false; }
      else if (phase === 'go' && idle > 40) { phase = 'rest'; gate.on = false; for (const c of list) if (c.u < CLEAR) { c.back = true; c.end = Math.min(c.u - 1.5, GATE - 2); c.endq = c.q; } }   // дорогу не звільняють – череда передумала й далі пасеться
      step(dt, me); if (phase === 'rest' && far > RULE.far[0]) { phase = 'none'; list.length = blocks.length = 0; asked = -1; }
    }
  };
}
