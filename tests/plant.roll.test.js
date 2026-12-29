// Прокатний цех: лише висновки, без сцени.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CUTS, LIMIT, OPS, TERMS, angles, atShears, calmer, cutVerdict, cuts, done, failVars, heatOf, lengthOf, normalizeJob, repairs, rollAll, rollPass, rollResult, slab, slabKg, slabsOf, stripKg } from '../src/plant/shops/roll/logic.js';
import { DEFECT, NAMES, WHY } from '../src/plant/shops/roll/texts.js';
import { simulateRolling } from '../src/ported/sim/rolling.js';

const job = normalizeJob({ id: 't', material: 'st3', ops: ['roll'] }), near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m ?? ''} ${a} ≠ ${b}`), THREE = [40, 30, 20, 12], FIVE = [40, 30, 22, 17, 14, 12];
const model = (T0, passes, sched) => simulateRolling({ material: 'st3', h0: 40, h1: 12, b: job.spec.b0, T0, passes, sched, stand: TERMS.stand, D: TERMS.D, lube: TERMS.lube, v: TERMS.v, annealEvery: 0 });
const temps = () => { const o = []; for (let T = TERMS.heat.min; T <= TERMS.heat.max; T += 20) o.push(T); return o; };

test('прохід за проходом виходить те саме, що й у моделі за один раз; межа способу – метал від 800 °C', () => {
  let n = 0, low = Infinity; for (const T of temps()) for (const s of ['dh', 'eps', 'taper']) for (let k = 2; k <= 9; k++) {
    const m = model(T, k, s), r = rollAll(job, T, m.hs), at = `${T} °C, ${k} × ${s}`; assert.equal(r.fail?.key ?? null, m.fail?.key ?? null, at); assert.equal(r.fail?.pass ?? null, m.fail?.pass ?? null, at);
    m.passes.forEach((p, i) => { const q = r.passes[i]; low = Math.min(low, p.T); near(q.T, p.T, 0.5, at); near(q.F / 1e6, p.F / 1e6, 0.002, at); near(q.P / 1e3, p.P / 1e3, 0.5, at); near(q.b, p.b, 0.01, at); }); n++;
    if (!m.fail) { const a = rollResult(job, T, m.hs), ours = m.defects.filter(d => !(d.key === 'rlScale' && T <= TERMS.scaleFree)), off = m.defects.filter(d => !ours.includes(d)).reduce((q, d) => q + d.penalty, 0), more = Math.min(TERMS.extraMax, Math.max(0, k - TERMS.enough) * TERMS.extra);   // дві навмисні різниці з моделлю: окалина до scaleFree і зайві проходи
      if (!m.scrap) assert.ok(Math.abs(a.quality - Math.max(0, m.quality + off - more)) <= 1, `${at}: ${a.quality}, модель ${m.quality}`); assert.deepEqual(a.defects.map(d => d.key).filter(d => d !== 'extra').sort(), ours.map(d => d.key).sort(), at); assert.equal(a.defects.some(d => d.key === 'extra'), k > TERMS.enough, at); near(a.Tend, m.Tend, 0.5, at); }
  } assert.ok(n > 400); assert.ok(low >= 800, `найхолодніший прохід ${low} °C`);
});
test('у цеху метал не холоне нижче 800 °C навіть за найповільнішого розкладу, який ще має сенс', () => {
  for (const T of temps()) for (const step of [4, 5, 6]) { const hs = [40]; while (hs.at(-1) > 12) hs.push(Math.max(12, hs.at(-1) - step)); const r = rollAll(job, T, hs); if (!r.fail) assert.ok(r.end.T >= 800, `${T} °C по ${step} мм: ${r.end.T}`); }
});
test('перший прохід за 1150 °C: 12 мм проходить, далі стає двигун, потім не витримує кліть, потім ковзають валки', () => {
  const key = d => rollPass(job, slab(job, 1150), 40 - d).fail, all = Array.from({ length: 28 }, (_, i) => key(i + 1)); assert.equal(all.lastIndexOf(null) + 1, 13); assert.equal(all.indexOf('rlStall') + 1, 14); assert.equal(all.indexOf('rlNoBite') + 1, 27);
  const order = [null, 'rlStall', 'rlOverload', 'rlNoBite']; for (let i = 1; i < all.length; i++) assert.ok(order.indexOf(all[i]) >= order.indexOf(all[i - 1]), `${i + 1} мм`);
  for (const T of temps()) assert.ok(rollPass(job, slab(job, T), 34).fail === null, `6 мм за ${T} °C`);
});
test('ковзання – рівно там, де кут захоплення більший за кут тертя', () => { for (const T of [1000, 1150, 1250]) for (let d = 1; d <= 28; d++) { const r = rollPass(job, slab(job, T), 40 - d), a = angles(job, d, r.pass.T); assert.equal(a.bite > a.grip, r.fail === 'rlNoBite', `${T} °C, ${d} мм`); } });
test('три проходи вдаються від 1130 °C, п\'ять – уже з 1050 °C', () => {
  for (const T of [1000, 1050, 1100, 1120]) assert.ok(rollResult(job, T, THREE).scrap, `${T}`); for (const T of [1130, 1150, 1200, 1250]) assert.ok(rollResult(job, T, THREE).quality >= 90, `${T}`);
  assert.equal(rollResult(job, 1050, FIVE).quality, 100); assert.ok(rollResult(job, 1000, FIVE).scrap); assert.ok(atShears(THREE) && atShears(FIVE) && !atShears([40, 30, 12])); assert.ok(done(job, THREE) && !done(job, [40, 30]));
});
test('за два проходи не прокатати, доки піч у межах для сталі', () => { for (const T of temps().filter(t => t <= heatOf(job, t).max)) for (let h = 13; h < 40; h++) assert.ok(rollAll(job, T, [40, h, 12]).fail, `${T} °C, 40-${h}-12`); });
test('кожен дефект пояснено трьома реченнями-рядками, кожну зупинку – на пульті; числа підставляються', () => {
  for (const [k, t] of Object.entries(DEFECT)) for (const l of ['uk', 'en', 'de']) assert.equal(t[l].split('\n').length, 3, `${k} ${l}`);
  for (const k of ['rlNoBite', 'rlStall', 'rlOverload']) { const d = { rlNoBite: 28, rlStall: 18, rlOverload: 25 }[k], r = rollPass(job, slab(job, 1150), 40 - d); assert.equal(r.fail, k); const v = failVars(job, r); for (const l of ['uk', 'en', 'de']) for (const [, name] of WHY[k][l].matchAll(/\{(\w+)\}/g)) assert.ok(v[name] != null, `${k} ${name}`); }
  for (const T of [900, 1000, 1250, 1300, 1320]) for (const hs of [THREE, FIVE, [40, 12], [40, 34, 28, 23, 19, 15, 12]]) for (const d of rollResult(job, T, hs).defects) { assert.ok(d.text, d.key); for (const l of ['uk', 'en', 'de']) for (const [, name] of d.text[l].matchAll(/\{(\w+)\}/g)) assert.ok(d.vars[name] != null, `${d.key} ${name}`); }
  for (const op of OPS) for (const s of ['op', 'station', 'cards']) assert.ok(NAMES[s][op]?.de, `${s} ${op}`);
});
test('куди повертатися: перегрів – до печі, зламаний прохід – до розкладу', () => { assert.deepEqual(repairs(rollResult(job, 1300, FIVE)), { slab: true, bite: false }); assert.deepEqual(repairs(rollResult(job, 1050, THREE)), { slab: false, bite: true }); });
test('гарячіший сляб м\'якший, але втрачає більше металу', () => { let a = null; for (const T of temps()) { const b = heatOf(job, T); if (a) { assert.ok(b.resist < a.resist); assert.ok(b.scaleKg > a.scaleKg); } a = b; } assert.equal(heatOf(job, 1050).defects.length, 0); assert.ok(heatOf(job, 1260).defects.some(d => d.key === 'rlAboveMax')); });
test('об\'єм сталий: сляб дає рівно три штаби за будь-якого вдалого режиму', () => {
  let n = 0, min = 1e9; for (const T of temps()) for (let a = 5; a <= 13; a++) for (let b = 4; b <= 12; b++) for (const c of [3, 5, 8]) { const hs = [40, 40 - a]; for (const d of [b, c, c, c, c, c]) if (hs.at(-1) > 12) hs.push(Math.max(12, hs.at(-1) - d)); if (hs.at(-1) > 12) continue; const r = rollResult(job, T, hs); if (r.fail) continue; n++; const q = cuts(job, r); assert.equal(q.n, 3, `${T} ${hs}`); near(q.L * r.h * r.b, 40 * job.spec.b0 * job.spec.L0 * (1 - r.scale), 1); near(q.crop + q.n * 1000 + q.rest, q.L, 1e-6); near(r.b, job.spec.b1, 4); min = Math.min(min, q.rest); } assert.ok(n > 300 && min >= 0, `${n} режимів, найменший залишок ${min}`);
  const r = rollResult(job, 1150, THREE); assert.deepEqual(CUTS.map(k => cutVerdict(job, r, k).key), ['few', 'ok', 'many', 'many']); assert.equal(slabsOf(job, r), 167); assert.ok(cutVerdict(job, r, 4).last < 250); assert.ok(cutVerdict(job, r, 2).lost > 1000); near(lengthOf(job, r), 3220, 10);
});
test('маса: сляб 62 кг, штаба 18,8 кг, партія важить 9,4 т', () => { near(slabKg(job), 62.5, 0.1); near(stripKg(job), 18.84, 0.01); near(stripKg(job) * job.spec.count, 9420, 1); assert.equal(LIMIT.Fmax, 2e6); assert.equal(LIMIT.Pmax, 350e3); });
/** Гравець, який нічого не рухає: лише «Прокатати» і «Новий сляб» → розклад і невдалі обтиснення */
const clicker = (T, start = TERMS.dh) => { let hs = [40], dh = start; const bad = []; while (!done(job, hs) && bad.length < 30) { dh = Math.min(dh, hs.at(-1) - 12); const r = rollPass(job, rollAll(job, T, hs).end, hs.at(-1) - dh); if (r.fail) { bad.push(dh); dh = calmer(hs, dh); } else hs = [...hs, hs.at(-1) - dh]; } return { hs, bad }; };
test('зі стартовими значеннями весь розклад до 12 мм проходить без збою і без зауважень', () => {
  const { hs, bad } = clicker(TERMS.heat.start); assert.deepEqual(bad, []); assert.deepEqual(hs, [40, 32, 24, 16, 12]); assert.equal(rollResult(job, TERMS.heat.start, hs).quality, 100);
});
test('після невдачі повзунок пропонує останнє вдале обтиснення, інакше стартове, і ніколи те саме, що не вдалося', () => {
  assert.equal(calmer([40], 15), 8); assert.equal(calmer([40, 33], 12), 7); assert.equal(calmer([40, 30], 10), 8); assert.equal(calmer([40, 32], 8), 6); assert.equal(calmer([40], 1), 1);
  for (let T = TERMS.heat.min; T <= 1250; T += 10) for (let d = 1; d <= 28; d++) { const { hs, bad } = clicker(T, d); assert.ok(done(job, hs) && bad.length <= 4, `${T} °C від ${d} мм: ${hs} після невдач ${bad}`); }
});

// Ребра жорсткості 10 × 250 × 800 для київських балок
const rib = normalizeJob({ id: 'rib', material: 'st3', ops: ['roll'], spec: { h0: 40, b0: 236, L0: 930, h1: 10, b1: 250, L1: 800, count: 560 } });
test('ребра: стартові 1100 °C по 8 мм зупиняють двигун, гарячіше або обережніше – чисто; із сляба рівно чотири', () => {
  const EIGHT = [40, 32, 24, 16, 10], SOFT = [40, 31, 22, 15, 10];
  for (const T of [1100, 1150]) { const r = rollResult(rib, T, EIGHT); assert.equal(r.fail.key, 'rlStall'); assert.equal(r.fail.pass, 3); }
  for (const [T, hs] of [[1200, EIGHT], [1150, SOFT], [1100, [40, 33, 27, 21, 15, 10]]]) { const r = rollResult(rib, T, hs); assert.equal(r.quality, 100); assert.equal(cuts(rib, r).n, 4); assert.ok(lengthOf(rib, r) < 3900); }   // довша штаба вперлася б у піч
});
