import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const PROPS = [
  'stop_mosaic',
  'stop_petrykivka',
  'stela_region',
  'stork_pole',
  'stall_melons',
  'haystack',
  'well_crane',
  'km_post',
  'barrier_4m',
  'whitewashed_trunk',
];

// --- Deterministic PRNG & Color Helpers ---

function makeRng(seed) {
  const n = Number.isFinite(seed) ? Math.floor(seed) : 1;
  let s = (n ^ 0x9e3779b9) >>> 0;
  if (s === 0) s = 0x6d2b79f5;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = Math.imul(s ^ (s >>> 15), 1 | s);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function hashCell(seed, a, b) {
  let h = (Math.imul(seed | 0, 374761393) + Math.imul(a | 0, 668265263) + Math.imul(b | 0, 2147483647)) | 0;
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296;
}

function randRange(rng, min, max) {
  return min + rng() * (max - min);
}

function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function hexToLinear(hex, shade = 1.0) {
  const r = Math.min(1, Math.max(0, (((hex >> 16) & 255) / 255) * shade));
  const g = Math.min(1, Math.max(0, (((hex >> 8) & 255) / 255) * shade));
  const b = Math.min(1, Math.max(0, ((hex & 255) / 255) * shade));
  return [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)];
}

// --- Geometry Construction Helpers ---

function prepPart(rawGeo, hex, shade = 1.0) {
  const geo = rawGeo.index ? rawGeo.toNonIndexed() : rawGeo;
  if (rawGeo.index) rawGeo.dispose();

  for (const name of Object.keys(geo.attributes)) {
    if (name !== 'position' && name !== 'normal') {
      geo.deleteAttribute(name);
    }
  }
  if (!geo.attributes.normal) {
    geo.computeVertexNormals();
  }

  const count = geo.attributes.position.count;
  const [r, g, b] = hexToLinear(hex, shade);
  const colors = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }
  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(count), 1));
  return geo;
}

function finalizeParts(parts) {
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (!merged) {
    throw new Error('Failed to merge prop geometries');
  }
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

function addBox(parts, w, h, d, x, y, z, hex, shade = 1.0, rx = 0, ry = 0, rz = 0) {
  const geo = new THREE.BoxGeometry(w, h, d);
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  geo.translate(x, y, z);
  parts.push(prepPart(geo, hex, shade));
}

function addCyl(
  parts,
  rt,
  rb,
  h,
  segs,
  x,
  y,
  z,
  hex,
  shade = 1.0,
  rx = 0,
  ry = 0,
  rz = 0,
  openEnded = false
) {
  const geo = new THREE.CylinderGeometry(rt, rb, h, segs, 1, openEnded);
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  geo.translate(x, y, z);
  parts.push(prepPart(geo, hex, shade));
}

function addCone(parts, r, h, segs, x, y, z, hex, shade = 1.0, rx = 0, ry = 0, rz = 0) {
  const geo = new THREE.ConeGeometry(r, h, segs, 1, false);
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  geo.translate(x, y, z);
  parts.push(prepPart(geo, hex, shade));
}

function addSphere(parts, r, ws, hs, sx, sy, sz, x, y, z, hex, shade = 1.0, rx = 0, ry = 0, rz = 0) {
  const geo = new THREE.SphereGeometry(r, ws, hs);
  if (sx !== 1 || sy !== 1 || sz !== 1) geo.scale(sx, sy, sz);
  if (rx) geo.rotateX(rx);
  if (ry) geo.rotateY(ry);
  if (rz) geo.rotateZ(rz);
  geo.translate(x, y, z);
  parts.push(prepPart(geo, hex, shade));
}

// Flat colored quad collector for mosaic grids (exact outward normal, CCW winding)
function createQuadBuilder() {
  const pos = [];
  const norm = [];
  const col = [];

  function pushVert(v, n, c) {
    pos.push(v[0], v[1], v[2]);
    norm.push(n[0], n[1], n[2]);
    col.push(c[0], c[1], c[2]);
  }

  function addQuad(p0, p1, p2, p3, n, rgb) {
    pushVert(p0, n, rgb);
    pushVert(p1, n, rgb);
    pushVert(p2, n, rgb);
    pushVert(p0, n, rgb);
    pushVert(p2, n, rgb);
    pushVert(p3, n, rgb);
  }

  // Panel in XY plane (x0 < x1, y0 < y1). facingNegZ: normal (0,0,-1) else (0,0,+1)
  function addRectXY(x0, y0, x1, y1, z, facingNegZ, rgb) {
    if (facingNegZ) {
      addQuad([x1, y0, z], [x0, y0, z], [x0, y1, z], [x1, y1, z], [0, 0, -1], rgb);
    } else {
      addQuad([x0, y0, z], [x1, y0, z], [x1, y1, z], [x0, y1, z], [0, 0, 1], rgb);
    }
  }

  // Panel in ZY plane (z0 < z1, y0 < y1). facingPosX: normal (+1,0,0) else (-1,0,0)
  function addRectZY(z0, y0, z1, y1, x, facingPosX, rgb) {
    if (facingPosX) {
      addQuad([x, y0, z1], [x, y0, z0], [x, y1, z0], [x, y1, z1], [1, 0, 0], rgb);
    } else {
      addQuad([x, y0, z0], [x, y0, z1], [x, y1, z1], [x, y1, z0], [-1, 0, 0], rgb);
    }
  }

  function toGeometry() {
    const count = pos.length / 3;
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
    geo.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
    geo.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(count), 1));
    return geo;
  }

  return { addRectXY, addRectZY, toGeometry };
}

// --- Shared Bus Stop Shell (4 x 2 x 2.8 m, open front facing -Z) ---

function addBusStopShell(parts, isHi, opts) {
  const {
    wallHex,
    plinthHex,
    floorHex,
    roofHex,
    fasciaHex,
    woodHex,
    legHex,
    splitPlinth,
  } = opts;

  // Floor slab: 4.0 x 0.14 x 2.0 (y: 0..0.14)
  addBox(parts, 4.0, 0.14, 2.0, 0, 0.07, 0, floorHex, 1.0);

  if (splitPlinth && isHi) {
    // Lower plinth band y: 0.14..0.52, upper wall y: 0.52..2.60 (zero coplanar overlap)
    addBox(parts, 4.0, 0.38, 0.16, 0, 0.33, 0.92, plinthHex, 1.0);
    addBox(parts, 4.0, 2.08, 0.16, 0, 1.56, 0.92, wallHex, 1.0);
    addBox(parts, 0.16, 0.38, 1.84, -1.92, 0.33, -0.08, plinthHex, 0.98);
    addBox(parts, 0.16, 2.08, 1.84, -1.92, 1.56, -0.08, wallHex, 0.98);
    addBox(parts, 0.16, 0.38, 1.84, 1.92, 0.33, -0.08, plinthHex, 0.98);
    addBox(parts, 0.16, 2.08, 1.84, 1.92, 1.56, -0.08, wallHex, 0.98);
  } else {
    // Back wall z: 0.84..1.00, side walls z: -1.00..0.84, y: 0.14..2.60
    addBox(parts, 4.0, 2.46, 0.16, 0, 1.37, 0.92, wallHex, 1.0);
    addBox(parts, 0.16, 2.46, 1.84, -1.92, 1.37, -0.08, wallHex, 0.98);
    addBox(parts, 0.16, 2.46, 1.84, 1.92, 1.37, -0.08, wallHex, 0.98);
  }

  // Roof slab: y: 2.60..2.80
  if (isHi) {
    addBox(parts, 4.24, 0.20, 2.26, 0, 2.70, -0.03, roofHex, 1.0);
    // Cantilevered front fascia beam: z: -1.28..-1.16, y: 2.52..2.80
    addBox(parts, 4.24, 0.28, 0.12, 0, 2.66, -1.22, fasciaHex, 1.0);
    // Front corner pilasters z: -1.08..-1.00
    addBox(parts, 0.16, 2.46, 0.08, -1.92, 1.37, -1.04, wallHex, 0.95);
    addBox(parts, 0.16, 2.46, 0.08, 1.92, 1.37, -1.04, wallHex, 0.95);
    // Back exterior structural concrete ribs z: 1.00..1.06
    addBox(parts, 0.14, 2.46, 0.06, -1.30, 1.37, 1.03, wallHex, 0.93);
    addBox(parts, 0.14, 2.46, 0.06, 0.0, 1.37, 1.03, wallHex, 0.93);
    addBox(parts, 0.14, 2.46, 0.06, 1.30, 1.37, 1.03, wallHex, 0.93);

    // Bench inside (well clear of back wall mural at z <= 0.77)
    for (const bx of [-1.20, 0.0, 1.20]) {
      addBox(parts, 0.10, 0.30, 0.36, bx, 0.29, 0.50, legHex, 1.0);
      addBox(parts, 0.06, 0.36, 0.05, bx, 0.64, 0.68, legHex, 0.95);
    }
    addBox(parts, 3.0, 0.045, 0.11, 0, 0.4625, 0.37, woodHex, 1.02);
    addBox(parts, 3.0, 0.045, 0.11, 0, 0.4625, 0.50, woodHex, 0.97);
    addBox(parts, 3.0, 0.045, 0.11, 0, 0.4625, 0.63, woodHex, 0.93);
    addBox(parts, 3.0, 0.10, 0.035, 0, 0.64, 0.635, woodHex, 1.0);
    addBox(parts, 3.0, 0.10, 0.035, 0, 0.78, 0.635, woodHex, 0.95);
  } else {
    addBox(parts, 4.24, 0.20, 2.38, 0, 2.70, -0.09, roofHex, 1.0);
    addBox(parts, 3.0, 0.36, 0.38, 0, 0.32, 0.50, woodHex, 0.96);
  }
}

// --- 1. stop_mosaic ---

function sampleMosaicHex(pattern, u, v, isSide) {
  // u in [0, 1], v in [0, 1] (bottom to top)
  const C_TERRA = 0xb85a34;
  const C_BLUE = 0x2b5ea7;
  const C_SKY = 0x6aa5d8;
  const C_YELLOW = 0xe0ad2b;
  const C_TURQ = 0x3a948b;
  const C_CREAM = 0xe6dec8;
  const C_GREEN = 0x3b7a47;
  const C_UMBER = 0x523524;

  // Decorative top & bottom border bands
  if (v < 0.08 || v > 0.92) {
    return (Math.floor(u * (isSide ? 10 : 20)) % 2 === 0) ? C_TERRA : C_CREAM;
  }

  if (pattern === 0) {
    // Sun & radiating rays over cobalt/turquoise waves
    const cx = 0.5;
    const cy = 0.66;
    const dx = (u - cx) * (isSide ? 1.0 : 1.9);
    const dy = v - cy;
    const dist = Math.hypot(dx, dy);
    if (dist < 0.20) return C_YELLOW;
    const waveY = 0.25 + 0.06 * Math.sin(u * Math.PI * (isSide ? 3 : 6));
    if (v < waveY) return v < waveY - 0.09 ? C_BLUE : C_TURQ;
    const ang = Math.atan2(dy, dx);
    const sector = Math.floor(((ang + Math.PI) / (Math.PI * 2)) * 16);
    if (dist < 0.56 && sector % 2 === 0) return C_TERRA;
    return sector % 2 === 0 ? C_CREAM : C_SKY;
  }

  if (pattern === 1) {
    // Sunflowers
    if (v < 0.19) return C_TERRA;
    const centers = isSide ? [[0.5, 0.62]] : [[0.24, 0.58], [0.5, 0.68], [0.76, 0.58]];
    for (const [cx, cy] of centers) {
      const dx = (u - cx) * (isSide ? 1.0 : 1.9);
      const dy = v - cy;
      const dist = Math.hypot(dx, dy);
      if (dist < 0.11) return C_UMBER;
      if (dist < 0.22) return C_YELLOW;
      if (Math.abs(dx) < 0.04 && v < cy && v >= 0.19) return C_GREEN;
      if (v > 0.26 && v < 0.44 && Math.abs(Math.abs(dx) - 0.12) < 0.07) return C_TURQ;
    }
    return v > 0.52 ? C_SKY : C_CREAM;
  }

  if (pattern === 2) {
    // Dnipro waves & golden sun
    const w1 = 0.24 + 0.06 * Math.sin(u * Math.PI * (isSide ? 3 : 6));
    const w2 = 0.42 + 0.07 * Math.sin(u * Math.PI * (isSide ? 3 : 6) + 1.2);
    const w3 = 0.58 + 0.05 * Math.cos(u * Math.PI * (isSide ? 2 : 5));
    if (v < w1) return C_BLUE;
    if (v < w2) return (v > w2 - 0.05) ? C_CREAM : C_TURQ;
    if (v < w3) return C_SKY;
    const dx = (u - 0.5) * (isSide ? 1.0 : 1.9);
    const dy = v - 0.77;
    if (Math.hypot(dx, dy) < 0.14) return C_YELLOW;
    return C_CREAM;
  }

  // Pattern 3: Golden wheat sheaves (колосся)
  if (v < 0.20) return C_TERRA;
  const stalks = isSide ? [0.35, 0.65] : [0.22, 0.38, 0.5, 0.62, 0.78];
  for (let i = 0; i < stalks.length; i++) {
    const base = stalks[i];
    const lean = (base - 0.5) * 0.25;
    const xLine = base + lean * (v - 0.2);
    const dx = Math.abs(u - xLine) * (isSide ? 1.0 : 1.9);
    if (v > 0.44 && v < 0.86 && dx < 0.065) {
      return ((Math.floor(v * 20) + i) % 2 === 0) ? C_YELLOW : C_CREAM;
    }
    if (v >= 0.20 && v <= 0.48 && dx < 0.03) return C_GREEN;
  }
  return v > 0.55 ? C_BLUE : C_TURQ;
}

function buildStopMosaic(isHi, seed) {
  const parts = [];
  const pattern = Math.abs(Math.floor(seed)) % 4;

  addBusStopShell(parts, isHi, {
    wallHex: 0x9a9b97,
    plinthHex: 0x8a8c88,
    floorHex: 0x878985,
    roofHex: 0x929490,
    fasciaHex: 0x8d8f8b,
    woodHex: 0x9a754c,
    legHex: 0x6f716d,
    splitPlinth: false,
  });

  const qb = createQuadBuilder();
  const offset = 0.022;

  function fillMosaicPanelXY(x0, y0, x1, y1, z, facingNegZ, cols, rows, panelId) {
    const cw = (x1 - x0) / cols;
    const ch = (y1 - y0) / rows;
    for (let r = 0; r < rows; r++) {
      const v = (r + 0.5) / rows;
      const py0 = y0 + r * ch;
      const py1 = py0 + ch;
      for (let c = 0; c < cols; c++) {
        const u = (c + 0.5) / cols;
        const px0 = x0 + c * cw;
        const px1 = px0 + cw;
        const hex = sampleMosaicHex(pattern, u, v, false);
        const jitter = 0.94 + hashCell(seed + panelId * 31, c, r) * 0.12;
        qb.addRectXY(px0, py0, px1, py1, z, facingNegZ, hexToLinear(hex, jitter));
      }
    }
  }

  function fillMosaicPanelZY(z0, y0, z1, y1, x, facingPosX, cols, rows, panelId) {
    const cw = (z1 - z0) / cols;
    const ch = (y1 - y0) / rows;
    for (let r = 0; r < rows; r++) {
      const v = (r + 0.5) / rows;
      const py0 = y0 + r * ch;
      const py1 = py0 + ch;
      for (let c = 0; c < cols; c++) {
        const u = (c + 0.5) / cols;
        const pz0 = z0 + c * cw;
        const pz1 = pz0 + cw;
        const hex = sampleMosaicHex(pattern, u, v, true);
        const jitter = 0.94 + hashCell(seed + panelId * 31, c, r) * 0.12;
        qb.addRectZY(pz0, py0, pz1, py1, x, facingPosX, hexToLinear(hex, jitter));
      }
    }
  }

  if (isHi) {
    // Back interior wall (z = 0.84 -> 0.818, facing -Z): 28 x 14
    fillMosaicPanelXY(-1.76, 0.58, 1.76, 2.46, 0.84 - offset, true, 28, 14, 1);
    // Left & right side exterior walls (x = ±2.00 -> ±2.022): 14 x 14
    fillMosaicPanelZY(-0.90, 0.58, 0.78, 2.46, -2.0 - offset, false, 14, 14, 2);
    fillMosaicPanelZY(-0.90, 0.58, 0.78, 2.46, 2.0 + offset, true, 14, 14, 3);
    // Left & right side interior walls (x = ±1.84 -> ±1.818): 14 x 14
    fillMosaicPanelZY(-0.90, 0.58, 0.78, 2.46, -1.84 + offset, true, 14, 14, 4);
    fillMosaicPanelZY(-0.90, 0.58, 0.78, 2.46, 1.84 - offset, false, 14, 14, 5);
  } else {
    // Coarse mosaic grid for lo LOD (total <= 250 tris)
    fillMosaicPanelXY(-1.76, 0.58, 1.76, 2.46, 0.84 - offset, true, 8, 4, 1);
    fillMosaicPanelZY(-0.90, 0.58, 0.78, 2.46, -2.0 - offset, false, 4, 4, 2);
    fillMosaicPanelZY(-0.90, 0.58, 0.78, 2.46, 2.0 + offset, true, 4, 4, 3);
  }

  parts.push(qb.toGeometry());
  return finalizeParts(parts);
}

// --- 2. stop_petrykivka ---

function makeTeardropShape(len, width) {
  const s = new THREE.Shape();
  s.moveTo(0, 0);
  s.quadraticCurveTo(width * 0.65, len * 0.38, 0, len);
  s.quadraticCurveTo(-width * 0.65, len * 0.38, 0, 0);
  return s;
}

function makePolyDiskShape(r, segs) {
  const s = new THREE.Shape();
  for (let i = 0; i < segs; i++) {
    const a = (i / segs) * Math.PI * 2;
    const x = Math.cos(a) * r;
    const y = Math.sin(a) * r;
    if (i === 0) s.moveTo(x, y);
    else s.lineTo(x, y);
  }
  s.closePath();
  return s;
}

function makeRibbonShape(pts, halfWidths) {
  const left = [];
  const right = [];
  const n = pts.length;
  for (let i = 0; i < n; i++) {
    const pPrev = pts[Math.max(0, i - 1)];
    const pNext = pts[Math.min(n - 1, i + 1)];
    let tx = pNext[0] - pPrev[0];
    let ty = pNext[1] - pPrev[1];
    const len = Math.hypot(tx, ty) || 1;
    tx /= len;
    ty /= len;
    const nx = -ty;
    const ny = tx;
    const hw = halfWidths[i];
    left.push([pts[i][0] + nx * hw, pts[i][1] + ny * hw]);
    right.push([pts[i][0] - nx * hw, pts[i][1] - ny * hw]);
  }
  const s = new THREE.Shape();
  s.moveTo(left[0][0], left[0][1]);
  for (let i = 1; i < n; i++) s.lineTo(left[i][0], left[i][1]);
  for (let i = n - 1; i >= 0; i--) s.lineTo(right[i][0], right[i][1]);
  s.closePath();
  return s;
}

function placeWallShape(parts, shape, curveSegs, wallSpec, u, v, rotZ, layerIdx, hex, shade = 1.0) {
  // Layer offsets strictly separated by 0.022 m (>= 0.02 m)
  const off = 0.022 * (layerIdx + 1);
  const geo = new THREE.ShapeGeometry(shape, curveSegs);
  if (rotZ) geo.rotateZ(rotZ);
  geo.translate(u, v, 0);

  if (wallSpec.axis === 'z') {
    if (wallSpec.dir < 0) {
      geo.rotateY(Math.PI);
      geo.translate(wallSpec.cx, wallSpec.cy, wallSpec.plane - off);
    } else {
      geo.translate(wallSpec.cx, wallSpec.cy, wallSpec.plane + off);
    }
  } else {
    if (wallSpec.dir > 0) {
      geo.rotateY(Math.PI / 2);
      geo.translate(wallSpec.plane + off, wallSpec.cy, wallSpec.cz);
    } else {
      geo.rotateY(-Math.PI / 2);
      geo.translate(wallSpec.plane - off, wallSpec.cy, wallSpec.cz);
    }
  }
  parts.push(prepPart(geo, hex, shade));
}

function addPetrykivkaFlower(parts, wallSpec, u, v, scale, petalCount, petalHex, centerHex, isHi) {
  const segs = isHi ? 4 : 2;
  const petalShape = makeTeardropShape(0.24 * scale, 0.11 * scale);
  for (let i = 0; i < petalCount; i++) {
    const a = (i / petalCount) * Math.PI * 2;
    const pu = u + Math.cos(a) * 0.03 * scale;
    const pv = v + Math.sin(a) * 0.03 * scale;
    placeWallShape(parts, petalShape, segs, wallSpec, pu, pv, a - Math.PI / 2, 2, petalHex, 1.0);
  }
  const centerShape = makePolyDiskShape(0.065 * scale, isHi ? 7 : 4);
  placeWallShape(parts, centerShape, 1, wallSpec, u, v, 0, 3, centerHex, 1.0);
}

function addPetrykivkaKalyna(parts, wallSpec, u, v, scale, isHi) {
  const berrySegs = isHi ? 6 : 4;
  const berryShape = makePolyDiskShape(0.044 * scale, berrySegs);
  const offsets = isHi
    ? [
        [0, 0],
        [-0.085, -0.05],
        [0.085, -0.05],
        [-0.05, -0.14],
        [0.05, -0.14],
        [0, -0.22],
      ]
    : [
        [-0.06, -0.02],
        [0.06, -0.02],
        [0, -0.13],
      ];
  for (let i = 0; i < offsets.length; i++) {
    const [ou, ov] = offsets[i];
    placeWallShape(
      parts,
      berryShape,
      1,
      wallSpec,
      u + ou * scale,
      v + ov * scale,
      0,
      3,
      0xc82626,
      i % 2 === 0 ? 1.0 : 0.92
    );
  }
}

function addPetrykivkaCurl(parts, wallSpec, flipX, baseU, baseV, scaleU, scaleV, isHi) {
  const rawPts = isHi
    ? [
        [0.0, 0.0],
        [0.18, 0.16],
        [0.42, 0.22],
        [0.64, 0.14],
        [0.78, 0.26],
        [0.72, 0.40],
      ]
    : [
        [0.0, 0.0],
        [0.25, 0.18],
        [0.56, 0.16],
        [0.72, 0.34],
      ];
  const widths = isHi
    ? [0.022, 0.028, 0.026, 0.022, 0.016, 0.008]
    : [0.024, 0.026, 0.020, 0.010];
  const pts = rawPts.map(([x, y]) => [baseU + x * scaleU * flipX, baseV + y * scaleV]);
  const shape = makeRibbonShape(pts, widths);
  placeWallShape(parts, shape, 1, wallSpec, 0, 0, 0, 0, 0x2b662d, 1.0);
}

function buildStopPetrykivka(isHi, seed) {
  const rng = makeRng(seed);
  const parts = [];
  const swapColors = rng() > 0.5;
  const mainFlowerHex = swapColors ? 0xe8b51a : 0xd93829;
  const sideFlowerHex = swapColors ? 0xd93829 : 0xe8b51a;
  const mainCenterHex = swapColors ? 0xc82626 : 0xf2c511;
  const sideCenterHex = swapColors ? 0xf2c511 : 0xde6e1e;
  const fasciaHex = rng() > 0.5 ? 0x2f69a8 : 0xd9dad4;

  addBusStopShell(parts, isHi, {
    wallHex: 0xeaeae4,
    plinthHex: 0x8a8d88,
    floorHex: 0x888a86,
    roofHex: 0x989a95,
    fasciaHex,
    woodHex: 0xa27d52,
    legHex: 0x70726e,
    splitPlinth: true,
  });

  const backWall = { axis: 'z', dir: -1, plane: 0.84, cx: 0, cy: 1.56 };
  const leftExt = { axis: 'x', dir: -1, plane: -2.0, cy: 1.56, cz: -0.08 };
  const rightExt = { axis: 'x', dir: 1, plane: 2.0, cy: 1.56, cz: -0.08 };
  const leftInt = { axis: 'x', dir: 1, plane: -1.84, cy: 1.56, cz: -0.08 };
  const rightInt = { axis: 'x', dir: -1, plane: 1.84, cy: 1.56, cz: -0.08 };

  const leafShape = makeTeardropShape(0.24, 0.11);
  const leafSegs = isHi ? 4 : 2;

  // --- Back Wall Mural ---
  addPetrykivkaCurl(parts, backWall, 1, 0.04, -0.45, 1.45, 1.25, isHi);
  addPetrykivkaCurl(parts, backWall, -1, -0.04, -0.45, 1.45, 1.25, isHi);
  if (isHi) {
    addPetrykivkaCurl(parts, backWall, 1, 0.04, -0.05, 1.15, 1.35, true);
    addPetrykivkaCurl(parts, backWall, -1, -0.04, -0.05, 1.15, 1.35, true);
  }

  // Green Petrykivka leaves along stems (layer 1, strictly >= 0.022 m clear of curls on layer 0)
  const backLeaves = isHi
    ? [
        [-0.36, -0.20, 0.9], [0.36, -0.20, -0.9],
        [-0.72, -0.05, 1.1], [0.72, -0.05, -1.1],
        [-1.12, 0.14, 0.7], [1.12, 0.14, -0.7],
        [-0.44, 0.42, 0.6], [0.44, 0.42, -0.6],
        [-0.90, 0.46, 0.9], [0.90, 0.46, -0.9],
        [-0.22, -0.52, 0.5], [0.22, -0.52, -0.5],
      ]
    : [
        [-0.45, -0.18, 0.9], [0.45, -0.18, -0.9],
        [-0.95, 0.18, 0.7], [0.95, 0.18, -0.7],
      ];
  for (let i = 0; i < backLeaves.length; i++) {
    const [lu, lv, rot] = backLeaves[i];
    placeWallShape(
      parts,
      leafShape,
      leafSegs,
      backWall,
      lu,
      lv,
      rot,
      1,
      i % 2 === 0 ? 0x2e7d32 : 0x4b9a3e,
      1.0
    );
  }

  // Flowers & Kalyna on Back Wall
  addPetrykivkaFlower(parts, backWall, 0.0, 0.24, 1.25, isHi ? 7 : 5, mainFlowerHex, mainCenterHex, isHi);
  addPetrykivkaFlower(parts, backWall, -0.96, 0.06, 0.92, isHi ? 6 : 4, sideFlowerHex, sideCenterHex, isHi);
  addPetrykivkaFlower(parts, backWall, 0.96, 0.06, 0.92, isHi ? 6 : 4, sideFlowerHex, sideCenterHex, isHi);
  addPetrykivkaKalyna(parts, backWall, -0.52, -0.22, 0.95, isHi);
  addPetrykivkaKalyna(parts, backWall, 0.52, -0.22, 0.95, isHi);
  if (isHi) {
    addPetrykivkaKalyna(parts, backWall, -1.32, 0.48, 0.85, true);
    addPetrykivkaKalyna(parts, backWall, 1.32, 0.48, 0.85, true);
  }

  // --- Side Exterior Walls ---
  for (const wall of [leftExt, rightExt]) {
    if (isHi) {
      addPetrykivkaCurl(parts, wall, 1, 0.035, -0.44, 0.78, 1.15, true);
      addPetrykivkaCurl(parts, wall, -1, -0.035, -0.44, 0.78, 1.15, true);
    }
    const sideLeaves = isHi
      ? [
          [-0.26, -0.18, 0.9], [0.26, -0.18, -0.9],
          [-0.42, 0.26, 0.6], [0.42, 0.26, -0.6],
          [-0.18, 0.48, 0.3], [0.18, 0.48, -0.3],
        ]
      : [
          [-0.28, -0.18, 0.9], [0.28, -0.18, -0.9],
        ];
    for (let i = 0; i < sideLeaves.length; i++) {
      const [lu, lv, rot] = sideLeaves[i];
      placeWallShape(parts, leafShape, leafSegs, wall, lu, lv, rot, 1, i % 2 === 0 ? 0x2e7d32 : 0x4b9a3e);
    }
    addPetrykivkaFlower(parts, wall, 0.0, 0.16, 1.0, isHi ? 6 : 4, mainFlowerHex, mainCenterHex, isHi);
    addPetrykivkaKalyna(parts, wall, -0.34, -0.18, 0.85, isHi);
    if (isHi) {
      addPetrykivkaKalyna(parts, wall, 0.34, -0.18, 0.85, true);
    }
  }

  // --- Side Interior Walls (hi only) ---
  if (isHi) {
    for (const wall of [leftInt, rightInt]) {
      addPetrykivkaCurl(parts, wall, 1, 0.035, -0.38, 0.68, 1.0, true);
      addPetrykivkaCurl(parts, wall, -1, -0.035, -0.38, 0.68, 1.0, true);
      placeWallShape(parts, leafShape, leafSegs, wall, -0.26, -0.06, 0.8, 1, 0x2e7d32);
      placeWallShape(parts, leafShape, leafSegs, wall, 0.26, -0.06, -0.8, 1, 0x4b9a3e);
      placeWallShape(parts, leafShape, leafSegs, wall, -0.24, 0.36, 0.5, 1, 0x4b9a3e);
      placeWallShape(parts, leafShape, leafSegs, wall, 0.24, 0.36, -0.5, 1, 0x2e7d32);
      addPetrykivkaFlower(parts, wall, 0.0, 0.14, 0.9, 6, sideFlowerHex, sideCenterHex, true);
    }
  }

  return finalizeParts(parts);
}

// --- 3. stela_region (15.5 x 8.3 m, smooth unobstructed 9 x 1.6 m field on -Z) ---

function makeDiamondShape(w, h, hollowRatio = 0) {
  const hw = w * 0.5;
  const hh = h * 0.5;
  const s = new THREE.Shape();
  s.moveTo(0, -hh);
  s.lineTo(hw, 0);
  s.lineTo(0, hh);
  s.lineTo(-hw, 0);
  s.closePath();

  if (hollowRatio > 0 && hollowRatio < 0.95) {
    const iw = hw * hollowRatio;
    const ih = hh * hollowRatio;
    const hole = new THREE.Path();
    hole.moveTo(0, -ih);
    hole.lineTo(-iw, 0);
    hole.lineTo(0, ih);
    hole.lineTo(iw, 0);
    hole.closePath();
    s.holes.push(hole);
  }
  return s;
}

function addFrontOrnamentShape(parts, shape, x, y, z, hex, shade = 1.0) {
  const geo = new THREE.ShapeGeometry(shape, 1);
  geo.rotateY(Math.PI); // face -Z
  geo.translate(x, y, z);
  parts.push(prepPart(geo, hex, shade));
}

function buildStelaRegion(isHi, seed) {
  const rng = makeRng(seed);
  const parts = [];

  const C_WHITE = 0xf2f2f0;
  const C_CONCRETE = 0xdcdcd6;
  const C_BASE = 0x9c9e9a;
  const C_BLUE = 0x1e5bb8;
  const C_YELLOW = 0xf2c511;
  const C_ACCENT = rng() > 0.5 ? 0xc82626 : C_BLUE;

  // Base plinth: 15.5 m wide (x: -7.75..+7.75), y: 0..0.50
  addBox(parts, 15.5, 0.50, 1.80, 0, 0.25, 0, C_BASE, 1.0);
  if (isHi) {
    addBox(parts, 14.9, 0.45, 1.36, 0, 0.725, 0, C_CONCRETE, 1.0);
  }
  const baseTop = isHi ? 0.95 : 0.50;

  // Left monumental pylon assembly: x in [-7.75, -4.45], height up to 8.30 m
  const pylonH = 8.30 - baseTop;
  addBox(parts, 2.70, pylonH, 0.96, -6.10, baseTop + pylonH * 0.5, 0, C_WHITE, 1.0);
  const bladeH = 7.80 - baseTop;
  addBox(parts, 0.30, bladeH, 0.90, -4.60, baseTop + bladeH * 0.5, -0.11, C_YELLOW, 1.0);
  if (isHi) {
    const finH = 7.20 - baseTop;
    addBox(parts, 0.30, finH, 0.72, -7.60, baseTop + finH * 0.5, 0, C_BLUE, 1.0);
    // Stepped crown ribs at top of pylon
    addBox(parts, 2.30, 0.18, 1.08, -6.10, 7.95, 0, C_BLUE, 1.0);
    addBox(parts, 1.90, 0.16, 1.12, -6.10, 7.62, 0, C_YELLOW, 1.0);
  }

  // Horizontal signboard & framing bands: x in [-4.45, +6.45]
  // Central smooth lettering field box: x in [-3.55, +6.25] (9.80 m), y in [2.40, 4.20] (1.80 m)
  // Front face at z = -0.46 is 100% smooth and unobstructed (contains >= 9.0 x 1.6 m clean field)
  addBox(parts, 9.80, 1.80, 0.92, 1.35, 3.30, 0, C_WHITE, 1.0);
  if (isHi) {
    // Connector neck from pylon to signboard (x: -4.45..-3.55)
    addBox(parts, 0.90, 1.80, 0.72, -4.00, 3.30, 0, C_CONCRETE, 0.98);
    // Short right bridge to right pier (x: 6.25..6.45)
    addBox(parts, 0.20, 1.80, 0.72, 6.35, 3.30, 0, C_CONCRETE, 0.98);
  }

  // Upper blue horizontal band (y: 4.20..4.75, z: -0.40..+0.40)
  addBox(parts, 10.90, 0.55, 0.80, 1.00, 4.475, 0, C_BLUE, 1.0);
  // Lower yellow horizontal band (y: 1.85..2.40, z: -0.40..+0.40)
  addBox(parts, 10.90, 0.55, 0.80, 1.00, 2.125, 0, C_YELLOW, 1.0);

  // Support piers beneath lower band (y: baseTop..1.85)
  const pierH = 1.85 - baseTop;
  const pierXs = isHi ? [-2.10, 1.45, 4.95] : [-1.20, 4.20];
  for (const px of pierXs) {
    addBox(parts, 0.66, pierH, 0.68, px, baseTop + pierH * 0.5, 0, C_CONCRETE, 0.97);
  }

  // Right counter-mass pylon: x in [+6.45, +7.75]
  const rightPierH = 5.75 - baseTop;
  addBox(parts, 1.00, rightPierH, 0.76, 6.95, baseTop + rightPierH * 0.5, 0, C_WHITE, 1.0);
  if (isHi) {
    const rightFinH = 5.10 - baseTop;
    addBox(parts, 0.30, rightFinH, 0.60, 7.60, baseTop + rightFinH * 0.5, 0, C_BLUE, 1.0);
  }

  // Geometric Vyshyvanka Ornament Bands (offset >= 0.025 m proud of backing surfaces)
  if (isHi) {
    // Vertical embroidery band on left white pylon (front z = -0.48 -> -0.505)
    const pylonZ = -0.505;
    const bigHollow = makeDiamondShape(1.12, 0.72, 0.54);
    const bigInner = makeDiamondShape(0.42, 0.28, 0);
    for (let i = 0; i < 7; i++) {
      const oy = 1.62 + i * 0.86;
      addFrontOrnamentShape(parts, bigHollow, -6.10, oy, pylonZ, i % 2 === 0 ? C_BLUE : C_ACCENT);
      addFrontOrnamentShape(parts, bigInner, -6.10, oy, pylonZ, C_YELLOW);
    }
    // Thin vertical framing stripes flanking pylon ornament
    const vStripe = new THREE.Shape();
    vStripe.moveTo(-0.07, -3.0);
    vStripe.lineTo(0.07, -3.0);
    vStripe.lineTo(0.07, 3.0);
    vStripe.lineTo(-0.07, 3.0);
    vStripe.closePath();
    addFrontOrnamentShape(parts, vStripe, -6.96, 4.25, pylonZ, C_BLUE);
    addFrontOrnamentShape(parts, vStripe, -5.24, 4.25, pylonZ, C_BLUE);

    // Horizontal ornament frieze on upper blue & lower yellow bands (z = -0.40 -> -0.425)
    const bandZ = -0.425;
    const friezeHollow = makeDiamondShape(0.46, 0.34, 0.48);
    for (let i = 0; i < 16; i++) {
      const ox = -3.95 + i * 0.66;
      addFrontOrnamentShape(parts, friezeHollow, ox, 4.475, bandZ, C_YELLOW);
      addFrontOrnamentShape(parts, friezeHollow, ox, 2.125, bandZ, C_BLUE);
    }

    // Right white pier vertical ornament (z = -0.38 -> -0.405)
    const rightZ = -0.405;
    const smHollow = makeDiamondShape(0.62, 0.62, 0.50);
    const smInner = makeDiamondShape(0.22, 0.22, 0);
    for (let i = 0; i < 4; i++) {
      const oy = 1.85 + i * 1.05;
      addFrontOrnamentShape(parts, smHollow, 6.95, oy, rightZ, C_BLUE);
      addFrontOrnamentShape(parts, smInner, 6.95, oy, rightZ, C_YELLOW);
    }
  } else {
    // Simplified geometric ornaments for lo LOD
    const loPylonDiam = makeDiamondShape(1.05, 0.90, 0);
    for (let i = 0; i < 3; i++) {
      addFrontOrnamentShape(parts, loPylonDiam, -6.10, 2.4 + i * 2.0, -0.505, C_BLUE);
    }
    const loBandDiam = makeDiamondShape(0.55, 0.34, 0);
    for (let i = 0; i < 6; i++) {
      const ox = -3.2 + i * 1.65;
      addFrontOrnamentShape(parts, loBandDiam, ox, 4.475, -0.425, C_YELLOW);
      addFrontOrnamentShape(parts, loBandDiam, ox, 2.125, -0.425, C_BLUE);
    }
  }

  return finalizeParts(parts);
}

// --- 4. stork_pole (8 m pole, 1.2 m nest, 2 storks, 1 standing) ---

function buildStorkPole(isHi, seed) {
  const rng = makeRng(seed);
  const parts = [];

  const isWoodPole = rng() > 0.65;
  const poleHex = isWoodPole ? 0x57473a : 0x9b9c98;
  const nestHex = 0x6b5b45;
  const nestDarkHex = 0x524433;
  const storkWhite = 0xf4f4f0;
  const storkBlack = 0x1c1e21;
  const storkRed = 0xc93828;
  const metalHex = 0x5d6266;

  // Pole: 8.0 m tall (y: 0..8.0)
  addCyl(parts, 0.095, 0.145, 8.0, isHi ? 8 : 5, 0, 4.0, 0, poleHex, 1.0);

  // Metal nest support platform at y = 7.82
  addBox(parts, 1.06, 0.05, 0.07, 0, 7.82, 0, metalHex, 1.0);
  addBox(parts, 0.07, 0.05, 1.06, 0, 7.82, 0, metalHex, 0.95);
  if (isHi) {
    // Diagonal braces supporting nest platform
    addBox(parts, 0.56, 0.04, 0.04, -0.24, 7.56, 0, metalHex, 0.92, 0, 0, 0.72);
    addBox(parts, 0.56, 0.04, 0.04, 0.24, 7.56, 0, metalHex, 0.92, 0, 0, -0.72);
    // Lower utility crossarm + 2 small insulators at y = 6.75
    addBox(parts, 0.96, 0.07, 0.07, 0, 6.75, 0, metalHex, 0.96);
    addCyl(parts, 0.04, 0.045, 0.11, 6, -0.36, 6.84, 0, 0xd8d8d2, 1.0);
    addCyl(parts, 0.04, 0.045, 0.11, 6, 0.36, 6.84, 0, 0xd8d8d2, 1.0);
  }

  // Nest: 1.2 m diameter (r = 0.60 m), y: 7.85..8.38
  if (isHi) {
    const nestGeo = new THREE.CylinderGeometry(0.61, 0.44, 0.52, 10, 2, false);
    const posAttr = nestGeo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const vz = posAttr.getZ(i);
      const r = Math.hypot(vx, vz);
      if (r > 0.1) {
        const ang = Math.atan2(vz, vx);
        const wobble = 1.0 + 0.06 * Math.sin(5 * ang + seed) + 0.04 * Math.cos(3 * ang + vy * 4);
        posAttr.setXYZ(i, vx * wobble, vy, vz * wobble);
      }
    }
    nestGeo.computeVertexNormals();
    nestGeo.translate(0, 8.12, 0);
    parts.push(prepPart(nestGeo, nestHex, 1.0));

    // Protruding twig sticks around nest rim (12 organic twigs)
    for (let i = 0; i < 12; i++) {
      const a = (i / 12) * Math.PI * 2 + randRange(rng, -0.15, 0.15);
      const len = randRange(rng, 0.42, 0.62);
      const rad = randRange(rng, 0.46, 0.56);
      const ty = randRange(rng, 7.98, 8.34);
      const pitch = randRange(rng, -0.25, 0.25);
      const tx = Math.cos(a) * rad;
      const tz = Math.sin(a) * rad;
      addCyl(
        parts,
        0.016,
        0.022,
        len,
        4,
        tx,
        ty,
        tz,
        i % 2 === 0 ? nestDarkHex : 0x7b6950,
        randRange(rng, 0.9, 1.08),
        Math.PI / 2 + pitch,
        -a + randRange(rng, 0.3, 0.8),
        0
      );
    }
  } else {
    addCyl(parts, 0.60, 0.45, 0.52, 6, 0, 8.12, 0, nestHex, 1.0);
  }

  // --- Stork 1 (Standing proud on nest rim, looking toward -Z) ---
  const yaw1 = randRange(rng, -0.45, 0.45);
  const s1x = -0.22;
  const s1z = -0.12;
  const cos1 = Math.cos(yaw1);
  const sin1 = Math.sin(yaw1);
  const s1Pos = (lx, ly, lz) => [s1x + lx * cos1 + lz * sin1, 8.38 + ly, s1z - lx * sin1 + lz * cos1];

  if (isHi) {
    // 2 thin red legs
    const [l1x, l1y, l1z] = s1Pos(-0.055, 0.22, 0);
    const [l2x, l2y, l2z] = s1Pos(0.055, 0.22, 0);
    addCyl(parts, 0.013, 0.014, 0.46, 4, l1x, l1y, l1z, storkRed, 1.0);
    addCyl(parts, 0.013, 0.014, 0.46, 4, l2x, l2y, l2z, storkRed, 0.96);

    // Ovoid white body
    const [bx, by, bz] = s1Pos(0, 0.48, 0.02);
    addSphere(parts, 0.16, 6, 4, 0.85, 0.78, 1.45, bx, by, bz, storkWhite, 1.0, 0.15, yaw1, 0);

    // Black flight wingtips & tail
    const [tx, ty, tz] = s1Pos(0, 0.42, 0.23);
    addBox(parts, 0.17, 0.10, 0.20, tx, ty, tz, storkBlack, 1.0, 0.22, yaw1, 0);
    const [w1x, w1y, w1z] = s1Pos(-0.125, 0.46, 0.09);
    const [w2x, w2y, w2z] = s1Pos(0.125, 0.46, 0.09);
    addBox(parts, 0.04, 0.12, 0.24, w1x, w1y, w1z, storkBlack, 1.0, 0.10, yaw1, 0);
    addBox(parts, 0.04, 0.12, 0.24, w2x, w2y, w2z, storkBlack, 1.0, 0.10, yaw1, 0);

    // Slender upright neck leaning forward toward -Z
    const [nx, ny, nz] = s1Pos(0, 0.68, -0.15);
    addCyl(parts, 0.030, 0.042, 0.30, 5, nx, ny, nz, storkWhite, 0.98, -0.18, yaw1, 0);

    // Head
    const [hx, hy, hz] = s1Pos(0, 0.84, -0.18);
    addSphere(parts, 0.058, 6, 4, 0.95, 0.95, 1.15, hx, hy, hz, storkWhite, 1.0, 0, yaw1, 0);

    // Long pointed red beak facing -Z
    const [bkx, bky, bkz] = s1Pos(0, 0.825, -0.32);
    addCone(parts, 0.020, 0.20, 4, bkx, bky, bkz, storkRed, 1.0, -Math.PI / 2 - 0.12, yaw1, 0);
  } else {
    const [l1x, l1y, l1z] = s1Pos(-0.05, 0.22, 0);
    const [l2x, l2y, l2z] = s1Pos(0.05, 0.22, 0);
    addBox(parts, 0.03, 0.44, 0.03, l1x, l1y, l1z, storkRed, 1.0);
    addBox(parts, 0.03, 0.44, 0.03, l2x, l2y, l2z, storkRed, 1.0);
    const [bx, by, bz] = s1Pos(0, 0.49, 0.02);
    addBox(parts, 0.24, 0.20, 0.38, bx, by, bz, storkWhite, 1.0, 0, yaw1, 0);
    const [tx, ty, tz] = s1Pos(0, 0.44, 0.22);
    addBox(parts, 0.20, 0.12, 0.18, tx, ty, tz, storkBlack, 1.0, 0, yaw1, 0);
    const [nx, ny, nz] = s1Pos(0, 0.72, -0.15);
    addBox(parts, 0.08, 0.34, 0.09, nx, ny, nz, storkWhite, 1.0, 0, yaw1, 0);
    const [bkx, bky, bkz] = s1Pos(0, 0.82, -0.29);
    addCone(parts, 0.025, 0.20, 4, bkx, bky, bkz, storkRed, 1.0, -Math.PI / 2, yaw1, 0);
  }

  // --- Stork 2 (Sitting/brooding in nest) ---
  const yaw2 = yaw1 + Math.PI * 0.75 + randRange(rng, -0.3, 0.3);
  const s2x = 0.20;
  const s2z = 0.10;
  const cos2 = Math.cos(yaw2);
  const sin2 = Math.sin(yaw2);
  const s2Pos = (lx, ly, lz) => [s2x + lx * cos2 + lz * sin2, 8.38 + ly, s2z - lx * sin2 + lz * cos2];

  if (isHi) {
    const [bx, by, bz] = s2Pos(0, 0.11, 0);
    addSphere(parts, 0.16, 6, 4, 0.95, 0.72, 1.45, bx, by, bz, storkWhite, 0.97, 0, yaw2, 0);
    const [tx, ty, tz] = s2Pos(0, 0.12, 0.20);
    addBox(parts, 0.18, 0.09, 0.22, tx, ty, tz, storkBlack, 1.0, 0.15, yaw2, 0);
    const [nx, ny, nz] = s2Pos(0, 0.28, -0.16);
    addCyl(parts, 0.028, 0.040, 0.26, 5, nx, ny, nz, storkWhite, 0.98, -0.22, yaw2, 0);
    const [hx, hy, hz] = s2Pos(0, 0.42, -0.20);
    addSphere(parts, 0.056, 6, 4, 0.95, 0.95, 1.15, hx, hy, hz, storkWhite, 1.0, 0, yaw2, 0);
    const [bkx, bky, bkz] = s2Pos(0, 0.40, -0.33);
    addCone(parts, 0.019, 0.19, 4, bkx, bky, bkz, storkRed, 1.0, -Math.PI / 2 - 0.15, yaw2, 0);
  } else {
    const [bx, by, bz] = s2Pos(0, 0.11, 0);
    addBox(parts, 0.24, 0.18, 0.36, bx, by, bz, storkWhite, 0.97, 0, yaw2, 0);
    const [tx, ty, tz] = s2Pos(0, 0.12, 0.19);
    addBox(parts, 0.18, 0.10, 0.18, tx, ty, tz, storkBlack, 1.0, 0, yaw2, 0);
    const [nx, ny, nz] = s2Pos(0, 0.30, -0.15);
    addBox(parts, 0.08, 0.26, 0.09, nx, ny, nz, storkWhite, 1.0, 0, yaw2, 0);
    const [bkx, bky, bkz] = s2Pos(0, 0.39, -0.29);
    addCone(parts, 0.024, 0.19, 4, bkx, bky, bkz, storkRed, 1.0, -Math.PI / 2, yaw2, 0);
  }

  return finalizeParts(parts);
}

// --- 5. stall_melons (canopy stall, melon pile, apple crates, honey jars) ---

function buildStallMelons(isHi, seed) {
  const rng = makeRng(seed);
  const parts = [];

  const tarpPrimary = rng() > 0.5 ? 0x2f6690 : 0x3a7d44;
  const tarpStripe = 0xedeae2;
  const woodHex = 0xa68966;
  const woodDark = 0x7d6346;
  const melonDark = 0x1f5a2b;
  const melonLight = 0x3b7c3e;
  const appleRed = 0xc42b2b;
  const appleGreen = 0x9cb334;
  const honeyAmber = 0xd98c16;
  const honeyGold = 0xebb12e;
  const lidHex = 0xede8dc;

  // 4 Wooden Corner Posts (front taller for sloped awning: front 2.40 m, back 2.08 m)
  addBox(parts, 0.08, 2.40, 0.08, -1.52, 1.20, -0.82, woodDark, 1.0);
  addBox(parts, 0.08, 2.40, 0.08, 1.52, 1.20, -0.82, woodDark, 0.96);
  addBox(parts, 0.08, 2.08, 0.08, -1.52, 1.04, 0.82, woodDark, 0.94);
  addBox(parts, 0.08, 2.08, 0.08, 1.52, 1.04, 0.82, woodDark, 0.92);

  // Sloped Canopy Roof (tilt +0.19 rad around X so -Z front is higher, +Z back is lower)
  const roofTilt = 0.19;
  if (isHi) {
    // 3 striped awning sections + front valance flap
    addBox(parts, 1.12, 0.05, 2.08, -1.12, 2.28, -0.02, tarpPrimary, 1.0, roofTilt, 0, 0);
    addBox(parts, 1.12, 0.05, 2.08, 0.0, 2.28, -0.02, tarpStripe, 0.98, roofTilt, 0, 0);
    addBox(parts, 1.12, 0.05, 2.08, 1.12, 2.28, -0.02, tarpPrimary, 0.96, roofTilt, 0, 0);
    addBox(parts, 3.36, 0.22, 0.04, 0, 2.34, -1.04, tarpPrimary, 0.92);
    // Support rails
    addBox(parts, 3.04, 0.07, 0.06, 0, 2.34, -0.82, woodHex, 0.95);
    addBox(parts, 3.04, 0.07, 0.06, 0, 2.04, 0.82, woodHex, 0.92);
  } else {
    addBox(parts, 3.36, 0.06, 2.06, 0, 2.28, -0.02, tarpPrimary, 1.0, roofTilt, 0, 0);
  }

  // Wooden Counter (left-to-center: x in [-1.52, +0.42], y: 0..0.85)
  if (isHi) {
    addBox(parts, 1.98, 0.06, 0.74, -0.55, 0.85, -0.44, woodHex, 1.02);
    addBox(parts, 1.88, 0.74, 0.06, -0.55, 0.45, -0.76, woodHex, 0.95);
    addBox(parts, 0.07, 0.82, 0.66, -1.46, 0.41, -0.44, woodDark, 0.96);
    addBox(parts, 0.07, 0.82, 0.66, 0.36, 0.41, -0.44, woodDark, 0.94);
    // Watermelon wooden slat pallet & low pen on right (x in [+0.48, +1.48])
    addBox(parts, 1.02, 0.10, 1.12, 0.98, 0.05, -0.18, woodDark, 0.95);
    addBox(parts, 1.02, 0.24, 0.05, 0.98, 0.22, -0.71, woodHex, 0.98);
    addBox(parts, 1.02, 0.24, 0.05, 0.98, 0.22, 0.35, woodHex, 0.94);
    addBox(parts, 0.05, 0.24, 1.01, 0.50, 0.22, -0.18, woodHex, 0.96);
    addBox(parts, 0.05, 0.24, 1.01, 1.46, 0.22, -0.18, woodHex, 0.96);
  } else {
    addBox(parts, 1.96, 0.86, 0.72, -0.55, 0.43, -0.44, woodHex, 0.98);
    addBox(parts, 1.02, 0.26, 1.08, 0.98, 0.13, -0.18, woodDark, 0.95);
  }

  // Pile of Watermelons (купа кавунів) on right pallet
  const melonCoords = isHi
    ? [
        [0.74, 0.25, -0.44],
        [1.18, 0.25, -0.42],
        [0.72, 0.25, 0.02],
        [1.16, 0.25, 0.05],
        [0.95, 0.25, -0.18],
        [0.84, 0.48, -0.28],
        [1.14, 0.48, -0.16],
        [0.98, 0.68, -0.22],
      ]
    : [
        [0.76, 0.38, -0.36],
        [1.18, 0.38, -0.34],
        [0.96, 0.38, 0.06],
        [0.98, 0.62, -0.20],
      ];
  for (let i = 0; i < melonCoords.length; i++) {
    const [mx, my, mz] = melonCoords[i];
    const r = randRange(rng, 0.15, 0.18);
    const yaw = randRange(rng, 0, Math.PI);
    const hex = i % 2 === 0 ? melonDark : melonLight;
    addSphere(
      parts,
      r,
      isHi ? 5 : 4,
      isHi ? 4 : 3,
      1.22,
      0.92,
      0.95,
      mx,
      my,
      mz,
      hex,
      randRange(rng, 0.92, 1.08),
      0,
      yaw,
      randRange(rng, -0.15, 0.15)
    );
  }

  // 2 Crates of Apples (ящики яблук) on left side of counter
  const crateXs = [-1.18, -0.64];
  for (let c = 0; c < 2; c++) {
    const cx = crateXs[c];
    const aHex = c === 0 ? appleRed : appleGreen;
    // Slightly tilted forward toward road (-Z) so produce is clearly visible
    addBox(parts, 0.46, 0.15, 0.38, cx, 0.97, -0.45, woodHex, 0.92, -0.16, 0, 0);
    // Apple fill mound sitting inside top of crate (offset > 0.02 m above crate bottom)
    addBox(parts, 0.40, 0.07, 0.32, cx, 1.04, -0.46, aHex, 0.88, -0.16, 0, 0);
    if (isHi) {
      const apples = [
        [-0.11, 1.09, -0.52],
        [0.08, 1.10, -0.49],
        [-0.02, 1.11, -0.38],
      ];
      for (const [ax, ay, az] of apples) {
        addSphere(parts, 0.052, 4, 3, 1, 0.95, 1, cx + ax, ay, az, aHex, randRange(rng, 0.95, 1.08));
      }
    }
  }

  // Jars of Honey (банки меду) on right side of counter
  const jars = isHi
    ? [
        [-0.20, -0.38, 0.072, 0.21, honeyAmber],
        [-0.02, -0.44, 0.072, 0.21, honeyGold],
        [0.16, -0.36, 0.058, 0.16, honeyAmber],
        [0.24, -0.54, 0.058, 0.16, honeyGold],
      ]
    : [
        [-0.16, -0.42, 0.072, 0.20, honeyAmber],
        [0.04, -0.42, 0.072, 0.20, honeyGold],
        [0.22, -0.46, 0.060, 0.16, honeyAmber],
      ];
  for (const [jx, jz, jr, jh, jHex] of jars) {
    if (isHi) {
      addCyl(parts, jr, jr, jh, 5, jx, 0.88 + jh * 0.5, jz, jHex, 1.0);
      addCyl(parts, jr * 0.72, jr * 0.72, 0.032, 5, jx, 0.88 + jh + 0.016, jz, lidHex, 1.0);
    } else {
      addBox(parts, jr * 1.8, jh, jr * 1.8, jx, 0.88 + jh * 0.5, jz, jHex, 1.0);
    }
  }

  return finalizeParts(parts);
}

// --- 6. haystack (three 1.5 m round pressed straw bales) ---

function addHayBale(parts, x, y, z, yaw, isHi, baleSeed) {
  const r = 0.75;
  const len = 1.20;
  const strawHex = 0xd4b45a;
  const endHex = 0xb8953e;
  const twineHex = 0x785e33;

  if (isHi) {
    const geo = new THREE.CylinderGeometry(r, r, len, 14, 3, false);
    const posAttr = geo.attributes.position;
    for (let i = 0; i < posAttr.count; i++) {
      const vx = posAttr.getX(i);
      const vy = posAttr.getY(i);
      const vz = posAttr.getZ(i);
      const rad = Math.hypot(vx, vz);
      if (rad > 0.1) {
        const ang = Math.atan2(vz, vx);
        // Subtle organic straw irregularity in [-0.02, +0.01] so twine at r+0.032 clears by >= 0.02 m
        const d =
          -0.005 +
          0.009 * Math.sin(3 * ang + baleSeed * 2.1 + vy * 2.4) +
          0.006 * Math.cos(5 * ang - baleSeed * 1.3);
        const s = (rad + d) / rad;
        posAttr.setXYZ(i, vx * s, vy, vz * s);
      }
    }
    geo.computeVertexNormals();
    geo.rotateX(Math.PI / 2); // cylinder axis along Z (faces -Z / +Z)
    geo.rotateY(yaw);
    geo.translate(x, y, z);
    parts.push(prepPart(geo, strawHex, 0.96 + (baleSeed % 3) * 0.03));

    // 3 twine straps wrapping around bale (radius r + 0.032 -> >= 0.022 m clearance)
    for (const tz of [-0.38, 0.0, 0.38]) {
      const tGeo = new THREE.CylinderGeometry(r + 0.032, r + 0.032, 0.032, 14, 1, true);
      tGeo.rotateX(Math.PI / 2);
      tGeo.translate(0, 0, tz);
      tGeo.rotateY(yaw);
      tGeo.translate(x, y, z);
      parts.push(prepPart(tGeo, twineHex, 1.0));
    }

    // Recessed/layered inner spiral core disks on both ends (offset 0.024 m proud of flat ends)
    const frontDisk = new THREE.CircleGeometry(0.34, 10);
    frontDisk.rotateY(Math.PI); // face -Z
    frontDisk.translate(0, 0, -len * 0.5 - 0.024);
    frontDisk.rotateY(yaw);
    frontDisk.translate(x, y, z);
    parts.push(prepPart(frontDisk, endHex, 0.92));

    const backDisk = new THREE.CircleGeometry(0.34, 10);
    backDisk.translate(0, 0, len * 0.5 + 0.024);
    backDisk.rotateY(yaw);
    backDisk.translate(x, y, z);
    parts.push(prepPart(backDisk, endHex, 0.92));
  } else {
    addCyl(parts, r, r, len, 10, x, y, z, strawHex, 0.96 + (baleSeed % 3) * 0.03, Math.PI / 2, yaw, 0);
    addCyl(parts, r + 0.03, r + 0.03, 0.05, 10, x, y, z, twineHex, 1.0, Math.PI / 2, yaw, 0, true);
  }
}

function buildHaystack(isHi, seed) {
  const rng = makeRng(seed);
  const parts = [];

  const y1 = randRange(rng, -0.18, 0.18);
  const y2 = randRange(rng, -0.18, 0.18);
  const y3 = randRange(rng, -0.14, 0.14);

  // Two bottom bales side by side along X, third nested solidly on top
  addHayBale(parts, -0.78, 0.75, randRange(rng, -0.06, 0.06), y1, isHi, seed * 3 + 1);
  addHayBale(parts, 0.78, 0.75, randRange(rng, -0.06, 0.06), y2, isHi, seed * 3 + 2);
  addHayBale(parts, 0.0, 2.01, randRange(rng, -0.05, 0.05), y3, isHi, seed * 3 + 3);

  return finalizeParts(parts);
}

// --- 7. well_crane (криниця-журавель) ---

function buildWellCrane(isHi, seed) {
  const rng = makeRng(seed);
  const parts = [];

  const timberHex = 0x7a5e42;
  const timberDark = 0x54402d;
  const timberLight = 0x8f7151;
  const ironHex = 0x3a3d40;
  const bucketHex = rng() > 0.5 ? 0x9ea4aa : 0x8c6a48;
  const stoneHex = 0x7e7d78;
  const waterDark = 0x1c2529;

  const wellX = -1.35;
  const postX = 0.45;
  const pivotY = 3.65;
  const tilt = randRange(rng, 0.34, 0.46); // rad (~20..26 deg), well end raised

  // 1. Well Curbing (зруб) centered at (wellX, 0, 0)
  if (isHi) {
    for (let tier = 0; tier < 3; tier++) {
      const ty = 0.14 + tier * 0.28;
      const shade = 0.94 + tier * 0.04;
      // Front & back horizontal logs (extending slightly past corners for authentic log-cabin joints)
      addBox(parts, 1.24, 0.24, 0.15, wellX, ty, -0.50, timberHex, shade);
      addBox(parts, 1.24, 0.24, 0.15, wellX, ty, 0.50, timberHex, shade * 0.96);
      // Left & right side logs
      addBox(parts, 0.15, 0.24, 1.24, wellX - 0.50, ty + 0.04, 0, timberDark, shade);
      addBox(parts, 0.15, 0.24, 1.24, wellX + 0.50, ty + 0.04, 0, timberDark, shade * 0.96);
    }
    // Dark recessed interior shadow & small bucket rest shelf
    addBox(parts, 0.84, 0.06, 0.84, wellX, 0.25, 0, waterDark, 1.0);
    addBox(parts, 0.36, 0.05, 0.96, wellX - 0.46, 0.89, 0, timberLight, 1.0);
    // Low wooden step/trough beside well
    addBox(parts, 0.65, 0.14, 0.34, wellX, 0.07, -0.82, timberLight, 0.95);
  } else {
    addBox(parts, 1.15, 0.86, 1.15, wellX, 0.43, 0, timberHex, 1.0);
    addBox(parts, 0.84, 0.04, 0.84, wellX, 0.88, 0, waterDark, 1.0);
  }

  // 2. Upright Forked Pivot Post (соха) at x = postX
  addCyl(parts, 0.11, 0.15, 3.45, isHi ? 6 : 4, postX, 1.725, 0, timberDark, 1.0);
  if (isHi) {
    // Y-fork prongs flanking sweep beam in Z
    addCyl(parts, 0.065, 0.085, 0.72, 5, postX, 3.60, -0.12, timberDark, 0.98, -0.26, 0, 0);
    addCyl(parts, 0.065, 0.085, 0.72, 5, postX, 3.60, 0.12, timberDark, 0.94, 0.26, 0, 0);
    // Iron pivot axle pin
    addCyl(parts, 0.028, 0.028, 0.44, 5, postX, pivotY, 0, ironHex, 1.0, Math.PI / 2, 0, 0);
    // Ground braces
    addBox(parts, 0.85, 0.09, 0.09, postX - 0.34, 0.42, 0, timberHex, 0.95, 0, 0, 0.92);
    addBox(parts, 0.85, 0.09, 0.09, postX + 0.34, 0.42, 0, timberHex, 0.95, 0, 0, -0.92);
  } else {
    addBox(parts, 0.12, 0.65, 0.10, postX, 3.58, -0.12, timberDark, 0.98);
    addBox(parts, 0.12, 0.65, 0.10, postX, 3.58, 0.12, timberDark, 0.94);
  }

  // 3. Tilted Long Sweep Beam (журавель) pivoted at (postX, pivotY, 0)
  // Exact geometry so well-end tip sits directly over wellX!
  const lFront = (postX - wellX) / Math.cos(tilt);
  const lBack = 2.25;
  const beamLen = lFront + lBack;
  const midOffset = (lBack - lFront) * 0.5;
  const beamMidX = postX + midOffset * Math.cos(tilt);
  const beamMidY = pivotY - midOffset * Math.sin(tilt);

  // Cylinder default axis is +Y; rotateZ(Math.PI/2 - tilt) aligns +Y toward (-cos(tilt), +sin(tilt))
  const beamRz = Math.PI / 2 - tilt;
  if (isHi) {
    addCyl(parts, 0.055, 0.105, beamLen, 6, beamMidX, beamMidY, 0, timberLight, 1.0, 0, 0, beamRz);
    addBox(parts, 0.16, 0.16, 0.18, postX, pivotY, 0, ironHex, 1.0, 0, 0, -tilt);
  } else {
    addBox(parts, beamLen, 0.14, 0.14, beamMidX, beamMidY, 0, timberLight, 1.0, 0, 0, -tilt);
  }

  // Counterweight boulder / heavy block at +X butt end
  const buttX = postX + (lBack - 0.15) * Math.cos(tilt);
  const buttY = pivotY - (lBack - 0.15) * Math.sin(tilt);
  if (isHi) {
    addCyl(parts, 0.22, 0.25, 0.48, 6, buttX, buttY - 0.18, 0, stoneHex, 1.0, 0, 0.3, -tilt * 0.5);
    addBox(parts, 0.08, 0.42, 0.32, buttX, buttY - 0.06, 0, ironHex, 1.0, 0, 0, -tilt);
  } else {
    addBox(parts, 0.42, 0.46, 0.36, buttX, buttY - 0.16, 0, stoneHex, 1.0);
  }

  // 4. Vertical Dipping Pole (ключ) & Hanging Bucket right over well center
  const tipY = pivotY + (postX - wellX) * Math.tan(tilt);
  const bucketTopY = 1.48;
  const poleLen = tipY - bucketTopY;
  if (isHi) {
    addCyl(parts, 0.022, 0.026, poleLen, 5, wellX, bucketTopY + poleLen * 0.5, 0, timberHex, 1.02);
    // Bucket body
    addCyl(parts, 0.16, 0.125, 0.30, 8, wellX, bucketTopY - 0.24, 0, bucketHex, 1.0);
    // Bail handle connecting bucket rim to pole
    addBox(parts, 0.022, 0.16, 0.022, wellX - 0.08, bucketTopY - 0.04, 0, ironHex, 1.0, 0, 0, -0.58);
    addBox(parts, 0.022, 0.16, 0.022, wellX + 0.08, bucketTopY - 0.04, 0, ironHex, 1.0, 0, 0, 0.58);
  } else {
    addBox(parts, 0.05, poleLen, 0.05, wellX, bucketTopY + poleLen * 0.5, 0, timberHex, 1.0);
    addCyl(parts, 0.16, 0.125, 0.30, 6, wellX, bucketTopY - 0.16, 0, bucketHex, 1.0);
  }

  return finalizeParts(parts);
}

// --- 8. km_post (Sign 5.68, clean empty blue field facing -Z) ---

function buildKmPost(isHi, seed) {
  const rng = makeRng(seed);
  const parts = [];

  const postHex = 0x9da3a8;
  const baseHex = 0x8e908d;
  const blueHex = 0x004c97;
  const whiteHex = 0xf2f2f0;
  const capHex = 0x3b3f44;
  const shade = randRange(rng, 0.96, 1.02);

  // Steel post (y: 0..2.00 m)
  if (isHi) {
    addCyl(parts, 0.095, 0.115, 0.12, 8, 0, 0.06, 0, baseHex, shade);
    addCyl(parts, 0.032, 0.032, 1.88, 8, 0, 1.06, 0, postHex, shade);
    addCyl(parts, 0.038, 0.036, 0.04, 8, 0, 2.02, 0, capHex, 1.0);
    // 2 Rear mounting clamp brackets
    addBox(parts, 0.09, 0.04, 0.05, 0, 1.86, -0.02, postHex, 0.90);
    addBox(parts, 0.09, 0.04, 0.05, 0, 1.64, -0.02, postHex, 0.90);
    // Galvanized metal backing plate (z: -0.052..-0.040)
    addBox(parts, 0.56, 0.40, 0.012, 0, 1.75, -0.046, postHex, 0.95);
  } else {
    addCyl(parts, 0.034, 0.036, 2.00, 5, 0, 1.00, 0, postHex, shade);
  }

  // Front sign face (z: -0.064..-0.052): clean blue inner field (0.50 x 0.34 m) + flush 4-strip white border
  // Zero coplanar overlap!
  const faceZ = -0.058;
  const faceD = 0.012;
  addBox(parts, 0.50, 0.34, faceD, 0, 1.75, faceZ, blueHex, shade);
  addBox(parts, 0.56, 0.03, faceD, 0, 1.935, faceZ, whiteHex, shade);
  addBox(parts, 0.56, 0.03, faceD, 0, 1.565, faceZ, whiteHex, shade);
  addBox(parts, 0.03, 0.34, faceD, -0.265, 1.75, faceZ, whiteHex, shade);
  addBox(parts, 0.03, 0.34, faceD, 0.265, 1.75, faceZ, whiteHex, shade);

  return finalizeParts(parts);
}

// --- 9. barrier_4m (4 m W-beam guardrail, top at 0.75 m, 2 posts, along X) ---

function makeWBeamGeometry(isHi) {
  // 2D cross-section in shape (shapeX = -zDesired, shapeY = yDesired)
  // After translate(0, 0, -2) and rotateY(+PI/2): x' = z (-2..+2), y' = y, z' = -shapeX
  // So positive shapeX protrudes toward -Z (facing the road)!
  const frontPts = isHi
    ? [
        [-0.020, 0.75],
        [0.065, 0.70],
        [0.065, 0.65],
        [-0.015, 0.595],
        [0.065, 0.54],
        [0.065, 0.49],
        [-0.020, 0.44],
      ]
    : [
        [-0.020, 0.75],
        [0.065, 0.675],
        [-0.015, 0.595],
        [0.065, 0.515],
        [-0.020, 0.44],
      ];

  const thick = 0.022; // >= 0.02 m separation between front & back steel faces
  const shape = new THREE.Shape();
  shape.moveTo(frontPts[0][0], frontPts[0][1]);
  for (let i = 1; i < frontPts.length; i++) {
    shape.lineTo(frontPts[i][0], frontPts[i][1]);
  }
  for (let i = frontPts.length - 1; i >= 0; i--) {
    shape.lineTo(frontPts[i][0] - thick, frontPts[i][1]);
  }
  shape.closePath();

  const geo = new THREE.ExtrudeGeometry(shape, {
    depth: 4.0,
    bevelEnabled: false,
    steps: 1,
    curveSegments: 1,
  });
  geo.translate(0, 0, -2.0);
  geo.rotateY(Math.PI / 2);
  return geo;
}

function buildBarrier4m(isHi, seed) {
  const rng = makeRng(seed);
  const parts = [];

  const steelHex = 0xa8aeb3;
  const postHex = 0x8f959a;
  const holderHex = 0x303336;
  const reflectorHex = 0xcc2424; // red right-side reflector per DSTU 8751:2017
  const shade = randRange(rng, 0.96, 1.03);

  // Corrugated W-beam (x: -2.0..+2.0, y: 0.44..0.75, front facing -Z)
  parts.push(prepPart(makeWBeamGeometry(isHi), steelHex, shade));

  // 2 Posts at x = -1.0 and x = +1.0 (tiles seamlessly at 2.0 m spacing across 4 m sections)
  for (const px of [-1.0, 1.0]) {
    if (isHi) {
      // I-beam / C-channel post behind beam (z: +0.08..+0.20, y: 0..0.74)
      addBox(parts, 0.03, 0.74, 0.12, px, 0.37, 0.14, postHex, shade);
      addBox(parts, 0.10, 0.74, 0.022, px, 0.37, 0.089, postHex, shade * 0.97);
      addBox(parts, 0.10, 0.74, 0.022, px, 0.37, 0.191, postHex, shade * 0.94);
      // Console spacer block between post and W-beam back (z: +0.037..+0.08)
      addBox(parts, 0.09, 0.22, 0.045, px, 0.595, 0.058, postHex, shade * 0.92);
      // Cat's-eye reflector tucked in W-beam center valley (valley at z=+0.015, lens at z=-0.038)
      addBox(parts, 0.11, 0.075, 0.032, px, 0.595, -0.002, holderHex, 1.0);
      addBox(parts, 0.09, 0.055, 0.022, px, 0.595, -0.029, reflectorHex, 1.0);
    } else {
      addBox(parts, 0.10, 0.74, 0.12, px, 0.37, 0.12, postHex, shade);
      addBox(parts, 0.11, 0.065, 0.042, px, 0.595, -0.018, reflectorHex, 1.0);
    }
  }

  // End splice reinforcement plates (hi only, on back side z: +0.042..+0.064)
  if (isHi) {
    addBox(parts, 0.14, 0.24, 0.022, -1.92, 0.595, 0.053, postHex, shade * 0.93);
    addBox(parts, 0.14, 0.24, 0.022, 1.92, 0.595, 0.053, postHex, shade * 0.93);
  }

  return finalizeParts(parts);
}

// --- 10. whitewashed_trunk (lower 1.4 m, r ≈ 0.16 m, slightly uneven) ---

function buildWhitewashedTrunk(isHi, seed) {
  const rng = makeRng(seed);
  const radSegs = isHi ? 16 : 8;
  const hSegs = isHi ? 10 : 5;
  const height = 1.40;

  const p1 = randRange(rng, 0, Math.PI * 2);
  const p2 = randRange(rng, 0, Math.PI * 2);
  const p3 = randRange(rng, 0, Math.PI * 2);
  const leanX = randRange(rng, -0.035, 0.035);
  const leanZ = randRange(rng, -0.035, 0.035);

  const indexed = new THREE.CylinderGeometry(0.155, 0.165, height, radSegs, hSegs, false);
  indexed.translate(0, height * 0.5, 0);

  const pos = indexed.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const vx = pos.getX(i);
    const vy = pos.getY(i);
    const vz = pos.getZ(i);
    const r0 = Math.hypot(vx, vz);
    const t = vy / height;
    const ox = leanX * Math.sin(t * Math.PI * 0.85);
    const oz = leanZ * Math.sin(t * Math.PI * 0.75);

    if (r0 > 1e-4) {
      const ang = Math.atan2(vz, vx);
      const flareT = Math.max(0, 1.0 - vy / 0.36);
      const flare =
        flareT * flareT * (0.042 + 0.022 * Math.cos(3 * ang + p1) + 0.014 * Math.sin(5 * ang + p2));
      const bump =
        0.011 * Math.sin(3 * ang + 2.3 * vy + p1) +
        0.007 * Math.cos(5 * ang - 3.0 * vy + p2) +
        0.005 * Math.sin(2 * ang + 4.2 * vy + p3);
      const rNew = Math.max(0.11, r0 + flare + bump);
      pos.setXYZ(i, (vx / r0) * rNew + ox, vy, (vz / r0) * rNew + oz);
    } else {
      pos.setXYZ(i, vx + ox, vy, vz + oz);
    }
  }

  indexed.computeVertexNormals();
  const geo = indexed.toNonIndexed();
  indexed.dispose();

  for (const name of Object.keys(geo.attributes)) {
    if (name !== 'position' && name !== 'normal') {
      geo.deleteAttribute(name);
    }
  }

  // Per-vertex linear RGB color: chalky lime whitewash up to ~1.25 m, raw bark above, earthy base
  const gPos = geo.attributes.position;
  const gNorm = geo.attributes.normal;
  const count = gPos.count;
  const colors = new Float32Array(count * 3);
  const limeLin = hexToLinear(0xeaeae4, 1.0);
  const barkLin = hexToLinear(0x4b463f, 1.0);
  const soilLin = hexToLinear(0x9c9586, 1.0);

  for (let i = 0; i < count; i++) {
    const vx = gPos.getX(i);
    const vy = gPos.getY(i);
    const vz = gPos.getZ(i);
    const ny = gNorm.getY(i);
    const ang = Math.atan2(vz, vx);
    const limeTop = 1.24 + 0.04 * Math.sin(3 * ang + p1) + 0.022 * Math.cos(5 * ang + p2);

    let r;
    let g;
    let b;
    if (ny > 0.85 || vy >= limeTop) {
      // Top bark section & top cap
      const s = 0.94 + 0.12 * Math.sin(7 * ang + p3);
      r = barkLin[0] * s;
      g = barkLin[1] * s;
      b = barkLin[2] * s;
    } else if (vy < 0.12) {
      const k = Math.max(0, Math.min(1, vy / 0.12));
      r = soilLin[0] * (1 - k) + limeLin[0] * k;
      g = soilLin[1] * (1 - k) + limeLin[1] * k;
      b = soilLin[2] * (1 - k) + limeLin[2] * k;
    } else {
      const s = 0.96 + 0.05 * Math.cos(6 * ang + vy * 3.0 + p2);
      r = Math.min(1, limeLin[0] * s);
      g = Math.min(1, limeLin[1] * s);
      b = Math.min(1, limeLin[2] * s);
    }
    colors[i * 3] = r;
    colors[i * 3 + 1] = g;
    colors[i * 3 + 2] = b;
  }

  geo.setAttribute('color', new THREE.BufferAttribute(colors, 3));
  geo.setAttribute('glow', new THREE.BufferAttribute(new Float32Array(count), 1));
  geo.computeBoundingBox();
  geo.computeBoundingSphere();
  return geo;
}

// --- Public Entry Point ---

export function buildProp(id, detail = 'hi', seed = 1) {
  const isHi = detail !== 'lo';
  const s = Number.isFinite(seed) ? seed : 1;

  switch (id) {
    case 'stop_mosaic':
      return buildStopMosaic(isHi, s);
    case 'stop_petrykivka':
      return buildStopPetrykivka(isHi, s);
    case 'stela_region':
      return buildStelaRegion(isHi, s);
    case 'stork_pole':
      return buildStorkPole(isHi, s);
    case 'stall_melons':
      return buildStallMelons(isHi, s);
    case 'haystack':
      return buildHaystack(isHi, s);
    case 'well_crane':
      return buildWellCrane(isHi, s);
    case 'km_post':
      return buildKmPost(isHi, s);
    case 'barrier_4m':
      return buildBarrier4m(isHi, s);
    case 'whitewashed_trunk':
      return buildWhitewashedTrunk(isHi, s);
    default:
      throw new Error(`Unknown roadside prop id: ${id}`);
  }
}
