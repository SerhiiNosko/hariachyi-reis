// Цех гнутих профілів: лише висновки, без сцени.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CHOICE, choiceOf, NO_TRIAL, OPS, batchHours, batchResult, crash, deg, layout, normalizeJob, rejected, repairs, run } from '../src/plant/shops/profile/logic.js';
import { DEFECT, NAMES, P } from '../src/plant/shops/profile/texts.js';

const job = normalizeJob({ id: 't', material: 'st3', ops: ['profile'] }), keys = r => r.defects.map(d => d.key).join();
test('ширина з підказки складається в розгортку, і ближча до неї лише одна з трьох', () => {
  const q = layout(job.spec); assert.ok(Math.abs(q.web + 2 * q.flange + 2 * q.arc - q.total) < 1e-9);
  assert.deepEqual(CHOICE.strip.filter(w => Math.abs(w - q.total) <= 1), [106]);
});
test('рівно одне налаштування дає 100, і його радить бриф', () => {
  const good = []; for (const strip of CHOICE.strip) for (const stands of CHOICE.stands) for (const over of CHOICE.over) { const r = run(job, { strip, stands, over }); if (r.quality === 100) good.push([strip, stands, over]); for (const d of r.defects) assert.ok(d.text?.uk && d.text.en && d.text.de, d.key); }
  assert.deepEqual(good, [[106, 6, 1.5]]);
});
test('кожна помилка має свою назву й веде до свого вузла', () => {
  const r = (strip, stands, over) => run(job, { strip, stands, over });
  assert.equal(keys(r(98, 6, 1.5)), 'short'); assert.equal(keys(r(120, 6, 1.5)), 'long'); assert.equal(keys(r(106, 6, 0)), 'open'); assert.equal(keys(r(106, 6, 6)), 'closed'); assert.equal(keys(r(106, 12, 1.5)), 'slow'); assert.equal(keys(r(106, 3, 1.5)), 'wave');
  assert.ok(r(106, 3, 1.5).scrap); assert.ok(r(106, 3, 1.5).waves); assert.ok(!r(106, 6, 1.5).waves);
  assert.deepEqual(repairs(r(98, 6, 1.5)), { strip: true, stands: false }); assert.deepEqual(repairs(r(98, 3, 1.5)), { strip: true, stands: true });
});
test('полиця коротша або довша рівно на половину помилки в ширині', () => { const need = layout(job.spec).total; for (const w of CHOICE.strip) assert.ok(Math.abs(run(job, { strip: w, stands: 6, over: 1.5 }).flange - 30 - (w - need) / 2) < 1e-9); });
test('без проби: правильний режим коштує бали, брак лишається браком', () => {
  const good = run(job, { strip: 106, stands: 6, over: 1.5 }), bad = run(job, { strip: 106, stands: 3, over: 1.5 });
  assert.equal(batchResult(good, true).quality, 100); assert.equal(batchResult(good, false).quality, 100 - NO_TRIAL); assert.equal(batchResult(bad, false).quality, 0); assert.ok(batchResult(bad, false).scrap); assert.ok(crash().scrap);
});
test('партія 2000 × 2,5 м за 15 м/хв – 5,6 год', () => assert.ok(Math.abs(batchHours(job.spec) - 5.56) < 0.01));
test('усі тексти мають три мови, підстановки в мовах однакові', () => {
  const walk = (o, path) => { if (o.uk) { const v = l => [...o[l].matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(); assert.ok(o.en && o.de, path); assert.equal(v('en'), v('uk'), path); assert.equal(v('de'), v('uk'), path); assert.equal(o.en.split('\n').length, o.uk.split('\n').length, path); assert.equal(o.de.split('\n').length, o.uk.split('\n').length, path); } else for (const k in o) walk(o[k], `${path}.${k}`); };
  walk(P, 'P'); walk(DEFECT, 'DEFECT'); walk(NAMES, 'NAMES'); for (const op of OPS) for (const k of ['op', 'station', 'cards']) assert.ok(NAMES[k][op], `${k}.${op}`);
});
test('0 балів без формального браку теж не приймають; 90° на 12 клітей – 7,5°', () => { const r = run(job, { strip: 120, stands: 12, over: 6 }); assert.equal(r.scrap, false); assert.ok(rejected(r)); assert.equal(deg(90 / 12), '7.5'); assert.equal(deg(90 / 6), '15'); });

// Швелер 100 × 50 × 3 для київського замовлення: ті самі правила, інші відповіді
const big = normalizeJob({ id: 'b', material: 'st3', ops: ['profile'], spec: { web: 100, flange: 50, s: 3, r: 4, dist: 300, tol: 1, length: 3000, count: 650 } });
test('варіанти залежать від виробу: 60 × 30 × 2 лишився як був, для 100 × 50 × 3 жодна знайома відповідь не підходить', () => {
  assert.equal(choiceOf(job.spec), CHOICE); const C = choiceOf(big.spec), good = [];
  for (const strip of C.strip) for (const stands of C.stands) for (const over of C.over) if (run(big, { strip, stands, over }).quality === 100) good.push([strip, stands, over]);
  assert.deepEqual(good, [[188, 10, 0]]); assert.ok(Math.abs(layout(big.spec).total - 188) < 0.5);
  assert.equal(keys(run(big, { strip: 188, stands: 6, over: 0 })), 'wave'); assert.equal(keys(run(big, { strip: 188, stands: 10, over: 1.5 })), 'closed'); assert.equal(run(big, { strip: 188, stands: 10, over: 1.5 }).defects[0].text, DEFECT.closedTight); assert.equal(run(job, { strip: 106, stands: 6, over: 6 }).defects[0].text, DEFECT.closed);
});
