// Бортовий напівпричіп 13,6 м. Початок координат – земля під шворнем, назад +Z.
import * as THREE from 'three';
import { DIM } from '../config.js';
import { LAMP } from './kit.js';
import { COLORS, fender, decal } from './tractor.js';
import { DECAL } from './decals.js';
import { board, headboard, tailLamp } from './outside.js';

const T = DIM.tr, F = T.floorY, Z0 = -T.front, Z1 = T.rear;
/** Кузов: рама, підлога, борти, передня стінка. Гойдається на підвісці. */
export function buildTrailerBody(kit, hi) {
  const C = COLORS, L = Z1 - Z0, mid = (Z0 + Z1) / 2, PI = Math.PI; kit.zone = 1;
  kit.box('wood', 0xffffff, 2.42, 0.03, L - 0.1, 0, F - 0.015, mid, { uvScale: 1 });
  for (const m of [-1, 1]) {
    // двотаври рами: низькі над сідлом, високі позаду
    kit.box('dark', C.frame, 0.014, 0.42, 9.6, m * 0.55, 0.98, 7.1); kit.box('dark', C.frame, 0.14, 0.018, 9.6, m * 0.55, 0.77, 7.1); kit.box('dark', C.frame, 0.014, 0.12, 4.0, m * 0.55, 1.17, 0.4); kit.box('dark', C.frame, 0.14, 0.018, 4.0, m * 0.55, 1.12, 0.4);
    kit.extrude('dark', C.frame, [[1.6, 1.12], [2.4, 1.12], [2.4, 0.77], [2.2, 0.79]], 0.014, { at: [m * 0.55, 0, 0], rot: [0, -PI / 2, 0] });
    // зовнішня обв'язка, стрічка, гаки для ременів
    kit.rbox('dark', C.mid, 0.05, 0.16, L, 0.012, m * 1.25, F - 0.07, mid); for (let i = 0; i < 6; i++) decal(kit, DECAL.tape, 1.7, 0.05, [m * 1.2765, F - 0.07, Z0 + 1.35 + i * 2.18], [0, m * PI / 2, 0]);
    // чотири секції бортів, стояки, замки
    const n = 4, w = (L - 0.12) / n;
    for (let i = 0; i < n; i++) {
      const z = Z0 + 0.06 + w * (i + 0.5); board(kit, new THREE.Matrix4().makeRotationY(m * PI / 2).setPosition(m * 1.258, F + 0.012, z), w - 0.115, 3 + i * 7 + (m > 0 ? 40 : 0));
    }
    for (let i = 0; i <= n; i++) { const z = Z0 + 0.06 + w * i; kit.rbox('dark', C.mid, 0.06, 0.64, 0.09, 0.012, m * 1.24, F + 0.30, z); if (i === n || i === 0) continue; kit.rbox('metal', C.steel, 0.045, 0.5, 0.05, 0.01, m * 1.24, F + 0.86, z); }
    // опорні «лапи», бічний захист, ящик, повторювачі
    kit.rbox('dark', C.mid, 0.13, 0.72, 0.13, 0.015, m * 0.78, 0.82, 2.35); kit.rbox('metal', C.steel, 0.1, 0.22, 0.1, 0.01, m * 0.78, 0.42, 2.35); kit.cyl('dark', C.frame, 0.14, 0.03, 'y', m * 0.78, 0.31, 2.35, { seg: 12 });
    for (const y of [0.56, 0.86]) kit.rbox('metal', C.alu, 0.03, 0.12, 2.3, 0.012, m * 1.2, y, 4.35); for (const z of [3.35, 5.3]) kit.box('dark', C.frame, 0.03, 0.62, 0.06, m * 1.17, 0.86, z);
    for (let i = 0; i < 5; i++) kit.rbox('lamp', 0xffa53a, 0.018, 0.035, 0.09, 0.008, m * 1.28, F - 0.13, Z0 + 0.9 + i * 2.9, { lamp: LAMP.marker });
    // ліхтарі
    tailLamp(kit, m * 0.88, 0.985, Z1 + 0.002, 0.66, 0.175, [[m * 0.250, 0.13, 0xff8a10, m < 0 ? LAMP.left : LAMP.right], [m * 0.115, 0.13, 0xff2a18, LAMP.tail], [m * -0.020, 0.13, 0xff2a18, LAMP.brake], [m * -0.150, 0.12, 0xff2a18, LAMP.tail], [m * -0.250, 0.07, 0xf4f6ff, LAMP.reverse]]);
    decal(kit, DECAL.chevron, 0.62, 0.11, [m * 0.88, 0.80, Z1 + 0.012]); kit.box('dark', C.black, 0.64, 0.13, 0.02, m * 0.88, 0.80, Z1 - 0.002);
  }
  for (let i = 0; i < 22; i++) kit.box('dark', C.frame, 2.44, 0.08, 0.05, 0, F - 0.07, Z0 + 0.35 + i * 0.6);
  kit.rbox('dark', C.mid, 2.5, 0.16, 0.06, 0.012, 0, F - 0.07, Z1 - 0.03); kit.rbox('dark', C.mid, 2.5, 0.16, 0.06, 0.012, 0, F - 0.07, Z0 + 0.03);
  // задній борт, захисна балка, номер
  board(kit, new THREE.Matrix4().makeTranslation(0, F + 0.012, Z1 - 0.022), 2.408, 91); for (const x of [-0.8, 0, 0.8]) decal(kit, DECAL.tape, 0.78, 0.05, [x, F - 0.07, Z1 + 0.002]);
  kit.rbox('metal', C.alu, 2.3, 0.12, 0.08, 0.02, 0, 0.55, Z1 - 0.12); for (const m of [-1, 1]) kit.box('dark', C.frame, 0.06, 0.42, 0.06, m * 0.55, 0.74, Z1 - 0.12); decal(kit, DECAL.plate, 0.52, 0.112, [0, 0.98, Z1 + 0.012]); kit.box('dark', C.black, 0.56, 0.15, 0.02, 0, 0.98, Z1 - 0.002);
  // передня стінка з ребрами
  headboard(kit, F, Z0);
  decal(kit, DECAL.load, 0.4, 0.27, [-1.2765, F + 0.32, Z0 + 1.0].map((v, i) => (i === 0 ? -1.279 : v)), [0, -PI / 2, 0]); kit.cyl('dark', 0x2a2723, 0.045, 0.09, 'y', 0, 1.1, 0, { seg: 12 }); kit.rbox('dark', C.frame, 1.1, 0.03, 1.4, 0.008, 0, 1.13, 0.1);
  // ящик з інструментом і запаска
  kit.rbox('dark', C.dark, 0.55, 0.42, 0.75, 0.03, 0.85, 0.62, 5.95 - 0.6 - 2.45); kit.add('dark', new THREE.TorusGeometry(0.36, 0.13, 8, 20).rotateX(PI / 2), 0x18191a, { at: [0, 0.62, 4.4] });
  if (hi) for (const m of [-1, 1]) for (let i = 0; i < 24; i++) kit.add('metal', new THREE.TorusGeometry(0.02, 0.005, 4, 8), C.steel, { at: [m * 1.2, F + 0.004, Z0 + 0.4 + i * 0.56], rot: [PI / 2, 0, 0] });
  kit.zone = 0;
}
/** Осі, ресори й крила: лишаються на рівні землі. */
export function buildTrailerRunning(kit) {
  const C = COLORS, PI = Math.PI; kit.zone = 1;
  for (const k of [-1, 0, 1]) {
    const z = T.axle + k * T.axleStep; kit.cyl('dark', C.frame, 0.065, 1.9, 'x', 0, 0.5, z, { seg: 10 });
    for (const m of [-1, 1]) { kit.rbox('dark', C.frame, 0.1, 0.09, 0.75, 0.015, m * 0.55, 0.6, z - 0.22, { rot: [-0.18, 0, 0] }); for (let q = 0; q < 2; q++) kit.add('dark', new THREE.TorusGeometry(0.1, 0.045, 6, 14).rotateX(PI / 2), C.black, { at: [m * 0.55, 0.62 + q * 0.07, z + 0.3] }); kit.cyl('dark', C.mid, 0.2, 0.16, 'x', m * 0.72, 0.5, z, { seg: 16 }); fender(kit, 'dark', C.dark, 0.56, 0.45, PI - 0.45, 0.42, m * 1.04, 0.5, z, 0.018, 8); }
  }
  for (const m of [-1, 1]) kit.rbox('dark', C.black, 0.42, 0.44, 0.014, 0.004, m * 1.04, 0.42, T.axle + T.axleStep + 0.72); for (const m of [-1, 1]) for (let i = 0; i < 6; i++) kit.rbox('dark', C.dark, 0.36, 0.012, 0.010, 0.004, m * 1.04, 0.26 + i * 0.055, T.axle + T.axleStep + 0.731);
  kit.zone = 0;
}
