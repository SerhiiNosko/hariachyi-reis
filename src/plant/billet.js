// Гаряча заготовка зблизька: форма перераховується на місці, решту робить шейдер – температура за поверхнею (край і грань на бойку холодніші), окалина пластинами, складка на торці, тріщини.
// Лише вигляд: сила, висота, температура й тріщини приходять із logic.js.
import * as THREE from 'three';
import { glowRGB } from './build.js';

const SEG = 56, SIDE = 18, CAP = 7, T0 = 450, T1 = 1350, UP = 2;                 // UP – скільки разів тайл окалини вкладається по колу
let shared = null;
function maps(kit) {
  if (shared?.kit === kit) return shared; const { S, n1, n2 } = kit.noise, G = 12, rnd = (x, y, k) => { const s = Math.sin(((x + G) % G) * 127.1 + ((y + G) % G) * 311.7 + k * 74.7) * 43758.5453; return s - Math.floor(s); };
  // комірки Вороного: r – номер пластини, g – відстань до її краю, b – дрібний шум
  const cells = kit.texture((i, x, y, c) => {
    const u = x / S * G + (n1[i] - 0.5) * 0.9, v = y / S * G + (n2[i] - 0.5) * 0.9, a = Math.floor(u), b = Math.floor(v); let d1 = 9, d2 = 9, id = 0;
    for (let q = -2; q <= 2; q++) for (let p = -2; p <= 2; p++) { const dx = a + p + rnd(a + p, b + q, 1) - u, dy = b + q + rnd(a + p, b + q, 2) - v, d = Math.hypot(dx, dy); if (d < d1) { d2 = d1; d1 = d; id = rnd(a + p, b + q, 3); } else if (d < d2) d2 = d; }
    c[0] = id; c[1] = Math.min(1, (d2 - d1) * 1.6); c[2] = n2[i] * 0.55 + n1[i] * 0.45;
  });
  const N = 128, px = new Uint8Array(N * 4), o = [0, 0, 0]; for (let i = 0; i < N; i++) { glowRGB(T0 + (T1 - T0) * i / (N - 1), o); for (let k = 0; k < 3; k++) px[i * 4 + k] = Math.min(255, Math.round(o[k] * 255)); px[i * 4 + 3] = 255; }
  const lut = new THREE.DataTexture(px, N, 1); lut.minFilter = lut.magFilter = THREE.LinearFilter; lut.needsUpdate = true; shared?.lut.dispose(); return (shared = { kit, cells, lut });
}

export function createBillet(kit, color = 0x4a4644) {
  const { cells, lut } = maps(kit), U = { cells: { value: cells }, lut: { value: lut }, uT: { value: 20 }, uScale: { value: 1 }, uPits: { value: 0 }, uCrack: { value: 0 }, uR: { value: 0.02 }, uH: { value: 0.06 }, uR0: { value: 0.02 }, uDie: { value: 0 }, uAir: { value: 1 } };
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.72, metalness: 0.55, emissive: 0xffffff });
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n attribute vec3 mat3d; varying vec3 vM, vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\n vM = mat3d; vP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      uniform sampler2D cells, lut; uniform float uT, uScale, uPits, uCrack, uR, uH, uR0, uDie, uAir; varying vec3 vM, vP;
      float bH, bCrust, bCrack, bGap;`)
      .replace('#include <map_fragment>', `
      vec4 k = texture2D(cells, vM.xy); vec4 k2 = texture2D(cells, vM.xy * 2.3 + .37);
      // пластина тримається, доки її номер менший за частку вцілілої окалини; по краях пластин – світлі щілини
      bCrust = (1. - smoothstep(uScale - .02, uScale + .02, k.r)) * step(.001, uScale); bGap = smoothstep(.05, .24, k.g);
      float pit = uPits * step(.86, k2.r) * smoothstep(.25, .5, k2.g) * (1. - bCrust);
      // тріщини посередині бочки, косі й рвані
      float an = atan(vP.z, vP.x) * 9. / 6.28318, id = floor(an), c0 = abs(fract(an) - .5 + .22 * sin(id * 7.3) + .22 * (k2.b - .5) + .12 * (vP.y / uH - .5) * sin(id * 3.1)) * 6.28318 / 9. * uR;
      float ym = abs(vP.y / uH - .5 + .1 * sin(id * 5.7)); bCrack = uCrack * step(vM.z, .5) * smoothstep(.0011, .0004, c0 + .0022 * max(0., ym - .1)) * smoothstep(.40, .30, ym);
      // складка: колишнє ребро торця вже всередині грані
      float rr = length(vP.xz), fold = step(.5, vM.z) * smoothstep(.0016, .0002, abs(rr - uR0 * (1. + .05 * (k.b - .5)))) * smoothstep(1.06, 1.25, uR / uR0);
      bH = bCrust * bGap * .00045 + k2.b * .00016 - pit * .0006 - bCrack * .0012 - fold * .0005;
      diffuseColor.rgb *= mix(vec3(.62 + .5 * k2.b), vec3(.42, .36, .34) * (.55 + .8 * fract(k.r * 7.3)) * (.75 + .5 * k2.b), bCrust * bGap) * (1. - .75 * pit) * (1. - .95 * bCrack) * (1. - .45 * fold);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n roughnessFactor = clamp(mix(.62 + .3 * k2.b, .92, bCrust), 0., 1.);')
      .replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\n metalnessFactor *= 1. - .7 * bCrust;')
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 px = dFdx(-vViewPosition), py = dFdy(-vViewPosition), a = cross(py, normal), b = cross(normal, px); float D = dot(px, a); normal = normalize(abs(D) * normal - sign(D) * (dFdx(bH) * a + dFdy(bH) * b)); }`)
      .replace('#include <emissivemap_fragment>', `
      float hot = smoothstep(480., 900., uT), eS = max(0., uR - rr), eT = uH - vP.y, eB = vP.y;
      float rim = exp(-(eS + min(eT, eB)) / .006), T = uT + hot * 25. * uAir - uAir * hot * (170. * rim + 150. * uDie * exp(-eB / .006) + 50. * exp(-eS / .005) * step(.5, vM.z)) + hot * 90. * (k.b - .5) + hot * 40. * (k2.b - .5);
      // uAir: у печі окалина така ж гаряча, як метал; темніє вона лише на повітрі
      T -= uAir * hot * (bCrust * mix(60., 250. + 190. * fract(k.r * 7.3) - 60. * k2.b, bGap) + 90. * pit + 40. * fold) - hot * 60. * bCrack;
      vec3 g = texture2D(lut, vec2(clamp((T - ${T0.toFixed(1)}) / ${(T1 - T0).toFixed(1)}, 0., 1.), .5)).rgb;
      totalEmissiveRadiance = g * (.62 + .55 * smoothstep(750., 1250., T)) * (.5 + .5 * pow(abs(dot(normal, normalize(vViewPosition))), .7)) * (1. + (1. - uAir) * 1.3 * smoothstep(850., 1150., T));`);
  };
  // сітка: торець, бік, торець; mat3d – координати матеріалу (їх кування не змінює, тож малюнок тече разом із металом)
  const rows = []; for (let i = 0; i <= CAP; i++) rows.push([0, i / CAP]); for (let i = 0; i <= SIDE; i++) rows.push([1, i / SIDE]); for (let i = 0; i <= CAP; i++) rows.push([2, 1 - i / CAP]);
  const n = rows.length * (SEG + 1), pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), m3 = new Float32Array(n * 3), idx = [];
  for (let r = 0; r < rows.length - 1; r++) { if (rows[r][0] !== rows[r + 1][0]) continue; for (let i = 0; i < SEG; i++) { const a = r * (SEG + 1) + i, b = a + 1, c = a + SEG + 1, d = c + 1; idx.push(a, c, b, b, c, d); } }
  const geo = new THREE.BufferGeometry(); for (const [k, a] of [['position', pos], ['normal', nor], ['mat3d', m3]]) geo.setAttribute(k, new THREE.BufferAttribute(a, 3)); geo.setIndex(idx); geo.boundingSphere = new THREE.Sphere(new THREE.Vector3(0, 0.05, 0), 0.2);
  const mesh = new THREE.Mesh(geo, mat); mesh.castShadow = true; mesh.receiveShadow = true;
  return {
    mesh, mat,
    /** d, h, barrel – як у billetGeometry; d0, h0 – розміри до кування */
    shape(d, h, barrel = 0, d0 = d, h0 = h) {
      const R = d / 2000 / (1 + barrel / 6), H = h / 1000,          // об'єм бочки = об'єму циліндра d × h
        R0 = d0 / 2000, H0 = h0 / 1000, rc = R * (1 - barrel * 0.5), ch = Math.min(0.0028, H * 0.1), eps = Math.log(h0 / h), q = 0.012 * Math.min(1.5, eps), tile = 6.28318 * R0 / UP;
      U.uR.value = R * (1 + barrel * 0.5); U.uH.value = H; U.uR0.value = R0;
      rows.forEach(([zone, u], r) => {
        for (let i = 0; i <= SEG; i++) {
          const a = i / SEG * 6.28318, w = 1 + q * (0.6 * Math.sin(2 * a + 1.1) + 0.5 * Math.sin(3 * a + 2.3) + 0.25 * Math.sin(5 * a)), k = (r * (SEG + 1) + i) * 3; let rad, y, nr, ny;
          if (zone === 1) { const t = u * 2 - 1, e = Math.max(0, Math.abs(t) - (1 - ch * 2 / H)) / (ch * 2 / H); rad = R * (1 - barrel * 0.5 + barrel * (1 - t * t)) - ch * (1 - Math.sqrt(Math.max(0, 1 - e * e * 0.98))) ; y = u * H; const slope = barrel * R * -2 * t * 2 / H; ny = -slope; nr = 1; if (e > 0) { ny += Math.sign(t) * e * 1.6; nr = Math.max(0.15, 1 - e * 0.75); } }
          else { rad = u * (rc - ch * 0.86); y = zone ? H : 0; nr = 0; ny = zone ? 1 : -1; const rise = 0.0009 * Math.min(1, eps) * (1 - u * u); y += zone ? rise : 0; }
          const l = Math.hypot(nr, ny), c = Math.cos(a), s = Math.sin(a); pos[k] = c * rad * w; pos[k + 1] = y; pos[k + 2] = s * rad * w; nor[k] = c * nr / l; nor[k + 1] = ny / l; nor[k + 2] = s * nr / l;
          if (zone === 1) { m3[k] = i / SEG * UP; m3[k + 1] = u * H0 / tile; m3[k + 2] = 0; } else { const ru = u * R0 / tile; m3[k] = c * ru + 0.31; m3[k + 1] = s * ru + 0.57; m3[k + 2] = 1; }
        }
      });
      for (const k of ['position', 'normal', 'mat3d']) geo.attributes[k].needsUpdate = true;
    },
    setT(T) { U.uT.value = T; }, setScale(k) { U.uScale.value = k; }, get scale() { return U.uScale.value; }, setPits(on) { U.uPits.value = on ? 1 : 0; }, setCrack(on) { U.uCrack.value = on ? 1 : 0; }, onDie(k) { U.uDie.value = k; }, setAir(k) { U.uAir.value = k; },
    dispose() { geo.dispose(); mat.dispose(); }
  };
}
