// Дві кімнати старого корпусу: аудиторія (аркові вікна, дошка, екран, парти) і лабораторія. Статика зібрана в пакети за матеріалом.
import * as THREE from 'three';
import { Batch, box, cyl, cylC, tube, flatLathe, canvasTexture, bolts } from './kit.js';
import { partProfile } from '../plant/partmesh.js';

const WALL = 0xe9e4d6, DADO = 0x71867b, OAK = 0x9a6f43, OAKD = 0x6d4a2b, WHITE = 0xece9e0, IRON = 0x2f3537;
const flat = g => { const o = g.index ? g.toNonIndexed() : g; return o; };
/** Стіна вздовж осі Z (зовнішня, ліворуч): прорізи-арки з глибокими укосами. wins: [{ z, w, sill, spring }] */
function archWall(z0, z1, H, wins, depth) {
  const sh = new THREE.Shape([[z0, 0], [z1, 0], [z1, H], [z0, H]].map(p => new THREE.Vector2(...p)));
  for (const w of wins) { const p = new THREE.Path(); p.moveTo(w.z - w.w / 2, w.sill); p.lineTo(w.z + w.w / 2, w.sill); p.lineTo(w.z + w.w / 2, w.spring); p.absarc(w.z, w.spring, w.w / 2, 0, Math.PI, false); p.lineTo(w.z - w.w / 2, w.sill); sh.holes.push(p); }
  const g = new THREE.ExtrudeGeometry(sh, { depth, bevelEnabled: false, curveSegments: 20 }); g.rotateY(-Math.PI / 2); return flat(g);
}
/** Рама арки: коробка, стулки, поперечки й віяло над імпостом */
function frame(b, x, w) {
  const R = w.w / 2, c = WHITE, ring = (r, t) => { const s = new THREE.Shape(), q = new THREE.Path(); s.moveTo(-r, 0); s.lineTo(r, 0); s.absarc(0, 0, r, 0, Math.PI, false); q.moveTo(-r + t, t); q.lineTo(r - t, t); q.absarc(0, 0, r - t, 0.04, Math.PI - 0.04, false); s.holes.push(q); const g = new THREE.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: false, curveSegments: 20 }); g.rotateY(-Math.PI / 2); return g; };
  b.add(ring(R, 0.075), 'glossy', c, [x, w.spring, w.z]); const h = w.spring - w.sill, y = w.sill + h / 2, V = (dz, t) => b.add(box(0.07, h, t, 0.006), 'glossy', c, [x - 0.035, y, w.z + dz]);
  V(-R + 0.04, 0.08); V(R - 0.04, 0.08); V(0, 0.1); V(-R / 2, 0.032); V(R / 2, 0.032); b.add(box(0.09, 0.1, w.w, 0.006), 'glossy', c, [x - 0.04, w.spring, w.z]); b.add(box(0.07, 0.09, w.w, 0.006), 'glossy', c, [x - 0.035, w.sill + 0.045, w.z]);
  for (let k = 1; k < 4; k++) b.add(box(0.045, 0.032, w.w, 0), 'glossy', c, [x - 0.03, w.sill + h * k / 4, w.z]);
  for (const a of [0.25, 0.5, 0.75]) { const t = a * Math.PI, r0 = R * 0.38, r1 = R - 0.05, m = (r0 + r1) / 2; b.add(box(0.045, r1 - r0, 0.03, 0), 'glossy', c, [x - 0.03, w.spring + Math.sin(t) * m, w.z + Math.cos(t) * m], [Math.PI / 2 - t, 0, 0]); }
  const arc = new THREE.TorusGeometry(R * 0.38, 0.016, 6, 18, Math.PI); arc.rotateY(Math.PI / 2); b.add(arc, 'glossy', c, [x - 0.03, w.spring, w.z]);
  b.add(box(0.34, 0.05, w.w + 0.16, 0.012), 'glossy', WHITE, [x + 0.42, w.sill - 0.012, w.z]);                       // підвіконня
}
function radiator(b, x, z, n = 13) { for (let i = 0; i < n; i++) b.add(box(0.13, 0.6, 0.042, 0.018, 2), 'glossy', 0xd8d4c6, [x, 0.42, z + (i - (n - 1) / 2) * 0.056]); for (const y of [0.18, 0.66]) b.add(cyl(0.02, n * 0.056 + 0.24, 10), 'glossy', 0xd8d4c6, [x, y, z], [Math.PI / 2, 0, 0]); b.add(cyl(0.017, 5, 8), 'glossy', 0xd8d4c6, [x - 0.02, 2.6, z + n * 0.028 + 0.12]); }
function cornice(b, W, z0, z1, H) { const L = z1 - z0, zc = (z0 + z1) / 2; for (const [d, h, y] of [[0.34, 0.09, 0.045], [0.24, 0.11, 0.145], [0.12, 0.1, 0.25], [0.05, 0.05, 0.42]]) { for (const s of [-1, 1]) b.add(box(d, h, L, 0.012), 'plaster', WHITE, [s * (W / 2 - d / 2), H - y, zc]); b.add(box(W, h, d, 0.012), 'plaster', WHITE, [0, H - y, z0 + d / 2]); } }
/** Небо, дерева й цегляний корпус навпроти: видно крізь вікна */
const outside = () => canvasTexture(1024, 512, (x, w, h) => {
  const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8fbbe0'); g.addColorStop(0.7, '#dcebf2'); g.addColorStop(1, '#eef3ee'); x.fillStyle = g; x.fillRect(0, 0, w, h); const R = (a, b = 0) => { const n = Math.sin(a * 91.7 + b * 47.3) * 43758.5; return n - Math.floor(n); };
  x.filter = 'blur(9px)'; for (let i = 0; i < 26; i++) { x.fillStyle = `rgba(255,255,255,${0.25 + 0.3 * R(i, 9)})`; x.beginPath(); x.ellipse(R(i) * w, 40 + R(i, 1) * 170, 50 + R(i, 2) * 90, 14 + R(i, 3) * 20, 0, 0, 7); x.fill(); }
  x.filter = 'blur(2px)'; for (const [a, b, H, c] of [[60, 330, 215, '#a98270'], [430, 250, 170, '#bdb39f'], [740, 300, 240, '#a67f6e']]) { x.fillStyle = c; x.fillRect(a, h - H, b, H); x.fillStyle = '#80685e'; x.fillRect(a - 6, h - H - 10, b + 12, 14); for (let i = 0; i < b / 34 - 1; i++) for (let j = 0; j < 4; j++) { x.fillStyle = '#4d5b66'; x.fillRect(a + 16 + i * 34, h - H + 26 + j * 54, 15, 32); } }
  x.filter = 'blur(3px)'; for (let i = 0; i < 230; i++) { const k = R(i, 5), a = R(i) * w, y = h - 20 - R(i, 1) * 150 * (0.5 + 0.5 * Math.sin(a / 60)); x.fillStyle = `rgb(${98 + 60 * k | 0},${122 + 56 * k | 0},${80 + 40 * k | 0})`; x.beginPath(); x.ellipse(a, y, 16 + 20 * R(i, 2), 13 + 16 * R(i, 3), 0, 0, 7); x.fill(); } x.filter = 'none';
});
const chalk = (x, seed) => { let k = seed; const rnd = () => { k = (k * 16807) % 2147483647; return k / 2147483647; };
  const line = (pts, w = 3) => { for (let q = 0; q < 3; q++) { x.lineWidth = w * (0.5 + 0.4 * q); x.globalAlpha = 0.3; x.beginPath(); pts.forEach(([a, b], i) => { const p = [a + (rnd() - 0.5) * 1.6, b + (rnd() - 0.5) * 1.6]; i ? x.lineTo(...p) : x.moveTo(...p); }); x.stroke(); } x.globalAlpha = 1; };
  return { line, text: (s, a, b, z, al = 'left') => { x.font = `italic ${z}px "Segoe Print","Bradley Hand","Noteworthy",cursive`; x.textAlign = al; x.globalAlpha = 0.86; x.fillText(s, a, b); x.globalAlpha = 1; }, rnd }; };
/** Дошка: розріз штампа й формули крейдою; напис не потребує перекладу */
const boardTexture = () => canvasTexture(1536, 540, (x, w, h) => {
  x.fillStyle = '#24443a'; x.fillRect(0, 0, w, h); const c = chalk(x, 77); for (let i = 0; i < 60; i++) { x.fillStyle = `rgba(225,235,228,${0.012 + 0.02 * c.rnd()})`; x.beginPath(); x.ellipse(c.rnd() * w, c.rnd() * h, 90 + c.rnd() * 200, 18 + c.rnd() * 50, c.rnd() - 0.5, 0, 7); x.fill(); }
  x.strokeStyle = x.fillStyle = '#eef2ea'; const cx = 330, cy = 285, k = 3.7, up = [[0, 6], [16, 6], [18, 24], [30, 24], [33, 9], [47, 9], [50, 17], [59, 17], [61, 2], [74, 2]], lo = [[0, -4], [16, -4], [18, -14], [30, -14], [33, -8], [47, -8], [50, -15], [59, -15], [61, -2], [74, -2]];
  for (const s of [-1, 1]) for (const P of [up, lo]) c.line(P.map(([r, z]) => [cx + s * r * k, cy - z * k]), 4); c.line([[cx, 130], [cx, 420]], 2); for (const s of [-1, 1]) for (let i = 0; i < 9; i++) { c.line([[cx + s * (20 + i * 28), 150 - (i % 2) * 6], [cx + s * (20 + i * 28) - 26, 178]], 2); c.line([[cx + s * (20 + i * 28), 392], [cx + s * (20 + i * 28) - 26, 420 + (i % 2) * 6]], 2); }
  c.line([[cx + 74 * k + 8, cy - 7], [cx + 74 * k + 80, cy - 7]], 2); c.line([[cx + 74 * k + 8, cy + 7], [cx + 74 * k + 80, cy + 7]], 2); c.text('hз', cx + 74 * k + 88, cy + 14, 40); c.line([[cx - 61 * k, 470], [cx + 61 * k, 470]], 2); c.text('⌀122', cx, 512, 36, 'center');
  c.text('P = k · σs · F', 820, 130, 58); c.text('hз ≈ 0,015 √Fп', 820, 235, 58); c.line([[820, 268], [1230, 262]], 3); c.text('V₀ = V₁ = const', 820, 372, 50); c.text('ε = ln (h₀ / h₁)', 820, 470, 50);
});

/** Аудиторія. z = 0 – стіна з дошкою, глядачі дивляться у −Z; вікна ліворуч */
export function createAuditorium(kit) {
  const g = new THREE.Group(), W = 8.6, D = 12, H = 5.2, b = new Batch(kit), x0 = -W / 2, wins = [1.75, 4.75, 7.75, 10.4].map(z => ({ z, w: 1.75, sill: 0.95, spring: 3.35 })), own = [];
  b.add(archWall(-0.3, D + 0.3, H, wins, 0.55), 'plaster', WALL, [x0, 0, 0]); for (const w of wins) { frame(b, x0 - 0.38, w); radiator(b, x0 + 0.12, w.z); }
  b.add(box(W + 1.6, H + 0.4, 0.3, 0), 'plaster', WALL, [0, H / 2, -0.15]); b.add(box(0.3, H, D, 0), 'plaster', WALL, [W / 2 + 0.15, H / 2, D / 2]); b.add(box(W + 1.6, H, 0.3, 0), 'plaster', WALL, [0, H / 2, D + 0.15]); b.add(box(W + 1.8, 0.3, D + 0.8, 0), 'plaster', 0xf2f0e8, [0, H + 0.15, D / 2]);
  cornice(b, W, 0, D, H); for (const z of [3.25, 6.25, 9.25]) b.add(box(W, 0.26, 0.34, 0.02), 'plaster', 0xf2f0e8, [0, H - 0.13, z]);
  // панель до підвіконня й дубова рейка
  b.add(box(W, 0.9, 0.03, 0), 'plaster', DADO, [0, 0.45, 0.015]); b.add(box(W, 0.05, 0.06, 0.01), 'wood', OAK, [0, 0.92, 0.03]); b.add(box(0.03, 0.9, D, 0), 'plaster', DADO, [x0 + 0.015, 0.45, D / 2]); b.add(box(0.03, 0.9, D, 0), 'plaster', DADO, [-x0 - 0.015, 0.45, D / 2]); b.add(box(0.06, 0.05, D, 0.01), 'wood', OAK, [-x0 - 0.03, 0.92, D / 2]); b.add(box(0.05, 0.14, D, 0.01), 'wood', OAKD, [-x0 - 0.03, 0.07, D / 2]); b.add(box(W, 0.14, 0.05, 0.01), 'wood', OAKD, [0, 0.07, 0.03]);
  { const f = new THREE.PlaneGeometry(W, D); f.rotateX(-Math.PI / 2); b.add(f, 'parquet', 0xc79a66, [0, 0, D / 2]); }
  // поміст біля дошки
  b.add(box(W - 0.5, 0.14, 1.95, 0.01), 'wood', 0x8a623b, [0, 0.07, 1.0]); b.add(box(W - 0.46, 0.03, 0.05, 0.01), 'wood', OAKD, [0, 0.135, 1.98]);
  // дошка й корпус екрана
  b.add(box(3.36, 1.32, 0.05, 0.01), 'wood', OAKD, [-2.1, 1.92, 0.05]); b.add(box(3.3, 0.035, 0.13, 0.008), 'wood', OAK, [-2.1, 1.27, 0.12]); for (const [x, c] of [[-2.9, 0xf4f4f0], [-2.75, 0xf4f4f0], [-1.5, 0xe9c36a]]) b.add(cyl(0.008, 0.07, 8), 'plaster', c, [x, 1.297, 0.14], [0, 0.3, Math.PI / 2]); b.add(box(0.15, 0.05, 0.07, 0.012), 'matte', 0x46525c, [-2.3, 1.31, 0.135]);
  b.add(cylC(0.055, 3.5, 20), 'glossy', 0xdedbd0, [1.75, 3.62, 0.16], [0, 0, Math.PI / 2]); b.add(box(3.36, 0.035, 0.035, 0.01), 'steel', 0x9aa0a3, [1.75, 1.42, 0.13]); b.add(cyl(0.004, 0.3, 6), 'glossy', 0x555555, [1.75, 1.27, 0.13]);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(3.24, 1.2), new THREE.MeshStandardMaterial({ map: boardTexture(), roughness: 0.75 })); board.position.set(-2.1, 1.92, 0.08); board.receiveShadow = true; g.add(board); own.push(board);
  // годинник
  b.add(cylC(0.17, 0.05, 32), 'wood', OAKD, [-0.12, 3.75, 0.05], [Math.PI / 2, 0, 0]); b.add(cyl(0.145, 0.054, 32), 'plaster', 0xfafaf4, [-0.12, 3.75, 0.05], [Math.PI / 2, 0, 0]); for (let i = 0; i < 12; i++) { const a = i / 12 * 6.2832; b.add(box(0.007, 0.022, 0.004, 0), 'glossy', 0x15181a, [-0.12 + Math.sin(a) * 0.122, 3.75 + Math.cos(a) * 0.122, 0.079], [0, 0, -a]); } b.add(box(0.012, 0.085, 0.004, 0), 'glossy', 0x15181a, [-0.143, 3.782, 0.081], [0, 0, 0.62]); b.add(box(0.008, 0.12, 0.004, 0), 'glossy', 0x15181a, [-0.085, 3.797, 0.083], [0, 0, -0.63]);
  // парти: стільниця з нахилом, полиця, лава, чавунні боковини
  const top = new Batch(kit); for (const x of [-2.75, 0, 2.75]) for (const z of [3.75, 5.1, 6.45, 7.8, 9.15]) {
    const o = 0.985 + 0.03 * Math.sin(x * 7 + z * 13), col = new THREE.Color(0xb58551).multiplyScalar(o).getHex(); top.add(box(1.5, 0.028, 0.42, 0.008), 'wood', col, [x, 0.77, z], [0.12, 0, 0]); top.add(box(1.5, 0.022, 0.1, 0.006), 'wood', col, [x, 0.798, z - 0.255]); top.add(box(1.42, 0.3, 0.02, 0.005), 'wood', 0xa3743f, [x, 0.58, z - 0.28]); top.add(box(1.4, 0.018, 0.3, 0.005), 'wood', 0x94683a, [x, 0.6, z - 0.06]);
    top.add(box(1.5, 0.03, 0.27, 0.01), 'wood', col, [x, 0.45, z + 0.5]); top.add(box(1.5, 0.13, 0.022, 0.008), 'wood', col, [x, 0.74, z + 0.655], [0.14, 0, 0]);
    for (const s of [-1, 1]) { const X = x + s * 0.66; top.add(tube([[X, 0.03, z - 0.34], [X, 0.34, z - 0.22], [X, 0.74, z - 0.25]], 0.017, 10, 6), 'cast', IRON); top.add(tube([[X, 0.03, z + 0.1], [X, 0.3, z + 0.02], [X, 0.74, z + 0.12]], 0.015, 10, 6), 'cast', IRON); top.add(tube([[X, 0.03, z + 0.72], [X, 0.25, z + 0.6], [X, 0.44, z + 0.6], [X, 0.8, z + 0.67]], 0.015, 12, 6), 'cast', IRON); top.add(tube([[X, 0.07, z - 0.34], [X, 0.13, z + 0.2], [X, 0.07, z + 0.72]], 0.014, 10, 6), 'cast', IRON); }
  }
  // кафедра: стіл із поковками
  b.add(box(1.7, 0.045, 0.75, 0.01), 'wood', 0x8a5f38, [-2.85, 0.96, 1.35]); b.add(box(1.6, 0.76, 0.03, 0.006), 'wood', 0x7a5230, [-2.85, 0.56, 1.66]); for (const x of [-3.6, -2.1]) b.add(box(0.05, 0.8, 0.66, 0.008), 'wood', 0x7a5230, [x, 0.55, 1.35]); for (const x of [-3.2, -2.5]) b.add(box(0.5, 0.52, 0.012, 0.004), 'wood', 0x8d6440, [x, 0.56, 1.68]);
  const gear = partProfile({ ops: ['die'], spec: { part: 'gear' } }, {}), fl = partProfile({ ops: ['die'], spec: { part: 'flange' } }, {}); b.add(flatLathe(gear, 40), 'cast', 0x6d7175, [-2.45, 0.985, 1.4]); b.add(flatLathe(gear, 40), 'steel', 0xa7adb1, [-2.7, 1.052, 1.33], [Math.PI / 2 - 0.25, 0, 0.1]); b.add(flatLathe(fl, 36), 'cast', 0x73777a, [-3.0, 0.985, 1.45]); b.add(box(0.21, 0.03, 0.297, 0.004), 'plaster', 0x7e2f2a, [-3.35, 0.998, 1.35], [0, 0.2, 0]); b.add(box(0.2, 0.02, 0.28, 0.004), 'plaster', 0xe8e4d6, [-3.34, 1.023, 1.35], [0, 0.1, 0]);
  // двері й шафа праворуч
  { const X = -x0 - 0.03, z = 2.9; b.add(box(0.1, 2.75, 1.5, 0.01), 'wood', OAKD, [X, 1.375, z]); for (const s of [-1, 1]) { b.add(box(0.05, 2.5, 0.64, 0.01), 'wood', 0x85592f, [X - 0.045, 1.26, z + s * 0.335]); for (const [y, h] of [[0.5, 0.66], [1.55, 1.15]]) b.add(box(0.03, h, 0.44, 0.012), 'wood', 0x9b6c3c, [X - 0.07, y, z + s * 0.335]); } b.add(cylC(0.012, 0.13, 12, 0.003), 'steel', 0xc9a659, [X - 0.12, 1.05, z + 0.08], [Math.PI / 2, 0, 0]);
    for (const zz of [5.4, 7.0]) { b.add(box(0.42, 2.3, 1.4, 0.015), 'wood', 0x7a5230, [X - 0.18, 1.15, zz]); b.add(box(0.02, 1.2, 1.24, 0), 'glossy', 0x22302f, [X - 0.395, 1.55, zz]); for (const y of [1.0, 1.32, 1.66, 2.1]) b.add(box(0.03, 0.025, 1.3, 0.004), 'wood', 0x8d6440, [X - 0.405, y, zz]); b.add(box(0.03, 1.2, 0.05, 0.004), 'wood', 0x8d6440, [X - 0.408, 1.55, zz]); } }
  // світильники: молочні кулі на штангах; проєктор
  for (const x of [-2.1, 2.1]) for (const z of [4.75, 7.75]) { b.add(cyl(0.012, 1.0, 8), 'steel', 0xb08d4f, [x, H - 0.5, z]); b.add(cylC(0.06, 0.05, 20), 'steel', 0xb08d4f, [x, H - 0.98, z]); b.add(new THREE.SphereGeometry(0.17, 24, 16), 'glossy', 0xf3f0e6, [x, H - 1.16, z]); }
  b.add(cyl(0.016, 1.0, 8), 'glossy', 0xd6d3c8, [1.75, H - 0.5, 5.2]); b.add(box(0.4, 0.13, 0.32, 0.03, 2), 'glossy', 0xe6e4dc, [1.75, H - 1.06, 5.2]); b.add(cylC(0.045, 0.06, 20), 'glossy', 0x1d2225, [1.75, H - 1.06, 5.02], [Math.PI / 2, 0, 0]);
  b.build(g); top.build(g);
  // за вікнами
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(26, 11), new THREE.MeshBasicMaterial({ map: outside(), color: new THREE.Color(1.35, 1.35, 1.35) })); sky.rotation.y = Math.PI / 2; sky.position.set(x0 - 7, 3.6, 4.5); g.add(sky); own.push(sky);
  // екран і промінь проєктора
  const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 640; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 4; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter;
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(3.3, 2.0625), new THREE.MeshBasicMaterial({ map: tex, color: new THREE.Color(0.93, 0.93, 0.93) })); screen.position.set(1.75, 2.5, 0.13); g.add(screen); own.push(screen);
  const P = [1.75, H - 1.06, 4.98], C = [[0.1, 1.47], [3.4, 1.47], [3.4, 3.53], [0.1, 3.53]].map(([x, y]) => [x, y, 0.14]), bp = [], bc = []; for (let i = 0; i < 4; i++) { bp.push(...P, ...C[i], ...C[(i + 1) % 4]); bc.push(0.17, 0.18, 0.2, 0, 0, 0, 0, 0, 0); } const bg = new THREE.BufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); bg.setAttribute('color', new THREE.Float32BufferAttribute(bc, 3));
  const beam = new THREE.Mesh(bg, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); g.add(beam); own.push(beam);
  return { group: g, wins, x0, screen: { mesh: screen, canvas: cv, tex, at: (u, v, out) => out.set(0.1 + 3.3 * u, 3.53 - 2.06 * v, 0.14) }, dispose: () => disposeRoom(g, own) };
}

/** Лабораторія: прес у центрі (його будує стенд досліду), стіл зі зразками, стелаж, монітор */
export function createLabRoom(kit) {
  const g = new THREE.Group(), b = new Batch(kit), own = [], W = 6.4, z0 = -2.2, z1 = 4.2, H = 4.1, zc = (z0 + z1) / 2, x0 = -W / 2, wins = [{ z: -0.55, w: 1.6, sill: 1.0, spring: 2.5 }, { z: 2.4, w: 1.6, sill: 1.0, spring: 2.5 }];
  b.add(archWall(z0 - 0.3, z1 + 0.3, H, wins, 0.55), 'plaster', 0xe6e6dc, [x0, 0, 0]); for (const w of wins) { frame(b, x0 - 0.38, w); radiator(b, x0 + 0.12, w.z, 11); }
  b.add(box(W + 1.6, H + 0.4, 0.3, 0), 'plaster', 0xe6e6dc, [0, H / 2, z0 - 0.15]); b.add(box(0.3, H, z1 - z0, 0), 'plaster', 0xe6e6dc, [W / 2 + 0.15, H / 2, zc]); b.add(box(W + 1.6, H, 0.3, 0), 'plaster', 0xe6e6dc, [0, H / 2, z1 + 0.15]); b.add(box(W + 1.8, 0.3, z1 - z0 + 0.8, 0), 'plaster', 0xf2f0e8, [0, H + 0.15, zc]); cornice(b, W, z0, z1, H);
  b.add(box(W, 1.72, 0.03, 0), 'tile', 0xdfe8e2, [0, 0.86, z0 + 0.015]); b.add(box(W, 0.06, 0.045, 0.008), 'tile', 0x4f7a6c, [0, 1.75, z0 + 0.02]); b.add(box(0.03, 1.72, z1 - z0, 0), 'tile', 0xdfe8e2, [-x0 - 0.015, 0.86, zc]); b.add(box(0.03, 0.96, z1 - z0, 0), 'tile', 0xdfe8e2, [x0 + 0.015, 0.48, zc]);
  { const f = new THREE.PlaneGeometry(W, z1 - z0); f.rotateX(-Math.PI / 2); b.add(f, 'metlakh', 0xffffff, [0, 0, zc]); }
  // стелаж зі зразками на задній стіні
  for (const x of [1.35, 2.95]) b.add(box(0.05, 1.95, 0.4, 0.006), 'enamel', 0x5c7480, [x, 0.975, z0 + 0.26]); for (const y of [0.35, 0.85, 1.35, 1.92]) b.add(box(1.62, 0.03, 0.42, 0.005), 'enamel', 0x6d8591, [2.15, y, z0 + 0.26]);
  const gear = partProfile({ ops: ['die'], spec: { part: 'gear' } }, {}), fl = partProfile({ ops: ['die'], spec: { part: 'flange' } }, {});
  for (let i = 0; i < 5; i++) b.add(flatLathe(i % 2 ? fl : gear, 28), i % 3 ? 'cast' : 'steel', i % 3 ? 0x6f7376 : 0xa3a9ad, [1.55 + i * 0.29, 1.366, z0 + 0.27]); for (let i = 0; i < 4; i++) { const h = [0.12, 0.09, 0.065, 0.045][i], r = 0.03 * Math.sqrt(0.12 / h); b.add(cylC(r, h, 28, 0.003), 'steel', 0x9fa5a9, [1.6 + i * 0.3, 0.866 + h / 2, z0 + 0.27]); } b.add(box(0.42, 0.22, 0.3, 0.02), 'enamel', 0x9a7a3a, [1.7, 0.475, z0 + 0.27]); b.add(box(0.5, 0.26, 0.3, 0.02), 'enamel', 0x3f5a66, [2.5, 0.495, z0 + 0.27]);
  // лабораторний стіл ліворуч: зразки за номерами, штангенциркуль, лещата
  b.add(box(1.5, 0.05, 0.7, 0.008), 'wood', 0xa97a48, [-1.95, 0.9, -1.72]); for (const x of [-2.6, -1.3]) for (const z of [-2.0, -1.44]) b.add(box(0.06, 0.88, 0.06, 0.006), 'enamel', 0x5c7480, [x, 0.44, z]); b.add(box(1.4, 0.16, 0.6, 0.01), 'enamel', 0x6d8591, [-1.95, 0.78, -1.72]);
  for (let i = 0; i < 4; i++) { const h = [0.09, 0.07, 0.05, 0.034][i], r = 0.028 * Math.sqrt(0.09 / h); b.add(cylC(r, h, 28, 0.004), 'matte', 0xc4683a, [-2.5 + i * 0.17, 0.925 + h / 2, -1.6]); } b.add(box(0.2, 0.004, 0.016, 0.001), 'steel', 0xc4c9cc, [-1.72, 0.929, -1.55], [0, 0.25, 0]); for (const dx of [0, 0.045]) b.add(box(0.012, 0.004, 0.055, 0.001), 'steel', 0xc4c9cc, [-1.8 + dx, 0.93, -1.535 - dx * 0.25], [0, 0.25, 0]); b.add(box(0.16, 0.12, 0.12, 0.012, 2), 'enamel', 0x35566b, [-1.42, 0.985, -1.75]); for (const dz of [-0.05, 0.05]) b.add(box(0.13, 0.05, 0.035, 0.004), 'steel', 0x9aa0a3, [-1.42, 1.06, -1.75 + dz]);
  // схема процесу на стіні
  const poster = new THREE.Mesh(new THREE.PlaneGeometry(1.1, 0.78), new THREE.MeshStandardMaterial({ roughness: 0.8, map: canvasTexture(660, 468, (x, w, h) => { x.fillStyle = '#efeee6'; x.fillRect(0, 0, w, h); x.strokeStyle = '#27415c'; x.lineWidth = 3; x.strokeRect(14, 14, w - 28, h - 28); x.fillStyle = '#c9d4dc'; x.fillRect(60, 60, 540, 130); x.fillRect(60, 280, 540, 130); x.fillStyle = '#d9792f'; x.beginPath(); x.moveTo(110, 190); x.lineTo(150, 190); x.lineTo(170, 120); x.lineTo(250, 120); x.lineTo(270, 200); x.lineTo(390, 200); x.lineTo(410, 120); x.lineTo(490, 120); x.lineTo(510, 190); x.lineTo(590, 222); x.lineTo(590, 246); x.lineTo(510, 280); x.lineTo(490, 340); x.lineTo(410, 340); x.lineTo(390, 270); x.lineTo(270, 270); x.lineTo(250, 340); x.lineTo(170, 340); x.lineTo(150, 280); x.lineTo(70, 246); x.lineTo(70, 222); x.closePath(); x.fill(); x.stroke(); }) })); poster.position.set(-1.95, 2.35, z0 + 0.02); g.add(poster); own.push(poster);
  for (const z of [0.2, 2.6]) { b.add(box(0.16, 0.05, 1.5, 0.01), 'glossy', 0xe6e4dc, [0.2, H - 0.52, z]); for (const dz of [-0.6, 0.6]) b.add(cyl(0.005, 0.5, 6), 'steel', 0x8c9296, [0.2, H - 0.25, z + dz]); const t = new Batch(kit); t.add(box(0.1, 0.02, 1.42, 0), 'light', 0xf4f6f2, [0.2, H - 0.552, z]); t.build(g); }
  b.build(g);
  const sky = new THREE.Mesh(new THREE.PlaneGeometry(18, 9), new THREE.MeshBasicMaterial({ map: outside(), color: new THREE.Color(1.35, 1.35, 1.35) })); sky.rotation.y = Math.PI / 2; sky.position.set(x0 - 6, 3, 1); g.add(sky); own.push(sky);
  return { group: g, wins, x0, dispose: () => disposeRoom(g, own) };
}
function disposeRoom(g, own) { for (const m of own) { m.material.map?.dispose(); m.material.dispose(); } g.traverse(o => { if (o.isMesh) o.geometry.dispose(); }); }

/** Плями сонця на підлозі для рівня без тіней: контур вікна, спроєктований уздовж променя */
export function sunPatches(room, dir) {
  const list = []; for (const w of room.wins) { const R = w.w / 2, n = 14, p = [[-R, w.sill], [R, w.sill], [R, w.spring]]; for (let i = 1; i <= n; i++) p.push([Math.cos(i / n * Math.PI) * R, w.spring + Math.sin(i / n * Math.PI) * R]); const pt = p.map(([dz, y]) => { const t = y / -dir.y; return [room.x0 + dir.x * t, 0.012, w.z + dz + dir.z * t]; }); for (let i = 1; i < pt.length - 1; i++) list.push(...pt[0], ...pt[i], ...pt[i + 1]); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); return new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0xffe2ad, transparent: true, opacity: 0.3, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
}
/** Відбиття: світла кімната з вікнами ліворуч */
export function createEnvironment(renderer) {
  const s = new THREE.Scene(), geo = new THREE.BoxGeometry(1, 1, 1), mats = [], add = (r, g, b, w, h, d, x, y, z, side = THREE.FrontSide) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side }); mats.push(m); const o = new THREE.Mesh(geo, m); o.scale.set(w, h, d); o.position.set(x, y, z); s.add(o); };
  add(0.42, 0.41, 0.38, 9, 5.4, 12, 0, 1.2, 0, THREE.BackSide); add(0.2, 0.14, 0.09, 8.9, 0.1, 11.9, 0, -1.45, 0); for (const z of [-4, -1, 2, 5]) add(4.2, 4.7, 5.2, 0.1, 3, 1.7, -4.4, 1.6, z); add(1.6, 1.6, 1.55, 3, 1.9, 0.1, 1.7, 1.4, -5.9);
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, 0.02, 0.1, 40); pm.dispose(); geo.dispose(); mats.forEach(m => m.dispose()); return rt;
}
