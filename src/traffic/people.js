// Люди в кадрі: фігури – src/people/passers.js (до шести викликів на будь-яку кількість). Хто де – crowd.js і sim.walks.
import * as THREE from 'three';
import { createCrowd } from './crowd.js';
import { createPassers } from '../people/passers.js';
const HIP = 0.9, THIGH = 0.43, SHIN = 0.47;
/** Кути ходи: t – фаза, k – розмах 0…1. Повертає [стегно, коліно] ноги; друга нога – фаза + π */
export const gait = (t, k) => [0.44 * k * Math.sin(t), k * (0.1 + 0.85 * Math.max(0, Math.cos(t + 0.35)) ** 2)];
/** Висота стопи під кульшею за цих кутів */
export const reach = ([a, b]) => THIGH * Math.cos(a) + SHIN * Math.cos(a - b);

export function createPeople({ root, world, net, sim, quality }) {
  const low = quality.id === 'low', far = low ? 70 : quality.id === 'medium' ? 120 : 170, crowd = createCrowd(net, { density: low ? 0.8 : quality.id === 'medium' ? 1.7 : 2.6 }), MAX = Math.min(90, crowd.list.length) + sim.walks.length, figures = createPassers({ root, quality, max: MAX });
  const phase = new Float32Array(crowd.list.length + sim.walks.length), B = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(0, 0, 0, 'YXZ'), P = new THREE.Vector3(), SC = new THREE.Vector3(), A = {}; let n = 0;
  /** x, z, y – де стоїть; h – куди дивиться; v – швидкість; look – 0…1, з нього весь вигляд */
  function draw(i, x, y, z, h, v, look, dt) {
    if (n >= MAX) return; const f = look * 97 % 1, g = look * 31 % 1, tall = 0.93 + 0.13 * f, slim = 0.92 + 0.16 * g; phase[i] = (phase[i] + v * dt * 4.35 / tall) % (Math.PI * 2);
    const t = phase[i] + look * 6, k = Math.min(1, v / 1.25), L1 = gait(t, k), L2 = gait(t + Math.PI, k), up = Math.max(reach(L1), reach(L2)), idle = k < 0.05 ? Math.sin(performance.now() / 1400 + look * 40) * 0.012 : 0;
    B.compose(P.set(x, y - (HIP - up) * tall, z), Q.setFromEuler(E.set(-0.03 * k, h, idle)), SC.set(tall * slim, tall, tall * slim));
    figures.add(B, i, look, L1, L2, k);
    n++;
  }
  return {
    crowd, figures,
    update(dt, x, z, focus, player) {
      crowd.update(dt, focus, sim.cars, player, sim.movers); n = 0; figures.begin(x, z, (world.snow ?? 0) > 0.5); let i = crowd.list.length;
      for (const w of sim.walks) { const p = w.ped, id = i++; if (!p.on) continue; net.at(w.s, A); const c = Math.cos(A.heading), s = Math.sin(A.heading), px = A.x + c * p.u, pz = A.z - s * p.u, go = p.go * (p.v < -0.1 ? -1 : 1); draw(id, px, Math.abs(p.u) < 5 ? A.y : world.heightAt(px, pz), pz, A.heading - go * Math.PI / 2, Math.abs(p.v), (p.look * 0.167 + 0.05) % 1, dt); }
      for (const p of crowd.list) {
        if (p.hidden || p.d > far) continue; net.at(p.s + p.along, A); const u = (p.lat + p.away) * p.side, px = A.x + Math.cos(A.heading) * u, pz = A.z - Math.sin(A.heading) * u; if ((px - x) ** 2 + (pz - z) ** 2 > far * far) continue;
        const along = A.heading + (p.go < 0 ? Math.PI : 0), h = p.face === 'road' ? A.heading + p.side * Math.PI / 2 + (p.look - 0.5) * 0.9 : p.face === 'bus' ? along - (p.turn ?? 0) * p.side * (p.go < 0 ? -1 : 1) : along; draw(p.id, px, world.heightAt(px, pz), pz, h, p.v, p.look, dt);
      }
      figures.end();
    },
    dispose() { figures.dispose(); }
  };
}
