// Прикраси весільної колони: стрічки на капоті, бант, квіти на ручках дверей; у першої машини ще й вінок із двома обручками на даху та кульки ззаду.
// Самі машини – потік (src/traffic); форму кузова беремо з його моделей, тож стрічки лежать точно на капоті. Осі як у машин: −z – уперед, y = 0 – земля.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { CARS } from '../traffic/models/car.js';
import { curve } from '../traffic/models/shell.js';

const WHITE = 0xf7f4ec, GOLD = 0xd9a93a, ROSE = 0xe9a7b4, RED = 0xc62f45, LEAF = 0x5c8a4a, BLUE = 0x9fc4e6;
const paint = (g, hex) => { const c = new THREE.Color(hex), q = g.index ? g.toNonIndexed() : g, n = q.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) c.toArray(a, i * 3); q.setAttribute('color', new THREE.BufferAttribute(a, 3)); q.deleteAttribute('uv'); return q; };
/** Висота кузова на відстані d від носа й x від середини: дах і капот трохи опуклі */
export function skin(c) { const H = curve(c.H), D = curve(c.drop), X = curve(c.xr); return (d, x = 0) => H(d) - D(d) * Math.min(1.6, (Math.abs(x) / X(d)) ** 2); }

function ribbon(top, L, from, to, w, hex, n) {
  const p = [], q = (t, e) => { const d = from[0] + (to[0] - from[0]) * t, x = from[1] + (to[1] - from[1]) * t, dx = to[1] - from[1], dd = to[0] - from[0], l = Math.hypot(dx, dd), ox = dd / l * e * w / 2, od = -dx / l * e * w / 2; return [x + ox, top(d + od, x + ox) + 0.012, d + od - L / 2]; };
  for (let i = 0; i < n; i++) { const a = q(i / n, -1), b = q(i / n, 1), c = q((i + 1) / n, 1), e = q((i + 1) / n, -1); p.push(...a, ...c, ...b, ...a, ...e, ...c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.computeVertexNormals(); return paint(g, hex);
}
/** Бант: дві пишні петлі, вузол і два кінці; трохи відкинутий назад, щоб його було видно і спереду, і зверху */
function bow(x, y, z, k, hex, fine) {
  const out = [], put = (g, c) => out.push(paint(g.rotateX(0.5).translate(x, y, z), c)); for (const e of [-1, 1]) { put(new THREE.ConeGeometry(0.105 * k, 0.2 * k, fine ? 8 : 5, 1).rotateZ(e * Math.PI / 2).scale(1, 1, 0.5).rotateZ(e * 0.22).translate(e * 0.1 * k, 0.03 * k, 0), hex); put(new THREE.BoxGeometry(0.06 * k, 0.17 * k, 0.012).rotateZ(e * 0.5).translate(e * 0.06 * k, -0.08 * k, 0), hex); }
  put(new THREE.IcosahedronGeometry(0.042 * k, 0).translate(0, 0.012, -0.03 * k), GOLD); return out;
}
const flower = (x, y, z, r, hex) => paint(new THREE.IcosahedronGeometry(r, 0).scale(1, 0.75, 1).translate(x, y, z), hex);

/** Прикраси однієї машини: kind – 'car' або 'car2', lead – перша в колоні */
export function decorGeometry(kind, lead, fine) {
  const c = CARS[kind], top = skin(c), L = c.L, n = fine ? 7 : 4, out = [], X = curve(c.xr), W = curve(c.W), B = curve(c.belt), nose = 0.42, back = c.cowl - 0.1;
  for (const e of [-1, 1]) { out.push(ribbon(top, L, [nose, e * 0.02], [back, e * X(back) * 0.92], 0.13, lead ? RED : WHITE, n), ribbon(top, L, [nose + 0.16, e * 0.03], [back, e * X(back) * 0.7], 0.06, GOLD, n)); }
  out.push(...bow(0, top(nose) + 0.07, nose - L / 2, lead ? 1.7 : 1.4, lead ? RED : WHITE, fine));
  for (const [d, y] of c.handles) for (const e of [-1, 1]) { const x = e * (W(d) + 0.02), z = d - L / 2; out.push(flower(x, y + 0.03, z, 0.055, e > 0 === (d < 2.5) ? ROSE : WHITE)); if (fine) out.push(paint(new THREE.BoxGeometry(0.01, 0.2, 0.035).translate(x, y - 0.1, z), WHITE)); }
  if (lead) {
    const d = c.head + 0.5, y = top(d) + 0.03, z = d - L / 2, ring = fine ? 18 : 10;
    for (let i = 0; i < (fine ? 16 : 9); i++) { const a = i / (fine ? 16 : 9) * Math.PI * 2; out.push(flower(Math.cos(a) * 0.4, top(d + Math.sin(a) * 0.24, Math.cos(a) * 0.4) + 0.045, z + Math.sin(a) * 0.24, 0.075, [WHITE, ROSE, LEAF, RED][i % 4])); }
    for (const e of [-1, 1]) out.push(paint(new THREE.TorusGeometry(0.17, 0.022, fine ? 6 : 4, ring).rotateY(e * 0.35).translate(e * 0.1, y + 0.18, z), GOLD));
  }
  // кульки на нитках над багажником: у першої – п'ять, в інших – дві
  const tail = L - 0.3, y0 = Math.min(top(tail), B(tail)); for (let i = 0; i < (lead ? 5 : 2); i++) { const e = lead ? (i - 2) * 0.24 : (i * 2 - 1) * 0.5, up = 0.42 + 0.13 * ((i * 7) % 3), z = tail - L / 2 + 0.06 * ((i * 5) % 3); out.push(paint(new THREE.IcosahedronGeometry(0.13, fine ? 1 : 0).scale(1, 1.18, 1).translate(e * 1.1, y0 + up, z), [RED, WHITE, GOLD, BLUE, ROSE][i])); out.push(paint(new THREE.BoxGeometry(0.008, up - 0.12, 0.008).translate(e * 1.08, y0 + (up - 0.12) / 2, z), WHITE)); }
  const g = mergeGeometries(out); for (const q of out) q.dispose(); return g;
}

/** Кожен кадр: begin() → add(матриця кузова, kind, номер у колоні) на машину → end(). Номер 0 – перша, найошатніша; kind – 'car' | 'car2', для решти нічого не малюємо */
export function createWeddingDecor({ root, quality, max = 6 }) {
  const mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.42, side: THREE.DoubleSide }), sets = {}; let made = false;
  function make() { made = true; for (const kind of Object.keys(CARS)) for (const lead of [0, 1]) { const m = sets[kind + lead] = new THREE.InstancedMesh(decorGeometry(kind, !!lead, quality.id === 'high'), mat, lead ? 1 : max); m.name = 'wedding'; m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = quality.id === 'high' && quality.shadows; m.receiveShadow = quality.shadows; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); root.add(m); } }
  return {
    sets, begin() { for (const k in sets) sets[k].count = 0; },
    add(matrix, kind, n = 1) { const lead = n === 0; if (!Object.hasOwn(CARS, kind)) return false; if (!made) make(); const m = sets[kind + (lead ? 1 : 0)]; if (m.count >= m.instanceMatrix.count) return false; m.setMatrixAt(m.count++, matrix); return true; },
    end() { for (const k in sets) { const m = sets[k]; m.visible = m.count > 0; if (m.visible) m.instanceMatrix.needsUpdate = true; } },
    dispose() { for (const k in sets) { sets[k].removeFromParent(); sets[k].geometry.dispose(); sets[k].dispose(); } mat.dispose(); }
  };
}
