import test from 'node:test'; import assert from 'node:assert/strict';
import { simulateHeatTreat as sim, coolCylinder, HT } from '../src/sim/heattreat.js';
const run = (material, medium, d, Ttemper, extra = {}) => sim({ material, d, Taust: HT[material].Taust[1], soakMin: d * 1.2, medium, Ttemper, temperH: 1, target: { hrc: [20, 65] }, ...extra });
const keys = r => r.defects.map(d => d.key);

test('вода охолоджує швидше за оливу, олива – за повітря; осердя завжди не холодніше за поверхню', () => {
  const [w, o, a] = ['water', 'oil', 'air'].map(m => coolCylinder(30, 850, m));
  assert.ok(w.t85s < o.t85s && o.t85s < a.t85s);
  for (const c of [w, o, a]) assert.ok(c.curve.every(q => q.Tc >= q.Ts - 1e-6));
  for (const c of [w, o]) assert.ok(c.t85c >= c.t85s);
});
test('критичні діаметри: сталь 45 – вода 15…25, 40Х – олива 22…35, 65Г – олива 12…22 мм', () => {
  const dcr = (m, med) => { let D = 0; for (let d = 6; d <= 80; d += 2) if (run(m, med, d, 200).martCore >= 0.5) D = d; return D; };
  const a = dcr('st45', 'water'), b = dcr('st40x', 'oil'), c = dcr('s65g', 'oil');
  assert.ok(a >= 15 && a <= 25, `45: ${a}`); assert.ok(b >= 22 && b <= 35, `40Х: ${b}`); assert.ok(c >= 12 && c <= 22, `65Г: ${c}`);
});
test('Ст3 практично не гартується', () => assert.ok(run('st3', 'water', 20, 200).hrcQuench < 25));
test('65Г у воді тріскає, в оливі – ні', () => { assert.ok(run('s65g', 'water', 20, 420).scrap); assert.ok(!run('s65g', 'oil', 15, 420).scrap); });
test('вищий відпуск – нижча твердість', () => { const h = [200, 300, 400, 500, 600].map(T => run('st45', 'water', 20, T).hrcSurface); for (let i = 1; i < h.length; i++) assert.ok(h[i] < h[i - 1]); });
test('Ttemper:null – лише етап гартування; 20 °C – дефект «не відпущено»', () => {
  assert.ok(!keys(run('st45', 'water', 20, null, { target: { hrc: [30, 36] } })).some(k => ['ht.noTemper', 'ht.hard', 'ht.soft'].includes(k)));
  assert.ok(keys(run('st45', 'water', 20, 20)).includes('ht.noTemper'));
});
test('недогрів і мала витримка знижують твердість', () => {
  const ok = run('st45', 'water', 20, null).hrcQuench;
  assert.ok(run('st45', 'water', 20, null, { Taust: 735 }).hrcQuench < ok - 10);
  assert.ok(run('st45', 'water', 20, null, { soakMin: 4 }).hrcQuench < ok - 5);
});
test('кожне пояснення – три рядки трьома мовами', () => {
  for (const r of [run('s65g', 'water', 20, 420), run('st45', 'oil', 40, 550, { target: { hrc: [30, 36] } }), run('st40x', 'oil', 30, 300, { Taust: 1000 })])
    for (const d of r.defects) for (const l of ['uk', 'en', 'de']) assert.equal(d.text[l].split('\n').length, 3, `${d.key}.${l}`);
});
