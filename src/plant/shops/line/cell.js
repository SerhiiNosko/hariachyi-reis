// Роботизована комірка: бункер → прохідний індуктор → робот → сервопрес → конвеєр; огорожа зі світловою завісою, пульт. Рух задають кроки в index.js. Моделі власні, крім преса кузні (та сама станина, замість маховика – сервопривод).
import * as THREE from 'three';
import { Batch, box, cyl, cylC, tube, flatLathe, glowRGB, label, canvasTexture } from '../../build.js';
import { createDieWork, shadeInside } from '../../diework.js';
import DIEPRESS from '../../models/diepress.js';
import { loadSet } from '../../models/load.js';
import { cavity } from '../../diefill.js';
import { createRobot } from './robot.js';

/** Осі комірки: лінія йде зліва направо, гравець стоїть із боку +Z. Y – рівень заготовки в котушці */
export const AT = { press: [0.35, -4.7], die: [0.35, 0.99, -4.15], robot: [-0.6, -1.75], home: 4.05, coil: { x0: -6.0, x1: -2.95, y: 1.05, z: -1.75 }, pocket: [-2.62, 0.98, -1.75], belt: { x0: 0.95, x1: 6.3, y: 0.74, z: -1.9 }, fence: 0.1, gate: [1.75, 2.95], desk: [3.6, 0.62], panel: [-4.3, 0.62] };
export const STEP = 0.62;                      // м, крок поковок на стрічці
export const OPEN = 0.3;                        // м, просвіт штампа, коли повзун угорі
const BLUE = 0x34507a, GREY = 0xc9cecd, DARK = 0x272d2f, YEL = 0xe0a800, STEEL = 0xb4bcc0, COPPER = 0xc9774a, X = [0, 0, Math.PI / 2], Z = [Math.PI / 2, 0, 0];

export function createCell(scene, kit, quality, part) {
  const g = new THREE.Group(); scene.add(g); const own = [], keep = o => { own.push(o); return o; }, b = new Batch(kit), d = new Batch(kit), low = quality.id === 'low';

  // ---- індуктор: шафа живлення, дві секції мідної котушки, напрямна ----
  const C = AT.coil, len = C.x1 - C.x0, xc = (C.x0 + C.x1) / 2;
  b.add(box(len + 0.2, 0.72, 0.62, 0.02), 'enamel', BLUE, [xc, 0.42, C.z]); b.add(box(len + 0.26, 0.08, 0.68, 0.01), 'enamel', DARK, [xc, 0.04, C.z]); b.add(box(len + 0.24, 0.05, 0.66, 0.01), 'enamel', GREY, [xc, 0.805, C.z]);
  for (let i = 0; i < 4; i++) { const x = C.x0 + 0.38 + i * 0.77; d.add(box(0.72, 0.6, 0.012, 0.004), 'enamel', 0x3d5c8a, [x, 0.42, C.z + 0.314]); d.add(box(0.02, 0.1, 0.02, 0.003), 'steel', STEEL, [x + 0.3, 0.44, C.z + 0.328]); if (i < 2) for (let k = 0; k < 6; k++) d.add(box(0.36, 0.012, 0.008, 0), 'enamel', DARK, [x, 0.58 - k * 0.03, C.z + 0.322]); }
  d.add(box(0.16, 0.14, 0.004, 0), 'glossy', 0xf0b90b, [C.x0 + 0.38 + 2 * 0.77, 0.52, C.z + 0.322]);
  class Helix extends THREE.Curve { constructor(x0, n, p, r) { super(); Object.assign(this, { x0, n, p, r }); } getPoint(t, o = new THREE.Vector3()) { const a = t * this.n * 6.2832; return o.set(this.x0 + t * this.n * this.p, C.y + this.r * Math.cos(a), C.z + this.r * Math.sin(a)); } }
  const turns = 18, pitch = 0.066, plate = () => { const q = new THREE.Shape([[-0.17, -0.17], [0.17, -0.17], [0.17, 0.17], [-0.17, 0.17]].map(v => new THREE.Vector2(...v))), h = new THREE.Path(); h.absarc(0, 0.02, 0.066, 0, 6.2832); q.holes.push(h); return new THREE.ExtrudeGeometry(q, { depth: 0.035, bevelEnabled: false, curveSegments: 18 }).rotateY(Math.PI / 2).translate(-0.0175, 0, 0); }; for (const x0 of [C.x0 + 0.28, C.x0 + 1.72]) {
    d.add(new THREE.TubeGeometry(new Helix(x0, turns, pitch, 0.105), turns * (low ? 12 : 20), 0.0135, low ? 5 : 8), 'steel', COPPER); const L = turns * pitch;
    for (const x of [x0 - 0.05, x0 + L + 0.05]) b.add(plate(), 'matte', 0xcdbfa6, [x, C.y - 0.02, C.z]); for (const s of [-1, 1]) for (const y of [-0.13, 0.13]) b.add(box(L + 0.1, 0.022, 0.022, 0.003), 'matte', 0xcdbfa6, [x0 + L / 2, C.y + y, C.z + s * 0.13]);
    for (const x of [x0 + 0.02, x0 + L - 0.02]) { d.add(cylC(0.019, 0.2, 10, 0.003), 'steel', COPPER, [x, C.y - 0.17, C.z + 0.09]); }
  }
  for (const s of [-1, 1]) d.add(cylC(0.009, len + 0.1, 8, 0.002), 'steel', 0x8a9195, [xc, C.y - 0.046, C.z + s * 0.024], X);
  // бункер і лоток подачі
  b.add(box(0.75, 0.75, 0.9, 0.015), 'enamel', BLUE, [C.x0 - 0.62, 0.4, C.z]); for (const s of [-1, 1]) b.add(box(0.75, 0.5, 0.03, 0.006), 'enamel', GREY, [C.x0 - 0.62, 1.0, C.z + s * 0.43]); b.add(box(0.03, 0.5, 0.88, 0.006), 'enamel', GREY, [C.x0 - 0.98, 1.0, C.z]); d.add(cylC(0.045, 0.4, 20, 0.006), 'steel', STEEL, [C.x0 - 0.1, C.y, C.z], X);
  // кишеня: заготовка сходить з напрямної і стає на торець
  const P = AT.pocket; b.add(box(0.26, 0.05, 0.26, 0.006), 'steel', 0x7a8286, [P[0], P[1] - 0.03, P[2]]); b.add(box(0.12, P[1] - 0.06, 0.12, 0.006), 'enamel', DARK, [P[0], (P[1] - 0.06) / 2, P[2]]); d.add(box(0.02, 0.07, 0.2, 0.003), 'steel', 0x7a8286, [P[0] - 0.12, P[1] + 0.03, P[2]]);

  // ---- конвеєр ----
  const K = AT.belt, bl = K.x1 - K.x0, bx = (K.x0 + K.x1) / 2; for (const s of [-1, 1]) { b.add(box(bl, 0.13, 0.04, 0.006), 'enamel', BLUE, [bx, K.y - 0.03, K.z + s * 0.27]); for (let i = 0; i < 4; i++) { const x = K.x0 + 0.35 + i * (bl - 0.7) / 3; b.add(box(0.07, K.y - 0.1, 0.07, 0.004), 'enamel', DARK, [x, (K.y - 0.1) / 2, K.z + s * 0.25]); b.add(box(0.15, 0.015, 0.13, 0), 'enamel', DARK, [x, 0.008, K.z + s * 0.25]); } }
  const beltT = keep(canvasTexture(128, 32, (x, w, h) => { x.fillStyle = '#6a7276'; x.fillRect(0, 0, w, h); x.fillStyle = '#2b3032'; for (let i = 0; i < 4; i++) x.fillRect(i * 32 + 26, 0, 6, h); x.fillStyle = '#8b9498'; for (let i = 0; i < 4; i++) x.fillRect(i * 32, 0, 3, h); })); beltT.wrapS = beltT.wrapT = THREE.RepeatWrapping; beltT.repeat.set(bl / 0.24, 1);
  const belt = new THREE.Mesh(keep(new THREE.PlaneGeometry(bl, 0.5).rotateX(-Math.PI / 2)), keep(new THREE.MeshStandardMaterial({ map: beltT, metalness: 0.7, roughness: 0.5 }))); belt.position.set(bx, K.y, K.z); belt.receiveShadow = true; g.add(belt); for (const x of [K.x0, K.x1]) b.add(cylC(0.055, 0.5, 20, 0.004), 'steel', 0x8a9195, [x, K.y - 0.056, K.z], Z); b.add(cylC(0.09, 0.26, 24, 0.01), 'enamel', DARK, [K.x1 - 0.2, K.y - 0.2, K.z + 0.42], Z);
  b.add(box(0.9, 0.06, 0.9, 0), 'enamel', YEL, [K.x1 + 0.5, 0.1, K.z]); for (const [w, l, x, z] of [[0.9, 0.03, 0, -0.44], [0.9, 0.03, 0, 0.44], [0.03, 0.9, -0.44, 0], [0.03, 0.9, 0.44, 0]]) b.add(box(w, 0.4, l, 0), 'enamel', YEL, [K.x1 + 0.5 + x, 0.32, K.z + z]);

  // ---- огорожа: стійки, рейки, прозорі щити; прохід закриває світлова завіса ----
  const F = AT.fence, H = 1.45, runs = [[-7.3, AT.gate[0] - 0.1], [AT.gate[1] + 0.1, 7.3]], panes = [];
  for (const [x0, x1] of runs) { const n = Math.round((x1 - x0) / 1.8), w = (x1 - x0) / n; for (let i = 0; i <= n; i++) b.add(box(0.05, H + 0.06, 0.05, 0.004), 'enamel', YEL, [x0 + i * w, (H + 0.06) / 2, F]); for (const y of [0.14, H]) b.add(box(x1 - x0, 0.03, 0.03, 0), 'enamel', DARK, [(x0 + x1) / 2, y, F]); panes.push([x0, x1]); }
  const glass = keep(new THREE.MeshStandardMaterial({ color: 0xbfd6d8, transparent: true, opacity: 0.1, roughness: 0.12, metalness: 0, depthWrite: false })), pane = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(1, H - 0.18)), glass, panes.length); panes.forEach(([x0, x1], i) => pane.setMatrixAt(i, new THREE.Matrix4().makeScale(x1 - x0, 1, 1).setPosition((x0 + x1) / 2, 0.8, F))); pane.frustumCulled = false; g.add(pane);
  for (const x of AT.gate) { b.add(box(0.09, 1.7, 0.11, 0.01), 'enamel', YEL, [x, 0.87, F]); const s = x === AT.gate[0] ? 1 : -1; b.add(box(0.008, 1.5, 0.05, 0), 'glossy', 0x14181a, [x + s * 0.047, 0.9, F]); b.add(box(0.2, 0.02, 0.2, 0), 'enamel', DARK, [x, 0.01, F]); }
  const beamM = keep(new THREE.MeshBasicMaterial({ color: 0xff5a48, transparent: true, opacity: 0.55, depthWrite: false })), beams = new THREE.InstancedMesh(keep(new THREE.BoxGeometry(1, 0.004, 0.004)), beamM, 14), M4 = new THREE.Matrix4(); for (let i = 0; i < 14; i++) beams.setMatrixAt(i, M4.makeScale(AT.gate[1] - AT.gate[0] - 0.1, 1, 1).setPosition((AT.gate[0] + AT.gate[1]) / 2, 0.22 + i * 0.105, F)); beams.frustumCulled = false; g.add(beams);
  // візок: стоїть у проході, коли завісу перекрито
  const cart = new THREE.Group(); { const c = new Batch(kit); c.add(box(0.62, 0.05, 0.95, 0.01), 'enamel', 0x3d7a5a, [0, 0.24, 0]); c.add(box(0.62, 0.04, 0.95, 0.01), 'enamel', 0x3d7a5a, [0, 0.78, 0]); for (const s of [-1, 1]) for (const q of [-1, 1]) { c.add(box(0.035, 0.72, 0.035, 0), 'enamel', DARK, [s * 0.28, 0.52, q * 0.44]); c.add(cylC(0.07, 0.03, 18, 0.004), 'matte', 0x1b1f20, [s * 0.26, 0.075, q * 0.36], X); c.add(box(0.03, 0.12, 0.03, 0), 'steel', 0x8a9195, [s * 0.26, 0.16, q * 0.36]); } c.add(tube([[-0.28, 0.8, 0.46], [-0.28, 1.0, 0.56], [0.28, 1.0, 0.56], [0.28, 0.8, 0.46]], 0.014, 20, 8), 'steel', STEEL); c.add(box(0.4, 0.2, 0.3, 0.02), 'enamel', 0x9a3b22, [0, 0.9, -0.12]); c.add(box(0.12, 0.03, 0.03, 0.005), 'steel', STEEL, [0, 1.02, -0.12]); c.build(cart); } cart.position.set(2.35, 0, F + 0.1); cart.visible = false; g.add(cart);

  // ---- пульти: головний і біля індуктора ----
  for (const [x, z] of [AT.desk, AT.panel]) { b.add(box(0.5, 0.86, 0.3, 0.02), 'enamel', GREY, [x, 0.45, z]); b.add(box(0.54, 0.05, 0.34, 0.006), 'enamel', DARK, [x, 0.03, z]); b.add(box(0.66, 0.42, 0.05, 0.012), 'enamel', DARK, [x, 1.13, z - 0.02], [-0.42, 0, 0]); d.add(cylC(0.028, 0.03, 20, 0.004), 'glossy', 0xc0231a, [x + 0.19, 0.9, z + 0.07]); d.add(cylC(0.017, 0.02, 16, 0.003), 'glossy', 0x2f8a56, [x - 0.17, 0.895, z + 0.07]); d.add(cylC(0.017, 0.02, 16, 0.003), 'glossy', 0xe8ece6, [x - 0.1, 0.895, z + 0.07]); }
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 320; const c2 = cv.getContext('2d'), scrT = keep(new THREE.CanvasTexture(cv)); scrT.colorSpace = THREE.SRGBColorSpace;
  const scrM = keep(new THREE.MeshBasicMaterial({ map: scrT })); const scr = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(0.58, 0.36).rotateX(-0.42)), scrM, 2); [AT.desk, AT.panel].forEach(([x, z], i) => scr.setMatrixAt(i, new THREE.Matrix4().makeTranslation(x, 1.141, z + 0.0065))); scr.frustumCulled = false; g.add(scr);
  // шафи керування біля правої стіни комірки
  for (let i = 0; i < 3; i++) { const x = 4.1 + i * 0.82; b.add(box(0.8, 2.0, 0.5, 0.012), 'enamel', GREY, [x, 1.05, -7.9]); b.add(box(0.82, 0.1, 0.52, 0), 'enamel', DARK, [x, 0.05, -7.9]); d.add(box(0.02, 0.16, 0.03, 0.003), 'steel', 0x5b6266, [x + 0.32, 1.1, -7.64]); d.add(cylC(0.016, 0.012, 14, 0.002), 'glossy', i ? 0x2f8a56 : 0xe0a800, [x - 0.2, 1.75, -7.645], Z); }

  const part0 = part.D * 0.62 / 2000;
  // ---- прес: станина кузні, замість маховика – сервопривід ----
  const pr = new THREE.Group(); pr.position.set(AT.press[0], 0, AT.press[1]); g.add(pr); pr.updateMatrixWorld(true); const slide = new THREE.Group(); slide.position.set(0, 0.99, 0.35); pr.add(slide); let dead = false, set = null;
  loadSet(DIEPRESS, kit, quality, { scale: 4, bump: 0.00008, rough: 0.12 }).then(M => { if (dead) return M.dispose(); set = M; M.mat.roughness = 1.1; shadeInside(M.mat, pr); for (const [o, k] of [[pr, 'base'], [slide, 'slide']]) { const q = new THREE.Mesh(M.geo[k], M.mat); q.castShadow = q.receiveShadow = true; o.add(q); } });
  const sv = new Batch(kit); sv.add(cylC(0.44, 0.1, 44, 0.012), 'enamel', DARK, [1.72, 5.05, -0.2], X); sv.add(cylC(0.38, 0.62, 44, 0.02), 'enamel', BLUE, [2.06, 5.05, -0.2], X); for (let i = 0; i < 9; i++) sv.add(cylC(0.405, 0.018, 44, 0.003), 'enamel', 0x3d5c8a, [1.82 + i * 0.058, 5.05, -0.2], X); sv.add(cylC(0.3, 0.07, 40, 0.012), 'enamel', DARK, [2.4, 5.05, -0.2], X); sv.add(box(0.3, 0.2, 0.26, 0.015), 'enamel', GREY, [2.05, 5.5, -0.2]); sv.add(box(0.5, 0.1, 0.5, 0.01), 'enamel', DARK, [2.0, 4.62, -0.2]); sv.add(tube([[2.0, 5.6, -0.2], [1.7, 5.95, -0.3], [1.2, 6.1, -0.5], [0.8, 6.2, -0.9]], 0.03, 18, 8), 'matte', 0x1b1f20); sv.build(pr);
  const name = label(0.82, 0.2, (x, w, h) => { x.fillStyle = '#e8ece6'; x.fillRect(0, 0, w, h); x.fillStyle = '#20323c'; x.textAlign = 'center'; x.font = `700 ${h * 0.52}px "Helvetica Neue",Arial`; x.fillText('40 МН', w / 2, h * 0.68); }); name.position.set(0, 5.0, 1.104); keep(name.material.map); keep(name.material); pr.add(name);
  const W = createDieWork({ kit, quality, g: pr, slide, y: 0.99, z: 0.55 }), flash = Math.round(part.hRec * 10) / 10; W.dies(part, flash); for (const h of [W.lower, W.upper]) h.children.forEach((m, i) => { if (i) m.castShadow = false; }); W.billet.shape(part.D * 0.62, part0 * 1994); W.billet.setScale(0.05); W.whole.position.set(0, 0.99 + cavity(part, 0, flash)[1] / 1000 + 0.002, 0.55); W.whole.visible = false; const setGap = v => { slide.position.y = 0.99 + v; }; setGap(OPEN);
  // світлофор на пресі: зелений – хід дозволено
  const LC = [0xff3a26, 0x35d07a].map(c => new THREE.Color(c)), lamp = new THREE.InstancedMesh(keep(new THREE.CylinderGeometry(0.085, 0.085, 0.16, 24)), keep(new THREE.MeshBasicMaterial()), 2), lampC = new THREE.Color(); b.add(cylC(0.022, 0.5, 12, 0.003), 'enamel', DARK, [AT.press[0] + 1.42, 1.95, AT.press[1] + 1.62]); LC.forEach((c, i) => { lamp.setMatrixAt(i, new THREE.Matrix4().makeTranslation(AT.press[0] + 1.42, 2.44 - i * 0.18, AT.press[1] + 1.62)); lamp.setColorAt(i, c); }); lamp.frustumCulled = false; g.add(lamp);

  // ---- робот ----
  const R = createRobot(g, kit, { x: AT.robot[0], z: AT.robot[1] });

  // ---- датчики: кожен з'являється, коли його поставили ----
  const S = {}, mk = (id, f) => { const o = new THREE.Group(), q = new Batch(kit); f(q, o); q.build(o); o.traverse(m => { m.castShadow = false; }); o.visible = false; g.add(o); S[id] = o; return o; }, eye = (q, x, y, z, c, r = 0.013) => q.add(new THREE.SphereGeometry(r, 14, 10), 'enamel', c, [x, y, z]);
  const DX = AT.press[0], DZ = AT.press[1];
  mk('die', (q, o) => { q.add(cylC(0.032, 0.17, 24, 0.005), 'enamel', 0xd9dedd, [0, 0, 0], Z); q.add(cylC(0.036, 0.03, 24, 0.003), 'enamel', STEEL, [0, 0, -0.09], Z); q.add(box(0.05, 0.16, 0.05, 0.005), 'enamel', DARK, [0, -0.1, 0.02]); q.add(tube([[0, 0, 0.08], [-0.02, -0.03, 0.18], [-0.1, -0.2, 0.2], [-0.24, -0.26, 0.12]], 0.007, 14, 6), 'enamel', 0x1b1f20); eye(q, 0, 0.036, 0.03, 0xffc23a); o.position.set(DX - 0.56, 1.22, DZ + 1.13); o.lookAt(DX, 1.06, DZ + 0.55); o.rotateY(Math.PI); });
  mk('robot', (q, o) => { q.add(box(0.06, 0.34, 0.06, 0.005), 'enamel', DARK, [0, -0.2, 0]); q.add(cylC(0.02, 0.12, 20, 0.003), 'enamel', STEEL, [0, 0, 0], Z); q.add(cylC(0.021, 0.02, 20, 0.003), 'enamel', 0x2f6fd0, [0, 0, -0.065], Z); q.add(cylC(0.03, 0.012, 6, 0.002), 'enamel', 0x8a9195, [0, 0, 0.0], Z); eye(q, 0, 0.022, 0.045, 0xffc23a, 0.009); o.position.set(AT.robot[0], 0.53, AT.robot[1] + 0.44); });
  { const f = new Batch(kit); f.add(box(0.012, 0.09, 0.13, 0.002), 'enamel', 0xe0b040, [0.36 * Math.sin(-AT.home), 0.53, 0.36 * Math.cos(-AT.home)], [0, -AT.home + Math.PI / 2, 0]); f.add(box(0.05, 0.03, 0.05, 0.003), 'enamel', DARK, [0.325 * Math.sin(-AT.home), 0.555, 0.325 * Math.cos(-AT.home)], [0, -AT.home, 0]); f.build(R.turret); R.turret.children.at(-1).castShadow = false; }
  mk('temp', (q, o) => { q.add(cylC(0.04, 0.24, 26, 0.006), 'enamel', 0x2f6fd0, [0, 0, 0], Z); q.add(cylC(0.046, 0.04, 26, 0.004), 'enamel', STEEL, [0, 0, -0.13], Z); q.add(box(0.05, 0.02, 0.1, 0.003), 'enamel', DARK, [0, -0.05, 0]); q.add(tube([[0, 0, 0.12], [0, -0.04, 0.22], [0, -0.4, 0.28], [0, -0.9, 0.24]], 0.008, 16, 6), 'enamel', 0x1b1f20); eye(q, 0, 0.046, 0.05, 0x5fd08a); o.position.set(C.x1 + 0.08, C.y + 0.24, C.z + 0.5); o.lookAt(C.x1 + 0.06, C.y, C.z); o.rotateY(Math.PI); });
  b.add(box(0.04, 1.2, 0.04, 0.003), 'enamel', DARK, [C.x1 + 0.08, 0.62, C.z + 0.52]); b.add(box(0.05, 0.12, 0.05, 0.004), 'enamel', DARK, [DX - 0.61, 1.03, DZ + 1.18]);
  mk('slide', (q, o) => { q.add(cylC(0.09, 0.09, 32, 0.008), 'enamel', 0xd9dedd, [0, 0, 0], X); q.add(cylC(0.05, 0.03, 26, 0.004), 'enamel', STEEL, [0.06, 0, 0], X); q.add(box(0.05, 0.05, 0.05, 0.005), 'enamel', DARK, [0, -0.1, 0]); q.add(tube([[0, -0.12, 0], [0, -0.3, 0.04], [-0.12, -0.42, 0.06], [-0.4, -0.45, 0.05]], 0.009, 14, 6), 'enamel', 0x1b1f20); eye(q, 0.02, 0.092, 0, 0x5fd08a); o.position.set(DX + 2.48, 5.05, DZ - 0.2); });

  // ---- заготовки: у котушці, у кишені або в губках, у штампі, на конвеєрі ----
  const NB = 14, hot = keep(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.7, metalness: 0.4 })); hot.onBeforeCompile = s => { s.fragmentShader = s.fragmentShader.replace('#include <color_fragment>', 'diffuseColor.rgb = vec3(.2, .185, .175);').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vColor * 1.15;'); };
  const bh = part0 * 1.994, row = new THREE.InstancedMesh(keep(cylC(part0, bh, 28, 0.003).rotateZ(Math.PI / 2)), hot, NB), col = new THREE.Color(), rgb = [0, 0, 0], tint = (I, i, T) => { glowRGB(T, rgb); I.setColorAt(i, col.setRGB(...rgb)); };
  row.frustumCulled = false; g.add(row); const gap = len / (NB - 2), prof = keep(gearBlank(part)), done = new THREE.InstancedMesh(prof, hot, 9); done.frustumCulled = false; done.castShadow = true; g.add(done); for (let i = 0; i < 9; i++) tint(done, i, 20); done.count = 0;
  const free = new THREE.Mesh(keep(cylC(part0, bh, 32, 0.003)), keep(hot.clone())); free.material.onBeforeCompile = s => { s.uniforms.glow = free.userData.glow; s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n uniform vec3 glow;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = glow * 1.15;').replace('#include <color_fragment>', 'diffuseColor.rgb = vec3(.2, .185, .175);'); }; free.userData.glow = { value: new THREE.Color(0, 0, 0) }; free.castShadow = true; free.visible = false; g.add(free); const forged = new THREE.Mesh(prof, free.material); forged.castShadow = true; forged.visible = false; g.add(forged);
  const dirt = new THREE.Mesh(keep(new THREE.CircleGeometry(0.037, 24)), keep(new THREE.MeshStandardMaterial({ color: 0x4a3c2c, roughness: 1 }))); dirt.position.z = -0.1515; dirt.rotation.y = Math.PI; dirt.visible = false; S.temp.add(dirt); const flag0 = S.robot.position.clone();
  // купа холодних заготовок у бункері
  const cold = new THREE.InstancedMesh(keep(cylC(part0, bh, 18, 0.003)), keep(new THREE.MeshStandardMaterial({ color: 0x7d8488, metalness: 0.75, roughness: 0.5 })), 34), E = new THREE.Euler(), Q = new THREE.Quaternion(), V1 = new THREE.Vector3(1, 1, 1), V0 = new THREE.Vector3(); for (let i = 0; i < 34; i++) { const s = Math.sin(i * 12.9) * 0.5, c = Math.cos(i * 7.3) * 0.5; cold.setMatrixAt(i, M4.compose(V0.set(C.x0 - 0.62 + s * 0.5, 0.86 + 0.075 * Math.floor(i / 12) + 0.02 * s, C.z + c * 0.62), Q.setFromEuler(E.set(1.3 + s, i, 0.4 * c)), V1)); } cold.receiveShadow = true; cold.frustumCulled = false; g.add(cold);
  const light = new THREE.PointLight(0xff8a3c, 0, 3.2, 1.8); g.add(light);

  b.build(g); d.build(g, { cast: false }); for (const o of g.children) if (o.isMesh && !o.isInstancedMesh && o.geometry.index?.count < 1800) o.castShadow = false;

  // Розігрів: гарячий метал уперше видно аж посеред роботи (датчики, пробний хід), і збірка його шейдерів тоді тричі спиняла гру майже на 0,2 с.
  // Тож малюємо по піщинці з кожної такої сітки (менша за піксель) і прибираємо. Два кадри: у першому тіні ще не знають про світла й збираються інакше.
  // Повторювана сітка перед двобічним металом – навмисно: лише після неї three.js збирає двобічний шейдер тіні.
  const first = new THREE.InstancedMesh(prof, hot, 1); first.setMatrixAt(0, M4.identity()); first.setColorAt(0, col); first.castShadow = true;
  const warm = new THREE.Group(), sand = [first, ...[...W.work.children, free, W.whole].map(o => { const m = new THREE.Mesh(o.geometry, o.material); m.castShadow = o.castShadow; m.receiveShadow = o.receiveShadow; return m; })]; let left = 2 * sand.length;
  for (const m of sand) { m.frustumCulled = false; m.onAfterRender = () => { if (!--left) warm.visible = false; }; } warm.add(...sand); warm.scale.setScalar(1e-4); g.add(warm);
  let feed = 0, beltV = 0, Tset = 1150, blink = 0, state = 1; const tmp = new THREE.Vector3();
  /** Температура вздовж котушки: дві секції, на виході – задана */
  const along = x => { const u = Math.min(1, Math.max(0, (x - C.x0 - 0.28) / (len - 0.4))); return 20 + (Tset - 20) * Math.min(1, 1.25 * u - 0.25 * u ** 4); };
  function coilRow() { for (let i = 0; i < NB; i++) { const x = C.x0 - 0.2 + (i + feed) * gap; row.setMatrixAt(i, M4.makeTranslation(Math.min(x, C.x1 - 0.02), C.y, C.z)); tint(row, i, along(x)); } row.instanceMatrix.needsUpdate = true; if (row.instanceColor) row.instanceColor.needsUpdate = true; row.count = NB - 2; }
  coilRow();
  const api = {
    g, robot: R, work: W, sensors: S, cart, slide, beams, free, bh, part, flash, setGap, name,
    /** Крок подачі 0…1 і температура на виході */
    coil(f, T = Tset) { feed = f; Tset = T; coilRow(); },
    /** Заготовка на нижньому штампі: зблизька її малює той самий шейдер, що й у кузні */
    inDie(T) { W.whole.visible = T != null; if (T == null) return; W.setT(T); light.position.set(AT.die[0], AT.die[1] + 0.2, AT.die[2]); light.intensity = T > 500 ? 2.2 * (T - 500) / 650 : 0; },
    /** Окрема заготовка: де вона, лежить чи стоїть (tilt 1 → 0), яка гаряча */
    billet(p, T = 1150, tilt = 0) { free.visible = !!p; if (!p) { light.intensity = 0; return; } free.position.set(p.x ?? p[0], p.y ?? p[1], p.z ?? p[2]); free.rotation.z = tilt * Math.PI / 2; glowRGB(T, rgb); free.userData.glow.value.setRGB(...rgb); light.position.copy(free.position).y += 0.15; light.intensity = T > 500 ? 2.2 * (T - 500) / 650 : 0; },
    /** Готова поковка в кліщах робота */
    forged(p, T = 1060) { forged.visible = !!p; if (!p) return; forged.position.set(p.x, p.y, p.z); glowRGB(T, rgb); free.userData.glow.value.setRGB(...rgb); light.position.copy(p).y += 0.15; light.intensity = 1.8; },
    glow(k) { light.intensity = k; },
    /** Несправність на вигляд: датчик відсунувся від прапорця, скло пірометра в бруді */
    fault(f) { S.robot.position.copy(flag0); if (f === 'flag') S.robot.position.add(new THREE.Vector3(-0.1, -0.05, 0.1)); dirt.visible = f === 'glass'; },
    /** Поковки на стрічці: k – скільки їх, s – зсув у метрах */
    parts(k, s = 0) { done.count = k; for (let i = 0; i < k; i++) { const x = K.x0 + 0.2 + s + i * STEP; done.setMatrixAt(i, M4.makeTranslation(Math.min(x, K.x1 + 0.4), K.y + (x > K.x1 ? -0.3 : 0.012), K.z)); tint(done, i, Math.max(200, 1060 - (x - K.x0) * 130)); } done.instanceMatrix.needsUpdate = true; if (done.instanceColor) done.instanceColor.needsUpdate = true; },
    belt(v) { beltV = v; },
    /** Світлофор: true – хід дозволено, false – заборонено, null – блимає жовто-червоним очікуванням */
    allow(v) { state = v ? 1 : 0; LC.forEach((c, i) => lamp.setColorAt(i, lampC.copy(c).multiplyScalar(i === state ? 1.5 : 0.12))); lamp.instanceColor.needsUpdate = true; },
    curtain(free, load = !free) { cart.visible = load; beamM.opacity = free ? 0.5 : 0.95; beamM.color.setHex(free ? 0x5fd08a : 0xff5a48); },
    /** Екран на пультах: draw(ctx, w, h) */
    screen(draw) { c2.fillStyle = '#10201f'; c2.fillRect(0, 0, 512, 320); draw(c2, 512, 320); scrT.needsUpdate = true; },
    update(dt) { if (beltV) { beltT.offset.x = (beltT.offset.x - beltV * dt / 0.24) % 1; } if (free.visible && light.intensity) { blink += dt; } },
    tip: () => R.tipAt(tmp),
    dispose() { dead = true; set?.dispose(); W.dispose(); own.forEach(o => o.dispose?.()); g.traverse(o => { if (o.isMesh && !own.includes(o.geometry)) o.geometry.dispose(); if (o.isInstancedMesh) o.dispose(); }); scene.remove(g); }
  };
  api.allow(false); api.curtain(true); return api;
}
/** Поковка шестерні тілом обертання: та сама порожнина, що в штампі, з облоєм */
function gearBlank(part) { const f = Math.round(part.hRec * 10) / 10, R = part.D / 2, up = [], lo = [], z0 = -cavity(part, 0, f)[1]; for (let i = 0; i <= 26; i++) { const r = R * i / 26, [u, l] = cavity(part, r, f); up.push([r, u]); lo.push([r, l]); } const pts = [...lo, [R + part.land.b + 9, -f / 2], [R + part.land.b + 9, f / 2], ...up.reverse()].map(([r, y]) => new THREE.Vector2(Math.max(r, 0.01) / 1000, (y + z0) / 1000)); return flatLathe(pts, 40); }
