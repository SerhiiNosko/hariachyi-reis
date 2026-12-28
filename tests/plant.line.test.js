// Дільниця мехатроніки: лише висновки, без сцени.
import test from 'node:test';
import assert from 'node:assert/strict';
import { CARDS, FAULTS, FIXES, GAIN, LAW, PLACES, SENSORS, SIGNALS, STATES, TERMS, allowed, checkRule, crankAt, evalRule, faultOf, fullRule, heatLoop, lineResult, loopVerdict, normalizeJob, odd, placeSensor, pressRun, repair, secondOrder, sensorsDone, signals, stable, strokeAt, touchOf, travel, trueT } from '../src/plant/shops/line/logic.js';
import { DEFECT, WHY } from '../src/plant/shops/line/texts.js';
import { simulateDieForging, DIE_PARTS } from '../src/sim/dieforging.js';
import { MATERIALS } from '../src/ported/sim/materials.js';

const job = normalizeJob({ id: 't', material: 'st40x', ops: ['line'] }), GOOD = { touch: 300, dwell: 0 }, near = (a, b, e, m) => assert.ok(Math.abs(a - b) <= e, `${m ?? ''} ${a} ≠ ${b}`);
const settings = () => { const o = []; for (let p = GAIN.p.min; p <= GAIN.p.max; p += GAIN.p.step) for (let k = 0; k * GAIN.i.step <= GAIN.i.max + 1e-9; k++) o.push([p, +(k * GAIN.i.step).toFixed(2)]); return o; };

test('кожному місцю підходить рівно один датчик, термопара зайва, кожна відповідь пояснена', () => {
  for (const place in PLACES) { assert.deepEqual(SENSORS.filter(s => placeSensor(place, s).ok), [PLACES[place].right]); const all = SENSORS.map(s => placeSensor(place, s).text.uk); assert.equal(new Set(all).size, SENSORS.length, place); }
  const right = Object.fromEntries(Object.entries(PLACES).map(([k, v]) => [k, v.right])); assert.ok(sensorsDone(right)); assert.ok(!Object.values(right).includes('tc')); assert.ok(!sensorsDone({ ...right, die: 'ind' })); assert.ok(!sensorsDone({})); assert.ok(!sensorsDone(null));
});
test('з 240 умов правильні шість: ті самі три сигнали з «І», решта або небезпечні, або зупиняють лінію', () => {
  const n = { ok: 0, unsafe: 0, stuck: 0 }; for (const a of CARDS) for (const b of CARDS) for (const c of CARDS) for (const x of ['and', 'or']) for (const y of ['and', 'or']) { const rule = { cards: [a, b, c], ops: [x, y] }; if (!fullRule(rule)) continue; const r = checkRule(rule); n[r.verdict]++; if (r.verdict === 'ok') assert.equal([a, b, c].sort().join() + x + y, 'free,out,part' + 'andand'); }
  assert.deepEqual(n, { ok: 6, unsafe: 216, stuck: 18 });
});
test('таблиця істинності: дозвіл лише в одному з восьми станів; поганий рядок той, де бракує найменше', () => {
  const r = checkRule({ cards: ['part', 'out', 'free'], ops: ['and', 'and'] }); assert.equal(r.rows.length, 8); assert.equal(r.rows.filter(q => q.got).length, 1); assert.equal(r.row, null);
  const u = checkRule({ cards: ['part', 'out', 'belt'], ops: ['and', 'and'] }); assert.equal(u.verdict, 'unsafe'); assert.equal(u.rows.length, 16); assert.deepEqual(u.miss, ['free']); assert.ok(!allowed(u.row));
  const s = checkRule({ cards: ['part', 'inside', 'out'], ops: ['and', 'and'] }); assert.equal(s.verdict, 'stuck'); assert.ok(allowed(s.row)); assert.deepEqual(s.miss, []);
  const p = { part: true, out: false, free: false, belt: false }; assert.equal(evalRule({ cards: ['part', 'out', 'free'], ops: ['or', 'and'] }, p), true, 'І старше за АБО'); assert.equal(STATES.length, 16);
});
test('лише П: число збігається з формулами другого порядку', () => {
  for (let p = 1; p <= 10; p++) { const f = secondOrder(p), r = heatLoop(p, 0, 300), D = TERMS.set - TERMS.hold; near(TERMS.set - r.end, f.error, 0.2, 'похибка'); near((r.peak - r.end) / (r.end - TERMS.hold), f.over, 0.004, 'перерегулювання'); near(f.error, D / (1 + p), 1e-9); }
});
test('І прибирає похибку; межа стійкості – за Раусом', () => {
  near(heatLoop(4, 0.2, 300).end, TERMS.set, 0.1); const lim = (TERMS.tau1 + TERMS.tau2) * 5 / (TERMS.tau1 * TERMS.tau2), swing = i => { const c = heatLoop(4, i, 900).curve, amp = (a, b) => { const y = c.slice(a, b).map(q => q.y); return Math.max(...y) - Math.min(...y); }; return amp(-200) / amp(200, 400); };
  assert.ok(stable(4, lim * 0.95) && !stable(4, lim * 1.05)); assert.ok(swing(lim * 0.95) < 1); assert.ok(swing(lim * 1.05) > 1); for (const [p, i] of settings()) assert.ok(stable(p, i), `повзунок ${p}; ${i}`);
});
test('початкові повзунки не дають відповіді, придатних небагато, і вони поряд', () => {
  assert.equal(loopVerdict(job, GAIN.p.start, GAIN.i.start).key, 'low'); const all = settings(), ok = all.filter(([p, i]) => loopVerdict(job, p, i).ok); assert.equal(all.length, 90); assert.equal(ok.length, 25); assert.ok(ok.every(([, i]) => i > 0), 'без І не вийде');
  assert.equal(loopVerdict(job, 4, 0.4).key, 'over'); assert.equal(loopVerdict(job, 1, 0).key, 'low'); assert.equal(loopVerdict(job, 2, 0.05).key, 'slow'); assert.equal(loopVerdict(job, 4, 0.2).lim, MATERIALS.st40x.forge.Tmax);
});
test('холодна заготовка не дотискається, перегріта дає зерно', () => { const f = (p, i) => lineResult(job, { p, i, ...GOOD }); assert.ok(f(1, 0).stalled && f(1, 0).scrap); assert.equal(f(4, 0.2).quality, 100); assert.ok(f(4, 0.4).defects.some(d => d.key === 'df.overheat')); });
test('правильний закон руху один із дев\'яти; удар і холод названо окремо', () => {
  const good = []; for (const touch of LAW.touch) for (const dwell of LAW.dwell) { const r = pressRun(job, TERMS.set, { touch, dwell }); if (r.quality === 100) good.push([touch, dwell]); assert.equal(r.fill, 1); assert.ok(!r.scrap); }
  assert.deepEqual(good, [[300, 0]]); const keys = o => pressRun(job, TERMS.set, o).defects.map(d => d.key).join(); assert.equal(keys({ touch: 'crank', dwell: 0 }), 'hit'); assert.equal(keys({ touch: 100, dwell: 0 }), 'slow'); assert.equal(keys({ touch: 300, dwell: 0.5 }), 'chill'); assert.equal(keys({ touch: 'crank', dwell: 1 }), 'hit,chill');
  assert.equal(pressRun(job, TERMS.set, { touch: 'crank', dwell: 1 }).quality, 100 - 2 * TERMS.penalty);
});
test('хід – той самий, що в розрахунку штампування; кривошип – швидкість преса гри', () => {
  const g = DIE_PARTS.gear, r = simulateDieForging({ material: 'st40x', part: 'gear', press: 'crank40', T0: 1150, stockMassKg: g.massKg * 1.16, flashT: Math.round(g.hRec * 10) / 10, transfer: TERMS.transfer }); near(travel(job), r.curve.at(-1).s, 2, 'хід, мм');
  near(pressRun(job, 1150, { touch: 'crank', dwell: 0 }).Fpeak, r.Fpeak, 1e-6); const c = crankAt(travel(job)); near(travel(job) / c.t, 420, 10, 'середня швидкість'); near(touchOf(job, 'crank'), 758, 2);
});
test('рух повзуна неперервний, унизу стоїть рівно витримку', () => {
  for (const touch of LAW.touch) for (const dwell of LAW.dwell) { const law = { touch, dwell }, S = travel(job), down = touch === 'crank' ? crankAt(S).t : S / touch; near(strokeAt(job, law, 0), S, 1e-6); near(strokeAt(job, law, down), 0, 1e-6); near(strokeAt(job, law, down + dwell), 0, 1e-6); for (let t = -0.3; t < 2.5; t += 0.005) assert.ok(Math.abs(strokeAt(job, law, t + 0.005) - strokeAt(job, law, t)) < 6, `${touch} ${dwell} ${t}`); }
});
test('три несправності видно за різними сигналами, і лагодить кожну своє', () => {
  const sets = FAULTS.map(f => odd(job, GOOD, f)); assert.deepEqual(odd(job, GOOD, null), []); assert.equal(new Set(sets.map(String)).size, 3); assert.ok(sets[0].includes('out') && !sets[0].includes('free')); assert.ok(sets[1].includes('free')); assert.deepEqual(sets[2], ['force'], 'скло: температура на екрані правильна, бреше саме пірометр');
  for (const f of FAULTS) assert.deepEqual(FIXES.filter(x => repair(f, x)), [f]); assert.deepEqual([0, 1, 2, 3].map(run => faultOf(normalizeJob({ run }))), ['flag', 'curtain', 'glass', 'flag']);
  const s = signals(job, GOOD, 'flag'); assert.ok(s.stop); assert.ok(s.force.every(p => p.y === 0), 'прес не рушає без дозволу'); for (const k of SIGNALS) assert.ok(s[k].length > 100);
});
test('брудне скло: показ нижчий за справжню температуру, зворотна формула повертає показ', () => {
  const T = trueT(TERMS.set); assert.ok(T > MATERIALS.st40x.forge.Tmax); near(1 / (1 / (T + 273.15) - TERMS.lambda / 14387.75 * Math.log(TERMS.glass)) - 273.15, TERMS.set, 1e-6); near(trueT(1000, 1), 1000, 1e-9); const a = signals(job, GOOD), b = signals(job, GOOD, 'glass'); assert.ok(b.F < a.F * 0.85 && b.F > a.F * 0.7);
});
test('чуже завдання отримує придатні дані', () => { const j = normalizeJob({ id: 'x', material: 'немає', spec: null, run: -3 }); assert.equal(j.material, 'st40x'); assert.equal(j.run, 0); assert.equal(j.spec.part, 'gear'); });
test('усі тексти мають три мови, підстановки однакові', () => {
  const walk = (o, path) => { if (o.uk) { const v = l => [...o[l].matchAll(/\{(\w+)\}/g)].map(m => m[1]).sort().join(); assert.ok(o.en && o.de, path); for (const l of ['en', 'de']) { assert.equal(v(l), v('uk'), path); assert.equal(o[l].split('\n').length, o.uk.split('\n').length, path); } } else for (const k in o) walk(o[k], `${path}.${k}`); }; walk(WHY, 'WHY'); walk(DEFECT, 'DEFECT');
});
test('line: the force strip shows the real peak, not the nearest sample', () => {
  const job = normalizeJob({ id: 'peak', run: 0 });
  for (const touch of LAW.touch) for (const dwell of LAW.dwell) for (const fault of [null, 'glass']) { const s = signals(job, { touch, dwell }, fault), top = Math.max(...s.force.map(p => p.y)); assert.ok(Math.abs(top - s.F) < 0.05, `${touch} ${dwell} ${fault}: ${top} замість ${s.F}`); assert.ok(s.force.every((p, i) => !i || p.x > s.force[i - 1].x)); }
});
test('line: advice names only what this hall can change', () => {
  const job = normalizeJob({ id: 'advice', run: 0 }), seen = new Set();
  for (let p = 1; p <= 10; p++) for (const i of [0, 0.2, 0.4]) for (const touch of LAW.touch) for (const d of pressRun(job, loopVerdict(job, p, i).T, { touch, dwell: 0 }).defects) { seen.add(d.key); for (const l of ['uk', 'en', 'de']) { assert.ok(!/місток|bridge|flash land|Gratsteg|Gratbahn|потужніший/i.test(d.text[l]), `${d.key} ${l}`); assert.equal(d.text[l].split('\n').length, 3, `${d.key} ${l}`); } }
  assert.ok(seen.has('df.stall') && seen.has('df.nearLimit'), [...seen].join());
});
test('line: a cold billet is blamed on heating, a slow slide on the slide', () => {
  const job = normalizeJob({ id: 'cause', run: 0 }), keys = (T, touch, dwell) => pressRun(job, T, { touch, dwell }).defects.map(d => d.key);
  assert.ok(keys(1067, 300, 0).includes('cold')); assert.ok(!keys(1067, 300, 0).includes('slow')); assert.deepEqual(keys(1150, 100, 0), ['slow']); assert.deepEqual(keys(1150, 300, 0.5), ['chill']); assert.ok(keys(1067, 100, 0).includes('slow'));
});
