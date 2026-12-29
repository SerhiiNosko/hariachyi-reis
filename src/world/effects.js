// Дрібні системи: розмітка-накладки, дроти, сяйво ліхтарів і карта світла, лінзи світлофорів, дим, дощ, маркер, рухомі точкові світла.
import * as THREE from 'three';
import { AIR, U, onlyOwnMaterial, worldMat } from './shared.js';
import { rng } from './noise.js';

export class Decals {
  constructor() { this.p = []; this.i = []; }
  add(q) { const b = this.p.length / 3; for (const [x, y, z] of q) this.p.push(x, y + 0.014, z); const [a, , c] = q, e = q[1], n = (e[2] - a[2]) * (c[0] - a[0]) - (e[0] - a[0]) * (c[2] - a[2]); n > 0 ? this.i.push(b, b + 1, b + 2, b, b + 2, b + 3) : this.i.push(b, b + 2, b + 1, b, b + 3, b + 2); }
  mesh() {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(this.p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(this.p.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setIndex(this.i);
    const m = new THREE.Mesh(g, worldMat({ color: 0xffffff, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -8 }, { fColor: '{float a=texture2D(uNoise,vWP.xz/.9).r,b=texture2D(uNoise,vWP.xz/4.7).g;if(a*.5+b*.5<.36)discard;diffuseColor.rgb=vec3(.7,.7,.68)*(.75+.35*a)*mix(1.,.7,uWet);}', fRough: 'roughnessFactor=mix(.6,.2,uWet);', fSnow: 'sk=clamp((s1-.42)*2.2+(s0-.5)*.7,0.,.8);sc=vec3(.4,.39,.375);' })); m.receiveShadow = true; m.matrixAutoUpdate = false; m.frustumCulled = false; return onlyOwnMaterial(m);
  }
}
export class Wires {
  constructor() { this.p = []; }
  span(a, b, sag, n = 8) { let q = a; for (let i = 1; i <= n; i++) { const t = i / n, c = [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t - 4 * sag * t * (1 - t), a[2] + (b[2] - a[2]) * t]; this.p.push(...q, ...c); q = c; } }
  /** Стрічка сталої ширини на екрані зі згладженим краєм: лінія в 1 піксель під MSAA рветься на цятки. */
  mesh() {
    const n = this.p.length / 6, d = new THREE.InstancedInterleavedBuffer(new Float32Array(this.p), 6), g = new THREE.InstancedBufferGeometry(), px = { value: new THREE.Vector2(1920, 1080) }; g.instanceCount = n;
    g.setAttribute('position', new THREE.Float32BufferAttribute([0, -1, 0, 1, -1, 0, 1, 1, 0, 0, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aA', new THREE.InterleavedBufferAttribute(d, 3, 0)); g.setAttribute('aB', new THREE.InterleavedBufferAttribute(d, 3, 3));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, uPx: px },
      vertexShader: `attribute vec3 aA,aB;uniform vec2 uPx;varying vec3 vW;varying float vS,vR;void main(){vec4 a=viewMatrix*vec4(aA,1.),b=viewMatrix*vec4(aB,1.);float zn=-.12;
        if(a.z>zn&&b.z>zn){gl_Position=vec4(2.,2.,2.,1.);return;} float k0=0.,k1=1.;if(a.z>zn)k0=(zn-a.z)/(b.z-a.z);if(b.z>zn)k1=(zn-a.z)/(b.z-a.z);vec4 v0=mix(a,b,k0),v1=mix(a,b,k1);
        vec4 p0=projectionMatrix*v0,p1=projectionMatrix*v1,p=position.x<.5?p0:p1;vec2 e=(p1.xy/p1.w-p0.xy/p0.w)*uPx;e=length(e)>1e-4?normalize(e):vec2(1.,0.);
        vR=max(.55,.009*projectionMatrix[1][1]*uPx.y*.5/p.w);vS=position.y*(vR+1.);p.xy+=vec2(-e.y,e.x)*vS*2./uPx*p.w;vW=mix(aA,aB,mix(k0,k1,position.x));gl_Position=p;}`,
      fragmentShader: `varying vec3 vW;varying float vS,vR;${AIR}void main(){float d=length(vW-cameraPosition);gl_FragColor=vec4(aerial(vec3(.03),vW),.85*smoothstep(650.,60.,d)*clamp(vR+.5-abs(vS),0.,1.));\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
    m.onBeforeRender = r => { const c = r.getRenderTarget(); if (c) px.value.set(c.width, c.height); else r.getDrawingBufferSize(px.value); m.material.uniformsNeedUpdate = true; };
    m.matrixAutoUpdate = false; m.frustumCulled = false; return m;
  }
}
/** Світло ліхтарів, спечене в карту згори: його читають усі матеріали світу */
export function lampMap(lamps, half, size) {
  const d = new Uint8Array(size * size), f = new Float32Array(size * size), k = size / (2 * half);
  for (const l of lamps) { const h = l.h ?? 8.8, R = h * 3.2, x0 = (l.x + half) * k, z0 = (l.z + half) * k, r = Math.ceil(R * k) + 1; for (let j = Math.floor(z0 - r); j <= z0 + r; j++) for (let i = Math.floor(x0 - r); i <= x0 + r; i++) { if (i < 0 || j < 0 || i >= size || j >= size) continue; const q = Math.hypot((i + 0.5) / k - half - l.x, (j + 0.5) / k - half - l.z) / h, w = Math.max(0, 1 - q / 3.2); f[j * size + i] += l.pow * w * w / (1 + q * q) ** 1.5; } }
  for (let i = 0; i < d.length; i++) d[i] = Math.min(255, f[i] * 150); const t = new THREE.DataTexture(d, size, size, THREE.RedFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; U.uLampMap.value = t; U.uLampK.value = 1 / (2 * half); return t;
}
const BB = 'vec3 R=vec3(viewMatrix[0][0],viewMatrix[1][0],viewMatrix[2][0]),Y=vec3(viewMatrix[0][1],viewMatrix[1][1],viewMatrix[2][1]);';
/** Сяйво навколо світильників: на відстані лишається цяткою, а не зникає */
export function glowMesh(lamps) {
  const q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = lamps.length; const a = new Float32Array(lamps.length * 4), b = new Float32Array(lamps.length * 3); lamps.forEach((l, i) => { a.set([l.x, l.y, l.z, l.r], i * 4); b.set(l.col, i * 3); });
  g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aC', new THREE.InstancedBufferAttribute(b, 3));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { ...U }, vertexShader: `attribute vec4 aP;attribute vec3 aC;varying vec2 v;varying vec3 vC;uniform float uNight,uRain,uFogDens;void main(){${BB}v=position.xy;float d=distance(aP.xyz,cameraPosition),s=max(aP.w*(1.+uRain*.8),d*.0042);float k=uNight*exp(-pow(d*uFogDens*.75,1.4))*smoothstep(.0,.02,uNight);vC=aC*k*mix(1.,.5,smoothstep(20.,400.,d));vec3 p=aP.xyz+(R*position.x+Y*position.y)*s*step(.01,uNight);p+=normalize(cameraPosition-p)*.6;gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: 'varying vec2 v;varying vec3 vC;void main(){float r=length(v);if(r>1.)discard;float a=pow(1.-r,3.)*.75+smoothstep(.2,.0,r)*1.7;gl_FragColor=vec4(vC*a,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' }));
  m.frustumCulled = false; m.renderOrder = 6; m.onBeforeRender = (r, s, c, geo, mt) => { geo.instanceCount = mt === m.material && U.uNight.value > 0.01 ? lamps.length : 0; }; return m;
}
/** Лінзи світлофорів: колір екземпляра змінює setLights */
export function lightHeads(heads) {
  const g = new THREE.CircleGeometry(0.105, 14), m = new THREE.InstancedMesh(g, new THREE.MeshBasicMaterial(), heads.length), M = new THREE.Matrix4(), c = new THREE.Color(), COL = [[1, 0.05, 0.02], [1, 0.55, 0.02], [0.05, 1, 0.42]], pos = [];
  heads.forEach((h, i) => { M.makeRotationY(h.h).setPosition(h.x, h.y, h.z); m.setMatrixAt(i, M); m.setColorAt(i, c.setRGB(0, 0, 0)); pos.push({ x: h.x, y: h.y, z: h.z, r: 0.85, col: [0, 0, 0] }); }); m.frustumCulled = false;
  const gl = glowMesh(pos); gl.onBeforeRender = (r, s, cam, geo, mt) => { geo.instanceCount = mt === gl.material ? heads.length : 0; }; gl.material.vertexShader = gl.material.vertexShader.replace('float k=uNight*', 'float k=(.16+.84*uNight)*').replace('*smoothstep(.0,.02,uNight)', '').replace('*step(.01,uNight)', '');
  /** Переставити лінзу k світлофора id (тимчасовий біля робіт): at = [x, y, z, h] або null – сховати */
  const place = (id, k, at) => heads.forEach((h, i) => { if (h.id !== id || h.k !== k) return; if (at) M.makeRotationY(at[3]).setPosition(at[0], at[1], at[2]); else M.makeScale(0, 0, 0).setPosition(0, -500, 0); m.setMatrixAt(i, M); m.instanceMatrix.needsUpdate = true; const a = gl.geometry.attributes.aP; a.setXYZ(i, ...(at ?? [0, -500, 0])); a.needsUpdate = true; });
  return { mesh: onlyOwnMaterial(m), glow: gl, place, set(id, state) { const on = { red: 0, yellow: 1, green: 2 }[state]; heads.forEach((h, i) => { if (h.id !== id) return; const lit = h.k === (h.cross ? (on === 0 ? 2 : 0) : on), k = lit ? 4.5 : 0.035, q = COL[h.k]; m.setColorAt(i, c.setRGB(q[0] * k, q[1] * k, q[2] * k)); gl.geometry.attributes.aC.setXYZ(i, ...(lit ? q : [0, 0, 0])); }); m.instanceColor.needsUpdate = true; gl.geometry.attributes.aC.needsUpdate = true; } };
}
/** Дим із труб: клуби рухає шейдер за часом */
export function smokeMesh(src, quality) {
  const PER = quality.id === 'low' ? 7 : 16, n = src.length * PER, q = new THREE.PlaneGeometry(2, 2), g = new THREE.InstancedBufferGeometry(), a = new Float32Array(n * 4), b = new Float32Array(n * 3), R = rng(3); g.index = q.index; g.setAttribute('position', q.attributes.position); g.instanceCount = n;
  src.forEach((s, i) => { for (let k = 0; k < PER; k++) { a.set([s.x, s.y, s.z, s.r], (i * PER + k) * 4); b.set([(k + R() * 0.5) / PER, R(), s.k], (i * PER + k) * 3); } }); g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aQ', new THREE.InstancedBufferAttribute(b, 3));
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { ...U }, vertexShader: `attribute vec4 aP;attribute vec3 aQ;varying vec2 v;varying float vA,vS;varying vec3 vW;uniform float uTime;uniform vec2 uWind;void main(){${BB}float t=fract(aQ.x+uTime*.028);float s=aP.w*(1.+t*7.*aQ.z)+t*3.;vec3 c=aP.xyz+vec3(uWind.x,0.,uWind.y)*(t*t*70.+t*26.)+vec3(0.,(1.-pow(1.-t,2.))*30.*aQ.z,0.)+(vec3(aQ.y,fract(aQ.y*7.),fract(aQ.y*13.))-.5)*t*12.;float r=aQ.y*6.28+uTime*.08*(aQ.y-.5);v=mat2(cos(r),sin(r),-sin(r),cos(r))*position.xy;vA=smoothstep(0.,.06,t)*pow(1.-t,1.4);vS=aQ.y;vW=c+(R*position.x+Y*position.y)*s;gl_Position=projectionMatrix*viewMatrix*vec4(vW,1.);}`, fragmentShader: `varying vec2 v;varying float vA,vS;varying vec3 vW;uniform sampler2D uNoise;uniform vec3 uSunCol,uAmb;${AIR}void main(){float r=length(v);float n=texture2D(uNoise,v*.11+vS*7.).g;float a=smoothstep(1.,.15,r+(.5-n)*1.3)*vA*.42;if(a<.004)discard;vec3 c=mix(vec3(.42,.41,.4),vec3(.62),n)*(uAmb*2.1+uSunCol*(.7+.45*v.y));gl_FragColor=vec4(aerial(c,vW),a);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` }));
  m.frustumCulled = false; m.renderOrder = 5; m.onBeforeRender = (r, s, c, geo, mt) => { geo.instanceCount = mt === m.material ? n : 0; }; return m;
}
/** Дощ навколо камери: смуги в нескінченному кубі 36 м */
/** Опади однією сіткою: дощ або сніг. uVel – швидкість камери (пластівці тягнуться назустріч), uBeam – перед вантажівки (x, y, z, курс): світло фар уночі */
export function rainMesh(quality) {
  const lo = quality.id === 'low', n = lo ? 1200 : quality.id === 'high' ? 6000 : 3200, g = new THREE.InstancedBufferGeometry(), R = rng(8), a = new Float32Array(n * 4); for (let i = 0; i < n * 4; i++) a[i] = R(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1, 0, 0, 1, 0, 0, 1, 1, 0, -1, 1, 0], 3)); g.setIndex([0, 1, 2, 0, 2, 3]); g.setAttribute('aP', new THREE.InstancedBufferAttribute(a, 4)); g.instanceCount = 0;
  const own = { uVel: { value: new THREE.Vector3() }, uBeam: { value: new THREE.Vector4() } };
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { ...U, ...own }, vertexShader: `attribute vec4 aP;varying float vA,vK;varying vec2 v;varying vec3 vL;uniform float uTime,uRain,uFall,uNight,uLampK;uniform vec2 uWind;uniform vec3 uVel,uFogCol,uAmb;uniform vec4 uBeam;uniform sampler2D uLampMap;
   void main(){v=position.xy;vK=-1.;vL=(uFogCol+uAmb)*.9+.02;
    if(uFall<.01){vec3 vel=vec3(uWind.x*2.2,-10.5-aP.w*2.,uWind.y*2.2);vec3 c=aP.xyz*vec3(36.,22.,36.)+vel*uTime;vec3 o=cameraPosition-vec3(18.,9.,18.);c=mod(c-o,vec3(36.,22.,36.))+o;vec3 t=normalize(vel),s=normalize(cross(t,c-cameraPosition));float d=length(c-cameraPosition);vA=smoothstep(1.2,4.,d)*smoothstep(19.,9.,d)*uRain;vec3 p=c+s*position.x*(.004+d*.0007)-t*position.y*(.45+aP.w*.3);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);return;}
    vec3 B=vec3(38.,14.,38.),look=-vec3(viewMatrix[0][2],0.,viewMatrix[2][2]),mid=cameraPosition+look*11.,vel=vec3(uWind.x*1.6,-1.2-aP.w*.9,uWind.y*1.6),c=aP.xyz*B+vel*uTime+vec3(sin(uTime*1.1+aP.w*40.),0.,cos(uTime*.9+aP.w*57.))*.35,o=mid-B*vec3(.5,.45,.5);c=mod(c-o,B)+o;
    vec3 e=c-cameraPosition,rel=vel-uVel;float d=length(e),r=max(.009+.012*fract(aP.w*7.),d*.0015),len=length(rel)/110.;vec3 t=normalize(rel),s=cross(t,e/max(d,1e-3));s=length(s)<.05?vec3(1.,0.,0.):normalize(s);vK=len*.5/r;
    vA=smoothstep(${lo ? '4.,8.' : '1.4,3.2'},d)*smoothstep(19.,14.,max(abs(c.x-mid.x),abs(c.z-mid.z)))*uFall*.95/sqrt(1.+vK*.45);
    vec3 F=vec3(-sin(uBeam.w),0.,-cos(uBeam.w)),q=c-uBeam.xyz;float al=dot(q,F),la=length(q-F*al),I=smoothstep(.62,.12,la/max(al,.4))*step(0.,al)*26./(7.+al*al);
    vL=uFogCol*1.05+uAmb*.4+.015+uNight*(vec3(1.,.95,.86)*I*1.5+vec3(1.,.74,.44)*texture2D(uLampMap,c.xz*uLampK+.5).r*.55);
    vec3 p=c+s*position.x*r+t*(position.y-.5)*2.*(r+len*.5);gl_Position=projectionMatrix*viewMatrix*vec4(p,1.);}`, fragmentShader: `varying float vA,vK;varying vec2 v;varying vec3 vL;void main(){float a=vK<0.?.32*(1.-abs(v.x))*smoothstep(0.,.3,v.y)*smoothstep(1.,.6,v.y):smoothstep(1.,.1,length(vec2(v.x,max(abs(v.y-.5)*2.*(1.+vK)-vK,0.))))*(1.-.75*min(vK,1.)*pow(abs(v.y-.5)*2.,2.));gl_FragColor=vec4(vL,vA*a);
   #include <tonemapping_fragment>
   #include <colorspace_fragment>
   }` }));
  const last = new THREE.Vector3(); let fresh = true;
  /** Щокадру: швидкість камери за зсувом і місце фар */
  m.userData.follow = (dt, focus, box) => { const u = own.uVel.value; if (dt > 1e-4) { const k = 1 / dt, x = (focus.x - last.x) * k, y = (focus.y - last.y) * k, z = (focus.z - last.z) * k; if (!fresh && x * x + z * z < 2500) { const q = Math.min(1, dt * 8); u.x += (x - u.x) * q; u.y += (y - u.y) * q; u.z += (z - u.z) * q; } else u.set(0, 0, 0); last.copy(focus); fresh = false; } if (box) own.uBeam.value.set(box.x - Math.sin(box.heading) * 1.4, focus.y + 1, box.z - Math.cos(box.heading) * 1.4, box.heading); };
  m.frustumCulled = false; m.renderOrder = 8; m.onBeforeRender = (r, s, c, geo, mt) => { const k = Math.max(U.uRain.value, U.uFall.value * (lo ? 0.7 : 1)); geo.instanceCount = mt === m.material && k > 0.02 ? Math.ceil(n * k) : 0; }; return m;
}
/** Маркер призначення: стовп світла й рамка дока */
export function markerMesh() {
  const g = new THREE.Group(), u = { ...U, uCol: { value: new THREE.Color(1, 0.62, 0.12) } }, V = 'varying vec2 vUv;varying vec3 vP,vN,vV;void main(){vUv=uv;vP=position;vN=normalMatrix*normal;vV=(modelViewMatrix*vec4(position,1.)).xyz*vec3(1.,0.,1.);gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', mk = (geo, f) => { const m = new THREE.Mesh(geo, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: u, vertexShader: V, fragmentShader: `varying vec2 vUv;varying vec3 vP,vN,vV;uniform float uTime,uNight;uniform vec3 uCol;void main(){${f}\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}` })); m.renderOrder = 7; g.add(onlyOwnMaterial(m)); };
  mk(new THREE.CylinderGeometry(2.2, 2.2, 140, 32, 1, true).translate(0, 70, 0), 'float e=pow(abs(dot(normalize(vN),normalize(vV))),1.5);float a=e*(pow(max(1.-vUv.y,0.),2.2)*mix(.16,.34,uNight)+.4*smoothstep(.035,.0,vUv.y))*(.75+.25*sin(uTime*2.-vUv.y*40.))*mix(1.,.5,uNight);gl_FragColor=vec4(uCol*a,1.);');
  mk(new THREE.PlaneGeometry(4.5, 20).rotateX(-Math.PI / 2).translate(0, 0.06, 0), 'vec2 q=vec2(vUv.x*4.5,vUv.y*20.),d=min(q,vec2(4.5,20.)-q);float e=min(d.x,d.y);float a=smoothstep(.28,.0,e)+.16*step(.5,fract((q.y+q.x)*.5-uTime*.5));gl_FragColor=vec4(uCol*a*mix(.62,.35,uNight),1.);'); g.visible = false; return g;
}
