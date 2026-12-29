// Берег у Світловодську: пірс зі швелерів, які привіз гравець, і Олин човен «Порожняк». Усе кодом, кольори у вершинах, атрибути ті самі, що в mill.js: position, normal, color, glow.
// Система координат: 0 – край води на осі пірса, y = 0 – настил, вода на висоті WATER. Пірс іде у воду в бік −Z на len, а сушею в бік +Z – на back, доки пологий берег не підніметься до настилу. Човен стоїть праворуч (+X), кормою до берега.
// Стани, як у logic.js shoreOf: 0 – нічого; 1 – пірс, човен під брезентом; 2 – човен синій, щогли ще немає; 3 – щогла, вітрило, напис на кормі, стіл із чашками.
import * as THREE from 'three';
import { maker, lin } from './mill.js';
export const STAGES = 4, WATER = -0.9, PIER = { len: 17, back: 10, w: 2.6 }, MOOR = { x: 2.75, z: -13.6 };   // MOOR – середина човна: ніс урівень із кінцем пірса, а корма там, де під стерном досить води
const rgb = (r, g, b) => [lin(r), lin(g), lin(b)], C = {
  wood: rgb(0.7, 0.6, 0.46), teak: rgb(0.66, 0.49, 0.32), steel: rgb(0.36, 0.45, 0.52), dark: rgb(0.16, 0.17, 0.19), blue: rgb(0.13, 0.35, 0.63), old: rgb(0.55, 0.58, 0.57), white: rgb(0.93, 0.93, 0.9), sail: rgb(0.96, 0.95, 0.9), seam: rgb(0.8, 0.8, 0.77),
  tarp: rgb(0.43, 0.47, 0.36), rope: rgb(0.78, 0.7, 0.53), alu: rgb(0.76, 0.78, 0.8), red: rgb(0.62, 0.17, 0.13), glass: rgb(0.2, 0.26, 0.3), cup: rgb(0.88, 0.89, 0.86), coffee: rgb(0.2, 0.12, 0.07)
};
const mix = (a, b, t) => a.map((v, i) => v + (b[i] - v) * t), both = (m, a, b, c, d, col) => { m.quad(a, b, c, d, col); m.quad(d, c, b, a, col); };

/** Швелер від p до q уздовж Z: стінка й дві полиці */
const channel = (m, x, y, z0, z1, dir) => { m.box(x, y - 0.16, (z0 + z1) / 2, 0.014, 0.16, Math.abs(z1 - z0), C.steel); for (const h of [-0.16, -0.014]) m.box(x + dir * 0.035, y + h, (z0 + z1) / 2, 0.07, 0.014, Math.abs(z1 - z0), C.steel); };
export function buildPier(stage, detail = 'hi') {
  const lo = detail === 'lo', m = maker(5153), { len, back, w } = PIER, all = len + back, n = lo ? 18 : 110, third = Math.round(n * (back / all)) + 2; if (stage < 1) return m.done();
  for (let i = 0; i < n; i++) { const wob = !lo && i === third ? 0.02 : 0, z = back - (i + 0.5) * all / n; m.beam([-w / 2, -0.03 + wob, z], [w / 2, -0.03 - wob * 0.6, z], all / n - 0.014, 0.05, m.tint(C.wood, 0.13)); }   // третя дошка над водою лежить трохи криво
  for (const s of [-1, 1]) channel(m, s * (w / 2 - 0.2), -0.055, back - 0.4, -len, -s); if (!lo) channel(m, 0, -0.055, back - 0.4, -len, 1);
  for (let z = 7.4; z >= -len; z -= 3.2) { for (const s of [-1, 1]) { m.box(s * (w / 2 - 0.12), WATER - 1.6, z, 0.16, -WATER + 1.5, 0.16, C.steel); if (!lo && z < 0) m.box(s * (w / 2 - 0.12), WATER - 0.12, z, 0.166, 0.3, 0.166, m.tint(C.dark)); } m.box(0, -0.33, z, w - 0.2, 0.12, 0.07, C.steel); if (!lo && z < 0) m.beam([-w / 2 + 0.12, -0.35, z], [w / 2 - 0.12, WATER - 0.2, z], 0.05, 0.05, C.steel); }
  if (!lo) {
    for (const z of [4, 0.8, -3].map(d => MOOR.z + d)) { m.turn([w / 2 - 0.13, 0, z], [w / 2 - 0.13, 0.28, z], [[0, 0.07], [0.7, 0.06], [0.75, 0.1], [1, 0.09], [1, 0]], 10, C.dark); }   // кнехти
    for (const z of [3, -0.2, -2.8].map(d => MOOR.z + d)) m.turn([w / 2 + 0.09, -0.62, z], [w / 2 + 0.09, -0.12, z], [[0, 0.02], [0.15, 0.09], [0.85, 0.09], [1, 0.02]], 9, C.white);   // кранці
    m.box(w / 2 + 0.17, -0.34, MOOR.z + 1.5, 0.32, 0.03, 0.95, m.tint(C.wood)); for (const z of [MOOR.z + 1.1, MOOR.z + 1.9]) m.beam([w / 2 - 0.02, -0.36, z], [w / 2 + 0.33, -0.36, z], 0.06, 0.05, C.steel);   // сходинка з пробних метрів
    m.turn([-w / 2 + 0.3, 0, -15.6], [-w / 2 + 0.3, 0.07, -15.6], [[0, 0.1], [0, 0.26], [1, 0.24], [1, 0.1]], 16, C.rope);
  }
  if (stage >= 3) table(m, [-0.35, 0, -13.7], lo);
  return m.done();
}
/** Стіл, дві лави, чотири чашки й кавник */
function table(m, [x, y, z], lo) {
  for (let i = 0; i < 4; i++) m.box(x - 0.3 + i * 0.2, y + 0.72, z, 0.19, 0.045, 1.8, m.tint(C.teak)); for (const s of [-1, 1]) { m.box(x, y, z + s * 0.7, 0.62, 0.72, 0.08, m.tint(C.teak)); m.box(x + s * 0.68, y + 0.42, z, 0.28, 0.045, 1.7, m.tint(C.teak)); for (const k of [-1, 1]) m.box(x + s * 0.68, y, z + k * 0.6, 0.24, 0.42, 0.07, m.tint(C.teak)); }
  if (lo) return; for (const [a, b] of [[-0.2, -0.5], [0.2, -0.35], [-0.2, 0.3], [0.21, 0.5]]) { m.turn([x + a, y + 0.765, z + b], [x + a, y + 0.855, z + b], [[0, 0], [0, 0.03], [1, 0.042], [1, 0.035], [0.75, 0.033], [0.75, 0]], 12, C.cup); m.turn([x + a, y + 0.83, z + b], [x + a, y + 0.834, z + b], [[0, 0.033], [1, 0.033], [1, 0]], 12, C.coffee); }
  m.turn([x, y + 0.765, z], [x, y + 1, z], [[0, 0], [0, 0.075], [0.55, 0.06], [0.8, 0.045], [1, 0.05], [1, 0]], 14, C.blue); m.beam([x + 0.05, y + 0.9, z], [x + 0.13, y + 0.97, z], 0.02, 0.02, C.blue);
}

// ---------- човен: довжина 6,8 м, ширина 2,3 м; у власних координатах ніс дивиться в −Z, y = 0 – вода ----------
const LEN = 6.8, half = t => 1.15 * Math.min(1, 0.78 + 0.9 * t) * Math.pow(Math.max(0, 1 - Math.pow(t, 2.6)), 0.62), sheer = t => 0.72 + 0.1 * (1 - t) * (1 - t) + 0.3 * t * t, keel = t => -0.42 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.12 + 0.86 * t)), 0.7) + 0.25 * Math.pow(t, 6), zOf = t => LEN / 2 - t * LEN;
/** Точка обводу: t – від корми до носа, u – від кіля 0 до борту 1, s – бік. Ряди 0,06 і 0,14 м лежать рівно по воді: це межі білої смуги */
const LINES = [0.06, 0.14], hullAt = (t, u, s, out = 0) => { const y = keel(t) + (sheer(t) - keel(t)) * u, k = Math.max(0, Math.min(1, u)), x = half(t) * Math.pow(1 - Math.pow(1 - k, 2.4), 0.62); return [s * (x + out), y, zOf(t)]; };
/** Ряди обводу в перерізі t: від кіля через ватерлінію до борту */
const rowsAt = (t, lo) => { const at = y => (y - keel(t)) / (sheer(t) - keel(t)), [a, b] = LINES.map(y => Math.max(0.02, at(y))), up = lo ? [1] : [0.2, 0.42, 0.66, 0.84, 1].map(k => b + (1 - b) * k); return [0, ...(lo ? [] : [a * 0.3, a * 0.65]), a, b, ...up]; };
/** Літери напису рисками на полі 1 × 1,4 */
const FONT = { П: [[0, 0, 0, 1.4], [0, 1.4, 1, 1.4], [1, 1.4, 1, 0]], О: [[0.25, 0, 0, 0.3], [0, 0.3, 0, 1.1], [0, 1.1, 0.25, 1.4], [0.25, 1.4, 0.75, 1.4], [0.75, 1.4, 1, 1.1], [1, 1.1, 1, 0.3], [1, 0.3, 0.75, 0], [0.75, 0, 0.25, 0]], Р: [[0, 0, 0, 1.4], [0, 1.4, 0.75, 1.4], [0.75, 1.4, 1, 1.2], [1, 1.2, 1, 0.85], [1, 0.85, 0.75, 0.65], [0.75, 0.65, 0, 0.65]],
  Ж: [[0.5, 0, 0.5, 1.4], [0, 0, 0.5, 0.7], [1, 0, 0.5, 0.7], [0, 1.4, 0.5, 0.7], [1, 1.4, 0.5, 0.7]], Н: [[0, 0, 0, 1.4], [1, 0, 1, 1.4], [0, 0.7, 1, 0.7]], Я: [[1, 0, 1, 1.4], [1, 1.4, 0.25, 1.4], [0.25, 1.4, 0, 1.2], [0, 1.2, 0, 0.85], [0, 0.85, 0.25, 0.65], [0.25, 0.65, 1, 0.65], [0.5, 0.65, 0, 0]], К: [[0, 0, 0, 1.4], [0, 0.65, 0.95, 1.4], [0.3, 0.85, 1, 0]] };
export const NAME = 'ПОРОЖНЯК';
/** Назва на кормі: дивитися з берега, тобто з +Z */
function letters(m, y, z, size) { const step = 1.5 * size, x0 = -(NAME.length * step - 0.5 * size) / 2; [...NAME].forEach((c, i) => { for (const [a, b, p, q] of FONT[c]) m.beam([x0 + i * step + a * size, y + b * size, z], [x0 + i * step + p * size, y + q * size, z], 0.17 * size, 0.012, C.white, [0, 0, 1]); }); }

export function buildBoat(stage, detail = 'hi') {
  const lo = detail === 'lo', m = maker(8117), nt = lo ? 8 : 26, paint = stage >= 2 ? C.blue : C.old, T = i => Math.min(0.995, i / nt); if (stage < 1) return m.done();
  const wl = lo ? 1 : 3, col = j => (j < wl ? C.red : j === wl ? C.white : stage === 1 ? m.tint(paint, 0.16) : paint), nu = rowsAt(0, lo).length - 1;
  for (let i = 0; i < nt; i++) { const p = rowsAt(T(i), lo), q = rowsAt(T(i + 1), lo); for (const s of [-1, 1]) for (let j = 0; j < nu; j++) { const w = [hullAt(T(i), p[j], s), hullAt(T(i + 1), q[j], s), hullAt(T(i + 1), q[j + 1], s), hullAt(T(i), p[j + 1], s)], k = col(j); s > 0 ? m.quad(...w, k) : m.quad(...w.reverse(), k); } }
  { const p = rowsAt(0, lo); for (let j = 0; j < nu; j++) m.quad(hullAt(0, p[j], -1), hullAt(0, p[j], 1), hullAt(0, p[j + 1], 1), hullAt(0, p[j + 1], -1), col(j)); }   // транець
  if (stage === 1) { tarp(m, lo); return m.done(); }
  const deck = (t0, t1, x0, x1, y0 = 0, col = C.teak) => { for (const s of [-1, 1]) for (let i = 0; i < nt; i++) { const p = T(i), q = T(i + 1), a = Math.max(p, t0), b = Math.min(q, t1); if (b <= a) continue; const f = (t, k) => [s * Math.max(0.005, half(t) * k), sheer(t) - 0.02 + y0, zOf(t)], pts = [f(a, x0), f(a, x1), f(b, x1), f(b, x0)]; s > 0 ? m.quad(...pts, m.tint(col, 0.06)) : m.quad(...pts.reverse(), m.tint(col, 0.06)); } };
  deck(0, 0.06, 0, 0.99); deck(0.06, 0.34, 0.66, 0.99); deck(0.34, 0.995, 0, 0.99);   // палуба, посередині корми – кокпіт
  { const z0 = zOf(0.06), z1 = zOf(0.34), w = 0.66 * half(0.2), y = sheer(0.2) - 0.03, f = 0.22; m.quad([-w, f, z0], [w, f, z0], [w, f, z1], [-w, f, z1], C.teak); for (const q of [[[w, f, z0], [w, y, z0], [w, y, z1], [w, f, z1]], [[-w, f, z1], [-w, y, z1], [-w, y, z0], [-w, f, z0]], [[-w, f, z0], [-w, y, z0], [w, y, z0], [w, f, z0]], [[w, f, z1], [w, y, z1], [-w, y, z1], [-w, f, z1]]]) both(m, ...q, C.white); for (const s of [-1, 1]) m.box(s * (w - 0.17), f, (z0 + z1) / 2, 0.32, 0.26, z0 - z1 - 0.1, m.tint(C.teak)); }
  for (const s of [-1, 1]) for (let i = 0; i < nt; i++) { const a = hullAt(T(i), 1, s, 0.015), b = hullAt(T(i + 1), 1, s, 0.015); m.beam(a, b, 0.05, 0.07, C.teak); }   // привальний брус
  { const z0 = zOf(0.36), z1 = zOf(0.7), y = sheer(0.4) - 0.04, h = 0.36, a = [[-0.68, y, z0], [0.68, y, z0], [0.42, y + 0.06, z1], [-0.42, y + 0.06, z1]], b = [[-0.58, y + h, z0], [0.58, y + h, z0], [0.3875, y + h - 0.05, z1 + 0.35], [-0.3875, y + h - 0.05, z1 + 0.35]]; m.hexa([...a].reverse(), [...b].reverse(), C.white);   // рубка
    if (!lo) { for (const s of [-1, 1]) for (const [k0, k1] of [[0.12, 0.42], [0.52, 0.8]]) { const p = (k, v) => { const q = mix(mix(a[s > 0 ? 1 : 0], a[s > 0 ? 2 : 3], k), mix(b[s > 0 ? 1 : 0], b[s > 0 ? 2 : 3], k), v); q[0] += s * 0.012; return q; }, w = [p(k0, 0.3), p(k1, 0.3), p(k1, 0.78), p(k0, 0.78)]; s > 0 ? m.quad(...w, C.glass) : m.quad(...w.reverse(), C.glass); } m.box(0, y + h - 0.02, (z0 + z1) / 2 + 0.3, 0.5, 0.05, 0.5, C.teak); m.box(0, y - 0.02, z0 + 0.012, 0.5, h - 0.04, 0.02, C.teak); } }
  m.box(0, -0.5, zOf(0) + 0.07, 0.05, 0.68, 0.12, C.teak); m.beam([0, 0.87, zOf(0) + 0.02], [0, 0.98, zOf(0.2)], 0.04, 0.05, C.teak);   // стерно й румпель
  if (!lo) for (const s of [-1, 1]) { m.turn([s * 0.86, sheer(0.25), zOf(0.27)], [s * 0.86, sheer(0.25) + 0.15, zOf(0.27)], [[0, 0.075], [0.3, 0.055], [0.7, 0.055], [0.8, 0.07], [1, 0.07], [1, 0]], 14, C.alu); }   // лебідки
  if (stage >= 3) { rig(m, lo); if (!lo) letters(m, 0.36, zOf(0) + 0.008, 0.125); }
  return m.done();
}
/** Брезент горбом, зі складками, по борту шнур */
function tarp(m, lo) {
  const n = lo ? 8 : 34, k = lo ? 4 : 14, p = (i, j) => { const t = Math.min(0.985, i / n), v = j / k * 2 - 1, w = half(t) + 0.05, fold = lo ? 0 : 0.028 * Math.sin(i * 1.9 + v * 2) * (1 - Math.abs(v) * 0.4) + 0.02 * Math.sin(v * 13 + i * 0.7), ridge = 0.6 * Math.pow(Math.sin(Math.PI * Math.min(1, 0.03 + 0.87 * t)), 0.75); return Math.abs(v) > 0.999 ? [Math.sign(v) * (w + 0.02), sheer(t) - 0.24 + fold, zOf(t)] : [v * w * 1.08, sheer(t) + 0.03 + ridge * (1 - Math.pow(Math.abs(v), 1.35)) + fold, zOf(t)]; };
  for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) m.quad(p(i, j), p(i, j + 1), p(i + 1, j + 1), p(i + 1, j), m.tint(C.tarp, 0.05)); for (let j = 0; j < k; j++) { const f = q => { const a = p(0, q); return [a[0], sheer(0) - 0.27 - (lo ? 0 : 0.035 * Math.sin(q * 2.3)), zOf(0) + 0.05 + (lo ? 0 : 0.03 * Math.sin(q * 1.7))]; }; m.quad(p(0, j + 1), p(0, j), f(j), f(j + 1), m.tint(C.tarp, 0.05)); }
  if (!lo) for (const s of [0, k]) for (let i = 0; i < n; i++) { const a = p(i, s), b = p(i + 1, s); a[1] += 0.05; b[1] += 0.05; a[0] *= 1.01; b[0] *= 1.01; m.beam(a, b, 0.018, 0.018, C.rope); }
}
/** Щогла, гік, грот із ледь помітним пузом, стаксель, ванти */
function rig(m, lo) {
  const zm = zOf(0.6), y0 = 0.95, H = 8.6, top = [0, H, zm], tack = [0, y0 + 0.85, zm + 0.1], clew = [0.42, y0 + 0.8, zm + 2.75]; m.turn([0, 0.6, zm], [0, H + 0.1, zm], [[0, 0.055], [0.7, 0.05], [1, 0.03], [1, 0]], lo ? 6 : 12, C.alu); m.beam([0, y0 + 0.78, zm], [clew[0] * 1.06, clew[1] - 0.06, clew[2] + 0.12], 0.07, 0.09, C.alu);
  const sail = (a, b, c, belly, col) => { const n = lo ? 4 : 12, k = lo ? 2 : 8, at = (i, j) => { const t = i / n, u = j / k, p = mix(mix(a, b, u), c, t), w = belly * Math.sin(Math.PI * Math.min(1, u * 0.92 + 0.04)) * Math.sin(Math.PI * Math.min(0.95, 0.18 + t * 0.8)); p[0] += w; return p; }; for (let i = 0; i < n; i++) for (let j = 0; j < k; j++) both(m, at(i, j), at(i, j + 1), at(i + 1, j + 1), at(i + 1, j), col); if (!lo) for (let i = 3; i < n; i += 3) for (let j = 0; j < k; j++) m.beam(at(i, j), at(i, j + 1), 0.016, 0.022, C.seam, [0, 1, 0]); };
  sail(tack, clew, [0, H - 0.15, zm + 0.09], 0.34, C.sail); sail([0, 1.12, zOf(0.97)], [0.5, 1.2, zm + 0.25], [0, H * 0.82, zm - 0.12], 0.3, C.sail);
  if (lo) return; const wire = (a, b) => m.beam(a, b, 0.012, 0.012, C.dark); wire([0, 1.02, zOf(0.985)], [0, H * 0.84, zm - 0.05]); wire([0, 0.84, zOf(0.01)], top); for (const s of [-1, 1]) { wire([s * half(0.56) * 0.97, sheer(0.56), zOf(0.56)], [0, H * 0.84, zm]); m.beam([0, H * 0.52, zm], [s * 0.45, H * 0.52, zm + 0.05], 0.03, 0.03, C.alu); }
  m.quad([0.005, H - 0.05, zm + 0.03], [0.09, H - 0.1, zm + 0.62], [0.09, H + 0.02, zm + 0.62], [0.005, H + 0.12, zm + 0.03], C.blue); m.quad([0.005, H + 0.12, zm + 0.03], [0.09, H + 0.02, zm + 0.62], [0.09, H - 0.1, zm + 0.62], [0.005, H - 0.05, zm + 0.03], C.blue);   // вимпел
}
/** Перешкоди в тих самих координатах: пірс і стіл стоять над водою, тож досить самого пірса */
export const solids = stage => (stage < 1 ? [] : [{ x: 0, z: (PIER.back - PIER.len) / 2, hw: PIER.w / 2, hl: (PIER.len + PIER.back) / 2, a: 0 }]);

/** Берег для світу. material – матеріал споруд; near – відстань до докладної моделі, м. update(dt, focus): човен ледь погойдується */
export function createShore({ material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8 }), near = 220, stage = 0 } = {}) {
  const object3D = new THREE.Group(), boat = new THREE.Group(), mesh = () => { const m = new THREE.Mesh(new THREE.BufferGeometry(), material); m.castShadow = true; return m; }, hi = [mesh(), mesh()], lo = [mesh(), mesh()]; object3D.name = 'story-shore'; hi[0].receiveShadow = hi[1].receiveShadow = true;
  object3D.add(hi[0], lo[0], boat); boat.add(hi[1], lo[1]); boat.position.set(MOOR.x, WATER, MOOR.z); let now = -1, time = 0;
  const api = {
    object3D, boat, get stage() { return now; },
    /** Стати на берег за картою регіону: pier = { at: [x, z] – край води, dir: [x, z] – від берега до води }, level – висота води */
    place({ at, dir }, level) { object3D.position.set(at[0], level - WATER, at[1]); object3D.rotation.y = Math.atan2(-dir[0], -dir[1]); return api; },
    set(n) { const s = Math.max(0, Math.min(STAGES - 1, n | 0)); if (s === now) return false; now = s; for (const [m, d] of [[hi, 'hi'], [lo, 'lo']]) [buildPier, buildBoat].forEach((f, i) => { m[i].geometry.dispose(); m[i].geometry = f(s, d); }); object3D.visible = s > 0; return true; },
    update(dt, focus) {
      if (!now) return; const d = Math.hypot(object3D.position.x - focus.x, object3D.position.z - focus.z), full = d < near * (hi[0].visible ? 1.06 : 0.94); for (const m of hi) m.visible = full; for (const m of lo) m.visible = !full;
      time += dt; boat.rotation.z = 0.018 * Math.sin(time * 0.9) + 0.008 * Math.sin(time * 1.7); boat.rotation.x = 0.007 * Math.sin(time * 0.7 + 1); boat.position.y = WATER + 0.025 * Math.sin(time * 0.8);
    },
    dispose() { for (const m of [...hi, ...lo]) m.geometry.dispose(); object3D.removeFromParent(); }
  };
  for (const m of lo) m.visible = false; api.set(stage); return api;
}
