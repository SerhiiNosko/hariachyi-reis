// Речі із сюжету в кабіні: емальована чашка замість паперового стаканчика, плетений шнурок на лівому поручні, скручене креслення біля скла, паперовий кораблик на панелі.
// Кожна – окрема група, вмикається незалежно; матеріали спільні із салоном, тож нових шейдерів немає.
import * as THREE from 'three';
import { Kit } from './kit.js';
import { shade } from './dash.js';

const PI = Math.PI, CUP = [0.50, 2.046, -4.56], LINEN = 0xd8cdb4, STRANDS = [0x2b5fb8, 0xeab92e, 0x2b5fb8], PAPER = 0xc9b88c, STRING = 0x8a6a42;

/** Тіло обертання з кольором на кожну точку контуру [r, y, колір]. */
function lathe(pts, seg) {
  const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), seg), n = pts.length, col = new Float32Array(g.attributes.position.count * 3), c = new THREE.Color();
  for (let i = 0; i < g.attributes.position.count; i++) c.set(pts[i % n][2]).toArray(col, i * 3); g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}

function paperCup(kit) {
  const [x, , z] = CUP; kit.cyl('plast', 0x5a3a22, 0.034, 0.012, 'y', x, 2.052, z, { seg: 24 }); kit.cyl('plast', 0xe9e4d8, 0.030, 0.095, 'y', x, 2.10, z, { seg: 24, r2: 0.036 });
  kit.cyl('plast', 0x2a1b12, 0.037, 0.012, 'y', x, 2.152, z, { seg: 24 }); kit.cyl('plast', 0x2f6f4f, 0.0335, 0.045, 'y', x, 2.10, z, { seg: 24, r2: 0.036, open: true });
}
/** Емальована чашка: біла, синій обідок, відбита емаль, усередині слід від чаю («Чиста. Майже.»). */
function mug(kit) {
  const W = 0xe9e6da, B = 0x1f3f86, T = 0xb79a6c, D = 0x8a6a40, seg = kit.lite ? 20 : 48, at = CUP;
  kit.add('gloss', lathe([[0, 0.001, W], [0.031, 0, W], [0.0365, 0.002, B], [0.0385, 0.005, B], [0.0392, 0.007, W], [0.0405, 0.030, W], [0.0405, 0.0735, W], [0.0408, 0.0750, B], [0.0424, 0.0790, B], [0.0424, 0.0815, B], [0.0412, 0.0825, B], [0.0396, 0.0800, B], [0.0390, 0.0770, W], [0.0390, 0.050, W], [0.0390, 0.046, T], [0.0390, 0.042, W], [0.0380, 0.016, W], [0.034, 0.006, T], [0, 0.004, D]], seg), 0xffffff, { at });
  const yaw = 0.75, C = Math.cos(yaw), S = Math.sin(yaw), h = (r, y) => [at[0] + r * S * -1, at[1] + y, at[2] + r * C];   // вушко – до водія
  kit.tube('gloss', W, [h(0.0395, 0.0670), h(0.052, 0.0690), h(0.0645, 0.0610), h(0.0665, 0.0440), h(0.0600, 0.0270), h(0.0480, 0.0185), h(0.0395, 0.0190)], 0.0043, { n: 30, seg: 9, tension: 0.5 });
  if (!kit.lite) for (const [a, y, r] of [[0.15, 0.0705, 0.0042], [0.42, 0.0130, 0.0055], [-0.55, 0.0100, 0.0036], [0.24, 0.0665, 0.0022]]) {
    const q = 0.0407, dir = [Math.sin(a) * q, y, Math.cos(a) * q], put = (k, col, off) => kit.add('plast', new THREE.CircleGeometry(r * k, 9), col, { at: [at[0] + dir[0] * (1 + off), at[1] + y, at[2] + dir[2] * (1 + off)], rot: [0, a, 0], scale: [1, 0.8, 1] }); put(1.25, 0x7d5a3c, 0.006); put(0.9, 0x17191c, 0.012);
  }
}

/** Плетінка з трьох пасом уздовж ламаної pts. */
function braid(kit, key, pts, parent) {
  const c = new THREE.CatmullRomCurve3(pts, false, 'centripetal'), len = c.getLength(), turns = len / 0.021, n = Math.ceil(turns * (kit.lite ? 7 : 12)), fr = c.computeFrenetFrames(n, false);
  STRANDS.forEach((col, s) => {
    const p = []; for (let i = 0; i <= n; i++) { const q = c.getPointAt(i / n), a = i / n * turns * 2 * PI + s * 2 * PI / 3, u = Math.sin(a) * 0.0031, v = Math.sin(2 * a) * 0.0016; p.push(q.addScaledVector(fr.normals[i], u).addScaledVector(fr.binormals[i], v)); }
    kit.add(key, new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), Math.ceil(n * 1.3), 0.0023, kit.lite ? 4 : 6), col, { parent });
  });
}
/** Обмотка поручня й вузол. path – вісь поручня знизу вгору, → точка вузла */
function wraps(kit, path) {
  const c = new THREE.CatmullRomCurve3(path.map(q => new THREE.Vector3(...q)), false, 'catmullrom', 0.5), t0 = 0.565, a = c.getPointAt(t0), dir = c.getTangentAt(t0), back = new THREE.Vector3(0, 0, 1).addScaledVector(dir, -dir.z).normalize(), side = new THREE.Vector3().crossVectors(dir, back), R = 0.0165, pts = [], N = 3;
  for (let i = 0; i <= N * 14; i++) { const f = i / 14 * 2 * PI, q = a.clone().addScaledVector(dir, (i / 14 - N / 2) * 0.0105); pts.push(q.addScaledVector(back, Math.cos(f) * R).addScaledVector(side, Math.sin(f) * R)); }
  braid(kit, 'cloth', pts); const knot = a.clone().addScaledVector(back, R + 0.006).addScaledVector(dir, -0.002);
  STRANDS.forEach((col, i) => kit.add('cloth', new THREE.TorusGeometry(0.0058, 0.0032, 6, kit.lite ? 10 : 18), col, { at: knot.toArray(), rot: [i * 1.05, i * 0.9 + 0.3, 0.4 * i] })); return knot;
}
/** Вільні кінці від вузла вниз: два хвости з китичками, початок координат – вузол. */
function tails(kit) {
  for (const [L, dx, dz] of [[0.098, -0.010, 0.006], [0.076, 0.012, 0.010]]) {
    const V = (k, y) => new THREE.Vector3(dx * Math.sin(k * 1.9), y, dz * Math.sin(k * 1.5) + 0.002), end = L - 0.020; braid(kit, 'cloth', [V(0, 0), V(0.35, -end * 0.35), V(0.7, -end * 0.7), V(1, -end)]);
    const e = V(1, -end); kit.add('cloth', new THREE.SphereGeometry(0.0050, 10, 8), LINEN, { at: e.toArray(), scale: [1, 0.8, 1] });
    const m = kit.lite ? 6 : 14; for (let i = 0; i < m; i++) { const a = i * 2.4, r = 0.0032 * Math.sqrt(i / m), w = 0.004 + 0.004 * (i % 3) / 2; kit.tube('cloth', STRANDS[i % 3], [[e.x + Math.cos(a) * r, e.y - 0.002, e.z + Math.sin(a) * r], [e.x + Math.cos(a) * (r + w * 0.4), e.y - 0.010, e.z + Math.sin(a) * (r + w * 0.4)], [e.x + Math.cos(a) * (r + w * 0.8), e.y - 0.020, e.z + Math.sin(a) * (r + w * 0.8)]], 0.0009, { n: 5, seg: 4 }); }
  }
}

/** Скручене креслення ⌀ 4 × 40 см, перев'язане шпагатом; лежить між папкою і склом. */
const ROLL = { at: [0.835, 2.0335, -4.915], yaw: -0.14, tie: 0.075 };
function roll(kit) {
  const P = new THREE.Matrix4().makeRotationY(ROLL.yaw).setPosition(...ROLL.at), seg = kit.lite ? 14 : 32, I = 0x6f6248, turn = [0, 0, -PI / 2];
  kit.add('cloth', lathe([[0, -0.13, I], [0.0148, -0.13, I], [0.0148, -0.1985, PAPER], [0.0194, -0.2, 0xdccfa6], [0.0200, -0.1990, PAPER], [0.0200, 0.1990, PAPER], [0.0194, 0.2, 0xdccfa6], [0.0148, 0.1985, PAPER], [0.0148, 0.13, I], [0, 0.13, I]], seg), 0xffffff, { rot: turn, parent: P });
  kit.add('cloth', lathe([[0, -0.15, I], [0.0082, -0.15, I], [0.0082, -0.2045, PAPER], [0.0104, -0.2055, 0xdccfa6], [0.0112, -0.2045, PAPER], [0.0112, 0.1945, PAPER], [0.0104, 0.1955, 0xdccfa6], [0.0082, 0.1945, PAPER], [0.0082, 0.15, I], [0, 0.15, I]], seg), 0xffffff, { rot: turn, parent: P });
  kit.rbox('cloth', 0xdccfa6, 0.398, 0.0010, 0.0045, 0.0004, 0, 0.0186, 0.0082, { rot: [0.42, 0, 0], parent: P });                                 // край аркуша
  const K = P.clone().multiply(new THREE.Matrix4().makeTranslation(ROLL.tie, 0, 0));                                                        // шпагат ближче до кінця, який видно з-за монітора
  for (const x of [-0.006, 0.000, 0.006]) kit.add('trim', new THREE.TorusGeometry(0.0207, 0.0013, 5, kit.lite ? 14 : 36), STRING, { at: [x, 0, 0], rot: [0, PI / 2 + x * 9, 0], parent: K });
  kit.add('trim', new THREE.SphereGeometry(0.0032, 8, 6), STRING, { at: [0.001, 0.0195, 0.0085], parent: K });
  for (const s of [-1, 1]) { kit.tube('trim', STRING, [[0, 0.0200, 0.0090], [s * 0.016, 0.0270, 0.0130], [s * 0.026, 0.0215, 0.0170], [s * 0.013, 0.0200, 0.0120], [0, 0.0200, 0.0090]], 0.0010, { n: 20, seg: 4, parent: K }); kit.tube('trim', STRING, [[0, 0.0200, 0.0090], [s * 0.010, 0.0140, 0.0190], [s * 0.017, -0.0020, 0.0235], [s * 0.021, -0.0170, 0.0260]], 0.0010, { n: 14, seg: 4, parent: K }); }
  shade(kit, 0.44, 0.075, ROLL.at[0], 2.0150, ROLL.at[2], ROLL.yaw);
}

/** Паперовий кораблик, складений із накладної: 12 см, стоїть на панелі між щитком приладів і монітором дзеркала. Борти – зовні друк, усередині білий папір */
const BOAT = { at: [0.05, 2.0515, -4.78], yaw: -0.18, heel: 0.035 };
function boat(kit) {
  const P = new THREE.Matrix4().compose(new THREE.Vector3(...BOAT.at), new THREE.Quaternion().setFromEuler(new THREE.Euler(BOAT.heel, BOAT.yaw, 0.02, 'YXZ')), new THREE.Vector3(1, 1, 1)), n = kit.lite ? 8 : 20, W = 0.205, H = 0.285;
  // print: точка накладної, м від лівого нижнього кута аркуша → розгортка; порожнє поле аркуша – для вивороту
  const blank = [0.035, 0.985], sheet = (quads, uv) => { const pos = [], tex = []; for (const q of quads) for (const i of q.length > 3 ? [0, 1, 2, 0, 2, 3] : [0, 1, 2]) { pos.push(...q[i]); tex.push(...uv(q[i])); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(tex, 2)); g.computeVertexNormals(); kit.add('paper', g, 0xffffff, { parent: P, uv: 'keep' }); };
  const rim = (u, s, d) => [0.060 * u, 0.029 + 0.0085 * u * u, s * Math.max(0, 0.0185 * (1 - u * u) ** 0.75 - d)], keel = (u, s, d) => [0.031 * u, d, s * Math.max(0, 0.0105 * (1 - Math.abs(u)) - d)];
  for (const s of [-1, 1]) {
    const out = [], back = []; for (let i = 0; i < n; i++) { const a = -1 + 2 * i / n, b = -1 + 2 * (i + 1) / n, q = [keel(a, s, 0), keel(b, s, 0), rim(b, s, 0), rim(a, s, 0)], w = [keel(a, s, 0.0007), keel(b, s, 0.0007), rim(b, s, 0.0007), rim(a, s, 0.0007)]; out.push(s > 0 ? q : q.reverse()); back.push(s > 0 ? w.reverse() : w); }
    sheet(out, ([x, y]) => [0.5 + s * x / W * 0.95, 0.40 + y / H]); sheet(back, () => blank);
    // відгин по борту: темніша лінія згину від носа до середини
    for (const e of [-1, 1]) { const m = [e * 0.002, 0.0035, s * 0.0116], t = [e * 0.0575, 0.0352, s * 0.0024]; kit.tube('trim', 0xb9b3a2, [m, [(m[0] + t[0]) / 2, (m[1] + t[1]) / 2, s * 0.0125], t], 0.00035, { n: 6, seg: 3, parent: P }); }
    // вітрило: два аркуші, складені по середині
    const top = [0.0008, 0.0660, s * 0.0004], mid = [0, 0.012, s * 0.0075], half = [[[s * -0.0290, 0.0135, s * 0.0012], mid, top], [mid, [s * 0.0290, 0.0135, s * 0.0012], top]], k = Math.SQRT1_2; sheet(half, ([x, y]) => [0.52 + s * (x * k - y * k) / W * 0.9, 0.62 + (x * k + y * k) / H * 0.9]);
  }
  shade(kit, 0.13, 0.055, BOAT.at[0], BOAT.at[1] + 0.0012, BOAT.at[2], BOAT.yaw);
}

/** handle – вісь лівого поручня [[x, y, z]…] знизу вгору. */
export function createKeepsakes({ group, M, lite, handle }) {
  const kit = new Kit(lite), make = (name, f) => { const g = new THREE.Group(), r = f(kit); g.name = name; kit.build(g, M, { cast: [] }); group.add(g); return [g, r]; };
  const [cup] = make('cup', paperCup), [cupNew] = make('mug', mug), [cord, knot] = make('cord', k => wraps(k, handle)), [drawing] = make('drawing', roll), [paper] = make('paper', boat), swing = new THREE.Group(); tails(kit); kit.build(swing, M, { cast: [] }); swing.position.copy(knot); cord.add(swing);
  const on = { mug: false, cord: false, drawing: false, paper: false }; let ax = 0, az = 0, vx = 0, vz = 0; const show = () => { cup.visible = !on.mug; cupNew.visible = on.mug; cord.visible = on.cord; drawing.visible = on.drawing; paper.visible = on.paper; }; show();
  return {
    /** Чого в o немає, те лишається як було. */
    set(o) { for (const k in on) if (o && k in o) on[k] = !!o[k]; show(); },
    get state() { return { ...on }; },
    /** Кінці шнурка – маятник завдовжки 10 см: у повороті й під час гальмування відхиляються від сили, а не від руху кабіни. */
    update(dt, side, ahead) {
      if (!on.cord) return; const h = Math.min(dt, 0.033) / 2, W = 95, Z = 4.2, lim = v => Math.max(-0.7, Math.min(0.7, v));
      for (let i = 0; i < 2; i++) { vx += (W * (lim(side / 9.81) - ax) - Z * vx) * h; ax += vx * h; vz += (W * (lim(ahead / 9.81) - az) - Z * vz) * h; az += vz * h; }
      swing.rotation.set(Math.min(0.10, az), 0, ax);           // уперед заважає стійка
    }
  };
}
