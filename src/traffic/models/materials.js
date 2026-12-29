// Матеріали машин. Один і той самий шейдер three з малими вставками: зазори кузова, пил, лампи, номери, темна зворотна сторона панелей.
import * as THREE from 'three';
import { VEIL, VEIL_GL } from '../../world/veil.js';
import { PLATES, UV } from './parts.js';
import { drawLivery } from './police.js';

/** Атлас 1024 × 1024: вигадані номери (серії ХХ не існує), сітка решітки, боки коліс, оформлення патрульного, решта – біле тло, щоб не заважати кольорам вершин */
export function drawAtlas() {
  const c = document.createElement('canvas'); c.width = c.height = 1024; const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 1024, 1024);
  ['ХХ 0417 РТ', 'ХХ 2604 КМ', 'ХХ 5081 ТО', 'ХХ 7390 НІ'].forEach((t, i) => {
    const y = i * 110; g.fillStyle = '#f1f2ee'; g.fillRect(0, y, 512, 110); g.strokeStyle = '#15171a'; g.lineWidth = 4; g.beginPath(); g.roundRect(5, y + 5, 502, 100, 10); g.stroke();
    g.fillStyle = '#1d4fa8'; g.beginPath(); g.roundRect(7, y + 7, 46, 96, [8, 0, 0, 8]); g.fill(); g.fillStyle = '#2f79d6'; g.fillRect(16, y + 22, 28, 10); g.fillStyle = '#f5d02c'; g.fillRect(16, y + 32, 28, 10); g.fillStyle = '#fff'; g.font = 'bold 26px Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('UA', 30, y + 78);
    g.fillStyle = '#101114'; g.font = 'bold 78px "Arial Narrow", Arial, sans-serif'; g.fillText(t, 282, y + 60, 430);
  });
  g.fillStyle = '#1b1c1e'; g.fillRect(512, 0, 512, 256); g.strokeStyle = '#6a6e72'; g.lineWidth = 3; for (let y = 0; y < 9; y++) for (let x = 0; x < 17; x++) { const a = 512 + x * 32 + (y & 1 ? 16 : 0), b = y * 28 + 14; g.beginPath(); for (let k = 0; k < 6; k++) { const q = k / 6 * Math.PI * 2 + Math.PI / 6; g.lineTo(a + Math.cos(q) * 17, b + Math.sin(q) * 17); } g.closePath(); g.stroke(); }
  // боки коліс для low: легкове, вантажне переднє, вантажне заднє (глибоке)
  const disc = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); }, shine = (x, y, r, a, b) => { const q = g.createLinearGradient(x, y - r, x, y + r); q.addColorStop(0, a); q.addColorStop(1, b); return q; };
  const tyre = (x, y) => { g.fillStyle = '#242323'; g.fillRect(x - 128, y - 128, 256, 256); for (const [r, c] of [[116, '#2f2e2d'], [98, '#262524'], [92, '#333231']]) disc(x, y, r, c); };
  { const x = 640, y = 384; tyre(x, y); disc(x, y, 86, shine(x, y, 86, '#d3d6d9', '#8b8f93')); disc(x, y, 78, '#141415'); disc(x, y, 56, '#55534f'); g.lineCap = 'round'; for (let i = 0; i < 5; i++) for (const q of [-1, 1]) { const a = i / 5 * Math.PI * 2 - Math.PI / 2, b = a + q * 0.2; g.strokeStyle = shine(x, y, 86, '#d8dbde', '#9a9ea2'); g.lineWidth = 11; g.beginPath(); g.moveTo(x + Math.cos(a + q * 0.4) * 14, y + Math.sin(a + q * 0.4) * 14); g.lineTo(x + Math.cos(b) * 80, y + Math.sin(b) * 80); g.stroke(); } disc(x, y, 20, '#b9bdc0'); disc(x, y, 9, '#7d8185'); }
  for (const [x, y, rear] of [[896, 384, 0], [896, 640, 1]]) { tyre(x, y); disc(x, y, 75, shine(x, y, 75, '#c9ccce', '#85888b')); disc(x, y, 68, rear ? '#2a2b2c' : shine(x, y, 68, '#8d9194', '#b4b7b9')); if (rear) disc(x, y, 56, '#55585a'); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; disc(x + Math.cos(a) * 54, y + Math.sin(a) * 54, 6.5, '#101011'); disc(x + Math.cos(a + 0.3) * 36, y + Math.sin(a + 0.3) * 36, 3.6, '#d8dadc'); } disc(x, y, 27, shine(x, y, 27, '#b7babc', '#77797c')); disc(x, y, 17, '#8f9295'); }
  { const x = 640, y = 640; g.fillStyle = '#242323'; g.fillRect(x - 128, y - 128, 256, 256); disc(x, y, 120, '#2b2a29'); g.strokeStyle = '#1b1a1a'; g.lineWidth = 5; for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; g.beginPath(); g.moveTo(x + Math.cos(a) * 106, y + Math.sin(a) * 106); g.lineTo(x + Math.cos(a) * 126, y + Math.sin(a) * 126); g.stroke(); } disc(x, y, 72, '#d9d1b8'); disc(x, y, 64, shine(x, y, 64, '#8f8a78', '#b9b29b')); disc(x, y, 40, shine(x, y, 40, '#cfc7ae', '#a19b86')); for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; disc(x + Math.cos(a) * 31, y + Math.sin(a) * 31, 3.4, '#5b5a55'); } disc(x, y, 21, '#2f3134'); disc(x, y, 12, '#45484b'); }   // тракторне
  drawLivery(g, 1024);
  g.fillStyle = '#fff'; g.fillRect(1000, 1000, 24, 24); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

const NOISE = `float vhH(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float vhN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(vhH(i),vhH(i+vec2(1,0)),f.x),mix(vhH(i+vec2(0,1)),vhH(i+vec2(1,1)),f.x),f.y);}`;

const DENT = `attribute vec4 dA; attribute vec4 dB; varying float vDnt; flat varying vec4 vDq;
// вм'ятина: d = x, z точки на борту, кут напряму всередину, ⌊піврозмах · 8⌋ + глибина. Зсув згасає вглиб кузова, тож панелі не вивертаються
float vhDent(inout vec3 p, vec4 d) {
  float D = fract(d.w); if (D < .004) return 0.; vec2 n = vec2(cos(d.z), sin(d.z)), r = p.xz - d.xy; float a = max(dot(r, n), 0.), t = abs(dot(r, vec2(-n.y, n.x))), H = floor(d.w) * .125;
  float w = (1. - smoothstep(H * .75, H + .22 + D * .9, t)) * (1. - smoothstep(.22 + D * .3, .42 + D * .8, abs(p.y - .62))), k = w * exp(-a / (D * 1.7 + .05));
  float f = sin(p.x * 9. + p.y * 12.) * sin(p.z * 10. - p.y * 7.); p.xz += n * D * k * (1. + .16 * f); p.y += D * k * .1 * sin(p.x * 7. + p.z * 8.); return k * min(1., .25 + D * 4.);
}
float vhDents(inout vec3 p) { float a = vhDent(p, dA); return max(a, vhDent(p, dB)); }
// яка з двох вм'ятин тут головна: її числа йдуть у фрагментний шейдер без інтерполяції, інакше візерунок подряпин розсипається
vec4 vhPick(vec3 p) { if (fract(dB.w) < .004) return dA; if (fract(dA.w) < .004) return dB; vec3 q = p; float a = vhDent(q, dA); q = p; float b = vhDent(q, dB); return a > b || a == b && distance(p.xz, dA.xy) < distance(p.xz, dB.xy) ? dA : dB; }`;
/** Подряпини: лічені короткі риски навколо напряму ковзання (горизонталі). Дотик – одна-дві, сильний удар – до дванадцяти. q – точка від середини удару, px – розмір пікселя на борту, м */
const SCRATCHES = `float vhScr(vec2 q, vec4 d, float px) {
  float n = d.x < .045 ? 1. : d.x < .1 ? 2. : floor(3. + d.x * 20.), s = 0.;
  for (int i = 0; i < 12; i++) { float f = float(i) + 1.; if (f > n) break; vec4 h = fract(sin(vec4(12.9898, 78.233, 39.425, 93.989) * f + d.x * vec4(31., 47., 59., 71.)) * 437.58);
    vec2 p = q - vec2((h.x * 2. - 1.) * (d.w * .85 + .05), (h.y - .5) * (.16 + d.x * .9) - .02); float a = (h.z * 2. - 1.) * mix(.95, .3, d.z), l = mix(.04, .1, h.w) * (1. + d.z * 1.3 + d.x); vec2 e = vec2(cos(a), sin(a)); p.y += p.x * p.x * (h.w - .5) * 2.;
    float al = dot(p, e) / l; if (abs(al) > 1.) continue; float w = mix(.0011, .0026, h.x) * (1. - al * al); s = max(s, clamp((w + px * .5 - abs(dot(p, vec2(-e.y, e.x)))) / px, 0., 1.) * min(1., w * 2. / px)); }
  return s;
}`;

/**
 * Вставки. dA, dB – дві вм'ятини примірника (dents.js); без атрибута (колеса) глибина нульова. paint – є атрибут surf (відстань до зазору, пил), rest – є lamp, rm, uv; обидва разом – злите тіло для далеких рівнів,
 * де лаком є вершини із surf.x ≥ 0 (разом із coat – зблизька для трактора й патрульного: лак і решта одним викликом). aId: ціла частина – номер машини (рядок номерів), дробова – яскравість маячка: lamp 7 – бурштиновий; патрульна балка ділить її навпіл: 0…0,48 – синій ковпак (lamp 7.25), 0,5…0,98 – червоний (lamp 7.5). coat – лак із прозорим шаром.
 */
function patch(m, U, { paint, rest, coat = false, low = false }) {
  const both = paint && rest, far = both && !coat, R = (s, a, b) => { if (!s.includes(a)) throw new Error('Немає вставки ' + a); return s.replace(a, b); };
  m.onBeforeCompile = s => {
    s.uniforms.uWet = U.wet; let v = s.vertexShader, f = s.fragmentShader;
    v = R(v, '#include <common>', `#include <common>\n${paint ? 'attribute vec2 surf; varying vec2 vSurf; varying vec3 vObj;' : ''}${rest ? 'attribute float lamp; attribute vec2 rm; attribute vec4 aL; attribute float aId; varying vec3 vLamp; varying vec2 vRM;' : ''}
${DENT}`);
    v = R(v, '#include <color_vertex>', both ? 'vColor = color;\n#ifdef USE_INSTANCING_COLOR\n if (surf.x >= 0.) vColor.xyz *= instanceColor.xyz;\n#endif' : rest ? 'vColor = color;' : '#include <color_vertex>');
    v = R(v, '#include <begin_vertex>', `#include <begin_vertex>\n${paint ? 'vSurf = surf; vObj = position;' : ''}${rest ? `vRM = rm; float vhF = fract(aId), vhB = lamp < 7.1 ? vhF : lamp < 7.4 ? min(1., vhF * 2.0833) * step(vhF, .495) : clamp((vhF - .5) * 2.0833, 0., 1.);
      vLamp = lamp < 0.5 || lamp > 8. ? vec3(0.) : lamp < 1.1 ? vec3(1., .95, .85) * aL.x : lamp < 1.5 ? vec3(1., .95, .85) * max(0., aL.x - .5) * 9. : lamp < 2.5 ? vec3(1., .015, .008) * (.35 * aL.x * aL.x + 1.5 * aL.y) : lamp < 3.5 ? vec3(1., .42, .02) * aL.z * 1.6 : lamp < 4.5 ? vec3(1., .42, .02) * aL.w * 1.6 : lamp < 5.5 ? vec3(1., .42, .02) * aL.x * .4 : lamp < 6.5 ? vec3(1., .04, .02) * aL.x * .3 : (lamp < 7.1 ? vec3(1., .4, 0.) : lamp < 7.4 ? vec3(.02, .1, 1.) * ${far ? '.17' : '.62'} : vec3(.62, .012, .006)) * vhB * ${far ? '2.4' : '.38'} / clamp(aL.x, lamp < 7.1 ? .3 : .4, 1.);
      if (lamp > 6.5 && lamp < 8.) vColor.rgb *= 1. - vhB;   // маячок у спалаху світить сам: чужі фари не вибілюють його
      if (lamp > 8.8) vMapUv.y -= floor(mod(aId, ${PLATES}.)) * ${UV.step.toFixed(6)};` : ''}
      ${rest ? 'if (vDnt > .3 && lamp > .5 && lamp < 8.) { vLamp = vec3(0.); vColor.rgb *= .22; }' : ''}   // розбита лампа не світить
`);
    // зім'ятий номер: малюється перед бортом, з яким гнеться, – інакше грубіша сітка кузова рве його на шматки
    if (rest) v = R(v, '#include <project_vertex>', `#include <project_vertex>\nif (lamp > 8. && vDnt > .01) { vec4 q = projectionMatrix * vec4(mvPosition.xyz * (1. - min(.4, (lamp > 8.8 ? .22 : .17) / max(.5, length(mvPosition.xyz)))), 1.); gl_Position.z = q.z / q.w * gl_Position.w; }`);
    f = R(f, '#include <common>', `#include <common>\nuniform float uWet; varying float vDnt; flat varying vec4 vDq; ${paint ? `varying vec2 vSurf; varying vec3 vObj; ${NOISE}\n${SCRATCHES}` : ''}${rest ? 'varying vec3 vLamp; varying vec2 vRM;' : ''}`);
    // лак: пил знизу й за колесами; зазор – темна лінія, що з відстанню блідне, а не мерехтить
    const on = both ? 'step(0., vSurf.x)' : '1.', gap = `float vhOn = ${on}, vhW = fwidth(vSurf.x), vhGap = clamp((.0024 + vhW * .5 - vSurf.x) / max(vhW, 1e-5), 0., 1.) * min(1., .0048 / max(vhW, 1e-5)) * vhOn;
      float vhA = vhN(vec2((vObj.x + vObj.z) * 2.1, vObj.y * 3.)) * .6 + vhN(vec2((vObj.x + vObj.z) * 13., vObj.y * 6.)) * .4, vhD = clamp(vSurf.y * (.25 + 1.1 * vhA) - .12, 0., 1.) * .62 * vhOn;
      diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.15, .125, .095), vec3(.06, .05, .04), uWet), vhD); diffuseColor.rgb *= 1. - vhGap * .94;
      float vhS = 0.; if (vDnt > .02) { vec2 n = vec2(cos(vDq.z), sin(vDq.z)), r = vObj.xz - vDq.xy, q = vec2(dot(r, vec2(-n.y, n.x)), vObj.y - .62), w = fwidth(q); vec4 d = vec4(fract(vDq.w), 0., floor((vDq.z + 3.1416) / 6.28319) * .5, floor(vDq.w) * .125);
        float face = smoothstep(.4, 1.2, w.x / max(fwidth(dot(r, n)), 1e-5));   // лише на борту, що дивився на удар
        vhS = vhScr(q, d, max(length(w) * .6, 1e-4)) * min(1., vDnt * 4.) * vhOn * face * .8;
        // ґрунтовка – лише в середині сильного удару, плямою з рваним краєм
        float g = smoothstep(.24, .4, d.x) * smoothstep(.6, .9, vDnt) * face * (1. - smoothstep(.45, 1., length(q / vec2(d.w * .7 + .15, .32)))) * smoothstep(.55, .85, vhN(q * vec2(5., 9.)) * .45 + vhN(q * vec2(19., 43.)) * .3 + vhN(q * vec2(61., 137.)) * .25) * vhOn; diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.33, .33, .32), max(vhS * .75, g * .5)); vhS = max(vhS, g); }`;
    f = R(f, '#include <color_fragment>', `#include <color_fragment>\n${paint ? gap : ''}\n#ifdef DOUBLE_SIDED\n if (!gl_FrontFacing) diffuseColor.rgb = vec3(.016);\n#endif`);
    f = R(f, '#include <roughnessmap_fragment>', `float roughnessFactor = roughness; ${rest ? (both ? 'roughnessFactor = mix(vRM.x, roughness, vhOn);' : 'roughnessFactor = vRM.x;') : ''} ${paint ? 'roughnessFactor = mix(roughnessFactor, .85, max(max(vhD, vhGap), vhS * .8));' : ''}\n roughnessFactor = mix(roughnessFactor, roughnessFactor * .5, uWet * .6);\n#ifdef DOUBLE_SIDED\n if (!gl_FrontFacing) roughnessFactor = 1.;\n#endif`);
    f = R(f, '#include <metalnessmap_fragment>', `float metalnessFactor = metalness; ${rest ? (both ? 'metalnessFactor = mix(vRM.y, metalness, vhOn);' : 'metalnessFactor = vRM.y;') : ''} ${paint ? 'metalnessFactor *= 1. - max(vhD, vhGap);' : ''}\n#ifdef DOUBLE_SIDED\n if (!gl_FrontFacing) metalnessFactor = 0.;\n#endif`);
    if (paint) f = R(f, '#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      { vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition), r1 = cross(sy, normal), r2 = cross(normal, sx); float det = dot(sx, r1), k = .75 * (1. - smoothstep(.002, .0085, vSurf.x)) * clamp(.005 / max(vhW, 1e-5), 0., 1.) * vhOn;
        if (k > .001 && abs(det) > 1e-12) { vec3 g = (dFdx(vSurf.x) * r1 + dFdy(vSurf.x) * r2) / det; normal = normalize(normal - g * k / max(length(g), 1.)); } nonPerturbedNormal = normal; }`);
    // зім'ятий метал: плоскі грані й складки замість гладкого борту; на low – лише зсув
    if (!low) f = R(f, '#include <clearcoat_normal_fragment_begin>', `if (vDnt > .03) { vec3 vdX = dFdx(vViewPosition), vdY = dFdy(vViewPosition), vdC = cross(vdX, vdY), vdN = vdC / max(length(vdC), 1e-12); float vdK = min(1., vDnt * 1.5) * smoothstep(.015, .2, fract(vDq.w)); vdN = normalize(mix(normal, vdN, .3));
        ${paint ? `float vdH = abs(vhN(vObj.zy * 6.5 + vObj.x * 5.) - .5) + .5 * abs(vhN(vObj.zy * 15. - vObj.x * 11.) - .5); vec3 vdA = cross(-vdY, normal), vdB = cross(normal, -vdX); float vdD = dot(-vdX, vdA); if (abs(vdD) > 1e-12) { vec3 g = (dFdx(vdH) * vdA + dFdy(vdH) * vdB) / vdD; vdN = normalize(vdN - g * .035 / max(length(g) * .045, 1.)); }` : ''}
        normal = normalize(mix(normal, vdN, vdK)); nonPerturbedNormal = normal; }\n#include <clearcoat_normal_fragment_begin>`);
    if (coat) f = R(f, '#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat *= vhOn * (1. - vhGap) * (1. - vhD * .85) * (1. - vhS) * (1. - vDnt * .5) * (gl_FrontFacing ? 1. : 0.);');
    // глибокі закутки (ніші коліс, днище, салон): шорсткість від 0,94 означає «сюди небо не світить» – без відблиску оточення
    if (rest) f = R(f, '#include <lights_fragment_maps>', `#include <lights_fragment_maps>\n${both ? 'if (vhOn < .5) ' : ''}{ float vhO = 1. - smoothstep(.935, .97, vRM.x) * .86; radiance *= vhO; iblIrradiance *= .35 + .65 * vhO; }`);
    if (rest) f = R(f, '#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance += vLamp * ' + (far ? '(vLamp.g > .7 * vLamp.r ? 3. : .8)' : '5.') + ';');
    s.vertexShader = dentVertex(v); s.fragmentShader = f;
  };
  m.customProgramCacheKey = () => `veh${+paint}${+rest}${+coat}${+low}`; return m;
}

/** Скло: блиск не слабшає від прозорості, під гострим кутом скло стає дзеркалом */
function glassMaterial() {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.03, metalness: 0, transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor }); m.defines.VEIL_PREMULT = '';
  m.onBeforeCompile = s => {
    s.vertexShader = dentVertex(s.vertexShader.replace('#include <common>', '#include <common>\n' + DENT));
    s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', `float vgF = .04 + .96 * pow(1. - saturate(dot(normal, normalize(vViewPosition))), 5.);
      outgoingLight = totalDiffuse * diffuseColor.a + totalSpecular; diffuseColor.a = 1. - (1. - diffuseColor.a) * (1. - vgF);\n#include <opaque_fragment>`)
      .replace('#include <fog_fragment>', `vec3 vgC = gl_FragColor.rgb; gl_FragColor.rgb = vec3(0.);\n#include <fog_fragment>\nvec3 vg0 = gl_FragColor.rgb; gl_FragColor.rgb = vec3(1.);\n#ifdef USE_FOG\n gl_FragColor.rgb = mix(gl_FragColor.rgb, fogColor, fogFactor);\n#endif\n gl_FragColor.rgb = vgC * (gl_FragColor.rgb - vg0) + vg0 * gl_FragColor.a;`);
  };
  m.customProgramCacheKey = () => 'vehGlass'; return m;
}

/** М'яка тінь-пляма під машиною: тримає її на дорозі, коли справжніх тіней немає або небо хмарне */
function blobMaterial() {
  return new THREE.ShaderMaterial({ transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -4, uniforms: { ...VEIL, uK: { value: 0.62 } },
    vertexShader: 'varying vec2 vQ; varying vec2 vS; varying vec3 vW; void main(){ vQ = position.xz; vS = vec2(length(instanceMatrix[0].xyz), length(instanceMatrix[2].xyz)); vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vW = w.xyz - cameraPosition; gl_Position = projectionMatrix * viewMatrix * w; }',
    fragmentShader: `varying vec2 vQ; varying vec2 vS; varying vec3 vW; uniform float uK;
${VEIL_GL}
void main(){ vec2 d = max(abs(vQ) * vS - (vS * .5 - .55), 0.); float a = 1. - smoothstep(0., .55, length(d)); if (a < .004) discard; if (uVeil.x > 0.) a *= sqrt(veilT(vW, length(vW))); gl_FragColor = vec4(0., 0., 0., a * a * uK); }` });
}

/** Глибина для карти тіней, коли в одному наборі два силуети: вершини чужого (kindV ≠ aKind) стягнуто в точку */
function pairDepth() {
  const m = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking }); m.customProgramCacheKey = () => 'vehPair';
  m.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float kindV; attribute float aKind;').replace('#include <begin_vertex>', '#include <begin_vertex>\nif (abs(kindV - aKind) > .5) transformed = vec3(0.);'); }; return m;
}

/** Зсув і гладка нормаль зім'ятого борту: дві сусідні точки поверхні зсуваємо так само */
function dentVertex(v) {
  for (const a of ['#include <beginnormal_vertex>', '#include <begin_vertex>']) if (!v.includes(a)) throw new Error('Немає вставки ' + a);
  return v.replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>\nvec3 vhP = position; vDnt = 0.; vDq = vec4(0.);
      if (fract(dA.w) > .004 || fract(dB.w) > .004) { vDq = vhPick(position); vDnt = vhDents(vhP); if (vDnt > .001) { vec3 T = normalize(cross(objectNormal, abs(objectNormal.y) < .9 ? vec3(0., 1., 0.) : vec3(1., 0., 0.))), p1 = position + T * .05, p2 = position + cross(objectNormal, T) * .05; vhDents(p1); vhDents(p2); vec3 m = cross(p1 - vhP, p2 - vhP); if (dot(m, m) > 1e-12) objectNormal = normalize(m); } }`)
    .replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = vhP;');
}
export function createVehicleMaterials(quality) {
  const U = { wet: { value: 0 } }, map = drawAtlas(), high = quality.id === 'high', low = quality.id === 'low', STD = { vertexColors: true };
  const all = {
    body: patch(new THREE.MeshStandardMaterial({ ...STD, map, roughness: 0.27, metalness: 0.2, side: high || low ? THREE.FrontSide : THREE.DoubleSide }), U, { paint: true, rest: true, low }),
    paint: high ? patch(new THREE.MeshPhysicalMaterial({ ...STD, roughness: 0.5, metalness: 0.3, specularIntensity: 0.3, clearcoat: 1, clearcoatRoughness: 0.04, side: THREE.DoubleSide }), U, { paint: true, rest: false, coat: true }) : null,
    whole: high ? patch(new THREE.MeshPhysicalMaterial({ ...STD, map, roughness: 0.5, metalness: 0.3, specularIntensity: 0.6, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide }), U, { paint: true, rest: true, coat: true }) : null,
    rest: patch(new THREE.MeshStandardMaterial({ ...STD, map, side: THREE.DoubleSide }), U, { paint: false, rest: true, low }), wheel: null,
    glass: low ? null : glassMaterial(), blob: blobMaterial(), shadow: new THREE.MeshBasicMaterial(), pair: pairDepth()
  };
  all.wheel = all.rest; return { ...all, U, dispose() { map.dispose(); for (const m of new Set(Object.values(all))) m?.dispose(); } };
}
