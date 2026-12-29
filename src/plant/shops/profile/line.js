// Профілювальна лінія: рулони й кран, розмотувач, правильна машина, стан на 12 клітей, ножиці, приймальний стіл, пульт. Рух задають станції.
import * as THREE from 'three';
import { Batch, box, cyl, cylC, flatLathe, tube, label, canvasTexture } from '../../build.js';
import { half, outline, angleAt } from '../../../campus/rfshape.js';
import { ALL, WAVE_L, loopOf, loftIndex, writeSection, pieceGeometry, LITE, mm } from './section.js';

/** Осі лінії: X – поперек, метал іде в бік −Z. Y – рівень штаби */
export const AX = { x: -2.3, y: 1.0, coil: 8.0, coilY: 1.02, coilR: 0.5, last: 0.9, step: 0.3, max: 12, cut: -0.35, desk: 5.25, deskX: 1.06 };
const BLUE = 0x2f6382, GREY = 0xc9cecd, DARK = 0x272d2f, YEL = 0xe0a800, STEEL = 0xb4bcc0, RB = 0.075, RT = 0.085, NZ = 250, PI2 = Math.PI * 2;
export const RACK = [10.25, 9.02, 7.79].map(z => ({ x: -2.15, y: 0.62, z }));     // місця рулонів на стелажі, у системі лінії

export function createLine(scene, kit, spec) {
  const g = new THREE.Group(); g.position.x = AX.x; scene.add(g); const own = [], keep = o => { own.push(o); return o; }, b = new Batch(kit), { y: Y, step: ST, max: MAX, last: ZL } = AX, z12 = ZL + (MAX - 1) * ST;
  // ---- розмотувач: станина й оправка, відкрита в бік проходу ----
  b.add(box(0.95, 0.1, 0.9, 0.01), 'enamel', DARK, [-0.35, 0.05, AX.coil]); b.add(box(0.34, 1.25, 0.46, 0.04, 2), 'enamel', BLUE, [-0.5, 0.68, AX.coil]); b.add(cylC(0.17, 0.12, 32), 'enamel', DARK, [-0.29, AX.coilY, AX.coil], [0, 0, Math.PI / 2]); b.add(box(0.3, 0.34, 0.5, 0.03), 'enamel', DARK, [-0.78, 0.55, AX.coil]); b.add(tube([[-0.5, 1.3, AX.coil], [-0.42, 1.72, AX.coil], [-0.2, 1.78, AX.coil - 0.12]], 0.03, 16, 10), 'enamel', YEL);
  // ---- стелаж із рулонами ----
  for (const p of RACK) { for (const s of [-1, 1]) b.add(box(0.34, 0.12, 0.1, 0.01), 'enamel', YEL, [p.x, 0.17, p.z + s * 0.3], [s * 0.5, 0, 0]); b.add(box(0.42, 0.09, 0.9, 0.01), 'enamel', DARK, [p.x, 0.05, p.z]); for (const s of [-1, 1]) b.add(box(0.05, 0.95, 0.05, 0), 'enamel', YEL, [p.x - 0.22, 0.5, p.z + s * 0.4]); }
  // ---- правильна машина ----
  const zs = 6.0; b.add(box(0.5, 0.82, 0.86, 0.02), 'enamel', BLUE, [0, 0.41, zs]); for (const s of [-1, 1]) { b.add(box(0.06, 0.52, 0.8, 0.012), 'enamel', GREY, [s * 0.19, 1.06, zs]); for (const q of [-0.2, 0.2]) { b.add(cylC(0.012, 0.16, 10, 0.002), 'steel', STEEL, [s * 0.12, 1.38, zs + q]); } } b.add(box(0.46, 0.05, 0.7, 0.01), 'enamel', GREY, [0, 1.33, zs]); for (const q of [-0.2, 0.2]) { b.add(new THREE.TorusGeometry(0.06, 0.009, 8, 24), 'glossy', DARK, [0.12, 1.47, zs + q], [Math.PI / 2, 0, 0]); b.add(cyl(0.02, 0.03, 10), 'steel', STEEL, [0.12, 1.47, zs + q]); }
  for (let i = 0; i < 4; i++) b.add(cylC(0.045, 0.31, 20, 0.004), 'steel', STEEL, [0, Y - 0.0452, zs - 0.3 + i * 0.2], [0, 0, Math.PI / 2]); for (let i = 0; i < 3; i++) b.add(cylC(0.045, 0.31, 20, 0.004), 'steel', STEEL, [0, Y + 0.0472, zs - 0.2 + i * 0.2], [0, 0, Math.PI / 2]);
  for (const z of [5.2, 4.72]) { b.add(cylC(0.03, 0.24, 18, 0.003), 'steel', STEEL, [0, Y - 0.0305, z], [0, 0, Math.PI / 2]); for (const s of [-1, 1]) b.add(box(0.03, 0.96, 0.05, 0), 'enamel', DARK, [s * 0.14, 0.49, z]); }
  // ---- станина стану ----
  const len = z12 - ZL + 0.9, zc = (z12 + ZL) / 2; b.add(box(0.6, 0.12, len, 0.01), 'enamel', BLUE, [0, 0.78, zc]); b.add(box(0.5, 0.62, len - 0.1, 0.01), 'enamel', BLUE, [0, 0.41, zc]); b.add(box(0.62, 0.1, len, 0.01), 'enamel', DARK, [0, 0.05, zc]); b.add(box(0.44, 0.015, len - 0.02, 0), 'steel', 0x8f979b, [0, 0.848, zc]);
  for (let i = 0; i < 5; i++) b.add(box(0.012, 0.4, 0.62, 0.004), 'enamel', 0x376f90, [0.253, 0.42, ZL + 0.05 + i * 0.8]);
  b.add(box(0.3, 0.46, len - 0.2, 0.02), 'enamel', DARK, [-0.72, 1.0, zc]); b.add(box(0.26, 0.76, len - 0.6, 0.01), 'enamel', BLUE, [-0.72, 0.39, zc]); b.add(cylC(0.16, 0.5, 32), 'enamel', 0x5b6a70, [-0.72, 1.0, z12 + 0.62], [Math.PI / 2, 0, 0]); for (let i = 0; i < 7; i++) b.add(new THREE.TorusGeometry(0.162, 0.006, 5, 28), 'enamel', 0x5b6a70, [-0.72, 1.0, z12 + 0.44 + i * 0.06]);
  for (let i = 0; i < MAX; i++) {                             // клітьові стійки стоять завжди, валки – лише в увімкнених
    const z = ZL + i * ST; b.add(box(0.05, 0.46, 0.15, 0.006), 'enamel', GREY, [-0.158, 1.06, z]); for (const q of [-0.052, 0.052]) b.add(box(0.036, 0.4, 0.02, 0.004), 'enamel', GREY, [0.158, 1.03, z + q]); b.add(box(0.05, 0.03, 0.15, 0.004), 'enamel', GREY, [0.158, 1.24, z]); b.add(cylC(0.01, 0.12, 8, 0.002), 'steel', STEEL, [0.158, 1.27, z]); b.add(cylC(0.017, 0.014, 6, 0.002), 'steel', 0x8a9195, [0.158, 1.262, z]);
    for (const y of [Y - RB, Y + spec.s * mm + RT]) b.add(box(0.04, 0.07, 0.082, 0.008), 'enamel', 0x5f7480, [0.158, y, z]);
    for (const y of [Y - RB, Y + spec.s * mm + RT]) { b.add(cylC(0.019, 0.42, 14, 0.002), 'steel', 0x8a9195, [0, y, z], [0, 0, Math.PI / 2]); b.add(cylC(0.014, 0.36, 10, 0.002), 'steel', 0x7d8488, [-0.38, y, z], [0, 0, Math.PI / 2]); for (const x of [-0.24, -0.52]) b.add(cylC(0.028, 0.05, 14, 0.004), 'enamel', 0x9a3b22, [x, y, z], [0, 0, Math.PI / 2]); }
  }
  // ---- правильна голова, ножиці ----
  b.add(box(0.3, 0.84, 0.3, 0.01), 'enamel', BLUE, [0, 0.42, 0.32]); for (const s of [-1, 1]) b.add(box(0.05, 0.36, 0.2, 0.008), 'enamel', GREY, [s * 0.14, 1.02, 0.32]); b.add(box(0.33, 0.05, 0.2, 0.008), 'enamel', GREY, [0, 1.2, 0.32]); for (const s of [-1, 1]) b.add(cylC(0.03, 0.07, 18, 0.003), 'steel', STEEL, [s * (spec.web * mm / 2 + 0.031), Y + 0.018, 0.32]); b.add(cylC(0.04, 0.05, 20, 0.003), 'steel', STEEL, [0, Y - 0.0405, 0.32], [0, 0, Math.PI / 2]);
  const zk = AX.cut; b.add(box(0.7, 0.92, 0.46, 0.015), 'enamel', BLUE, [0, 0.46, zk]); for (const s of [-1, 1]) b.add(box(0.12, 0.72, 0.34, 0.012), 'enamel', BLUE, [s * 0.28, 1.27, zk]); b.add(box(0.72, 0.24, 0.4, 0.02), 'enamel', BLUE, [0, 1.72, zk]); b.add(cylC(0.09, 0.3, 28), 'enamel', DARK, [0, 1.98, zk]); b.add(box(0.3, 0.05, 0.16, 0.004), 'steel', STEEL, [0, Y - 0.0262, zk]);
  for (let i = 0; i < 9; i++) b.add(box(0.05, 0.02, 0.012, 0), 'enamel', i % 2 ? DARK : YEL, [-0.2 + i * 0.05, 1.615, zk + 0.206]);
  // ---- приймальний стіл ----
  const zt0 = -0.72, zt1 = -5.9; for (const s of [-1, 1]) b.add(box(0.05, 0.09, zt0 - zt1, 0.004), 'enamel', GREY, [s * 0.19, Y - 0.05, (zt0 + zt1) / 2]); for (let i = 0; i < 5; i++) { const z = zt0 - 0.15 - i * 1.22; for (const s of [-1, 1]) { b.add(box(0.06, 0.92, 0.06, 0), 'enamel', BLUE, [s * 0.19, 0.46, z]); b.add(box(0.12, 0.015, 0.12, 0), 'enamel', DARK, [s * 0.19, 0.008, z]); } b.add(box(0.34, 0.05, 0.05, 0), 'enamel', BLUE, [0, 0.3, z]); }
  b.add(box(0.33, 0.01, 1.35, 0.002), 'steel', 0x9aa2a6, [0, Y - 0.0055, -2.25]); b.add(box(0.36, 0.12, 0.04, 0.005), 'enamel', YEL, [0, Y + 0.04, zt1 + 0.06]);
  // ---- касета під готовий профіль ----
  const xs = 0.66; for (const z of [-1.7, -3.9]) { b.add(box(0.56, 0.07, 0.08, 0), 'enamel', YEL, [xs, 0.36, z]); for (const s of [-1, 1]) { b.add(box(0.06, 0.92, 0.06, 0), 'enamel', YEL, [xs + s * 0.27, 0.46, z]); } } for (const s of [-1, 1]) b.add(box(0.05, 0.05, 2.2, 0), 'enamel', YEL, [xs + s * 0.27, 0.1, -2.8]);
  // ---- пульт ----
  const xd = AX.deskX, zd = AX.desk; b.add(box(0.36, 0.84, 0.5, 0.02), 'enamel', DARK, [xd, 0.42, zd]); b.add(box(0.46, 0.07, 0.66, 0.015), 'enamel', GREY, [xd, 0.9, zd], [0, 0, -0.3]); b.add(box(0.06, 0.46, 0.6, 0.015), 'enamel', DARK, [xd - 0.2, 1.24, zd], [0, 0, 0.12]); for (let i = 0; i < 4; i++) b.add(cylC(0.017, 0.02, 16, 0.003), 'glossy', [0x2e8b4f, 0xe8e8e0, YEL, 0x2f6fb0][i], [xd + 0.06, 0.93, zd - 0.24 + i * 0.09], [0, 0, -0.3]); b.add(cylC(0.032, 0.03, 20, 0.006), 'glossy', 0xc22a1c, [xd + 0.06, 0.94, zd + 0.22], [0, 0, -0.3]); b.add(cylC(0.045, 0.012, 20, 0.002), 'enamel', YEL, [xd + 0.055, 0.925, zd + 0.22], [0, 0, -0.3]);
  // напрямні огородження; вхідна – окремо: на заправленні вона стала б просто між камерою й штабою
  const guide = (q, z) => { q.add(box(0.04, 2.66, 0.04, 0), 'enamel', GREY, [0.3, 1.33, z]); q.add(box(0.16, 0.02, 0.16, 0), 'enamel', DARK, [0.3, 0.01, z]); }; guide(b, ZL - 0.62); const railIn = new THREE.Group(), qi = new Batch(kit); guide(qi, z12 + 0.62); qi.build(railIn); g.add(railIn);
  // ---- трос аварійної зупинки ----
  b.add(cyl(0.006, z12 - ZL + 1.1, 6), 'glossy', 0xc22a1c, [0.4, 0.93, zc], [Math.PI / 2, 0, 0]); for (const z of [ZL - 0.55, z12 + 0.55]) { b.add(box(0.07, 0.12, 0.09, 0.01), 'enamel', YEL, [0.4, 0.93, z]); b.add(box(0.03, 0.93, 0.03, 0), 'enamel', DARK, [0.4, 0.46, z]); } for (let i = 1; i < 4; i++) b.add(box(0.13, 0.02, 0.02, 0), 'enamel', DARK, [0.33, 0.93, ZL + i * 0.85]);
  b.build(g);

  // ---- рухомі частини ----
  const part = (fn, cast = true) => { const o = new THREE.Group(), q = new Batch(kit); fn(q); q.build(o, { cast }); g.add(o); return o; };
  const mandrel = part(q => { q.add(cylC(0.2, 0.34, 32, 0.01), 'steel', 0x8f979b, [-0.02, 0, 0], [0, 0, Math.PI / 2]); for (let i = 0; i < 4; i++) q.add(box(0.36, 0.05, 0.11, 0.008), 'enamel', YEL, [-0.01, Math.sin(i * Math.PI / 2) * 0.205, Math.cos(i * Math.PI / 2) * 0.205], [-i * Math.PI / 2 + Math.PI / 2, 0, 0]); }); mandrel.position.set(0, AX.coilY, AX.coil);
  const blade = part(q => { q.add(box(0.34, 0.2, 0.05, 0.004), 'enamel', DARK, [0, 0.16, 0]); q.add(box(0.26, 0.1, 0.022, 0.002), 'steel', 0xd3d9db, [0, 0.03, 0]); q.add(cylC(0.03, 0.3, 16), 'steel', STEEL, [0, 0.4, 0]); }); const setBlade = u => blade.position.set(0, 1.2 - 0.19 * u, zk); setBlade(0);
  const guard = new THREE.Group(), gb = new Batch(kit); for (const y of [0, 0.44]) gb.add(box(0.02, 0.02, len, 0), 'enamel', YEL, [0, y, 0]); for (let i = 0; i < 5; i++) gb.add(box(0.02, 0.45, 0.02, 0), 'enamel', YEL, [0, 0.22, -len / 2 + i * len / 4]); gb.build(guard); const pane = new THREE.Mesh(keep(new THREE.PlaneGeometry(len, 0.42)), keep(new THREE.MeshStandardMaterial({ color: 0xe9f2f2, transparent: true, opacity: 0.13, roughness: 0.08, metalness: 0, side: THREE.DoubleSide, depthWrite: false }))); pane.rotation.y = Math.PI / 2; pane.position.y = 0.22; pane.renderOrder = 3; guard.add(pane); g.add(guard); let guardK = 0, guardT = 0; const setGuard = u => guard.position.set(0.3, 0.98 + 1.2 * (1 - u), zc); setGuard(0);
  const beaconM = keep(new THREE.MeshStandardMaterial({ color: 0x7a1710, emissive: 0xff2a10, emissiveIntensity: 0, roughness: 0.3 })), beacon = new THREE.Mesh(keep(cylC(0.04, 0.09, 20, 0.01)), beaconM); beacon.position.set(xd - 0.24, 1.53, zd); g.add(beacon);

  // ---- рулони ----
  const coilMat = kit.m.steel, coils = RACK.map((p, i) => { const w = spec.strips[i] * mm, R = AX.coilR, r = 0.25, pts = [new THREE.Vector2(r, -w / 2)]; for (let k = 1; k < 16; k++) pts.push(new THREE.Vector2(r + (R - r) * k / 16, -w / 2 + (k % 2 ? 0.0022 : 0))); pts.push(new THREE.Vector2(R, -w / 2), new THREE.Vector2(R, w / 2)); for (let k = 15; k > 0; k--) pts.push(new THREE.Vector2(r + (R - r) * k / 16, w / 2 - (k % 2 ? 0.0022 : 0))); pts.push(new THREE.Vector2(r, w / 2), new THREE.Vector2(r, -w / 2));
    const o = new THREE.Group(), q = new Batch(kit); q.add(flatLathe(pts, 56), 'steel', 0xc3cacd, [0, 0, 0], [0, 0, -Math.PI / 2]); q.build(o); const strap = new Batch(kit), so = new THREE.Group(); for (let a = 0; a < 3; a++) { const A = a * PI2 / 3 + 0.5; for (const s of [-1, 1]) strap.add(box(0.002, 0.26, 0.026, 0), 'enamel', 0x2a5f8a, [s * (w / 2 + 0.0012), Math.cos(A) * 0.375, Math.sin(A) * 0.375], [A, 0, 0]); strap.add(box(w + 0.004, 0.002, 0.026, 0), 'enamel', 0x2a5f8a, [0, Math.cos(A) * (R + 0.001), Math.sin(A) * (R + 0.001)], [A, 0, 0]); } strap.build(so); o.add(so);
    const tag = label(0.2, 0.13, (x, W, H) => { x.fillStyle = '#f3f4ee'; x.fillRect(0, 0, W, H); x.fillStyle = '#17324f'; x.font = '700 230px "Helvetica Neue",Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(String(spec.strips[i]), W / 2, H * 0.55); x.strokeStyle = '#17324f'; x.lineWidth = 14; x.strokeRect(10, 10, W - 20, H - 20); }); tag.rotation.y = Math.PI / 2; tag.position.set(w / 2 + 0.004, 0.375, 0); o.add(tag); g.add(o); return { o, straps: so, tag, home: p, w }; });
  const halo = new THREE.Mesh(keep(new THREE.TorusGeometry(AX.coilR + 0.03, 0.012, 8, 64)), keep(new THREE.MeshBasicMaterial({ color: 0xf0b90b, fog: false }))); halo.rotation.y = Math.PI / 2; halo.visible = false; g.add(halo);
  let mounted = null; const parkCoils = () => coils.forEach((c, i) => { c.o.visible = true; c.o.rotation.x = 0; if (i !== mounted) { c.o.position.set(c.home.x, c.home.y, c.home.z); c.straps.visible = c.tag.visible = true; } else { c.o.position.set(0, AX.coilY, AX.coil); c.straps.visible = c.tag.visible = false; } }); parkCoils();

  // ---- підвісний кран: балка вздовж X, візок, гак-скоба ----
  const YB = 4.35, beam = part(q => { q.add(box(6.4, 0.2, 0.14, 0.005), 'enamel', YEL, [-0.4, YB, 0]); for (const x of [-3.5, 2.7]) q.add(box(0.16, 0.14, 0.7, 0.01), 'enamel', DARK, [x, YB + 0.14, 0]); }, false), trolley = part(q => { q.add(box(0.36, 0.24, 0.3, 0.02), 'enamel', DARK, [0, YB - 0.2, 0]); q.add(cylC(0.07, 0.26, 18), 'steel', STEEL, [0, YB - 0.34, 0], [0, 0, Math.PI / 2]); }, false), cable = new THREE.Mesh(keep(cyl(0.007, 1, 6)), keep(new THREE.MeshStandardMaterial({ color: 0x3a3f41, roughness: 0.6 }))), hook = part(q => { q.add(box(0.1, 0.12, 0.1, 0.01), 'enamel', YEL, [0, 0.74, 0]); q.add(box(0.34, 0.07, 0.08, 0.01), 'enamel', YEL, [0.13, 0.66, 0]); q.add(box(0.06, 0.52, 0.08, 0.01), 'enamel', YEL, [0.28, 0.43, 0]); q.add(box(0.44, 0.06, 0.08, 0.01), 'enamel', YEL, [0.08, 0.215, 0]); }); g.add(cable);
  const rail = new Batch(kit); for (const x of [-3.5, 2.7]) { rail.add(box(0.12, 0.2, 5.4, 0), 'enamel', GREY, [x, YB + 0.3, 8.4]); for (const z of [6.2, 10.7]) rail.add(box(0.04, 1.4, 0.04, 0), 'enamel', GREY, [x, YB + 1.05, z]); } rail.build(g, { cast: false });
  /** Гак тримає рулон з центром у (x, y, z) */
  const setHook = (x, y, z) => { hook.position.set(x, y, z); beam.position.z = z; trolley.position.set(x, 0, z); const top = YB - 0.4, bot = y + 0.8; cable.position.set(x, (top + bot) / 2, z); cable.scale.y = Math.max(0.01, top - bot); }; const parkHook = () => setHook(1.5, 2.9, 10.3); parkHook();

  // ---- валки: складаються заново для кожного налаштування ----
  const row = new THREE.Group(); g.add(row); let set = null, spin = null, stripes = null; const nutG = keep(cylC(0.03, 0.03, 6, 0.003)), nutM = keep(new THREE.MeshStandardMaterial({ color: 0xd9a21c, metalness: 0.55, roughness: 0.35 })), strG = keep(new THREE.BoxGeometry(0.004, 0.062, 0.012)), strM = keep(new THREE.MeshStandardMaterial({ color: 0xf4f4ee, roughness: 0.5 })), m4 = new THREE.Matrix4(), qt = new THREE.Quaternion(), eu = new THREE.Euler(), one = new THREE.Vector3(1, 1, 1), ps = new THREE.Vector3(), v2 = (r, a) => new THREE.Vector2(r, a), sym = q => [...q.map(p => v2(p.x, -p.y)).reverse(), ...q.slice(1)];
  const lamps = new THREE.InstancedMesh(keep(cylC(0.013, 0.012, 12, 0.003)), keep(new THREE.MeshBasicMaterial({ color: 0xffffff })), MAX), CL = new THREE.Color(); for (let i = 0; i < MAX; i++) { lamps.setMatrixAt(i, m4.makeRotationZ(Math.PI / 2).setPosition(0.186, 1.24, ZL + i * ST)); lamps.setColorAt(i, CL.set(0x39423f)); } g.add(lamps);
  const clearRow = () => { row.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); row.clear(); for (const o of [spin, stripes]) if (o) { g.remove(o); o.dispose(); } spin = stripes = null; };
  const zOf = i => ZL + (set.n - 1 - i) * ST;                  // i-та ввімкнена кліть за ходом металу
  function configure(o) {                                       // { n, angles, final, spec } або null – валки зняті
    clearRow(); set = o; for (let i = 0; i < MAX; i++) lamps.setColorAt(i, CL.set(o && i < o.n ? 0x49e07f : 0x39423f)); lamps.instanceColor.needsUpdate = true; row.position.y = 0; if (!o) return; const q = new Batch(kit), t = o.spec.s;
    for (let i = 0; i < o.n; i++) {
      const z = zOf(i), h = half(o.spec, o.angles[i]), lo = [], up = []; h.outer.forEach(([x, y], k) => { if (h.f[k] <= 0.72) lo.push(v2(RB + (y - 0.2) * mm, x * mm)); }); const e = lo.at(-1); lo.push(v2(e.x, e.y + 0.008), v2(0.025, e.y + 0.008)); h.inner.forEach(([x, y], k) => { if (h.f[k] <= 0.86) up.push(v2(RT - (y - t + 0.2) * mm, x * mm)); }); up.push(v2(0.025, up.at(-1).y));
      q.add(flatLathe(sym(lo), 30), 'steel', 0xb4bcc0, [0, Y - RB, z], [0, 0, -Math.PI / 2]); q.add(flatLathe(sym(up), 30), 'steel', 0xccd2d5, [0, Y + t * mm + RT, z], [0, 0, -Math.PI / 2]);
    }
    q.build(row); spin = new THREE.InstancedMesh(nutG, nutM, o.n * 2); stripes = new THREE.InstancedMesh(strG, strM, o.n * 2); for (const s of [spin, stripes]) { s.frustumCulled = false; g.add(s); } turn(0);
  }
  let travel = 0;
  /** Прокрутити валки, рулон і оправку на s метрів шляху */
  function turn(s) {
    travel += s; if (set) for (let i = 0; i < set.n; i++) for (let k = 0; k < 2; k++) { const y = k ? Y + set.spec.s * mm + RT : Y - RB, a = (k ? 1 : -1) * travel / (k ? RT : RB); qt.setFromEuler(eu.set(a, 0, Math.PI / 2, 'XYZ')); spin.setMatrixAt(i * 2 + k, m4.compose(ps.set(0.222, y, zOf(i)), qt, one)); qt.setFromEuler(eu.set(a, 0, 0)); stripes.setMatrixAt(i * 2 + k, m4.compose(ps.set(0.1845, y, zOf(i)), qt, one)); } if (spin) spin.instanceMatrix.needsUpdate = stripes.instanceMatrix.needsUpdate = true;
    const a = -travel / AX.coilR; if (mounted != null) { mandrel.rotation.x = a; coils[mounted].o.rotation.x = a; }
  }

  // ---- штаба від рулону до різального стола ----
  const LOOP = loopOf(ALL), SP = new Float32Array(NZ * LOOP * 3), UV = new Float32Array(NZ * LOOP * 2), sg = keep(new THREE.BufferGeometry()); sg.setAttribute('position', new THREE.BufferAttribute(SP, 3)); sg.setAttribute('uv', new THREE.BufferAttribute(UV, 2)); sg.setIndex(loftIndex(NZ, ALL));
  const grain = keep(canvasTexture(256, 256, (x, w, h) => { x.fillStyle = '#d3d9db'; x.fillRect(0, 0, w, h); for (let i = 0; i < 150; i++) { x.fillStyle = `rgba(${i % 2 ? '255,255,255' : '90,100,106'},${0.05 + 0.1 * Math.abs(Math.sin(i * 7.7))})`; x.fillRect(Math.abs(Math.sin(i * 12.9)) * w, 0, 1 + i % 2, h); } for (let i = 0; i < 9; i++) { x.fillStyle = 'rgba(70,82,90,.13)'; x.beginPath(); x.ellipse(Math.abs(Math.sin(i * 3.7)) * w, Math.abs(Math.sin(i * 8.1)) * h, 26 + 20 * Math.abs(Math.sin(i)), 5, 0.1, 0, 7); x.fill(); } })); grain.wrapS = grain.wrapT = THREE.RepeatWrapping;
  const metal = keep(new THREE.MeshStandardMaterial({ map: grain, metalness: 0.7, roughness: 0.32, side: THREE.DoubleSide })), strip = new THREE.Mesh(sg, metal); strip.frustumCulled = false; strip.castShadow = strip.receiveShadow = true; strip.visible = false; g.add(strip);
  const yAt = z => { if (z <= 6.45) return Y; const u = Math.min(1, (z - 6.45) / (AX.coil - 6.45)), top = AX.coilY + AX.coilR; return Y + (top - Y) * (u * u * (1.65 - 0.65 * u)); };
  /** head – де кінець штаби (z), sp – профіль, buckle – висота зминання, м, wave – розмах хвилі, мм */
  function setStrip({ head, sp, amp = 0, buckle = 0 }) {
    strip.visible = true; const n = set?.n ?? 1, zf = set ? zOf(0) : ZL, zA = Math.max(head, zf + 0.35), nf = head >= zf + 0.35 ? NZ : 44; let k = 0, q = 0; const flat = half(sp, 0);
    for (let j = 0; j < NZ; j++) {
      const z = j < nf ? AX.coil + (zA - AX.coil) * j / (nf - 1) : zA + (head - zA) * (j - nf + 1) / (NZ - nf), pos = (zf - z) / ST, h = !set || pos < -1 ? flat : half(sp, angleAt(pos, set.angles, set.final)); let y = yAt(z), w = 0;
      if (amp && pos > 0) { const near = pos > n - 1 ? pos - n + 1 : Math.abs(pos - Math.round(pos)); w = amp * Math.min(1, pos / (n - 1)) * (1 - Math.exp(-((near * ST / 0.05) ** 2))) * Math.sin((z - head) * PI2 / WAVE_L); }
      if (buckle && z < 5.55) { const u = Math.min(1, Math.max(0, (5.55 - z) / (5.55 - head))); y += buckle * Math.sin(Math.PI * u) ** 2 + buckle * 0.16 * Math.sin(u * 34) * u * u; }
      for (let i = 0; i < LOOP; i++) { UV[q++] = i / 31; UV[q++] = (z - head) / 0.7; } k = writeSection(SP, k, h, ALL, y, z, w);
    }
    sg.attributes.position.needsUpdate = sg.attributes.uv.needsUpdate = true; sg.computeVertexNormals();
  }

  // ---- відрізаний профіль, пакет, шаблон ----
  const piece = new THREE.Mesh(new THREE.BufferGeometry(), metal); piece.castShadow = piece.receiveShadow = true; piece.visible = false; g.add(piece); let stack = null; const COLS = Math.min(7, Math.floor(0.49 / ((spec.web + 8) * mm))), ROWS = 7, CAP = COLS * ROWS;   // скільки профілів стає між стояками касети
  const gaugeS = new THREE.Shape(), wi = spec.web / 2 - spec.s, rr = spec.r; gaugeS.moveTo(-wi + rr, 0); gaugeS.lineTo(wi - rr, 0); gaugeS.absarc(wi - rr, rr, rr, -Math.PI / 2, 0); gaugeS.lineTo(wi, 46); gaugeS.lineTo(12, 62); gaugeS.lineTo(-12, 62); gaugeS.lineTo(-wi, 46); gaugeS.lineTo(-wi, rr); gaugeS.absarc(-wi + rr, rr, rr, Math.PI, Math.PI * 1.5); const hole = new THREE.Path(); hole.absarc(0, 44, 7, 0, PI2); gaugeS.holes.push(hole);
  const gauge = new THREE.Group(), gg = keep(new THREE.ExtrudeGeometry(gaugeS, { depth: 5, bevelEnabled: true, bevelSize: 0.4, bevelThickness: 0.4, bevelSegments: 1, curveSegments: 10 })); gg.scale(mm, mm, mm); gauge.rotation.y = Math.PI; const gm = new THREE.Mesh(gg, keep(new THREE.MeshStandardMaterial({ color: 0xe3a51f, metalness: 0.35, roughness: 0.42 }))); gm.castShadow = true; const tick = new THREE.Mesh(keep(new THREE.BoxGeometry(spec.web * mm - 0.006, 0.0008, 0.0004)), keep(new THREE.MeshBasicMaterial({ color: 0x1c1600 }))); tick.position.set(0, (spec.flange - spec.s) * mm, 0.0056); gauge.add(gm, tick); gauge.visible = false; g.add(gauge);
  const setStack = (sp, final, amp, L) => { if (stack) { g.remove(stack); stack.geometry.dispose(); stack.dispose(); } stack = new THREE.InstancedMesh(pieceGeometry(sp, final, L, amp, LITE), metal, CAP); stack.count = 0; stack.castShadow = stack.receiveShadow = true; stack.frustumCulled = false; for (let i = 0; i < CAP; i++) { const c = i % COLS, r = i / COLS | 0; stack.setMatrixAt(i, m4.makeTranslation(xs + (c - (COLS - 1) / 2) * (sp.web + 8) * mm, 0.4 + r * (sp.flange + 2.5) * mm, -1.55 - 0.012 * Math.sin(i * 5.3))); } g.add(stack); };

  // ---- екран пульта ----
  const scr = document.createElement('canvas'); scr.width = 512; scr.height = 384; const st = keep(new THREE.CanvasTexture(scr)); st.colorSpace = THREE.SRGBColorSpace; const sm = new THREE.Mesh(keep(new THREE.PlaneGeometry(0.54, 0.4)), keep(new THREE.MeshBasicMaterial({ map: st, color: 0xd8dcda }))); sm.position.set(xd - 0.166, 1.245, zd); sm.rotation.set(0, Math.PI / 2, 0); sm.rotateX(-0.12); g.add(sm);
  const screen = (big, small) => { const x = scr.getContext('2d'); x.fillStyle = '#0e2a33'; x.fillRect(0, 0, 512, 384); if (set) { const k = 210 / spec.web, cx = 256, cy = 200; [0, ...set.angles].forEach((a, i, all) => { x.beginPath(); outline(set.spec, a).forEach(([p, q], j) => (j ? x.lineTo(cx + p * k, cy - q * k) : x.moveTo(cx + p * k, cy - q * k))); x.closePath(); x.fillStyle = i === all.length - 1 ? '#ffb43a' : 'rgba(110,200,220,.16)'; x.fill(); x.strokeStyle = 'rgba(140,220,235,.6)'; x.lineWidth = 1.5; x.stroke(); }); } x.fillStyle = '#eaf6f5'; x.textAlign = 'center'; x.font = '700 58px "Helvetica Neue",Arial'; x.fillText(big ?? '', 256, 290); x.font = '500 34px "Helvetica Neue",Arial'; x.fillStyle = '#9fd0d4'; x.fillText(small ?? '', 256, 344); st.needsUpdate = true; }; screen('', '');

  return {
    /** Для warm.js: гайки й мітки клітей та стос партії складають уже під час роботи */
    later: [[nutG, nutM], [strG, strM], [piece.geometry, metal, true]].map(([q, m, cast]) => { const o = new THREE.InstancedMesh(q, m, 1); o.castShadow = !!cast; return o; }),
    group: g, coils, halo, setHook, parkHook, configure, turn, setStrip, setBlade, piece, gauge, setStack, screen, CAP, zOf: i => zOf(i),
    get mounted() { return mounted; }, set mounted(v) { mounted = v; parkCoils(); }, get set() { return set; }, get stack() { return stack; },
    hideStrip() { strip.visible = false; }, get rolls() { return row; },
    setPiece(sp, final, amp, L) { piece.geometry.dispose(); piece.geometry = pieceGeometry(sp, final, L, amp); }, guard(on) { guardT = on ? 1 : 0; }, railIn, alarm(v) { beaconM.emissiveIntensity = v; },
    update(dt) { if (Math.abs(guardT - guardK) > 1e-4) { guardK += Math.max(-dt * 1.4, Math.min(dt * 1.4, guardT - guardK)); setGuard(guardK * guardK * (3 - 2 * guardK)); } },
    dispose() { clearRow(); stack?.geometry.dispose(); stack?.dispose(); lamps.dispose(); piece.geometry.dispose(); own.forEach(o => o.dispose()); g.traverse(o => { if (o.isMesh) { o.geometry.dispose(); if (o.material.map && !own.includes(o.material) && !Object.values(kit.m).includes(o.material)) { o.material.map.dispose(); o.material.dispose(); } } }); scene.remove(g); }
  };
}
