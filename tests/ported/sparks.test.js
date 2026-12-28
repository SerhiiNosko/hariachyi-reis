import test from 'node:test';
import assert from 'node:assert';
import { sparkProfile, sparkSignature, sparkDistance, sparkTraits, gradeProfile, sparkGrades, SparkStream, rng32, mid } from '../../src/ported/sim/sparks.js';
import { explain } from '../../src/ported/manual/spark.js';
import { MATERIALS } from '../../src/ported/sim/materials.js';

const steel = (C, extra = {}) => sparkProfile({ C: [C - 0.02, C + 0.02], Mn: [0.5, 0.8], Si: [0.17, 0.37], ...extra });

test('midpoints of chemistry ranges', () => {
  assert.ok(Math.abs(mid([0.42, 0.5]) - 0.46) < 1e-9); assert.equal(mid(0.3), 0.3); assert.ok(Number.isNaN(mid('rest')));
});

test('more carbon → more and more-branched bursts, shorter stream', () => {
  const lo = steel(0.1), md = steel(0.45), hi = steel(0.7);
  assert.ok(lo.burstRate < md.burstRate && md.burstRate < hi.burstRate, `${lo.burstRate} ${md.burstRate} ${hi.burstRate}`);
  assert.ok(lo.length > md.length && md.length > hi.length);
  assert.ok(lo.burstOrder <= md.burstOrder && md.burstOrder < hi.burstOrder);
  assert.ok(lo.burstSize < md.burstSize && md.burstSize < hi.burstSize);
  assert.equal(hi.burstOrder, 3);
  // вибухи у високовуглецевої починаються ближче до круга
  assert.ok(hi.burstStart < lo.burstStart);
});

test('grades in the game: St3 few forks, C45 many bursts, 65Mn dense bush', () => {
  const t3 = sparkTraits(gradeProfile('st3')), t45 = sparkTraits(gradeProfile('st45')), t65 = sparkTraits(gradeProfile('s65g'));
  assert.equal(t3.bursts, 'few'); assert.equal(t3.len, 'long'); assert.equal(t3.col, 'straw');
  assert.equal(t45.bursts, 'many'); assert.equal(t65.bursts, 'dense');
});

test('Si and Cr suppress bursts, Mn enhances them', () => {
  const base = steel(0.45);
  assert.ok(steel(0.45, { Si: [1.5, 2.0] }).burstRate < base.burstRate);
  assert.ok(steel(0.45, { Cr: [0.8, 1.1] }).burstRate < base.burstRate);
  assert.ok(steel(0.45, { Mn: [1.0, 1.3] }).burstRate > base.burstRate);
  const cr = steel(0.45, { Cr: [0.8, 1.1] });
  assert.ok(cr.length < base.length && cr.color[1] / cr.color[0] < base.color[1] / base.color[0], 'Cr: shorter, more orange');
});

test('austenitic stainless 12Kh18N10T: fewer bursts, redder, lower volume than C45; Ni tongues', () => {
  const ss = gradeProfile('ss321'), c45 = gradeProfile('st45');
  assert.ok(ss.burstRate < 0.1 * c45.burstRate, String(ss.burstRate));
  assert.ok(ss.color[1] / ss.color[0] < c45.color[1] / c45.color[0] - 0.2, 'redder');
  assert.ok(ss.volume < 0.7 * c45.volume && ss.length < c45.length && ss.brightness < c45.brightness);
  assert.ok(ss.tongue > 0.5);
  assert.ok(['orange', 'red'].includes(sparkTraits(ss).col));
});

test('copper and aluminium give no sparks; aluminium loads the wheel', () => {
  for (const id of ['cu', 'al']) { const p = gradeProfile(id); assert.ok(p.none, id); assert.equal(p.volume, 0); }
  assert.ok(gradeProfile('al').loadsWheel); assert.ok(!gradeProfile('cu').loadsWheel);
  // без хімскладу — за назвою
  assert.ok(sparkProfile(null, 'Copper Cu-ETP').none);
  assert.ok(sparkProfile(undefined, 'al Aluminium 6063').loadsWheel);
  assert.ok(!sparkProfile(null, 'st3 Ст3').none);
  // з хімскладом: основа Cu / Al / залізо
  assert.ok(sparkProfile({ Cu: [99.9, 100] }).none);
  assert.ok(sparkProfile({ Al: 'rest', Mg: [0.45, 0.9] }).loadsWheel);
  assert.ok(!sparkProfile({ Fe: 'rest', C: [0.42, 0.5] }).none);
  // хімсклад із materials.js (якщо вже є) — без підказки за назвою
  if (MATERIALS.al.chem) assert.ok(sparkProfile(MATERIALS.al.chem).loadsWheel);
  if (MATERIALS.cu.chem) assert.ok(sparkProfile(MATERIALS.cu.chem).none);
  for (const id of Object.keys(MATERIALS)) if (MATERIALS[id].chem && !['cu', 'al'].includes(id)) assert.ok(!gradeProfile(id).none, id);
});

test('signatures of St3, C45 and 65Mn are distinguishable', () => {
  const ids = ['st3', 'st45', 's65g'];
  for (let i = 0; i < ids.length; i++) for (let j = i + 1; j < ids.length; j++) {
    const d = sparkDistance(gradeProfile(ids[i]), gradeProfile(ids[j]));
    assert.ok(d > 0.4, `${ids[i]}–${ids[j]}: ${d}`);
  }
  assert.equal(sparkSignature(gradeProfile('st3')).length, sparkSignature(gradeProfile('cu')).length);
  assert.equal(sparkDistance(gradeProfile('st45'), gradeProfile('st45')), 0);
});

test('reference set covers steels, stainless and non-ferrous', () => {
  const ids = sparkGrades().map(g => g.id);
  for (const id of ['st3', 'dc04', 'st45', 's65g', 'cu', 'al']) assert.ok(ids.includes(id), id);
  assert.ok(ids.some(id => /40/.test(id)) || ids.length >= 7);
  assert.equal(new Set(ids).size, ids.length);
});

// «рендер» без DOM: частинки пучка за 2 с шліфування
const run = (id, pressure = 1, sec = 2) => {
  const s = new SparkStream(gradeProfile(id), { reach: 400, rand: rng32(11) });
  for (let i = 0; i < sec * 60; i++) s.step(1 / 60, pressure);
  return s;
};
test('particle stream: bursts follow carbon; non-ferrous emits nothing; pressure raises volume', () => {
  const a = run('st3'), b = run('st45'), c = run('s65g');
  assert.ok(a.stats.bursts / a.stats.carriers < b.stats.bursts / b.stats.carriers);
  assert.ok(b.stats.children < c.stats.children);
  assert.equal(run('cu').stats.carriers, 0); assert.equal(run('al').parts.length, 0);
  assert.ok(run('st3', 0.3).stats.carriers < 0.7 * a.stats.carriers);
  assert.ok(run('ss321').stats.tongues > 0);
  assert.ok(c.parts.length <= c.max);
  // промені летять у бік dir і не далі за довжину пучка (з запасом на розкид)
  for (const p of a.parts) assert.ok(p.x > -5 && p.x < 400 * 1.2, String(p.x));
});

test('explanation names the actual grade and flags a mix-up', () => {
  const lines = explain({ uid: 3, declared: 'st45', actual: 'st3' }, 'st45');
  assert.ok(lines.length >= 4);
  assert.ok(lines.at(-1).includes('45'));
  const ok = explain({ uid: 3, declared: 'st45', actual: 'st45' }, 'st45');
  assert.equal(ok.length, 3);
});
