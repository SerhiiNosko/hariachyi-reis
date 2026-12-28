import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const INFO = {
  id: 'poltava_monastery',
  name: {
    uk: 'Хрестовоздвиженський монастир (Полтава)',
    en: 'Holy Cross Exaltation Monastery (Poltava)',
    de: 'Kreuzerhöhungskloster (Poltawa)',
  },
  footprint: [56, 64],
  height: 47,
};

// Палітра (sRGB hex → лінійний RGB у буфері): білі стіни (±4 % по частинах),
// темніший цоколь, зелені дахи, золоті бані, темні вікна (світяться через glow = 1).
const PAL = {
  wallMain: 0xf3f0e7,
  wallTransept: 0xebe7dc,
  wallNarthex: 0xeeeae0,
  wallDrum: 0xf6f3ec,
  wallTower1: 0xede9de,
  wallTower2: 0xf1eee5,
  wallTower3: 0xf5f2ea,
  wallTower4: 0xf7f4ed,
  wallFence: 0xeae5d9,
  wallGate: 0xf2eee4,
  trimWhite: 0xf8f6f0,
  plinth: 0xd7d1c3,
  plinthDark: 0xd0caba,
  steps: 0xc8c2b4,
  roofMain: 0x2f6b4b,
  roofAlt: 0x295f42,
  roofTower: 0x347251,
  roofCoping: 0x2b5d42,
  goldDome: 0xe0b13a,
  goldAlt: 0xd8a631,
  goldCross: 0xebc048,
  glass: 0x242c36,
  door: 0x3a291d,
};

function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function hexToSRGB(hex) {
  return [
    ((hex >> 16) & 255) / 255,
    ((hex >> 8) & 255) / 255,
    (hex & 255) / 255,
  ];
}

function pushGeo(parts, geo, hex, glowVal = 0, groundDirt = false) {
  let g = geo;
  if (g.index) {
    g = geo.toNonIndexed();
    geo.dispose();
  }
  for (const key of Object.keys(g.attributes)) {
    if (key !== 'position' && key !== 'normal') {
      g.deleteAttribute(key);
    }
  }
  if (!g.getAttribute('normal')) {
    g.computeVertexNormals();
  }

  const pos = g.getAttribute('position');
  const count = pos.count;
  const colors = new Float32Array(count * 3);
  const glow = new Float32Array(count);
  const [sr, sg, sb] = hexToSRGB(hex);

  if (!groundDirt) {
    const lr = srgbToLinear(sr);
    const lg = srgbToLinear(sg);
    const lb = srgbToLinear(sb);
    for (let i = 0; i < count; i++) {
      const i3 = i * 3;
      colors[i3] = lr;
      colors[i3 + 1] = lg;
      colors[i3 + 2] = lb;
      glow[i] = glowVal;
    }
  } else {
    for (let i = 0; i < count; i++) {
      const y = pos.getY(i);
      const t = y <= 0 ? 0 : y >= 3.2 ? 1 : y / 3.2;
      // Низ стін темніший на 8 % (бруд і волога біля землі).
      const shade = 0.92 + 0.08 * t;
      const i3 = i * 3;
      colors[i3] = srgbToLinear(sr * shade);
      colors[i3 + 1] = srgbToLinear(sg * shade);
      colors[i3 + 2] = srgbToLinear(sb * shade);
      glow[i] = glowVal;
    }
  }

  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setAttribute('glow', new THREE.BufferAttribute(glow, 1));
  parts.push(g);
}

// Бокс із нижньою гранню на рівні y0 та центром (x, z).
function addBox(parts, x, y0, z, w, h, d, hex, glow = 0, dirt = false, ry = 0, rz = 0) {
  const g = new THREE.BoxGeometry(w, h, d);
  if (rz) g.rotateZ(rz);
  if (ry) g.rotateY(ry);
  g.translate(x, y0 + h * 0.5, z);
  pushGeo(parts, g, hex, glow, dirt);
}

// Циліндр / зрізаний конус із нижньою основою на y0.
function addCyl(parts, x, y0, z, rt, rb, h, segs, openEnded, hex, glow = 0, dirt = false, ry = 0) {
  const g = new THREE.CylinderGeometry(rt, rb, h, segs, 1, openEnded);
  if (ry) g.rotateY(ry);
  g.translate(x, y0 + h * 0.5, z);
  pushGeo(parts, g, hex, glow, dirt);
}

// Тіло обертання (профіль знизу вгору з r > 0 для коректних нормалей назовні).
function addLathe(parts, x, y0, z, profile, segs, hex, glow = 0, dirt = false) {
  const pts = profile.map(([r, dy]) => new THREE.Vector2(Math.max(0.02, r), dy));
  const g = new THREE.LatheGeometry(pts, segs);
  g.translate(x, y0, z);
  pushGeo(parts, g, hex, glow, dirt);
}

// Плоский прямокутник (2 трикутники, обхід проти годинникової, нормаль (nx, 0, nz)).
function addQuad(parts, cx, cy, cz, w, h, nx, nz, hex, glow = 0) {
  const len = Math.hypot(nx, nz) || 1;
  const ux = nx / len;
  const uz = nz / len;
  // Вектор праворуч R = (uz, 0, -ux), тоді R × Up = (ux, 0, uz) = N.
  const rx = uz;
  const rz = -ux;
  const hw = w * 0.5;
  const hh = h * 0.5;

  const blx = cx - hw * rx;
  const bly = cy - hh;
  const blz = cz - hw * rz;

  const brx = cx + hw * rx;
  const bry = cy - hh;
  const brz = cz + hw * rz;

  const trx = cx + hw * rx;
  const try_ = cy + hh;
  const trz = cz + hw * rz;

  const tlx = cx - hw * rx;
  const tly = cy + hh;
  const tlz = cz - hw * rz;

  const positions = new Float32Array([
    blx, bly, blz,
    brx, bry, brz,
    trx, try_, trz,
    blx, bly, blz,
    trx, try_, trz,
    tlx, tly, tlz,
  ]);
  const normals = new Float32Array([
    ux, 0, uz,
    ux, 0, uz,
    ux, 0, uz,
    ux, 0, uz,
    ux, 0, uz,
    ux, 0, uz,
  ]);
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('normal', new THREE.BufferAttribute(normals, 3));
  pushGeo(parts, g, hex, glow, false);
}

function addExtrudePolygon(parts, pts, depth, x, y0, z, ry, hex, dirt = false) {
  const shape = new THREE.Shape();
  shape.moveTo(pts[0][0], pts[0][1]);
  for (let i = 1; i < pts.length; i++) {
    shape.lineTo(pts[i][0], pts[i][1]);
  }
  shape.closePath();
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, steps: 1 });
  g.translate(0, 0, -depth * 0.5);
  if (ry) g.rotateY(ry);
  g.translate(x, y0, z);
  pushGeo(parts, g, hex, 0, dirt);
}

// Стіна з наскрізним арковим проїздом/проходом (12 вершин → 44 трикутники).
function addArchWall(parts, x, y0, z, w, h, depth, archW, archH, ry, hex, dirt = false) {
  const hw = w * 0.5;
  const r = archW * 0.5;
  const springY = archH - r;
  const pts = [
    [-hw, 0],
    [-hw, h],
    [hw, h],
    [hw, 0],
    [r, 0],
  ];
  const archSteps = 6;
  for (let i = 0; i <= archSteps; i++) {
    const a = (Math.PI * i) / archSteps;
    pts.push([Math.cos(a) * r, springY + Math.sin(a) * r]);
  }
  pts.push([-r, 0]);
  addExtrudePolygon(parts, pts, depth, x, y0, z, ry, hex, dirt);
}

// Восьмигранна призма зі зрізаними кутами (28 трикутників).
function addChamferedPrism(parts, x, y0, z, w, d, h, ch, hex, dirt = false) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const shape = new THREE.Shape();
  shape.moveTo(-hw + ch, -hd);
  shape.lineTo(hw - ch, -hd);
  shape.lineTo(hw, -hd + ch);
  shape.lineTo(hw, hd - ch);
  shape.lineTo(hw - ch, hd);
  shape.lineTo(-hw + ch, hd);
  shape.lineTo(-hw, hd - ch);
  shape.lineTo(-hw, -hd + ch);
  shape.closePath();

  const g = new THREE.ExtrudeGeometry(shape, { depth: h, bevelEnabled: false, steps: 1 });
  g.rotateX(-Math.PI * 0.5);
  g.translate(x, y0, z);
  pushGeo(parts, g, hex, 0, dirt);
}

// Фігурний криволінійний фронтон українського бароко + зелений металевий обвід.
function addBaroqueGable(parts, x, y0, z, w, h, depth, ry, wallHex) {
  const hw = w * 0.5;
  const pts = [
    [-hw, 0],
    [-hw, h * 0.16],
    [-hw * 0.78, h * 0.24],
    [-hw * 0.64, h * 0.54],
    [-hw * 0.40, h * 0.72],
    [-hw * 0.22, h * 0.94],
    [0, h],
    [hw * 0.22, h * 0.94],
    [hw * 0.40, h * 0.72],
    [hw * 0.64, h * 0.54],
    [hw * 0.78, h * 0.24],
    [hw, h * 0.16],
    [hw, 0],
  ];
  addExtrudePolygon(parts, pts, depth, x, y0, z, ry, wallHex, false);

  // Зелені металеві зливи на уступах та вінку фронтону (виступають на 0,06 м).
  const capD = depth + 0.14;
  addBox(parts, x, y0 + h - 0.04, z, w * 0.46, 0.16, capD, PAL.roofAlt, 0, false, ry);
  const cos = Math.cos(ry);
  const sin = Math.sin(ry);
  const sideOff = hw * 0.80;
  addBox(parts, x + cos * sideOff, y0 + h * 0.18, z - sin * sideOff, w * 0.24, 0.14, capD, PAL.roofAlt, 0, false, ry);
  addBox(parts, x - cos * sideOff, y0 + h * 0.18, z + sin * sideOff, w * 0.24, 0.14, capD, PAL.roofAlt, 0, false, ry);
}

// Вікно: у lo — плоский темний прямокутник на 0,04 м перед стіною;
// у hi — заглиблена ніша у профільованій бароковій рамі з лиштвою та імпостом.
function addWindow(parts, wx, cy, wz, w, h, nx, nz, isHi, withMullion = false) {
  const len = Math.hypot(nx, nz) || 1;
  const ux = nx / len;
  const uz = nz / len;

  // Скло винесено на 0,04 м від площини стіни (≥ 0,03 м, без мерехтіння).
  addQuad(parts, wx + ux * 0.04, cy, wz + uz * 0.04, w, h, ux, uz, PAL.glass, 1);
  if (!isHi) return;

  const ry = Math.atan2(ux, uz);
  const rx = uz;
  const rz = -ux;
  const ft = 0.14;
  const jambD = 0.22; // від -0,02 до +0,20 м
  const sillD = 0.28; // від -0,02 до +0,26 м (виступає за одвірки на 0,06 м)

  // Підвіконня та барокова верхня лиштва (сандрик).
  addBox(
    parts,
    wx + ux * 0.12,
    cy - h * 0.5 - ft,
    wz + uz * 0.12,
    w + ft * 2.6,
    ft,
    sillD,
    PAL.trimWhite,
    0,
    false,
    ry,
  );
  addBox(
    parts,
    wx + ux * 0.12,
    cy + h * 0.5,
    wz + uz * 0.12,
    w + ft * 2.8,
    ft * 1.35,
    sillD,
    PAL.trimWhite,
    0,
    false,
    ry,
  );

  // Лівий та правий одвірки (чітко між підвіконням і сандриком).
  const sideSpan = w * 0.5 + ft * 0.5;
  addBox(
    parts,
    wx + ux * 0.09 - rx * sideSpan,
    cy - h * 0.5,
    wz + uz * 0.09 - rz * sideSpan,
    ft,
    h,
    jambD,
    PAL.trimWhite,
    0,
    false,
    ry,
  );
  addBox(
    parts,
    wx + ux * 0.09 + rx * sideSpan,
    cy - h * 0.5,
    wz + uz * 0.09 + rz * sideSpan,
    ft,
    h,
    jambD,
    PAL.trimWhite,
    0,
    false,
    ry,
  );

  if (withMullion) {
    // Вертикальна рама-імпост: задня грань на +0,075 м (зазор до скла 0,035 м ≥ 0,03 м).
    addBox(
      parts,
      wx + ux * 0.10,
      cy - h * 0.5 + 0.03,
      wz + uz * 0.10,
      0.07,
      h - 0.06,
      0.05,
      PAL.trimWhite,
      0,
      false,
      ry,
    );
  }
}

// Тонкий позолочений православний хрест (орієнтований на головну вісь -Z).
function addCross(parts, x, y0, z, h, withTitulus = false) {
  const t = Math.max(0.06, h * 0.038);
  addBox(parts, x, y0, z, t, h, t, PAL.goldCross);
  addBox(parts, x, y0 + h * 0.62, z, h * 0.56, t, t * 0.92, PAL.goldCross);
  addBox(parts, x, y0 + h * 0.25, z, h * 0.28, t * 0.85, t * 0.85, PAL.goldCross, 0, false, 0, 0.34);
  if (withTitulus) {
    addBox(parts, x, y0 + h * 0.84, z, h * 0.26, t * 0.85, t * 0.85, PAL.goldCross);
  }
}

// Баня українського бароко: високий циліндричний барабан + грушоподібна баня + маківка + хрест.
function addBaroqueDome(
  parts,
  x,
  yDrum,
  z,
  rDrum,
  hDrum,
  hDome,
  hLantern,
  hCross,
  isHi,
  domeHex,
  isCenter = false,
  withDrumPilasters = true,
) {
  const yDome = yDrum + hDrum;

  if (!isHi) {
    addCyl(parts, x, yDrum, z, rDrum, rDrum, hDrum, 6, true, PAL.wallDrum);
    const profLo = isCenter
      ? [
          [rDrum * 1.04, 0],
          [rDrum * 1.12, hDome * 0.30],
          [rDrum * 0.58, hDome * 0.72],
          [0.08, hDome + hLantern * 0.65],
        ]
      : [
          [rDrum * 1.04, 0],
          [rDrum * 1.10, hDome * 0.36],
          [0.06, hDome + hLantern * 0.55],
        ];
    addLathe(parts, x, yDome, z, profLo, 6, domeHex);
    return;
  }

  const drumSegs = isCenter ? 14 : 10;
  // Барабан та винесений карниз під банею.
  addCyl(parts, x, yDrum, z, rDrum, rDrum, hDrum, drumSegs, true, PAL.wallDrum);
  addCyl(parts, x, yDome - 0.38, z, rDrum * 1.10, rDrum * 1.03, 0.40, drumSegs, true, PAL.trimWhite);

  // Вікна та пілястри по колу барабана.
  const winCount = isCenter ? 8 : 4;
  const winW = isCenter ? 0.68 : 0.46;
  const winH = hDrum * 0.46;
  const winY = yDrum + hDrum * 0.52;
  for (let i = 0; i < winCount; i++) {
    const a = (Math.PI * 2 * i) / winCount;
    const nx = Math.sin(a);
    const nz = Math.cos(a);
    addQuad(
      parts,
      x + nx * (rDrum + 0.05),
      winY,
      z + nz * (rDrum + 0.05),
      winW,
      winH,
      nx,
      nz,
      PAL.glass,
      1,
    );
    if (withDrumPilasters) {
      const pa = a + Math.PI / winCount;
      const px = Math.sin(pa);
      const pz = Math.cos(pa);
      addBox(
        parts,
        x + px * (rDrum + 0.05),
        yDrum + 0.4,
        z + pz * (rDrum + 0.05),
        0.22,
        hDrum - 0.8,
        0.16,
        PAL.trimWhite,
        0,
        false,
        Math.atan2(px, pz),
      );
    }
  }

  // Грушоподібна золота баня (LatheGeometry).
  const domeProf = isCenter
    ? [
        [rDrum * 1.04, 0],
        [rDrum * 1.13, hDome * 0.16],
        [rDrum * 1.10, hDome * 0.34],
        [rDrum * 0.94, hDome * 0.52],
        [rDrum * 0.66, hDome * 0.68],
        [rDrum * 0.42, hDome * 0.80],
        [rDrum * 0.28, hDome * 0.90],
        [rDrum * 0.24, hDome * 0.96],
        [rDrum * 0.22, hDome],
      ]
    : [
        [rDrum * 1.04, 0],
        [rDrum * 1.12, hDome * 0.20],
        [rDrum * 1.02, hDome * 0.44],
        [rDrum * 0.68, hDome * 0.66],
        [rDrum * 0.38, hDome * 0.82],
        [rDrum * 0.24, hDome * 0.94],
        [rDrum * 0.21, hDome],
      ];
  addLathe(parts, x, yDome, z, domeProf, drumSegs, domeHex);

  // Сліпий ліхтар із маківкою.
  const rLan = rDrum * 0.23;
  const lanProf = [
    [rLan, 0],
    [rLan * 0.96, hLantern * 0.48],
    [rLan * 1.38, hLantern * 0.72],
    [rLan * 0.84, hLantern * 0.90],
    [0.04, hLantern],
  ];
  addLathe(parts, x, yDome + hDome - 0.04, z, lanProf, isCenter ? 8 : 6, PAL.goldCross);

  // Хрест.
  addCross(parts, x, yDome + hDome + hLantern - 0.08, z, hCross, isCenter);
}

// ============================================================================
// 1. Хрестовоздвиженський собор (1689–1709): 30 м довжина, 28 м до зеніту бані, 7 бань
// ============================================================================
function buildCathedral(parts, cx, cz, isHi) {
  // Основні об'єми: тринавний корпус (14,8 × 17,6 м), трансепт (19,6 × 7,6 м),
  // двоярусний західний притвор (-Z), 2 фланкуючі західні вежі, гранчаста східна апсида (+Z).
  const mainW = 14.8;
  const mainD = 17.6;
  const mainH = 11.5; // y = 0.90 .. 12.40

  const transW = 19.6;
  const transD = 7.6;
  const transH = 11.42; // y = 0.90 .. 12.32 (крок 0,08 м уникає суміщених площин)

  const narthexW = 14.2;
  const narthexD = 5.0;
  const narthexZ = cz - 10.6; // від cz - 13.1 до cz - 8.1

  const towerW = 3.8;
  const towerD = 3.8;
  const towerX = 5.6; // зовнішня грань ±7,5 м (виступає за притвор і корпус)
  const towerZ = cz - 11.4; // зовнішня грань cz - 13,3 м

  const apseR = 4.5;
  const apseZ = cz + 8.6; // виступає до cz + 13,1 м

  // --- Цоколі (опущені до y = -2,0 м, щоб на схилі не було щілини) ---
  addBox(parts, cx, -2.0, cz, mainW + 0.44, 2.90, mainD + 0.44, PAL.plinth);
  if (isHi) {
    addBox(parts, cx, -2.04, cz, transW + 0.44, 2.90, transD + 0.44, PAL.plinthDark);
    addBox(parts, cx, -2.08, narthexZ, narthexW + 0.40, 2.90, narthexD + 0.40, PAL.plinthDark);
    addBox(parts, cx - towerX, -2.12, towerZ, towerW + 0.44, 2.98, towerD + 0.44, PAL.plinth);
    addBox(parts, cx + towerX, -2.12, towerZ, towerW + 0.44, 2.98, towerD + 0.44, PAL.plinth);
    addCyl(parts, cx, -2.12, apseZ, apseR + 0.24, apseR + 0.28, 2.94, 8, false, PAL.plinthDark, 0, false, Math.PI / 8);
  }

  // --- Стіни головних об'ємів ---
  addBox(parts, cx, 0.90, cz, mainW, mainH, mainD, PAL.wallMain, 0, true);
  addBox(parts, cx, 0.86, cz, transW, transH, transD, PAL.wallTransept, 0, true);
  addBox(parts, cx, 0.82, narthexZ, narthexW, 10.38, narthexD, PAL.wallNarthex, 0, true);

  if (isHi) {
    // Західні кутові вежі, що фланкують притвор.
    addBox(parts, cx - towerX, 0.86, towerZ, towerW, 11.94, towerD, PAL.wallNarthex, 0, true);
    addBox(parts, cx + towerX, 0.86, towerZ, towerW, 11.94, towerD, PAL.wallNarthex, 0, true);
    // Гранчаста східна апсида.
    addCyl(parts, cx, 0.82, apseZ, apseR, apseR, 10.18, 8, false, PAL.wallTransept, 0, true, Math.PI / 8);
  } else {
    // У lo — 6-гранна апсида (з цоколем до -2 м).
    addCyl(parts, cx, -2.04, apseZ, apseR, apseR, 13.04, 6, false, PAL.wallTransept, 0, true, Math.PI / 6);
  }

  // --- Зелені барокові дахи ---
  // Чотирисхилі дахи корпусу й трансепта (зрізані 4-гранні піраміди, повернуті на 45°).
  const diagScale = Math.SQRT2 * 0.5;
  addCyl(parts, cx, 12.40, cz, 4.6, Math.max(mainW, mainD) * diagScale * 0.94, 2.55, 4, false, PAL.roofMain, 0, false, Math.PI * 0.25);
  addCyl(parts, cx, 12.32, cz, 3.6, transW * diagScale * 0.72, 2.25, 4, false, PAL.roofAlt, 0, false, Math.PI * 0.25);
  addBox(parts, cx, 11.20, narthexZ, narthexW + 0.32, 0.90, narthexD + 0.32, PAL.roofAlt);
  addCyl(parts, cx, 11.00, apseZ, 0.12, apseR + 0.24, 2.30, isHi ? 8 : 6, true, PAL.roofAlt, 0, false, isHi ? Math.PI / 8 : Math.PI / 6);

  if (isHi) {
    // Дахові спіднички на двох західних вежах.
    addCyl(parts, cx - towerX, 12.80, towerZ, 1.55, towerW * diagScale + 0.16, 1.45, 4, false, PAL.roofMain, 0, false, Math.PI * 0.25);
    addCyl(parts, cx + towerX, 12.80, towerZ, 1.55, towerW * diagScale + 0.16, 1.45, 4, false, PAL.roofMain, 0, false, Math.PI * 0.25);

    // --- Горизонтальні тяги (рівень хорів y = 6,2 м) і вінчаючі карнизи ---
    addBox(parts, cx, 6.20, cz, mainW + 0.44, 0.30, mainD + 0.44, PAL.trimWhite);
    addBox(parts, cx, 12.02, cz, mainW + 0.68, 0.42, mainD + 0.68, PAL.trimWhite);

    addBox(parts, cx, 6.16, cz, transW + 0.44, 0.30, transD + 0.44, PAL.trimWhite);
    addBox(parts, cx, 11.94, cz, transW + 0.68, 0.42, transD + 0.68, PAL.trimWhite);

    addBox(parts, cx, 6.12, narthexZ, narthexW + 0.42, 0.28, narthexD + 0.42, PAL.trimWhite);
    addBox(parts, cx, 10.88, narthexZ, narthexW + 0.62, 0.36, narthexD + 0.62, PAL.trimWhite);

    for (const s of [-1, 1]) {
      const tx = cx + s * towerX;
      addBox(parts, tx, 6.24, towerZ, towerW + 0.42, 0.28, towerD + 0.42, PAL.trimWhite);
      addBox(parts, tx, 12.44, towerZ, towerW + 0.60, 0.38, towerD + 0.60, PAL.trimWhite);
    }
    addCyl(parts, cx, 6.12, apseZ, apseR + 0.24, apseR + 0.24, 0.28, 8, false, PAL.trimWhite, 0, false, Math.PI / 8);
    addCyl(parts, cx, 10.68, apseZ, apseR + 0.34, apseR + 0.28, 0.34, 8, false, PAL.trimWhite, 0, false, Math.PI / 8);

    // --- Вертикальні пілястри (кути та членування фасадів на прясла) ---
    const pilY = 0.92;
    const pilH = 11.02;
    // Кути трансепта (8 пілястр по 2 на кожному торці).
    for (const sx of [-1, 1]) {
      const px = cx + sx * (transW * 0.5 + 0.06);
      addBox(parts, px, pilY, cz - transD * 0.5 + 0.24, 0.34, pilH, 0.56, PAL.trimWhite, 0, true);
      addBox(parts, px, pilY, cz + transD * 0.5 - 0.24, 0.34, pilH, 0.56, PAL.trimWhite, 0, true);
      addBox(parts, px, pilY, cz - 1.55, 0.30, pilH, 0.44, PAL.trimWhite, 0, true);
      addBox(parts, px, pilY, cz + 1.55, 0.30, pilH, 0.44, PAL.trimWhite, 0, true);
    }
    // Кути головного корпусу.
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBox(
          parts,
          cx + sx * (mainW * 0.5 + 0.05),
          pilY,
          cz + sz * (mainD * 0.5 - 0.35),
          0.32,
          pilH,
          0.54,
          PAL.trimWhite,
          0,
          true,
        );
      }
    }
    // Кути західних веж.
    for (const sx of [-1, 1]) {
      const tx = cx + sx * towerX;
      addBox(parts, tx - towerW * 0.5 + 0.22, pilY, towerZ - towerD * 0.5 - 0.05, 0.46, 11.46, 0.30, PAL.trimWhite, 0, true);
      addBox(parts, tx + towerW * 0.5 - 0.22, pilY, towerZ - towerD * 0.5 - 0.05, 0.46, 11.46, 0.30, PAL.trimWhite, 0, true);
    }
    // Східні кути головного об'єму обабіч апсиди.
    for (const sx of [-1, 1]) {
      addBox(parts, cx + sx * 5.6, pilY, cz + mainD * 0.5 + 0.06, 0.52, pilH, 0.32, PAL.trimWhite, 0, true);
    }
    // Центральні пілястри західного притвору.
    for (const sx of [-1, 1]) {
      addBox(parts, cx + sx * 2.4, pilY, narthexZ - narthexD * 0.5 - 0.05, 0.44, 9.90, 0.30, PAL.trimWhite, 0, true);
    }

    // --- Чотири барокові криволінійні фронтони ---
    addBaroqueGable(parts, cx, 11.22, narthexZ - narthexD * 0.5 + 0.24, 7.2, 3.6, 0.56, Math.PI, PAL.wallDrum);
    addBaroqueGable(parts, cx, 12.36, cz + mainD * 0.5 - 0.24, 7.6, 3.4, 0.56, 0, PAL.wallDrum);
    addBaroqueGable(parts, cx - transW * 0.5 + 0.24, 12.34, cz, 7.4, 3.5, 0.56, -Math.PI * 0.5, PAL.wallDrum);
    addBaroqueGable(parts, cx + transW * 0.5 - 0.24, 12.34, cz, 7.4, 3.5, 0.56, Math.PI * 0.5, PAL.wallDrum);

    // --- Три вхідні портали (західний -Z, північний -X, південний +X) ---
    const portals = [
      { px: cx, pz: narthexZ - narthexD * 0.5, nx: 0, nz: -1 },
      { px: cx - transW * 0.5, pz: cz, nx: -1, nz: 0 },
      { px: cx + transW * 0.5, pz: cz, nx: 1, nz: 0 },
    ];
    for (const p of portals) {
      const ry = Math.atan2(p.nx, p.nz);
      const rx = p.nz;
      const rz = -p.nx;
      // Темні різьблені двері у глибокому порталі.
      addBox(parts, p.px + p.nx * 0.08, 0.90, p.pz + p.nz * 0.08, 2.0, 3.5, 0.14, PAL.door, 0, false, ry);
      // Одвірки та дві гранчасті півколони.
      for (const s of [-1, 1]) {
        addBox(parts, p.px + p.nx * 0.24 + rx * s * 1.18, 0.90, p.pz + p.nz * 0.24 + rz * s * 1.18, 0.36, 3.7, 0.44, PAL.trimWhite, 0, true, ry);
        addCyl(parts, p.px + p.nx * 0.54 + rx * s * 1.48, 0.90, p.pz + p.nz * 0.54 + rz * s * 1.48, 0.18, 0.20, 3.55, 6, true, PAL.trimWhite);
      }
      // Розірваний бароковий фронтончик порталу.
      addBox(parts, p.px + p.nx * 0.34, 4.55, p.pz + p.nz * 0.34, 3.5, 0.36, 0.68, PAL.trimWhite, 0, false, ry);
      addBox(parts, p.px + p.nx * 0.30, 4.91, p.pz + p.nz * 0.30, 2.3, 0.52, 0.52, PAL.trimWhite, 0, false, ry);
      // Кам'яні вхідні сходи.
      addBox(parts, p.px + p.nx * 0.72, -2.0, p.pz + p.nz * 0.72, 3.6, 2.60, 1.10, PAL.steps, 0, false, ry);
      addBox(parts, p.px + p.nx * 1.24, -2.0, p.pz + p.nz * 1.24, 4.0, 2.30, 0.75, PAL.steps, 0, false, ry);
    }
  }

  // --- Вікна у три яруси ---
  const westZ = narthexZ - narthexD * 0.5;
  const northX = cx - transW * 0.5;
  const southX = cx + transW * 0.5;
  const sideNorthX = cx - mainW * 0.5;
  const sideSouthX = cx + mainW * 0.5;

  if (isHi) {
    // Західний фасад (-Z): вежі (2 яруси), хори притвору, фронтон.
    for (const s of [-1, 1]) {
      const tx = cx + s * towerX;
      const tz = towerZ - towerD * 0.5;
      addWindow(parts, tx, 3.5, tz, 1.0, 2.1, 0, -1, true, false);
      addWindow(parts, tx, 8.8, tz, 1.0, 2.2, 0, -1, true, false);
    }
    addWindow(parts, cx - 1.35, 8.6, westZ, 1.05, 2.2, 0, -1, true, true);
    addWindow(parts, cx + 1.35, 8.6, westZ, 1.05, 2.2, 0, -1, true, true);
    addWindow(parts, cx, 12.6, westZ - 0.04, 0.95, 1.45, 0, -1, true, false);

    // Північний (-X) та південний (+X) фасади трансепта + бокові прясла корпусу.
    for (const [fx, sfx, nx] of [
      [northX, sideNorthX, -1],
      [southX, sideSouthX, 1],
    ]) {
      // Нижній ярус обабіч порталу.
      addWindow(parts, fx, 3.5, cz - 2.6, 1.0, 2.2, nx, 0, true, false);
      addWindow(parts, fx, 3.5, cz + 2.6, 1.0, 2.2, nx, 0, true, false);
      // Другий ярус (хори) — 3 вікна по фасаду трансепта.
      addWindow(parts, fx, 8.8, cz - 2.6, 1.0, 2.3, nx, 0, true, true);
      addWindow(parts, fx, 8.8, cz, 1.15, 2.5, nx, 0, true, true);
      addWindow(parts, fx, 8.8, cz + 2.6, 1.0, 2.3, nx, 0, true, true);
      // Третій ярус — вікно у бароковому фронтоні.
      addWindow(parts, fx + nx * 0.04, 13.7, cz, 0.92, 1.4, nx, 0, true, false);
      // Бокові прясла східного крила.
      addWindow(parts, sfx, 3.5, cz + 6.2, 1.05, 2.2, nx, 0, true, false);
      addWindow(parts, sfx, 8.8, cz + 6.2, 1.05, 2.2, nx, 0, true, false);
    }

    // Східна апсида (+Z та діагональні грані восьмигранника).
    const apseFlatDist = apseR * Math.cos(Math.PI / 8);
    for (const ang of [-Math.PI * 0.25, 0, Math.PI * 0.25]) {
      const anx = Math.sin(ang);
      const anz = Math.cos(ang);
      addWindow(parts, cx + anx * apseFlatDist, 8.0, apseZ + anz * apseFlatDist, 1.05, 2.4, anx, anz, true, true);
    }
    // Вікно у східному фронтоні (зовнішня грань фронтону на +0,04 м).
    addWindow(parts, cx, 13.7, cz + mainD * 0.5 + 0.04, 0.95, 1.4, 0, 1, true, false);
  } else {
    // lo: 10 плоских темних прямокутників (glow = 1), винесених на 0,04 м.
    addWindow(parts, cx - 3.6, 7.8, westZ, 1.4, 2.8, 0, -1, false);
    addWindow(parts, cx, 7.8, westZ, 1.4, 2.8, 0, -1, false);
    addWindow(parts, cx + 3.6, 7.8, westZ, 1.4, 2.8, 0, -1, false);
    addWindow(parts, northX, 7.8, cz - 2.0, 1.3, 2.8, -1, 0, false);
    addWindow(parts, northX, 7.8, cz + 2.0, 1.3, 2.8, -1, 0, false);
    addWindow(parts, southX, 7.8, cz - 2.0, 1.3, 2.8, 1, 0, false);
    addWindow(parts, southX, 7.8, cz + 2.0, 1.3, 2.8, 1, 0, false);
    addWindow(parts, cx - 2.2, 7.2, apseZ + apseR * 0.85, 1.2, 2.6, -0.5, 0.866, false);
    addWindow(parts, cx, 7.2, apseZ + apseR * 0.96, 1.2, 2.6, 0, 1, false);
    addWindow(parts, cx + 2.2, 7.2, apseZ + apseR * 0.85, 1.2, 2.6, 0.5, 0.866, false);
  }

  // --- Сім бань (5 хрестоподібно над основним об'ємом + 2 на західних вежах) ---
  // Центральна баня: зеніт рівно на y = 28,0 м (13,8 + 6,8 + 7,4 = 28,0), щільно посаджена в дах.
  addBaroqueDome(parts, cx, 13.8, cz, 3.25, 6.8, 7.4, 2.2, 2.3, isHi, PAL.goldDome, true, true);
  // Східна (+Z) і західна (-Z) бані (основи втоплені в дах на y = 12,2 м, зеніт 24,0 м).
  addBaroqueDome(parts, cx, 12.2, cz + 6.5, 2.05, 6.6, 5.2, 1.6, 1.75, isHi, PAL.goldAlt, false, true);
  addBaroqueDome(parts, cx, 12.2, cz - 6.5, 2.05, 6.6, 5.2, 1.6, 1.75, isHi, PAL.goldAlt, false, true);
  // Північна (-X) і південна (+X) бані трансепта (основи на y = 12,1 м, зеніт 23,4 м).
  addBaroqueDome(parts, cx - 6.6, 12.1, cz, 2.00, 6.3, 5.0, 1.5, 1.70, isHi, PAL.goldDome, false, true);
  addBaroqueDome(parts, cx + 6.6, 12.1, cz, 2.00, 6.3, 5.0, 1.5, 1.70, isHi, PAL.goldDome, false, true);
  // Дві західні бані над вежами притвору (у lo опущені до даху притвору y = 11,9 м, зеніт 21,4 м).
  const wDrumY = isHi ? 13.8 : 11.9;
  const wDrumH = 17.6 - wDrumY;
  addBaroqueDome(parts, cx - towerX, wDrumY, towerZ, 1.42, wDrumH, 3.8, 1.25, 1.50, isHi, PAL.goldAlt, false, false);
  addBaroqueDome(parts, cx + towerX, wDrumY, towerZ, 1.42, wDrumH, 3.8, 1.25, 1.50, isHi, PAL.goldAlt, false, false);
}

// ============================================================================
// 2. Чотириярусна дзвіниця (1786): висота 47 м, бароко + класичні ордери
// ============================================================================
function buildBellTower(parts, bx, bz, isHi) {
  // Цоколь (двоступінчастий у hi, опущений до y = -2,0 м).
  if (isHi) {
    addBox(parts, bx, -2.0, bz, 12.6, 2.50, 12.6, PAL.plinth);
    addBox(parts, bx, 0.50, bz, 12.1, 0.40, 12.1, PAL.plinthDark);
  } else {
    addBox(parts, bx, -2.0, bz, 12.6, 2.90, 12.6, PAL.plinth);
  }

  // --- Ярус 1 (y = 0,90 .. 11,20 м): четверик із заокругленими кутами, арка, тосканські портики ---
  const t1W = 11.6;
  const t1H = 10.3;
  if (isHi) {
    // Наскрізний арковий проїзд по осі Z.
    addArchWall(parts, bx, 0.90, bz, t1W, t1H, t1W, 3.6, 5.4, 0, PAL.wallTower1, true);
    // Заокруглені кути четверика.
    const cOff = t1W * 0.5 - 0.22;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addCyl(parts, bx + sx * cOff, 0.90, bz + sz * cOff, 0.78, 0.82, t1H, 8, true, PAL.wallTower1, 0, true);
      }
    }
    // Чотири тосканські портики зі спареними колонами та трикутними фронтонами.
    const porticos = [
      { nx: 0, nz: -1 },
      { nx: 0, nz: 1 },
      { nx: -1, nz: 0 },
      { nx: 1, nz: 0 },
    ];
    for (const p of porticos) {
      const ry = Math.atan2(p.nx, p.nz);
      const rx = p.nz;
      const rz = -p.nx;
      const baseOff = t1W * 0.5 + 0.55;
      // 4 тосканські колони (дві пари обабіч арки, строго під головним карнизом).
      for (const colPos of [-3.2, -2.25, 2.25, 3.2]) {
        addCyl(
          parts,
          bx + p.nx * baseOff + rx * colPos,
          0.92,
          bz + p.nz * baseOff + rz * colPos,
          0.26,
          0.32,
          7.90,
          6,
          true,
          PAL.trimWhite,
          0,
          true,
        );
      }
      // Антаблемент і трикутний фронтон портика (вершина на y = 10,58 < 10,72 карнизу).
      addBox(parts, bx + p.nx * (baseOff - 0.12), 8.82, bz + p.nz * (baseOff - 0.12), 7.6, 0.56, 1.15, PAL.trimWhite, 0, false, ry);
      addExtrudePolygon(
        parts,
        [[-3.85, 0], [0, 1.20], [3.85, 0]],
        0.95,
        bx + p.nx * (baseOff - 0.12),
        9.38,
        bz + p.nz * (baseOff - 0.12),
        ry,
        PAL.trimWhite,
      );
    }
    // Ніші-вікна на бокових гранях (-X, +X) 1-го ярусу.
    addWindow(parts, bx - t1W * 0.5, 4.8, bz, 1.9, 3.4, -1, 0, true, false);
    addWindow(parts, bx + t1W * 0.5, 4.8, bz, 1.9, 3.4, 1, 0, true, false);
    // Потужний карниз 1-го ярусу.
    addBox(parts, bx, 10.72, bz, t1W + 0.85, 0.44, t1W + 0.85, PAL.trimWhite);
    addBox(parts, bx, 11.16, bz, t1W - 0.60, 0.28, t1W - 0.60, PAL.roofTower);
  } else {
    addBox(parts, bx, 0.90, bz, t1W, t1H, t1W, PAL.wallTower1, 0, true);
    // Темні арки проїзду на -Z і +Z.
    addQuad(parts, bx, 3.4, bz - t1W * 0.5 - 0.04, 3.4, 4.8, 0, -1, PAL.door, 0);
    addQuad(parts, bx, 3.4, bz + t1W * 0.5 + 0.04, 3.4, 4.8, 0, 1, PAL.door, 0);
  }

  // --- Ярус 2 (y = 11,40 .. 20,40 м): зрізані кути, іонічні колони, аркові прорізи ---
  const t2W = 9.0;
  const t2H = 9.0;
  if (isHi) {
    addChamferedPrism(parts, bx, 11.40, bz, t2W, t2W, t2H, 1.15, PAL.wallTower2);
    for (const [nx, nz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const ry = Math.atan2(nx, nz);
      const rx = nz;
      const rz = -nx;
      const fOff = t2W * 0.5;
      addWindow(parts, bx + nx * fOff, 15.7, bz + nz * fOff, 2.2, 4.4, nx, nz, true, false);
      // По 4 іонічні колони на кожному фасаді.
      for (const colPos of [-2.45, -1.75, 1.75, 2.45]) {
        addCyl(
          parts,
          bx + nx * (fOff + 0.28) + rx * colPos,
          11.6,
          bz + nz * (fOff + 0.28) + rz * colPos,
          0.22,
          0.25,
          7.75,
          6,
          true,
          PAL.trimWhite,
        );
      }
      // Бароковий фронтончик безпосередньо над аркою.
      addBox(parts, bx + nx * (fOff + 0.22), 18.35, bz + nz * (fOff + 0.22), 3.2, 0.52, 0.55, PAL.trimWhite, 0, false, ry);
    }
    addChamferedPrism(parts, bx, 19.95, bz, t2W + 0.78, t2W + 0.78, 0.45, 1.25, PAL.trimWhite);
    addChamferedPrism(parts, bx, 20.40, bz, t2W - 0.55, t2W - 0.55, 0.24, 1.05, PAL.roofTower);
  } else {
    addBox(parts, bx, 11.20, bz, t2W, 9.2, t2W, PAL.wallTower2);
    addWindow(parts, bx, 15.8, bz - t2W * 0.5, 2.2, 4.2, 0, -1, false);
    addWindow(parts, bx, 15.8, bz + t2W * 0.5, 2.2, 4.2, 0, 1, false);
    addWindow(parts, bx - t2W * 0.5, 15.8, bz, 2.2, 4.2, -1, 0, false);
    addWindow(parts, bx + t2W * 0.5, 15.8, bz, 2.2, 4.2, 1, 0, false);
  }

  // --- Ярус 3 (y = 20,60 .. 29,00 м): коринфські колони, дзвоновий ярус і галерея ---
  const t3W = 7.0;
  const t3H = 8.4;
  if (isHi) {
    addChamferedPrism(parts, bx, 20.60, bz, t3W, t3W, t3H, 0.95, PAL.wallTower3);
    for (const [nx, nz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      const ry = Math.atan2(nx, nz);
      const rx = nz;
      const rz = -nx;
      const fOff = t3W * 0.5;
      addWindow(parts, bx + nx * fOff, 24.6, bz + nz * fOff, 1.9, 4.1, nx, nz, true, false);
      // По 3 коринфські колони/пілони на фасаді (2 фланкуючі + 1 кутова).
      for (const colPos of [-1.85, 1.85]) {
        addCyl(
          parts,
          bx + nx * (fOff + 0.24) + rx * colPos,
          20.8,
          bz + nz * (fOff + 0.24) + rz * colPos,
          0.19,
          0.22,
          7.3,
          6,
          true,
          PAL.trimWhite,
        );
      }
      // Парапет оглядової галереї.
      addBox(parts, bx + nx * (fOff + 0.14), 29.02, bz + nz * (fOff + 0.14), 5.2, 0.55, 0.28, PAL.trimWhite, 0, false, ry);
    }
    // 4 діагональні кутові коринфські колони (впритул до зрізаних кутів восьмигранника).
    const dOff = 3.12;
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addCyl(parts, bx + sx * dOff, 20.8, bz + sz * dOff, 0.19, 0.22, 7.3, 6, true, PAL.trimWhite);
      }
    }
    addChamferedPrism(parts, bx, 28.55, bz, t3W + 0.72, t3W + 0.72, 0.45, 1.05, PAL.trimWhite);
    addChamferedPrism(parts, bx, 29.00, bz, t3W - 0.50, t3W - 0.50, 0.28, 0.90, PAL.roofTower);
  } else {
    addBox(parts, bx, 20.40, bz, t3W, 8.6, t3W, PAL.wallTower3);
    addWindow(parts, bx, 24.6, bz - t3W * 0.5, 1.9, 3.8, 0, -1, false);
    addWindow(parts, bx, 24.6, bz + t3W * 0.5, 1.9, 3.8, 0, 1, false);
    addWindow(parts, bx - t3W * 0.5, 24.6, bz, 1.9, 3.8, -1, 0, false);
    addWindow(parts, bx + t3W * 0.5, 24.6, bz, 1.9, 3.8, 1, 0, false);
  }

  // --- Ярус 4 (y = 29,25 .. 35,60 м): стрункий восьмерик (колись із курантами) ---
  const t4R = 2.65;
  const t4H = 6.35;
  if (isHi) {
    addCyl(parts, bx, 29.25, bz, t4R, t4R, t4H, 8, true, PAL.wallTower4, 0, false, Math.PI / 8);
    addCyl(parts, bx, 29.25, bz, t4R + 0.22, t4R + 0.26, 0.42, 8, false, PAL.trimWhite, 0, false, Math.PI / 8);
    addCyl(parts, bx, 35.22, bz, t4R + 0.34, t4R + 0.22, 0.42, 8, false, PAL.trimWhite, 0, false, Math.PI / 8);

    // 8 ребер-пілястр по кутах восьмерика.
    for (let i = 0; i < 8; i++) {
      const a = (Math.PI * 2 * i) / 8 + Math.PI / 8;
      const px = Math.sin(a);
      const pz = Math.cos(a);
      addBox(
        parts,
        bx + px * (t4R + 0.04),
        29.68,
        bz + pz * (t4R + 0.04),
        0.26,
        5.52,
        0.22,
        PAL.trimWhite,
        0,
        false,
        Math.atan2(px, pz),
      );
    }
    // 4 високі аркові вікна на сторонах світу.
    const flatR = t4R * Math.cos(Math.PI / 8);
    for (const [nx, nz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      addWindow(parts, bx + nx * flatR, 32.5, bz + nz * flatR, 1.15, 2.7, nx, nz, true, false);
    }
  } else {
    addCyl(parts, bx, 29.00, bz, t4R, t4R, 6.6, 6, true, PAL.wallTower4);
    addWindow(parts, bx, 32.3, bz - t4R * 0.87, 1.1, 2.5, 0, -1, false);
    addWindow(parts, bx, 32.3, bz + t4R * 0.87, 1.1, 2.5, 0, 1, false);
  }

  // --- Завершення дзвіниці (y = 35,60 .. 47,00 м): зелена спідничка + золота баня + ліхтар + шпиль ---
  if (isHi) {
    // Зелений бароковий дах-перехід (y = 35,60 .. 37,30 м).
    const skirtProf = [
      [t4R * 1.12, 0],
      [t4R * 1.00, 0.55],
      [t4R * 0.92, 1.18],
      [t4R * 0.86, 1.70],
    ];
    addLathe(parts, bx, 35.60, bz, skirtProf, 12, PAL.roofTower);

    // Золота грушоподібна баня (y = 37,30 .. 42,10 м).
    const rD = 2.30;
    const hD = 4.80;
    const towerDomeProf = [
      [rD * 1.02, 0],
      [rD * 1.13, hD * 0.18],
      [rD * 1.08, hD * 0.36],
      [rD * 0.90, hD * 0.54],
      [rD * 0.62, hD * 0.70],
      [rD * 0.38, hD * 0.82],
      [rD * 0.28, hD * 0.92],
      [rD * 0.25, hD],
    ];
    addLathe(parts, bx, 37.30, bz, towerDomeProf, 14, PAL.goldDome);

    // Золотий ліхтар і маківка (y = 42,10 .. 44,60 м).
    const rL = 0.62;
    const hL = 2.50;
    const towerLanProf = [
      [rL, 0],
      [rL * 0.95, hL * 0.52],
      [rL * 1.38, hL * 0.76],
      [rL * 0.82, hL * 0.92],
      [0.06, hL],
    ];
    addLathe(parts, bx, 42.10, bz, towerLanProf, 8, PAL.goldCross);
    // 4 темні прорізи ліхтаря.
    for (const [nx, nz] of [[0, -1], [0, 1], [-1, 0], [1, 0]]) {
      addQuad(parts, bx + nx * (rL + 0.04), 42.75, bz + nz * (rL + 0.04), 0.28, 0.95, nx, nz, PAL.glass, 1);
    }

    // Тонкий золотий шпиль та хрест (вершина рівно на y = 47,00 м).
    addCyl(parts, bx, 44.50, bz, 0.04, 0.24, 0.90, 8, true, PAL.goldCross);
    addCross(parts, bx, 45.30, bz, 1.70, true);
  } else {
    // lo: той самий силует до висоти 47,00 м.
    addCyl(parts, bx, 35.60, bz, 2.30, 2.85, 1.70, 6, true, PAL.roofTower);
    const domeLo = [
      [2.32, 0],
      [2.56, 1.85],
      [0.65, 4.80],
    ];
    addLathe(parts, bx, 37.30, bz, domeLo, 6, PAL.goldDome);
    addCyl(parts, bx, 42.10, bz, 0.05, 0.72, 4.90, 6, true, PAL.goldCross);
  }
}

// ============================================================================
// 3. Білий монастирський мур (1881) із бароковою брамою на головному фасаді (-Z)
// ============================================================================
function buildEnclosure(parts, gateX, isHi) {
  const halfW = 27.0; // X ∈ [-27, +27]
  const halfD = 31.0; // Z ∈ [-31, +31]
  const wallT = 0.84;
  const wallH = 2.50; // y = 0.50 .. 3.00
  const gateW = 6.8;
  const gateLeft = gateX - gateW * 0.5;
  const gateRight = gateX + gateW * 0.5;

  // 5 відрізків муру: щільне стикування з кутами та брамою без щілин і суміщених граней.
  const cornerInset = isHi ? 0.65 : -wallT * 0.5;
  const gateOverlap = isHi ? 0.05 : 0;
  const flStart = -halfW + cornerInset;
  const flEnd = gateLeft + gateOverlap;
  const frStart = gateRight - gateOverlap;
  const frEnd = halfW - cornerInset;
  const backW = (halfW - cornerInset) * 2;
  const sideD = isHi ? (halfD - 0.65) * 2 : (halfD - wallT * 0.5) * 2;

  const segs = [
    // Передній мур (-Z), ліва частина.
    { x: (flStart + flEnd) * 0.5, z: -halfD, w: flEnd - flStart, d: wallT },
    // Передній мур (-Z), права частина.
    { x: (frStart + frEnd) * 0.5, z: -halfD, w: frEnd - frStart, d: wallT },
    // Задній мур (+Z).
    { x: 0, z: halfD, w: backW, d: wallT },
    // Лівий мур (-X).
    { x: -halfW, z: 0, w: wallT, d: sideD },
    // Правий мур (+X).
    { x: halfW, z: 0, w: wallT, d: sideD },
  ];

  for (const s of segs) {
    if (isHi) {
      // Цоколь до y = -2,0 м, біла стіна, зелене металеве накриття.
      addBox(parts, s.x, -2.0, s.z, s.w + 0.08, 2.50, s.d + 0.08, PAL.plinth);
      addBox(parts, s.x, 0.50, s.z, s.w, wallH, s.d, PAL.wallFence, 0, true);
      addBox(parts, s.x, 3.00, s.z, s.w + 0.20, 0.34, s.d + 0.20, PAL.roofCoping);
    } else {
      addBox(parts, s.x, -2.0, s.z, s.w, 5.10, s.d, PAL.wallFence, 0, true);
    }
  }

  if (isHi) {
    // 4 кутові башточки-стовпи огорожі із зеленими пірамідальними шапками.
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        const px = sx * halfW;
        const pz = sz * halfD;
        addBox(parts, px, -2.04, pz, 1.56, 2.58, 1.56, PAL.plinthDark);
        addBox(parts, px, 0.54, pz, 1.38, 3.02, 1.38, PAL.wallGate, 0, true);
        addCyl(parts, px, 3.56, pz, 0.08, 1.15, 0.95, 4, false, PAL.roofCoping, 0, false, Math.PI * 0.25);
      }
    }

    // Ритм контрфорсів-пілястр уздовж муру.
    for (const x of [-18, -9, 18]) {
      addBox(parts, x, 0.48, -halfD, 0.62, 2.46, wallT + 0.28, PAL.trimWhite, 0, true);
    }
    for (const x of [-18, -9, 0, 9, 18]) {
      addBox(parts, x, 0.48, halfD, 0.62, 2.46, wallT + 0.28, PAL.trimWhite, 0, true);
    }
    for (const z of [-20, -10, 0, 10, 20]) {
      addBox(parts, -halfW, 0.48, z, wallT + 0.28, 2.46, 0.62, PAL.trimWhite, 0, true);
      addBox(parts, halfW, 0.48, z, wallT + 0.28, 2.46, 0.62, PAL.trimWhite, 0, true);
    }

    // --- Барокова в'їзна брама (на осі собору, дивиться в -Z) ---
    const gD = 1.48;
    // Фундаменти пілонів брами до y = -2,0 м.
    addBox(parts, gateX - 2.55, -2.04, -halfD, 1.85, 2.12, gD + 0.20, PAL.plinthDark);
    addBox(parts, gateX + 2.55, -2.04, -halfD, 1.85, 2.12, gD + 0.20, PAL.plinthDark);
    // Основне тіло брами з наскрізною аркою 3,4 × 4,0 м.
    addArchWall(parts, gateX, 0.04, -halfD, gateW, 5.16, gD, 3.4, 4.0, 0, PAL.wallGate, true);
    // 4 фланкуючі пілястри (по дві ззовні й зсередини).
    for (const sx of [-1, 1]) {
      for (const sz of [-1, 1]) {
        addBox(parts, gateX + sx * 2.55, 0.08, -halfD + sz * (gD * 0.5 + 0.12), 0.56, 4.95, 0.28, PAL.trimWhite, 0, true);
      }
    }
    // Карниз, зелений двоступінчастий дах, бароковий щипець на фасаді та золотий хрест.
    addBox(parts, gateX, 5.16, -halfD, gateW + 0.58, 0.34, gD + 0.46, PAL.trimWhite);
    addBox(parts, gateX, 5.50, -halfD, gateW + 0.24, 0.42, gD + 0.28, PAL.roofMain);
    addBox(parts, gateX, 5.92, -halfD, gateW - 1.40, 0.56, gD - 0.16, PAL.roofAlt);
    addExtrudePolygon(
      parts,
      [
        [-2.8, 0],
        [-2.6, 0.42],
        [-1.8, 0.72],
        [-1.1, 1.38],
        [0, 1.72],
        [1.1, 1.38],
        [1.8, 0.72],
        [2.6, 0.42],
        [2.8, 0],
      ],
      0.44,
      gateX,
      5.50,
      -halfD - gD * 0.42,
      0,
      PAL.wallDrum,
    );
    addCross(parts, gateX, 7.18, -halfD - gD * 0.42, 1.05, false);
  } else {
    // lo: відкрита брама з двох пілонів, перемички та зеленого даху.
    addBox(parts, gateX - 2.55, -2.0, -halfD, 1.7, 7.1, 1.4, PAL.wallGate, 0, true);
    addBox(parts, gateX + 2.55, -2.0, -halfD, 1.7, 7.1, 1.4, PAL.wallGate, 0, true);
    addBox(parts, gateX, 3.8, -halfD, gateW, 1.5, 1.48, PAL.wallGate);
    addBox(parts, gateX, 5.3, -halfD, gateW + 0.4, 0.9, 1.7, PAL.roofMain);
  }
}

export function build(detail = 'hi') {
  const isHi = detail !== 'lo';
  const parts = [];

  // Собор — у східній і центральній частині двору (+X, +Z), головним фасадом у -Z.
  buildCathedral(parts, 5.5, 7.5, isHi);

  // Чотириярусна дзвіниця (47 м) — окремою висотною масою зліва попереду (-X, -Z),
  // щоб не затуляти семибаневий силует собору з головного напрямку (-Z) і з боку Ворскли.
  buildBellTower(parts, -14.5, -18.5, isHi);

  // Білий монастирський мур довкола спільної ділянки з бароковою брамою на осі собору.
  buildEnclosure(parts, 5.5, isHi);

  const merged = mergeGeometries(parts, false);
  for (const g of parts) {
    g.dispose();
  }
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/*
 * Джерела пропорцій та архітектурні спрощення:
 *
 * 1. Хрестовоздвиженський собор (1689–1709, архітектор невідомий):
 *    - Довжина бл. 30 м (у моделі 29,2 м із порталом і апсидою), площа бл. 366 м²,
 *      висота до зеніту центральної бані — 28 м (у моделі рівно 28,0 м, з хрестом 32,4 м).
 *    - Тринавний дев'ятидільний план із трансептом, гранчастою східною апсидою,
 *      двоярусним західним притвором і двома фланкуючими вежами; 7 циліндричних барабанів
 *      і грушоподібних бань (5 хрестоподібно + 2 на західних вежах), 3 яруси вікон,
 *      барокові фронтони та три портали.
 *
 * 2. Дзвіниця Хрестовоздвиженського монастиря (1786, архітектор достеменно невідомий,
 *    будівництво пов'язують з ініціативою архієпископа Никифора Феотокі):
 *    - Загальна висота — 47 м (у моделі рівно 47,0 м до вістря хреста).
 *    - Чотири яруси зі звуженням догори: 1-й четверик із заокругленими кутами,
 *      наскрізною аркою і тосканськими портиками; 2-й з іонічними колонами;
 *      3-й із коринфськими колонами та галереєю; 4-й восьмигранний ярус;
 *      зверху — зелений бароковий перехід, золота грушоподібна баня, ліхтар і шпиль.
 *
 * 3. Монастирський мур (1881, архітектор невідомий) і брама:
 *    - Прямокутна ділянка 54 × 62 м (з кутовими стовпами 56 × 64 м) із білим муром,
 *      зеленим накриттям, пілястрами та відкритою бароковою брамою на осі собору.
 *
 * Що спрощено для ігрового бюджету (hi ≈ 8150 трик., lo ≈ 650 трик.):
 * - Не змодельовано другорядні споруди подвір'я (Свято-Троїцьку трапезну церкву 1750 р.,
 *   церкву Симеона Богоприїмця 1887 р., келії та господарські корпуси), щоб залишити
 *   чистий упізнаваний силует собору, дзвіниці й муру здалеку (500 м).
 * - У натурі дзвіниця вбудована у західний мур як надбрамна; за умовою завдання собор
 *   і дзвіниця подані окремими масами на спільній обнесеній муром ділянці, а в'їзну браму
 *   додано у передньому мурі на осі собору (при цьому 1-й ярус дзвіниці зберігає наскрізну арку).
 * - Дрібну ліпнину (гірлянди, маскарони, капітелі, фігурні наличники, рослинні рельєфи
 *   порталів) передано узагальненими карнизами, пілястрами, колонами та бароковими лиштвами.
 */
