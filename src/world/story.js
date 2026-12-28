// Сліди сюжету у світі: вітряк на пагорбі біля М-03 і дві речі у дворі кузні. Моделі – src/story/mill.js, тут лише місця.
import * as THREE from 'three';
import { buildYard, createMill, solids } from '../story/mill.js';
import { SPUR } from './roads.js';

/** Де що стоїть у дворі кузні: u – праворуч за в'їздом, v – углиб двору; hw, hl – перешкода */
export const FORGE_YARD = { rack: { u: -19, v: 53.35, hw: 0.95, hl: 0.35 }, table: { u: -16.4, v: 50.4, hw: 1.15, hl: 1.05 } };
/** Місце вітряка: { x, z, h }; двері моделі дивляться в −Z, повертаємо їх до дороги */
export const millSpot = map => { const p = map.places.find(q => q.id === 'mill'); return p ? { x: p.at[0], z: p.at[1], h: Math.atan2(p.at[0] - p.face[0], p.at[1] - p.face[1]) } : null; };

export function createStory({ roads, terrain, colliders, material, root, quality }) {
  const at = millSpot(roads.map), forge = roads.sites.find(s => s.kind === 'forge'), yard = {}; let mill = null;
  if (at) {
    mill = createMill({ material, near: quality.id === 'low' ? 90 : quality.id === 'medium' ? 220 : 340 }); mill.object3D.position.set(at.x, terrain.heightAt(at.x, at.z), at.z); mill.object3D.rotation.y = at.h; root.add(mill.object3D);
    for (const q of solids(0)) colliders.add(at.x + Math.cos(at.h) * q.x + Math.sin(at.h) * q.z, at.z - Math.sin(at.h) * q.x + Math.cos(at.h) * q.z, q.hw, q.hl, at.h + q.a, 'building');
  }
  if (forge) for (const id of ['rack', 'table']) {
    const t = FORGE_YARD[id], w = forge.world(t.u, SPUR + t.v), m = new THREE.Mesh(buildYard(id), material), c = colliders.add(w.x, w.z, t.hw, t.hl, forge.heading, 'barrier');
    m.position.set(w.x, forge.y, w.z); m.rotation.y = forge.heading + Math.PI; m.castShadow = m.receiveShadow = true; m.name = 'forge-' + id; root.add(m);
    yard[id] = on => { m.visible = !!on; c.x = on ? w.x : 1e7; }; yard[id](false);      // схована річ не заважає їхати
  }
  return {
    setMill: stage => mill?.set(stage) ?? false,
    setForgeYard({ shelf = false, table = false } = {}) { yard.rack?.(shelf); yard.table?.(table); },
    update: focus => mill?.update(focus)
  };
}
