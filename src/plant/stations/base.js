// Спільне для станцій: розміщення вздовж проходу, місце технолога, ракурс, межі для зіткнень.
import * as THREE from 'three';
import { Batch } from '../build.js';

export const AISLE_X = 5.6;
/** side: −1 ліворуч, +1 праворуч; локальна вісь +Z станції дивиться в прохід */
export function createBase(ctx, { op, side, z, hw, hd, stand = [0, 1.7], cam }) {
  const group = new THREE.Group(); group.position.set(side * AISLE_X, 0, z); group.rotation.y = -side * Math.PI / 2; ctx.scene.add(group); group.updateMatrixWorld(true);
  const world = (x, y, zz) => group.localToWorld(new THREE.Vector3(x, y, zz)), s = world(stand[0], 0, stand[1]);
  // технолог дивиться на робочу точку станції
  const f = world(cam.at[0], 0, cam.at[2]);
  return {
    op, group, side, world, batch: () => new Batch(ctx.kit),
    stand: { x: s.x, z: s.z, heading: Math.atan2(-(f.x - s.x), -(f.z - s.z)) },
    collider: { x: side * AISLE_X, z, hx: hd, hz: hw },
    cam: { pos: world(...cam.pos), at: world(...cam.at), fov: cam.fov ?? 40 }
  };
}
export const ease = t => t * t * (3 - 2 * t);
export const clamp01 = v => Math.min(1, Math.max(0, v));
/** Послідовність відрізків часу: [[тривалість, f(u, dt)], …]; run(dt) → true, коли все закінчено */
export function timeline(steps, done) {
  let i = 0, t = 0, over = false;
  return dt => {
    if (over) return true; t += dt; steps[i][1]?.(clamp01(t / steps[i][0]), dt);
    if (t >= steps[i][0]) { t = 0; i++; if (i >= steps.length) { over = true; done?.(); } } return over;
  };
}
