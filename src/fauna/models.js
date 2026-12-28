// Тварини в кадрі: форми з data.js (dev/fauna/build.py), кроки, шия, хвіст і дзьоб – у вершинному шейдері, плями масті – у фрагментному.
// На вид і рівень – одна сітка InstancedMesh; матеріал і програма спільні для всіх видів. Осі гри: y – угору, −z – уперед.
import * as THREE from 'three';
import { unzlibSync } from 'three/addons/libs/fflate.module.js';
import { worldMat } from '../world/shared.js';
import { FAUNA } from './data.js';

export const KINDS = Object.keys(FAUNA), NEAR_MAX = 1500, FAR_MAX = 250;
/** Поза «пасеться» (і «клацає дзьобом») для кожного виду: [кут шиї, кут голови], довжина кроку – м */
export const RIG = Object.fromEntries(KINDS.map(k => [k, FAUNA[k].rig]));

/** Дані → масиви однієї моделі: потоки за dev/fauna/build.py, pack(). Чиста функція */
export function unpack([nv, ni, lo, step, data]) {
  const b = unzlibSync(Uint8Array.from(atob(data), c => c.charCodeAt(0))), pos = new Float32Array(nv * 3), nor = new Int8Array(nv * 4), rig = new Uint8Array(nv * 4), kind = new Uint8Array(nv * 4), index = new Uint16Array(ni); let o = 0;
  for (let c = 0; c < 3; c++, o += 2 * nv) for (let i = 0, v = 0; i < nv; i++) { const z = b[o + i] | b[o + nv + i] << 8; v += z & 1 ? -(z + 1 >> 1) : z >> 1; pos[3 * i + c] = lo[c] + v * step; }
  for (let c = 0; c < 3; c++, o += nv) for (let i = 0; i < nv; i++) nor[4 * i + c] = b[o + i] << 24 >> 24;
  for (let i = 0; i < nv; i++) { kind[4 * i] = b[o + i] >> 3; kind[4 * i + 1] = b[o + i] & 7; } o += nv;
  for (let c = 0; c < 4; c++, o += nv) for (let i = 0; i < nv; i++) rig[4 * i + c] = b[o + i];
  for (let i = 0, top = 0; i < ni; i++) { const v = top - (b[o + i] | b[o + ni + i] << 8); index[i] = v; if (v === top) top++; }
  return { pos, nor, rig, kind, index };
}
export function animalGeometry(kind, level = 0) {
  const d = unpack(FAUNA[kind][level ? 'lo' : 'hi']), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(d.pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(d.nor, 4, true));
  g.setAttribute('aRig', new THREE.BufferAttribute(d.rig, 4, true)); g.setAttribute('aKind', new THREE.BufferAttribute(d.kind, 4)); g.setIndex(new THREE.BufferAttribute(d.index, 1)); return g;
}

// ── Шейдер. iPose: фаза кроку 0…1, розмах (1 – крок, 2 – біг), кут шиї, кут голови; iLook: поворот голови, дзьоб, хвіст, зерно плям; iTone: три кольори, частка плям ──
const POSE = `
attribute vec4 aRig,aKind,iPose,iLook,iTone; uniform vec4 uFore,uHind,uNeck,uGait,uRun;
void faTurn(inout vec3 p,inout vec3 n,vec2 at,float a){float c=cos(a),s=sin(a);p.yz-=at;p.yz=vec2(c*p.y-s*p.z,s*p.y+c*p.z)+at;n.yz=vec2(c*n.y-s*n.z,s*n.y+c*n.z);}
void faPose(inout vec3 p,inout vec3 n){
 float q=aKind.x,w1=aRig.x,w2=aRig.y,run=clamp(iPose.y-1.,0.,1.),k=min(iPose.y,1.);
 if(q>.5&&q<4.5){
  bool fore=q<2.5;vec4 j=fore?uFore:uHind;float off=fore?(q<1.5?.25:.75):(q<3.5?0.:.5),to=fore?(q<1.5?uRun.x:uRun.y):(q<3.5?uRun.z:uRun.w);if(to<off-.5)to+=1.;
  float t=fract(iPose.x+mix(off,to,run)),duty=mix(.62,.45,run),a,b=0.;
  if(t<duty)a=1.-2.*t/duty;else{float u=(t-duty)/(1.-duty);a=-1.+2.*u*u*(3.-2.*u);b=sin(3.14159*u)*k;}
  a*=k*uGait.x*(1.+.25*run);faTurn(p,n,j.zw,w2*b*(fore?uGait.y:uGait.z));faTurn(p,n,j.xy,w1*a);p.y-=w1*j.x*(1.-cos(a))*(b>0.?.4:1.);
 }else if(q>4.5&&q<7.5&&(q<5.5||q>6.5)){
  if(q>6.5)faTurn(p,n,uNeck.zw,-aRig.z*iLook.y);faTurn(p,n,uNeck.zw,w2*iPose.w);faTurn(p,n,uNeck.xy,w1*iPose.z);
  float y=iLook.x*w1,c=cos(y),s=sin(y);p.z-=uNeck.y;p.xz=vec2(c*p.x+s*p.z,c*p.z-s*p.x);p.z+=uNeck.y;n.xz=vec2(c*n.x+s*n.z,c*n.z-s*n.x);
 }else if(q>5.5)p.x+=sin(iLook.z-w1*1.3)*w1*w1*uGait.w;
}
vec3 faHue(float v){vec3 c=vec3(floor(v/65536.),mod(floor(v/256.),256.),mod(v,256.))/255.;return c*c;}
`;
const V_PARS = POSE + `varying vec3 vFa,vFaA,vFaB;varying vec4 vFaK;
void faTone(){float s=aKind.y;vec3 A=faHue(iTone.x),B=faHue(iTone.y),C=faHue(iTone.z);vec3 c=s<.5?A:s<1.5?B:s<2.5?C:s<3.5?vec3(.022,.019,.017):s<4.5?vec3(.33,.27,.18):s<5.5?A:s<6.5?vec3(.74,.72,.67):mix(A,C,.65);
 vFaA=c;vFaB=B;vFaK=vec4(s<.5?iTone.w:0.,iLook.w,aRig.w,s>2.5&&s<3.5&&aKind.x>4.5?1.:0.);vFa=position;}`;
const F_PARS = `varying vec3 vFa,vFaA,vFaB;varying vec4 vFaK;
float faH(vec3 p){p=fract(p*.3183099+.1);p*=17.;return fract(p.x*p.y*p.z*(p.x+p.y+p.z));}
float faN(vec3 x){vec3 i=floor(x),f=fract(x);f=f*f*(3.-2.*f);return mix(mix(mix(faH(i),faH(i+vec3(1,0,0)),f.x),mix(faH(i+vec3(0,1,0)),faH(i+vec3(1,1,0)),f.x),f.y),mix(mix(faH(i+vec3(0,0,1)),faH(i+vec3(1,0,1)),f.x),mix(faH(i+vec3(0,1,1)),faH(i+vec3(1,1,1)),f.x),f.y),f.z);}`;
// плями: великі, з чітким, але трохи рваним краєм; ноги й черево світліші, як у чорно-рябих
const F_COLOR = `{vec3 c=vFaA;if(vFaK.x>.004){float s=vFaK.y*91.;float v=faN(vFa*vec3(3.1,2.7,2.3)+s)*.76+faN(vFa*7.3+s)*.2+faN(vFa*23.)*.05+.17*smoothstep(.62,.30,vFa.y);c=mix(c,vFaB,smoothstep(-.018,.018,v-(1.-vFaK.x)));}
 diffuseColor.rgb*=c*(.90+.2*faN(vFa*vec3(60.,14.,60.)))*vFaK.z;}`;
const RIGU = k => { const r = RIG[k], z = p => [p[0], -p[1]]; return { uFore: { value: new THREE.Vector4(...z(r.fore), ...z(r.foreKnee)) }, uHind: { value: new THREE.Vector4(...z(r.hind), ...z(r.hindKnee)) }, uNeck: { value: new THREE.Vector4(...z(r.neck), ...z(r.head)) }, uGait: { value: new THREE.Vector4(r.swing, r.flex[0], r.flex[1], r.tail[0] * (k === 'dog' ? 0.32 : k === 'cat' ? 2.4 : 0.16)) }, uRun: { value: new THREE.Vector4(...r.run) } }; };
function materials(kind) {
  const u = RIGU(kind), m = worldMat({ roughness: 0.88 }, { vPars: V_PARS, vNormal: 'vec3 faP=position;faPose(faP,objectNormal);faTone();', vBegin: 'transformed=faP;', fPars: F_PARS, fColor: F_COLOR, fRough: 'roughnessFactor=mix(roughnessFactor,.16,vFaK.w);', fSnow: 'sk*=.25;' }, u);
  m.customProgramCacheKey = () => 'fauna';
  const d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); d.onBeforeCompile = s => { Object.assign(s.uniforms, u); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + POSE).replace('#include <begin_vertex>', 'vec3 transformed=position,faM=vec3(0.,1.,0.);faPose(transformed,faM);'); }; d.customProgramCacheKey = () => 'faunaDepth';
  return [m, d];
}

// ── Масті: [шерсть, друга барва, шкіра, частка плям] ──
const hue = hex => { const c = new THREE.Color(hex), q = v => Math.round(Math.sqrt(v) * 255); return q(c.r) * 65536 + q(c.g) * 256 + q(c.b); };
export const COATS = Object.fromEntries(Object.entries({
  cow: [[0x5a2c18, 0xe9e2d4, 0xa87c6b, 0], [0x1b1a1b, 0xe8e4da, 0x8d7f7a, 0.52], [0xe2dbcb, 0x653420, 0xb98d7c, 0.42], [0x6b3a20, 0xe2dbcb, 0xa87c6b, 0.30], [0x4b2415, 0xe2dbcb, 0x9c7060, 0.12], [0x1d1b1b, 0xe8e4da, 0x8d7f7a, 0.40], [0x94704a, 0xeee6d6, 0xa87c6b, 0]],
  goat: [[0xe6e1d5, 0xcfc6b4, 0xc79a88, 0], [0xddd6c8, 0x4b3a2c, 0xb08a7a, 0.36], [0x6b4a30, 0xd8cfbe, 0x9a7565, 0.2], [0x3a322c, 0xd8d2c6, 0x8b7468, 0.3]],
  horse: [[0x43261a, 0x14110f, 0x3a2a24, 0], [0x5d3a24, 0x7a5636, 0x4a3328, 0], [0x8c8a86, 0x55524f, 0x4d4846, 0], [0x3a2a20, 0x14110f, 0x2a211e, 0]],
  roe: [[0x6b4a35, 0xa58d70, 0x2a221e, 0], [0x5f4231, 0xa58d70, 0x2a221e, 0]],
  dog: [[0x1c1a19, 0x9a6233, 0x2a2523, 0.3], [0x96713f, 0xe3d9c6, 0x3a2e28, 0.28], [0x7a6f62, 0xd8d2c6, 0x3a332e, 0.36]],
  cat: [[0xa8622c, 0xe8dfce, 0xc78f80, 0], [0x3b3a39, 0xe4e0d8, 0xa98478, 0.05], [0x77706a, 0xe4e0d8, 0xb08a7e, 0]],
  stork: [[0xf0eee6, 0x1a1a1c, 0xc23a1e, 0]], goose: [[0xf1efe8, 0xf1efe8, 0xe0781c, 0], [0xe9e6de, 0x8b8a86, 0xe0781c, 0]]
}).map(([k, l]) => [k, l.map(([a, b, c, s]) => [hue(a), hue(b), hue(c), s])]));

/** З якої відстані береться простіша форма й до якої видно взагалі, м (medium) */
const NEAR = { cow: 30, horse: 32, goat: 19, roe: 24, dog: 17, cat: 14, stork: 24, goose: 15 }, SEEN = { cow: 340, horse: 340, goat: 210, roe: 300, dog: 120, cat: 75, stork: 260, goose: 130 };
const SCALE = { low: [0, 0.62], medium: [1, 1], high: [1.7, 1.3] };
export const seenAt = (kind, id = 'medium') => SEEN[kind] * (SCALE[id] ?? SCALE.medium)[1];
/** Чиста тварина для add(): усе, що треба знати про позу й місце */
export const beast = (kind, coat = 0, seed = 0) => { const [A, B, C, spots] = COATS[kind][coat % COATS[kind].length]; return { kind, x: 0, y: 0, z: 0, h: 0, pitch: 0, size: 1, phase: seed, amp: 0, neck: 0, head: 0, yaw: 0, beak: 0, tail: 0, seed, A, B, C, spots }; };

/** max – { вид: скільки щонайбільше }. Кожен кадр: begin(x, z камери) → add(тварина) → end(). Порожні сітки не малюються */
export function createFlock({ root, quality, max }) {
  const [near, far] = SCALE[quality.id] ?? SCALE.medium, low = quality.id === 'low', sets = {}, dead = []; let ex = 0, ez = 0;
  for (const kind of Object.keys(max)) {
    const [mat, depth] = materials(kind); dead.push(mat, depth); sets[kind] = (low ? [1] : [0, 1]).map(level => {
      const n = max[kind], g = animalGeometry(kind, level), m = new THREE.InstancedMesh(g, mat, n), at = ['iPose', 'iLook', 'iTone'].map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(n * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; });
      m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.matrixAutoUpdate = false; m.castShadow = quality.shadows && level === 0; m.receiveShadow = quality.shadows; m.customDepthMaterial = depth; m.count = 0; m.visible = false; m.name = `${kind}:${level ? 'lo' : 'hi'}`; root.add(m); return { m, at, n, level };
    });
  }
  const put = (s, o) => {
    const { m, at, n } = s, i = m.count; if (i >= n) return; m.count = i + 1; const e = m.instanceMatrix.array, j = i * 16, c = Math.cos(o.h) * o.size, q = Math.sin(o.h) * o.size, cp = Math.cos(o.pitch), sp = Math.sin(o.pitch);
    e[j] = c; e[j + 1] = 0; e[j + 2] = -q; e[j + 3] = 0; e[j + 4] = q * sp; e[j + 5] = cp * o.size; e[j + 6] = c * sp; e[j + 7] = 0; e[j + 8] = q * cp; e[j + 9] = -sp * o.size; e[j + 10] = c * cp; e[j + 11] = 0; e[j + 12] = o.x; e[j + 13] = o.y; e[j + 14] = o.z; e[j + 15] = 1;
    const a = at[0].array, b = at[1].array, t = at[2].array, k = i * 4; a[k] = o.phase; a[k + 1] = o.amp; a[k + 2] = o.neck; a[k + 3] = o.head; b[k] = o.yaw; b[k + 1] = o.beak; b[k + 2] = o.tail; b[k + 3] = o.seed; t[k] = o.A; t[k + 1] = o.B; t[k + 2] = o.C; t[k + 3] = o.spots;
  };
  return {
    sets, get meshes() { return Object.values(sets).flat().map(s => s.m); },
    begin(x, z) { ex = x; ez = z; for (const k in sets) for (const s of sets[k]) s.m.count = 0; },
    /** Повертає, чи потрапила тварина в кадр (за відстанню) */
    add(o) {
      const s = sets[o.kind]; if (!s) return false; const d = Math.hypot(o.x - ex, o.z - ez), lim = SEEN[o.kind] * far; if (d > lim) return false;
      const size = o.size, k = Math.min(1, (lim - d) / (lim * 0.06)); o.size = size * k; put(s.length > 1 && d > NEAR[o.kind] * near ? s[1] : s[0], o); o.size = size; return true;      // на межі видимості виростає, а не вискакує
    },
    end() { for (const k in sets) for (const { m, at } of sets[k]) { m.visible = m.count > 0; if (!m.visible) continue; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, m.count * 16); m.instanceMatrix.needsUpdate = true; for (const a of at) { a.clearUpdateRanges(); a.addUpdateRange(0, m.count * 4); a.needsUpdate = true; } } },
    dispose() { for (const k in sets) for (const { m } of sets[k]) { m.removeFromParent(); m.geometry.dispose(); m.dispose(); } dead.forEach(m => m.dispose()); }
  };
}
