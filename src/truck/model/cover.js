// Тент напівпричепа: брезент на дугах. Одна сітка, один матеріал. Розтягується від передньої стінки назад, як зсувний дах.
import * as THREE from 'three';
import { DIM } from '../config.js';
import { Kit, snowy, canvasTexture, rng } from './kit.js';

const T = DIM.tr, F = T.floorY, LEN = T.front + T.rear + 0.085, BOWS = 8, HEM = 0.46, TIME = 0.8, CLOTH = 0x8f8160, ROPE = 0xd8d0b8;
const HALF = [[1.312, HEM], [1.312, 0.95], [1.312, 1.40], [1.285, 1.60], [1.08, 1.70], [0.6, 1.80], [0, 1.87]];
const hash = n => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };
/** Плавний одновимірний шум −1…1. */
const noise = x => { const i = Math.floor(x), f = x - i, u = f * f * (3 - 2 * f); return (hash(i) * (1 - u) + hash(i + 1) * u) * 2 - 1; };

/** Сітка з рядків точок; грані дивляться вбік (рядок × стовпець). */
function grid(rows, colorAt, uvAt, flip = false) {
  const n = rows[0].length, pos = [], col = [], uv = [], idx = [], c = new THREE.Color();
  rows.forEach((r, i) => r.forEach((p, j) => { pos.push(...p); c.setScalar(colorAt(i, j)); col.push(c.r, c.g, c.b); uv.push(...uvAt(i, j)); if (i && j) { const a = (i - 1) * n + j - 1, b = a + 1, d = a + n, e = d + 1; flip ? idx.push(a, d, b, b, d, e) : idx.push(a, b, d, b, e, d); } }));
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g;
}
/** Карта висот: м'які заломи, без дрібного плетива: здалеку воно дає муар. */
const clothBump = () => canvasTexture(512, 512, (c, w) => {
  const r = rng(31); c.fillStyle = '#808080'; c.fillRect(0, 0, w, w); c.filter = 'blur(9px)';
  for (let i = 0; i < 40; i++) { const x = r() * w, y = r() * w, a = (r() - 0.5) * 0.9 + (r() < 0.8 ? Math.PI / 2 : 0), l = 60 + r() * 190, v = r() < 0.5 ? 255 : 0; c.strokeStyle = `rgba(${v},${v},${v},${0.10 + r() * 0.16})`; c.lineWidth = 9 + r() * 20; for (const ox of [-w, 0, w]) for (const oy of [-w, 0, w]) { c.beginPath(); c.moveTo(x + ox, y + oy); c.quadraticCurveTo(x + ox + Math.cos(a) * l * 0.5 + 14, y + oy + Math.sin(a) * l * 0.5, x + ox + Math.cos(a) * l, y + oy + Math.sin(a) * l); c.stroke(); } }
  c.filter = 'none';
});

export function createCover(mats, quality, parent) {
  const hi = quality.id === 'high', low = quality.id === 'low', nz = hi ? 160 : low ? 32 : 80, nu = hi ? 44 : low ? 16 : 24, kit = new Kit(!hi), PI = Math.PI;
  const bump = low ? null : clothBump(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.93, metalness: 0, bumpMap: bump, bumpScale: 3.5 }); mats.all.tarp = snowy(mat, mats.U, 'tarp', low);
  const curve = new THREE.CatmullRomCurve3([...HALF.map(([x, y]) => new THREE.Vector3(-x, y, 0)), ...HALF.slice(0, -1).reverse().map(([x, y]) => new THREE.Vector3(x, y, 0))], false, 'centripetal'), total = curve.getLength(), at = curve.getSpacedPoints(nu), fine = curve.getSpacedPoints(400).slice(200);
  const roofY = x => { const a = Math.abs(x); for (let i = 1; i < fine.length; i++) if (fine[i].x >= a) { const p = fine[i - 1], q = fine[i]; return p.y + (q.y - p.y) * (a - p.x) / Math.max(1e-6, q.x - p.x); } return HALF[2][1]; };
  // полотнище: між дугами провисає, на боках – вертикальні складки, низ підтягнутий мотузкою до гаків
  const rows = [], shade = [];
  for (let i = 0; i <= nz; i++) {
    const z = LEN * i / nz, b = z / LEN * BOWS, f = b - Math.floor(b), sag = 4 * f * (1 - f), edge = Math.min(1, Math.min(z, LEN - z) / 0.25), row = [], sh = [];
    for (let j = 0; j <= nu; j++) {
      const p = at[j], u = j / nu, side = Math.max(0, Math.min(1, (1.45 - p.y) / 0.5)), t = curve.getTangentAt(u), nx = -t.y, ny = t.x;          // зовнішня нормаль профілю
      const fold = noise(z * 2.6 + (p.x < 0 ? 40 : 0) + side * noise(z * 0.9) * 0.4) * 0.5 + noise(z * 5.3 + p.y * 1.3) * 0.28, pull = noise((z + (1.87 - p.y) * 0.6 * (f < 0.5 ? 1 : -1)) * 3.1 + 9) * sag;
      const d = edge * (-(0.075 * (1 - side) + 0.022 * side) * sag + side * 0.020 * fold + (1 - side) * 0.012 * pull), tie = z / LEN * 16, hem = side * Math.max(0, 1 - (p.y - HEM) / 0.35);
      row.push([p.x + nx * d, F + p.y + ny * d + hem * 0.045 * Math.sin(PI * (tie - Math.floor(tie))), z]);
      sh.push((0.86 + 0.14 * Math.min(1, (p.y - HEM) / 0.6)) * (1 + 6 * d * side) * (f < 0.03 || f > 0.97 ? 1.07 : 1) * (p.y < HEM + 0.07 ? 0.72 : 1));
    } rows.push(row); shade.push(sh);
  }
  kit.add('tarp', grid(rows, (i, j) => shade[i][j], (i, j) => [LEN * i / nz * 0.55, j / nu * total * 0.55], true), CLOTH, { uv: 'keep' });
  // торці: задня завіса до борту, передня – поверх стінки
  const nx = hi ? 40 : low ? 12 : 22, wall = (z, y0, m, amp) => {
    const R = [], ny = low ? 2 : 6; for (let j = 0; j <= ny; j++) R.push(Array.from({ length: nx + 1 }, (_, i) => { const x = -1.31 + 2.62 * i / nx, top = roofY(x) + 0.004, v = j / ny, y = y0 + (top - y0) * v; return [x, F + y, z + m * amp * (1 - v * 0.7) * (noise(x * 6.5 + 70) + 0.5 * noise(x * 13)) * (Math.abs(x) > 1.3 ? 0 : 1)]; }));
    if (m < 0) for (const r of R) r.reverse(); return grid(R, (j, i) => (j ? 0.93 : 0.72) * (1 + 0.07 * noise(i * 1.7)), (j, i) => [i / nx * 1.44, j / ny * 0.75]);
  };
  kit.add('tarp', wall(LEN, HEM, 1, 0.028), CLOTH, { uv: 'keep' }); kit.add('tarp', wall(0, 1.12, -1, 0.012), CLOTH, { uv: 'keep' });
  // мотузка зигзагом від люверсів до гаків на обв'язці
  if (!low) for (const m of [-1, 1]) { const pts = []; for (let i = 0; i <= 32; i++) pts.push([m * 1.318, F + (i & 1 ? -0.02 : HEM + 0.035), 0.05 + (LEN - 0.1) * i / 32]); kit.tube('tarp', ROPE, pts, 0.007, { n: 64, seg: 5, tension: 0 }); }
  const group = new THREE.Group(); group.name = 'cover'; group.position.z = -T.front - 0.045; parent.add(group); const mesh = kit.build(group, mats.all, { cast: ['tarp'] }).tarp; mesh.frustumCulled = false;
  let on = false, p = 0, warm = 2; group.scale.z = 0.001;
  return {
    set(v) { on = !!v; },
    /** Частка натягнутого тента 0…1. */
    get amount() { return p; },
    update(dt, wet) {
      p = Math.max(0, Math.min(1, p + (on ? dt : -dt) / TIME)); const e = p * p * (3 - 2 * p); group.scale.z = Math.max(0.001, e);
      group.visible = p > 0 || warm > 0; if (warm > 0) warm--;                // два перші кадри – щоб шейдер зібрався наперед, а не під час їзди
      mat.roughness = 0.93 - 0.42 * wet; mat.color.setScalar(1 - 0.3 * wet);
    },
    dispose() { bump?.dispose(); mat.dispose(); parent.remove(group); mesh.geometry.dispose(); }
  };
}
