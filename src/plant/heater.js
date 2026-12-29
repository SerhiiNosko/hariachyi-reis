// Індукційний нагрівач і пульт: спільні для лінії й власного цеху. Деталі кладемо у пакети викликача: b кидає тінь, d – ні.
import * as THREE from 'three';
import { box, cylC } from './build.js';

const BLUE = 0x34507a, GREY = 0xc9cecd, DARK = 0x272d2f, STEEL = 0xb4bcc0, COPPER = 0xc9774a, X = [0, 0, Math.PI / 2];
/** Довжина шафи з n секціями котушки, м */
export const coilLength = n => 0.17 + 1.44 * n;
/** Осі напрямних під заготовкою: на скільки вони нижче й убік від осі котушки, радіус прутка, м */
const ROD = { y: 0.046, z: 0.024, r: 0.009 };
/** На скільки вісь круглої заготовки радіусом r вища за вісь котушки, коли заготовка лежить на напрямних */
export const restY = r => Math.sqrt((r + ROD.r) ** 2 - ROD.z ** 2) - ROD.y;

/** Прохідний індуктор: шафа живлення, секції мідної котушки, напрямна. Заготовка йде від x0 до x1, y – вісь котушки; faces – з яких боків дверцята (1 – бік +Z) */
export function addInductor(b, d, { x0, x1, y, z, low = false, faces = [1] }) {
  const len = x1 - x0, xc = (x0 + x1) / 2, doors = Math.round(len / 0.77), vents = Math.max(1, doors - 2);
  b.add(box(len + 0.2, 0.72, 0.62, 0.02), 'enamel', BLUE, [xc, 0.42, z]); b.add(box(len + 0.26, 0.08, 0.68, 0.01), 'enamel', DARK, [xc, 0.04, z]); b.add(box(len + 0.24, 0.05, 0.66, 0.01), 'enamel', GREY, [xc, 0.805, z]);
  for (const f of faces) {
    for (let i = 0; i < doors; i++) { const x = x0 + 0.38 + i * 0.77; d.add(box(0.72, 0.6, 0.012, 0.004), 'enamel', 0x3d5c8a, [x, 0.42, z + f * 0.314]); d.add(box(0.02, 0.1, 0.02, 0.003), 'steel', STEEL, [x + 0.3, 0.44, z + f * 0.328]); if (i < vents) for (let k = 0; k < 6; k++) d.add(box(0.36, 0.012, 0.008, 0), 'enamel', DARK, [x, 0.58 - k * 0.03, z + f * 0.322]); }
    d.add(box(0.16, 0.14, 0.004, 0), 'glossy', 0xf0b90b, [x0 + 0.38 + vents * 0.77, 0.52, z + f * 0.322]);
  }
  class Helix extends THREE.Curve { constructor(x0, n, p, r) { super(); Object.assign(this, { x0, n, p, r }); } getPoint(t, o = new THREE.Vector3()) { const a = t * this.n * 6.2832; return o.set(this.x0 + t * this.n * this.p, y + this.r * Math.cos(a), z + this.r * Math.sin(a)); } }
  const turns = 18, pitch = 0.066, plate = () => { const q = new THREE.Shape([[-0.17, -0.17], [0.17, -0.17], [0.17, 0.17], [-0.17, 0.17]].map(v => new THREE.Vector2(...v))), h = new THREE.Path(); h.absarc(0, 0.02, 0.066, 0, Math.PI * 2); q.holes.push(h); return new THREE.ExtrudeGeometry(q, { depth: 0.035, bevelEnabled: false, curveSegments: 18 }).rotateY(Math.PI / 2).translate(-0.0175, 0, 0); };
  for (let s0 = x0 + 0.28; s0 + turns * pitch < x1; s0 += 1.44) {
    d.add(new THREE.TubeGeometry(new Helix(s0, turns, pitch, 0.105), turns * (low ? 12 : 20), 0.0135, low ? 5 : 8), 'steel', COPPER); const L = turns * pitch;
    for (const x of [s0 - 0.05, s0 + L + 0.05]) b.add(plate(), 'matte', 0xcdbfa6, [x, y - 0.02, z]); for (const s of [-1, 1]) for (const q of [-0.13, 0.13]) b.add(box(L + 0.1, 0.022, 0.022, 0.003), 'matte', 0xcdbfa6, [s0 + L / 2, y + q, z + s * 0.13]);
    for (const x of [s0 + 0.02, s0 + L - 0.02]) { d.add(cylC(0.019, 0.2, 10, 0.003), 'steel', COPPER, [x, y - 0.17, z + 0.09]); }
  }
  for (const s of [-1, 1]) d.add(cylC(ROD.r, len + 0.1, 8, 0.002), 'steel', 0x8a9195, [xc, y - ROD.y, z + s * ROD.z], X);
}

/** Кишеня: заготовка сходить з напрямної і стає на торець; p – де вона стоїть */
export function addPocket(b, d, p) {
  b.add(box(0.26, 0.05, 0.26, 0.006), 'steel', 0x7a8286, [p[0], p[1] - 0.03, p[2]]); b.add(box(0.12, p[1] - 0.06, 0.12, 0.006), 'enamel', DARK, [p[0], (p[1] - 0.06) / 2, p[2]]); d.add(box(0.02, 0.07, 0.2, 0.003), 'steel', 0x7a8286, [p[0] - 0.12, p[1] + 0.03, p[2]]);
}

/** Де на пульті екран: центр над точкою підлоги й нахил */
export const SCREEN = { y: 1.141, z: 0.0065, tilt: -0.42 };
/** Пульт із похилим екраном, лицем до +Z */
export function addDesk(b, d, [x, z]) {
  b.add(box(0.5, 0.86, 0.3, 0.02), 'enamel', GREY, [x, 0.45, z]); b.add(box(0.54, 0.05, 0.34, 0.006), 'enamel', DARK, [x, 0.03, z]); b.add(box(0.66, 0.42, 0.05, 0.012), 'enamel', DARK, [x, 1.13, z - 0.02], [-0.42, 0, 0]); d.add(cylC(0.028, 0.03, 20, 0.004), 'glossy', 0xc0231a, [x + 0.19, 0.9, z + 0.07]); d.add(cylC(0.017, 0.02, 16, 0.003), 'glossy', 0x2f8a56, [x - 0.17, 0.895, z + 0.07]); d.add(cylC(0.017, 0.02, 16, 0.003), 'glossy', 0xe8ece6, [x - 0.1, 0.895, z + 0.07]);
}
