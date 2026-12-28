import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const INFO = {
  id: 'samar_cathedral',
  name: {
    uk: 'Свято-Троїцький собор (Самар)',
    en: 'Holy Trinity Cathedral (Samar)',
    de: 'Dreifaltigkeitskathedrale (Samar)',
  },
  footprint: [27, 26], // м (ширина X × глибина Z з ґанками й підмурком)
  height: 35, // м (до верху центрального хреста)
};

// Базова палітра (sRGB → переводиться в лінійний RGB)
const PALETTE = {
  wall: 0xece7da,       // тепла білена дерев'яна шалівка
  trim: 0xf6f3ea,       // карнизи, пояски, наличники, колони ґанків
  plinth: 0xb8b0a1,     // тинькований цегляний підмурок
  step: 0x9b9488,       // кам'яні сходи ґанків
  roof: 0x26523c,       // темно-зелені дахи заломів і ґанків
  dome: 0x2e6448,       // насиченіший зелений колір бань
  goldBulb: 0xdca936,   // позолочені маківки
  goldCross: 0xe9be4d,  // позолочені хрести й яблука
  door: 0x4b3322,       // темний дуб вхідних дверей
  doorPanel: 0x382417,  // фільонки дверей
  glass: 0x1e2934,      // темне скло вдень (glow = 1 світиться вночі)
};

// Детерміновані зсуви тону стін і дахів по 9 вежах (±4 %)
const TOWER_SHADE = [1.0, 0.97, 1.03, 0.98, 1.02, 0.96, 1.04, 0.97, 1.03];
const ROOF_SHADE = [1.02, 0.97, 1.03, 0.96, 1.01, 0.98, 1.04, 0.97, 1.02];

function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function clamp01(v) {
  return v < 0 ? 0 : v > 1 ? 1 : v;
}

function hexToLinear(hex, factor = 1.0) {
  const r = clamp01((((hex >> 16) & 255) / 255) * factor);
  const g = clamp01((((hex >> 8) & 255) / 255) * factor);
  const b = clamp01(((hex & 255) / 255) * factor);
  return [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)];
}

function makeFlatColor(hex, factor = 1.0) {
  const c = hexToLinear(hex, factor);
  return () => c;
}

// Градієнт бруду внизу стін: на рівні цоколя темніше на 8 %, вище yFade — чистий тон
function makeWallColor(hex, partFactor, yBase, yFade) {
  return (_x, y) => {
    const t = yFade > yBase ? clamp01((y - yBase) / (yFade - yBase)) : 1.0;
    const dirt = 0.92 + 0.08 * t;
    return hexToLinear(hex, partFactor * dirt);
  };
}

// Зведення геометрії до єдиного формату: без індексів, лише position, normal, color, glow;
// вироджені трикутники (нульова площа на полюсах LatheGeometry) відкидаються
function finalizePart(sourceGeo, colorFn, glowVal = 0, flatNormals = false) {
  const g = sourceGeo.index ? sourceGeo.toNonIndexed() : sourceGeo;
  const posAttr = g.getAttribute('position');
  const nrmAttr = g.getAttribute('normal');
  const triCount = Math.floor(posAttr.count / 3);

  const outPos = [];
  const outNrm = [];
  const outCol = [];
  const outGlow = [];

  for (let t = 0; t < triCount; t++) {
    const i0 = t * 3;
    const i1 = i0 + 1;
    const i2 = i0 + 2;

    const ax = posAttr.getX(i0), ay = posAttr.getY(i0), az = posAttr.getZ(i0);
    const bx = posAttr.getX(i1), by = posAttr.getY(i1), bz = posAttr.getZ(i1);
    const cx = posAttr.getX(i2), cy = posAttr.getY(i2), cz = posAttr.getZ(i2);

    const e1x = bx - ax, e1y = by - ay, e1z = bz - az;
    const e2x = cx - ax, e2y = cy - ay, e2z = cz - az;
    const fx = e1y * e2z - e1z * e2y;
    const fy = e1z * e2x - e1x * e2z;
    const fz = e1x * e2y - e1y * e2x;
    const lenSq = fx * fx + fy * fy + fz * fz;
    if (lenSq < 1e-12) continue;

    const invLen = 1 / Math.sqrt(lenSq);
    const fnx = fx * invLen, fny = fy * invLen, fnz = fz * invLen;

    const verts = [
      [ax, ay, az, i0],
      [bx, by, bz, i1],
      [cx, cy, cz, i2],
    ];

    for (let k = 0; k < 3; k++) {
      const [vx, vy, vz, idx] = verts[k];
      outPos.push(vx, vy, vz);

      if (flatNormals || !nrmAttr) {
        outNrm.push(fnx, fny, fnz);
      } else {
        const nx = nrmAttr.getX(idx);
        const ny = nrmAttr.getY(idx);
        const nz = nrmAttr.getZ(idx);
        const nlSq = nx * nx + ny * ny + nz * nz;
        if (nlSq < 1e-10) {
          outNrm.push(fnx, fny, fnz);
        } else {
          const invN = 1 / Math.sqrt(nlSq);
          outNrm.push(nx * invN, ny * invN, nz * invN);
        }
      }

      const col = colorFn(vx, vy, vz);
      outCol.push(col[0], col[1], col[2]);
      outGlow.push(glowVal);
    }
  }

  if (g !== sourceGeo) g.dispose();
  sourceGeo.dispose();

  const out = new THREE.BufferGeometry();
  out.setAttribute('position', new THREE.Float32BufferAttribute(outPos, 3));
  out.setAttribute('normal', new THREE.Float32BufferAttribute(outNrm, 3));
  out.setAttribute('color', new THREE.Float32BufferAttribute(outCol, 3));
  out.setAttribute('glow', new THREE.Float32BufferAttribute(outGlow, 1));
  return out;
}

function buildFromPositions(positions, colorFn, glowVal = 0) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  return finalizePart(geo, colorFn, glowVal, true);
}

function pushTri(arr, a, b, c) {
  arr.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
}

function pushQuad(arr, a, b, c, d) {
  pushTri(arr, a, b, c);
  pushTri(arr, a, c, d);
}

// Паралелепіпед з обходом CCW (нормалі назовні)
function pushBox(arr, cx, cy, cz, sx, sy, sz, skipBottom = false) {
  const x0 = cx - sx * 0.5, x1 = cx + sx * 0.5;
  const y0 = cy - sy * 0.5, y1 = cy + sy * 0.5;
  const z0 = cz - sz * 0.5, z1 = cz + sz * 0.5;

  pushQuad(arr, [x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]); // +Z
  pushQuad(arr, [x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]); // -Z
  pushQuad(arr, [x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]); // +X
  pushQuad(arr, [x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]); // -X
  pushQuad(arr, [x0, y1, z1], [x1, y1, z1], [x1, y1, z0], [x0, y1, z0]); // +Y
  if (!skipBottom) {
    pushQuad(arr, [x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]); // -Y
  }
}

// Стіни, заломи, бані, маківки через THREE.LatheGeometry (точки знизу вгору → CCW назовні)
function makeLathePart(profileRY, segs, phiStart, cx, cz, colorFn, flatNormals = false) {
  const pts = profileRY.map(([r, y]) => new THREE.Vector2(r, y));
  const geo = new THREE.LatheGeometry(pts, segs, phiStart, Math.PI * 2);
  if (cx !== 0 || cz !== 0) geo.translate(cx, 0, cz);
  return finalizePart(geo, colorFn, 0, flatNormals);
}

// Кришка багатокутника догори (+Y)
function makeTopCap(radius, y, segs, phiStart, cx, cz, colorFn) {
  const pos = [];
  const center = [cx, y, cz];
  const step = (Math.PI * 2) / segs;
  for (let i = 0; i < segs; i++) {
    const p0 = phiStart + i * step;
    const p1 = phiStart + (i + 1) * step;
    const v0 = [cx + radius * Math.sin(p0), y, cz + radius * Math.cos(p0)];
    const v1 = [cx + radius * Math.sin(p1), y, cz + radius * Math.cos(p1)];
    pushTri(pos, center, v0, v1);
  }
  return buildFromPositions(pos, colorFn, 0);
}

// Радіус описаного кола для правильного N-кутника за апофемою (відстанню до грані)
function apothemToRadius(apothem, segs) {
  return apothem / Math.cos(Math.PI / segs);
}

// Локальний правий ортонормований базис на грані багатокутника: R × U = N
function makeFaceBasis(cx, cz, apothem, faceIdx, yOrigin) {
  const theta = faceIdx * (Math.PI / 4);
  const nx = Math.sin(theta);
  const nz = Math.cos(theta);
  const ox = cx + apothem * nx;
  const oz = cz + apothem * nz;
  return {
    nx,
    nz,
    pt(u, v, d) {
      return [ox + u * nz + d * nx, yOrigin + v, oz - u * nx + d * nz];
    },
  };
}

// Локальний паралелепіпед у базисі грані (u ∈ [u0,u1], v ∈ [v0,v1], d ∈ [d0,d1])
function pushLocalBox(arr, basis, u0, u1, v0, v1, d0, d1, skipBack = false, skipEnds = false) {
  const p = (u, v, d) => basis.pt(u, v, d);
  // +N (передня)
  pushQuad(arr, p(u0, v0, d1), p(u1, v0, d1), p(u1, v1, d1), p(u0, v1, d1));
  if (!skipBack) {
    pushQuad(arr, p(u1, v0, d0), p(u0, v0, d0), p(u0, v1, d0), p(u1, v1, d0));
  }
  if (!skipEnds) {
    // +R (права зовнішня)
    pushQuad(arr, p(u1, v0, d1), p(u1, v0, d0), p(u1, v1, d0), p(u1, v1, d1));
    // -R (ліва зовнішня)
    pushQuad(arr, p(u0, v0, d0), p(u0, v0, d1), p(u0, v1, d1), p(u0, v1, d0));
  }
  // +U (верхня)
  pushQuad(arr, p(u0, v1, d1), p(u1, v1, d1), p(u1, v1, d0), p(u0, v1, d0));
  // -U (нижня)
  pushQuad(arr, p(u0, v0, d0), p(u1, v0, d0), p(u1, v0, d1), p(u0, v0, d1));
}

// Вікно: hi — заглиблена ніша з рамою, сандриком та переплетінням; lo — плоский темний прямокутник (+0.04 м)
function addWindow(parts, cx, cz, apothem, faceIdx, yCenter, width, height, isHi, style, trimCol) {
  const basis = makeFaceBasis(cx, cz, apothem, faceIdx, yCenter);
  const p = (u, v, d) => basis.pt(u, v, d);
  const ow = width * 0.5;
  const oh = height * 0.5;
  const dGlass = 0.04; // зазор >= 0.03 м від стіни (без мерехтіння)

  if (!isHi) {
    const gPos = [];
    pushQuad(gPos, p(-ow, -oh, dGlass), p(ow, -oh, dGlass), p(ow, oh, dGlass), p(-ow, oh, dGlass));
    parts.push(buildFromPositions(gPos, makeFlatColor(PALETTE.glass), 1.0));
    return;
  }

  const frameT = style === 'tier1_cross' || style === 'tier1_vert' ? 0.085 : 0.07;
  const iw = ow - frameT;
  const ih = oh - frameT;
  const dEmbed = -0.025;
  const dFront = 0.145;

  const fPos = [];
  // Зовнішні боки рами (4 грані)
  pushQuad(fPos, p(ow, -oh, dFront), p(ow, -oh, dEmbed), p(ow, oh, dEmbed), p(ow, oh, dFront)); // +R
  pushQuad(fPos, p(-ow, -oh, dEmbed), p(-ow, -oh, dFront), p(-ow, oh, dFront), p(-ow, oh, dEmbed)); // -R
  pushQuad(fPos, p(-ow, oh, dFront), p(ow, oh, dFront), p(ow, oh, dEmbed), p(-ow, oh, dEmbed)); // +U
  pushQuad(fPos, p(-ow, -oh, dEmbed), p(ow, -oh, dEmbed), p(ow, -oh, dFront), p(-ow, -oh, dFront)); // -U

  // Лицьові смуги рами на d = dFront (4 неперекривні прямокутники)
  pushQuad(fPos, p(-ow, -oh, dFront), p(-iw, -oh, dFront), p(-iw, oh, dFront), p(-ow, oh, dFront)); // ліва
  pushQuad(fPos, p(iw, -oh, dFront), p(ow, -oh, dFront), p(ow, oh, dFront), p(iw, oh, dFront));     // права
  pushQuad(fPos, p(-iw, ih, dFront), p(iw, ih, dFront), p(iw, oh, dFront), p(-iw, oh, dFront));     // верхня
  pushQuad(fPos, p(-iw, -oh, dFront), p(iw, -oh, dFront), p(iw, -ih, dFront), p(-iw, -ih, dFront)); // нижня

  // Внутрішні укоси заглибленої ніші від dFront до dGlass (4 грані)
  pushQuad(fPos, p(-iw, -ih, dFront), p(-iw, -ih, dGlass), p(-iw, ih, dGlass), p(-iw, ih, dFront)); // лівий укіс (+R)
  pushQuad(fPos, p(iw, -ih, dGlass), p(iw, -ih, dFront), p(iw, ih, dFront), p(iw, ih, dGlass));     // правий укіс (-R)
  pushQuad(fPos, p(-iw, -ih, dFront), p(iw, -ih, dFront), p(iw, -ih, dGlass), p(-iw, -ih, dGlass)); // підвіконня (+U)
  pushQuad(fPos, p(-iw, ih, dGlass), p(iw, ih, dGlass), p(iw, ih, dFront), p(-iw, ih, dFront));     // верхній укіс (-U)

  // Сандрик (козирок) над вікнами нижнього ярусу
  if (style === 'tier1_cross' || style === 'tier1_vert') {
    const sw = ow + 0.07;
    const sh = 0.11;
    const dCap = dFront + 0.085;
    pushQuad(fPos, p(-sw, oh, dCap), p(sw, oh, dCap), p(sw, oh + sh * 0.55, dCap), p(-sw, oh + sh * 0.55, dCap));
    pushQuad(fPos, p(-sw, oh + sh * 0.55, dCap), p(sw, oh + sh * 0.55, dCap), p(sw, oh + sh, dEmbed), p(-sw, oh + sh, dEmbed));
    pushTri(fPos, p(sw, oh, dCap), p(sw, oh, dEmbed), p(sw, oh + sh * 0.55, dCap));
    pushTri(fPos, p(-sw, oh, dEmbed), p(-sw, oh, dCap), p(-sw, oh + sh * 0.55, dCap));
    // Нижня грань звису сандрика (−U)
    pushQuad(fPos, p(-sw, oh, dFront), p(sw, oh, dFront), p(sw, oh, dCap), p(-sw, oh, dCap));
  }

  // Переплетіння віконної рами (зазор 0.035 м перед склом)
  const dM0 = dGlass + 0.035;
  const dM1 = dM0 + 0.03;
  const mt = 0.022;
  if (style === 'tier1_cross' || style === 'tier1_vert' || style === 'tier2_vert') {
    // Центральний вертикальний імпост (перед + 2 боки)
    pushQuad(fPos, p(-mt, -ih, dM1), p(mt, -ih, dM1), p(mt, ih, dM1), p(-mt, ih, dM1));
    pushQuad(fPos, p(mt, -ih, dM1), p(mt, -ih, dM0), p(mt, ih, dM0), p(mt, ih, dM1));
    pushQuad(fPos, p(-mt, -ih, dM0), p(-mt, -ih, dM1), p(-mt, ih, dM1), p(-mt, ih, dM0));
  }
  if (style === 'tier1_cross') {
    // Горизонтальна поперечина з двох неперекривних половин ліворуч і праворуч від вертикалі
    const hy = ih * 0.18;
    const segments = [[-iw, -mt], [mt, iw]];
    for (let s = 0; s < 2; s++) {
      const [u0, u1] = segments[s];
      pushQuad(fPos, p(u0, hy - mt, dM1), p(u1, hy - mt, dM1), p(u1, hy + mt, dM1), p(u0, hy + mt, dM1));
      pushQuad(fPos, p(u0, hy + mt, dM1), p(u1, hy + mt, dM1), p(u1, hy + mt, dM0), p(u0, hy + mt, dM0));
      pushQuad(fPos, p(u0, hy - mt, dM0), p(u1, hy - mt, dM0), p(u1, hy - mt, dM1), p(u0, hy - mt, dM1));
    }
  }

  parts.push(buildFromPositions(fPos, trimCol, 0));

  // Скло в глибині ніші (glow = 1)
  const gPos = [];
  pushQuad(gPos, p(-iw, -ih, dGlass), p(iw, -ih, dGlass), p(iw, ih, dGlass), p(-iw, ih, dGlass));
  parts.push(buildFromPositions(gPos, makeFlatColor(PALETTE.glass), 1.0));
}

// Позолочений православний хрест на маківці
function addCross(parts, cx, cz, yBase, height, isHi, isCentral) {
  const goldCol = makeFlatColor(PALETTE.goldCross);
  const pos = [];

  if (!isHi) {
    // lo: тонкий тригранний шпиль (3 трик.) + горизонтальний тетраедр перекладини (4 трик.) = 7 трик.
    const r = height * 0.032;
    const yTop = yBase + height;
    const s = (Math.PI * 2) / 3;
    const apex = [cx, yTop, cz];
    for (let i = 0; i < 3; i++) {
      const a0 = i * s;
      const a1 = (i + 1) * s;
      const v0 = [cx + r * Math.sin(a0), yBase, cz + r * Math.cos(a0)];
      const v1 = [cx + r * Math.sin(a1), yBase, cz + r * Math.cos(a1)];
      pushTri(pos, v0, v1, apex);
    }
    const yBar = yBase + height * 0.68;
    const arm = height * 0.34;
    const thick = height * 0.04;
    const pL = [cx - arm, yBar, cz];
    const pR = [cx + arm, yBar, cz];
    const pF = [cx, yBar, cz + thick];
    const pT = [cx, yBar + thick, cz - thick];
    // Невироджений тетраедр поперечини (4 грані з CCW назовні)
    pushTri(pos, pL, pR, pF);
    pushTri(pos, pL, pT, pR);
    pushTri(pos, pL, pF, pT);
    pushTri(pos, pR, pT, pF);
    parts.push(buildFromPositions(pos, goldCol, 0));
    return;
  }

  // hi: стрункий об'ємний хрест (вертикальна стійка + головна, верхня й нижня коса перекладини)
  const t = height * 0.028;
  pushBox(pos, cx, yBase + height * 0.5, cz, t, height, t);
  pushBox(pos, cx, yBase + height * 0.67, cz, height * 0.62, t * 1.05, t * 1.05);
  if (isCentral) {
    pushBox(pos, cx, yBase + height * 0.87, cz, height * 0.28, t * 0.9, t * 0.9);
  }
  // Нижня скісна підніжка (повернена в площині XY)
  const footY = yBase + height * 0.25;
  const footLen = height * 0.26;
  const dy = footLen * 0.16;
  const fGeo = new THREE.BufferGeometry();
  const fPos = [];
  pushBox(fPos, 0, 0, 0, footLen, t * 0.9, t * 0.9);
  fGeo.setAttribute('position', new THREE.Float32BufferAttribute(fPos, 3));
  fGeo.rotateZ(Math.atan2(dy * 2, footLen));
  fGeo.translate(cx, footY, cz);
  parts.push(finalizePart(fGeo, goldCol, 0, true));

  parts.push(buildFromPositions(pos, goldCol, 0));
}

// Спільний хрещатий 12-кутний підмурок для lo (y = -2..1, без перекриття верхніх граней)
function addLoPlinth(parts) {
  const aM = 11.9; // зовнішній виліт бічних (кардинальних) веж
  const aC = 9.95; // зовнішній виліт кутових веж
  const yBot = -2.0;
  const yTop = 1.0;

  // 12 вершин хрещатого контуру проти годинникової стрілки при погляді з +Y (тобто для стін назовні)
  // Перевірка: на сегменті від (-aC, +aM) до (+aC, +aM): dx = +2aC, e1 = (+X), e2 = (+Y) → e1 × e2 = +Z (назовні!)
  const ring = [
    [-aC, aM], [aC, aM], [aC, aC],
    [aM, aC], [aM, -aC], [aC, -aC],
    [aC, -aM], [-aC, -aM], [-aC, -aC],
    [-aM, -aC], [-aM, aC], [-aC, aC],
  ];

  const pos = [];
  for (let i = 0; i < ring.length; i++) {
    const [x0, z0] = ring[i];
    const [x1, z1] = ring[(i + 1) % ring.length];
    pushQuad(pos, [x0, yBot, z0], [x1, yBot, z1], [x1, yTop, z1], [x0, yTop, z0]);
  }
  // Верхня кришка з 3 неперекривних прямокутників (+Y)
  pushQuad(pos, [-aC, yTop, aM], [aC, yTop, aM], [aC, yTop, -aM], [-aC, yTop, -aM]);
  pushQuad(pos, [aC, yTop, aC], [aM, yTop, aC], [aM, yTop, -aC], [aC, yTop, -aC]);
  pushQuad(pos, [-aM, yTop, aC], [-aC, yTop, aC], [-aC, yTop, -aC], [-aM, yTop, -aC]);

  parts.push(buildFromPositions(pos, makeWallColor(PALETTE.plinth, 1.0, -0.2, 0.8), 0));
}

// Вхідний ґанок (західний −Z головний, північний −X, південний +X) з колонами, фронтоном і дверима
function addPorch(parts, cx, cz, apothem, faceIdx, isMain, isHi, roofFactor) {
  const basis = makeFaceBasis(cx, cz, apothem, faceIdx, 0);
  const p = (u, v, d) => basis.pt(u, v, d);

  const pw = isMain ? 3.2 : 2.8;
  const hw = pw * 0.5;
  const pd = isMain ? 1.38 : 1.25;
  const yDeck = 0.98;
  const yEave = 4.05;
  const yRidge = 5.18;
  const dBack = -0.12;

  const trimCol = makeFlatColor(PALETTE.trim, 0.99);
  const roofCol = makeFlatColor(PALETTE.roof, roofFactor);
  const plinthCol = makeWallColor(PALETTE.plinth, 0.98, -0.2, 0.8);

  if (!isHi) {
    // lo: спрощений об'єм ґанку під двосхилим дахом (11 трик.)
    const wPos = [];
    const rPos = [];
    const dEnd = pd + 0.35;
    pushQuad(wPos, p(-hw, -2.0, dEnd), p(hw, -2.0, dEnd), p(hw, yEave, dEnd), p(-hw, yEave, dEnd)); // фронт
    pushQuad(wPos, p(hw, -2.0, dEnd), p(hw, -2.0, dBack), p(hw, yEave, dBack), p(hw, yEave, dEnd)); // правий бік
    pushQuad(wPos, p(-hw, -2.0, dBack), p(-hw, -2.0, dEnd), p(-hw, yEave, dEnd), p(-hw, yEave, dBack)); // лівий бік
    pushTri(wPos, p(-hw, yEave, dEnd), p(hw, yEave, dEnd), p(0, yRidge, dEnd)); // фронтон
    parts.push(buildFromPositions(wPos, trimCol, 0));

    pushQuad(rPos, p(hw + 0.14, yEave - 0.04, dEnd + 0.12), p(hw + 0.14, yEave - 0.04, dBack), p(0, yRidge + 0.06, dBack), p(0, yRidge + 0.06, dEnd + 0.12));
    pushQuad(rPos, p(-hw - 0.14, yEave - 0.04, dBack), p(-hw - 0.14, yEave - 0.04, dEnd + 0.12), p(0, yRidge + 0.06, dEnd + 0.12), p(0, yRidge + 0.06, dBack));
    parts.push(buildFromPositions(rPos, roofCol, 0));
    return;
  }

  // hi: майданчик цоколя (до y = -2) та 3 сходинки
  const basePos = [];
  pushLocalBox(basePos, basis, -hw, hw, -2.0, yDeck, dBack, pd, true, false);
  parts.push(buildFromPositions(basePos, plinthCol, 0));

  const stepPos = [];
  const stepW = hw * 0.78;
  const stepRun = 0.15;
  for (let s = 0; s < 3; s++) {
    const syTop = yDeck - (s + 1) * 0.30;
    const syBot = s === 2 ? -2.0 : syTop - 0.30;
    const sd0 = pd + s * stepRun;
    const sd1 = pd + (s + 1) * stepRun;
    pushLocalBox(stepPos, basis, -stepW, stepW, syBot, syTop, sd0, sd1, true, false);
  }
  parts.push(buildFromPositions(stepPos, makeFlatColor(PALETTE.step), 0));

  // 4 дерев'яні колони (2 передні + 2 пристінні) з базами й капітелями
  const colPositions = [
    [-hw + 0.24, pd - 0.22],
    [hw - 0.24, pd - 0.22],
    [-hw + 0.24, 0.24],
    [hw - 0.24, 0.24],
  ];
  const colTrimPos = [];
  const yColBot = yDeck + 0.16;
  const yColTop = yEave - 0.36;

  for (let i = 0; i < colPositions.length; i++) {
    const [cu, cd] = colPositions[i];
    const wp = basis.pt(cu, 0, cd);
    parts.push(makeLathePart([[0.115, yColBot], [0.098, yColTop]], 6, Math.PI / 6, wp[0], wp[2], trimCol, true));
    pushLocalBox(colTrimPos, basis, cu - 0.15, cu + 0.15, yDeck - 0.03, yColBot, cd - 0.15, cd + 0.15, false, false);
    pushLocalBox(colTrimPos, basis, cu - 0.15, cu + 0.15, yColTop, yColTop + 0.17, cd - 0.15, cd + 0.15, false, false);
  }

  // Антаблемент і трикутний фронтон
  pushLocalBox(colTrimPos, basis, -hw - 0.04, hw + 0.04, yColTop + 0.14, yEave, dBack, pd + 0.04, true, false);
  // Фронтон (перед + тил)
  pushTri(colTrimPos, p(-hw, yEave, pd + 0.02), p(hw, yEave, pd + 0.02), p(0, yRidge, pd + 0.02));
  pushTri(colTrimPos, p(hw, yEave, pd - 0.04), p(-hw, yEave, pd - 0.04), p(0, yRidge, pd - 0.04));
  parts.push(buildFromPositions(colTrimPos, trimCol, 0));

  // Зелений двосхилий дах ґанку зі звисами
  const roofPos = [];
  const rw = hw + 0.26;
  const rd1 = pd + 0.24;
  const rThick = 0.09;
  // Правий схил
  pushQuad(roofPos, p(rw, yEave - 0.06, rd1), p(rw, yEave - 0.06, dBack), p(0, yRidge + rThick, dBack), p(0, yRidge + rThick, rd1));
  pushQuad(roofPos, p(rw, yEave - 0.06 - rThick, dBack), p(rw, yEave - 0.06 - rThick, rd1), p(0, yRidge, rd1), p(0, yRidge, dBack));
  pushQuad(roofPos, p(rw, yEave - 0.06 - rThick, rd1), p(rw, yEave - 0.06, rd1), p(0, yRidge + rThick, rd1), p(0, yRidge, rd1));
  pushQuad(roofPos, p(rw, yEave - 0.06 - rThick, rd1), p(rw, yEave - 0.06 - rThick, dBack), p(rw, yEave - 0.06, dBack), p(rw, yEave - 0.06, rd1));
  // Лівий схил
  pushQuad(roofPos, p(-rw, yEave - 0.06, dBack), p(-rw, yEave - 0.06, rd1), p(0, yRidge + rThick, rd1), p(0, yRidge + rThick, dBack));
  pushQuad(roofPos, p(-rw, yEave - 0.06 - rThick, rd1), p(-rw, yEave - 0.06 - rThick, dBack), p(0, yRidge, dBack), p(0, yRidge, rd1));
  pushQuad(roofPos, p(-rw, yEave - 0.06, rd1), p(-rw, yEave - 0.06 - rThick, rd1), p(0, yRidge, rd1), p(0, yRidge + rThick, rd1));
  pushQuad(roofPos, p(-rw, yEave - 0.06 - rThick, dBack), p(-rw, yEave - 0.06 - rThick, rd1), p(-rw, yEave - 0.06, rd1), p(-rw, yEave - 0.06, dBack));
  parts.push(buildFromPositions(roofPos, roofCol, 0));

  // Заглиблені двостулкові дубові двері на стіні за ґанком
  const dw = isMain ? 0.82 : 0.72;
  const dh = 2.48;
  const dDoor = 0.04;
  const dFrame = 0.14;
  const dfPos = [];
  const ft = 0.11;
  pushLocalBox(dfPos, basis, -dw - ft, -dw, yDeck, yDeck + dh + ft, -0.025, dFrame, true, false);
  pushLocalBox(dfPos, basis, dw, dw + ft, yDeck, yDeck + dh + ft, -0.025, dFrame, true, false);
  pushLocalBox(dfPos, basis, -dw, dw, yDeck + dh, yDeck + dh + ft, -0.025, dFrame, true, false);
  parts.push(buildFromPositions(dfPos, trimCol, 0));

  const doorPos = [];
  pushQuad(doorPos, p(-dw, yDeck, dDoor), p(dw, yDeck, dDoor), p(dw, yDeck + dh, dDoor), p(-dw, yDeck + dh, dDoor));
  parts.push(buildFromPositions(doorPos, makeFlatColor(PALETTE.door), 0));

  const panelPos = [];
  const dPan = dDoor + 0.035;
  pushLocalBox(panelPos, basis, -dw + 0.12, -0.06, yDeck + 0.22, yDeck + dh - 0.22, dDoor, dPan, true, false);
  pushLocalBox(panelPos, basis, 0.06, dw - 0.12, yDeck + 0.22, yDeck + dh - 0.22, dDoor, dPan, true, false);
  parts.push(buildFromPositions(panelPos, makeFlatColor(PALETTE.doorPanel), 0));
}

// Збирання однієї багатоярусної восьмигранної вежі (зруб + заломи + баня + маківка + хрест)
function addTower(parts, spec, idx, isHi) {
  const {
    cx, cz, kind, plinthTop,
    a1, y1Top, z1Top,
    a2, y2Top, z2Top,
    a3, y3Top, domeBase, domeTop,
    neckTop, bulbTop, crossTop,
    exposedTier1, exposedTier2, exposedTier3, porchFace,
  } = spec;

  const isCentral = kind === 'central';
  const segsWall = isHi ? 8 : 4;
  const phiWall = Math.PI / segsWall;
  const apScale = isHi ? 1.0 : 0.965; // у lo 4-кутник трохи вужчий по кутах, щоб зберегти масу

  const wallFactor = TOWER_SHADE[idx];
  const roofFactor = ROOF_SHADE[idx];
  const wallTier1Col = makeWallColor(PALETTE.wall, wallFactor, 1.0, 3.3);
  const wallTier2Col = makeFlatColor(PALETTE.wall, wallFactor * 1.01);
  const wallTier3Col = makeFlatColor(PALETTE.wall, wallFactor * 1.02);
  const trimCol = makeFlatColor(PALETTE.trim, wallFactor);
  const roofCol = makeFlatColor(PALETTE.roof, roofFactor);
  const domeCol = makeFlatColor(PALETTE.dome, roofFactor);
  const goldBulbCol = makeFlatColor(PALETTE.goldBulb, roofFactor);

  // 1. Підмурок у hi (у lo спільний хрещатий підмурок будується окремо)
  if (isHi && !isCentral) {
    const rPlinth = apothemToRadius(a1 + 0.30, 8);
    const plinthCol = makeWallColor(PALETTE.plinth, wallFactor, -0.2, 0.85);
    parts.push(makeLathePart([[rPlinth, -2.0], [rPlinth, plinthTop]], 8, Math.PI / 8, cx, cz, plinthCol, true));
    parts.push(makeTopCap(rPlinth, plinthTop, 8, Math.PI / 8, cx, cz, plinthCol));
    // Карнизний злив цоколя
    parts.push(makeLathePart(
      [[rPlinth - 0.03, plinthTop - 0.14], [rPlinth + 0.10, plinthTop - 0.05], [rPlinth + 0.10, plinthTop + 0.02]],
      8, Math.PI / 8, cx, cz, makeFlatColor(PALETTE.step, wallFactor), true
    ));
  }

  // 2. Нижній ярус (зруб 1)
  const r1 = apothemToRadius(a1 * apScale, segsWall);
  const y1Start = isHi ? plinthTop - 0.08 : 0.92;
  parts.push(makeLathePart([[r1, y1Start], [r1, y1Top]], segsWall, phiWall, cx, cz, wallTier1Col, true));

  if (isHi) {
    // Горизонтальний поясок між нижнім і верхнім рядами вікон (для зовнішніх веж)
    if (!isCentral) {
      const yBelt = kind === 'cardinal' ? 5.25 : 4.85;
      parts.push(makeLathePart(
        [[r1 - 0.03, yBelt - 0.09], [r1 + 0.12, yBelt], [r1 - 0.03, yBelt + 0.09]],
        8, Math.PI / 8, cx, cz, trimCol, true
      ));
    }
    // Карниз першого ярусу
    const r1C = apothemToRadius(a1 + 0.28, 8);
    parts.push(makeLathePart(
      [[r1 - 0.03, y1Top - 0.06], [r1C, y1Top + 0.06], [r1C, y1Top + 0.30]],
      8, Math.PI / 8, cx, cz, trimCol, true
    ));
  }

  // 3. Перший залом (зелений похилий восьмискатний дах)
  const r2 = apothemToRadius(a2 * apScale, segsWall);
  const r1Roof = isHi ? apothemToRadius(a1 + 0.31, 8) : r1 * 1.04;
  const y1RoofBot = isHi ? y1Top + 0.30 : y1Top;
  if (isHi) {
    const rMid = r1Roof * 0.44 + r2 * 0.56;
    const yMid = y1RoofBot * 0.52 + z1Top * 0.48;
    parts.push(makeLathePart([[r1Roof, y1RoofBot], [rMid, yMid], [r2 - 0.04, z1Top]], 8, Math.PI / 8, cx, cz, roofCol, true));
  } else {
    parts.push(makeLathePart([[r1Roof, y1RoofBot], [r2 - 0.03, z1Top]], segsWall, phiWall, cx, cz, roofCol, true));
  }

  // 4. Другий ярус (восьмерик)
  parts.push(makeLathePart([[r2, z1Top - 0.04], [r2, y2Top]], segsWall, phiWall, cx, cz, wallTier2Col, true));

  if (isHi) {
    if (isCentral) {
      const yBelt2 = z1Top + 0.55;
      parts.push(makeLathePart(
        [[r2 - 0.03, yBelt2 - 0.08], [r2 + 0.11, yBelt2], [r2 - 0.03, yBelt2 + 0.08]],
        8, Math.PI / 8, cx, cz, trimCol, true
      ));
    }
    const r2C = apothemToRadius(a2 + 0.22, 8);
    parts.push(makeLathePart(
      [[r2 - 0.03, y2Top - 0.05], [r2C, y2Top + 0.05], [r2C, y2Top + 0.24]],
      8, Math.PI / 8, cx, cz, trimCol, true
    ));
  }

  // 5. Другий залом (зелений дах переходу до верхнього барабана)
  const r3 = apothemToRadius(a3 * apScale, segsWall);
  const r2Roof = isHi ? apothemToRadius(a2 + 0.25, 8) : r2 * 1.04;
  const y2RoofBot = isHi ? y2Top + 0.24 : y2Top;
  if (isHi) {
    const rMid2 = r2Roof * 0.45 + r3 * 0.55;
    const yMid2 = y2RoofBot * 0.52 + z2Top * 0.48;
    parts.push(makeLathePart([[r2Roof, y2RoofBot], [rMid2, yMid2], [r3 - 0.04, z2Top]], 8, Math.PI / 8, cx, cz, roofCol, true));
  } else {
    parts.push(makeLathePart([[r2Roof, y2RoofBot], [r3 - 0.03, z2Top]], segsWall, phiWall, cx, cz, roofCol, true));
  }

  // 6. Третій (верхній) ярус-барабан
  parts.push(makeLathePart([[r3, z2Top - 0.04], [r3, y3Top]], segsWall, phiWall, cx, cz, wallTier3Col, true));

  if (isHi) {
    const r3C = apothemToRadius(a3 + 0.18, 8);
    parts.push(makeLathePart(
      [[r3 - 0.03, y3Top - 0.04], [r3C, y3Top + 0.04], [r3C, y3Top + 0.20]],
      8, Math.PI / 8, cx, cz, trimCol, true
    ));
    if (isCentral) {
      // Третій залом-комірець центральної вежі перед великою банею
      parts.push(makeLathePart(
        [[r3C + 0.02, y3Top + 0.20], [apothemToRadius(a3 * 0.85, 8), domeBase]],
        8, Math.PI / 8, cx, cz, roofCol, true
      ));
    }
  }

  // 7. Грушоподібна барокова баня через THREE.LatheGeometry
  const domeR = isCentral ? a3 * 0.93 : a3 * 1.02;
  const domeH = domeTop - domeBase;
  const domeSegs = isHi
    ? (isCentral ? 12 : kind === 'cardinal' ? 10 : 8)
    : (isCentral ? 6 : 4);
  const domePhi = Math.PI / domeSegs;

  if (isHi) {
    const domeProfile = [
      [domeR * 0.98, domeBase],
      [domeR * 1.13, domeBase + domeH * 0.24],
      [domeR * 1.05, domeBase + domeH * 0.48],
      [domeR * 0.72, domeBase + domeH * 0.74],
      [domeR * 0.40, domeBase + domeH * 0.91],
      [domeR * 0.26, domeTop],
    ];
    parts.push(makeLathePart(domeProfile, domeSegs, domePhi, cx, cz, domeCol, false));

    // Світлий підбанник (ліхтарик) + позолочена маківка з яблуком
    const neckSegs = isCentral ? 10 : 8;
    parts.push(makeLathePart(
      [[domeR * 0.25, domeTop - 0.04], [domeR * 0.23, neckTop]],
      neckSegs, Math.PI / neckSegs, cx, cz, wallTier3Col, true
    ));

    const bulbH = bulbTop - neckTop;
    const bulbProfile = [
      [domeR * 0.22, neckTop - 0.02],
      [domeR * 0.34, neckTop + bulbH * 0.28],
      [domeR * 0.23, neckTop + bulbH * 0.56],
      [domeR * 0.11, neckTop + bulbH * 0.78],
      [0.0, bulbTop],
    ];
    parts.push(makeLathePart(bulbProfile, neckSegs, Math.PI / neckSegs, cx, cz, goldBulbCol, false));
  } else {
    // lo: грушоподібна баня через LatheGeometry (полюс r=0 очищується в finalizePart)
    const domeLoProfile = [
      [domeR * 1.00, y3Top],
      [domeR * 1.12, y3Top + (domeTop - y3Top) * 0.36],
      [0.0, neckTop + 0.15],
    ];
    parts.push(makeLathePart(domeLoProfile, domeSegs, domePhi, cx, cz, domeCol, true));

    // Позолочена маківка (тригранна піраміда = 3 трик.)
    const bulbProfileLo = [[domeR * 0.28, neckTop], [0.0, bulbTop]];
    parts.push(makeLathePart(bulbProfileLo, 3, 0, cx, cz, goldBulbCol, true));
  }

  // 8. Позолочений хрест
  addCross(parts, cx, cz, bulbTop - 0.05, crossTop - bulbTop + 0.05, isHi, isCentral);

  // 9. Вікна на зовнішніх гранях (у hi — два ряди на нижньому ярусі + зменшені на верхніх ярусах)
  const wAp1 = a1 * apScale;
  const wAp2 = a2 * apScale;
  const wAp3 = a3 * apScale;

  if (isHi) {
    // Нижній ярус: нижні високі вікна + верхні менші (оптичне скорочення Погрібняка)
    const yLo = kind === 'cardinal' ? 3.25 : 3.05;
    const yHi = kind === 'cardinal' ? 7.15 : 6.40;
    const wLo = kind === 'cardinal' ? 1.02 : 0.90;
    const hLo = kind === 'cardinal' ? 2.00 : 1.78;
    const wHi = kind === 'cardinal' ? 0.88 : 0.78;
    const hHi = kind === 'cardinal' ? 1.56 : 1.38;

    for (let i = 0; i < exposedTier1.length; i++) {
      const f = exposedTier1[i];
      if (f === porchFace) {
        // Над дахом ґанку — лише верхнє вікно
        addWindow(parts, cx, cz, wAp1, f, yHi, wHi, hHi, true, 'tier1_vert', trimCol);
      } else {
        addWindow(parts, cx, cz, wAp1, f, yLo, wLo, hLo, true, 'tier1_cross', trimCol);
        addWindow(parts, cx, cz, wAp1, f, yHi, wHi, hHi, true, 'tier1_vert', trimCol);
      }
    }

    // Другий ярус
    const yW2 = isCentral ? z1Top + 2.85 : (z1Top + y2Top) * 0.5;
    const w2 = isCentral ? 0.84 : kind === 'cardinal' ? 0.76 : 0.68;
    const h2 = isCentral ? 1.48 : kind === 'cardinal' ? 1.32 : 1.16;
    const style2 = isCentral ? 'tier2_vert' : 'tier3';
    for (let i = 0; i < exposedTier2.length; i++) {
      addWindow(parts, cx, cz, wAp2, exposedTier2[i], yW2, w2, h2, true, style2, trimCol);
    }

    // Третій ярус (найменші вікна для посилення відчуття висоти)
    const yW3 = (z2Top + y3Top) * 0.5;
    const w3 = isCentral ? 0.64 : kind === 'cardinal' ? 0.56 : 0.50;
    const h3 = isCentral ? 1.06 : kind === 'cardinal' ? 0.92 : 0.82;
    for (let i = 0; i < exposedTier3.length; i++) {
      addWindow(parts, cx, cz, wAp3, exposedTier3[i], yW3, w3, h3, true, 'tier3', trimCol);
    }
  } else {
    // lo: плоскі темні прямокутники, винесені на 0.04 м (тільки відкриті кардинальні грані)
    const yLo = kind === 'cardinal' ? 6.9 : 4.6;
    const loTier1Faces = spec.loFaces1 || [];
    for (let i = 0; i < loTier1Faces.length; i++) {
      addWindow(parts, cx, cz, wAp1, loTier1Faces[i], yLo, 0.95, 1.85, false, '', trimCol);
    }
    const yW2 = isCentral ? z1Top + 3.2 : (z1Top + y2Top) * 0.5;
    const loTier2Faces = spec.loFaces2 || [];
    for (let i = 0; i < loTier2Faces.length; i++) {
      addWindow(parts, cx, cz, wAp2, loTier2Faces[i], yW2, 0.78, 1.35, false, '', trimCol);
    }
  }

  // 10. Вхідний ґанок (для західної, північної й південної веж)
  if (porchFace !== null) {
    addPorch(parts, cx, cz, wAp1, porchFace, porchFace === 4, isHi, roofFactor);
  }
}

// Опис 9 веж у плані 3×3 (центр — 1, кардинальні — 4, кутові — 4)
// Індекси граней восьмигранника: 0 = +Z (схід/вівтар), 2 = +X (південь), 4 = −Z (захід/головний фасад), 6 = −X (північ)
const TOWERS = [
  // 0: Центральна вежа (найвища, 35.0 м із хрестом)
  {
    cx: 0, cz: 0, kind: 'central', plinthTop: 1.00,
    a1: 5.40, y1Top: 11.00, z1Top: 14.30,
    a2: 3.90, y2Top: 19.30, z2Top: 21.80,
    a3: 2.78, y3Top: 25.00, domeBase: 26.20, domeTop: 30.10,
    neckTop: 30.90, bulbTop: 32.30, crossTop: 35.00,
    exposedTier1: [],
    exposedTier2: [0, 1, 2, 3, 4, 5, 6, 7],
    exposedTier3: [0, 2, 4, 6],
    loFaces1: [],
    loFaces2: [0, 2, 4, 6],
    porchFace: null,
  },
  // 1: Західна вежа (головний фасад дивиться в −Z, 28.5 м)
  {
    cx: 0, cz: -7.30, kind: 'cardinal', plinthTop: 1.04,
    a1: 4.40, y1Top: 9.40, z1Top: 12.20,
    a2: 3.05, y2Top: 16.40, z2Top: 18.50,
    a3: 2.12, y3Top: 20.90, domeBase: 21.10, domeTop: 24.40,
    neckTop: 25.00, bulbTop: 26.20, crossTop: 28.50,
    exposedTier1: [3, 4, 5],
    exposedTier2: [3, 4, 5],
    exposedTier3: [3, 4, 5],
    loFaces1: [4],
    loFaces2: [4, 2, 6],
    porchFace: 4,
  },
  // 2: Східна вівтарна вежа (+Z, 28.5 м)
  {
    cx: 0, cz: 7.30, kind: 'cardinal', plinthTop: 1.04,
    a1: 4.40, y1Top: 9.40, z1Top: 12.20,
    a2: 3.05, y2Top: 16.40, z2Top: 18.50,
    a3: 2.12, y3Top: 20.90, domeBase: 21.10, domeTop: 24.40,
    neckTop: 25.00, bulbTop: 26.20, crossTop: 28.50,
    exposedTier1: [7, 0, 1],
    exposedTier2: [7, 0, 1],
    exposedTier3: [7, 0, 1],
    loFaces1: [0],
    loFaces2: [0, 2, 6],
    porchFace: null,
  },
  // 3: Південна вежа (+X, 28.5 м)
  {
    cx: 7.30, cz: 0, kind: 'cardinal', plinthTop: 1.04,
    a1: 4.40, y1Top: 9.40, z1Top: 12.20,
    a2: 3.05, y2Top: 16.40, z2Top: 18.50,
    a3: 2.12, y3Top: 20.90, domeBase: 21.10, domeTop: 24.40,
    neckTop: 25.00, bulbTop: 26.20, crossTop: 28.50,
    exposedTier1: [1, 2, 3],
    exposedTier2: [1, 2, 3],
    exposedTier3: [1, 2, 3],
    loFaces1: [2],
    loFaces2: [2, 0, 4],
    porchFace: 2,
  },
  // 4: Північна вежа (−X, 28.5 м)
  {
    cx: -7.30, cz: 0, kind: 'cardinal', plinthTop: 1.04,
    a1: 4.40, y1Top: 9.40, z1Top: 12.20,
    a2: 3.05, y2Top: 16.40, z2Top: 18.50,
    a3: 2.12, y3Top: 20.90, domeBase: 21.10, domeTop: 24.40,
    neckTop: 25.00, bulbTop: 26.20, crossTop: 28.50,
    exposedTier1: [5, 6, 7],
    exposedTier2: [5, 6, 7],
    exposedTier3: [5, 6, 7],
    loFaces1: [6],
    loFaces2: [6, 0, 4],
    porchFace: 6,
  },
  // 5: Південно-західна кутова вежа (+X, −Z, 24.0 м)
  {
    cx: 6.20, cz: -6.20, kind: 'corner', plinthTop: 0.96,
    a1: 3.70, y1Top: 8.20, z1Top: 10.60,
    a2: 2.55, y2Top: 14.20, z2Top: 16.00,
    a3: 1.75, y3Top: 17.80, domeBase: 18.00, domeTop: 20.60,
    neckTop: 21.10, bulbTop: 22.10, crossTop: 24.00,
    exposedTier1: [2, 3, 4],
    exposedTier2: [2, 3, 4],
    exposedTier3: [3],
    loFaces1: [2, 4],
    loFaces2: [],
    porchFace: null,
  },
  // 6: Північно-західна кутова вежа (−X, −Z, 24.0 м)
  {
    cx: -6.20, cz: -6.20, kind: 'corner', plinthTop: 0.96,
    a1: 3.70, y1Top: 8.20, z1Top: 10.60,
    a2: 2.55, y2Top: 14.20, z2Top: 16.00,
    a3: 1.75, y3Top: 17.80, domeBase: 18.00, domeTop: 20.60,
    neckTop: 21.10, bulbTop: 22.10, crossTop: 24.00,
    exposedTier1: [4, 5, 6],
    exposedTier2: [4, 5, 6],
    exposedTier3: [5],
    loFaces1: [4, 6],
    loFaces2: [],
    porchFace: null,
  },
  // 7: Південно-східна кутова вежа (+X, +Z, 24.0 м)
  {
    cx: 6.20, cz: 6.20, kind: 'corner', plinthTop: 0.96,
    a1: 3.70, y1Top: 8.20, z1Top: 10.60,
    a2: 2.55, y2Top: 14.20, z2Top: 16.00,
    a3: 1.75, y3Top: 17.80, domeBase: 18.00, domeTop: 20.60,
    neckTop: 21.10, bulbTop: 22.10, crossTop: 24.00,
    exposedTier1: [0, 1, 2],
    exposedTier2: [0, 1, 2],
    exposedTier3: [1],
    loFaces1: [0, 2],
    loFaces2: [],
    porchFace: null,
  },
  // 8: Північно-східна кутова вежа (−X, +Z, 24.0 м)
  {
    cx: -6.20, cz: 6.20, kind: 'corner', plinthTop: 0.96,
    a1: 3.70, y1Top: 8.20, z1Top: 10.60,
    a2: 2.55, y2Top: 14.20, z2Top: 16.00,
    a3: 1.75, y3Top: 17.80, domeBase: 18.00, domeTop: 20.60,
    neckTop: 21.10, bulbTop: 22.10, crossTop: 24.00,
    exposedTier1: [6, 7, 0],
    exposedTier2: [6, 7, 0],
    exposedTier3: [7],
    loFaces1: [6, 0],
    loFaces2: [],
    porchFace: null,
  },
];

export function build(detail = 'hi') {
  const isHi = detail !== 'lo';
  const parts = [];

  if (!isHi) {
    addLoPlinth(parts);
  }

  for (let i = 0; i < TOWERS.length; i++) {
    addTower(parts, TOWERS[i], i, isHi);
  }

  const merged = mergeGeometries(parts, false);
  for (let i = 0; i < parts.length; i++) {
    parts[i].dispose();
  }
  if (!merged) {
    throw new Error('samar_cathedral: mergeGeometries failed');
  }

  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/*
 * З чого взято пропорції та що спрощено:
 * 1. Історична основа: Свято-Троїцький собор у м. Самар (колишній Новомосковськ;
 *    перейменовано Постановою ВРУ № 3984-IX від 19.09.2024, чинною з 26.09.2024).
 *    Первісна споруда 1775–1778 рр. народного майстра Якима Погрібняка без залізних
 *    цвяхів; цегляний підмурок підведено 1830–1831; перебрано зі збереженням
 *    9-верхої форми 1887–1888 рр. (арх. Е. Харманський, майстер О. Пахучий).
 * 2. Пропорції плану й висот: план 3×3 з 9 восьмигранних зрубів (прибл. 27×26 м із
 *    ґанками, площа забудови ~512 м² за даними ВУЕ та nv.ua). Пірамідальна ієрархія
 *    верхів: центральна вежа 35,0 м (із хрестом; баня до 30,1 м), чотири бічні
 *    кардинальні — 28,5 м, чотири кутові — 24,0 м. Вертикальне зменшення вікон від
 *    нижнього ярусу до верхніх відтворює оптичний прийом Я. Погрібняка.
 * 3. Спрощення для бюджету трикутників (hi = 8 710 трик. ≤ 9 000; lo = 683 трик. ≤ 700):
 *    - вертикальні стіни ярусів (як після перебудови 1888 р.), без окремих дощок шалівки
 *      й різьбленого декору наличників;
 *    - вхідні ґанки на західній (−Z), північній (−X) і південній (+X) сторонах подано
 *      узагальненими дерев'яними колонами, фронтонами й 3 сходинками без балясин;
 *    - у lo-версії 9 веж зберегли точну 3-ярусну пірамідальну масу, грушоподібні бані,
 *      позолочені маківки, хрести й ґанки, але восьмерики спрощено до 4-гранних призм,
 *      а вікна — до 28 плоских темних прямокутників із виносом 0,04 м;
 *    - дерев'яну дзвіницю 1830–1831 рр., що стоїть окремо із заходу, не включено
 *      (модель охоплює сам собор).
 */
