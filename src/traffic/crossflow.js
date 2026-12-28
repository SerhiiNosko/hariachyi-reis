// Рух бічними плечима перехресть і кільцями: машини з'являються в кінці плеча, під'їжджають, поступаються, проїжджають і зникають у кінці іншого.
// Правила – у junction.js, тут лише їзда. Чистий модуль: без THREE і DOM.
import { createJunction } from './junction.js';
import { idm, rng } from './sim.js';
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const TYPES = {   // довжина, ширина, розгін, гальмо, пауза до передньої, частка
  car: { len: 4.4, w: 1.8, a: 1.5, b: 2.2, T: 1.4, share: 0.72 }, van: { len: 5.6, w: 2, a: 1.2, b: 2, T: 1.5, share: 0.18 }, bus: { len: 11, w: 2.5, a: 0.9, b: 1.8, T: 1.7, share: 0.1 },
};
/**
 * j – перехрестя (див. junction.js). rate – машин за хвилину на кожному бічному плечі, most – найбільше своїх машин водночас.
 * outer у step – ті, кого веде хтось інший (потік головною й гравець): учасники { path, d, v, len, w, a, top, go }, їх пропускають і за ними стають.
 */
export function createCrossflow(j, { seed = 1, rate = 5, most = 8, lane } = {}) {
  const J = createJunction(j, { lane }), rnd = rng(seed), cars = [], all = [], P = {}, Q = {}, feed = J.j.arms.filter(a => J.round || !a.main).map(a => ({ a, t: rnd() * 60 / rate })); let next = 1;
  const pick = () => { let r = rnd(); for (const k in TYPES) if ((r -= TYPES[k].share) <= 0) return k; return 'car'; };
  function add(from, to, kind = pick(), d = null, v = null) { const path = J.path(from, to), k = TYPES[kind], c = { id: next++, kind, k, path, d: d ?? k.len, v: v ?? 9, len: k.len, w: k.w, a: k.a, top: (path.A.limitKmh ?? 50) / 3.6 * (0.9 + rnd() * 0.15), go: false, wait: false, acc: 0, held: 0, x: 0, z: 0, heading: 0, brake: false, blink: 0 }; cars.push(c); J.place(path, c.d - c.len / 2, c); return c; }
  /** Хто попереду на моєму шляху: будь-який кузов, що його зачіпає. gap, v – за ким їхати; cross – скільки метрів до того, хто саме перетинає шлях; slow – прискорення, щоб прибути туди після нього; zip, zv – за ким стати на злитті */
  function leader(c, out) {
    out.gap = out.cross = out.zip = out.slow = 1e9; out.zv = 0; out.v = 0; out.who = null; const p = c.path, end = Math.min(p.n - 1, Math.ceil(c.d + 12 + c.v * 4));
    for (const q of all) {
      if (q === c) continue; if (q.path.id === p.id || q.path.from === p.from && q.d < Math.min(p.stop, q.path.stop)) { const g = q.d - q.len - c.d; if (q.d > c.d && g < out.gap) { out.gap = g; out.v = q.v; out.who = q; } continue; }
      const m = J.clash(p, q.path), ord = J.order(c, q); let ahead = J.leads(p, c.d, q.path, q.d); if (ahead !== null && ord && Math.abs(q.d - m.b0 - c.d + m.a0) < 12) ahead = ord < 0; if (c.d > p.stop && ahead === false) continue;
      if (ahead && c.d > p.stop && c.d < m.a0 + 6 && (q.go || q.d > q.path.stop) && q.d > m.b0 - 45) { const g = q.d - m.b0 - q.len - (c.d - m.a0); if (g < out.zip) { out.zip = g; out.zv = q.v; } }   // зливаємося: він ближчий до спільної ділянки, тож їхати вже за ним   // на злитті він позаду: поступається він
      if (m && !m.merge && (c.go || c.d > p.stop)) {   // перетинаємося, і я вже рушаю: порядок уже вирішено, а як ні – перший той, хто ближчий за часом
        const D = m.a0 - c.d, mine = D / Math.max(c.v, 1), its = (m.b0 - q.d) / Math.max(q.v, 1), rest = m.b1 + 1 + q.len - q.d, T = rest / Math.max(q.v, 0.5) + 0.3; if (rest <= 0 || T < mine) continue;   // звільнить раніше, ніж я доїду
        if (mine > 0 && (q.go || q.d > q.path.stop) && (ord ? ord < 0 : its < mine || (its === mine && q.id < c.id))) { out.slow = Math.min(out.slow, c.v * T / 2 > D ? -c.v * c.v / (2 * Math.max(0.3, D - 0.4)) : 2 * (D - c.v * T) / (T * T)); continue; }   // прибути, коли він звільнить шлях
      }
      for (let u = 0; ; u += 2) { const back = Math.min(u, q.len), b = J.place(q.path, q.d - back, Q), R2 = ((c.w + q.w) / 2 + 0.25) ** 2; if (Math.hypot(b.x - c.nx, b.z - c.nz) < 60) for (let i = Math.max(0, Math.ceil(c.d - 0.5)); i <= end; i++) { const g = i - c.d; if (g >= out.gap && g >= out.cross) break; if ((p.xs[i] - b.x) ** 2 + (p.zs[i] - b.z) ** 2 < R2) { const m = J.place(p, i, P), al = Math.cos(b.heading - m.heading); if (al < -0.5 && c.d > p.stop) break; if (al < 0.7 && !ahead) out.cross = Math.min(out.cross, g); else if (g < out.gap) { out.gap = g; out.v = ahead ? q.v : Math.max(0, q.v * al); out.who = q; } break; } } if (back >= q.len) break; }
    }
    return out;
  }
  const A = {};
  function drive(c, dt, t, snow) {
    const p = c.path, K = snow ? { a: Math.min(c.k.a, 0.8), b: 1.2, T: c.k.T + 1 } : c.k, cap = J.caps(p, snow ? 0.8 : 1.6, c.len, snow ? 0.7 : 1.4); let v0 = Math.min(c.top * (snow ? 0.75 : 1), cap[clamp(Math.ceil(c.d), 0, p.n - 1)]);
    c.side = snow ? 0.8 : 1.6; c.a = K.a; if (!c.go && !J.j.light && (J.round || !p.A.main)) v0 = Math.min(v0, Math.sqrt(30 + 2 * (snow ? 0.7 : 1.3) * Math.max(0, p.stop - c.d)));   // до лінії, де поступаються, під'їжджають повільно
    v0 = Math.max(v0, c.v / (1 + (snow ? 1 : 2) / K.a) ** 0.25); J.place(p, c.d, P); c.nx = P.x; c.nz = P.z; leader(c, A); const most = snow ? 3 : 7.5; let acc = Math.min(idm(c.v, v0, 1e9, 0, K, most), idm(c.v, 99, A.gap, c.v - A.v, K, most));
    if (A.zip < 1e8) acc = Math.min(acc, Math.max(snow ? -1.5 : -3, idm(c.v, 99, Math.max(0.5, A.zip), c.v - A.zv, K, most)));
    if (A.slow < 1e8) acc = Math.min(acc, Math.max(-most, A.slow));
    if (A.cross < 1e8) { const need = c.v * c.v / (2 * Math.max(0.3, A.cross - 0.7)); acc = Math.min(acc, need > 0.9 ? -Math.min(most, need) : c.v < 0.5 ? 0 : 0.3); }
    const s = J.gate(c, all, t); c.wait = s !== null && s < 3 && c.v < 0.5; if (s !== null && s < 90) acc = Math.min(acc, idm(c.v, 99, Math.max(0.4, s + 1.2), c.v, K, most));
    c.held = c.go ? 0 : c.wait ? c.held + dt : c.held; c.acc = acc; c.v = Math.max(0, c.v + acc * dt); c.d += c.v * dt; c.brake = acc < -0.6 || c.v < 0.3; const dir = p.straight ? 0 : p.left ? -1 : 1; c.blink = c.d > p.out ? 0 : J.round ? (c.d > p.out - 16 ? 1 : 0) : c.d > p.stop - 45 ? dir : 0;
  }
  return {
    J, cars, add,
    /** Чи їхати чужому учасникові: див. gate у junction.js; разом із «зачекай, доки автопоїзд мине дугу» */
    gate: (me, t) => { const a = J.gate(me, all, t), b = J.aside(me, all); return a === null ? b : b === null ? a : Math.min(a, b); },
    step(dt, t, outer = [], { snow = false, spawn = true } = {}) {
      if (spawn) for (const f of feed) if ((f.t -= dt) <= 0) { f.t = (0.5 + rnd()) * 60 / rate; if (cars.length >= most || cars.some(c => c.path.from === f.a.id && c.d - c.len < 22)) { f.t = 2; continue; } const to = J.j.arms.filter(a => a !== f.a); add(f.a.id, to[Math.floor(rnd() * to.length)].id); }
      all.length = 0; for (const c of cars) all.push(c); for (const q of outer) all.push(q); for (const c of cars) drive(c, dt, t, snow);
      for (let i = cars.length; i-- > 0;) { const c = cars[i]; if (c.d - c.len / 2 > c.path.len - 1) cars.splice(i, 1); else J.place(c.path, clamp(c.d - c.len / 2, 0, c.path.len), c); }
    },
  };
}
