// Лише зимовий рейс: оранжеві віхи край узбіччя й решітчасті снігозатримувальні щити в полі. Два виклики малювання, і лише поки лежить сніг.
import * as THREE from 'three';
import { fallPose } from './props.js';
import { hash2 } from './noise.js';
import { worldMat } from './shared.js';

/** Кілька коробок [x, y, z, w, h, d, колір] в одній сітці */
function boxes(list) {
  const pos = [], nor = [], col = [], idx = [], c = new THREE.Color();
  for (const [x, y, z, w, h, d, k] of list) { const g = new THREE.BoxGeometry(w, h, d), n = pos.length / 3, p = g.attributes.position, q = g.attributes.normal; c.set(k); for (let i = 0; i < p.count; i++) { pos.push(p.getX(i) + x, p.getY(i) + y, p.getZ(i) + z); nor.push(q.getX(i), q.getY(i), q.getZ(i)); col.push(c.r, c.g, c.b); } for (const i of g.index.array) idx.push(n + i); g.dispose(); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g;
}
const POLE = [[0, 0.8, 0, 0.09, 2.2, 0.09, '#ff5a0a'], [0, 1.55, 0, 0.1, 0.2, 0.1, '#ffffff']];
const SHIELD = [...[-0.95, 0, 0.95].map(x => [x, 0.6, 0, 0.07, 1.9, 0.05, '#7d6547']), ...[0.3, 0.6, 0.9, 1.2, 1.48].map((y, i) => [0, y, 0.04, 2.04, 0.13, 0.025, i % 2 ? '#8c7355' : '#9a8263'])];

/** Де стоять віхи й щити: лише відкрите поле, осторонь мостів, відбійників, примикань, сіл і дворів → { poles, shields } з { x, y, z, h } */
export function placeWinter({ roads, terrain, land }, rails = []) {
  const o = {}, poles = [], shields = [], L = roads.L, off = (s, m) => roads.branches.some(f => Math.abs(roads.wrapD(f.s, s)) < m), at = (s, lat) => { roads.at(s, lat, o); return { x: o.x, y: terrain.heightAt(o.x, o.z), z: o.z, h: o.h }; };
  const guarded = p => rails.some(r => Math.hypot(r.ax - p.x, r.az - p.z) < 7);
  for (let s = 12.5; s < L; s += 25) for (const side of [1, -1]) { if (roads.bridgeAt(s) || off(s, 26)) continue; const p = at(s, side * 7); if (land.settled(p.x, p.z) > 0.2 || guarded(p)) continue; poles.push(p); }
  // щити – рядами по 12 уздовж дороги, з одного боку, за 33–38 м від осі
  for (let s = 300, k = 0; s < L - 60; s += 430, k++) { const side = hash2(k, 3, 71) < 0.5 ? 1 : -1, lat = side * (33 + 5 * hash2(k, 4, 71)); for (let i = 0; i < 12; i++) { const q = s + i * 2.5, p = at(q, lat); if (off(q, 48) || roads.bridgeAt(q) || land.settled(p.x, p.z) > 0.1 || land.wood(p.x, p.z, 0) > 0.2 || land.pine(p.x, p.z) > 0.1 || land.onHill(p.x, p.z) || land.held(p.x, p.z, 6) || roads.rivers.shore(p.x, p.z) < 30) continue; p.h += side > 0 ? -Math.PI / 2 : Math.PI / 2; shields.push(p); } }
  return { poles, shields };
}

export function createWinter(ctx, root) {
  const { poles, shields } = placeWinter(ctx, ctx.rails), mat = worldMat({ vertexColors: true, roughness: 0.85 }), M = new THREE.Matrix4(), meshes = []; let on = false;
  const put = (list, parts, name, item) => {
    const m = new THREE.InstancedMesh(boxes(parts), mat, list.length); m.name = name; m.frustumCulled = false; m.matrixAutoUpdate = false; m.visible = false; m.receiveShadow = true; root.add(m); meshes.push(m);
    list.forEach((p, i) => {
      const base = new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler((hash2(i, 1, 72) - 0.5) * 0.12, p.h, (hash2(i, 2, 72) - 0.5) * 0.12)).setPosition(p.x, p.y, p.z), write = q => { m.setMatrixAt(i, q); m.instanceMatrix.needsUpdate = true; }; write(base);
      ctx.knock.add({ ...item, ...p, when: () => on }, [{ set: (k, t) => write(fallPose(t, base, M)), reset: () => write(base) }]);
    });
  };
  put(poles, POLE, 'poles', { kind: 'post', H: 1.8, r: 0.05 }); put(shields, SHIELD, 'shields', { kind: 'fence', half: 1, H: 1.5 });
  return { poles: poles.length, shields: shields.length, update(snow) { const w = snow > 0.5; if (w !== on) { on = w; for (const m of meshes) m.visible = w; } } };
}
