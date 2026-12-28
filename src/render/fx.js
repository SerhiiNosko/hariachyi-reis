// Дрібне приладдя постпроцесу: повноекранний прохід і цілі рендеру.
import * as THREE from 'three';
import { FullScreenQuad } from 'three/addons/postprocessing/Pass.js';
export const VERT = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }';
/** Глибина → відстань і точка в просторі камери */
export const DEPTH = `
uniform highp sampler2D tDepth; uniform vec4 uProj; uniform vec2 uNF;   // uProj: 1/P00, 1/P11, P20, P21
float viewZ(vec2 uv){ float d = texture2D(tDepth, uv).r; return uNF.x * uNF.y / (uNF.y - d * (uNF.y - uNF.x)); }
vec3 viewPos(vec2 uv, float z){ return vec3((uv * 2.0 - 1.0 + uProj.zw) * uProj.xy * z, -z); }`;
export const depthUniforms = () => ({ tDepth: { value: null }, uProj: { value: new THREE.Vector4() }, uNF: { value: new THREE.Vector2(0.1, 1000) } });
export function setDepth(u, camera, tex) { const e = camera.projectionMatrix.elements; u.tDepth.value = tex; u.uProj.value.set(1 / e[0], 1 / e[5], e[8], e[9]); u.uNF.value.set(camera.near, camera.far); }
export class Fx {
  constructor(fragmentShader, uniforms = {}, defines = {}) { this.m = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: 'varying vec2 vUv;\n' + fragmentShader, uniforms, defines, depthTest: false, depthWrite: false, toneMapped: false }); this.u = this.m.uniforms; this.q = new FullScreenQuad(this.m); }
  to(renderer, target) { renderer.setRenderTarget(target); this.q.render(renderer); }
  dispose() { this.m.dispose(); this.q.dispose(); }
}
export const target = (w, h, o = {}) => new THREE.WebGLRenderTarget(Math.max(1, w | 0), Math.max(1, h | 0), { type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, ...o });
