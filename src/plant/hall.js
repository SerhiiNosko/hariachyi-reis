// Будівля цеху: підлога, стіни, колони, ферми, ліхтар, мостовий кран, світло, реквізит, ворота.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { Batch, box, cyl, cylC, tube, canvasTexture, noiseTile } from './build.js';
import { L } from './i18n.js';
import { tri as T } from './i18n.js';

export const HALL = { hw: 10, z0: -12, z1: 16, eave: 7.4, ridge: 9.6 };
const YELLOW = 0xe0a800;

function floorTextures(quality) {
  const S = quality.id === 'low' ? 512 : 1024, a = noiseTile(S, 4, 6, 41), b = noiseTile(S, 48, 3, 17), c = noiseTile(S, 2, 4, 63), cl = v => Math.min(1, Math.max(0, v));
  const make = (fn, srgb) => {
    const cv = document.createElement('canvas'); cv.width = cv.height = S; const x = cv.getContext('2d'), im = x.createImageData(S, S);
    for (let i = 0; i < S * S; i++) { const v = fn(i, i % S, (i / S) | 0); im.data[i * 4] = v[0] * 255; im.data[i * 4 + 1] = v[1] * 255; im.data[i * 4 + 2] = v[2] * 255; im.data[i * 4 + 3] = 255; }
    x.putImageData(im, 0, 0); const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; if (srgb) t.colorSpace = THREE.SRGBColorSpace; return t;
  };
  const joint = (x, y) => (Math.min(x, S - x, y, S - y) < S / 340 ? 1 : 0);
  const crack = i => cl(1 - Math.abs(a[i] - 0.5) * 95) * cl((c[i] - 0.5) * 6);
  const stain = i => cl((c[i] * 0.7 + a[i] * 0.3 - 0.56) * 5);
  return {
    map: make((i, x, y) => { const k = (0.23 + 0.12 * a[i] + 0.06 * (b[i] - 0.5)) * (1 - 0.45 * stain(i)) * (1 - 0.55 * joint(x, y)) * (1 - 0.5 * crack(i)); return [cl(k * 1.02), cl(k), cl(k * 0.95)]; }, true),
    rough: make(i => [0, cl(0.78 - 0.42 * stain(i) - 0.22 * cl((a[i] - 0.5) * 4) + 0.12 * b[i]), 0]),
    bump: make((i, x, y) => { const k = cl(0.7 + 0.12 * (b[i] - 0.5) - 0.6 * joint(x, y) - 0.35 * crack(i)); return [k, k, k]; })
  };
}

const POSTERS = [
  [T('Працюй у касці\nй окулярах', 'Wear helmet\nand goggles', 'Helm und Brille\ntragen'), '#0b5fa5', 'mask'],
  [T('Не стій навпроти\nзаготовки', 'Do not stand in line\nwith the billet', 'Nicht vor dem\nRohteil stehen'), '#c81e1e', 'stop'],
  [T('Гарячий метал\nне світиться до 500 °C', 'Metal below 500 °C\nis hot but does not glow', 'Metall unter 500 °C\nist heiß, glüht aber nicht'), '#e0a800', 'warn'],
  [T('Не клади рук\nміж штампами', 'Keep hands out\nof the dies', 'Nicht zwischen die\nGesenke greifen'), '#c81e1e', 'hand']
];

export function createHall(scene, kit, quality) {
  const { hw, z0, z1, eave, ridge } = HALL, len = z1 - z0, zc = (z0 + z1) / 2, group = new THREE.Group(), own = [];
  scene.add(group);
  const keep = o => { own.push(o); return o; };

  // ---- підлога ----
  const ft = floorTextures(quality); for (const t of Object.values(ft)) { t.repeat.set(hw * 2 / 4, len / 4); keep(t); }
  const floor = new THREE.Mesh(keep(new THREE.PlaneGeometry(hw * 2, len)), keep(new THREE.MeshStandardMaterial({ map: ft.map, roughnessMap: ft.rough, bumpMap: ft.bump, bumpScale: 1.4, roughness: 1, metalness: 0, envMapIntensity: 1.1 })));
  floor.rotation.x = -Math.PI / 2; floor.position.z = zc; floor.receiveShadow = true; group.add(floor);
  // розмітка: прохід і рамки станцій, трохи стерта
  const mk = canvasTexture(256, 256, (x, w, h) => { x.fillStyle = '#e2ab09'; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 900; i++) { x.globalAlpha = Math.abs(Math.sin(i * 12.9)) * 0.6; x.beginPath(); x.arc(Math.abs(Math.sin(i * 78.2)) * w, Math.abs(Math.sin(i * 37.7)) * h, 1 + Math.abs(Math.sin(i * 3.1)) * 5, 0, 7); x.fill(); } });
  mk.wrapS = mk.wrapT = THREE.RepeatWrapping; keep(mk);
  const lineMat = keep(new THREE.MeshStandardMaterial({ map: mk, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 })), pos = [], uv = [], nor = [];
  const quad = (x, z, w, d) => { const X = w / 2, Z = d / 2; for (const [a, b] of [[-1, -1], [-1, 1], [1, 1], [-1, -1], [1, 1], [1, -1]]) { pos.push(x + a * X, 0.003, z + b * Z); uv.push((x + a * X) * 1.3, (z + b * Z) * 1.3); nor.push(0, 1, 0); } };
  quad(-3.6, zc, 0.1, len - 1); quad(3.6, zc, 0.1, len - 1);
  for (let i = 0; i < 9; i++) quad(-3.2 + i * 0.8, z1 - 1.6, 0.42, 1.6);             // зебра біля воріт
  const lg = keep(new THREE.BufferGeometry()); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); lg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const lines = new THREE.Mesh(lg, lineMat); lines.receiveShadow = true; group.add(lines);

  // ---- стіни: цегла знизу, профнастил і вікна вище ----
  // фарбована цегла: панель знизу, побілка вгорі; колір і бруд – у вершинах, тож повтор текстури не впадає в око
  const TS = quality.id === 'low' ? 512 : 1024, rnd = (a, b) => { const v = Math.sin(a * 127.1 + b * 311.7) * 43758.5453; return v - Math.floor(v); }, nz = noiseTile(256, 4, 4, 77), N8 = (x, y) => nz[((y * 256) | 0) % 256 * 256 + ((x * 256) | 0) % 256];
  const brickCv = draw => { const t = keep(canvasTexture(TS, TS, draw)); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 16; return t; }, rows = 32, cols = 16;
  const bricks = (x, w, h, paint) => { const bh = h / rows, bw = w / cols, g = w / 340; for (let r = 0; r < rows; r++) for (let c = -1; c < cols; c++) { paint(rnd(r, (c + cols) % cols), ((c + (r % 2 ? 0.5 : 0)) / cols + 1) % 1, r / rows); x.fillRect(c * bw + (r % 2 ? bw / 2 : 0) + g, r * bh + g, bw - 2 * g, bh - 2 * g); } };
  const brick = brickCv((x, w, h) => { x.fillStyle = '#b9b5aa'; x.fillRect(0, 0, w, h); bricks(x, w, h, (v, u, q) => { const bare = v > 0.965; x.fillStyle = bare ? `hsl(${14 + v * 9} ${26 + v * 10}% ${45 + v * 12}%)` : `hsl(${40 + v * 10} 7% ${77 + v * 11}%)`; }); });
  const brickB = keep(canvasTexture(TS, TS, (x, w, h) => { x.fillStyle = '#4a4a4a'; x.fillRect(0, 0, w, h); bricks(x, w, h, v => { x.fillStyle = `hsl(0 0% ${62 + v * 14}%)`; }); })); brickB.wrapS = brickB.wrapT = THREE.RepeatWrapping; brickB.colorSpace = THREE.NoColorSpace;
  const wallM = keep(new THREE.MeshStandardMaterial({ map: brick, bumpMap: brickB, bumpScale: 2.4, roughness: 0.86, vertexColors: true })), dado = new THREE.Color(0x5c7a6c), lime = new THREE.Color(0xbdb8a6), stripe = new THREE.Color(0x2f4038), wc = new THREE.Color();
  const walls = [], wall = (w, h, x, y, z, ry) => {
    const nx = Math.max(2, Math.round(w / 0.7)), ys = [-h / 2]; for (const k of [0.12, 0.6, 1.2, 1.7, 1.701, 1.78, 1.781, 2.6]) if (y - h / 2 < 0.01 && k < h) ys.push(k - h / 2); for (let k = 3.6; k < h; k += 1) if (k - h / 2 > ys.at(-1)) ys.push(k - h / 2); ys.push(h / 2);
    const g = new THREE.PlaneGeometry(w, h, nx, ys.length - 1), P = g.attributes.position, u = g.attributes.uv, col = new Float32Array(P.count * 3); for (let i = 0; i < P.count; i++) { const v = ys[ys.length - 1 - ((i / (nx + 1)) | 0)]; P.setY(i, v); const Yw = v + y, X = P.getX(i) + x * 1.7 + z; u.setXY(i, P.getX(i) / 4.16, Yw / 2.5); const dirt = 0.72 + 0.28 * Math.min(1, Yw / 0.6) - 0.2 * rnd(i % (nx + 1), Math.round(Yw)) - 0.18 * Math.max(0, (Yw - 4) / 5); wc.copy(Yw <= 1.7 ? dado : Yw <= 1.78 ? stripe : lime).multiplyScalar(dirt + 0.05 * Math.sin(X)); col.set([wc.r, wc.g, wc.b], i * 3); }
    g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.applyMatrix4(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z)); walls.push(g);
  };
  wall(len, 3, -hw, 1.5, zc, Math.PI / 2); wall(len, 3, hw, 1.5, zc, -Math.PI / 2); wall(hw * 2, ridge, 0, ridge / 2, z0, 0);
  wall(hw - 2.6, ridge, -(hw + 2.6) / 2, ridge / 2, z1, Math.PI); wall(hw - 2.6, ridge, (hw + 2.6) / 2, ridge / 2, z1, Math.PI); wall(5.2, ridge - 4.4, 0, (ridge + 4.4) / 2, z1, Math.PI);
  const wallMesh = new THREE.Mesh(keep(mergeGeometries(walls)), wallM); wallMesh.receiveShadow = true; group.add(wallMesh); walls.forEach(g => g.dispose());

  const b = new Batch(kit), steelGrey = 0x5d6a6c, dark = 0x2c3133;
  // верх стін
  for (const s of [-1, 1]) { b.add(box(0.12, 0.25, len, 0.01), 'matte', 0x8b8f8c, [s * hw, 3.05, zc]); b.add(box(0.1, 0.7, len, 0), 'matte', 0x8f9694, [s * hw, eave - 0.35, zc]); }
  // покрівля: два скати з прогоном ліхтаря посередині
  const slope = Math.atan2(ridge - eave, hw), sl = (hw - 1.7) / Math.cos(slope);
  for (const s of [-1, 1]) b.add(box(sl, 0.08, len, 0), 'matte', 0x59605f, [s * (hw + 1.7) / 2, eave + Math.tan(slope) * (hw - 1.7) / 2 + 0.05, zc], [0, 0, -s * slope]);
  const yl = eave + Math.tan(slope) * (hw - 1.7);
  for (const s of [-1, 1]) for (let z = z0 + 1; z < z1; z += 2) b.add(box(0.08, 1.1, 0.08, 0), 'enamel', dark, [s * 1.7, yl + 0.55, z]);
  b.add(box(3.7, 0.08, len, 0), 'matte', 0x4e5554, [0, yl + 1.25, zc]);
  b.build(group, { cast: false });

  // колони й ферми – один шаблон, багато копій
  const N = Math.round((len - 0.8) / 5.5) + 1, step = (len - 0.8) / (N - 1), fr = new Batch(kit), M4 = new THREE.Matrix4();
  for (const s of [-1, 1]) {
    fr.add(box(0.06, eave, 0.34, 0), 'enamel', steelGrey, [s * (hw - 0.32), eave / 2, 0]);
    for (const q of [-1, 1]) fr.add(box(0.36, eave, 0.05, 0), 'enamel', steelGrey, [s * (hw - 0.32), eave / 2, q * 0.17]);
    fr.add(box(0.5, 0.06, 0.5, 0), 'enamel', steelGrey, [s * (hw - 0.32), 0.03, 0]); fr.add(box(0.62, 0.3, 0.3, 0.01), 'enamel', steelGrey, [s * (hw - 0.75), 5.95, 0]);
    fr.add(box(0.4, 1.0, 0.36, 0), 'enamel', YELLOW, [s * (hw - 0.32), 0.7, 0]);
  }
  const bar = (x1, y1, x2, y2, t) => { const dx = x2 - x1, dy = y2 - y1; fr.add(box(Math.hypot(dx, dy), t, t, 0), 'enamel', steelGrey, [(x1 + x2) / 2, (y1 + y2) / 2, 0], [0, 0, Math.atan2(dy, dx)]); };
  const yb = eave - 0.15, yt = x => eave + (1 - Math.abs(x) / hw) * (ridge - eave) - 0.1;
  bar(-hw + 0.3, yb, hw - 0.3, yb, 0.13); bar(-hw + 0.3, yt(hw - 0.3), 0, yt(0), 0.13); bar(0, yt(0), hw - 0.3, yt(hw - 0.3), 0.13);
  for (let i = -4; i < 4; i++) { const xa = i * 2.35, xb = xa + 2.35, m = (xa + xb) / 2; bar(xa, yb, m, yt(m), 0.07); bar(m, yt(m), xb, yb, 0.07); }
  const tmp = new THREE.Group(); for (const m of fr.build(tmp)) { const I = new THREE.InstancedMesh(m.geometry, m.material, N); for (let i = 0; i < N; i++) I.setMatrixAt(i, M4.makeTranslation(0, 0, z0 + 0.4 + i * step)); I.castShadow = true; I.receiveShadow = true; group.add(I); keep(m.geometry); }

  // вікна: запилене скло світиться денним світлом
  const glass = keep(canvasTexture(512, 512, (x, w, h) => {
    const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#dfeaf0'); g.addColorStop(1, '#b9c7c9'); x.fillStyle = g; x.fillRect(0, 0, w, h);
    for (let r = 0; r < 4; r++) for (let c = 0; c < 4; c++) { x.fillStyle = `rgba(70,80,78,${0.05 + 0.3 * Math.abs(Math.sin(r * 5.1 + c * 9.7))})`; x.fillRect(c * w / 4, r * h / 4, w / 4, h / 4); }
    x.strokeStyle = '#2b3234'; x.lineWidth = 12; for (let i = 0; i <= 4; i++) { x.beginPath(); x.moveTo(i * w / 4, 0); x.lineTo(i * w / 4, h); x.moveTo(0, i * h / 4); x.lineTo(w, i * h / 4); x.stroke(); }
  }));
  const glassM = keep(new THREE.MeshBasicMaterial({ map: glass, color: 0xc3d2d8 })), winG = keep(new THREE.PlaneGeometry(step - 0.5, 3.4));
  const wins = new THREE.InstancedMesh(winG, glassM, (N - 1) * 2), Q = new THREE.Quaternion(), UP = new THREE.Vector3(0, 1, 0), ONE = new THREE.Vector3(1, 1, 1), P = new THREE.Vector3(); let wi = 0;
  for (const s of [-1, 1]) for (let i = 0; i < N - 1; i++) wins.setMatrixAt(wi++, M4.compose(P.set(s * (hw - 0.03), 4.95, z0 + 0.4 + (i + 0.5) * step), Q.setFromAxisAngle(UP, -s * Math.PI / 2), ONE));
  group.add(wins);
  const skyG = [-1, 1].map(s => new THREE.PlaneGeometry(len, 1.05).rotateY(Math.PI / 2).translate(s * 1.7, yl + 0.6, zc));
  group.add(new THREE.Mesh(keep(mergeGeometries(skyG)), keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(1.7, 1.95, 2.1), side: THREE.DoubleSide })))); skyG.forEach(g => g.dispose());

  // ---- ворота й двір за ними ----
  const outside = keep(canvasTexture(512, 440, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#8fb4d4'); g.addColorStop(0.55, '#dfe6e2'); g.addColorStop(0.56, '#8c9a62'); g.addColorStop(0.66, '#a3a297'); g.addColorStop(1, '#8b8a82'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.fillStyle = '#6f7f55'; for (let i = 0; i < 40; i++) { x.beginPath(); x.arc(i * 14, h * 0.55, 10 + 9 * Math.abs(Math.sin(i * 4.1)), 0, 7); x.fill(); } }));
  const yard = new THREE.Mesh(keep(new THREE.PlaneGeometry(5.2, 4.4)), keep(new THREE.MeshBasicMaterial({ map: outside, color: 0xe8e8e8 }))); yard.position.set(0, 2.2, z1 - 0.02); yard.rotation.y = Math.PI; group.add(yard);

  // ---- реквізит ----
  const p = new Batch(kit), det = new Batch(kit);     // det – дрібнота без тіні: заготовки, прутки, кільця
  for (const s of [-1, 1]) { p.add(box(0.22, 4.5, 0.22, 0.01), 'enamel', YELLOW, [s * 2.7, 2.25, z1 - 0.12]); p.add(cylC(0.09, 1.0, 16), 'enamel', YELLOW, [s * 2.45, 0.5, z1 - 1]); }
  p.add(box(5.7, 0.55, 0.5, 0.03), 'enamel', 0x6a7678, [0, 4.65, z1 - 0.28]);
  // підкранові балки
  for (const s of [-1, 1]) { p.add(box(0.22, 0.5, len, 0), 'enamel', YELLOW, [s * (hw - 0.85), 6.35, zc]); p.add(box(0.07, 0.07, len, 0), 'steel', 0x9aa0a4, [s * (hw - 0.85), 6.64, zc]); }
  // стелаж із прутками біля воріт
  const rack = (x, z) => {
    for (const dz of [-1.1, 1.1]) { for (const dx of [-0.45, 0.45]) p.add(box(0.09, 2.0, 0.09, 0), 'enamel', 0x2f5d7c, [x + dx, 1.0, z + dz]); for (const y of [0.35, 0.95, 1.55]) p.add(box(1.0, 0.09, 0.09, 0), 'enamel', 0x2f5d7c, [x, y, z + dz]); }
    let i = 0; for (const y of [0.43, 1.03, 1.63]) for (let k = 0; k < 9; k++) { const r = [0.045, 0.036, 0.03][(k + i) % 3]; det.add(cyl(r, 3.4 + 0.2 * Math.sin(k * 7), 12), 'cast', [0x7c7772, 0x6d7276, 0x85796c][k % 3], [x - 0.38 + k * 0.094, y + r - 0.02, z + 0.1 * Math.sin(k * 3 + i)], [Math.PI / 2, 0, 0]); } i++;
  };
  rack(8.3, 12.4); rack(-8.4, 13.6);
  const pallet = (x, z, ry, fillIt) => { for (let i = 0; i < 5; i++) p.add(box(1.2, 0.025, 0.12, 0), 'matte', 0x9c7a50, [x, 0.14, z - 0.34 + i * 0.17]); for (const d of [-0.5, 0, 0.5]) p.add(box(0.1, 0.12, 0.8, 0), 'matte', 0x86673f, [x + d, 0.065, z]); fillIt?.(x, z); };
  pallet(7.6, 1.2, 0, (x, z) => { for (let a = 0; a < 3; a++) for (let c = 0; c < 6; c++) for (let r = 0; r < 4; r++) det.add(cyl(0.07, 0.05, 14), 'cast', 0x5a5753, [x - 0.45 + c * 0.18, 0.18 + a * 0.054, z - 0.3 + r * 0.19]); });
  pallet(-8.2, -3.1, 0, (x, z) => { p.add(box(1.1, 0.7, 0.8, 0.02), 'enamel', 0x5b6b52, [x, 0.5, z]); });
  for (const [x, z, c] of [[8.9, -6.6, 0x2c6b4d], [8.25, -6.9, 0x7a2f22], [-9, 5.6, 0x2b4c6a], [-9, 6.3, 0x2b4c6a]]) { p.add(cylC(0.29, 0.88, 28), 'enamel', c, [x, 0.44, z]); for (const y of [0.28, 0.6]) p.add(new THREE.TorusGeometry(0.292, 0.012, 6, 28), 'enamel', c, [x, y, z], [Math.PI / 2, 0, 0]); }
  // повітроводи, кабельний лоток, труби
  p.add(tube([[-hw + 0.9, 7.0, z0 + 0.5], [-hw + 0.9, 7.0, 0], [-hw + 0.9, 7.0, z1 - 0.5]], 0.32, 24, 16), 'steel', 0x8c9496);
  for (let z = z0 + 2; z < z1; z += 2.8) p.add(new THREE.TorusGeometry(0.325, 0.02, 6, 20), 'steel', 0x757d80, [-hw + 0.9, 7.0, z]);
  for (const [dx, c] of [[0, 0x3a6fa0], [0.14, 0xb7a02c], [0.28, 0x8a3b2e]]) p.add(cyl(0.045, len - 1, 10), 'enamel', c, [hw - 0.2, 3.4 + dx, zc], [Math.PI / 2, 0, 0]);
  // вогнегасник, щит
  p.add(cylC(0.08, 0.5, 18), 'glossy', 0xb3180f, [-hw + 0.2, 1.1, 11]); p.add(box(0.22, 1.5, 0.9, 0.02), 'enamel', 0x8d9793, [hw - 0.15, 1.5, 8.4]); p.add(box(0.22, 1.5, 0.9, 0.02), 'enamel', 0x8d9793, [hw - 0.15, 1.5, -10.2]);
  // верстак і шафи в кінці цеху
  p.add(box(3, 0.07, 0.8, 0.01), 'matte', 0x7b5c3a, [-6, 0.9, z0 + 0.6]); for (const dx of [-1.4, 0, 1.4]) p.add(box(0.5, 0.86, 0.7, 0.01), 'enamel', 0x3d5a4e, [-6 + dx, 0.43, z0 + 0.6]);
  for (let i = 0; i < 5; i++) p.add(box(0.58, 1.9, 0.5, 0.01), 'enamel', 0x58707a, [2.2 + i * 0.6, 0.95, z0 + 0.3]);
  for (let i = 0; i < 7; i++) p.add(box(0.03, 0.5 + 0.12 * Math.sin(i * 5), 0.02, 0), 'steel', 0x8a9094, [-7 + i * 0.32, 1.7, z0 + 0.06], [0, 0, 0.05 * Math.sin(i * 9)]);
  // дальній кінець цеху: контейнери з поковками, навантажувач
  const crate = (x, y, z, c, n) => { for (const a of [-1, 1]) for (const d of [-1, 1]) p.add(box(0.07, 0.9, 0.07, 0), 'enamel', c, [x + a * 0.55, y + 0.45, z + d * 0.4]); p.add(box(1.14, 0.05, 0.84, 0), 'enamel', c, [x, y + 0.14, z]); for (const d of [-1, 1]) { for (const h of [0.3, 0.55, 0.8]) p.add(box(1.1, 0.045, 0.03, 0), 'enamel', c, [x, y + h, z + d * 0.4]); for (const h of [0.3, 0.55, 0.8]) p.add(box(0.03, 0.045, 0.8, 0), 'enamel', c, [x + d * 0.55, y + h, z]); } for (let i = n > 24 ? n - 24 : 0; i < n; i++) det.add(cyl(0.085, 0.06, 10), 'cast', [0x5a5753, 0x6d6a66, 0x4e4b48][i % 3], [x - 0.42 + (i % 6) * 0.17, y + 0.2 + ((i / 24) | 0) * 0.1 + 0.02 * Math.sin(i * 5), z - 0.28 + (((i / 6) | 0) % 4) * 0.18], [0.5 * Math.sin(i * 3.1), 0, 0.5 * Math.sin(i * 1.7)]); };
  for (let i = 0; i < 3; i++) { crate(8.2, 0, -5.2 - i * 1.15, 0x7a4b2a, 48); crate(8.2, 0.95, -5.2 - i * 1.15, 0x375a72, i === 1 ? 24 : 48); } crate(6.7, 0, -9.9, 0x7a4b2a, 48);
  { const x = 5.3, z = -7.6, Y2 = 0xd2920c, D2 = 0x23292b; p.add(box(1.05, 0.62, 1.5, 0.08, 2), 'enamel', Y2, [x, 0.62, z - 0.3]); p.add(box(1.0, 0.75, 0.5, 0.1, 2), 'enamel', D2, [x, 0.75, z - 1.05]); p.add(box(0.5, 0.12, 0.5, 0.04), 'matte', D2, [x, 1.0, z - 0.35]); p.add(box(0.5, 0.5, 0.1, 0.04), 'matte', D2, [x, 1.28, z - 0.6]);
    for (const a of [-1, 1]) { p.add(box(0.06, 1.3, 0.06, 0.01), 'enamel', D2, [x + a * 0.46, 1.5, z + 0.25], [0.12, 0, 0]); p.add(box(0.06, 1.2, 0.06, 0.01), 'enamel', D2, [x + a * 0.46, 1.55, z - 0.9]); p.add(cylC(0.27, 0.2, 24, 0.03), 'matte', 0x17191a, [x + a * 0.5, 0.27, z + 0.42], [0, 0, Math.PI / 2]); p.add(cylC(0.23, 0.18, 24, 0.03), 'matte', 0x17191a, [x + a * 0.48, 0.23, z - 0.85], [0, 0, Math.PI / 2]); p.add(cylC(0.12, 0.22, 16), 'enamel', 0xb9bfc2, [x + a * 0.5, 0.27, z + 0.42], [0, 0, Math.PI / 2]); p.add(box(0.09, 2.2, 0.12, 0), 'cast', 0x3a3f41, [x + a * 0.3, 1.15, z + 0.8]); p.add(box(0.1, 0.04, 1.1, 0), 'cast', 0x4a4f51, [x + a * 0.24, 0.12, z + 1.45]); } p.add(box(1.0, 0.05, 1.3, 0.01), 'enamel', D2, [x, 2.16, z - 0.35]); p.add(box(0.8, 0.4, 0.05, 0), 'cast', 0x3a3f41, [x, 0.4, z + 0.88]); p.add(new THREE.TorusGeometry(0.15, 0.015, 8, 20), 'matte', D2, [x, 1.25, z + 0.05], [-0.9, 0, 0]); }
  // чотириколонний гідропрес – останнім у пачці: у власному цеху його не домальовуємо (setDrawRange), і зайвих викликів це не додає
  const before = new Map([...p.map].map(([k, list]) => [k, list.reduce((n, g) => n + g.attributes.position.count, 0)]));
  { const x = -5.9, z = -7.4, C = 0x3f6b62; p.add(box(2.9, 0.9, 2.2, 0.04), 'enamel', C, [x, 0.45, z]); p.add(box(1.9, 0.14, 1.6, 0.01), 'cast', 0x6d7274, [x, 0.97, z]); p.add(box(2.9, 0.95, 2.2, 0.05), 'enamel', C, [x, 4.7, z]); p.add(box(2.5, 0.6, 1.8, 0.04), 'enamel', 0x55807a, [x, 3.0, z]); p.add(cylC(0.42, 0.9, 32), 'steel', 0xa4abb0, [x, 3.75, z]); p.add(cylC(0.6, 0.8, 32), 'enamel', 0x2c3133, [x, 5.5, z]);
    for (const a of [-1, 1]) for (const c of [-1, 1]) { p.add(cylC(0.13, 3.8, 24), 'steel', 0xb0b6ba, [x + a * 1.12, 2.6, z + c * 0.78]); p.add(cylC(0.21, 0.22, 6), 'steel', 0x8a9094, [x + a * 1.12, 5.28, z + c * 0.78]); } p.add(box(0.12, 1.1, 0.5, 0.02), 'enamel', 0x9aa5a0, [x + 1.9, 1.4, z + 1.2]); p.add(cylC(0.07, 0.9, 16), 'enamel', 0x2c3133, [x + 1.9, 0.45, z + 1.2]); p.add(tube([[x - 0.7, 5.9, z], [x - 1.4, 6.2, z - 0.4], [x - 2.6, 5.6, z - 0.9], [x - 3.0, 1.2, z - 1.0]], 0.07, 24, 10), 'enamel', 0x8a3b2e); }
  const mats = [...p.map.keys()], props = p.build(group).map((m, i) => [m.geometry, before.get(mats[i]) ?? 0]); det.build(group, { cast: false });

  // плакати безпеки
  const posterTex = keep(canvasTexture(360 * POSTERS.length, 480, x => POSTERS.forEach(([t, col, kind], i) => {      // один аркуш на всі плакати – один виклик
      const w = 360, h = 480; x.setTransform(1, 0, 0, 1, i * w, 0);
      x.fillStyle = '#f1f1ea'; x.fillRect(0, 0, w, h); x.fillStyle = col; const cx = w / 2, cy = 170;
      if (kind === 'warn') { x.beginPath(); x.moveTo(cx, cy - 110); x.lineTo(cx + 125, cy + 100); x.lineTo(cx - 125, cy + 100); x.closePath(); x.fill(); x.fillStyle = '#1b1b1b'; x.font = '900 150px Helvetica,Arial'; x.textAlign = 'center'; x.fillText('!', cx, cy + 82); }
      else { x.beginPath(); x.arc(cx, cy, 118, 0, 7); x.fill(); if (kind === 'hand') { x.fillStyle = '#f1f1ea'; x.beginPath(); x.arc(cx, cy, 90, 0, 7); x.fill(); x.fillStyle = '#1b1b1b'; x.fillRect(cx - 62, cy - 66, 124, 26); x.fillRect(cx - 62, cy + 42, 124, 26); x.beginPath(); x.roundRect(cx - 14, cy - 24, 44, 50, 10); x.fill(); for (let f = 0; f < 4; f++) { x.beginPath(); x.roundRect(cx - 58, cy - 23 + f * 12.5, 52, 10, 5); x.fill(); } x.fillRect(cx + 26, cy - 12, 36, 28); x.strokeStyle = col; x.lineWidth = 22; x.beginPath(); x.moveTo(cx - 70, cy - 70); x.lineTo(cx + 70, cy + 70); x.stroke(); } else if (kind === 'stop') { x.fillStyle = '#f1f1ea'; x.beginPath(); x.arc(cx, cy, 88, 0, 7); x.fill(); x.strokeStyle = col; x.lineWidth = 24; x.beginPath(); x.moveTo(cx - 70, cy - 70); x.lineTo(cx + 70, cy + 70); x.stroke(); x.fillStyle = '#1b1b1b'; x.fillRect(cx - 14, cy - 30, 28, 84); x.beginPath(); x.arc(cx, cy - 50, 17, 0, 7); x.fill(); } else { x.fillStyle = '#fff'; x.beginPath(); x.arc(cx, cy, 58, Math.PI, 0); x.fill(); x.fillRect(cx - 74, cy - 4, 148, 14); x.fillRect(cx - 52, cy + 26, 44, 28); x.fillRect(cx + 8, cy + 26, 44, 28); } }
      x.fillStyle = '#1b2326'; x.font = '700 31px "Helvetica Neue",Arial,sans-serif'; x.textAlign = 'center'; L(t).split('\n').forEach((s, k) => x.fillText(s, cx, 356 + k * 42, w - 24));
    })));
  const posterGeo = POSTERS.map((_, i) => { const [s, z] = [[-1, 6.2], [1, 4.2], [-1, -5.4], [1, 5.6]][i], g = new THREE.PlaneGeometry(0.75, 1), u = g.attributes.uv; for (let k = 0; k < u.count; k++) u.setX(k, (i + u.getX(k)) / POSTERS.length); return g.rotateY(-s * Math.PI / 2).translate(s * (hw - 0.02), 1.95, z); });
  const posters = new THREE.Mesh(keep(mergeGeometries(posterGeo)), keep(new THREE.MeshStandardMaterial({ map: posterTex, roughness: 0.6 }))); posters.receiveShadow = true; group.add(posters); posterGeo.forEach(g => g.dispose());

  // ---- мостовий кран ----
  const crane = new THREE.Group(), cb = new Batch(kit), span = (hw - 0.85) * 2;
  for (const dz of [-0.7, 0.7]) { cb.add(box(span, 0.62, 0.3, 0.02), 'enamel', YELLOW, [0, 7.0, dz]); cb.add(box(span - 0.6, 0.05, 0.06, 0), 'steel', 0x8a9094, [0, 7.34, dz]); }
  for (const s of [-1, 1]) { cb.add(box(0.34, 0.4, 2.3, 0.03), 'enamel', 0x2c3133, [s * span / 2, 6.86, 0]); for (const dz of [-0.9, 0.9]) cb.add(cylC(0.14, 0.12, 20), 'steel', 0x777e82, [s * span / 2, 6.74, dz], [0, 0, Math.PI / 2]); }
  cb.build(crane);
  const trolley = new THREE.Group(), tb = new Batch(kit);
  tb.add(box(1.1, 0.26, 1.7, 0.03), 'enamel', 0x39464a, [0, 7.5, 0]); tb.add(cylC(0.2, 0.9, 24), 'steel', 0x70777b, [0, 7.72, 0], [Math.PI / 2, 0, 0]); tb.add(box(0.4, 0.34, 0.42, 0.04), 'enamel', 0x2f5d7c, [0.45, 7.78, 0.3]);
  for (const [dx, dz] of [[-0.09, -0.09], [0.09, -0.09], [-0.09, 0.09], [0.09, 0.09]]) tb.add(cyl(0.008, 2.0, 6), 'steel', 0x3a3d3f, [dx, 6.6, dz]);
  tb.add(box(0.3, 0.36, 0.26, 0.05), 'enamel', YELLOW, [0, 5.5, 0]); tb.add(new THREE.TorusGeometry(0.11, 0.032, 10, 20, 4.6), 'steel', 0x8a9094, [0, 5.18, 0], [0, 0, -0.8]); tb.build(trolley);
  crane.add(trolley); group.add(crane);

  // ---- світло ----
  scene.background = new THREE.Color(0x0d1113); scene.fog = new THREE.Fog(0x1a2023, 14, 46);
  const hemi = new THREE.HemisphereLight(0xb9cdd6, 0x40362c, 0.5); group.add(hemi);
  const sun = new THREE.DirectionalLight(0xfff0d8, 1.5); sun.position.set(3.4, 14, 5); sun.target.position.set(0, 0, 0); group.add(sun, sun.target);
  if (quality.shadows) { sun.castShadow = true; sun.shadow.mapSize.setScalar(Math.max(1024, quality.shadowMap)); Object.assign(sun.shadow.camera, { left: -7, right: 7, top: 7, bottom: -7, near: 1, far: 24 }); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02; }
  // промислові світильники: корпус, сяйний диск; справжніх джерел лише два – вони йдуть за гравцем
  const lb = new Batch(kit), lampPos = []; for (const x of [-5.4, 5.4]) for (let z = -9; z <= 15; z += 6) { lampPos.push([x, z]); lb.add(cylC(0.27, 0.16, 24), 'enamel', 0x39464a, [x, 6.02, z]); lb.add(cyl(0.012, 1.3, 6), 'steel', 0x333, [x, 6.7, z]); lb.add(cyl(0.3, 0.12, 24, 0.24), 'enamel', 0x39464a, [x, 5.9, z]); }
  lb.build(group, { cast: false });
  const discs = new THREE.InstancedMesh(keep(new THREE.CircleGeometry(0.25, 24)), keep(new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 2.7, 2.0) })), lampPos.length); lampPos.forEach(([x, z], i) => discs.setMatrixAt(i, M4.makeRotationX(Math.PI / 2).setPosition(x, 5.83, z))); group.add(discs);
  const spots = [0].map(() => { const s = new THREE.SpotLight(0xffe2b8, 58, 15, 1.05, 0.8, 1.7); s.position.set(0, 5.8, 0); group.add(s, s.target); return s; });

  // промені з ліхтаря й порошинки
  const ray = keep(canvasTexture(128, 256, (x, w, h) => { const g = x.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(210,228,235,.55)'); g.addColorStop(1, 'rgba(210,228,235,0)'); x.fillStyle = g; x.fillRect(0, 0, w, h); x.globalCompositeOperation = 'destination-in'; const e = x.createLinearGradient(0, 0, w, 0); e.addColorStop(0, 'rgba(0,0,0,0)'); e.addColorStop(0.5, '#000'); e.addColorStop(1, 'rgba(0,0,0,0)'); x.fillStyle = e; x.fillRect(0, 0, w, h); }));
  const rayM = keep(new THREE.MeshBasicMaterial({ map: ray, transparent: true, opacity: 0.1, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false })), rays = new THREE.InstancedMesh(keep(new THREE.PlaneGeometry(3.6, 9.4)), rayM, 10);
  for (let i = 0; i < 10; i++) rays.setMatrixAt(i, M4.makeRotationFromEuler(new THREE.Euler(0, 0.25 * Math.sin(i * 5), 0.22)).setPosition(-0.9 + 0.6 * Math.sin(i * 3), 4.8, -11 + i * 2.8));
  rays.renderOrder = 4; group.add(rays);
  const Dn = quality.id === 'low' ? 80 : 260, dp = new Float32Array(Dn * 3); for (let i = 0; i < Dn; i++) { dp[i * 3] = (Math.random() - 0.5) * 9; dp[i * 3 + 1] = Math.random() * 6; dp[i * 3 + 2] = (Math.random() - 0.5) * 30; }
  const dg = keep(new THREE.BufferGeometry()); dg.setAttribute('position', new THREE.BufferAttribute(dp, 3)); const motes = new THREE.Points(dg, keep(new THREE.PointsMaterial({ size: 0.014, color: 0xcfd8d6, transparent: true, opacity: 0.4, depthWrite: false }))); group.add(motes);

  // розмітка власного цеху фарбою, трохи стерта; малюємо, лише коли знадобиться
  const PX = 280, YEL = '#e2ab09';
  function paint(W, D, draw, x, z, turn, up) {
    const tex = keep(canvasTexture(W * PX, D * PX, (c, w, h) => {
      c.strokeStyle = c.fillStyle = YEL; c.lineWidth = 0.1 * PX; draw(c, w, h, 0.05 * PX);
      c.globalCompositeOperation = 'destination-out'; for (let i = 0; i < 230 * W * D; i++) { c.globalAlpha = Math.abs(Math.sin(i * 12.9)) * 0.55; c.beginPath(); c.arc(Math.abs(Math.sin(i * 78.2)) * w, Math.abs(Math.sin(i * 37.7)) * h, 1 + Math.abs(Math.sin(i * 3.1)) * 5, 0, 7); c.fill(); }
    }));
    const m = new THREE.Mesh(keep(new THREE.PlaneGeometry(W, D)), keep(new THREE.MeshStandardMaterial({ map: tex, transparent: true, roughness: 0.6, polygonOffset: true, polygonOffsetFactor: -2 - up }))); m.rotation.set(-Math.PI / 2, 0, turn); m.position.set(x, 0.004 + 0.001 * up, z); m.receiveShadow = true; group.add(m); return m;
  }
  // вільне місце: рамка й напис, як для майбутнього обладнання
  let plot = null, zoneM = null; const PLOT = T('ПРЕС', 'PRESS', 'PRESSE');
  function free(on) {
    if (plot) plot.visible = on; if (plot || !on) return;
    plot = paint(3.7, 3.1, (x, w, h, e) => {
      x.setLineDash([0.5 * PX, 0.22 * PX]); x.lineDashOffset = 0.25 * PX; x.strokeRect(e, e, w - 2 * e, h - 2 * e); x.setLineDash([]);
      for (const [a, b, p, q] of [[e, e, 1, 1], [w - e, e, -1, 1], [e, h - e, 1, -1], [w - e, h - e, -1, -1]]) { x.beginPath(); x.moveTo(a + p * 0.55 * PX, b); x.lineTo(a, b); x.lineTo(a, b + q * 0.55 * PX); x.stroke(); }
      x.textAlign = 'center'; x.textBaseline = 'middle'; x.font = `700 ${0.62 * PX}px "Helvetica Neue",Arial,sans-serif`; x.fillText(L(PLOT), w / 2, h / 2, w * 0.8);
    }, -5.6, 2.6, Math.PI / 2, 0);
  }
  /** Небезпечна зона робота: суцільна рамка на підлозі. b – межа { x, z, hx, hz } або нічого */
  function zone(b) { if (zoneM) zoneM.visible = !!b; if (!zoneM && b) zoneM = paint(2 * b.hx, 2 * b.hz, (x, w, h, e) => x.strokeRect(e, e, w - 2 * e, h - 2 * e), b.x, b.z, 0, 1); }

  let t = 0;
  return {
    group, sun, spots, lampPos, free, zone,
    /** Декоративний гідропрес у глибині: у власному цеху чужого обладнання немає */
    bare(on) { for (const [g, n] of props) g.setDrawRange(0, on ? n : Infinity); },
    update(dt, focus) {
      t += dt;
      crane.position.z = -3 + 5.5 * Math.sin(t * 0.045); trolley.position.x = 3.2 * Math.sin(t * 0.06 + 1);
      for (let i = 0; i < Dn; i++) { dp[i * 3 + 1] -= dt * 0.03; dp[i * 3] += dt * 0.04 * Math.sin(t * 0.3 + i); if (dp[i * 3 + 1] < 0) dp[i * 3 + 1] = 6; } dg.attributes.position.needsUpdate = true;
      // тінь і два світильники тримаються біля гравця
      const fx = Math.round(focus.x * 2) / 2, fz = Math.round(focus.z * 2) / 2; sun.target.position.set(fx, 0, fz); sun.position.set(fx + 3.4, 14, fz + 5);
      const s = spots[0], k = 1 - Math.exp(-3 * dt), lx = Math.max(-5.4, Math.min(5.4, focus.x * 1.25)); s.position.x += (lx - s.position.x) * k; s.position.z += (focus.z + 0.6 - s.position.z) * k; s.target.position.set(s.position.x * 0.92, 0, s.position.z - 0.4);
    },
    dispose() { own.forEach(o => o.dispose?.()); group.traverse(o => { if (o.isMesh && !own.includes(o.geometry)) o.geometry.dispose(); }); scene.remove(group); }
  };
}

/** Оточення для відблисків: темний цех, світлий ліхтар угорі, вікна з боків, тепле зарево печі */
export function createEnvironment(renderer) {
  const s = new THREE.Scene(), geo = new THREE.BoxGeometry(1, 1, 1), mats = [];
  const add = (r, g, b, w, h, d, x, y, z, side = THREE.FrontSide) => { const m = new THREE.MeshBasicMaterial({ color: new THREE.Color(r, g, b), side }); mats.push(m); const o = new THREE.Mesh(geo, m); o.scale.set(w, h, d); o.position.set(x, y, z); s.add(o); };
  add(0.05, 0.055, 0.06, 20, 9, 34, 0, 3, 0, THREE.BackSide); add(0.09, 0.08, 0.07, 19, 0.1, 33, 0, -1.4, 0);
  add(9, 10, 11, 3, 0.1, 30, 0, 7.2, 0); for (const x of [-9.7, 9.7]) for (let z = -12; z <= 12; z += 6) add(2.2, 2.6, 2.9, 0.1, 3, 4.6, x, 3.8, z);
  for (const x of [-5.4, 5.4]) for (let z = -12; z <= 12; z += 6) add(14, 11, 7, 0.6, 0.1, 0.6, x, 5, z);
  add(6, 1.9, 0.3, 0.2, 1, 1.6, -8, 0, 6);
  const pm = new THREE.PMREMGenerator(renderer), rt = pm.fromScene(s, 0.02, 0.1, 60); pm.dispose(); geo.dispose(); mats.forEach(m => m.dispose());
  return rt;
}
