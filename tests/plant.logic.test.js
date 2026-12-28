import test from 'node:test';
import assert from 'node:assert';
import { MATERIALS } from '../src/ported/sim/materials.js';
import { normalizeJob, newPiece, billetOfMass, heatStep, coolStep, finishHeat, heatVerdict, strike, forgeAdvice, hammerVerdict, indent, rightDecision, inspectVerdict, createFlow, packState, fits, summary, rejected, redoOp, carried } from '../src/plant/logic.js';

const piece = (T = 20, material = 'st45') => Object.assign(newPiece(material, { d: 50, h: 100 }), { T, Tpeak: T });

test('furnace heats towards the wall temperature and never beyond it', () => {
  const p = piece();
  let prev = p.T;
  for (let i = 0; i < 60; i++) { heatStep(p, 1180, 30); assert.ok(p.T >= prev - 1e-6); prev = p.T; }
  assert.ok(p.T > 1150 && p.T <= 1180.01, 'T ' + p.T);
});
test('thicker billet heats more slowly', () => {
  const a = piece(), b = Object.assign(newPiece('st45', { d: 100, h: 200 }));
  heatStep(a, 1180, 240); heatStep(b, 1180, 240);
  assert.ok(a.T > b.T + 100, `${a.T} ${b.T}`);
});
test('billet cools in air, faster when lying on the die', () => {
  const a = piece(1150), b = piece(1150);
  for (let i = 0; i < 200; i++) { coolStep(a, 0.05); coolStep(b, 0.05, true); }
  assert.ok(a.T < 1130 && a.T > 1050, 'a ' + a.T);
  assert.ok(b.T < a.T);
});
test('heat verdict: good, overheated, burnt, underheated', () => {
  const f = MATERIALS.st45.forge;
  assert.equal(heatVerdict(finishHeat(piece(f.Tmax - 40))).scrap, false);
  assert.ok(heatVerdict(finishHeat(piece(f.Toverheat + 10))).defects.some(d => d.key === 'overheat'));
  assert.equal(heatVerdict(finishHeat(piece(f.Tburn + 5))).scrap, true);
  assert.ok(heatVerdict(finishHeat(piece(f.Tmin - 100))).defects.some(d => d.key === 'underheat'));
});
test('hot billet reaches the drawing height in a sensible number of blows', () => {
  const p = finishHeat(piece(1150)); let n = 0;
  while (p.h > 51 && n < 40) { strike(p, Math.min(1, 0.2 + (p.h - 50) / 20)); n++; }
  assert.ok(n >= 4 && n <= 16, 'blows ' + n);
  assert.equal(p.cracked, false);
  const v = hammerVerdict(p, { h: 50, tol: 1.5 });
  assert.equal(v.scrap, false, JSON.stringify(v));
  assert.ok(Math.abs(p.d0 ** 2 * p.h0 - p.d ** 2 * p.h) < 1, 'volume kept');
});
test('cold forging of a hot-forging billet cracks', () => {
  const p = piece(300); for (let i = 0; i < 80 && !p.cracked; i++) strike(p, 1);
  assert.equal(p.cracked, true);
  assert.equal(hammerVerdict(p, { h: 50, tol: 1.5 }).scrap, true);
});
test('indent rules: edge and neighbouring prints are invalid', () => {
  assert.equal(indent(31, { x: 24.5, y: 0 }, [], 25).why, 'edge');
  assert.equal(indent(31, { x: 1, y: 0 }, [{ x: 0, y: 0 }], 25).why, 'near');
  const r = indent(31, { x: 10, y: 3 }, [], 25);
  assert.ok(r.ok && Math.abs(r.hrc - 31) <= 0.75);
  assert.deepEqual(indent(31, { x: 10, y: 3 }, [], 25), r);
});
test('inspector decision', () => {
  const spec = { h: 50, tol: 1.5 }, hrc = [28, 34];
  assert.equal(rightDecision({ scrap: false, meanHrc: 31, hrc, h: 50, spec }), 'accept');
  assert.equal(rightDecision({ scrap: false, meanHrc: 48, hrc, h: 50, spec }), 'rework');
  assert.equal(rightDecision({ scrap: true, meanHrc: 31, hrc, h: 50, spec }), 'reject');
  assert.equal(inspectVerdict('accept', { scrap: true, spec }).quality, 80);
});
test('flow: record, accept, go back, summary without double counting', () => {
  const job = normalizeJob({ id: 'j', material: 'st45', ops: ['heat', 'hammer', 'quench', 'temper', 'unknown'] });
  assert.equal(job.ops.length, 4); assert.deepEqual(job.spec.hrc, [28, 34]);
  const f = createFlow(job), ok = (d = []) => ({ quality: 100, scrap: false, defects: d });
  assert.equal(f.record('hammer', {}, ok()), null, 'wrong order is ignored');
  f.record('heat', {}, ok()); f.accept(); f.record('hammer', {}, ok()); f.accept();
  assert.equal(f.current, 'quench');
  f.back('heat'); assert.equal(f.current, 'heat'); assert.equal(f.result('hammer'), null);
  f.record('heat', {}, ok()); f.accept(); f.record('hammer', {}, ok([{ key: 'heightOff', penalty: 4 }])); f.accept();
  f.record('quench', {}, ok([{ key: 'coarse', penalty: 10 }])); f.accept();
  f.record('temper', {}, ok([{ key: 'coarse', penalty: 10 }])); f.accept();
  assert.ok(f.finished);
  const s = summary(f.steps);
  assert.equal(s.quality, 86); assert.equal(s.spoiled, 2);
});
test('billet of a given mass keeps the mass', () => {
  const b = billetOfMass(2.4, 7850);
  assert.ok(Math.abs(Math.PI * b.d ** 2 / 4 * b.h * 7850e-9 - 2.4) < 1e-6);
});

// ---- удар по пробній деталі: наслідок береться з дефектів simulateHeatTreat, а не з окремих порогів ----
const { dropOutcome } = await import('../src/plant/stations/drop.js');
const { simulateHeatTreat } = await import('../src/sim/heattreat.js');
const { ORDERS, jobOf } = await import('../src/core/orders.js');
const treat = (id, o) => { const j = jobOf(ORDERS.find(q => q.id === id)); return simulateHeatTreat({ material: j.material, d: j.spec.section, target: { hrc: j.spec.hrc }, soakMin: 20, temperH: 1, ...o }); };
const kind = (r, steps = []) => dropOutcome([...steps, { op: 'temper', res: r }], r).kind;

test('drop test: right regime holds, for every order', () => {
  assert.equal(kind(treat('washer45', { Taust: 840, medium: 'water', Ttemper: 480 })), 'hold');
  assert.equal(kind(treat('gear40x', { Taust: 860, soakMin: 35, medium: 'oil', Ttemper: 560 })), 'hold');
  assert.equal(kind(treat('share65g', { Taust: 820, medium: 'oil', Ttemper: 420 })), 'hold');
});
test('drop test: brittle splits or chips, soft bends', () => {
  assert.equal(kind(treat('washer45', { Taust: 840, medium: 'water', Ttemper: 20 })), 'split');
  assert.equal(kind(treat('washer45', { Taust: 840, medium: 'water', Ttemper: 300 })), 'chip');
  assert.equal(kind(treat('washer45', { Taust: 840, medium: 'water', Ttemper: 700 })), 'bend');
  assert.equal(kind(treat('share65g', { Taust: 820, medium: 'water', Ttemper: 420 })), 'split');
});
test('drop test: burnt or cracked forging splits whatever the heat treatment', () => {
  const good = treat('washer45', { Taust: 840, medium: 'water', Ttemper: 480 });
  for (const key of ['burnt', 'cracks']) assert.equal(kind(good, [{ op: 'heat', res: { defects: [{ key, scrap: true }] } }]), 'split');
});

test('forging advice: reheat when full blows cannot reach the size, strike harder when they can', () => {
  const spec = { h: 20, tol: 1 }, at = (T, h) => Object.assign(newPiece('st45', { d: 40, h: 63 }), { T, Tpeak: 1170, h, d: 40 * Math.sqrt(63 / h) }), Tmin = MATERIALS.st45.forge.Tmin;
  assert.equal(forgeAdvice(at(1150, 63), spec, 1), null, 'hot and full blows');
  assert.equal(forgeAdvice(at(1050, 30), spec, 0.2), 'harder');
  assert.equal(forgeAdvice(at(Tmin + 15, 40), spec, 1), 'reheat');
  assert.equal(forgeAdvice(at(Tmin - 10, 25), spec, 1), 'reheat');
  assert.equal(forgeAdvice(at(900, 20.8), spec, 0.2), null, 'already within tolerance');
  const p = at(1050, 30), before = JSON.stringify(p); forgeAdvice(p, spec, 1); assert.equal(JSON.stringify(p), before, 'the piece itself is not touched');
});
test('first blow after the furnace: light knocks the scale off, strong leaves pits', () => {
  const a = finishHeat(piece(1150)), b = finishHeat(piece(1150)), s = { h: 50, tol: 1.5 };
  assert.equal(strike(a, 0.3).scale, 'off'); assert.equal(strike(a, 1).scale, null); assert.ok(!hammerVerdict(a, s).defects.some(d => d.key === 'pits'));
  assert.equal(strike(b, 1).scale, 'pits'); assert.equal(hammerVerdict(b, s).defects.find(d => d.key === 'pits').penalty, 4);
  finishHeat(b); strike(b, 1); assert.equal(hammerVerdict(b, s).defects.find(d => d.key === 'pits').penalty, 8);
});
test('нижче 50 балів партію не приймають; повторюємо операцію з найбільшим зауваженням', () => {
  assert.ok(rejected({ quality: 49, scrap: false })); assert.ok(!rejected({ quality: 50, scrap: false })); assert.ok(rejected({ quality: 90, scrap: true }));
  assert.equal(redoOp([{ op: 'inspect', penalty: 20 }, { op: 'hammer', penalty: 15 }]), 'heat'); assert.equal(redoOp([{ op: 'temper', penalty: 40 }]), 'quench'); assert.equal(redoOp([{ op: 'heat', penalty: 30 }, { op: 'quench', penalty: 5, scrap: true }]), 'quench'); assert.equal(redoOp([{ op: 'inspect', penalty: 20 }]), 'inspect');
});

// Піч і молот питають ту саму модель: що похвалила піч, того молот не завертає
const FORGED = ORDERS.map(o => normalizeJob(jobOf(o))).filter(j => j.ops.includes('hammer'));
const heated = (material, spec, T) => finishHeat(Object.assign(newPiece(material, spec.stock), { T, Tpeak: T }));
const wait = (p, s, onDie) => { for (let k = 0; k < s * 10; k++) coolStep(p, 0.1, onDie); };
const tooCool = v => v.defects.some(d => d.key === 'underheat' || d.key === 'lowHeat');
test('furnace and hammer never contradict each other: every steel, every forged order, every temperature', () => {
  assert.ok(FORGED.length >= 3);
  for (const { id, spec } of FORGED) for (const material of Object.keys(MATERIALS)) {
    const f = MATERIALS[material].forge;
    for (let T = f.Tmin - 60; T <= f.Tmax; T += 5) {
      const p = heated(material, spec, T), v = heatVerdict(p, spec), at = `${id} ${material} ${T}`;
      if (tooCool(v)) { assert.ok(v.quality < 100, at + ': no full marks'); assert.equal(forgeAdvice(carried(p), spec), 'reheat', at + ': the hammer agrees'); continue; }
      wait(p, 2.3); wait(p, 1, true);                                              // дорога й перший замах
      for (let n = 0; n < 40 && p.h > spec.h + spec.tol && p.T >= f.Tmin; n++) { assert.notEqual(forgeAdvice(p, spec), 'reheat', `${at}: sent back after ${n} blows at ${p.T.toFixed(0)}`); strike(p, p.skin ? 0.4 : 1); wait(p, 1.2, true); }
    }
  }
});
test('every forged order can be made in one heat, with a window of at least 30 degrees below the upper limit', () => {
  for (const { id, material, spec } of FORGED) {
    const f = MATERIALS[material].forge, p = heated(material, spec, f.Tmax - 30), v = heatVerdict(p, spec); assert.ok(!tooCool(v) && v.quality >= 90, id);
    wait(p, 2.3); for (let n = 0; n < 40 && p.h > spec.h + spec.tol; n++) { strike(p, p.skin ? 0.4 : 1); wait(p, 1.2, true); }
    assert.ok(p.h <= spec.h + spec.tol && !p.coldBlows && !p.cracked, id);
    assert.ok(tooCool(heatVerdict(heated(material, spec, 900), spec)), id + ': 900 °C is not enough');
  }
});
test('saved state is plain JSON and brings the flow back', () => {
  const job = normalizeJob(jobOf(ORDERS[0])), flow = createFlow(job), piece = heated(job.material, job.spec, 1150);
  flow.record('heat', { Tf: 1200 }, { ...heatVerdict(piece, job.spec), curve: [{ x: 0, y: 20 }] }); flow.accept();
  const s = packState('forge', job, flow, { piece, spoiled: 1 }), text = JSON.stringify(s); assert.deepEqual(JSON.parse(text), s); assert.ok(!text.includes('curve'));
  piece.T = 20; flow.record('hammer', {}, { quality: 0, scrap: true, defects: [] }); assert.equal(JSON.stringify(s), text, 'later work does not touch the saved state');
  assert.ok(fits(s, 'forge', job, job.ops)); const b = createFlow(job, JSON.parse(text));
  assert.equal(b.current, 'hammer'); assert.equal(b.result('heat').quality, flow.result('heat')?.quality ?? s.steps[0].res.quality); assert.equal(b.params('heat').Tf, 1200); assert.equal(s.piece.T, 1150);
  b.record('hammer', {}, { quality: 90, scrap: false, defects: [] }); assert.equal(JSON.stringify(s), text, 'nor does the resumed flow');
  assert.ok(!fits(s, 'profile', job, job.ops)); assert.ok(!fits(s, 'forge', { id: 'other' }, job.ops)); assert.ok(!fits(s, 'forge', job, ['heat'])); assert.ok(!fits(null, 'forge', job, job.ops)); assert.ok(!fits({ ...s, v: 0 }, 'forge', job, job.ops));
});
test('back into the furnace without a blow is the same heat: no extra heat, no double scale', () => {
  const spec = FORGED[0].spec, p = heated('st45', spec, 900); p.T = p.Tpeak = 1100; finishHeat(p);
  const once = heated('st45', spec, 1100); assert.equal(p.heats, 1); assert.ok(Math.abs(p.scaleLoss - once.scaleLoss) < 1e-9);
  strike(p, 0.4); finishHeat(p); assert.equal(p.heats, 2); assert.ok(p.scaleLoss > once.scaleLoss);
});
