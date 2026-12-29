// Замовлення поза історіями (шість побічних, штаби для рам, фланці, два для Києва): на кожне є слова і для вдалої, і для невдалої здачі, говорить той, хто там справді є, продовження сюжету не обіцяють
import test from 'node:test'; import assert from 'node:assert/strict';
import { ORDERS, SIDE, KYIV } from '../src/core/orders.js';
import { nextUp } from '../src/core/next.js';
import { newSave } from '../src/core/save.js';
import { STORY, SECOND, ERRANDS, REJECTED } from '../src/story/script.js';
import { stopLines, planLeg, episodeOf, townOf } from '../src/story/logic.js';
/** Київські беремо й тоді, коли карта ще закрита (trial) і в ORDERS їх немає: слова мають бути готові наперед */
const REST = [...new Set([...ORDERS, ...KYIV])].filter(o => ![...STORY, ...SECOND].includes(o.id)), HOST = { poltava: ['taras'], kharkiv: ['hnat'], dnipro: [], kyiv: [] }, LANG = ['uk', 'en', 'de'], grown = () => { const s = newSave(); s.done = [...STORY, ...SECOND]; return s; };
const ctx = (o, s, accepted = true) => ({ ep: episodeOf(o.id, s.done), order: o.id, to: townOf(o.to), accepted, seen: s.story?.seen ?? [] });
/** Хто не в цьому дворі, той лише рацією; Оля завжди рацією */
const inPlace = (l, to) => HOST[to].includes(l.who) ? !l.radio : l.radio === true;
test('поза історіями: вдала здача – одна-дві свої репліки, раз за гру', () => {
  assert.equal(SIDE.length, 6); assert.deepEqual(REST.filter(o => !SIDE.includes(o) && !KYIV.includes(o)).map(o => o.id), ['framebars', 'flange40x']); const used = new Set();
  for (const o of REST) { const s = grown(); if (KYIV.includes(o)) s.story = { seen: ['y1', 'y2', 'y3'] };   // супровід першого київського рейсу – у story.kyiv.test.js
    const c = ctx(o, s), got = stopLines('handover', c, s); assert.equal(c.ep, 0, o.id); assert.ok(got.length >= 1 && got.length <= 2, o.id);
    for (const l of got) { used.add(l.id); assert.equal(l.order, o.id); assert.ok(inPlace(l, c.to), `${l.id} ${c.to}`); for (const k of LANG) assert.ok(l.text[k] && [...l.text[k]].length <= 105, `${l.id} ${k} ${[...l.text[k]].length}`); }
    assert.ok(!got.some(l => l.id.startsWith('hook')), 'гачка немає'); for (const at of ['before', 'after']) assert.deepEqual(stopLines(at, c, s), []); for (const leg of ['toMetal', 'toForge', 'toCustomer']) assert.deepEqual(planLeg(leg, c), []);
    s.story.seen.push(...got.map(l => l.id)); assert.deepEqual(stopLines('handover', c, s), [], 'вдруге мовчимо'); }
  assert.deepEqual([...used].sort(), ERRANDS.map(l => l.id).sort());
});
test('поза історіями: невдала здача – слова того, хто там є, по колу', () => {
  for (const o of REST) { const s = grown(), said = new Set(); for (let n = 0; n < 4; n++) { const c = ctx(o, s, false), got = stopLines('handover', c, s); assert.equal(got.length, 1, o.id); assert.ok(REJECTED[c.to].includes(got[0]), `${o.id}: слова міста ${c.to}`); assert.ok(inPlace(got[0], c.to), got[0].id); said.add(got[0].id); s.story.no++; } assert.equal(said.size, REJECTED[townOf(o.to)].length); }
  assert.doesNotMatch(REJECTED.kharkiv[0].text.uk, /поковк/, 'до Гната везуть і штабу, і профіль');
});
test('шестерні для ЗСУ забирають волонтери, про комбайни там ані слова; число зірочок – з замовлення', () => {
  const s = grown(), of = id => ORDERS.find(o => o.id === id), pump = stopLines('handover', ctx(of('pumpgear45'), s), s); assert.match(pump[0].text.uk, /волонтери забирають одразу/); for (const l of [...pump, ...REJECTED.poltava]) assert.doesNotMatch(l.text.uk, /комбайн|культиватор/iu);
  assert.equal(of('sprocket45').count, 13000, 'у репліці z3 сказано «тринадцять тисяч»'); assert.equal(of('framebars').count, 500, 'у z8 – «п\'ять сотень»');
});
test('після другої історії «Далі» веде до побічних, а сюжет нічого не обіцяє', () => {
  const s = newSave(); s.done = [...STORY, ...SECOND.slice(0, 2)]; const last = ORDERS.find(o => o.id === SECOND[2]); assert.ok(!stopLines('handover', ctx(last, s), s).some(l => l.id.startsWith('hook')), 'фінал кличе лише посидіти');
  const t = grown(); t.courses = [...new Set(ORDERS.flatMap(o => o.ops))]; const seen = []; for (let n = nextUp(t); n && seen.length < 20; n = nextUp(t)) { seen.push(n.order.id); t.done.push(n.order.id); } assert.ok(!seen.some(id => [...STORY, ...SECOND].includes(id))); assert.deepEqual(SIDE.map(o => o.id).filter(id => !seen.includes(id)), [], 'усі шість по черзі');
});
