// Тварини обабіч дороги: пасовища, гуси біля води, собаки й коти біля парканів, лелеки, косулі. Де хто живе й що робить; нічого не перекривають.
// Чистий модуль: без THREE і DOM. Місця шукає сам за картою світу, тож нова карта правок тут не потребує.
import { rng } from '../world/noise.js';
import { FAUNA } from './data.js';

const TAU = Math.PI * 2, clamp = (v, a, b) => (v < a ? a : v > b ? b : v), ang = d => Math.atan2(Math.sin(d), Math.cos(d));
const RIG = Object.fromEntries(Object.entries(FAUNA).map(([k, v]) => [k, v.rig]));
/** Скільки сцен на кільці, скільки тварин у сцені, відстань від осі дороги, радіус, де ходять */
export const HERE = {
  cow: { n: 4, size: [5, 8], lat: [30, 62], r: 24, big: 1 }, goat: { n: 3, size: [3, 5], lat: [16, 30], r: 9, big: 1 }, horse: { n: 3, size: [1, 2], lat: [24, 46], r: 13, big: 1 }, goose: { n: 3, size: [6, 9], lat: [12, 60], r: 6, big: 1 },
  roe: { n: 4, size: [2, 3], lat: [58, 105], r: 12, big: 1 }, stork: { n: 3, size: [1, 1], lat: [22, 48], r: 14 }, dog: { n: 5, size: [1, 1], lat: [10.5, 40], r: 5 }, cat: { n: 6, size: [1, 1], lat: [8, 40], r: 0 }
};
const PACE = { cow: 0.42, goat: 0.6, horse: 0.6, goose: 0.38, roe: 0.7, stork: 0.5, dog: 0.95, cat: 0.6 }, FLEE = { cow: 3.4, goat: 3.4, horse: 4.5, goose: 2.4, roe: 8.5, stork: 2.2, dog: 3.6, cat: 3.2 }, BODY = { cow: 1.25, goat: 0.6, horse: 1.3, goose: 0.35, roe: 0.6, stork: 0.35, dog: 0.5, cat: 0.2 };
const WARM = { cow: 1, goat: 1, horse: 1, goose: 1, stork: 1 };   // узимку – у хліві чи в Африці

/** Точка (x, z) поза прямокутником машини, розширеним на r. Повертає, на скільки зсунуто; нове місце – в out */
export function outOf(b, x, z, r, out) {
  const s = Math.sin(b.heading), c = Math.cos(b.heading), dx = x - b.x, dz = z - b.z, u = dx * c - dz * s, v = -dx * s - dz * c, W = b.hw + r, L = b.hl + r; out.x = x; out.z = z;
  if (Math.abs(u) >= W || Math.abs(v) >= L) return 0; const du = W - Math.abs(u), dv = L - Math.abs(v); let mu = 0, mv = 0; if (du < dv) mu = u < 0 ? -du : du; else mv = v < 0 ? -dv : dv;
  out.x = x + mu * c - mv * s; out.z = z - mu * s - mv * c; return Math.abs(mu + mv);
}

/** Місця всіх сцен: [{ kind, x, z, y, s, lat, r, list: [тварини] }]. world – createWorld(): network, roads, heightAt, collidersNear, knock */
export function placeScenes(world, { seed = 1, share = 1, avoid = [] } = {}) {
  const net = world.network, R = world.roads, L = net.length, r = rng(seed * 77 + 5), wrap = d => { d = ((d % L) + L) % L; return d > L / 2 ? d - L : d; }, near = [], A = {}, F = {}, N = {}, out = [];
  const dry = (x, z) => R.rivers.shore(x, z) > 3.5, open = (x, z, room, wood = false) => { const land = net.landAt(x, z); if (land === 2 || (land === 1 && !wood) || !dry(x, z)) return false; const q = R.nearestRoad(x, z, N); if (q && q.dist < 9.5) return false; for (const [a, b] of [[0, 0], [room, 0], [-room, 0], [0, room], [0, -room]]) if (R.surfaceKind(x + a, z + b) !== 'grass') return false; return !world.collidersNear(x, z, room, near); };
  const spot = (s, lat) => { net.at(s, A); return [A.x + Math.cos(A.heading) * lat, A.z - Math.sin(A.heading) * lat, A.heading]; };
  const apart = (s, kind) => out.every(o => { const d = Math.abs(wrap(o.s - s)); return d > (o.kind === kind ? 500 : HERE[kind].big && HERE[o.kind].big ? 260 : HERE[kind].big || HERE[o.kind].big ? 60 : 90); }) && !(HERE[kind].big && avoid.some(a => Math.abs(wrap(a - s)) < 330));
  // з дороги видно: поміж деревами є просвіт хоч з одного боку; не в місті (біля великого – за 250 м, біля села – де завгодно за його краєм)
  const seenFrom = (s, x, z, want = 4) => [-70, -45, -20, 20, 45, 70].filter(d => { net.at(s + d, A); for (let i = 1; i < 12; i++) { const px = A.x + (x - A.x) * i / 12, pz = A.z + (z - A.z) * i / 12; if (net.landAt(px, pz) === 0 && [0, 3].includes(R.fields.field(px, pz, F).type)) return false; } for (let i = 1; i < 12; i++) for (let k = world.collidersNear(A.x + (x - A.x) * i / 12, A.z + (z - A.z) * i / 12, 1.8, near); k--;) if (near[k].kind !== 'barrier') return false; return true; }).length >= want;
  const rural = s => net.towns.every(t => Math.abs(wrap(t.s - s)) > t.half + (t.village ? 30 : 250));
  const crop = (x, z) => R.fields.field(x, z, F).type, FITS = {
    cow: (x, z) => net.landAt(x, z) === 0 && crop(x, z) === 4 || net.landAt(x, z) === 0 && crop(x, z) === 1, horse: (x, z) => net.landAt(x, z) !== 1 && [1, 4].includes(crop(x, z)), goat: (x, z, s) => net.landAt(x, z) === 3 && net.towns.some(t => t.village && Math.abs(wrap(t.s - s)) < t.half + 60) || crop(x, z) === 4 && net.towns.some(t => t.village && Math.abs(wrap(t.s - s)) < t.half + 300),
    goose: (x, z) => R.rivers.shore(x, z) < 26, roe: (x, z) => net.landAt(x, z) === 0 && [1, 4].includes(crop(x, z)), stork: (x, z) => net.landAt(x, z) === 0 && [1, 4].includes(crop(x, z))
  };
  const grow = (kind, s, lat, x, z, extra = {}) => {
    const H = HERE[kind], q = { kind, s, lat, x, z, r: H.r, on: false, list: [], ...extra }, n = kind === 'roe' || share === 1 ? H.size[0] + Math.floor(r() * (H.size[1] - H.size[0] + 1)) : Math.max(1, Math.round(H.size[0] * share));
    for (let i = 0; i < n * 9 && q.list.length < n; i++) { const a = r() * TAU, d = Math.sqrt(r()) * H.r, px = x + Math.cos(a) * d, pz = z + Math.sin(a) * d; if (!q.fixed && (!open(px, pz, BODY[kind] + 0.5) || q.list.some(o => Math.hypot(o.x - px, o.z - pz) < BODY[kind] * 2.6))) continue; q.list.push(animal(kind, q.fixed ? x : px, q.fixed ? z : pz, extra.y ?? world.heightAt(px, pz), r, q)); q.list.at(-1).coat = q.list.length + out.length * 2; }
    if (q.list.length) out.push(q); return q.list.length;
  };
  // лелеки – у гніздах на стовпах, що вже стоять уздовж дороги
  for (const w of R.wayside) if (w.id === 'stork_pole') { const [x, z] = w.x === undefined ? spot(w.s, w.lat) : [w.x, w.z], s = net.project(x, z, {})?.s ?? w.s; grow('stork', s, w.lat, x, z, { y: (w.y ?? world.heightAt(x, z)) + 8.38, fixed: true, nest: true, r: 0 }); if (r() < 0.6) { const q = out.at(-1), o = q.list[0], b = animal('stork', x, z, o.y, r, q); const c = Math.cos(o.h) * 0.24, n = Math.sin(o.h) * 0.24; o.x += c; o.z -= n; b.x -= c; b.z += n; b.h = o.h + Math.PI + (r() - 0.5) * 0.3; q.list.push(b); } }
  for (const kind of ['cow', 'horse', 'goose', 'goat', 'roe', 'stork']) {
    const H = HERE[kind], n = Math.max(1, Math.round(H.n * share)), turn = r() * L; let left = n;
    const at = kind === 'goose' ? R.bridges.flatMap(b => [-1, 1].flatMap(d => [12, 26, 45, 70].map(q => b.s + d * (b.half + q)))) : Array.from({ length: 420 }, (_, i) => turn + i * L / 420);
    const cell = L / n; let taken = new Set(); for (const s of at) { const k = kind === 'goose' ? null : Math.floor((((s - turn) % L + L) % L) / cell); if (!left || taken.has(k) && k !== null || !apart(s, kind)) continue; for (let i = 0; i < 4; i++) { const side = r() < 0.5 ? -1 : 1, lat = side * (H.lat[0] + r() * (H.lat[1] - H.lat[0])), [x, z] = spot(s, lat); if (!FITS[kind](x, z, s) || !open(x, z, Math.min(H.r, 6)) || !(kind === 'goose' || kind === 'goat' || rural(s)) || !seenFrom(s, x, z)) continue; if (grow(kind, ((s % L) + L) % L, lat, x, z)) { left--; if (k !== null) taken.add(k); break; } } }
  }
  // собака – біля двору, кіт – на стовпчику штахетника
  const fences = (world.knock?.items ?? []).filter(t => t.kind === 'fence' && t.half > 1 && t.half < 1.4); for (const kind of ['dog', 'cat']) { let left = Math.max(1, Math.round(HERE[kind].n * share)); for (let i = 0; i < 260 && left && fences.length; i++) {
    const f = fences[Math.floor(r() * fences.length)], p = R.nearestRing(f.x, f.z, 60); if (!p || p.dist < HERE[kind].lat[0] || p.dist > HERE[kind].lat[1] || !apart(p.s, kind)) continue; const c = Math.cos(f.h), s = Math.sin(f.h);
    if (kind === 'cat') { const x = f.x - 1.2 * c - 0.12 * s, z = f.z + 1.2 * s - 0.12 * c; if (world.collidersNear(x, z, 2.6, near) > 0 || !seenFrom(p.s, x, z, 2)) continue; if (grow('cat', p.s, p.lat, x, z, { y: f.y + 1.35, fixed: true, fence: f })) left--; }
    else { const [ax, az, h] = spot(p.s, p.lat - Math.sign(p.lat) * 1.5); if (Math.hypot(ax - f.x, az - f.z) < 4 && open(ax, az, 0.6) && grow('dog', p.s, p.lat, ax, az, { r: 4 })) { out.at(-1).list[0].h = h; left--; } }
  } }
  return out;
}
function animal(kind, x, z, y, r, home) { return { kind, x, y, z, h: r() * TAU, pitch: 0, size: 0.93 + r() * 0.12, phase: r(), amp: 0, neck: 0, head: 0, yaw: 0, beak: 0, tail: r() * TAU, seed: r(), coat: Math.floor(r() * 97), home, v: 0, t: r() * 5, mode: 'stand', tx: x, tz: z, neck1: 0, head1: 0, yaw1: 0, lift: 0, wag: 1.4, clap: 0, y0: y, clock: r() * 100 }; }

/** Життя сцен. seen(kind) – з якої відстані видно, м */
export function createScenes(world, { seed = 1, share = 1, avoid = [], seen = () => 300 } = {}) {
  const r = rng(seed * 131 + 3), scenes = placeScenes(world, { seed, share, avoid }), P = {}, Q = {}, net = world.network, R = world.roads; let clock = 0;
  const ok = (x, z, wood) => { const l = net.landAt(x, z); return l !== 2 && (l !== 1 || wood) && R.rivers.shore(x, z) > 3 && !((R.nearestRoad(x, z, P)?.dist ?? 99) < 9) && R.surfaceKind(x, z) === 'grass'; };
  const ground = a => { a.y = world.heightAt(a.x, a.z); const d = BODY[a.kind] * 0.7, f = world.heightAt(a.x - Math.sin(a.h) * d, a.z - Math.cos(a.h) * d); a.pitch1 = clamp(Math.atan2(f - a.y, d), -0.35, 0.35); };
  function decide(a, near) {
    const u = r(), k = a.kind, q = a.home; a.beak = 0; a.yaw1 = 0;
    if (q.nest) { a.mode = 'stand'; a.t = 3 + r() * 9; a.yaw1 = (r() - 0.5) * 2; [a.neck1, a.head1] = u < 0.35 ? [RIG.stork.graze[0] * 0.45, RIG.stork.graze[1] * 0.6] : [0, 0]; if (u > 0.72) { a.clap = 3.2; a.t = 3.4; } return; }
    if (k === 'cat') { a.mode = 'sit'; a.t = 2 + r() * 6; a.yaw1 = (r() - 0.5) * 1.8; return; }
    if (u < (k === 'dog' ? 0.35 : k === 'stork' || k === 'goose' ? 0.5 : 0.3)) { for (let i = 0; i < 5; i++) { const w = r() * TAU, d = Math.sqrt(r()) * q.r, x = q.x + Math.cos(w) * d, z = q.z + Math.sin(w) * d, l = Math.hypot(x - a.x, z - a.z); if (l < 1 || l > 14 || !ok(x, z)) continue; a.tx = x; a.tz = z; a.mode = 'walk'; a.t = l / PACE[k] + 3; [a.neck1, a.head1] = k === 'cow' && r() < 0.5 ? [RIG.cow.graze[0] * 0.55, 0.1] : k === 'dog' ? [-0.2, 0] : [0, 0]; return; } }
    a.mode = 'stand'; a.t = 4 + r() * 9; if (k === 'dog') { a.neck1 = a.head1 = 0; a.wag = near ? 11 : 4; return; }
    if (u < 0.86) { a.mode = 'graze'; [a.neck1, a.head1] = RIG[k].graze; } else { a.neck1 = 0; a.head1 = 0; a.yaw1 = (r() - 0.5) * 1.2; a.look = r() < 0.6; }
  }
  /** Злякалася: біжить від (x, z), не до дороги */
  function bolt(a, x, z, len) {
    const home = R.nearestRing(a.x, a.z, 220), s = home ? net.at(home.s, Q).heading : 0, sgn = home ? Math.sign(home.lat || 1) : 1, ox = home ? Math.cos(s) * sgn : a.x - x, oz = home ? -Math.sin(s) * sgn : a.z - z; let dx = a.x - x, dz = a.z - z; const d = Math.hypot(dx, dz) || 1, o = Math.hypot(ox, oz) || 1; dx = dx / d * 0.7 + ox / o; dz = dz / d * 0.7 + oz / o; const b = Math.atan2(dz, dx);
    for (const w of [0, 0.5, -0.5, 1, -1, 1.4, -1.4]) { const px = a.x + Math.cos(b + w) * len, pz = a.z + Math.sin(b + w) * len; if (!ok(px, pz, true) || !ok((a.x + px) / 2, (a.z + pz) / 2, true)) continue; a.tx = px; a.tz = pz; a.mode = 'flee'; a.t = len / FLEE[a.kind] + 3; a.neck1 = a.head1 = a.yaw1 = 0; return true; } return false;
  }
  function live(a, dt, ex, ez, parts, speed) {
    const k = a.kind, q = a.home, dx = ex - a.x, dz = ez - a.z, d = Math.hypot(dx, dz), near = d < 70, rig = RIG[k]; a.t -= dt; a.clock += dt;
    if (k === 'roe' && a.mode !== 'flee' && d < 125 && !a.ran && speed > 3) { a.wait ??= 0.3 + r() * 1.6; a.neck1 = a.head1 = 0; a.mode = 'stand'; a.t = 9; a.yaw1 = clamp(ang(Math.atan2(-dx, -dz) - a.h), -1, 1); if ((a.wait -= dt) < 0) { a.ran = bolt(a, ex, ez, 70 + r() * 45); a.wait = undefined; } }
    if (parts && !q.nest && k !== 'cat' && a.mode !== 'flee' && d < 11 && speed > 0.6) bolt(a, ex, ez, 9);
    if (q.fence?.down && !a.down) { a.down = true; a.leap = 0; a.lx = a.x; a.lz = a.z; const p = R.nearestRing(a.x, a.z, 60), h = net.at(p?.s ?? 0, Q).heading, e = Math.sign(p?.lat || 1) * 2.4; a.gx = a.x + Math.cos(h) * e; a.gz = a.z - Math.sin(h) * e; }
    if (a.leap < 1) { a.leap = Math.min(1, a.leap + dt / 0.55); const w = a.leap; a.x = a.lx + (a.gx - a.lx) * w; a.z = a.lz + (a.gz - a.lz) * w; a.y = a.y0 + (world.heightAt(a.gx, a.gz) + 0.03 - a.y0) * w * w + 0.5 * Math.sin(Math.PI * w); a.h = Math.atan2(a.lx - a.gx, a.lz - a.gz); return; }
    if (a.t <= 0) decide(a, near);
    let v = 0; if (a.mode === 'walk' || a.mode === 'flee') { const tx = a.tx - a.x, tz = a.tz - a.z, l = Math.hypot(tx, tz); if (l < 0.35) { a.t = 0; if (a.mode === 'flee') { a.mode = 'stand'; a.t = 3 + r() * 4; a.yaw1 = clamp(ang(Math.atan2(-dx, -dz) - a.h), -1, 1); } } else { const run = a.mode === 'flee', want = Math.atan2(-tx, -tz), e = ang(want - a.h), w = run ? 3.2 : 0.9; a.h += clamp(e * 2.5, -w, w) * dt; v = (run ? FLEE[k] : PACE[k]) * Math.max(0.12, Math.cos(e)) * Math.min(1, l / 0.8 + 0.2); } }
    a.v += clamp(v - a.v, -6 * dt, (a.mode === 'flee' ? 7 : 1) * dt);
    if (a.v > 0.02) { const x = a.x - Math.sin(a.h) * a.v * dt, z = a.z - Math.cos(a.h) * a.v * dt; if (a.mode === 'flee' || ok(x, z)) { a.x = x; a.z = z; } else { a.v = 0; a.t = 0; a.mode = 'stand'; } a.phase = (a.phase + a.v * dt / (rig.stride * a.size * (a.v > PACE[k] * 2 ? 1.9 : 1))) % 1; if (!q.fixed) ground(a); }
    if (parts && !q.fixed) for (const b of parts) if (b && outOf(b, a.x, a.z, BODY[k] + 0.25, P)) { a.x = P.x; a.z = P.z; ground(a); }
    if (k === 'roe' && a.v > 4) a.lift = 0.34 * Math.abs(Math.sin(a.phase * TAU)); else a.lift *= Math.exp(-6 * dt);
    pose(a, dt); if ((k === 'cat' || k === 'dog' && a.mode === 'stand' || a.look) && d < 45) a.yaw1 = clamp(ang(Math.atan2(-dx, -dz) - a.h), -1.15, 1.15);
    if (a.clap > 0) { a.clap -= dt; const w = clamp(Math.min(a.clap, 3.2 - a.clap) * 2, 0, 1); [a.neck1, a.head1] = [rig.clap[0], rig.clap[1]]; a.beak = w * (0.13 + 0.13 * Math.sin(a.clock * 42)); a.yaw1 = 0; if (a.clap <= 0) { a.neck1 = a.head1 = 0; a.beak = 0; } } else if (q.nest && near && !a.met) { a.met = true; a.clap = 3.2; a.t = 4; }
    if (d > 260) a.met = false;
  }
  return {
    scenes,
    /** each(тварина) – кого показати. parts – [тягач, причіп]; summer – чи тепло; day – чи світло */
    update(dt, { x, z, speed = 0, parts = null, snow = 0, hours = 12 }, each) {
      clock += dt; const day = hours > 5.5 && hours < 20.8;
      for (const q of scenes) {
        const d = Math.hypot(q.x - x, q.z - z), far = seen(q.kind) + q.r + 25; if (d > far) { q.on = (!WARM[q.kind] || snow < 0.02) && (q.kind === 'stork' && q.nest || q.kind === 'cat' || day) && !q.fence?.down; if (d > far + 150 && q.list[0].ran) for (const a of q.list) { a.ran = false; a.mode = 'stand'; a.x = q.x + (r() - 0.5) * q.r; a.z = q.z + (r() - 0.5) * q.r; ground(a); a.v = 0; } if (q.fence && !q.fence.down && q.list[0].down) for (const a of q.list) { a.down = false; a.leap = undefined; a.x = q.x; a.z = q.z; a.y = a.y0; } continue; }
        if (WARM[q.kind] && snow > 0.02) q.on = false; if (!q.on) continue;
        for (const a of q.list) { live(a, dt, x, z, d < 90 ? parts : null, Math.abs(speed)); each(a); }
      }
    }
  };
}
/** Плавно до бажаної пози: шия, голова, поворот, хвіст, жуйка */
export function pose(a, dt) {
  const k = 1 - Math.exp(-dt * (a.clap > 0 ? 6 : 1.9)), rig = RIG[a.kind], full = PACE[a.kind] * 0.7; a.neck += (a.neck1 - a.neck) * k; a.head += (a.head1 - a.head) * k; a.yaw += (a.yaw1 - a.yaw) * Math.min(1, k * 1.4); a.pitch += ((a.pitch1 ?? 0) - a.pitch) * Math.min(1, dt * 3);
  const amp = a.v < 0.04 ? 0 : Math.min(1, a.v / full) + clamp((a.v / PACE[a.kind] - 3) / 1.5, 0, 1); a.amp += (amp - a.amp) * Math.min(1, dt * 6);
  a.tail += dt * a.wag * (0.6 + 0.5 * Math.sin(a.clock * 0.37 + a.seed * 9)); a.nod = a.amp > 0.3 && a.amp <= 1 ? 0.045 * Math.sin(a.phase * TAU * 2) : 0; if ((a.kind === 'cow' || a.kind === 'goat') && a.mode !== 'walk') a.beak = 0.05 + 0.05 * Math.sin(a.clock * 6.5 + a.seed * 6); if (a.mode === 'graze') { a.nod = 0.05 * Math.sin(a.clock * 1.7 + a.seed * 9); if (a.kind === 'goose' || a.kind === 'stork') a.nod = 0.28 * Math.max(0, Math.sin(a.clock * 1.3 + a.seed * 20)); } return rig;
}
