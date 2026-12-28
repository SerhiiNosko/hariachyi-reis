import test from 'node:test';
import assert from 'node:assert/strict';
import * as THREE from 'three';
import { Kit } from '../src/truck/model/kit.js';
import { buildCab, buildChassis } from '../src/truck/model/tractor.js';
import { buildTrailerBody } from '../src/truck/model/trailer.js';
import { createDamage } from '../src/truck/model/damage.js';
import { createDents } from '../src/truck/dents.js';

const mats = Object.fromEntries(['paint', 'plast', 'dark', 'metal', 'lamp', 'lens', 'chrome', 'decal', 'glass', 'wood'].map(k => [k, new THREE.MeshBasicMaterial()]));
const hit = (x, speed, part = 0, z = -5.1, dx = 0, dz = 1, half = 0.4) => ({ kind: 'building', target: null, speed, part, half, local: { x, z, dx, dz } });
function truck(hi = false) {
  const k = new Kit(!hi), make = f => { f(k, hi); return k.build(new THREE.Group(), mats); }, groups = [{ part: 0, meshes: make(buildCab) }, { part: 0, meshes: make(buildChassis) }, { part: 1, meshes: make(buildTrailerBody) }];
  return { groups, damage: createDamage({ groups, low: false }) };
}

test('удар змінює лише потрібну частину, а repair повертає ті самі початкові сітки', () => {
  const { damage } = truck(), base = damage.items.map(i => i.mesh.geometry), d = createDents(); d.hit(hit(0.9, 13)); damage.set(d, true);
  const bent = damage.items.filter(i => i.bent); assert.ok(bent.length > 5 && bent.every(i => i.part === 0));
  for (const { mesh, base: b, name } of bent) {
    const g = mesh.geometry, n = g.attributes.position.count; for (const k in g.attributes) { assert.equal(g.attributes[k].count, n, name + ' ' + k); for (const v of g.attributes[k].array) if (!Number.isFinite(v)) assert.fail(`${name}: ${k} не число`); }
    for (const i of g.index.array) if (i >= n) assert.fail('індекс поза межами'); const flat = m => { const q = m.attributes.normal.array, s = new Set(); for (const i of m.index.array) if (Math.hypot(q[i * 3], q[i * 3 + 1], q[i * 3 + 2]) < 0.2) s.add(i); return s.size; }; assert.ok(flat(g) <= flat(b), name + ': зіпсовані нормалі'); assert.ok(b !== g);
  }
  d.clear(); damage.set(d); damage.items.forEach((it, i) => assert.equal(it.mesh.geometry, base[i]));
});
test('робота розкладена на кадри й повторний однаковий стан нічого не перераховує', () => {
  const { damage } = truck(), d = createDents(); d.hit(hit(-0.9, 10)); damage.set(d); assert.ok(damage.busy); let n = 0; while (damage.busy && n++ < 200) damage.step(1 / 60); assert.ok(!damage.busy); const g = damage.items[0].mesh.geometry; damage.set(d); assert.ok(!damage.busy); assert.equal(damage.items[0].mesh.geometry, g);
});
test('на стику двох панелей немає щілини: спільне ребро ділиться однаково', () => {
  // два великі трикутники з різними вершинами на спільному ребрі
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-1.2, 0.2, -5, 1.2, 0.2, -5, 1.2, 1.6, -5, 1.2, 1.6, -5, -1.2, 1.6, -5, -1.2, 0.2, -5], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Array(6).fill([0, 0, -1]).flat(), 3)); g.setIndex([0, 1, 2, 3, 4, 5]);
  const mesh = new THREE.Mesh(g), damage = createDamage({ groups: [{ part: 0, meshes: { paint: mesh } }], low: false }), d = createDents(); d.hit(hit(0.1, 13)); damage.set(d, true); const p = mesh.geometry.attributes.position, ix = mesh.geometry.index.array, edges = new Map(); assert.ok(p.count > 200);
  const key = i => [0, 1, 2].map(k => p.array[i * 3 + k].toFixed(5)).join(); for (let i = 0; i < ix.length; i += 3) for (let k = 0; k < 3; k++) { const a = key(ix[i + k]), b = key(ix[i + (k + 1) % 3]), e = a < b ? a + '|' + b : b + '|' + a; edges.set(e, (edges.get(e) ?? 0) + 1); }
  let open = 0; for (const [e, n] of edges) { if (n === 2) continue; const q = e.split(/[|,]/).map(Number), rim = [[0, 3, 1.2], [0, 3, -1.2], [1, 4, 0.2], [1, 4, 1.6]].some(([a, b, v]) => Math.abs(q[a] - v) < 1e-4 && Math.abs(q[b] - v) < 1e-4); if (!rim) open++; } assert.equal(open, 0);
});
test('бампер звисає саме з того боку, куди вдарили, а розбита фара гасне', () => {
  const { groups, damage } = truck(), d = createDents(); d.hit(hit(0.95, 14)); damage.set(d, true); const m = groups[1].meshes, low = side => { const p = m.paint.geometry.attributes.position; let y = 9; for (let i = 0; i < p.count; i++) if (p.getX(i) * side > 0.9 && p.getZ(i) < -4.5) y = Math.min(y, p.getY(i)); return y; };
  assert.ok(low(-1) - low(1) > 0.06, `${low(-1)} ${low(1)}`); const l = m.lamp.geometry, h = l.attributes.hurt, p = l.attributes.position; let right = 0, left = 0; for (let i = 0; i < p.count; i++) if (p.getZ(i) < -4.4) { if (p.getX(i) > 0.7) right += h.getY(i); if (p.getX(i) < -0.7) left += h.getY(i); } assert.ok(right > 50); assert.equal(left, 0);
});
