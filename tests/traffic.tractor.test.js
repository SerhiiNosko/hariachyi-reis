// Повільні трапляються часто, але колону не тримають: гравець їде кільцем із дозволеною швидкістю, у потоці ті самі повільні й патруль, що в грі (src/traffic/index.js)
import test from 'node:test'; import assert from 'node:assert/strict'; import { hour } from '../dev/audit/tractor.mjs'; import { SLOW_ONES } from '../src/traffic/sim.js';
// Десять сідів по пів години, а не три: зустрічей за пів години буває від 1 до 8, і три випадкові сіди хибно падали б у кожному третьому випадку (медіана) чи шістнадцятому (частота), а десять – рідше ніж в 1 зі 100 (перевибірка з 40 сідів, 29.12.2026)
test('повільні: зустрічей не менше ніж 10 на годину, за одним гравець їде не довше за 70 с', () => {
  const R = Array.from({ length: 10 }, (_, i) => hour(i + 1, 1800, false, { slow: Object.keys(SLOW_ONES), patrol: true })), rate = R.reduce((n, r) => n + r.gaps.length, 0) / (R.length * 0.5);
  assert.ok(rate >= 10, `зустрічей ${rate.toFixed(1)} на годину: ${R.map(r => r.gaps.length).join(' ')}`); for (const r of R) assert.ok(r.worst < 70, `сід ${r.seed}: за повільним ${r.worst.toFixed(0)} с`);
});
