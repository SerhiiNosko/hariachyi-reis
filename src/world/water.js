// Дніпро: хвилі кількома шарами шуму, відбиття неба з карти неба (разом із хмарами), сонячна доріжка, глибина біля берега.
import * as THREE from 'three';
import { AIR, U, onlyOwnMaterial } from './shared.js';
export function createWater({ sky, roads, root, terrain }) {
  const { level: WATER, streams: STREAMS, mainShore, riverHalf, riverZ } = roads.rivers, { half } = roads.map;
  const pos = [], dep = [], idx = [], STEP = 32, K = 12, X = half + 2400;
  for (let x = -X, i = 0; x <= X; x += STEP, i++) for (let k = 0; k <= K; k++) {
    const t = k / K * 2 - 1, w = riverHalf(x) * Math.hypot(1, (riverZ(x + 4) - riverZ(x - 4)) / 8) + 16, z = riverZ(x) + t * w;   // берег відміряно впоперек течії (river.js, mainShore), а полотно – уздовж z
    pos.push(x, WATER, z); const g = Math.abs(x) < half && Math.abs(z) < half ? terrain.gridHeight(x, z) : WATER - 4; dep.push(Math.max(0, Math.min(1, (WATER - g) / 4)));
    if (i && k) { const a = i * (K + 1) + k, b = a - 1, c = a - K - 1, d = c - 1; idx.push(d, b, c, c, b, a); }
  }
  for (const s of STREAMS) for (let i = 0, first = pos.length / 3; i < s.n; i++) {
    const a = Math.max(0, i - 1), b = Math.min(s.n - 1, i + 1), dx = s.x[b] - s.x[a], dz = s.z[b] - s.z[a], l = Math.hypot(dx, dz), w = s.half[i] + 5, KS = 6;
    for (let k = 0; k <= KS; k++) { const t = k / KS * 2 - 1, x = s.x[i] - dz / l * t * w, z = s.z[i] + dx / l * t * w, y = s.y[i] - (mainShore(x, z) < 0 ? 0.04 : 0); pos.push(x, y, z); dep.push(Math.max(0, Math.min(1, (y - terrain.gridHeight(x, z)) / 2.2)) * 0.7); if (i && k) { const q = first + i * (KS + 1) + k; idx.push(q - KS - 2, q - 1, q - KS - 1, q - KS - 1, q - 1, q); } }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aDep', new THREE.Float32BufferAttribute(dep, 1)); g.setIndex(idx); g.computeBoundingSphere();
  const m = new THREE.ShaderMaterial({
    transparent: true, side: THREE.DoubleSide, uniforms: { ...U, ...sky.skyUniforms }, vertexShader: 'attribute float aDep;varying vec3 vW;varying float vDp;void main(){vW=position;vDp=aDep;gl_Position=projectionMatrix*viewMatrix*vec4(position,1.);}',
    fragmentShader: `varying vec3 vW;varying float vDp;uniform float uTime,uRain,uNight;uniform vec3 uSunCol,uAmb;uniform vec2 uWind;uniform sampler2D uNoise;${AIR}${sky.SKY_SAMPLE}
     float H(vec2 p){float t=uTime;return texture2D(uNoise,p/47.+vec2(.011,.006)*t).g*1.1+texture2D(uNoise,p.yx/19.-vec2(.012,.017)*t).g*.5+texture2D(uNoise,p/6.3+vec2(.05,-.03)*t).g*.2;}
     void main(){vec2 p=vW.xz;float d=length(vW-cameraPosition),e=.35+d*.004;float h=H(p);vec2 gr=vec2(H(p+vec2(e,0.))-h,H(p+vec2(0.,e))-h)/e;float calm=smoothstep(.35,.62,texture2D(uNoise,p/390.+uTime*.0012).g);
      vec3 n=normalize(vec3(-gr.x,mix(1.15,2.6,calm)*(1.+d*.0055),-gr.y));vec3 v=normalize(cameraPosition-vW);float f=.02+.98*pow(1.-max(dot(n,v),0.),5.);f*=mix(1.,.6,smoothstep(40.,420.,d));vec3 r=reflect(-v,n);r.y=abs(r.y)+.004;r=normalize(r);
      vec3 sky=skyLut(r).rgb;vec3 deep=mix(vec3(.036,.056,.040),vec3(.020,.044,.046),vDp)*(uAmb*2.6+uSunCol*.55);deep=mix(deep*1.5+vec3(.05,.042,.022)*uSunCol,deep,smoothstep(0.,.45,vDp));
      vec3 c=mix(deep,sky,f);float s=max(dot(r,uSunDir),0.);c+=uSunCol*(pow(s,900.)*60.+pow(s,140.)*2.2)*step(.001,uSunDir.y)*(1.-uRain);
      float foam=smoothstep(.12,.02,vDp+.05*sin(uTime*.9+h*30.))*.35;c=mix(c,vec3(.55)*(uAmb+uSunCol*.6),foam*.5);
      gl_FragColor=vec4(aerial(c,vW),smoothstep(0.,.06,vDp));
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
     }`
  });
  const mesh = onlyOwnMaterial(new THREE.Mesh(g, m)); mesh.renderOrder = 2; mesh.matrixAutoUpdate = false; root.add(mesh); return { mesh };
}
