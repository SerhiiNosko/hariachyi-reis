// Прокатка: фізичні факти моделі і розв'язність кожного замовлення перебором.
import test from 'node:test';
import assert from 'node:assert';
import { simulateRolling, biteMax, STANDS, schedule } from '../../src/ported/sim/rolling.js';
import { MATERIALS } from '../../src/ported/sim/materials.js';
import rolling from '../../src/ported/processes/rolling.js';

const one = (o) => simulateRolling({ material: 'st3', h0: 40, h1: 37, b: 200, T0: 1150, passes: 1, sched: 'eps', stand: 'duo', D: 400, lube: 'dry', v: 1, annealEvery: 0, ...o });

test('bite condition: Δh_max = D(1 − cos(arctg μ)) ≈ μ²·R', () => {
  for (const [D, mu] of [[400, 0.1], [250, 0.08], [400, 0.38]]) {
    const exact = biteMax(D, mu);
    assert.ok(Math.abs(Math.tan(Math.acos(1 - exact / D)) - mu) < 1e-9, 'tg α = μ at the limit');
    if (mu < 0.15) assert.ok(Math.abs(exact / (mu * mu * D / 2) - 1) < 0.02, `≈ μ²R: ${exact}`);
  }
  // холодна сталь, сухі валки μ = 0,15: на межі захоплює, трохи більше — ні
  const lim = biteMax(400, 0.15);
  assert.ok(!one({ T0: 20, h0: 10, h1: 10 - lim * 0.97, b: 60 }).fail, 'below limit bites');
  assert.equal(one({ T0: 20, h0: 10, h1: 10 - lim * 1.05, b: 60 }).fail?.key, 'rlNoBite');
});

test('larger rolls allow larger drafts but need more force', () => {
  assert.ok(biteMax(400, 0.3) > 1.5 * biteMax(250, 0.3));
  const small = one({ D: 250 }), big = one({ D: 400 });
  assert.ok(big.Fpeak > 1.15 * small.Fpeak, `${big.Fpeak} vs ${small.Fpeak}`);
  assert.ok(big.passes[0].l > small.passes[0].l);
});

test('hot rolling needs much less force than cold', () => {
  const hot = one({ T0: 1200 }), cold = one({ T0: 20 });
  assert.ok(!hot.fail, JSON.stringify(hot.defects));
  assert.ok(cold.passes[0].F > 4 * hot.passes[0].F, `${cold.passes[0].F} vs ${hot.passes[0].F}`);
});

test('thin hot strip loses temperature; slow rolling finishes colder', () => {
  const p = { h0: 40, h1: 6, passes: 7, D: 250 };
  const fast = one({ ...p, v: 1 }), slow = one({ ...p, v: 0.4 });
  assert.ok(!fast.fail && !slow.fail, JSON.stringify([fast.fail, slow.fail]));
  assert.ok(fast.Tend < fast.Tstart - 100, 'cools');
  assert.ok(slow.Tend < fast.Tend - 30, `slow ${slow.Tend} fast ${fast.Tend}`);
});

test('too many cold passes without annealing → edge cracks (65Mn > 60 %); anneal cures it; copper does not crack', () => {
  const base = { material: 's65g', h0: 3, h1: 1.2, b: 120, T0: 20, passes: 12, sched: 'eps', stand: 'duo', D: 250, lube: 'oil', v: 1 };
  const no = simulateRolling({ ...base, annealEvery: 0 });
  assert.ok(no.defects.some(d => d.key === 'rlEdge'), JSON.stringify(no.defects));
  const an = simulateRolling({ ...base, annealEvery: 4 });
  assert.ok(!an.defects.some(d => d.key === 'rlEdge') && !an.scrap, JSON.stringify(an.defects));
  assert.ok(an.uts < no.uts, 'anneal softens');
  // мідь катають на 90…99 % без відпалу (NIST) — крайових тріщин немає
  const cu = simulateRolling({ material: 'cu', h0: 10, h1: 0.8, b: 120, T0: 20, passes: 16, sched: 'dh', stand: 'duo', D: 250, lube: 'emul', v: 1, annealEvery: 0 });
  assert.ok(!cu.defects.some(d => d.key === 'rlEdge'), JSON.stringify(cu.defects));
});

test('hot rolling with sticking: Ford–Alexander Q_p is below Bland–Ford; 65Mn strip is annealed, not patented', () => {
  const r = one({ h0: 6, h1: 4.5 }), x = r.passes[0];
  assert.ok(x.Qp < (Math.exp(x.mu * x.l / ((x.hin + x.hout) / 2)) - 1) / (x.mu * x.l / ((x.hin + x.hout) / 2)));
  const s = simulateRolling({ material: 's65g', h0: 3, h1: 2.9, b: 120, T0: 20, passes: 1, sched: 'eps', stand: 'duo', D: 250, lube: 'oil', v: 1, annealEvery: 0 });
  assert.ok(s.uts < 850, 'annealed 65Mn strip ≈ 700…750 MPa, uts ' + s.uts);
});

test('stand limits: overload and motor stall', () => {
  const cold = one({ T0: 20, h0: 40, h1: 38.5, b: 400 });
  assert.equal(cold.fail?.key, 'rlOverload');
  const fast = one({ h0: 40, h1: 30, b: 250, v: 3 });
  assert.equal(fast.fail?.key, 'rlStall', JSON.stringify(fast.defects));
  assert.ok(!one({ h0: 40, h1: 30, b: 250, v: 0.6 }).fail);
});

test('minimum gauge grows with roll diameter (Stone) — thin hard strip needs four-high', () => {
  const p = { material: 's65g', h0: 0.3, h1: 0.27, b: 120, T0: 20, passes: 1, sched: 'eps', lube: 'oil', v: 1, annealEvery: 0 };
  const duo = simulateRolling({ ...p, stand: 'duo', D: 250 }), q = simulateRolling({ ...p, stand: 'quarto', D: 100 });
  assert.ok(Math.abs(duo.passes[0].hMin / q.passes[0].hMin - 2.5) < 0.1);
  assert.ok(q.Fpeak < duo.Fpeak);
});

test('draft schedules end at h1; equal Δh gives equal bite angles', () => {
  for (const s of ['eps', 'dh', 'taper']) { const hs = schedule(40, 6, 7, s); assert.equal(hs[7], 6); assert.ok(hs.every((h, i) => !i || h < hs[i - 1])); }
  const r = one({ h0: 40, h1: 10, passes: 5, sched: 'dh' });
  const a = r.passes.map(x => x.alphaDeg); assert.ok(Math.max(...a) - Math.min(...a) < 1e-9);
  const tp = schedule(10, 1, 6, 'taper'); assert.ok(Math.log(tp[0] / tp[1]) > Math.log(tp[5] / tp[6]), 'tapering: first reduction largest');
});

test('plugin: texts for every defect key in uk/en/de; content valid', () => {
  const keys = new Set();
  for (const o of rolling.content.orders) { rolling.validate(o); for (const T0 of [20, 500, 900, 1200, 1400, 1600]) for (const st of ['duo', 'quarto']) for (const v of [0.5, 3]) {
    const r = simulateRolling({ ...rolling.defaults({ ...o }, { has: () => true }), T0, stand: st, D: STANDS[st].rolls[0], v, passes: 3 });
    r.defects.forEach(d => keys.add(d.key));
  } }
  ['rlNoBite', 'rlOverload', 'rlStall', 'rlEdge', 'rlMinGauge', 'rlSurface', 'rlColdFinish', 'rlStick', 'rlScale', 'rlCrown', 'rlLowUts', 'rlMelt', 'rlBurnt', 'rlOverheat', 'rlAboveMax'].forEach(k => keys.add(k));
  for (const l of ['uk', 'en', 'de']) for (const k of keys) assert.ok(rolling.texts[l]['def.' + k], `${l}: def.${k}`);
  for (const a of rolling.content.articles) assert.equal(a.quiz.options.length, 3);
  assert.deepEqual(rolling.content.research.map(r => r.id), ['rolling', 'quarto']);
  assert.ok(rolling.content.orders.some(o => o.requires === 'quarto'));
});

// ---------- розв'язність замовлень ----------
function search(o, stands) {
  const mat = MATERIALS[o.material], r = o.rolling;
  const Ts = [20, 100, 300, 400, 450, 500, 700, 800, 900, 950, 1000, 1050, 1100, 1150, 1200, 1250].filter(T => T <= mat.forge.Tmax);
  let best = null, count = 0;
  for (const stand of stands) for (const D of STANDS[stand].rolls) for (const T0 of Ts) for (let passes = 1; passes <= 16; passes++) for (const sched of ['eps', 'dh', 'taper'])
    for (const lube of ['dry', 'emul', 'oil']) for (const v of [0.5, 1, 2]) for (const annealEvery of [0, 1, 2, 3, 4, 5, 6]) {
      if (annealEvery && annealEvery >= passes) continue;
      const res = simulateRolling({ material: o.material, ...r, T0, passes, sched, stand, D, lube, v, annealEvery });
      if (!res.scrap && res.quality >= 80) {
        count++;
        const eco = rolling.economics(res, { material: o.material });
        const profit = o.price * (0.6 + 0.4 * res.quality / 100) - eco.unitCost - eco.coalPerUnit * 8;
        const s = { stand, D, T0, passes, sched, lube, v, annealEvery, q: res.quality, F: +(res.Fpeak / 1e6).toFixed(2), profit: +profit.toFixed(1) };
        if (!best || s.profit > best.profit) best = s;
      }
    }
  return { best, count };
}

for (const o of rolling.content.orders) {
  test('feasible: ' + o.id, () => {
    const base = search(o, ['duo']);
    if (o.requires === 'quarto') {
      assert.equal(base.count, 0, 'should need the four-high stand: ' + JSON.stringify(base.best));
      const q = search(o, ['quarto']);
      console.log(o.id, q.count, JSON.stringify(q.best));
      assert.ok(q.best, 'no feasible setup on four-high');
      assert.ok(q.best.profit > 0, 'profitable');
    } else {
      console.log(o.id, base.count, JSON.stringify(base.best));
      assert.ok(base.best, 'no feasible setup on two-high');
      assert.ok(base.best.profit > 0, 'profitable');
    }
  });
}
