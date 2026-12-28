import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';

export const INFO = {
  id: 'kytaihorod',
  name: {
    uk: 'Три козацькі церкви в Китайгороді',
    en: 'Three Cossack Churches of Kytaihorod',
    de: 'Drei Kosakenkirchen von Kytajhorod',
  },
  footprint: [56.2, 16.2],
  height: 27.8,
};

// --- Колір: переведення sRGB у лінійний RGB ---

function srgbToLinear(c) {
  return c <= 0.04045 ? c / 12.92 : Math.pow((c + 0.055) / 1.055, 2.4);
}

function rgb(r, g, b, mult = 1) {
  return [
    srgbToLinear(Math.min(1, Math.max(0, r * mult))),
    srgbToLinear(Math.min(1, Math.max(0, g * mult))),
    srgbToLinear(Math.min(1, Math.max(0, b * mult))),
  ];
}

// Тепла побілка стін із ±4 % варіацією по частинах
function wallColor(delta = 0) {
  return rgb(0.92, 0.905, 0.865, 1 + delta);
}

const COL = {
  plinth: rgb(0.60, 0.58, 0.54),
  plinthDark: rgb(0.55, 0.53, 0.49),
  steps: rgb(0.57, 0.55, 0.51),
  roof: rgb(0.17, 0.29, 0.22),       // схилові дахи — приглушений темно-зелений
  roofAlt: rgb(0.15, 0.27, 0.21),    // інший тон для конх і прибудов
  dome: rgb(0.13, 0.34, 0.24),       // головні бані та шатро — насичений козацький зелений
  cupola: rgb(0.18, 0.39, 0.28),     // маківки й верхи ліхтариків
  glass: rgb(0.28, 0.22, 0.14),      // скло вікон (glow = 1 вночі)
  wood: rgb(0.23, 0.16, 0.11),       // рами, двері, палітурки
  shadow: rgb(0.10, 0.10, 0.11),     // темні прорізи дзвіниці у lo
  bell: rgb(0.38, 0.31, 0.20),       // бронзовий дзвін у Варваринській дзвіниці
  cross: rgb(0.76, 0.61, 0.25),      // приглушена позолота хрестів
};

// --- Профілі LatheGeometry (строго знизу вгору → нормалі назовні, CCW) ---

// Грушоподібна баня українського бароко (головна, hi)
const PEAR_MAIN_HI = [
  [0.92, 0.00],
  [1.06, 0.05],
  [1.02, 0.18],
  [1.05, 0.36],
  [0.92, 0.58],
  [0.68, 0.77],
  [0.38, 0.92],
  [0.26, 1.00],
];

// Грушоподібна бічна баня (hi)
const PEAR_SIDE_HI = [
  [0.92, 0.00],
  [1.07, 0.06],
  [1.05, 0.33],
  [0.86, 0.60],
  [0.52, 0.83],
  [0.30, 0.97],
  [0.24, 1.00],
];

// Півсферично-барокова баня Миколаївської ротонди (hi)
const ROTUNDA_DOME_HI = [
  [0.93, 0.00],
  [1.06, 0.05],
  [1.02, 0.24],
  [0.93, 0.48],
  [0.76, 0.70],
  [0.52, 0.86],
  [0.31, 0.96],
  [0.24, 1.00],
];

// Маківка над ліхтариком (hi)
const CUPOLA_HI = [
  [0.72, 0.00],
  [1.05, 0.22],
  [0.98, 0.50],
  [0.58, 0.78],
  [0.01, 1.00],
];

// Круте восьмигранне шатро Варваринської дзвіниці з політтям (hi)
const SPIRE_HI = [
  [0.95, 0.00],
  [1.09, 0.04],
  [0.92, 0.14],
  [0.29, 0.95],
  [0.24, 1.00],
];

// Заокруглений дах конхи Миколаївської церкви (hi)
const CONCH_ROOF_HI = [
  [1.05, 0.00],
  [0.84, 0.38],
  [0.42, 0.78],
  [0.01, 1.00],
];

// Дзвін усередині дзвіниці св. Варвари (hi)
const BELL_PROFILE = [
  [0.54, 0.00],
  [0.40, 0.22],
  [0.32, 0.64],
  [0.23, 0.91],
  [0.015, 1.00],
];

// Спрощені профілі для lo (мінімум трикутників, той самий силует)
const PEAR_LO = [
  [1.02, 0.00],
  [1.06, 0.36],
  [0.52, 0.80],
  [0.02, 1.00],
];

const SIDE_DOME_LO = [
  [0.98, 0.00],
  [1.06, 0.36],
  [0.02, 1.00],
];

const ROTUNDA_DOME_LO = [
  [1.04, 0.00],
  [0.86, 0.52],
  [0.02, 1.00],
];

// --- Допоміжний конструктор збірки ---

function createBuilder() {
  const parts = [];

  function push(geom, color, { glow = 0, dirt = false, dirtTop = 2.0 } = {}) {
    const g = geom.index ? geom.toNonIndexed() : geom;
    if (g.attributes.uv) g.deleteAttribute('uv');
    if (!g.attributes.normal) g.computeVertexNormals();
    const pos = g.attributes.position;
    const count = pos.count;
    const colors = new Float32Array(count * 3);
    const glows = new Float32Array(count);

    for (let i = 0; i < count; i++) {
      let lr = color[0];
      let lg = color[1];
      let lb = color[2];
      if (dirt) {
        const y = pos.getY(i);
        if (y < dirtTop) {
          // Низ стін темніший ~8 % у sRGB (~15 % у лінійному RGB), легкий пилуватий відтінок
          const t = Math.min(1, Math.max(0, (dirtTop - y) / (dirtTop - 0.5)));
          lr *= 1 - 0.14 * t;
          lg *= 1 - 0.16 * t;
          lb *= 1 - 0.18 * t;
        }
      }
      colors[i * 3] = lr;
      colors[i * 3 + 1] = lg;
      colors[i * 3 + 2] = lb;
      glows[i] = glow;
    }

    g.setAttribute('color', new THREE.BufferAttribute(colors, 3));
    g.setAttribute('glow', new THREE.BufferAttribute(glows, 1));
    parts.push(g);
  }

  function box(cx, yBot, cz, w, h, d, color, opts = {}) {
    const g = new THREE.BoxGeometry(w, h, d, 1, opts.hSeg || 1, 1);
    if (opts.rotZ) g.rotateZ(opts.rotZ);
    if (opts.rotY) g.rotateY(opts.rotY);
    g.translate(cx, yBot + h * 0.5, cz);
    push(g, color, opts);
  }

  function cyl(cx, yBot, cz, rTop, rBot, h, seg, color, opts = {}) {
    const g = new THREE.CylinderGeometry(rTop, rBot, h, seg, opts.hSeg || 1, !!opts.open);
    if (opts.rotY) g.rotateY(opts.rotY);
    let out = g;
    if (opts.scaleX || opts.scaleZ) {
      out = g.toNonIndexed();
      out.scale(opts.scaleX || 1, 1, opts.scaleZ || 1);
      out.computeVertexNormals();
    } else if (opts.flat) {
      out = g.toNonIndexed();
      out.computeVertexNormals();
    }
    out.translate(cx, yBot + h * 0.5, cz);
    push(out, color, opts);
  }

  function cone(cx, yBot, cz, r, h, seg, color, opts = {}) {
    const g = new THREE.ConeGeometry(r, h, seg, 1, !!opts.open);
    if (opts.rotY) g.rotateY(opts.rotY);
    let out = g;
    if (opts.scaleX || opts.scaleZ) {
      out = g.toNonIndexed();
      out.scale(opts.scaleX || 1, 1, opts.scaleZ || 1);
      out.computeVertexNormals();
    } else if (opts.flat) {
      out = g.toNonIndexed();
      out.computeVertexNormals();
    }
    out.translate(cx, yBot + h * 0.5, cz);
    push(out, color, opts);
  }

  function lathe(cx, yBot, cz, profile, rScale, hScale, seg, color, opts = {}) {
    const pts = profile.map(([r, y]) => new THREE.Vector2(r * rScale, y * hScale));
    const g = new THREE.LatheGeometry(pts, seg);
    if (opts.rotY) g.rotateY(opts.rotY);
    let out = g;
    if (opts.flat) {
      out = g.toNonIndexed();
      out.computeVertexNormals();
    }
    out.translate(cx, yBot, cz);
    push(out, color, opts);
  }

  // Прямокутний вальмовий дах (усічена піраміда з рівними плоскими нормалями)
  function hipRoof(cx, yBot, cz, wBot, dBot, wTop, dTop, h, color, open = false) {
    const rBot = Math.SQRT1_2;
    const rTop = Math.SQRT1_2 * Math.max(0.02, Math.min(wTop / wBot, dTop / dBot));
    const g = new THREE.CylinderGeometry(rTop, rBot, h, 4, 1, open);
    g.rotateY(Math.PI * 0.25);
    const ni = g.toNonIndexed();
    ni.scale(wBot, 1, dBot);
    ni.computeVertexNormals();
    ni.translate(cx, yBot + h * 0.5, cz);
    push(ni, color);
  }

  // Плоске вікно або двері (винесені на >= 0.035 м від стіни)
  function flatRect(wx, yc, wz, rotY, w, h, offset, color, glow = 1) {
    const g = new THREE.PlaneGeometry(w, h);
    g.translate(0, 0, offset);
    if (rotY) g.rotateY(rotY);
    g.translate(wx, yc, wz);
    push(g, color, { glow });
  }

  // Заглиблене барокове вікно з лиштвою (hi) або плоский прямокутник (lo)
  // mode: 'full' (нижні стіни), 'drum' (барабан), 'mini' (малі барабани)
  function win(wx, yc, wz, rotY, w, h, hi, { mode = 'full', dark = false, trimCol } = {}) {
    if (!hi) {
      flatRect(wx, yc, wz, rotY, w, h, 0.035, dark ? COL.shadow : COL.glass, dark ? 0 : 1);
      return;
    }

    const tc = trimCol || wallColor(0.035);
    const place = (g, col, glow = 0) => {
      if (rotY) g.rotateY(rotY);
      g.translate(wx, yc, wz);
      push(g, col, { glow });
    };

    // Скло винесено на 0.04 м від площини стіни, але вглиблено на 0.11 м усередині лиштви
    const glass = new THREE.PlaneGeometry(w, h);
    glass.translate(0, 0, 0.04);
    place(glass, dark ? COL.shadow : COL.glass, dark ? 0 : 1);

    if (mode === 'mini') {
      // Компактна барокова лиштва для малих барабанів: підвіконня + наличник
      const sill = new THREE.BoxGeometry(w + 0.24, 0.10, 0.20);
      sill.translate(0, -(h * 0.5 + 0.05), 0.04);
      place(sill, tc);

      const lintel = new THREE.BoxGeometry(w + 0.28, 0.13, 0.22);
      lintel.translate(0, h * 0.5 + 0.065, 0.05);
      place(lintel, tc);
      return;
    }

    const fw = 0.11;
    const jDepth = 0.23; // від z = -0.08 (у стіні) до z = +0.15 (зовні)

    const leftJamb = new THREE.BoxGeometry(fw, h, jDepth);
    leftJamb.translate(-(w * 0.5 + fw * 0.5), 0, 0.035);
    place(leftJamb, tc);

    const rightJamb = new THREE.BoxGeometry(fw, h, jDepth);
    rightJamb.translate(w * 0.5 + fw * 0.5, 0, 0.035);
    place(rightJamb, tc);

    const sill = new THREE.BoxGeometry(w + fw * 2 + 0.14, 0.12, 0.27);
    sill.translate(0, -(h * 0.5 + 0.06), 0.055);
    place(sill, tc);

    const lintel = new THREE.BoxGeometry(w + fw * 2 + 0.20, 0.16, 0.29);
    lintel.translate(0, h * 0.5 + 0.08, 0.065);
    place(lintel, tc);

    if (mode === 'full') {
      // Вертикальна палітурка рами (зазор 0.03 м перед склом: z = 0.07..0.10)
      const mullion = new THREE.BoxGeometry(0.055, h - 0.06, 0.03);
      mullion.translate(0, 0, 0.085);
      place(mullion, COL.wood);
    }
  }

  // Бароковий вхідний портал зі сходами
  function portal(wx, yBot, wz, rotY, hi, trimCol) {
    if (!hi) {
      flatRect(wx, yBot + 1.25, wz, rotY, 1.45, 2.4, 0.035, COL.wood, 0);
      return;
    }
    const tc = trimCol || wallColor(0.03);
    const place = (g, col, opts = {}) => {
      if (rotY) g.rotateY(rotY);
      g.translate(wx, yBot, wz);
      push(g, col, opts);
    };

    // Темні дубові двері (винесені на 0.04 м від стіни, починаються над порогом yBot + 0.04)
    const door = new THREE.PlaneGeometry(1.45, 2.42);
    door.translate(0, 1.25, 0.04);
    place(door, COL.wood);

    // Бічні пілястри порталу
    for (const sx of [-1, 1]) {
      const pil = new THREE.BoxGeometry(0.24, 2.52, 0.28);
      pil.translate(sx * 0.85, 1.30, 0.08);
      place(pil, tc, { dirt: true });
    }

    // Карниз і бароковий фронтон над входом
    const arch = new THREE.BoxGeometry(2.25, 0.22, 0.34);
    arch.translate(0, 2.67, 0.11);
    place(arch, tc);

    const ped = new THREE.BoxGeometry(1.55, 0.36, 0.26);
    ped.translate(0, 2.96, 0.08);
    place(ped, tc);

    // 3 кам'яні сходинки (врізані на 0.06 м у стіну, верхня на +0.04 м вище цоколя, низ до y = -2.0)
    const baseH = yBot + 1.68;
    const step1 = new THREE.BoxGeometry(2.35, baseH, 1.24);
    step1.translate(0, -2.0 - yBot + baseH * 0.5, 0.56);
    place(step1, COL.steps);

    const step2 = new THREE.BoxGeometry(2.05, 0.18, 0.88);
    step2.translate(0, -0.23, 0.38);
    place(step2, COL.steps);

    const step3 = new THREE.BoxGeometry(1.80, 0.18, 0.56);
    step3.translate(0, -0.05, 0.22);
    place(step3, COL.steps);
  }

  // Тонкий хрест (лише hi; товщини поперечок відрізняються на >= 0.03 м на бік від щогли)
  function cross(cx, yBot, cz, height, full = true) {
    const mastW = 0.08;
    const mastD = 0.10;
    const barD = 0.04; // зазор по Z від щогли 0.03 м з кожного боку
    const barH = 0.065;

    box(cx, yBot, cz, mastW, height, mastD, COL.cross);
    box(cx, yBot + height * 0.60, cz, height * 0.48, barH, barD, COL.cross);
    if (full) {
      box(cx, yBot + height * 0.80, cz, height * 0.24, barH * 0.85, barD, COL.cross);
      box(cx, yBot + height * 0.26, cz, height * 0.26, barH * 0.85, barD, COL.cross, {
        rotZ: 0.34,
      });
    }
  }

  function finish() {
    const merged = mergeGeometries(parts, false);
    for (const g of parts) g.dispose();
    return merged;
  }

  return { box, cyl, cone, lathe, hipRoof, flatRect, win, portal, cross, finish };
}

// ============================================================================
// 1. УСПЕНСЬКА ЦЕРКВА (1754) — п'ятибанна, ліворуч (x = -19.0, z = 0.0)
// ============================================================================
function buildUspenska(b, ox, oz, hi) {
  const cMain = wallColor(0.0);
  const cArms = wallColor(-0.025);
  const cRisalit = wallColor(0.02);
  const cDrum = wallColor(0.03);
  const cTrim = wallColor(0.04);
  const octRot = Math.PI / 8;
  const apothemFactor = Math.cos(Math.PI / 8);

  if (!hi) {
    // Цоколь до y = -2 (різна висота верхівки на 0.04 м виключає збіг площин)
    b.box(ox, -2.0, oz, 18.0, 2.60, 6.2, COL.plinth);
    b.box(ox, -2.0, oz, 6.2, 2.56, 15.2, COL.plinthDark);

    // Хрестоподібний основний об'єм
    b.box(ox, 0.60, oz, 17.4, 6.20, 5.8, cArms, { dirt: true });
    b.box(ox, 0.56, oz, 5.6, 6.20, 14.6, cRisalit, { dirt: true });
    b.box(ox, 0.60, oz, 7.6, 7.80, 7.6, cMain, { dirt: true });

    // Похилі дахи рамен і центру (відкриті знизу, бо спираються на стіни)
    b.cone(ox, 6.80, oz, Math.SQRT1_2, 1.5, 4, COL.roof, {
      rotY: Math.PI * 0.25,
      scaleX: 17.6,
      scaleZ: 6.0,
      open: true,
    });
    b.cone(ox, 6.76, oz, Math.SQRT1_2, 1.5, 4, COL.roofAlt, {
      rotY: Math.PI * 0.25,
      scaleX: 5.8,
      scaleZ: 14.8,
      open: true,
    });
    b.cone(ox, 8.40, oz, Math.SQRT1_2, 1.1, 4, COL.roof, {
      rotY: Math.PI * 0.25,
      scaleX: 7.8,
      scaleZ: 7.8,
      open: true,
    });

    // Головний восьмерик + грушоподібна баня + ліхтарик
    const loDrumR = 3.05;
    const loDrumAp = loDrumR * apothemFactor;
    b.cyl(ox, 9.0, oz, loDrumR, loDrumR, 4.4, 8, cDrum, { rotY: octRot, open: true });
    b.lathe(ox, 13.4, oz, PEAR_LO, 3.15, 4.4, 6, COL.dome);
    b.cone(ox, 17.6, oz, 0.85, 3.4, 6, COL.cupola, { open: false });

    // 4 бічні бані (Захід, Схід, Північ, Південь)
    const sidePos = [
      [ox - 5.9, oz, 10.1],
      [ox + 5.9, oz, 10.1],
      [ox, oz - 5.1, 9.7],
      [ox, oz + 5.1, 9.7],
    ];
    for (const [dx, dz, yTop] of sidePos) {
      b.cyl(dx, 7.4, dz, 1.50, 1.50, yTop - 7.4, 6, cDrum, { open: true });
      b.lathe(dx, yTop, dz, SIDE_DOME_LO, 1.58, 3.6, 6, COL.dome);
    }

    // Плоскі вікна (винесені на 0.035 м, glow = 1)
    b.flatRect(ox - 5.8, 3.7, oz - 2.9, Math.PI, 0.9, 1.9, 0.035, COL.glass, 1);
    b.flatRect(ox + 5.8, 3.7, oz - 2.9, Math.PI, 0.9, 1.9, 0.035, COL.glass, 1);
    b.flatRect(ox - 1.5, 3.7, oz - 7.3, Math.PI, 0.85, 1.8, 0.035, COL.glass, 1);
    b.flatRect(ox + 1.5, 3.7, oz - 7.3, Math.PI, 0.85, 1.8, 0.035, COL.glass, 1);
    b.flatRect(ox - 5.8, 3.7, oz + 2.9, 0, 0.9, 1.9, 0.035, COL.glass, 1);
    b.flatRect(ox + 5.8, 3.7, oz + 2.9, 0, 0.9, 1.9, 0.035, COL.glass, 1);
    b.flatRect(ox, 11.2, oz - loDrumAp, Math.PI, 0.85, 2.0, 0.035, COL.glass, 1);
    b.flatRect(ox, 11.2, oz + loDrumAp, 0, 0.85, 2.0, 0.035, COL.glass, 1);
    b.flatRect(ox - loDrumAp, 11.2, oz, -Math.PI * 0.5, 0.85, 2.0, 0.035, COL.glass, 1);
    b.flatRect(ox + loDrumAp, 11.2, oz, Math.PI * 0.5, 0.85, 2.0, 0.035, COL.glass, 1);
    b.portal(ox, 0.60, oz - 7.3, Math.PI, false);
    return;
  }

  // --- HI: Детальна Успенська церква ---
  // Цоколі до y = -2.0 (зі зміщенням висоти 0.04 м у місцях перетину)
  b.box(ox, -2.0, oz, 17.6, 2.60, 6.2, COL.plinth);
  b.box(ox, -2.0, oz, 6.0, 2.56, 15.2, COL.plinthDark);
  b.box(ox, -2.0, oz, 8.0, 2.64, 8.0, COL.plinth);
  b.cyl(ox + 8.3, -2.0, oz, 2.45, 2.45, 2.56, 8, COL.plinthDark, { rotY: octRot });

  // Стіни: центральна нава + 4 прямокутні прибудови-рамена + гранчаста східна апсида
  b.box(ox, 0.64, oz, 7.6, 7.76, 7.6, cMain, { dirt: true, hSeg: 2 });
  b.box(ox - 6.0, 0.60, oz, 4.8, 6.20, 5.8, cArms, { dirt: true, hSeg: 2 });
  b.box(ox + 6.0, 0.60, oz, 4.8, 6.20, 5.8, cArms, { dirt: true, hSeg: 2 });
  b.box(ox, 0.56, oz - 5.45, 5.6, 6.20, 3.7, cRisalit, { dirt: true, hSeg: 2 });
  b.box(ox, 0.56, oz + 5.45, 5.6, 6.20, 3.7, cRisalit, { dirt: true, hSeg: 2 });
  b.cyl(ox + 8.3, 0.56, oz, 2.25, 2.25, 5.64, 8, cArms, {
    rotY: octRot,
    dirt: true,
    flat: true,
  });

  // Карнизи рамен і центрального четверика
  b.box(ox - 6.1, 6.72, oz, 5.0, 0.24, 6.2, cTrim);
  b.box(ox + 6.1, 6.72, oz, 5.0, 0.24, 6.2, cTrim);
  b.box(ox, 6.68, oz - 5.55, 6.0, 0.24, 3.9, cTrim);
  b.box(ox, 6.68, oz + 5.55, 6.0, 0.24, 3.9, cTrim);
  b.cyl(ox + 8.3, 6.12, oz, 2.45, 2.45, 0.20, 8, cTrim, { rotY: octRot, flat: true });
  b.box(ox, 8.32, oz, 8.05, 0.28, 8.05, cTrim);

  // Похилі вальмові дахи
  b.hipRoof(ox - 6.1, 6.96, oz, 5.05, 6.25, 2.6, 3.2, 1.35, COL.roof);
  b.hipRoof(ox + 6.1, 6.96, oz, 5.05, 6.25, 2.6, 3.2, 1.35, COL.roof);
  b.hipRoof(ox, 6.92, oz - 5.55, 6.05, 3.95, 3.0, 2.2, 1.25, COL.roofAlt);
  b.hipRoof(ox, 6.92, oz + 5.55, 6.05, 3.95, 3.0, 2.2, 1.25, COL.roofAlt);
  b.cone(ox + 8.3, 6.32, oz, 2.50, 1.25, 8, COL.roofAlt, { rotY: octRot, flat: true });
  b.hipRoof(ox, 8.60, oz, 8.10, 8.10, 5.2, 5.2, 1.05, COL.roof);

  // Кутові пілястри стін (виступають на 0.13 м)
  const ewPilasters = [
    [ox - 8.35, oz - 2.85],
    [ox - 8.35, oz + 2.85],
    [ox + 8.35, oz - 2.85],
    [ox + 8.35, oz + 2.85],
  ];
  for (const [px, pz] of ewPilasters) {
    b.box(px, 0.60, pz, 0.36, 6.12, 0.36, cTrim, { dirt: true });
  }
  const nsPilasters = [
    [ox - 2.75, oz - 7.25],
    [ox + 2.75, oz - 7.25],
    [ox - 2.75, oz + 7.25],
    [ox + 2.75, oz + 7.25],
  ];
  for (const [px, pz] of nsPilasters) {
    b.box(px, 0.56, pz, 0.36, 6.12, 0.36, cTrim, { dirt: true });
  }
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.box(ox + sx * 3.78, 0.64, oz + sz * 3.78, 0.38, 7.66, 0.38, cTrim, { dirt: true });
    }
  }

  // Головний світловий восьмерик + грушоподібна баня + ліхтарик + маківка + хрест
  const cR = 3.08;
  b.cyl(ox, 9.10, oz, cR, cR, 4.30, 8, cDrum, { rotY: octRot, flat: true });
  b.cyl(ox, 13.30, oz, cR + 0.20, cR + 0.16, 0.24, 8, cTrim, { rotY: octRot, flat: true });
  b.lathe(ox, 13.50, oz, PEAR_MAIN_HI, 3.16, 4.20, 14, COL.dome);

  // Ребра-пілястри та 8 вікон головного восьмерика
  const cAp = cR * apothemFactor;
  for (let k = 0; k < 8; k++) {
    const fa = k * (Math.PI / 4);
    b.win(ox + cAp * Math.sin(fa), 11.45, oz + cAp * Math.cos(fa), fa, 0.72, 1.85, true, {
      mode: 'drum',
      trimCol: cTrim,
    });
    const pa = fa + octRot;
    b.box(ox + (cR - 0.02) * Math.sin(pa), 9.40, oz + (cR - 0.02) * Math.cos(pa), 0.22, 3.90, 0.22, cTrim, {
      rotY: pa,
    });
  }

  // Центральний ліхтарик, маківка, хрест (верх хреста y = 22.8 м)
  b.cyl(ox, 17.55, oz, 0.84, 0.84, 1.75, 8, cDrum, { rotY: octRot, flat: true });
  b.cyl(ox, 19.22, oz, 0.96, 0.94, 0.14, 8, cTrim, { rotY: octRot, flat: true });
  for (let k = 0; k < 4; k++) {
    const fa = k * (Math.PI * 0.5);
    const lAp = 0.84 * apothemFactor;
    b.flatRect(ox + lAp * Math.sin(fa), 18.42, oz + lAp * Math.cos(fa), fa, 0.26, 0.82, 0.035, COL.glass, 1);
  }
  b.lathe(ox, 19.34, oz, CUPOLA_HI, 0.92, 1.50, 10, COL.cupola);
  b.cross(ox, 20.80, oz, 2.00, true);

  // 4 бічні бані над раменами (Захід, Схід, Південь, Північ)
  const minorDomes = [
    { x: ox - 6.0, z: oz, y0: 7.45, drumH: 2.65, domeH: 2.65 },
    { x: ox + 6.0, z: oz, y0: 7.45, drumH: 2.65, domeH: 2.65 },
    { x: ox, z: oz - 5.3, y0: 7.35, drumH: 2.40, domeH: 2.45 },
    { x: ox, z: oz + 5.3, y0: 7.35, drumH: 2.40, domeH: 2.45 },
  ];
  for (const d of minorDomes) {
    const mR = 1.54;
    const mTop = d.y0 + d.drumH;
    b.cyl(d.x, d.y0, d.z, mR, mR, d.drumH, 8, cDrum, { rotY: octRot, flat: true });
    b.cyl(d.x, mTop - 0.08, d.z, mR + 0.14, mR + 0.12, 0.18, 8, cTrim, { rotY: octRot, flat: true });
    b.lathe(d.x, mTop + 0.08, d.z, PEAR_SIDE_HI, mR + 0.06, d.domeH, 12, COL.dome);

    const mAp = mR * apothemFactor;
    for (let k = 0; k < 4; k++) {
      const fa = k * (Math.PI * 0.5);
      b.win(d.x + mAp * Math.sin(fa), d.y0 + d.drumH * 0.55, d.z + mAp * Math.cos(fa), fa, 0.44, 1.05, true, {
        mode: 'mini',
        trimCol: cTrim,
      });
    }

    const lY = mTop + d.domeH;
    b.cyl(d.x, lY, d.z, 0.42, 0.42, 0.98, 8, cDrum, { rotY: octRot, open: true, flat: true });
    b.lathe(d.x, lY + 0.94, d.z, CUPOLA_HI, 0.48, 0.90, 8, COL.cupola);
    b.cross(d.x, lY + 1.80, d.z, 1.25, false);
  }

  // Вікна нижнього ярусу стін (10 великих барокових вікон) + головний південний портал
  b.portal(ox, 0.56, oz - 7.30, Math.PI, true, cTrim);
  b.win(ox - 1.85, 3.65, oz - 7.30, Math.PI, 0.80, 1.85, true, { mode: 'full', trimCol: cTrim });
  b.win(ox + 1.85, 3.65, oz - 7.30, Math.PI, 0.80, 1.85, true, { mode: 'full', trimCol: cTrim });
  b.win(ox - 6.10, 3.65, oz - 2.90, Math.PI, 0.86, 1.95, true, { mode: 'full', trimCol: cTrim });
  b.win(ox + 6.10, 3.65, oz - 2.90, Math.PI, 0.86, 1.95, true, { mode: 'full', trimCol: cTrim });
  b.win(ox - 6.10, 3.65, oz + 2.90, 0, 0.86, 1.95, true, { mode: 'full', trimCol: cTrim });
  b.win(ox + 6.10, 3.65, oz + 2.90, 0, 0.86, 1.95, true, { mode: 'full', trimCol: cTrim });
  b.win(ox - 1.45, 3.65, oz + 7.30, 0, 0.82, 1.85, true, { mode: 'full', trimCol: cTrim });
  b.win(ox + 1.45, 3.65, oz + 7.30, 0, 0.82, 1.85, true, { mode: 'full', trimCol: cTrim });
  b.win(ox - 8.40, 3.65, oz, -Math.PI * 0.5, 0.88, 1.95, true, { mode: 'full', trimCol: cTrim });
  const eAp = 2.25 * apothemFactor;
  b.win(ox + 8.3 + eAp, 3.45, oz, Math.PI * 0.5, 0.72, 1.70, true, { mode: 'full', trimCol: cTrim });
}

// ============================================================================
// 2. ВАРВАРИНСЬКА ЦЕРКВА-ДЗВІНИЦЯ (1756) — у центрі (x = +2.0, z = -2.0)
// ============================================================================
function buildVarvarynska(b, ox, oz, hi) {
  const cTower = wallColor(-0.02);
  const cNarthex = wallColor(-0.035);
  const cApse = wallColor(-0.01);
  const cBelfry = wallColor(0.025);
  const cTrim = wallColor(0.04);
  const octRot = Math.PI / 8;
  const apothemFactor = Math.cos(Math.PI / 8);

  if (!hi) {
    // Цоколь до y = -2
    b.box(ox - 0.5, -2.0, oz, 14.0, 2.60, 6.8, COL.plinth);

    // Тридільна основа: бабинець (-X), масивний четверик-вежа (центр), апсида (+X)
    b.box(ox - 5.2, 0.60, oz, 4.2, 5.0, 5.2, cNarthex, { dirt: true });
    b.box(ox, 0.60, oz, 6.4, 10.8, 6.4, cTower, { dirt: true });
    b.cyl(ox + 3.2, 0.60, oz, 2.45, 2.45, 4.8, 6, cApse, { dirt: true, open: true });

    // Дахи бабинця та апсиди
    b.cone(ox - 5.2, 5.60, oz, Math.SQRT1_2, 1.65, 4, COL.roof, {
      rotY: Math.PI * 0.25,
      scaleX: 4.4,
      scaleZ: 5.4,
      open: true,
    });
    b.cone(ox + 3.2, 5.40, oz, 2.55, 1.55, 6, COL.roofAlt, { open: true });

    // Восьмерик дзвіниці + круте восьмигранне шатро + маківка
    b.cyl(ox, 11.4, oz, 2.75, 2.75, 5.8, 8, cBelfry, { rotY: octRot, open: true });
    b.cone(ox, 17.2, oz, 2.95, 6.4, 8, COL.dome, { rotY: octRot, open: true, flat: true });
    b.lathe(ox, 23.4, oz, SIDE_DOME_LO, 0.80, 2.5, 6, COL.cupola);

    // Темні арки дзвіниці (glow = 0) та вікна храму (glow = 1)
    const bAp = 2.75 * apothemFactor;
    for (let k = 0; k < 4; k++) {
      const fa = k * (Math.PI * 0.5);
      b.flatRect(ox + bAp * Math.sin(fa), 14.3, oz + bAp * Math.cos(fa), fa, 1.15, 2.8, 0.035, COL.shadow, 0);
    }
    b.flatRect(ox - 1.3, 3.3, oz - 3.2, Math.PI, 0.80, 1.65, 0.035, COL.glass, 1);
    b.flatRect(ox + 1.3, 3.3, oz - 3.2, Math.PI, 0.80, 1.65, 0.035, COL.glass, 1);
    b.flatRect(ox - 5.2, 3.2, oz - 2.6, Math.PI, 0.75, 1.50, 0.035, COL.glass, 1);
    b.flatRect(ox, 3.3, oz + 3.2, 0, 0.85, 1.65, 0.035, COL.glass, 1);
    b.portal(ox - 7.3, 0.60, oz, -Math.PI * 0.5, false);
    return;
  }

  // --- HI: Детальна Варваринська церква-дзвіниця ---
  // Цоколі до y = -2.0
  b.box(ox, -2.0, oz, 6.8, 2.60, 6.8, COL.plinth);
  b.box(ox - 5.3, -2.0, oz, 4.4, 2.56, 5.6, COL.plinthDark);
  b.cyl(ox + 3.2, -2.0, oz, 2.68, 2.68, 2.56, 10, COL.plinthDark);

  // Нижня тридільна частина та масивний оборонний четверик
  b.box(ox, 0.60, oz, 6.4, 10.80, 6.4, cTower, { dirt: true, hSeg: 2 });
  b.box(ox - 5.15, 0.56, oz, 4.3, 5.04, 5.2, cNarthex, { dirt: true, hSeg: 2 });
  b.cyl(ox + 3.2, 0.56, oz, 2.48, 2.48, 4.84, 12, cApse, { dirt: true });

  // Карнизи й міжповерховий поясок четверика
  b.box(ox - 5.25, 5.52, oz, 4.45, 0.22, 5.55, cTrim);
  b.cyl(ox + 3.2, 5.32, oz, 2.66, 2.66, 0.20, 12, cTrim);
  b.box(ox, 6.15, oz, 6.76, 0.26, 6.76, cTrim);
  b.box(ox, 11.12, oz, 6.88, 0.30, 6.88, cTrim);

  // Дахи бабинця та вівтарної апсиди
  b.hipRoof(ox - 5.25, 5.74, oz, 4.50, 5.60, 1.5, 2.4, 1.65, COL.roof);
  b.cone(ox + 3.2, 5.52, oz, 2.70, 1.55, 12, COL.roofAlt);

  // Кутові пілястри четверика та бабинця
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      b.box(ox + sx * 3.18, 0.60, oz + sz * 3.18, 0.36, 5.54, 0.36, cTrim, { dirt: true });
      b.box(ox + sx * 3.18, 6.41, oz + sz * 3.18, 0.34, 4.70, 0.34, cTrim);
    }
  }
  for (const sz of [-1, 1]) {
    b.box(ox - 7.26, 0.56, oz + sz * 2.56, 0.32, 4.94, 0.32, cTrim, { dirt: true });
  }

  // Другий ярус — наскрізний восьмерик дзвіниці (y = 11.42 .. 17.20)
  const bR = 2.76;
  const bAp = bR * apothemFactor;
  // Нижній парапет із закритим верхом (підлога дзвіниці)
  b.cyl(ox, 11.42, oz, bR, bR + 0.08, 1.20, 8, cBelfry, { rotY: octRot, flat: true });
  b.cyl(ox, 12.56, oz, bR + 0.14, bR + 0.12, 0.14, 8, cTrim, { rotY: octRot, flat: true });

  // 8 наріжних стовпів і 8 перемичок арок (відкритий ярус дзвіниці)
  for (let k = 0; k < 8; k++) {
    const cornerA = octRot + k * (Math.PI / 4);
    b.box(
      ox + (bR - 0.32) * Math.sin(cornerA),
      12.70,
      oz + (bR - 0.32) * Math.cos(cornerA),
      0.56,
      3.10,
      0.56,
      cBelfry,
      { rotY: cornerA }
    );
    const faceA = k * (Math.PI / 4);
    b.box(
      ox + (bAp - 0.22) * Math.sin(faceA),
      15.25,
      oz + (bAp - 0.22) * Math.cos(faceA),
      1.38,
      0.55,
      0.38,
      cTrim,
      { rotY: faceA }
    );
  }

  // Верхній антаблемент із закритим низом (стеля дзвіниці) та карниз
  b.cyl(ox, 15.80, oz, bR, bR, 1.08, 8, cBelfry, { rotY: octRot, flat: true });
  b.cyl(ox, 16.88, oz, bR + 0.24, bR + 0.16, 0.32, 8, cTrim, { rotY: octRot, flat: true });

  // Бронзовий дзвін, підвішений на балці у центрі відкритої дзвіниці
  b.box(ox, 15.36, oz, 4.50, 0.18, 0.20, COL.wood);
  b.box(ox, 14.68, oz, 0.12, 0.70, 0.12, COL.wood);
  b.lathe(ox, 13.45, oz, BELL_PROFILE, 1.15, 1.30, 10, COL.bell);

  // Високе восьмигранне шатро з політтям + ліхтарик + барокова маківка + хрест (верх y = 27.8 м)
  b.lathe(ox, 17.16, oz, SPIRE_HI, bR + 0.08, 6.40, 8, COL.dome, { rotY: octRot, flat: true });
  b.cyl(ox, 23.48, oz, 0.72, 0.72, 1.25, 8, cBelfry, { rotY: octRot, flat: true });
  b.cyl(ox, 24.68, oz, 0.84, 0.82, 0.14, 8, cTrim, { rotY: octRot, flat: true });
  b.lathe(ox, 24.80, oz, CUPOLA_HI, 0.82, 1.25, 10, COL.cupola);
  b.cross(ox, 26.00, oz, 1.80, true);

  // Вікна храму (нижній ярус + стримані оборонні вікна верхнього четверика) + західний портал
  b.portal(ox - 7.30, 0.56, oz, -Math.PI * 0.5, true, cTrim);

  // Нижній ярус (7 вікон)
  b.win(ox - 1.35, 3.35, oz - 3.20, Math.PI, 0.78, 1.65, true, { mode: 'full', trimCol: cTrim });
  b.win(ox + 1.35, 3.35, oz - 3.20, Math.PI, 0.78, 1.65, true, { mode: 'full', trimCol: cTrim });
  b.win(ox - 1.35, 3.35, oz + 3.20, 0, 0.78, 1.65, true, { mode: 'full', trimCol: cTrim });
  b.win(ox + 1.35, 3.35, oz + 3.20, 0, 0.78, 1.65, true, { mode: 'full', trimCol: cTrim });
  b.win(ox - 5.25, 3.20, oz - 2.60, Math.PI, 0.72, 1.48, true, { mode: 'full', trimCol: cTrim });
  b.win(ox - 5.25, 3.20, oz + 2.60, 0, 0.72, 1.48, true, { mode: 'full', trimCol: cTrim });
  b.win(ox + 5.68, 3.20, oz, Math.PI * 0.5, 0.70, 1.50, true, { mode: 'full', trimCol: cTrim });

  // Верхній масивний оборонний ярус (4 вузькі заглиблені вікна-бійниці)
  b.win(ox, 8.75, oz - 3.20, Math.PI, 0.62, 1.35, true, { mode: 'drum', trimCol: cTrim });
  b.win(ox, 8.75, oz + 3.20, 0, 0.62, 1.35, true, { mode: 'drum', trimCol: cTrim });
  b.win(ox - 3.20, 8.75, oz, -Math.PI * 0.5, 0.62, 1.35, true, { mode: 'drum', trimCol: cTrim });
  b.win(ox + 3.20, 8.75, oz, Math.PI * 0.5, 0.62, 1.35, true, { mode: 'drum', trimCol: cTrim });
}

// ============================================================================
// 3. МИКОЛАЇВСЬКА ЦЕРКВА (1757) — кругла тетраконхова ротонда (x = +22.0, z = +0.7)
// ============================================================================
function buildMykolaivska(b, ox, oz, hi) {
  const cCore = wallColor(0.01);
  const cConch = wallColor(-0.02);
  const cDrum = wallColor(0.035);
  const cTrim = wallColor(0.04);

  const conchOffset = 3.30;
  const conchR = 2.65;
  const conches = [
    [ox, oz - conchOffset, Math.PI],       // південна (-Z, головний фасад)
    [ox, oz + conchOffset, 0],             // північна (+Z)
    [ox - conchOffset, oz, -Math.PI * 0.5], // західна (-X)
    [ox + conchOffset, oz, Math.PI * 0.5],  // східна (+X, вівтар)
  ];

  if (!hi) {
    const octRot = Math.PI / 8;
    const octAp = Math.cos(Math.PI / 8);
    const hexAp = Math.cos(Math.PI / 6);

    // Цоколь і центральний об'єм ротонди
    b.cyl(ox, -2.0, oz, 5.8, 5.9, 2.60, 8, COL.plinth, { rotY: octRot });
    b.cyl(ox, 0.60, oz, 4.15, 4.15, 6.80, 8, cCore, { rotY: octRot, dirt: true, open: true });
    b.cyl(ox, 7.40, oz, 3.05, 4.30, 1.05, 8, COL.roof, { rotY: octRot, open: true });

    // 4 округлі конхи тетраконху (зовнішня грань повернута перпендикулярно напрямку dir)
    for (const [cx, cz, dir] of conches) {
      b.cyl(cx, 0.56, cz, conchR, conchR, 6.24, 6, cConch, {
        rotY: dir + Math.PI / 6,
        dirt: true,
        open: true,
      });
      b.cone(cx, 6.80, cz, conchR + 0.08, 1.85, 6, COL.roofAlt, {
        rotY: dir + Math.PI / 6,
        open: true,
      });
    }

    // Високий круглий барабан + барокова баня + ліхтарик
    const loDrumR = 2.98;
    const loDrumAp = loDrumR * octAp;
    b.cyl(ox, 8.30, oz, loDrumR, loDrumR, 5.10, 8, cDrum, { rotY: octRot, open: true });
    b.lathe(ox, 13.40, oz, ROTUNDA_DOME_LO, 3.08, 3.90, 8, COL.dome);
    b.cone(ox, 17.20, oz, 0.80, 3.10, 6, COL.cupola, { open: true });

    // Плоскі вікна (винесені на 0.035 м від плоских граней)
    const outerFlat = conchOffset + conchR * hexAp;
    b.flatRect(ox - outerFlat, 3.6, oz, -Math.PI * 0.5, 0.76, 1.70, 0.035, COL.glass, 1);
    b.flatRect(ox + outerFlat, 3.6, oz, Math.PI * 0.5, 0.76, 1.70, 0.035, COL.glass, 1);
    b.flatRect(ox, 3.6, oz + outerFlat, 0, 0.76, 1.70, 0.035, COL.glass, 1);
    for (let k = 0; k < 4; k++) {
      const a = k * (Math.PI * 0.5);
      b.flatRect(ox + loDrumAp * Math.sin(a), 10.9, oz + loDrumAp * Math.cos(a), a, 0.76, 1.95, 0.035, COL.glass, 1);
    }
    b.portal(ox, 0.60, oz - outerFlat, Math.PI, false);
    return;
  }

  // --- HI: Детальна Миколаївська церква-ротонда (тетраконх) ---
  // Цоколі до y = -2.0 (різниця висоти 0.04 м між центром і конхами)
  b.cyl(ox, -2.0, oz, 4.40, 4.45, 2.60, 14, COL.plinth);
  for (const [cx, cz] of conches) {
    b.cyl(cx, -2.0, cz, conchR + 0.22, conchR + 0.26, 2.56, 10, COL.plinthDark);
  }

  // Центральне ядро + 4 округлі конхи
  b.cyl(ox, 0.60, oz, 4.18, 4.18, 6.80, 16, cCore, { dirt: true });
  b.cyl(ox, 7.26, oz, 4.38, 4.34, 0.24, 16, cTrim);
  b.cyl(ox, 7.50, oz, 3.02, 4.42, 0.95, 16, COL.roof, { open: true });

  for (const [cx, cz, dir] of conches) {
    b.cyl(cx, 0.56, cz, conchR, conchR, 6.24, 12, cConch, { dirt: true });
    b.cyl(cx, 6.66, cz, conchR + 0.20, conchR + 0.16, 0.22, 10, cTrim);
    b.lathe(cx, 6.86, cz, CONCH_ROOF_HI, conchR + 0.14, 1.90, 10, COL.roofAlt);

    // Парні пілястри по плечах кожної конхи (не перетинаються з порталом і вікнами)
    for (const da of [-1.28, 1.28]) {
      const a = dir + da;
      b.box(
        cx + (conchR - 0.02) * Math.sin(a),
        0.56,
        cz + (conchR - 0.02) * Math.cos(a),
        0.26,
        6.10,
        0.24,
        cTrim,
        { rotY: a, dirt: true }
      );
    }
  }

  // Високий світловий круглий барабан (y = 8.25 .. 13.40) + 8 пілястр + 8 барокових вікон
  const dR = 3.00;
  b.cyl(ox, 8.25, oz, dR, dR, 5.15, 16, cDrum);
  b.cyl(ox, 13.26, oz, dR + 0.22, dR + 0.18, 0.26, 16, cTrim);

  for (let k = 0; k < 8; k++) {
    const wa = k * (Math.PI / 4);
    b.win(ox + dR * Math.sin(wa), 10.95, oz + dR * Math.cos(wa), wa, 0.72, 2.00, true, {
      mode: 'drum',
      trimCol: cTrim,
    });
    const pa = wa + Math.PI / 8;
    b.box(ox + (dR - 0.02) * Math.sin(pa), 8.55, oz + (dR - 0.02) * Math.cos(pa), 0.22, 4.70, 0.22, cTrim, {
      rotY: pa,
    });
  }

  // Барокова півсферична баня + круглий ліхтарик + маківка + хрест (верх y = 21.2 м)
  b.lathe(ox, 13.48, oz, ROTUNDA_DOME_HI, dR + 0.12, 3.85, 14, COL.dome);
  b.cyl(ox, 17.20, oz, 0.78, 0.78, 1.55, 12, cDrum);
  b.cyl(ox, 18.68, oz, 0.90, 0.88, 0.14, 12, cTrim);
  for (let k = 0; k < 4; k++) {
    const a = k * (Math.PI * 0.5);
    b.flatRect(ox + 0.78 * Math.sin(a), 17.98, oz + 0.78 * Math.cos(a), a, 0.24, 0.74, 0.035, COL.glass, 1);
  }
  b.lathe(ox, 18.80, oz, CUPOLA_HI, 0.86, 1.05, 10, COL.cupola);
  b.cross(ox, 19.80, oz, 1.40, true);

  // Портал на південній консі (-Z) і 5 барокових вікон по конхах
  b.portal(ox, 0.56, oz - (conchOffset + conchR), Math.PI, true, cTrim);
  for (const da of [-0.88, 0.88]) {
    const a = Math.PI + da;
    b.win(
      ox + conchR * Math.sin(a),
      3.55,
      oz - conchOffset + conchR * Math.cos(a),
      a,
      0.66,
      1.65,
      true,
      { mode: 'full', trimCol: cTrim }
    );
  }
  b.win(ox - (conchOffset + conchR), 3.60, oz, -Math.PI * 0.5, 0.76, 1.80, true, {
    mode: 'full',
    trimCol: cTrim,
  });
  b.win(ox + (conchOffset + conchR), 3.60, oz, Math.PI * 0.5, 0.76, 1.80, true, {
    mode: 'full',
    trimCol: cTrim,
  });
  b.win(ox, 3.60, oz + (conchOffset + conchR), 0, 0.76, 1.80, true, {
    mode: 'full',
    trimCol: cTrim,
  });
}

// ============================================================================
// ЗБІРКА АНСАМБЛЮ
// ============================================================================

export function build(detail = 'hi') {
  const hi = detail !== 'lo';
  const b = createBuilder();

  // Три храми в ряд уздовж осі X (головний фасад ансамблю дивиться в -Z):
  // ліворуч — п'ятибанна Успенська (1754), у центрі — дзвіниця Варвари (1756), праворуч — ротонда Миколаївська (1757)
  buildUspenska(b, -19.0, 0.0, hi);
  buildVarvarynska(b, 2.0, -2.0, hi);
  buildMykolaivska(b, 22.0, 0.7, hi);

  return b.finish();
}

/*
 * ПРОПОРЦІЇ ТА СПРОЩЕННЯ
 * ----------------------
 * 1. Джерела пропорцій:
 *    Точні обмірні креслення в метрах для китайгородських церков у відкритих реєстрах
 *    не публікуються, тому габарити й співвідношення об'ємів відтворено за архітектурними
 *    описами комплексу XVIII ст. (коштом сотника Павла Семенова, 1754–1757) і типовими
 *    пропорціями мурованих козацьких храмів Лівобережжя:
 *    - Успенська (1754): хрестоподібний/тридільний із прямокутними ризалітами план (~18×15 м),
 *      високий центральний восьмерик і чотири бічні бані з грушоподібними верхами, висота ~22,8 м.
 *    - Варваринська (1756): тридільний храм-дзвіниця (прямокутний бабинець, масивний четверик
 *      із двома ярусами, півкругла східна апсида), наскрізний восьмерик дзвіниці та круте
 *      восьмигранне шатро XIX ст., висота ~27,8 м (головна вертикальна домінанта).
 *    - Миколаївська (1757): компактний тетраконх-ротонда (~12×12 м) із чотирма півкруглими
 *      конхами, високим світловим барабаном і півсферично-бароковою банею, висота ~21,2 м.
 *
 * 2. Що спрощено для гри:
 *    - Розташування: у селі Успенська й Варваринська стоять на одному подвір'ї, а Миколаївська —
 *      за ~150–200 м уздовж вул. Музейної; для впізнаваної панорами з траси Н-31 (з 500 м)
 *      усі три храми зведено в компактний ряд уздовж осі X (ширина 56,2 м) зі збереженням
 *      ближчої пари Успенська–Варваринська.
 *    - Декор: складні фігурні барокові лиштви й розкреповані карнизи передано узагальненими
 *      прямокутними профілями й пілястрами; церковну огорожу, дерева та дрібні прибудови
 *      винесено за межі меша пам'ятки.
 *    - Колір: покрівлі й бані зроблено у шляхетних темно-зелених тонах (традиційних для
 *      козацьких реставрацій), білі стіни мають легку варіацію ±4 % по об'ємах і потемніння
 *      на 8 % біля землі.
 */
