// Кермо: обшитий шкірою обід, м'яка подушка зі знаком гри, спиці з м'якого пластику й сатинового металу, кнопки з товщиною.
import * as THREE from 'three';
import { icon } from './interior.js';

const PI = Math.PI, C = { hide: 0x33302d, soft: 0x3a3734, key: 0x2b2a29, deep: 0x0c0c0c, metal: 0x8b8e91, chrome: 0xb4b7ba, thread: 0x9a7444 };
/** Замкнена поверхня з кілець точок [[x,y,z]…]; cap – затягнути останнє кільце. */
export function rings(list, cap = true) {
  const n = list[0].length, pos = [], idx = []; for (const r of list) for (const p of r) pos.push(p[0], p[1], p[2]);
  for (let j = 0; j < list.length - 1; j++) for (let i = 0; i < n; i++) { const a = j * n + i, b = j * n + (i + 1) % n; idx.push(a, b, a + n, b, b + n, a + n); }
  if (cap) { const o = pos.length / 3, l = list[list.length - 1], c = [0, 0, 0]; for (const p of l) for (let k = 0; k < 3; k++) c[k] += p[k] / n; pos.push(...c); for (let i = 0; i < n; i++) idx.push((list.length - 1) * n + i, (list.length - 1) * n + (i + 1) % n, o); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** М'яка накладка: контур – суперквадрат a×b, prof – пари [частка контуру, висота]. */
export function pad(kit, key, col, a, b, prof, { n = 4, taper = 0, seg = 40, ...opt } = {}) {
  if (kit.lite) seg = Math.round(seg * 0.55); const e = 2 / n;
  return kit.add(key, rings(prof.map(([q, z]) => Array.from({ length: seg }, (_, i) => { const t = i / seg * 2 * PI, c = Math.cos(t), s = Math.sin(t), y = b * Math.sign(s) * Math.abs(s) ** e * q; return [a * Math.sign(c) * Math.abs(c) ** e * q * (1 + taper * y / b), y, z]; }))), col, opt);
}
/** Кнопка: товщина, фаска, ледь увігнута поверхня. */
export function key(kit, w, h, x, y, z, sign, parent, { col = C.key, size = 0.62, mat = 'plast' } = {}) {
  pad(kit, mat, col, w / 2, h / 2, kit.lite ? [[1, 0], [0.9, 0.0026]] : [[1, 0], [0.995, 0.0018], [0.95, 0.0027], [0.86, 0.0029], [0.4, 0.0024]], { n: 5, seg: 24, at: [x, y, z], parent }); if (sign) icon(kit, sign, Math.min(w, h) * size * 1.25, x, y, z + 0.0032, parent);
}
/** Смуга сталого перерізу вздовж ламаної: w(t) – ширина, h(t) – товщина. */
function sweep(kit, mat, col, pts, w, h, opt = {}) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p))), n = kit.lite ? 12 : 40, m = kit.lite ? 8 : 16, p = new THREE.Vector3(), t = new THREE.Vector3(), s = new THREE.Vector3(), u = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), list = [];
  for (let i = 0; i <= n; i++) { c.getPointAt(i / n, p); c.getTangentAt(i / n, t); s.crossVectors(t, Z).normalize(); u.crossVectors(s, t); list.push(Array.from({ length: m }, (_, j) => { const a = -j / m * 2 * PI, x = Math.sign(Math.cos(a)) * Math.abs(Math.cos(a)) ** 0.6 * w(i / n) / 2, y = Math.sign(Math.sin(a)) * Math.abs(Math.sin(a)) ** 0.6 * h(i / n) / 2; return [p.x + s.x * x + u.x * y, p.y + s.y * x + u.y * y, p.z + s.z * x + u.z * y]; })); }
  kit.add(mat, rings(list, false), col, opt);
}
/** Знак гри: зубчасте колесо, а в ньому дорога до обрію. */
export function emblem(kit, r, depth, opt = {}, col = C.chrome) {
  const s = new THREE.Shape(), z = 16; for (let i = 0; i < z; i++) for (const [d, k] of [[-0.31, 0.86], [-0.17, 1], [0.17, 1], [0.31, 0.86]]) { const a = (i + d) / z * 2 * PI, x = Math.cos(a) * r * k, y = Math.sin(a) * r * k; i || d !== -0.31 ? s.lineTo(x, y) : s.moveTo(x, y); } s.closePath(); const o = new THREE.Path(); o.absarc(0, 0, r * 0.70, 0, 2 * PI, true); s.holes.push(o);
  const poly = p => { const q = new THREE.Shape(); p.forEach(([x, y], i) => (i ? q.lineTo(x * r, y * r) : q.moveTo(x * r, y * r))); q.closePath(); return q; }, road = [poly([[-0.50, -0.50], [-0.33, -0.62], [-0.03, 0.14], [-0.09, 0.14]]), poly([[0.50, -0.50], [0.09, 0.14], [0.03, 0.14], [0.33, -0.62]]), poly([[-0.05, -0.62], [0.05, -0.62], [0.035, -0.32], [-0.035, -0.32]]), poly([[-0.03, -0.20], [0.03, -0.20], [0.017, 0.02], [-0.017, 0.02]]), poly([[-0.68, 0.20], [0.68, 0.20], [0.66, 0.28], [-0.66, 0.28]])];
  const sun = new THREE.Shape(); sun.absarc(0, 0.33 * r, 0.22 * r, 0, PI, false); sun.closePath(); const E = { depth, bevelEnabled: !kit.lite, bevelSize: r * 0.022, bevelThickness: r * 0.03, bevelSegments: 1, curveSegments: kit.lite ? 10 : 24 };
  for (const q of [s, ...road, sun]) kit.add('satin', new THREE.ExtrudeGeometry(q, E), col, opt);
}

/** Складає кермо в системі, де Z дивиться на водія. */
export function steeringGeometry(kit, RIM, R) {
  const hi = !kit.lite;
  // обід: шкіра, шов з внутрішнього боку, стики вставок
  kit.add('rim', new THREE.TorusGeometry(RIM, R, hi ? 22 : 9, hi ? 128 : 44), C.hide);
  const a0 = new THREE.Vector3(), a1 = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  if (hi) {
    const at = (a, tilt, o) => { const q = RIM - Math.cos(tilt) * (R + 0.0002); return o.set(Math.cos(a) * q, Math.sin(a) * q, Math.sin(tilt) * (R + 0.0002)); }, n = 236;
    kit.add('plast', new THREE.TorusGeometry(RIM - Math.cos(0.42) * R, 0.0006, 4, 128), C.deep, { at: [0, 0, Math.sin(0.42) * R] });
    for (let i = 0; i < n; i++) for (const s of [-1, 1]) { const a = i / n * 2 * PI; at(a, 0.42 + s * 0.02, a0); at(a + 0.0125, 0.42 + s * 0.17, a1); const l = a0.distanceTo(a1); Q.setFromUnitVectors(Y, a1.clone().sub(a0).normalize()); M.compose(a0.clone().add(a1).multiplyScalar(0.5), Q, one); kit.add('cloth', new THREE.CylinderGeometry(0.00055, 0.00055, l, 4, 1, true), C.thread, { parent: M }); }
  }
  for (const a of [PI / 2 - 0.62, PI / 2 + 0.62, -0.42, PI + 0.42]) kit.add('plast', new THREE.TorusGeometry(R + 0.0001, 0.0007, 5, hi ? 28 : 12), C.deep, { at: [Math.cos(a) * RIM, Math.sin(a) * RIM, 0], rot: [PI / 2, 0, a], order: 'ZYX' });
  // подушка: м'яка кришка з тонким стиком і знак
  pad(kit, 'trim', C.soft, 0.092, 0.076, hi ? [[0.97, -0.040], [1, -0.022], [0.992, -0.011], [0.965, -0.004], [0.90, 0.0005], [0.872, 0.0012], [0.866, -0.0010], [0.858, -0.0010], [0.850, 0.0018], [0.78, 0.0042], [0.6, 0.0068], [0.3, 0.0084]] : [[1, -0.034], [0.99, -0.010], [0.93, -0.001], [0.75, 0.0045], [0.4, 0.008]], { n: 3.4, taper: 0.07, seg: 72, at: [0, -0.006, 0] });
  kit.cyl('gloss', 0x0b0b0c, 0.0262, 0.003, 'z', 0, -0.004, 0.0082, { seg: 40 }); emblem(kit, 0.0232, 0.0016, { at: [0, -0.004, 0.0097] });
  // бокові спиці: м'який пластик, метал по нижньому краю, глянцева вставка з кнопками
  const LEFT = [['up', 'phone', 'plus'], ['down', 'voice', 'minus']], RIGHT = [['plus', 'limit', 'menu'], ['minus', 'cancel', 'gap']];
  for (const m of [-1, 1]) {
    sweep(kit, 'plast', C.soft, [[m * 0.070, 0.006, -0.016], [m * 0.130, 0.008, -0.0125], [m * 0.180, 0.009, -0.007], [m * (RIM - 0.006), 0.010, -0.002]], t => 0.078 - 0.026 * t + 0.014 * Math.max(0, t - 0.8) * 5, t => 0.020 - 0.002 * t);
    sweep(kit, 'satin', C.metal, [[m * (RIM - 0.012), -0.026, 0.0035], [m * 0.170, -0.0285, 0.0005], [m * 0.120, -0.036, -0.004], [m * 0.086, -0.060, -0.007], [m * 0.074, -0.100, -0.008], [m * 0.076, -0.150, -0.005], [m * 0.088, -(RIM - 0.024), 0.001]], t => 0.0085 + 0.016 * Math.sin(Math.min(1, Math.max(0, t - 0.42) / 0.45) * PI / 2) ** 2, t => 0.0085 + 0.003 * t);
    const B = new THREE.Matrix4().compose(new THREE.Vector3(m * 0.139, 0.0115, -0.0018), new THREE.Quaternion().setFromEuler(new THREE.Euler(0, -m * 0.085, m * 0.02)), one);
    pad(kit, 'gloss', 0x0a0a0b, 0.0415, 0.0245, [[1, -0.004], [1, 0.0008], [0.975, 0.0016]], { n: 5, seg: 48, parent: B });
    (m < 0 ? LEFT : RIGHT).forEach((row, j) => row.forEach((s, i) => key(kit, 0.0245, 0.0215, (i - 1) * 0.0256, (0.5 - j) * 0.0227, 0.0014, s, B)));
  }
}
