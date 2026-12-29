// Дорожня ситуація «ярмарок біля траси»: ятки, парасолі, кошики й люди на вільній ділянці села. Місце – villages[].fair у даних регіону: [зсув від центра села, бік дороги];
// дві садиби, що стояли б там, не будуємо (settlement.js), тож без ярмарку це просто галявина. Припарковані машини ставить потік за позами з fairPlan.
import * as THREE from 'three';
import { Builder } from './build.js';
import { createCrew } from './crew.js';
import { table } from './streetlife.js';
import { stall } from './towns.js';

const mod = (a, L) => ((a % L) + L) % L;
/** Півдовжина ділянки, м */
export const HALF = 22;
/** Ярмарки карти: [{ s, dir, name }]. zones – roads.zones, wrap – roads.L */
export const fairsOf = (zones, L) => zones.filter(z => z.village && z.fair).map(z => ({ s: mod(z.s + z.fair[0], L), dir: z.fair[1] > 0 ? 1 : -1, name: z.name }));
/** Чи стояла б садиба з центром (s, lat) на ділянці ярмарку */
export const onFair = (fairs, wrapD, s, lat) => fairs.some(f => lat * f.dir > 0 && Math.abs(lat) < 34 && Math.abs(wrapD(s, f.s)) < HALF + 10.5);
/** Хто де стоїть: s – пікет, lat – від осі зі знаком; cars.turn – поворот відносно напрямку руху dir (додатний – ліворуч). Усе – не ближче edge до осі. Без THREE */
export function fairPlan({ s, dir }, L) {
  const d = dir > 0 ? 1 : -1, at = (v, lat, more) => ({ s: mod(s + v * d, L), lat: lat * d, ...more });
  return {
    dir: d, s0: mod(s - HALF, L), s1: mod(s + HALF, L), edge: 11.4,
    stalls: [at(-10.5, 17, { kind: 'plums', tint: '#3f7d58' }), at(-5.6, 17.3, { kind: 'pots', tint: '#b5452f' }), at(-0.7, 17.4, { kind: 'melons', tint: '#c08a2c' }), at(4.2, 17.3, { kind: 'toys', tint: '#3a6d9c' }), at(9.1, 17, { kind: 'honey', tint: '#8a5a9c' })],
    tables: [at(13.6, 15.2), at(13.2, 19)],
    cars: [at(-19.6, 15.3, { turn: -1.53, kind: 'car2' }), at(-16.4, 15.2, { turn: -1.6, kind: 'car' }), at(19, 15.4, { turn: -1.55, kind: 'car' })],
    // to – куди дивиться: зсув уздовж і відступ від осі
    people: [at(-0.5, 18.2, { to: [0, -1], pose: 'talk' }), at(-0.9, 14.7, { to: [0, 1], pose: 'buy', woman: true }), at(-6.3, 14.8, { to: [0.3, 1], pose: 'fold', woman: true }), at(4.6, 14.7, { to: [0, 1], pose: 'buy' }), at(-7.4, 14.5, { to: [1, 0.35], pose: 'listen' }), at(9.4, 18.1, { to: [0, -1], pose: 'fold', woman: true })]
  };
}

const wood = { rough: 0.85 };
function goods(b, kind, n = 5) {
  if (kind === 'melons') { for (let i = 0; i < 9; i++) b.lathe(-1.3 + (i % 5) * 0.62 + (i > 4 ? 0.3 : 0), 0.82, i > 4 ? 0.15 : 0.62, [[0.08, 0], [0.19, 0.12], [0.17, 0.24], [0, 0.31]], 7, i % 3 ? '#d98a2a' : '#c4661f', { rough: 0.6 }); for (let i = 0; i < n; i++) b.lathe(-1.2 + i * 0.6, 0, 1.55 + (i % 2) * 0.2, [[0.1, 0], [0.26, 0.16], [0.23, 0.32], [0, 0.42]], 8, i % 2 ? '#d98a2a' : '#4f7a3a', { rough: 0.55 }); }
  if (kind === 'honey') for (let i = 0; i < 12; i++) b.cyl(-1.35 + (i % 6) * 0.53, 0.82, i > 5 ? 0.15 : 0.6, 0.085, 0.2, 7, i % 3 ? '#d99a1f' : '#a8641a', { rough: 0.25 });
}

export function createFair({ roads, terrain, colliders, material, root, quality }) {
  const { L } = roads, o = {}, high = quality.id === 'high', low = quality.id === 'low', crew = createCrew({ root, quality, max: 5 }), solid = []; let now = null, mesh = null;
  const on = q => { roads.at(q.s, q.lat, o); return o; }, hAt = terrain.heightAt;
  function clear() { for (const c of solid) colliders.remove(c); solid.length = 0; mesh.removeFromParent(); mesh.geometry.dispose(); mesh = null; crew.set([]); now = null; }
  function build(q) {
    const p = fairPlan(q, L), d = p.dir, b = new Builder(); let seed = 11; const R = () => (seed = (seed * 16807) % 2147483647) / 2147483647, face = h => h - d * Math.PI / 2;     // +z прилавка – до дороги
    const level = (x, z, h, w, dd) => { let hi = -1e9, lo = 1e9; for (const [a, e] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { const y = hAt(x + (a * w * Math.cos(h) + e * dd * Math.sin(h)) / 2, z + (-a * w * Math.sin(h) + e * dd * Math.cos(h)) / 2); hi = Math.max(hi, y); lo = Math.min(lo, y); } return [hi, hi - lo + 0.15]; };
    p.stalls.forEach((t, i) => { if (low && i % 2) return; const { x, z, h } = on(t), a = face(h), [y, deep] = level(x, z, a, 3.4, 2.4); b.push(x, y, z, a); stall(b, deep, high || t.kind !== 'pots' && t.kind !== 'toys' ? t.kind : 'plums', t.tint, R); goods(b, t.kind, high ? 5 : 3); b.pop(); solid.push(colliders.add(x, z, 1.7, 1.1, a, 'barrier')); });
    if (!low) {
      p.tables.slice(0, high ? 2 : 1).forEach((t, k) => { const { x, z, h } = on(t); b.push(x, hAt(x, z), z, face(h)); table(b, { col: 0, seed: 5 + k * 3, k, big: true }, !high); b.pop(); });
      // дерев'яні ящики й кошики біля яток
      for (const [v, lat, c] of [[-12.8, 15.8, '#5b356f'], [1.8, 15.4, '#7f9c3a'], [-12.2, 16.7, '#b23a2c'], [6.7, 15.6, '#c4422c'], [11.2, 15.9, '#d9a63a']].slice(0, high ? 5 : 2)) { const { x, z, h } = on({ s: mod(q.s + v * d, L), lat: lat * d }); b.push(x, hAt(x, z), z, h + v); b.box(0, 0, 0, 0.62, 0.3, 0.42, '#b98f5c', wood).box(0, 0.27, 0, 0.54, 0.09, 0.34, c, { rough: 0.5 }); b.pop(); }
      // прапорці на мотузці між щоглами – ярмарок видно здалеку
      const Q = [-13, 0, 12].map(v => { const { x, z, h } = on({ s: mod(q.s + v * d, L), lat: 13.2 * d }), y = hAt(x, z); b.rod([x, y - 0.2, z], [x, y + 4.1, z], 0.035, 5, '#e8e4da', wood); return [x, y + 4, z]; });
      for (let i = 0; i < 2; i++) { const [A, B] = [Q[i], Q[i + 1]], n = high ? 14 : 8, P = t => [A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t - 2.4 * t * (1 - t), A[2] + (B[2] - A[2]) * t]; for (let k = 0; k < n; k++) { const a = P(k / n), c = P((k + 1) / n), m = P((k + 0.5) / n), col = ['#d8452f', '#f3efe4', '#3f8a52', '#e0b23a', '#3d6fa8'][(k + i) % 5]; m[1] -= 0.42; b.tri(a, c, m, col, wood); b.tri(c, a, m, col, wood); } }
    }
    mesh = b.out = new THREE.Mesh(b.geometry(), material); mesh.name = 'fair'; mesh.matrixAutoUpdate = false; mesh.castShadow = quality.shadows; mesh.receiveShadow = true; root.add(mesh);
    if (!low) crew.set(p.people.slice(0, high ? 5 : 2).map((t, i) => { const { x, z, h } = on(t), fx = -Math.sin(h) * d, fz = -Math.cos(h) * d, ox = Math.cos(h) * d, oz = -Math.sin(h) * d, X = fx * t.to[0] + ox * t.to[1], Z = fz * t.to[0] + oz * t.to[1]; return { x, y: hAt(x, z), z, h: Math.atan2(-X, -Z), seed: 5 + i * 4, woman: !!t.woman, pose: t.pose, sx: ox, sz: oz }; }));
  }
  return {
    get on() { return now; }, get mesh() { return mesh; }, crew, solid,
    set(q) { if (!q || q.id !== 'fair' || !Number.isFinite(q.s)) { if (now) clear(); return; } if (now && now.s === q.s && now.dir === q.dir) return; if (now) clear(); now = { s: q.s, dir: q.dir }; build(q); },
    update(dt, focus, box, snow) { if (now) crew.update(dt, focus, box, snow); }, dispose() { if (now) clear(); crew.dispose(); }
  };
}
