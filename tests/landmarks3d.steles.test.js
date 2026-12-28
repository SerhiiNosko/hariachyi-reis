// Стели, арка й хрест моделяра Б (dev/landmarks3d): імпорт, межі, рамка на землі, перешкоди, написи дослівно.
import test from 'node:test';
import assert from 'node:assert/strict';
import { statSync } from 'node:fs';
const DIR = new URL('../src/world/landmarks/', import.meta.url);
const TEXT = { petrykivka_arch: ['ПЕТРИКІВКА'], tsarychanka_stele: ['ЦАРИЧАНКА', '1604'], berestyn_stele: ['БЕРЕСТИН'], kharkiv_stele: ['ХАРКІВ'], poltava_panel: ['ПОЛТАВА'], cossack_cross: [] };
const cross = (P, i) => { const p = i.map(k => [P.getX(k), P.getY(k), P.getZ(k)]), a = p[1].map((v, k) => v - p[0][k]), b = p[2].map((v, k) => v - p[0][k]); return [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]]; };

for (const [id, words] of Object.entries(TEXT)) {
  const url = new URL(id + '.js', DIR), mod = await import(url);
  test(`${id}: опис, розмір файлу, написи`, () => {
    assert.equal(mod.INFO.id, id); for (const l of ['uk', 'en', 'de']) assert.ok(mod.INFO.name[l]);
    const kb = statSync(url).size / 1024; assert.ok(kb <= 25, kb.toFixed(1) + ' КБ'); assert.deepEqual(mod.INFO.labels.map(l => l.text), words);
  });
  for (const [lod, max] of [['hi', 3000], ['lo', 400]]) test(`${id} ${lod}: межі, рамка й цілісність`, () => {
    const g = mod.build(lod), P = g.attributes.position, idx = g.index.array, tris = idx.length / 3; assert.ok(tris > 50 && tris <= max, tris + ' трикутників');
    assert.equal(new Set(idx).size, P.count, 'кожна вершина в роботі: інакше потік індексів збито'); assert.ok(P.array.every(Number.isFinite));
    g.computeBoundingBox(); const b = g.boundingBox, [w, d] = mod.INFO.footprint; assert.ok(b.min.y <= 0.01 && b.min.y >= -1, 'низ на землі або трохи в ній: ' + b.min.y); assert.ok(b.max.y > 3 && b.max.y < 7, 'висота ' + b.max.y);
    assert.ok(b.max.x - b.min.x <= w + 1.6 && b.max.z - b.min.z <= d + 1.6, 'обриси lo і hi близькі'); assert.ok(Math.abs(b.max.x + b.min.x) < 1 && Math.abs(b.max.z + b.min.z) < 1.5, 'середина в нулі');
  });
  test(`${id}: перешкоди є і лежать під спорудою`, () => {
    const s = mod.solids(), [w, d] = mod.INFO.footprint; assert.ok(s.length > 0);
    for (const q of s) { for (const k of ['x', 'z', 'hw', 'hl', 'a']) assert.ok(Number.isFinite(q[k]), k); assert.ok(q.hw > 0.2 && q.hl > 0.2); assert.ok(Math.abs(q.x) + q.hw <= w / 2 + 0.1 && Math.abs(q.z) + q.hl <= d / 2 + 0.1, 'не ширше за споруду'); }
  });
  for (const l of mod.INFO.labels) for (const lod of ['hi', 'lo']) test(`${id} ${lod}: «${l.text}» лежить на плиті, контрастно`, () => {
    // під середньою смугою напису має бути лице плити: 1…12 см позаду нього, повернуте до водія, і нічого ближче
    const g = mod.build(lod), P = g.attributes.position, C = g.attributes.color, idx = g.index.array, lum = (r, v, b) => 0.2126 * r + 0.7152 * v + 0.0722 * b, hex = parseInt(l.color.slice(1), 16), f = v => ((v / 255 + 0.055) / 1.055) ** 2.4, ink = lum(f(hex >> 16), f(hex >> 8 & 255), f(hex & 255));
    for (const fx of [-0.42, -0.2, 0, 0.2, 0.42]) for (const fy of [-0.25, 0, 0.25]) {
      const x = l.x + fx * l.w, y = l.y + fy * l.h; let z = Infinity, back = 0;
      for (let t = 0; t < idx.length; t += 3) { const i = [idx[t], idx[t + 1], idx[t + 2]], n = cross(P, i); if (n[2] >= -1e-9) continue; const [A, B, D] = i.map(k => [P.getX(k), P.getY(k)]), s = (p, q) => (q[0] - p[0]) * (y - p[1]) - (q[1] - p[1]) * (x - p[0]), k = [s(B, D), s(D, A), s(A, B)], sum = k[0] + k[1] + k[2]; if (k.some(v => v / sum < 0)) continue; const w = k.map(v => v / sum), zz = w.reduce((a, v, j) => a + v * P.getZ(i[j]), 0); if (zz < z) { z = zz; back = w.reduce((a, v, j) => a + v * lum(C.getX(i[j]), C.getY(i[j]), C.getZ(i[j])), 0); } }
      assert.ok(z - l.z > 0.01 && z - l.z < 0.13, `(${fx}; ${fy}): лице на ${z.toFixed(2)}, напис на ${l.z}`); const [a, b] = [ink, back].sort((p, q) => q - p); assert.ok((a + 0.05) / (b + 0.05) >= 3, `контраст ${((a + 0.05) / (b + 0.05)).toFixed(1)}`);
    }
  });
}
test('на хресті написів немає', async () => assert.equal((await import(new URL('cossack_cross.js', DIR))).INFO.labels.length, 0));
