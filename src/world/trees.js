// Дерева, кущі, високі бур'яни й очерет: поблизу – стовбур, гілки й картки листя; далі – спрощені копії, зняті з тих самих моделей. Перехід – розсипом пікселів.
import * as THREE from 'three';
import { U, onlyOwnMaterial, worldMat } from './shared.js';
import { bareAtlas, leafAtlas } from './leaves.js';
import { SPECIES } from './plants.js';
import { rng } from './noise.js';

// h – висота, blobs – [x, y, z, rx, ry, rz, карток], leaf – клітина атласу, size – картка, bark – колір кори, tint – колір породи: множник до середнього кольору клітини (решту дає leafTone кожному дереву)
const DEFS = [
  { name: 'poplar', h: 20, r: 2.5, blobs: [[0.1, 4.8, 0, 0.95, 3.4, 0.95, 20], [-0.1, 7.6, 0.1, 1.3, 3.8, 1.3, 26], [0.1, 10.9, -0.1, 1.35, 3.9, 1.35, 27], [-0.05, 14.2, 0, 1.05, 3.6, 1.05, 21], [0, 17.2, 0, 0.5, 2.6, 0.5, 13]], leaf: 2, size: 2.1, trunk: 0.32, bark: '#6f6a5c', tint: [0.92, 0.82, 1.14] },
  { name: 'oak', h: 12.6, r: 5.6, blobs: [[0, 8.2, 0, 3.6, 3.4, 3.6, 34], [2.6, 6.8, 1, 2.4, 2, 2.4, 17], [-2.5, 7, -1.1, 2.5, 2.1, 2.4, 17], [0.4, 6.4, -2.7, 2.2, 1.8, 2.1, 14], [-0.6, 6.5, 2.7, 2.2, 1.8, 2.1, 14]], leaf: 0, size: 3.1, trunk: 0.36, bark: '#51463a', tint: [0.93, 0.85, 0.95] },
  { name: 'acacia', h: 14.5, r: 4.9, blobs: [[0.5, 11, 0, 2.7, 2.5, 2.7, 24], [-1.9, 8.8, 1.1, 2.2, 1.8, 2.2, 17], [2.1, 8, -1.2, 2.1, 1.7, 2, 15], [-0.6, 6.6, -1.9, 1.7, 1.3, 1.7, 10]], leaf: 1, size: 3, trunk: 0.27, bark: '#5d5043', tint: [0.98, 0.94, 1.45] },
  { name: 'birch', h: 15.2, r: 3.6, blobs: [[0, 11.4, 0, 1.6, 2.9, 1.6, 30, 2], [0.9, 8.2, 0.6, 1.8, 2.2, 1.8, 18], [-1, 7.4, -0.6, 1.8, 2.1, 1.8, 18]], leaf: 3, size: 2.7, trunk: 0.19, bark: '#d9d6cd', tint: [1.14, 0.96, 1.05] },
  { name: 'shrub', h: 3, r: 2.2, blobs: [[0, 1.4, 0, 1.3, 1.1, 1.3, 11], [0.95, 0.85, 0.4, 0.9, 0.75, 0.9, 7, 2], [-0.9, 0.95, -0.5, 0.9, 0.8, 0.9, 7]], leaf: 0, size: 1.95, trunk: 0.05, bark: '#4d4337', tint: [1.1, 0.92, 1.08] },
  { name: 'willow', h: 11, r: 5.8, blobs: [[0, 7.4, 0, 3.3, 2.5, 3.3, 34, 2], [2.7, 5.4, 0.8, 2, 2.7, 2, 18], [-2.6, 5.2, -0.9, 2, 2.7, 2, 18], [0.2, 5.2, 2.7, 2, 2.6, 1.9, 16], [0, 5.3, -2.7, 2, 2.6, 1.9, 16]], leaf: 3, size: 3.4, trunk: 0.42, bark: '#5a5043', tint: [0.88, 0.8, 1.5] },
  { name: 'pine', h: 21, r: 3.7, blobs: [[0, 18.9, 0, 1.7, 1.5, 1.7, 17, 4], [1.5, 17, 0.7, 1.7, 0.75, 1.6, 12, 4], [-1.6, 16, -0.8, 1.8, 0.7, 1.6, 12, 4], [0.5, 14.6, 1.7, 1.7, 0.6, 1.5, 9, 5], [-0.4, 13.2, -1.7, 1.4, 0.5, 1.3, 7, 5]], leaf: 4, size: 2.35, trunk: 0.19, bark: '#7d5c43', tint: [1.17, 0.95, 1.16] },
  { name: 'maple', h: 12.8, r: 4.9, blobs: [[0, 8.6, 0, 3, 3.5, 3, 38], [1.9, 6.4, 0.9, 2.4, 2.1, 2.3, 18], [-1.8, 6.6, -1, 2.4, 2.2, 2.3, 18], [0.3, 6, -2, 2, 1.7, 2, 12], [-0.4, 6.1, 2, 2, 1.7, 2, 12]], leaf: 0, size: 2.8, trunk: 0.26, bark: '#5c5449', tint: [1.34, 1.08, 1.02] },
  // herb – прямі картки, що стоять на землі: без стовбура, тіні й межі
  { name: 'weeds', herb: 4, h: 1.5, r: 1.05, leaf: 6, tint: [0.62, 0.7, 0.74] },
  { name: 'reed', herb: 4, h: 2.8, r: 1.35, leaf: 7, tint: [0.8, 0.96, 0.85] }
];

const TREES = 8;                                       // далі в таблиці – трави: на них одна спільна сітка
/** Частка кадру атласу: 2 клітини впоперек, 4 вниз */
const ROWS = 4;
/** Узимку лишається така частка карток: крізь голу крону видно стовбур, гілки й небо */
const BARE = { poplar: 0.42, oak: 0.34, acacia: 0.36, birch: 0.4, shrub: 0.6, willow: 0.42, maple: 0.36 };

/** Пучок бур'яну чи очерету: прямі картки навхрест, темніші донизу; aTint.a = 3 */
function herbGeometry(def, seed) {
  const R = rng(seed), pos = [], nor = [], uv = [], col = [], idx = [], n = def.herb, lf = def.leaf;
  for (let i = 0; i < n; i++) {
    const a = (i + 0.3 * R()) / n * Math.PI, c = Math.cos(a), s = Math.sin(a), w = def.r * 0.86, ox = (R() - 0.5) * def.r * 0.5, oz = (R() - 0.5) * def.r * 0.5, base = pos.length / 3, h = def.h * (0.82 + 0.18 * R()), m = i % 2 ? -1 : 1;
    for (const [x, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { pos.push(ox + c * x * w, y * (h + 0.12) - 0.12, oz + s * x * w); const nx = (ox + c * x * w) * 0.5, nz = (oz + s * x * w) * 0.5, l = Math.hypot(nx, 1, nz); nor.push(nx / l, 1 / l, nz / l); uv.push((lf % 2) * 0.5 + 0.25 + x * m * 0.247, 1 - ((lf >> 1) + 1) / ROWS + 0.0015 + y * (1 / ROWS - 0.003)); const v = y ? 1.05 : 0.68; col.push(def.tint[0] * v, def.tint[1] * v, def.tint[2] * v, 3); }
    idx.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  return geometryOf(pos, nor, uv, col, idx, idx, 0);
}
function geometryOf(pos, nor, uv, col, idx, bare, wood) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('aTint', new THREE.Float32BufferAttribute(col, 4)); g.setIndex(idx);
  g.userData = { full: g.index, bare: new THREE.BufferAttribute(new Uint16Array(bare), 1), wood }; g.computeBoundingSphere(); return g;
}
function treeGeometry(def, seed, k) {
  if (def.herb) return herbGeometry(def, seed); const R = rng(seed), pos = [], nor = [], uv = [], col = [], idx = []; const V = (x, y, z, nx, ny, nz, u, v, r, g, b, leaf) => { pos.push(x, y, z); const l = Math.hypot(nx, ny, nz) || 1; nor.push(nx / l, ny / l, nz / l); uv.push(u, v); col.push(r, g, b, leaf); return pos.length / 3 - 1; };
  const bark = new THREE.Color(def.bark);
  const limb = (a, b, r0, r1, seg) => { const d = new THREE.Vector3(b[0] - a[0], b[1] - a[1], b[2] - a[2]), L = d.length(); d.normalize(); const X = new THREE.Vector3(0.3, 0.1, 1).cross(d).normalize(), Y = new THREE.Vector3().crossVectors(d, X); const base = pos.length / 3; for (let e = 0; e < 2; e++) for (let i = 0; i <= seg; i++) { const t = i / seg * 6.283, c = Math.cos(t), s = Math.sin(t), nx = X.x * c + Y.x * s, ny = X.y * c + Y.y * s, nz = X.z * c + Y.z * s, r = e ? r1 : r0, p = e ? b : a; V(p[0] + nx * r, p[1] + ny * r, p[2] + nz * r, nx, ny, nz, i / seg, e * L, bark.r, bark.g, bark.b, 0); } for (let i = 0; i < seg; i++) { const q = base + i, w = q + seg + 1; idx.push(q, q + 1, w, w, q + 1, w + 1); } };
  // стовбур із легким вигином і гілки до кожної «хмарки» крони
  const top = def.blobs[0], bend = def.trunk * 1.3, pts = [[0, -0.4, 0], [bend * 0.5, def.h * 0.16, bend * 0.2], [bend * 0.2, def.h * 0.36, -bend * 0.4], [top[0] * 0.6, def.h * 0.72, top[2]]], rr = [1.35, 0.92, 0.7, 0.22];
  if (def.name === 'pine') { const P = [[0, -0.4, 0], [0.1, 7, 0.05], [-0.05, 13, -0.08], [0, 19.4, 0]], W = [1.3, 0.9, 0.66, 0.16]; for (let i = 0; i < 3; i++) limb(P[i], P[i + 1], def.trunk * W[i], def.trunk * W[i + 1], 7); for (const b of def.blobs.slice(1)) limb([0, b[1] - 0.7, 0], [b[0] * 1.2, b[1], b[2] * 1.2], def.trunk * 0.3, def.trunk * 0.08, 4); for (let i = 0; i < 3; i++) { const a = i * 2.3; limb([0, 9 + i * 1.3, 0], [Math.cos(a) * 0.9, 9.1 + i * 1.3, Math.sin(a) * 0.9], 0.03, 0.012, 3); } }
  else if (def.name === 'shrub') for (let i = 0; i < 4; i++) { const a = i * 1.57; limb([0, -0.2, 0], [Math.cos(a) * 0.9, 1.5, Math.sin(a) * 0.9], 0.05, 0.02, 3); } else { for (let i = 0; i < 3; i++) limb(pts[i], pts[i + 1], def.trunk * rr[i], def.trunk * rr[i + 1], 8); for (const b of def.blobs.slice(1)) limb(pts[2], [b[0] * 0.75, b[1], b[2] * 0.75], def.trunk * 0.42, def.trunk * 0.1, 5); for (let i = 0; i < 4; i++) { const a = R() * 6.28, y = def.h * (0.4 + i * 0.1); limb([top[0] * 0.3, y, 0], [Math.cos(a) * def.r * 0.42, y + def.h * 0.13, Math.sin(a) * def.r * 0.42], def.trunk * 0.24, def.trunk * 0.05, 4); } }
  const cy = def.blobs.reduce((s, b) => s + b[1], 0) / def.blobs.length, y0 = Math.min(...def.blobs.map(b => b[1] - b[4]));
  const q = new THREE.Quaternion(), e = new THREE.Euler(), p = new THREE.Vector3(), bare = idx.slice(), wood = idx.length, keep = BARE[def.name] ?? 1, cards = [], turn = R() * 6.283;
  for (const [bx, by, bz, rx, ry, rz, count, lf = def.leaf] of def.blobs) for (let i = 0; i < count * k; i++) {
    const u = R() * 2 - 1, a = R() * 6.283, w = Math.sqrt(1 - u * u), rad = 0.55 + 0.5 * Math.sqrt(R()), dx = w * Math.cos(a), dy = u, dz = w * Math.sin(a), x = bx + dx * rx * rad, y = by + dy * ry * rad, z = bz + dz * rz * rad, s = def.size * (0.72 + R() * 0.5) * (k > 1 ? 0.86 : 1) / 2;
    lf > 3 ? e.set(-1.35 + (R() - 0.5) * 1.5, R() * 6.283, (R() - 0.5) * 0.7, 'YXZ') : lf === 3 ? e.set((R() - 0.5) * 0.5, R() * 6.283, (R() - 0.5) * 0.4, 'XYZ') : e.set((R() - 0.5) * 2.2, R() * 6.283, R() * 6.283, 'XYZ'); q.setFromEuler(e);
    // нормалі – від центра крони: світло лягає об'ємом, а не картками; низ і середина темніші
    const nx = x - bx * 0.4, ny = (y - by) * 0.7 + (y - cy) * 0.12 + def.r * 0.28, nz = z - bz * 0.4, ao = 0.6 + 0.4 * Math.min(1, (y - y0) / (def.h - y0) * 0.9 + 0.12) * (0.55 + 0.45 * Math.min(1, rad)), v = 0.84 + R() * 0.32, base = pos.length / 3;
    // жовтіють сусідні гілки з одного боку крони: дробова частина aTint.a – черга картки
    const late = def.name === 'pine' ? 2 : 1 + 0.45 * Math.min(0.99, Math.max(0, 0.5 + 0.42 * Math.sin(a + turn + by * 0.9) + (R() - 0.5) * 0.3));
    for (const [cx, cz] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { p.set(cx * s, cz * s, 0).applyQuaternion(q); V(x + p.x, y + p.y, z + p.z, nx + p.x * 0.5, ny + p.y * 0.5, nz + p.z * 0.5, (lf % 2) * 0.5 + 0.25 + cx * 0.247, 1 - ((lf >> 1) + 0.5) / ROWS + cz * 0.1235, def.tint[0] * ao * v, def.tint[1] * ao * v, def.tint[2] * ao * v, late); }
    cards.push(base);
  }
  // картки впереміш: перша половина списку – рівномірно розріджена крона, її вистачає для тіні
  for (let i = cards.length - 1; i > 0; i--) { const j = (R() * (i + 1)) | 0; [cards[i], cards[j]] = [cards[j], cards[i]]; }
  cards.forEach((b, i) => { const card = [b, b + 1, b + 2, b, b + 2, b + 3]; idx.push(...card); if (Math.floor((i + 1) * keep) > Math.floor(i * keep)) bare.push(...card); });
  return geometryOf(pos, nor, uv, col, idx, bare, wood);
}
/** Нормаль крони – від кулі, не від листка: дзеркальний відблиск за нею вибілює листя проти сонця. */
export const MATTE = 'material.specularColor*=.3;material.specularF90=.05;';
export const DITHER = 'float dth(){return fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));}';
// Перехід «дерево → знята копія». Де є покриття пікселя (alphaToCoverage, «Висока»): спершу проступає копія, далі тане дерево – чотири зрізи пікселя
// замість сітки крапок, що стоїть на екрані, поки крони пливуть під нею. Де покриття немає – розсип крапок, як і був.
const melt = when => `
#ifndef ALPHA_TO_COVERAGE
if(${when})a=0.;
#endif
`, thin = k => `
#ifdef ALPHA_TO_COVERAGE
{float f=(vD-uNear.x+uNear.y)/uNear.y,k=clamp(${k},0.,1.);if(k<1.){diffuseColor.a=min(diffuseColor.a,k+(dth()-.5)*.25*step(.001,k));if(diffuseColor.a<=.001)discard;}}
#endif
`;
// Узимку листяні голі: bare = 1. Світло крізь листок їм не потрібне, відтінок – без зелені, іній зверху густіший
const LEAFLIGHT = `{vec3 vd=normalize(vWP-cameraPosition);float bl=pow(max(dot(vd,uSunDir),0.),3.);outgoingLight+=diffuseColor.rgb*uSunCol*(bl*.62+.14)*leafK*(1.-bare)*vec3(1.1,1.05,.5)*cloudShade(vWP);}`;

// Відтінок дерева, упакований в одне число (leafTone у plants.js), і жовті гілки: v – частка, y – черга картки
const TONE = 'vec3 toneOf(float t){return vec3(floor(t/65536.),mod(floor(t/256.),256.),mod(t,256.))/127.5;} vec3 yellow(vec3 c,float a,float v){return a>.5&&a<1.5&&fract(a)<v*v*.15?c*vec3(1.75,1.3,.72):c;}';
const STRAW = 'dot(diffuseColor.rgb,vec3(.33))*vec3(1.75,1.35,.8)';      // бур'яни й очерет узимку – сухі
/** Кущі різної ширини: сталий множник із повороту */
const wide = (sp, turn) => (sp === SPECIES.shrub ? 0.85 + 0.55 * (turn * 3.7 % 1) : 1);

export function createTrees({ renderer, quality, trees, root }) {
  // few – вбудована карта на «Середній»: дерева з листям і гілками до 60 м, далі – зняті копії; стовбури й місця дерев ті самі
  const hi = quality.id === 'high', lo = quality.id === 'low', few = !!quality.light && quality.id === 'medium', NEAR = hi ? 125 : lo ? 44 : few ? 60 : 92, FADE = hi ? 14 : 10, CAP = hi ? 1500 : lo ? 160 : 640, SHADE = hi ? 0.65 : 0.55, atlas = leafAtlas(), defs = lo ? DEFS.slice(0, 7) : DEFS, K = defs.length;
  const geos = defs.map((d, i) => treeGeometry(d, 100 + i, hi ? 1.7 : 1));
  const uNear = { uNear: { value: new THREE.Vector2(NEAR, FADE) } };
  const mat = worldMat({ map: atlas, alphaTest: 0.42, side: THREE.DoubleSide, roughness: 0.95 }, {
    vPars: 'attribute vec4 aTint; attribute vec2 aVar; varying vec4 vT; varying vec3 vLN; varying float vD,vWh,vHt; uniform vec2 uNear; ' + TONE,
    vBegin: `{vec3 ip=(modelMatrix*instanceMatrix*vec4(0.,0.,0.,1.)).xyz;float hgt=max(position.y,0.);float ph=dot(ip.xz,vec2(.13,.17));float gust=.6+.4*sin(uTime*.7+ip.x*.013+ip.z*.009);
      transformed.xz+=uWind*(.0022*hgt*hgt*(.6+sin(uTime*1.15+ph))*gust);if(aTint.a>.5)transformed+=vec3(sin(uTime*2.9+position.x*3.+ph),sin(uTime*2.3+position.z*3.+ph)*.7,cos(uTime*2.6+position.y*2.+ph))*.045*gust;
      vHt=position.y*length(instanceMatrix[1].xyz);vWh=floor(aVar.y+.01);vD=distance(ip.xz,uFocus.xz);vT=aTint;if(aTint.a>.5)vT.rgb=yellow(vT.rgb*toneOf(aVar.x),aTint.a,fract(aVar.y));
      if(aTint.a>2.5){transformed.xz+=vec2(sin(uTime*1.7+ph*3.),cos(uTime*1.3+ph*2.))*.035*position.y*position.y*gust;
      #ifdef USE_MAP
      if(aVar.y>.5)vMapUv.x+=.5;
      #endif
      }vLN=normalMatrix*mat3(instanceMatrix)*normal;}`,
    fPars: `varying vec4 vT; varying vec3 vLN; varying float vD,vWh,vHt; uniform vec2 uNear; float leafK=0.,bare=0.; ${DITHER}`,
    fColor: `{float a=1.;leafK=step(.5,vT.a);if(leafK>.5){bare=uSnow*step(vT.a,1.5);vec2 q=vMapUv*vec2(1024.,2048.);vec2 dx=dFdx(q),dy=dFdy(q);float l=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));a=diffuseColor.a*(1.+l*mix(.22,.8,bare));diffuseColor.rgb*=mix(vT.rgb,vec3(dot(vT.rgb,vec3(.34))),bare);if(vT.a>2.5)diffuseColor.rgb=mix(diffuseColor.rgb,${STRAW},uSnow);}else{vec2 b=vec2(vMapUv.x*3.,vMapUv.y);float n=texture2D(uNoise,b*vec2(.5,.07)).a,m=texture2D(uNoise,b*vec2(.06,.25)).g;diffuseColor.rgb=vT.rgb*(vT.r>.5?mix(.16,1.,smoothstep(.36,.47,m)):.55+.9*n);if(vT.r>.2&&vT.r<.5)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.42,.19,.075)*(.6+.8*n),smoothstep(6.,11.,vHt+m*3.));if(vWh>.5)diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.72,.71,.67)*(.8+.4*n),smoothstep(1.42,1.36,vHt+(m-.5)*.12));}
      ${melt('vD>uNear.x-uNear.y&&(vD-uNear.x+uNear.y)/uNear.y>dth()')}diffuseColor.a=a;}`,
    fSnow: 'if(leafK>.5)sk=bare>.5?.12+.3*sk:vT.a>2.5?sk*.3:sk*(.55+.45*smoothstep(.015,.07,diffuseColor.g));',
    fNormal: thin('2.-2.*f') + 'normal=normalize(vLN);', fSpec: `if(leafK>.5){${MATTE}}`, fOut: LEAFLIGHT
  }, uNear);
  if (few) mat.defines.SHADE_FEW = '';      // render/shade.js: 4 вибірки тіні замість 16
  const near = geos.slice(0, TREES + 1).map((g, k) => {
    const herb = k === TREES, cap = herb ? CAP * 1.5 : CAP, m = new THREE.InstancedMesh(g, mat, cap); g.setAttribute('aVar', new THREE.InstancedBufferAttribute(new Float32Array(cap * 2), 2).setUsage(THREE.DynamicDrawUsage)); m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.count = 0; m.castShadow = quality.shadows && !herb; m.receiveShadow = quality.shadows; m.frustumCulled = false; m.name = 'near:' + defs[k].name; root.add(onlyOwnMaterial(m));
    // тінь – зі стовбура й частини карток: дірок не видно, а трикутників майже вдвічі менше
    m.onBeforeShadow = () => g.setDrawRange(0, g.userData.wood + 6 * Math.ceil((g.index.count - g.userData.wood) / 6 * SHADE)); m.onAfterShadow = () => g.setDrawRange(0, Infinity);
    if (herb) { const own = m.onBeforeRender, back = m.onAfterRender; let n = -1; m.onBeforeRender = (r, sc, cam, ...a) => { if (cam.far < 500) { n = m.count; m.count = 0; } else own(r, sc, cam, ...a); }; m.onAfterRender = (...a) => { if (n >= 0) { m.count = n; n = -1; } else back(...a); }; }   // у дзеркалах заднього виду бур'янів не розгледіти
    return m;
  });

  // ── зняти кожен вид із двох боків у спільну текстуру ──
  const CS = hi ? 384 : 256, bake = new THREE.WebGLRenderTarget(CS * K, CS * 2, { generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, samples: 4, type: THREE.HalfFloatType, anisotropy: 4 });
  const bs = new THREE.Scene(), bm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, uniforms: { map: { value: atlas }, uCut: { value: 0.35 }, uYel: { value: 0 } }, toneMapped: false, vertexShader: 'attribute vec4 aTint;uniform float uYel;varying vec4 vT;varying vec2 vUv;' + TONE + 'void main(){vT=vec4(yellow(aTint.rgb,aTint.a,uYel),aTint.a);vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D map;uniform float uCut;varying vec4 vT;varying vec2 vUv;void main(){vec4 c=vec4(vT.rgb,1.);if(vT.a>.5){vec4 t=texture2D(map,vUv);if(t.a<(vT.a>1.5?.35:uCut))discard;c=vec4(t.rgb*(uCut<.3&&vT.a<1.5?vec3(dot(vT.rgb,vec3(.34))):vT.rgb),1.);}else c.rgb*=.8;gl_FragColor=c;}' });
  const cam = new THREE.OrthographicCamera(-1, 1, 1, 0, -60, 60), model = new THREE.Mesh(geos[0], bm); bs.add(model); model.frustumCulled = false;
  /** Зняти картки далеких дерев: на початку й коли змінився сезон. Узимку тло чорне: тонке гілля не бере зелені з країв */
  function shoot(map, winter) {
    bm.uniforms.map.value = map; bm.uniforms.uCut.value = winter ? 0.2 : 0.35;
    const old = renderer.getRenderTarget(), oc = renderer.getClearColor(new THREE.Color()), oa = renderer.getClearAlpha(), ac = renderer.autoClear, sh = renderer.shadowMap.autoUpdate; renderer.shadowMap.autoUpdate = false; renderer.autoClear = false;
    renderer.setRenderTarget(bake); renderer.setClearColor(winter ? new THREE.Color(0, 0, 0) : new THREE.Color(0.055, 0.085, 0.022), 0); renderer.clear();
    defs.forEach((d, i) => { for (let v = 0; v < 2; v++) { model.geometry = geos[i]; model.rotation.y = v * 1.7; bm.uniforms.uYel.value = winter ? 0 : v * 0.8; cam.left = -d.r * 1.12; cam.right = d.r * 1.12; cam.top = d.h * 1.06; cam.bottom = 0; cam.updateProjectionMatrix(); bake.viewport.set(i * CS, v * CS, CS, CS); renderer.setRenderTarget(bake); renderer.render(bs, cam); } });
    bake.viewport.set(0, 0, CS * K, CS * 2); renderer.setRenderTarget(old); renderer.setClearColor(oc, oa); renderer.autoClear = ac; renderer.shadowMap.autoUpdate = sh;
  }
  shoot(atlas, false); let winter = false, bareMap = null;
  function season(on) { winter = on; const map = on ? bareMap ??= bareAtlas(atlas) : atlas; mat.map = map; for (const g of geos) g.setIndex(on ? g.userData.bare : g.userData.full); shoot(map, on); }
  const sizes = defs.map(d => new THREE.Vector2(d.r * 1.12, d.h * 1.06));
  const fmat = worldMat({ alphaTest: 0.4, roughness: 1, side: THREE.DoubleSide }, {
    vPars: `attribute vec4 aPos,aInf; uniform vec2 uSize[${K}],uNear; varying vec3 vI,vC; varying vec2 vQ; varying float vD; ${TONE}`,
    vNormal: 'objectNormal=vec3(0.,1.,0.);',
    vBegin: `{int k=int(aInf.x+.5);vec2 s=uSize[k]*aPos.w;vec3 c=aPos.xyz,t=cameraPosition-c;vec2 h=normalize(t.xz+1e-4);vec3 r=vec3(h.y,0.,-h.x);vD=distance(c.xz,uFocus.xz);float on=step(uNear.x-uNear.y,vD);
      float sw=position.y*position.y*s.y*.012*sin(uTime*1.1+c.x*.13+c.z*.17);transformed=c+(r*(position.x*s.x*aInf.z+sw)+vec3(0.,position.y*s.y,0.))*on;vQ=position.xy;vI=vec3((aInf.x+.5+position.x*.496)/${K}.,(position.y*.992+.004+aInf.y)*.5,aInf.x);vC=toneOf(aInf.w);}`,
    fPars: `uniform sampler2D uImp; uniform vec2 uNear; varying vec3 vI,vC; varying vec2 vQ; varying float vD; float leafK=1.,bare=0.; ${DITHER}`,
    fColor: `{bare=uSnow*step(vI.z,7.5)*step(.6,abs(vI.z-6.));vec4 t=texture2D(uImp,vI.xy);vec2 q=vI.xy*vec2(${CS * K}.,${CS * 2}.);vec2 dx=dFdx(q),dy=dFdy(q);float l=max(0.,.5*log2(max(dot(dx,dx),dot(dy,dy))));float a=t.a*(1.+l*.16)*mix(1.,1.25,bare);${melt('vD<uNear.x&&(vD-uNear.x+uNear.y)/uNear.y<dth()')}diffuseColor=vec4(t.rgb/max(t.a,.25)*mix(.76,1.08,smoothstep(.12,.8,vQ.y+max(0.,vI.z-7.)))*mix(vC,vec3(dot(vC,vec3(.333))),bare),a);if(vI.z>7.5)diffuseColor.rgb=mix(diffuseColor.rgb,${STRAW},uSnow);}`,
    fSnow: 'sk=vI.z>7.5?sk*.3:mix(sk,.12+.3*sk,bare);', fSpec: MATTE, fNormal: thin('2.*f') + `{vec3 f=normalize(cameraPosition-vWP);vec3 r=normalize(vec3(f.z,0.,-f.x));float y=vQ.y*2.-1.;vec3 n=r*vQ.x*.95+vec3(0.,y*.6+.35,0.)+f*sqrt(max(.05,1.-vQ.x*vQ.x))*.75;normal=normalize((viewMatrix*vec4(n,0.)).xyz);}`,
    fOut: LEAFLIGHT
  }, { uImp: { value: bake.texture }, uSize: { value: sizes }, ...uNear });
  // далекі – великими шматками, щоб відсікати за видимістю: викликів мало, а зайвих карток небагато
  const quad = new THREE.PlaneGeometry(2, 1).translate(0, 0.5, 0), CELL = lo ? 1920 : 960, cells = new Map(), d = lo ? trees.d : trees.all ?? trees.d, n = d.length / 8, far = [];
  for (let i = 0; i < n; i++) { const key = Math.floor(d[i * 8] / CELL) + ',' + Math.floor(d[i * 8 + 2] / CELL); (cells.get(key) ?? cells.set(key, []).get(key)).push(i); }
  for (const list of cells.values()) {
    const g = new THREE.InstancedBufferGeometry(); g.index = quad.index; g.setAttribute('position', quad.attributes.position); g.setAttribute('normal', quad.attributes.normal); g.instanceCount = list.length; const a = new Float32Array(list.length * 4), b = new Float32Array(list.length * 4), box = new THREE.Box3();
    list.forEach((i, q) => { const o = i * 8; a.set([d[o], d[o + 1], d[o + 2], d[o + 3]], q * 4); b.set([d[o + 4], d[o + 4] < TREES ? (d[o + 7] % 1 > 0.4 ? 1 : 0) : i & 1, (d[o + 5] > 3 ? 1 : -1) * wide(d[o + 4], d[o + 5]), d[o + 6]], q * 4); box.expandByPoint(new THREE.Vector3(d[o], d[o + 1], d[o + 2])); }); box.max.y += 22; box.expandByScalar(6);
    g.setAttribute('aPos', new THREE.InstancedBufferAttribute(a, 4)); g.setAttribute('aInf', new THREE.InstancedBufferAttribute(b, 4)); g.boundingSphere = box.getBoundingSphere(new THREE.Sphere()); g.boundingBox = box;
    const m = new THREE.Mesh(g, fmat); m.matrixAutoUpdate = false; m.receiveShadow = false; far.push(m); root.add(skip(m));
  }
  function skip(m) { let s = null; m.onBeforeRender = (r, sc, c, g, mt) => { if (mt !== m.material) { s = g.instanceCount; g.instanceCount = 0; } }; m.onAfterRender = (r, sc, c, g) => { if (s !== null) { g.instanceCount = s; s = null; } }; return m; }

  // ── «Низька»: справжніх тіней немає. Силуети дерев лягають на землю за сонцем у маленьку карту (вид згори); земля, дорога й трава читають її однією вибіркою (TREE_SHADE у shared.js) ──
  const shade = lo ? createShade() : null;
  function createShade() {
    const SIZE = 512, SPAN = 160, rt = new THREE.WebGLRenderTarget(SIZE, SIZE, { depthBuffer: false, generateMipmaps: true, minFilter: THREE.LinearMipmapLinearFilter, magFilter: THREE.LinearFilter, anisotropy: 2 }), scene = new THREE.Scene(), cam = new THREE.Camera(), at = new THREE.Vector3(1e9, 0, 0), dir = new THREE.Vector3(), uAt = U.uTreeAt;
    const sm = new THREE.ShaderMaterial({ side: THREE.DoubleSide, depthTest: false, depthWrite: false, toneMapped: false, transparent: true, blending: THREE.CustomBlending, blendEquation: THREE.MaxEquation, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, uniforms: { uImp: { value: bake.texture }, uSize: { value: sizes }, uAt, uFall: { value: new THREE.Vector2() } },
      vertexShader: `attribute vec4 aPos,aInf;uniform vec2 uSize[${K}],uFall;uniform vec3 uAt;varying vec2 vUv;void main(){vec2 s=uSize[int(aInf.x+.5)]*aPos.w,l=normalize(uFall+1e-5),c=(aPos.xz-uAt.xy)*uAt.z*2.;vec2 p=uFall*s.y*position.y+vec2(-l.y,l.x)*position.x*s.x*aInf.z;vUv=vec2((aInf.x+.5+position.x*.496)/${K}.,(position.y*.992+.004+aInf.y)*.5);gl_Position=max(abs(c.x),abs(c.y))>1.6?vec4(9.,9.,9.,1.):vec4(c+p*uAt.z*2.,0.,1.);}`,
      fragmentShader: 'uniform sampler2D uImp;varying vec2 vUv;void main(){gl_FragColor=vec4(smoothstep(.15,.6,texture2D(uImp,vUv).a)*.8);}' });
    for (const m of far) { const q = new THREE.Mesh(m.geometry, sm); q.frustumCulled = false; q.matrixAutoUpdate = false; scene.add(q); }
    U.uTreeMap.value = rt.texture;
    return { /** light – напрям на сонце чи місяць. Перемальовуємо, коли від'їхали на 6 м, сонце зсунулося на пів градуса або змінився сезон */
      draw(focus, light, force) {
        if (!force && Math.hypot(focus.x - at.x, focus.z - at.z) < 6 && dir.dot(light) > 0.99996) return; dir.copy(light); at.copy(focus); const t = SPAN / SIZE; uAt.value.set(Math.round(focus.x / t) * t, Math.round(focus.z / t) * t, 1 / SPAN);
        const k = Math.min(2.4, 1 / Math.max(0.05, light.y)); sm.uniforms.uFall.value.set(-light.x * k, -light.z * k); far.forEach((m, i) => { scene.children[i].visible = m.visible; });
        const old = renderer.getRenderTarget(), oc = renderer.getClearColor(new THREE.Color()), oa = renderer.getClearAlpha(); renderer.setRenderTarget(rt); renderer.setClearColor(0, 0); renderer.clear(true, false, false); renderer.render(scene, cam); renderer.setRenderTarget(old); renderer.setClearColor(oc, oa);
      }, dispose() { rt.dispose(); sm.dispose(); } };
  }

  // ── ближні: список оновлюється, коли фокус зсунувся на 4 м ──
  const GC = 48, grid = new Map(), gk = (i, j) => (i + 512) * 1024 + j + 512; for (let i = 0; i < n; i++) { const k = gk(Math.floor(d[i * 8] / GC), Math.floor(d[i * 8 + 2] / GC)); const a = grid.get(k); a ? a.push(i) : grid.set(k, [i]); }
  let lx = 1e9, lz = 1e9; const REED = [DEFS[SPECIES.reed].r / DEFS[SPECIES.weeds].r, DEFS[SPECIES.reed].h / DEFS[SPECIES.weeds].h];      // очерет – та сама сітка, що й бур'ян, лише вищий і з іншої клітини
  function update(focus, light) {
    const turn = (U.uSnow.value > 0.5) !== winter; if (turn) season(!winter);
    for (const m of far) { const s = m.geometry.boundingSphere, q = Math.hypot(s.center.x - focus.x, s.center.z - focus.z); m.visible = q - s.radius < quality.viewDist * 1.6; } if (light) shade?.draw(focus, light, turn);
    if (Math.abs(focus.x - lx) + Math.abs(focus.z - lz) < 4) return; lx = focus.x; lz = focus.z; const R = NEAR + 5, cnt = near.map(() => 0);
    for (let i = Math.floor((lx - R) / GC); i <= Math.floor((lx + R) / GC); i++) for (let j = Math.floor((lz - R) / GC); j <= Math.floor((lz + R) / GC); j++) {
      const a = grid.get(gk(i, j)); if (!a) continue;
      for (let q = 0; q < a.length; q++) { const o = a[q] * 8, dx = d[o] - lx, dz = d[o + 2] - lz; if (dx * dx + dz * dz > R * R) continue; const kind = d[o + 4], sp = kind < TREES ? kind : TREES, c = cnt[sp], m = near[sp]; if ((c + 1) * 16 > m.instanceMatrix.array.length) continue; cnt[sp]++; const reed = kind === SPECIES.reed, e = m.instanceMatrix.array, s = d[o + 3] * (reed ? REED[1] : 1), w = d[o + 3] * (reed ? REED[0] : wide(kind, d[o + 5])), cs = Math.cos(d[o + 5]) * w, sn = Math.sin(d[o + 5]) * w, t = c * 16;
        e[t] = cs; e[t + 1] = 0; e[t + 2] = -sn; e[t + 3] = 0; e[t + 4] = 0; e[t + 5] = s; e[t + 6] = 0; e[t + 7] = 0; e[t + 8] = sn; e[t + 9] = 0; e[t + 10] = cs; e[t + 11] = 0; e[t + 12] = d[o]; e[t + 13] = d[o + 1]; e[t + 14] = d[o + 2]; e[t + 15] = 1; const av = m.geometry.attributes.aVar.array; av[c * 2] = d[o + 6]; av[c * 2 + 1] = reed ? 1 : d[o + 7]; }
    }
    near.forEach((m, k) => { m.count = cnt[k]; m.visible = cnt[k] > 0; m.instanceMatrix.clearUpdateRanges(); m.instanceMatrix.addUpdateRange(0, cnt[k] * 16); m.instanceMatrix.needsUpdate = true; const v = m.geometry.attributes.aVar; v.clearUpdateRanges(); v.addUpdateRange(0, cnt[k] * 2); v.needsUpdate = true; });
  }
  return { update, near, far, dispose() { atlas.dispose(); bareMap?.dispose(); bm.dispose(); bake.dispose(); quad.dispose(); shade?.dispose(); } };
}
export { DEFS, BARE, treeGeometry };
