// Споруди з Blender (dev/landmarks3d): межі, розмір файлу, справність геометрії. Нові файли тест знаходить сам – за рядком «Згенеровано з dev/landmarks3d».
import test from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync } from 'node:fs';
const DIR = new URL('../src/world/landmarks/', import.meta.url), files = readdirSync(DIR).filter(f => f.endsWith('.js') && readFileSync(new URL(f, DIR), 'utf8').startsWith('// Згенеровано з dev/landmarks3d'));
const BIG = new Set([]);                                            // великі храми: ≤ 6000 трикутників і ≤ 50 КБ

test('перші дві споруди є', () => { for (const id of ['kharkiv_thermometer', 'dnipro_circus']) assert.ok(files.includes(id + '.js'), id); });

for (const f of files) {
  const id = f.replace('.js', ''), mod = await import(new URL(f, DIR)), big = BIG.has(id);
  test(`${id}: опис і розмір файлу`, () => {
    assert.equal(mod.INFO.id, id); for (const l of ['uk', 'en', 'de']) assert.ok(mod.INFO.name[l], 'назва ' + l);
    const kb = statSync(new URL(f, DIR)).size / 1024; assert.ok(kb <= (big ? 50 : 25), kb.toFixed(1) + ' КБ');
    for (const l of mod.INFO.labels) { assert.equal(typeof l.text, 'string'); for (const k of ['x', 'y', 'z', 'w', 'h']) assert.ok(Number.isFinite(l[k]), k); assert.match(l.color, /^#[0-9a-f]{6}$/i); }
  });
  for (const lod of ['hi', 'lo']) test(`${id} ${lod}: геометрія`, () => {
    const g = mod.build(lod), n = g.attributes.position.count, tris = g.index.count / 3, { position: P, normal: N, color: C, glow: G } = g.attributes; assert.ok(tris <= (lod === 'lo' ? 400 : big ? 6000 : 3000), tris + ' трикутників'); assert.ok(tris > 10, 'порожня модель');
    for (const a of [P, N, C, G]) { assert.equal(a.count, n); assert.ok(a.array.every(Number.isFinite), 'NaN'); } assert.ok(C.array.every(v => v >= 0 && v <= 1)); assert.ok(G.array.every(v => v >= 0 && v <= 1)); assert.ok(g.index.array.every(i => i < n));
    for (let i = 0; i < n; i++) assert.ok(Math.abs(Math.hypot(N.getX(i), N.getY(i), N.getZ(i)) - 1) < 1e-3, 'нормаль');
    g.computeBoundingBox(); const b = g.boundingBox, [w, d] = mod.INFO.footprint, e = lod === 'lo' ? 1.8 : 0.8; assert.ok(b.min.y <= 0.01 && b.min.y >= -2, `низ ${b.min.y.toFixed(2)}`);
    assert.ok(Math.abs(b.max.y - mod.INFO.height) < 0.4, 'висота'); assert.ok(Math.abs(b.max.x - b.min.x - w) < e && Math.abs(b.max.z - b.min.z - d) < e, 'обриси'); assert.ok(Math.abs(b.max.x + b.min.x) < w * 0.1 + 1 && Math.abs(b.max.z + b.min.z) < w * 0.25 + 1, 'початок координат посередині');
    // грані вивернуті назовні: обхід трикутника згоден із нормаллю
    let bad = 0; const v = [0, 1, 2].map(() => [0, 0, 0]); for (let t = 0; t < tris; t++) { const q = [0, 1, 2].map(k => g.index.array[3 * t + k]); q.forEach((i, k) => { v[k] = [P.getX(i), P.getY(i), P.getZ(i)]; }); const e = [0, 1, 2].map(k => v[1][k] - v[0][k]), h = [0, 1, 2].map(k => v[2][k] - v[0][k]), c = [e[1] * h[2] - e[2] * h[1], e[2] * h[0] - e[0] * h[2], e[0] * h[1] - e[1] * h[0]]; if (c[0] * N.getX(q[0]) + c[1] * N.getY(q[0]) + c[2] * N.getZ(q[0]) <= 0) bad++; } assert.ok(bad <= tris * 0.01, bad + ' вивернутих');
  });
  test(`${id}: фасад у −Z, перешкоди в межах споруди`, () => {
    // спереду (із −Z) має бути не менше деталей і світла, ніж ззаду
    const g = mod.build('hi'), { normal: N, position: P, glow: G } = g.attributes; let front = 0, back = 0; for (let i = 0; i < N.count; i++) { const k = 1 + 4 * G.getX(i); if (N.getZ(i) < -0.5) front += k; else if (N.getZ(i) > 0.5) back += k; } assert.ok(front > back, `${front.toFixed(0)} проти ${back.toFixed(0)}`);
    for (const l of mod.INFO.labels) { assert.ok(l.z < 0, 'напис спереду'); let z = 0; for (let i = 0; i < P.count; i++) if (Math.abs(P.getX(i) - l.x) < l.w / 2 && Math.abs(P.getY(i) - l.y) < l.h / 2 && P.getZ(i) < z) z = P.getZ(i); assert.ok(l.z < z + 0.12, `напис не втоплено: ${l.z} і ${z.toFixed(2)}`); }
g.computeBoundingBox(); const b = g.boundingBox; for (const s of mod.solids?.() ?? []) for (const [u, v] of [[1, 1], [1, -1], [-1, 1], [-1, -1]]) { const c = Math.cos(s.a), q = Math.sin(s.a), x = s.x + c * u * s.hw + q * v * s.hl, z = s.z - q * u * s.hw + c * v * s.hl; assert.ok(x > b.min.x - 0.5 && x < b.max.x + 0.5 && z > b.min.z - 0.5 && z < b.max.z + 0.5, `перешкода поза спорудою: ${x.toFixed(1)}, ${z.toFixed(1)}`); }
  });
}
