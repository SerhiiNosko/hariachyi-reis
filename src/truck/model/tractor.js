// Тягач зовні. Власний дизайн, без марок. Початок координат – земля під задньою віссю, вперед −Z.
import * as THREE from 'three';
import { DIM } from '../config.js';
import { LAMP } from './kit.js';
import { headlamp, grille, bumper, fairing, backWall, tailLamp, HOLE } from './outside.js';
import { DECAL } from './decals.js';
import { loft, ring, patch, onSurface, sideS, surface, stationPoint } from './shape.js';

export const COLORS = { body: 0x123f7a, accent: 0xe9e2d2, amber: 0xffa21f, dark: 0x1b1d20, mid: 0x34383c, alu: 0xc9cdd0, steel: 0x8b9094, frame: 0x24272b, black: 0x0c0d0e };
export const MIRROR_YAW = 0.3, MIRROR_Z = -4.79;
export const WIN = { ws0: 1.74, ws1: 2.93, wsC: 0.75, sw0: 1.84, sw1: 2.76, zA: -4.66, zB: -3.34 };
export const ROWS = [1.12, 1.3, 1.5, 1.74, 1.84, 2.05, 2.3, 2.55, 2.76, 2.93, 3.03, 3.12, 3.22, 3.32, 3.42, 3.5, 3.58, 3.64, 3.69, 3.73, 3.75];
const f = v => ({ k: 'f', v }), c = v => ({ k: 'c', v }), s = v => ({ k: 's', v }), r = v => ({ k: 'r', v }), b = v => ({ k: 'b', v });
export const STATIONS = ring([f(0), f(0.25), f(0.5), f(0.75), f(1), c(0.12), c(0.25), c(0.38), c(0.5), c(0.62), c(0.75), c(0.88), c(1), s(WIN.zA), s(-4.4), s(-4.0), s(-3.62), s(WIN.zB), s(-3.2), s(-3.0), r(0), r(0.5), r(1), b(0.33), b(0.66), b(1)]);

/** Що це за клітинка оболонки: лобове скло, бокове скло чи кузов. */
export function cellOf(i, j, rows = ROWS) {
  const a = STATIONS[i], q = STATIONS[(i + 1) % STATIONS.length], y0 = rows[j], y1 = rows[j + 1]; if (y1 === undefined) return 'paint';
  const front = x => x.k === 'f' || (x.k === 'c' && x.v <= WIN.wsC + 1e-6), side = x => x.k === 's' && x.v >= WIN.zA - 1e-6 && x.v <= WIN.zB + 1e-6;
  if (y0 >= WIN.ws0 - 1e-6 && y1 <= WIN.ws1 + 1e-6 && front(a) && front(q)) return 'glass';
  if (y0 >= WIN.sw0 - 1e-6 && y1 <= WIN.sw1 + 1e-6 && side(a) && side(q)) return 'glass';
  return 'paint';
}

/** Плоска наклейка з атласу (див. decals.js). */
export function decal(kit, reg, w, h, at, rot = [0, 0, 0]) { const g = new THREE.PlaneGeometry(w, h), u = g.attributes.uv; for (let i = 0; i < 4; i++) u.setXY(i, reg[0] + u.getX(i) * (reg[2] - reg[0]), reg[1] + u.getY(i) * (reg[3] - reg[1])); kit.add('decal', g, 0xffffff, { at, rot, uv: 'keep' }); }

const arc = (R, a0, a1, n) => Array.from({ length: n + 1 }, (_, i) => { const a = a0 + (a1 - a0) * i / n; return [R * Math.cos(a), R * Math.sin(a)]; });
/** Крило: смуга товщиною t по дузі радіуса R, ширина w уздовж x. */
export function fender(kit, key, color, R, a0, a1, w, x, y, z, t = 0.03, n = 12) { const pts = [...arc(R + t, a0, a1, n), ...arc(R, a1, a0, n)]; kit.extrude(key, color, pts, w, { at: [x, y, z], rot: [0, Math.PI / 2, 0], bevel: 0.006 }); }

export function buildCab(kit, hi) {
  const C = COLORS, V = new THREE.Vector3(), PI = Math.PI;
  const g = loft(ROWS, STATIONS, { cap: true, cls: (i, j) => cellOf(i, j) }); kit.add('paint', g.paint, C.body); kit.add('glass', g.glass, 0xffffff);
  // чорна рамка й гумовий ущільнювач лобового скла
  const wsS = y => { const a = stationPoint(y, { k: 'c', v: WIN.wsC }, V), q = []; q.push(a.x, a.z); return q; };
  const edge = y => { let lo = 0.6, hiS = 1.6; const [x] = wsS(y); for (let k = 0; k < 24; k++) { const m = (lo + hiS) / 2; surface(y, m, 0, V); if (V.x < x) lo = m; else hiS = m; } return lo; };
  const e0 = edge(WIN.ws0), e1 = edge(WIN.ws1), pts = [], N = 10;
  for (let i = 0; i <= N; i++) pts.push([-e0 + 2 * e0 * i / N, WIN.ws0]); for (let i = 1; i < 6; i++) { const y = WIN.ws0 + (WIN.ws1 - WIN.ws0) * i / 6; pts.push([edge(y), y]); } for (let i = 0; i <= N; i++) pts.push([e1 - 2 * e1 * i / N, WIN.ws1]); for (let i = 5; i > 0; i--) { const y = WIN.ws0 + (WIN.ws1 - WIN.ws0) * i / 6; pts.push([-edge(y), y]); }
  kit.tube('dark', C.black, onSurface(pts, 0.002), 0.013, { closed: true, n: 90, seg: 5, tension: 0.1 });
  for (const m of [-1, 1]) {
    const q = (z, y) => [m * sideS(z, y), y], w = WIN, seal = [q(w.zA + 0.005, w.sw0), q(-4.1, w.sw0), q(w.zB, w.sw0), q(w.zB, 2.3), q(w.zB, w.sw1), q(-4.0, w.sw1), q(-4.6, w.sw1), q(-4.64, 2.3)];
    kit.tube('dark', C.black, onSurface(seal, 0.002), 0.012, { closed: true, n: 60, seg: 5, tension: 0.05 });
    // шов дверей, ручка, поріг
    kit.tube('dark', C.black, onSurface([q(-4.7, 1.8), q(-4.7, 1.5), q(-4.68, 1.17), q(-3.9, 1.16), q(-3.24, 1.17), q(-3.24, 1.9), q(-3.24, 2.82), q(-4.0, 2.83), q(-4.56, 2.83)], 0), 0.0055, { n: 60, seg: 4, tension: 0.05 });
    kit.rbox('dark', C.black, 0.02, 0.09, 0.24, 0.02, m * 1.252, 1.62, -3.44); kit.rbox('metal', C.alu, 0.022, 0.028, 0.2, 0.01, m * 1.268, 1.63, -3.44);
    // біла стріла по борту: від переднього кута вгору до задньої стінки
    const p = (z0, z1, y0, y1, col, key = 'paint', off = 0.004) => kit.add(key, patch({ s0: m * sideS(z0, 1.6), s1: m * sideS(z1, 1.6), y0, y1, off, th: 0.008, ns: 14, ny: 1 }), col);
    p(-4.66, -2.94, t => 1.2 + 0.28 * t * t, t => 1.27 + 0.42 * t * t, C.accent); p(-4.66, -2.94, t => 1.285 + 0.43 * t * t, t => 1.305 + 0.46 * t * t, C.amber);
    // габаритний повторювач повороту й ліхтар на даху
    kit.add('lamp', patch({ s0: m * 1.33, s1: m * 1.42, y0: 1.55, y1: 1.6, off: 0.014, th: 0.02, ns: 3 }), 0xff8a10, { lamp: m < 0 ? LAMP.left : LAMP.right });
    // дзеркала: кронштейни й корпуси
    kit.tube('dark', C.dark, [[m * 1.19, 2.74, -4.70], [m * 1.36, 2.77, -4.80], [m * 1.48, 2.75, -4.81], [m * 1.49, 2.66, -4.81]], 0.02, { n: 14, seg: 6 }); kit.tube('dark', C.dark, [[m * 1.24, 1.84, -4.72], [m * 1.38, 1.82, -4.80], [m * 1.48, 1.85, -4.81], [m * 1.49, 1.95, -4.81]], 0.02, { n: 14, seg: 6 });
    kit.rbox('paint', C.body, 0.25, 0.80, 0.13, 0.055, m * 1.49, 2.31, MIRROR_Z, { seg: hi ? 3 : 1, rot: [0, -m * MIRROR_YAW, 0] }); kit.rbox('dark', C.black, 0.235, 0.77, 0.03, 0.012, m * (1.49 - Math.sin(MIRROR_YAW) * 0.065), 2.31, MIRROR_Z + Math.cos(MIRROR_YAW) * 0.065, { rot: [0, -m * MIRROR_YAW, 0] });
    fairing(kit, m);
  }
  grille(kit);
  // козирок над лобовим склом і габаритні вогні
  const vis = { pos: [], idx: [] }, nV = 18; for (let i = 0; i <= nV; i++) { const q = -1.36 + 2.72 * i / nV, k = 1 - (Math.abs(q) / 1.36) ** 6 * 0.75; surface(3.0, q, -0.01, V); vis.pos.push(V.x, V.y, V.z); surface(2.9, q, 0.27 * k, V); vis.pos.push(V.x, V.y - 0.01, V.z); surface(2.9, q, 0.265 * k, V); vis.pos.push(V.x, V.y - 0.035, V.z); surface(2.97, q, -0.01, V); vis.pos.push(V.x, V.y - 0.03, V.z); }
  for (let i = 0; i < nV; i++) for (let k = 0; k < 3; k++) { const a = i * 4 + k, q = a + 1, d = a + 4, e = d + 1; vis.idx.push(a, d, q, q, d, e); }
  const vg = new THREE.BufferGeometry(); vg.setAttribute('position', new THREE.Float32BufferAttribute(vis.pos, 3)); vg.setIndex(vis.idx); const vn = vg.toNonIndexed(); vn.computeVertexNormals(); kit.add('dark', vn, C.dark);
  for (const x of [-0.95, -0.35, 0, 0.35, 0.95]) { surface(3.09, x, 0.02, V); kit.rbox('lamp', 0xffa53a, 0.1, 0.03, 0.05, 0.012, V.x, V.y, V.z, { lamp: LAMP.marker }); }
  // пневмосигнали на даху, антена, ящик під спальником, хромована лінія під вікном
  for (const x of [-0.62, 0.62]) { const y = 3.685; kit.add('metal', new THREE.CylinderGeometry(0.022, 0.026, 0.42, 12).rotateX(PI / 2), 0xe6e8ea, { at: [x, y, -4.02] }); kit.add('metal', new THREE.CylinderGeometry(0.026, 0.068, 0.13, 16, 1, true).rotateX(PI / 2).rotateY(PI), 0xe6e8ea, { at: [x, y, -4.29] }); kit.add('dark', new THREE.CircleGeometry(0.05, 14).rotateY(PI), C.black, { at: [x, y, -4.30] }); for (const z of [-3.86, -4.14]) kit.box('dark', C.black, 0.03, 0.16, 0.03, x, y - 0.09, z); }
  kit.cyl('dark', C.black, 0.004, 0.9, 'y', -0.86, 3.72, -3.1, { rot: [0.32, 0, 0], seg: 5 });
  for (const m of [-1, 1]) {
    const q = (z, y) => [m * sideS(z, y), y];
    kit.tube('dark', C.black, onSurface([q(-3.12, 1.2), q(-3.12, 1.66), q(-2.93, 1.66), q(-2.93, 1.2), q(-3.12, 1.2)], 0), 0.005, { n: 40, seg: 4, tension: 0 }); kit.rbox('metal', C.alu, 0.012, 0.05, 0.03, 0.005, m * 1.256, 1.43, -2.965);
    kit.add('metal', patch({ s0: m * sideS(-4.6, 1.79), s1: m * sideS(-3.36, 1.79), y0: 1.785, y1: 1.803, off: 0.008, th: 0.012, ns: 8 }), 0xdfe2e4);
    for (let i = 0; i < 5; i++) kit.box('dark', C.black, 0.006, 0.02, 0.16, m * 1.247, 1.9 + i * 0.05, -3.03);
  }
  backWall(kit);
}

export function buildChassis(kit, hi) {
  const C = COLORS, V = new THREE.Vector3(), L = DIM.wheelbase, PI = Math.PI;
  // бампер – нижній ярус тієї самої поверхні
  const rows = [0.30, 0.36, 0.42, 0.55, 0.70, HOLE.y0, 0.845, HOLE.y1, 1.0, 1.06], half = [f(0), f(0.25), f(0.5), f(HOLE.f), f(1), c(0.12), c(0.25), c(0.38), c(0.5), c(0.62), c(0.75), c(0.88), c(1), s(HOLE.z), s(-4.6), s(-4.36)], st = [...half.slice(1).reverse().map(q => ({ ...q, m: -1 })), ...half.map(q => ({ ...q, m: 1 }))];
  kit.part = 'bumper'; const g = loft(rows, st, { closed: false, cls: (i, j) => { const at = q => (q.k === 'f' ? q.v : q.k === 'c' ? 1 + q.v : 7 + q.v), a = Math.min(at(st[i]), at(st[i + 1])), b = Math.max(at(st[i]), at(st[i + 1])); return rows[j] < 0.54 ? 'dark' : rows[j] >= HOLE.y0 && rows[j + 1] <= HOLE.y1 && a >= HOLE.f && b <= 7 + HOLE.z ? null : 'paint'; } }); kit.add('paint', g.paint, C.body); kit.add('dark', g.dark, C.mid);
  bumper(kit, M => { const g = new THREE.PlaneGeometry(0.52, 0.112), u = g.attributes.uv, q = DECAL.plate; for (let i = 0; i < 4; i++) u.setXY(i, q[0] + u.getX(i) * (q[2] - q[0]), q[1] + u.getY(i) * (q[3] - q[1])); kit.add('decal', g, 0xffffff, { at: [0, 0, 0.0085], parent: M, uv: 'keep' }); });
  kit.part = null;
  // темна вставка в щілині між бампером і кабіною: кабіна гойдається, а рами не видно
  kit.add('dark', patch({ s0: -1.5, s1: 1.5, y0: 0.96, y1: 1.24, off: -0.06, th: 0.01, ns: 20 }), 0x060607);
  for (const m of [-1, 1]) {
    kit.part = 'bumper'; headlamp(kit, m); kit.part = null;
    // підніжки в ніші перед колесом
    kit.box('dark', C.black, 0.06, 0.66, 0.42, m * 1.06, 0.74, -4.56); for (const y of [0.42, 0.74]) { kit.rbox('metal', C.steel, 0.2, 0.025, 0.36, 0.006, m * 1.14, y, -4.55); for (let i = 0; i < 4; i++) kit.box('dark', C.black, 0.16, 0.004, 0.02, m * 1.14, y + 0.014, -4.68 + i * 0.085); }
    // арка переднього колеса, задня накладка кабіни, крила задньої осі
    fender(kit, 'dark', C.dark, 0.60, 0.02, PI - 0.1, 0.36, m * 1.06, 0.5, -L, 0.035); kit.rbox('dark', C.dark, 0.3, 0.62, 0.05, 0.02, m * 1.08, 0.72, -3.04);
    fender(kit, 'dark', C.dark, 0.585, 0.35, PI - 0.35, 0.64, m * 0.94, 0.5, 0, 0.022); kit.rbox('dark', C.black, 0.6, 0.42, 0.014, 0.004, m * 0.94, 0.40, 0.70);
    // задні ліхтарі тягача
    tailLamp(kit, m * 0.93, 0.98, 0.955, 0.46, 0.135, [[m * 0.150, 0.11, 0xff8a10, m < 0 ? LAMP.left : LAMP.right], [m * 0.035, 0.115, 0xff2a18, LAMP.tail], [m * -0.080, 0.110, 0xff2a18, LAMP.brake], [m * -0.170, 0.065, 0xf4f6ff, LAMP.reverse]]);
    // лонжерони
    kit.box('dark', C.frame, 0.012, 0.27, 5.5, m * 0.42, 0.95, -1.82); for (const y of [0.82, 1.08]) kit.box('dark', C.frame, 0.075, 0.012, 5.5, m * 0.385, y, -1.82);
    if (hi) for (let i = 0; i < 26; i++) kit.cyl('metal', C.steel, 0.011, 0.02, 'x', m * 0.432, i & 1 ? 0.88 : 1.02, -2.6 + i * 0.13, { seg: 6 });
    // пневмобалони й амортизатори задньої осі
    for (const z of [-0.36, 0.36]) { for (let k = 0; k < 3; k++) kit.add('dark', new THREE.TorusGeometry(0.095, 0.035, 6, 14).rotateX(PI / 2), C.black, { at: [m * 0.52, 0.62 + k * 0.055, z] }); }
    kit.cyl('metal', C.steel, 0.026, 0.42, 'y', m * 0.6, 0.72, -0.2, { rot: [0.25, 0, 0], seg: 8 });
  }
  // бак (ліворуч) з алюмінію, хомути, кришка; праворуч – акумулятори й ресивери
  kit.rbox('metal', C.alu, 0.6, 0.62, 1.42, 0.13, -0.9, 0.68, -1.92, { seg: hi ? 4 : 2 }); for (const z of [-2.35, -1.5]) kit.rbox('dark', C.black, 0.62, 0.64, 0.045, 0.13, -0.9, 0.68, z, { seg: 2 }); kit.cyl('dark', C.black, 0.055, 0.05, 'y', -1.05, 1.0, -2.05); kit.rbox('metal', C.alu, 0.3, 0.02, 1.3, 0.008, -1.02, 1.0, -1.92);
  kit.rbox('dark', C.dark, 0.56, 0.5, 0.7, 0.05, 0.92, 0.72, -2.26); kit.rbox('dark', C.mid, 0.02, 0.4, 0.6, 0.008, 1.205, 0.72, -2.26); for (let i = 0; i < 5; i++) kit.rbox('dark', C.mid, 0.012, 0.022, 0.54, 0.005, 1.218, 0.58 + i * 0.07, -2.26); for (const z of [-2.44, -2.08]) kit.rbox('metal', C.steel, 0.018, 0.075, 0.032, 0.006, 1.220, 0.905, z); for (const [y, z] of [[0.84, -1.5], [0.56, -1.5]]) { kit.cyl('metal', C.steel, 0.115, 0.72, 'z', 0.94, y, z, { seg: 18 }); for (const e of [-1, 1]) kit.add('metal', new THREE.SphereGeometry(0.115, 14, 5, 0, PI * 2, 0, PI / 2).rotateX(e * PI / 2).scale(1, 1, 0.4), C.steel, { at: [0.94, y, z + e * 0.36] }); }
  // місток, сідло, карданний вал, міст, глушник
  kit.rbox('metal', C.steel, 1.5, 0.02, 1.0, 0.006, 0, 1.125, -2.15); for (let i = 0; i < 9; i++) kit.box('dark', C.frame, 1.42, 0.004, 0.02, 0, 1.137, -2.58 + i * 0.105);
  const fw = new THREE.Shape(); fw.moveTo(-0.46, -0.38); fw.lineTo(0.46, -0.38); fw.lineTo(0.5, 0); fw.lineTo(0.4, 0.42); fw.lineTo(0.16, 0.48); fw.lineTo(0.06, 0.12); fw.absarc(0, 0.02, 0.075, 0.6, PI - 0.6, true); fw.lineTo(-0.16, 0.48); fw.lineTo(-0.4, 0.42); fw.lineTo(-0.5, 0); fw.closePath();
  kit.add('dark', new THREE.ExtrudeGeometry(fw, { depth: 0.05, bevelEnabled: true, bevelSize: 0.008, bevelThickness: 0.008, bevelSegments: 1, curveSegments: 8 }).rotateX(PI / 2), 0x2c2a26, { at: [0, 1.235, -DIM.hitch] }); for (const m of [-1, 1]) kit.rbox('dark', C.frame, 0.09, 0.12, 0.5, 0.01, m * 0.42, 1.12, -DIM.hitch);
  kit.cyl('dark', C.frame, 0.055, 3.0, 'z', 0, 0.66, -1.7, { seg: 10 }); kit.add('dark', new THREE.SphereGeometry(0.2, 14, 10), C.frame, { at: [0, 0.52, 0], scale: [1, 1, 1.1] }); kit.cyl('dark', C.frame, 0.075, 1.7, 'x', 0, 0.5, 0, { seg: 10 }); kit.cyl('dark', C.frame, 0.06, 1.8, 'x', 0, 0.44, -L, { seg: 8 });
  kit.rbox('dark', C.frame, 0.86, 0.62, 1.25, 0.08, 0, 0.92, -3.9); kit.cyl('metal', C.steel, 0.15, 0.62, 'x', 0.7, 0.5, -3.02, { seg: 14 });
  kit.box('dark', C.frame, 0.86, 0.2, 0.05, 0, 0.95, 0.9); kit.cyl('metal', C.steel, 0.03, 0.12, 'y', 0, 1.02, 0.95, { seg: 8 });
  return { headY: 0.86, headZ: -5.1, headX: 0.95 };
}
