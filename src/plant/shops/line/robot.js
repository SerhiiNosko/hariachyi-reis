// Робот-маніпулятор: шість осей, довгі кліщі для гарячої заготовки. Рухається в циліндричних координатах, щоб стріла не проходила крізь себе й обладнання. Модель власна.
import * as THREE from 'three';
import { Batch, box, cyl, cylC, tube } from '../../build.js';

export const L1 = 1.1, L2 = 1.16, SH = { z: 0.17, y: 1.02 }, TOOL = 0.86;
const BODY = 0xdfe3e1, DARK = 0x2a3032, ACC = 0xd98a12, STEEL = 0xaeb6ba;
/** Ланка в площині YZ: опукла оболонка двох кіл, товщина – уздовж X. fine: false – без фаски й із рідшою дугою */
function link(r1, r2, L, t, fine = true) {
  const s = new THREE.Shape(), a = Math.asin((r1 - r2) / L); s.absarc(0, 0, r1, Math.PI - a, Math.PI * 2 + a, false); s.absarc(0, L, r2, a, Math.PI - a, false); s.closePath();
  if (!fine) { const g = new THREE.ExtrudeGeometry(s, { depth: t, bevelEnabled: false, curveSegments: 6 }); g.translate(0, 0, -t / 2); g.rotateY(-Math.PI / 2); return g; }
  const g = new THREE.ExtrudeGeometry(s, { depth: t - 0.03, bevelEnabled: true, bevelThickness: 0.015, bevelSize: 0.015, bevelOffset: -0.015, bevelSegments: 2, curveSegments: 14 }); g.translate(0, 0, -(t - 0.03) / 2); g.rotateY(-Math.PI / 2); return g;
}
const X = [0, 0, Math.PI / 2], bolt = (b, n, R, y, r = 0.016) => { for (let i = 0; i < n; i++) { const a = i / n * 6.283; b.add(cylC(r, 0.02, 6, 0.003), 'steel', STEEL, [R * Math.cos(a), y, R * Math.sin(a)]); } };
/** Деталі кожної ланки в її власних координатах: b – накопичувач із add(форма, матеріал, колір, місце, поворот). fine: false – ті самі деталі для подвір'я: менше граней, без болтів і фасок */
export function robotParts(fine = true) {
  const C = fine ? cylC : (r, h, n) => cyl(r, h, Math.max(10, Math.round(n * 0.65))), Q = fine ? box : (w, h, d) => box(w, h, d, 0), K = (...a) => link(...a, fine), W = fine ? tube : (p, r) => tube(p, r, 6, 4);
  return {
    // основа
    base(b) { b.add(Q(1.0, 0.06, 1.0, 0.01), 'steel', 0x6e777b, [0, 0.03, 0]); if (fine) bolt(b, 8, 0.44, 0.07); b.add(C(0.34, 0.2, 40, 0.02), 'enamel', DARK, [0, 0.16, 0]); b.add(C(0.3, 0.2, 40, 0.02), 'enamel', DARK, [0, 0.34, 0]); b.add(Q(0.26, 0.2, 0.3, 0.02), 'enamel', DARK, [0, 0.2, -0.42]); b.add(W([[0.05, 0.24, -0.56], [0.1, 0.1, -0.72], [0.4, 0.03, -0.86], [1.0, 0.025, -0.9]], 0.022, 18, 7), 'matte', 0x1b1f20); },
    // поворотна колона
    column(b) {
      b.add(C(0.31, 0.14, 40, 0.02), 'enamel', BODY, [0, 0.5, 0]); b.add(Q(0.5, 0.3, 0.5, 0.06, 3), 'enamel', BODY, [0, 0.68, -0.02]); for (const s of [-1, 1]) b.add(K(0.2, 0.17, 0.32, 0.09).rotateX(0.12), 'enamel', BODY, [s * 0.2, 0.71, 0.13]);
      b.add(C(0.13, 0.24, 28, 0.015), 'enamel', DARK, [-0.35, SH.y, SH.z], X); b.add(C(0.105, 0.05, 28, 0.01), 'enamel', ACC, [-0.485, SH.y, SH.z], X); b.add(C(0.15, 0.04, 28, 0.008), 'steel', STEEL, [0.262, SH.y, SH.z], X); b.add(C(0.1, 0.24, 24, 0.015), 'enamel', DARK, [0.1, 0.94, -0.2]); b.add(C(0.075, 0.24, 22, 0.012), 'enamel', DARK, [-0.12, 0.93, -0.2]);
    },
    // плече
    upper(b) { b.add(K(0.17, 0.13, L1, 0.24), 'enamel', BODY); b.add(K(0.1, 0.075, L1 - 0.3, 0.262), 'enamel', DARK, [0, 0.14, 0]); b.add(Q(0.246, 0.07, 0.235, 0.01), 'enamel', ACC, [0, L1 * 0.8, 0]); b.add(C(0.115, 0.2, 26, 0.012), 'enamel', DARK, [-0.21, L1, 0], X); b.add(C(0.09, 0.05, 26, 0.01), 'enamel', ACC, [-0.33, L1, 0], X); b.add(W([[0.16, 0.02, -0.1], [0.19, 0.3, -0.15], [0.19, 0.8, -0.14], [0.15, L1 + 0.04, -0.12]], 0.024, 20, 7), 'matte', 0x1b1f20); },
    // передпліччя
    fore(b) { b.add(C(0.15, 0.26, 32, 0.015), 'enamel', BODY, [0.02, 0, 0], X); b.add(K(0.14, 0.12, 0.3, 0.2), 'enamel', BODY, [0.02, -0.04, 0]); b.add(C(0.105, 0.68, 30, 0.012), 'enamel', BODY, [0.02, 0.56, 0]); b.add(C(0.112, 0.05, 30, 0.006), 'enamel', ACC, [0.02, 0.84, 0]); for (const s of [-1, 1]) b.add(K(0.075, 0.075, 0.24, 0.045), 'enamel', BODY, [0.02 + s * 0.075, L2 - 0.24, 0]); b.add(C(0.055, 0.2, 20, 0.008), 'enamel', DARK, [0.02, -0.2, 0.02]); b.add(C(0.055, 0.2, 20, 0.008), 'enamel', DARK, [0.02, 0.02, -0.2], [Math.PI / 2, 0, 0]); },
    // кисть: екран від жару
    hand(b) { b.add(C(0.065, 0.11, 24, 0.008), 'steel', STEEL, [0, 0, 0], X); b.add(C(0.062, 0.12, 24, 0.008), 'enamel', DARK, [0, 0.1, 0]); b.add(C(0.13, 0.012, 32, 0.003), 'steel', 0xc4cbcd, [0, 0.17, 0]); b.add(Q(0.13, 0.12, 0.07, 0.012), 'enamel', DARK, [0, 0.24, 0]); },
    // губка кліщів, s = ±1
    jaw(b, s) { b.add(Q(0.026, 0.5, 0.034, 0.005), 'steel', 0x8a9195, [s * 0.012, 0.23, 0]); b.add(Q(0.02, 0.1, 0.045, 0.004), 'steel', 0x6e7579, [s * 0.006, 0.52, 0]); for (const q of [-1, 1]) b.add(Q(0.018, 0.075, 0.03, 0.003), 'steel', 0x6e7579, [s * 0.016, 0.59, q * 0.012], [0, 0, 0]); }
  };
}
/** one – усі деталі ланки одним матеріалом (емаль): у кузні викликів і так багато */
export function createRobot(parent, kit, { x, z, one = false }) {
  const root = new THREE.Group(), turret = new THREE.Group(), upper = new THREE.Group(), fore = new THREE.Group(), hand = new THREE.Group(), jaw = [new THREE.Group(), new THREE.Group()], tip = new THREE.Object3D(); root.position.set(x, 0, z); parent.add(root); root.add(turret); turret.add(upper); upper.add(fore); fore.add(hand); hand.add(...jaw, tip);
  const P = robotParts(), B = f => { const b = new Batch(kit); f(one ? { add: (g, m, ...r) => b.add(g, 'enamel', ...r) } : b); return b; };
  B(P.base).build(root);
  B(P.column).build(turret);
  // плече
  upper.position.set(0, SH.y, SH.z);
  B(P.upper).build(upper);
  // передпліччя
  fore.position.y = L1;
  B(P.fore).build(fore);
  // кисть: екран від жару, кліщі
  hand.position.set(0.02, L2, 0);
  B(P.hand).build(hand);
  jaw.forEach((j, i) => { const s = i ? 1 : -1; j.position.set(s * 0.03, 0.27, 0); B(b => P.jaw(b, s)).build(j); });
  tip.position.y = TOOL;
  // тінь кидає лише найбільша деталь кожної ланки: болти й кільця її не змінюють, а малювати їх удруге дорого
  for (const n of [root, turret, upper, fore, hand]) { const m = n.children.filter(o => o.isMesh), big = Math.max(...m.map(o => o.geometry.attributes.position.count)); m.forEach(o => { o.castShadow = o.geometry.attributes.position.count === big; }); }
  for (const j of jaw) j.children.forEach(o => { o.castShadow = false; });

  const st = { az: 0, r: 1.3, y: 1.3, grip: 1 }, clamp = v => Math.max(-1, Math.min(1, v));
  function apply() {
    turret.rotation.y = st.az; const h = st.r - TOOL - SH.z, v = st.y - SH.y, D = Math.min(L1 + L2 - 0.002, Math.max(0.35, Math.hypot(h, v))), g = Math.atan2(h, v), a = g - Math.acos(clamp((L1 * L1 + D * D - L2 * L2) / (2 * L1 * D))), b = a + Math.PI - Math.acos(clamp((L1 * L1 + L2 * L2 - D * D) / (2 * L1 * L2)));
    upper.rotation.x = a; fore.rotation.x = b - a; hand.rotation.x = Math.PI / 2 - b; for (const [i, j] of jaw.entries()) j.rotation.z = (i ? -1 : 1) * (0.0 + 0.1 * st.grip) * -1;
  } apply();
  return {
    root, turret, state: st,
    /** Точка цеху → циліндричні координати робота; az – безперервний кут (від +Z) */
    to: (px, py, pz) => ({ az: Math.atan2(px - x, pz - z), r: Math.hypot(px - x, pz - z), y: py }),
    set(p) { Object.assign(st, p); apply(); },
    /** Наскільки розвести губки (0…1), щоб вони торкалися циліндра радіусом R, м */
    grip: R => Math.max(0, Math.min(1, (R - 0.037) / 0.059)),
    /** Де зараз губки, у координатах цеху */
    tipAt(v) { root.updateWorldMatrix(true, true); return tip.getWorldPosition(v); }
  };
}
