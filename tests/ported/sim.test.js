import test from 'node:test';
import assert from 'node:assert';
import { simulateUpsetting } from '../../src/ported/sim/upsetting.js';
import { simulateDrawing } from '../../src/ported/sim/drawing.js';

const up = (o) => simulateUpsetting({ material: 'st3', d0: 40, partD: 70, partH: 25, T0: 1150, lube: 'dry', press: 'screw', v: 150, ...o });

test('hot upsetting of St3 on 1 MN screw press works', () => {
  const r = up({});
  assert.ok(r.ok, JSON.stringify(r.defects));
  assert.ok(r.Fpeak < 1e6 && r.Fpeak > 1e5, 'Fpeak ' + r.Fpeak);
});
test('cold upsetting of St3 stalls the screw press', () => {
  const r = up({ T0: 20 });
  assert.ok(r.stalled || r.crackAt, JSON.stringify(r.defects));
});
test('cold St3 on hydraulic press: large force', () => {
  const r = up({ T0: 20, press: 'hydro', v: 20, lube: 'oil' });
  assert.ok(r.Fpeak > 1e6, 'F=' + r.Fpeak);
});
test('slender billet buckles', () => {
  const r = up({ d0: 30 });
  assert.ok(r.defects.some(d => d.key === 'buckling'));
});
test('burning', () => {
  assert.ok(up({ T0: 1470 }).scrap);
});
test('Al: hot 470 OK; annealed (O) АД31 also upsets cold to ε ≈ 1.4 without cracks; 600 °C burns', () => {
  const ok = simulateUpsetting({ material: 'al', d0: 40, partD: 80, partH: 15, T0: 470, lube: 'graphite', press: 'screw', v: 550 });
  assert.ok(ok.ok, JSON.stringify(ok.defects) + ' F=' + ok.Fpeak);
  const cold = simulateUpsetting({ material: 'al', d0: 40, partD: 80, partH: 15, T0: 20, lube: 'oil', press: 'hydro', v: 30 });
  assert.ok(!cold.crackAt && !cold.scrap, JSON.stringify(cold.defects));
  assert.ok(simulateUpsetting({ material: 'al', d0: 40, partD: 80, partH: 15, T0: 600, lube: 'graphite', press: 'screw', v: 550 }).scrap);
});
test('screw press is energy-bound: several blows, too many → no energy; hydraulic press is force-bound', () => {
  const hub = up({ v: 550 });
  assert.ok(hub.ok && hub.blows >= 2 && hub.W > 5000, `blows ${hub.blows} W ${hub.W}`);
  const big = simulateUpsetting({ material: 'st45', d0: 70, partD: 120, partH: 40, T0: 1150, lube: 'graphite', press: 'screw', v: 550 });
  assert.ok(big.scrap && big.defects.some(d => d.key === 'noEnergy' || d.key === 'stalled'), JSON.stringify(big.defects));
  assert.equal(simulateUpsetting({ material: 'st45', d0: 70, partD: 120, partH: 40, T0: 1150, lube: 'graphite', press: 'hydro', v: 30 }).blows, 1);
});
test('cooling: short contact on fast machines chills little; slow hydraulic press chills a lot', () => {
  const fast = up({ v: 550 }), slow = up({ press: 'hydro', v: 5 });
  assert.ok(fast.Tstart > 1100, 'transfer loss ≈ 30 K, not 60');
  assert.ok(slow.Tstart - slow.Tlow > 100 && fast.Tstart - fast.Tlow < 40, `${slow.Tstart - slow.Tlow} / ${fast.Tstart - fast.Tlow}`);
});
test('scale loss: parabolic oxidation, none for Al, less for Cu in its forging range', () => {
  const s = (m, T) => simulateUpsetting({ material: m, d0: 40, partD: 70, partH: 25, T0: T, lube: 'graphite', press: 'hydro', v: 30 }).scaleLoss;
  assert.ok(s('st3', 1200) > 0.025 && s('st3', 1200) < 0.035 && s('st3', 800) < 0.005);
  assert.equal(s('al', 480), 0);
  assert.ok(s('cu', 850) < 0.5 * s('st3', 1150));
});
test('Cu cold with d0=40 works', () => {
  const r = simulateUpsetting({ material: 'cu', d0: 40, partD: 50, partH: 12, T0: 20, lube: 'oil', press: 'screw', v: 150, maxTemp: 200 });
  assert.ok(r.ok, JSON.stringify(r.defects) + ' F=' + r.Fpeak);
});

const dr = (o) => simulateDrawing({ material: 'st3', dIn: 6.5, dOut: 2.0, passes: 7, alphaDeg: 8, lube: 'soap', annealEvery: 0, finalAnneal: false, speed: 2, ...o });
test('reasonable wire route works', () => {
  const r = dr({});
  assert.ok(!r.scrap, JSON.stringify(r.defects));
  assert.ok(r.maxRatio < 0.75, 'ratio ' + r.maxRatio);
});
test('too few passes breaks wire', () => {
  assert.ok(dr({ passes: 2 }).broken);
});
test('optimum die angle exists', () => {
  const s = a => dr({ alphaDeg: a }).maxRatio;
  assert.ok(s(8) < s(2) && s(8) < s(20), [s(2), s(8), s(20)].join(','));
});
test('spring wire needs anneal but not final', () => {
  const base = { material: 's65g', dOut: 1.6, passes: 10, minUts: 1600 };
  assert.ok(dr({ ...base }).defects.some(d => d.key === 'brittle'));
  const r = dr({ ...base, annealEvery: 5 });
  assert.ok(!r.scrap, JSON.stringify(r.defects) + ' uts ' + r.uts);
  assert.ok(dr({ ...base, annealEvery: 5, finalAnneal: true }).defects.some(d => d.key === 'lowUts'));
});
