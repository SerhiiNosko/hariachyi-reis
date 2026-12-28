import test from 'node:test'; import assert from 'node:assert/strict';
import { build, buildYard, createMill, solids, STAGES, RADIUS } from '../src/story/mill.js';
const tris = g => g.attributes.position.count / 3, sound = (g, tag) => { for (const k of ['position', 'normal', 'color', 'glow']) assert.ok(g.attributes[k] && g.attributes[k].array.every(Number.isFinite), `${tag} ${k}`); const n = g.attributes.normal; for (let i = 0; i < n.count; i += 7) assert.ok(Math.abs(Math.hypot(n.getX(i), n.getY(i), n.getZ(i)) - 1) < 1e-3, tag + ' нормаль'); };

test('шість станів: вершини справні, у межах майданчика й бюджету', () => {
  for (let s = 0; s < STAGES; s++) { const hi = build(s, 'hi'), lo = build(s, 'lo'); for (const [g, d] of [[hi, 'hi'], [lo, 'lo']]) { sound(g, `${s} ${d}`); const b = g.boundingBox; assert.ok(Math.max(-b.min.x, b.max.x, -b.min.z, b.max.z) <= RADIUS, `${s} ${d} ширина`); assert.ok(b.min.y > -0.3); } assert.ok(tris(hi) <= 12000, `${s}: ${tris(hi)}`); assert.ok(tris(lo) < 1800 && tris(lo) < tris(hi) * 0.6, `${s} lo ${tris(lo)}/${tris(hi)}`); assert.ok(Math.abs(hi.boundingBox.max.y - lo.boundingBox.max.y) < 0.6, `${s}: висота hi/lo`); }
});
test('вітряк росте зі стану в стан, вікна світяться лише в обшитій вежі', () => {
  const h = Array.from({ length: STAGES }, (_, s) => build(s).boundingBox.max.y); assert.ok(h[0] < 1.6 && h[1] < 2, h.join()); assert.ok(h[2] > 3 && h[2] < 5); assert.ok(h[3] > 9.5 && h[4] >= 9.7 && h[5] > 12.5 && h[5] < 14.5, h.join());
  for (let s = 0; s < STAGES; s++) assert.equal(build(s).attributes.glow.array.some(v => v > 0), s >= 4, 'вікна ' + s);
});
test('нормалі обшивки й шатра дивляться назовні', () => {
  const g = build(5, 'lo'), p = g.attributes.position.array, n = g.attributes.normal.array; let all = 0;
  for (let i = 0; i < p.length; i += 9) {
    const q = [0, 1, 2].map(k => (p[i + k] + p[i + 3 + k] + p[i + 6 + k]) / 3), e = [0, 1, 2].map(k => p[i + 3 + k] - p[i + k]), f = [0, 1, 2].map(k => p[i + 6 + k] - p[i + k]), area = Math.hypot(e[1] * f[2] - e[2] * f[1], e[2] * f[0] - e[0] * f[2], e[0] * f[1] - e[1] * f[0]) / 2;
    if (area < (q[1] < 9.8 ? 0.8 : 0.3) || q[1] < 1 || q[1] > 12 || Math.hypot(q[0], q[2]) > 4) continue; const side = n[i] * q[0] + n[i + 2] * q[2]; if (Math.abs(n[i + 1]) > 0.9) continue; all++; assert.ok(side > 0, `${q.map(v => v.toFixed(1))}: ${side.toFixed(2)}`);
  }
  assert.ok(all >= 100, String(all));
});
test('createMill: стан міняється без зайвих перебудов, здалеку – проста модель', () => {
  const m = createMill({ stage: 2 }), [hi, lo] = m.object3D.children, g = hi.geometry; assert.equal(m.set(2), false); assert.equal(hi.geometry, g); assert.equal(m.set(9), true); assert.equal(m.stage, 5); m.update({ x: 0, z: 50 }); assert.ok(hi.visible && !lo.visible); m.update({ x: 0, z: 900 }); assert.ok(!hi.visible && lo.visible);
  for (let s = 0; s < STAGES; s++) for (const q of solids(s)) assert.ok(Math.abs(q.x) + q.hw <= RADIUS && Math.abs(q.z) + q.hl <= RADIUS); m.dispose();
});
test('стелаж і стіл для двору кузні', () => { for (const k of ['rack', 'table']) { const g = buildYard(k); sound(g, k); assert.ok(tris(g) < 2500, k + tris(g)); assert.ok(g.boundingBox.max.y < 2 && g.boundingBox.max.x < 1.3); } });
