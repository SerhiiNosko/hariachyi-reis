// Зимові крони: листяні дерева й кущі голі (менше карток), сосна зелена, стовбури й гілки на місці
import test from 'node:test';
import assert from 'node:assert/strict';
import { BARE, DEFS, treeGeometry } from '../src/world/trees.js';

for (const [i, def] of DEFS.entries()) test(`зимова крона: ${def.name}`, () => {
  const g = treeGeometry(def, 100 + i, 1.7), { full, bare } = g.userData, tint = g.attributes.aTint, leafy = ix => { let n = 0; for (let t = 0; t < ix.count; t += 3) if (tint.getW(ix.getX(t)) > 0.5) n++; return n; };
  assert.equal(g.index, full, 'на початку – літо');
  for (let k = 0; k < bare.count; k++) assert.ok(bare.getX(k) < g.attributes.position.count);
  assert.equal(bare.count / 3 - leafy(bare), full.count / 3 - leafy(full), 'стовбур і гілки ті самі');
  if (def.herb) { assert.equal(bare.count, full.count); for (let k = 0; k < full.count; k++) assert.ok(tint.getW(full.getX(k)) > 2.5, 'бур\'ян і очерет узимку лишаються сухими'); }
  else if (def.name === 'pine') { assert.equal(bare.count, full.count); assert.ok(tint.getW(full.getX(full.count - 1)) > 1.5, 'хвою шейдер упізнає'); }
  else { const part = leafy(bare) / leafy(full); assert.ok(Math.abs(part - BARE[def.name]) < 0.05, `лишилось ${part.toFixed(2)}`); assert.ok(tint.getW(full.getX(full.count - 1)) < 1.5); }
});

test('тінь: перша половина карток – зі всіх боків крони, а не з одного', () => {
  for (const [i, def] of DEFS.entries()) { if (def.herb) continue; const g = treeGeometry(def, 100 + i, 1), { full, wood } = g.userData, p = g.attributes.position, half = wood + 6 * Math.ceil((full.count - wood) / 12), mid = (a, b) => { let x = 0, y = 0, z = 0, n = 0; for (let k = a; k < b; k++) { const v = full.getX(k); x += p.getX(v); y += p.getY(v); z += p.getZ(v); n++; } return [x / n, y / n, z / n]; }, a = mid(wood, half), b = mid(wood, full.count); assert.ok(Math.hypot(a[0] - b[0], a[1] - b[1], a[2] - b[2]) < def.r * 0.42, `${def.name}: ${a.map(v => v.toFixed(1))} проти ${b.map(v => v.toFixed(1))}`); }
});
