import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const INFO = {
  id: 'shevchenko_island',
  name: {
    uk: 'Монастирський острів: пам’ятник Тарасу Шевченку та водоспад «Поріг Ревучий»',
    en: 'Monastyrskyi Island: Taras Shevchenko Monument & Porih Revuchyi Waterfall',
    de: 'Klosterinsel: Taras-Schewtschenko-Denkmal und Wasserfall „Porih Rewutschyj“',
  },
  footprint: [44, 30], // ширина (X) і глибина (Z) у метрах
  height: 37.5, // скельний мис 17,5 м + постамент 10,5 м + постать 9,5 м
};

// Головний фасад дивиться в -Z (до Січеславської набережної).
// При погляді з -Z у +Z праворуч лежить -X (водоспад), ліворуч +X (пам'ятник на скелі).
const MON_X = 10.5;
const MON_Z = 3.5;
const TERRACE_Y = 17.5;
const PEDESTAL_H = 10.5;
const PEDESTAL_TOP = TERRACE_Y + PEDESTAL_H; // 28.0 м
const STATUE_H = 9.5; // верхівка 37.5 м

const WF_X0 = -17.0;
const WF_W = 20.0; // -17..+3
const WF_H = 17.0; // 0..17

// Палітра в sRGB (переводиться в лінійний RGB при записі у вершини)
const COL_ROCK_DRY = 0x767472;
const COL_ROCK_PINK = 0x82756f;
const COL_ROCK_WET = 0x52575d;
const COL_ROCK_DARK = 0x45494e;
const COL_TURF = 0x51603f;
const COL_WATER_SHEET = 0xc9e0ed;
const COL_WATER_DEEP = 0x99bace;
const COL_WATER_FOAM = 0xeff7fb;
const COL_GRANITE_DARK = 0x6f6560;
const COL_GRANITE_BASE = 0x7f726b;
const COL_GRANITE_MAIN = 0x8e7d75;
const COL_GRANITE_LIGHT = 0x998981;
const COL_PLAQUE_DARK = 0x3b3736;
const COL_PLAQUE_TEXT = 0x6f6762;
const COL_IRON_DARK = 0x24282d;
const COL_IRON_MID = 0x2f343a;
const COL_IRON_HEAD = 0x363b42;

function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function hash1(n) {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453123;
  return (s - Math.floor(s)) * 2.0 - 1.0; // [-1, 1]
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function hexToRgbSrgb(hex) {
  return [
    ((hex >> 16) & 255) / 255,
    ((hex >> 8) & 255) / 255,
    (hex & 255) / 255,
  ];
}

// Зведення кожної деталі до єдиного формату без індексів: position, normal, color (linear), glow
function pushPart(parts, geom, hex, opts = {}) {
  const {
    smooth = false,
    seed = 0,
    toneVar = 0.04,
    dirtY0 = null,
    dirtY1 = null,
    dirtDrop = 0.08,
    glow = 0,
    colorFn = null,
  } = opts;

  let g = geom;
  if (smooth) {
    g.computeVertexNormals();
    if (g.index !== null) {
      const ni = g.toNonIndexed();
      g.dispose();
      g = ni;
    }
  } else {
    if (g.index !== null) {
      const ni = g.toNonIndexed();
      g.dispose();
      g = ni;
    }
    g.computeVertexNormals();
  }

  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal') {
      g.deleteAttribute(key);
    }
  }

  const pos = g.attributes.position;
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  const glows = new Float32Array(count);
  const base = hexToRgbSrgb(hex);
  const partShift = 1.0 + hash1(seed + 13.7) * toneVar;

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    let r;
    let gr;
    let b;
    if (colorFn) {
      const c = colorFn(x, y, z, i);
      r = c[0];
      gr = c[1];
      b = c[2];
    } else {
      let mult = partShift;
      if (dirtY0 !== null && dirtY1 !== null && dirtY1 > dirtY0) {
        const t = clamp01((y - dirtY0) / (dirtY1 - dirtY0));
        mult *= 1.0 - dirtDrop * (1.0 - t);
      }
      r = clamp01(base[0] * mult);
      gr = clamp01(base[1] * mult);
      b = clamp01(base[2] * mult);
    }

    colors[i * 3] = srgbToLinear(r);
    colors[i * 3 + 1] = srgbToLinear(gr);
    colors[i * 3 + 2] = srgbToLinear(b);
    glows[i] = glow;
  }

  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setAttribute('glow', new THREE.BufferAttribute(glows, 1));
  parts.push(g);
}

// Замкнена зрізана призма (y від 0 до h), обхід усіх 6 граней проти годинникової стрілки
function makeTaperedBox(bw, bd, tw, td, h, ox = 0, oz = 0) {
  const bx = bw * 0.5;
  const bz = bd * 0.5;
  const tx = tw * 0.5;
  const tz = td * 0.5;

  const v = [
    [-bx, 0, -bz],       // 0: b0 (-X,-Z)
    [bx, 0, -bz],        // 1: b1 (+X,-Z)
    [bx, 0, bz],         // 2: b2 (+X,+Z)
    [-bx, 0, bz],        // 3: b3 (-X,+Z)
    [-tx + ox, h, -tz + oz], // 4: t0
    [tx + ox, h, -tz + oz],  // 5: t1
    [tx + ox, h, tz + oz],   // 6: t2
    [-tx + ox, h, tz + oz],  // 7: t3
  ];

  const faces = [
    [0, 4, 5, 1], // -Z фронт
    [2, 6, 7, 3], // +Z тил
    [1, 5, 6, 2], // +X право
    [3, 7, 4, 0], // -X ліво
    [4, 7, 6, 5], // +Y верх
    [0, 1, 2, 3], // -Y низ
  ];

  const positions = new Float32Array(36 * 3);
  let ptr = 0;
  for (const [a, b, c, d] of faces) {
    const tri = [a, b, c, a, c, d];
    for (const idx of tri) {
      positions[ptr++] = v[idx][0];
      positions[ptr++] = v[idx][1];
      positions[ptr++] = v[idx][2];
    }
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  return g;
}

// Замкнений лофт із кілець (кільця у порядку зростання, обхід точки навколо +Y CCW: x = cx + r*cos(a), z = cz - r*sin(a))
function makeClosedLoft(rings) {
  const numRings = rings.length;
  const segs = rings[0].length;
  const vertCount = numRings * segs + 2;
  const positions = new Float32Array(vertCount * 3);

  let p = 0;
  for (let r = 0; r < numRings; r++) {
    for (let s = 0; s < segs; s++) {
      positions[p++] = rings[r][s][0];
      positions[p++] = rings[r][s][1];
      positions[p++] = rings[r][s][2];
    }
  }

  // Центри нижньої та верхньої кришок
  const botIdx = numRings * segs;
  const topIdx = botIdx + 1;
  let bx = 0;
  let by = 0;
  let bz = 0;
  let tx = 0;
  let ty = 0;
  let tz = 0;
  for (let s = 0; s < segs; s++) {
    bx += rings[0][s][0];
    by += rings[0][s][1];
    bz += rings[0][s][2];
    tx += rings[numRings - 1][s][0];
    ty += rings[numRings - 1][s][1];
    tz += rings[numRings - 1][s][2];
  }
  positions[botIdx * 3] = bx / segs;
  positions[botIdx * 3 + 1] = by / segs;
  positions[botIdx * 3 + 2] = bz / segs;
  positions[topIdx * 3] = tx / segs;
  positions[topIdx * 3 + 1] = ty / segs;
  positions[topIdx * 3 + 2] = tz / segs;

  const indices = [];
  for (let r = 0; r < numRings - 1; r++) {
    const row0 = r * segs;
    const row1 = (r + 1) * segs;
    for (let s = 0; s < segs; s++) {
      const sn = (s + 1) % segs;
      const p00 = row0 + s;
      const p01 = row0 + sn;
      const p10 = row1 + s;
      const p11 = row1 + sn;
      indices.push(p00, p01, p11);
      indices.push(p00, p11, p10);
    }
  }

  // Нижня кришка (-Y назовні)
  for (let s = 0; s < segs; s++) {
    const sn = (s + 1) % segs;
    indices.push(botIdx, sn, s);
  }
  // Верхня кришка (+Y назовні)
  const topRow = (numRings - 1) * segs;
  for (let s = 0; s < segs; s++) {
    const sn = (s + 1) % segs;
    indices.push(topIdx, topRow + s, topRow + sn);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setIndex(indices);
  return g;
}

// Замкнена трубка вздовж ламаної з паралельним перенесенням фрейму (без скручування на згинах)
function makeTubeLoft(nodes, segs) {
  const rings = [];
  const upRef = new THREE.Vector3(0, 1, 0);
  const altRef = new THREE.Vector3(0, 0, -1);
  let prevU = null;

  for (let i = 0; i < nodes.length; i++) {
    const cur = new THREE.Vector3(nodes[i][0], nodes[i][1], nodes[i][2]);
    const prev = i > 0 ? new THREE.Vector3(nodes[i - 1][0], nodes[i - 1][1], nodes[i - 1][2]) : cur;
    const next = i < nodes.length - 1 ? new THREE.Vector3(nodes[i + 1][0], nodes[i + 1][1], nodes[i + 1][2]) : cur;

    const tangent = new THREE.Vector3().subVectors(next, prev);
    if (tangent.lengthSq() < 1e-6) tangent.set(0, 1, 0);
    tangent.normalize();

    let u;
    if (prevU === null) {
      const ref = Math.abs(tangent.dot(upRef)) > 0.90 ? altRef : upRef;
      u = new THREE.Vector3().crossVectors(ref, tangent).normalize();
    } else {
      u = prevU.clone().addScaledVector(tangent, -prevU.dot(tangent));
      if (u.lengthSq() < 1e-6) {
        const ref = Math.abs(tangent.dot(upRef)) > 0.90 ? altRef : upRef;
        u = new THREE.Vector3().crossVectors(ref, tangent);
      }
      u.normalize();
    }
    const v = new THREE.Vector3().crossVectors(tangent, u).normalize();
    prevU = u;

    const rx = nodes[i][3];
    const ry = nodes[i][4] !== undefined ? nodes[i][4] : rx;
    const ring = [];
    for (let s = 0; s < segs; s++) {
      const a = (s / segs) * Math.PI * 2;
      const ca = Math.cos(a) * rx;
      const sa = Math.sin(a) * ry;
      ring.push([
        cur.x + u.x * ca + v.x * sa,
        cur.y + u.y * ca + v.y * sa,
        cur.z + u.z * ca + v.z * sa,
      ]);
    }
    rings.push(ring);
  }

  return makeClosedLoft(rings);
}

// Груба гранчаста гранітна брила (детермінована деформація ікосаедра, без Math.random)
function makeRockBoulder(rx, ry, rz, seed, sub = 0, flatTop = false) {
  const g = new THREE.IcosahedronGeometry(1, sub);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const n1 = Math.sin(x * 3.1 + seed * 1.7) * Math.cos(y * 2.9 - seed * 1.3);
    const n2 = Math.cos(z * 3.7 + seed * 2.3) * Math.sin((x - z) * 2.4 + seed);
    const facet = 1.0 + 0.16 * n1 + 0.11 * n2;

    let px = x * rx * facet;
    let py = y * ry * facet;
    let pz = z * rz * facet;

    // Трохи приплюснута підошва та за бажанням плаский верх уступу
    if (py < -ry * 0.72) py = -ry * 0.72 + (py + ry * 0.72) * 0.25;
    if (flatTop && py > ry * 0.55) py = ry * 0.55 + (py - ry * 0.55) * 0.2;

    pos.setXYZ(i, px, py, pz);
  }
  return g;
}

// Зручний додавач зрізаної призми в координатах (cx, y0, cz)
function addBox(parts, bw, bd, tw, td, h, cx, y0, cz, hex, opts = {}, ox = 0, oz = 0) {
  const g = makeTaperedBox(bw, bd, tw, td, h, ox, oz);
  g.translate(cx, y0, cz);
  pushPart(parts, g, hex, opts);
}

// Схил скелі позаду водоспаду: z(y) від -9.2 біля води (y=0) до -1.2 на гребені (y=17)
function cliffFrontZ(y) {
  return -9.2 + (y / WF_H) * 8.0;
}

// 1. СКЕЛЯСТИЙ БЕРЕГ МОНАСТИРСЬКОГО ОСТРОВА
function buildRockyIsland(parts, hi) {
  // Основне скельне ядро під водоспадом (від y = -2 до 17.2)
  // Низ на y = -2: z від -9.8 до +5.0 -> центр -2.4, глибина 14.8
  // Верх на y = 17.2: z від -1.1 до +6.2 -> центр +2.55, глибина 7.3
  addBox(
    parts,
    24.0, 14.8,
    21.5, 7.3,
    19.2,
    -7.0, -2.0, -2.4,
    COL_ROCK_WET,
    { seed: 1, dirtY0: -2.0, dirtY1: 3.0, dirtDrop: 0.10 },
    0.0, 4.95
  );

  // Високий гранітний мис під пам'ятником Шевченку (x = +2..+20, y = -2..17.0, нижче настилу тераси на 0,5 м)
  addBox(
    parts,
    18.5, 19.5,
    14.5, 13.5,
    19.0,
    MON_X, -2.0, 2.2,
    COL_ROCK_DRY,
    { seed: 2, dirtY0: -2.0, dirtY1: 4.0, dirtDrop: 0.08 },
    0.0, 1.3
  );

  // Центральний скельний хребет між водоспадом і мисом пам'ятника
  addBox(
    parts,
    9.5, 17.0,
    7.5, 11.5,
    19.3,
    2.6, -2.0, 2.0,
    COL_ROCK_PINK,
    { seed: 3, dirtY0: -2.0, dirtY1: 4.0, dirtDrop: 0.08 },
    0.4, 2.0
  );

  // Тиловий масив острова (+Z схил парку)
  addBox(
    parts,
    38.0, 11.5,
    31.0, 7.0,
    19.0,
    0.0, -2.0, 8.2,
    COL_ROCK_DRY,
    { seed: 4, dirtY0: -2.0, dirtY1: 3.5, dirtDrop: 0.08 },
    0.0, -0.5
  );

  // Флангові скельні контрфорси (правий при погляді з -Z край водоспаду та лівий край мису)
  addBox(
    parts,
    6.8, 15.0,
    4.6, 8.2,
    17.8,
    -18.4, -2.0, -0.8,
    COL_ROCK_DRY,
    { seed: 5, dirtY0: -2.0, dirtY1: 3.0, dirtDrop: 0.09 },
    0.5, 2.5
  );
  addBox(
    parts,
    6.4, 15.0,
    4.2, 8.5,
    16.2,
    18.4, -2.0, 2.5,
    COL_ROCK_PINK,
    { seed: 6, dirtY0: -2.0, dirtY1: 3.0, dirtDrop: 0.09 },
    -0.6, 1.5
  );

  // Зелена верхівка острова (приглушений травостій пізнього літа позаду карниза скель)
  addBox(
    parts,
    22.0, 7.6,
    20.2, 6.4,
    0.65,
    -7.0, 17.05, 6.2,
    COL_TURF,
    { seed: 7, toneVar: 0.04 }
  );
  addBox(
    parts,
    15.2, 4.2,
    14.0, 3.6,
    0.60,
    11.5, 17.05, 11.4,
    COL_TURF,
    { seed: 8, toneVar: 0.04 }
  );

  if (hi) {
    // Додаткові терасові скельні полиці на схилах
    addBox(
      parts,
      11.0, 5.4,
      9.2, 3.8,
      9.2,
      MON_X - 1.5, -2.0, -7.8,
      COL_ROCK_PINK,
      { seed: 9, dirtY0: -2.0, dirtY1: 2.5, dirtDrop: 0.10 },
      0.5, 1.4
    );
    addBox(
      parts,
      8.2, 6.4,
      6.4, 4.4,
      13.6,
      MON_X + 2.0, -2.0, -5.8,
      COL_ROCK_DRY,
      { seed: 10, dirtY0: -2.0, dirtY1: 2.5, dirtDrop: 0.09 },
      -0.4, 1.4
    );
  }

  // Головні гранчасті гранітні брили: каркас скелястого берега (спільний силует для hi та lo)
  // [x, y, z, rx, ry, rz, rotY, col, flatTop]
  const heroBoulders = [
    // Обрамлення водоспаду з боку -X (праворуч для глядача)
    [-18.2, 5.2, -5.8, 3.4, 6.8, 3.6, 0.4, COL_ROCK_DRY, false],
    [-17.6, 12.6, -2.2, 3.0, 5.2, 3.2, 1.1, COL_ROCK_PINK, true],
    // Обрамлення водоспаду між потоком і мисом Шевченка
    [3.6, 5.5, -5.5, 3.2, 6.8, 3.5, 2.0, COL_ROCK_WET, false],
    [4.2, 13.0, -1.8, 3.0, 5.0, 3.4, 0.7, COL_ROCK_DRY, true],
    // Берегові брили біля підніжжя мису пам'ятника
    [10.2, 2.2, -9.8, 4.4, 4.6, 3.4, 0.2, COL_ROCK_PINK, false],
    [16.8, 4.2, -5.2, 3.6, 6.0, 3.8, 1.6, COL_ROCK_DRY, false],
  ];

  const heroSub = hi ? 1 : 0;
  for (let i = 0; i < heroBoulders.length; i++) {
    const [bx, by, bz, rx, ry, rz, ryRot, col, flat] = heroBoulders[i];
    const g = makeRockBoulder(rx, ry, rz, 20 + i * 3.1, heroSub, flat);
    g.rotateY(ryRot);
    g.translate(bx, by, bz);
    pushPart(parts, g, col, {
      seed: 20 + i,
      dirtY0: -2.0,
      dirtY1: 2.5,
      dirtDrop: 0.10,
    });
  }

  if (!hi) return;

  // У деталізації hi: додаткові великі скелі на березі, схилі мису та виступи у водоспаді
  const extraHero = [
    [-19.6, 1.2, -8.8, 2.6, 3.4, 2.8, 0.9, COL_ROCK_DARK, false],
    [-13.5, 1.0, -11.4, 2.5, 3.0, 2.2, 1.4, COL_ROCK_WET, false],
    [-2.0, 1.1, -11.6, 2.6, 3.1, 2.3, 2.5, COL_ROCK_WET, false],
    [6.5, 1.4, -10.8, 3.2, 3.6, 2.6, 0.5, COL_ROCK_DARK, false],
    [14.2, 1.5, -9.2, 3.0, 3.6, 2.8, 2.1, COL_ROCK_DRY, false],
    [18.8, 1.4, -1.8, 2.8, 3.8, 3.2, 1.2, COL_ROCK_PINK, false],
    [8.2, 10.2, -4.4, 3.2, 4.2, 2.8, 0.8, COL_ROCK_DRY, true],
    [13.6, 10.8, -3.8, 3.0, 4.4, 2.8, 1.9, COL_ROCK_PINK, true],
  ];

  for (let i = 0; i < extraHero.length; i++) {
    const [bx, by, bz, rx, ry, rz, ryRot, col, flat] = extraHero[i];
    const g = makeRockBoulder(rx, ry, rz, 40 + i * 2.7, 1, flat);
    g.rotateY(ryRot);
    g.translate(bx, by, bz);
    pushPart(parts, g, col, {
      seed: 40 + i,
      dirtY0: -2.0,
      dirtY1: 2.5,
      dirtDrop: 0.10,
    });
  }

  // Вторинні гранітні виступи: камені, що розсікають каскади водоспаду, та прибережні валуни
  const secBoulders = [
    // Виступи скелі всередині водоспаду «Поріг Ревучий» (природні пороги)
    [-12.8, 13.0, -3.5, 1.8, 1.6, 1.5, 0.4, COL_ROCK_DARK, true],
    [-4.2, 12.6, -3.7, 2.1, 1.7, 1.6, 1.3, COL_ROCK_DARK, true],
    [-9.5, 8.8, -5.6, 2.3, 1.8, 1.7, 2.2, COL_ROCK_WET, true],
    [-14.6, 5.2, -7.2, 2.0, 1.8, 1.6, 0.8, COL_ROCK_DARK, false],
    [-2.4, 4.8, -7.4, 2.2, 1.9, 1.7, 1.7, COL_ROCK_WET, false],
    [-7.6, 1.6, -10.6, 2.2, 2.0, 1.8, 0.5, COL_ROCK_DARK, false],
    // Берегова лінія та фланги
    [-16.4, 0.8, -11.8, 1.9, 2.4, 1.8, 2.6, COL_ROCK_DARK, false],
    [-10.4, 0.4, -12.4, 1.7, 2.0, 1.5, 1.1, COL_ROCK_WET, false],
    [-4.6, 0.5, -12.3, 1.8, 2.1, 1.6, 0.3, COL_ROCK_WET, false],
    [1.6, 0.7, -11.9, 2.0, 2.4, 1.8, 2.0, COL_ROCK_DARK, false],
    [11.8, 0.5, -11.6, 2.2, 2.2, 1.8, 1.5, COL_ROCK_PINK, false],
    [16.2, 0.6, -8.4, 2.1, 2.5, 2.0, 0.7, COL_ROCK_DRY, false],
    // Краї верхнього схилу та тил острова
    [-18.8, 15.6, 1.4, 2.4, 2.4, 2.6, 0.9, COL_ROCK_DRY, true],
    [-15.2, 16.4, 2.6, 2.2, 1.8, 2.2, 2.4, COL_ROCK_PINK, true],
    [0.8, 16.2, 1.6, 2.3, 2.0, 2.2, 1.6, COL_ROCK_DRY, true],
    [6.0, 15.4, -1.6, 2.2, 2.4, 2.0, 0.4, COL_ROCK_PINK, true],
    [15.4, 15.2, -1.4, 2.4, 2.6, 2.1, 1.8, COL_ROCK_DRY, true],
    [19.2, 9.6, 0.8, 2.6, 4.0, 2.8, 2.8, COL_ROCK_DRY, false],
    [-19.8, 9.2, 2.8, 2.5, 4.2, 3.0, 0.6, COL_ROCK_PINK, false],
    [-14.5, 7.0, 11.4, 3.4, 6.2, 2.6, 1.2, COL_ROCK_DRY, false],
    [-4.0, 7.6, 12.0, 3.8, 6.8, 2.4, 2.1, COL_ROCK_PINK, false],
    [6.5, 7.8, 12.2, 3.6, 7.0, 2.4, 0.8, COL_ROCK_DRY, false],
    [15.6, 7.2, 11.2, 3.2, 6.4, 2.6, 1.9, COL_ROCK_DRY, false],
    [-19.4, 4.4, 8.8, 2.6, 4.8, 2.8, 2.5, COL_ROCK_DARK, false],
  ];

  for (let i = 0; i < secBoulders.length; i++) {
    const [bx, by, bz, rx, ry, rz, ryRot, col, flat] = secBoulders[i];
    const g = makeRockBoulder(rx, ry, rz, 70 + i * 2.3, 0, flat);
    g.rotateY(ryRot);
    g.translate(bx, by, bz);
    pushPart(parts, g, col, {
      seed: 70 + i,
      dirtY0: -2.0,
      dirtY1: 2.0,
      dirtDrop: 0.08,
    });
  }
}

// 2. ВОДОСПАД «ПОРІГ РЕВУЧИЙ» (2013, арх. Дмитро Волік) — 17 × 20 м, glow = 0
function makeCascadeMesh(x0, width, y0, height, cols, rows, zBackOffset, zLead, seed) {
  const numX = cols + 1;
  const numY = rows + 1;
  const grid = [];

  for (let j = 0; j < numY; j++) {
    const v = j / rows;
    const y = y0 + v * height;
    const row = [];
    // 4 сходинки-пороги, на яких потік виривається вперед до -Z
    const stepWave =
      Math.pow(Math.max(0, Math.sin(v * Math.PI * 4.0 + 0.35)), 2.0) * 0.58;

    for (let i = 0; i < numX; i++) {
      const u = i / cols;
      const x = x0 + u * width;
      // Хвилясті вертикальні струмені та легке звуження країв
      const edgeTaper = Math.sin(u * Math.PI);
      const rib =
        (Math.sin(u * Math.PI * 7.0 + seed) * 0.16 +
          Math.cos(u * Math.PI * 13.0 - v * 4.0 + seed) * 0.08) *
        (0.35 + 0.65 * edgeTaper);
      const z = cliffFrontZ(y) - zLead - stepWave * (0.45 + 0.55 * edgeTaper) - rib;
      row.push([x, y, z, stepWave, rib]);
    }
    grid.push(row);
  }

  const tris = [];
  const pushTri = (a, b, c) => {
    tris.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  };

  // Передня поверхня каскаду (-Z та +Y назовні): [p00, p01, p11] і [p00, p11, p10]
  for (let j = 0; j < rows; j++) {
    for (let i = 0; i < cols; i++) {
      const p00 = grid[j][i];
      const p10 = grid[j][i + 1];
      const p01 = grid[j + 1][i];
      const p11 = grid[j + 1][i + 1];
      pushTri(p00, p01, p11);
      pushTri(p00, p11, p10);
    }
  }

  // Ліва бічна кромка (-X назовні): [f0, b0, b1] і [f0, b1, f1]
  for (let j = 0; j < rows; j++) {
    const f0 = grid[j][0];
    const f1 = grid[j + 1][0];
    const b0 = [f0[0], f0[1], cliffFrontZ(f0[1]) + zBackOffset];
    const b1 = [f1[0], f1[1], cliffFrontZ(f1[1]) + zBackOffset];
    pushTri(f0, b0, b1);
    pushTri(f0, b1, f1);
  }

  // Права бічна кромка (+X назовні): [f0, f1, b1] і [f0, b1, b0]
  for (let j = 0; j < rows; j++) {
    const f0 = grid[j][cols];
    const f1 = grid[j + 1][cols];
    const b0 = [f0[0], f0[1], cliffFrontZ(f0[1]) + zBackOffset];
    const b1 = [f1[0], f1[1], cliffFrontZ(f1[1]) + zBackOffset];
    pushTri(f0, f1, b1);
    pushTri(f0, b1, b0);
  }

  // Верхній гребінь переливу (+Y назовні): [f0, b0, b1] і [f0, b1, f1]
  for (let i = 0; i < cols; i++) {
    const f0 = grid[rows][i];
    const f1 = grid[rows][i + 1];
    const bz = cliffFrontZ(y0 + height) + zBackOffset;
    const b0 = [f0[0], f0[1], bz];
    const b1 = [f1[0], f1[1], bz];
    pushTri(f0, b0, b1);
    pushTri(f0, b1, f1);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(new Float32Array(tris), 3));
  return g;
}

function buildWaterfall(parts, hi) {
  const sheetCol = hexToRgbSrgb(COL_WATER_SHEET);
  const deepCol = hexToRgbSrgb(COL_WATER_DEEP);
  const foamCol = hexToRgbSrgb(COL_WATER_FOAM);

  const waterColorFn = (x, y) => {
    const v = clamp01(y / WF_H);
    const u = clamp01((x - WF_X0) / WF_W);
    const foamStep = Math.pow(Math.max(0, Math.sin(v * Math.PI * 4.0 + 0.35)), 2.0);
    const baseFoam = v < 0.14 ? 1.0 - v / 0.14 : 0.0;
    const crestFoam = v > 0.90 ? (v - 0.90) / 0.10 : 0.0;
    const streak = 0.5 + 0.5 * Math.sin(u * Math.PI * 11.0 + v * 2.5);
    const foamMix = clamp01(foamStep * 0.65 + baseFoam * 0.85 + crestFoam * 0.75 + streak * 0.28);
    const depthMix = clamp01((1.0 - streak) * 0.45 * (1.0 - foamMix));

    const r = sheetCol[0] * (1 - depthMix) + deepCol[0] * depthMix;
    const g = sheetCol[1] * (1 - depthMix) + deepCol[1] * depthMix;
    const b = sheetCol[2] * (1 - depthMix) + deepCol[2] * depthMix;

    return [
      clamp01(r * (1 - foamMix) + foamCol[0] * foamMix),
      clamp01(g * (1 - foamMix) + foamCol[1] * foamMix),
      clamp01(b * (1 - foamMix) + foamCol[2] * foamMix),
    ];
  };

  // Головна біла стіна водоспаду 17 м заввишки × 20 м завширшки (glow = 0!)
  const mainCurtain = makeCascadeMesh(
    WF_X0,
    WF_W,
    0.0,
    WF_H,
    hi ? 14 : 4,
    hi ? 10 : 4,
    0.75,
    0.58,
    0.4
  );
  pushPart(parts, mainCurtain, COL_WATER_SHEET, {
    glow: 0,
    colorFn: waterColorFn,
  });

  // Спінена прибійна подушка біля підніжжя (рівень Дніпра, y = 0..1.1)
  addBox(
    parts,
    20.8, 3.6,
    19.6, 2.6,
    0.95,
    WF_X0 + WF_W * 0.5, -0.15, -10.8,
    COL_WATER_FOAM,
    { seed: 101, toneVar: 0.02, glow: 0 },
    0.0, 0.35
  );
  addBox(
    parts,
    22.0, 2.2,
    21.2, 1.8,
    0.38,
    WF_X0 + WF_W * 0.5, -0.08, -12.7,
    COL_WATER_SHEET,
    { seed: 102, toneVar: 0.02, glow: 0 }
  );

  if (!hi) return;

  // У hi: 6 виразних білих струменів-каскадів, винесених на 0,32 м перед основною завісою
  const jets = [
    [-15.6, 2.4, 5.4, 11.4, 1.1],
    [-11.8, 2.8, 1.2, 15.6, 2.3],
    [-8.2, 3.0, 0.4, 16.4, 3.7],
    [-4.8, 2.6, 4.6, 12.2, 4.9],
    [-1.4, 2.6, 0.8, 16.0, 6.2],
    [-13.8, 2.2, 0.5, 6.2, 7.5],
  ];
  for (let i = 0; i < jets.length; i++) {
    const [jx, jw, jy0, jh, js] = jets[i];
    const jet = makeCascadeMesh(jx, jw, jy0, jh, 2, 6, 0.35, 0.92, js);
    pushPart(parts, jet, COL_WATER_FOAM, {
      glow: 0,
      colorFn: waterColorFn,
    });
  }

  // Гранчасті білі буруни й бризки на уступах та в підніжжі (glow = 0)
  const billows = [
    [-15.0, 12.8, -4.4, 1.7, 0.95, 1.0],
    [-10.2, 12.9, -4.4, 2.1, 1.05, 1.1],
    [-5.8, 12.7, -4.5, 1.9, 0.95, 1.0],
    [-0.6, 12.8, -4.4, 1.7, 0.90, 1.0],
    [-13.2, 8.6, -6.4, 2.0, 1.10, 1.1],
    [-7.4, 8.5, -6.5, 2.2, 1.15, 1.2],
    [-2.0, 8.6, -6.4, 1.8, 1.00, 1.1],
    [-14.2, 4.4, -8.4, 1.9, 1.10, 1.1],
    [-9.2, 4.3, -8.5, 2.1, 1.15, 1.2],
    [-3.6, 4.4, -8.4, 1.9, 1.05, 1.1],
    [-12.0, 0.9, -11.0, 2.6, 1.15, 1.4],
    [-3.2, 0.9, -11.0, 2.5, 1.15, 1.4],
  ];
  for (let i = 0; i < billows.length; i++) {
    const [fx, fy, fz, rx, ry, rz] = billows[i];
    const g = makeRockBoulder(rx, ry, rz, 120 + i * 2.1, 0, false);
    g.translate(fx, fy, fz);
    pushPart(parts, g, COL_WATER_FOAM, {
      seed: 120 + i,
      toneVar: 0.03,
      glow: 0,
    });
  }

  // Додатковий гребінь піни по верхньому краю водоспаду
  addBox(
    parts,
    20.2, 1.4,
    19.8, 1.1,
    0.45,
    WF_X0 + WF_W * 0.5, WF_H - 0.12, -1.5,
    COL_WATER_FOAM,
    { seed: 135, toneVar: 0.02, glow: 0 }
  );
  addBox(
    parts,
    18.0, 1.2,
    17.4, 0.9,
    0.32,
    WF_X0 + WF_W * 0.5, 0.12, -13.6,
    COL_WATER_DEEP,
    { seed: 136, toneVar: 0.02, glow: 0 }
  );
}

// 3. ОГЛЯДОВА ТЕРАСА, ПІДПІРНА СТІНКА Й СХОДИ ПІД ПАМ'ЯТНИКОМ
function buildMonumentTerrace(parts, hi) {
  // Гранітний бастіон майданчика (врізаний у скелю, верх нижчий за карниз на 0,30 м)
  addBox(
    parts,
    12.8, 11.8,
    12.2, 11.2,
    hi ? 2.90 : 3.20,
    MON_X, TERRACE_Y - 3.20, MON_Z,
    COL_GRANITE_BASE,
    { seed: 201, dirtY0: TERRACE_Y - 3.20, dirtY1: TERRACE_Y - 1.20, dirtDrop: 0.08 }
  );

  if (!hi) {
    // Спрощений парапет і бічний пандус сходів (той самий силует)
    addBox(
      parts,
      12.0, 0.55,
      12.0, 0.55,
      0.85,
      MON_X, TERRACE_Y, MON_Z - 5.25,
      COL_GRANITE_MAIN,
      { seed: 202, dirtY0: TERRACE_Y, dirtY1: TERRACE_Y + 0.5, dirtDrop: 0.08 }
    );
    addBox(
      parts,
      0.55, 10.6,
      0.55, 10.6,
      0.85,
      MON_X - 5.75, TERRACE_Y, MON_Z + 0.2,
      COL_GRANITE_MAIN,
      { seed: 203, dirtY0: TERRACE_Y, dirtY1: TERRACE_Y + 0.5, dirtDrop: 0.08 }
    );
    addBox(
      parts,
      3.4, 4.6,
      3.0, 3.6,
      3.0,
      MON_X + 7.2, TERRACE_Y - 3.0, MON_Z + 1.2,
      COL_GRANITE_BASE,
      { seed: 204, dirtY0: TERRACE_Y - 3.0, dirtY1: TERRACE_Y - 1.0, dirtDrop: 0.08 },
      -0.6, 0.0
    );
    return;
  }

  // Профільований карниз тераси (y = 17.20..17.45, без збіжних площин із бастіоном та настилом)
  addBox(
    parts,
    12.5, 11.5,
    12.6, 11.6,
    0.25,
    MON_X, TERRACE_Y - 0.30, MON_Z,
    COL_GRANITE_LIGHT,
    { seed: 205 }
  );
  // Плита вимощення тераси (y = 17.45..17.50)
  addBox(
    parts,
    11.8, 10.8,
    11.8, 10.8,
    0.05,
    MON_X, TERRACE_Y - 0.05, MON_Z,
    COL_GRANITE_LIGHT,
    { seed: 206 }
  );

  // Оглядовий гранітний парапет уздовж фронту (-Z) і краю до водоспаду (-X)
  const frontPostsX = [-5.75, -2.88, 0.0, 2.88, 5.75];
  for (let i = 0; i < frontPostsX.length; i++) {
    const px = MON_X + frontPostsX[i];
    const pz = MON_Z - 5.25;
    addBox(parts, 0.62, 0.62, 0.58, 0.58, 0.96, px, TERRACE_Y, pz, COL_GRANITE_MAIN, {
      seed: 210 + i,
      dirtY0: TERRACE_Y,
      dirtY1: TERRACE_Y + 0.45,
      dirtDrop: 0.08,
    });
    addBox(parts, 0.72, 0.72, 0.66, 0.66, 0.14, px, TERRACE_Y + 0.96, pz, COL_GRANITE_LIGHT, {
      seed: 216 + i,
    });
  }
  for (let i = 0; i < frontPostsX.length - 1; i++) {
    const cx = MON_X + (frontPostsX[i] + frontPostsX[i + 1]) * 0.5;
    const span = frontPostsX[i + 1] - frontPostsX[i] - 0.62;
    const pz = MON_Z - 5.25;
    addBox(parts, span, 0.36, span, 0.36, 0.72, cx, TERRACE_Y, pz, COL_GRANITE_BASE, {
      seed: 222 + i,
      dirtY0: TERRACE_Y,
      dirtY1: TERRACE_Y + 0.4,
      dirtDrop: 0.08,
    });
    addBox(parts, span + 0.02, 0.48, span + 0.02, 0.48, 0.12, cx, TERRACE_Y + 0.72, pz, COL_GRANITE_LIGHT, {
      seed: 228 + i,
    });
  }

  // Бічний парапет з боку водоспаду (-X край тераси)
  const sidePostsZ = [MON_Z - 0.1, MON_Z + 5.1];
  for (let i = 0; i < sidePostsZ.length; i++) {
    const px = MON_X - 5.75;
    const pz = sidePostsZ[i];
    addBox(parts, 0.62, 0.62, 0.58, 0.58, 0.96, px, TERRACE_Y, pz, COL_GRANITE_MAIN, {
      seed: 235 + i,
      dirtY0: TERRACE_Y,
      dirtY1: TERRACE_Y + 0.45,
      dirtDrop: 0.08,
    });
    addBox(parts, 0.72, 0.72, 0.66, 0.66, 0.14, px, TERRACE_Y + 0.96, pz, COL_GRANITE_LIGHT, {
      seed: 238 + i,
    });
  }
  const sideZAll = [MON_Z - 5.25, MON_Z - 0.1, MON_Z + 5.1];
  for (let i = 0; i < 2; i++) {
    const cz = (sideZAll[i] + sideZAll[i + 1]) * 0.5;
    const span = sideZAll[i + 1] - sideZAll[i] - 0.62;
    const px = MON_X - 5.75;
    addBox(parts, 0.36, span, 0.36, span, 0.72, px, TERRACE_Y, cz, COL_GRANITE_BASE, {
      seed: 242 + i,
      dirtY0: TERRACE_Y,
      dirtY1: TERRACE_Y + 0.4,
      dirtDrop: 0.08,
    });
    addBox(parts, 0.48, span + 0.02, 0.48, span + 0.02, 0.12, px, TERRACE_Y + 0.72, cz, COL_GRANITE_LIGHT, {
      seed: 246 + i,
    });
  }

  // Гранітні сходи підйому з боку паркової алеї (+X)
  const steps = 10;
  const totalRise = 3.0;
  const totalRun = 4.2;
  const stepH = totalRise / steps;
  const stepD = totalRun / steps;
  for (let i = 0; i < steps; i++) {
    const yTop = TERRACE_Y - i * stepH;
    const xOuter = MON_X + 6.15 + (i + 1) * stepD;
    const runW = xOuter - (MON_X + 6.0);
    addBox(
      parts,
      runW, 3.64,
      runW, 3.64,
      stepH,
      MON_X + 6.0 + runW * 0.5, yTop - stepH, MON_Z + 1.2,
      i % 2 === 0 ? COL_GRANITE_LIGHT : COL_GRANITE_MAIN,
      { seed: 250 + i, toneVar: 0.03 }
    );
  }
  // Бічні щоки сходів
  for (let s = -1; s <= 1; s += 2) {
    addBox(
      parts,
      4.6, 0.46,
      2.2, 0.46,
      3.4,
      MON_X + 8.3, TERRACE_Y - 3.0, MON_Z + 1.2 + s * 2.04,
      COL_GRANITE_BASE,
      { seed: 265 + s, dirtY0: TERRACE_Y - 3.0, dirtY1: TERRACE_Y - 1.2, dirtDrop: 0.08 },
      -1.2, 0.0
    );
  }
}

// 4. ГРАНІТНИЙ ПОСТАМЕНТ ПАМ'ЯТНИКА (1959, арх. Лев Ветвицький) — 10,5 м (y = 17.5..28.0)
function buildPedestal(parts, hi) {
  const y0 = TERRACE_Y;

  // Ярус 1: 4-східчастий гранітний стилобат (17.50..19.30, висота 1,80 м)
  if (hi) {
    const tiers = [
      [7.6, 7.6, 0.45, COL_GRANITE_BASE],
      [6.8, 6.8, 0.45, COL_GRANITE_MAIN],
      [6.0, 6.0, 0.45, COL_GRANITE_BASE],
      [5.2, 5.2, 0.45, COL_GRANITE_MAIN],
    ];
    let cy = y0;
    for (let i = 0; i < tiers.length; i++) {
      const [w, d, h, col] = tiers[i];
      addBox(parts, w, d, w - 0.04, d - 0.04, h, MON_X, cy, MON_Z, col, {
        seed: 300 + i,
        dirtY0: y0,
        dirtY1: y0 + 1.4,
        dirtDrop: 0.08,
      });
      cy += h;
    }
  } else {
    addBox(parts, 7.6, 7.6, 6.8, 6.8, 0.90, MON_X, y0, MON_Z, COL_GRANITE_BASE, {
      seed: 300,
      dirtY0: y0,
      dirtY1: y0 + 1.4,
      dirtDrop: 0.08,
    });
    addBox(parts, 6.0, 6.0, 5.2, 5.2, 0.90, MON_X, y0 + 0.90, MON_Z, COL_GRANITE_MAIN, {
      seed: 301,
    });
  }

  // Ярус 2: масивний цоколь постаменту (19.30..21.30, висота 2,00 м)
  if (hi) {
    addBox(parts, 4.70, 4.50, 4.62, 4.42, 0.70, MON_X, y0 + 1.80, MON_Z, COL_GRANITE_BASE, {
      seed: 310,
      dirtY0: y0 + 1.80,
      dirtY1: y0 + 2.80,
      dirtDrop: 0.08,
    });
    addBox(parts, 4.52, 4.32, 4.44, 4.24, 0.95, MON_X, y0 + 2.50, MON_Z, COL_GRANITE_MAIN, {
      seed: 311,
    });
    // Профільований поясок над цоколем
    addBox(parts, 4.68, 4.48, 4.20, 4.00, 0.35, MON_X, y0 + 3.45, MON_Z, COL_GRANITE_LIGHT, {
      seed: 312,
    });
    // Наріжні гранітні виступи цоколя
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sz = -1; sz <= 1; sz += 2) {
        addBox(
          parts,
          0.56, 0.56,
          0.52, 0.52,
          1.65,
          MON_X + sx * 2.12, y0 + 1.80, MON_Z + sz * 2.02,
          COL_GRANITE_LIGHT,
          { seed: 315 + sx * 2 + sz }
        );
      }
    }
  } else {
    addBox(parts, 4.65, 4.45, 4.30, 4.10, 2.00, MON_X, y0 + 1.80, MON_Z, COL_GRANITE_BASE, {
      seed: 310,
      dirtY0: y0 + 1.80,
      dirtY1: y0 + 2.80,
      dirtDrop: 0.08,
    });
  }

  // Ярус 3: головний вертикальний пілон (21.30..26.80, висота 5,50 м)
  addBox(
    parts,
    3.85, 3.55,
    3.45, 3.20,
    5.50,
    MON_X, y0 + 3.80, MON_Z,
    COL_GRANITE_MAIN,
    { seed: 320, dirtY0: y0 + 3.80, dirtY1: y0 + 5.20, dirtDrop: 0.08 }
  );

  if (hi) {
    // 4 кутові вертикальні пілястри зі скосом уздовж пілона
    for (let sx = -1; sx <= 1; sx += 2) {
      for (let sz = -1; sz <= 1; sz += 2) {
        addBox(
          parts,
          0.44, 0.44,
          0.38, 0.38,
          5.38,
          MON_X + sx * 1.76, y0 + 3.84, MON_Z + sz * 1.61,
          COL_GRANITE_LIGHT,
          { seed: 322 + sx * 2 + sz },
          -sx * 0.18, -sz * 0.16
        );
      }
    }
    // Горизонтальні шви блочної кладки (винесені на 0,04 м)
    const bandY = [22.65, 24.05, 25.45];
    for (let i = 0; i < bandY.length; i++) {
      const by = bandY[i];
      const t = (by - (y0 + 3.80)) / 5.50;
      const bw = 3.85 * (1 - t) + 3.45 * t + 0.08;
      const bd = 3.55 * (1 - t) + 3.20 * t + 0.08;
      addBox(parts, bw, bd, bw, bd, 0.10, MON_X, by, MON_Z, COL_GRANITE_BASE, {
        seed: 330 + i,
      });
    }
    // Тилова та бічні декоративні гранітні плити-фільонки (зазор ≥ 0,06 м від стінок пілона)
    addBox(parts, 1.80, 0.16, 1.72, 0.16, 2.20, MON_X, y0 + 5.40, MON_Z + 1.71, COL_GRANITE_BASE, {
      seed: 335,
    });
    for (let sx = -1; sx <= 1; sx += 2) {
      addBox(parts, 0.16, 1.50, 0.16, 1.44, 2.20, MON_X + sx * 1.86, y0 + 5.40, MON_Z, COL_GRANITE_BASE, {
        seed: 337 + sx,
      });
    }
  }

  // Написова плита на головному фасаді (-Z) з цитатою із «Заповіту»
  // Поверхня пілона на y = 23.6..25.0 проходить від z = MON_Z - 1.702 до MON_Z - 1.657.
  // Плита починається всередині пілона (MON_Z - 1.54) і виступає вперед до MON_Z - 1.78 (зазор ≥ 0,08 м).
  addBox(
    parts,
    2.04, 0.24,
    2.04, 0.24,
    1.36,
    MON_X, y0 + 6.10, MON_Z - 1.66,
    COL_PLAQUE_DARK,
    { seed: 340, toneVar: 0.02 }
  );

  if (hi) {
    // Гранітна рамка довкола плити (виступає ще на 0,07 м вперед)
    const py0 = y0 + 6.02;
    addBox(parts, 2.28, 0.12, 2.28, 0.12, 0.10, MON_X, py0, MON_Z - 1.79, COL_GRANITE_LIGHT, { seed: 341 });
    addBox(parts, 2.38, 0.18, 2.44, 0.20, 0.14, MON_X, py0 + 1.44, MON_Z - 1.81, COL_GRANITE_LIGHT, { seed: 342 });
    addBox(parts, 0.12, 0.12, 0.12, 0.12, 1.36, MON_X - 1.08, py0 + 0.08, MON_Z - 1.79, COL_GRANITE_LIGHT, { seed: 343 });
    addBox(parts, 0.12, 0.12, 0.12, 0.12, 1.36, MON_X + 1.08, py0 + 0.08, MON_Z - 1.79, COL_GRANITE_LIGHT, { seed: 344 });
    // 4 рельєфні рядки-смужки (врізані в плиту, виступають вперед на 0,04 м — без збіжних площин)
    const lineWidths = [1.56, 1.44, 1.62, 1.24];
    for (let i = 0; i < lineWidths.length; i++) {
      addBox(
        parts,
        lineWidths[i], 0.06,
        lineWidths[i], 0.06,
        0.07,
        MON_X, py0 + 1.12 - i * 0.26, MON_Z - 1.79,
        COL_PLAQUE_TEXT,
        { seed: 345 + i, toneVar: 0.02 }
      );
    }
  }

  // Ярус 4: вінчальний карниз і верхній плінт під статую (26.80..28.00, висота 1,20 м)
  if (hi) {
    addBox(parts, 3.60, 3.34, 3.96, 3.68, 0.34, MON_X, y0 + 9.30, MON_Z, COL_GRANITE_LIGHT, { seed: 350 });
    addBox(parts, 4.02, 3.74, 4.02, 3.74, 0.24, MON_X, y0 + 9.64, MON_Z, COL_GRANITE_MAIN, { seed: 351 });
    addBox(parts, 3.66, 3.40, 3.54, 3.28, 0.28, MON_X, y0 + 9.88, MON_Z, COL_GRANITE_BASE, { seed: 352 });
    addBox(parts, 3.26, 3.04, 3.16, 2.94, 0.34, MON_X, y0 + 10.16, MON_Z, COL_GRANITE_DARK, { seed: 353 });
  } else {
    addBox(parts, 3.68, 3.42, 4.00, 3.72, 0.60, MON_X, y0 + 9.30, MON_Z, COL_GRANITE_LIGHT, { seed: 350 });
    addBox(parts, 3.40, 3.16, 3.20, 2.96, 0.60, MON_X, y0 + 9.90, MON_Z, COL_GRANITE_BASE, { seed: 351 });
  }
}

// 5. ЧАВУННА ПОСТАТЬ ТАРАСА ШЕВЧЕНКА (1959, ск. Іван і Валентин Зноби) — 9,5 м (y = 28.0..37.5)
function buildShevchenkoStatue(parts, hi) {
  const baseY = PEDESTAL_TOP; // 28.00 м
  // Легкий розворот верхньої частини постаті в бік Дніпра і водоспаду (-X)
  const yaw = 0.14;

  // Локальні координати статуї (обличчя в -Z, права рука +X, ліва -X) -> світові
  const toWorld = (lx, ly, lz, rotFactor = 1.0) => {
    const a = yaw * rotFactor;
    const ca = Math.cos(a);
    const sa = Math.sin(a);
    return [
      MON_X + lx * ca + lz * sa,
      baseY + ly,
      MON_Z - lx * sa + lz * ca,
    ];
  };

  // Чавунний скельний плінт під ногами (y = 28.00..28.48)
  if (hi) {
    const plinth = makeRockBoulder(1.38, 0.34, 1.24, 401, 1, true);
    plinth.translate(MON_X, baseY + 0.24, MON_Z);
    pushPart(parts, plinth, COL_IRON_DARK, { seed: 401, toneVar: 0.03 });
  } else {
    addBox(parts, 2.65, 2.40, 2.40, 2.15, 0.45, MON_X, baseY, MON_Z, COL_IRON_DARK, {
      seed: 401,
      toneVar: 0.03,
    });
  }

  // Головний об'єм постаті в довгому важкому пальті-шинелі (y = 28.42..35.50)
  // [ly, rx, rz, cx, cz, foldAmp, cloakFlare, rotFrac]
  const bodyProfileHi = [
    [0.42, 1.08, 0.90, -0.05, 0.04, 0.10, 0.18, 0.2],
    [1.10, 1.04, 0.85, -0.04, 0.03, 0.10, 0.16, 0.25],
    [1.90, 0.98, 0.80, -0.03, 0.02, 0.09, 0.14, 0.35],
    [2.75, 0.95, 0.76, -0.02, 0.01, 0.08, 0.12, 0.45],
    [3.55, 0.94, 0.72, -0.02, 0.00, 0.07, 0.10, 0.55],
    [4.25, 0.90, 0.68, -0.01, -0.01, 0.06, 0.08, 0.65],
    [4.90, 0.92, 0.68, 0.00, -0.02, 0.05, 0.07, 0.75],
    [5.55, 1.02, 0.71, 0.00, -0.03, 0.04, 0.06, 0.85],
    [6.15, 1.18, 0.74, 0.00, -0.03, 0.03, 0.05, 0.92],
    [6.68, 1.34, 0.76, 0.00, -0.02, 0.02, 0.03, 1.00],
    [7.02, 1.24, 0.70, 0.00, -0.01, 0.02, 0.00, 1.00],
    [7.26, 0.96, 0.60, 0.00, 0.00, 0.01, 0.00, 1.00],
    [7.42, 0.64, 0.50, 0.00, 0.00, 0.00, 0.00, 1.00],
    [7.52, 0.44, 0.42, 0.00, 0.00, 0.00, 0.00, 1.00],
  ];

  const bodyProfileLo = [
    [0.42, 1.08, 0.90, -0.05, 0.04, 0.04, 0.12, 0.2],
    [2.10, 0.96, 0.78, -0.03, 0.02, 0.04, 0.10, 0.4],
    [4.20, 0.90, 0.68, -0.01, -0.01, 0.03, 0.06, 0.65],
    [5.90, 1.14, 0.73, 0.00, -0.03, 0.02, 0.04, 0.9],
    [6.72, 1.34, 0.76, 0.00, -0.02, 0.01, 0.02, 1.0],
    [7.48, 0.52, 0.46, 0.00, 0.00, 0.00, 0.00, 1.0],
  ];

  const prof = hi ? bodyProfileHi : bodyProfileLo;
  const bodySegs = hi ? 20 : 8;
  const bodyRings = [];

  for (let r = 0; r < prof.length; r++) {
    const [ly, rx, rz, cx, cz, foldAmp, flare, rf] = prof[r];
    const ring = [];
    for (let s = 0; s < bodySegs; s++) {
      const a = (s / bodySegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // Глибокі вертикальні складки шинелі + розліт поли на лівому боці (-X, a ≈ π)
      const drape =
        Math.sin(a * 5.0 + ly * 0.22) * foldAmp +
        Math.cos(a * 8.0 - 0.5) * foldAmp * 0.45;
      // Легка центральна складка розрізу пальта спереду (-Z, a ≈ π/2 -> sin(a) = 1)
      const frontSlit = Math.exp(-Math.pow(a - Math.PI * 0.5, 2) * 14.0) * 0.10 * (ly < 5.5 ? 1 : 0.3);
      // Асиметричний спад плаща ліворуч-назад (-X, +Z)
      const leftCape = Math.max(0, -ca) * flare;

      const lx = cx + (rx + drape + leftCape) * ca;
      const lz = cz - (rz + drape - frontSlit) * sa;
      ring.push(toWorld(lx, ly, lz, rf));
    }
    bodyRings.push(ring);
  }

  const bodyGeom = makeClosedLoft(bodyRings);
  pushPart(parts, bodyGeom, COL_IRON_MID, {
    smooth: hi,
    seed: 405,
    toneVar: 0.03,
    dirtY0: baseY + 0.4,
    dirtY1: baseY + 2.2,
    dirtDrop: 0.08,
  });

  // Права рука (+X у локальній системі статуї): зігнута до грудей, тримає полу плаща
  const rArmNodes = hi
    ? [
        [...toWorld(0.95, 6.62, 0.02, 1.0), 0.36, 0.34],
        [...toWorld(1.26, 5.82, -0.10, 1.0), 0.34, 0.32],
        [...toWorld(1.30, 4.92, -0.26, 1.0), 0.32, 0.30],
        [...toWorld(0.94, 4.96, -0.58, 1.0), 0.28, 0.26],
        [...toWorld(0.50, 5.22, -0.76, 1.0), 0.24, 0.22],
        [...toWorld(0.28, 5.34, -0.78, 1.0), 0.18, 0.18],
      ]
    : [
        [...toWorld(1.02, 6.55, 0.00, 1.0), 0.36, 0.34],
        [...toWorld(1.28, 4.95, -0.26, 1.0), 0.32, 0.30],
        [...toWorld(0.36, 5.28, -0.76, 1.0), 0.22, 0.22],
      ];
  const rArmGeom = makeTubeLoft(rArmNodes, hi ? 10 : 4);
  pushPart(parts, rArmGeom, COL_IRON_MID, { smooth: hi, seed: 410, toneVar: 0.03 });

  // Ліва рука (-X у локальній системі статуї): важка складка рукава вздовж боку, стиснута кисть біля стегна
  const lArmNodes = hi
    ? [
        [...toWorld(-0.96, 6.62, 0.04, 1.0), 0.38, 0.35],
        [...toWorld(-1.26, 5.75, 0.10, 0.95), 0.36, 0.34],
        [...toWorld(-1.28, 4.78, 0.06, 0.90), 0.34, 0.32],
        [...toWorld(-1.18, 4.02, -0.10, 0.85), 0.29, 0.28],
        [...toWorld(-1.02, 3.42, -0.26, 0.80), 0.25, 0.24],
        [...toWorld(-0.96, 3.22, -0.28, 0.80), 0.20, 0.20],
      ]
    : [
        [...toWorld(-1.02, 6.55, 0.04, 1.0), 0.38, 0.35],
        [...toWorld(-1.26, 4.82, 0.06, 0.90), 0.34, 0.32],
        [...toWorld(-0.98, 3.28, -0.26, 0.80), 0.23, 0.23],
      ];
  const lArmGeom = makeTubeLoft(lArmNodes, hi ? 10 : 4);
  pushPart(parts, lArmGeom, COL_IRON_DARK, { smooth: hi, seed: 412, toneVar: 0.03 });

  if (!hi) {
    // Комір шинелі в lo
    addBox(parts, 1.18, 0.96, 1.02, 0.86, 0.62, MON_X, baseY + 7.20, MON_Z + 0.04, COL_IRON_DARK, {
      seed: 415,
    });
    // Голова в lo (виразна монументальна форма до y = 37.50)
    const headLo = new THREE.IcosahedronGeometry(1, 0);
    headLo.scale(0.60, 0.86, 0.68);
    headLo.rotateY(yaw);
    const hc = toWorld(0.0, 8.64, -0.06, 1.0);
    headLo.translate(hc[0], hc[1], hc[2]);
    pushPart(parts, headLo, COL_IRON_HEAD, { seed: 420, toneVar: 0.02 });

    // Узагальнений рельєф брів і вусів у lo
    const faceBar = makeTaperedBox(0.76, 0.28, 0.68, 0.24, 0.36);
    faceBar.rotateY(yaw);
    const fc = toWorld(0.0, 8.20, -0.68, 1.0);
    faceBar.translate(fc[0], fc[1], fc[2]);
    pushPart(parts, faceBar, COL_IRON_DARK, { seed: 422 });
    return;
  }

  // Чоботи, що виступають з-під переднього краю шинелі (ліва нога трохи вперед)
  const bootL = makeTaperedBox(0.42, 0.68, 0.36, 0.44, 0.44, 0.0, 0.10);
  bootL.rotateY(yaw + 0.12);
  const bLPos = toWorld(-0.32, 0.40, -0.74, 0.3);
  bootL.translate(bLPos[0], bLPos[1], bLPos[2]);
  pushPart(parts, bootL, COL_IRON_DARK, { seed: 414 });

  const bootR = makeTaperedBox(0.42, 0.62, 0.36, 0.42, 0.44, 0.0, 0.08);
  bootR.rotateY(yaw - 0.10);
  const bRPos = toWorld(0.36, 0.40, -0.58, 0.3);
  bootR.translate(bRPos[0], bRPos[1], bRPos[2]);
  pushPart(parts, bootR, COL_IRON_DARK, { seed: 415 });

  // Кисті рук (сформовані впевнені кулаки)
  const rHand = makeRockBoulder(0.22, 0.20, 0.22, 416, 0, false);
  const rhPos = toWorld(0.24, 5.36, -0.80, 1.0);
  rHand.translate(rhPos[0], rhPos[1], rhPos[2]);
  pushPart(parts, rHand, COL_IRON_HEAD, { seed: 416, toneVar: 0.02 });

  const lHand = makeRockBoulder(0.22, 0.23, 0.22, 417, 0, false);
  const lhPos = toWorld(-0.94, 3.16, -0.30, 0.80);
  lHand.translate(lhPos[0], lhPos[1], lhPos[2]);
  pushPart(parts, lHand, COL_IRON_HEAD, { seed: 417, toneVar: 0.02 });

  // Високий піднятий комір пальта (підкова довкола шиї) і широкі лацкани
  const collarRings = [];
  const colProf = [
    [7.08, 0.72, 0.60, 0.04],
    [7.44, 0.68, 0.58, 0.06],
    [7.78, 0.62, 0.56, 0.08],
    [7.96, 0.52, 0.48, 0.08],
  ];
  for (let r = 0; r < colProf.length; r++) {
    const [ly, rx, rz, zOff] = colProf[r];
    const ring = [];
    for (let s = 0; s < 12; s++) {
      const a = (s / 12) * Math.PI * 2;
      // Спереду (-Z, sin(a) > 0) комір розкривається нижче
      const frontDrop = Math.max(0, Math.sin(a)) * 0.28 * (r / 3);
      const lx = rx * Math.cos(a);
      const lz = zOff - rz * Math.sin(a);
      ring.push(toWorld(lx, ly - frontDrop, lz, 1.0));
    }
    collarRings.push(ring);
  }
  pushPart(parts, makeClosedLoft(collarRings), COL_IRON_DARK, { smooth: true, seed: 418 });

  // Два широкі лацкани на грудях
  for (let side = -1; side <= 1; side += 2) {
    const lapel = makeTaperedBox(0.32, 0.16, 0.44, 0.18, 1.38, side * 0.10, 0.0);
    lapel.rotateY(yaw);
    const lp = toWorld(side * 0.34, 5.86, -0.68, 1.0);
    lapel.translate(lp[0], lp[1], lp[2]);
    pushPart(parts, lapel, COL_IRON_DARK, { seed: 419 + side });
  }

  // Шия (y = 35.42..36.02)
  const neckNodes = [
    [...toWorld(0.0, 7.42, -0.02, 1.0), 0.38, 0.36],
    [...toWorld(0.0, 7.72, -0.03, 1.0), 0.35, 0.34],
    [...toWorld(0.0, 8.02, -0.05, 1.0), 0.36, 0.36],
  ];
  pushPart(parts, makeTubeLoft(neckNodes, 10), COL_IRON_MID, { smooth: true, seed: 421 });

  // Скульптурна голова Тараса Шевченка (y = 35.86..37.50 — точний верх 37,50 м!)
  // Високе чоло, виразні вилиці, міцне підборіддя, легкий погляд у бік річки
  const headProf = [
    // [ly, rx, rz, cz, chinFwd]
    [7.86, 0.24, 0.26, -0.06, 0.06], // підборіддя
    [8.02, 0.40, 0.48, -0.07, 0.10], // щелепа
    [8.22, 0.50, 0.58, -0.06, 0.08], // рот і щоки
    [8.44, 0.54, 0.62, -0.05, 0.06], // вилиці
    [8.66, 0.55, 0.63, -0.04, 0.05], // очниці й перенісся
    [8.86, 0.57, 0.66, -0.03, 0.06], // високе чоло
    [9.08, 0.56, 0.65, -0.01, 0.02], // тім'я спереду
    [9.26, 0.50, 0.58, 0.02, 0.00],  // верхній купол голови
    [9.40, 0.36, 0.42, 0.03, 0.00],  // маківка
    [9.50, 0.14, 0.16, 0.03, 0.00],  // вершина 37.50 м
  ];

  const headRings = [];
  const headSegs = 16;
  for (let r = 0; r < headProf.length; r++) {
    const [ly, rx, rz, cz, fwd] = headProf[r];
    const ring = [];
    for (let s = 0; s < headSegs; s++) {
      const a = (s / headSegs) * Math.PI * 2;
      const ca = Math.cos(a);
      const sa = Math.sin(a);
      // Легке заглиблення очниць на рівні ly = 8.66 спереду (-Z, sa > 0)
      const eyeDip =
        r === 4
          ? Math.exp(-Math.pow(Math.abs(ca) - 0.36, 2) * 18.0) * Math.max(0, sa) * 0.07
          : 0.0;
      const lx = rx * ca;
      const lz = cz - (rz + Math.max(0, sa) * fwd - eyeDip) * sa;
      ring.push(toWorld(lx, ly, lz, 1.15));
    }
    headRings.push(ring);
  }
  pushPart(parts, makeClosedLoft(headRings), COL_IRON_HEAD, { smooth: true, seed: 425, toneVar: 0.02 });

  // Хвилясте волосся з боків і на потилиці (високе чоло лишається відкритим!)
  const hair = makeRockBoulder(0.62, 0.58, 0.58, 428, 1, false);
  hair.rotateY(yaw * 1.15);
  const hPos = toWorld(0.0, 8.74, 0.18, 1.15);
  hair.translate(hPos[0], hPos[1], hPos[2]);
  pushPart(parts, hair, COL_IRON_DARK, { seed: 428, toneVar: 0.03 });

  // Надбрівні дуги, перенісся й ніс
  const brow = makeTaperedBox(0.64, 0.18, 0.60, 0.16, 0.14);
  brow.rotateY(yaw * 1.15);
  const brPos = toWorld(0.0, 8.70, -0.71, 1.15);
  brow.translate(brPos[0], brPos[1], brPos[2]);
  pushPart(parts, brow, COL_IRON_HEAD, { seed: 430 });

  const nose = makeTaperedBox(0.18, 0.20, 0.11, 0.10, 0.34, 0.0, 0.04);
  nose.rotateY(yaw * 1.15);
  const nPos = toWorld(0.0, 8.40, -0.75, 1.15);
  nose.translate(nPos[0], nPos[1], nPos[2]);
  pushPart(parts, nose, COL_IRON_HEAD, { seed: 431 });

  // Вуха
  for (let side = -1; side <= 1; side += 2) {
    const ear = makeTaperedBox(0.10, 0.18, 0.08, 0.16, 0.28);
    ear.rotateY(yaw * 1.15);
    const ep = toWorld(side * 0.55, 8.42, -0.02, 1.15);
    ear.translate(ep[0], ep[1], ep[2]);
    pushPart(parts, ear, COL_IRON_MID, { seed: 433 + side });
  }

  // Характерні похилі козацькі вуса Шевченка (лівий і правий дугоподібні вигини)
  for (let side = -1; side <= 1; side += 2) {
    const mNodes = [
      [...toWorld(side * 0.04, 8.34, -0.74, 1.15), 0.09, 0.08],
      [...toWorld(side * 0.20, 8.30, -0.70, 1.15), 0.11, 0.09],
      [...toWorld(side * 0.34, 8.20, -0.60, 1.15), 0.09, 0.08],
      [...toWorld(side * 0.40, 8.06, -0.51, 1.15), 0.05, 0.05],
    ];
    pushPart(parts, makeTubeLoft(mNodes, 6), COL_IRON_DARK, {
      smooth: true,
      seed: 436 + side,
    });
  }
}

export function build(detail = 'hi') {
  const hi = detail !== 'lo';
  const parts = [];

  buildRockyIsland(parts, hi);
  buildWaterfall(parts, hi);
  buildMonumentTerrace(parts, hi);
  buildPedestal(parts, hi);
  buildShevchenkoStatue(parts, hi);

  const merged = mergeGeometries(parts, false);
  for (const p of parts) {
    p.dispose();
  }
  return merged;
}

/*
 * Примітка щодо пропорцій і спрощень:
 * 1. Пам'ятник Тарасу Шевченку на Монастирському острові в Дніпрі (відкрито 5.11.1959,
 *    скульптори Іван і Валентин Зноби, архітектор Лев Ветвицький; реконструйовано 2011–2014):
 *    взято реальну висоту чавунної постаті 9,5 м і гранітного постаменту 10,5 м (разом 20,0 м)
 *    на високій скельній вершині острова (~17,5 м над рівнем Дніпра, загалом 37,5 м).
 *    Постать стоїть у повний зріст у довгій шинелі/плащі з легким розворотом до річки.
 * 2. Штучний водоспад «Поріг Ревучий» (відкрито 14.09.2013, архітектор Дмитро Волік):
 *    взято реальні розміри каскаду 17 м заввишки й 20 м завширшки на гранітному схилі
 *    безпосередньо нижче та праворуч від осі пам'ятника при погляді з Січеславської набережної
 *    (головний фасад у -Z). Вода має світлий пінно-крижаний тон і glow = 0.
 * 3. Спрощення: замість паркових дерев і дрібної кованої огорожі показано лише скелястий
 *    гранітний мис (опущений до y = -2 м), зелену крівлю верхівки острова, оглядову терасу
 *    зі сходами, архітектурні яруси постаменту з написовою плитою, скульптурний силует Кобзаря
 *    та східчасту білу стіну водоспаду. У режимі lo (~628 трикутників) об'єднано дрібні брили,
 *    поділи каскаду та архітектурні тяги зі збереженням точного силуету й пропорцій.
 */
