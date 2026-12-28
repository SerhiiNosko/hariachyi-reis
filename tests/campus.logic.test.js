import test from 'node:test'; import assert from 'node:assert/strict';
import { COURSES } from '../src/core/knowledge.js';
import { LABS, labOf } from '../src/campus/labs.js';
import { createSession, labShare, MAX_TRIALS } from '../src/campus/logic.js';
import { DIE_PARTS } from '../src/sim/dieforging.js';
const LANGS = ['uk', 'en', 'de'], full = (o, w) => { for (const l of LANGS) assert.ok(o?.[l]?.trim(), `${w}: ${l}`); };
const values = d => { const o = []; for (let v = d.min; v <= d.max + 1e-9; v += d.step) o.push(Math.round(v * 100) / 100); return o; };

test('кожен курс має дослід, і параметр той самий, що в даних курсу', () => { for (const c of COURSES) { const d = labOf(c.lab); assert.ok(d, c.id); full(d.ask, c.id); d.given.forEach(g => full(g, c.id)); full(d.hint, c.id); full(d.table, c.id); for (const k of ['low', 'ok', 'high']) { full(d.guess[k], c.id + k); full(d.why[k], c.id + k); } } });
test('у кожному досліді є всі три наслідки, а вікно «саме те» суцільне', () => {
  for (const c of COURSES) { const d = labOf(c.lab), out = values(d).map(v => d.run(v).outcome).join(' '); for (const k of ['low', 'ok', 'high']) assert.ok(out.includes(k), `${c.id}: немає ${k}: ${out}`); assert.match(out, /^(low |high )+(ok ?)+( ?(low|high))+$/, `${c.id}: ${out}`); }
});
test('початкове значення повзунка не дає відповіді', () => { for (const c of COURSES) { const d = labOf(c.lab); assert.notEqual(d.run(d.start).outcome, 'ok', c.id); assert.ok(values(d).includes(d.start), c.id); } });
test('пояснення підставляє всі числа, графік скінченний', () => {
  for (const c of COURSES) { const d = labOf(c.lab); for (const v of values(d)) { const q = d.run(v); for (const m of d.why[q.outcome].uk.matchAll(/\{(\w+)\}/g)) assert.ok(Number.isFinite(q.vars[m[1]]), `${c.id} ${v}: ${m[1]}`); assert.equal(q.row.length, 2); const ch = d.chart(q); assert.ok(ch.data.length > 3 && ch.data.every(p => Number.isFinite(p.x) && Number.isFinite(p.y)), c.id); assert.ok(ch.data.every(p => p.y <= ch.y[1] + 1e-6), `${c.id} ${v}: крива виходить за графік`); } }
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
test('модулі LABS покривають усі kind і лише їх', () => assert.deepEqual(Object.keys(LABS).sort(), [...new Set(COURSES.map(c => c.lab.kind))].sort()));

test('бал нижчий за прохідний не зараховує курс', () => {
  const run = right => { const s = createSession(COURSES[0]); for (let i = 0; i < 3; i++) s.next(); s.trial(1.6, 'ok', 'ok'); s.toQuiz(); for (let i = 0; i < 3; i++) { const r = COURSES[0].quiz[i].right; s.answer(i < right ? r : (r + 1) % 3); s.nextQ(); } return s; };
  assert.equal(run(0).score, 40); assert.equal(run(0).passed, false); assert.equal(run(1).score, 60); assert.equal(run(1).passed, true);
});
