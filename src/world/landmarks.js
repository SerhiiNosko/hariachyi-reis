// Впізнавані споруди: landmarks/<id>.js → build('hi' | 'lo') → геометрія з position, normal, color, glow; фасад моделі дивиться в −Z.
// Файла ще немає – місце лишається рівним майданчиком; waiting показує, чого бракує.
import * as THREE from 'three';
import { worldMat } from './shared.js';
const FILES = import.meta.glob(['./landmarks/*.js', '!./landmarks/roadside.js'], { eager: true });
const NEAR = { low: 170, medium: 480, high: 1300 };

/** Матеріал споруд і придорожнього реквізиту: кольори у вершинах, легкий бруд, світло у вікнах уночі */
export const paintedMaterial = () => worldMat({ vertexColors: true, roughness: 0.82, side: THREE.DoubleSide }, {
  vPars: 'attribute float glow; varying float vGl;', vBegin: 'vGl=glow;', fPars: 'varying float vGl;',
  fColor: '{float n=texture2D(uNoise,vec2(vWP.x+vWP.z,vWP.y*.7)/9.).g,g=texture2D(uNoise,(vWP.xz+vWP.y)/1.7).r;diffuseColor.rgb*=(.8+.4*n)*(.92+.16*g)*mix(1.,.7,uWet);}', fEmit: 'totalEmissiveRadiance+=mix(diffuseColor.rgb,vec3(1.,.72,.38),.7)*vGl*uNight*.8;'
});

export function createLandmarks({ places, terrain, root, colliders, quality, material, facade, labels = null }) {
  const mods = new Map(Object.entries(FILES).map(([p, m]) => [p.split('/').pop().replace('.js', ''), m])), waiting = [], items = [], near = NEAR[quality.id] ?? NEAR.medium, far = quality.viewDist * 2.3;
  for (const p of places) {
    if (!p.at || p.own) continue; const mod = mods.get(p.id); if (!mod?.build) { waiting.push(p.id); continue; }
    const [x, z] = p.at, h = Math.atan2(x - p.face[0], z - p.face[1]), y = terrain.heightAt(x, z), mesh = d => { const g = mod.build(d), own = !!g.attributes.aK; if (!own && !g.attributes.glow) g.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(g.attributes.position.count), 1)); if (!g.attributes.normal) g.computeVertexNormals(); g.computeBoundingBox(); g.computeBoundingSphere(); const m = new THREE.Mesh(g, own ? facade : material); m.position.set(x, y, z); m.rotation.y = h; m.matrixAutoUpdate = false; m.updateMatrix(); m.castShadow = m.receiveShadow = true; m.name = p.id + ':' + d; root.add(m); return m; };
    const hi = mesh('hi'), lo = mesh('lo'), b = hi.geometry.boundingBox, cx = (b.max.x + b.min.x) / 2, cz = (b.max.z + b.min.z) / 2, c = Math.cos(h), s = Math.sin(h), r = Math.hypot(b.max.x - b.min.x, b.max.z - b.min.z) / 2;
    // модель може дати власні перешкоди (solids) – тоді проїзди між корпусами вільні
    const X = x + c * cx + s * cz, Z = z - s * cx + c * cz, solid = mod.solids?.() ?? [{ x: cx, z: cz, hw: (b.max.x - b.min.x) * 0.46, hl: (b.max.z - b.min.z) * 0.46, a: 0 }]; for (const q of solid) colliders.add(x + c * q.x + s * q.z, z - s * q.x + c * q.z, q.hw, q.hl, h + q.a, 'building'); lo.visible = false; for (const l of mod.INFO?.labels ?? []) labels?.add(l, x, y, z, h, !!p.lit); items.push({ x: X, z: Z, r, hi, lo, near: true });
  }
  return { waiting, update(f) { for (let i = 0; i < items.length; i++) { const t = items[i], d = Math.hypot(t.x - f.x, t.z - f.z) - t.r; t.near = d < near * (t.near ? 1.06 : 0.94); const on = d < far; t.hi.visible = on && t.near; t.lo.visible = on && !t.near; } } };
}
