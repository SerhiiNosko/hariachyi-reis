// Перехожі: п'ять простих фігур без карт – лише кольори вершин. Усі люди однієї фігури й рівня – один виклик малювання:
// кроки рахує вершинний шейдер, тож на людину йде одна матриця, а не одинадцять. Хто де стоїть – src/traffic/people.js.
// Осі як у грі: y – угору, −z – уперед. Кульша 0,9 м, коліно 0,47 м, плече 1,4 м – ті самі, що в gait() і reach() руху.
import * as THREE from 'three';

const HIP = 0.9, KNEE = 0.47, SHOULDER = 1.4, ELBOW = 1.11;
// Місця кольору. Останні три – щоб одна фігура була то в сорочці з короткими рукавами, то в куртці, у штанах чи панчохах, у рукавичках чи без
const COAT = 0, LEGS = 1, SKIN = 2, HAIR = 3, EXTRA = 4, SLEEVE = 5, CALF = 6, HAND = 7, SHOE = 8;
const BODY = 0, LEG = 1, ARM = 2, SKIRT = 3;
export const FIGURES = ['man', 'dress', 'woman', 'manWinter', 'womanWinter'], NEAR_MAX = 600, FAR_MAX = 150;

/**
 * Оболонка з кілець, згори вниз. Кільце: [y, пів ширини, уперед, назад, cx, cz, відтінок, w1, w2]; w1, w2 – наскільки йде за верхнім і нижнім суглобом.
 * keep – номери кілець, які лишаються на далекому рівні; cap, lid – закрити низ, верх; turn 0.5 – спереду ребро, а не вершина
 */
function shell(out, far, rings, { seg, segFar, slot, kind = BODY, side = 0, cap = false, lid = false, turn = 0, paint = null, keep = null }) {
  const R = far && keep ? keep.map(i => rings.at(i)) : rings, n = far ? segFar : seg, first = out.pos.length / 3;
  for (const [y, w, f, b, cx = 0, cz = 0, shade = 1, w1 = 0, w2 = 0] of R) for (let i = 0; i < n; i++) {
    const a = (i + turn) / n * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), x = cx + w * Math.sign(s) * Math.abs(s) ** 0.86, z = cz - (c > 0 ? f : b) * Math.sign(c) * Math.abs(c) ** 0.86;
    const [k, q] = paint?.(y, s, c) ?? []; out.pos.push(x, y, z); out.tone.push(k ?? slot, shade * (q ?? 1));
    out.joint.push(kind, kind === SKIRT ? Math.min(1, Math.max(0, 0.5 + x * 4)) : side > 0 ? 1 : 0, w1, w2);
  }
  // Обхід проти годинникової стрілки, якщо дивитися ззовні; кільця йдуть згори вниз
  for (let r = 0; r + 1 < R.length; r++) for (let i = 0; i < n; i++) { const a = first + r * n + i, b = first + r * n + (i + 1) % n, c = a + n, d = b + n; out.idx.push(a, b, c, b, d, c); }
  if (lid) for (let i = 1; i + 1 < n; i++) out.idx.push(first, first + i + 1, first + i);
  if (cap) { const a = first + (R.length - 1) * n; for (let i = 1; i + 1 < n; i++) out.idx.push(a, a + i, a + i + 1); }
}

// Фігури. w – жіноча постава: вужчі плечі, ширші стегна
const HEAD = [[1.75, .012, .012, .012, 0, .012], [1.685, .073, .084, .09, 0, .006], [1.645, .076, .092, .094], [1.612, .073, .094, .086], [1.572, .062, .09, .062], [1.535, .036, .076, .045], [1.515, .048, .046, .052, 0, .006, .75], [1.44, .062, .055, .06, 0, .008, .85]];
const SPEC = {
  man: { top: [[1.485, .058, .052, .06, 0, .008, .9], [1.452, .118, .07, .082, 0, .008], [1.41, .182, .094, .1, 0, .006], [1.33, .19, .116, .108], [1.06, .162, .112, .096], [.93, .173, .118, .108, 0, 0, .95, .12], [.845, .18, .126, .12, 0, 0, .86, .42]], keep: [0, 2, 4, 6], arm: 1, x: .2, leg: 1, hair: 'short' },
  woman: { w: 1, top: [[1.475, .054, .05, .056, 0, .008, .9], [1.44, .105, .066, .076, 0, .006], [1.4, .16, .088, .092, 0, .004], [1.3, .162, .122, .096], [1.08, .134, .092, .086], [.95, .168, .104, .112, 0, 0, .96, .12], [.86, .184, .12, .126, 0, 0, .88, .4]], keep: [0, 2, 4, 6], arm: .86, x: .174, leg: .98, hair: 'bun' },
  dress: { w: 1, top: [[1.475, .054, .05, .056, 0, .008, .9], [1.44, .105, .066, .076, 0, .006], [1.4, .16, .088, .092, 0, .004], [1.3, .162, .122, .096], [1.08, .13, .09, .083, 0, 0, .85], [.93, .176, .108, .12, 0, 0, 1, .12], [.72, .2, .134, .142, 0, 0, .95, .5], [.55, .212, .15, .156, 0, 0, .85, .72], [.56, .15, .09, .09, 0, 0, .25, .72]], keep: [0, 2, 4, 7], arm: .84, x: .174, leg: .92, hair: 'long', bag: 1 },
  manWinter: { top: [[1.5, .078, .078, .078, 0, .004, .85], [1.455, .13, .09, .098, 0, .006], [1.41, .194, .118, .118, 0, .006], [1.33, .202, .146, .132], [1.2, .2, .143, .127, 0, 0, .84], [1.05, .207, .148, .133], [.9, .206, .146, .138, 0, 0, 1, .14], [.8, .192, .136, .134, 0, 0, .82, .45]], keep: [0, 2, 5, 7], arm: 1.32, x: .208, leg: 1.06, hair: 'beanie', scarf: 1 },
  womanWinter: { w: 1, top: [[1.49, .07, .07, .072, 0, .004, .85], [1.45, .112, .082, .088, 0, .006], [1.405, .176, .108, .106, 0, .004], [1.31, .184, .14, .116], [1.09, .158, .118, .107, 0, 0, .82], [.92, .186, .126, .134, 0, 0, 1, .12], [.72, .204, .144, .15, 0, 0, .95, .48], [.53, .214, .156, .16, 0, 0, .85, .7], [.54, .15, .09, .09, 0, 0, .25, .7]], keep: [0, 2, 4, 7], arm: 1.16, x: .19, leg: 1.02, hair: 'winterLong', scarf: 1 },
  // Дорожній робітник: жилет поверх куртки (здалеку – без смуг, інакше він біліє), смуги жилета й каска – одне місце кольору (EXTRA), рукави куртки – SLEEVE. Лише для src/people/workers.js
  worker: { vest: 1, top: [[1.49, .066, .062, .068, 0, .008, .85], [1.452, .126, .08, .09, 0, .008], [1.41, .19, .104, .11, 0, .006], [1.33, .2, .128, .12], [1.228, .19, .127, .115], [1.224, .191, .128, .116], [1.17, .186, .126, .113], [1.166, .186, .126, .113], [1.06, .182, .125, .112], [1.056, .183, .126, .113], [1.002, .186, .128, .115], [.998, .186, .128, .115], [.845, .194, .138, .13, 0, 0, .86, .42]], keep: [0, 2, 6, 12], arm: 1.12, x: .202, leg: 1.04, hair: 'helmet' }
};
const STRIPE = y => (y > 1.168 && y < 1.226) || (y > 1 && y < 1.058);

// Зачіски й шапки: [кільця, які лишити здалеку, місце кольору]
const TOP = {
  short: [[[1.768, .012, .012, .012, 0, .016], [1.745, .06, .066, .07, 0, .012], [1.7, .083, .094, .1, 0, .008], [1.66, .083, .03, .106, 0, .002, .9], [1.59, .068, -.03, .09, 0, 0, .8]], [1, 2, 4], HAIR],
  bun: [[[1.768, .02, .024, .024, 0, .014], [1.715, .079, .09, .097, 0, .008], [1.65, .083, .02, .108, 0, .002, .92], [1.57, .064, -.03, .086, 0, 0, .8]], [0, 1, 3], HAIR],
  long: [[[1.772, .012, .012, .012, 0, .016], [1.745, .066, .07, .078, 0, .012], [1.69, .089, .096, .108, 0, .008], [1.6, .096, .01, .112, 0, .002, .95], [1.4, .084, -.05, .112, 0, .012, .72]], [1, 2, 4], HAIR],
  beanie: [[[1.79, .014, .014, .014, 0, .016, .95], [1.768, .062, .066, .072, 0, .012], [1.715, .088, .098, .106, 0, .008], [1.668, .092, .108, .112, 0, .004, .8]], [1, 2, 3], EXTRA],
  helmet: [[[1.79, .02, .024, .024, 0, .012], [1.768, .07, .078, .082, 0, .01], [1.722, .099, .112, .118, 0, .008], [1.685, .104, .118, .122, 0, .006, .95], [1.678, .114, .158, .134, 0, .004], [1.664, .098, .108, .112, 0, .004, .5]], [1, 4], EXTRA],
  under: [[[1.68, .084, .02, .104], [1.42, .09, -.05, .118, 0, .01, .75]], [0, 1], HAIR]
};
const HAT = { short: ['short'], bun: ['bun'], long: ['long'], beanie: ['beanie'], winterLong: ['beanie', 'under'], helmet: ['helmet'] };

function figure(name, far) {
  const S = SPEC[name], out = { pos: [], tone: [], joint: [], idx: [] }, add = (rings, o) => shell(out, far, rings, o), k = S.w ? .95 : 1, skirt = name === 'dress' || name === 'womanWinter';
  // Обличчя: ніс – одна вершина вперед, очниці й рот – лише темніші місця
  add(HEAD.map(([y, w, ...r]) => [y, w * k, ...r]), { seg: 8, segFar: 4, keep: [1, 3, 5, 7], slot: SKIN, paint: far ? null : (y, s, c) => (c > .6 && c < .8 && y > 1.63 && y < 1.66 ? [SKIN, .62] : c > .9 && y > 1.56 && y < 1.58 ? [SKIN, .8] : c < .1 && y > 1.6 ? [HAIR] : null) });
  if (!far) { const i = out.pos.length / 3; for (const [x, y, z] of [[0, 1.648, -.09], [.016, 1.604, -.09], [-.016, 1.604, -.09], [0, 1.61, -.117]]) { out.pos.push(x, y, z); out.tone.push(SKIN, 1); out.joint.push(0, 0, 0, 0); } out.idx.push(i, i + 1, i + 3, i, i + 3, i + 2, i + 1, i + 2, i + 3); }
  for (const t of HAT[S.hair]) add(TOP[t][0], { seg: 8, segFar: 4, keep: TOP[t][1], slot: TOP[t][2], lid: far && t !== 'under' });
  if (S.hair === 'bun' && !far) add([[1.74, .012, .012, .012, 0, .118], [1.7, .042, .04, .036, 0, .118], [1.655, .012, .012, .012, 0, .112, .7]], { seg: 4, slot: HAIR });
  if (S.scarf && !far) add([[1.545, .066, .074, .07, 0, 0, .8], [1.515, .088, .096, .09], [1.462, .09, .1, .092, 0, 0, .75]], { seg: 6, slot: EXTRA });
  add(S.top, { seg: 10, segFar: 5, keep: S.keep, slot: COAT, kind: SKIRT, paint: S.vest ? y => (STRIPE(y) && !far ? [EXTRA] : y > 1.47 ? [SLEEVE] : null) : null });
  for (const m of [-1, 1]) {
    const a = S.arm, X = S.x * m, t = 1 + (a - 1) * .8, L = S.leg, q = skirt ? .88 : L, x = m * (S.w ? .086 : .09), limb = { seg: 5, segFar: 3, side: m }, leg = { ...limb, seg: name === 'man' || name === 'woman' ? 6 : 5, kind: LEG }, arm = { ...limb, kind: ARM };
    add([[1.425, .03, .03, .03, X * .74, .004, 1, .3], [1.385, .05 * t, .056 * a, .056 * a, X * .985, .004, 1, .85], [1.3, .052 * a, .058 * a, .058 * a, X * 1.08, .004, .95, 1], [1.16, .043 * a, .049 * a, .048 * a, X * 1.15, .006, .95, 1, .15]], { ...arm, slot: S.vest ? SLEEVE : COAT, keep: [0, 3] });
    add([[1.165, .043 * a, .049 * a, .048 * a, X * 1.15, .006, .95, 1, .12], [1.08, .04 * a, .046 * a, .044 * a, X * 1.18, .004, .97, 1, .85], [.88, .029 * a, .034 * a, .034 * a, X * 1.22, 0, .9, 1, 1]], { ...arm, slot: SLEEVE, keep: [0, 2] });
    add([[.89, .02, .028, .026, X * 1.22, 0, .8, 1, 1], [.8, .021 * (S.scarf ? 1.3 : 1), .043, .036, X * 1.215, -.004, 1, 1, 1], [.71, .012, .026, .014, X * 1.19, -.012, .9, 1, 1]], { ...arm, slot: HAND, keep: [0, 2], cap: !far });
    if (!skirt) add([[.94, .07, .085 * L, .09 * L, x, 0, .8, .6], [.8, .082 * L, .088 * L, .092 * L, x, .002, .85, 1], [.5, .056 * L, .064 * L, .058 * L, x, -.002, 1, 1, .4]], { ...leg, slot: LEGS, keep: [0, 2] });
    add([[skirt ? .62 : .505, .056 * q, .064 * q, .058 * q, x, -.002, skirt ? .7 : 1, 1, skirt ? .1 : .4], [.36, .05 * q, .05 * q, .066 * q, x, .008, 1, 1, 1], [.09, skirt ? .034 : .052, skirt ? .038 : .058, skirt ? .04 : .062, x, .012, .85, 1, 1]], { ...leg, slot: CALF, keep: [0, 2] });
    add([[.11, .038, .044, .045, x, .012, 1, 1, 1], [.062, .043, .12, .062, x, .008, 1, 1, 1], [0, .047, .182, .07, x, .006, .75, 1, 1]], { ...leg, slot: SHOE, turn: .5, keep: [0, 2], cap: !far });
  }
  if (S.bag && !far) add([[1.02, .012, .05, .05, .236, .03], [1, .034, .1, .1, .24, .03], [.8, .04, .115, .115, .24, .03, .8]], { seg: 5, slot: EXTRA, cap: true });
  const g = new THREE.BufferGeometry(); g.setIndex(out.idx); g.setAttribute('position', new THREE.Float32BufferAttribute(out.pos, 3));
  g.setAttribute('aTone', new THREE.Float32BufferAttribute(out.tone, 2)); g.setAttribute('aJoint', new THREE.Float32BufferAttribute(out.joint, 4)); g.computeVertexNormals(); return g;
}
/** Геометрії всіх фігур: { man: [зблизька, здалеку], … } – для перевірок */
export const passerGeometry = name => [figure(name, false), figure(name, true)];

// ── Шейдер ──
const pose = yaw => `
${yaw ? 'attribute vec2 iIn;' : ''}
attribute vec2 aTone; attribute vec4 aJoint, iLeg, iArm, iTone, iTone2;
void prTurn(inout vec3 p, inout vec3 n, float y0, float a) { float c = cos(a), s = sin(a); p.y -= y0; p.yz = mat2(c, s, -s, c) * p.yz; p.y += y0; n.yz = mat2(c, s, -s, c) * n.yz; }
void prPose(inout vec3 p, inout vec3 n) {
  float r = aJoint.y, w1 = aJoint.z, w2 = aJoint.w, a = mix(iLeg.x, iLeg.z, r), tw = (iLeg.z - iLeg.x) * .11;
  if (aJoint.x > 2.5) { a = mix(a, p.z < 0. ? max(iLeg.x, iLeg.z) : min(iLeg.x, iLeg.z), .85); prTurn(p, n, ${HIP.toFixed(2)}, a * w1); }
  else if (aJoint.x > 1.5) { prTurn(p, n, ${ELBOW.toFixed(2)}, mix(iArm.y, iArm.w, r) * w2); prTurn(p, n, ${SHOULDER.toFixed(2)}, mix(iArm.x, iArm.z, r) * w1);${yaw ? ' float q = mix(iIn.x, iIn.y, r) * w1, u = cos(q), v = sin(q), o = mix(-.2, .2, r); p.x -= o; p.xz = mat2(u, v, -v, u) * p.xz; p.x += o; n.xz = mat2(u, v, -v, u) * n.xz;' : ''} }
  else if (aJoint.x > .5) { prTurn(p, n, ${KNEE.toFixed(2)}, -mix(iLeg.y, iLeg.w, r) * w2); prTurn(p, n, ${HIP.toFixed(2)}, a * w1); }
  if (aJoint.x < .5) tw *= .25; else if (aJoint.x < 1.5) tw = 0.; else tw *= smoothstep(.95, 1.4, aJoint.x < 2.5 ? 1.4 : position.y);
  float c = cos(tw), s = sin(tw); p.xz = mat2(c, -s, s, c) * p.xz; n.xz = mat2(c, -s, s, c) * n.xz;
}
vec3 prHue(float v) { vec3 c = vec3(floor(v / 65536.), mod(floor(v / 256.), 256.), mod(v, 256.)) / 255.; return c * c; }
vec3 prTone() { float k = aTone.x + .5; vec4 t = k < 4. ? iTone : iTone2; k = mod(k, 4.); return aTone.x > 7.5 ? vec3(.026, .022, .02) : prHue(k < 1. ? t.x : k < 2. ? t.y : k < 3. ? t.z : t.w); }
`;
/** yaw – чи можна зводити руки до середини (iIn): двома руками тримають лише знаряддя */
function materials(yaw) {
  const POSE = pose(yaw), m = new THREE.MeshStandardMaterial({ roughness: 0.86 }), d = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  m.onBeforeCompile = s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nvarying vec3 vTone;${POSE}`).replace('#include <beginnormal_vertex>', 'vec3 objectNormal = normal, prP = position; prPose(prP, objectNormal); vTone = prTone() * aTone.y;').replace('#include <begin_vertex>', 'vec3 transformed = prP;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vTone;').replace('#include <color_fragment>', 'diffuseColor.rgb *= vTone;');
  };
  d.onBeforeCompile = s => { s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>${POSE}`).replace('#include <begin_vertex>', 'vec3 transformed = position, prN = vec3(0., 1., 0.); prPose(transformed, prN);'); };
  m.customProgramCacheKey = () => 'passer' + yaw; d.customProgramCacheKey = () => 'passerDepth' + yaw; return [m, d];
}

// ── Вигляд за одним числом look (0…1) ──
export const pack = hex => { const c = new THREE.Color(hex), q = v => Math.round(Math.sqrt(v) * 255); return q(c.r) * 65536 + q(c.g) * 256 + q(c.b); }, all = list => list.map(pack);
const COATS = all([0x7a2f35, 0x2d4a63, 0x4f5b3a, 0xb9b1a0, 0x2a2e34, 0x8a6d4b, 0x5d7f95, 0xc4c5c0, 0x9a4a2c, 0x3b3550]), SHIRTS = all([0xd9d8d2, 0x7f9db5, 0x9c3b3b, 0x4a6a58, 0x2f3a4c, 0xc9b48a, 0x6f7f8a]), DRESSES = all([0x8c2f3c, 0x33506e, 0xb98a4e, 0x50694f, 0x6d4a6b, 0xb7b2a6, 0x2c2f38]), WARM = all([0x23303f, 0x6e2a2c, 0x3d4a35, 0x2a2b2f, 0x8a6f4d, 0x37566e, 0x9a5a2a, 0x7a7f84, 0x4b3550]);
const TROUSERS = all([0x2b3038, 0x33425a, 0x4d4a44, 0x1f2126, 0x6b665a]), SKINS = all([0xd3a486, 0xc99a7c, 0xdcb397, 0xb98768]), HAIRS = all([0x2a1d15, 0x4a3323, 0x191514, 0x8c6b45, 0x9b9a97, 0x6b3b20]), EXTRAS = all([0x6d2430, 0x2d4660, 0x8f8a7e, 0x3c4a3a, 0x24262b, 0xa8742f]), TIGHTS = all([0x2a2624, 0x1d1c1f]), GLOVES = all([0x1f2024, 0x3a2c24, 0x45484d]);
/** Яка фігура й кольори: { kind, tone: [вісім кольорів] } */
export function dress(look, snow) {
  const h = k => { const v = Math.sin((look + .013) * 127.1 * k) * 43758.5453; return v - Math.floor(v); }, pick = (a, k) => a[Math.floor(h(k) * a.length) % a.length], kind = snow ? (h(1) < .5 ? 3 : 4) : Math.min(2, Math.floor(h(1) * 3));
  const skin = pick(SKINS, 2), light = !snow && h(3) < .45, coat = pick(snow ? WARM : kind === 1 ? DRESSES : light ? SHIRTS : COATS, 4), legs = pick(TROUSERS, 5), boots = kind === 4;
  return { kind, tone: [coat, legs, skin, pick(HAIRS, 6), pick(EXTRAS, 7), light ? skin : coat, kind === 1 ? (light ? skin : pick(TIGHTS, 8)) : boots ? pick(TIGHTS, 8) : legs, snow ? pick(GLOVES, 9) : skin] };
}

/**
 * max – скільки людей щонайбільше. Кожен кадр: begin(x, z, snow) → add(…) на людину → end().
 * figures, wear – інший набір фігур і вбрання (workers.js); тоді add бере й arms: [плече, лікоть лівої, плече, лікоть правої, поворот лівої, правої до середини]
 * add(matrix, id, look, L1, L2, k, arms): matrix – місце, поворот і зріст; L1, L2 – [стегно, коліно] лівої й правої ноги з gait(); k – розмах ходи 0…1
 */
export function createPassers({ root, quality, max, figures = FIGURES, wear = dress }) {
  const reach = quality.id === 'low' ? 16 : quality.id === 'medium' ? 26 : 45, yaw = figures !== FIGURES, [mat, depth] = materials(yaw), sets = [], looks = new Map(); let ex = 0, ez = 0, snow = false;
  for (const name of figures) for (const g of passerGeometry(name)) {
    const m = new THREE.InstancedMesh(g, mat, max), at = ['iLeg', 'iArm', 'iTone', 'iTone2'].map(k => { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 4), 4).setUsage(THREE.DynamicDrawUsage); g.setAttribute(k, a); return a; });
    if (yaw) { const a = new THREE.InstancedBufferAttribute(new Float32Array(max * 2), 2).setUsage(THREE.DynamicDrawUsage); g.setAttribute('iIn', a); at.push(a); }
    m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); m.frustumCulled = false; m.castShadow = m.receiveShadow = quality.shadows; m.customDepthMaterial = depth; m.count = 0; m.visible = false; m.name = 'passers'; root.add(m); sets.push({ m, at });
  }
  return {
    meshes: sets.map(s => s.m),
    begin(x, z, isSnow = false) { ex = x; ez = z; if (snow !== isSnow) { snow = isSnow; looks.clear(); } for (const s of sets) s.m.count = 0; },
    add(matrix, id, look, L1, L2, k, arms = null) {
      let v = looks.get(id); if (!v || v.look !== look) { const { kind, tone } = wear(look, snow); looks.set(id, v = { look, kind, a: tone.slice(0, 4), b: tone.slice(4) }); }
      const e = matrix.elements, { m, at } = sets[v.kind * 2 + ((e[12] - ex) ** 2 + (e[14] - ez) ** 2 > reach * reach ? 1 : 0)], i = m.count; if (i >= max) return; m.count = i + 1; m.setMatrixAt(i, matrix);
      const phone = k < .05 && look > .6, a = .02 - L1[0] * .75, b = phone ? .3 : .02 - L2[0] * .75;                         // рука йде назустріч нозі, лікоть згинається на винесенні вперед
      at[0].setXYZW(i, L1[0], L1[1], L2[0], L2[1]); at[1].setXYZW(i, a, .16 + .5 * k * Math.max(0, a + .1), b, phone ? 1.75 : .16 + .5 * k * Math.max(0, b + .1));
      if (arms) { at[1].setXYZW(i, arms[0], arms[1], arms[2], arms[3]); at[4]?.setXY(i, arms[4] ?? 0, arms[5] ?? 0); } else at[4]?.setXY(i, 0, 0);
      at[2].array.set(v.a, i * 4); at[3].array.set(v.b, i * 4);
    },
    end() { for (const { m, at } of sets) { m.visible = m.count > 0; if (m.visible) { m.instanceMatrix.needsUpdate = true; for (const a of at) a.needsUpdate = true; } } },
    dispose() { for (const { m } of sets) { m.removeFromParent(); m.geometry.dispose(); m.dispose(); } mat.dispose(); depth.dispose(); }
  };
}
