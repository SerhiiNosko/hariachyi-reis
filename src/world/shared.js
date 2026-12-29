// Спільні уніформи світу й «латка» стандартного матеріалу: повітряна перспектива, тіні хмар, свої вставки GLSL.
import * as THREE from 'three';
import { VEIL, VEIL_GL } from './veil.js';
export const U = {
  uTime: { value: 0 }, uSunDir: { value: new THREE.Vector3(0, 1, 0) }, uSunCol: { value: new THREE.Color(1, 1, 1) }, uFogCol: { value: new THREE.Color(0.6, 0.75, 0.85) }, uFogSun: { value: new THREE.Color(0, 0, 0) },
  ...VEIL, uFogDens: { value: 0.0008 }, uMist: { value: 0 }, uWet: { value: 0 }, uRain: { value: 0 }, uSnow: { value: 0 }, uFall: { value: 0 }, uNight: { value: 0 }, uWind: { value: new THREE.Vector2(1, 0.3) }, uNoise: { value: null }, uStone: { value: null }, uCloudMap: { value: null }, uCloudOff: { value: new THREE.Vector2() }, uCloudShade: { value: 0 },
  uFocus: { value: new THREE.Vector3() }, uLampMap: { value: null }, uLampK: { value: 0 }, uTreeMap: { value: null }, uTreeAt: { value: new THREE.Vector3() }, uAmb: { value: new THREE.Color(0.3, 0.4, 0.6) }
};
export const AIR = `
uniform vec3 uFogCol,uFogSun,uSunDir; uniform float uFogDens,uMist;
${VEIL_GL}
/** Ранкова й вечірня імла над водою (рівень −11) */
float mistF(float h){return h<0.?h:(1.-exp(-h*.3))/.3;}
vec3 airlight(vec3 d){float m=max(dot(d,uSunDir),0.);return uFogCol+uFogSun*(.45*pow(m,5.)+.55*pow(m,40.));}
vec3 aerial(vec3 c,vec3 wp){vec3 v=wp-cameraPosition;float d=length(v);v/=max(d,1e-3);
 vec3 f=1.-exp(-pow(vec3(d*uFogDens),vec3(1.35))*vec3(.78,1.,1.22));
 if(uMist>.001){float h0=cameraPosition.y+11.,h1=wp.y+11.,dh=h1-h0;float od=abs(dh)>.1?(mistF(h1)-mistF(h0))/dh:exp(-max(h0,0.)*.3);f=1.-(1.-f)*exp(-uMist*od*d*.012);}
 c=c*(1.-f)+airlight(v)*f; return uVeil.x>0.?mix(veilCol(v),c,veilT(v*d,d)):c;}`;
const LIGHTS = THREE.ShaderChunk.lights_fragment_begin.replace('getDirectionalLightInfo( directionalLight, directLight );', 'getDirectionalLightInfo( directionalLight, directLight );\n directLight.color *= cloudShade(vWP) * treeShade(vWP);');
let uid = 0;
// Сніг: лягає на все, що дивиться вгору. sk – покрив 0…1, sc – колір; своє правило матеріалу – h.fSnow (може змінити sk, sc, roughnessFactor, normal)
const SNOW = h => `if(uSnow>.001){vec3 sn=inverseTransformDirection(normal,viewMatrix);float s0=texture2D(uNoise,vWP.xz/2.3).r,s1=texture2D(uNoise,vWP.xz/19.).g,sk=smoothstep(.42,.76,sn.y+(s0-.5)*.3+(s1-.5)*.2);vec3 sc=vec3(.76,.80,.86)*(.86+.18*s1+.08*s0);
${h.fSnow ?? ''}
sk*=uSnow;diffuseColor.rgb=mix(diffuseColor.rgb,sc,sk);roughnessFactor=mix(roughnessFactor,.9,sk);metalnessFactor*=1.-sk;}`;
/**
 * Матеріал світу. h – вставки GLSL:
 *  vPars, vBegin (після begin_vertex; змінна transformed), vNormal (після beginnormal_vertex; objectNormal), vEnd (після project_vertex)
 *  fPars, fColor (після map/color; diffuseColor), fRough (roughnessFactor, metalnessFactor), fNormal (normal, простір виду), fEmit (totalEmissiveRadiance), fEnd (gl_FragColor до туману)
 *  fSnow (сніг: змінні sk – покрив, sc – колір)
 *  fSpec (material перед освітленням), fSun (множник прямого світла: власні тіні), fIbl (iblIrradiance і radiance після вибірки оточення)
 */
export function worldMat(params, h = {}, uniforms = {}) {
  const m = new THREE.MeshStandardMaterial({ roughness: 0.9, metalness: 0, fog: false, ...params }), key = 'w' + uid++;
  m.customProgramCacheKey = () => key; m.userData.uniforms = uniforms;
  m.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, uniforms);
    const R = (a, b) => { if (!s.vertexShader.includes(a) && !s.fragmentShader.includes(a)) throw new Error('Немає вставки ' + a); s.vertexShader = s.vertexShader.replace(a, b); };
    const F = (a, b) => { if (!s.fragmentShader.includes(a)) throw new Error('Немає вставки ' + a); s.fragmentShader = s.fragmentShader.replace(a, b); };
    R('#include <common>', `#include <common>\nvarying vec3 vWP; uniform float uTime,uNight; uniform vec2 uWind; uniform vec3 uFocus;\n${h.vPars ?? ''}`);
    if (h.vNormal) R('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\n${h.vNormal}`);
    if (h.vBegin) R('#include <begin_vertex>', `#include <begin_vertex>\n${h.vBegin}`);
    R('#include <project_vertex>', `#include <project_vertex>\n{vec4 q=vec4(transformed,1.);\n#ifdef USE_INSTANCING\nq=instanceMatrix*q;\n#endif\nvWP=(modelMatrix*q).xyz;}\n${h.vEnd ?? ''}`);
    F('#include <common>', `#include <common>\nvarying vec3 vWP; uniform float uTime,uWet,uRain,uSnow,uNight,uCloudShade; uniform sampler2D uNoise,uCloudMap; uniform vec2 uCloudOff; uniform vec3 uFocus,uSunCol; uniform sampler2D uLampMap; uniform float uLampK;\n${AIR}
float cloudShade(vec3 p){if(uCloudShade<.01)return 1.;vec2 q=(p.xz+uSunDir.xz/max(uSunDir.y,.12)*1500.)/9000.+uCloudOff;return 1.-uCloudShade*smoothstep(.12,.55,texture2D(uCloudMap,q).r);}
#ifdef TREE_SHADE
uniform sampler2D uTreeMap; uniform vec3 uTreeAt; float treeShade(vec3 p){vec2 q=(p.xz-uTreeAt.xy)*uTreeAt.z,e=abs(q);return max(e.x,e.y)<.5?1.-texture2D(uTreeMap,q+.5).r*smoothstep(.5,.4,length(q)):1.;}
#else
#define treeShade(p) 1.
#endif
${h.fPars ?? ''}`);
    if (h.fColor) F('#include <color_fragment>', `#include <color_fragment>\n${h.fColor}`);
    if (h.fRough) F('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\n${h.fRough}`);
    if (h.fNormal) F('#include <normal_fragment_maps>', `#include <normal_fragment_maps>\n${h.fNormal}`);
    F('#include <emissivemap_fragment>', `${SNOW(h)}\n#include <emissivemap_fragment>\n${h.fEmit ?? ''}`);
    F('#include <lights_fragment_begin>', (h.fSpec ?? '') + (h.fSun ? LIGHTS.replace('treeShade(vWP);', `treeShade(vWP)*(${h.fSun});`) : LIGHTS) + (h.fLight ?? ''));
    if (h.fIbl) F('#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${h.fIbl}`);
    F('#include <opaque_fragment>', `${h.fOut ?? ''}\n if(uNight>.01)outgoingLight+=diffuseColor.rgb*vec3(1.,.74,.44)*texture2D(uLampMap,vWP.xz*uLampK+.5).r*uNight*.85;\n#include <opaque_fragment>\ngl_FragColor.rgb=aerial(gl_FragColor.rgb,vWP);\n${h.fEnd ?? ''}`);
  };
  return m;
}
/** Не малювати сітку в проходах із підміненим матеріалом (нормалі для AO): там немає наших вершинних вставок */
export function onlyOwnMaterial(mesh) {
  let saved = null;
  mesh.onBeforeRender = (r, s, c, g, mat) => { if (mat === mesh.material) return; saved = mesh.isInstancedMesh ? mesh.count : g.drawRange.count; if (mesh.isInstancedMesh) mesh.count = 0; else g.setDrawRange(g.drawRange.start, 0); };
  mesh.onAfterRender = (r, s, c, g) => { if (saved === null) return; if (mesh.isInstancedMesh) mesh.count = saved; else g.setDrawRange(g.drawRange.start, saved); saved = null; };
  return mesh;
}
const QV = 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
/** Повноекранний прохід для процедурних текстур */
export class Pass {
  constructor(renderer) { this.r = renderer; this.cam = new THREE.Camera(); this.scene = new THREE.Scene(); this.mesh = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.mesh.frustumCulled = false; this.scene.add(this.mesh); }
  mat(fragmentShader, uniforms = {}, defines = {}) { return new THREE.ShaderMaterial({ vertexShader: QV, fragmentShader: 'varying vec2 vUv;\n' + fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false }); }
  run(material, target, layer = 0) {
    const r = this.r, old = r.getRenderTarget(), oc = r.autoClear, x = r.xr.enabled, sh = r.shadowMap.autoUpdate, ar = r.info.autoReset; r.autoClear = false; r.xr.enabled = false; r.shadowMap.autoUpdate = false; r.info.autoReset = false;
    this.mesh.material = material; r.setRenderTarget(target, layer); r.render(this.scene, this.cam); r.setRenderTarget(old); r.autoClear = oc; r.xr.enabled = x; r.shadowMap.autoUpdate = sh; r.info.autoReset = ar;
  }
  dispose() { this.mesh.geometry.dispose(); }
}
export const TILE_NOISE = `
uvec3 H3(uvec3 v){v=v*1664525u+1013904223u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;v^=v>>16u;v.x+=v.y*v.z;v.y+=v.z*v.x;v.z+=v.x*v.y;return v;}
vec3 h3(vec3 p,float per){return vec3(H3(uvec3(ivec3(mod(p,per))+17)))/4294967295.;}
float vor(vec3 p,float per){vec3 i=floor(p),f=fract(p);float d=9.;for(int x=-1;x<=1;x++)for(int y=-1;y<=1;y++)for(int z=-1;z<=1;z++){vec3 g=vec3(x,y,z),o=h3(i+g,per)+g-f;d=min(d,dot(o,o));}return sqrt(d);}
float per3(vec3 p,float per){vec3 i=floor(p),f=fract(p),u=f*f*f*(f*(f*6.-15.)+10.);float r=0.;
 #define GR(a) dot(normalize(h3(i+a,per)*2.-1.+1e-4),f-a)
 return mix(mix(mix(GR(vec3(0,0,0)),GR(vec3(1,0,0)),u.x),mix(GR(vec3(0,1,0)),GR(vec3(1,1,0)),u.x),u.y),mix(mix(GR(vec3(0,0,1)),GR(vec3(1,0,1)),u.x),mix(GR(vec3(0,1,1)),GR(vec3(1,1,1)),u.x),u.y),u.z);}
float fb3(vec3 p,float per,int o){float a=.5,s=0.;for(int i=0;i<o;i++){s+=a*per3(p,per);p*=2.;per*=2.;a*=.5;}return s;}
float fw3(vec3 p,float per,int o){float a=.55,s=0.,n=0.;for(int i=0;i<o;i++){s+=a*(1.-vor(p,per));n+=a;p*=2.;per*=2.;a*=.5;}return s/n;}`;
