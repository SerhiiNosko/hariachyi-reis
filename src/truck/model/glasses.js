// Сонячні окуляри водія замість суцільного щитка з src/people: дві темні лінзи, тонка оправа, перенісся. Дужки лишаються від моделі людини.
// Лінзи майже непрозорі навмисно: очей у моделі водія немає, крізь світле скло видно порожні очниці.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

const SHIELD = [7956, 8322], HEAD = [0, 1.55, 0.005], WIDE = 0.0745, BACK = 0.082, FRONT = -0.1535, END = 1.28;   // SHIELD – де щиток у списку трикутників водія (рівень high); HEAD – кістка голови у спокійній позі
/** Дуга оправи довкола обличчя: x → z */
const curve = x => { const a = Math.asin(Math.max(-1, Math.min(1, x * Math.sin(END) / WIDE))); return FRONT + BACK * (1 - Math.cos(a)) / (1 - Math.cos(END)); };
/** Чи справді там щиток: модель людини могли перезібрати */
export function shieldAt(g, [a, b] = SHIELD) { const p = g.attributes.position, ix = g.index; if (ix.count < b) return false; for (let i = a; i < b; i++) { const v = ix.getX(i); if (Math.abs(p.getX(v)) > 0.083 || p.getY(v) < 1.655 || p.getY(v) > 1.707 || p.getZ(v) > -0.064) return false; } return true; }

export function wearGlasses(man) {
  const g = man.mesh.geometry; if (!shieldAt(g)) return null;
  const index = g.index.array.slice(); index.fill(0, ...SHIELD); g.setIndex(new THREE.BufferAttribute(index, 1));   // список – власний у цієї людини, спільні дані не змінено
  const N = 28, CX = 0.0345, CY = 1.6805, at = (m, t, r, out = 0) => { const c = Math.cos(t), s = Math.sin(t), p = 0.62, x = CX + 0.0265 * r * Math.sign(c) * Math.abs(c) ** p, y = CY + (s > 0 ? 0.0175 : 0.0205) * r * Math.sign(s) * Math.abs(s) ** p + (c > 0 ? 0.0015 : 0) * c; return new THREE.Vector3(m * x - HEAD[0], y - HEAD[1], curve(x) - 0.0035 * (1 - r * r) - out - HEAD[2]); };
  const lens = [], frame = [], wire = (pts, r, closed = false) => frame.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, closed), closed ? 40 : 8, r, 5, closed));
  for (const m of [-1, 1]) {
    const pos = [], ix = [], R = [0, 0.4, 0.75, 1]; for (const r of R) for (let i = 0; i < N; i++) pos.push(...at(m, i / N * Math.PI * 2, r).toArray());
    for (let k = 0; k + 1 < R.length; k++) for (let i = 0; i < N; i++) { const a = k * N + i, b = k * N + (i + 1) % N, c = a + N, d = b + N; m > 0 ? ix.push(a, b, d, a, d, c) : ix.push(a, d, b, a, c, d); }
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(ix); q.computeVertexNormals(); lens.push(q);
    wire(Array.from({ length: 20 }, (_, i) => at(m, i / 20 * Math.PI * 2, 1.02)), 0.0013, true);
    const e = at(m, 0.35, 1.02); wire([e, new THREE.Vector3(m * 0.0725, 1.689 - HEAD[1], -0.094 - HEAD[2]), new THREE.Vector3(m * 0.0785, 1.6885 - HEAD[1], -0.068 - HEAD[2])], 0.0017);
  }
  const b = at(1, Math.PI - 0.5, 1.02), c = b.clone().setX(-b.x), top = new THREE.Vector3(0, b.y + 0.002, b.z - 0.002); wire([c, top, b], 0.0016);
  const glass = new THREE.MeshStandardMaterial({ color: 0x17120e, roughness: 0.14, metalness: 0, transparent: true, opacity: 0.93, side: THREE.DoubleSide, depthWrite: false }), rim = new THREE.MeshStandardMaterial({ color: 0x1b1b1d, roughness: 0.35, metalness: 0.4 });
  const parts = [new THREE.Mesh(mergeGeometries(lens), glass), new THREE.Mesh(mergeGeometries(frame), rim)]; [...lens, ...frame].forEach(q => q.dispose()); for (const q of parts) { q.name = 'окуляри'; man.bones.head.add(q); }
  return { parts, dispose() { for (const q of parts) { q.removeFromParent(); q.geometry.dispose(); q.material.dispose(); } } };
}
