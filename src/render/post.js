// Конвеєр кадру на high: сцена з глибиною (MSAA 4×) → затінення й сонце в повітрі → сяйво → автоекспозиція → тон і колір.
// Згладжування – саме MSAA, без SMAA: той підганяє краї за формою і вигинав рівні вікна й карнизи.
import * as THREE from 'three';
import { DEPTH, Fx, depthUniforms, setDepth, target } from './fx.js';
import { createAO } from './ao.js';
import { createAir } from './air.js';
import { TONE } from './tone.js';

const LUM = 'float lum(vec3 c){ return dot(c, vec3(0.2126, 0.7152, 0.0722)); }';

export function createPost() {
  const scene = target(4, 4, { samples: 4, depthBuffer: true, depthTexture: new THREE.DepthTexture(4, 4, THREE.UnsignedIntType) }), lit = target(4, 4), ao = createAO(), air = createAir();
  const N = 6, down = Array.from({ length: N }, () => target(4, 4)), up = Array.from({ length: N - 1 }, () => target(4, 4));
  const meter = target(64, 32, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter }), eyeRT = [0, 1].map(() => target(1, 1, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter })); let e = 0, blind = true;
  const mix1 = new Fx(`${DEPTH} uniform sampler2D tC, tAO, tAir; uniform vec2 uPx; uniform float uAO, uAir;
    void main(){ vec3 c = texture2D(tC, vUv).rgb; float z = viewZ(vUv); vec2 g = vUv / uPx - 0.5, f = fract(g), b = (floor(g) + 0.5) * uPx; float s = 0.0, w = 0.0; vec3 l = vec3(0.0);
      for (int i = 0; i < 4; i++) { vec2 o = vec2(i & 1, i >> 1), q = texture2D(tAO, b + o * uPx).rg; float k = mix(1.0 - f.x, f.x, o.x) * mix(1.0 - f.y, f.y, o.y) * exp(-abs(q.g - z) / (0.03 * z + 0.03)) + 1e-4; s += q.r * k; l += texture2D(tAir, b + o * uPx).rgb * k; w += k; }
      float a = mix(1.0, s / w, uAO); c *= mix(vec3(a), vec3(1.0), clamp(c * 0.35 - 0.25, 0.0, 1.0)); c = max(c + l / w * uAir, c * 0.4); gl_FragColor = vec4(min(c, vec3(400.0)), 1.0); }`, { ...depthUniforms(), tC: { value: scene.texture }, tAO: { value: ao.texture }, tAir: { value: air.texture }, uAir: { value: 0 }, uPx: ao.px, uAO: { value: 0.9 } });
  const dn = new Fx(`uniform sampler2D tC; uniform vec2 uPx; uniform float uFirst; ${LUM}
    vec4 T(float x, float y){ vec4 c = texture2D(tC, vUv + vec2(x, y) * uPx); return c; }
    void main(){ vec4 a = T(-1., 1.), b = T(1., 1.), c = T(-1., -1.), d = T(1., -1.), e = T(0., 0.), l = T(-2., 0.), r = T(2., 0.), t = T(0., 2.), u = T(0., -2.), m = T(-2., 2.), n = T(2., 2.), o = T(-2., -2.), p = T(2., -2.);
      vec4 g0 = (a + b + c + d) * .25, g1 = (m + t + l + e) * .25, g2 = (t + n + e + r) * .25, g3 = (l + e + o + u) * .25, g4 = (e + r + u + p) * .25;
      if (uFirst > .5) { vec4 w = vec4(1. / (1. + lum(g1.rgb)), 1. / (1. + lum(g2.rgb)), 1. / (1. + lum(g3.rgb)), 1. / (1. + lum(g4.rgb))); float k = 1. / (1. + lum(g0.rgb)); gl_FragColor = (g0 * k * .5 + (g1 * w.x + g2 * w.y + g3 * w.z + g4 * w.w) * .125) / (k * .5 + dot(w, vec4(.125))); }
      else gl_FragColor = g0 * .5 + (g1 + g2 + g3 + g4) * .125; }`, { tC: { value: null }, uPx: { value: new THREE.Vector2() }, uFirst: { value: 0 } });
  const us = new Fx(`uniform sampler2D tC, tB; uniform vec2 uPx; uniform float uW; void main(){ vec3 s = vec3(0.0); for (int x = -1; x < 2; x++) for (int y = -1; y < 2; y++) s += texture2D(tC, vUv + vec2(x, y) * uPx).rgb * float((2 - abs(x)) * (2 - abs(y))); gl_FragColor = vec4(mix(texture2D(tB, vUv).rgb, s / 16.0, uW), 1.0); }`, { tC: { value: null }, tB: { value: null }, uPx: { value: new THREE.Vector2() }, uW: { value: 0.6 } });
  // експонометр: логарифм яскравості, центр і нижня половина кадру важать більше за небо
  const met = new Fx(`uniform sampler2D tC; ${LUM} void main(){ float l = log(clamp(lum(texture2D(tC, vUv).rgb), 0.002, 6.0)); vec2 q = (vUv - vec2(0.5, 0.42)) * vec2(1.3, 1.7); float w = exp(-dot(q, q) * 2.6) + 0.08; gl_FragColor = vec4(l * w, w, 0.0, 1.0); }`, { tC: { value: down[2].texture } });
  const ada = new Fx(`uniform sampler2D tM, tP; uniform vec4 uE; uniform vec2 uLim; void main(){ vec2 m = textureLod(tM, vec2(0.5), 8.0).rg; float t = clamp(pow(uE.x / exp(m.r / m.g), uE.y), uLim.x, uLim.y), p = texture2D(tP, vec2(0.5)).r; gl_FragColor = vec4(uE.z > 1e3 ? t : p + (t - p) * (1.0 - exp(-uE.z * (t < p ? 1.7 : 0.8))), 0.0, 0.0, 1.0); }`, { tM: { value: meter.texture }, tP: { value: null }, uE: { value: new THREE.Vector4(0.2, 0.5, 0, 0) }, uLim: { value: new THREE.Vector2(0.5, 1.8) } });
  const fin = new Fx(`uniform sampler2D tC, tB, tE; uniform float uBloom, uVig; ${TONE}
    void main(){ float ex = texture2D(tE, vec2(0.5)).r; vec3 c = mix(texture2D(tC, vUv).rgb, texture2D(tB, vUv).rgb, uBloom) * ex; vec2 q = vUv - 0.5; c *= 1.0 - uVig * smoothstep(0.25, 0.8, dot(q, q) * 1.6);
      c = grade(c);
      c += (fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(0.06711056, 0.00583715)))) - 0.5) / 255.0; gl_FragColor = vec4(c, 1.0); }`, { tC: { value: lit.texture }, tB: { value: up[0].texture }, tE: { value: null }, uBloom: { value: 0.075 }, uVig: { value: 0.22 } });
  return {
    scene, look: { haze: air.haze, ao: mix1.u.uAO, bloom: fin.u.uBloom, exposure: ada.u.uE.value, limits: ada.u.uLim.value, radius: us.u.uW },
    size(w, h) { scene.setSize(w, h); lit.setSize(w, h); ao.size(w, h); air.size(w, h); for (let i = 0; i < N; i++) { w = Math.max(1, w >> 1); h = Math.max(1, h >> 1); down[i].setSize(w, h); up[i]?.setSize(w, h); } blind = true; },
    /** Камера перестрибнула або змінилася сцена – очі звикають одразу */
    cut() { blind = true; },
    render(r, camera, dt, rig = null) {
      ao.render(r, camera, scene.depthTexture); mix1.u.uAir.value = air.render(r, camera, scene.depthTexture, rig) ? 1 : 0; setDepth(mix1.u, camera, scene.depthTexture); mix1.to(r, lit);
      let src = lit; for (let i = 0; i < N; i++) { dn.u.tC.value = src.texture; dn.u.uPx.value.set(1 / src.width, 1 / src.height); dn.u.uFirst.value = i ? 0 : 1; dn.to(r, down[i]); src = down[i]; }
      for (let i = N - 2; i >= 0; i--) { us.u.tC.value = src.texture; us.u.tB.value = down[i].texture; us.u.uPx.value.set(1 / src.width, 1 / src.height); us.to(r, up[i]); src = up[i]; }
      met.to(r, meter); ada.u.tP.value = eyeRT[e].texture; ada.u.uE.value.z = blind ? 1e4 : dt; blind = false; e = 1 - e; ada.to(r, eyeRT[e]);
      fin.u.tE.value = eyeRT[e].texture; fin.to(r, null);
    },
    dispose() { [scene, lit, meter, ...eyeRT, ...down, ...up].forEach(t => t.dispose()); scene.depthTexture.dispose(); [mix1, dn, us, met, ada, fin, ao, air].forEach(q => q.dispose()); }
  };
}
