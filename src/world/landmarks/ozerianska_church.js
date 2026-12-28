import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const INFO = {
  id: 'ozerianska_church',
  name: {
    uk: 'Свято-Озерянський храм (Холодна Гора)',
    en: 'Holy Ozerianska Church (Kholodna Hora)',
    de: 'Heilige Oserjanska-Kirche (Cholodna Hora)',
  },
  footprint: [30, 45],
  height: 40.5,
};

// --- Color utilities (sRGB hex -> linear RGB, deterministic ±4 % variation) ---

function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function hexToLinear(hex) {
  const r = ((hex >> 16) & 255) / 255;
  const g = ((hex >> 8) & 255) / 255;
  const b = (hex & 255) / 255;
  return [srgbToLinear(r), srgbToLinear(g), srgbToLinear(b)];
}

function varyColor(rgb, seed, spread = 0.04) {
  const s = Math.sin(seed * 12.9898 + 78.233) * 43758.5453;
  const frac = s - Math.floor(s);
  const k = 1 - spread + frac * (spread * 2);
  return [rgb[0] * k, rgb[1] * k, rgb[2] * k];
}

const PALETTE = {
  brick: hexToLinear(0x7c3127),       // темно-червона цегла
  brickDark: hexToLinear(0x64261e),   // цокольна цегла
  trim: hexToLinear(0xe2d9c8),        // світлі пояски, лиштви, карнизи
  roof: hexToLinear(0x32574a),        // патинована мідь схилів даху
  dome: hexToLinear(0x437261),        // світліша патина бань і шатра
  gold: hexToLinear(0xd4a43f),        // позолота хрестів і яблук
  glass: hexToLinear(0x1e242c),       // темне скло вдень (glow = 1 вночі)
  belfryVoid: hexToLinear(0x161212),  // темна глибина арок дзвіниці
  door: hexToLinear(0x332117),        // темні дубові двері порталів
  steps: hexToLinear(0x6e665e),       // кам'яні сходи ґанку
};

// --- Low-level geometry builders (strictly CCW outward normals) ---

function pushTri(pos, norm, a, b, c) {
  const ux = b[0] - a[0];
  const uy = b[1] - a[1];
  const uz = b[2] - a[2];
  const vx = c[0] - a[0];
  const vy = c[1] - a[1];
  const vz = c[2] - a[2];
  let nx = uy * vz - uz * vy;
  let ny = uz * vx - ux * vz;
  let nz = ux * vy - uy * vx;
  const len = Math.hypot(nx, ny, nz) || 1;
  nx /= len;
  ny /= len;
  nz /= len;
  pos.push(a[0], a[1], a[2], b[0], b[1], b[2], c[0], c[1], c[2]);
  norm.push(nx, ny, nz, nx, ny, nz, nx, ny, nz);
}

function pushQuad(pos, norm, a, b, c, d) {
  pushTri(pos, norm, a, b, c);
  pushTri(pos, norm, a, c, d);
}

function buildFromArrays(pos, norm) {
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  geo.setAttribute('normal', new THREE.Float32BufferAttribute(norm, 3));
  return geo;
}

/**
 * Axis-aligned box with base at y = 0, top at y = h, centered in X and Z.
 * Optional skipBottom / skipBack omit hidden interior faces; ySplit splits
 * vertical walls at y = ySplit so bottom dirt darkening stays near y = 0.
 */
function makeBox(w, h, d, opts = {}) {
  const hw = w * 0.5;
  const hd = d * 0.5;
  const skipBottom = Boolean(opts.skipBottom);
  const skipBack = Boolean(opts.skipBack);
  const ySplit = opts.ySplit && opts.ySplit > 0.1 && opts.ySplit < h - 0.1 ? opts.ySplit : 0;
  const ys = ySplit ? [0, ySplit, h] : [0, h];
  const pos = [];
  const norm = [];

  for (let i = 0; i < ys.length - 1; i++) {
    const y0 = ys[i];
    const y1 = ys[i + 1];
    // +Z front
    pushQuad(pos, norm, [-hw, y0, hd], [hw, y0, hd], [hw, y1, hd], [-hw, y1, hd]);
    // -Z back
    if (!skipBack) {
      pushQuad(pos, norm, [hw, y0, -hd], [-hw, y0, -hd], [-hw, y1, -hd], [hw, y1, -hd]);
    }
    // +X right
    pushQuad(pos, norm, [hw, y0, hd], [hw, y0, -hd], [hw, y1, -hd], [hw, y1, hd]);
    // -X left
    pushQuad(pos, norm, [-hw, y0, -hd], [-hw, y0, hd], [-hw, y1, hd], [-hw, y1, -hd]);
  }
  // +Y top
  pushQuad(pos, norm, [-hw, h, hd], [hw, h, hd], [hw, h, -hd], [-hw, h, -hd]);
  // -Y bottom
  if (!skipBottom) {
    pushQuad(pos, norm, [-hw, 0, -hd], [hw, 0, -hd], [hw, 0, hd], [-hw, 0, hd]);
  }
  return buildFromArrays(pos, norm);
}

/**
 * Rectangular frustum (hipped roof), base bw x bd at y = 0, top tw x td at y = h.
 */
function makeFrustum(bw, bd, tw, td, h, skipBottom = true) {
  const hbw = bw * 0.5;
  const hbd = bd * 0.5;
  const htw = tw * 0.5;
  const htd = td * 0.5;
  const pos = [];
  const norm = [];

  // +Z slope
  pushQuad(pos, norm, [-hbw, 0, hbd], [hbw, 0, hbd], [htw, h, htd], [-htw, h, htd]);
  // -Z slope
  pushQuad(pos, norm, [hbw, 0, -hbd], [-hbw, 0, -hbd], [-htw, h, -htd], [htw, h, -htd]);
  // +X slope
  pushQuad(pos, norm, [hbw, 0, hbd], [hbw, 0, -hbd], [htw, h, -htd], [htw, h, htd]);
  // -X slope
  pushQuad(pos, norm, [-hbw, 0, -hbd], [-hbw, 0, hbd], [-htw, h, htd], [-htw, h, -htd]);
  // +Y top cap
  if (tw > 0.01 && td > 0.01) {
    pushQuad(pos, norm, [-htw, h, htd], [htw, h, htd], [htw, h, -htd], [-htw, h, -htd]);
  }
  if (!skipBottom) {
    pushQuad(pos, norm, [-hbw, 0, -hbd], [hbw, 0, -hbd], [hbw, 0, hbd], [-hbw, 0, hbd]);
  }
  return buildFromArrays(pos, norm);
}

/**
 * Triangular gable wall prism (ridge along Z, triangular walls at ±Z).
 * Used for brick gable ends and pediments.
 */
function makeGablePrism(spanX, h, lenZ, skipBottom = true) {
  const hx = spanX * 0.5;
  const hz = lenZ * 0.5;
  const pos = [];
  const norm = [];

  // +Z gable triangle
  pushTri(pos, norm, [-hx, 0, hz], [hx, 0, hz], [0, h, hz]);
  // -Z gable triangle
  pushTri(pos, norm, [hx, 0, -hz], [-hx, 0, -hz], [0, h, -hz]);
  // +X slope
  pushQuad(pos, norm, [hx, 0, hz], [hx, 0, -hz], [0, h, -hz], [0, h, hz]);
  // -X slope
  pushQuad(pos, norm, [-hx, 0, -hz], [-hx, 0, hz], [0, h, hz], [0, h, -hz]);
  if (!skipBottom) {
    pushQuad(pos, norm, [-hx, 0, -hz], [hx, 0, -hz], [hx, 0, hz], [-hx, 0, hz]);
  }
  return buildFromArrays(pos, norm);
}

/**
 * Sloped gable roof shell only (two overhanging copper planes, open gable ends)
 * so red brick gable ends remain cleanly exposed with zero coplanar overlap.
 */
function makeGableRoofShell(spanX, h, lenZ, thickness = 0.14) {
  const hx = spanX * 0.5;
  const hz = lenZ * 0.5;
  const t = thickness;
  const pos = [];
  const norm = [];

  // +X outer roof slope
  pushQuad(pos, norm, [hx, 0, hz], [hx, 0, -hz], [0, h, -hz], [0, h, hz]);
  // -X outer roof slope
  pushQuad(pos, norm, [-hx, 0, -hz], [-hx, 0, hz], [0, h, hz], [0, h, -hz]);
  // +Z overhanging bargeboard edges (outward normal +Z)
  pushQuad(pos, norm, [0, h - t, hz], [hx, -t, hz], [hx, 0, hz], [0, h, hz]);
  pushQuad(pos, norm, [-hx, -t, hz], [0, h - t, hz], [0, h, hz], [-hx, 0, hz]);
  // -Z overhanging bargeboard edges (outward normal -Z)
  pushQuad(pos, norm, [hx, -t, -hz], [0, h - t, -hz], [0, h, -hz], [hx, 0, -hz]);
  pushQuad(pos, norm, [0, h - t, -hz], [-hx, -t, -hz], [-hx, 0, -hz], [0, h, -hz]);
  return buildFromArrays(pos, norm);
}

/**
 * Outward-facing single quad centered at local (0, h/2, 0), facing +Z.
 */
function makeFrontQuad(w, h) {
  const hw = w * 0.5;
  const pos = [];
  const norm = [];
  pushQuad(pos, norm, [-hw, 0, 0], [hw, 0, 0], [hw, h, 0], [-hw, h, 0]);
  return buildFromArrays(pos, norm);
}

/**
 * Neo-Byzantine / Russian-Revival helmet-bulbous dome built via LatheGeometry.
 * Profile points run strictly bottom -> top (increasing y, r > 0) for outward CCW normals.
 */
function makeDomeLathe(rBase, rMax, height, radialSeg, profileDetail) {
  let pts;
  if (profileDetail === 'hi-large') {
    pts = [
      new THREE.Vector2(rBase * 0.96, 0.0),
      new THREE.Vector2(rBase * 1.01, height * 0.08),
      new THREE.Vector2(rMax, height * 0.24),
      new THREE.Vector2(rMax * 0.97, height * 0.42),
      new THREE.Vector2(rMax * 0.85, height * 0.58),
      new THREE.Vector2(rMax * 0.64, height * 0.72),
      new THREE.Vector2(rMax * 0.36, height * 0.84),
      new THREE.Vector2(rMax * 0.14, height * 0.93),
      new THREE.Vector2(0.06, height),
    ];
  } else if (profileDetail === 'hi-small') {
    pts = [
      new THREE.Vector2(rBase * 0.96, 0.0),
      new THREE.Vector2(rMax, height * 0.24),
      new THREE.Vector2(rMax * 0.94, height * 0.44),
      new THREE.Vector2(rMax * 0.72, height * 0.65),
      new THREE.Vector2(rMax * 0.36, height * 0.82),
      new THREE.Vector2(rMax * 0.14, height * 0.93),
      new THREE.Vector2(0.04, height),
    ];
  } else if (profileDetail === 'lo-large') {
    pts = [
      new THREE.Vector2(rBase * 0.96, 0.0),
      new THREE.Vector2(rMax, height * 0.26),
      new THREE.Vector2(rMax * 0.82, height * 0.58),
      new THREE.Vector2(rMax * 0.36, height * 0.84),
      new THREE.Vector2(0.06, height),
    ];
  } else {
    // lo-small (2 lathe bands -> 24 tris at 6 segments)
    pts = [
      new THREE.Vector2(rBase * 0.96, 0.0),
      new THREE.Vector2(rMax, height * 0.36),
      new THREE.Vector2(0.04, height),
    ];
  }
  return new THREE.LatheGeometry(pts, radialSeg);
}

/**
 * Half-dome apse roof facing +Z (phiStart = -PI/2, phiLength = PI) via LatheGeometry.
 */
function makeHalfDomeLathe(radius, height, radialSeg, steps) {
  const pts = [];
  for (let i = 0; i <= steps; i++) {
    const a = (i / steps) * (Math.PI * 0.5);
    const r = Math.max(0.05, radius * Math.cos(a));
    const y = height * Math.sin(a);
    pts.push(new THREE.Vector2(r, y));
  }
  return new THREE.LatheGeometry(pts, radialSeg, -Math.PI * 0.5, Math.PI);
}

/**
 * Gilded orb via LatheGeometry (clean smooth normals, low triangle count).
 */
function makeOrbLathe(radius, seg) {
  const pts = [
    new THREE.Vector2(radius * 0.15, -radius),
    new THREE.Vector2(radius * 0.82, -radius * 0.55),
    new THREE.Vector2(radius, 0),
    new THREE.Vector2(radius * 0.82, radius * 0.55),
    new THREE.Vector2(radius * 0.15, radius),
  ];
  return new THREE.LatheGeometry(pts, seg);
}

export function build(detail = 'hi') {
  const hi = detail !== 'lo';
  const parts = [];
  let partSeed = 1;

  function nextBrick(spread = 0.04) {
    partSeed += 1;
    return varyColor(PALETTE.brick, partSeed, spread);
  }

  function addGeo(rawGeo, linearRgb, opts = {}) {
    let g = rawGeo;
    if (g.index !== null) {
      const ni = g.toNonIndexed();
      g.dispose();
      g = ni;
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
    const glows = new Float32Array(count);
    const glowVal = opts.glow ? 1.0 : 0.0;
    const darkenBottom = Boolean(opts.darkenBottom);
    const r0 = linearRgb[0];
    const g0 = linearRgb[1];
    const b0 = linearRgb[2];

    for (let i = 0; i < count; i++) {
      let mult = 1.0;
      if (darkenBottom) {
        const y = pos.getY(i);
        if (y < 0.0) {
          mult = 0.88;
        } else if (y < 2.6) {
          const t = Math.max(0.0, Math.min(1.0, (y - 0.4) / 2.2));
          mult = 0.92 + 0.08 * t;
        }
      }
      const o = i * 3;
      colors[o] = r0 * mult;
      colors[o + 1] = g0 * mult;
      colors[o + 2] = b0 * mult;
      glows[i] = glowVal;
    }

    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('glow', new THREE.BufferAttribute(glows, 1));
    parts.push(g);
  }

  function addBox(w, h, d, x, y, z, color, opts = {}) {
    const g = makeBox(w, h, d, opts);
    if (opts.ry) g.rotateY(opts.ry);
    if (opts.rx) g.rotateX(opts.rx);
    if (opts.rz) g.rotateZ(opts.rz);
    g.translate(x, y, z);
    addGeo(g, color, opts);
  }

  function addCyl(rt, rb, h, seg, x, y, z, color, opts = {}) {
    const g = new THREE.CylinderGeometry(
      rt,
      rb,
      h,
      seg,
      1,
      opts.openEnded !== undefined ? opts.openEnded : true,
      opts.thetaStart || 0,
      opts.thetaLength || Math.PI * 2,
    );
    g.translate(0, h * 0.5, 0);
    if (opts.ry) g.rotateY(opts.ry);
    g.translate(x, y, z);
    addGeo(g, color, opts);
  }

  /**
   * Places a window on a wall surface at (wx, wy, wz) where wy is sill height,
   * outward surface normal points along (sin(yaw), 0, cos(yaw)).
   * hi: deeply recessed glass pane (+0.04 m) inside projecting surround, sill,
   *     side jambs/columns, peaked Byzantine archivolt hood, and frame mullions.
   * lo: flat dark quad offset +0.038 m proud of wall (zero z-fighting).
   */
  function addWindow(wx, wy, wz, yaw, w, h, opts = {}) {
    const glow = opts.glow !== undefined ? opts.glow : true;
    const glassColor = opts.voidDark ? PALETTE.belfryVoid : PALETTE.glass;
    const nx = Math.sin(yaw);
    const nz = Math.cos(yaw);

    if (!hi) {
      const q = makeFrontQuad(w, h);
      q.rotateY(yaw);
      q.translate(wx + nx * 0.038, wy, wz + nz * 0.038);
      addGeo(q, glassColor, { glow });
      return;
    }

    const mode = opts.mode || 'full'; // 'full' | 'medium' | 'drum' | 'belfry'
    const surroundColor = opts.trimColor || PALETTE.trim;
    const jambW = mode === 'drum' ? 0.13 : 0.19;
    const jambDepth = mode === 'drum' ? 0.24 : 0.30;
    const jambCenterZ = jambDepth * 0.5 - 0.06; // embedded 0.06 m into wall

    // Glass / dark recess pane at +0.04 m proud of wall surface
    const pane = makeFrontQuad(w, h);
    pane.rotateY(yaw);
    pane.translate(wx + nx * 0.04, wy, wz + nz * 0.04);
    addGeo(pane, glassColor, { glow });

    // Left & right projecting jambs / half-columns
    const lx = -(w * 0.5 + jambW * 0.5);
    const rx = w * 0.5 + jambW * 0.5;
    for (const sx of [lx, rx]) {
      const j = makeBox(jambW, h + 0.06, jambDepth, { skipBottom: true, skipBack: true });
      j.translate(sx, 0, jambCenterZ);
      j.rotateY(yaw);
      j.translate(wx, wy, wz);
      addGeo(j, surroundColor);
    }

    // Sill ledge (slightly wider & deeper than jambs)
    const sillW = w + jambW * 2 + 0.14;
    const sillH = mode === 'drum' ? 0.12 : 0.18;
    const sillD = jambDepth + 0.07;
    const sill = makeBox(sillW, sillH, sillD, { skipBack: true });
    sill.translate(0, -sillH + 0.02, sillD * 0.5 - 0.06);
    sill.rotateY(yaw);
    sill.translate(wx, wy, wz);
    addGeo(sill, surroundColor);

    // Arched / keeled Byzantine archivolt hood over window top
    const hoodD = jambDepth + 0.06;
    const hoodZ = hoodD * 0.5 - 0.06;
    if (mode === 'drum') {
      const cap = makeBox(sillW - 0.06, 0.16, hoodD, { skipBottom: true, skipBack: true });
      cap.translate(0, h + 0.03, hoodZ);
      cap.rotateY(yaw);
      cap.translate(wx, wy, wz);
      addGeo(cap, surroundColor);
    } else {
      const halfSpan = w * 0.5 + jambW + 0.06;
      const archRise = Math.min(0.68, w * 0.42);
      const barLen = Math.hypot(halfSpan, archRise);
      const slopeAng = Math.atan2(archRise, halfSpan);
      const barThick = mode === 'belfry' ? 0.24 : 0.17;
      for (const side of [-1, 1]) {
        const bar = makeBox(barLen, barThick, hoodD, { skipBack: true });
        bar.rotateZ(side === -1 ? slopeAng : -slopeAng);
        bar.translate(side * halfSpan * 0.5, h + 0.04 + archRise * 0.5, hoodZ);
        bar.rotateY(yaw);
        bar.translate(wx, wy, wz);
        addGeo(bar, surroundColor);
      }
    }

    // Interior window frame mullions (at +0.085..+0.135 m, ≥ 0.04 m clear of glass)
    if (mode === 'full' || mode === 'medium') {
      const mDepth = 0.05;
      const mZ = 0.085 + mDepth * 0.5;
      const vBar = makeBox(0.08, h - 0.06, mDepth, { skipBottom: true, skipBack: true });
      vBar.translate(0, 0.03, mZ);
      vBar.rotateY(yaw);
      vBar.translate(wx, wy, wz);
      addGeo(vBar, PALETTE.trim);

      if (mode === 'full') {
        const hBar = makeBox(w - 0.06, 0.08, mDepth, { skipBottom: true, skipBack: true });
        hBar.translate(0, h * 0.58, mZ);
        hBar.rotateY(yaw);
        hBar.translate(wx, wy, wz);
        addGeo(hBar, PALETTE.trim);
      }
    }
  }

  /**
   * Places a gilded Orthodox cross with sphere finial at (x, baseY, z).
   */
  function addCross(x, baseY, z, totalH, orbR, yaw = 0) {
    if (!hi) {
      // Lightweight 3D cross: two 3-sided prisms (12 tris total)
      const shaftR = Math.max(0.055, totalH * 0.025);
      addCyl(shaftR, shaftR, totalH, 3, x, baseY, z, PALETTE.gold, { openEnded: true });
      const armLen = totalH * 0.48;
      const arm = new THREE.CylinderGeometry(shaftR * 0.9, shaftR * 0.9, armLen, 3, 1, true);
      arm.rotateZ(Math.PI * 0.5);
      if (yaw) arm.rotateY(yaw);
      arm.translate(x, baseY + totalH * 0.68, z);
      addGeo(arm, PALETTE.gold);
      return;
    }

    // Gilded orb at base
    const orb = makeOrbLathe(orbR, orbR > 0.25 ? 8 : 6);
    orb.translate(x, baseY + orbR * 0.8, z);
    addGeo(orb, PALETTE.gold);

    const cStart = baseY + orbR * 1.4;
    const cH = totalH - orbR * 1.4;
    const t = Math.max(0.06, totalH * 0.028);

    // Main vertical shaft
    addBox(t, cH, t, x, cStart, z, PALETTE.gold, { skipBottom: true, ry: yaw });
    // Main horizontal crossbar
    addBox(cH * 0.52, t * 0.95, t * 0.95, x, cStart + cH * 0.62, z, PALETTE.gold, { ry: yaw });
    // Upper titulus bar
    addBox(cH * 0.24, t * 0.82, t * 0.82, x, cStart + cH * 0.84, z, PALETTE.gold, { ry: yaw });
    // Lower slanted footbar (Orthodox cross)
    const foot = makeBox(cH * 0.26, t * 0.82, t * 0.82);
    foot.translate(0, -t * 0.4, 0);
    foot.rotateZ(0.32);
    if (yaw) foot.rotateY(yaw);
    foot.translate(x, cStart + cH * 0.28, z);
    addGeo(foot, PALETTE.gold);
  }

  /**
   * Decorative triangular/keeled kokoshnik gable mounted on a facade/cornice.
   */
  function addKokoshnik(x, y, z, yaw, w, h, d) {
    const body = makeGablePrism(w, h, d, true);
    body.rotateY(yaw);
    body.translate(x, y, z);
    addGeo(body, nextBrick(0.03));

    const cap = makeGableRoofShell(w + 0.18, h + 0.14, d + 0.16, 0.11);
    cap.rotateY(yaw);
    cap.translate(x, y + 0.03, z);
    addGeo(cap, PALETTE.trim);
  }

  // =========================================================================
  // 1. PLINTH / FOUNDATION (dropped to y = -2.0 m for Kholodna Hora slope)
  // =========================================================================
  const plinthColor = varyColor(PALETTE.brickDark, 10, 0.03);
  // Transept plinth (full 30 m width along X)
  addBox(30.0, 3.60, 12.9, 0, -2.0, 0.5, plinthColor, { skipBottom: true, darkenBottom: true });
  // Corner bays + narthex plinth (in lo extended to z = +16.0 to support sanctuary bay)
  addBox(24.3, 3.55, hi ? 24.1 : 27.6, 0, -2.0, hi ? 0.5 : 2.25, varyColor(PALETTE.brickDark, 11, 0.03), {
    skipBottom: true,
    darkenBottom: true,
  });
  // West narthex + bell tower base plinth
  if (hi) {
    addBox(22.3, 3.50, 8.4, 0, -2.0, -14.7, varyColor(PALETTE.brickDark, 12, 0.03), {
      skipBottom: true,
      darkenBottom: true,
    });
    // Eastern sanctuary straight bay plinth (connects nave to central apse at z = +15.8)
    addBox(13.3, 3.48, 4.5, 0, -2.0, 13.7, varyColor(PALETTE.brickDark, 15, 0.03), {
      skipBottom: true,
      darkenBottom: true,
    });
    // West porch stepped entrance stairs reaching z = -22.5
    addBox(9.4, 2.45, 4.5, 0, -2.0, -20.25, PALETTE.steps, { skipBottom: true, darkenBottom: true });
    addBox(8.6, 0.52, 3.5, 0, 0.45, -20.15, PALETTE.steps, { skipBottom: true });
    addBox(9.0, 0.50, 2.8, 0, 0.97, -19.80, PALETTE.steps, { skipBottom: true });
  } else {
    addBox(22.3, 3.50, 12.0, 0, -2.0, -16.5, varyColor(PALETTE.brickDark, 12, 0.03), {
      skipBottom: true,
      darkenBottom: true,
    });
  }
  // Central semicircular apse plinth reaching z = +22.5 (15.8 + 6.7 = 22.5)
  addCyl(6.70, 6.70, 3.45, hi ? 12 : 6, 0, -2.0, 15.8, varyColor(PALETTE.brickDark, 13, 0.03), {
    openEnded: !hi,
    thetaStart: -Math.PI * 0.5,
    thetaLength: Math.PI,
    darkenBottom: true,
  });
  // Side 3-faceted apse plinths (hi)
  if (hi) {
    for (const sx of [-8.6, 8.6]) {
      addCyl(4.25, 4.25, 3.40, 3, sx, -2.0, 11.9, varyColor(PALETTE.brickDark, 14 + sx, 0.03), {
        openEnded: false,
        thetaStart: -Math.PI * 0.5,
        thetaLength: Math.PI,
        darkenBottom: true,
      });
    }
    // Light-cream plinth water-table belts wrapping base
    addBox(29.62, 0.28, 12.62, 0, 1.56, 0.5, PALETTE.trim, { skipBottom: true });
    addBox(24.16, 0.28, 23.96, 0, 1.51, 0.5, PALETTE.trim, { skipBottom: true });
    addBox(22.12, 0.28, 8.28, 0, 1.46, -14.7, PALETTE.trim, { skipBottom: true });
    addBox(12.96, 0.28, 4.40, 0, 1.45, 13.7, PALETTE.trim, { skipBottom: true });
    addCyl(6.48, 6.48, 0.28, 12, 0, 1.42, 15.8, PALETTE.trim, {
      openEnded: false,
      thetaStart: -Math.PI * 0.5,
      thetaLength: Math.PI,
    });
  }

  // =========================================================================
  // 2. MAIN CRUCIFORM NAVE, TRANSEPTS, SIDE AISLES, NARTHEX & PORCH
  // =========================================================================

  // 2a. Central crossing cube (15.4 x 15.4 m, centered at z = +0.5)
  addBox(15.4, 12.70, 15.4, 0, 1.50, 0.5, nextBrick(), {
    skipBottom: true,
    darkenBottom: true,
    ySplit: hi ? 1.8 : 0,
  });
  if (hi) {
    addBox(15.92, 0.44, 15.92, 0, 13.86, 0.5, PALETTE.trim, { skipBottom: true });
  }
  // Crossing hipped copper roof
  {
    const g = makeFrustum(16.1, 16.1, 10.6, 10.6, 2.20, true);
    g.translate(0, 14.26, 0.5);
    addGeo(g, PALETTE.roof);
  }
  // Octagonal brick podium under central drum (hi)
  if (hi) {
    addCyl(5.55, 5.65, 1.35, 8, 0, 15.40, 0.5, nextBrick(), {
      openEnded: false,
      ry: Math.PI / 8,
    });
    addCyl(5.78, 5.78, 0.26, 8, 0, 16.56, 0.5, PALETTE.trim, {
      openEnded: false,
      ry: Math.PI / 8,
    });
  }

  // 2b. North & South Transepts (29.2 x 12.2 m, y = 1.55..13.20)
  addBox(29.2, 11.65, 12.2, 0, 1.55, 0.5, nextBrick(), {
    skipBottom: true,
    darkenBottom: true,
    ySplit: hi ? 1.8 : 0,
  });
  if (hi) {
    // Mid-height light belt (strictly proud of pilasters at ±14.76)
    addBox(29.62, 0.30, 12.62, 0, 6.35, 0.5, PALETTE.trim, { skipBottom: true });
  }
  // Transept upper light-cream cornice (in both hi & lo)
  addBox(29.76, 0.40, 12.76, 0, 12.88, 0.5, PALETTE.trim, { skipBottom: true });

  // Transept gable brick walls + copper gable roof (ridge along X)
  {
    if (hi) {
      const brickGable = makeGablePrism(12.2, 2.80, 29.2, true);
      brickGable.rotateY(Math.PI * 0.5);
      brickGable.translate(0, 13.20, 0.5);
      addGeo(brickGable, nextBrick());

      const copperRoof = makeGableRoofShell(12.75, 2.95, 29.68, 0.16);
      copperRoof.rotateY(Math.PI * 0.5);
      copperRoof.translate(0, 13.22, 0.5);
      addGeo(copperRoof, PALETTE.roof);

      // Light-cream gable raking trim on both ±X transept pediments
      const halfSpan = 6.22;
      const rise = 2.85;
      const barLen = Math.hypot(halfSpan, rise);
      const slopeAng = Math.atan2(rise, halfSpan);
      for (const sx of [-14.66, 14.66]) {
        for (const side of [-1, 1]) {
          const bar = makeBox(0.18, 0.22, barLen);
          bar.rotateX(side === 1 ? slopeAng : -slopeAng);
          bar.translate(sx, 13.24 + rise * 0.5, 0.5 + side * halfSpan * 0.5);
          addGeo(bar, PALETTE.trim);
        }
      }
    } else {
      // lo: clean copper gable roof directly above transept cornice
      const loRoof = makeGablePrism(12.65, 2.88, 29.40, true);
      loRoof.rotateY(Math.PI * 0.5);
      loRoof.translate(0, 13.26, 0.5);
      addGeo(loRoof, PALETTE.roof);
    }
  }

  // 2c. Four Corner Side-Aisle Bays (23.6 x 23.4 m, y = 1.50..10.20)
  addBox(23.6, 8.70, 23.4, 0, 1.50, 0.5, nextBrick(), {
    skipBottom: true,
    darkenBottom: true,
    ySplit: hi ? 1.8 : 0,
  });
  if (hi) {
    // Sill-band belt below windows (strictly proud of pilasters at ±12.02)
    addBox(24.16, 0.30, 23.96, 0, 3.85, 0.5, PALETTE.trim, { skipBottom: true });
    addBox(24.24, 0.38, 24.04, 0, 9.90, 0.5, PALETTE.trim, { skipBottom: true });
  }
  {
    const g = makeFrustum(24.3, 24.1, 15.8, 15.8, 1.85, true);
    g.translate(0, 10.24, 0.5);
    addGeo(g, PALETTE.roof);
  }

  // 2d. West Narthex Flanking Wings (21.6 x 7.8 m, z = -18.4..-10.6, y = 1.45..8.80)
  addBox(21.6, 7.35, 7.8, 0, 1.45, -14.5, nextBrick(), {
    skipBottom: true,
    darkenBottom: true,
    ySplit: hi ? 1.8 : 0,
  });
  if (hi) {
    addBox(22.14, 0.36, 8.32, 0, 8.52, -14.5, PALETTE.trim, { skipBottom: true });
  }
  {
    const g = makeFrustum(22.1, 8.2, 13.8, 5.2, 1.65, true);
    g.translate(0, 8.84, -14.5);
    addGeo(g, PALETTE.roof);
  }

  // 2e. West Main Entrance Porch (z = -20.8..-18.0, y = 1.40..7.50)
  addBox(8.6, 6.10, 2.8, 0, 1.40, -19.4, nextBrick(), {
    skipBottom: true,
    darkenBottom: true,
    ySplit: hi ? 1.6 : 0,
  });
  if (hi) {
    addBox(9.02, 0.34, 3.12, 0, 7.25, -19.4, PALETTE.trim, { skipBottom: true });
    const pGable = makeGablePrism(8.6, 1.80, 2.8, true);
    pGable.translate(0, 7.52, -19.4);
    addGeo(pGable, nextBrick());
    const pRoof = makeGableRoofShell(9.15, 1.92, 3.25, 0.14);
    pRoof.translate(0, 7.54, -19.4);
    addGeo(pRoof, PALETTE.roof);
  } else {
    const pRoof = makeGablePrism(9.0, 1.95, 3.0, true);
    pRoof.translate(0, 7.52, -19.4);
    addGeo(pRoof, PALETTE.roof);
  }

  // Main entrance portal on -Z facade (z = -20.8)
  if (hi) {
    // Dark recessed double door (glow = 0)
    const door = makeFrontQuad(2.7, 4.1);
    door.rotateY(Math.PI);
    door.translate(0, 1.50, -20.84);
    addGeo(door, PALETTE.door, { glow: false });

    // Flanking twin engaged portal columns & arched pediment
    for (const sx of [-1.75, -2.35, 1.75, 2.35]) {
      addCyl(0.18, 0.20, 4.35, 8, sx, 1.45, -20.92, PALETTE.trim, { openEnded: false });
    }
    addBox(5.3, 0.32, 0.56, 0, 5.78, -20.96, PALETTE.trim, { skipBack: true });
    addKokoshnik(0, 6.06, -20.96, Math.PI, 4.8, 1.12, 0.45);
  } else {
    const door = makeFrontQuad(2.7, 4.1);
    door.rotateY(Math.PI);
    door.translate(0, 1.50, -20.84);
    addGeo(door, PALETTE.door, { glow: false });
  }

  // Side entrance portals on ±X transept facades (hi only, strictly within ±15.0 m footprint)
  if (hi) {
    for (const side of [-1, 1]) {
      const yaw = side === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
      const wx = side * 14.6;
      const door = makeFrontQuad(2.2, 3.3);
      door.rotateY(yaw);
      door.translate(wx + side * 0.04, 1.62, 0.5);
      addGeo(door, PALETTE.door, { glow: false });

      for (const dz of [-1.35, 1.35]) {
        addCyl(0.16, 0.18, 3.5, 8, wx + side * 0.16, 1.58, 0.5 + dz, PALETTE.trim, {
          openEnded: false,
        });
      }
      addKokoshnik(wx + side * 0.14, 5.05, 0.5, yaw, 3.4, 0.88, 0.30);
    }
  }

  // =========================================================================
  // 3. EASTERN ALTAR APSES (sanctuary bay + semicircular apse + two 3-faceted side apses)
  // =========================================================================

  // 3a. Eastern sanctuary straight bay (z = +11.5..+15.84, bridges corner bays to main apse)
  addBox(12.68, 9.45, 4.34, 0, 1.40, 13.67, nextBrick(), {
    skipBottom: true,
    darkenBottom: true,
    ySplit: hi ? 1.8 : 0,
  });
  if (hi) {
    addBox(12.96, 0.30, 4.46, 0, 3.95, 13.67, PALETTE.trim, { skipBottom: true });
    addBox(13.08, 0.38, 4.54, 0, 10.52, 13.67, PALETTE.trim, { skipBottom: true });
    const sanctRoof = makeGableRoofShell(13.12, 3.00, 4.42, 0.14);
    sanctRoof.translate(0, 10.86, 13.67);
    addGeo(sanctRoof, PALETTE.roof);
  } else {
    const sanctRoof = makeGablePrism(13.00, 2.96, 4.36, true);
    sanctRoof.translate(0, 10.86, 13.67);
    addGeo(sanctRoof, PALETTE.roof);
  }

  // 3b. Central semicircular apse (centered at z = +15.8, r = 6.30 -> z = +22.10)
  const apseBrick = nextBrick();
  addCyl(6.30, 6.30, 9.40, hi ? 12 : 6, 0, 1.40, 15.8, apseBrick, {
    openEnded: true,
    thetaStart: -Math.PI * 0.5,
    thetaLength: Math.PI,
    darkenBottom: true,
  });
  if (hi) {
    // Sill-band belt below apse windows
    addCyl(6.45, 6.45, 0.30, 12, 0, 3.95, 15.8, PALETTE.trim, {
      openEnded: false,
      thetaStart: -Math.PI * 0.5,
      thetaLength: Math.PI,
    });
    addCyl(6.52, 6.52, 0.38, 12, 0, 10.50, 15.8, PALETTE.trim, {
      openEnded: false,
      thetaStart: -Math.PI * 0.5,
      thetaLength: Math.PI,
    });
  }
  // Central apse half-dome copper roof via LatheGeometry
  {
    const hd = makeHalfDomeLathe(6.56, 3.00, hi ? 12 : 5, hi ? 5 : 2);
    hd.translate(0, 10.84, 15.8);
    addGeo(hd, PALETTE.roof);
  }

  // 3c. Two three-faceted side apses (бічні тригранні апсиди, protruding 0.70 m past corner bays)
  for (const sx of [-8.6, 8.6]) {
    const sideApseColor = nextBrick();
    addCyl(3.90, 3.90, 7.62, 3, sx, 1.38, 11.9, sideApseColor, {
      openEnded: true,
      thetaStart: -Math.PI * 0.5,
      thetaLength: Math.PI,
      darkenBottom: true,
    });
    if (hi) {
      addCyl(4.06, 4.06, 0.34, 3, sx, 8.72, 11.9, PALETTE.trim, {
        openEnded: false,
        thetaStart: -Math.PI * 0.5,
        thetaLength: Math.PI,
      });
    }
    // Three-faceted copper pyramidal roof
    addCyl(0.06, 4.14, 2.15, 3, sx, 9.02, 11.9, PALETTE.roof, {
      openEnded: true,
      thetaStart: -Math.PI * 0.5,
      thetaLength: Math.PI,
    });
  }

  // =========================================================================
  // 4. TALL 4-TIER BELL TOWER OVER WEST ENTRANCE (z = -14.8, height 40.5 m)
  // =========================================================================
  const btZ = -14.8;

  // Tier 1 (square base integrated with west narthex, y = 1.45..11.80)
  addBox(9.4, 10.35, 9.4, 0, 1.45, btZ, nextBrick(), {
    skipBottom: true,
    darkenBottom: true,
    ySplit: hi ? 1.8 : 0,
  });
  if (hi) {
    addBox(9.90, 0.32, 9.90, 0, 6.40, btZ, PALETTE.trim, { skipBottom: true });
    addBox(10.02, 0.44, 10.02, 0, 11.50, btZ, PALETTE.trim, { skipBottom: true });
  }

  // Tier 2 (square brick shaft, y = 11.85..18.20)
  addBox(7.8, 6.35, 7.8, 0, 11.85, btZ, nextBrick(), { skipBottom: true });
  addBox(8.34, 0.44, 8.34, 0, 17.90, btZ, PALETTE.trim, { skipBottom: true });

  // Tier 3 (belfry / ярус дзвонів, y = 18.25..25.40)
  addBox(6.4, 7.15, 6.4, 0, 18.25, btZ, nextBrick(), { skipBottom: true });
  if (hi) {
    addBox(6.82, 0.28, 6.82, 0, 19.60, btZ, PALETTE.trim, { skipBottom: true });
    addBox(7.00, 0.48, 7.00, 0, 25.06, btZ, PALETTE.trim, { skipBottom: true });

    // Kokoshnik crowns at top of Tier 2 and Tier 3 (embedded into next tier, clear of windows)
    for (let k = 0; k < 4; k++) {
      const ang = k * Math.PI * 0.5;
      const nx = Math.sin(ang);
      const nz = Math.cos(ang);
      addKokoshnik(nx * 3.48, 18.30, btZ + nz * 3.48, ang, 3.6, 1.02, 1.24);
      addKokoshnik(nx * 2.86, 25.50, btZ + nz * 2.86, ang, 3.1, 0.84, 1.16);
    }
  }

  // Tier 4 (octagonal drum / lantern, y = 25.45..29.35)
  addCyl(2.65, 2.65, 3.90, 8, 0, 25.45, btZ, nextBrick(), {
    openEnded: true,
    ry: Math.PI / 8,
  });
  if (hi) {
    addCyl(2.86, 2.86, 0.36, 8, 0, 29.06, btZ, PALETTE.trim, {
      openEnded: false,
      ry: Math.PI / 8,
    });
  }

  // Octagonal patinated-copper tent spire (шатро, y = 29.35..35.60 in hi / 36.40 in lo)
  addCyl(0.66, 2.76, hi ? 6.25 : 7.05, 8, 0, 29.35, btZ, PALETTE.dome, {
    openEnded: true,
    ry: Math.PI / 8,
  });

  // Dormer gables (слухи) on the octagonal tent spire (hi)
  if (hi) {
    for (let k = 0; k < 4; k++) {
      const ang = k * Math.PI * 0.5;
      const nx = Math.sin(ang);
      const nz = Math.cos(ang);
      const dR = 1.65;
      addBox(0.86, 1.10, 0.72, nx * dR, 31.10, btZ + nz * dR, nextBrick(0.03), {
        skipBottom: true,
        ry: ang,
      });
      const cap = makeGablePrism(1.02, 0.62, 0.88, true);
      cap.rotateY(ang);
      cap.translate(nx * dR, 32.18, btZ + nz * dR);
      addGeo(cap, PALETTE.roof);
    }
    // Lantern neck under cupola
    addCyl(0.60, 0.62, 0.96, 10, 0, 35.50, btZ, PALETTE.trim, { openEnded: true });
  }

  // Bell tower bulbous copper cupola (LatheGeometry, y = 36.35..38.35)
  {
    const cup = makeDomeLathe(0.60, 0.96, 2.00, hi ? 12 : 6, hi ? 'hi-small' : 'lo-small');
    cup.translate(0, 36.35, btZ);
    addGeo(cup, PALETTE.dome);
  }
  // Bell tower cross reaching y = 40.50 m (crossbar along X, facing -Z main facade)
  addCross(0, 38.35, btZ, 2.15, 0.18, 0);

  // =========================================================================
  // 5. FIVE DOMES ON MAIN BODY (1 GRAND CENTRAL + 4 CORNER DOMES)
  // =========================================================================

  // 5a. Grand central light drum & dome at (0, z = +0.5)
  const mainDrumR = 4.55;
  addCyl(mainDrumR, mainDrumR, 6.50, hi ? 24 : 8, 0, 16.50, 0.5, nextBrick(), {
    openEnded: true,
    ry: hi ? Math.PI / 24 : 0,
  });
  if (hi) {
    addCyl(4.74, 4.74, 0.34, 24, 0, 16.55, 0.5, PALETTE.trim, { openEnded: false });
    addCyl(4.78, 4.78, 0.48, 24, 0, 22.58, 0.5, PALETTE.trim, { openEnded: false });
  }
  {
    const centralDome = makeDomeLathe(
      4.60,
      4.94,
      6.82,
      hi ? 18 : 8,
      hi ? 'hi-large' : 'lo-large',
    );
    centralDome.translate(0, 22.98, 0.5);
    addGeo(centralDome, PALETTE.dome);
  }
  // Central dome cross (y = 29.80..33.40)
  addCross(0, 29.80, 0.5, 3.60, 0.34, 0);

  // 5b. Four corner drums & domes at (±7.4, z = -6.0 and +7.0)
  const cornerCoords = [
    [-7.4, -6.0],
    [7.4, -6.0],
    [-7.4, 7.0],
    [7.4, 7.0],
  ];
  for (let i = 0; i < cornerCoords.length; i++) {
    const [cx, cz] = cornerCoords[i];
    if (hi) {
      // Square brick podium rising out of corner-bay roof
      addBox(3.70, 2.45, 3.70, cx, 11.40, cz, nextBrick(), { skipBottom: true });
      addBox(3.96, 0.28, 3.96, cx, 13.66, cz, PALETTE.trim, { skipBottom: true });
    }
    addCyl(1.70, 1.70, hi ? 4.40 : 6.60, hi ? 12 : 6, cx, hi ? 13.80 : 11.60, cz, nextBrick(), {
      openEnded: true,
      ry: hi ? Math.PI / 12 : 0,
    });
    if (hi) {
      addCyl(1.86, 1.86, 0.36, 12, cx, 17.88, cz, PALETTE.trim, { openEnded: false });
    }
    const cDome = makeDomeLathe(
      1.72,
      1.98,
      3.72,
      hi ? 12 : 6,
      hi ? 'hi-small' : 'lo-small',
    );
    cDome.translate(cx, 18.18, cz);
    addGeo(cDome, PALETTE.dome);
    addCross(cx, 21.90, cz, 2.40, 0.20, 0);
  }

  // =========================================================================
  // 6. PILASTERS, ENGAGED COLUMNS & CORNICE BRACKETS (hi)
  // =========================================================================
  if (hi) {
    const pilColor = PALETTE.trim;

    // Corner pilasters on North/South transepts (±14.6, z = 0.5 ± 5.7)
    for (const sx of [-14.55, 14.55]) {
      for (const sz of [-5.25, 6.25]) {
        addBox(0.42, 11.20, 0.65, sx, 1.72, sz, pilColor, { skipBottom: true });
      }
    }
    // Corner pilasters on the 4 corner bays (±11.75, z = -11.15 / +12.15)
    for (const sx of [-11.75, 11.75]) {
      for (const sz of [-11.15, 12.15]) {
        addBox(0.54, 8.20, 0.54, sx, 1.72, sz, pilColor, { skipBottom: true });
      }
    }
    // Corner pilasters on west narthex wings (±10.75, z = -18.35)
    for (const sx of [-10.75, 10.75]) {
      addBox(0.50, 6.85, 0.50, sx, 1.68, -18.35, pilColor, { skipBottom: true });
    }
    // Corner pilasters on Bell Tower Tiers 1, 2, 3
    for (const [half, y0, h, w] of [
      [4.66, 1.72, 9.80, 0.50],
      [3.86, 11.94, 5.96, 0.44],
      [3.16, 18.34, 6.72, 0.40],
    ]) {
      for (const sx of [-half, half]) {
        for (const sz of [-half, half]) {
          addBox(w, h, w, sx, y0, btZ + sz, pilColor, { skipBottom: true });
        }
      }
    }
    // Engaged brick/cream colonnettes dividing the 12 central drum windows
    for (let k = 0; k < 12; k++) {
      const ang = (k + 0.5) * ((Math.PI * 2) / 12);
      addCyl(
        0.13,
        0.13,
        5.55,
        6,
        Math.sin(ang) * (mainDrumR + 0.08),
        16.95,
        0.5 + Math.cos(ang) * (mainDrumR + 0.08),
        PALETTE.trim,
        { openEnded: true },
      );
    }
    // Decorative cornice brackets (кронштейни) along transept & belfry cornices
    for (const side of [-1, 1]) {
      for (let i = -2; i <= 2; i++) {
        addBox(0.28, 0.34, 0.24, side * 14.68, 12.56, 0.5 + i * 2.2, PALETTE.trim, {
          skipBottom: true,
        });
      }
    }
    for (let k = 0; k < 4; k++) {
      const ang = k * Math.PI * 0.5;
      const nx = Math.sin(ang);
      const nz = Math.cos(ang);
      const tx = nz;
      const tz = -nx;
      for (const off of [-2.0, 0.0, 2.0]) {
        addBox(
          0.22,
          0.32,
          0.28,
          nx * 3.30 + tx * off,
          24.74,
          btZ + nz * 3.30 + tz * off,
          PALETTE.trim,
          { skipBottom: true, ry: ang },
        );
      }
    }
  }

  // =========================================================================
  // 7. WINDOWS (glow = 1) & BELFRY ARCH OPENINGS (glow = 0)
  // =========================================================================

  // 7a. North & South Transept facades (x = ±14.6): iconic 3-window upper triplet + 2 lower windows
  for (const side of [-1, 1]) {
    const yaw = side === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
    const wx = side * 14.6;
    // Upper triplet (center window taller)
    addWindow(wx, 7.55, 0.5, yaw, 1.55, 3.85, { mode: 'full' });
    addWindow(wx, 7.55, 0.5 - 2.65, yaw, 1.25, 3.25, { mode: 'full' });
    addWindow(wx, 7.55, 0.5 + 2.65, yaw, 1.25, 3.25, { mode: 'full' });
    // Lower pair flanking the side portal (hi only, cleanly below mid-belt y = 6.35)
    if (hi) {
      addWindow(wx, 2.55, 0.5 - 3.35, yaw, 1.20, 2.60, { mode: 'medium' });
      addWindow(wx, 2.55, 0.5 + 3.35, yaw, 1.20, 2.60, { mode: 'medium' });
    }
  }

  // 7b. Corner Side-Aisle Bays (exposed N/S flanks at x = ±11.8, cleanly above sill-band y = 4.15)
  for (const side of [-1, 1]) {
    const yaw = side === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
    const wx = side * 11.8;
    addWindow(wx, 4.35, -8.4, yaw, 1.25, 3.60, { mode: 'medium' });
    addWindow(wx, 4.35, 9.4, yaw, 1.25, 3.60, { mode: 'medium' });
  }
  // West Narthex flanking wings front (-Z) & side (±X) windows
  for (const sx of [-7.8, 7.8]) {
    addWindow(sx, 3.60, -18.4, Math.PI, 1.25, 3.10, { mode: 'medium' });
  }
  if (hi) {
    for (const side of [-1, 1]) {
      const yaw = side === 1 ? Math.PI * 0.5 : -Math.PI * 0.5;
      addWindow(side * 10.8, 3.60, -14.5, yaw, 1.25, 3.10, { mode: 'medium' });
    }
  }

  // 7c. Central semicircular apse windows (5 in hi, 3 in lo; cleanly above sill-band y = 4.25)
  const apseWinCount = hi ? 5 : 3;
  for (let i = 0; i < apseWinCount; i++) {
    const frac = (i + 0.5) / apseWinCount;
    const ang = -Math.PI * 0.44 + frac * (Math.PI * 0.88);
    const rSurface = 6.30;
    addWindow(
      Math.sin(ang) * rSurface,
      4.50,
      15.8 + Math.cos(ang) * rSurface,
      ang,
      1.15,
      3.60,
      { mode: 'medium' },
    );
  }

  // 7d. Two three-faceted side apses windows (hi: 2 exposed facets per apse = 4 windows)
  if (hi) {
    const apothemSide = 3.90 * Math.cos(Math.PI / 6);
    for (const sx of [-8.6, 8.6]) {
      const outerAng = sx > 0 ? Math.PI / 3 : -Math.PI / 3;
      for (const ang of [0, outerAng]) {
        addWindow(
          sx + Math.sin(ang) * apothemSide,
          3.95,
          11.9 + Math.cos(ang) * apothemSide,
          ang,
          0.95,
          2.80,
          { mode: 'drum' },
        );
      }
    }
  }

  // 7e. Bell Tower windows (Tiers 1, 2, 4 glow = 1; Tier 3 open bell arches glow = 0)
  // Tier 1 upper front (-Z) window cleanly above west porch gable ridge (9.46)
  if (hi) {
    addWindow(0, 9.75, btZ - 4.7, Math.PI, 1.15, 1.30, { mode: 'drum' });
  }
  // Tier 2 arched windows on all 4 cardinal faces (hi & lo)
  for (let k = 0; k < 4; k++) {
    const ang = k * Math.PI * 0.5;
    addWindow(Math.sin(ang) * 3.9, 13.45, btZ + Math.cos(ang) * 3.9, ang, 1.35, 3.20, {
      mode: 'medium',
    });
  }
  // Tier 3 grand open belfry arches on all 4 cardinal faces (glow = 0, dark void)
  for (let k = 0; k < 4; k++) {
    const ang = k * Math.PI * 0.5;
    addWindow(Math.sin(ang) * 3.2, 20.05, btZ + Math.cos(ang) * 3.2, ang, 2.35, 4.10, {
      mode: 'belfry',
      glow: false,
      voidDark: true,
    });
  }
  // Tier 4 octagonal lantern narrow windows (hi: all 8 faces, cleanly above Tier 3 kokoshniks)
  if (hi) {
    const apothemOct = 2.65 * Math.cos(Math.PI / 8);
    for (let k = 0; k < 8; k++) {
      const ang = k * (Math.PI * 0.25);
      addWindow(
        Math.sin(ang) * apothemOct,
        26.68,
        btZ + Math.cos(ang) * apothemOct,
        ang,
        0.72,
        1.85,
        { mode: 'drum' },
      );
    }
  }

  // 7f. Central light drum arched windows (12 in hi, 6 in lo)
  const mainDrumWins = hi ? 12 : 6;
  for (let k = 0; k < mainDrumWins; k++) {
    const ang = k * ((Math.PI * 2) / mainDrumWins);
    addWindow(
      Math.sin(ang) * mainDrumR,
      17.90,
      0.5 + Math.cos(ang) * mainDrumR,
      ang,
      0.92,
      3.45,
      { mode: 'drum' },
    );
  }

  // 7g. Four corner drum narrow arched windows (hi: 6 per drum = 24 windows)
  if (hi) {
    for (let i = 0; i < cornerCoords.length; i++) {
      const [cx, cz] = cornerCoords[i];
      for (let k = 0; k < 6; k++) {
        const ang = k * ((Math.PI * 2) / 6);
        addWindow(
          cx + Math.sin(ang) * 1.70,
          14.85,
          cz + Math.cos(ang) * 1.70,
          ang,
          0.44,
          2.10,
          { mode: 'drum' },
        );
      }
    }
  }

  // Merge all non-indexed parts into one single BufferGeometry
  const merged = mergeGeometries(parts, false);
  for (let i = 0; i < parts.length; i++) {
    parts[i].dispose();
  }
  merged.computeBoundingBox();
  merged.computeBoundingSphere();
  return merged;
}

/*
 * Примітка щодо пропорцій та спрощень:
 * - Опорні габарити взято з перевірених українських описів Свято-Озерянського храму
 *   на Холодній Горі (Харків, вул. Полтавський Шлях, 124; 1892–1901, арх. В. Нємкін):
 *   тринавовий хрестоподібний план ≈ 30 × 45 м, 4-ярусна дзвіниця над західним
 *   притвором ≈ 40 м, півкругла центральна апсида з двома тригранними бічними,
 *   темно-червона неоштукатурена цегла зі світлими поясками та патиновані мідні бані й дахи.
 * - Висоти окремих ярусів, радіуси барабанів (центрального й чотирьох кутових) та
 *   розміри вікон реконструйовано пропорційно до зафіксованих габаритів 30 × 45 × 40,5 м
 *   у каноні неовізантійської цегляної архітектури В. Нємкіна (точні обмірні креслення
 *   окремих вікон і ярусів у відкритих джерелах — НЕ ПЕРЕВІРЕНО).
 * - Спрощення для браузерної 3D-сцени: фігурний цегляний руст, дрібна аркатура,
 *   дзвони в прорізах ярусу дзвонів і ковані елементи хрестів узагальнено чистими
 *   архітектурними поясками, кронштейнами, кокошниками й заглибленими нішами вікон;
 *   у версії lo збережено ті самі об'єми, 5 бань і 40-метрову дзвіницю з плоскими
 *   темними вікнами, винесеними на 0,038 м.
 */
