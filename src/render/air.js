// Сонце в повітрі: серпанок біля землі світиться до сонця, а крони й будинки лишають у ньому смуги тіні.
// Туман (aerial у world/shared.js) сонячне світло вже має, тож удруге його не додаємо, а лише прибираємо з нього затінену частку.
// Промінь від камери йде крізь ті самі каскадні карти тіней. Половинна роздільність + розмиття за глибиною.
import * as THREE from 'three';
import { DEPTH, Fx, depthUniforms, setDepth, target } from './fx.js';
import { U } from '../world/shared.js';

export function createAir() {
  const o = { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }, a = target(4, 4, o), b = target(4, 4, o), px = { value: new THREE.Vector2() }, dir = new THREE.Vector3();
  const main = new Fx(`#include <packing>
    ${DEPTH} uniform highp sampler2D tS0, tS1, tS2; uniform mat4 uM[3], uCam; uniform vec3 uDir, uSun, uFocus; uniform vec4 uHaze; uniform vec3 uFogSun; uniform float uMist; uniform sampler2D uCloudMap; uniform vec2 uCloudOff; uniform float uCloudShade;   // uHaze: густина, висота шару, витягнутість, далина
    bool inside(vec3 c){ return max(abs(c.x - 0.5), abs(c.y - 0.5)) < 0.49 && c.z < 1.0; }
    float vis(vec3 w){ vec4 q = vec4(w, 1.0); vec3 c = (uM[0] * q).xyz; if (inside(c)) return step(c.z, unpackRGBAToDepth(textureLod(tS0, c.xy, 0.0)));
      c = (uM[1] * q).xyz; if (inside(c)) return step(c.z, unpackRGBAToDepth(textureLod(tS1, c.xy, 0.0))); c = (uM[2] * q).xyz; return inside(c) ? step(c.z, unpackRGBAToDepth(textureLod(tS2, c.xy, 0.0))) : 1.0; }
    void main(){
      float z = viewZ(vUv); vec3 v = viewPos(vUv, z), eye = uCam[3].xyz, d = mat3(uCam) * v; float len = length(d), L = min(len, uHaze.w); d /= len;
      vec2 q = mod(gl_FragCoord.xy - 0.5, 4.0); float j = (mod(q.x * 2.0 + q.y * 3.0 + floor(q.y * 0.5), 4.0) * 4.0 + mod(q.x + q.y * 2.0, 4.0) + 0.5) / 16.0, sum = 0.0, dark = 0.0, od = 0.0;
      for (int i = 0; i < STEPS; i++) { float u = (float(i) + j) / float(STEPS), t = L * u * sqrt(u), ds = 1.5 * L * sqrt(u) / float(STEPS); vec3 w = eye + d * t; float s = vis(w), k = uMist * 0.012 * exp(-max(w.y + 11.0, 0.0) * 0.3) * ds; sum += s * exp(-max(w.y - uFocus.y, 0.0) / uHaze.y) * ds; od += k; dark += (1.0 - s) * k * exp(-od); }
      float g = uHaze.z, m = dot(d, uDir), ph = mix(0.0796, 0.0796 * (1.0 - g * g) / pow(1.0 + g * g - 2.0 * g * m, 1.5), 0.8); vec2 cl = (eye.xz + uDir.xz / max(uDir.y, 0.12) * 1500.0) / 9000.0 + uCloudOff;
      float shade = 1.0 - uCloudShade * smoothstep(0.12, 0.55, texture2D(uCloudMap, cl).r); m = max(m, 0.0); gl_FragColor = vec4(uSun * ph * uHaze.x * sum * shade - uFogSun * (0.45 * pow(m, 5.0) + 0.55 * pow(m, 40.0)) * dark, z);
    }`, { ...depthUniforms(), tS0: { value: null }, tS1: { value: null }, tS2: { value: null }, uM: { value: [0, 1, 2].map(() => new THREE.Matrix4()) }, uCam: { value: new THREE.Matrix4() }, uDir: { value: dir }, uSun: { value: new THREE.Color() }, uHaze: { value: new THREE.Vector4(5e-4, 14, 0.74, 150) }, uFocus: U.uFocus, uFogSun: U.uFogSun, uMist: U.uMist, uCloudMap: U.uCloudMap, uCloudOff: U.uCloudOff, uCloudShade: U.uCloudShade }, { STEPS: 18 });
  const blur = new Fx(`uniform sampler2D tA; uniform vec2 uPx; void main(){ vec4 c = texture2D(tA, vUv), s = vec4(0.0);
    for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) { vec4 q = texture2D(tA, vUv + vec2(x, y) * uPx); s += vec4(q.rgb, 1.0) * exp(-abs(q.a - c.a) / (0.05 * c.a + 0.05)); } gl_FragColor = vec4(s.a > 0.01 ? s.rgb / s.a : c.rgb, c.a); }`, { tA: { value: a.texture }, uPx: px });
  return {
    texture: b.texture, haze: main.u.uHaze.value,
    size(w, h) { w = Math.ceil(w / 2); h = Math.ceil(h / 2); a.setSize(w, h); b.setSize(w, h); px.value.set(1 / w, 1 / h); },
    /** rig – каскади сцени; без сонця чи карт повітря прозоре: повертає false */
    render(r, camera, depth, rig) {
      if (!rig || rig.sun.intensity < 0.02 || rig.lights.some(l => !l.shadow.map)) return false; const u = main.u, { sun, lights } = rig;
      setDepth(u, camera, depth); u.uCam.value.copy(camera.matrixWorld); dir.copy(sun.position).sub(sun.target.position).normalize(); u.uSun.value.copy(sun.color).multiplyScalar(sun.intensity);
      lights.forEach((l, i) => { u['tS' + i].value = l.shadow.map.texture; u.uM.value[i].copy(l.shadow.matrix); }); const low = 1 - THREE.MathUtils.smoothstep(dir.y, 0.1, 0.5); u.uHaze.value.x = 4e-4 + 1.4e-3 * low * low;       // удень повітря прозоре, при низькому сонці видно пил і вологу
      main.to(r, a); blur.to(r, b); return true;
    },
    dispose() { a.dispose(); b.dispose(); main.dispose(); blur.dispose(); }
  };
}
