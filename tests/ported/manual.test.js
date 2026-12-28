import test from 'node:test';
import assert from 'node:assert';
import { blow, epsCrit, colorName } from '../../src/ported/manual/forge.js';
import { MATERIALS } from '../../src/ported/sim/materials.js';

const mat = MATERIALS.st3;
const forgeTo = (T, target, energy = 3200) => {
  let st = { h0: 76.6, d0: 40, h: 76.6, T }, n = 0;
  while (st.h > target && n < 200) { const r = blow(st, mat, energy, 0.35); st = { ...st, h: r.h, T }; n++; }
  return n;
};
test('hot forging needs few blows, cold forging many more', () => {
  const hot = forgeTo(1100, 25), cold = forgeTo(20, 25);
  assert.ok(hot <= 10, 'hot ' + hot);
  assert.ok(cold > 3 * hot, `cold ${cold} vs hot ${hot}`);
});
test('ductility is high when hot, low in blue-brittle range', () => {
  assert.ok(epsCrit(mat, 1100, 0.35) > 2);
  assert.ok(epsCrit(mat, 300, 0.15) < epsCrit(mat, 20, 0.15));
});
test('colour names follow temperature', () => {
  assert.equal(colorName(20), 'c.black'); assert.equal(colorName(900), 'c.orange'); assert.equal(colorName(1250), 'c.white');
});
