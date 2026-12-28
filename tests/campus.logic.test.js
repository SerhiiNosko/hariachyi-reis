import test from 'node:test'; import assert from 'node:assert/strict';
import { COURSES, READY } from '../src/core/knowledge.js';
import { LABS, STUDIES, labOf, studyOf } from '../src/campus/labs.js';
import { createSession, labShare, MAX_TRIALS } from '../src/campus/logic.js';
import { DIE_PARTS } from '../src/sim/dieforging.js';
import { MATERIALS } from '../src/ported/sim/materials.js';
import { ITEMS } from '../src/core/growth.js';
const LANGS = ['uk', 'en', 'de'], full = (o, w) => { for (const l of LANGS) assert.ok(o?.[l]?.trim(), `${w}: ${l}`); };
const LESSONS = [...COURSES, ...Object.keys(STUDIES).map(studyOf)];
const values = d => { const o = []; for (let v = d.min; v <= d.max + 1e-9; v += d.step) o.push(Math.round(v * 100) / 100); return o; };

test('кожен курс і прилад мають дослід, і параметр той самий, що в даних', () => { for (const c of LESSONS) { const d = labOf(c.lab); assert.ok(d, c.id); full(d.ask, c.id); d.given.forEach(g => full(g, c.id)); full(d.hint, c.id); full(d.table, c.id); for (const k of ['low', 'ok', 'high']) { full(d.guess[k], c.id + k); full(d.why[k], c.id + k); } } });
test('у кожному досліді є всі три наслідки, а вікно «саме те» суцільне', () => {
  for (const c of LESSONS) { const d = labOf(c.lab), out = values(d).map(v => d.run(v).outcome).join(' '); for (const k of ['low', 'ok', 'high']) assert.ok(out.includes(k), `${c.id}: немає ${k}: ${out}`); assert.match(out, /^(low |high )+(ok ?)+( ?(low|high))+$/, `${c.id}: ${out}`); }
});
test('початкове значення повзунка не дає відповіді', () => { for (const c of LESSONS) { const d = labOf(c.lab); assert.notEqual(d.run(d.start).outcome, 'ok', c.id); assert.ok(values(d).includes(d.start), c.id); } });
test('пояснення підставляє всі числа, графік скінченний', () => {
  for (const c of LESSONS) { const d = labOf(c.lab); for (const v of values(d)) { const q = d.run(v); for (const m of d.why[q.outcome].uk.matchAll(/\{(\w+)\}/g)) assert.ok(Number.isFinite(q.vars[m[1]]), `${c.id} ${v}: ${m[1]}`); assert.equal(q.row.length, 2); const ch = d.chart(q); assert.ok(ch.data.length > 3 && ch.data.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)), c.id); assert.ok(ch.data.every(p => p.y <= ch.y[1] + 1e-6), `${c.id} ${v}: крива виходить за графік`); } }
});
test('штамп: тонкий місток зупиняє прес, товстий не заповнює, довідкова товщина – у вікні', () => {
  const d = labOf({ kind: 'dieforging' }); assert.equal(d.run(0.6).outcome, 'low'); assert.equal(d.run(3.2).outcome, 'high'); assert.equal(d.run(Math.round(DIE_PARTS.gear.hRec * 5) / 5).outcome, 'ok'); assert.ok(d.run(1.2).vars.F > d.run(1.8).vars.F);
});
test('хід заняття: слайди вперед і назад, дослід, запитання, залік', () => {
  const s = createSession(COURSES[0]); assert.equal(s.back(), false); s.next(); assert.equal(s.slide, 1); s.back(); assert.equal(s.slide, 0); s.next(); s.next(); s.next(); assert.equal(s.stage, 'lab');
  assert.equal(s.toQuiz(), false, 'без досліду до запитань не можна'); assert.equal(s.trial(1.6, null, 'ok'), null, 'без передбачення не можна'); s.trial(1.6, 'ok', 'ok'); assert.ok(s.labDone && s.canTry); s.trial(0.6, 'ok', 'low'); assert.equal(labShare(s.trials), 1, 'вільна спроба не знижує бал');
  assert.equal(s.toQuiz(), true); for (let i = 0; i < 3; i++) { assert.equal(s.nextQ(), false); assert.equal(s.answer(COURSES[0].quiz[i].right), true); assert.equal(s.answer(0), null, 'другої відповіді немає'); s.nextQ(); } assert.equal(s.stage, 'done'); assert.equal(s.score, 100);
});
test('невдалий дослід не блокує заняття й дає менший бал', () => {
  const s = createSession(COURSES[0]); for (let i = 0; i < 3; i++) s.next(); for (let i = 0; i < MAX_TRIALS; i++) s.trial(3.2, 'ok', 'high'); assert.equal(s.canTry, false); assert.equal(s.labDone, true); assert.ok(Math.abs(labShare(s.trials) - 0.18) < 1e-9); s.toQuiz(); for (let i = 0; i < 3; i++) { s.answer((COURSES[0].quiz[i].right + 1) % 3); s.nextQ(); } assert.equal(s.stage, 'done'); assert.equal(s.score, 7);
});
test('модулі LABS покривають усі kind і лише їх', () => assert.deepEqual(Object.keys(LABS).sort(), [...new Set(LESSONS.map(c => c.lab.kind))].sort()));

test('бал нижчий за прохідний не зараховує курс', () => {
  const run = right => { const s = createSession(COURSES[0]); for (let i = 0; i < 3; i++) s.next(); s.trial(1.6, 'ok', 'ok'); s.toQuiz(); for (let i = 0; i < 3; i++) { const r = COURSES[0].quiz[i].right; s.answer(i < right ? r : (r + 1) % 3); s.nextQ(); } return s; };
  assert.equal(run(0).score, 40); assert.equal(run(0).passed, false); assert.equal(run(1).score, 60); assert.equal(run(1).passed, true);
});

test('дослід є для кожного приладу кафедри з назвою з каталогу', () => {
  assert.deepEqual(Object.keys(STUDIES).sort(), ITEMS.filter(i => i.group === 'lab').map(i => i.id).sort()); for (const id of Object.keys(STUDIES)) { const c = studyOf(id); assert.equal(c.title, ITEMS.find(i => i.id === id).study); full(c.title, id); full(c.lab.ask, id); }
  assert.equal(studyOf('hall'), null); assert.equal(studyOf('немає'), null); assert.deepEqual(STUDIES.model.ask, COURSES.find(c => c.id === 'die').lab.ask);
});
test('холодіння на бойку: нижча поковка холодніша, межа й запас – із даних матеріалу', () => {
  const d = labOf(STUDIES.camera), { Tmin } = MATERIALS.st40x.forge, q = values(d).map(v => d.run(v)); for (let i = 1; i < q.length; i++) assert.ok(q[i].vars.T > q[i - 1].vars.T, `${q[i].vars.v} мм`);
  for (const r of q) { assert.equal(r.outcome, r.vars.T < Tmin ? 'low' : r.vars.T <= Tmin + 80 ? 'ok' : 'high'); assert.ok(Math.abs(r.res.d ** 2 * r.vars.v - 50 ** 2 * 80) < 1e-6, 'сталий об\'єм'); assert.equal(r.res.curve.at(-1).x, 30); assert.equal(Math.round(r.res.curve.at(-1).y), r.row[0]); assert.equal(r.row[1], r.row[0] - Tmin); }
  assert.deepEqual(values(d).filter((v, i) => q[i].outcome === 'ok'), [24, 28, 32]);
});
test('відпуск: твердість спадає, вікно – між межами креслення, структура трьома мовами', () => {
  const d = labOf(STUDIES.scope), q = values(d).map(v => d.run(v)); for (let i = 1; i < q.length; i++) assert.ok(q[i].vars.H <= q[i - 1].vars.H, `${q[i].vars.v} °C`);
  for (const r of q) { full(r.row[1], 'структура'); assert.equal(r.outcome, r.row[0] > 32 ? 'low' : r.row[0] < 28 ? 'high' : 'ok'); } assert.deepEqual(values(d).filter((v, i) => q[i].outcome === 'ok'), [540, 560, 580]);
  assert.deepEqual([...new Set(q.map(r => r.row[1].uk.split(' ')[0]))], ['мартенсит', 'троостит', 'сорбіт']); const ch = d.chart(q[0]); assert.deepEqual(ch.refs.map(r => r.y), [32, 28]); full(ch.refs[0].label, 'межа'); assert.ok(ch.data.every(p => p.y >= ch.y[0]));
});
test('дослід на приладі: одразу лабораторія, три спроби, завершення один раз', () => {
  const s = createSession(studyOf('camera')); assert.equal(s.stage, 'lab'); assert.equal(s.next(), false); assert.equal(s.back(), false); assert.equal(s.finish(), false, 'без спроб не завершити');
  s.trial(60, 'ok', 'high'); assert.equal(s.finish(), false, 'посеред досліду не завершити'); assert.equal(s.sent, false); s.trial(12, 'low', 'low'); s.trial(16, 'low', 'low'); assert.equal(s.canTry, false); assert.equal(s.toQuiz(), false, 'запитань немає');
  assert.equal(s.finish(), true, 'три невдалі спроби теж завершують'); assert.equal(s.stage, 'done'); assert.equal(s.sent, true); assert.equal(s.finish(), false, 'удруге події немає');
  const w = createSession(studyOf('scope')); w.trial(560, 'ok', 'ok'); assert.ok(w.canTry && w.labDone); assert.equal(w.finish(), true); const c = createSession(COURSES[0]); assert.equal(c.stage, 'slides'); assert.equal(c.finish(), false, 'курс так не завершують');
});
test('прокатка: межа – зі справжнього тертя, вікно 1,5…2 мм, сила росте з обтисненням', () => {
  const d = labOf(COURSES.find(c => c.id === 'roll').lab), q = values(d).map(v => d.run(v)); assert.deepEqual(q.filter(r => r.outcome === 'ok').map(r => r.vars.v), [1.5, 2]);
  for (const r of q) { assert.equal(r.outcome === 'high', r.vars.a > r.vars.b, `${r.vars.v} мм`); assert.equal(r.vars.lim, 2.2); assert.equal(r.row[1] === '–', r.outcome === 'high'); } const F = q.filter(r => r.outcome !== 'high').map(r => r.vars.F); assert.ok(F.every((f, i) => !i || f > F[i - 1]), F.join(' '));
});
test('курси зі стендом мають і всі свої схеми', async () => {
  const { RIGS } = await import('../src/campus/rigs/index.js'), { SCHEMES } = await import('../src/campus/schemes/index.js'), ready = ['die', 'profile', 'roll']; assert.ok(READY.every(id => ready.includes(id)), 'у READY курс без стенда');
  for (const id of ready) { const c = COURSES.find(q => q.id === id); assert.equal(typeof RIGS[c.lab.kind], 'function', id); c.slides.forEach(s => assert.equal(typeof SCHEMES[s.scheme], 'function', s.scheme)); }
});
