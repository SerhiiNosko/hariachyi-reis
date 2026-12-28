// Затінення в кутках і під предметами (GTAO) з глибини готового кадру: сцену вдруге не малюємо. Половинна роздільність + розмиття за глибиною.
import * as THREE from 'three';
import { DEPTH, Fx, depthUniforms, setDepth, target } from './fx.js';

export function createAO() {
  const a = target(4, 4, { format: THREE.RGFormat, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter }), b = a.clone();
  const px = { value: new THREE.Vector2() }, main = new Fx(`${DEPTH} uniform vec2 uPx; uniform float uR, uK;
    #define PI 3.14159265
    void main(){
      float z = viewZ(vUv); if (z > 260.0) { gl_FragColor = vec4(1.0, z, 0.0, 1.0); return; }
      vec3 p = viewPos(vUv, z), l = viewPos(vUv - vec2(uPx.x, 0.0), viewZ(vUv - vec2(uPx.x, 0.0))), r = viewPos(vUv + vec2(uPx.x, 0.0), viewZ(vUv + vec2(uPx.x, 0.0))), d = viewPos(vUv - vec2(0.0, uPx.y), viewZ(vUv - vec2(0.0, uPx.y))), t = viewPos(vUv + vec2(0.0, uPx.y), viewZ(vUv + vec2(0.0, uPx.y)));
      vec3 dx = abs(l.z - p.z) < abs(r.z - p.z) ? p - l : r - p, dy = abs(d.z - p.z) < abs(t.z - p.z) ? p - d : t - p, n = normalize(cross(dx, dy)), V = normalize(-p);
      float rad = uR * mix(1.0, 2.2, smoothstep(12.0, 60.0, z)), rp = min(rad / (z * uProj.y) * 0.5, 0.11); if (rp / uPx.y < 1.3) { gl_FragColor = vec4(1.0, z, 0.0, 1.0); return; }
      vec2 q = mod(gl_FragCoord.xy - 0.5, 4.0); float nA = (mod(q.x + q.y, 4.0) * 4.0 + q.x) / 16.0, nS = fract((q.y - q.x) * 0.25 + 0.125), sum = 0.0;
      for (int s = 0; s < 3; s++) {
        float phi = (float(s) + nA) * PI / 3.0; vec2 w = vec2(cos(phi), sin(phi)); vec3 dv = vec3(w, 0.0), od = dv - V * dot(dv, V), ax = normalize(cross(od, V)), pn = n - ax * dot(n, ax); float len = length(pn), cg = clamp(dot(pn, V) / max(len, 1e-4), -1.0, 1.0), g = (dot(od, pn) < 0.0 ? -1.0 : 1.0) * acos(cg);
        vec2 h = vec2(-1.0);
        for (int k = 0; k < 5; k++) { float f = (float(k) + nS) / 5.0; f = f * f + 1.2 * uPx.y / rp; vec2 o = w * f * rp * vec2(uPx.x / uPx.y, 1.0);
          for (int e = 0; e < 2; e++) { vec2 uv = e == 0 ? vUv - o : vUv + o; vec3 v = viewPos(uv, viewZ(uv)) - p; float m = dot(v, v), c = dot(v, V) / sqrt(m + 1e-6); c = mix(c, -1.0, clamp(m / (rad * rad), 0.0, 1.0)); if (e == 0) h.x = c > h.x ? c : mix(h.x, c, 0.18); else h.y = c > h.y ? c : mix(h.y, c, 0.18); } }
        float h1 = g + max(-acos(clamp(h.x, -1.0, 1.0)) - g, -PI * 0.5), h2 = g + min(acos(clamp(h.y, -1.0, 1.0)) - g, PI * 0.5);
        sum += len * 0.25 * ((-cos(2.0 * h1 - g) + cg + 2.0 * h1 * sin(g)) + (-cos(2.0 * h2 - g) + cg + 2.0 * h2 * sin(g)));
      }
      float ao = clamp(sum / 3.0, 0.0, 1.0); ao = mix(1.0, pow(ao, uK), exp(-z * 0.011)); gl_FragColor = vec4(ao, z, 0.0, 1.0);
    }`, { ...depthUniforms(), uPx: px, uR: { value: 1.3 }, uK: { value: 1.5 } });
  const blur = new Fx(`uniform sampler2D tA; uniform vec2 uPx; void main(){ vec2 c = texture2D(tA, vUv).rg; float s = 0.0, w = 0.0;
    for (int x = -2; x < 2; x++) for (int y = -2; y < 2; y++) { vec2 q = texture2D(tA, vUv + vec2(x, y) * uPx).rg; float k = exp(-abs(q.g - c.g) / (0.02 * c.g + 0.02)); s += q.r * k; w += k; } gl_FragColor = vec4(w > 0.01 ? s / w : c.r, c.g, 0.0, 1.0); }`, { tA: { value: a.texture }, uPx: px });
  return {
    texture: b.texture, px,
    size(w, h) { w = Math.ceil(w / 2); h = Math.ceil(h / 2); a.setSize(w, h); b.setSize(w, h); px.value.set(1 / w, 1 / h); },
    render(r, camera, depth) { setDepth(main.u, camera, depth); main.to(r, a); blur.to(r, b); },
    dispose() { a.dispose(); b.dispose(); main.dispose(); blur.dispose(); }
  };
}
