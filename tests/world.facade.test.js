import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { Facade, K, WIN, wall } from '../src/world/facade.js';
import { createCity } from '../src/world/city.js';
import { INFO, build, inside, windows } from '../src/world/landmarks/derzhprom.js';
import data, * as all from '../src/world/landmarks/data/derzhprom.js';

const D = data ?? Object.values(all)[0];
/** Площа граней виду kind з нормаллю, близькою до n */
const area = (g, kinds, n, ok = () => true) => { const p = g.attributes.position.array, k = g.attributes.aK.array, q = g.attributes.normal.array, ix = g.index.array; let S = 0; for (let i = 0; i < ix.length; i += 3) { const [a, b, c] = [ix[i], ix[i + 1], ix[i + 2]]; if (!kinds.includes(k[4 * a]) || (n && (q[4 * a] * n[0] + q[4 * a + 1] * n[1] + q[4 * a + 2] * n[2]) / 127 < 0.98) || !ok(p, a, b, c)) continue; const u = [0, 1, 2].map(t => p[3 * b + t] - p[3 * a + t]), v = [0, 1, 2].map(t => p[3 * c + t] - p[3 * a + t]); S += Math.hypot(u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]) / 2; } return S; };

test('стіна покриває всю площу за будь-якої відмітки низу: глуха й з вікнами', () => {
  for (const z0 of [0, -2.2, 52.42727, 41.6666667, 12.3456]) for (const holes of [[], [{ s: 2, z: z0 + 1.2, w: 2.7, h: 3, k: [3, 2, 110] }, { s: 4.95, z: z0 + 1.2, w: 2.7, h: 3, k: [3, 2, 110] }]]) {
    const F = new Facade(); wall(F, [0, 0], [10, 0], z0, z0 + 5.6, holes, { col: '#ffffff' }); const S = area(F.geometry(), [K.plaster], [0, 0, 1]), want = 56 - holes.length * 2.7 * 3; assert.ok(Math.abs(S - want) < 0.5, `низ ${z0}, вікон ${holes.length}: ${S.toFixed(2)} замість ${want}`);
  }
});

test('Держпром: габарити й кількість вікон – як у моделі користувача', () => {
  const list = windows(), g = build('hi'), b = g.boundingBox; assert.equal(list.length, D.total.windows + D.total.strips); assert.equal(D.total.volumes, 52); assert.equal(D.total.bridges, 6);
  const P = D.vol.flatMap(v => v[4]), xs = P.filter((_, i) => i % 2 === 0), ys = P.filter((_, i) => i % 2), w = Math.max(...xs) - Math.min(...xs);
  assert.ok(Math.abs(b.max.x - b.min.x - w) < 0.6, 'довжина'); assert.ok(Math.abs(b.max.z - Math.max(...ys)) < 0.6, 'глибина'); assert.ok(Math.abs(b.max.y - D.mast.antenna[1]) < 0.3, 'висота щогли');
  assert.ok(g.index.count / 3 < 160000 && build('lo').index.count / 3 < 6000); assert.ok(INFO);
});

test('Держпром: жодна верхівка не висить без стіни', () => {
  const g = build('hi'), p = g.attributes.position.array, k = g.attributes.aK.array;
  for (const v of D.vol) { const Q = []; for (let i = 0; i < v[4].length; i += 2) Q.push([v[4][i], v[4][i + 1]]); const z1 = v[2];
    Q.forEach((a, i) => { const c = Q[(i + 1) % Q.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L < 0.5) return; const n = [(c[1] - a[1]) / L, -(c[0] - a[0]) / L], m = [(a[0] + c[0]) / 2 + n[0] * 0.3, (a[1] + c[1]) / 2 + n[1] * 0.3]; if (D.vol.concat(D.bridge).some(q => q !== v && q[1] < z1 - 0.1 && q[2] > z1 - 0.1 && inside(m[0], m[1], q[4].reduce((r, x, j, A) => (j % 2 ? r : [...r, [x, A[j + 1]]]), [])))) return;
      let ok = false; for (let q = 0; q < p.length / 3 && !ok; q++) if (k[4 * q] === K.plaster && Math.abs(p[3 * q + 1] - z1) < 0.02) { const x = -p[3 * q], y = p[3 * q + 2], t = ((x - a[0]) * (c[0] - a[0]) + (y - a[1]) * (c[1] - a[1])) / L; ok = t > -0.05 && t < L + 0.05 && Math.abs((x - a[0]) * n[0] + (y - a[1]) * n[1]) < 0.02; } assert.ok(ok, `${v[0]}, ребро ${i}: немає стіни під парапетом`); }); }
});

test('міські будинки: кожна стіна з вікнами має крок і ширину, що влазять у байт ознаки', () => {
  const C = createCity(), kinds = [K.wall, K.brickwall]; let walls = 0; for (let i = 0; i < 300; i++) C.house((i % 20) * 90, (i / 20 | 0) * 90, i * 0.7, 38 + (i % 4) * 8, 14, 4 + i % 3, 0, 0.5, i % 3, i * 31 + 7);
  C.meshes({ add(m) { const k = m.geometry.attributes.aK.array; for (let q = 0; q < k.length; q += 4) if (kinds.includes(k[q])) { walls++; const [w, pt] = [k[q + 1] / WIN, k[q + 2] / WIN]; assert.ok(w > 1.2 && w < 2.6 && pt > w + 0.4 && pt < 3.6, `вікно ${w}, крок ${pt}`); } } }, null); assert.ok(walls > 3000);
});
