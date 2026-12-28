// Люди в кадрі: усі одним набором InstancedMesh (сім викликів на будь-яку кількість). Хто де – crowd.js і sim.walks.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { createCrowd } from './crowd.js';
const HIP = 0.9, THIGH = 0.43, SHIN = 0.47, SHOULDER = 1.4, col = list => list.map(h => new THREE.Color(h));
const COATS = col([0x7a2f35, 0x2d4a63, 0x4f5b3a, 0xc9c2b4, 0x23262b, 0x8a6d4b, 0x5d7f95, 0xd8d9d6, 0x9a4a2c, 0x3b3550]), TROUSERS = col([0x2b3038, 0x3a4a63, 0x4d4a44, 0x1d1f23, 0x6f6a5e]), SKIN = col([0xd3a486, 0xc99a7c, 0xdcb397, 0xb98768]), HAIR = col([0x2a1d15, 0x4a3323, 0x191514, 0x8c6b45, 0x9b9a97, 0x6b3b20]);
/** Відтінок частини відносно кольору людини: взуття темніше за штани, поділ куртки – за верх */
const shade = (g, f) => { const n = g.attributes.position, a = new Float32Array(n.count * 3); for (let i = 0; i < n.count; i++) a.fill(f(n.getX(i), n.getY(i), n.getZ(i)), i * 3, i * 3 + 3); g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g; };
const plain = g => { g = g.index ? g.toNonIndexed() : g; g.deleteAttribute('uv'); return g; };
/** Тулуб обертанням профілю, сплющений спереду назад */
function torso() {
  const P = [[0.001, 0.76], [0.155, 0.77], [0.17, 0.86], [0.15, 1.0], [0.158, 1.15], [0.182, 1.3], [0.176, 1.4], [0.12, 1.465], [0.058, 1.49], [0.055, 1.52]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(P, 14).scale(1.12, 1, 0.72), sh = [-1, 1].map(m => new THREE.SphereGeometry(0.068, 8, 6).translate(m * 0.185, SHOULDER - 0.01, 0)); return mergeGeometries([g, ...sh].map(plain));
}
const limb = (r0, r1, l) => new THREE.CylinderGeometry(r0, r1, l, 9, 1).translate(0, -l / 2, 0), ball = (r, y, z = 0) => new THREE.SphereGeometry(r, 9, 7).translate(0, y, z);
function parts() {
  const shoe = new THREE.SphereGeometry(0.06, 9, 6).scale(0.8, 0.62, 2.05).translate(0, -SHIN + 0.037, -0.055);
  return {
    coat: shade(torso(), (x, y, z) => (y < 0.79 ? 0.55 : y > 1.44 ? 0.8 : Math.abs(x) < 0.012 && z < 0 ? 0.6 : 1)), hand: plain(new THREE.SphereGeometry(0.042, 8, 6).scale(0.62, 1.25, 1).translate(0, -0.545, -0.085)), arm: mergeGeometries([limb(0.052, 0.042, 0.28), ball(0.044, -0.28), limb(0.04, 0.032, 0.24).rotateX(0.32).translate(0, -0.28, 0)].map(plain)),
    thigh: mergeGeometries([limb(0.088, 0.062, THIGH), ball(0.09, 0), ball(0.062, -THIGH)].map(plain)), shin: mergeGeometries([shade(plain(limb(0.06, 0.05, SHIN - 0.05)), () => 1), shade(plain(shoe), (x, y) => (y < -SHIN + 0.016 ? 0.9 : 0.28))]),
    skin: mergeGeometries([new THREE.SphereGeometry(0.1, 16, 12).scale(0.86, 1.18, 0.98).translate(0, 1.63, -0.005), new THREE.CylinderGeometry(0.05, 0.055, 0.1, 9).translate(0, 1.52, 0), new THREE.SphereGeometry(0.016, 6, 5).scale(0.8, 1.2, 1.2).translate(0, 1.622, -0.106)].map(plain)),
    hair: mergeGeometries([new THREE.SphereGeometry(0.106, 16, 9, 0, Math.PI * 2, 0, 1.5).rotateX(0.62).scale(0.88, 1.17, 1).translate(0, 1.634, 0.006)].map(plain))
  };
}
/** Кути ходи: t – фаза, k – розмах 0…1. Повертає [стегно, коліно] ноги; друга нога – фаза + π */
export const gait = (t, k) => [0.44 * k * Math.sin(t), k * (0.1 + 0.85 * Math.max(0, Math.cos(t + 0.35)) ** 2)];
/** Висота стопи під кульшею за цих кутів */
export const reach = ([a, b]) => THIGH * Math.cos(a) + SHIN * Math.cos(a - b);

export function createPeople({ root, world, net, sim, quality }) {
  const low = quality.id === 'low', far = low ? 70 : quality.id === 'medium' ? 120 : 170, crowd = createCrowd(net, { density: low ? 0.8 : quality.id === 'medium' ? 1.7 : 2.6 }), MAX = Math.min(90, crowd.list.length) + sim.walks.length, G = parts(), sets = {};
  for (const [k, n] of [['coat', 1], ['skin', 1], ['hair', 1], ['arm', 2], ['hand', 2], ['thigh', 2], ['shin', 2]]) { const im = sets[k] = new THREE.InstancedMesh(G[k], new THREE.MeshStandardMaterial({ roughness: k === 'skin' || k === 'hand' ? 0.62 : 0.88, vertexColors: k === 'coat' || k === 'shin' }), MAX * n); im.frustumCulled = false; im.castShadow = quality.shadows; im.receiveShadow = quality.shadows; im.count = 0; im.instanceMatrix.setUsage(THREE.DynamicDrawUsage); im.setColorAt(0, COATS[0]); root.add(im); }
  const phase = new Float32Array(crowd.list.length + sim.walks.length), B = new THREE.Matrix4(), M = new THREE.Matrix4(), J = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), ONE = new THREE.Vector3(1, 1, 1), SC = new THREE.Vector3(), A = {}, pick = (a, x) => a[Math.floor(x * a.length) % a.length]; let n = 0;
  const joint = (x, y, z, rx, rz = 0) => J.compose(P.set(x, y, z), Q.setFromEuler(E.set(rx, 0, rz)), ONE);
  const put = (k, i, c) => { sets[k].setMatrixAt(i, M); sets[k].setColorAt(i, c); };
  /** x, z, y – де стоїть; h – куди дивиться; v – швидкість; look – 0…1, з нього весь вигляд */
  function draw(i, x, y, z, h, v, look, dt) {
    if (n >= MAX) return; const f = look * 97 % 1, g = look * 31 % 1, tall = 0.93 + 0.13 * f, slim = 0.92 + 0.16 * g; phase[i] = (phase[i] + v * dt * 4.35 / tall) % (Math.PI * 2);
    const t = phase[i] + look * 6, k = Math.min(1, v / 1.25), L1 = gait(t, k), L2 = gait(t + Math.PI, k), up = Math.max(reach(L1), reach(L2)), idle = k < 0.05 ? Math.sin(performance.now() / 1400 + look * 40) * 0.012 : 0;
    B.compose(P.set(x, y - (HIP - up) * tall, z), Q.setFromEuler(E.set(-0.03 * k, h, idle)), SC.set(tall * slim, tall, tall * slim));
    const coat = pick(COATS, look * 13 % 1), pants = pick(TROUSERS, look * 7 % 1), skin = pick(SKIN, g); M.copy(B); put('coat', n, coat); put('skin', n, skin); put('hair', n, pick(HAIR, f));
    for (const [m, q, o] of [[-1, L1, 0], [1, L2, 1]]) {
      const phone = k < 0.05 && m > 0 && look > 0.6; M.multiplyMatrices(B, joint(m * 0.19, SHOULDER, 0, phone ? 0.22 : -q[0] * 0.8 + 0.05, m * 0.09)); put('arm', n * 2 + o, coat); put('hand', n * 2 + o, skin);
      M.multiplyMatrices(B, joint(m * 0.085, HIP, 0, q[0])); put('thigh', n * 2 + o, pants); M.multiply(joint(0, -THIGH, 0, -q[1])); put('shin', n * 2 + o, pants);
    }
    n++;
  }
  return {
    crowd, sets,
    update(dt, x, z, focus, player) {
      crowd.update(dt, focus, sim.cars, player, sim.movers); n = 0; let i = crowd.list.length;
      for (const w of sim.walks) { const p = w.ped, id = i++; if (!p.on) continue; net.at(w.s, A); const c = Math.cos(A.heading), s = Math.sin(A.heading), px = A.x + c * p.u, pz = A.z - s * p.u, go = p.go * (p.v < -0.1 ? -1 : 1); draw(id, px, Math.abs(p.u) < 5 ? A.y : world.heightAt(px, pz), pz, A.heading - go * Math.PI / 2, Math.abs(p.v), (p.look * 0.167 + 0.05) % 1, dt); }
      for (const p of crowd.list) {
        if (p.hidden || p.d > far) continue; net.at(p.s + p.along, A); const u = (p.lat + p.away) * p.side, px = A.x + Math.cos(A.heading) * u, pz = A.z - Math.sin(A.heading) * u; if ((px - x) ** 2 + (pz - z) ** 2 > far * far) continue;
        const along = A.heading + (p.go < 0 ? Math.PI : 0), h = p.face === 'road' ? A.heading + p.side * Math.PI / 2 + (p.look - 0.5) * 0.9 : p.face === 'bus' ? along - (p.turn ?? 0) * p.side * (p.go < 0 ? -1 : 1) : along; draw(p.id, px, world.heightAt(px, pz), pz, h, p.v, p.look, dt);
      }
      for (const k in sets) { const im = sets[k], c = n * (im.instanceMatrix.count / MAX); im.count = c; if (c) im.instanceMatrix.needsUpdate = im.instanceColor.needsUpdate = true; }
    },
    dispose() { for (const k in sets) { sets[k].geometry.dispose(); sets[k].material.dispose(); sets[k].dispose(); } }
  };
}
