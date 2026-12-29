import test from 'node:test';
import assert from 'node:assert';
import { MATERIALS } from '../src/ported/sim/materials.js';
import { simulateDieForging, DIE_PARTS } from '../src/plant/sim.js';
import { normalizeJob, newPiece, billetOfMass, heatStep, coolStep, finishHeat, heatVerdict, strike, forgeAdvice, hammerVerdict, indent, rightDecision, inspectVerdict, createFlow, packState, fits, summary, rejected, redoOp, carried, dieCloses, hardnessEdge, EDGE, HARDNESS, hasPress, hasInductor, robotCarries, heatClock, burnOff, dieStock, heatWindow } from '../src/plant/logic.js';
import { restY, coilLength } from '../src/plant/heater.js';
import { readFileSync, readdirSync } from 'node:fs';
import { UI } from '../src/plant/texts.js';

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
  assert.equal(kind(treat('washer45', { Taust: 840, medium: 'water', Ttemper: 585 })), 'hold');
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

test('the furnace does not praise a heat with which no press can close the die', () => {
  const mat = 'st40x', f = MATERIALS[mat].forge, m = DIE_PARTS.gear.massKg, spec = { part: 'gear', die: true }, at = T => finishHeat({ ...newPiece(mat, billetOfMass(m * 1.14, MATERIALS[mat].rho)), T, Tpeak: T });
  const good = T => { for (let k = 1; k <= 1.5; k += 0.05) for (let flashT = 0.8; flashT <= 4; flashT += 0.1) if (!simulateDieForging({ material: mat, part: 'gear', T0: T, stockMassKg: m * k, flashT, press: 'crank40' }).scrap) return true; return false; };
  let low = 0, fine = 0;
  for (let T = f.Tmin; T <= f.Tmax; T += 10) { const v = heatVerdict(at(T), spec), said = v.defects.some(d => d.key === 'lowHeatDie'); assert.equal(said, !good(T), `${T} °C: the furnace and the press agree`); said ? low++ : fine++; if (said) assert.ok(v.quality < 100); }
  assert.ok(low > 0 && fine > low, `${low} low, ${fine} fine`);
  assert.ok(!heatVerdict(at(f.Tmin + 10)).defects.some(d => d.key === 'lowHeatDie'), 'no press in the route – no such remark');
  assert.ok(heatVerdict(at(f.Tmin - 40), spec).defects.every(d => d.key !== 'lowHeatDie'), 'below the range there is one remark, not two');
  assert.equal(dieCloses(mat, 'no such part', 900), true);
});

// Картка відпуску, твердомір і рішення контролера не сперечаються: усі замовлення, усі середовища, усі температури відпуску, багато різних трійок уколів
const TREATED = ORDERS.map(o => normalizeJob(jobOf(o))).filter(j => j.ops.includes('temper') && j.spec.hrc);
const anneal = ({ material, spec }, medium, Taust, soakMin, Ttemper, temperH) => hardnessEdge(simulateHeatTreat({ material, d: spec.section, Taust, soakMin, medium, Ttemper, temperH, target: { hrc: spec.hrc } }), spec.hrc);
const probe = (hrc, R, seed) => { const v = []; for (let i = 0; v.length < 3 && i < 200; i++) { const a = i * 2.4 + seed, r = R * (0.2 + 0.6 * ((i * 0.37 + seed * 0.31) % 1)), q = indent(hrc, { x: Math.cos(a) * r, y: Math.sin(a) * r }, v, R); if (q.ok) v.push(q); } return v.reduce((s, q) => s + q.hrc, 0) / 3; };
test('the tester never contradicts the tempering result: a reading outside the drawing always has a cause to fix', () => {
  let out = 0, edge = 0; for (const j of TREATED) for (const medium of ['water', 'oil', 'air']) for (let T = 150; T <= 700; T += 5) {
    const res = anneal(j, medium, 860, 40, T, 1.5); if (res.scrap) continue; const hard = res.defects.filter(d => HARDNESS.includes(d.key)); assert.ok(hard.length < 2);
    if (hard[0]?.key.startsWith('edge')) edge++;
    for (let s = 0; s < 6; s++) {
      const m = probe(res.hrcSurface, 24, s), right = inspectVerdict('accept', { scrap: false, meanHrc: m, hrc: j.spec.hrc, h: null, spec: j.spec }).right, at = `${j.id} ${medium} ${T} °C: ${res.hrcSurface.toFixed(2)} HRC, measured ${m.toFixed(2)}`;
      if (right === 'rework') { out++; assert.equal(hard.length, 1, at + ' – no cause'); assert.equal(hard[0].fix, m < j.spec.hrc[0] ? 'reharden' : 'retemper', at); } else assert.ok(!hard.length || hard[0].key.startsWith('edge'), at + ' – accepted, yet called off-limits');
    }
  }
  assert.ok(out > 100 && edge > 20);
});
test('winch40x: oil from 860 °C, 35 min, tempered at 565 °C for 1.5 h is at the lower limit and goes back to hardening', () => {
  const j = TREATED.find(q => q.id === 'winch40x'), res = anneal(j, 'oil', 860, 35, 565, 1.5); assert.deepEqual(res.defects.map(d => [d.key, d.fix, d.penalty]), [['edgeLow', 'reharden', EDGE.penalty]]); assert.equal(res.quality, 100 - EDGE.penalty);
  const v = inspectVerdict('rework', { scrap: false, meanHrc: 27.83, hrc: j.spec.hrc, h: 27, spec: j.spec }); assert.equal(v.right, 'rework'); assert.equal(v.defects.length, 0);
  assert.equal(redoOp([{ op: 'temper', ...res.defects[0] }]), 'quench');
});
test('every treated order keeps a wide tempering window with 100 points', () => {
  for (const j of TREATED) { const n = Math.max(...['water', 'oil'].map(m => { let k = 0; for (let T = 150; T <= 700; T += 10) if (anneal(j, m, 850, Math.max(20, j.spec.section), T, 1.5).quality === 100) k++; return k; })); assert.ok(n >= 6, `${j.id}: ${n * 10} °C`); }
});
test('height is judged by the number the caliper shows', () => {
  const s = { h: 27, tol: 1, stock: { d: 50, h: 80 } }, p = { ...newPiece('st40x', s.stock), h: 28.04, d: 80 }; assert.ok(!hammerVerdict(p, s).defects.some(d => d.key === 'tooTall')); assert.ok(hammerVerdict({ ...p, h: 28.06 }, s).defects.some(d => d.key === 'tooTall'));
});

// ---------- одна порада печі, зауваження про окалину – один раз ----------
test('furnace: «too little» and «too much scale» name the same range, and inside it nothing better is asked for', () => {
  for (const o of ORDERS) {
    const j = normalizeJob(jobOf(o)); if (!j.ops.includes('hammer')) continue; const f = MATERIALS[j.material].forge, at = T => { const p = newPiece(j.material, j.spec.stock); p.T = p.Tpeak = T; finishHeat(p); return heatVerdict(p, j.spec); };
    const said = new Set(), q = new Map(); for (let T = f.Tmin; T <= f.Tmax; T += 5) { const v = at(T); q.set(T, v); for (const d of v.defects) if (d.vars.lo) said.add(`${d.vars.lo}–${d.vars.hi}`); else assert.equal(d.key, '', `${o.id} ${T}: зауваження без поради`); }
    assert.equal(said.size, 1, `${o.id}: ${[...said]}`); const [lo, hi] = [...said][0].split('–').map(Number), best = Math.max(...[...q.values()].map(v => v.quality));
    for (const [T, v] of q) { if (T >= lo && T <= hi) assert.ok(v.quality >= best - 2 && !v.defects.some(d => d.key.startsWith('low')), `${o.id} ${T}: ${v.quality}`); else assert.ok(v.quality < 100, `${o.id} ${T}`); }
    if (best < 100) assert.ok(q.get(hi).defects.every(d => d.key === 'scale' && d.say === 'scaleNeed'), `${o.id}: окалина неминуча – так і сказано`);
  }
});
test('summary: scale costs its points but the remark is made only once, at the furnace', () => {
  const r = summary([{ op: 'heat', attempts: 1, res: { defects: [{ key: 'scale', say: 'scaleNeed', penalty: 5, vars: {} }] } }, { op: 'hammer', attempts: 1, res: { defects: [{ key: 'heightOff', penalty: 4, vars: {} }] } }]);
  assert.deepEqual([r.quality, r.scale, r.defects.map(d => d.key)], [91, 5, ['heightOff']]); assert.equal(summary([{ op: 'heat', attempts: 1, res: { defects: [] } }]).scale, 0);
});
test('scale is called unavoidable only when a cooler billet really cannot be finished in one heat', () => {
  const spec = { stock: { d: 50, h: 80 }, h: 27, tol: 1 }, v = heatVerdict(heated('st40x', spec, 1190), spec), s = v.defects.find(d => d.key === 'scale'); assert.equal(s.say, 'scaleNeed'); assert.ok(tooCool(heatVerdict(heated('st40x', spec, s.vars.lo - 10), spec)) && !tooCool(heatVerdict(heated('st40x', spec, s.vars.lo + 5), spec)));
});
test('every forged order has a clean heat of at least 40 degrees and takes 8 to 14 blows', () => {
  for (const { id, material, spec } of FORGED) {
    const f = MATERIALS[material].forge, ok = []; for (let T = f.Tmin; T <= f.Tmax; T += 2) if (heatVerdict(heated(material, spec, T), spec).quality === 100) ok.push(T); assert.ok(ok.length * 2 >= 40, `${id}: ${ok[0]}…${ok.at(-1)}`);
    const p = heated(material, spec, ok[ok.length >> 1]); wait(p, 2.3); while (p.h > spec.h + spec.tol * 0.8 && p.blows < 40) { const left = p.h - spec.h; strike(p, p.skin ? 0.36 : left > 3 ? 1 : 0.65); wait(p, 1, true); }
    assert.ok(p.blows >= 8 && p.blows <= 14, `${id}: ${p.blows} blows`); assert.equal(hammerVerdict(p, spec).defects.filter(d => d.key !== 'heightOff').length, 0, id);
  }
});

test('прес у залі: у чужій кузні завжди, у власному цеху – лише куплений', () => {
  const forge = ['heat', 'hammer'], die = ['heat', 'die'];
  assert.equal(hasPress({ ops: forge }), true); assert.equal(hasPress({ ops: forge, own: true, kit: [] }), false); assert.equal(hasPress({ ops: forge, own: true }), false);
  assert.equal(hasPress({ ops: forge, own: true, kit: ['inductor', 'robot'] }), false); assert.equal(hasPress({ ops: forge, own: true, kit: ['press40'] }), true);
  assert.equal(hasPress({ ops: die, own: true, kit: [] }), true, 'замовлення без преса не зробити: зала не має зависнути');
});

test('індуктор і робот діють лише у власному цеху й лише куплені; заготовку робот несе, коли після нагріву одразу штампують', () => {
  const die = ['heat', 'die', 'quench'], hammer = ['heat', 'hammer', 'quench'], kit = ['inductor', 'press40', 'robot'];
  assert.equal(hasInductor({ ops: die, own: true, kit }), true); assert.equal(hasInductor({ ops: die, own: true, kit: [] }), false); assert.equal(hasInductor({ ops: die, kit }), false); assert.equal(hasInductor({ ops: die }), false);
  assert.equal(robotCarries({ ops: die, own: true, kit }), true); assert.equal(robotCarries({ ops: hammer, own: true, kit }), false); assert.equal(robotCarries({ ops: die, own: true, kit: ['press40'] }), false); assert.equal(robotCarries({ ops: die, kit }), false);
});

test('множник угару tune.scale: без нього все як було, з ним окалини менше й у вердикті, і в штампі', () => {
  const at = k => { const p = piece(1150); if (k != null) p.scaleK = k; finishHeat(p); return p; }, a = at(null), one = at(1), low = at(0.3), spec = { die: true, part: 'gear' };
  assert.equal(one.scaleLoss, a.scaleLoss); assert.ok(Math.abs(low.scaleLoss - 0.3 * a.scaleLoss) < 1e-12);
  assert.ok(a.scaleLoss > 0.02 && low.scaleLoss < 0.01, `угар ${a.scaleLoss} і ${low.scaleLoss}`);
  assert.ok(heatVerdict(a, spec).defects.some(d => d.key === 'scale')); assert.ok(!heatVerdict(low, spec).defects.some(d => d.key === 'scale'));
  assert.ok(heatWindow(low, spec).hi >= heatWindow(a, spec).hi);
  assert.equal(dieStock(a, 2.5, 1150), 2.5);                                                             // без множника модель отримує ту саму масу
  const run = p => simulateDieForging({ material: 'st45', part: 'gear', T0: 1150, stockMassKg: dieStock(p, 2.5, 1150), flashT: 1.8, press: 'crank40' });
  const metal = (p, r) => r.flashKg + DIE_PARTS.gear.V * r.fill * MATERIALS.st45.rho * 1e-9;                 // що залишилося після угару: поковка й облой
  for (const p of [a, one, low]) assert.ok(Math.abs(metal(p, run(p)) - 2.5 * (1 - burnOff(p, 1150))) < 1e-9);
});

test('індуктор: заготовка лежить на напрямних і проходить в отвір котушки', () => {
  for (const d of [32, 40, 45, DIE_PARTS.gear.D * 0.62, DIE_PARTS.flange.D * 0.62]) { const r = d / 2000, y = restY(r); assert.ok(Math.abs(Math.hypot(y + 0.046, 0.024) - (r + 0.009)) < 1e-12); assert.ok(Math.abs(y) + r < 0.066, `⌀${d} не проходить`); }
  assert.ok(Math.abs(coilLength(2) - 3.05) < 1e-9);
});

test('час нагріву tune.time: піч показує час моделі, індуктор без числа мовчить, з числом показує свій', () => {
  const ops = ['heat', 'die'], kit = ['inductor'];
  assert.equal(heatClock({ ops }), 1); assert.equal(heatClock({ ops, own: true, kit: ['press40'], tune: { time: 0.1 } }), 1);
  assert.equal(heatClock({ ops, own: true, kit, tune: { clean: true } }), null); assert.equal(heatClock({ ops, own: true, kit }), null); assert.equal(heatClock({ ops, own: true, kit, tune: { time: 0.1 } }), 0.1);
});

test('назви у вікнах підсумку без двокрапки: її ставить саме вікно', () => {
  for (const l of ['uk', 'en', 'de']) assert.ok(!/[:{]/.test(UI.spoiled[l]), UI.spoiled[l]);
  const dir = new URL('../src/plant/', import.meta.url); for (const f of readdirSync(dir, { recursive: true })) if (f.endsWith('.js')) assert.ok(!/fill\([^()]*: '' \}\)/.test(readFileSync(new URL(f, dir), 'utf8')), `${f}: порожня підстановка лишає двокрапку`);
});

test('порада для штампування називає нагрів, з якого поковка виходить без зауважень, а не лише придатною', () => {
  for (const [material, part] of [['st45', 'gear'], ['st40x', 'gear'], ['st40x', 'flange']]) {
    const w = heatWindow({ ...newPiece(material, { d: 60, h: 110 }), T: 1100, Tpeak: 1100 }, { die: true, part });
    assert.ok(w.clean && w.lo < w.hi, `${material} ${part}: ${w.lo}–${w.hi}`);
    assert.ok(dieCloses(material, part, w.lo, true) && !dieCloses(material, part, w.lo - 5, true));
  }
});
