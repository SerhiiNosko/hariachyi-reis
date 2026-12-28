// Набір поверхонь для всього збудованого людиною: 17 шарів (бетон, цегла, профлист, шифер, вікна…) в одному матеріалі.
import * as THREE from 'three';
import { rng } from './noise.js';
import { U, worldMat } from './shared.js';
export const T = { plain: 0, concrete: 1, brick: 2, ribbed: 3, plaster: 4, slate: 5, seam: 6, glassgrid: 7, flat: 8, wood: 9, steel: 10, hay: 11, mosaic: 12, cottage: 13, fence: 14, rollgate: 15, paving: 16 };

function layers(size) {
  const n = 17, A = new Uint8Array(size * size * 4 * n), B = new Uint8Array(size * size * 4 * n), mk = () => { const c = document.createElement('canvas'); c.width = c.height = size; return c.getContext('2d', { willReadFrequently: true }); }, a = mk(), h = mk(), m = mk(), S = size;
  const g = v => `rgb(${v} ${v} ${v})`;
  /** прямокутник у частках плитки: колір, висота 0…255, шорсткість 0…255, скло 0/1 */
  const R = (x, y, w, hh, col, ht, ro = 217, gl = 0) => { for (const [c, f] of [[a, col], [h, g(ht)], [m, `rgb(${ro} ${gl * 255} 0)`]]) { c.fillStyle = f; c.fillRect(x * S, y * S, w * S, hh * S); } };
  const draw = [
    () => R(0, 0, 1, 1, '#ffffff', 128, 255),
    r => { R(0, 0, 1, 1, '#c9c7c2', 128); for (let i = 0; i < 60; i++) { a.fillStyle = `rgba(70 66 60 / ${r() * 0.1})`; a.fillRect(r() * S, 0, r() * 9 + 1, r() * S); } for (let i = 0; i < 130; i++) R(r(), r(), 0.004, 0.004, '#8e8c86', 70); R(0, 0, 1, 0.008, '#77756f', 40); R(0, 0, 0.008, 1, '#77756f', 40); },
    r => { R(0, 0, 1, 1, '#b8b0a4', 70, 235); for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) { const l = 60 + r() * 24; R((x + (y % 2) * 0.5) / 8 + 0.004, y / 16 + 0.006, 1 / 8 - 0.008, 1 / 16 - 0.012, `hsl(${14 + r() * 10} ${26 + r() * 14}% ${l}%)`, 150 + r() * 40, 225); } },
    () => { for (let i = 0; i < 64; i++) { const t = (i % 8) / 8, v = t < 0.3 ? 200 : t < 0.42 ? 150 : t < 0.8 ? 90 : 150; R(i / 64, 0, 1 / 64 + 0.001, 1, g(214 + (v - 140) * 0.16), v, 150); } },
    r => { R(0, 0, 1, 1, '#dedad0', 128, 240); for (let i = 0; i < 40; i++) { a.fillStyle = `rgba(120 108 90 / ${r() * 0.035})`; a.beginPath(); a.ellipse(r() * S, r() * S, r() * S * 0.12, r() * S * 0.08, r() * 3, 0, 7); a.fill(); } },
    r => { for (let i = 0; i < 128; i++) { const v = 128 + 80 * Math.sin(i / 128 * Math.PI * 16); R(i / 128, 0, 1 / 128 + 0.001, 1, g(172 + (v - 128) * 0.22), v, 235); } for (let y = 0; y < 2; y++) R(0, y * 0.5, 1, 0.012, '#6c6c69', 40); for (let i = 0; i < 26; i++) { a.fillStyle = `rgba(${r() < 0.5 ? '70 84 50' : '60 58 54'} / ${r() * 0.24})`; a.beginPath(); a.ellipse(r() * S, r() * S, r() * S * 0.09, r() * S * 0.05, 0, 0, 7); a.fill(); } },
    () => { R(0, 0, 1, 1, '#d9d9d9', 110, 130); for (let i = 0; i < 4; i++) R(i / 4, 0, 0.022, 1, '#f1f1f1', 240, 120); },
    r => { R(0, 0, 1, 1, '#5d625f', 190, 170); for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) R(x / 4 + 0.018, y / 4 + 0.018, 0.25 - 0.036, 0.25 - 0.036, r() < 0.1 ? '#9aa09c' : `hsl(195 14% ${20 + r() * 10}%)`, 70, 26, r() < 0.1 ? 0 : 1); },
    r => { R(0, 0, 1, 1, '#cfcbc2', 130, 235); R(0, 0, 1, 0.014, '#8d8981', 40); R(0, 0, 0.012, 1, '#8d8981', 40); R(0.24, 0.24, 0.52, 0.5, '#e9e8e4', 175, 150); R(0.265, 0.268, 0.145, 0.444, '#2d3a42', 90, 20, 1); R(0.43, 0.268, 0.305, 0.444, '#2d3a42', 90, 20, 1); R(0.22, 0.745, 0.56, 0.022, '#b9b6ae', 215); },
    r => { for (let i = 0; i < 8; i++) { R(i / 8, 0, 1 / 8, 1, `hsl(${28 + r() * 8} ${24 + r() * 14}% ${56 + r() * 18}%)`, 150 + r() * 40, 230); R(i / 8, 0, 0.012, 1, '#4a3a2c', 20); for (let q = 0; q < 14; q++) { a.fillStyle = `rgba(60 40 24 / ${r() * 0.2})`; a.fillRect((i + r()) / 8 * S, 0, 1, S); } } },
    r => { R(0, 0, 1, 1, '#b7b2ad', 128, 150); for (let i = 0; i < 90; i++) { a.fillStyle = `rgba(${r() < 0.6 ? '150 74 30' : '60 60 66'} / ${r() * 0.25})`; a.beginPath(); a.ellipse(r() * S, r() * S, r() * S * 0.1, r() * S * 0.03, r() * 3, 0, 7); a.fill(); } },
    r => { R(0, 0, 1, 1, '#cdb277', 128, 250); for (let i = 0; i < 900; i++) { a.strokeStyle = `hsl(${40 + r() * 8} 50% ${46 + r() * 34}%)`; h.strokeStyle = g(60 + r() * 180); const x = r() * S, y = r() * S, dx = (r() - 0.5) * 90, dy = (r() - 0.5) * 16; for (const c of [a, h]) { c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, y); c.lineTo(x + dx, y + dy); c.stroke(); } } },
    r => { // мозаїка зупинки: сонях і хвилі
      R(0, 0, 1, 1, '#d8d2c2', 90, 90); const N = 48; for (let y = 0; y < N; y++) for (let x = 0; x < N; x++) { const u = (x + 0.5) / N - 0.5, v = 0.42 - (y + 0.5) / N, d = Math.hypot(u, v), an = Math.atan2(v, u); let c = v < -0.28 + 0.035 * Math.sin(u * 26) ? [204, 58, 40] : [198, 52, 62]; if (v < -0.4 + 0.03 * Math.sin(u * 26 + 1.5)) c = [44, 76, 62]; if (Math.abs(u) < 0.022 && v < 0 && v > -0.44) c = [104, 44, 34]; if (d < 0.27 + 0.055 * Math.cos(an * 14)) c = [44, 88, 54]; if (d < 0.15) c = [24, 60, 26]; if (d < 0.09) c = [30, 46, 38]; R(x / N + 0.0016, y / N + 0.0016, 1 / N - 0.0032, 1 / N - 0.0032, `hsl(${c[0] + r() * 6} ${c[1]}% ${c[2] + r() * 14 - 7}%)`, 170 + r() * 50, 60); } },
    r => { R(0, 0, 1, 1, '#e6e2d8', 128, 240); R(0.26, 0.2, 0.48, 0.56, '#3f6f9e', 190, 170); R(0.3, 0.24, 0.4, 0.48, '#f2f1ec', 205, 160); R(0.325, 0.27, 0.165, 0.42, '#26323a', 90, 22, 1); R(0.51, 0.27, 0.165, 0.42, '#26323a', 90, 22, 1); R(0.325, 0.38, 0.35, 0.016, '#f2f1ec', 205); R(0.24, 0.16, 0.52, 0.05, '#4c7eae', 225); R(0.24, 0.76, 0.52, 0.03, '#4c7eae', 225); },
    () => { R(0, 0, 1, 1, '#c4c1b9', 128, 240); for (let j = 0; j < 4; j++) for (let i = 0; i < 6; i++) { const cx = (i + 0.5) / 6 * S, cy = (0.12 + (j + 0.5) / 4 * 0.76) * S, w = S / 13, hh = S * 0.082; for (const [c, L, Rr, To, Bo] of [[a, '#d6d3cb', '#aeaba3', '#e2dfd7', '#9b988f'], [h, g(150), g(150), g(230), g(230)]]) { for (const [f, p] of [[L, [[-w, 0], [0, -hh], [0, 0]]], [To, [[0, -hh], [w, 0], [0, 0]]], [Rr, [[w, 0], [0, hh], [0, 0]]], [Bo, [[0, hh], [-w, 0], [0, 0]]]]) { c.fillStyle = f; c.beginPath(); p.forEach(([x, y], q) => q ? c.lineTo(cx + x, cy + y) : c.moveTo(cx + x, cy + y)); c.fill(); } } } R(0, 0, 0.02, 1, '#8b887f', 40); R(0, 0, 1, 0.03, '#d2cfc7', 200); },
    () => { for (let i = 0; i < 20; i++) { R(0, i / 20, 1, 0.034, '#d6d6d2', 190, 150); R(0, i / 20 + 0.034, 1, 0.016, '#a8a8a4', 60, 150); } },
    r => { R(0, 0, 1, 1, '#8c857a', 60, 245); for (let y = 0; y < 16; y++) for (let x = -1; x < 8; x++) { const l = 74 + r() * 18; R((x + (y % 2) * 0.5) / 8 + 0.004, y / 16 + 0.004, 1 / 8 - 0.008, 1 / 16 - 0.008, `hsl(${22 + r() * 14} ${6 + r() * 8}% ${l}%)`, 140 + r() * 30, 235); } }
  ];
  draw.forEach((fn, k) => {
    const r = rng(900 + k); fn(r); const da = a.getImageData(0, 0, S, S).data, dh = h.getImageData(0, 0, S, S).data, dm = m.getImageData(0, 0, S, S).data, o = k * S * S * 4, plain = k === 0;
    for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
      const i = (y * S + x) * 4, q = o + ((S - 1 - y) * S + x) * 4, e = ((x + 1) % S - x) * 4, w = ((x + S - 1) % S - x) * 4, u = ((y + S - 1) % S - y) * S * 4, d = ((y + 1) % S - y) * S * 4, sp = plain ? 1 : 0.93 + r() * 0.12;
      A[q] = Math.min(255, da[i] * sp); A[q + 1] = Math.min(255, da[i + 1] * sp); A[q + 2] = Math.min(255, da[i + 2] * sp); A[q + 3] = dm[i + 1];
      B[q] = Math.max(0, Math.min(255, 128 + (dh[i + w] - dh[i + e]) * 0.42)); B[q + 1] = Math.max(0, Math.min(255, 128 + (dh[i + d] - dh[i + u]) * 0.42)); B[q + 2] = dm[i]; B[q + 3] = dh[i];
    }
  });
  const tex = (d, srgb) => { const t = new THREE.DataArrayTexture(d, S, S, n); t.format = THREE.RGBAFormat; t.type = THREE.UnsignedByteType; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.generateMipmaps = true; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.anisotropy = 8; t.needsUpdate = true; return t; };
  return [tex(A, true), tex(B, false)];
}
export function propsMaterial(quality) {
  const [A, B] = layers(quality.id === 'low' ? 256 : 512);
  const m = worldMat({ roughness: 1 }, {
    vPars: 'attribute vec4 aCol,aMat; varying vec3 vC; varying vec2 vQ; flat varying vec4 vM; flat varying float vH;',
    vBegin: 'vC=aCol.rgb*aCol.rgb;vQ=uv;vM=aMat;vH=aCol.a;',
    fPars: `precision highp sampler2DArray; uniform sampler2DArray uSurf,uSurfN; varying vec3 vC; varying vec2 vQ; flat varying vec4 vM; flat varying float vH; vec4 sN; float sG; float hsh(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}`,
    fColor: `{vec4 t=texture(uSurf,vec3(vQ,vM.x));sN=texture(uSurfN,vec3(vQ,vM.x));sG=t.a*step(.5,vM.x);float st=texture2D(uNoise,vec2(vWP.x+vWP.z,vWP.y*.6)/13.).g,gr=texture2D(uNoise,(vWP.xz+vWP.y)/2.1).r;
      diffuseColor.rgb=mix(t.rgb*vC,vec3(.035,.045,.05),sG)*mix(1.,.62+.76*st,vM.x>.5?.55:.3)*(.93+.14*gr);diffuseColor.rgb*=mix(1.,.68,uWet*(1.-sG)*(1.-vM.z));}`,
    fRough: 'roughnessFactor=clamp(mix(vM.y*mix(1.,sN.b,step(.5,vM.x)),.07,sG),.04,1.);roughnessFactor*=mix(1.,.55,uWet);metalnessFactor=vM.z*(1.-sG);',
    fNormal: `if(vM.x>.5){vec3 q0=dFdx(-vViewPosition),q1=dFdy(-vViewPosition);vec2 s0=dFdx(vQ),s1=dFdy(vQ);vec3 N0=normal,q1p=cross(q1,N0),q0p=cross(N0,q0);vec3 Tt=q1p*s0.x+q0p*s1.x,Bt=q1p*s0.y+q0p*s1.y;float dt=max(dot(Tt,Tt),dot(Bt,Bt));float sc=dt==0.?0.:inversesqrt(dt);vec2 x=(sN.xy*2.-1.)*1.1;normal=normalize(N0+(Tt*x.x+Bt*x.y)*sc*faceDirection);}`,
    fEmit: `totalEmissiveRadiance+=vC*(vM.w<0.?-vM.w*uNight:vM.w);if(sG>.01){vec2 wi=floor(vQ+1e-3);float r=hsh(wi+floor(vH*255.+.5)*vec2(1.7,3.1));float on=step(vM.x>7.5?.42:.62,r)*smoothstep(.25+r*.5,.4+r*.5,uNight);totalEmissiveRadiance+=mix(vec3(1.,.50,.16),mix(vec3(1.,.74,.42),vec3(.62,.8,1.),step(.96,r)),step(.8,r))*sG*on*(.32+.5*hsh(wi+vH*37.+3.));}`
  }, { uSurf: { value: A }, uSurfN: { value: B } });
  m.userData.dispose = () => { A.dispose(); B.dispose(); }; return m;
}
