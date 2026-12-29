// Повільні (трактор, комбайн, стара машина) трапляються часто й ще їдуть, коли гравець їх наздоганяє, але довго за собою не тримають. Гравець їде кільцем із дозволеною швидкістю й нікого не обганяє; у потоці ті самі повільні й патруль, що в грі (src/traffic/index.js)
import test from 'node:test'; import assert from 'node:assert/strict'; import { meetings } from '../dev/audit/slow_wait.mjs';
// Десять сідів по пів години, а не три: зустрічей за пів години буває від 1 до 8, і тест на трьох сідах інколи падав би випадково, без жодної зміни в потоці. Рахують чотири потоки водночас, тож це не довше
test('повільні: не менше ніж 10 зустрічей на годину, більшість ще їдуть, за одним гравець тягнеться не довше за 70 с', async () => {
  const all = await meetings(10, 1800, false), rate = all.length / 5, go = all.filter(r => r.go).length / all.length, worst = all.reduce((a, b) => (b.slow > a.slow ? b : a));
  assert.ok(rate >= 10, `зустрічей ${rate.toFixed(1)} на годину`); assert.ok(go >= 0.55, `ще їхали лише ${(go * 100).toFixed(0)} %`); assert.ok(worst.slow < 70, `сід ${worst.seed}, ${worst.kind}: ${worst.slow.toFixed(0)} с`);
});
