// Зимові крони: листяні дерева й кущі голі (менше карток), сосна зелена, стовбури й гілки на місці
import test from 'node:test';
import assert from 'node:assert/strict';
import { BARE, DEFS, treeGeometry } from '../src/world/trees.js';

for (const [i, def] of DEFS.entries()) test(`зимова крона: ${def.name}`, () => {
  const g = treeGeometry(def, 100 + i, 1.7), { full, bare } = g.userData, tint = g.attributes.aTint, leafy = ix => { let n = 0; for (let t = 0; t < ix.count; t += 3) if (tint.getW(ix.getX(t)) > 0.5) n++; return n; };
  assert.equal(g.index, full, 'на початку – літо');
  for (let k = 0; k < bare.count; k++) assert.ok(bare.getX(k) < g.attributes.position.count);
  assert.equal(bare.count / 3 - leafy(bare), full.count / 3 - leafy(full), 'стовбур і гілки ті самі');
  if (def.name === 'pine') { assert.equal(bare.count, full.count); assert.ok(tint.getW(full.getX(full.count - 1)) > 1.5, 'хвою шейдер упізнає'); }
  else { const part = leafy(bare) / leafy(full); assert.ok(Math.abs(part - BARE[def.name]) < 0.05, `лишилось ${part.toFixed(2)}`); assert.ok(tint.getW(full.getX(full.count - 1)) < 1.5); }
});
