// Спільні деталі машин: колеса, фари, ліхтарі, дзеркала, сидіння, водій, номери.
import * as THREE from 'three';
import { MAT, GLASS, Soup } from './soup.js';
import { clamp, cut, lerp } from './shell.js';

const cell = (x, y, w, h) => [x / 1024, 1 - (y + h) / 1024, (x + w) / 1024, 1 - y / 1024];
/** Клітинки атласу 1024 × 1024 (частки 0…1, v – знизу): номери (4 рядки), сітка решітки. Малює materials.js */
export const PLATES = 4, UV = { plate: [0, 1 - 110 / 1024, 0.5, 1], step: 110 / 1024, mesh: [0.502, 0.752, 0.998, 0.998], wheel: { car: [0.5, 0.5, 0.75, 0.75], heavy: [0.75, 0.5, 1, 0.75], rear: [0.75, 0.25, 1, 0.5], farm: [0.5, 0.25, 0.75, 0.5] },
  /* патрульний (police.js): слово на дверях і на капоті, вигляд борту збоку для lo – лівий і правий */ police: { door: cell(6, 450, 500, 132), hood: cell(4, 596, 504, 120), side: [cell(2, 774, 996, 110), cell(2, 888, 996, 110)] } };

const lathe = (pts, seg) => new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[1], p[0])), seg).rotateZ(-Math.PI / 2);
const S = (m, o) => ({ ...MAT[m], ...o });

/**
 * Колесо: вісь X, зовнішній бік +X, центр у нулі. type: 'car' | 'heavy' | 'farm' (тракторне, з ґрунтозачепами). o: { r, w – радіус і ширина шини, rim – радіус диска, style }.
 * near ≈ 1000 (heavy 700) трикутників, hi ≈ 280 (heavy 130), lo – 22.
 */
export function buildWheel(type, detail, o = {}) {
  if (type === 'farm') o = { r: 0.85, w: 0.46, rim: 0.47, ...o };
  const s = new Soup(0), heavy = type === 'heavy', farm = type === 'farm', r = o.r ?? (heavy ? 0.5 : 0.318), w = (o.w ?? (heavy ? 0.29 : 0.205)) / 2, rim = o.rim ?? (heavy ? 0.292 : 0.212), near = detail === 'near', lo = detail === 'lo', seg = heavy ? (near ? 20 : 12) : near ? 28 : 14, M = { mirror: false };
  const h = r - rim, x = u => w * u;
  if (lo) {   // далеке колесо: вісім граней протектора й намальований бік
    const u = UV.wheel[farm ? 'farm' : heavy ? (o.style === 'rear' ? 'rear' : 'heavy') : 'car'], P = i => { const a = (i + 0.5) / 8 * Math.PI * 2; return [Math.sin(a), Math.cos(a)]; }, um = (u[0] + u[2]) / 2, vm = (u[1] + u[3]) / 2, uh = (u[2] - u[0]) / 2 * 0.985;
    for (let i = 0; i < 8; i++) { const p = P(i), q = P(i + 1); s.quad('rest', [[w, q[0] * r, q[1] * r], [-w, q[0] * r, q[1] * r], [-w, p[0] * r, p[1] * r], [w, p[0] * r, p[1] * r]], S('tyre', { k: 1.2 }), { ...M, n: [[0, ...q], [0, ...q], [0, ...p], [0, ...p]] }); }
    for (const [i, j, k, l] of [[0, 1, 2, 3], [4, 5, 6, 7], [7, 0, 3, 4]]) { const c = [l, k, j, i].map(P); s.quad('rest', c.map(p => [w, p[0] * r, p[1] * r]), S('white', { col: [1, 1, 1], rough: 0.6 }), { ...M, n: [1, 0, 0], uv: c.map(p => [um - p[1] * uh, vm + p[0] * uh]) }); } return s.geometry('rest');
  }
  if (farm) return farmWheel(s, r, w, rim, near);
  // шина: опукла боковина, плече, протектор із канавками
  const side = near ? [[0.8, rim + 0.004], [0.97, rim + h * 0.34], [0.98, rim + h * 0.8], [0.85, r - 0.005]] : [[0.82, rim], [1, rim + h * 0.5], [0.86, r - 0.004]], groove = near && !heavy ? [[0.4, r], [0.34, r - 0.012]] : [];
  const P = [...side, ...groove, ...groove.map(p => [-p[0], p[1]]).reverse(), ...(near ? [[-0.85, r - 0.005], [-0.98, rim + h * 0.4]] : [[-0.86, r - 0.004], [-0.95, rim + h * 0.4]])].reverse(); s.geo('rest', lathe(P.map(p => [x(p[0]), p[1]]), seg), p => S('tyre', { k: Math.hypot(p.y, p.z) > r - 0.005 ? 1.25 : Math.hypot(p.y, p.z) > r - 0.012 ? (heavy ? 1.1 : 0.4) : 1 }), M);
  if (heavy) {
    // сталевий диск вантажівки: полиця, увігнуте дно з вікнами, маточина з гайками; здалеку вікна й гайки – з атласу
    const q = near ? [[0.82, rim], [0.86, rim - 0.014], [0.3, rim - 0.034], [0.12, rim - 0.055], [0.52, rim - 0.13], [0.55, 0.13], [0.8, 0.108], [0.94, 0.07], [0.94, 0.001]] : [[0.82, rim], [0.86, rim - 0.014], [0.25, rim - 0.036]];
    s.geo('rest', lathe(q.map(p => [x(p[0]), p[1]]), seg), (p, n) => S('alloy', { k: 0.72 + 0.28 * clamp(n.x, 0, 1) }), M);
    if (!near) { const u = UV.wheel.heavy, um = (u[0] + u[2]) / 2, vm = (u[1] + u[3]) / 2, R = rim - 0.036, k = 62 / 1024 / R, pt = i => { const a = i / seg * Math.PI * 2; return [Math.sin(a) * R, Math.cos(a) * R]; }; for (let i = 1; i < seg - 1; i += 2) { const c = [pt(Math.min(i + 2, seg)), pt(i + 1), pt(i), pt(0)]; s.quad('rest', c.map(p => [x(0.25), p[0], p[1]]), S('white', { col: [1, 1, 1], rough: 0.45 }), { ...M, n: [1, 0, 0], uv: c.map(p => [um - p[1] * k, vm + p[0] * k]) }); } return s.geometry('rest'); }
    for (let i = 0; i < 10; i++) { const a = (i + 0.5) / 10 * Math.PI * 2, b = i / 10 * Math.PI * 2; s.geo('rest', new THREE.CircleGeometry(0.024, 7).rotateY(Math.PI / 2).rotateZ(0.5), S('well'), { ...M, at: [x(0.33) + 0.006, Math.sin(a) * (rim - 0.092), Math.cos(a) * (rim - 0.092)] }); s.geo('rest', new THREE.CylinderGeometry(0.008, 0.015, 0.03, 5, 1, true).rotateZ(-Math.PI / 2), S('chrome', { k: 0.8 }), { ...M, at: [x(0.6), Math.sin(b) * 0.146, Math.cos(b) * 0.146] }); }
    return s.geometry('rest');
  }
  // литий диск: полиця, обід, подвійні спиці з товщиною, за ними – гальмівний диск
  s.geo('rest', lathe([[-0.7, rim - 0.022], [0.6, rim - 0.024], [0.85, rim - 0.008], [0.82, rim + 0.004]].map(p => [x(p[0]), p[1]]).reverse(), seg), p => S('alloy', { k: p.x < x(0.5) ? 0.28 : 1 }), M);
  s.geo('rest', new THREE.CircleGeometry(rim - 0.022, near ? 14 : 8).rotateY(Math.PI / 2), S('well'), { ...M, at: [x(-0.55), 0, 0] });
  s.geo('rest', new THREE.RingGeometry(0.07, rim * 0.74, near ? 20 : 8, 1).rotateY(Math.PI / 2), S('disc', { k: 0.75 }), { ...M, at: [x(-0.05), 0, 0] }); if (near) s.cyl('rest', S('iron'), 0.075, 0.05, 'x', x(0.0), 0, 0, { ...M, seg: 8, open: true });
  const n = o.spokes ?? 5, twin = o.twin ?? true, R1 = rim - 0.016, R0 = 0.034, xa = x(0.62), xb = x(0.8), dep = 0.032;
  for (let i = 0; i < n; i++) for (const t of twin ? [-1, 1] : [0]) {
    const a = i / n * Math.PI * 2 + Math.PI / 2, w0 = twin ? 0.013 : 0.022, w1 = twin ? 0.0125 : 0.021, o0 = t * 0.017, o1 = t * (0.42 * R1 / n * 2.1);
    const at = (rad, off, X) => [X, Math.sin(a) * rad + Math.cos(a) * off, Math.cos(a) * rad - Math.sin(a) * off], mid = lerp(R0, R1, 0.55), om = lerp(o0, o1, 0.55), wm = (w0 + w1) / 2 * 0.86, xm = lerp(xa, xb, 0.42);
    const L = near ? [[R0, o0, w0, xa], [mid, om, wm, xm], [R1, o1, w1, xb]] : [[R0, o0, w0, xa], [R1, o1, w1, xb]];
    for (let k = 0; k < L.length - 1; k++) { const [r0, c0, h0, x0] = L[k], [r1, c1, h1, x1] = L[k + 1], f = S('alloy'), d = S('alloyDark'), nx = [0.985, -0.17 * Math.sin(a), -0.17 * Math.cos(a)]; s.quad('rest', [at(r0, c0 - h0, x0), at(r0, c0 + h0, x0), at(r1, c1 + h1, x1), at(r1, c1 - h1, x1)], f, { ...M, n: nx }); if (near) for (const q of [-1, 1]) { const p = [at(r0, c0 + q * h0, x0), at(r0, c0 + q * (h0 + 0.004), x0 - dep), at(r1, c1 + q * (h1 + 0.004), x1 - dep), at(r1, c1 + q * h1, x1)]; s.quad('rest', q > 0 ? p : p.reverse(), d, M); } }
  }
  s.geo('rest', lathe([[0.5, 0.062], [0.64, 0.056], [0.69, 0.028], [0.7, 0.001]].map(p => [x(p[0]), p[1]]), near ? 12 : 6), S('alloy'), M);
  if (near) for (let i = 0; i < 5; i++) { const a = (i + 0.5) / 5 * Math.PI * 2; s.geo('rest', new THREE.CircleGeometry(0.008, 5).rotateY(Math.PI / 2), S('alloyDark', { k: 0.4 }), { ...M, at: [x(0.685), Math.sin(a) * 0.043, Math.cos(a) * 0.043] }); }
  return s.geometry('rest');
}

/** Тракторне колесо: висока боковина, протектор «ялинкою», глибокий світлий диск. near ≈ 1000 трикутників, hi ≈ 320 */
function farmWheel(s, r, w, rim, near) {
  const M = { mirror: false }, seg = near ? 22 : 14, h = r - rim, R0 = r - 0.045, x = u => w * u, L = (pts, st) => s.geo('rest', lathe(pts.map(p => [x(p[0]), p[1]]), seg), st, M);
  L(near ? [[-0.78, rim], [-0.97, rim + h * 0.4], [-0.9, rim + h * 0.76], [-0.6, R0], [0.6, R0], [0.9, rim + h * 0.76], [0.97, rim + h * 0.4], [0.8, rim]] : [[-0.95, rim + h * 0.3], [-0.6, R0], [0.6, R0], [0.96, rim + h * 0.45], [0.8, rim]], p => S('tyre', { k: Math.hypot(p.y, p.z) > R0 - 0.01 ? 0.75 : 1.05 }));
  L(near ? [[0.8, rim], [0.84, rim - 0.018], [0.5, rim - 0.04], [0.32, rim - 0.075], [0.02, rim * 0.56], [0.1, rim * 0.36]] : [[0.8, rim], [0.84, rim - 0.018], [0.32, rim - 0.07], [0.02, rim * 0.4]], (p, n) => S('ivory', { k: 0.6 + 0.4 * clamp(n.x, 0, 1) }));
  L(near ? [[0.1, rim * 0.36], [0.34, rim * 0.3], [0.4, rim * 0.16], [0.4, 0.001]] : [[0.02, rim * 0.4], [0.34, 0.001]], S('frame', { k: 1.5 }));
  if (near) for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; s.geo('rest', new THREE.CylinderGeometry(0.012, 0.018, 0.035, 5, 1, true).rotateZ(-Math.PI / 2), S('galv'), { ...M, at: [x(0.13), Math.sin(a) * rim * 0.46, Math.cos(a) * rim * 0.46] }); }
  // ґрунтозачепи: похилі бруски від середини до плеча, два ряди зі зсувом на півкроку
  const n = near ? 18 : 12, P = (u, a, q) => [x(u), Math.cos(a) * q, Math.sin(a) * q], put = (q, k) => { const c = q.reduce((m, p) => m.map((v, i) => v + p[i] / 4), [0, 0, 0]), l = Math.hypot(c[1], c[2]); s.quad('rest', q, S('tyre', { k }), k > 1 ? { ...M, n: [0, c[1] / l, c[2] / l] } : M); };
  for (const m of [1, -1]) for (let i = 0; i < n; i++) {
    const a = (i + (m > 0 ? 0 : 0.5)) / n * Math.PI * 2, d = 0.25, t = near ? 0.034 : 0.04, A = P(m * 0.03, a - t, r), B = P(m * 0.03, a + t, r), C = P(m * 0.93, a + d + t * 1.15, r - 0.006), D = P(m * 0.93, a + d - t * 1.15, r - 0.006), a0 = P(m * 0.03, a - t * 1.4, R0 - 0.004), b0 = P(m * 0.03, a + t * 1.4, R0 - 0.004), c0 = P(m * 0.95, a + d + t * 1.5, r - 0.1), d0 = P(m * 0.95, a + d - t * 1.5, r - 0.1), f = q => (m > 0 ? q : [...q].reverse());
    put(f([A, B, C, D]), 1.45); if (near) { put(f([a0, A, D, d0]), 0.8); put(f([B, b0, c0, C]), 0.8); } put(f([D, C, c0, d0]), 0.95);
  }
  return s.geometry('rest');
}

/** Кругла лінза фари з хромованою чашею. axis – куди дивиться: −1 вперед, 1 назад */
export function projector(s, x, y, z, r, lamp, near, { dir = -1, mirror = true, bowl = 'bowl', lens = 'bulb' } = {}) {
  const seg = near ? 12 : 6, a = dir < 0 ? -Math.PI / 2 : Math.PI / 2, L = (pts, st) => s.geo('rest', new THREE.LatheGeometry(pts.map(p => new THREE.Vector2(p[0], p[1])), seg), st, { at: [x, y, z], rot: [a, 0, 0], mirror });
  L([[r, 0], [r * 0.93, 0.004], [r * 0.68, -r * 0.5]], S(bowl)); L([[r * 0.7, -r * 0.5], [r * 0.5, -r * 0.2], [0.0005, -r * 0.06]], S(lens, { lamp }));
}
/**
 * Утоплений отвір у кузові: вирізати область f < 0, поглибити дно на depth уздовж dir, поставити стінки, а зверху – прозору кришку.
 * floor – стиль дна (або функція), cover – скло.
 */
export function recess(s, K, f, { depth = 0.05, dir = [0, 0, 1], wall = S('gloss'), floor = S('bowlDark'), cover = null, ...o } = {}) {
  const sh = [dir[0] * depth, dir[1] * depth, dir[2] * depth];
  return K.take(f, (T, E) => { if (floor) s.mesh('rest', K.V, T, floor, { shift: () => sh }); if (cover) s.mesh('glass', K.V, T, cover); if (wall) s.wall('rest', K.V, E, v => [v[0] + sh[0], v[1] + sh[1], v[2] + sh[2]], wall); }, o);
}

/** Номер: рамка й табличка. dir −1 – передній. Текст – з атласу, рядок вибирає шейдер за номером машини (lamp = 9) */
export function plate(s, y, z, dir, near, { tilt = 0, w = 0.52, h = 0.112, x = 0, n = near ? 4 : 1 } = {}) {
  const c = Math.cos(tilt), q = Math.sin(tilt), P = (u, v, o) => [x + u, y + v * c, z + dir * (o + v * q)], U = UV.plate;
  // n смуг, щоб після удару номер гнувся разом із бортом. Рамка має код 8.5, табличка – 9: шейдер виносить їх перед зім'ятий борт, табличку – перед рамку
  const row = (W, H, o, i) => { const l = dir * W * (i / n - 0.5), r = dir * W * ((i + 1) / n - 0.5); return [P(l, -H / 2, o), P(r, -H / 2, o), P(r, H / 2, o), P(l, H / 2, o)]; }, at = i => U[0] + (U[2] - U[0]) * i / n;
  for (let i = 0; i < n; i++) { if (near) s.quad('rest', row(w + 0.024, h + 0.024, 0.008, i), S('plastic', { lamp: 8.5 }), { mirror: false }); s.decal(row(w, h, 0.012, i), [at(i), U[1], at(i + 1), U[3]], S('plate', { lamp: 9 })); }
}

/** Крісло: подушка, спинка, підголівник */
export function seat(s, x, z, y, near, o = {}) {
  const m = o.mat ?? 'seat', w = o.w ?? 0.48, M = { mirror: false }; if (!near) { s.box('rest', S(m), w, 0.5, 0.12, x, y + 0.36, z + 0.24, { ...M, rot: [-0.22, 0, 0] }); s.box('rest', S(m), w * 0.5, 0.15, 0.08, x, y + 0.7, z + 0.32, M); return; }
  s.box('rest', S(m), w, 0.13, 0.5, x, y, z, { ...M, r: 0.04 }); s.box('rest', S(m), w, 0.58, 0.13, x, y + 0.33, z + 0.25, { ...M, r: 0.045, rot: [-0.24, 0, 0] }); if (o.head !== false) s.box('rest', S(m), 0.25, 0.16, 0.09, x, y + 0.71, z + 0.34, { ...M, r: 0.035, rot: [-0.2, 0, 0] });
}
/** Водій або пасажир: плечі, голова, руки на кермі */
export function person(s, x, y, z, near, { coat = 'shirt', wheel = null } = {}) {
  const M = { mirror: false }, a = near ? 10 : 6; s.geo('rest', new THREE.SphereGeometry(1, a, near ? 8 : 5), S(coat), { ...M, at: [x, y + 0.3, z + 0.1], scale: [0.23, 0.33, 0.145], rot: [-0.18, 0, 0] });
  s.geo('rest', new THREE.SphereGeometry(1, a, near ? 8 : 5), S('skin'), { ...M, at: [x, y + 0.72, z + 0.09], scale: [0.078, 0.112, 0.094] }); s.geo('rest', new THREE.SphereGeometry(1, a, near ? 6 : 4, 0, 7, 0, 1.7), S('hair'), { ...M, at: [x, y + 0.745, z + 0.103], scale: [0.086, 0.1, 0.1] });
  if (wheel && near) for (const q of [-1, 1]) s.tube('rest', S(coat), [[x + q * 0.2, y + 0.46, z + 0.06], [x + q * 0.27, y + 0.28, z - 0.1], [x + q * 0.15, y + 0.33, wheel[2] + 0.03]], 0.042, { ...M, n: 5, seg: 6 });
}
export function steering(s, x, y, z, near, r = 0.185, tilt = -0.42) { s.geo('rest', new THREE.TorusGeometry(r, 0.016, near ? 6 : 4, near ? 20 : 8), S('plastic'), { mirror: false, at: [x, y, z], rot: [tilt, 0, 0] }); if (near) { s.box('rest', S('plastic'), r * 1.9, 0.045, 0.02, x, y, z, { mirror: false, rot: [tilt, 0, 0] }); s.box('rest', S('plastic'), 0.13, 0.12, 0.035, x, y, z, { mirror: false, rot: [tilt, 0, 0], r: 0.015 }); } }

/** Арка: губа за вирізом і темна ніша. V, edge – край вирізу; zw, yw, r – центр і радіус; depth – глибина до xi */
export function archWell(s, V, edge, zw, yw, r, xi, near, { lip = 0.022, col = 'well' } = {}) {
  s.wall('paint', V, edge, v => [v[0] - lip, v[1], v[2]], { col: [1, 1, 1], k: 0.4, seam: 0.3, dust: 0.25 }); const n = near ? 12 : 7, a0 = -0.35, a1 = Math.PI + 0.35;
  // ніша починається точно там, де в цьому місці скінчилася губа: інакше крізь щілину видно небо
  const rimX = a => { let b = 9, x = 0.8; for (const [i] of edge) { let d = Math.abs(Math.atan2(V[i][1] - yw, V[i][2] - zw) - a); d = Math.min(d, Math.abs(d - 2 * Math.PI)); if (d < b) { b = d; x = V[i][0]; } } return x - lip + 0.006; }, X = Array.from({ length: n + 1 }, (_, i) => rimX(lerp(a0, a1, i / n)));
  const R = r + 0.004, st = S(col), pt = (i, x) => { const a = lerp(a0, a1, i / n); return [x, Math.max(0.12, yw + Math.sin(a) * R), zw + Math.cos(a) * R]; };
  for (let i = 0; i < n; i++) { s.quad('rest', [pt(i, X[i]), pt(i, xi), pt(i + 1, xi), pt(i + 1, X[i + 1])], st, {}); s.quad('rest', [[xi, yw, zw], pt(i + 1, xi), pt(i, xi), [xi, yw, zw]], st, { n: [1, 0, 0] }); }
}
export { S as style, GLASS };
