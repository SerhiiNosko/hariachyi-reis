// Рука у воротах цеху мехатроніки: той самий робот, що й на лінії, у простішому виконанні. Киває, коли гравець постояв поруч і рушив.
// Дві сітки: стійка з плечем і «голова» – передпліччя з кліщами. Основа кругла й однотонна, тож уся рука повертається за вантажівкою разом із нею.
import * as THREE from 'three';
import { L1, L2, SH, robotParts } from './robot.js';

/** Кути ланок від вертикалі, рад: плече трохи назад, передпліччя вперед, кисть схилена, як голова */
const POSE = { upper: -0.2, fore: 1.32, hand: 0.5, grip: 0.055 }, ELBOW = [0, SH.y + L1 * Math.cos(POSE.upper), SH.z + L1 * Math.sin(POSE.upper)];
/** NEAR – ближче рука бачить гравця, м; TURN – найбільший поворот від воріт, рад; LAMP – світіння вночі, коли в залі горить світло: темні деталі лишаються темними; DIP – розмах кивка, рад */
export const NEAR = 48, TURN = 1.1; const LAMP = 0.2, DIP = 0.46;

/** Збирає деталі в одну геометрію з атрибутами споруд світу: position, normal, color, glow */
function gather() {
  const P = [], N = [], C = [], G = [], c = new THREE.Color(), v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], n = new THREE.Vector3(), e = new THREE.Vector3(), f = new THREE.Vector3(), m = new THREE.Matrix4(), base = new THREE.Matrix4(), q = new THREE.Quaternion(), one = new THREE.Vector3(1, 1, 1);
  return {
    at(x) { base.copy(x); return this; },
    add(geo, _, color, at = [0, 0, 0], rot = null) {
      const g = geo.index ? geo.toNonIndexed() : geo, p = g.attributes.position, o = g.attributes.normal; m.compose(new THREE.Vector3(...at), q.setFromEuler(new THREE.Euler(...(rot ?? [0, 0, 0]))), one).premultiply(base); c.set(color);
      for (let i = 0; i < p.count; i += 3) { v.forEach((w, k) => w.fromBufferAttribute(p, i + k).applyMatrix4(m)); if (e.subVectors(v[1], v[0]).cross(f.subVectors(v[2], v[0])).lengthSq() < 1e-14) continue; v.forEach((w, k) => { n.fromBufferAttribute(o, i + k).transformDirection(m); P.push(w.x, w.y, w.z); N.push(n.x, n.y, n.z); C.push(c.r, c.g, c.b); G.push(LAMP * (0.3 * c.r + 0.6 * c.g + 0.1 * c.b)); }); }
      g.dispose(); geo.dispose(); return this;
    },
    done() { const g = new THREE.BufferGeometry(), a = (d, k) => new THREE.BufferAttribute(new Float32Array(d), k); g.setAttribute('position', a(P, 3)); g.setAttribute('normal', a(N, 3)); g.setAttribute('color', a(C, 3)); g.setAttribute('glow', a(G, 1)); g.computeBoundingBox(); g.computeBoundingSphere(); return g; }
  };
}
/** Геометрія: stand – стійка й плече, метри, y = 0 – підлога, перед – −Z; head – від ліктя, щоб обертати навколо нього */
export function buildArm() {
  const p = robotParts(false), M = (x, y, z, rx = 0, rz = 0) => new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(rx, 0, rz)).setPosition(x, y, z), back = new THREE.Matrix4().makeRotationY(Math.PI), w = m => m.premultiply(back), s = gather(), h = gather();
  s.at(w(M(0, 0, 0))).add(new THREE.CylinderGeometry(0.62, 0.64, 0.06, 36), '', 0x6e777b, [0, 0.03, 0]); let first = true; p.base({ add(g, ...r) { if (first || !r[2] || r[2][2] < -0.3) { first = false; g.dispose(); return; } s.add(g, ...r); } });   // кругла плита замість квадратної, кабель до шафи тут зайвий
  p.column(s); s.at(w(M(0, SH.y, SH.z, POSE.upper))); p.upper(s);
  const F = M(0, 0, 0, POSE.fore), H = F.clone().multiply(M(0.02, L2, 0, POSE.hand)); h.at(w(F.clone())); p.fore(h); h.at(w(H.clone())); p.hand(h); for (const k of [-1, 1]) { h.at(w(H.clone().multiply(M(k * 0.03, 0.27, 0, 0, -k * POSE.grip)))); p.jaw(h, k); }
  return { stand: s.done(), head: h.done() };
}

// ---------- рух: чиста логіка ----------
const ease = u => u * u * (3 - 2 * u);
/** Кивок: двічі вниз, другий раз слабше, потім пауза. t – секунди від початку, → 0…1 */
export const CYCLE = 3.4;
export function nodAt(t) { const c = t % CYCLE, dip = (a, down, up) => { const x = c - a; return x <= 0 || x >= down + up ? 0 : ease(x < down ? x / down : 1 - (x - down) / up); }; return Math.max(dip(0.15, 0.42, 0.5), 0.72 * dip(1.15, 0.38, 0.55)); }
/** Коли кивати: гравець постояв поруч від секунди, а тоді рушив: пів метра – і вже видно, що їде, а з кабіни руку ще не закрив стовп. Далі киває з паузами, доки він поруч і їде */
export function createNod() {
  let rest = null, still = 0, t = -1, stop = 0, px = 0, pz = 0, seen = false;
  return {
    get on() { return t >= 0; },
    reset() { rest = null; still = 0; t = -1; stop = 0; seen = false; },
    step(dt, x, z, d) {
      const s = seen ? Math.hypot(x - px, z - pz) : 0; px = x; pz = z; seen = true; if (d > NEAR || s > 8) { this.reset(); px = x; pz = z; seen = true; return 0; }   // далеко або машину переставили
      const slow = s < 0.25 * dt; if (slow) { still += dt; stop += dt; if (still > 1) rest = { x, z }; } else { still = 0; stop = 0; }
      if (t < 0 && rest && Math.hypot(x - rest.x, z - rest.z) > 0.5) { t = 0; rest = null; } if (t < 0) return 0;
      const was = t; t += dt; if (stop > 0.6 && nodAt(was) === 0) { t = -1; return 0; } return nodAt(t);   // зупинився – рука докінчує рух і чекає
    }
  };
}

/** Рука для світу. material – матеріал споруд (кольори у вершинах, атрибут glow); far – далі не малюємо, м. object3D стоїть на підлозі цеху, перед (−Z) – до двору. Стани: 0 – руки ще немає, 1 – складено, киває */
export function createGateArm({ material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.6 }), far = 160, scale = 1.2, stage = 0 } = {}) {
  const g = buildArm(), object3D = new THREE.Group(), stand = new THREE.Mesh(g.stand, material), head = new THREE.Mesh(g.head, material), nod = createNod(), v = new THREE.Vector3(); object3D.name = 'story-arm';
  const turn = new THREE.Group(); object3D.add(turn); turn.scale.setScalar(scale); turn.add(stand, head); head.position.set(-ELBOW[0], ELBOW[1], -ELBOW[2]); stand.receiveShadow = head.receiveShadow = true; let now = -1, yaw = 0;
  const api = {
    object3D, get stage() { return now; }, get nodding() { return nod.on; },
    /** 0 або 1; повертає true, якщо стан змінився */
    set(n) { const s = n ? 1 : 0; if (s === now) return false; now = s; object3D.visible = s === 1; nod.reset(); return true; },
    /** focus – { x, z } вантажівки у світі */
    update(dt, focus) {
      if (now !== 1) return; const dx = focus.x - object3D.position.x, dz = focus.z - object3D.position.z, d = Math.hypot(dx, dz); object3D.visible = d < far * (object3D.visible ? 1.06 : 0.94); if (!object3D.visible) return nod.reset();
      const a = object3D.rotation.y, c = Math.cos(a), s = Math.sin(a), lx = c * dx - s * dz, lz = s * dx + c * dz, want = d < NEAR ? Math.max(-TURN, Math.min(TURN, Math.atan2(-lx, -lz))) : 0;
      yaw += (want - yaw) * (1 - Math.exp(-dt * 1.6)); turn.rotation.y = yaw; head.rotation.x = -DIP * nod.step(dt, focus.x, focus.z, d);
    },
    dispose() { g.stand.dispose(); g.head.dispose(); object3D.removeFromParent(); }
  };
  api.set(stage); return api;
}
