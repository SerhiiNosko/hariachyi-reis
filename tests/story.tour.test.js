import test from 'node:test'; import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { newSave } from '../src/core/save.js';
import { STORY, TOUR, WHO } from '../src/story/script.js';
import { createRadio, createTour, storyOf, stopLines, REST, AGAIN } from '../src/story/logic.js';
/** Вільна поїздка: km кілометрів, крок 20 м; at(m) – що довкола */
const ride = (tour, seed, km, at = () => ({}), from = 0) => { const out = []; for (let m = from; m <= km * 1000; m += 20) { const r = tour.step({ seed, m, hours: 12, snow: false, wet: false, town: false, quiet: false, ...at(m) }); if (r) out.push({ id: r.line.id, m }); } return out; };

test('перебита репліка не від\'єднує рацію від збереження: почуте записано й після перезапуску не повторюється', () => {
  const save = newSave(), at = (r, k, dt = 0.1) => r.step(dt, { leg: 'toForge', ep: 1, order: 'washer45', to: 'poltava', seed: 1, left: 5000 * (1 - k), speed: 15, x: 0, z: 0, heading: 0, quiet: false });
  const r = createRadio(save), before = save.story; at(r, 0); assert.equal(at(r, 0.1).line.id, '1.1'); r.undo(); stopLines('before', { ep: 1, order: 'washer45', to: 'poltava' }, save); assert.equal(storyOf(save), before, 'об\'єкт той самий');
  assert.equal(at(r, 0.15).line.id, '1.1'); assert.equal(at(r, 0.6, 80).line.id, '1.2'); assert.deepEqual(save.story.seen, ['1.1', '1.2']);
  const again = JSON.parse(JSON.stringify(save)), q = createRadio(again); at(q, 0); for (const k of [0.1, 0.6]) assert.ok(!/^1\./.test(at(q, k, 80)?.line.id ?? ''));
});
test('вільна їзда: перша репліка за 1–2 км, далі не частіше однієї на 3 км', () => {
  const save = newSave(), got = ride(createTour(save), 1, 60, m => ({ snow: m > 20000 })); assert.deepEqual(got.slice(0, 2).map(g => g.id), ['d14', 'd15']); assert.ok(got[0].m >= 1000 && got[0].m <= 2000);
  for (let i = 1; i < got.length; i++) assert.ok(got[i].m - got[i - 1].m >= REST); assert.equal(new Set(got.map(g => g.id)).size, got.length, 'за одну поїздку – без повторів'); assert.equal(got.length, 4);
});
test('та сама репліка – не раніше ніж через п\'ять поїздок; сюжетні у вільній їзді не звучать', () => {
  const save = newSave(), tour = createTour(save), heard = {}; for (let n = 1; n <= 14; n++) for (const g of ride(tour, n, 12, () => ({ snow: n % 2 === 0 }))) { if (heard[g.id]) assert.ok(n - heard[g.id] >= AGAIN, g.id); heard[g.id] = n; assert.ok(TOUR.some(l => l.id === g.id)); }
  assert.ok(Object.keys(heard).length >= 4); assert.deepEqual(save.story.seen, []);
});
test('захід сонця: лише коли його видно й Ніна вже знайома; без світу мовчать тільки погода й година', () => {
  const run = (o, done = STORY.slice(0, 3)) => { const s = newSave(); s.done = [...done]; return ride(createTour(s), 1, 4.8, () => ({ hours: 18.7, ...o })).map(g => g.id); };
  assert.ok(run({}).includes('d13')); for (const o of [{ hours: 12 }, { hours: 20 }, { wet: true }, { snow: true }, { town: true }]) assert.ok(!run(o).includes('d13'), JSON.stringify(o)); assert.ok(!run({}, []).includes('d13'));
  assert.deepEqual(ride(createTour(newSave()), 1, 12, () => ({ hours: undefined })).map(g => g.id), ['d14', 'd15']);
});
test('інший напис на екрані: репліка чекає; перебита картка – звучить пізніше; продовжена поїздка починається з тиші', () => {
  const save = newSave(), t = createTour(save); assert.deepEqual(ride(t, 1, 4, () => ({ quiet: true })), []);
  const s2 = newSave(), t2 = createTour(s2), c = m => t2.step({ seed: 1, m, hours: 12, quiet: false }); c(0); assert.equal(c(1200).line.id, 'd14'); t2.undo(); assert.deepEqual(s2.story.road, {}); assert.equal(c(1300).line.id, 'd14'); assert.equal(c(1400), null);
  const s3 = newSave(), late = ride(createTour(s3), 9, 12, () => ({}), 6000); assert.equal(late[0].id, 'd15'); assert.ok(late[0].m >= 6000 + REST);
});
test('тексти: три мови, до 90 знаків, без роду гравця, збігаються з docs/review/story/road_radio.md', () => {
  const md = readFileSync(new URL('../docs/review/story/road_radio.md', import.meta.url), 'utf8');
  for (const l of TOUR) { assert.ok(WHO[l.who]); for (const k of ['uk', 'en', 'de']) { assert.ok([...l.text[k]].length <= 90 && l.text[k].length > 5, `${l.id} ${k} ${[...l.text[k]].length}`); assert.ok(md.includes(l.text[k]), `${l.id} ${k}`); assert.doesNotMatch(l.text[k], /[—’]|WASD|Enter/u); } assert.doesNotMatch(l.text.uk, /[ыэъё]/iu); }
});
