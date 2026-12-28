// Геометрія готової поковки в метрах, низ у y = 0 (без облою – його обрізано).
import * as THREE from 'three';
import { billetGeometry, flatLathe } from './build.js';
import { DIE_PARTS } from './sim.js';
const diePart = job => job.ops.includes('die') && DIE_PARTS[job.spec.part];
/** Половина осьового перерізу від низу до верху, м */
export function partProfile(job, piece, barrel = 0.1) {
  const p = diePart(job); if (p) { const zb = Math.min(...p.profile.lo.map(q => q[1])), v = q => new THREE.Vector2(Math.max(0.05, q[0]) / 1000, (q[1] - zb) / 1000); return [...p.profile.lo.map(v), ...[...p.profile.up].reverse().map(v)]; }
  const R = piece.d / 2000, H = piece.h / 1000, c = Math.min(0.0025, H * 0.08), out = [new THREE.Vector2(5e-5, 0), new THREE.Vector2(R * (1 - barrel / 2) - c, 0)];
  for (let i = 0; i <= 12; i++) { const y = i / 12; out.push(new THREE.Vector2(R * (1 - barrel / 2 + barrel * (1 - (2 * y - 1) ** 2)), c + y * (H - 2 * c))); }
  out.push(new THREE.Vector2(R * (1 - barrel / 2) - c, H), new THREE.Vector2(5e-5, H)); return out;
}
export const partGeometry = (job, piece, barrel = 0.1) => (diePart(job) ? flatLathe(partProfile(job, piece), 64) : billetGeometry(piece.d, piece.h, barrel, 48));
/** Густіша сітка: щоб деталь могла плавно зігнутися */
export function denseGeometry(job, piece, barrel) {
  const src = partProfile(job, piece, barrel), pts = []; src.forEach((p, i) => { if (i) { const a = src[i - 1], n = Math.max(1, Math.ceil(a.distanceTo(p) / 0.005)); for (let k = 1; k < n; k++) pts.push(a.clone().lerp(p, k / n)); } pts.push(p); });
  return flatLathe(pts, 64);
}
/** Половина розколотої деталі: side = ±1 уздовж X; окремо повертає зернистий злам */
export function halfGeometry(job, piece, barrel, side) {
  const p = partProfile(job, piece, barrel), body = flatLathe(p, 40, side > 0 ? 0 : Math.PI, Math.PI), sh = new THREE.Shape([...p, ...[...p].reverse().map(v => new THREE.Vector2(-v.x, v.y))]), cap = new THREE.ShapeGeometry(sh);
  cap.rotateY(side > 0 ? -Math.PI / 2 : Math.PI / 2); const uv = cap.attributes.uv, P = cap.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, P.getZ(i) * 9, P.getY(i) * 9); return { body, cap };
}
/** Габарити готової деталі, мм */
export const partSize = (job, piece) => { const p = diePart(job); return p ? { d: p.D, h: Math.max(...p.profile.up.map(q => q[1])) - Math.min(...p.profile.lo.map(q => q[1])) } : { d: piece.d, h: piece.h }; };
