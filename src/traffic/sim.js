// Рух інших машин на кільцевій дорозі з двома зустрічними смугами. Чистий модуль: без THREE і DOM.
// Дотримання дистанції – IDM (Treiber, Hennecke, Helbing, 2000). Обгін – лише за вільного вікна на зустрічній і де це дозволено.
// Координати: s уздовж осі дороги, lat праворуч від осі. dir = 1 їде за зростанням s (lat = +1,875), dir = −1 – назустріч (lat = −1,875).
import { UNJAM, createUnjam } from './unjam.js'; import { byNode, createNodes } from './nodes.js'; import { LIGHT, axes } from './junction.js'; import { FLOW, createSignal } from './signals.js'; import { createCrash, flee, footprint, span, within } from './crash.js';
import { obbHit } from '../truck/collide.js';
export const LANE_C = 1.875;
const G = 9.81, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const KINDS = {
  car:   { hl: 2.2, hw: 0.9,  a: 2.0, b: 3.0, T: 1.3, v: [0.92, 1.08], share: 0.55 },
  van:   { hl: 3.0, hw: 1.0,  a: 1.4, b: 2.6, T: 1.5, v: [0.86, 1.0],  share: 0.18 },
  bus:   { hl: 6.0, hw: 1.25, a: 0.9, b: 2.2, T: 1.8, v: [0.78, 0.9],  share: 0.1 },
  truck: { hl: 6.5, hw: 1.25, a: 0.7, b: 2.0, T: 2.0, v: [0.72, 0.86], share: 0.17 }
};
/** Трактор із причепом: top – найбільша швидкість, м/с. Окремо від KINDS, бо з'являється не часто, а раз на кілька хвилин */
export const TRACTOR = { hl: 5.2, hw: 1.25, a: 0.5, b: 1.8, T: 1.8, v: [1, 1], top: 10 };
/** Повільні, яких приємно обігнати: водночас у потоці один із них. share – як часто саме він, wait – скільки секунд терпить когось позаду, доки не з'їде на узбіччя; без гравця позаду – уп'ятеро довше, бо інші обженуть самі; коли він під'їхав, лічба починається заново */
export const SLOW_ONES = { tractor: { ...TRACTOR, wait: 7, share: 0.45 }, combine: { hl: 4.1, hw: 1.5, a: 0.45, b: 1.8, T: 1.8, v: [1, 1], top: 5.6, wait: 20, share: 0.3 }, old: { hl: 2.05, hw: 0.81, a: 1, b: 2.4, T: 1.7, v: [1, 1], top: 13, wait: 32, share: 0.25 } };
/** Патрульна машина: їде за правилами, на 5–10 км/год повільніше за знак 90 */
export const PATROL = { hl: 2.2, hw: 0.9, a: 1.8, b: 2.6, T: 1.7, v: [0.89, 0.94] };
export const CLOSE = 330;                   // м: ближче цього повільний їде вже «для гравця»: колони не пропускає
const EARLY = 20;                           // с: а якщо далі довго не буде де стати, то вже після стількох
const LAST = 56;                            // с: крайній термін. Якщо до нього далі стати ніде (поворот, міст, місто), з'їжджає на останньому вільному місці, хай навіть гравець ще не наздогнав
export const TRAIL = [30, 42];              // с: стільки гравець тягнеться за повільним, перш ніж той з'їде на узбіччя
export const ASIDE = 4.95;                 // де стоїть автобус на зупинці чи машина на узбіччі: смуга поруч вільна
const sideOf = c => Math.max(ASIDE, 3.7 + c.k.hw);   // широкий комбайн стає далі: край не ближче 3,7 м від осі, бо на вигині причіп гравця заходить до 3,4
export const BRAKE_MAX = 7.5; // м/с², екстрене гальмування
/**
 * Сніг: у накатаній колії зчеплення 0,45 від сухого (VTI meddelande 911A, 2001), тобто гальмувати можна щонайбільше на 0,45 · 0,78 · 9,81 ≈ 3,4 м/с².
 * Водії їдуть тихіше (v – частка звичайної швидкості, top – не більше, м/с), тримають більший проміжок (T – додатково, с), м'якше гальмують і розганяються; turn – поперечне прискорення в повороті, м/с²
 */
export const SNOW = { brake: 3.3, v: 0.8, top: 60 / 3.6, T: 1.9, a: 0.5, b: 0.42, turn: 0.9, slide: 0.45 };
const icy = new Map(), onSnow = k => icy.get(k) ?? icy.set(k, { ...k, a: k.a * SNOW.a, b: k.b * SNOW.b, T: k.T + SNOW.T }).get(k);
/** Прискорення IDM: v – своя швидкість, v0 – бажана, gap – відстань до перешкоди, dv – швидкість зближення */
export function idm(v, v0, gap, dv, k, max = BRAKE_MAX) {
  const s = 2.5 + Math.max(0, v * k.T + v * dv / (2 * Math.sqrt(k.a * k.b)));
  return clamp(k.a * (1 - (v / Math.max(0.5, v0)) ** 4 - (s / Math.max(0.4, gap)) ** 2), -max, k.a);
}
export function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

/** Фази світлофора: зелений 24 с, жовтий 3 с, червоний 16 с */
const CYCLE = 43, GREEN = 24, YELLOW_END = 27, phase = (t, off) => (((t + off) % CYCLE) + CYCLE) % CYCLE;
/**
 * Стоп-лінії світлофора на кільці – ті самі, що малює дорога: { s, half }, лінія для напрямку dir лежить на s − dir * half.
 * На перехресті з дугою лінії несиметричні відносно його центра, тому s тут – середина між ними (arms[].line у network.junctions); без перехресть – сам світлофор і його half.
 */
export function stopLines(net, c) {
  const j = net.junctions?.find(q => q.id === c.id); if (!j) return { s: c.s, half: c.half }; const L = net.length, at = r => { const a = j.arms.find(a => a.ring === r); if (a.line != null) return a.line; const p = a.at(a.stop); return net.project(p.x, p.z).s; };
  const a = at('in'), w = (((at('out') - a) % L) + L) % L; return { s: (a + w / 2) % L, half: w / 2 };
}
export const lightAt = (t, off = 0) => { const p = phase(t, off); return p < GREEN ? 'green' : p < YELLOW_END ? 'yellow' : 'red'; };

/**
 * net = { length, at(s, out), controls } – див. ARCHITECTURE.md. count – скільки машин тримати навколо гравця.
 * net.stops = [{ s, side }] – зупинки автобусів (може не бути). tractors, parked – скільки з count можуть бути повільною машиною (slow – якими саме) чи машиною з аварійкою на узбіччі; patrol – чи трапляється патрульна машина, найбільше одна.
 * Гравець: { on, s, lat, dir, v, front, rear, hw, honk, gateS } – front/rear: відстані від s до носа тягача й корми причепа;
 * gateS – де він стоїть біля краю дороги й чекає, щоб виїхати (null – не чекає).
 * side – на скільки метрів праворуч гра зараз веде його на узбіччя (0 або немає – не веде): трактор тоді не стає там сам. leave – стоїть на узбіччі й давно чекає, щоб виїхати: його пропускають.
 * parts = [тягач, причіп] – справжні прямокутники { x, z, heading, hw, hl, speed }, mass – маса автопоїзда, кг: за ними машини зупиняються перед причепом упоперек і відлітають від удару.
 * rest – припарковані машини, ground(x, z) – висота, solids(x, z, r, out) → n – нерухомі перешкоди: потрібні лише після удару (crash.js).
 */
export function createTrafficSim(net, { count = 8, seed = 7, view = 420, keep = 760, tractors = 0, parked = 0, slow = ['tractor'], patrol = false, rest = [], ground = null, solids = null, side = 10 } = {}) {   // side – скільки ще місць для машин із бічних плечей перехресть (network.junctions)
  const L = net.length, rnd = rng(seed), P = {}, cars = [], stops = net.stops ?? [];
  const wrap = d => { d = ((d % L) + L) % L; return d > L / 2 ? d - L : d; };
  const ahead = (c, s) => wrap(s - c.s) * c.dir;                      // > 0 – попереду
  const nodesAt = net.junctions ?? [], stopOf = j => Math.max(...j.arms.filter(a => a.ring).map(a => a.stop));   // стоп-лінія головної, м від центра вузла
  const lights = net.controls.filter(c => c.kind === 'light').map((c, i) => ({ ...c, ...stopLines(net, c), off: i * 17, state: 'green' })).map(l => {
    // стан для того, хто під'їжджає: who – напрямок руху трасою (1, −1) чи id плеча, dt – с від цієї миті. На вузлі одного стану немає (state undefined): сусідні плечі їдуть по черзі
    const j = net.junctions?.find(j => j.light && j.id === l.id); if (!j) return Object.assign(l, { stateFor: (who, dt = 0) => (dt ? lightAt(t + dt, l.off) : l.state), yellowLeft: () => YELLOW_END - phase(t, l.off) });
    const G = axes(j), ring = r => j.arms.find(a => a.ring === r).id, id = who => (who === 1 ? ring('in') : who === -1 ? ring('out') : who), g = who => G.get(id(who)); l.state = undefined;
    const signal = createSignal(l.off); return Object.assign(l, { signal, phaseOf: g, arms: j.arms.map(a => a.id), stateFor: (who, dt = 0) => signal.state(g(who), t + dt), yellowLeft: who => signal.left(g(who), t) + LIGHT.yellow });
  });
  const noPass = net.controls.map(c => [c.s, c.half + 60]), noPassNode = nodesAt.map(j => [j.s, stopOf(j) + 110]), QUEUE = 25;   // QUEUE – скільки метрів перед перехрестям займе кожна машина колони, коли та гальмуватиме
  let t = 0, snow = false, player = null, aside = [], stray = [], askT = 0, peek = 0, outT = -99, outV = 0, outA = 0, sweep = 23, turnT = 0, turnS = null, herd = null, hold = null, around = null, nearGate = false; const H = 1 / 30, crash = createCrash(net, { cars, rest, ground, solids }), prints = [{}, {}], shown = [], parts = [], ROOM = 6;   // ROOM – скільки місця лишити машині після удару, щоб вона виїхала
  // нерегульовані переходи: u – де пішохід упоперек дороги (праворуч від осі додатне), go – куди йде
  const walks = net.controls.filter(c => c.kind === 'crosswalk').map(c => ({ ...c, busy: false, rest: 2, call: 135, ped: { on: false, u: 0, go: 1, v: 0, pace: 1.35, look: 0, road: false } }));
  /** Чи зачепить пішохід смугу того, хто їде в напрямку dir: він уже на дорозі й ще не вийшов із цієї смуги */
  const inWay = (w, dir) => w.ped.road && w.ped.u * w.ped.go < LANE_C * dir * w.ped.go + 2.3;
  function stepWalk(w, dt, focusS) {
    const p = w.ped;
    if (!p.on) { w.busy = false; w.rest -= dt; if (w.rest <= 0 && Math.abs(wrap(w.s - focusS)) < w.call) { const side = rnd() < 0.5 ? 1 : -1; Object.assign(p, { on: true, u: side * 9, go: -side, v: 0, road: false, pace: 1.2 + rnd() * 0.35, look: Math.floor(rnd() * 6) }); } return; }
    let v = p.pace; const edge = -p.u * p.go;                       // скільки ще до осі дороги
    const each = fn => { for (const c of cars) if (c.active && !fn(ahead(c, w.s) - w.half, c.v, c.k.hl, c.k.hl, c.dir, c.lat)) return false; return !player?.on || fn(wrap(w.s - player.s) * player.dir - w.half, Math.abs(player.v), player.front, player.rear, player.dir, player.lat); };
    // ступити на дорогу можна, коли кожен водій устигає спокійно зупинитися
    if (!p.road && edge < 4.7) { if (each((d, s, front, rear) => { const g = d - front; return d + rear + 2 * w.half < 0 || g > s * 1.6 + s * s / 4.4 + 3 || (s < 0.5 && g > 0.3); })) p.road = true; else v = 0; }
    // перед кожною смугою ще раз глянути: хто не гальмує, того пропустити
    if (p.road) for (const lane of [1, -1]) { const e = (lane * LANE_C - p.u) * p.go; if (e > 1.9 && e < 2.5 && !each((d, s, front, rear, dir, lat) => { const g = d - front; return Math.abs(lat - lane * LANE_C) > 2.6 || d + rear + 2 * w.half < 0 || s < 1 && g > -0.2 || g > s * 3.2; })) v = 0; }
    // гравець не гальмує: пішохід відскакує назад або добігає – у грі ніхто не постраждає
    if (p.road && player?.on) { const g = wrap(w.s - player.s) * player.dir - w.half - player.front, s = Math.abs(player.v), off = (player.lat - p.u) * p.go; if (s > 3 && g > -1 - 2 * w.half - player.front - player.rear && g < s * 1.3 + 2 && Math.abs(off) < player.hw + 1.6) v = off > -0.3 ? -4.5 : 4.5; }
    if (parts.length || crash.loose.length) { net.at(w.s, P); const c = Math.cos(P.heading), n = Math.sin(P.heading), f = flee(P.x + c * p.u, P.z - n * p.u, movers); if (f && (f.in || crash.loose.length)) { const du = f.x * c - f.z * n; if (f.in) p.u += du; else v = Math.abs(du) > 0.3 ? Math.sign(du) * p.go * 5 : v; } }
    p.v = v; p.u += v * p.go * dt; if (p.u * p.go < -9) p.u = -9 * p.go; if (p.road && p.u * p.go > 4.7) p.road = false; if (p.u * p.go > 9) { p.on = false; w.rest = 9 + rnd() * 16; w.call = 105 + rnd() * 65; }
    w.busy = p.road;
  }
  /** Усе, що рухається не за правилами: автопоїзд і машини після удару */
  /** Усі, хто може стояти на дорозі: потік і зачеплені припарковані, доки вони не вдома */
  const all = [], solid = () => { if (!crash.loose.some(o => o.id >= 1000)) return cars; all.length = 0; all.push(...cars); for (const o of crash.loose) if (o.id >= 1000) all.push(o); return all; };
  const movers = fn => { for (const q of parts) fn(q, q.hw, q.hl); for (const c of crash.loose) fn(c, c.body.hw, c.body.hl); };
  const mk = i => ({ id: i, active: false, kind: 'car', k: KINDS.car, dir: 1, s: 0, lat: 0, v: 0, f: 1, acc: 0, mode: 'lane', passT: 0, brake: false, blink: 0, flash: 0, wait: 0, stuck: 0, color: 0, role: i < tractors ? 'tractor' : i < tractors + parked ? 'parked' : '', rest: 0, at: 0, dwell: 0, queue: 0, stop: -1, free: '', body: null, dents: null, limp: false, yaw: 0, yr: 0, py: 0, roll: 0, dv: 0, x: 0, z: 0, y: 0, heading: 0, pitch: 0, ps: 0, pl: 0 });
  for (let i = 0; i < count; i++) cars.push(mk(i));
  if (nodesAt.length) for (let i = 0; i < side; i++) cars.push(mk(count + i));
  for (const c of cars) if (c.role) c.rest = 12 + rnd() * 50;

  let patrolT = 40 + rng(seed + 77)() * 80;   // через скільки секунд може з'явитися патруль
  const pickSlow = () => { let r = rnd() * slow.reduce((a, k) => a + SLOW_ONES[k].share, 0); for (const k of slow) if ((r -= SLOW_ONES[k].share) <= 0) return k; return slow[0]; };
  const pickKind = () => { let r = rnd(); for (const k in KINDS) if ((r -= KINDS[k].share) <= 0) return k; return 'car'; };
  const limit = c => { net.at(c.s, P); let v = P.limitKmh / 3.6 * c.f; const k = Math.abs(P.k); if (snow) v = Math.min(v * SNOW.v, SNOW.top * Math.min(1.05, c.f)); if (k > 1e-4) v = Math.min(v, Math.sqrt((snow ? SNOW.turn : 2.4) / k)); return Math.min(v, c.k.top ?? 99); };
  /** Швидкість з урахуванням повороту й знака попереду: гальмувати завчасно, а не в самому повороті */
  function desired(c) {
    let v = limit(c); const s0 = c.s;
    for (let d = 20, cop = c.k === PATROL, far = cop ? 260 : snow ? 160 : 100, b = snow ? 0.8 : cop ? 1 : 1.6; d <= far; d += 20) { c.s = s0 + d * c.dir; const u = limit(c); v = Math.min(v, Math.sqrt(u * u + 2 * b * (cop ? Math.max(0, d - 30) : d))); }   // патруль має бути повільним уже біля знака
    c.s = s0; return v;
  }
  /** Найближча перешкода попереду в коридорі lat ± half. Повертає gap і швидкість уздовж руху */
  const gates = net.controls.filter(c => c.kind !== 'crosswalk' && c.kind !== 'light');
  /** Нечемні водії: rudeT – скільки ще ніхто не підріже; RUDE – відстань, на якій такий водій повертається перед гравцем, і пауза між випадками, с */
  const RUDE = { gap: 2, rest: [110, 190], chance: 0.9, tap: 1.1 }; let rudeT = 25, cuts = 0;
  const ASK = 14;     // стільки секунд автопоїзд чекає, перш ніж його пропустять
  const TURN = 18, TURN_ROOM = 13;   // стільки секунд автопоїзд чекає лівого повороту у двір, перш ніж зустрічні його пропустять; де вони стають перед воротами, м
  const SWEEP = 23;   // скільки дороги займає автопоїзд, поки вивертає з двору: ближче не зупинятися (причіп замітає 19 м)
  /** Півширина з урахуванням того, що довга машина стоїть чи з'їжджає навскоси: корма лишається в смузі */
  const wide = o => o.k.hw + (o.k.hl > 5 && (o.mode === 'halt' || o.mode === 'join') ? (o.k.hl - 0.5) * Math.abs(Math.sin(o.yaw)) : 0);
  function leader(c, lat, half, out, skip = null) {   // skip – кого об'їжджаємо, не виходячи зі смуги
    out.gap = 1e9; out.v = 0; out.who = null;
    for (const o of cars) {
      if (o === c || !o.active || o === skip) continue;
      // хто повертається у смугу, той уже займає її: задні бачать його одразу, а не коли він перетнув лінію
      const off = Math.min(Math.abs(o.lat - lat), (o.mode === 'back' || o.mode === 'join') && !(c.must > t) ? Math.abs(LANE_C * o.dir - lat) : 99); if (off > half + wide(o)) continue;
      const d = ahead(c, o.s); if (d <= 0) continue; const g = d - c.k.hl - o.k.hl - (o.free ? ROOM : 0);
      if (g < out.gap) { out.gap = g; out.v = o.v * o.dir * c.dir; out.who = o; }
    }
    // автопоїзд лише визирає з двору, а машина вже порівнялася з ним: проїжджає, бо інакше стане просто перед ним
    const past = player?.on && player.cross && ahead(c, player.s) - c.k.hl - sweep < 0 && Math.abs(player.lat - lat) > half + 3.6 && !(c.v < 3 && ahead(c, player.s) - c.k.hl > 8);   // хто вже став і пропускає, той стоїть далі
    const tail = player?.on && !player.cross ? player.tail ?? player.lat : player?.lat;   // хвіст причепа ще перетинає смугу – теж перешкода
    if (player?.on && !past && (!peek || peek > 2) && skip !== player && Math.max(Math.min(player.lat, tail) - lat, lat - Math.max(player.lat, tail)) <= half + player.hw) {
      const same = player.dir === c.dir, d = ahead(c, player.s), g = d - c.k.hl - (player.cross ? sweep : same ? player.rear : player.front);
      if (d + (same ? player.front : player.rear) > 0 && g < out.gap) { out.gap = g; out.v = player.v * player.dir * c.dir; out.who = player; }
    }
    // справжній слід тягача й причепа: навскоси, упоперек, хвостом із двору
    if (skip !== player) for (const f of shown) if (within(f, lat - half, lat + half)) { const d = ahead(c, f.s), far = d + (c.dir > 0 ? span.hi : -span.lo), near = d + (c.dir > 0 ? span.lo : -span.hi) - c.k.hl, g = player.dir !== c.dir && !player.cross && Math.abs(player.v) < 3 ? Math.max(near - 13, Math.min(near, 2.2 + c.v * c.v / 6)) : near;   // автопоїзд вистромив носа ліворуч – повертає: зустрічний лишає йому місце
      if (far > 0 && g < out.gap) { out.gap = g; out.v = f.v * c.dir; out.who = player; } }
    for (const o of crash.loose) if (o.id >= 1000 && Math.abs(o.lat - lat) < half + o.k.hw) { const d = ahead(c, o.s), g = d - c.k.hl - o.k.hl; if (d > 0 && g < out.gap) { out.gap = g; out.v = o.v * o.dir * c.dir; out.who = o; } }   // припаркована, яку вибило на смугу
    return out;
  }
  const canPassHere = (c, need) => { if (snow) return false;   // хто поспішає, інколи обганяє й через суцільну – але не в селі, не в повороті й лише коли зустрічна вільна
    for (const g of [herd, hold]) if (g?.on && !g.arm) { const d = ahead(c, g.s); if (d > -20 - g.half && d < need + g.half + 50) return false; }
    for (const [s, h] of noPass) { const d = ahead(c, s); if (d > -h && d < need + h) return false; }
    for (const [s, h] of noPassNode) { const d = ahead(c, s); if (d < -h || d > need + h + 14 * QUEUE) continue; let n = 0; const mine = (q, lat) => { const x = ahead(c, q); if (lat * c.dir > 0 && Math.abs(lat) < 3.4 && x > 0 && x < d) n++; }; for (const o of cars) if (o !== c && o.active && o.dir === c.dir) mine(o.s, o.lat); if (player?.on && player.dir === c.dir) mine(player.s, player.lat); if (d < need + h + Math.min(14, n) * QUEUE) return false; }   // колона попереду стане в чергу: вертатися буде нікуди
    for (let d = 0; d <= need; d += 30) { net.at(c.s + d * c.dir, P); if ((P.noPass && !(c.f > 1.17)) || P.village || P.limitKmh < 70 || Math.abs(P.k) > 1 / 420) return false; }
    return true;
  };
  /** Чи займає автопоїзд або вибита машина смугу lat на відрізку від a до b попереду */
  function shut(c, lat, a, b) {
    for (const f of shown) if (within(f, lat - c.k.hw - 0.3, lat + c.k.hw + 0.3)) { const d = ahead(c, f.s); if (d + Math.max(span.hi * c.dir, span.lo * c.dir) > a && d + Math.min(span.hi * c.dir, span.lo * c.dir) < b) return true; }
    return crash.loose.some(o => o !== c && Math.abs(o.lat - lat) < c.k.hw + o.k.hw + 0.3 && ahead(c, o.s) + o.k.hl > a && ahead(c, o.s) - o.k.hl < b);
  }
  /** Чи вільна зустрічна смуга на час обгону */
  function oncomingClear(c, need, T, lag = 0) {   // lag – с на розгін: перед гравцем їх рахуємо, щоб він не гальмував через чужий обгін
    const lat = -LANE_C * c.dir;
    for (const o of cars) if (o !== c && o.active && Math.abs(o.lat - lat) < c.k.hw + o.k.hw + 0.5) { const d = ahead(c, o.s); if (d > -25 - o.k.hl - (o.dir === c.dir ? Math.max(0, o.v - c.v) * 5 : 0) && d < need + o.k.hl + (o.dir === c.dir ? 40 : o.v * T + 60)) return false; }
    if (player?.on && Math.abs(player.lat - lat) < c.k.hw + player.hw + 0.5) { const d = ahead(c, player.s); if (d > -30 && d < need + player.front + Math.max(0, player.v) * (T + lag) + (lag ? 110 : 80)) return false; }
    return !shut(c, lat, -12, need + 20);
  }
  /** Обгінник ще не порівнявся з тим, кого обганяє, а до зустрічного вже не встигає: краще відмовитися одразу, ніж змусити його гальмувати */
  function late(c, o, half, u, a) {
    const vo = o === player ? player.v : o.v, left = ahead(c, o.s) + half + c.k.hl + 9, dv = Math.max(1, u - vo), now = Math.max(0.5, c.v - vo); if (ahead(c, o.s) < half * 0.5) return false;
    const gain = Math.max(0, dv * dv - now * now) / (2 * a), T = (gain > left ? (Math.sqrt(now * now + 2 * a * left) - now) / a : Math.max(0, dv - now) / a + (left - gain) / dv) + 1.5, lat = -LANE_C * c.dir, meets = (d, v, hl) => d > 0 && d - hl - c.k.hl < (Math.max(c.v, u * 0.9) + v) * T + 25;
    if (player?.on && player.dir !== c.dir && Math.abs(player.lat - lat) < 1.6 && meets(ahead(c, player.s), Math.max(0, player.v), player.front)) return true;
    return cars.some(q => q !== c && q.active && q.dir !== c.dir && q.mode !== 'halt' && Math.abs(q.lat - lat) < 1.2 && meets(ahead(c, q.s), q.v, q.k.hl));
  }
  /** Чи можна стати у свою смугу: є місце і попереду, і позаду з урахуванням різниці швидкостей */
  function roomHome(c, back = 1.6, tight = 5) {
    if (c.must > t) return true; c.deny = null;   // запобіжник (unjam.js) дозволив: далі стережуть лише кузови
    const lat = LANE_C * c.dir, ok = (d, half, v) => { const g = Math.abs(d) - half - c.k.hl; if (d < 0 && v < 0.4 && c.v < 1 && (c.mode === 'abort' || c.mode === 'back')) return g > 0.8; if (d < 0 && v < 0.4 && c.v < 1 && c.role === 'tractor') return g > 0.02;   // позаду стоять, а ми рушаємо з місця: чекати нема на що
      return d > 0 ? g > (c.v < 2 ? 0.8 : 4) + Math.max(0, c.v - v) * 1.6 : g > tight + Math.max(0, v - c.v) * back; };
    for (const o of cars) if (o !== c && o.active && ((o.mode === 'join' || o.mode === 'back') && o.dir === c.dir || Math.abs(o.lat - lat) < Math.min(2.6, 1.6 + o.k.hw)) && !ok(ahead(c, o.s), o.k.hl, o.v * o.dir * c.dir)) { c.deny = o; return false; }
    if (player?.on && Math.abs(player.lat - lat) < 2.6) { const d = ahead(c, player.s), same = player.dir === c.dir; if (!ok(d, d > 0 === same ? player.rear : player.front, player.v * player.dir * c.dir)) { c.deny = 'player'; return false; } }
    return !shut(c, lat, player?.on && player.v < 0.4 && c.v < 1 && c.role === 'tractor' ? 0.3 - c.k.hl : -c.k.hl - 2, c.k.hl + 2);
  }
  /** Чи заважає сусід змістити машину вбік на смугу lat: хтось іде бік у бік або ось-ось порівняється, і зсув зближує борти */
  function beside(c, lat) {
    for (const o of cars) if (o !== c && o.active && !o.body) {
      const was = Math.abs(o.lat - c.lat), will = Math.abs(o.lat - lat), w = c.k.hw + o.k.hw + o.k.hl * Math.abs(Math.sin(o.yaw)); if (will >= was || will > w + 0.55 || was < w - 0.1) continue;
      const d = ahead(c, o.s), close = Math.max(0, d > 0 ? c.v - o.v * o.dir * c.dir : o.v * o.dir * c.dir - c.v); if (Math.abs(d) < c.k.hl + o.k.hl + 0.6 + (o.dir === c.dir ? 0 : Math.max(4, close * 0.8))) return true;
    }
    for (const f of shown) { const d = ahead(c, f.s); let long = 0; for (const q of f.q) long = Math.max(long, Math.abs(q.s)); if (Math.abs(d) > c.k.hl + long + 0.6) continue; const near = l => Math.max(f.lo - l, l - f.hi), was = near(c.lat), will = near(lat); if (was > 0 && will < was && will < c.k.hw + c.k.hl * Math.abs(Math.sin(c.yaw)) + 0.3) return true; }   // і автопоїзд гравця
    return false;
  }
  /** Чи є перед тим, кого обганяємо, місце, щоб повернутися */
  function roomAhead(c, d0, half) {
    const lat = LANE_C * c.dir, need = half + 2 * c.k.hl + 26;
    for (const o of cars) if (o !== c && o.active && Math.abs(o.lat - lat) < 2.6) { const d = ahead(c, o.s) - d0; if (d > 0.5 && d - o.k.hl < need) return false; }
    if (player?.on && Math.abs(player.lat - lat) < 2.6) { const d = ahead(c, player.s) - d0; if (d > 0.5 && d - player.rear < need) return false; }
    return true;
  }
  /** Чи годиться узбіччя на відрізку: за містом, не міст, не поворот, не перехрестя, ніхто там уже не стоїть */
  function clearSide(c, s, dir, len, tight = false) {
    // tight – ненадовго й на вимогу: можна й там, де суцільна, аби не на мосту й не біля перехрестя
    for (let d = -20; d <= len; d += 20) { net.at(s + d * dir, P); if ((P.noPass && !(tight && net.bridges)) || P.village || P.limitKmh < 70 || Math.abs(P.k) > (tight ? 1 / 200 : 1 / 420)) return false; }
    if (net.bridges?.some(b => Math.abs(wrap(b.s - s)) < b.half + 20 + len) || net.controls.some(z => Math.abs(wrap(z.s - s)) < z.half + (tight ? 40 : 90) + len) || stops.some(z => Math.abs(wrap(z.s - s)) < 60 + len)) return false;
    if (player?.on && Math.abs(player.lat) > 2.8 && Math.abs(wrap(player.s - s)) < 60 + len) return false;   // гравець сам став на узбіччя
    return !cars.some(o => o !== c && o.active && Math.abs(o.lat) > 3.4 && Math.abs(wrap(o.s - s)) < 60 + len);
  }
  /** Чи тримається хтось позаду ближче ніж за reach метрів */
  function followed(c, reach) {
    for (const o of cars) if (o !== c && o.active && o.dir === c.dir && Math.abs(o.lat - LANE_C * c.dir) < 2) { const d = ahead(c, o.s); if (d < 0 && -d - o.k.hl - c.k.hl < reach) return true; }
    if (!player?.on || player.dir !== c.dir || player.cross) return false; const d = ahead(c, player.s); return d < 0 && -d - player.front - c.k.hl < reach;
  }
  /** Чи вільне узбіччя від нерухомого: відбійник, стовп, огорожа. Дорого, тож питати останнім */
  const SPOT = {}, HIT = {}, walls = [];
  function bare(c, s) {
    if (!solids) return true; net.at(s, P); const lat = sideOf(c) * c.dir; Object.assign(SPOT, { x: P.x + Math.cos(P.heading) * lat, z: P.z - Math.sin(P.heading) * lat, heading: P.heading, hw: c.k.hw + 0.2, hl: c.k.hl + 9 });
    const n = solids(SPOT.x, SPOT.z, SPOT.hl + 1, walls); for (let i = 0; i < n; i++) if (walls[i].kind !== 'car' && obbHit(SPOT, walls[i], HIT)) return false; return true;
  }
  /** Гравець позаду сам стає на узбіччя (або вже там): трактор туди не з'їжджає */
  const pulling = c => { if (!player?.on || player.cross || player.dir !== c.dir || !((player.side ?? 0) > 0.05 || player.lat * c.dir > LANE_C + 0.6)) return false; const d = ahead(c, player.s); return d < 20 && d > -130; };
  /** Де стати на узбіччі повільній чи побитій машині: не міст, не перехрестя й не під'їзд до нього, не зупинка, ніхто там не стоїть */
  function sideFree(c, s) {
    if ([-16, 0, 16].some(d => Math.abs(net.at(s + d, P).k) > 1 / 220) || net.bridges?.some(b => Math.abs(wrap(b.s - s)) < b.half + 15) || net.controls.some(z => Math.abs(wrap(z.s - s)) < z.half + 25) || stops.some(z => Math.abs(wrap(z.s - s)) < 40) || byNode(net, s, c.dir, c.k.hl)) return false; const room = o => Math.abs(wrap(o.s - s)) > o.k.hl + c.k.hl + 45;
    return !shown.some(f => Math.abs(f.lat) > 2.8 && Math.abs(wrap(f.s - s)) < 40) && !cars.some(o => o !== c && o.active && o.dir === c.dir && Math.abs(o.lat) > 3.2 && !room(o)) && !rest.some(o => o.dir === c.dir && Math.abs(wrap(o.s - s)) < 90 && !room(o)) && bare(c, s);
  }
  /** Чи буде де з'їхати на відрізку len м від s: щоб повільний не завів гравця в місто, де стати ніде */
  const refuge = (c, s, len) => { for (let d = 0; d <= len; d += 30) if (sideFree(c, s + d * c.dir)) return true; return false; };
  /** Гравець за gap м позаду наздожене й протягнеться EARLY–TRAIL[1] с: чи буде там де з'їхати. Немає – повільному тут не місце */
  const exit = (c, k, s, gap) => refuge(c, s + (42 + k.top * (Math.max(0, gap - 160) / Math.max(4, Math.max(player.v, 17) - k.top) + EARLY)) * c.dir, k.top * (TRAIL[1] - EARLY));
  /** Автопоїзд гравця ось-ось порівняється: автобус дивиться в дзеркало й рушає вже після нього */
  function closing(c) {
    if (!player?.on || player.cross || player.dir !== c.dir || player.v < 1) return false; const d = -ahead(c, player.s) - c.k.hl; return d > -player.rear - 2 * c.k.hl - 2 && d - player.front < 6 + Math.max(player.v, 8) * 4.2;
  }
  /** Зупинка на узбіччі: автобус забирає людей, трактор пропускає колону. Повертає бажану швидкість; сама змінює режим */
  function halting(c, v0, dt) {
    const d = ahead(c, c.at); if (c.role === 'tractor' && d < 6 && d > -14 && c.lat * c.dir < sideOf(c) - 0.12) return 1.6;   // на півдорозі не стає: доповзає, поки не звільнить смугу повністю
    if (c.dwell > 0 && d > 0.5 && c.v + d > 0.7) return Math.min(v0, Math.sqrt(2 * 1.1 * Math.max(0, d - 0.3)) + 0.3);
    if (c.limp) { if (c.v < 0.2) c.mode = 'park'; return 0; }
    c.dwell -= dt; const mine = c.role === 'tractor' && !c.forMe && player?.on && player.dir === c.dir ? -ahead(c, player.s) : -1, soon = mine > 60 && mine < CLOSE + 80 && exit(c, c.k, c.s, mine);   // пропустив колону, а гравець уже недалеко: вертається в смугу, щоб той мав кого обганяти
    if (c.role === 'tractor' && c.dwell <= 0 && c.dwell > -20 && !soon && followed(c, 60)) return 0;
    if (c.dwell <= 0 && !(c.role !== 'tractor' && c.dwell > -40 && closing(c)) && roomHome(c, c.role === 'tractor' ? (c.dwell < -20 || soon ? 5 : 8) : c.dwell < -14 ? 1.6 : 3)) c.mode = 'join'; return 0;   // трактор розганяється довго: йому треба більше вікно
  }
  /** Чи стоїть хтось на узбіччі поруч або ближче, ніж місце зупинки: доки його не минув, з'їжджати не можна */
  function taken(c, spare = 1) {
    const to = ahead(c, c.at) + c.k.hl, on = o => { if (o === c || o.dir !== c.dir || Math.abs(o.lat) < 3.2 || (o.v ?? 0) > 1) return false; const d = ahead(c, o.s), r = o.k.hl + c.k.hl; return d > -r - 1 && d - o.k.hl < to + spare; };
    return cars.some(o => o.active && on(o)) || rest.some(on);
  }
  /** Чи зачепить когось, якщо вивертатиме майже на місці */
  const graze = (c, lat) => { const on = o => { if (o === c) return false; const will = Math.abs(o.lat - lat); return will < Math.abs(o.lat - c.lat) && will < c.k.hw + o.k.hw + 0.15 && Math.abs(ahead(c, o.s)) < c.k.hl + o.k.hl + 0.2; }; return cars.some(o => o.active && on(o)) || rest.some(on); };
  const A = {}, B = {}, PLAYER = 'player';
  /** За машиною, що їде попереду, гальмувати стільки, скільки треба з огляду на її власне прискорення (CAH, Kesting та ін., 2010), а не до упору: IDM переоцінює малий проміжок після повернення в смугу */
  function calm(c, acc, K) {
    const o = A.who; if (!o || o === player || o.body || A.v <= 0.5 || A.gap < 1) return acc; const a = Math.min(o.acc, K.a), g = A.gap, need = A.v * (c.v - A.v) <= -2 * g * a ? c.v * c.v * a / (A.v * A.v - 2 * g * a) : a - Math.max(0, c.v - A.v) ** 2 / (2 * g);
    return acc < need ? need + K.b * Math.tanh((acc - need) / K.b) : acc;
  }
  function step(c, dt) {
    if (c.body || c.mode === 'cross') return;                            // після удару машину веде crash.js, на перехресті – nodes.js
    if (c.mode === 'park') { c.v = c.acc = 0; c.brake = false; c.blink = 2; return; }
    const must = c.must > t, shoo = c.shoo > t; if (shoo && c.shooed !== c.shoo) { c.shooed = c.shoo; c.mode = 'halt'; c.dwell = 6; let d = 0; for (; d < 60; d += 3) { c.at = c.s + d * c.dir; if (!taken(c, 4)) break; } } else if (must && c.mode === 'halt') { c.mode = 'join'; c.dwell = 0; } c.red = false;   // запобіжник: дозволено їхати або велено звільнити смугу
    const home = LANE_C * c.dir, K = snow ? onSnow(c.k) : c.k, most = snow ? SNOW.brake : BRAKE_MAX; let v0 = Math.max(desired(c), c.v / (1 + (snow ? 1 : 2) / K.a) ** 0.25), target = home;   // до знака й повороту сповільнюється плавно: 2 м/с², на снігу 1; перед перешкодою – як треба
    if (c.mode === 'pass') { target = -home; v0 = Math.min(v0 * 1.18, 31); } else if (c.mode === 'abort') target = -home;
    if (c.mode === 'lane' && c.kind === 'bus') { const i = stops.findIndex(z => z.side === c.dir && ahead(c, z.s) > 0 && ahead(c, z.s) < 110); if (i >= 0 && i !== c.stop && ahead(c, stops[i].s) > 45) { c.stop = i; if (!cars.some(o => o !== c && o.active && o.mode === 'halt' && Math.abs(wrap(o.at - stops[i].s)) < 1)) { c.at = stops[i].s; c.dwell = 7 + rnd() * 8; c.mode = 'halt'; } } }   // зупинка зайнята – їде далі
    if (c.role === 'tractor' && pulling(c)) { c.queue = 0; if (c.mode === 'halt' && c.dwell > 0 && ahead(c, c.at) > 8 && Math.abs(c.lat - home) < 2) c.mode = 'join'; }   // обидва на одне узбіччя не стають
    if (c.mode === 'lane' && c.role === 'tractor') {
      // Повільного має бути кого обганяти: поки гравець його наздоганяє, він їде далі, хай би хто ще був позаду; з'їжджає, коли гравець протягнувся за ним TRAIL секунд. Без гравця – пропускає колону, як звичайно.
      const back = player?.on && player.dir === c.dir ? -ahead(c, player.s) : -1, near = back > 0 && (back < CLOSE || back < 700 && (back - 160) / Math.max(player.v, 5) < 20), tails = near && back < CLOSE && player.v > 1 && player.v < c.v + 3.5; let w = near ? TRAIL[0] + (c.color / 7) * (TRAIL[1] - TRAIL[0]) : 7;
      if (near !== c.met) { c.met = near; c.queue = 0; } c.queue = near ? tails ? c.queue + (back < 160 ? dt : dt * 0.35) : Math.max(0, c.queue - dt / 3) : followed(c, 34) ? c.queue + dt : Math.max(0, c.queue - dt);
      const at = c.s + 42 * c.dir, late = (w - c.queue) * c.v;   // near: далі, коли настане час, стати буде ніде – з'їжджає тут, але не раніше ніж за EARLY секунд
      const due = near ? c.queue > w || c.queue > EARLY && !refuge(c, at + late * c.dir, 60) : c.queue > w && (c.queue > w + 13 || clearSide(c, c.s, c.dir, 60, true));
      const meet = c.queue > 0 ? 0 : Math.max(0, back - 120) / Math.max(4, Math.max(player?.v ?? 0, 17) - c.v);   // через скільки секунд гравець його наздожене
      if ((due || near) && sideFree(c, at) && (due || !refuge(c, at + 30 * c.dir, (meet + LAST - c.queue) * c.v))) { c.queue = 0; c.at = at; c.dwell = near ? 6 : 3; c.mode = 'halt'; c.forMe = near; } }
    if (c.limp) { v0 = Math.min(v0, 8); const at = c.s + (12 + c.v * c.v / 2) * c.dir; if (c.mode === 'lane' && sideFree(c, at)) { c.at = at; c.dwell = 1; c.mode = 'halt'; } }   // побита: повільно до найближчого вільного узбіччя
    if (c.mode === 'halt') { v0 = halting(c, v0, dt); const d = ahead(c, c.at), late = d < 62 && (shoo || Math.abs(c.lat - home) < 1.2) && taken(c); target = d < 62 && !late ? (sideOf(c) + (c.kind === 'bus' ? 0.12 : 0)) * c.dir : home; if (late && !shoo && d < 24 && c.mode === 'halt') { c.mode = 'join'; c.dwell = 0; } }   // на узбіччі ще хтось стоїть: спершу минути його, а ніде стати – їхати далі
    if (c.mode === 'join' && c.role === 'tractor' && Math.abs(c.lat - home) > 2.6 && !roomHome(c, 3)) { c.mode = 'halt'; c.at = c.s; c.dwell = 0; v0 = c.lat * c.dir < sideOf(c) - 0.12 ? 1.6 : 0; target = sideOf(c) * c.dir; }   // ще на узбіччі, а хтось швидко під'їжджає: пропускає
    if (c.mode === 'join') { target = home; if (Math.abs(c.lat - home) < 0.2) c.mode = 'lane'; }
    if (c.mode === 'lane' && c.k.hl > 5) { net.at(c.s, P); const k = Math.abs(P.k); if (k > 1 / 130) target = home + Math.min(0.8, 0.35 + Math.max(0, k - 1 / 100) * 40) * c.dir; }   // довга машина в крутому повороті тримається далі від осьової
    // повз тих, хто стоїть на узбіччі, їдуть трохи лівіше й повільніше; заступив у смугу – ще лівіше, доки не дійде до осьової
    let dodge = null; if (c.mode === 'lane') { const see = (o, d, hl, edge) => {   // edge – борт того, хто стоїть, з боку нашої смуги
      const gap = d - hl - c.k.hl, fit = edge - c.k.hw - 0.3, left = Math.max(Math.min(home * c.dir - 0.45, fit), c.k.hw + 0.02), now = c.lat * c.dir; if (d <= -hl - c.k.hl - 2 || d >= 45) return false;
      const clash = cars.some(q => q !== c && q.active && q.lat * c.dir < 0.9 && !(q.dir === c.dir && q.v > c.v && ahead(c, q.s) > 0) && Math.abs(q.lat - left * c.dir) < q.k.hw + c.k.hw + (now < left + 0.15 ? 0.3 : 0.6) && ahead(c, q.s) > -20 && ahead(c, q.s) < 60)
        || player?.on && !player.cross && player.dir !== c.dir && Math.abs(player.lat - left * c.dir) < player.hw + c.k.hw + 0.9 && ahead(c, player.s) > -20 && ahead(c, player.s) < 90;   // назустріч їде гравець: до осьової не забирають
      if (!clash || gap < 3 && now < left + 0.3) { target = left * c.dir; if (fit >= left && o.mode !== 'join' && (edge - now - c.k.hw > 0.12 || gap > 5 + 1.5 * c.v)) dodge = o; } if (d > 0) v0 *= 0.86; return true; };   // уже поруч – у середину смуги не вертається, доки не мине
      for (const o of aside) if (o !== c && o.dir === c.dir && see(o, ahead(c, o.s), o.k.hl, o.lat * c.dir - wide(o))) break;
      const lets = player?.leave && ahead(c, player.s) - player.rear - c.k.hl > c.v * c.v / (snow ? 2.4 : 4) + 4;   // гравець чекає на виїзд з узбіччя: хто встигає спокійно загальмувати, той пропускає
      if (player?.on && !lets && !player.cross && player.dir === c.dir && player.v < 4 && player.lat * c.dir > 3 && (player.tail ?? player.lat) * c.dir > 2.9) { let edge = Math.min(player.lat * c.dir, (player.tail ?? player.lat) * c.dir) - player.hw; for (const f of shown) edge = Math.min(edge, c.dir > 0 ? f.lo : -f.hi); see(player, ahead(c, player.s) - (player.rear - player.front) / 2, (player.front + player.rear) / 2, edge); } }
    leader(c, c.lat, c.k.hw + 0.25, A, dodge);
    if (c.mode !== 'lane') { leader(c, target, c.k.hw + 0.25, B); if (B.gap < A.gap && (c.mode === 'back' || Math.abs(c.lat - target) < 2.6)) { A.gap = B.gap; A.v = B.v; A.who = B.who; } }
    let acc = calm(c, idm(c.v, c.mode === 'halt' ? Math.max(v0, c.v, 0.1) : v0, A.gap, c.v - A.v, K, most), K), atLight = false; if (c.mode === 'halt' && c.v > v0) acc = Math.min(acc, Math.max(-3, (v0 - c.v) * 2));
    if (A.who === player && player?.cross) acc = Math.max(acc, -0.6 - 0.65 * c.v * c.v / Math.max(0.5, A.gap));   // автопоїзд вивертає з двору: гальмувати стільки, скільки треба, а не до упору

    c.why = A.gap < 14 ? (A.who === player ? 'player' : A.who) : null;
    // світлофори й зайняті переходи – нерухома перешкода на стоп-лінії
    for (const l of lights) {
      const d = ahead(c, l.s) - l.half - c.k.hl; if (d < -1 || d > 140) continue; const st = l.stateFor(c.dir); if (st !== 'green' && d < 110) atLight = true;
      const left = l.yellowLeft(c.dir);   // скільки ще жовтому: не встигає проїхати – гальмує
      if (st === 'red' || (st === 'yellow' && (d > c.v * left * 0.92 || c.v * c.v / (snow ? 3.6 : 6) < d))) { acc = Math.min(acc, idm(c.v, v0, Math.max(0.4, d + 1.5), c.v, K, most)); c.red = d < 12; }
    }
    for (const w of walks) if (w.busy && inWay(w, c.dir)) { const d = ahead(c, w.s) - w.half - c.k.hl; if (d > -0.6 && d < 110) { atLight = true; if (d < 12) c.red = true; if (c.v * c.v / (snow ? 6 : 13) < d + 0.6) acc = Math.min(acc, idm(c.v, v0, Math.max(0.4, d + 1.2), c.v, K, most)); } }
    // череда переходить або автопоїзд розвертається: стати перед відрізком. Хто не встигає, той проїжджає; перед розворотом це вирішують раз, спокійно (2,2 м/с²) і здалеку
    if (!hold?.on) c.halts = 0;
    for (const g of [herd, hold]) if (g?.on && !g.arm) {   // hold.arm – розворот на бічному плечі: там машини веде crossflow.js
      const d = ahead(c, g.s) - g.half - g.stop - c.k.hl, far = g === hold ? 220 : 160; if (d <= -g.stop || d >= far) continue;
      const can = c.v < 1 || c.v * c.v / (g === hold ? (snow ? 2.6 : 4.4) : snow ? 4 : 8) < d + (g === hold ? 0 : 1.5); if (g === hold && !c.halts) c.halts = can ? 1 : -1; if (g === hold ? c.halts < 0 : !can) continue;
      if (d < 12) c.red = true; atLight = true; acc = Math.min(acc, Math.max(idm(c.v, v0, Math.max(0.4, d + 1.2), c.v, K, most), -0.2 - 0.6 * c.v * c.v / Math.max(0.4, d + 0.3))); if (c.mode === 'pass') c.mode = 'abort';   // почав обганяти – повертається в чергу
    }
    // автопоїзд давно чекає лівого повороту: зустрічний, що встигає спокійно стати, блимає й пропускає
    if (turnS !== null && !must && c.mode === 'lane' && player && c.dir !== player.dir) { const d = ahead(c, turnS) - TURN_ROOM - c.k.hl; if (d > -1 && d < 120 && c.v * c.v / (snow ? 2.6 : 5) < d + 1.5) { atLight = true; acc = Math.min(acc, idm(c.v, v0, Math.max(0.4, d + 1.5), c.v, K, most)); if (c.v < 6 && c.v > 1) c.flash = 0.8; } }
    // визирає з двору: насторожено прибрати газ, а не бити по гальмах
    if (!peek || t > (c.lets ?? 0)) c.lets = 0;
    if (peek === 2 && c.mode === 'lane' && c.v > 8 && !c.lets) { const d = ahead(c, player.s) - c.k.hl; if (d > 8 && d < 45) acc = Math.min(acc, -0.7); }
    // рушив із двору: хто вже стоїть, стоїть далі, хто встигає спокійно стати – пропускає
    if ((peek === 1 || c.lets) && c.mode === 'lane') { const d = ahead(c, player.s) - SWEEP - c.k.hl; if (d > -15 && d < 110 && (c.v < 3 || c.v * c.v / (snow ? 2.6 : 5) < d + 1.5)) { atLight = true; if (peek === 1 && c.v < 6) c.lets = t + 12;   // уже пропускає: якщо тягач на мить завагався, знову не розганяється
      acc = Math.min(acc, Math.max(-3, idm(c.v, v0, Math.max(0.4, d + 1.5), c.v, K, most))); } }
    // автопоїзд давно чекає на виїзд із двору: пригальмувати, блимнути фарами й пропустити
    if (askT > ASK && !must && c.mode === 'lane' && player.gateS != null) { const d = ahead(c, player.gateS) - SWEEP - c.k.hl; if (d > -1 && d < 110 && c.v * c.v / (snow ? 2.6 : 5) < d + 1.5) { atLight = true; acc = Math.min(acc, idm(c.v, v0, Math.max(0.4, d + 1.5), c.v, K, most)); if (c.v < 6 && c.v > 1) c.flash = 0.8; } }
    // хтось поруч передумав обганяти й застряг у зустрічній смузі: ті, хто позаду нього в колоні, трохи відпускають газ і лишають йому проміжок
    if (c.mode === 'lane' && !must) for (const o of stray) if (o.dir === c.dir) { const d = ahead(c, o.s) - o.k.hl - c.k.hl; if (d > 5.5 && d < 40) acc = Math.min(acc, Math.max(snow ? -0.8 : -1.6, idm(c.v, v0, d - 5, c.v - o.v, K, most))); }   // хто вже поруч або впритул – проїжджає, інакше обоє чекали б одне на одного
    // автопоїзд під'їжджає до воріт і, може, поверне ліворуч: хто обганяє, той лишається за причепом, якщо встигає
    if (nearGate && (c.mode === 'pass' || c.mode === 'abort') && player.dir === c.dir) { const d = ahead(c, player.s) - player.rear - c.k.hl; if (d > -1 && c.v * c.v / (snow ? 4 : 8) < d + 3 + Math.max(0, player.v) * 2) { c.mode = 'abort'; acc = Math.min(acc, idm(c.v, v0, Math.max(0.4, d + 1), c.v - player.v, K, most)); } }
    // обігнати не вийшло, у свою смугу не пускають, а назустріч уже хтось стоїть: здати назад, доки не з'явиться місце
    c.jam = c.mode === 'abort' && c.v < 0.3 && A.gap < 25 && (A.v < 0.3 && A.who !== player) ? (c.jam ?? 0) + dt : c.mode === 'abort' && (c.jam ?? 0) > 3 ? c.jam : 0;
    if (c.jam > 3 && !roomHome(c) && !cars.some(o => { if (o === c || !o.active || Math.abs(o.lat - c.lat) > c.k.hw + o.k.hw + 0.2) return false; const g = -ahead(c, o.s) - o.k.hl - c.k.hl; return g > -2 && g < 2; })) { c.v = c.acc = 0; c.s = (((c.s - 1.6 * dt * c.dir) % L) + L) % L; c.brake = false; c.blink = 1; return; }
    // гравцеві нема куди від'їхати (unjam.js): здати назад і стояти, доки він не рушить
    if (c.give > t && c.mode === 'lane' && c.v < 1.5) {
      const o = c.giveTo === 'player' ? null : c.giveTo, g = o ? ahead(c, o.s) - o.k.hl - c.k.hl : -ahead2(c.s) - player.rear - c.k.hl;
      if (g < c.giveGap + 1.5) { const tight = o => o !== c && o.active && Math.abs(o.lat - c.lat) < c.k.hw + o.k.hw + 0.2 && (d => d > -2 && d < 1.2)(-ahead(c, o.s) - o.k.hl - c.k.hl), free = g < c.giveGap && !cars.some(tight) && !crash.loose.some(tight); c.giveV = free ? Math.min(1.2, (c.giveV ?? 0) + 0.8 * dt) : 0; if (free) { c.v = c.acc = 0; c.s = (((c.s - c.giveV * dt * c.dir) % L) + L) % L; c.brake = false; c.blink = 2; return; } acc = Math.min(acc, c.v > 0.05 ? -1.5 : 0); }   // стоїть, але об'їхати, коли зустрічна вільна, може
    } else c.giveV = 0;
    // упритул до автопоїзда, і обидва стоять: здати трохи назад, якщо позаду вільно
    c.pinch = A.who === player && c.v < 0.15 && A.gap < 0.9 && Math.abs(player.v) < 0.3 && c.mode !== 'halt' ? (c.pinch ?? 0) + dt : (c.pinch ?? 0) > 3 && A.who === player && A.gap < 2.6 ? c.pinch : 0;
    if (c.pinch > 3 && !cars.some(o => { if (o === c || !o.active || Math.abs(o.lat - c.lat) > c.k.hw + o.k.hw + 0.2) return false; const g = -ahead(c, o.s) - o.k.hl - c.k.hl; return g > -2 && g < 1.2; })) { c.v = c.acc = 0; c.s = (((c.s - 0.7 * dt * c.dir) % L) + L) % L; c.brake = false; c.blink = 0; return; }
    // хтось їде мені в лоб моєю смугою: гальмувати, блимати, тиснутися до узбіччя
    const gate = player?.on && Math.abs(ahead(c, player.s)) < 160 && (player.cross || gates.some(z => Math.abs(wrap(z.s - player.s)) < z.half + 15));
    const head = A.who && A.v < -1 && A.gap < 140 && !(gate && A.who === player && Math.abs(player.v) < 8.5 && acc > -4);   // біля воріт автопоїзд повертає: досить пригальмувати, якщо встигає
    // уже порівнявся з тим, кого обганяє, і до зустрічного встигає: довершити обгін безпечніше, ніж гальмувати на зустрічній смузі
    const over = c.mode !== 'pass' && c.mode !== 'back' || c.must > t ? null : c.over === PLAYER ? player : c.over, past = over && head && over !== A.who && c.v > over.v + 1.5 ? ahead(c, over.s) + (over === player ? player.front : over.k.hl) + c.k.hl + 7 : 99, done = past < 14 && (c.mode === 'back' ? past < 7 : Math.max(0, past) / (c.v - over.v) + 1.2 < A.gap / (c.v - A.v) - 0.8);
    if (done) acc = idm(c.v, v0, 1e9, 0, K, most);
    if (head && !done) { acc = Math.min(acc, -4.5); c.flash = 1.2; if (c.mode === 'pass') c.mode = 'abort'; else if (c.mode === 'lane') { leader(c, home + 1.5 * c.dir, c.k.hw + 0.25, B); if (B.who === A.who || B.gap > 25) target = home + 1.5 * c.dir; } }

    // притиснутися до узбіччя можна лише до бортів припаркованих машин
    if (c.mode === 'lane' && (target - home) * c.dir > 0.05) for (const o of rest) if (o.dir === c.dir && !o.body) { const d = ahead(c, o.s); if (d > -o.k.hl - c.k.hl - 6 && d < o.k.hl + c.k.hl + 30) target = c.dir * Math.max(home * c.dir, Math.min(target * c.dir, Math.abs(o.lat) - o.k.hw - c.k.hw - 0.5)); }

    // обгін: почати → порівнятися й випередити → повернутися, лише коли у своїй смузі є місце
    // стоїть за нерухомою машиною понад 6 с і це не черга на світлофор – об'їжджає її, навіть через суцільну (як дозволяють ПДР)
    if (!atLight && nodes && c.v < 1 && nodes.ahead(c.s, c.dir, 330)) atLight = true;   // черга перед перехрестям чи колом: стояти в ній, а не об'їжджати
    c.stuck = c.mode === 'lane' && c.v < 0.5 && A.who && Math.abs(A.v) < 0.5 && A.gap < 12 && !atLight ? c.stuck + dt : 0; const around = c.stuck > (gate ? (A.who === player && nearGate ? 45 : 25) : 6);   // автопоїзд вивертає біля воріт: уся черга чекає довше, а не об'їжджає
    if (c.mode === 'lane' && !head && A.who && A.gap < 45 && !c.limp && (around || (A.v > 1 && v0 - A.v > 3 && c.k !== KINDS.truck && c.k !== KINDS.bus && c.k !== PATROL))) {
      c.passT -= dt;
      if (c.passT <= 0) {
        const pl = A.who === player, half = pl ? player.front : A.who.k.hl, len = pl ? player.front + player.rear : 2 * half, dv = Math.max(3, (around ? 7 : v0 * 1.18) - A.v), lag = around ? 0 : Math.max(0, v0 * 1.18 - c.v) ** 2 / (1.1 * K.a * dv) + 2, T = (A.gap + len + c.k.hl * 2 + 22) / dv + (around ? 5 : 2), need = around ? A.gap + len + 40 : v0 * 1.18 * T;
        c.passT = 0.8;
        if (T < (around ? 22 : 13) && roomAhead(c, ahead(c, A.who.s), half) && (around && !herd?.on && !(hold?.on && !hold.arm) || canPassHere(c, need)) && oncomingClear(c, need, T, lag)) { c.mode = 'pass'; c.over = pl ? PLAYER : A.who; c.wait = 0; c.rude = pl && !around && rudeT <= 0 && c.k.hl < 3.2 && c.kind !== 'police' && player.v > 11 && rnd() < RUDE.chance; }
      }
    } else if (c.mode === 'pass') {
      const o = c.over === PLAYER ? (player?.on ? player : null) : c.over?.active ? c.over : null, half = o === player ? player?.front : o?.k.hl;
      if (o && !c.must && c.v > 6 && late(c, o, half, v0, K.a)) c.mode = 'abort'; else {
      if (c.v < 2 && A.gap > 0.5) acc = Math.max(acc, 0.9);                              // рушити убік з місця
      c.wait += dt; const cut = c.rude && o === player && player.v > 8 && c.v > player.v + 3.5 && !lights.some(l => { const d = ahead(c, l.s); return d > -20 && d < 160; }) && -ahead(c, o.s) > half + c.k.hl + RUDE.gap && roomHome(c, 0.5, RUDE.gap);
      if (cut) { c.mode = 'back'; c.tap = RUDE.tap; rudeT = RUDE.rest[0] + rnd() * (RUDE.rest[1] - RUDE.rest[0]); cuts++; } else if ((!o || -ahead(c, o.s) > half + c.k.hl + 7) && roomHome(c)) c.mode = 'back'; else if (c.wait > 16 && c.v > 2) c.mode = 'abort'; }
    }
    if (c.mode === 'abort') { acc = Math.min(acc, c.v > 6 ? -3 : c.v < 0.6 && !roomHome(c) ? -0.6 : 0); if (roomHome(c)) { c.mode = 'back'; target = home; } }
    if (c.mode === 'back' && Math.abs(c.lat - home) > 2.4 && !roomHome(c, 1.6, c.rude ? RUDE.gap - 0.5 : 5)) { c.mode = 'abort'; target = -home; }   // смугу встигли зайняти
    if (c.mode === 'back' && Math.abs(c.lat - home) < 0.15) { c.mode = 'lane'; c.over = null; c.passT = 6; }

    // підрізав: стає у смугу без поворотника й ледь торкається гальма, але лишається швидшим за гравця – відстань росте сама
    if (c.tap > 0 && Math.abs(c.lat - home) < 1.6) { c.tap -= dt; acc = Math.min(acc, -1.4); if (c.tap <= 0) c.rude = false; }
    // сигнал гравця позаду: повільніший водій трохи піддає газу
    if (player?.honk && ahead(c, player.s) < 0 && ahead(c, player.s) > -40 && c.mode === 'lane') acc = Math.min(c.k.a, acc + 0.4);
    acc = Math.max(acc, -most); c.acc += (acc - c.acc) * Math.min(1, dt * 8); if (acc < -3) c.acc = acc;
    c.v = Math.max(0, c.v + c.acc * dt); c.s = (((c.s + c.v * c.dir * dt) % L) + L) % L;
    // з'їжджає чи вертається, а попереду впритул хтось стоїть і ходу немає: вивертає майже на місці, щоб не стояти однією стороною у смузі, коли позаду чекають
    c.boxed = (c.mode === 'join' || c.mode === 'halt') && c.v < 0.4 && A.gap < 8 && Math.abs(A.v) < 0.4 && Math.abs(target - c.lat) > 0.1 ? (c.boxed ?? 0) + dt : 0; const pivot = c.boxed > 2 || shoo && c.v < 1 || must && c.mode === 'join' && c.v < 0.4;
    c.hang = c.mode === 'halt' && (c.kind !== 'bus' || ahead(c, c.at) > 3) && c.v < 0.4 && Math.abs(target - c.lat) > 0.4 && c.lat * c.dir < 4.2 ? (c.hang ?? 0) + dt : 0; if (c.hang > 4 && !shoo) { c.mode = 'join'; c.hang = 0; c.queue = 0; }   // стати на узбіччя не виходить – їде далі смугою
    const dl = target - c.lat, swing = pivot ? 0.8 : c.k.hl > 5 && c.mode === 'lane' ? Math.min(1.6, c.v * 0.07, dl * c.dir > 0 && c.lat * c.dir < LANE_C ? 0.05 + Math.abs(dl) * 0.3 : 9) : c.k.hl > 5 && c.mode === 'join' ? Math.min(1.6, 0.05 + c.v * 0.13) : 1.6;   // довга машина ухиляється плавно, інакше хвіст виносить на сусідню смугу
    const move = clamp(dl * 1.3, -swing, swing) * dt * Math.max(shoo ? 0.6 : pivot ? 0.35 : c.mode === 'back' ? 0.25 : c.mode === 'pass' ? 0.35 : 0, Math.min(1, c.v / 4)); if (Math.abs(dl) < 0.03 || !beside(c, c.lat + move) && !(pivot && graze(c, c.lat + move))) c.lat += move;
    c.brake = c.acc < -0.6 || c.v < 0.3; c.blink = c.mode === 'pass' && Math.abs(dl) > 0.4 ? -1 : c.mode === 'back' && Math.abs(dl) > 0.4 ? (c.rude ? 0 : 1) : c.mode === 'halt' ? (c.dwell > 0 ? (ahead(c, c.at) > 0.6 && ahead(c, c.at) < 80 ? 1 : 0) : -1) : c.mode === 'join' ? -1 : 0; if (c.limp) c.blink = 2; c.flash = Math.max(0, c.flash - dt);
    // кузов повертає не швидше, ніж дозволяє радіус повороту, і розкручується поступово: yr – кутова швидкість
    const yaw = c.v > 0.3 ? Math.atan2((c.lat - c.pl) / dt, Math.max(c.v, 1)) : c.yaw, turn = Math.min(c.v / (2.5 * c.k.hl), 0.5, 6 / Math.max(c.v, 1)); c.yr += (clamp((yaw - c.yaw) * 6, -turn, turn) - c.yr) * Math.min(1, dt * 10); c.yaw += c.yr * dt;
  }
  /** Повільна машина й машина з аварійкою: раз на хвилину-дві, попереду гравця, де є куди стати */
  function spawnRole(c, focusS) {
    const tr = c.role === 'tractor', fw = player?.on ? player.dir : 1, dir = tr ? fw : rnd() < 0.7 ? fw : -fw; const slowKind = tr ? pickSlow() : ''; let s = 0, ok = false; c.rest = 4;
    for (let q = tr ? 8 : 1; q-- > 0 && !ok;) {   // трактор їде смугою: узбіччя йому не потрібне, досить вільного місця за містом
      s = (((focusS + fw * (view + rnd() * (keep - view) * (tr ? (slowKind === 'old' ? 0.2 : 0.5) : 0.8))) % L) + L) % L; if (tr) net.at(s, P);
      ok = !(tr ? P.village || P.limitKmh < 70 || net.controls.some(z => Math.abs(wrap(z.s - s)) < z.half + 40) : byNode(net, s, dir, 3) || !clearSide(c, s, dir, 40)) && !cars.some(o => o.active && o !== c && (Math.abs(wrap(o.s - s)) < (o.dir === dir ? 60 : 25) || o.mode === 'halt' && o.dir === dir && Math.abs(wrap(o.at - s)) < 60));   // не ставати й туди, куди хтось саме з'їжджає
    }
    if (!ok) return false; const kind = tr ? slowKind : rnd() < 0.7 ? 'car' : 'van', k = tr ? SLOW_ONES[kind] : KINDS[kind], lat = tr ? LANE_C * dir : ASIDE * dir;
    Object.assign(c, { active: true, kind, k, dir, s, ps: s, lat, pl: lat, f: 1, acc: 0, v: tr ? k.top * 0.9 : 0, free: '', body: null, dents: null, limp: false, yaw: 0, yr: 0, py: 0, roll: 0, dv: 0, mode: tr ? 'lane' : 'park', over: null, passT: 9, stuck: 0, flash: 0, wait: 0, queue: 0, rude: false, tap: 0, dwell: 0, stop: -1, brake: false, blink: tr ? 0 : 2, rest: tr ? 2 + rnd() * 10 : 20 + rnd() * 40, born: t, met: false, color: Math.floor(rnd() * 8) }); return true;
  }
  function spawn(c, focusS, initial) {
    if (c.role) return !initial && (c.rest -= H) <= 0 && spawnRole(c, focusS);
    for (let q = 0; q < 12; q++) {
      const d = initial ? (rnd() * 2 - 1) * keep * 0.9 : (view + rnd() * (keep - view) * 0.8) * (rnd() < 0.5 ? -1 : 1);
      if (initial && Math.abs(d) < 60) continue;
      const s = (((focusS + d) % L) + L) % L, half = rnd() < 0.5 ? 1 : -1, any = pickKind(), cop = patrol && !initial && t > patrolT && !cars.some(o => o.active && o.kind === 'police'), dir = cop && player?.on && rnd() < 0.7 ? -player.dir : half, kind = cop ? 'police' : any, k = cop ? PATROL : KINDS[kind];
      if (cars.some(o => o.active && o !== c && Math.abs(wrap(o.s - s)) < (o.dir === dir ? 45 : 25))) continue;
      if (cars.some(o => o.active && o !== c && o.mode !== 'lane' && !o.body && !o.limp && Math.abs(wrap(o.s - s)) < 700)) continue;   // не з'являтися перед тим, хто обганяє
      if (player?.on && Math.abs(wrap(player.s - s)) < 70) continue;
      if (net.controls.some(z => Math.abs(wrap(z.s - s)) < z.half + (z.kind === 'light' ? 110 : 20))) continue;   // щоб устигнути загальмувати
      Object.assign(c, { active: true, kind, k, dir, s, ps: s, lat: LANE_C * dir, pl: LANE_C * dir, f: kind === 'car' && rnd() < 0.2 ? 1.12 + rnd() * 0.1 : k.v[0] + rnd() * (k.v[1] - k.v[0]), dwell: 0, stop: -1, acc: 0, free: '', body: null, dents: null, limp: false, yaw: 0, yr: 0, py: 0, roll: 0, dv: 0, mode: 'lane', over: null, passT: 2, rude: false, tap: 0, stuck: 0, flash: 0, wait: 0, color: Math.floor(rnd() * 8) });
      if (cop) patrolT = t + 240; c.v = Math.min(limit(c), desired(c)) * 0.9; return true;
    }
    return false;
  }
  /** Вигляд між двома кроками фізики (a = 0…1), щоб машини не смикались на 60–120 к/с */
  function place(c, a) {
    if (c.mode === 'cross') { const dh = Math.atan2(Math.sin(c.th - c.ph), Math.cos(c.th - c.ph)); c.x = c.px + (c.tx - c.px) * a; c.z = c.pz + (c.tz - c.pz) * a; c.heading = c.ph + dh * a; const fx = -Math.sin(c.heading) * 2, fz = -Math.cos(c.heading) * 2; if (ground) { c.y = ground(c.x, c.z); c.pitch = Math.atan2(ground(c.x + fx, c.z + fz) - ground(c.x - fx, c.z - fz), 4); } else { c.y = 0; c.pitch = 0; } return; }
    const s = c.ps + wrap(c.s - c.ps) * a, lat = c.pl + (c.lat - c.pl) * a, yaw = c.py + (c.yaw - c.py) * a;
    net.at(s + 2, P); const y1 = P.y; net.at(s - 2, P); c.pitch = Math.atan2(y1 - P.y, 4) * c.dir;
    net.at(s, P); const cs = Math.cos(P.heading), sn = Math.sin(P.heading); c.x = P.x + cs * lat; c.z = P.z - sn * lat; c.y = P.y; c.heading = P.heading + (c.dir < 0 ? Math.PI : 0) - c.dir * yaw;
  }

  /** Швидкості й сліди тягача та причепа. Швидкість – за зміною пози; у кадрі удару беремо попередню, бо фізика вже встигла відштовхнути автопоїзд */
  const keepPart = [0, 1].map(() => ({ x: 0, z: 0, heading: 0, hw: 0, hl: 0, vx: 0, vz: 0, w: 0, ux: 0, uz: 0, uw: 0, m: 0, I: 0, on: false }));
  function truckParts(pl, dt, focusS) {
    parts.length = shown.length = 0; const src = pl?.parts; if (!src) { for (const q of keepPart) q.on = false; return; }
    for (let i = 0; i < 2; i++) {
      const q = keepPart[i], b = src[i]; let vx = q.on && dt > 0 ? (b.x - q.x) / dt : 0, vz = q.on && dt > 0 ? (b.z - q.z) / dt : 0, w = q.on && dt > 0 ? Math.sin(b.heading - q.heading) / dt : 0; if (vx * vx + vz * vz > 2500) vx = vz = w = 0;   // переставили на інше місце
      const last = q.on && q.ux * q.ux + q.uz * q.uz > vx * vx + vz * vz; q.vx = last ? q.ux : vx; q.vz = last ? q.uz : vz; q.w = clamp(last ? q.uw : w, -2, 2); if (dt > 0) { q.ux = vx; q.uz = vz; q.uw = w; }
      q.x = b.x; q.z = b.z; q.heading = b.heading; q.hw = b.hw; q.hl = b.hl; q.on = true; q.m = pl.mass ?? 30000; q.I = q.m * (b.hl * b.hl + b.hw * b.hw) / 3; parts.push(q);
      const f = footprint(net, q, q.s ?? focusS, prints[i]); if (f) { q.s = f.s; if (f.lo < 5.5 && f.hi > -5.5) { net.at(f.s, P); f.v = -(q.ux * Math.sin(P.heading) + q.uz * Math.cos(P.heading)); shown.push(f); } } else q.s = undefined;
    }
  }

  /** Тягач визирає з двору: 2 – стоїть або гальмує й ще встигне стати перед смугою (потік їде повз), 1 – рушає (хто встигає, пропускає), 3 – уже виїжджає і не спиниться: хто став, той стоїть далі, а новим зупинятися вже нема коли, 0 – на дорозі */
  function peeking(dt) {
    const q = keepPart[0]; if (player?.cross) outT = t; else if (player?.on && t - outT < 12 && Math.abs(player.tail ?? 0) > 3) return 3;   // тягач уже на дорозі, а причіп ще йде з двору
    if (!player?.on || !player.cross || !q.on || !prints[0].q) return 0;
    let room = 99; for (const f of shown) room = Math.min(room, Math.max(f.lo, -f.hi) - 3.9); if (!shown.length) room = 1.6;
    net.at(player.s, P); const side = (q.uz * Math.sin(P.heading) - q.ux * Math.cos(P.heading)) * Math.sign(player.lat), v = Math.max(0, side);
    if (Math.abs(player.lat) > 2.5) sweep = side < -0.3 ? 12 : SWEEP;   // заїжджає у двір – причіп іде слідом, зайвого місця не треба
    if (dt > 0) { outA += ((v - outV) / dt - outA) * Math.min(1, dt * 5); outV = v; }
    return room <= 0 || v * v / 3 + v * 0.15 >= room ? (v > 0.3 ? 3 : 0) : v > 0.1 && outA > 0.1 ? 1 : 2;
  }

  /** Автопоїзд стоїть перед лівим поворотом у двір і чекає: turnS – ворота, до яких його вже пропускають */
  function waitTurn(dt) {
    if (turnS !== null) {   // пропускають, доки не поверне; передумав чи поїхав прямо – потік їде далі
      turnT -= dt; const d = player?.on ? ahead2(turnS) : 99; if (turnT <= 0 || d < -8 || d > 45 || player.cross) { turnS = null; turnT = turnT <= 0 ? -20 : 0; } return;
    }
    const g = player?.on && !player.cross && Math.abs(player.v) < 0.6 && Math.abs(player.lat) < 3.4 ? gates.find(z => { const d = wrap(z.s - player.s) * player.dir; return d > 3 && d < 32; }) : null;
    const queue = g && (lights.some(l => { const d = ahead2(l.s); return d > -2 && d < 60 && l.stateFor(player.dir) !== 'green'; }) || cars.some(c => { if (!c.active || Math.abs(c.lat - player.lat) > 2) return false; const d = ahead2(c.s) - c.k.hl - player.front; return d > -1 && d < 14; }));   // стоїть на світлофорі чи за кимось – це не чекання
    if (!g || queue) turnT = turnT < 0 ? Math.min(0, turnT + dt) : Math.max(0, turnT - dt); else if ((turnT += dt) > TURN) { turnS = g.s; turnT = 40; }
  }
  const ahead2 = s => wrap(s - player.s) * player.dir;
  /** Вільне місце для машини з бічного плеча */
  function slot(kind, o) { const c = cars.find(q => q.id >= count && !q.active); if (!c) return null; const k = KINDS[kind]; Object.assign(c, { active: true, kind, k, f: k.v[0] + rnd() * (k.v[1] - k.v[0]), acc: 0, free: '', body: null, dents: null, limp: false, yaw: 0, yr: 0, py: 0, roll: 0, dv: 0, mode: 'cross', over: null, passT: 9, stuck: 0, flash: 0, wait: 0, held: 0, stood: 0, go: false, by: null, plan: null, tail: false, fc: null, queue: 0, rude: false, tap: 0, dwell: 0, stop: -1, halts: 0, jam: 0, lets: 0, brake: false, blink: 0, color: Math.floor(rnd() * 8), len: 2 * k.hl, wide: 2 * k.hw, a: k.a, lat: 999, onRing: false, offD: null, tx: undefined, tz: undefined, th: undefined, px: undefined, pz: undefined, ph: undefined }, o); return c; }
  const nodes = nodesAt.length ? createNodes(net, cars, { wrap, desired, slot, offOf: id => lights.find(l => l.id === id)?.off ?? 0, signalOf: id => lights.find(l => l.id === id)?.signal }, { seed }) : null;

  /** Кого видно на плечах кожної фази світлофора l: { any, late } – див. signals.js. Рахує й трасу, і бічні плечі, і гравця */
  const NEED = [{ any: false, late: false }, { any: false, late: false }], needs = l => {
    for (const n of NEED) n.any = n.late = false;
    const see = (who, d, v, by) => {   // by – стоїть біля лінії й когось пропускає: зелене йому ще потрібне
      if (d < -1 || d > Math.max(40, v * FLOW.reach)) return; const n = NEED[l.phaseOf(who)]; n.any = true; if (by || d < 110 && d > (v < 2 ? 12 : v * FLOW.notice * 0.8)) n.late = true; };
    const N = nodes?.list.find(N => N.j.id === l.id); for (const c of N?.X.cars ?? []) if (c.active && !c.body) see(c.path.from, c.path.stop - c.d, c.v, c.by);   // c.node є не в усіх: машини з бічних плечей знає лише сам вузол
    for (const c of cars) if (c.active && !c.body && c.mode === 'lane') see(c.dir, ahead(c, l.s) - l.half - c.k.hl, c.v);
    const me = N?.me; if (me?.path) see(me.path.from, me.path.stop - me.d, me.v, me.by); else if (player?.on && !player.cross) see(player.dir, wrap(l.s - player.s) * player.dir - l.half - player.front, player.v);
    return q => NEED[q];
  };
  const unjam = createUnjam({ cars, remove: c => { crash.forget(c); c.active = false; } }), ME = {};
  /** Через кого стоїть гравець: для запобіжника. null – у дворі, поза дорогою або їде */
  function waits() {
    if (!player?.on || player.cross ) return null; const g = nodes?.gate, near = self.before(player, 0, null, 15), at = t => { const d = ahead2(t.s) - t.half - player.front; return d > -1 && d < 12; };
    ME.v = player.v; ME.s = player.s; ME.first = near?.who ?? g?.who ?? g?.by ?? null; ME.red = !near && (!!g?.red || lights.some(l => at(l) && l.stateFor(player.dir) !== 'green') || walks.some(w => w.busy && at(w))); ME.eye = parts[0] ?? null; ME.behind = behind; ME.wait = !near && g?.stop != null && g.stop < 15; return ME;
  }
  /** Черга за причепом: хто стоїть у смузі гравця ближче ніж за 9 м, далі – хто за 4 м за попереднім */
  function behind() {
    const out = []; let end = -player.rear, lat = player.tail ?? player.lat, hw = player.hw, reach = UNJAM.room + 1.5;
    while (out.length < 14) { let best = null, gap = reach; for (const c of cars) if (c.active && !c.body && c.dir === player.dir && c.v < 1.5 && !out.includes(c) && Math.abs(c.lat - lat) < c.k.hw + hw + 0.5) { const g = end - ahead2(c.s) - c.k.hl; if (g > -1 && g < gap) { gap = g; best = c; } } if (!best) return out; out.push(best); end = ahead2(best.s) - best.k.hl; lat = best.lat; hw = best.k.hw; reach = 4; }
    return out;
  }

  let acc = 0; const self = {
    /** Череда на дорозі: { on, s, half, stop } – той самий об'єкт завжди (src/fauna), null – немає */
    get herd() { return herd; }, set herd(g) { herd = g; },
    /** Відрізок, де автопоїзд розвертається: такий самий об'єкт або null. Обидва напрямки стають перед ним, якщо встигають спокійно */
    get hold() { return hold; }, set hold(g) { hold = g; },
    /** id кола, яким гравець зараз об'їжджає острівець повністю й виїде туди, звідки приїхав; null – не розвертається */
    get around() { return around; }, set around(id) { around = id ?? null; },
    cars, lights, walks, inWay, get time() { return t; },
    /** Скільки разів гравця підрізали: число зросло – показати пораду */
    get cuts() { return cuts; },
    /** Перехрестя чи коло поруч: { id, stop – скільки метрів від носа тягача до лінії, де чекати (null – їхати), leader – хто попереду на шляху { gap, v }, inside – вже проминув лінію } або null */
    gate: () => nodes?.gate ?? null, nodes,
    /** focusS – де гравець уздовж кільця; pl – стан гравця або null */
    update(dt, focusS, pl) {
      crash.knocks.length = 0; player = pl; truckParts(pl, dt, focusS); peek = peeking(dt); if (!player?.cross) { outV = outA = 0; sweep = SWEEP; } acc = Math.min(0.2, acc + dt);
      while (acc >= H) {
        acc -= H; t += H; if (player?.on && player.v > 8) rudeT -= H; askT = pl?.gateS != null ? (askT > ASK + 28 ? -30 : askT + H) : askT < 0 || askT > ASK ? 0 : Math.max(0, askT - H);   // не скористався – потік їде далі
        waitTurn(H); nearGate = !!player?.on && !player.cross && player.v < 15 && Math.abs(player.lat) < 3.4 && gates.some(z => { const d = ahead2(z.s); return d > -6 && d < 90; }); for (const l of lights) if (!l.arms) { const st = lightAt(t, l.off); if (st === 'red' && l.state !== 'red') l.redAt = t; l.state = st; } else l.signal.step(t, needs(l)); for (const w of walks) stepWalk(w, H, focusS); aside.length = stray.length = 0; for (const c of cars) if (c.active && c.mode === 'abort') stray.push(c); for (const c of cars) if (c.active && Math.abs(c.lat) > 3.6 && c.v < 4 && c.mode !== 'cross') aside.push(c);
        for (const c of cars) if (c.active && c.mode === 'cross') continue; else if (c.active) { c.ps = c.s; c.pl = c.lat; c.py = c.yaw; step(c, H); if (Math.abs(wrap(c.s - focusS)) > keep || c.role === 'tractor' && !c.body && player?.on && (wrap(c.s - player.s) * player.dir < -260 || t - c.born > 60 && wrap(c.s - player.s) * player.dir > view + 40)) { crash.forget(c); c.active = false; } } else if (c.id < count) spawn(c, focusS, t < 0.2);
        nodes?.step(H, t, focusS, player, { snow, loose: crash.loose, hold: hold?.on && hold.arm ? hold : null, around }); unjam.update(H, t, waits());
      }
      for (const c of cars) if (c.active && !c.body) place(c, acc / H);
      if (dt > 0) crash.update(Math.min(dt, 0.1), parts, focusS, parts.length ? (net.at(focusS, P), Math.cos(parts[0].heading - P.heading) < 0 ? -1 : 1) : 1);
    },
    /** Чи пропускають автопоїзд ліворуч у двір: найближчий зустрічний став перед воротами, тож і ті, хто за ним, далі не поїдуть */
    get lets() {
      if (turnS === null || !player?.on) return false; let first = null, near = 1e9; for (const c of cars) if (c.active && c.dir !== player.dir) { const d = ahead(c, turnS); if (d > -c.k.hl - 32 && d < near) { near = d; first = c; } }   // тягач починає повертати за 16 м до воріт: хто щойно проминув їх, має від'їхати
      return !first || (first.v < 0.8 && near > first.k.hl + 5 && Math.abs(first.lat + LANE_C * player.dir) < 1.2) || near > 30 + first.v * 10;
    },
    /** Чи йде хтось ліворуч від автопоїзда або ось-ось порівняється з ним, обганяючи: тоді ліворуч не повертати */
    abreast: pl => cars.some(c => { if (!c.active || c.body || c.dir !== pl.dir || c.lat * c.dir > 0.9) return false; const d = ahead(c, pl.s); return d > -pl.front - c.k.hl - 2 && d - pl.rear - c.k.hl < 3 + Math.max(0, c.v - Math.max(0, pl.v)) * 4; }),
    /** Чи зайняте узбіччя попереду: хтось там стоїть чи саме з'їжджає, або це міст, перехрестя чи зупинка – туди зараз не з'їхати */
    sideBusy: (s, dir, len = 110) => [...(net.bridges ?? []), ...net.controls].some(z => { const d = wrap(z.s - s) * dir; return d + z.half > -10 && d - z.half < len; }) || stops.some(z => { const d = wrap(z.s - s) * dir; return z.side === dir && d > -30 && d < len + 20; }) || cars.some(c => c.active && c.dir === dir && (Math.abs(c.lat) > 3.4 || c.mode === 'halt') && wrap(c.s - s) * dir > -25 && wrap(c.s - s) * dir < len),
    /**
     * Хто на шляху автопоїзда: pl – стан гравця, side – куди він іде від середини своєї смуги (м, праворуч додатне). Рахує справжню ширину обох і те, що тягач повертається до смуги не вмить.
     * Повертає найближчого { who, gap, v (уздовж нашого руху), lo, hi – його борти від осі, праворуч за нашим рухом додатні } або null; skip – кого не зважати
     */
    before(pl, side = 0, skip = null, reach = 150) {
      let best = null; const to = LANE_C + side, at = pl.lat * pl.dir, turns = at < LANE_C - 0.5 && gates.some(z => Math.abs(wrap(z.s - pl.s)) < z.half + 15);   // ліворуч у ворота: зустрічний, що став, саме нас і пропускає
      for (const c of solid()) if (c.active && c !== skip && !(turns && c.dir !== pl.dir && c.v < 0.8 && !c.body)) {
        const wide = c.body ? c.k.hw : c.k.hw * Math.cos(c.yaw) + c.k.hl * Math.abs(Math.sin(c.yaw)), d = wrap(c.s - pl.s) * pl.dir, gap = d - pl.front - c.k.hl; if (d < 0 || gap > reach || best && gap > best.gap) continue;
        const me = to + (at - to) * Math.exp(-Math.max(0, gap) / 9), joins = c.dir === pl.dir && (c.mode === 'join' || c.mode === 'back'), mid = joins ? LANE_C : c.lat * pl.dir; if (Math.abs(mid - me) < wide + pl.hw + 0.25) best = { who: c, gap, v: c.v * c.dir * pl.dir, lo: mid - wide, hi: mid + wide };
      }
      return best;
    },
    /** Скільки вільно за причепом у смугах, які він займає, м (найбільше reach) */
    behind(pl, reach = 40) {
      const lo = Math.min(pl.lat, pl.tail ?? pl.lat) - pl.hw - 0.3, hi = Math.max(pl.lat, pl.tail ?? pl.lat) + pl.hw + 0.3; let g = reach; for (const c of solid()) if (c.active && c.lat + c.k.hw > lo && c.lat - c.k.hw < hi) { const d = -wrap(c.s - pl.s) * pl.dir; if (d > 0) g = Math.min(g, d - pl.rear - c.k.hl); } return g;
    },
    /** Чи вільна смуга lat (м від осі, праворуч за нашим рухом додатне) від заднього борту до len м попереду ще T секунд */
    laneFree(pl, lat, len, T, skip = null) {
      const L0 = lat * pl.dir; return !solid().some(c => { if (!c.active || c === skip || Math.abs(c.lat - L0) > c.k.hw + pl.hw + 0.35) return false; const d = wrap(c.s - pl.s) * pl.dir, v = c.v * c.dir * pl.dir; return d + c.k.hl + Math.max(0, v) * T > -pl.rear - 2 && d - c.k.hl + Math.min(0, v) * T < len && !(d < 0 && v < 0.3); });
    },
    hit(id, dv = 5) { const c = cars[id]; if (!c?.active || c.body) return; c.v = Math.max(0, c.v - dv); crash.release(c); c.dv = dv; },
    /** Машини після удару, місця ударів для вм'ятин (забрати й очистити) і все, від чого люди відскакують */
    loose: crash.loose, knocks: crash.knocks, movers, parts, crash,
    get grip() { return crash.grip; }, set grip(k) { crash.grip = k; },
    /** Лежить сніг: усі їдуть тихіше й далі одне від одного */
    get snow() { return snow; }, set snow(on) { snow = !!on; },
    /** Запобіжник від глухих кутів: { count, log, still } */
    unjam, wrap
  }; return self;
}

/**
 * Штрафи, ₴: ст. 122 КУпАП у редакції від 15.11.2026 (zakon.rada.gov.ua/laws/show/8073-10), 1 неоподатковуваний мінімум = 17 ₴.
 * ч. 1 – 20 мінімумів (зокрема ненадання переваги пішоходам на нерегульованому переході), ч. 2 – 30, ч. 4 – 100, ч. 5 (аварійна обстановка) – 85.
 */
export const FINES = { red: 510, oncoming: 510, speed: 340, speed50: 1700, tail: 510, danger: 1445, walk: 340 };
/** Суддя: чи порушив гравець правила. Викликати часто; now – час гри, с. Кожне порушення – не частіше ніж раз на 20 с */
export function createReferee(net, sim) {
  const last = {}, D = {}, onRed = {}, armD = {}, OVER = 1; let prevS = null, prev = null, wrongT = 0, tailT = 0, overT = 0, wayT = 0;
  const decay = (x, on, dt) => (on ? x + dt : Math.max(0, x - dt * 0.8));
  /** p – гравець на кільці або null, now – час, b – прямокутник тягача { x, z, heading, hl, speed }: лише для світлофорів бічних плечей */
  return function check(p, now, b = null) {
    const out = [], dt = prev === null ? 0 : Math.min(0.5, now - prev); if (dt < 0 || (prev !== null && dt === 0)) return out; prev = now;
    const add = (k, id = k) => { if (now - (last[id] ?? -99) > 20) { last[id] = now; out.push(k); } };
    const ran = (id, was, is, red) => { if (was > 0 && is <= 0) onRed[id] = red; if (was > -OVER && is <= -OVER && onRed[id] && red) add('red', 'red' + id); };
    // бічне плече перехрестя зі світлофором: лінія за arm.stop від центра, стан – саме цього плеча
    if (b && !p?.on) for (const j of net.junctions ?? []) if (j.light) for (const a of j.arms) if (!a.ring) {
      const dx = b.x - j.x, dz = b.z - j.z, id = j.id + ':' + a.id, sn = Math.sin(a.a), cs = Math.cos(a.a), d = -dx * sn - dz * cs, was = armD[id]; armD[id] = undefined; if (d < 0 || d > 60 || Math.abs(dx * cs - dz * sn) > 7 || Math.cos(b.heading - a.a) > -0.5) continue;
      const is = armD[id] = d - b.hl - a.stop, l = sim.lights.find(q => q.id === j.light); if (l && was !== undefined && b.speed > 0.3 && Math.abs(was - is) < b.speed * dt * 2 + 3) ran(id, was, is, l.stateFor(a.id) === 'red' && l.stateFor(a.id, -0.5) === 'red');
    }
    if (!p?.on) { prevS = null; wrongT = tailT = overT = wayT = 0; return out; }
    net.at(p.s, D); const v = Math.abs(p.v), kmh = v * 3.6, near = (c, d) => c.active && Math.abs(sim.wrap(c.s - p.s)) < d;
    // перевищення має тривати 1,5 с: в'їзд у зону «50» з пригальмовуванням – не порушення
    overT = kmh > D.limitKmh + 20 ? overT + dt : 0; wayT = kmh > D.limitKmh + 50 ? wayT + dt : 0;
    if (wayT > 1.5) add('speed50', 'speed'); else if (overT > 1.5 && wayT === 0) add('speed');
    // червоне: ніс перетнув намальовану лінію вже на червоне й поїхав далі, понад OVER м за неї; хто став на лінії чи трохи за нею – не порушив. Півсекунди після перемикання – не порушення; переміщення «на дорогу» не рахуємо
    if (prevS !== null && p.v > 0.3 && Math.abs(sim.wrap(p.s - prevS)) < v * dt * 2 + 5) for (const l of sim.lights) {
      ran(l.id, sim.wrap(l.s - prevS) * p.dir - p.front - l.half, sim.wrap(l.s - p.s) * p.dir - p.front - l.half, l.stateFor(p.dir) === 'red' && (l.arms ? l.stateFor(p.dir, -0.5) === 'red' : sim.time - (l.redAt ?? -9) > 0.5));
    }
    // перехід: проїхав перед пішоходом, який уже йшов дорогою і якого можна було пропустити
    if (prevS !== null && p.v > 0.8 && Math.abs(sim.wrap(p.s - prevS)) < v * dt * 2 + 5) for (const w of sim.walks) { const was = sim.wrap(w.s - prevS) * p.dir - p.front, is = sim.wrap(w.s - p.s) * p.dir - p.front; if (was > w.half && is <= w.half && sim.inWay(w, p.dir)) add('walk', 'walk' + w.id); }
    prevS = p.s;
    // зустрічна: через суцільну не можна, крім об'їзду нерухомої машини
    const solid = D.noPass ?? (D.village || net.controls.some(c => Math.abs(sim.wrap(c.s - p.s)) < c.half + 40)), away = p.lat * p.dir < -0.6;
    const blocked = away && sim.cars.some(c => near(c, 45) && c.v < 0.5 && c.dir === p.dir && c.lat * p.dir > 0 && c.lat * p.dir < 3.6);
    // лівий поворот у двір, з двору чи на перехресті: повільно перетинати зустрічну смугу тут можна
    const turning = v < 8.5 && net.controls.some(c => c.kind !== 'crosswalk' && Math.abs(sim.wrap(c.s - p.s)) < c.half + 8);
    wrongT = decay(wrongT, away && v > 2 && solid && !blocked && !turning, dt); if (wrongT > 1.5) { add('oncoming'); wrongT = 0; }
    // через гравця на зустрічній хтось екстрено гальмує – аварійна обстановка
    if (away && v > 2 && sim.cars.some(c => near(c, 90) && c.dir !== p.dir && c.flash > 0 && c.v > 3 && c.acc < -4 && sim.wrap(c.s - p.s) * p.dir > 0)) add('danger');
    const lead = sim.cars.some(c => { if (!near(c, 80) || c.dir !== p.dir || c.mode !== 'lane' || c.v > v + 0.5 || Math.abs(c.lat - p.lat) > p.hw + c.k.hw - 0.2) return false; const g = sim.wrap(c.s - p.s) * p.dir - p.front - c.k.hl; return g > 0 && g < v * 0.6; });
    tailT = decay(tailT, lead && v > 8, dt); if (tailT > 4) { add('tail'); tailT = 0; }
    return out;
  };
}
export { G };
