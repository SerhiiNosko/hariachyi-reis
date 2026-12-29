// Удари: зачеплена машина сходить зі своєї смуги й рухається як тверде тіло в площині – відлітає за масою, ковзає, зупиняється. Чистий модуль: без THREE і DOM.
// Машина тут – об'єкт із sim.cars або припаркована: { x, z, heading, k }. На час удару k – габарит уздовж дороги (його бачать інші водії), а справжній – у body.
import { graze, obbHit } from '../truck/collide.js';
import { createManoeuvre } from './manoeuvre.js';
import { dent } from './dents.js';
export const MASS = { car: 1450, van: 2600, bus: 14000, truck: 22000, tractor: 9000, combine: 11000, old: 1050, police: 1600 };   // кг, із людьми й вантажем
export const SKIN = 0.06, TOUCH = 1.2, HARD = 3;      // м – запас дотику; м/с – слабший дотик машину зі смуги не збиває: вона відступає й їде далі (пошкоджень від нього теж немає); м/с – після сильнішого удару машина далі не їде, а стає на узбіччя
const G = 9.81, FRICTION = 0.35, TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
/** Пружність: дотик відбиває, сильний удар мне метал */
export const bounce = v => clamp(0.22 - 0.018 * v, 0.05, 0.2);
export const turnTo = a => { a = ((a % TAU) + TAU) % TAU; return a > Math.PI ? a - TAU : a; };
/** Точка (x, z) у координатах дороги: s уздовж осі, lat праворуч. s0 – звідки шукати */
export function toRoad(net, x, z, s0, out, P = Q0) {
  let s = s0; for (let i = 0; i < 6; i++) { net.at(s, P); const dx = x - P.x, dz = z - P.z, d = -Math.sin(P.heading) * dx - Math.cos(P.heading) * dz; out.lat = dx * Math.cos(P.heading) - dz * Math.sin(P.heading); if (Math.abs(d) < 0.01) break; s += d; }
  out.s = ((s % net.length) + net.length) % net.length; out.h = P.heading; out.y = P.y; return out;
}
const Q0 = {}, R0 = {}, H = {}, F = {}, G0 = {}, P0 = {}, P1 = {};
const wrap = (net, d) => { const L = net.length; d = ((d % L) + L) % L; return d > L / 2 ? d - L : d; };

/** Слід прямокутника на дорозі: чотири кути { s, lat } відносно його s. null – далеко від дороги */
export function footprint(net, b, s0, out) {
  toRoad(net, b.x, b.z, s0, R0); if (Math.abs(R0.lat) > 24) return null; out.s = R0.s; out.lat = R0.lat; const c = Math.cos(b.heading), n = Math.sin(b.heading), q = out.q ??= [0, 1, 2, 3].map(() => ({ s: 0, lat: 0 })); out.lo = 1e9; out.hi = -1e9;
  for (let i = 0; i < 4; i++) { const u = (i === 1 || i === 2 ? 1 : -1) * b.hw, v = (i > 1 ? 1 : -1) * b.hl; toRoad(net, b.x + c * u - n * v, b.z - n * u - c * v, out.s, R0); q[i].s = wrap(net, R0.s - out.s); q[i].lat = R0.lat; out.lo = Math.min(out.lo, R0.lat); out.hi = Math.max(out.hi, R0.lat); }
  return out;
}
/** Який відрізок дороги слід займає в коридорі від a до b: span.lo, span.hi відносно його s; false – коридор вільний */
export const span = { lo: 0, hi: 0 };
export function within(f, a, b) {
  if (f.hi <= a || f.lo >= b) return false; let lo = 1e9, hi = -1e9; const add = s => { if (s < lo) lo = s; if (s > hi) hi = s; };
  for (let i = 0; i < 4; i++) { const p = f.q[i], r = f.q[(i + 1) & 3]; if (p.lat >= a && p.lat <= b) add(p.s); for (const e of [a, b]) if ((p.lat - e) * (r.lat - e) < 0) add(p.s + (r.s - p.s) * (e - p.lat) / (r.lat - p.lat)); }
  span.lo = lo; span.hi = hi; return hi >= lo;
}

/** Центр спільної ділянки двох прямокутників – там діє сила удару. b збільшено на m */
const poly = [], next = [];
export function middle(a, b, m, out) {
  const c = Math.cos(a.heading), s = Math.sin(a.heading), cb = Math.cos(b.heading), sb = Math.sin(b.heading), hw = b.hw + m, hl = b.hl + m; poly.length = 0;
  for (let i = 0; i < 4; i++) { const u = (i === 1 || i === 2 ? 1 : -1) * a.hw, v = (i > 1 ? 1 : -1) * a.hl, x = a.x + c * u - s * v - b.x, z = a.z - s * u - c * v - b.z; poly.push([x * cb - z * sb, -x * sb - z * cb]); }
  for (let e = 0; e < 4; e++) { const ax = e >> 1, sg = e & 1 ? -1 : 1, lim = ax ? hl : hw; next.length = 0; for (let i = 0; i < poly.length; i++) { const p = poly[i], r = poly[(i + 1) % poly.length], dp = lim - sg * p[ax], dr = lim - sg * r[ax]; if (dp >= 0) next.push(p); if (dp * dr < 0) { const t = dp / (dp - dr); next.push([p[0] + (r[0] - p[0]) * t, p[1] + (r[1] - p[1]) * t]); } } poly.length = 0; for (const p of next) poly.push(p); if (!poly.length) return false; }
  // піврозмах ділянки дотику впоперек нормалі – для ширини вм'ятини
  if (out.nx !== undefined) { let lo = 1e9, hi = -1e9; const tu = -out.nz * cb - out.nx * sb, tv = out.nz * sb - out.nx * cb; for (const p of poly) { const t = p[0] * tu + p[1] * tv; if (t < lo) lo = t; if (t > hi) hi = t; } out.half = (hi - lo) / 2; }
  let u = 0, v = 0; for (const p of poly) { u += p[0]; v += p[1]; } u /= poly.length; v /= poly.length; out.px = b.x + cb * u - sb * v; out.pz = b.z - sb * u - cb * v; return true;
}

/** Нормаль дотику для тих, хто ще не торкнувся: вісь, уздовж якої між ними зараз проміжок. Напрям – від b до a; h.nx, h.nz не змінює, якщо вже перетинаються */
export function facing(a, b, h) {
  let best = 0; const dx = a.x - b.x, dz = a.z - b.z; for (const o of [a, b]) for (let i = 0; i < 2; i++) {
    const c = Math.cos(o.heading), s = Math.sin(o.heading), nx = i ? -s : c, nz = i ? -c : -s, half = q => q.hw * Math.abs(Math.cos(q.heading) * nx - Math.sin(q.heading) * nz) + q.hl * Math.abs(Math.sin(q.heading) * nx + Math.cos(q.heading) * nz), d = dx * nx + dz * nz, gap = Math.abs(d) - half(a) - half(b);
    if (gap > best) { best = gap; const g = d < 0 ? -1 : 1; h.nx = nx * g; h.nz = nz * g; }
  }
  return best;
}

/** Тіло машини для ударів: справжні габарити, маса, момент інерції */
export function bodyOf(c, o) { const k = c.body ?? c.k; o.x = c.x; o.z = c.z; o.heading = c.heading; o.hw = k.hw; o.hl = k.hl; return o; }
/** Швидкість зближення в точці дотику, м/с (> 0 – зближуються). a, b: { x, z, vx, vz, w }; h – obbHit(a, b) з точкою middle */
export function closing(a, b, h) {
  const ax = h.px - a.x, az = h.pz - a.z, bx = h.px - b.x, bz = h.pz - b.z;
  return -((a.vx + a.w * az - b.vx - b.w * bz) * h.nx + (a.vz - a.w * ax - b.vz + b.w * bx) * h.nz);
}
/** Імпульс удару a об b. m, I – маса й момент (Infinity – нерухоме або надто важке). Повертає зміну швидкості a, м/с */
export function strike(a, b, h) {
  const v = closing(a, b, h); if (v <= 0) return 0; const ax = h.px - a.x, az = h.pz - a.z, bx = h.px - b.x, bz = h.pz - b.z, tx = -h.nz, tz = h.nx;
  const arm = (x, z, nx, nz) => z * nx - x * nz, na = arm(ax, az, h.nx, h.nz), nb = arm(bx, bz, h.nx, h.nz), ta = arm(ax, az, tx, tz), tb = arm(bx, bz, tx, tz), im = 1 / a.m + 1 / b.m;
  const j = (1 + bounce(v)) * v / (im + na * na / a.I + nb * nb / b.I), vt = (a.vx + a.w * az - b.vx - b.w * bz) * tx + (a.vz - a.w * ax - b.vz + b.w * bx) * tz, jt = clamp(-vt / (im + ta * ta / a.I + tb * tb / b.I), -FRICTION * j, FRICTION * j);
  const push = (o, x, z, k) => { if (o.m === Infinity) return 0; const px = (h.nx * j + tx * jt) * k, pz = (h.nz * j + tz * jt) * k; o.vx += px / o.m; o.vz += pz / o.m; o.w = clamp(o.w + arm(x, z, px, pz) / o.I, -9, 9); return Math.hypot(px, pz) / o.m; };
  h.slip = Math.abs(vt); push(b, bx, bz, -1); return push(a, ax, az, 1);
}
/** Ковзання машини із заблокованими колесами: уздовж кузова гумою, боком ще сильніше. grip – частка сухого зчеплення */
export function slide(c, dt, grip) {
  const v = Math.hypot(c.vx, c.vz), k = c.body, r = 0.55 * k.hl, spin = Math.abs(c.w) * r, all = Math.hypot(v, spin); if (all < 0.12) { c.vx = c.vz = c.w = 0; return false; }
  const side = v > 1e-3 ? Math.abs(c.vx * Math.cos(c.heading) - c.vz * Math.sin(c.heading)) / v : 1, a = G * grip * (0.62 + 0.16 * side), dv = a * dt * v / all, dw = a * r / ((k.hl * k.hl + k.hw * k.hw) / 3) * dt * spin / all, q = v > dv ? 1 - dv / v : 0;
  c.vx *= q; c.vz *= q; c.w = Math.abs(c.w) > dw ? c.w - Math.sign(c.w) * dw : 0; c.x += c.vx * dt; c.z += c.vz * dt; c.heading += c.w * dt; return true;
}

/**
 * Куди людині відскочити від того, що мчить на неї: movers(fn) викликає fn({ x, z, heading, vx, vz }, hw, hl). Повертає { x, z, in } або null;
 * in – уже на місці кузова: (x, z) – зсув, який виносить за межу; інакше (x, z) – напрям убік від шляху
 */
const away = { x: 0, z: 0, in: false };
export function flee(px, pz, movers, r = 0.45) {
  let best = null, near = 1e9; movers((o, hw, hl) => {
    const dx = px - o.x, dz = pz - o.z, v = Math.hypot(o.vx, o.vz), reach = hl + r + v * 1.5; if (best?.in || dx * dx + dz * dz > (reach + 2) ** 2) return; const c = Math.cos(o.heading), s = Math.sin(o.heading), u = dx * c - dz * s, f = -dx * s - dz * c, du = hw + r - Math.abs(u), df = hl + r - Math.abs(f);
    if (du > 0 && df > 0) { best = away; away.in = true; const k = du < df ? [Math.sign(u || 1) * du, 0] : [0, Math.sign(f || 1) * df]; away.x = c * k[0] - s * k[1]; away.z = -s * k[0] - c * k[1]; return; }
    if (v < 1.2) return; const ex = o.vx / v, ez = o.vz / v, a = dx * ex + dz * ez, b = dx * -ez + dz * ex, wide = Math.abs(ex * c - ez * s) * hl + Math.abs(ex * s + ez * c) * hw + 1.1; if (a > 0 && a < reach && Math.abs(b) < wide && a < near) { near = a; best = away; away.in = false; const g = b < 0 ? -1 : 1; away.x = -ez * g; away.z = ex * g; }
  });
  return best;
}

/**
 * net – world.network; ground(x, z) – висота; solids(x, z, r, out) → n – нерухомі перешкоди світу { x, z, heading, hw, hl }.
 * cars – машини потоку, rest – припарковані. Усе, що зійшло зі смуги, – у списку loose
 */
export function createCrash(net, { cars, rest = [], ground = null, solids = null }) {
  const loose = [], knocks = [], near = [], A = {}, B = {}, S = { vx: 0, vz: 0, w: 0, m: Infinity, I: Infinity }, home = new Map(); let grip = 1;
  const wall = o => { S.x = o.x; S.z = o.z; S.heading = o.heading; S.hw = o.hw; S.hl = o.hl; S.vx = S.vz = S.w = 0; return S; };
  /** Смуга, на яку машина дивиться: розвернуло – їде далі туди, куди дивиться ніс */
  const lay = c => { toRoad(net, c.x, c.z, c.s, R0); c.s = R0.s; c.lat = R0.lat; const e = turnTo(c.heading - R0.h), n = Math.abs(Math.sin(e)), d = Math.abs(Math.cos(e)); c.k.hl = d * c.body.hl + n * c.body.hw; c.k.hw = n * c.body.hl + d * c.body.hw; c.v = -(c.vx * Math.sin(R0.h) + c.vz * Math.cos(R0.h)) * c.dir; return e; };
  function release(c) {
    if (c.body) return; if (c.id >= 1000) c.active = true; if (c.id >= 1000 && !home.has(c)) home.set(c, { x: c.x, y: c.y, z: c.z, heading: c.heading, pitch: c.pitch, s: c.s, lat: c.lat, dir: c.dir });
    const m = MASS[c.kind] ?? MASS.car; c.body = c.k; c.k = { ...c.k }; c.m = m; c.I = m * (c.body.hl ** 2 + c.body.hw ** 2) / 3; const v = c.v ?? 0; c.vx = -Math.sin(c.heading) * v; c.vz = -Math.cos(c.heading) * v; c.w = 0;
    c.free = 'slide'; c.mode = 'wreck'; c.over = null; c.rude = false; c.tap = 0; c.stunned = 0; c.stuck = 0; c.dv = 0; c.idle = 0; c.lost = 0; c.steps = 0; c.shove = false; c.path = c.search = null; c.wide = 0; c.shy = 0; c.blink = 2; c.brake = true; c.flash = 0; c.acc = 0; c.roll = 0; loose.push(c);
  }
  /** Сильний удар зі зміною швидкості dv у точці h: запам'ятати місце для вм'ятини – у координатах кузова: u праворуч, f уперед. vn, nx, nz, part, mass – для відгуку фури (truck.struck) */
  function note(c, h, dv, by, vn = 0, part = 0) {
    if (dv < 0.25) return; c.dv = Math.max(c.dv, dv); c.idle = 0; c.free = 'slide'; const s = Math.sin(c.heading), q = Math.cos(c.heading), x = h.px - c.x, z = h.pz - c.z;
    knocks.push({ id: c.id, car: c, by, dv, x: h.px, z: h.pz, u: x * q - z * s, f: -x * s - z * q, nu: h.nx * q - h.nz * s, nf: -h.nx * s - h.nz * q, half: h.half, slip: h.slip, vn, part, nx: h.nx, nz: h.nz, mass: c.m }); dent(c, knocks[knocks.length - 1]);
  }
  const meets = (c, b, m) => { bodyOf(c, A); A.hw += m; A.hl += m; if (!obbHit(A, b, H)) return false; A.hw -= m; A.hl -= m; if (!middle(A, b, m, H)) { H.px = (c.x + b.x) / 2; H.pz = (c.z + b.z) / 2; } H.depth -= m; return true; };
  const around = (c, x, z, r) => { const d = r + (c.body ?? c.k).hl + 1; return (c.x - x) ** 2 + (c.z - z) ** 2 < d * d; };

  /** Легкий дотик: машина лишається у русі – відступає вбік або вперед, а гальмує лише тоді, коли сама впирається */
  function give(c, part) {
    net.at(c.s, Q0); const sn = Math.sin(Q0.heading), cs = Math.cos(Q0.heading), side = H.nx * cs - H.nz * sn, on = -(H.nx * sn + H.nz * cs), d = Math.min(0.12, H.depth), along = -(part.vx * sn + part.vz * cs) * c.dir;
    c.lat += side * d; c.pl += side * d; c.s += on * d; c.ps += on * d; if (on * c.dir > 0.5) c.v = Math.max(c.v, Math.min(along, c.v + 0.3)); else if (on * c.dir < -0.5) c.v = Math.min(c.v, Math.max(0, along));
  }
  /** Стоїть майже рівно, а попереду вільно: досить просто рушити, шлях шукати не треба */
  function straight(c, parts) {
    if (c.dv > HARD) return false; net.at(c.s, Q0); const e = turnTo(c.heading - Q0.heading - (c.dir < 0 ? Math.PI : 0)); if (Math.abs(e) > 0.2 || c.lat * c.dir < 1.2 || c.lat * c.dir > 6) return false;
    const now = inside(c, c.x, c.z, c.heading, parts, 0.05), to = Math.sign(LANE * c.dir - c.lat) * Math.min(1, Math.abs(c.lat - LANE * c.dir) / 4), fx = -Math.sin(c.heading), fz = -Math.cos(c.heading); for (const d of [2, 5, 9]) { const o = to * d * 0.22; if (inside(c, c.x + fx * d + Math.cos(Q0.heading) * o, c.z + fz * d - Math.sin(Q0.heading) * o, c.heading, parts, 0.05) > (d < 3 ? now + 0.01 : 0)) return false; }
    return true;
  }

  /** Слід легкого дотику: подряпина й звук у фури, машина ціла */
  function scrape(c, o, part, no, v) {
    const slip = Math.hypot(part.vx - o.vx, part.vz - o.vz); if (v < 0.5 && slip < 2) return;
    knocks.push({ id: c.id, car: c, by: 'player', dv: 0, x: H.px, z: H.pz, half: 0.3, slip, vn: Math.max(0.8, v), part: no, nx: H.nx, nz: H.nz, mass: MASS[c.kind] ?? MASS.car, light: true });
  }
  /** Частина автопоїзда проти всіх машин. part: { x, z, heading, hw, hl, vx, vz, w, m, I } */
  function ram(part, dt, no) {
    const pv = Math.hypot(part.vx, part.vz), hit = c => {
      if (!around(c, part.x, part.z, part.hl)) return; const o = c.body ? c : A; if (!c.body) { const sp = c.v ?? 0; A.vx = -Math.sin(c.heading) * sp; A.vz = -Math.cos(c.heading) * sp; A.w = 0; }
      // машина могла від'їхати на крок уперед: дивимося й туди, де вони будуть за півтора кроку. Просто збільшити прямокутник не можна – зачепило б і те, повз що проїжджають
      if (!meets(c, part, SKIN)) { const k = dt * 1.5; S.x = part.x + (part.vx - o.vx) * k; S.z = part.z + (part.vz - o.vz) * k; S.heading = part.heading; S.hw = part.hw; S.hl = part.hl; if (!meets(c, S, 0)) return; facing(A, part, H); middle(A, S, 0, H); H.depth = 0; }
      if (c.free === 'drive' && pv < 0.6) return;   // вивертає впритул до нерухомого автопоїзда – це не удар
      if (!c.body && graze(part, bodyOf(c, G0), 1, H)) H.depth += 0.02;   // зачепив самим краєм: машина в русі потоку відступає вбік, її не відкидає
      const v = closing(o, part, H); if (!c.body) { if (v < TOUCH && H.depth < 0.25) { scrape(c, o, part, no, v); give(c, part); return; } release(c); }
      const dv = strike(c, part, H); note(c, H, dv, 'player', v, no); if (H.depth > 0) { c.x += H.nx * (H.depth + 0.004); c.z += H.nz * (H.depth + 0.004); }
    };
    for (const c of cars) if (c.active) hit(c); for (const c of rest) hit(c);
  }
  /** Машини, що ковзають, – проти стін, відбійників, дерев і одна проти одної */
  function meet(c) {
    if (solids) { const n = solids(c.x, c.z, c.body.hl + 1, near); for (let i = 0; i < n; i++) { const o = near[i]; if (o.kind === 'car' || !meets(c, o, 0)) continue; const dv = strike(c, wall(o), H); note(c, H, dv, o.kind); c.x += H.nx * (H.depth + 0.003); c.z += H.nz * (H.depth + 0.003); } }
    const other = o => {
      if (o === c || !around(c, o.x, o.z, (o.body ?? o.k).hl) || !meets(c, bodyOf(o, B), 0.03)) return; if (!o.body) { const sp = o.v ?? 0; B.vx = -Math.sin(o.heading) * sp; B.vz = -Math.cos(o.heading) * sp; B.w = 0; if (closing(c, B, H) > 0.8) release(o); }
      if (o.body) { const v0 = [o.vx, o.vz], dv = strike(c, o, H); note(c, H, dv, 'car'); if (dv > 0) { H.nx = -H.nx; H.nz = -H.nz; note(o, H, Math.hypot(o.vx - v0[0], o.vz - v0[1]), 'car'); H.nx = -H.nx; H.nz = -H.nz; } if (H.depth > 0) { const k = o.m / (c.m + o.m), d = H.depth + 0.003; c.x += H.nx * d * k; c.z += H.nz * d * k; o.x -= H.nx * d * (1 - k); o.z -= H.nz * d * (1 - k); } }
      else { Object.assign(S, B, { m: Infinity, I: Infinity }); note(c, H, strike(c, S, H), 'car'); if (H.depth > 0) { c.x += H.nx * (H.depth + 0.003); c.z += H.nz * (H.depth + 0.003); if (o.v > 0) o.v = 0; } }
    };
    for (const o of cars) if (o.active) other(o); for (const o of rest) other(o);
  }

  // ── від'їзд: водій заводить машину й вивертає у смугу, вперед і назад, нікого не торкаючись ──
  /** Чи торкнеться машина когось у позі (x, z, h); m – запас, м; skip(o) – кого з припаркованих не рахувати */
  function inside(c, x, z, h, parts, m, skip = null) {
    F.x = x; F.z = z; F.heading = h; F.hw = c.body.hw + m; F.hl = c.body.hl + m; let d = 0; const test = o => { if (obbHit(F, o, H) && H.depth > d) d = H.depth; };
    for (const p of parts) test(p); for (const o of cars) if (o !== c && o.active && around(o, x, z, c.body.hl)) test(bodyOf(o, B)); for (const o of rest) if (o !== c && !skip?.(o) && around(o, x, z, c.body.hl)) test(bodyOf(o, B)); if (solids) { const n = solids(x, z, c.body.hl + 1, near); for (let i = 0; i < n; i++) if (near[i].kind !== 'car') test(near[i]); }
    return d;
  }
  /** Чи наближається хтось тією смугою, яку перекриє наступна поза b, а зараз вона вільна. Чекав довго – виїжджає сміливіше: інші загальмують */
  function busy(c, b, dt, parts) {
    Object.assign(F, { x: b.x, z: b.z, heading: b.h, hw: c.body.hw, hl: c.body.hl }); if (!footprint(net, F, c.s, P1)) return false; Object.assign(F, { x: c.x, z: c.z, heading: c.heading }); if (!footprint(net, F, c.s, P0)) return false; const bold = c.shy > 12, need = v => (bold ? 0.6 * v + v * v / 9 : 1.5 * v + v * v / 5) + 4;
    const comes = (s, lat, hw, hl, v, dir) => { const lo = lat - hw - 0.3, hi = lat + hw + 0.3; if (v < 1.5 || P1.lo >= hi || P1.hi <= lo || P0.lo < hi && P0.hi > lo) return false; const d = wrap(net, P1.s - s) * dir - hl - c.body.hl; return d > -2 * c.body.hl - 2 * hl && d < need(v); };
    let yes = cars.some(o => o !== c && o.active && !o.body && comes(o.s, o.lat, o.k.hw, o.k.hl, o.v, o.dir)); for (const p of parts) if (!yes && Math.hypot(p.vx, p.vz) > 1.5) { toRoad(net, p.x, p.z, c.s, R0); const v = -(p.vx * Math.sin(R0.h) + p.vz * Math.cos(R0.h)); yes = comes(R0.s, R0.lat, p.hw, p.hl, Math.abs(v), Math.sign(v)); }
    c.shy = yes ? (c.shy ?? 0) + dt : bold ? c.shy : 0; return yes;
  }
  /** Повертає 'lane' або 'aside', коли машина стала рівно; false – ще їде; null – не може виїхати */
  function drive(c, dt, parts) {
    if (!c.path) {
      if (!c.search) {
        const walls = [], r = 24 + c.body.hl, add = o => walls.push({ x: o.x, z: o.z, heading: o.heading, hw: o.hw, hl: o.hl }); for (const p of parts) add(p); for (const o of [...cars, ...rest]) if (o !== c && o.active !== false && (o.x - c.x) ** 2 + (o.z - c.z) ** 2 < r * r) add(bodyOf(o, B)); if (solids) { const n = solids(c.x, c.z, r, near); for (let i = 0; i < n; i++) if (near[i].kind !== 'car') add(near[i]); }
        net.at(c.s, Q0); c.search = createManoeuvre(c, c.body, { x: Q0.x, z: Q0.z, heading: Q0.heading, k: Q0.k ?? 0 }, walls, { lane: LANE, edge: Math.max(6.4, c.body.hl + 3.8) + [0, 3.2, 7][c.wide], aside: c.dv > HARD, clear: c.wide === 2 || home.has(c), side: c.wide < 2 && home.has(c) ? Math.sign(home.get(c).lat) : 0 });   // довга машина, щоб розвернутися, заїжджає й на траву; дерева, стіни й відбійники – у walls
      }
      // не виходить – шукає ширше, травою; зовсім ніяк – хоч з'їхати зі смуг
      const res = c.search.step(160); if (res === null) return false; c.search = null; if (!res) { c.wide = (c.wide + 1) % 3; return c.wide ? false : null; } c.wide = 0; c.path = res; c.leg = 0; c.go = 0; c.sp = 0; c.held = 0;
    }
    // їде знайденим шляхом; перед кожним кроком дивиться, чи не став хтось на дорозі
    const P = c.path.path; if (c.leg >= P.length - 1) { const a = c.path.aside; c.dir = c.path.dir; c.path = null; c.vx = c.vz = c.w = 0; return a ? 'aside' : 'lane'; }
    const a = P[c.leg], b = P[c.leg + 1], L = Math.hypot(b.x - a.x, b.z - a.z), ahead = P[Math.min(P.length - 1, c.leg + 2)], now = inside(c, c.x, c.z, c.heading, parts, 0.08), then = Math.max(inside(c, b.x, b.z, b.h, parts, 0.08), ahead.g === b.g ? inside(c, ahead.x, ahead.z, ahead.h, parts, 0.08) : 0);
    if (then > 0.02 && then > now + 0.01) { c.sp = 0; c.vx = c.vz = c.w = 0; c.held += dt; if (c.held > 2.5) { c.path = null; c.steps++; } return false; }
    if (busy(c, b, dt, parts)) { c.sp = 0; c.vx = c.vz = c.w = 0; return false; }
    c.held = 0; const last = !P[c.leg + 2] || P[c.leg + 2].g !== b.g; c.sp = Math.min(b.g > 0 ? 2.8 : 1.8, c.sp + 1.2 * dt, last && b.g < 0 ? 0.5 + (1 - c.go) * 1.5 : 9); c.go += c.sp * dt / L; if (c.go >= 1) { c.go = 0; c.leg++; if (last && P[c.leg + 1]) c.sp = 0; c.x = b.x; c.z = b.z; c.heading = b.h; return false; }
    const h = a.h + (b.h - a.h) * c.go; c.w = (h - c.heading) / dt; c.heading = h; const x = a.x + (b.x - a.x) * c.go, z = a.z + (b.z - a.z) * c.go; c.vx = (x - c.x) / dt; c.vz = (z - c.z) / dt; c.x = x; c.z = z; return false;
  }
  function backToLane(c) {   // знову на рейки: залишок кута згасає разом із поворотом
    lay(c); net.at(c.s, Q0); const v = Math.hypot(c.vx, c.vz); c.yaw = c.py = -c.dir * turnTo(c.heading - Q0.heading - (c.dir < 0 ? Math.PI : 0)); c.yr = 0; c.k = c.body; c.body = null; c.free = ''; c.mode = 'join'; c.v = v; c.ps = c.s; c.pl = c.lat; c.limp = c.dv > HARD; c.roll = 0; c.blink = c.limp ? 2 : -1; c.passT = 9; c.stop = -1; c.dwell = 0;
  }
  const drop = i => { loose[i] = loose[loose.length - 1]; loose.pop(); };
  /** Чи займає машина смуги */
  const blocks = c => Math.abs(c.lat) - c.k.hw < 3.9;
  /** Припаркована після дотику: гравець далеко – одразу знову на місці; поруч – за HOME с сама звільняє дорогу: зсунута трохи докочується на місце, решта вивертає на узбіччя. Смуга не перекрита довше за 100 с */
  const HOME = 20, loosened = o => home.has(o);
  function settleIn(c, i, dt, parts, gone, look) {
    const h = home.get(c), far = Math.abs(gone) > 160 || gone * look < -60, back = dents => { Object.assign(c, h, { k: c.body, body: null, free: '', v: 0, blink: 0, brake: false, roll: 0, vx: 0, vz: 0, w: 0 }, dents); home.delete(c); drop(i); }; c.idle += dt; c.brake = false;
    if ((far && c.lost > 3 || c.lost > 100 && blocks(c)) && inside(c, h.x, h.z, h.heading, parts, 0.1, loosened) <= 0.02) return back({ dents: null });   // інші зсунуті не заважають: вони теж вертаються
    c.blink = c.idle < HOME + 8 || c.free === 'drive' ? 2 : 0; if (c.idle < HOME + c.id % 8) return;
    if (c.free === 'drive') { const q = drive(c, dt, parts); if (q === 'aside') { c.free = 'stay'; c.vx = c.vz = c.w = 0; } else if (q === null || c.steps > 6) { c.free = 'wait'; c.shove = true; c.idle = HOME - 4; c.steps = 0; c.vx = c.vz = c.w = 0; } return; }
    const dx = h.x - c.x, dz = h.z - c.z, d = Math.hypot(dx, dz), e = turnTo(h.heading - c.heading), aside = Math.abs(dx * Math.cos(h.heading) - dz * Math.sin(h.heading));
    if (d < 2.6 && Math.abs(e) < 0.6 && (aside < 0.5 || c.shove)) {   // дрібниця – докочується й рівняється; більше – вивертає, як усі
      const k = Math.min(1, 0.35 * dt / Math.max(d, Math.abs(e) * 2, 1e-6)), now = inside(c, c.x, c.z, c.heading, parts, 0.05); if (k >= 1) return back({}); if (inside(c, c.x + dx * k, c.z + dz * k, c.heading + e * k, parts, 0.05) > Math.max(0.02, now)) return; c.x += dx * k; c.z += dz * k; c.heading += e * k; return;
    }
    if (blocks(c)) { c.free = 'drive'; c.wide = 0; c.path = c.search = null; c.steps = 0; }
  }
  function sit(c, i, dt, parts, focusS, look) {
    c.lost += dt; const gone = wrap(net, c.s - focusS), away = Math.abs(gone) > 90 || gone * look < -25, parkedCar = c.id >= 1000, wait = c.dv < 1.5 ? 2.5 : c.dv < 3 ? 4 : 5 + (c.id * 7 % 3);   // водій приходить до тями; довше – і той, хто стоїть позаду, нудиться
    if (c.free === 'slide') { c.free = 'wait'; c.idle = 0; c.steps = 0; c.path = c.search = null; }
    if (parkedCar) { settleIn(c, i, dt, parts, gone, look); return; }
    // ніхто не дивиться: забрав евакуатор; дорогу машина не перекриває довше за дві хвилини
    if (blocks(c) && (away && c.lost > 60 || c.lost > 130)) { c.active = false; c.k = c.body; c.body = null; c.free = ''; drop(i); return; }
    c.idle += dt;
    if (c.free === 'wait' && c.idle > wait) { if (!blocks(c) && c.dv > HARD || Math.abs(c.lat) - c.k.hw > 5.6) c.free = 'stay'; else c.free = 'drive'; }   // дуже побита або вже за узбіччям – лишається там
    if (c.free === 'drive' && !c.path && straight(c, parts)) { lay(c); backToLane(c); c.v = 0; drop(i); return; }
    if (c.free === 'drive') { const q = drive(c, dt, parts); if (q === 'lane') { lay(c); backToLane(c); drop(i); return; } if (q === 'aside') c.free = 'stay'; else if (q === null || c.steps > 6) { c.free = 'wait'; c.idle = Math.min(wait, 20) - 6; c.steps = 0; c.vx = c.vz = c.w = 0; } }
    c.brake = c.free !== 'drive'; c.blink = 2;
  }
  /** Кузов лежить на землі: висота й нахили з рельєфу */
  function settle(c, dt) {
    if (!ground) { net.at(c.s, Q0); c.y = Q0.y; return; } const s = Math.sin(c.heading), q = Math.cos(c.heading), l = c.body.hl * 0.6, w = c.body.hw * 0.8, f = ground(c.x - s * l, c.z - q * l), b = ground(c.x + s * l, c.z + q * l), r = ground(c.x + q * w, c.z - s * w), o = ground(c.x - q * w, c.z + s * w), k = Math.min(1, dt * 9);
    c.y += ((f + b) / 2 - c.y) * Math.min(1, dt * 14); c.pitch += (Math.atan2(f - b, 2 * l) - c.pitch) * k; c.roll = (c.roll ?? 0) + (Math.atan2(r - o, 2 * w) - (c.roll ?? 0)) * k;
  }
  return {
    loose, knocks, release, lay, forget(c) { const i = loose.indexOf(c); if (i >= 0) drop(i); if (c.body) { c.k = c.body; c.body = null; c.free = ''; } }, set grip(k) { grip = k; }, get grip() { return grip; },
    /** Кадр: parts – частини автопоїзда зі швидкостями, focusS і look (±1) – де гравець і куди дивиться */
    update(dt, parts, focusS, look) {
      for (let i = 0; i < parts.length; i++) ram(parts[i], dt, i);
      for (let i = loose.length - 1; i >= 0; i--) {
        const c = loose[i]; if (!c.body) { drop(i); continue; }
        if (c.free !== 'drive') { const n = Math.min(12, Math.max(1, Math.ceil(Math.hypot(c.vx, c.vz) * dt / 0.22))); let go = false; for (let k = 0; k < n; k++) { if (slide(c, dt / n, grip)) go = true; if (go || k === 0) meet(c); } lay(c); if (go) { c.free = 'slide'; c.idle = 0; c.lost += dt; c.brake = true; } else sit(c, i, dt, parts, focusS, look); }
        else { sit(c, i, dt, parts, focusS, look); if (c.body) lay(c); }
        if (c.body) settle(c, dt);
      }
      for (const p of parts) for (const c of loose) if (around(c, p.x, p.z, p.hl) && meets(c, p, 0) && H.depth > 0) { c.x += H.nx * (H.depth + 0.004); c.z += H.nz * (H.depth + 0.004); }   // нікого не лишати всередині автопоїзда
    }
  };
}
const LANE = 1.875;
