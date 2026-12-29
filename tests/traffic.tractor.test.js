// Повільні трапляються часто, але колону не тримають: гравець їде кільцем із дозволеною швидкістю, у потоці ті самі повільні й патруль, що в грі (src/traffic/index.js)
import test from 'node:test'; import assert from 'node:assert/strict'; import { hour } from '../dev/audit/tractor.mjs'; import { SLOW_ONES } from '../src/traffic/sim.js';
test('повільні: медіана між зустрічами 1,5–4,5 хв, найдовше за одним – до хвилини', () => {
  const R = [1, 2, 3].map(seed => hour(seed, 1800, false, { slow: Object.keys(SLOW_ONES), patrol: true })), gaps = R.flatMap(r => r.gaps).sort((a, b) => a - b), mid = gaps[gaps.length >> 1];
  assert.ok(mid >= 90 && mid <= 270, `медіана ${mid.toFixed(0)} с: ${gaps.map(g => g.toFixed(0)).join(' ')}`); for (const r of R) assert.ok(r.worst < 60, `сід ${r.seed}: за повільним ${r.worst.toFixed(0)} с`);
});
