// Трактор трапляється часто: гравець, що їде кільцем із дозволеною швидкістю, наздоганяє його раз на 1,5–3 хвилини, і той не тримає колону
import test from 'node:test'; import assert from 'node:assert/strict'; import { hour } from '../dev/audit/tractor.mjs';
test('трактор: медіана між зустрічами до 3 хв, найдовше за ним – до 30 с', () => {
  const R = [1, 2, 3].map(seed => hour(seed, 1200)), gaps = R.flatMap(r => r.gaps).sort((a, b) => a - b), mid = gaps[gaps.length >> 1];
  assert.ok(mid >= 90 && mid <= 185, `медіана ${mid.toFixed(0)} с: ${gaps.map(g => g.toFixed(0)).join(' ')}`); for (const r of R) assert.ok(r.worst < 30, `сід ${r.seed}: за трактором ${r.worst.toFixed(0)} с`);
});
