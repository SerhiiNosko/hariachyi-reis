import test from 'node:test';
import assert from 'node:assert/strict';
import { startHour, shipHour } from '../src/core/controls.js';
import { winterTrip } from '../src/core/trip.js';
import { READY, SITUATIONS, SHARE, fits, planSituation } from '../src/core/situations.js';
const all = { ready: SITUATIONS }, day = { ...all, hours: 9 };

test('приблизно дві третини перегонів мають ситуацію, і трапляються всі п’ять', () => {
  const n = {}; for (let i = 1; i <= 3000; i++) { const id = planSituation(i, i % 2 ? 'toForge' : 'toCustomer', day); n[id] = (n[id] ?? 0) + 1; }
  assert.ok(Math.abs(1 - n[''] / 3000 - SHARE) < 0.04); for (const id of SITUATIONS) assert.ok(n[id] > 250, `${id}: ${n[id]}`);
});
test('та сама ситуація двічі поспіль не трапляється', () => {
  const past = []; for (let i = 1; i <= 2000; i++) { const id = planSituation(i, 'toCustomer', { ...day, past }); if (id) { assert.notEqual(id, past.at(-1)); past.push(id); } }
});
test('на справжніх годинах виїзду майже кожен побачить усі п’ять за 15 рейсів', () => {
  let missed = 0; const N = 600; for (let g = 0; g < N; g++) { const past = []; for (let n = 0; n < 15; n++) for (const leg of ['toForge', 'toCustomer']) { const hours = leg === 'toForge' ? startHour(n) : shipHour(n), id = planSituation(g * 97 + n * 31 + 1, leg, { ...all, past, hours, snow: winterTrip(n), first: n === 0 && leg === 'toForge' }); if (id) past.push(id); } if (new Set(past).size < 5) missed++; }
  assert.ok(missed / N < 0.08, `не побачили всіх: ${missed} з ${N}`);
});
test('перший перегін першого рейсу спокійний; одне зерно – одна ситуація', () => {
  for (let i = 1; i < 200; i++) { assert.equal(planSituation(i, 'toForge', { ...day, first: true }), ''); assert.equal(planSituation(i, 'toForge', day), planSituation(i, 'toForge', day)); }
});
test('пора має пасувати: взимку без туману, робіт і ярмарку, туман – лише вранці', () => {
  for (let i = 1; i < 600; i++) { assert.ok(['', 'bump', 'wedding'].includes(planSituation(i, 'toForge', { ...day, snow: true }))); assert.notEqual(planSituation(i, 'toForge', { ...all, hours: 13 }), 'fog'); }
  assert.ok(fits('fog', { hours: 7 })); assert.ok(!fits('fair', { hours: 8, rain: true })); assert.ok(!fits('works', { hours: 20 }));
});
test('готові ситуації – справжні; доки готова одна, вона повертається, але не поспіль', () => {
  assert.ok(READY.length && READY.every(id => SITUATIONS.includes(id))); for (let i = 1; i < 100; i++) assert.equal(planSituation(i, 'toForge', { hours: 8, ready: [] }), '');
  const past = []; let n = 0; for (let i = 1; i <= 60; i++) { const id = planSituation(i * 31, 'toCustomer', { ready: ['fog'], hours: 7, past }); if (id) { n++; assert.notEqual(id, past.at(-1)); } past.push(id); } assert.ok(n > 4 && n < 20, `${n} із 60`);
});
