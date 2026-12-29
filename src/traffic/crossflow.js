// Рух бічними плечима перехресть і кільцями: машини з'являються в кінці плеча, під'їжджають, поступаються, проїжджають і зникають у кінці іншого.
// Правила – у junction.js, тут лише їзда. Чистий модуль: без THREE і DOM.
import { createJunction } from './junction.js';
import { idm, rng } from './sim.js';
const TAIL = 3.2;   // м: хвіст автопоїзда на дузі зрізає, тож чекати на нього далі від спільної ділянки (виміряно на всіх шести перехрестях: чіпляє до 3 м)
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const TYPES = {   // довжина, ширина, розгін, гальмо, пауза до передньої, частка
  car: { len: 4.4, w: 1.8, a: 1.5, b: 2.2, T: 1.4, share: 0.72 }, van: { len: 5.6, w: 2, a: 1.2, b: 2, T: 1.5, share: 0.18 }, bus: { len: 11, w: 2.5, a: 0.9, b: 1.8, T: 1.7, share: 0.1 },
};
/**
 * j – перехрестя (див. junction.js). rate – машин за хвилину на кожному бічному плечі, most – найбільше своїх машин водночас.
 * make(kind, { path, d, v }) – звідки брати машину (місце в потоці кільця); немає – створює сам.
 * blocks у step – кузови поза правилами { x, z, heading, hl, hw, v }: автопоїзд гравця, побиті машини.
 *   lets – місце, яке лишають тому, хто хоче стати у смугу: діє лише на тих, хто ще позаду, і ніколи на гравця.
 * outer у step – ті, кого веде хтось інший (потік головною й гравець): учасники { path, d, v, len, w, a, top, go }, їх пропускають і за ними стають.
 */
export function createCrossflow(j, { seed = 1, rate = 5, most = 8, lane, make = null } = {}) {
  const J = createJunction(j, { lane }), rnd = rng(seed), cars = [], all = [], P = {}, Q = {}, feed = J.j.arms.filter(a => make ? !a.ring : J.round || !a.main).map(a => ({ a, t: rnd() * 60 / rate })); let next = 1;
  const pick = () => { let r = rnd() * (make && !J.round ? 1 - TYPES.bus.share : 1); for (const k in TYPES) if ((r -= TYPES[k].share) <= 0) return k; return 'car'; };   // автобусові дуга бічного плеча затісна: зрізає кутом
  function add(from, to, kind = pick(), d = null, v = null) { const path = J.path(from, to), k = TYPES[kind]; if (make) { const c = make(kind, { path, d: d ?? k.len, v: v ?? 9, top: 50 / 3.6 * (0.9 + rnd() * 0.15) }); if (c) { c.halts = 0; cars.push(c); J.place(path, c.d - c.len / 2, c); } return c; } const c = { id: next++, kind, k, path, d: d ?? k.len, v: v ?? 9, len: k.len, w: k.w, a: k.a, top: (path.A.limitKmh ?? 50) / 3.6 * (0.9 + rnd() * 0.15), go: false, wait: false, acc: 0, held: 0, x: 0, z: 0, heading: 0, brake: false, blink: 0 }; cars.push(c); J.place(path, c.d - c.len / 2, c); return c; }
  const width = q => q.wide || q.w, none = new Set(); let blocks = [], wrong = none, hold = null;
  /** Туди, куди я їду, назустріч мчить обгінник: ще можу стати до лінії – чекаю */
  const shut = c => wrong.has(c.path.to) && !c.go && c.d < c.path.stop + 0.3 && c.v * c.v / 5 < c.path.stop - c.d + 0.5 ? Math.max(0, c.path.stop - c.d) : null;
  /**
   * Автопоїзд розвертається на бічному плечі: hold = { arm, b – м від центра вузла вздовж плеча, half, stop }. Хто встигає спокійно, стає за half + stop м до цього місця, з обох боків; хто ні – проїжджає.
   * Вирішує один раз. Повертає, скільки метрів до місця, де стати, або null
   */
  function pause(c, snow) {
    const p = c.path, inward = p.from === hold.arm; if (!inward && p.to !== hold.arm) return null; const line = hold.half + hold.stop, g = inward ? (p.A.len ?? 120) - c.d - hold.b - line : hold.b - line - (p.B.len ?? 120) + p.len - c.d;
    if (g <= -hold.stop || g > 150) return null; if (!c.halts) c.halts = c.v < 1 || c.v * c.v / (snow ? 2.6 : 4.4) < g ? 1 : -1; return c.halts > 0 ? g : null;
  }
  /** Хто попереду на моєму шляху: будь-який кузов, що його зачіпає. gap, v – за ким їхати; cross – скільки метрів до того, хто саме перетинає шлях; slow – прискорення, щоб прибути туди після нього; zip, zv – за ким стати на злитті */
  function leader(c, out) {
    out.gap = out.cross = out.zip = out.slow = out.hold = 1e9; out.zv = 0; out.v = 0; out.who = null; const p = c.path, end = Math.min(p.n - 1, Math.ceil(c.d + 12 + c.v * 4));
    for (const q of all) {
      if (q === c) continue; if (q.path.id === p.id || q.path.from === p.from && q.d < Math.min(p.stop, q.path.stop)) { const g = q.d - q.len - c.d; if (q.d > c.d && g < out.gap) { out.gap = g; out.v = q.v; out.who = q; } continue; }
      const m = J.clash(p, q.path); let ord = J.order(c, q), ahead = J.leads(p, c.d, q.path, q.d); if (ahead !== null && ord && (Math.abs(q.d - m.b0 - c.d + m.a0) < 12 || ord > 0 && q.d <= m.b0 + 1)) ahead = ord < 0;   // став перед спільною ділянкою й пропускає мене – не попереду if (c.d > p.stop && ahead === false) continue;
      if (ahead && c.d > p.stop && c.d < m.a0 + 6 && (q.go || q.d > q.path.stop) && q.d > m.b0 - 45) { const g = q.d - m.b0 - q.len - (c.d - m.a0); if (g < out.zip) { out.zip = g; out.zv = q.v; } }   // зливаємося: він ближчий до спільної ділянки, тож їхати вже за ним   // на злитті він позаду: поступається він
      // автопоїзд вирішив влитися після q (або хтось – після автопоїзда), а під'їхав раніше, ніж розраховував: чекає перед спільною ділянкою, доки мине його хвіст; далі веде zip. Гравець знає про це ще за 8 м до лінії, щоб не розганятися
      if ((c.firm || q.firm) && m?.merge && ord < 0 && c.d < m.a0 - 1 && c.d > p.stop - (c.firm ? 8 : 0) && q.v > 0.5 && q.d - q.len < m.b0 + 1) out.hold = Math.min(out.hold, Math.max(0, m.a0 - (q.firm ? 5 : 1) - c.d));   // причіп на дузі йде ширше за шлях тягача: перед ним місця більше
      if (m && !m.merge && (c.go || c.d > p.stop)) {   // перетинаємося, і я вже рушаю: порядок уже вирішено, а як ні – перший той, хто ближчий за часом
        const long = q.len > 12.5, raw = m.a0 - c.d, D = raw - (long ? TAIL : 0), mine = D / Math.max(c.v, 1), its = (m.b0 - q.d) / Math.max(q.v, 1), rest = m.b1 + 1 + q.len - q.d, T = rest / Math.max(q.v, 0.5) + 0.3;
        // гравець рушив раніше, ніж я сподівався, а я ще можу спокійно стати: пропускаю його
        if (q.firm && ord > 0 && q.v > 0.5 && rest > 0 && D > c.v * c.v / (2 * c.k.b) + 1 && m.b0 - q.d < (m.a1 + 1 + c.len - c.d) / Math.max(c.v, 2.5) * (q.v + 1)) { c.plan.set(q.id, -1); ord = -1; }
        if (long && ord < 0 && rest > 0 && D < 0.4 && raw > 0 && q.v > 0.3) { out.slow = Math.min(out.slow, -0.3 - c.v * c.v / (2 * Math.max(0.3, raw))); continue; }
        if (rest <= 0 || T < mine) continue;   // звільнить раніше, ніж я доїду
        if (mine > 0 && (q.go || q.d > q.path.stop) && (ord ? ord < 0 : its < mine || (its === mine && q.id < c.id))) { out.slow = Math.min(out.slow, c.v * T / 2 > D ? -c.v * c.v / (2 * Math.max(0.3, D - 0.4)) : 2 * (D - c.v * T) / (T * T)); continue; }   // прибути, коли він звільнить шлях
      }
      if (!q.firm) for (let u = 0; ; u += 2) { const back = Math.min(u, q.len); body(c, J.place(q.path, q.d - back, Q), q, ahead, end, out); if (back >= q.len) break; }   // автопоїзд гравця – серед blocks, за справжньою позою
    }
    for (const q of blocks) if (!(c.firm && (q.mine || q.lets)) && !(q.lets && c.must > now) && !(q.lets && (q.x - c.nx) * Math.sin(q.heading) + (q.z - c.nz) * Math.cos(q.heading) > -q.hl)) for (let u = q.hl; ; u -= 2) { const f = Math.max(u, -q.hl); Q.x = q.x - Math.sin(q.heading) * f; Q.z = q.z - Math.cos(q.heading) * f; Q.heading = q.heading; body(c, Q, q, false, end, out); if (f <= -q.hl) break; }
    return out;
  }
  /** Чи не торкнеться автопоїзд me за найближчі 3 с хвоста того, хто повільно звільняє йому поворот (заїжджає на плече, з якого me вивертає). Осі шляхів розходяться, а справжній причіп на повороті йде до 1,1 м ближче; сусідні смуги – за 3,75 м. Повертає, скільки метрів до того місця, або 1e9 */
  function clip(me) {
    const p = me.path, v = Math.max(me.v, 1.5); let gap = 1e9; if (p.straight || me.d > p.out) return gap;
    for (const q of cars) if (q.go && q.v > 0.3 && q.v < 4 && q.path !== p && Math.hypot(q.x - me.nx, q.z - me.nz) < 22) {
      const R2 = Math.min(3.6, 1.27 + width(q) / 2 + 1.2) ** 2; for (let t = 0.25; t <= 3 && v * t < gap; t += 0.25) for (let b = q.len / 2; b <= q.len + 0.1; b += q.len / 4) { const Z = J.place(q.path, q.d + q.v * t - b, Q); for (let a = 0; a <= 6; a += 1.5) { const d = me.d + v * t - a, i = clamp(Math.round(d), 0, p.n - 1); if (d > me.d - 3 && (p.xs[i] - Z.x) ** 2 + (p.zs[i] - Z.z) ** 2 < R2) { gap = Math.min(gap, v * t); break; } } }
    }
    return gap;
  }
  /** Чи зачіпає точка кузова b (учасник чи перешкода q) шлях c попереду */
  function body(c, b, q, ahead, end, out) {
    const p = c.path, R2 = ((width(c) + (width(q) ?? 2 * q.hw)) / 2 + 0.25) ** 2; if (Math.hypot(b.x - c.nx, b.z - c.nz) >= 60) return;
    for (let i = Math.max(0, Math.ceil(c.d - 0.5)); i <= end; i++) { const g = i - c.d; if (g >= out.gap && g >= out.cross) return; if ((p.xs[i] - b.x) ** 2 + (p.zs[i] - b.z) ** 2 >= R2) continue; const m = J.place(p, i, P), al = Math.cos(b.heading - m.heading); if (al < -0.5 && c.d > p.stop && q.path) return;   // зустрічний на своєму шляху – розминемося; хто стоїть у моїй смузі (обганяв і не встиг) – перешкода
      if (al < 0.7 && !ahead) { if (g < out.cross) { out.cross = g; out.xwho = q; out.cv = q.v; out.near = q.rolls ? 3 : 1.2; out.room = q.rolls ? 2 : 0.7; } } else if (g < out.gap) { out.gap = g; out.v = ahead ? q.v : Math.max(0, q.v * al); out.who = q; } return; }
  }
  /** Стоїть борт у борт з автопоїздом, що саме рушає чи повертає: задній кут причепа ще йде вбік */
  const beside = c => c.v < 0.5 && blocks.some(q => { if (!q.rolls) return false; const X = c.x - q.x, Z = c.z - q.z, sn = Math.sin(q.heading), cs = Math.cos(q.heading), C = Math.abs(Math.cos(c.heading - q.heading)), N = Math.abs(Math.sin(c.heading - q.heading)), l = c.len / 2, w = width(c) / 2; return Math.abs(X * sn + Z * cs) < q.hl + l * C + w * N + 0.6 && Math.abs(X * cs - Z * sn) < q.hw + w * C + l * N + 0.4; });
  const A = {};
  let now = 0;
  function drive(c, dt, t, snow) {
    now = t;
    const p = c.path, K = snow ? { a: Math.min(c.k.a, 0.8), b: 1.2, T: c.k.T + 1 } : c.k, cap = J.caps(p, snow ? 0.8 : 1.6, c.len, snow ? 0.7 : 1.4); let v0 = Math.min(c.top * (snow && !c.onRing ? 0.75 : 1), cap[clamp(Math.ceil(c.d), 0, p.n - 1)]);
    c.side = snow ? 0.8 : 1.6; c.a = K.a; if (!c.go && !J.j.light && (J.round || !p.A.main)) v0 = Math.min(v0, Math.sqrt(30 + 2 * (snow ? 0.7 : 1.3) * Math.max(0, p.stop - c.d)));   // до лінії, де поступаються, під'їжджають повільно
    v0 = Math.max(v0, c.v / (1 + (snow ? 1 : 2) / K.a) ** 0.25); J.place(p, c.d, P); c.nx = P.x; c.nz = P.z; leader(c, A); const most = snow ? 3 : 7.5; let acc = Math.min(idm(c.v, v0, 1e9, 0, K, most), idm(c.v, 99, A.gap, c.v - A.v, K, most));
    if (A.zip < 1e8) acc = Math.min(acc, Math.max(snow ? -1.5 : -3, idm(c.v, 99, Math.max(0.5, A.zip), c.v - A.zv, K, most)));
    if (A.slow < 1e8) acc = Math.min(acc, Math.max(-most, A.slow));
    if (A.hold < 1e8) acc = Math.min(acc, Math.max(-most, idm(c.v, 99, Math.max(0.4, A.hold + 1.2), c.v, K, most)));
    if (A.cross < 1e8) { const need = c.v * c.v / (2 * Math.max(0.3, A.cross - A.room)); acc = Math.min(acc, A.cross < A.near ? -Math.min(most, Math.max(1, need)) : need > 0.9 ? -Math.min(most, need) : c.v < 0.5 ? 0 : 0.3); }
    if (c.must > t) c.go = true; c.red = !c.go && c.d < p.stop + 0.3 && (J.light(p.from, t) ?? 'green') !== 'green'; c.why = A.gap < 14 ? A.who : A.cross < 6 ? A.xwho : null;
    const s = c.must > t ? null : shut(c) ?? J.gate(c, all, t); c.wait = s !== null && s < 3 && c.v < 0.5; if (s !== null && s < 90) acc = Math.min(acc, idm(c.v, 99, Math.max(0.4, s + 1.2), c.v, K, most));
    const h = hold && pause(c, snow); if (h !== null) acc = Math.min(acc, Math.max(idm(c.v, 99, Math.max(0.4, h + 1.2), c.v, K, most), -0.2 - 0.6 * c.v * c.v / Math.max(0.4, h + 0.3)));
    if (acc > 0 && beside(c)) acc = -1;
    // запобіжник (unjam.js): двоє зійшлися ніс у ніс – перший здає назад, якщо позаду вільно
    if (c.retreat > t && c.d > c.len + 1) { const back = c.d - c.len; J.place(p, Math.max(0, back - 1.5), P); if (!all.concat(blocks).some(q => { if (q === c) return false; const hl = q.hl ?? q.len / 2, o = q.path ? J.place(q.path, q.d - hl, Q) : q, x = P.x - o.x, z = P.z - o.z, sn = Math.sin(o.heading), cs = Math.cos(o.heading); return Math.abs(x * sn + z * cs) < hl + 1 && Math.abs(x * cs - z * sn) < (width(q) ?? 2 * q.hw) / 2 + width(c) / 2; })) { c.d -= 0.9 * dt; c.v = c.acc = 0; c.brake = false; c.go = c.d > p.stop; return; } }
    c.held = c.go ? 0 : c.wait ? c.held + dt : c.held; c.stood = c.go ? 0 : (c.stood ?? 0) + (c.v < 0.5 ? dt : 0); c.acc = acc; c.v = Math.max(0, c.v + acc * dt); c.d += c.v * dt; c.brake = acc < -0.6 || c.v < 0.3; const dir = p.straight ? 0 : p.left ? -1 : 1; c.blink = c.d > p.out ? 0 : J.round ? (c.d > p.out - 16 ? 1 : 0) : c.d > p.stop - 45 ? dir : 0;
  }
  return {
    J, cars, add,
    /** Чи їхати чужому учасникові: див. gate у junction.js; разом із «зачекай, доки автопоїзд мине дугу» */
    gate: (me, t) => { const a = shut(me) ?? J.gate(me, all, t), b = J.aside(me, all, t); return a === null ? b : b === null ? a : Math.min(a, b); },
    /** Хто попереду чужого учасника на його шляху: { gap, v } */
    ahead(me) { J.place(me.path, me.d, P); me.nx = P.x; me.nz = P.z; leader(me, A); if (A.cross < A.gap && A.cv < 1) { A.gap = A.cross; A.v = 0; } if (me.d > me.path.stop) { const g = clip(me); if (g < A.gap) { A.gap = Math.max(0.5, g - 0.5); A.v = 0; } } return A; },   // хто став упоперек шляху, той теж попереду
    /** Перехрестя щойно оживає: на бічних плечах уже хтось їде */
    fill(r) { for (const f of feed) { f.t = r() * 60 / rate; if (r() < 0.7) { const to = J.j.arms.filter(a => a !== f.a), p = J.path(f.a.id, to[Math.floor(r() * to.length)].id); add(f.a.id, p.to, undefined, 14 + r() * Math.max(0, p.stop - 50)); } } },
    step(dt, t, outer = [], { snow = false, spawn = true, blocks: hard = [], wrong: bad = none, hold: place = null } = {}) {
      blocks = hard; wrong = bad; hold = place; if (!hold) for (const c of cars) c.halts = 0;
      if (spawn) for (const f of feed) if ((f.t -= dt) <= 0) { f.t = (0.5 + rnd()) * 60 / rate; if (cars.length >= most || hold?.arm === f.a.id && (f.a.len ?? 120) < hold.b + hold.half + hold.stop + 60 || cars.some(c => c.path.from === f.a.id && c.d - c.len < 22)) { f.t = 2; continue; } const to = J.j.arms.filter(a => a !== f.a); add(f.a.id, to[Math.floor(rnd() * to.length)].id); }
      all.length = 0; for (const c of cars) all.push(c); for (const q of outer) all.push(q); for (const c of cars) drive(c, dt, t, snow);
      for (let i = cars.length; i-- > 0;) { const c = cars[i]; if (c.d - c.len / 2 > c.path.len - 1) { cars.splice(i, 1); if (make) c.active = false; } else J.place(c.path, clamp(c.d - c.len / 2, 0, c.path.len), c); }
    },
  };
}
