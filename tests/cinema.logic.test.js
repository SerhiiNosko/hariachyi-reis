import test from 'node:test'; import assert from 'node:assert/strict'; import { readFileSync } from 'node:fs';
import { readFilms, programme, parseLink, playerUrl, toggleFav, addOwn, shelf, question, watched, answer, dayOf, BONUS, SHOWS, MAX_OWN } from '../src/cinema/logic.js';
const raw = JSON.parse(readFileSync(new URL('../src/cinema/films.json', import.meta.url), 'utf8')), films = readFilms(raw), S = () => ({ money: 1000 });

test('films.json: усі записи придатні, три мови, три різні відповіді, без повторів', () => {
  assert.equal(films.length, raw.films.length); assert.ok(films.length >= 18);
  for (const f of raw.films) { assert.match(f.id, /^[\w-]{11}$/); assert.ok(f.min >= 2 && f.min <= 12, f.id); for (const o of [f.about, f.ask.q, ...f.ask.a]) for (const k of ['uk', 'en', 'de']) assert.ok(o[k]?.length, f.id + k); for (const k of ['uk', 'en', 'de']) assert.equal(new Set(f.ask.a.map(a => a[k])).size, 3, f.id); assert.doesNotMatch(JSON.stringify([f.about.uk, f.ask]), /[ыэъё—’]/u); }
});
test('афіша: 5 різних процесів, та сама весь день, щодня інша, непереглянуте – першим', () => {
  const a = programme(films, '2026-12-28'); assert.equal(a.length, SHOWS); assert.equal(new Set(a.map(f => f.process)).size, SHOWS); assert.deepEqual(programme(films, '2026-12-28'), a); const days = new Set(Array.from({ length: 14 }, (_, i) => programme(films, '2027-01-' + i).map(f => f.id).join())); assert.ok(days.size >= 13);
  const seen = films.slice(0, 12).map(f => f.id), b = programme(films, '2026-12-29', seen), fresh = b.map(f => !seen.includes(f.id)); assert.ok(fresh[0]); assert.deepEqual(fresh, [...fresh].sort((x, y) => y - x)); assert.equal(programme(films, 'x', films.map(f => f.id)).length, SHOWS); assert.equal(dayOf(new Date(2027, 0, 5, 23, 59)), '2027-01-05');
});
test('посилання: приймає лише YouTube', () => {
  for (const u of ['https://www.youtube.com/watch?v=k6iODHla6qY&t=10s', 'youtu.be/k6iODHla6qY?si=x', ' https://m.youtube.com/shorts/k6iODHla6qY ', 'https://youtube.com/live/k6iODHla6qY', 'https://www.youtube-nocookie.com/embed/k6iODHla6qY']) assert.equal(parseLink(u), 'k6iODHla6qY', u);
  for (const u of ['', 'привіт', 'https://example.com/watch?v=k6iODHla6qY', 'https://youtube.com.evil.net/watch?v=k6iODHla6qY', 'javascript:alert(1)', 'https://youtube.com/watch?v=короткий', 'https://youtube.com/@channel', null]) assert.equal(parseLink(u), null, String(u)); assert.ok(playerUrl('k6iODHla6qY').startsWith('https://www.youtube-nocookie.com/embed/k6iODHla6qY?'));
});
test('«Обране»: зірочка, своє посилання, повтор і межа', () => {
  const s = S(); assert.equal(toggleFav(s, films[0].id), true); assert.equal(addOwn(s, 'https://youtu.be/aaaaaaaaaaa', ' Моє ', films), 'ok'); assert.equal(addOwn(s, 'https://youtu.be/aaaaaaaaaaa', '', films), 'have'); assert.equal(addOwn(s, 'ні', '', films), 'bad'); assert.equal(addOwn(s, watch(films[3].id), '', films), 'ok');
  assert.deepEqual(shelf(s, films).map(f => f.title), [films[0].title, 'Моє', films[3].title]); assert.equal(s.films.own.length, 1); assert.equal(toggleFav(s, 'aaaaaaaaaaa'), false); assert.equal(s.films.own.length, 0);
  for (let i = 0; i < MAX_OWN; i++) assert.equal(addOwn(s, 'youtu.be/' + String(i).padStart(11, 'b'), '', films), 'ok'); assert.equal(addOwn(s, 'youtu.be/ccccccccccc', '', films), 'full'); assert.equal(shelf({ films: { fav: ['zzzzzzzzzzz'] } }, films)[0].own, true);
});
const watch = id => 'https://www.youtube.com/watch?v=' + id;
test('запитання раз на фільм, бонус лише за правильну відповідь, без штрафу', () => {
  const s = S(), f = films[0], q = question(s, f); assert.equal(q.a.filter(a => a.right).length, 1); assert.deepEqual(question(S(), f), q); assert.ok(BONUS >= 300 && BONUS <= 500); watched(s, f.id); watched(s, f.id); assert.deepEqual(s.films.seen, [f.id]);
  assert.equal(answer(s, f, true), BONUS); assert.equal(answer(s, f, true), 0); assert.equal(s.money, 1000 + BONUS); assert.equal(question(s, f), null); assert.equal(answer(s, films[1], false), 0); assert.equal(s.money, 1000 + BONUS); assert.equal(question(s, { id: 'x', ask: null }), null);
  assert.ok(new Set(films.map(x => question(S(), x).a.findIndex(a => a.right))).size === 3, 'правильна відповідь має бути на різних місцях');
});
test('чужий або зіпсований список не ламає гру', () => {
  for (const d of [null, {}, { v: 2, films: [] }, { v: 1, films: [] }, { v: 1, films: [{ id: '<script>' }] }]) assert.equal(readFilms(d), null); const g = readFilms({ v: 1, films: [{ id: 'k6iODHla6qY', title: 'Нове', process: 'x' }, { id: 'k6iODHla6qY', title: 'дубль', process: 'x' }] }); assert.equal(g.length, 1); assert.equal(g[0].ask, null);
});
