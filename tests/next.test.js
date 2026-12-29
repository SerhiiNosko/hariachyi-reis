import test from 'node:test';
import assert from 'node:assert/strict';
import { ORDERS } from '../src/core/orders.js';
import { newSave } from '../src/core/save.js';
import { hookFor } from '../src/story/logic.js';
import { STORY } from '../src/story/script.js';
import { nextUp, better } from '../src/core/next.js';
const after = (n, courses = {}) => ({ ...newSave(), done: STORY.slice(0, n), courses });

test('перше замовлення – перше за сюжетом', () => { const n = nextUp(newSave()); assert.equal(n.order.id, STORY[0]); assert.equal(n.course, null); });
test('після другого рейсу далі курс на кафедрі, а не третій молот поспіль', () => { const n = nextUp(after(2)); assert.equal(n.order.id, 'gear40x'); assert.equal(n.course, 'die'); });
test('курс складено – далі саме замовлення', () => { const n = nextUp(after(2, { die: 80 })); assert.equal(n.order.id, 'gear40x'); assert.equal(n.course, null); });
test('меню пропонує те саме, до чого кличе герой', () => { for (let i = 1; i < STORY.length; i++) { const s = after(i, { die: 90, profile: 90 }), h = hookFor(s, STORY[i - 1]); assert.equal('hook:' + nextUp(s).order.id === h?.id || nextUp(s).order.id === STORY[i], true); } });
test('курс, якого ще немає в грі, не пропонуємо; усе здано – нічого', () => {
  const s = after(5, { die: 90, profile: 90 }); const n = nextUp(s, { ready: ['die', 'profile'] }); assert.ok(!n || n.course === null);
  assert.equal(nextUp({ ...newSave(), done: ORDERS.map(o => o.id) }), null);
});
test('«минулого разу – тепер» кажемо лише тоді, коли стало краще', () => {
  const r = [{ id: 'a', q: 71 }, { id: 'b', q: 90 }, { id: 'a', q: 88 }]; assert.deepEqual(better(r, 'a'), { was: 71, now: 88 }); assert.equal(better(r, 'b'), null); assert.equal(better([...r, { id: 'a', q: 60 }], 'a'), null);
});
