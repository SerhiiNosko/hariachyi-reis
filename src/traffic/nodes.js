// Перехрестя й кільця в потоці: біля вузла машину кільця веде crossflow.js, далі – знову sim.js. Це та сама машина, тож у кадрі нічого не стрибає.
// Машини з бічних плечей займають додаткові місця в тому самому списку cars (mode 'cross'). Чистий модуль: без THREE і DOM.
import { createCrossflow } from './crossflow.js';
import { rng } from './sim.js';
const FAR = 460, TAKE = 70, GIVE = 15, OFF = 999;   // м: звідки вузол оживає; за скільки до стоп-лінії бере машину й через скільки після виїзду віддає; lat того, хто не на кільці
/**
 * net – world.network (junctions), cars – список потоку, api: { count – скільки машин веде sim.js, wrap, desired(c), ground(x, z), slot(kind, o) – вільне додаткове місце або null, offOf(id) – зсув фази світлофора }.
 * rate – машин за хвилину на бічному плечі, most – найбільше бічних біля одного вузла, leave – частка тих, хто звертає з кільця
 */
export function createNodes(net, cars, api, { seed = 1, rate = 5, most = 7, leave = 0.14 } = {}) {
  const L = net.length, { wrap } = api, rnd = rng(seed + 501), R = {}, list = (net.junctions ?? []).map((j, i) => {
    const X = createCrossflow({ ...j, off: api.offOf(j.id) }, { seed: seed * 7 + i, rate, most, make: (kind, k) => api.slot(kind, k) }), arm = r => j.arms.find(a => a.ring === r).id, stop = Math.max(...j.arms.filter(a => a.ring).map(a => a.stop));
    return { j, X, J: X.J, in: arm('in'), out: arm('out'), stop, on: false, maps: new Map(), me: { id: 'player', firm: true, held: 0, go: false, soft: 2.2, side: 1.1, a: 0.5, top: 14, w: 2.54, acc: 0, k: { a: 0.5, b: 1.5, T: 1.8 } } };
  });
  /** Де на кільці кожен метр шляху: s відносно вузла й lat. Поза кільцем lat = OFF */
  function mapOf(N, p) {
    let m = N.maps.get(p.id); if (m) return m; const n = p.n, s = new Float32Array(n), lat = new Float32Array(n).fill(OFF), ring = a => a === N.in || a === N.out, r = N.J.round ? 22 : 0;
    for (let i = 0; i < n; i++) { const near = Math.hypot(p.xs[i] - N.j.x, p.zs[i] - N.j.z); if (!(ring(p.from) && i <= p.stop + 6 || ring(p.to) && i >= p.out - 6 || ring(p.from) && ring(p.to) || near < r)) continue; const q = net.project(p.xs[i], p.zs[i], R); if (!q || Math.abs(q.lat) > (r || 6)) continue; s[i] = wrap(q.s - N.j.s); lat[i] = q.lat; }
    N.maps.set(p.id, m = { s, lat }); return m;
  }
  /** Місце на шляху для точки (x, z): найближчий метр від a до b */
  function dOf(p, x, z, a = 0, b = p.n - 1) { let best = 1e9, at = a; for (let i = Math.max(0, a); i <= Math.min(p.n - 1, b); i++) { const q = (p.xs[i] - x) ** 2 + (p.zs[i] - z) ** 2; if (q < best) { best = q; at = i; } } return { d: at, off: Math.sqrt(best) }; }
  /** Те саме за s на кільці: шлях in → out або навпаки, s росте чи спадає вздовж нього */
  function dAt(N, p, rel, dir) { const m = mapOf(N, p); let a = 0, b = p.n - 1; while (b - a > 1) { const c = (a + b) >> 1; if (m.lat[c] !== OFF && (m.s[c] - rel) * dir > 0) b = c; else a = c; } const w = m.s[b] - m.s[a]; return a + (Math.abs(w) > 1e-3 ? Math.min(1, Math.max(0, (rel - m.s[a]) / w)) : 0); }
  const along = (N, dir) => N.J.path(dir > 0 ? N.in : N.out, dir > 0 ? N.out : N.in);
  /** Записати машині s, lat і dir за її місцем на шляху */
  function locate(N, c) {
    const p = c.path, m = mapOf(N, p), i = Math.min(p.n - 1, Math.max(0, Math.round(c.d - c.k.hl))), t = Math.min(p.n - 1, Math.max(0, c.d - c.k.hl)), a = Math.min(p.n - 2, Math.floor(t)), f = t - a;
    if (m.lat[i] === OFF) { c.s = (N.j.s + L / 2) % L; c.lat = OFF; c.onRing = false; } else { const both = m.lat[a] !== OFF && m.lat[a + 1] !== OFF, s = both ? m.s[a] + (m.s[a + 1] - m.s[a]) * f : m.s[i]; c.s = (((N.j.s + s) % L) + L) % L; c.lat = both ? m.lat[a] + (m.lat[a + 1] - m.lat[a]) * f : m.lat[i]; c.onRing = true; }
    c.dir = i > p.out - 4 ? (p.to === N.in ? -1 : 1) : p.from === N.out ? -1 : 1;
  }
  function take(N, c, p, d) { Object.assign(c, { mode: 'cross', node: N, path: p, d, len: 2 * c.k.hl, wide: 2 * c.k.hw, a: c.k.a, top: 14, go: false, wait: 0, held: 0, by: null, plan: null, tail: false, fc: null, over: null, stuck: 0, queue: 0 }); pose(c.ps, c.pl, c.dir, c.py); c.px = R.wx; c.pz = R.wz; c.ph = R.wh; pose(c.s, c.lat, c.dir, c.yaw); c.x = c.tx = R.wx; c.z = c.tz = R.wz; c.heading = c.th = R.wh; N.X.cars.push(c); locate(N, c); }
  /** Точка кільця (s, lat) у світі, як її малює sim.js */
  function pose(s, lat, dir, yaw = 0) { net.at(s, R); R.wx = R.x + Math.cos(R.heading) * lat; R.wz = R.z - Math.sin(R.heading) * lat; R.wh = R.heading + (dir < 0 ? Math.PI : 0) - dir * yaw; }
  function give(N, c) { locate(N, c); if (!c.onRing) { c.active = false; c.mode = 'lane'; return; } Object.assign(c, { mode: 'lane', node: null, path: null, plan: null, by: null, fc: null, wait: 0, held: 0, go: false, ps: (((c.s - c.dir * c.v / 30) % L) + L) % L, pl: c.lat, yaw: 0, py: 0, over: null, passT: 6, stuck: 0, queue: 0, stop: -1, blink: 0 }); if (c.f < 0.7 || !c.f) c.f = 0.9; }
  const others = [], blocks = [], fresh = [];
  /** Автопоїзд гравця: учасник, коли їде шляхом кільця; кузови – завжди перешкода */
  function truck(N, pl, dt, t) {
    const me = N.me, b = pl?.parts?.[0]; me.gate = null; if (!b || !pl.on || pl.cross || Math.hypot(b.x - N.j.x, b.z - N.j.z) > 220) { me.path = null; me.go = false; me.held = 0; return; }
    const p = along(N, pl.dir), q = dOf(p, b.x - Math.sin(b.heading) * b.hl, b.z - Math.cos(b.heading) * b.hl); if (q.off > 7) { me.path = null; me.go = false; return; }
    if (me.path !== p || q.d < p.stop - 40) me.go = false; Object.assign(me, { path: p, d: q.d, v: Math.max(0, pl.v), len: pl.front + pl.rear }); others.push(me);
  }
  return {
    list, OFF,
    /** Найближчий вузол попереду машини c, м до його центра, або null */
    ahead(s, dir, reach) { let best = null; for (const N of list) { const d = wrap(N.j.s - s) * dir; if (d > -N.stop && d < reach && (!best || d < best.d)) best = { N, d }; } return best; },
    /** Скільки гравцеві до лінії, де чекати: { stop, leader } або null – вузла поруч немає */
    get gate() { return gate; },
    step(dt, t, focusS, pl, { snow = false, loose = [] } = {}) {
      gate = null;
      for (const N of list) {
        const { X, j } = N, near = Math.abs(wrap(j.s - focusS)) < FAR; for (let i = X.cars.length; i-- > 0;) { const c = X.cars[i]; if (!c.active || c.body || c.mode !== 'cross') { X.cars.splice(i, 1); c.node = null; } }
        if (!near) { if (N.on) { for (const c of X.cars) if (c.onRing && Math.abs(c.lat - 1.875 * c.dir) < 0.6) give(N, c); else { c.active = false; c.mode = 'lane'; c.node = c.path = null; } X.cars.length = 0; N.on = false; } continue; }
        others.length = blocks.length = fresh.length = 0; const first = !N.on; N.on = true;
        for (const c of cars) if (c.active && c.mode !== 'cross' && !c.body) {
          const rel = wrap(c.s - j.s); if (Math.abs(rel) > 330 || Math.abs(c.lat) > 6 && !N.J.round) continue; const p = along(N, c.dir), d = dAt(N, p, rel + c.dir * c.k.hl, c.dir), home = 1.875 * c.dir;
          if (d > p.stop - TAKE && d < p.out + 2 && c.mode === 'lane' && Math.abs(c.lat - home) < 0.5) {
            const turns = d < p.stop - 40 && !c.role && c.kind !== 'police' && c.k.hl < (N.J.round ? 6.2 : 4) && rnd() < leave, side = turns ? j.arms.filter(a => !a.ring) : null; fresh.push([c, side ? N.J.path(p.from, side[Math.floor(rnd() * side.length)].id) : p, d]);
          }
          if (Math.abs(c.lat - home) > 1.1) { pose(c.s, c.lat, c.dir, c.yaw); if (Math.abs(rel) < 180) blocks.push({ x: R.wx, z: R.wz, heading: R.wh, hl: c.k.hl, hw: c.k.hw, v: c.v }); continue; }   // обганяє чи стоїть збоку: перешкода там, де він справді є
          const q = c.proxy ??= { id: c.id }; Object.assign(q, { path: p, d, v: c.v, len: 2 * c.k.hl, wide: 2 * c.k.hw, w: 2 * c.k.hw, a: c.k.a, top: Math.max(4, api.desired(c)), side: snow ? 0.8 : 1.6, go: d > p.stop, held: 0, wait: false, tail: false, plan: null }); others.push(q);
        }
        truck(N, pl, dt, t); for (const q of pl?.parts ?? []) if (Math.hypot(q.x - j.x, q.z - j.z) < 190) blocks.push({ x: q.x, z: q.z, heading: q.heading, hl: q.hl, hw: q.hw, v: Math.max(0, pl.on || pl.v ? pl.v ?? 0 : 0), mine: true }); for (const c of loose) if (Math.hypot(c.x - j.x, c.z - j.z) < 190) blocks.push({ x: c.x, z: c.z, heading: c.heading, hl: (c.body ?? c.k).hl, hw: (c.body ?? c.k).hw, v: 0 });
        if (first) X.fill(rnd);
        for (const c of X.cars) { c.px = c.tx ?? c.x; c.pz = c.tz ?? c.z; c.ph = c.th ?? c.heading; if (c.onRing !== false && c.lat !== OFF) c.top = api.desired(c); }
        X.step(dt, t, others, { snow, blocks });
        if (N.me.path) { const me = N.me, p = me.path; if (me.d > p.stop - 200 && me.d - me.len < p.out + 5) { const s = X.gate(me, t), A = X.ahead(me); me.held = !me.go && s !== null && s < 4 && me.v < 0.5 ? me.held + dt : me.go ? 0 : me.held; me.wait = s !== null && s < 4 && me.v < 0.5; gate = { id: j.id, stop: s, leader: A.gap < 1e8 ? { gap: A.gap, v: A.v } : null, inside: me.d > p.stop, round: N.J.round }; } }
        for (let i = X.cars.length; i-- > 0;) { const c = X.cars[i], p = c.path; if (c.len > 10 && (p.along || N.J.round) && p.arc1) { const part = (a, b) => Math.min(1, Math.max(0, (c.d - a + 12) / 12)) * Math.min(1, Math.max(0, (b + c.len + 12 - c.d) / 12)), w = 0.4 * (N.J.round ? Math.max(part(p.arc0, p.stop + 2), part(p.out - 4, p.arc1)) : part(p.arc0, p.arc1)); c.x += Math.cos(c.heading) * w; c.z -= Math.sin(c.heading) * w; }   // довга машина на дузі тримається далі від осьової
          c.tx = c.x; c.tz = c.z; c.th = c.heading; c.px ??= c.x; c.pz ??= c.z; c.ph ??= c.heading; locate(N, c); if (c.d > p.out + GIVE + c.len * 0.5 && (p.to === N.in || p.to === N.out)) { X.cars.splice(i, 1); give(N, c); } }
        for (const [c, p, d] of fresh) take(N, c, p, d);
      }
    },
  };
  var gate;
}
