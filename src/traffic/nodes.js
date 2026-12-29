// Перехрестя й кільця в потоці: біля вузла машину кільця веде crossflow.js, далі – знову sim.js. Це та сама машина, тож у кадрі нічого не стрибає.
// Машини з бічних плечей займають додаткові місця в тому самому списку cars (mode 'cross'). Чистий модуль: без THREE і DOM.
import { createCrossflow } from './crossflow.js';
import { rng } from './sim.js';
const FAR = 460, TAKE = 70, GIVE = 15, OFF = 999;   // м: звідки вузол оживає; за скільки до стоп-лінії бере машину й через скільки після виїзду віддає; lat того, хто не на кільці
/** Біля бордюру не стоять: BEFORE м до стоп-лінії вузла, AFTER м за ним, а перед колом – від ROUND м до його центра: там новачок саме гальмує й шукає смугу. dir – напрямок руху, hl – пів довжини машини */
export const BEFORE = 60, AFTER = 30, ROUND = 160;
export const byNode = (net, s, dir, hl = 0) => (net.junctions ?? []).some(j => { const L = net.length; let d = (((j.s - s) * dir % L) + L) % L; if (d > L / 2) d -= L; const line = r => j.arms.find(a => a.ring === r).stop, a = line(dir > 0 ? 'in' : 'out'), b = line(dir > 0 ? 'out' : 'in'); return d > 0 ? d - hl < (j.kind === 'round' ? ROUND : a + BEFORE) : -d - hl < b + AFTER; });
/**
 * net – world.network (junctions), cars – список потоку, api: { count – скільки машин веде sim.js, wrap, desired(c), ground(x, z), slot(kind, o) – вільне додаткове місце або null, offOf(id) – зсув фази світлофора, signalOf(id) – сам світлофор (signals.js) }.
 * rate – машин за хвилину на бічному плечі, most – найбільше бічних біля одного вузла, leave – частка тих, хто звертає з кільця
 */
export function createNodes(net, cars, api, { seed = 1, rate = 5, most = 7, leave = 0.14 } = {}) {
  const L = net.length, { wrap } = api, rnd = rng(seed + 501), R = {}, list = (net.junctions ?? []).map((j, i) => {
    const X = createCrossflow({ ...j, off: api.offOf(j.id), signal: api.signalOf?.(j.id) }, { seed: seed * 7 + i, rate, most, make: (kind, k) => api.slot(kind, k) }), arm = r => j.arms.find(a => a.ring === r).id, stop = Math.max(...j.arms.filter(a => a.ring).map(a => a.stop));
    return { j, X, J: X.J, in: arm('in'), out: arm('out'), stop, on: false, maps: new Map(), me: { id: 'player', firm: true, from: null, idle: 0, held: 0, go: false, soft: 2.2, side: 1.1, a: 0.5, top: 14, w: 2.54, acc: 0, k: { a: 0.5, b: 1.5, T: 1.8 } } };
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
  function take(N, c, p, d) { Object.assign(c, { mode: 'cross', node: N, path: p, d, len: 2 * c.k.hl, wide: 2 * c.k.hw, a: c.k.a, top: 14, go: false, wait: 0, held: 0, stood: 0, by: null, plan: null, tail: false, fc: null, over: null, stuck: 0, queue: c.role ? c.queue : 0, halts: 0 }); pose(c.ps, c.pl, c.dir, c.py); c.px = R.wx; c.pz = R.wz; c.ph = R.wh; pose(c.s, c.lat, c.dir, c.yaw); c.x = c.tx = R.wx; c.z = c.tz = R.wz; c.heading = c.th = R.wh; N.X.cars.push(c); locate(N, c);
    // їхав не точно посередині смуги або під кутом: ця різниця сходить нанівець за JOIN м, а не за один кадр
    const q = N.J.place(p, d - c.len / 2, TO), x = c.x - q.x, z = c.z - q.z; c.offD = d; c.offX = x * Math.cos(q.heading) - z * Math.sin(q.heading); c.offH = Math.atan2(Math.sin(c.heading - q.heading), Math.cos(c.heading - q.heading)); }
  const JOIN = 25, TO = {}, soften = c => { if (c.offD === undefined || c.offD === null) return; const u = (c.d - c.offD) / JOIN; if (u >= 1) { c.offD = null; return; } const w = 1 - u * u * (3 - 2 * u); c.x += Math.cos(c.heading) * c.offX * w; c.z -= Math.sin(c.heading) * c.offX * w; c.heading += c.offH * w; };
  /** Точка кільця (s, lat) у світі, як її малює sim.js */
  function pose(s, lat, dir, yaw = 0) { net.at(s, R); R.wx = R.x + Math.cos(R.heading) * lat; R.wz = R.z - Math.sin(R.heading) * lat; R.wh = R.heading + (dir < 0 ? Math.PI : 0) - dir * yaw; }
  function give(N, c) { locate(N, c); if (!c.onRing) { c.active = false; c.mode = 'lane'; return; } Object.assign(c, { mode: 'lane', node: null, path: null, plan: null, by: null, fc: null, wait: 0, held: 0, go: false, ps: (((c.s - c.dir * c.v / 30) % L) + L) % L, pl: c.lat, yaw: 0, yr: 0, py: 0, over: null, passT: 6, stuck: 0, queue: c.role ? c.queue : 0, stop: -1, blink: 0 }); if (c.f < 0.7 || !c.f) c.f = 0.9; }
  const others = [], blocks = [], fresh = [], wrong = new Set();   // wrong – плечі, смугою яких з вузла назустріч їде обгінник
  /** Наскільки тягач не там, де їхав би шляхом p: метри вбік і кут (6 м за радіан) */
  const swing = a => Math.atan2(Math.sin(a), Math.cos(a));
  function fit(p, b, o = {}, d0 = 0, d1 = p.n - 1) { const q = dOf(p, b.x - Math.sin(b.heading) * b.hl, b.z - Math.cos(b.heading) * b.hl, Math.floor(d0), Math.ceil(d1)), i = Math.min(p.n - 2, q.d); o.p = p; o.d = q.d; o.off = q.off; o.yaw = Math.abs(swing(b.heading - Math.atan2(p.xs[i] - p.xs[i + 1], p.zs[i] - p.zs[i + 1]))); o.miss = q.off + 6 * o.yaw; return o; }
  /** Плече навпроти a (на трасі – інший її бік): туди їдуть, коли намір невідомий */
  const across = (N, a) => (a === N.in ? N.out : a === N.out ? N.in : N.j.arms.reduce((m, q) => { const A = N.J.arms.get(a).a, w = Math.abs(swing(q.a - A - Math.PI)); return q.id !== a && w < m[0] ? [w, q.id] : m; }, [9, null])[1]);
  /**
   * Автопоїзд гравця: учасник від під'їзду (трасою чи бічним плечем) і доти, доки не виїде з вузла; кузови – завжди перешкода.
   * Куди він їде: pl.to – id плеча, на яке веде маршрут, або pl.via – { from: плече, з якого він виїжджає, to }; немає – прямо. Їде явно не туди чи без маршруту – вірити тому, куди вже повернуто тягач.
   */
  function truck(N, pl, dt, around) {
    const me = N.me, round = around === N.j.id, b = pl?.parts?.[0], tb = pl?.parts?.[1], none = () => { me.path = null; me.go = false; me.held = me.idle = 0; me.from = null; }; me.gate = null;
    if (!b || Math.hypot(b.x - N.j.x, b.z - N.j.z) > 220) return none(); const ring = pl.on && !pl.cross; if (ring) me.full = pl.front + pl.rear;
    if (me.loop && !round && me.path && me.d > me.path.out) me.from = null; me.loop = round;   // розвернувся колом: далі він їде вже від вузла
    if (!me.from) { if (ring) me.from = pl.dir > 0 ? N.in : N.out; else { const f = N.j.arms.filter(a => !a.ring).map(a => fit(N.J.path(a.id, across(N, a.id)), b)).filter(f => f.off < 4 && f.yaw < 0.9 && f.d < f.p.stop + 3).sort((u, v) => u.miss - v.miss)[0]; if (!f) return none(); me.from = f.p.from; } }
    const from = me.from, want = pl.via?.from === from ? pl.via.to : pl.to, to = want !== from && N.j.arms.some(a => a.id === want) ? want : null, sure = fit(N.J.path(from, to ?? across(N, from)), b); let best = sure;
    for (const a of N.j.arms) if (a.id !== from && a.id !== sure.p.to) { const f = fit(N.J.path(from, a.id), b); if (f.miss < best.miss && f.miss < sure.miss - (to ? 4 : 2.5) && (!to || sure.miss > 8)) best = f; }
    if (round) { const p = N.J.path(from, from), was = me.path === p; best = fit(p, b, {}, was ? me.d - 4 : 0, was ? me.d + 12 : p.stop + 6); }   // повне коло: початок і кінець шляху поруч, тож місце шукаємо лише біля попереднього
    if (best.off > 7 || best.yaw > 1.9) return none(); const p = best.p, v = Math.max(0, ring ? pl.v : b.speed ?? 0);
    me.idle = v < 0.3 && best.d < p.stop + 1.5 ? me.idle + dt : 0; if (me.path !== p && best.d < p.stop || best.d < p.stop - 40 || me.idle > 4) me.go = false;   // стоїть біля лінії й не рушає – решта їде
    Object.assign(me, { path: p, d: best.d, v, len: Math.max(me.full ?? 0, tb ? b.hl + Math.hypot(tb.x - b.x, tb.z - b.z) + tb.hl : 0) }); others.push(me);
  }
  return {
    list, OFF,
    /** Найближчий вузол попереду машини c, м до його центра, або null */
    ahead(s, dir, reach) { let best = null; for (const N of list) { const d = wrap(N.j.s - s) * dir; if (d > -N.stop && d < reach && (!best || d < best.d)) best = { N, d }; } return best; },
    /** Скільки гравцеві до лінії, де чекати: { stop, leader } або null – вузла поруч немає */
    get gate() { return gate; },
    step(dt, t, focusS, pl, { snow = false, loose = [], hold = null, around = null } = {}) {
      gate = null;
      for (const N of list) {
        const { X, j } = N, near = Math.abs(wrap(j.s - focusS)) < FAR; for (let i = X.cars.length; i-- > 0;) { const c = X.cars[i]; if (!c.active || c.body || c.mode !== 'cross') { X.cars.splice(i, 1); c.node = null; } }
        if (!near) { if (N.on) { for (const c of X.cars) if (c.onRing && Math.abs(c.lat - 1.875 * c.dir) < 0.6) give(N, c); else { c.active = false; c.mode = 'lane'; c.node = c.path = null; } X.cars.length = 0; N.on = false; } continue; }
        others.length = blocks.length = fresh.length = 0; wrong.clear(); const first = !N.on; N.on = true;
        for (const c of cars) if (c.active && c.mode !== 'cross' && !c.body) {
          const rel = wrap(c.s - j.s); if (Math.abs(rel) > 330 || Math.abs(c.lat) > 6 && !N.J.round) continue; const p = along(N, c.dir), d = dAt(N, p, rel + c.dir * c.k.hl, c.dir), home = 1.875 * c.dir;
          if (d > p.stop - TAKE && d < p.out + 2 && c.mode === 'lane' && Math.abs(c.lat - home) < 0.5) {
            const turns = d < p.stop - 40 && !c.role && c.kind !== 'police' && c.k.hl < (N.J.round ? 6.2 : 4) && rnd() < leave, side = turns ? j.arms.filter(a => !a.ring) : null; fresh.push([c, side ? N.J.path(p.from, side[Math.floor(rnd() * side.length)].id) : p, d]);
          }
          if (c.lat * c.dir < 0 && rel * c.dir < 0 && Math.abs(rel) - N.stop < 40 + c.v * 8) wrong.add(rel > 0 ? N.out : N.in);
          if (Math.abs(c.lat - home) > 1.1) { pose(c.s, c.lat, c.dir, c.yaw); if (Math.abs(rel) < 180) blocks.push({ x: R.wx, z: R.wz, heading: R.wh, hl: c.k.hl, hw: c.k.hw, v: c.v, car: c });
            // не встиг обігнати чергу й стоїть на зустрічній: за 5 с перший, хто за ним у своїй смузі, лишає йому місце
            c.hung = c.mode === 'abort' && c.v < 0.5 || c.mode === 'back' && c.hung > 5 ? (c.hung ?? 0) + dt : 0; if (c.hung > 5 && Math.abs(rel) < 180) { pose(c.s, home, c.dir, 0); blocks.push({ x: R.wx, z: R.wz, heading: R.wh, hl: c.k.hl + 4, hw: c.k.hw, v: 0, lets: true, car: c }); } continue; }   // обганяє чи стоїть збоку: перешкода там, де він справді є
          const q = c.proxy ??= { id: c.id }; Object.assign(q, { path: p, d, v: c.v, len: 2 * c.k.hl, wide: 2 * c.k.hw, w: 2 * c.k.hw, a: c.k.a, top: Math.max(4, api.desired(c)), side: snow ? 0.8 : 1.6, go: d > p.stop, held: 0, wait: false, tail: false, plan: null }); others.push(q);
        }
        truck(N, pl, dt, around); for (const q of pl?.parts ?? []) if (Math.hypot(q.x - j.x, q.z - j.z) < 190) blocks.push({ x: q.x, z: q.z, heading: q.heading, hl: q.hl, hw: q.hw, v: Math.max(0, pl.on || pl.v ? pl.v ?? 0 : 0), mine: true, id: 'player', rolls: Math.abs(pl.parts[0].speed ?? pl.v ?? 0) > 0.3 }); for (const c of loose) if (Math.hypot(c.x - j.x, c.z - j.z) < 190) blocks.push({ x: c.x, z: c.z, heading: c.heading, hl: (c.body ?? c.k).hl, hw: (c.body ?? c.k).hw, v: 0, car: c });
        if (first) X.fill(rnd);
        for (const c of X.cars) { c.px = c.tx ?? c.x; c.pz = c.tz ?? c.z; c.ph = c.th ?? c.heading; if (c.onRing !== false && c.lat !== OFF) c.top = api.desired(c); }
        X.step(dt, t, others, { snow, blocks, wrong, hold });
        if (N.me.path) { const me = N.me, p = me.path; if (me.d > p.stop - 200 && me.d - me.len < p.out + 5) { const s = X.gate(me, t), A = X.ahead(me); me.held = !me.go && s !== null && s < 4 && me.v < 0.5 ? me.held + dt : me.go ? 0 : me.held; me.open = s === null ? (me.open ?? 0) + dt : 0; me.own = me.go || N.J.light(p.from, t) !== 'green' ? 0 : (me.own ?? 0) + (s !== null && s < 4 && me.v < 0.5 ? dt : 0); me.stood = me.d > p.stop + 1 || me.v > 2.5 || me.open > 12 ? 0 : (me.stood ?? 0) + (s !== null && s < 4 && me.v < 0.5 ? dt : 0);   // мить, коли можна було їхати, чекання не обнуляє, і перший метр теж: доки не минув лінію, його й далі пропускають
          if (me.idle > 4) me.go = false; me.wait = (s !== null || me.idle > 4) && (s ?? 0) < 4 && me.v < 0.5 || me.d < p.stop + 1 && me.stood > (snow ? 30 : 20); gate = { who: A.gap < 15 ? A.who : A.cross < 8 ? A.xwho : null, by: me.wait ? me.by : null, red: !me.go && me.d < p.stop + 0.3 && (N.J.light(p.from, t) ?? 'green') !== 'green', id: j.id, stop: A.hold < 1e8 ? Math.min(s ?? 1e9, A.hold) : s, leader: A.zip < A.gap ? { gap: Math.max(0.3, A.zip), v: A.zv } : A.gap < 1e8 ? { gap: A.gap, v: A.v } : null, inside: me.d > p.stop, round: N.J.round, from: p.from, to: p.to }; } }
        for (let i = X.cars.length; i-- > 0;) { const c = X.cars[i], p = c.path; if (c.len > 10 && (p.along || N.J.round) && p.arc1) { const part = (a, b) => Math.min(1, Math.max(0, (c.d - a + 12) / 12)) * Math.min(1, Math.max(0, (b + c.len + 12 - c.d) / 12)), w = 0.4 * (N.J.round ? Math.max(part(p.arc0, p.stop + 2), part(p.out - 4, p.arc1)) : part(p.arc0, p.arc1)); c.x += Math.cos(c.heading) * w; c.z -= Math.sin(c.heading) * w; }   // довга машина на дузі тримається далі від осьової
          soften(c); c.tx = c.x; c.tz = c.z; c.th = c.heading; c.px ??= c.x; c.pz ??= c.z; c.ph ??= c.heading; if (c.role && c.met) c.queue += dt; locate(N, c); if (c.d > p.out + GIVE + c.len * 0.5 && (p.to === N.in || p.to === N.out)) { X.cars.splice(i, 1); give(N, c); } }
        for (const [c, p, d] of fresh) take(N, c, p, d);
      }
    },
  };
  var gate;
}
