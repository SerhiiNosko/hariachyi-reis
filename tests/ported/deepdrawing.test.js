// Глибоке витягування: фізична поведінка моделі і розв'язність кожного замовлення процесу.
import test from 'node:test';
import assert from 'node:assert';
import { simulateDeepDrawing, blankDiameter, limitRatio, sheetOf, preview } from '../../src/ported/sim/deepdrawing.js';
import { MATERIALS, LUBRICANTS } from '../../src/ported/sim/materials.js';
import dd from '../../src/ported/processes/deepdrawing.js';

// Стакан DC04 ⌀60 × 36, t = 1 → D ≈ 112, β ≈ 1,84 — одна витяжка з маслом
const base = { material: 'dc04', d: 60, h: 36, t: 1, draws: 1, m1: 0.55, rdT: 8, pBH: 1.0, lube: 'oil', anneal: false, v: 100 };
const sim = (o = {}) => { const p = { ...base, ...o }; p.D ??= Math.round(blankDiameter(p.d, p.h, p.t)); return simulateDeepDrawing(p); };
const has = (r, key) => r.defects.some(d => d.key === key);

test('reasonable single draw of DC04 works', () => {
  const r = sim({ pBH: sim().pReq * 1.2 });
  assert.ok(!r.scrap && r.quality >= 90, JSON.stringify(r.defects));
  assert.ok(r.betas[0] > 1.7 && r.betas[0] < 2.0, 'β ' + r.betas[0]);
});

test('β above the limiting drawing ratio tears the bottom', () => {
  const pv = preview({ ...base, D: 112 });
  const bMax = pv.rows[0].betaMax;
  assert.ok(bMax > 1.9 && bMax < 2.5, 'β_max DC04 ' + bMax);
  const D = Math.round((base.d + base.t) * (bMax + 0.15));
  const r = sim({ D, h: (D * D - 61 * 61) / (4 * 61) - 3, pBH: 1.5 });
  assert.ok(r.tear && has(r, 'tear') && r.scrap, JSON.stringify(r.defects));
  const ok = sim({ D: Math.round(61 * (bMax - 0.1)), h: 20, pBH: 1.5 });
  assert.ok(!ok.tear, 'just below the limit must not tear');
});

test('too low blank-holder pressure wrinkles, adequate does not', () => {
  const req = sim().pReq;
  assert.ok(has(sim({ pBH: req * 0.3 }), 'wrinkleScrap'));
  const mid = sim({ pBH: req * 0.7 });
  assert.ok(has(mid, 'wrinkle') && !mid.scrap, JSON.stringify(mid.defects));
  assert.ok(!sim({ pBH: req * 1.1 }).defects.some(d => d.key.startsWith('wrinkle')));
});

test('too high blank-holder pressure raises the force up to tearing', () => {
  const o = { h: 48 }; // β ≈ 2,05 — близько до межі
  const lo = sim({ ...o, pBH: sim(o).pReq * 1.1 }), hi = sim({ ...o, pBH: 6 });
  assert.ok(!lo.tear, JSON.stringify(lo.defects));
  assert.ok(hi.Fpeak > lo.Fpeak * 1.03 || hi.tear, `${lo.Fpeak} ${hi.Fpeak}`);
  assert.ok(hi.tear || hi.loadMax > lo.loadMax + 0.05, 'load ' + lo.loadMax + ' → ' + hi.loadMax);
});

test('larger die radius lowers the force; too small / too large radius are defects', () => {
  const p = sim().pReq;
  const f = rdT => sim({ rdT, pBH: p }).Fpeak;
  assert.ok(f(10) < f(6) && f(6) < f(3), [f(3), f(6), f(10)].join(' '));
  assert.ok(has(sim({ rdT: 3, pBH: p }), 'smallRadius'));
  assert.ok(has(sim({ rdT: 13, pBH: p }), 'wallWrinkle'));
  assert.ok(sim({ rdT: 16, pBH: p }).scrap);
});

test('lubrication and normal anisotropy raise the limiting ratio', () => {
  const mk = (lube, r) => ({ mat: MATERIALS.dc04, sh: { r, uts: 320 }, mu: LUBRICANTS[lube].muCold, rd: 8, t: 1, D: 120, q: 1, annealD: 120 });
  assert.ok(limitRatio(mk('oil', 1.8), 120, true) > limitRatio(mk('dry', 1.8), 120, true));
  assert.ok(limitRatio(mk('oil', 1.8), 120, true) > limitRatio(mk('oil', 1.0), 120, true));
  assert.equal(sheetOf('dc04').r, 1.8);
});

test('more draws allow deeper cups; redraw ratio is smaller than the first', () => {
  const deep = { d: 60, h: 100, t: 1 }; // β_заг ≈ 2,8
  const one = sim({ ...deep, pBH: 2 });
  assert.ok(one.tear, 'single draw must tear');
  const two = sim({ ...deep, draws: 3, m1: 0.5, pBH: 2, rdT: 8 });
  assert.ok(!two.scrap, JSON.stringify(two.defects));
  const pv = preview({ ...base, ...deep, D: two.D, draws: 2, m1: 0.5 });
  assert.ok(pv.rows[1].betaMax < pv.rows[0].betaMax - 0.4, pv.rows.map(r => r.betaMax).join(' '));
});

test('intermediate annealing allows a larger redraw ratio (copper)', () => {
  const caps = { material: 'cu', d: 20, h: 30, t: 0.5, draws: 2, m1: 0.52, rdT: 10, pBH: 0.7 };
  assert.ok(sim(caps).tear, 'copper without annealing tears in the 2nd draw');
  const a = sim({ ...caps, anneal: true });
  assert.ok(!a.scrap && a.coalKg > 0, JSON.stringify(a.defects));
});

test('blank too small: height not reached', () => {
  const r = sim({ D: 100 });
  assert.ok(has(r, 'short') && r.scrap);
  assert.ok(has(sim({ D: Math.round(Math.sqrt(61 * 61 + 4 * 61 * 36.3)) }), 'noTrim'));
});

test('simulation is fast (< 5 ms)', () => {
  const t0 = performance.now();
  for (let i = 0; i < 50; i++) sim({ d: 60, h: 100, draws: 4, m1: 0.55, anneal: true });
  assert.ok((performance.now() - t0) / 50 < 5);
});

test('plugin: texts for every defect key in uk/en/de; orders valid', () => {
  for (const k of ['tear', 'wrinkle', 'wrinkleScrap', 'wallWrinkle', 'wallWrinkleScrap', 'smallRadius', 'thinning', 'short', 'noTrim', 'rimCracks', 'galling'])
    for (const l of ['uk', 'en', 'de']) assert.ok(dd.texts[l]['def.' + k], l + ' def.' + k);
  for (const l of ['uk', 'en', 'de']) assert.deepEqual(Object.keys(dd.texts[l]).sort(), Object.keys(dd.texts.uk).sort(), l);
  const c = dd.content;
  assert.ok(c.orders.length >= 3 && c.articles.length >= 2);
  assert.ok(c.research.some(r => r.id === 'stamping' && r.cost === 25 && r.money === 800));
  for (const o of c.orders) { dd.validate(o); assert.equal(o.process, 'deepdrawing'); }
  for (const a of c.articles) assert.ok(a.quiz.options.length === 3 && a.quiz.options[a.quiz.answer]);
  assert.deepEqual(dd.product(c.orders[0]), { shape: 'cup', d: 73, h: 52 });
});

// ---------- розв'язність замовлень ----------
const game = (res) => ({ has: id => !id || res.includes(id) });
function solve(o, researched) {
  const g = game(researched), p0 = dd.defaults(o, g);
  const lubes = Object.entries(LUBRICANTS).filter(([, l]) => !l.wireOnly && (!l.research || g.has(l.research))).map(([k]) => k);
  const maxDraws = g.has('redraw') ? 4 : 1;
  for (let draws = 1; draws <= maxDraws; draws++) for (const anneal of draws > 1 ? [false, true] : [false])
    for (let m1 = draws > 1 ? 0.40 : 0.55; m1 <= (draws > 1 ? 0.9 : 0.55); m1 += 0.02) for (let rdT = 4; rdT <= 12; rdT += 2)
      for (let pBH = 0.1; pBH <= 6; pBH = +(pBH + 0.1).toFixed(2)) for (const lube of lubes) {
        const p = { ...p0, draws, anneal, m1: +m1.toFixed(2), rdT, pBH, lube };
        const r = dd.simulate(p);
        if (!r.scrap && r.quality >= 80) {
          const e = dd.economics(r, p), unit = e.unitCost + e.coalPerUnit * 8;
          return { draws, anneal, m1: p.m1, rdT, pBH, lube, q: r.quality, betas: r.betas.map(b => b.toFixed(2)).join('/'), profit: +(o.price * (0.6 + 0.4 * r.quality / 100) - unit).toFixed(2) };
        }
      }
  return null;
}

for (const o of dd.content.orders) {
  test('feasible: ' + o.id, () => {
    const all = ['stamping', 'redraw', 'graphite'];
    const best = solve(o, o.requires ? ['stamping', o.requires] : ['stamping']);
    console.log(o.id, JSON.stringify(best));
    assert.ok(best, 'no feasible setup');
    assert.ok(best.profit > 0, 'unprofitable: ' + best.profit);
    if (o.requires) assert.equal(solve(o, all.filter(r => r !== o.requires)), null, 'must need research ' + o.requires);
  });
}
