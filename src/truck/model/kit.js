// Інструменти побудови моделі: збирач геометрії (одна сітка на матеріал), процедурні текстури, спільні матеріали.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(), N3 = new THREE.Matrix3(), V = new THREE.Vector3(), C = new THREE.Color();

export class Kit {
  /** lite – спрощені дрібниці для low і medium: малі фаски стають звичайними коробками, круглі деталі – з меншою кількістю граней. */
  constructor(lite = false) { this.parts = new Map(); this.lite = lite; this.zone = 0; /** Ім'я деталі: діапазони її вершин лишаються в mesh.userData.parts, щоб деталь можна було зсунути окремо */ this.part = null; }
  /** opt: at [x,y,z], rot [x,y,z], scale число|[x,y,z], lamp – номер лампи, uv 'keep' – не перераховувати розгортку, uvScale */
  add(key, geo, color = 0xffffff, opt = {}) {
    let p = this.parts.get(key); if (!p) this.parts.set(key, p = { pos: [], nor: [], uv: [], col: [], lamp: [], zone: [], idx: [], n: 0 });
    const s = opt.scale ?? 1; P.fromArray(opt.at ?? [0, 0, 0]); Q.setFromEuler(E.set(...(opt.rot ?? [0, 0, 0]), opt.order ?? 'YXZ')); Array.isArray(s) ? S.fromArray(s) : S.setScalar(s);
    M.compose(P, Q, S); if (opt.parent) M.premultiply(opt.parent); N3.getNormalMatrix(M); C.set(color);
    const a = geo.attributes.position, b = geo.attributes.normal, u = geo.attributes.uv, vc = geo.attributes.color, k = opt.uvScale ?? 1, flip = M.determinant() < 0;
    for (let i = 0; i < a.count; i++) {
      V.fromBufferAttribute(a, i).applyMatrix4(M); const x = V.x, y = V.y, z = V.z; p.pos.push(x, y, z);
      V.fromBufferAttribute(b, i).applyMatrix3(N3).normalize(); p.nor.push(V.x, V.y, V.z);
      if (opt.uv === 'keep' && u) p.uv.push(u.getX(i), u.getY(i));
      else { const ax = Math.abs(V.x), ay = Math.abs(V.y), az = Math.abs(V.z); if (ay >= ax && ay >= az) p.uv.push(x * k, z * k); else if (ax >= az) p.uv.push(z * k, y * k); else p.uv.push(x * k, y * k); }
      if (vc) p.col.push(vc.getX(i) * C.r, vc.getY(i) * C.g, vc.getZ(i) * C.b); else p.col.push(C.r, C.g, C.b);
      p.lamp.push(opt.lamp ?? 0); p.zone.push(this.zone);
    }
    if (this.part) { const r = (p.named ??= {})[this.part] ??= []; if (r.length && r[r.length - 1] === p.n) r[r.length - 1] += a.count; else r.push(p.n, p.n + a.count); }
    const n = p.n, ix = geo.index, cnt = ix ? ix.count : a.count, at = i => n + (ix ? ix.getX(i) : i);
    for (let i = 0; i < cnt; i += 3) flip ? p.idx.push(at(i), at(i + 2), at(i + 1)) : p.idx.push(at(i), at(i + 1), at(i + 2));
    p.n += a.count; geo.dispose(); return this;
  }
  box(key, color, w, h, l, x, y, z, opt = {}) { return this.add(key, new THREE.BoxGeometry(w, h, l), color, { at: [x, y, z], ...opt }); }
  /** Коробка з фаскою r. */
  rbox(key, color, w, h, l, r, x, y, z, opt = {}) { if (this.lite && !(opt.seg > 1) && (r < 0.013 || Math.max(w, h, l) < 0.4)) return this.box(key, color, w, h, l, x, y, z, opt); return this.add(key, new RoundedBoxGeometry(w, h, l, opt.seg ?? 1, Math.min(r, w / 2.01, h / 2.01, l / 2.01)), color, { at: [x, y, z], ...opt }); }
  /** Циліндр уздовж осі 'x'|'y'|'z'. */
  cyl(key, color, r, len, axis, x, y, z, opt = {}) { const g = new THREE.CylinderGeometry(r, opt.r2 ?? r, len, this.lite ? Math.min(12, opt.seg ?? 12) : opt.seg ?? 16, 1, !!opt.open); if (axis === 'x') g.rotateZ(Math.PI / 2); if (axis === 'z') g.rotateX(Math.PI / 2); return this.add(key, g, color, { at: [x, y, z], ...opt }); }
  tube(key, color, pts, r, opt = {}) { const c = new THREE.CatmullRomCurve3(pts.map(p => new THREE.Vector3(...p)), !!opt.closed, 'catmullrom', opt.tension ?? 0.35); return this.add(key, new THREE.TubeGeometry(c, Math.ceil((opt.n ?? pts.length * 4) * (this.lite ? 0.6 : 1)), r, this.lite ? 4 : opt.seg ?? 6, !!opt.closed), color, opt); }
  /** Витягнути контур [[x,y]…] на довжину len уздовж z з фаскою. */
  extrude(key, color, pts, len, opt = {}) { const s = new THREE.Shape(pts.map(p => new THREE.Vector2(p[0], p[1]))); const b = opt.bevel ?? 0; const g = new THREE.ExtrudeGeometry(s, { depth: len - 2 * b, bevelEnabled: b > 0, bevelSize: b, bevelThickness: b, bevelSegments: 1, curveSegments: 6 }); g.translate(0, 0, -len / 2 + b); return this.add(key, g, color, opt); }
  geometry(key) {
    const p = this.parts.get(key); if (!p) return null; const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p.pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(p.nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(p.uv, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(p.col, 3));
    if (key === 'lamp') g.setAttribute('lampId', new THREE.Float32BufferAttribute(p.lamp, 1));
    if (this.zone !== undefined && ['paint', 'dark', 'metal'].includes(key) && p.zone.some(q => q)) g.setAttribute('zone', new THREE.Float32BufferAttribute(p.zone, 1));
    g.setIndex(p.n > 65535 ? new THREE.Uint32BufferAttribute(p.idx, 1) : new THREE.Uint16BufferAttribute(p.idx, 1)); return g;
  }
  /** Створити сітки в group. shadow – які матеріали кидають тінь. */
  build(group, mats, { cast = this.lite ? ['paint', 'metal', 'wood'] : ['paint', 'dark', 'metal', 'wood'], receive = true } = {}) {
    const out = {}; for (const key of this.parts.keys()) { if (mats[key] === null) continue; const m = new THREE.Mesh(this.geometry(key), mats[key]); m.name = key; if (this.parts.get(key).named) m.userData.parts = this.parts.get(key).named; m.castShadow = cast.includes(key); m.receiveShadow = receive && !['glass', 'lamp', 'lens'].includes(key); group.add(m); out[key] = m; } this.parts.clear(); return out;
  }
}

/** Детермінований генератор: модель однакова в кожному запуску. */
export function rng(seed = 1) { let s = seed >>> 0; return () => { s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

export function canvasTexture(w, h, draw, { srgb = false, repeat = true, aniso = 8, mip = true } = {}) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c);
  if (srgb) t.colorSpace = THREE.SRGBColorSpace; if (repeat) t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; if (!mip) { t.generateMipmaps = false; t.minFilter = THREE.LinearFilter; } return t;
}

/** Зерно шкіри: безшовна комірчаста карта висот. */
export function leatherBump() {
  return canvasTexture(256, 256, (c, w) => {
    const r = rng(7), n = 420, pts = Array.from({ length: n }, () => [r() * w, r() * w]), im = c.createImageData(w, w), G = 16, cell = w / G, grid = Array.from({ length: G * G }, () => []);
    for (const p of pts) grid[(p[1] / cell | 0) * G + (p[0] / cell | 0)].push(p);
    for (let y = 0; y < w; y++) for (let x = 0; x < w; x++) {
      let a = 1e9, b = 1e9; const gx = x / cell | 0, gy = y / cell | 0;
      for (let j = -2; j <= 2; j++) for (let i = -2; i <= 2; i++) for (const p of grid[((gy + j + G) % G) * G + (gx + i + G) % G]) { let dx = Math.abs(x - p[0]), dy = Math.abs(y - p[1]); if (dx > w / 2) dx = w - dx; if (dy > w / 2) dy = w - dy; const d = dx * dx + dy * dy; if (d < a) { b = a; a = d; } else if (d < b) b = d; }
      const v = Math.min(1, (Math.sqrt(b) - Math.sqrt(a)) / 4.5), k = 90 + 150 * v ** 0.6 + (r() - 0.5) * 14, o = (y * w + x) * 4; im.data[o] = im.data[o + 1] = im.data[o + 2] = k; im.data[o + 3] = 255;
    } c.putImageData(im, 0, 0);
  });
}
/** Дрібне зерно пластику. */
export const plasticBump = () => canvasTexture(128, 128, (c, w) => { const r = rng(3), im = c.createImageData(w, w); for (let i = 0; i < w * w; i++) { const k = 110 + r() * 90; im.data[i * 4] = im.data[i * 4 + 1] = im.data[i * 4 + 2] = k; im.data[i * 4 + 3] = 255; } c.putImageData(im, 0, 0); });
/** Дошки підлоги й бортів. */
export const woodMap = () => canvasTexture(512, 512, (c, w) => {
  const r = rng(11); for (let i = 0; i < 4; i++) { const y = i * w / 4, k = 0.85 + r() * 0.3; c.fillStyle = `rgb(${148 * k},${118 * k},${84 * k})`; c.fillRect(0, y, w, w / 4); for (let j = 0; j < 90; j++) { c.fillStyle = `rgba(${40 + r() * 50},${28 + r() * 30},16,${0.05 + r() * 0.12})`; c.fillRect(r() * w - 100, y + r() * w / 4, 80 + r() * 300, 1 + r() * 2); } c.fillStyle = 'rgba(15,10,6,.85)'; c.fillRect(0, y, w, 3); }
  for (let j = 0; j < 260; j++) { c.fillStyle = `rgba(30,26,22,${r() * 0.16})`; c.beginPath(); c.ellipse(r() * w, r() * w, 4 + r() * 26, 2 + r() * 6, 0, 0, 7); c.fill(); }
}, { srgb: true });

/** Запасна карта оточення, коли світ не дав scene.environment: небо, обрій, ґрунт і сонце. */
export function skyEnv() {
  const t = canvasTexture(512, 256, (c, w, h) => {
    const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#4f7fb4'); g.addColorStop(0.34, '#a9c6de'); g.addColorStop(0.485, '#eef0e8'); g.addColorStop(0.5, '#8a8f78'); g.addColorStop(0.56, '#5c5f48'); g.addColorStop(1, '#33342c'); c.fillStyle = g; c.fillRect(0, 0, w, h);
    const r = rng(5); for (let i = 0; i < 46; i++) { const x = r() * w, y = h * (0.16 + r() * 0.26), s = 12 + r() * 46, q = c.createRadialGradient(x, y, 0, x, y, s); q.addColorStop(0, 'rgba(255,255,255,.5)'); q.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = q; c.save(); c.translate(0, y * 0.62); c.scale(1, 0.38); c.fillRect(x - s, y - s, 2 * s, 2 * s); c.restore(); }
    c.fillStyle = 'rgba(52,64,40,.9)'; for (let x = 0; x < w; x += 3) { const q = 4 + r() * 6; c.fillRect(x, h * 0.5 - q, 3, q); }
    const s = c.createRadialGradient(w * 0.7, h * 0.24, 0, w * 0.7, h * 0.24, 34); s.addColorStop(0, '#fff'); s.addColorStop(0.25, '#fffbe8'); s.addColorStop(1, 'rgba(255,250,230,0)'); c.fillStyle = s; c.fillRect(w * 0.7 - 40, h * 0.24 - 40, 80, 80);
  }, { srgb: true, repeat: false }); t.mapping = THREE.EquirectangularReflectionMapping; return t;
}

// ---------- матеріали
const NOISE = `float tkH(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float tkN(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(tkH(i),tkH(i+vec2(1,0)),f.x),mix(tkH(i+vec2(0,1)),tkH(i+vec2(1,1)),f.x),f.y);}`;

/** Сніг на машині: лежить на тому, що дивиться вгору, вітер лишає його клаптями. p – точка в системі частини, on – наскільки це місце відкрите снігу.
 *  Той самий колір і поріг, що й у світі (world/shared.js). Без снігу гілка не виконується. */
const snowLay = low => `float tkSk=0.;if(uSnow>.001&&tkOn>.01){vec3 sn=inverseTransformDirection(normal,viewMatrix);float s1=tkN(vec2(tkQs.x*2.3,tkQs.z*.8)+tkQs.y),s0=${low ? 's1' : 'tkN(mat2(.8,-.6,.6,.8)*tkQs.xz*11.+tkQs.y*7.)*.55+tkN(mat2(.6,.8,-.8,.6)*tkQs.xz*29.+tkQs.y*11.)*.45'};
 tkSk=smoothstep(.42,.76,sn.y+(s0-.5)*.3+(s1-.5)*.2)*smoothstep(.74,.48,(1.-s1)*.72+(1.-s0)*.28+(1.-tkOn)*.35)*uSnow;
 diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.76,.80,.86)*(.88+.16*s1+.06*s0),tkSk);roughnessFactor=mix(roughnessFactor,.9,tkSk);metalnessFactor*=1.-tkSk;}`;
/** Старіння дерева, прокату й ременів: q – точка в системі частини, n – нормаль. Лише множники в шейдері: ні текстур, ні викликів. Гуму й дріт (темна фарба вершин) не чіпаємо */
export const AGE = {
  // тріщини вздовж волокна, сірі вивітрені смуги, темні затоптані плями
  wood: low => `float tkO=smoothstep(.10,.22,vColor.r);vec2 tkw=vMapUv;float tkg=tkN(vec2(tkw.x*.9+7.,tkw.y*13.));diffuseColor.rgb=mix(diffuseColor.rgb,vec3(dot(diffuseColor.rgb,vec3(.3,.5,.2)))*vec3(1.03,1.,.94),tkO*(.25+.45*tkg));${low ? '' : `
    float tkc=smoothstep(.06,.0,abs(tkN(vec2(tkw.x*2.3,tkw.y*47.))-.5))*smoothstep(.46,.70,tkg)*clamp(1.4-fwidth(tkw.y)*45.,0.,1.);diffuseColor.rgb*=1.-tkO*(.68*tkc+.30*smoothstep(.55,.85,tkN(q.xz*1.7+3.)));`}`,
  // гарячекатаний прокат: синювато-сіра окалина, місцями облущена до рудого; торці різані, світліші. uMill – 1 для прокату, 0 для оброблених деталей; 2 і більше – плоский прокат: окалина плямами, а не смугами вздовж, інакше сляб схожий на дошку
  mill: low => `if(uMill>.01){bool tkf=uMill>1.5;float tkm0=tkf?uMill-1.:uMill,tka=tkN(tkf?vec2(q.z*7.+q.y*31.,q.x*8.):vec2(q.z*1.9,q.x*19.+q.y*27.)),tkb=${low ? 'tka' : 'tkN(tkf?vec2(q.z*37.+q.x*13.,q.x*41.-q.z*11.+q.y*97.):vec2(q.z*9.+q.x*3.,q.x*83.+q.y*97.))'},tkc=tkN(tkf?vec2(q.z*2.6+q.x*1.1,q.x*2.9-q.z*.7+q.y*41.):vec2(q.z*.55,q.x*6.+q.y*5.)),tkr=(tkf?.42*smoothstep(.52,1.,tkc*.6+tkb*.4):smoothstep(.50,.86,tkc*.55+tkb*.45))*(.55+.45*tka),tke=smoothstep(.9,.99,abs(vTkM.z));
    vec3 tkm=mix(vec3(.128,.132,.146)*(tkf?.72+.30*tka:.70+.65*tka)*(.85+.3*tkb),vec3(.205,.118,.070)*(.75+.5*tka),tkr*.78);tkm=mix(tkm,mix(vec3(.27,.27,.28),vec3(.22,.135,.085),tkb*.8),tke);diffuseColor.rgb=mix(diffuseColor.rgb,tkm*(.7+1.*dot(diffuseColor.rgb,vec3(1.))),tkm0);tkRust=tkm0*mix(tkr*.9,.3,tke);}`,
  // рулони: лише плями на кромках і зовнішньому витку
  coil: low => (low ? '' : 'float tka=tkN(vec2(q.z*3.1+q.y*5.3,q.x*2.7)),tkb=tkN(vec2(q.z*21.+q.y*17.,q.x*29.));tkRust=.55*smoothstep(.58,.84,tka*.62+tkb*.38);diffuseColor.rgb=mix(diffuseColor.rgb*(.86+.2*tka),vec3(.27,.145,.07),tkRust);'),
  strap: low => (low ? '' : 'diffuseColor.rgb*=.66+.42*tkN(q.xz*vec2(7.,31.)+q.y*9.);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.20,.17,.135),.38*smoothstep(.5,.85,tkN(q.xz*3.+q.y*5.)));')
};
/** Сніг на дошках, тенті й вантажі; age – як матеріал зносився (AGE) */
export function snowy(mat, U, key, low, age = null) {
  mat.onBeforeCompile = s => {
    s.uniforms.uSnow = U.snow; s.uniforms.uMill = U.mill;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vTkQ,vTkM;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTkM=normal;\n#ifdef USE_INSTANCING\nvTkQ=(instanceMatrix*vec4(position,1.)).xyz;\n#else\nvTkQ=position;\n#endif');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vTkQ,vTkM;uniform float uSnow,uMill;${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>\nfloat tkRust=0.;{vec3 q=vTkQ;${age ? age(low) : ''}}`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(roughnessFactor,.92,tkRust);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-.9*tkRust;').replace('#include <emissivemap_fragment>', `vec3 tkQs=vTkQ;float tkOn=1.;${snowLay(low)}\n#include <emissivemap_fragment>`);
  };
  mat.customProgramCacheKey = () => `tkSnow${key}${low}`; return mat;
}

/** Дорожній бруд за логікою: плівка знизу, бризки за колесами, пилова завіса на задній стінці й задньому борту, патьоки; біля ручки чисто.
 *  zone 0 – тягач, 1 – причіп (у нього своя система координат). top – висота, де плівка зникає; wet – у дощ темнішає. scratch – подряпини на бортах. wear – знос саме цього матеріалу (WEAR). uGrime – 0…1, бруд після дощу й снігу, сходить поволі. */
const WEAR = {
  // бризки цятками за колесами
  paint: 'if(tkS>.01)tkL+=tkS*.5*smoothstep(.70,.84,tkN(vec2(tkU*41.,tkY*41.)));',
  // рама: іржа по зварних швах полиць і рідкими плямами; на причепі – ще й стерті до сталі грані обв'язки й стояків
  dark: `if(tkS>.01)tkL+=tkS*.5*smoothstep(.70,.84,tkN(vec2(tkU*41.,tkY*41.)));float tkX=abs(tkP.x);vec2 tkq=mix(vec2(.826,1.074),vec2(.785,1.16),tkT);
      float tkf=mix(smoothstep(.54,.47,tkX)*step(-4.7,tkP.z)*step(tkY,1.11),smoothstep(.70,.62,tkX)*step(tkY,1.19),tkT),tkw=tkT*step(1.10,tkX)*step(1.0,tkY);
      if(tkf+tkw>.01){float tkn=tkN(vec2(tkP.z*5.,tkY*13.)),tkm=tkN(vec2(tkP.z*33.+tkP.x*9.,tkY*27.));tkG=tkf*clamp((exp(-pow((tkY-tkq.x)/.022,2.))+exp(-pow((tkY-tkq.y)/.022,2.)))*smoothstep(.30,.70,tkn)+.8*smoothstep(.66,.80,tkn*.6+tkm*.4),0.,1.)*(.55+.45*tkm);
      vec3 tka=abs(vTkN);tkK=tkw*smoothstep(.06,.24,1.-max(tka.x,max(tka.y,tka.z)))*smoothstep(.38,.66,tkn*.5+tkm*.5);}`,
  // борти: бруд у пазах між дошками, патьоки з рудим від замків; бак: потік солярки під кришкою, смуги від дощу
  metal: `if(tkS>.01)tkL+=tkS*.5*smoothstep(.70,.84,tkN(vec2(tkU*41.,tkY*41.)));float tkb=tkT*step(1.285,tkY)*step(-1.45,tkP.z);if(tkb>0.){float tkj=abs(fract((tkY-1.292)/.14+.5)-.5),tks=smoothstep(.60,.88,tkN(vec2(tkU*12.,tkY*.8+3.)));
      diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.225,.20,.17),tkb*clamp(.50*smoothstep(.11,.0,tkj)*(.4+tkA)+.42*tks*smoothstep(1.86,1.36,tkY)+.22*smoothstep(.45,.8,tkA),0.,.75));}
      float tkk=(1.-tkT)*step(tkP.x,-.55)*step(-2.67,tkP.z)*step(tkP.z,-1.17)*step(tkY,1.04);if(tkk>0.){float tkz=tkP.z+2.05+.02*sin(tkY*11.);tkO=tkk*clamp(1.25*exp(-tkz*tkz/.007)*smoothstep(.34,.86,tkY)*(.6+.6*tkR)+.30*smoothstep(.62,.86,tkN(vec2(tkP.z*21.,tkY*.8))),0.,1.);
      diffuseColor.rgb=mix(diffuseColor.rgb*(1.-.22*tkk*tkA),vec3(.075,.066,.052),tkO*.72);}`
};
/** Лише «Висока»: дрібні сліди роботи. tkCell – одна цятка на клітинку (скіл від камінця), tkLine – одна коротка риска; здалеку, де вони менші за піксель, зникають самі */
const FINE_FN = `uniform vec2 uMud;
vec2 tkH2(vec2 p){vec3 q=fract(p.xyx*vec3(.1031,.1030,.0973));q+=dot(q,q.yzx+33.33);return fract((q.xx+q.yz)*q.zy);}
float tkCell(vec2 q,float many,float r){vec2 n=floor(q),f=fract(q),h=tkH2(n),g=tkH2(n+71.);float w=fwidth(q.x)+fwidth(q.y),s=r*(.45+.9*g.x*g.x);vec2 d=(f-.25-.5*h)*vec2(1.,.75+.6*g.y);return step(g.y,many)*smoothstep(s+w*.6,s-w*.4,length(d))*smoothstep(2.6,.7,w/r);}
float tkLine(vec2 q,float many,float r){vec2 n=floor(q),f=fract(q)-.5,h=tkH2(n+13.),g=tkH2(n+37.);float a=(h.x-.5)*1.3,c=cos(a),s=sin(a),w=fwidth(q.y)+fwidth(q.x)*.3;vec2 d=mat2(c,-s,s,c)*(f-(h.yx-.5)*.3);return step(g.x,many)*smoothstep(r+w*.7,r*.2,abs(d.y))*smoothstep(.34,.10,abs(d.x))*smoothstep(3.,.8,w/r);}`;
const FINE = {
  // кабіна зовні: сколи від камінців – знизу спереду й за передніми колесами; риски біля ручки, підніжки й на рогах бампера
  paint: `float tkQf=smoothstep(.3,.7,-vTkN.z)*step(tkP.z,-4.7),tkQe=(1.-tkT)*max(tkQf,step(1.19,abs(tkP.x)));if(tkQe>0.){vec2 q=vec2(abs(vTkN.x)>abs(vTkN.z)?tkP.z:tkP.x,tkY);float low=smoothstep(2.3,.45,tkY),m=mix(.012+.17*smoothstep(1.3,.6,tkY),.06+.52*low,tkQf)*smoothstep(.20,.60,tkA+.3*low),c=max(tkCell(q*vec2(23.,27.),m*.55,mix(.11,.17,tkQf)),tkCell(q*52.+9.,m,.20)*.9),
      nh=exp(-dot(tkH,tkH)/.06),st=exp(-pow((tkP.z+4.6)/.5,2.))*smoothstep(1.25,.7,tkY),ln=tkLine(q*vec2(7.,30.),.07+.45*nh+.45*st+.18*tkQf*low,.045)*.6;
      c*=tkQe;ln*=tkQe;diffuseColor.rgb=mix(diffuseColor.rgb,mix(PRIME,vec3(.17,.085,.05),smoothstep(.50,.62,tkM)*c*.9),max(c*.9,ln*.7));tkW=max(tkW,max(c,ln*.8));}`,
  // борти причепа: риски від вантажу й навантажувача, світлі, бо алюміній свіжий; вм'ятин не роблять
  metal: `if(tkT*step(1.27,tkY)>0.){vec2 q=vec2(tkU,tkY);float z=smoothstep(.30,.62,tkA),ln=max(tkLine(q*vec2(4.2,19.),.42*z+.10,.035),tkLine(q*vec2(9.,33.)+5.,.30*z+.06,.05)*.7),c=tkCell(q*17.,.10+.16*z,.10);diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.80,.81,.82),ln*.55);diffuseColor.rgb*=1.-.45*c;tkD*=1.-.6*ln;}`,
  dark: ''
};
/** Свіже болото після дощу: бризки за колесами й понизу. uMud.x – скільки його, uMud.y – 1 мокре й темне, 0 сухе, світле й матове; тонке по краях сохне першим. q – за тією віссю, уздовж якої йде стінка: на заокруглених рогах x + z не міняється, і плями тяглися б смугами */
const MUD = `float tkMd=0.,tkMw=0.;if(uMud.x>.01){float z=clamp(tkS*1.15+tkF*tkF*.75+tkB*.35,0.,1.)*uMud.x*step(.5,step(1.0,abs(tkP.x))+step(tkP.z,-4.9)+tkT*step(11.3,tkP.z)+step(tkY,1.0));if(z>.02){vec2 q=vec2(abs(vTkN.x)>abs(vTkN.z)?tkP.z:tkP.x,tkY);float n=tkN(q*vec2(11.,12.)+3.)*.30+tkN(q*vec2(37.,41.)+7.)*.38+tkN(q*97.)*.32,T=mix(.92,.46,z),dr=max(tkCell(q*vec2(30.,24.)+4.,z*.8,.20),max(tkCell(q*vec2(71.,63.)+9.,z,.24),tkCell(q*vec2(13.,10.)+2.,z*.35,.13)));
      tkMd=max(smoothstep(T-.02,T+.16,n)*.80,dr)*min(1.,z*3.);tkMw=smoothstep(.0,.35,uMud.y*1.35-(1.-smoothstep(T,T+.22,n))*.7);diffuseColor.rgb=mix(diffuseColor.rgb,mix(vec3(.315,.262,.195)*(.82+.36*tkN(q*61.)),vec3(.085,.068,.050),tkMw),tkMd*.92);}}`;
// zone 0,25 – лежача панель передку (cowl.js): узор бруду й подряпин на ній рахуємо вздовж панелі, а не за висотою, інакше він розтягується на смуги
function dirty(mat, U, top, amount, scratch = false, low = false, prime = 'vec3(.40,.375,.34)', bare = '1.', wear = 'paint', hi = false) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uWet: U.wet, uSnow: U.snow, uGrime: U.grime }); if (hi) s.uniforms.uMud = U.mud;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float zone;attribute vec2 hurt;varying vec4 vTk;varying vec3 vTkN;varying float vTkH;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTk=vec4(position,zone);vTkN=normal;vTkH=hurt.x;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vTk;varying vec3 vTkN;varying float vTkH;uniform float uWet,uSnow,uGrime;${NOISE}${hi ? FINE_FN : ''}
float tkSpray(float d){return smoothstep(.2,.62,d)*smoothstep(1.7,.75,d);}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      vec3 tkP=vTk.xyz;float tkPn=step(.1,vTk.w)*step(vTk.w,.4),tkY=tkP.y-tkPn*(tkP.z+4.9),tkU=tkP.x+tkP.z*(1.-tkPn),tkT=step(.5,vTk.w),tkF=1.-smoothstep(.15,${top.toFixed(2)},tkY);
      float tkS=mix(max(tkSpray(tkP.z+3.7),tkSpray(tkP.z)),max(tkSpray(tkP.z-6.39),max(tkSpray(tkP.z-7.7),tkSpray(tkP.z-9.01))),tkT)*smoothstep(1.55,.6,tkY);
      float tkB=smoothstep(.55,.95,vTkN.z)*mix(smoothstep(-3.1,-2.6,tkP.z)*smoothstep(3.3,1.1,tkY)*.55,smoothstep(11.4,11.9,tkP.z)*(.30+.55*smoothstep(1.95,1.05,tkY)),tkT);
      float tkA=tkN(vec2(tkU*1.7,tkY*1.4)),tkR=tkN(vec2(tkU*15.,tkY*1.1+tkA*2.)),tkM=${low ? '.5' : 'tkN(vec2(tkU*7.,tkY*6.))'};
      float tkL=tkF*tkF*1.2+tkS*1.15+tkB*1.7,tkG=0.,tkK=0.,tkO=0.;${low ? '' : WEAR[wear]}
      tkL=clamp(tkL*(1.+.45*uGrime)+.10*uGrime*smoothstep(2.6,1.2,tkY),0.,1.);float tkD=tkL*(.35+.75*tkA)*(.55+.60*tkR+.35*tkM);
      vec3 tkH=vec3(abs(tkP.x)-1.25,tkY-1.62,tkP.z+3.44);tkD*=1.-.8*(1.-tkT)*exp(-dot(tkH,tkH)/.035);tkD=clamp(tkD,0.,1.)*${amount.toFixed(2)};${scratch ? `
      float tkE=tkT*step(1.27,tkY)*(smoothstep(1.76,1.84,tkY)+smoothstep(1.40,1.30,tkY)*.7+.18),tkC=smoothstep(.86,.97,tkN(vec2(tkU*1.9+tkY*9.,tkY*210.-tkU*4.)))+smoothstep(.88,.97,tkN(vec2(tkU*70.+tkY*55.,tkY*6.)))*.7;
      tkC*=tkE*smoothstep(.35,.7,tkN(vec2(tkU*2.7,tkY*3.)));diffuseColor.rgb*=1.-.58*clamp(tkC,0.,1.);diffuseColor.rgb*=1.-.16*tkT*step(1.27,tkY)*tkN(vec2(tkU*.9,tkY*2.2));` : ''}
      float tkW=0.,tkV=0.;if(vTkH>.004){float k=vTkH*(1.-.6*tkPn);vec2 q=vec2(tkU,tkY);float b=tkN(q*3.4+7.),far=clamp(fwidth(tkY)*150.-.45,0.,1.),
        g=max(tkN(vec2(tkU*2.1,tkY*150.+tkU*5.)),tkN(vec2(tkU*3.3+50.,tkY*118.-tkU*13.))-.03),f=tkN(q*vec2(11.,34.)+tkY*5.)*.42+tkN(q*vec2(37.,61.)+3.)*.33+tkN(q*127.)*.25,on=smoothstep(.34,.60,b*.55+k*.42),T=mix(.80,.56,k*k)-.05*b;
        float ln=mix(smoothstep(.93-.17*k,.97-.17*k,g),.12+.18*k,far)*on,ch=smoothstep(T,T+.035,f);tkW=clamp(max(ln*.85,ch),0.,1.)*smoothstep(0.,.16,k);tkV=ch*smoothstep(T+.07,T+.13,f)*step(.5,k);
        diffuseColor.rgb=mix(mix(diffuseColor.rgb,${prime},tkW*.92),vec3(.42,.43,.44),tkV*${bare});tkD*=1.-.75*tkW;}${hi ? '\n      ' + FINE[wear].replace('PRIME', prime) : ''}
      diffuseColor.rgb=mix(mix(diffuseColor.rgb,mix(vec3(.30,.125,.048),vec3(.13,.058,.03),tkA),tkG*.85),vec3(.36,.355,.345),tkK*.8);tkD*=1.-.35*tkK;
      diffuseColor.rgb=mix(diffuseColor.rgb,mix(mix(vec3(.30,.255,.195),vec3(.09,.075,.06),uWet),vec3(.40,.395,.385),uSnow*.75),tkD);${hi ? '\n      ' + MUD : ''}`)   // узимку плівка сіра від солі
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(mix(roughnessFactor,.94,tkG),.42,max(tkK,tkO*.8)),.62-.2*tkV,tkW);roughnessFactor=mix(mix(roughnessFactor,.88,tkD),roughnessFactor*.55,uWet*.7);' + (hi ? 'roughnessFactor=mix(roughnessFactor,mix(.96,.24,tkMw),tkMd);' : ''))
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>\nmetalnessFactor*=1.-tkD*.9;metalnessFactor=mix(metalnessFactor*(1.-tkO*.8),.7*tkV,tkW);metalnessFactor=mix(metalnessFactor*(1.-tkG),.75,tkK);${hi ? 'metalnessFactor*=1.-tkMd;' : ''}${scratch ? 'float tkZ=tkT*step(1.27,vTk.y);metalnessFactor*=1.-.5*tkZ;roughnessFactor=mix(roughnessFactor,max(roughnessFactor,.46),tkZ);' : ''}`);
    // кабіна: дах і козирок цілком, виступи зовні – трохи, усередині нічого; причіп: усе від підлоги кузова й вище
    s.fragmentShader = s.fragmentShader.replace('#include <emissivemap_fragment>', `vec3 tkQs=vTk.xyz;float tkOn=vTk.w>.5?smoothstep(1.2,1.25,tkQs.y):tkQs.y>2.8?1.:tkPn>.5?.8:.45*step(1.,step(1.2,abs(tkQs.x))+step(tkQs.z,-5.)+step(-2.6,tkQs.z));${snowLay(low)}\n#include <emissivemap_fragment>`);
    if (mat.clearcoat) s.fragmentShader = s.fragmentShader.replace('#include <lights_physical_fragment>', '#include <lights_physical_fragment>\nmaterial.clearcoat*=(1.-tkD*.85)*(1.-tkW)*(1.-tkSk)' + (hi ? '*(1.-tkMd)' : '') + ';material.clearcoatF0=vec3(.055);');
  };
  mat.customProgramCacheKey = () => `tkDirt${top}|${amount}|${scratch}|${low}|${prime}${bare}${wear}${hi}`; return mat;
}
/** Шини й диски: пил на боковині, у канавках і в чаші диска, стерта до блиску середина протектора, іржа біля гайок. Кожне колесо трохи інше (gl_InstanceID) */
export function worn(mat, U, rim, low) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, { uWet: U.wet, uSnow: U.snow, uGrime: U.grime });
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec4 vTkW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvTkW=vec4(position,float(gl_InstanceID));');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec4 vTkW;uniform float uWet,uSnow,uGrime;${NOISE}`).replace('#include <color_fragment>', `#include <color_fragment>
      float tkr=length(vTkW.yz),tki=vTkW.w*3.7,tka=tkN(vTkW.yz*8.+tki),tkb=${low ? '.5' : '.6*tkN(mat2(.8,-.6,.6,.8)*vTkW.yz*31.+tki)+.4*tkN(mat2(.6,.8,-.8,.6)*vTkW.yz*83.+tki)'},tkd,tkg=0.;${rim ? `
      tkd=(.30+.45*smoothstep(.12,.27,tkr)+.25*smoothstep(.0,-.06,vTkW.x))*(.45+.8*tka)*(.6+.7*tkb);${low ? '' : 'float tkn=(tkr-.1675)/.034;tkg=exp(-tkn*tkn)*smoothstep(.52,.80,tkb*.5+tka*.5)*.75;diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.27,.115,.05),tkg);'}` : `
      float tks=smoothstep(.497,.480,tkr);tkd=tks*(.20+.55*smoothstep(.31,.47,tkr))*(.35+.95*tka)*(.6+.7*tkb)+(1.-tks)*(.12+.30*tkb*smoothstep(.07,.13,abs(vTkW.x)));${low ? '' : 'float tkt=(1.-tks)*smoothstep(.12,.05,abs(vTkW.x));diffuseColor.rgb*=1.-.35*tkt;tkd=mix(tkd,.62,(1.-tks)*smoothstep(.4950,.4885,tkr));'}`}
      tkd=clamp(tkd*(1.+.4*uGrime),0.,.9)*${rim ? '.72' : '.64'};diffuseColor.rgb=mix(diffuseColor.rgb,mix(mix(${rim ? 'vec3(.215,.18,.14)' : 'vec3(.25,.215,.17)'},vec3(.075,.063,.05),uWet),vec3(.42,.415,.405),uSnow*.7),tkd);`)
      .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor=mix(mix(roughnessFactor,.92,max(tkd,tkg)),roughnessFactor*.6,uWet*.6);').replace('#include <metalnessmap_fragment>', '#include <metalnessmap_fragment>\nmetalnessFactor*=1.-.92*max(tkd,tkg);');
  };
  mat.customProgramCacheKey = () => `tkWorn${rim}${low}`; return mat;
}
/** Прозоре скло, у якому відбиття не слабшає разом із прозорістю: блік лишається бліком. */
function clearGlass(mat, id) {
  mat.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <opaque_fragment>', '#include <opaque_fragment>\nvec3 tkO=reflectedLight.directSpecular+reflectedLight.indirectSpecular;float tkQ=clamp(diffuseColor.a+max(tkO.r,max(tkO.g,tkO.b)),0.,1.);gl_FragColor=vec4((reflectedLight.directDiffuse+reflectedLight.indirectDiffuse)*diffuseColor.a/tkQ+tkO/tkQ,tkQ);'); };
  mat.customProgramCacheKey = () => id; return mat;
}

/** Скло фари: де hurt.y > 0 – сітка тріщин (межі комірок Вороного). */
function crackedLens(mat) {
  clearGlass(mat, 'tkLens'); const base = mat.onBeforeCompile;
  mat.onBeforeCompile = s => {
    base(s); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec2 hurt;varying vec3 vLn;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLn=vec3(position.xy,hurt.y);');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vLn;vec2 lnH(vec2 p){p=vec2(dot(p,vec2(127.1,311.7)),dot(p,vec2(269.5,183.3)));return fract(sin(p)*43758.5453);}
float lnE(vec2 x){vec2 n=floor(x),f=fract(x),mr=vec2(0.);float md=8.;for(int j=-1;j<=1;j++)for(int i=-1;i<=1;i++){vec2 r=vec2(i,j)+lnH(n+vec2(i,j))-f;float d=dot(r,r);if(d<md){md=d;mr=r;}}md=8.;for(int j=-2;j<=2;j++)for(int i=-2;i<=2;i++){vec2 r=vec2(i,j)+lnH(n+vec2(i,j))-f;if(dot(mr-r,mr-r)>1e-4)md=min(md,dot(.5*(mr+r),normalize(r-mr)));}return md;}`)
      .replace('#include <color_fragment>', '#include <color_fragment>\nif(vLn.z>.5){vec2 q=vLn.xy*vec2(9.,11.);float e=lnE(q+.25*sin(q.yx*2.)),w=fwidth(q.x)*.9+.012,k=smoothstep(w*1.6,w*.4,e);diffuseColor=vec4(mix(diffuseColor.rgb,vec3(.78,.84,.86),k),max(diffuseColor.a+.05,k*.85));}');
  }; return mat;
}

/** Лампи: одна сітка на вузол, яскравість кожної групи – uniform. */
export const LAMP = { drl: 0, head: 1, tail: 2, brake: 3, left: 4, right: 5, reverse: 6, marker: 7 };
function lampMaterial(U) {
  const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 0 });
  m.onBeforeCompile = s => {
    s.uniforms.uLamp = U.lamp;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float lampId;attribute vec2 hurt;uniform float uLamp[8];varying float vLamp;varying float vOut;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLamp=uLamp[int(lampId+.5)]*step(hurt.y,.5);vOut=hurt.y;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vLamp;varying float vOut;').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance+=vColor.rgb*vLamp;\ndiffuseColor.rgb*=.55-.43*vOut;');
  };
  m.customProgramCacheKey = () => 'tkLamp'; return m;
}

export function createMaterials(quality) {
  const hi = quality.id === 'high', low = quality.id === 'low', U = { wet: { value: 0 }, snow: { value: 0 }, grime: { value: 0 }, mud: { value: new THREE.Vector2() }, mill: { value: 0 }, lamp: { value: new Float32Array(8) }, glow: { value: 0 } };
  const leather = leatherBump(), grain = plasticBump(), wood = woodMap(); wood.repeat.set(0.9, 0.9); leather.repeat.set(26, 26); grain.repeat.set(34, 34);
  const paint = hi ? new THREE.MeshPhysicalMaterial({ vertexColors: true, metalness: 0.25, roughness: 0.42, clearcoat: 1, clearcoatRoughness: 0.06 }) : new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.2, roughness: 0.28 });
  const mats = {
    paint: dirty(paint, U, 1.86, 0.88, false, low, undefined, undefined, 'paint', hi),
    dark: dirty(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.1, roughness: 0.62 }), U, 1.8, 0.95, false, low, 'vec3(.125,.125,.122)', '0.', 'dark', hi),
    metal: dirty(new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.9, roughness: 0.30 }), U, 1.45, 0.9, !low, low, 'vec3(.62,.63,.64)', '1.', 'metal', hi),
    plast: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 0.1, roughness: 0.4 }),   // чистий темний пластик: блоки фар
    chrome: new THREE.MeshStandardMaterial({ vertexColors: true, metalness: 1, roughness: 0.12, side: THREE.DoubleSide }),   // відбивачі фар, знак, накладки
    lens: low ? null : crackedLens(new THREE.MeshStandardMaterial({ color: 0x0a0c0e, metalness: 0, roughness: 0.04, transparent: true, opacity: 0.05, depthWrite: false })),
    wood: snowy(new THREE.MeshStandardMaterial({ vertexColors: true, map: wood, roughness: 0.85 }), U, 'wood', low, AGE.wood),
    glass: clearGlass(new THREE.MeshPhysicalMaterial({ color: 0x20302f, metalness: 0, roughness: 0.03, transparent: true, opacity: 0.34, depthWrite: false, specularIntensity: 1 }), 'tkGlass'),
    lamp: lampMaterial(U)
  };
  let env = null;
  return {
    ...mats, U, leather, grain, all: mats,
    /** Відбиття: карта світу, а якщо її немає – власна. */
    environment(scene, night) {
      const own = !scene.environment; if (own && !env) env = skyEnv();
      for (const m of Object.values(mats)) { if (!m) continue; const e = own ? env : null; if (m.envMap !== e) { m.envMap = e; m.needsUpdate = true; } if (own) m.envMapIntensity = night ? 0.06 : 0.9; }
      return own ? env : null;
    },
    dispose() { for (const m of Object.values(mats)) m?.dispose(); for (const t of [leather, grain, wood, env]) t?.dispose(); }
  };
}
