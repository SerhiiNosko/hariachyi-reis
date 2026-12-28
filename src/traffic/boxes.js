// Межі машин для фізики вантажівки. Чистий модуль.
/** near(x, z, r, out, n) дописує до out прямокутники { x, z, hw, hl, heading, speed, kind: 'car', id, mass } і повертає нову кількість */
import { MASS } from './crash.js';
export function createBoxes(sim, rest) {
  const mk = c => ({ x: 0, z: 0, hw: 1, hl: 2, heading: 0, kind: 'car', speed: 0, id: c.id, mass: 0, r: 0 }), own = sim.cars.map(mk), still = rest.map(mk);
  function put(c, b) {
    const k = c.body ?? c.k; b.x = c.x; b.z = c.z; b.hw = k.hw; b.hl = k.hl; b.heading = c.heading; b.speed = c.body ? 0 : c.v; b.mass = MASS[c.kind] ?? MASS.car; if (!c.body) return b;
    // після удару машина летить не туди, куди дивиться: беремо той самий прямокутник, повернутий на 90°, щоб «уперед» було за рухом
    let best = -1; for (let q = 0; q < 4; q++) { const h = c.heading + q * Math.PI / 2, v = -c.vx * Math.sin(h) - c.vz * Math.cos(h); if (v > best) { best = v; b.heading = h; b.speed = Math.max(0, v); b.hw = q & 1 ? k.hl : k.hw; b.hl = q & 1 ? k.hw : k.hl; } } return b;
  }
  return function near(x, z, r, out, n) {
    const add = (list, box) => { for (let i = 0; i < list.length; i++) { const c = list[i], d = r + (c.body ?? c.k).hl; if (c.active === false || (c.x - x) ** 2 + (c.z - z) ** 2 > d * d) continue; out[n++] = put(c, box[i]); } }; add(sim.cars, own); add(rest, still); return n;
  };
}
