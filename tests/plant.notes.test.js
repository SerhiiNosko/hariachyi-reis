import test from 'node:test'; import assert from 'node:assert/strict';
import { NOTES, noteOf, noteScheme, createNotes } from '../src/plant/notes.js';
const LANGS = ['uk', 'en', 'de'], words = s => s.split(/\s+/).filter(w => /[\p{L}\d]/u.test(w)).length;

test('notes: every fact has a short title and one or two sentences in three languages', () => {
  assert.equal(new Set(NOTES.map(n => n.id)).size, NOTES.length); assert.equal(NOTES.length, 51);
  for (const n of NOTES) { assert.equal(noteOf(n.id), n); assert.ok(n.id.startsWith(n.op + '.')); for (const l of LANGS) { assert.ok(n.title[l].trim() && n.text[l].trim(), n.id + l); assert.ok(!/ {2}|\?/.test(n.title[l] + n.text[l]), `${n.id} ${l}: подвійний пробіл або запитання`); assert.ok(n.text[l].split(/[.!]\s/).length <= 2, n.id + l); } assert.ok(words(n.title.uk) <= 4, n.id); assert.ok(words(n.text.uk) <= 26, `${n.id}: ${words(n.text.uk)}`); assert.ok(words(n.text.en) <= 34 && words(n.text.de) <= 34, n.id); }
  for (const op of ['heat', 'hammer', 'die', 'quench', 'temper', 'inspect', 'strip', 'stands', 'thread', 'trial', 'batch', 'sense', 'rule', 'loop', 'stroke', 'start', 'bite', 'passes', 'lot']) assert.ok(NOTES.filter(n => n.op === op).length >= 2, op);
});
test('notes: schemes are well-formed SVG, the decimal mark follows the language', () => {
  for (const n of NOTES) { const s = noteScheme(n); if (!n.scheme) { assert.equal(s, ''); continue; } assert.match(s, /^<svg [^>]+>.+<\/svg>$/); assert.ok(!/NaN|undefined|Infinity/.test(s), n.id); for (const t of ['g', 'text']) assert.equal((s.match(new RegExp(`<${t}[ >]`, 'g')) ?? []).length, (s.match(new RegExp(`</${t}>`, 'g')) ?? []).length, n.id); }
  assert.ok(noteScheme(noteOf('hammer.volume'), 'uk').includes('1,4') && noteScheme(noteOf('hammer.volume'), 'en').includes('1.4'));
});
const make = () => { const shown = [], events = [], n = createNotes({ show: q => shown.push(q.id), bus: { emit: (e, d) => events.push([e, d.id]) } }); return { n, shown, events, hit: (...ids) => ids.map(id => { const r = n.at(id); n.tick(1); return r; }) }; };
test('notes: one per operation, the same fact never twice, the next order brings the next fact', () => {
  const { n, shown, events, hit } = make(); n.start({ fresh: true }); n.plan('hammer'); hit('hammer.barrel', 'hammer.scale', 'hammer.volume', 'hammer.scale'); assert.deepEqual(shown, ['hammer.scale']); assert.deepEqual(events, [['note:seen', 'hammer.scale']]);
  n.plan('hammer'); hit('hammer.barrel'); assert.equal(shown.length, 1, 'повторний нагрів – та сама операція');
  n.start({ fresh: true }); n.plan('hammer'); hit('hammer.scale', 'hammer.barrel', 'hammer.volume'); assert.deepEqual(shown, ['hammer.scale', 'hammer.barrel']);
  n.start({}); n.plan('hammer'); hit('hammer.volume'); assert.equal(shown.length, 2, 'вихід і повернення в те саме замовлення'); assert.deepEqual(n.seen, shown);
});
test('notes: a moment that will not come makes room for the next one; off means off', () => {
  const { n, shown, hit } = make(); n.start({ fresh: true, seen: ['hammer.barrel'] }); n.plan('hammer'); n.skip('hammer.scale'); hit('hammer.barrel', 'hammer.volume'); assert.deepEqual(shown, ['hammer.volume']);
  n.start({ fresh: true, notes: false }); n.plan('temper'); hit('temper.film'); n.start({ fresh: true }); n.plan('temper', []); hit('temper.film'); assert.equal(shown.length, 1);
  n.plan('quench', ['quench.gap']); assert.equal(n.at('quench.gap'), true); n.on = false; n.tick(1); assert.equal(shown.length, 1, 'вимкнули, поки чекало'); assert.ok(!n.seen.includes('quench.gap'));
});
