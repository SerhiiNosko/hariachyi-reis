// Сліди сюжету у світі: вітряк на пагорбі біля М-03, дві речі у дворі кузні, рука у воротах цеху мехатроніки, пірс і човен у Світловодську. Моделі – src/story/{mill,boat}.js і src/plant/shops/line/gatearm.js, тут лише місця.
import * as THREE from 'three';
import { buildYard, createMill, solids } from '../story/mill.js';
import { createShore, solids as pierSolids } from '../story/boat.js';
import { createGateArm } from '../plant/shops/line/gatearm.js';
import { SPUR } from './roads.js';

/** Де що стоїть у дворі кузні: u – праворуч за в'їздом, v – углиб двору; hw, hl – перешкода */
export const FORGE_YARD = { rack: { u: -19, v: 53.35, hw: 0.95, hl: 0.35 }, table: { u: -16.4, v: 50.4, hw: 1.15, hl: 1.05 } };
/** Рука, яку зібрав гравець, – у відкритому прорізі воріт цеху мехатроніки, одразу за порогом. Перешкоди не має: стоїть усередині перешкоди будівлі */
export const GATE_ARM = { u: -43.6, v: 54.9, y: 0.03 };
/** Звідки знімати пірс, у його координатах (src/story/boat.js): із заходу, щоб вечірнє сонце світило на вітрило; look нижче за човен, бо внизу екрана картка розмови */
const PIER_SHOT = { x: -23, y: 4.2, z: -33, look: [1.5, -2.9, -13] }, P = new THREE.Vector3();
/** Місце вітряка: { x, z, h }; двері моделі дивляться в −Z, повертаємо їх до дороги */
export const millSpot = map => { const p = map.places.find(q => q.id === 'mill'); return p ? { x: p.at[0], z: p.at[1], h: Math.atan2(p.at[0] - p.face[0], p.at[1] - p.face[1]) } : null; };

export function createStory({ roads, terrain, colliders, material, root, quality }) {
  const at = millSpot(roads.map), forge = roads.sites.find(s => s.kind === 'forge'), line = roads.sites.find(s => s.id === 'kremenchuk_mecha'), yard = {}, pier = roads.map.pier; let mill = null, arm = null, shore = null, deck = null;
  if (at) {
    mill = createMill({ material, near: quality.id === 'low' ? 90 : quality.id === 'medium' ? 220 : 340 }); mill.object3D.position.set(at.x, terrain.heightAt(at.x, at.z), at.z); mill.object3D.rotation.y = at.h; root.add(mill.object3D);
    for (const q of solids(0)) colliders.add(at.x + Math.cos(at.h) * q.x + Math.sin(at.h) * q.z, at.z - Math.sin(at.h) * q.x + Math.cos(at.h) * q.z, q.hw, q.hl, at.h + q.a, 'building');
  }
  if (forge) for (const id of ['rack', 'table']) {
    const t = FORGE_YARD[id], w = forge.world(t.u, SPUR + t.v), m = new THREE.Mesh(buildYard(id), material), c = colliders.add(w.x, w.z, t.hw, t.hl, forge.heading, 'barrier');
    m.position.set(w.x, forge.y, w.z); m.rotation.y = forge.heading + Math.PI; m.castShadow = m.receiveShadow = true; m.name = 'forge-' + id; root.add(m);
    yard[id] = on => { m.visible = !!on; c.x = on ? w.x : 1e7; }; yard[id](false);      // схована річ не заважає їхати
  }
  if (line) { const w = line.world(GATE_ARM.u, SPUR + GATE_ARM.v); arm = createGateArm({ material }); arm.object3D.position.set(w.x, line.y + GATE_ARM.y, w.z); arm.object3D.rotation.y = line.heading + Math.PI; root.add(arm.object3D); }
  if (pier) {
    shore = createShore({ material, near: quality.id === 'low' ? 120 : quality.id === 'medium' ? 220 : 340 }).place(pier, roads.map.river.level); const o = shore.object3D, [q] = pierSolids(1), h = o.rotation.y; root.add(o);
    const x = o.position.x + Math.sin(h) * q.z, c = colliders.add(x, o.position.z + Math.cos(h) * q.z, q.hw, q.hl, h, 'barrier'); deck = on => { c.x = on ? x : 1e7; }; deck(false);      // доки пірса немає, він не заважає їхати
  }
  return {
    setMill: stage => mill?.set(stage) ?? false,
    setArm: on => arm?.set(on) ?? false,
    setBoat(stage) { deck?.(stage > 0); return shore?.set(stage) ?? false; },
    /** Кадр на пірс, поки у Світловодську розмовляють: з доку човен дрібний. at – точка, навколо якої світ має бути докладним; false – пірса немає */
    filmPier(camera, t, at) {
      if (!shore?.stage) return false; const o = shore.object3D; o.updateMatrixWorld(); at.copy(o.position);
      camera.position.set(PIER_SHOT.x + Math.sin(t * 0.05) * 1.6, PIER_SHOT.y, PIER_SHOT.z + t * 0.04); o.localToWorld(camera.position); o.localToWorld(P.set(...PIER_SHOT.look)); camera.lookAt(P); if (Math.abs(camera.fov - 42) > 0.02 || camera.near !== 0.3) { camera.fov = 42; camera.near = 0.3; camera.updateProjectionMatrix(); } return true;
    },
    setForgeYard({ shelf = false, table = false } = {}) { yard.rack?.(shelf); yard.table?.(table); },
    update(focus, dt) { mill?.update(focus); arm?.update(dt, focus); shore?.update(dt, focus); }
  };
}
