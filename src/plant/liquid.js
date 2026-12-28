// Дзеркало рідини в гартівному баку: брижі, хвилі від деталі, піна над нею, плавуча окалина. Лише вигляд, на криву охолодження не впливає.
import * as THREE from 'three';
import { detailTexture } from './models/load.js';

const LOOK = {
  water: { color: 0x26393a, rough: 0.05, clear: 0.5, slow: 1, wave: 1, foam: 'vec3(.78, .84, .84)', dirt: 'vec3(.10, .055, .03)', dirtK: 0.5 },
  oil: { color: 0x0d0704, rough: 0.09, clear: 0.94, slow: 0.45, wave: 0.55, foam: 'vec3(.16, .095, .05)', dirt: 'vec3(.012, .009, .008)', dirtK: 0.35 }
};

/** kind: water | oil. set({ x, z, k }) – де занурено деталь (місцеві метри) і як бурхливо, 0…1 */
export function createLiquid(kit, kind, w, d) {
  const q = LOOK[kind], U = { nMap: { value: detailTexture(kit) }, uT: { value: 0 }, uC: { value: new THREE.Vector2() }, uA: { value: 0 } };
  const mat = new THREE.MeshStandardMaterial({ color: q.color, roughness: q.rough, metalness: 0, transparent: true, envMapIntensity: 1.7 });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n varying vec2 vQ;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vQ = position.xz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D nMap; uniform float uT, uA; uniform vec2 uC; varying vec2 vQ;
      float lvl(vec2 p) {
        float t = uT * ${q.slow.toFixed(2)}, r = length(p - uC), k = ${q.wave.toFixed(2)}; vec2 w = p + .03 * sin(p.yx * 11. + t * .4);
        float h = .0006 * sin(dot(w, vec2(21., 13.)) + t * 1.1) + .0005 * sin(dot(w, vec2(-17., 29.)) - t * 1.4) + .00022 * sin(dot(w, vec2(43., -31.)) + t * 2.1) + .00012 * sin(dot(w, vec2(-61., -47.)) - t * 2.7);
        h = h * (1. + 2.5 * uA) + .0013 * uA * sin(r * 58. - t * 13.) * exp(-r * 5.);
        return k * (h + .0024 * uA * smoothstep(.2, .02, r) * sin(dot(w, vec2(91., 67.)) + t * 9.) * sin(dot(w, vec2(-79., 103.)) - t * 11.));
      }`)
      .replace('#include <map_fragment>', `
      float r0 = length(vQ - uC); vec2 dr = vec2(uT * .004, uT * .003) * ${q.slow.toFixed(2)}; float n0 = texture2D(nMap, vQ * 3.2 + vec2(uT * .05, -uT * .04)).b, n2 = texture2D(nMap, vQ * 5. + dr).b;
      float edge = smoothstep(.13, .0, min(${(w / 2).toFixed(3)} - abs(vQ.x), ${(d / 2).toFixed(3)} - abs(vQ.y))), pat = .5 + .5 * sin(vQ.x * 9. + 2.1 * sin(vQ.y * 7. + 1.3)) * sin(vQ.y * 8. + 1.7 * sin(vQ.x * 6.));
      float dirt = smoothstep(.70, .80, n2 * .5 + edge * .42 + pat * .16) * (1. - .8 * uA * smoothstep(.34, .1, r0)) * ${q.dirtK.toFixed(2)};
      float foam = uA * smoothstep(.24, .13, r0 + .12 * (n0 - .5)) * mix(.0, 1., smoothstep(.05, .13, r0)) * smoothstep(.40, .66, n0);
      diffuseColor.rgb = mix(mix(diffuseColor.rgb * (.85 + .3 * pat), ${q.dirt}, dirt), ${q.foam}, foam * .7);
`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = mix(roughnessFactor, .75, max(foam, dirt));')
      .replace('#include <normal_fragment_maps>', `
      { const float e = .004; float h0 = lvl(vQ); vec3 g = vec3((lvl(vQ + vec2(e, 0.)) - h0) / e, 0., (lvl(vQ + vec2(0., e)) - h0) / e); normal = normalize((viewMatrix * vec4(normalize(vec3(-g.x, 1., -g.z)), 0.)).xyz); }
      float fres = pow(1. - clamp(dot(normal, normalize(vViewPosition)), 0., 1.), 4.); diffuseColor.a = mix(${q.clear.toFixed(2)} * (1. - .4 * uA * smoothstep(.17, .05, r0)), 1., max(fres, max(foam * .8, dirt)));`);
  };
  mat.customProgramCacheKey = () => 'liquid-' + kind;
  const geo = new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), mesh = new THREE.Mesh(geo, mat); mesh.renderOrder = 2; mesh.receiveShadow = true;
  let want = 0;
  return { mesh, set(o) { if (o.x != null) U.uC.value.set(o.x, o.z ?? 0); if (o.k != null) want = o.k; }, update(dt) { U.uT.value += dt * (1 + 1.5 * U.uA.value); U.uA.value += (want - U.uA.value) * Math.min(1, dt * (want > U.uA.value ? 9 : 1.6)); }, dispose() { geo.dispose(); mat.dispose(); } };
}
