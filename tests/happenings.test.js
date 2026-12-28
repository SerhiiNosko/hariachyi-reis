import test from 'node:test'; import assert from 'node:assert/strict';
import { newHappenings, stepHappenings, closeLeg, planLeg, raining, FIX_TIME, EFFECT } from '../src/core/happenings.js';
const drive = (h, { v = 13, L = 5200, stopAt = null, stop = 0 } = {}) => { let left = L, t = 0, stopped = 0, seen = []; while (left > 0 && t < 3000) { const live = h.list.some(e => e.on && !e.done); const halt = stopAt !== null && live && stopped < stop; const sp = halt ? 0 : v; if (halt) stopped += 0.1; left -= sp * 0.1; t += 0.1; stepHappenings(h, 0.1, { left, speed: sp }, halt); if (h.started) seen.push(h.started); } return { seen, t }; };
const force = (id, at = 0.3) => { const h = newHappenings(1, 'x'); h.list = [{ id, at, on: false, done: false, t: 0, bad: 0 }]; return h; };
test('перший перегін першого рейсу – без подій; для 65Г у дорозі до клієнта завжди дощ', () => {
  for (let s = 0; s < 50; s++) { assert.equal(planLeg(s, 'toForge', { first: true }).length, 0); assert.equal(planLeg(s, 'toCustomer', { material: 's65g' })[0].id, 'rain'); assert.ok(planLeg(s, 'toForge').length <= 1); }
  const kinds = Array.from({ length: 60 }, (_, s) => planLeg(s, 'toForge')[0]?.id); assert.deepEqual([...new Set(kinds)].sort(), ['loose', undefined].sort()); const quiet = kinds.filter(k => !k).length; assert.ok(quiet > 20 && quiet < 45, `спокійних перегонів ${quiet} з 60`);
});
test('ремінь: підтягнув – премія, поїхав далі – нічого не втратив', () => {
  let h = force('loose'); let r = drive(h); assert.deepEqual(r.seen, ['loose']); assert.equal(closeLeg(h).loose, 0);
  h = force('loose'); drive(h, { stopAt: 1, stop: FIX_TIME + 0.5 }); assert.equal(closeLeg(h).loose, EFFECT.loose);
  h = force('loose'); drive(h, { stopAt: 1, stop: FIX_TIME - 1 }); assert.equal(closeLeg(h).loose, 0, 'поїхав, не дотягнувши');
});
test('дощ: що раніше натягнув тент, то більша премія; без тенту – без утрат', () => {
  let h = force('rain'); drive(h); assert.ok(raining(h)); assert.equal(closeLeg(h).dry, 0);
  h = force('rain'); drive(h, { stopAt: 1, stop: 5 }); assert.ok(raining(h)); assert.ok(closeLeg(h).dry > EFFECT.dry * 0.9 && closeLeg(h).dry <= EFFECT.dry);
  h = force('rain'); h.list[0].bad = 0.8; drive(h, { stopAt: 1, stop: 5 }); assert.ok(closeLeg(h).dry >= EFFECT.dry * 0.5 && closeLeg(h).dry < EFFECT.dry * 0.65);
});
test('жодна подія не забирає грошей, і старе збереження з відліком часу читається', () => {
  assert.ok(Object.values(EFFECT).every(k => k > 0)); assert.deepEqual(closeLeg(null, { loose: -0.05, rust: -0.1, window: 0.06 }), { loose: 0, dry: 0 }); assert.deepEqual(closeLeg(null, null), { loose: 0, dry: 0 });
});
test('третина перегонів до клієнта без пригод, решта – порівну дощ і ремінь; узимку дощу немає', () => {
  const n = 600, k = o => Array.from({ length: n }, (_, s) => planLeg(s, 'toCustomer', o)[0]?.id ?? 'тихо'), of = (l, id) => l.filter(q => q === id).length / n, a = k({}), w = k({ snow: true });
  assert.ok(Math.abs(of(a, 'тихо') - 0.35) < 0.08); assert.ok(of(a, 'rain') > 0.25 && of(a, 'loose') > 0.2); assert.equal(of(w, 'rain'), 0); assert.ok(of(w, 'loose') > 0.5);
});
