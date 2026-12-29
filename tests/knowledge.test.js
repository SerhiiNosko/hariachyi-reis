import test from 'node:test'; import assert from 'node:assert/strict';
import { COURSES, BASIC, missing, finish, scoreOf, passed, isPassed, PASS, lesson, READY } from '../src/core/knowledge.js'; import { POOL } from '../src/core/quizpool.js'; import { OBJECTS, KINDS, REGIONS, RINGS, LINKS, stateOf } from '../src/core/objects.js';
import { ORDERS } from '../src/core/orders.js'; import { newSave } from '../src/core/save.js'; import { NAMES, mapSvg, mapList, pt } from '../src/core/bigmap.js'; import { deptSheet, opensAt } from '../src/core/department.js'; import { LABS } from '../src/campus/labs.js'; import { placeCard, jobsAt } from '../src/core/placecard.js'; import { freeRide, newTrip, targetSite, advance } from '../src/core/trip.js';
const LANGS = ['uk', 'en', 'de'], full = (o, w) => { for (const l of LANGS) assert.ok(o?.[l]?.trim(), `${w}: ${l}`); };
test('курси: повні тексти, три запитання з правильною відповіддю, лекція коротка', () => {
  for (const c of COURSES) {
    full(c.title, c.id); full(c.teacher.role, c.id); full(c.lab.ask, c.id); assert.equal(c.slides.length, 3); assert.equal(c.quiz.length, 3); let words = 0;
    for (const s of c.slides) { full(s.title, s.scheme); full(s.text, s.scheme); words += s.text.uk.split(/\s+/).length; }
    for (const q of c.quiz) { full(q.q, c.id); full(q.why, c.id); assert.ok(q.a.length >= 3 && q.right >= 0 && q.right < q.a.length); q.a.forEach(a => full(a, c.id)); }
    assert.ok(words <= 75, `${c.id}: ${words} слів – це понад пів хвилини читання`); assert.equal(new Set(c.quiz.map(q => q.q.uk)).size, 3);
  }
});
test('викладачі – лише посади, без імен', () => { for (const c of COURSES) assert.deepEqual(Object.keys(c.teacher), ['role']); });
test('курс відкриває операцію й точку на карті, бал не зменшується', () => {
  const s = newSave(); assert.equal(missing(BASIC, s), null); assert.equal(missing(['heat', 'die'], s), 'die');
  assert.equal(finish(s, 'die', 70), true); assert.equal(finish(s, 'die', 40), false); assert.equal(s.courses.die, 70); assert.equal(missing(['heat', 'die'], s), null); assert.equal(finish(s, 'немає', 100), false);
  assert.equal(scoreOf({ lab: 1, right: 3 }), 100); assert.equal(scoreOf({ lab: 0, right: 0 }), 0);
  for (const c of COURSES) if (c.opens) { const o = OBJECTS.find(q => q.id === c.opens); assert.equal(o?.course, c.id); assert.equal(o.op, c.op); }
});
test('перше замовлення доступне без лекції', () => assert.equal(missing(ORDERS[0].ops, newSave()), null));
test('об\'єкти: назви, міста, регіони; значки на карті не накривають один одного', () => {
  for (const o of OBJECTS) { full(o.name, o.id); full(o.about, o.id); assert.ok(o.about.uk.length < 175, o.id); full(NAMES[o.city], o.city); assert.ok(KINDS[o.kind] && REGIONS[o.region], o.id); assert.ok(RINGS[o.region].includes(o.city), o.id); if (o.course) assert.ok(COURSES.some(c => c.id === o.course)); }
  for (const r of [...Object.values(RINGS), ...LINKS]) r.forEach(c => assert.ok(pt(c).every(Number.isFinite), c));
  for (const l of LANGS) { const s = mapSvg(o => o[l]), at = [...s.matchAll(/class="ob[^>]*translate\(([\d.-]+) ([\d.-]+)\)/g)].map(m => [+m[1], +m[2]]); assert.equal(at.length, OBJECTS.length);
    at.forEach(([x, y], i) => { assert.ok(x > -10 && x < 1194 && y > -5 && y < 799, 'значок за межами карти'); at.slice(i + 1).forEach(([a, b]) => assert.ok(Math.abs(a - x) >= 31 || Math.abs(b - y) >= 31, `значки накладаються: ${x},${y} і ${a},${b}`)); }); }
});
test('стан об\'єкта: ще не збудовано → потрібен курс → відкрито', () => {
  const o = OBJECTS.find(q => q.id === 'dnipro_rolling'); assert.equal(stateOf(o, []), 'soon'); assert.equal(stateOf(o, [o.id]), 'study'); assert.equal(stateOf(o, [o.id], ['roll']), 'open');
  const s = newSave(); finish(s, 'roll', 80); const h = mapList(q => q.uk, { built: [o.id], courses: passed(s), say: { goal: 'ціль', study: 'курс', soon: 'згодом' }, course: id => id }); assert.ok(h.includes('class="open"') && h.includes('class="soon"') && !h.includes('undefined'));
});
test('пул запитань: три мови, три різні відповіді, правильна не вгадується за місцем чи довжиною', () => {
  const at = [0, 0, 0], seen = new Set(); let longest = 0, n = 0; for (const c of COURSES) assert.ok(POOL[c.id].length >= 5, c.id);
  for (const [k, list] of Object.entries(POOL)) for (const q of list) { full(q.q, k); full(q.why, k); assert.equal(q.a.length, 3); q.a.forEach(a => full(a, k)); for (const l of LANGS) assert.equal(new Set(q.a.map(a => a[l])).size, 3, q.q[l]); at[q.right]++; n++; const w = q.a.map(a => a.uk.length); if (w[q.right] > Math.max(...w.filter((_, i) => i !== q.right))) longest++; assert.ok(!seen.has(q.q.uk)); seen.add(q.q.uk); assert.ok(!/захист|магістр/i.test(q.q.uk + q.why.uk)); }
  at.forEach(v => assert.ok(v > n * 0.25 && v < n * 0.42, at.join('/'))); assert.ok(longest < n * 0.45, `найдовша правильна: ${longest} з ${n}`);
});
test('заняття: три різні запитання, перескладання дає інші, збереження не росте без меж', () => {
  const s = newSave(); let q = lesson('die', s); assert.equal(q.quiz.length, 3); assert.equal(q.id, 'die'); assert.ok(q.slides && q.lab); const all = new Set();
  for (let i = 0; i < 3; i++) { q.quiz.forEach(v => { assert.ok(!all.has(v.q.uk), 'повтор раніше, ніж вичерпано'); all.add(v.q.uk); }); q = q.again(); }
  for (let i = 0; i < 200; i++) for (const c of COURSES) { const l = lesson(c.id, s); assert.equal(new Set(l.quiz.map(v => v.q.uk)).size, 3); } assert.ok(s.asked.length <= 120); assert.equal(lesson('немає', s), null); assert.equal(COURSES[0].quiz.length, 3);
});
test('карта: місце можна вибрати, картка показує роботу, замовлення й кнопку «Їхати сюди» лише там, куди є дорога', () => {
  const uk = q => q.uk ?? q, t = k => (k === 'placeStudy' ? 'курс {c}' : k), svg = mapSvg(uk, { pick: 'kharkiv_forge' }), forge = OBJECTS.find(o => o.id === 'kharkiv_forge'), jobs = jobsAt(ORDERS, forge.id).map(o => ({ id: o.id, title: o.title, pay: '1', locked: false }));
  for (const o of OBJECTS) assert.ok(svg.includes(`data-ob="${o.id}"`), o.id); assert.equal((svg.match(/ pick"/g) ?? []).length, 1);
  const open = placeCard({ o: forge, state: 'open', jobs }, uk, t); assert.ok(open.includes('data-ride="kharkiv_forge"') && open.includes(forge.about.uk)); assert.equal((open.match(/data-job=/g) ?? []).length, jobs.length); assert.equal(jobs.length, ORDERS.filter(o => o.via === forge.id || o.to === forge.id).length); assert.deepEqual(jobsAt(ORDERS, 'poltava_profile').map(o => o.id), ['tentpost', 'bridgechannel', 'pierst3'].filter(id => ORDERS.some(o => o.id === id)));
  for (const [q, word] of [[{ state: 'soon' }, 'placeSoon'], [{ state: 'open', here: true }, 'placeHere'], [{ state: 'open', busy: true }, 'placeBusy']]) { const h = placeCard({ o: forge, jobs, ...q }, uk, t); assert.ok(!h.includes('data-ride') && h.includes(word), word); }
  assert.ok(placeCard({ o: forge, state: 'open', busy: true, jobs }, uk, t).includes('data-job') === false); assert.ok(placeCard({ o: OBJECTS[1], state: 'study', course: 'Прокатка' }, uk, t).includes('курс Прокатка'));
});
test('поїздка без вантажу: одна ціль, без вантажу в кузові, після прибуття завершена', () => {
  const o = freeRide('kharkiv_forge', { uk: 'Кузня', en: 'Forge', de: 'Schmiede' }, NAMES.kharkiv), tr = { ...newTrip(o), stage: 'free' }; full(o.title, 'назва');
  assert.equal(targetSite(tr, o), 'kharkiv_forge'); assert.equal(advance(tr, o), null); assert.equal(tr.stage, 'done'); assert.equal(targetSite(tr, o), null);
});
test('кафедра: готові курси мають дослід, перелік показує бал і що відкриває курс', () => {
  const s = { ...newSave(), money: 1e6 }, uk = q => q.uk ?? q, h = deptSheet(s, uk, k => k); for (const id of READY) { const c = COURSES.find(q => q.id === id); assert.ok(c && LABS[c.lab.kind], id); }
  assert.equal((h.match(/data-lesson=/g) ?? []).length, COURSES.length); assert.equal((h.match(/disabled/g) ?? []).length, COURSES.length - READY.length); COURSES.forEach(c => assert.ok(opensAt(c), c.id)); assert.equal(opensAt(COURSES[0]).id, 'kharkiv_forge');
  finish(s, 'die', 85); assert.ok(deptSheet(s, uk, k => (k === 'scoreIs' ? 'бал {s}' : k), 'новина').includes('бал 85'));
});
test('замовлення на штампування, профілі й прокатку чекають на свої курси, решта – ні', () => { const s = newSave(); for (const o of ORDERS) assert.equal(missing(o.ops, s), ['die', 'profile', 'roll'].find(q => o.ops.includes(q)) ?? null, o.id); finish(s, 'profile', 60); assert.equal(missing(ORDERS.find(o => o.id === 'tentpost').ops, s), null); });
test('прохідний бал: менше 60 – курс не зараховано, замовлення закрите; перескладання відкриває', () => {
  const s = newSave(), uk = q => q.uk; assert.equal(PASS, 60);
  assert.equal(finish(s, 'die', 59), false); assert.equal(isPassed(s, 'die'), false); assert.deepEqual(passed(s), []); assert.equal(missing(['heat', 'die'], s), 'die');
  const low = deptSheet(s, uk, k => (k === 'scoreLow' ? 'бал {s}, треба {p}' : k)); assert.ok(low.includes('бал 59, треба 60') && low.includes('>retake<'));
  assert.equal(finish(s, 'die', 60), true); assert.equal(missing(['die'], s), null); assert.deepEqual(passed(s), ['die']); assert.equal(finish(s, 'die', 30), false); assert.equal(s.courses.die, 60, 'гірший бал не псує кращого');
  assert.ok(deptSheet(s, uk, k => k).includes('>lessonAgain<'));
});
test('що треба для заліку: дослід з першої спроби й одна відповідь або всі три відповіді', () => {
  const best = 1, worst = 0.18; assert.ok(scoreOf({ lab: best, right: 1 }) >= PASS); assert.ok(scoreOf({ lab: best, right: 0 }) < PASS); assert.ok(scoreOf({ lab: worst, right: 3 }) >= PASS); assert.ok(scoreOf({ lab: worst, right: 2 }) < PASS);
});
test('перескладання: усі три запитання інші', () => {
  const s = newSave(), a = lesson('die', s), b = a.again(), c = b.again(), q = o => o.quiz.map(k => k.q.uk); for (const [x, y] of [[a, b], [b, c]]) assert.deepEqual(q(x).filter(t => q(y).includes(t)), []);
});
