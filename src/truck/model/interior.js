// Матеріали салону. Зерно шкіри, пластику й тканини – у міліметрах від самої поверхні, без розгорток. Небо видно лише крізь вікна:
// що глибше в кабіні чи нижче під панеллю, то темніше, а блиск на металі й пластику – це відбиті вікна, а не небо крізь дах.
import * as THREE from 'three';
import { canvasTexture, rng } from './kit.js';

/** Полотно робочої куртки: діагональне плетіння. */
const twill = () => canvasTexture(64, 64, (c, w) => { const r = rng(21), im = c.createImageData(w, w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const q = ((x + y * 0.5) % 8 + 8) % 8, k = 95 + 120 * Math.sin(q / 8 * Math.PI) ** 0.7 * (0.75 + 0.25 * Math.cos(y * Math.PI / 2)) + (r() - 0.5) * 26, o = (y * w + x) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = k; im.data[o + 3] = 255; } c.putImageData(im, 0, 0); });
/** Шліфований метал: тонкі риски вздовж однієї осі. */
const brushed = () => canvasTexture(128, 128, (c, w) => { const r = rng(5); c.fillStyle = '#808080'; c.fillRect(0, 0, w, w); for (let i = 0; i < 900; i++) { c.fillStyle = `rgba(${r() > 0.5 ? '255,255,255' : '0,0,0'},${0.04 + r() * 0.13})`; const x = r() * w; c.fillRect(x, r() * w, 20 + r() * 90, 1); } });

/** М'яка пляма контактної тіні. */
const softSpot = () => canvasTexture(64, 64, (c, w) => { const im = c.createImageData(w, w); for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) { const f = q => { const t = Math.min(1, (1 - Math.abs(q / (w - 1) * 2 - 1)) / 0.42); return t * t * (3 - 2 * t); }, k = 255 * f(x) * f(y), o = (y * w + x) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = k; im.data[o + 3] = 255; } c.putImageData(im, 0, 0); }, { repeat: false });
/** Піктограми кнопок: власні, спрощені. Порядок у рядку – номер значка. */
const ICONS = ['plus', 'minus', 'phone', 'voice', 'menu', 'ok', 'cancel', 'limit', 'gap', 'source', 'hazard', 'fan', 'snow', 'window', 'seat', 'beam', 'fog', 'beacon', 'diff', 'asr', 'work', 'lock', 'up', 'down', 'heat', 'park', 'axle', 'horn', 'mirror', 'cab', 'tent', 'dot'];
export const ICON = Object.fromEntries(ICONS.map((n, i) => [n, i]));
const iconAtlas = () => canvasTexture(512, 256, c => {
  c.lineWidth = 4.5; c.lineCap = c.lineJoin = 'round'; c.strokeStyle = c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle';
  const L = (...p) => { c.beginPath(); for (let i = 0; i < p.length; i += 2) i ? c.lineTo(p[i], p[i + 1]) : c.moveTo(p[i], p[i + 1]); c.stroke(); }, A = (x, y, r, a = 0, b = 7) => { c.beginPath(); c.arc(x, y, r, a, b); c.stroke(); }, D = (x, y, r) => { c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); }, T = (s, z = 24) => { c.font = `bold ${z}px Arial`; c.fillText(s, 0, 1); };
  const wave = (x, y, s) => { c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + 6, y - s / 3, x - 6, y - s * 2 / 3, x, y - s); c.stroke(); };
  const draw = {
    plus: () => { L(-13, 0, 13, 0); L(0, -13, 0, 13); }, minus: () => L(-13, 0, 13, 0), phone: () => { c.lineWidth = 7; c.beginPath(); c.arc(8, -8, 20, 1.75, 2.95); c.stroke(); D(-13, -9, 6); D(9, 13, 6); }, voice: () => { A(0, -5, 0.5); c.lineWidth = 10; L(0, -12, 0, -2); c.lineWidth = 3.5; A(0, -2, 11, 0.2, 2.94); L(0, 10, 0, 16); }, menu: () => { L(-13, -9, 13, -9); L(-13, 0, 13, 0); L(-13, 9, 13, 9); }, ok: () => T('OK'),
    cancel: () => { L(-9, -9, 9, 9); L(9, -9, -9, 9); }, limit: () => { A(0, 0, 15); T('LIM', 13); }, gap: () => { L(-16, 9, -16, -4, -6, -4, -6, 9); L(6, 9, 6, -4, 16, -4, 16, 9); L(-3, 3, 3, 3); }, source: () => { L(-14, 8, -14, -8, 14, -8, 14, 8, -14, 8); D(6, 0, 3.5); L(-8, 0, -2, 0); },
    hazard: () => { L(0, -15, 16, 12, -16, 12, 0, -15); L(0, -5, 7, 7, -7, 7, 0, -5); }, fan: () => { for (let i = 0; i < 3; i++) { c.save(); c.rotate(i * 2.094); c.beginPath(); c.ellipse(0, -9, 5, 8, 0.5, 0, 7); c.fill(); c.restore(); } }, snow: () => { for (let i = 0; i < 3; i++) { c.save(); c.rotate(i * 1.047); L(0, -15, 0, 15); L(-4, -13, 0, -9, 4, -13); L(-4, 13, 0, 9, 4, 13); c.restore(); } },
    window: () => { L(-15, 9, -11, -10, 11, -10, 15, 9, -15, 9); for (const x of [-6, 0, 6]) wave(x, 5, 11); }, seat: () => { L(-8, -14, -3, 5, 9, 5); L(-3, 5, -6, 13, 8, 13); wave(6, 0, 12); }, beam: () => { c.beginPath(); c.arc(2, 0, 11, -1.57, 1.57); c.closePath(); c.stroke(); for (const y of [-8, 0, 8]) L(-16, y, -4, y); }, fog: () => { c.beginPath(); c.arc(2, 0, 11, -1.57, 1.57); c.closePath(); c.stroke(); for (const y of [-8, 0, 8]) L(-16, y + 3, -4, y - 1); L(-10, -12, -10, 12); },
    beacon: () => { c.beginPath(); c.arc(0, 4, 8, Math.PI, 0); c.closePath(); c.stroke(); L(-11, 9, 11, 9); L(-14, -6, -10, -3); L(14, -6, 10, -3); L(0, -14, 0, -9); }, diff: () => { L(-13, -12, -13, 12); L(13, -12, 13, 12); L(-13, 0, 13, 0); L(-5, -5, 5, 5); L(5, -5, -5, 5); }, asr: () => T('ASR', 19), work: () => { L(-10, -4, -10, 6, 4, 6, 4, -4, -10, -4); L(8, -8, 15, -12); L(9, 1, 16, 1); L(8, 9, 15, 13); }, lock: () => { L(-9, 0, 9, 0, 9, 13, -9, 13, -9, 0); A(0, 0, 7, Math.PI, 0); },
    up: () => L(-10, 5, 0, -7, 10, 5), down: () => L(-10, -5, 0, 7, 10, -5), heat: () => { for (const x of [-9, 0, 9]) wave(x, 12, 24); }, park: () => { A(0, 0, 14); T('P', 20); }, axle: () => { A(-9, 6, 6); A(9, 6, 6); L(-9, -10, 9, -10); L(0, -10, 0, -2, -3, -5); }, horn: () => { L(-14, -4, -4, -4, 8, -12, 8, 12, -4, 4, -14, 4, -14, -4); L(13, -5, 13, 5); }, mirror: () => { L(-8, -13, 8, -13, 8, 13, -8, 13, -8, -13); wave(0, 7, 13); }, cab: () => { L(-10, 12, -10, -12, 6, -12, 11, 0, 11, 12, -10, 12); L(-3, -5, 5, -5, 7, 0, -3, 0, -3, -5); }, tent: () => { L(-15, 10, -15, -8, 15, -8, 15, 10); L(-15, -8, 0, -14, 15, -8); }, dot: () => D(0, 0, 5)
  };
  ICONS.forEach((n, i) => { c.save(); c.translate((i % 8) * 64 + 32, (i >> 3) * 64 + 32); draw[n](); c.restore(); });
}, { repeat: false });
/** Площинка значка n розміром s; центр у (x, y, z) системи parent. */
export function icon(kit, n, s, x, y, z, parent) { const g = new THREE.PlaneGeometry(s, s), u = g.attributes.uv, i = ICON[n] ?? n; for (let k = 0; k < 4; k++) u.setXY(k, (i % 8 + 0.03 + u.getX(k) * 0.94) / 8, 1 - ((i >> 3) + 0.97 - u.getY(k) * 0.94) / 4); kit.add('icon', g, 0xffffff, { at: [x, y, z], parent, uv: 'keep' }); }

const GRAIN = `varying vec3 vLp;varying vec3 vLn;uniform float uGrain;
vec2 dHdxy_fwd(){vec3 a=abs(vLn),p=vLp*uGrain,X=dFdx(p),Y=dFdy(p);vec2 u,x,y;if(a.y>=a.x&&a.y>=a.z){u=p.xz;x=X.xz;y=Y.xz;}else if(a.x>=a.z){u=p.zy;x=X.zy;y=Y.zy;}else{u=p.xy;x=X.xy;y=Y.xy;}
float h=textureGrad(bumpMap,u,x,y).x;return bumpScale*vec2(textureGrad(bumpMap,u+x,x,y).x-h,textureGrad(bumpMap,u+y,x,y).x-h);}`;
const bumpPars = () => { const s = THREE.ShaderChunk.bumpmap_pars_fragment, i = s.indexOf('vec2 dHdxy_fwd()'), j = s.indexOf('vec3 perturbNormalArb'); return (s.slice(0, i) + GRAIN + s.slice(j)).replace('normalize( dFdx( surf_pos.xyz ) )', 'dFdx( surf_pos.xyz )').replace('normalize( dFdy( surf_pos.xyz ) )', 'dFdy( surf_pos.xyz )'); };
// вікна кабіни: лобове (площина z), бокові (площини x); p, n, R – у системі кабіни
const ROOM = `varying vec3 vCb;uniform float uGlow;uniform mat4 uCabF;
float cbForm(vec3 p,vec3 n,vec3 c,float A){vec3 d=c-p;float l=dot(d,d);float w=max(0.,dot(n,d)/sqrt(l)*.6+.4);return A*w*w/(3.14*l+A);}
float cbOpen(vec3 p,vec3 n){float under=smoothstep(-.34,.10,p.y-1.95+(p.z+4.42)*.55);float f=cbForm(p,n,vec3(0.,2.38,-4.95),2.4)*under,s=(cbForm(p,n,vec3(-1.24,2.38,-4.05),.9)+cbForm(p,n,vec3(1.24,2.38,-4.05),.9))*smoothstep(1.45,1.95,p.y);return mix(.85+3.6*f+2.4*s,min(1.15,.74+1.15*f+1.1*s),uGlow);}
float cbBox(vec2 q,vec2 a,vec2 b,float s){vec2 e=smoothstep(a-s,a+s,q)*(1.-smoothstep(b-s,b+s,q));return e.x*e.y;}
float cbSpec(vec3 p,vec3 r,float s){float o=0.;if(r.z<-.02){vec3 q=p+r*((-4.95-p.z)/r.z);o=cbBox(q.xy,vec2(-1.08,1.86),vec2(1.08,2.9),s)*step(-4.95,p.z);}if(abs(r.x)>.02){vec3 q=p+r*((sign(r.x)*1.24-p.x)/r.x);o=max(o,cbBox(q.zy,vec2(-4.62,1.98),vec2(-3.5,2.86),s));}return o;}`;
const LIGHT = `{vec3 cn=normalize(mat3(uCabF)*inverseTransformDirection(normal,viewMatrix)),cv=normalize((uCabF*vec4(cameraPosition,1.)).xyz-vCb),cr=reflect(-cv,cn);float op=cbOpen(vCb,cn);
reflectedLight.indirectDiffuse=mix(vec3(dot(reflectedLight.indirectDiffuse,vec3(.3,.55,.15)))*vec3(1.03,1.,.95),reflectedLight.indirectDiffuse,.45)*op;reflectedLight.indirectSpecular=mix(vec3(dot(reflectedLight.indirectSpecular,vec3(.3,.55,.15))),reflectedLight.indirectSpecular,.5)*mix(.30*op+.08,1.,cbSpec(vCb,cr,.04+material.roughness*.55));}`;
const GLOW = `if(uGlow>.001){vec3 cbA=vec3(-.56,2.06,-4.6)-vCb,cbB=vec3(.05,2.06,-4.26)-vCb,cbN=normalize(mat3(uCabF)*inverseTransformDirection(normal,viewMatrix));float cbW=max(0.,dot(cbN,normalize(cbA))*.75+.25),cbV=max(0.,dot(cbN,normalize(cbB))*.75+.25);
totalEmissiveRadiance+=diffuseColor.rgb*(1.-.85*metalnessFactor)*uGlow*(vec3(.75,.85,1.)*exp(-dot(cbA,cbA)*9.)*2.2*cbW*cbW+vec3(.6,.8,1.)*exp(-dot(cbB,cbB)*11.)*2.2*cbV*cbV+vec3(1.,.62,.3)*.05*(.55+.45*cbN.y));}`;

/** Матеріали салону. U.cab – обернена матриця кабіни, U.glow – нічне світло приладів. */
export function createInterior(mats, quality) {
  const U = { cab: { value: new THREE.Matrix4() }, glow: { value: 0 } }, tw = twill(), br = brushed(), ic = iconAtlas(), sh = softSpot();
  const room = (m, name, grain = 0, extra = {}) => {
    m.onBeforeCompile = s => {
      s.uniforms.uGlow = U.glow; s.uniforms.uCab = s.uniforms.uCabF = U.cab; s.uniforms.uGrain = { value: grain };
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vCb;varying vec3 vLp;varying vec3 vLn;uniform mat4 uCab;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLp=position;vLn=normal;vCb=(uCab*modelMatrix*vec4(position,1.)).xyz;');
      let f = s.fragmentShader.replace('#include <common>', `#include <common>\n${ROOM}`).replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n${GLOW}`).replace('#include <lights_fragment_end>', `#include <lights_fragment_end>\n${LIGHT}`);
      if (grain) f = f.replace('#include <bumpmap_pars_fragment>', bumpPars()); if (extra.rough) f = f.replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>\n${extra.rough}`); s.fragmentShader = f;
    };
    m.customProgramCacheKey = () => `tkRoom${name}`; return m;
  };
  const S = o => new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0, ...o }), leather = mats.leather, grain = mats.grain; for (const q of [leather, grain, tw, br]) q.anisotropy = quality.id === 'high' ? 4 : 1;
  const M = {
    trim: room(S({ bumpMap: leather, bumpScale: 0.00012, roughness: 0.88 }), 'A', 42),                                    // шкіра панелі, зерно ≈ 1 мм
    glove: room(S({ bumpMap: leather, bumpScale: 0.00010, roughness: 0.66 }), 'A', 30),                                  // м'яка шкіра рукавиць
    rim: room(S({ bumpMap: leather, bumpScale: 0.00007, roughness: 0.60 }), 'R', 52, { rough: 'float wr=1.-smoothstep(.10,.62,abs(abs(atan(vLp.y,vLp.x)-1.5708)-1.07));roughnessFactor*=1.-.34*wr;diffuseColor.rgb*=1.-.22*wr;' }),   // там, де тримають руки, шкіра витерта до блиску
    plast: room(S({ bumpMap: grain, bumpScale: 0.00005, roughness: 0.78 }), 'A', 30), cloth: room(S({ bumpMap: tw, bumpScale: 0.00009, roughness: 0.92 }), 'A', 130),
    satin: room(S({ bumpMap: br, bumpScale: 0.000012, roughness: 0.38, metalness: 0.92 }), 'A', 24), gloss: room(S({ roughness: 0.14 }), 'G'),
    glow: new THREE.MeshBasicMaterial({ color: 0xffffff }), icon: new THREE.MeshBasicMaterial({ vertexColors: true, map: ic, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 }),
    shade: new THREE.MeshBasicMaterial({ color: 0x000000, alphaMap: sh, transparent: true, opacity: 0.62, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })
  };
  for (const [k, m] of Object.entries(M)) if (k !== 'icon' && k !== 'shade') mats.all[`cabin_${k}`] = m;
  return { M, U, room, dispose() { for (const t of [tw, br, ic, sh]) t.dispose(); M.icon.dispose(); M.shade.dispose(); } };
}
