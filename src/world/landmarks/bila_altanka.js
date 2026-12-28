import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const INFO = {
  id: 'bila_altanka',
  name: {
    uk: 'Біла альтанка',
    en: 'White Arbor',
    de: 'Weiße Laube',
  },
  footprint: [21, 18],
  height: 9,
};

const DEG = Math.PI / 180;

// Координати плану: центр кола (0, 0, 0), головний панорамний фасад дуги дивиться в -Z.
const R_COL = 5.55;
const COL_COUNT = 8;
const COL_ARC_HALF = 100 * DEG;
const BEAM_ARC_HALF = 107.5 * DEG;
const WALL_ARC_HALF = 114 * DEG;
const SLOPE_ARC_HALF = 124 * DEG;

// Базова sRGB-палітра (переводиться в лінійний RGB у буфері вершин).
const PALETTE = {
  plaster: [0.935, 0.92, 0.89],
  roof: [0.47, 0.505, 0.54],
  graniteLight: [0.60, 0.57, 0.545],
  graniteMid: [0.53, 0.50, 0.48],
  graniteDark: [0.45, 0.425, 0.41],
  wallStone: [0.55, 0.53, 0.49],
  goldBand: [0.77, 0.62, 0.29],
  iron: [0.18, 0.20, 0.195],
  grassTop: [0.37, 0.445, 0.24],
  grassBot: [0.26, 0.305, 0.175],
  lampGlow: [1.0, 0.88, 0.62],
};

function srgbToLinear(c) {
  const v = Math.max(0, Math.min(1, c));
  return v <= 0.04045 ? v / 12.92 : Math.pow((v + 0.055) / 1.055, 2.4);
}

function linearColor(srgb, scale = 1.0) {
  return [
    srgbToLinear(srgb[0] * scale),
    srgbToLinear(srgb[1] * scale),
    srgbToLinear(srgb[2] * scale),
  ];
}

function lerpLinearColor(srgbA, srgbB, t, scale = 1.0) {
  const u = Math.max(0, Math.min(1, t));
  return [
    srgbToLinear((srgbA[0] + (srgbB[0] - srgbA[0]) * u) * scale),
    srgbToLinear((srgbA[1] + (srgbB[1] - srgbA[1]) * u) * scale),
    srgbToLinear((srgbA[2] + (srgbB[2] - srgbA[2]) * u) * scale),
  ];
}

function dirtScale(y, yBase, height = 0.72, darken = 0.08) {
  const t = Math.max(0, Math.min(1, (y - yBase) / height));
  return 1.0 - darken * (1.0 - t);
}

function makeBufferGeom(pos, norm, col, glow) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setAttribute('glow', new THREE.Float32BufferAttribute(glow, 1));
  return g;
}

function pushTri(pos, norm, col, glow, a, b, c, na, nb, nc, ca, cb, cc, gl) {
  pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  norm.push(na[0], na[1], na[2], nb[0], nb[1], nb[2], nc[0], nc[1], nc[2]);
  col.push(ca[0], ca[1], ca[2], cb[0], cb[1], cb[2], cc[0], cc[1], cc[2]);
  glow.push(gl, gl, gl);
}

// Перетворення стандартної геометрії Three.js на non-indexed із 4 однаковими атрибутами.
function toStandardPart(geom, colorFn, glowVal = 0) {
  const g = geom.index ? geom.toNonIndexed() : geom;
  if (geom.index) geom.dispose();
  if (!g.getAttribute('normal')) g.computeVertexNormals();
  if (g.getAttribute('uv')) g.deleteAttribute('uv');

  const posAttr = g.getAttribute('position');
  const normAttr = g.getAttribute('normal');
  const count = posAttr.count;
  const colors = new Float32Array(count * 3);
  const glows = new Float32Array(count);

  for (let i = 0; i < count; i++) {
    const x = posAttr.getX(i);
    const y = posAttr.getY(i);
    const z = posAttr.getZ(i);
    const nx = normAttr.getX(i);
    const ny = normAttr.getY(i);
    const nz = normAttr.getZ(i);
    const c = colorFn(x, y, z, nx, ny, nz);
    colors[i * 3] = c[0];
    colors[i * 3 + 1] = c[1];
    colors[i * 3 + 2] = c[2];
    glows[i] = glowVal;
  }

  g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  g.setAttribute('glow', new THREE.BufferAttribute(glows, 1));
  return g;
}

// Розміщений паралелепіпед у локальній системі кута θ (локальна -Z дивиться радіально назовні).
function makeRadialBox(w, h, d, r, yCenter, theta, colorFn, glowVal = 0, tiltX = 0) {
  const box = new THREE.BoxGeometry(w, h, d);
  if (tiltX !== 0) box.rotateX(tiltX);
  box.translate(0, yCenter, -r);
  if (theta !== 0) box.rotateY(-theta);
  return toStandardPart(box, colorFn, glowVal);
}

// Замкнений CCW-профіль у площині (dr, y), протягнутий по дузі від startAngle до endAngle навколо -Z.
function buildArcSweep(profile, rCenter, startAngle, endAngle, arcSegs, edgeStyleFn, capStyleFn) {
  const pos = [];
  const norm = [];
  const col = [];
  const glow = [];
  const nPts = profile.length;

  for (let s = 0; s < arcSegs; s++) {
    const a0 = startAngle + ((endAngle - startAngle) * s) / arcSegs;
    const a1 = startAngle + ((endAngle - startAngle) * (s + 1)) / arcSegs;
    const sin0 = Math.sin(a0);
    const cos0 = Math.cos(a0);
    const sin1 = Math.sin(a1);
    const cos1 = Math.cos(a1);

    for (let k = 0; k < nPts; k++) {
      const [dr0, y0] = profile[k];
      const [dr1, y1] = profile[(k + 1) % nPts];
      const ddr = dr1 - dr0;
      const dy = y1 - y0;
      const len = Math.hypot(ddr, dy);
      if (len < 1e-6) continue;

      const nr = dy / len;
      const ny = -ddr / len;
      const r0 = rCenter + dr0;
      const r1 = rCenter + dr1;

      const v00 = [r0 * sin0, y0, -r0 * cos0];
      const v01 = [r1 * sin0, y1, -r1 * cos0];
      const v11 = [r1 * sin1, y1, -r1 * cos1];
      const v10 = [r0 * sin1, y0, -r0 * cos1];

      const n0 = [nr * sin0, ny, -nr * cos0];
      const n1 = [nr * sin1, ny, -nr * cos1];

      const style = edgeStyleFn(k, dr0, y0, dr1, y1, nr, ny, s, arcSegs);
      const gl = style.glow || 0;

      pushTri(pos, norm, col, glow, v00, v01, v11, n0, n0, n1, style.c0, style.c1, style.c1, gl);
      pushTri(pos, norm, col, glow, v00, v11, v10, n0, n1, n1, style.c0, style.c1, style.c0, gl);
    }
  }

  // Торцеві заглушки з перевіркою CCW-обходу в (dr, y).
  const contour = profile.map(([dr, y]) => new THREE.Vector2(dr, y));
  const faces = THREE.ShapeUtils.triangulateShape(contour, []);
  const nEnd = [Math.cos(endAngle), 0, Math.sin(endAngle)];
  const nStart = [-Math.cos(startAngle), 0, -Math.sin(startAngle)];
  const sinE = Math.sin(endAngle);
  const cosE = Math.cos(endAngle);
  const sinS = Math.sin(startAngle);
  const cosS = Math.cos(startAngle);

  for (let f = 0; f < faces.length; f++) {
    let [ia, ib, ic] = faces[f];
    const pA = profile[ia];
    const pB = profile[ib];
    const pC = profile[ic];
    const area2 = (pB[0] - pA[0]) * (pC[1] - pA[1]) - (pB[1] - pA[1]) * (pC[0] - pA[0]);
    if (area2 < 0) {
      const tmp = ib;
      ib = ic;
      ic = tmp;
    }

    const a = profile[ia];
    const b = profile[ib];
    const c = profile[ic];
    const ra = rCenter + a[0];
    const rb = rCenter + b[0];
    const rc = rCenter + c[0];

    const ca = capStyleFn(a[0], a[1]);
    const cb = capStyleFn(b[0], b[1]);
    const cc = capStyleFn(c[0], c[1]);
    const gl = ca.glow || 0;

    // Кінець дуги (нормаль +t_hat): CCW (a, b, c).
    pushTri(
      pos,
      norm,
      col,
      glow,
      [ra * sinE, a[1], -ra * cosE],
      [rb * sinE, b[1], -rb * cosE],
      [rc * sinE, c[1], -rc * cosE],
      nEnd,
      nEnd,
      nEnd,
      ca.c,
      cb.c,
      cc.c,
      gl
    );

    // Початок дуги (нормаль -t_hat): зворотний порядок (a, c, b).
    pushTri(
      pos,
      norm,
      col,
      glow,
      [ra * sinS, a[1], -ra * cosS],
      [rc * sinS, c[1], -rc * cosS],
      [rb * sinS, b[1], -rb * cosS],
      nStart,
      nStart,
      nStart,
      ca.c,
      cc.c,
      cb.c,
      gl
    );
  }

  return makeBufferGeom(pos, norm, col, glow);
}

// Круглий ступінчастий подіум із гострими ребрами сходинок і цоколем до y = -2.
function buildSteppedPodium(isHi) {
  const segs = isHi ? 32 : 12;
  const segments = isHi
    ? [
        // [r0, y0, r1, y1, srgb0, scale0, srgb1, scale1]
        [7.50, -2.00, 7.50, 0.00, PALETTE.wallStone, 0.88, PALETTE.wallStone, 0.96],
        [7.50, 0.00, 7.50, 0.18, PALETTE.graniteMid, 0.92, PALETTE.graniteMid, 0.96],
        [7.50, 0.18, 7.15, 0.18, PALETTE.graniteLight, 0.98, PALETTE.graniteLight, 0.99],
        [7.15, 0.18, 7.15, 0.36, PALETTE.graniteMid, 0.95, PALETTE.graniteMid, 0.98],
        [7.15, 0.36, 6.80, 0.36, PALETTE.graniteLight, 1.00, PALETTE.graniteLight, 1.00],
        [6.80, 0.36, 6.80, 0.54, PALETTE.graniteMid, 0.96, PALETTE.graniteMid, 0.99],
        [6.80, 0.54, 6.45, 0.54, PALETTE.graniteLight, 1.01, PALETTE.graniteLight, 1.01],
        [6.45, 0.54, 6.45, 0.72, PALETTE.graniteMid, 0.98, PALETTE.graniteMid, 1.01],
        [6.45, 0.72, 2.35, 0.72, PALETTE.graniteLight, 1.02, PALETTE.graniteLight, 0.99],
        [2.35, 0.72, 1.90, 0.72, PALETTE.graniteDark, 0.98, PALETTE.graniteDark, 0.98],
        [1.90, 0.72, 0.00, 0.72, PALETTE.graniteLight, 1.04, PALETTE.graniteLight, 1.04],
      ]
    : [
        [7.50, -2.00, 7.50, 0.36, PALETTE.wallStone, 0.89, PALETTE.graniteMid, 0.97],
        [7.50, 0.36, 6.45, 0.36, PALETTE.graniteLight, 0.99, PALETTE.graniteLight, 0.99],
        [6.45, 0.36, 6.45, 0.72, PALETTE.graniteMid, 0.97, PALETTE.graniteMid, 1.00],
        [6.45, 0.72, 0.00, 0.72, PALETTE.graniteLight, 1.01, PALETTE.graniteLight, 1.01],
      ];

  const pos = [];
  const norm = [];
  const col = [];
  const glow = [];

  for (let s = 0; s < segs; s++) {
    const a0 = (Math.PI * 2 * s) / segs;
    const a1 = (Math.PI * 2 * (s + 1)) / segs;
    const sin0 = Math.sin(a0);
    const cos0 = Math.cos(a0);
    const sin1 = Math.sin(a1);
    const cos1 = Math.cos(a1);

    for (let k = 0; k < segments.length; k++) {
      const [r0, y0, r1, y1, srgb0, sc0, srgb1, sc1] = segments[k];
      const dr = r1 - r0;
      const dy = y1 - y0;
      const len = Math.hypot(dr, dy);
      if (len < 1e-6) continue;

      const nr = dy / len;
      const ny = -dr / len;
      const n0 = [nr * sin0, ny, -nr * cos0];
      const n1 = [nr * sin1, ny, -nr * cos1];

      const v00 = [r0 * sin0, y0, -r0 * cos0];
      const v01 = [r1 * sin0, y1, -r1 * cos0];
      const v10 = [r0 * sin1, y0, -r0 * cos1];
      const v11 = [r1 * sin1, y1, -r1 * cos1];

      const c0 = linearColor(srgb0, sc0);
      const c1 = linearColor(srgb1, sc1);

      if (r1 < 1e-5) {
        pushTri(pos, norm, col, glow, v00, v01, v10, n0, [0, 1, 0], n1, c0, c1, c0, 0);
      } else {
        pushTri(pos, norm, col, glow, v00, v01, v11, n0, n0, n1, c0, c1, c1, 0);
        pushTri(pos, norm, col, glow, v00, v11, v10, n0, n1, n1, c0, c1, c0, 0);
      }
    }
  }

  return makeBufferGeom(pos, norm, col, glow);
}

// Підковоподібний стилобат під 8 колонами.
function buildStylobate(isHi) {
  const profile = isHi
    ? [
        [-0.62, 0.68],
        [0.62, 0.68],
        [0.62, 0.84],
        [0.56, 0.87],
        [0.56, 1.12],
        [0.61, 1.14],
        [0.61, 1.20],
        [-0.61, 1.20],
        [-0.61, 1.14],
        [-0.56, 1.12],
        [-0.56, 0.87],
        [-0.62, 0.84],
      ]
    : [
        [-0.60, 0.68],
        [0.60, 0.68],
        [0.60, 1.20],
        [-0.60, 1.20],
      ];

  const baseTone = 0.975;
  return buildArcSweep(
    profile,
    R_COL,
    -BEAM_ARC_HALF,
    BEAM_ARC_HALF,
    isHi ? 32 : 8,
    (_k, _dr0, y0, _dr1, y1, _nr, ny) => {
      const topTone = ny > 0.7 ? 1.02 : 1.0;
      return {
        c0: linearColor(PALETTE.plaster, baseTone * topTone * dirtScale(y0, 0.72, 0.36, 0.08)),
        c1: linearColor(PALETTE.plaster, baseTone * topTone * dirtScale(y1, 0.72, 0.36, 0.08)),
        glow: 0,
      };
    },
    (_dr, y) => ({
      c: linearColor(PALETTE.plaster, baseTone * dirtScale(y, 0.72, 0.36, 0.08)),
      glow: 0,
    })
  );
}

// 8 доричних колон через THREE.LatheGeometry (база, стовбур з ентазисом, капітель із намистинним пояском) + плінт і абака.
function buildColumns(isHi, parts) {
  const radialSegs = isHi ? 14 : 6;
  const basePts = [
    new THREE.Vector2(0.45, 1.34),
    new THREE.Vector2(0.44, 1.44),
    new THREE.Vector2(0.40, 1.54),
    new THREE.Vector2(0.36, 1.62),
  ];
  const shaftPtsHi = [
    new THREE.Vector2(0.360, 1.62),
    new THREE.Vector2(0.358, 2.82),
    new THREE.Vector2(0.345, 4.02),
    new THREE.Vector2(0.325, 5.22),
    new THREE.Vector2(0.300, 6.42),
  ];
  const capPtsHi = [
    new THREE.Vector2(0.300, 6.42),
    new THREE.Vector2(0.332, 6.46),
    new THREE.Vector2(0.308, 6.51),
    new THREE.Vector2(0.345, 6.62),
    new THREE.Vector2(0.435, 6.78),
  ];
  const shaftPtsLo = [
    new THREE.Vector2(0.36, 1.16),
    new THREE.Vector2(0.30, 6.78),
  ];

  for (let i = 0; i < COL_COUNT; i++) {
    const theta = -COL_ARC_HALF + (2 * COL_ARC_HALF * i) / (COL_COUNT - 1);
    const cx = R_COL * Math.sin(theta);
    const cz = -R_COL * Math.cos(theta);
    // Детермінований відтінок кожної колони в межах ±3.5 %.
    const colTone = 1.0 + Math.sin(i * 2.17 + 0.5) * 0.035;

    const colColorFn = (_x, y, _z, _nx, ny) => {
      const shade = ny < -0.5 ? 0.96 : 1.0;
      return linearColor(PALETTE.plaster, colTone * shade * dirtScale(y, 1.20, 0.78, 0.08));
    };

    if (isHi) {
      // Квадратний плінт (входить на 0.04 м у стилобат).
      parts.push(makeRadialBox(0.94, 0.18, 0.94, R_COL, 1.25, theta, colColorFn, 0));

      // База колони.
      const baseGeom = new THREE.LatheGeometry(basePts, radialSegs);
      baseGeom.translate(cx, 0, cz);
      parts.push(toStandardPart(baseGeom, colColorFn, 0));

      // Стовбур з ентазисом.
      const shaftGeom = new THREE.LatheGeometry(shaftPtsHi, radialSegs);
      shaftGeom.translate(cx, 0, cz);
      parts.push(toStandardPart(shaftGeom, colColorFn, 0));

      // Шийка з намистинним пояском і доричний ехін.
      const capGeom = new THREE.LatheGeometry(capPtsHi, radialSegs);
      capGeom.translate(cx, 0, cz);
      parts.push(toStandardPart(capGeom, colColorFn, 0));

      // Квадратна абака (входить на 0.04 м в архітрав).
      parts.push(makeRadialBox(0.92, 0.21, 0.92, R_COL, 6.885, theta, colColorFn, 0));
    } else {
      const shaftGeom = new THREE.LatheGeometry(shaftPtsLo, radialSegs);
      shaftGeom.translate(cx, 0, cz);
      parts.push(toStandardPart(shaftGeom, colColorFn, 0));
      parts.push(makeRadialBox(0.90, 0.28, 0.90, R_COL, 6.85, theta, colColorFn, 0));
    }
  }
}

// Антаблемент (архітрав, фриз, карниз великого виносу), атик і покрівля (вершина рівно y = 9.00 м).
function buildEntablature(isHi) {
  const profile = isHi
    ? [
        [-0.52, 6.95],
        [0.52, 6.95],
        [0.52, 7.34],
        [0.57, 7.40],
        [0.50, 7.40],
        [0.50, 7.96],
        [0.60, 8.04],
        [0.85, 8.14],
        [0.85, 8.36],
        [0.50, 8.42],
        [0.50, 8.86],
        [0.57, 8.90],
        [0.57, 8.96],
        [0.00, 9.00],
        [-0.57, 8.96],
        [-0.57, 8.90],
        [-0.50, 8.86],
        [-0.50, 8.42],
        [-0.85, 8.36],
        [-0.85, 8.14],
        [-0.60, 8.04],
        [-0.50, 7.96],
        [-0.50, 7.40],
        [-0.57, 7.40],
        [-0.52, 7.34],
      ]
    : [
        [-0.52, 6.95],
        [0.52, 6.95],
        [0.84, 8.15],
        [0.84, 8.40],
        [0.54, 9.00],
        [-0.54, 9.00],
        [-0.84, 8.40],
        [-0.84, 8.15],
      ];

  return buildArcSweep(
    profile,
    R_COL,
    -BEAM_ARC_HALF,
    BEAM_ARC_HALF,
    isHi ? 32 : 9,
    (k, _dr0, y0, _dr1, y1, _nr, ny) => {
      // Похила металева покрівля атика — іншого, сіро-цинкового тону.
      const isRoof = isHi ? k === 12 || k === 13 : k === 4;
      if (isRoof) {
        return {
          c0: linearColor(PALETTE.roof, 0.98),
          c1: linearColor(PALETTE.roof, 1.03),
          glow: 0,
        };
      }
      // Тонке варіювання тонів по ярусах антаблемента (±3–4 %).
      let tone = 1.0;
      const ym = 0.5 * (y0 + y1);
      if (ny < -0.35) {
        tone = 0.945; // тінь під карнизом і архітравом
      } else if (ym < 7.42) {
        tone = 0.985; // архітрав
      } else if (ym < 8.00) {
        tone = 1.015; // фриз
      } else if (ym < 8.43) {
        tone = 1.03; // карниз
      } else {
        tone = 0.975; // атик
      }
      return {
        c0: linearColor(PALETTE.plaster, tone),
        c1: linearColor(PALETTE.plaster, tone),
        glow: 0,
      };
    },
    (_dr, y) => {
      const tone = y > 8.40 ? 0.975 : y > 7.98 ? 1.02 : 0.99;
      return { c: linearColor(PALETTE.plaster, tone), glow: 0 };
    }
  );
}

// Архітектурний декор hi-версії: позолочена смуга напису на внутрішньому фризі, тригліфи, модульони, підсвітка колон.
function buildHiDetails(parts) {
  // 1. Внутрішня позолочена стрічка напису Котляревського (виступає на 0.035 м, заглиблена на 0.03 м).
  const goldProfile = [
    [-0.535, 7.58],
    [-0.470, 7.58],
    [-0.470, 7.78],
    [-0.535, 7.78],
  ];
  parts.push(
    buildArcSweep(
      goldProfile,
      R_COL,
      -103 * DEG,
      103 * DEG,
      28,
      () => ({
        c0: linearColor(PALETTE.goldBand, 0.98),
        c1: linearColor(PALETTE.goldBand, 1.03),
        glow: 0,
      }),
      () => ({ c: linearColor(PALETTE.goldBand, 0.96), glow: 0 })
    )
  );

  // 2. Зовнішні доричні тригліфи (15 шт.: над 8 колонами й по центру 7 прольотів).
  const triglyphCount = COL_COUNT * 2 - 1;
  const trigColor = () => linearColor(PALETTE.plaster, 1.03);
  for (let i = 0; i < triglyphCount; i++) {
    const theta = -COL_ARC_HALF + (2 * COL_ARC_HALF * i) / (triglyphCount - 1);
    parts.push(makeRadialBox(0.32, 0.48, 0.085, R_COL + 0.502, 7.68, theta, trigColor, 0));
  }

  // 3. Модульони під виносом карниза (зовнішній і внутрішній ряди).
  const modOuterCount = 25;
  const modInnerCount = 19;
  const modColor = () => linearColor(PALETTE.plaster, 0.965);
  for (let i = 0; i < modOuterCount; i++) {
    const theta = -104 * DEG + (208 * DEG * i) / (modOuterCount - 1);
    parts.push(makeRadialBox(0.14, 0.15, 0.28, R_COL + 0.66, 8.095, theta, modColor, 0));
  }
  for (let i = 0; i < modInnerCount; i++) {
    const theta = -104 * DEG + (208 * DEG * i) / (modInnerCount - 1);
    parts.push(makeRadialBox(0.14, 0.15, 0.28, R_COL - 0.66, 8.095, theta, modColor, 0));
  }

  // 4. 8 світильників архітектурної підсвітки біля основи кожної колони (glow = 1).
  const lampR = 4.78;
  const housingPts = [
    new THREE.Vector2(0.16, 0.69),
    new THREE.Vector2(0.15, 0.768),
  ];
  for (let i = 0; i < COL_COUNT; i++) {
    const theta = -COL_ARC_HALF + (2 * COL_ARC_HALF * i) / (COL_COUNT - 1);
    const lx = lampR * Math.sin(theta);
    const lz = -lampR * Math.cos(theta);

    const housing = new THREE.LatheGeometry(housingPts, 6);
    housing.translate(lx, 0, lz);
    parts.push(toStandardPart(housing, () => linearColor(PALETTE.iron, 1.0), 0));

    // Світна лінза (піднята на 0.048 м над терасою y = 0.72, впритул до корпусу).
    const pos = [];
    const norm = [];
    const col = [];
    const glow = [];
    const cGlow = linearColor(PALETTE.lampGlow, 1.0);
    const nUp = [0, 1, 0];
    const rLens = 0.15;
    const yLens = 0.768;
    for (let s = 0; s < 6; s++) {
      const a0 = (Math.PI * 2 * s) / 6;
      const a1 = (Math.PI * 2 * (s + 1)) / 6;
      pushTri(
        pos,
        norm,
        col,
        glow,
        [lx + rLens * Math.sin(a0), yLens, lz - rLens * Math.cos(a0)],
        [lx, yLens, lz],
        [lx + rLens * Math.sin(a1), yLens, lz - rLens * Math.cos(a1)],
        nUp,
        nUp,
        nUp,
        cGlow,
        cGlow,
        cGlow,
        1
      );
    }
    parts.push(makeBufferGeom(pos, norm, col, glow));
  }
}

// Підпірна стіна Іванової гори, оглядовий променад, низький парапет, контрфорси та 2 вхідні тумби з ліхтарями.
function buildRetainingWall(isHi, parts) {
  const profile = isHi
    ? [
        [7.44, -2.00],
        [8.68, -2.00],
        [8.36, 0.00],
        [8.36, 0.78],
        [8.42, 0.80],
        [8.42, 0.88],
        [7.94, 0.88],
        [7.94, 0.80],
        [8.00, 0.78],
        [8.00, 0.00],
        [7.50, 0.00],
        [7.44, -0.06],
      ]
    : [
        [7.44, -2.00],
        [8.68, -2.00],
        [8.36, 0.88],
        [7.98, 0.88],
        [7.98, 0.00],
        [7.50, 0.00],
      ];

  parts.push(
    buildArcSweep(
      profile,
      0,
      -WALL_ARC_HALF,
      WALL_ARC_HALF,
      isHi ? 28 : 8,
      (k, _r0, y0, _r1, y1, _nr, ny) => {
        if (isHi) {
          if (k === 1) {
            // Зовнішня підпірна стіна (потемніння донизу біля землі).
            return {
              c0: linearColor(PALETTE.wallStone, 0.87),
              c1: linearColor(PALETTE.wallStone, 0.99),
              glow: 0,
            };
          }
          if (k === 4 || k === 5 || k === 6) {
            // Гранітне накриття парапету.
            return {
              c0: linearColor(PALETTE.graniteMid, 1.02),
              c1: linearColor(PALETTE.graniteMid, 1.02),
              glow: 0,
            };
          }
          if (k === 9) {
            // Гранітний тротуар оглядового майданчика.
            return {
              c0: linearColor(PALETTE.graniteLight, 0.98),
              c1: linearColor(PALETTE.graniteLight, 0.96),
              glow: 0,
            };
          }
          // Стінки білого парапету (на 3.5 % тепліше/темніше за колонаду, низ темніший на 8 %).
          const pTone = ny < -0.5 ? 0.92 : 0.965;
          return {
            c0: linearColor(PALETTE.plaster, pTone * dirtScale(y0, 0.0, 0.55, 0.08)),
            c1: linearColor(PALETTE.plaster, pTone * dirtScale(y1, 0.0, 0.55, 0.08)),
            glow: 0,
          };
        }
        // Спрощене розфарбування для lo.
        if (k === 1) {
          return {
            c0: linearColor(PALETTE.wallStone, 0.88),
            c1: linearColor(PALETTE.plaster, 0.96),
            glow: 0,
          };
        }
        if (k === 2) {
          return {
            c0: linearColor(PALETTE.graniteMid, 1.0),
            c1: linearColor(PALETTE.graniteMid, 1.0),
            glow: 0,
          };
        }
        return {
          c0: linearColor(PALETTE.graniteLight, 0.96),
          c1: linearColor(PALETTE.graniteLight, 0.96),
          glow: 0,
        };
      },
      (_r, y) => ({
        c:
          y < 0
            ? linearColor(PALETTE.wallStone, dirtScale(y, -2.0, 1.8, 0.12))
            : linearColor(PALETTE.plaster, 0.965 * dirtScale(y, 0.0, 0.55, 0.08)),
        glow: 0,
      })
    )
  );

  if (isHi) {
    // 9 контрфорсів на підпірній стіні.
    const buttressCount = 9;
    const batterTilt = Math.atan2(0.32, 2.0);
    for (let i = 0; i < buttressCount; i++) {
      const theta = -104 * DEG + (208 * DEG * i) / (buttressCount - 1);
      const tone = 0.97 + Math.sin(i * 1.9 + 0.3) * 0.03;
      parts.push(
        makeRadialBox(
          0.46,
          1.94,
          0.34,
          8.54,
          -1.03,
          theta,
          (_x, y) => linearColor(PALETTE.wallStone, tone * dirtScale(y, -2.0, 1.4, 0.10)),
          0,
          batterTilt
        )
      );
    }

    // 2 білі вхідні тумби на краях парапету з класичними парковими ліхтарями (glow = 1).
    const pierAngles = [-WALL_ARC_HALF, WALL_ARC_HALF];
    for (let p = 0; p < pierAngles.length; p++) {
      const theta = pierAngles[p];
      const px = 8.18 * Math.sin(theta);
      const pz = -8.18 * Math.cos(theta);

      parts.push(
        makeRadialBox(
          0.68,
          1.16,
          0.68,
          8.18,
          0.54,
          theta,
          (_x, y) => linearColor(PALETTE.plaster, 0.97 * dirtScale(y, 0.0, 0.6, 0.08)),
          0
        )
      );
      parts.push(
        makeRadialBox(
          0.78,
          0.08,
          0.78,
          8.18,
          1.16,
          theta,
          () => linearColor(PALETTE.graniteMid, 1.02),
          0
        )
      );

      // Підставка ліхтаря (чавун).
      const stand = new THREE.LatheGeometry(
        [new THREE.Vector2(0.16, 1.20), new THREE.Vector2(0.08, 1.30)],
        6
      );
      stand.translate(px, 0, pz);
      parts.push(toStandardPart(stand, () => linearColor(PALETTE.iron, 1.0), 0));

      // Світна скляна колба ліхтаря (glow = 1).
      const globe = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.11, 1.30),
          new THREE.Vector2(0.16, 1.45),
          new THREE.Vector2(0.14, 1.60),
        ],
        6
      );
      globe.translate(px, 0, pz);
      parts.push(toStandardPart(globe, () => linearColor(PALETTE.lampGlow, 1.0), 1));

      // Темний ковпачок ліхтаря із закритим звисом.
      const cap = new THREE.LatheGeometry(
        [
          new THREE.Vector2(0.14, 1.595),
          new THREE.Vector2(0.19, 1.61),
          new THREE.Vector2(0.02, 1.76),
        ],
        6
      );
      cap.translate(px, 0, pz);
      parts.push(toStandardPart(cap, () => linearColor(PALETTE.iron, 1.05), 0));
    }
  } else {
    // У lo-версії: 2 компактні світні ліхтарі на краях парапету (glow = 1, заглиблені на 0.06 м у парапет).
    const lampAngles = [-WALL_ARC_HALF, WALL_ARC_HALF];
    for (let p = 0; p < lampAngles.length; p++) {
      parts.push(
        makeRadialBox(
          0.32,
          0.44,
          0.32,
          8.18,
          1.04,
          lampAngles[p],
          () => linearColor(PALETTE.lampGlow, 1.0),
          1
        )
      );
    }
  }
}

// Шматок трав'янистого схилу Іванової гори навколо підпірної стіни (y від -0.45 до -2.00).
function buildHillsideSlope(isHi) {
  const arcSegs = isHi ? 24 : 8;
  const radSteps = isHi ? 3 : 1;

  const grid = [];
  const uVals = [];
  for (let i = 0; i <= arcSegs; i++) {
    const theta = -SLOPE_ARC_HALF + (2 * SLOPE_ARC_HALF * i) / arcSegs;
    const absT = Math.abs(theta);
    let fade = 1.0;
    if (absT > 106 * DEG) {
      const f = Math.max(0, Math.min(1, (SLOPE_ARC_HALF - absT) / (18 * DEG)));
      fade = f * f * (3 - 2 * f);
    }

    // Внутрішній край заходить на ~0.06 м усередину стіни або цоколя (жодних щілин).
    let rInner = 8.38;
    if (absT > WALL_ARC_HALF) {
      const fIn = Math.min(1, (absT - WALL_ARC_HALF) / (SLOPE_ARC_HALF - WALL_ARC_HALF));
      rInner = 8.38 - 0.94 * fIn;
    }

    const wave = 1.0 + 0.055 * Math.sin(theta * 5.0) + 0.035 * Math.cos(theta * 9.0 + 0.8);
    const rOuter = rInner + (0.28 + 1.72 * fade) * wave;
    const yTop = -0.48 * fade - 1.60 * (1.0 - fade) + 0.05 * fade * Math.sin(theta * 4.0 + 0.4);
    const yBot = -2.00;

    const sinT = Math.sin(theta);
    const cosT = Math.cos(theta);
    const row = [];
    const uRow = [];

    for (let j = 0; j <= radSteps; j++) {
      const u = j / radSteps;
      const r = rInner + (rOuter - rInner) * u;
      const y = yTop + (yBot - yTop) * Math.pow(u, 1.25);
      row.push([r * sinT, y, -r * cosT]);
      uRow.push(u);
    }
    grid.push(row);
    uVals.push(uRow);
  }

  // Накопичення гладких вершинних нормалей, спрямованих угору й назовні.
  const normAcc = [];
  for (let i = 0; i <= arcSegs; i++) {
    const row = [];
    for (let j = 0; j <= radSteps; j++) row.push([0, 0, 0]);
    normAcc.push(row);
  }

  function addFaceNormal(i0, j0, i1, j1, i2, j2) {
    const a = grid[i0][j0];
    const b = grid[i1][j1];
    const c = grid[i2][j2];
    const ux = b[0] - a[0];
    const uy = b[1] - a[1];
    const uz = b[2] - a[2];
    const vx = c[0] - a[0];
    const vy = c[1] - a[1];
    const vz = c[2] - a[2];
    const nx = uy * vz - uz * vy;
    const ny = uz * vx - ux * vz;
    const nz = ux * vy - uy * vx;
    const targets = [
      normAcc[i0][j0],
      normAcc[i1][j1],
      normAcc[i2][j2],
    ];
    for (let t = 0; t < 3; t++) {
      targets[t][0] += nx;
      targets[t][1] += ny;
      targets[t][2] += nz;
    }
  }

  for (let i = 0; i < arcSegs; i++) {
    for (let j = 0; j < radSteps; j++) {
      addFaceNormal(i, j, i + 1, j, i + 1, j + 1);
      addFaceNormal(i, j, i + 1, j + 1, i, j + 1);
    }
  }

  for (let i = 0; i <= arcSegs; i++) {
    for (let j = 0; j <= radSteps; j++) {
      const n = normAcc[i][j];
      const len = Math.hypot(n[0], n[1], n[2]) || 1;
      n[0] /= len;
      n[1] /= len;
      n[2] /= len;
    }
  }

  const pos = [];
  const norm = [];
  const col = [];
  const glow = [];

  function slopeColor(i, j) {
    const u = uVals[i][j];
    const theta = -SLOPE_ARC_HALF + (2 * SLOPE_ARC_HALF * i) / arcSegs;
    const variation = 1.0 + Math.sin(theta * 7.0 + u * 4.0) * 0.035;
    return lerpLinearColor(PALETTE.grassTop, PALETTE.grassBot, u, variation);
  }

  for (let i = 0; i < arcSegs; i++) {
    for (let j = 0; j < radSteps; j++) {
      const p00 = grid[i][j];
      const p10 = grid[i + 1][j];
      const p11 = grid[i + 1][j + 1];
      const p01 = grid[i][j + 1];

      const n00 = normAcc[i][j];
      const n10 = normAcc[i + 1][j];
      const n11 = normAcc[i + 1][j + 1];
      const n01 = normAcc[i][j + 1];

      const c00 = slopeColor(i, j);
      const c10 = slopeColor(i + 1, j);
      const c11 = slopeColor(i + 1, j + 1);
      const c01 = slopeColor(i, j + 1);

      pushTri(pos, norm, col, glow, p00, p10, p11, n00, n10, n11, c00, c10, c11, 0);
      pushTri(pos, norm, col, glow, p00, p11, p01, n00, n11, n01, c00, c11, c01, 0);
    }
  }

  return makeBufferGeom(pos, norm, col, glow);
}

export function build(detail = 'hi') {
  const isHi = detail !== 'lo';
  const parts = [];

  parts.push(buildSteppedPodium(isHi));
  parts.push(buildStylobate(isHi));
  buildColumns(isHi, parts);
  parts.push(buildEntablature(isHi));

  if (isHi) {
    buildHiDetails(parts);
  }

  buildRetainingWall(isHi, parts);
  parts.push(buildHillsideSlope(isHi));

  const merged = mergeGeometries(parts, false);
  for (let i = 0; i < parts.length; i++) {
    parts[i].dispose();
  }

  if (!merged) {
    throw new Error('bila_altanka: mergeGeometries повернув null');
  }

  const finalGeom = merged.index ? merged.toNonIndexed() : merged;
  if (merged.index) merged.dispose();
  finalGeom.computeBoundingSphere();
  return finalGeom;
}

/*
 * Примітка про пропорції та спрощення (Біла альтанка на Івановій горі, Полтава, 1909 арх. А. Ваховський, відбудова 1954 арх. Л. Вайнгорт):
 * - Перевірені факти з джерел: загальна висота 9 м, підковоподібна напівкругла колонада з 8 колон доричного ордера
 *   на невисокому стилобаті, розвинений антаблемент із карнизом великого виносу й атиком, на внутрішньому фризі —
 *   позолочений рядок І. Котляревського («Наталка Полтавка»), розташування на краю крутосхилу Іванової гори з підпірною стіною.
 * - Точний радіус дуги в доступних довідниках не зафіксовано (НЕ ПЕРЕВІРЕНО): прийнято класичну ордерну пропорцію
 *   R_COL = 5.55 м (ширина колонади по карнизу ~12.8 м при висоті 9.0 м, дуга колон 200°, антаблементу 215°),
 *   висота колони 5.75 м при нижньому діаметрі 0.72 м (~8:1), що дає впізнаваний широкий повітряний силует із 500 м.
 * - Орієнтація: опукла дуга колонади над підпірною стіною та трав'янистим схилом дивиться у -Z (панорамний фасад з боку долини Ворскли),
 *   відкрита частина підкови зі сходами на круглий гранітний подіум — у +Z (з боку Соборної площі). Цоколь і підпірна стіна опущені до y = -2 м.
 * - Спрощення: самі літери напису на внутрішньому фризі передано суцільною рельєфною позолоченою стрічкою; намистинний поясок у капітелях —
 *   профільованим кільцем через LatheGeometry; балюстраду/огорожу оглядового майданчика спрощено до суцільного білого парапету з гранітним накриттям;
 *   нічне освітлення (glow = 1) представлено 8 лінзами підсвітки біля колон і 2 класичними ліхтарями на крайніх тумбах парапету.
 * - Бюджет трикутників: hi ≈ 7 930 (до 9 000), lo ≈ 644 (до 700), один злитий non-indexed BufferGeometry без текстур і матеріалів.
 */
